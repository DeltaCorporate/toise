import { beforeAll, describe, expect, it } from 'vitest'
import { Client, adminClient, userClient } from './helpers'

let admin: Client
let token: string
const mcp = (bearer: string) => Object.assign(new Client(), { bearer })

beforeAll(async () => {
  admin = await adminClient()
  token = (await admin.ok('tokens_create', { name: 'Tests MCP' })).token
})

describe('personal tokens', () => {
  it('shows the token value once, then only its prefix', async () => {
    expect(token).toMatch(/^ssk_/)
    const listed = await admin.ok('tokens_list')
    expect(JSON.stringify(listed)).not.toContain(token)
    expect(listed.at(-1)).toMatchObject({ name: 'Tests MCP', prefix: token.slice(0, 10) })
  })

  it('works on the REST API too, and stops working once revoked', async () => {
    const extra = await admin.ok('tokens_create', { name: 'À révoquer' })
    const c = mcp(extra.token)
    expect(await c.ok('me_get')).toMatchObject({ via: 'token', role: 'admin' })
    await admin.ok('tokens_revoke', { id: extra.id })
    expect((await c.action('me_get')).status).toBe(401)
  })

  it('cannot revoke someone else\'s token', async () => {
    const { client: other } = await userClient(admin, 'member')
    const mine = (await admin.ok('tokens_list')).at(-1)
    expect((await other.action('tokens_revoke', { id: mine.id })).status).toBe(404)
  })
})

describe('MCP endpoint', () => {
  it('refuses calls without a valid token and points to OAuth discovery', async () => {
    for (const c of [new Client(), mcp('ssk_invalid'), mcp('not-a-token')]) {
      const res = await c.mcp('tools/list')
      expect(res.status).toBe(401)
      expect(res.headers.get('www-authenticate')).toMatch(/^Bearer resource_metadata=".+\/\.well-known\/oauth-protected-resource"$/)
    }
  })

  it('does not accept a web session cookie in place of a token', async () => {
    expect((await admin.mcp('tools/list')).status).toBe(401)
  })

  it('initializes and describes itself', async () => {
    const res = await mcp(token).mcp('initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'tests', version: '1' } })
    expect(res.status).toBe(200)
    expect(res.body.result.serverInfo.name).toBe('toise')
    expect(res.body.result.capabilities.tools).toBeDefined()
    expect(res.body.result.instructions).toMatch(/children_list/)
  })

  it('exposes exactly the actions of the web app: one registry, two doors', async () => {
    const tools = (await mcp(token).mcp('tools/list')).body.result.tools
    const actions = (await admin.request('/api/actions')).body
    expect(tools.map((t: any) => t.name).sort()).toEqual(actions.map((a: any) => a.name).sort())
    expect(tools.length).toBeGreaterThan(40)
    for (const t of tools) {
      expect(t.name, t.name).toMatch(/^[a-zA-Z0-9_-]{1,64}$/)
      expect(t.description.length, t.name).toBeGreaterThan(15)
      expect(t.inputSchema.type, t.name).toBe('object')
    }
    const byName = Object.fromEntries(tools.map((t: any) => [t.name, t]))
    expect(byName.children_list.annotations).toMatchObject({ readOnlyHint: true, destructiveHint: false })
    expect(byName.children_delete.annotations).toMatchObject({ readOnlyHint: false, destructiveHint: true })
    expect(byName.measurements_create.annotations.readOnlyHint).toBe(false)
  })

  it('only offers a viewer the read-only tools, and refuses the others', async () => {
    const { client } = await userClient(admin, 'viewer')
    const viewer = mcp((await client.ok('tokens_create', { name: 'Lecteur' })).token)
    const names = (await viewer.mcp('tools/list')).body.result.tools.map((t: any) => t.name)
    expect(names).toContain('children_list')
    expect(names).not.toContain('children_create')
    expect(names).not.toContain('users_list')
    const refused = await viewer.tool('children_create', { firstName: 'X', birthDate: '2024-01-01' })
    expect(refused.isError).toBe(true)
  })

  it('runs tools with the same validation and results as the web app', async () => {
    const c = mcp(token)
    const created = await c.tool('children_create', { firstName: 'Via MCP', birthDate: '2025-05-05' })
    expect(created.isError).toBe(false)
    const id = created.data.id

    const weight = await c.tool('measurements_create', { childId: id, date: '2025-06-05', weightKg: 4.5 })
    expect(weight.data).toMatchObject({ childId: id, weightKg: 4.5 })
    expect((await admin.ok('measurements_list', { childId: id }))[0].id).toBe(weight.data.id)

    const invalid = await c.tool('measurements_create', { childId: id, date: '05/06/2025' })
    expect(invalid.isError).toBe(true)
    expect(invalid.data).toMatch(/AAAA-MM-JJ/)

    const missing = await c.tool('children_get', { id: 999999 })
    expect(missing).toEqual({ isError: true, data: 'Enfant introuvable' })
    expect((await c.tool('no_such_tool')).isError).toBe(true)
  })

  it('only answers POST', async () => {
    const res = await mcp(token).request('/mcp', { method: 'GET' })
    expect(res.status).toBe(405)
  })
})
