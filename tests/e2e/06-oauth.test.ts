import { beforeAll, describe, expect, it } from 'vitest'
import { Client, adminClient, baseUrl, pkce, userClient } from './helpers'

const REDIRECT = 'https://client.example.test/callback'
let admin: Client

beforeAll(async () => {
  admin = await adminClient()
})

async function register(overrides: Record<string, unknown> = {}) {
  return new Client().request('/oauth/register', { body: { client_name: 'Assistant de test', redirect_uris: [REDIRECT], ...overrides } })
}

/** Runs the consent step as `user` and returns the redirect the browser would follow. */
async function decide(user: Client, params: Record<string, string>, approve = true) {
  return user.request('/api/oauth/decision', { body: { params, approve } })
}

const authParams = (clientId: string, challenge: string, extra: Record<string, string> = {}) => ({
  client_id: clientId, redirect_uri: REDIRECT, response_type: 'code', code_challenge: challenge, code_challenge_method: 'S256', state: 'state-123', ...extra,
})

const token = (form: Record<string, string>) => new Client().request('/oauth/token', { form })

/** Full happy path: returns the tokens issued to a freshly registered client. */
async function connect(user: Client = admin) {
  const clientId = (await register()).body.client_id
  const { verifier, challenge } = pkce()
  const redirect = new URL((await decide(user, authParams(clientId, challenge))).body.redirect)
  const code = redirect.searchParams.get('code')!
  const res = await token({ grant_type: 'authorization_code', code, client_id: clientId, redirect_uri: REDIRECT, code_verifier: verifier })
  return { clientId, tokens: res.body, bearer: Object.assign(new Client(), { bearer: res.body.access_token }) }
}

describe('discovery', () => {
  it('publishes the protected resource and authorization server metadata', async () => {
    const c = new Client()
    const resource = (await c.request('/.well-known/oauth-protected-resource')).body
    expect(resource).toMatchObject({ resource: `${baseUrl}/mcp`, authorization_servers: [baseUrl] })
    expect((await c.request('/.well-known/oauth-protected-resource/mcp')).body.resource).toBe(`${baseUrl}/mcp`)

    const server = (await c.request('/.well-known/oauth-authorization-server')).body
    expect(server).toMatchObject({
      issuer: baseUrl,
      authorization_endpoint: `${baseUrl}/oauth/authorize`,
      token_endpoint: `${baseUrl}/oauth/token`,
      registration_endpoint: `${baseUrl}/oauth/register`,
      code_challenge_methods_supported: ['S256'],
    })
    expect(server.grant_types_supported).toEqual(['authorization_code', 'refresh_token'])
  })

  it('answers CORS preflight for browser-based clients', async () => {
    const res = await new Client().request('/oauth/token', { method: 'OPTIONS' })
    expect(res.status).toBe(204)
    expect(res.headers.get('access-control-allow-origin')).toBe('*')
  })
})

describe('client registration', () => {
  it('registers a public client', async () => {
    const res = await register()
    expect(res.status).toBe(201)
    expect(res.body).toMatchObject({ client_name: 'Assistant de test', redirect_uris: [REDIRECT], token_endpoint_auth_method: 'none' })
    expect(res.body.client_secret).toBeUndefined()
  })

  it('refuses unsafe redirect addresses', async () => {
    for (const uri of ['http://evil.example.test/cb', 'javascript:alert(1)', 'data:text/html,x', 'not a url', `${REDIRECT}#fragment`])
      expect((await register({ redirect_uris: [uri] })).status, uri).toBe(400)
    expect((await register({ redirect_uris: [] })).status).toBe(400)
    expect((await register({ redirect_uris: undefined })).status).toBe(400)
    // Loopback http and native app schemes are legitimate.
    expect((await register({ redirect_uris: ['http://localhost:8765/cb'] })).status).toBe(201)
    expect((await register({ redirect_uris: ['cursor://oauth/callback'] })).status).toBe(201)
  })
})

