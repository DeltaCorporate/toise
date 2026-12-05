import { describe, expect, it } from 'vitest'
import { Client, adminClient, userClient } from './helpers'

describe('security headers', () => {
  it('forbids framing and sniffing on pages and API', async () => {
    for (const path of ['/', '/login', '/oauth/authorize', '/api/auth/status']) {
      const res = await new Client().request(path)
      expect(res.headers.get('x-frame-options'), path).toBe('DENY')
      expect(res.headers.get('content-security-policy'), path).toContain('frame-ancestors \'none\'')
      expect(res.headers.get('content-security-policy'), path).toContain('connect-src \'self\'')
      expect(res.headers.get('x-content-type-options'), path).toBe('nosniff')
      expect(res.headers.get('referrer-policy'), path).toBe('same-origin')
    }
  })

  it('never lets health data be cached', async () => {
    const admin = await adminClient()
    expect((await admin.action('children_list')).headers.get('cache-control')).toBe('no-store')
    expect((await admin.request('/api/actions')).headers.get('cache-control')).toBe('no-store')
    expect((await new Client().mcp('tools/list')).headers.get('cache-control')).toBe('no-store')
  })

  it('announces HSTS only behind https', async () => {
    expect((await new Client().request('/api/auth/status')).headers.get('strict-transport-security')).toBeNull()
    const viaProxy = await new Client().request('/api/auth/status', { headers: { 'x-forwarded-proto': 'https' } })
    expect(viaProxy.headers.get('strict-transport-security')).toMatch(/max-age=\d+/)
  })

  it('does not leak stack traces or internals in errors', async () => {
    const admin = await adminClient()
    const res = await admin.action('children_get', { id: 'not-a-number' })
    expect(res.status).toBe(400)
    expect(JSON.stringify(res.body)).not.toMatch(/node_modules|\.mjs|at \w+ \(/)
    const unknown = await admin.action('no_such_action')
    expect(unknown.status).toBe(404)
    expect(JSON.stringify(unknown.body)).not.toMatch(/node_modules|\.mjs/)
  })
})

describe('sign-in throttling', () => {
  it('locks an account after repeated wrong passwords, even for the right one', async () => {
    const admin = await adminClient()
    const { email, password } = await userClient(admin, 'member')
    const attempt = (pwd: string) => new Client().login(email, pwd)

    for (let i = 0; i < 8; i++) expect((await attempt('wrong-password')).status, `attempt ${i + 1}`).toBe(401)
    const locked = await attempt('wrong-password')
    expect(locked.status).toBe(429)
    expect(Number(locked.headers.get('retry-after'))).toBeGreaterThan(0)
    expect(locked.body.message).toMatch(/Trop de tentatives/)
    // The correct password does not get through while the account is locked.
    expect((await attempt(password)).status).toBe(429)
  })

  it('does not lock other accounts', async () => {
    const admin = await adminClient()
    const { email, password } = await userClient(admin, 'member')
    expect((await new Client().login(email, password)).status).toBe(200)
  })

  it('forgets failures after a successful sign-in', async () => {
    const admin = await adminClient()
    const { email, password } = await userClient(admin, 'member')
    for (let i = 0; i < 5; i++) await new Client().login(email, 'wrong-password')
    expect((await new Client().login(email, password)).status).toBe(200)
    for (let i = 0; i < 5; i++) expect((await new Client().login(email, 'wrong-password')).status).toBe(401)
  })
})
