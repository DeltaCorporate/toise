import { createHash } from 'node:crypto'
import { eq } from 'drizzle-orm'
import { schema, useDb } from '~~/server/db'

const { oauthClients, oauthCodes, oauthTokens, users } = schema

// Token endpoint: exchanges an authorization code (with PKCE) or a refresh token for an access token.
export default defineEventHandler(async (event) => {
  const fail = (error: string, description: string, status = 400) => {
    setResponseStatus(event, status)
    return { error, error_description: description }
  }
  const body: Record<string, string> = (await readBody(event).catch(() => null)) ?? {}
  const db = useDb()

  // Client identification: form fields, or HTTP Basic for confidential clients.
  let clientId = body.client_id
  let clientSecret = body.client_secret
  const basic = /^Basic\s+(.+)$/i.exec(getRequestHeader(event, 'authorization') ?? '')
  if (basic) {
    const [id, ...rest] = Buffer.from(basic[1]!, 'base64').toString().split(':')
    clientId = decodeURIComponent(id ?? '')
    clientSecret = decodeURIComponent(rest.join(':'))
  }
  if (!clientId) return fail('invalid_client', 'client_id is required', 401)
  const client = db.select().from(oauthClients).where(eq(oauthClients.id, clientId)).get()
  if (!client) return fail('invalid_client', 'Unknown client', 401)
  if (client.secretHash && (!clientSecret || !safeEqual(sha256(clientSecret), client.secretHash)))
    return fail('invalid_client', 'Invalid client credentials', 401)

  const isActive = (userId: number) => !!db.select({ a: users.active }).from(users).where(eq(users.id, userId)).get()?.a

  if (body.grant_type === 'authorization_code') {
    if (!body.code || !body.code_verifier) return fail('invalid_request', 'code and code_verifier are required')
    const codeHash = sha256(body.code)
    const row = db.select().from(oauthCodes).where(eq(oauthCodes.codeHash, codeHash)).get()
    // Single use: the code is consumed whatever the outcome.
    if (row) db.delete(oauthCodes).where(eq(oauthCodes.codeHash, codeHash)).run()
    if (!row || row.clientId !== client.id || row.expiresAt < nowSeconds())
      return fail('invalid_grant', 'Authorization code is invalid or expired')
    if (body.redirect_uri !== row.redirectUri) return fail('invalid_grant', 'redirect_uri does not match')
    const challenge = createHash('sha256').update(body.code_verifier).digest('base64url')
    if (!safeEqual(challenge, row.codeChallenge)) return fail('invalid_grant', 'PKCE verification failed')
    if (!isActive(row.userId)) return fail('invalid_grant', 'User account is disabled')
    return issueTokens(client.id, row.userId)
  }

  if (body.grant_type === 'refresh_token') {
    if (!body.refresh_token) return fail('invalid_request', 'refresh_token is required')
    const row = db.select().from(oauthTokens).where(eq(oauthTokens.refreshHash, sha256(body.refresh_token))).get()
    if (!row || row.clientId !== client.id || row.refreshExpiresAt < nowSeconds() || !isActive(row.userId))
      return fail('invalid_grant', 'Refresh token is invalid or expired')
    // Rotation: the old pair stops working as soon as the new one is issued.
    return issueTokens(client.id, row.userId, row.id)
  }

  return fail('unsupported_grant_type', 'Supported grant types: authorization_code, refresh_token')
})