describe('consent', () => {
  it('requires a signed-in user', async () => {
    const clientId = (await register()).body.client_id
    const params = authParams(clientId, pkce().challenge)
    expect((await decide(new Client(), params)).status).toBe(401)
    expect((await new Client().request(`/api/oauth/request?${new URLSearchParams(params)}`)).status).toBe(401)
  })

  it('describes the application and where it will send the user', async () => {
    const clientId = (await register()).body.client_id
    const res = await admin.request(`/api/oauth/request?${new URLSearchParams(authParams(clientId, pkce().challenge))}`)
    expect(res.body).toMatchObject({ clientName: 'Assistant de test', redirectHost: 'client.example.test', user: { role: 'admin' } })
  })

  it('never redirects to an address the client did not register', async () => {
    const clientId = (await register()).body.client_id
    const { challenge } = pkce()
    const res = await decide(admin, authParams(clientId, challenge, { redirect_uri: 'https://attacker.example.test/cb' }))
    expect(res.status).toBe(400)
    expect(res.body.redirect).toBeUndefined()
    expect((await decide(admin, authParams('unknown-client', challenge))).status).toBe(400)
  })

  it('demands PKCE with S256', async () => {
    const clientId = (await register()).body.client_id
    const { challenge } = pkce()
    expect((await decide(admin, authParams(clientId, challenge, { code_challenge_method: 'plain' }))).status).toBe(400)
    const { code_challenge: _c, ...withoutChallenge } = authParams(clientId, challenge)
    expect((await decide(admin, withoutChallenge)).status).toBe(400)
    expect((await decide(admin, authParams(clientId, challenge, { response_type: 'token' }))).status).toBe(400)
  })

  it('sends a refusal back to the client without a code', async () => {
    const clientId = (await register()).body.client_id
    const redirect = new URL((await decide(admin, authParams(clientId, pkce().challenge), false)).body.redirect)
    expect(redirect.origin + redirect.pathname).toBe(REDIRECT)
    expect(redirect.searchParams.get('error')).toBe('access_denied')
    expect(redirect.searchParams.get('state')).toBe('state-123')
    expect(redirect.searchParams.has('code')).toBe(false)
  })
})

