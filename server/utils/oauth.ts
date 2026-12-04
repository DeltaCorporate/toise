import { createHash, randomBytes, timingSafeEqual } from 'node:crypto'
import { eq } from 'drizzle-orm'
import type { H3Event } from 'h3'
import { schema, useDb } from '~~/server/db'

// OAuth 2.1 authorization server for the MCP endpoint (MCP authorization specification):
// authorization code + PKCE (S256), dynamic client registration, rotating refresh tokens.

export const OAUTH_TOKEN_PREFIX = 'sso_'
export const OAUTH_SCOPE = 'carnet'
export const CODE_TTL = 5 * 60
export const ACCESS_TTL = 60 * 60
export const REFRESH_TTL = 60 * 24 * 60 * 60

export const nowSeconds = () => Math.floor(Date.now() / 1000)
export const sha256 = (v: string) => createHash('sha256').update(v).digest('hex')
export const randomToken = (prefix = '') => prefix + randomBytes(32).toString('base64url')

export function safeEqual(a: string, b: string) {
  const x = Buffer.from(a), y = Buffer.from(b)
  return x.length === y.length && timingSafeEqual(x, y)
}

/** Public origin of the app. Set APP_URL in production; otherwise derived from the request. */
export function baseUrl(event: H3Event) {
  const configured = process.env.APP_URL?.replace(/\/+$/, '')
  if (configured) return configured
  return getRequestURL(event, { xForwardedHost: true, xForwardedProto: true }).origin
}

export function oauthMetadata(event: H3Event) {
  const base = baseUrl(event)
  return {
    issuer: base,
    authorization_endpoint: `${base}/oauth/authorize`,
    token_endpoint: `${base}/oauth/token`,
    registration_endpoint: `${base}/oauth/register`,
    scopes_supported: [OAUTH_SCOPE],
    response_types_supported: ['code'],
    grant_types_supported: ['authorization_code', 'refresh_token'],
    code_challenge_methods_supported: ['S256'],
    token_endpoint_auth_methods_supported: ['none', 'client_secret_post', 'client_secret_basic'],
  }
}

export function resourceMetadata(event: H3Event) {
  const base = baseUrl(event)
  return {
    resource: `${base}/mcp`,
    authorization_servers: [base],
    scopes_supported: [OAUTH_SCOPE],
    bearer_methods_supported: ['header'],
    resource_name: 'Toise',
  }
}

/** https anywhere, http on loopback only, and app-specific schemes for native clients. */
export function isAllowedRedirectUri(uri: string) {
  let url: URL
  try {
    url = new URL(uri)
  }
  catch {
    return false
  }
  if (url.hash) return false
  if (url.protocol === 'https:') return true
  if (url.protocol === 'http:') return ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)
  return !['javascript:', 'data:', 'file:', 'vbscript:', 'blob:', 'about:'].includes(url.protocol)
}

export class OAuthError extends Error {
  constructor(public code: string, message: string, public status = 400) {
    super(message)
  }
}

export interface AuthorizeParams {
  client_id?: string
  redirect_uri?: string
  response_type?: string
  code_challenge?: string
  code_challenge_method?: string
  state?: string
  scope?: string
}

/**
 * Validates an authorization request. Errors thrown here must be shown to the user and never
 * redirected: the client or its redirect URI is not trusted yet.
 */
export function validateAuthorizeRequest(p: AuthorizeParams) {
  if (!p.client_id) throw new OAuthError('invalid_request', 'Paramètre client_id manquant')
  const client = useDb().select().from(schema.oauthClients).where(eq(schema.oauthClients.id, p.client_id)).get()
  if (!client) throw new OAuthError('invalid_client', 'Application inconnue')
  if (!p.redirect_uri || !client.redirectUris.includes(p.redirect_uri))
    throw new OAuthError('invalid_request', 'Adresse de retour non enregistrée pour cette application')
  if (p.response_type !== 'code') throw new OAuthError('unsupported_response_type', 'Seul le type de réponse « code » est accepté')
  if (!p.code_challenge || p.code_challenge_method !== 'S256')
    throw new OAuthError('invalid_request', 'PKCE avec la méthode S256 est obligatoire')
  return { client, redirectUri: p.redirect_uri, codeChallenge: p.code_challenge, state: p.state }
}

export function redirectWith(redirectUri: string, params: Record<string, string | undefined>) {
  const url = new URL(redirectUri)
  for (const [k, v] of Object.entries(params)) if (v != null) url.searchParams.set(k, v)
  return url.toString()
}

/** Issues a new access + refresh token pair, replacing `replaceId` when rotating. */
export function issueTokens(clientId: string, userId: number, replaceId?: number) {
  const db = useDb()
  const access = randomToken(OAUTH_TOKEN_PREFIX)
  const refresh = randomToken('ssr_')
  const now = nowSeconds()
  if (replaceId) db.delete(schema.oauthTokens).where(eq(schema.oauthTokens.id, replaceId)).run()
  db.insert(schema.oauthTokens).values({
    clientId,
    userId,
    accessHash: sha256(access),
    refreshHash: sha256(refresh),
    accessExpiresAt: now + ACCESS_TTL,
    refreshExpiresAt: now + REFRESH_TTL,
  }).run()
  return { access_token: access, token_type: 'Bearer', expires_in: ACCESS_TTL, refresh_token: refresh, scope: OAUTH_SCOPE }
}

/** CORS for the endpoints that browser-based MCP clients call directly. */
export function oauthCors(event: H3Event) {
  setResponseHeaders(event, {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization, MCP-Protocol-Version',
    'Cache-Control': 'no-store',
  })
}
