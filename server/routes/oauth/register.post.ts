import { randomUUID } from 'node:crypto'
import { schema, useDb } from '~~/server/db'

// Dynamic client registration (RFC 7591). Open by design: an application is only trusted once a
// signed-in user approves it on the consent screen, which shows where it will send them back.
export default defineEventHandler(async (event) => {
  // Registration is open: cap it per address so the table cannot be flooded.
  const key = `oauth:register:${clientIp(event)}`
  assertNotLimited(event, key, 60, 60 * 60 * 1000)
  recordHit(key, 60 * 60 * 1000)

  const fail = (description: string) => {
    setResponseStatus(event, 400)
    return { error: 'invalid_client_metadata', error_description: description }
  }
  const body = await readBody(event).catch(() => null)
  if (!body || typeof body !== 'object') return fail('JSON body expected')

  const redirectUris: unknown = body.redirect_uris
  if (!Array.isArray(redirectUris) || !redirectUris.length || redirectUris.length > 10
    || !redirectUris.every(u => typeof u === 'string' && u.length <= 2000 && isAllowedRedirectUri(u)))
    return fail('redirect_uris must be 1 to 10 https URLs (http allowed on localhost only)')

  const name = typeof body.client_name === 'string' && body.client_name.trim() ? body.client_name.trim().slice(0, 100) : 'Application sans nom'
  const authMethod = ['client_secret_post', 'client_secret_basic'].includes(body.token_endpoint_auth_method) ? body.token_endpoint_auth_method : 'none'
  const secret = authMethod === 'none' ? null : randomToken('sss_')
  const id = randomUUID()

  useDb().insert(schema.oauthClients).values({ id, name, redirectUris, secretHash: secret ? sha256(secret) : null }).run()

  setResponseStatus(event, 201)
  return {
    client_id: id,
    client_id_issued_at: nowSeconds(),
    ...(secret ? { client_secret: secret, client_secret_expires_at: 0 } : {}),
    client_name: name,
    redirect_uris: redirectUris,
    grant_types: ['authorization_code', 'refresh_token'],
    response_types: ['code'],
    token_endpoint_auth_method: authMethod,
    scope: OAUTH_SCOPE,
  }
})