describe('tokens', () => {
  it('exchanges the code for tokens that open the MCP endpoint as that user', async () => {
    const { tokens, bearer } = await connect()
    expect(tokens).toMatchObject({ token_type: 'Bearer', expires_in: 3600 })
    expect(tokens.access_token).toMatch(/^sso_/)
    expect((await bearer.tool('me_get')).data).toMatchObject({ role: 'admin', via: 'oauth' })
    expect((await bearer.mcp('tools/list')).status).toBe(200)
  })

  it('gives the application the rights of the person who approved it, no more', async () => {
    const { client: viewer } = await userClient(admin, 'viewer')
    const { bearer } = await connect(viewer)
    expect((await bearer.tool('children_list')).isError).toBe(false)
    expect((await bearer.tool('children_create', { firstName: 'X', birthDate: '2024-01-01' })).isError).toBe(true)
  })

  it('uses a code only once, even after a failed attempt', async () => {
    const clientId = (await register()).body.client_id
    const { verifier, challenge } = pkce()
    const code = new URL((await decide(admin, authParams(clientId, challenge))).body.redirect).searchParams.get('code')!
    const form = { grant_type: 'authorization_code', code, client_id: clientId, redirect_uri: REDIRECT }

    const wrongVerifier = await token({ ...form, code_verifier: 'wrong-verifier' })
    expect(wrongVerifier.status).toBe(400)
    expect(wrongVerifier.body.error).toBe('invalid_grant')
    // The code was burnt by the failed attempt: the right verifier no longer works.
    expect((await token({ ...form, code_verifier: verifier })).body.error).toBe('invalid_grant')
  })

  it('ties a code to its client and redirect address', async () => {
    const a = (await register()).body.client_id
    const b = (await register()).body.client_id
    const { verifier, challenge } = pkce()
    const newCode = async () => new URL((await decide(admin, authParams(a, challenge))).body.redirect).searchParams.get('code')!

    expect((await token({ grant_type: 'authorization_code', code: await newCode(), client_id: b, redirect_uri: REDIRECT, code_verifier: verifier })).body.error).toBe('invalid_grant')
    expect((await token({ grant_type: 'authorization_code', code: await newCode(), client_id: a, redirect_uri: 'https://other.example.test/cb', code_verifier: verifier })).body.error).toBe('invalid_grant')
    expect((await token({ grant_type: 'authorization_code', code: 'made-up-code', client_id: a, redirect_uri: REDIRECT, code_verifier: verifier })).body.error).toBe('invalid_grant')
    expect((await token({ grant_type: 'authorization_code', code: await newCode(), client_id: 'unknown', redirect_uri: REDIRECT, code_verifier: verifier })).status).toBe(401)
    expect((await token({ grant_type: 'password', client_id: a })).body.error).toBe('unsupported_grant_type')
  })

  it('rotates refresh tokens: the old pair dies when the new one is issued', async () => {
    const { clientId, tokens, bearer } = await connect()
    const refreshed = await token({ grant_type: 'refresh_token', refresh_token: tokens.refresh_token, client_id: clientId })
    expect(refreshed.status).toBe(200)
    expect(refreshed.body.access_token).not.toBe(tokens.access_token)

    expect((await bearer.mcp('tools/list')).status).toBe(401)
    expect((await token({ grant_type: 'refresh_token', refresh_token: tokens.refresh_token, client_id: clientId })).body.error).toBe('invalid_grant')
    const next = Object.assign(new Client(), { bearer: refreshed.body.access_token })
    expect((await next.mcp('tools/list')).status).toBe(200)
  })

  it('requires the secret of a confidential client', async () => {
    const reg = (await register({ token_endpoint_auth_method: 'client_secret_post' })).body
    expect(reg.client_secret).toMatch(/^sss_/)
    const { verifier, challenge } = pkce()
    const newCode = async () => new URL((await decide(admin, authParams(reg.client_id, challenge))).body.redirect).searchParams.get('code')!
    const form = { grant_type: 'authorization_code', client_id: reg.client_id, redirect_uri: REDIRECT, code_verifier: verifier }

    expect((await token({ ...form, code: await newCode() })).status).toBe(401)
    expect((await token({ ...form, code: await newCode(), client_secret: 'wrong' })).status).toBe(401)
    expect((await token({ ...form, code: await newCode(), client_secret: reg.client_secret })).status).toBe(200)
    // HTTP Basic works as well.
    const basic = Buffer.from(`${reg.client_id}:${reg.client_secret}`).toString('base64')
    const viaBasic = await new Client().request('/oauth/token', {
      form: { grant_type: 'authorization_code', code: await newCode(), redirect_uri: REDIRECT, code_verifier: verifier },
      headers: { authorization: `Basic ${basic}` },
    })
    expect(viaBasic.status).toBe(200)
  })
})

describe('connected applications', () => {
  it('lists them, and disconnecting cuts access at once', async () => {
    const { client: user } = await userClient(admin, 'member')
    const { bearer } = await connect(user)
    const connections = await user.ok('connections_list')
    expect(connections).toHaveLength(1)
    expect(connections[0].application).toBe('Assistant de test')
    // Another user neither sees nor can revoke it.
    expect(await admin.ok('connections_list')).not.toContainEqual(expect.objectContaining({ id: connections[0].id }))
    expect((await admin.action('connections_revoke', { id: connections[0].id })).status).toBe(404)

    await user.ok('connections_revoke', { id: connections[0].id })
    expect((await bearer.mcp('tools/list')).status).toBe(401)
  })

  it('cannot mint a personal token that would outlive the connection', async () => {
    const { bearer } = await connect()
    const res = await bearer.tool('tokens_create', { name: 'Persistance' })
    expect(res.isError).toBe(true)
    expect((await bearer.action('tokens_create', { name: 'Persistance' })).status).toBe(403)
  })

  it('stops working when the user is deactivated', async () => {
    const { client: user, user: account } = await userClient(admin, 'member')
    const { clientId, tokens, bearer } = await connect(user)
    await admin.ok('users_update', { id: account.id, active: false })
    expect((await bearer.mcp('tools/list')).status).toBe(401)
    expect((await token({ grant_type: 'refresh_token', refresh_token: tokens.refresh_token, client_id: clientId })).body.error).toBe('invalid_grant')
  })
})
