import { describe, expect, it } from 'vitest'
import { ADMIN, Client, adminClient, userClient } from './helpers'

// This file runs first: it covers the first-run setup, on an empty database.

describe('first-run setup', () => {
  it('asks for setup on an empty database and refuses anonymous actions', async () => {
    const c = new Client()
    expect((await c.request('/api/auth/status')).body).toEqual({ needsSetup: true })
    expect((await c.action('children_list')).status).toBe(401)
    expect((await c.request('/api/actions')).status).toBe(401)
  })

  it('rejects a weak or incomplete administrator', async () => {
    const c = new Client()
    expect((await c.request('/api/auth/setup', { body: { ...ADMIN, password: 'short' } })).status).toBe(400)
    expect((await c.request('/api/auth/setup', { body: { ...ADMIN, email: 'not-an-email' } })).status).toBe(400)
    expect((await c.request('/api/auth/status')).body.needsSetup).toBe(true)
  })

  it('creates the administrator and signs them in', async () => {
    const c = new Client()
    expect((await c.request('/api/auth/setup', { body: ADMIN })).status).toBe(200)
    expect(await c.ok('me_get')).toMatchObject({ email: ADMIN.email, role: 'admin', via: 'session' })
  })

  it('refuses a second setup: nobody can take over an installed instance', async () => {
    const intruder = new Client()
    const res = await intruder.request('/api/auth/setup', { body: { email: 'intruder@example.test', name: 'Intruder', password: 'intruder-password' } })
    expect(res.status).toBe(403)
    expect((await intruder.action('me_get')).status).toBe(401)
    expect((await intruder.request('/api/auth/status')).body).toEqual({ needsSetup: false })
  })
})

describe('sign-in', () => {
  it('rejects wrong credentials without saying which part is wrong', async () => {
    const c = new Client()
    const wrongPassword = await c.login(ADMIN.email, 'wrong-password')
    const unknownUser = await c.login('nobody@example.test', 'whatever-password')
    expect(wrongPassword.status).toBe(401)
    expect(unknownUser.status).toBe(401)
    expect(wrongPassword.body.message).toBe(unknownUser.body.message)
  })

  it('accepts the email in any letter case, and signs out', async () => {
    const c = new Client()
    expect((await c.login(ADMIN.email.toUpperCase(), ADMIN.password)).status).toBe(200)
    expect((await c.action('me_get')).status).toBe(200)
    await c.request('/api/auth/logout', { method: 'POST' })
    expect((await c.action('me_get')).status).toBe(401)
  })

  it('never returns password hashes', async () => {
    const admin = await adminClient()
    const users = await admin.ok('users_list')
    expect(JSON.stringify(users)).not.toMatch(/passwordHash|password_hash|\$scrypt/)
  })
})

describe('roles', () => {
  it('lets a member write the health record but not manage users', async () => {
    const admin = await adminClient()
    const { client: member } = await userClient(admin, 'member')
    const child = await member.ok('children_create', { firstName: 'Rôle', birthDate: '2024-01-01' })
    expect(child.id).toBeGreaterThan(0)
    expect((await member.action('users_list')).status).toBe(403)
    expect((await member.action('users_create', { email: 'x@example.test', name: 'X', password: 'password-123' })).status).toBe(403)
    // Deleting a whole child is reserved to administrators.
    expect((await member.action('children_delete', { id: child.id })).status).toBe(403)
    expect((await admin.action('children_delete', { id: child.id })).status).toBe(200)
  })

  it('keeps a viewer strictly read-only', async () => {
    const admin = await adminClient()
    const child = await admin.ok('children_create', { firstName: 'Lecture', birthDate: '2024-01-01' })
    const { client: viewer } = await userClient(admin, 'viewer')
    expect((await viewer.action('children_list')).status).toBe(200)
    expect((await viewer.action('children_get', { id: child.id })).status).toBe(200)
    expect((await viewer.action('pathway_get', { childId: child.id })).status).toBe(200)
    for (const [name, input] of [
      ['children_create', { firstName: 'X', birthDate: '2024-01-01' }],
      ['children_update', { id: child.id, firstName: 'Y' }],
      ['measurements_create', { childId: child.id, date: '2024-02-01', weightKg: 4 }],
      ['daily_create', { childId: child.id, kind: 'biberon', volumeMl: 90 }],
      ['pathway_complete', { childId: child.id, stepKey: 'exam-m1' }],
    ] as const)
      expect((await viewer.action(name, input)).status, name).toBe(403)

    const offered = (await viewer.request('/api/actions')).body.map((a: any) => a.name)
    expect(offered).toContain('children_list')
    expect(offered).not.toContain('children_create')
    expect(offered).not.toContain('users_list')
  })

  it('protects the last administrator and one\'s own account', async () => {
    const admin = await adminClient()
    const me = await admin.ok('me_get')
    expect((await admin.action('users_update', { id: me.id, role: 'member' })).status).toBe(400)
    expect((await admin.action('users_update', { id: me.id, active: false })).status).toBe(400)
    expect((await admin.action('users_delete', { id: me.id })).status).toBe(400)
  })

  it('refuses duplicate emails and weak passwords', async () => {
    const admin = await adminClient()
    const { email } = await userClient(admin, 'member')
    expect((await admin.action('users_create', { email, name: 'Dup', password: 'password-123' })).status).toBe(409)
    expect((await admin.action('users_create', { email: 'weak@example.test', name: 'Weak', password: '123' })).status).toBe(400)
  })

  it('cuts a deactivated user off immediately, and applies role changes at once', async () => {
    const admin = await adminClient()
    const { client, user, email, password } = await userClient(admin, 'member')
    expect((await client.action('children_create', { firstName: 'A', birthDate: '2024-01-01' })).status).toBe(200)

    await admin.ok('users_update', { id: user.id, role: 'viewer' })
    expect((await client.action('children_create', { firstName: 'B', birthDate: '2024-01-01' })).status).toBe(403)

    await admin.ok('users_update', { id: user.id, active: false })
    expect((await client.action('children_list')).status).toBe(401)
    expect((await new Client().login(email, password)).status).toBe(401)
  })

  it('lets a user change their own password', async () => {
    const admin = await adminClient()
    const { client, email, password } = await userClient(admin, 'member')
    expect((await client.action('account_change_password', { currentPassword: 'wrong', newPassword: 'new-password-1' })).status).toBe(400)
    await client.ok('account_change_password', { currentPassword: password, newPassword: 'new-password-1' })
    expect((await new Client().login(email, password)).status).toBe(401)
    expect((await new Client().login(email, 'new-password-1')).status).toBe(200)
  })
})
