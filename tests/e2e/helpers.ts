import { createHash, randomBytes } from 'node:crypto'
import { inject } from 'vitest'

export const baseUrl = inject('baseUrl')

export const ADMIN = { email: 'admin@example.test', name: 'Admin', password: 'admin-password-1' }

export interface Reply<T = any> { status: number, body: T, headers: Headers }

/** A browser-like client: keeps the session cookie between calls. */
export class Client {
  cookie = ''
  bearer = ''

  async request<T = any>(path: string, init: { method?: string, body?: unknown, form?: Record<string, string>, headers?: Record<string, string> } = {}): Promise<Reply<T>> {
    const headers: Record<string, string> = { ...init.headers }
    if (this.cookie) headers.cookie = this.cookie
    if (this.bearer) headers.authorization = `Bearer ${this.bearer}`
    let body: string | undefined
    if (init.form) {
      headers['content-type'] = 'application/x-www-form-urlencoded'
      body = new URLSearchParams(init.form).toString()
    }
    else if (init.body !== undefined) {
      headers['content-type'] = 'application/json'
      body = JSON.stringify(init.body)
    }
    const res = await fetch(baseUrl + path, { method: init.method ?? (body ? 'POST' : 'GET'), headers, body, redirect: 'manual' })
    const setCookie = res.headers.getSetCookie?.() ?? []
    if (setCookie.length) this.cookie = setCookie.map(c => c.split(';')[0]).join('; ')
    const text = await res.text()
    let parsed: any = text
    try {
      parsed = text ? JSON.parse(text) : null
    }
    catch {}
    return { status: res.status, body: parsed, headers: res.headers }
  }

  /** Calls a registry action through the REST entry point. */
  action<T = any>(name: string, input: Record<string, unknown> = {}) {
    return this.request<T>(`/api/actions/${name}`, { body: input })
  }

  /** Calls an action and returns its result, failing the test if it was refused. */
  async ok<T = any>(name: string, input: Record<string, unknown> = {}): Promise<T> {
    const res = await this.action<T>(name, input)
    if (res.status !== 200) throw new Error(`${name} failed with ${res.status}: ${JSON.stringify(res.body)}`)
    return res.body
  }

  async login(email: string, password: string) {
    return this.request('/api/auth/login', { body: { email, password } })
  }

  /** One JSON-RPC call to the MCP endpoint. */
  async mcp(method: string, params?: unknown) {
    return this.request('/mcp', {
      body: { jsonrpc: '2.0', id: 1, method, ...(params ? { params } : {}) },
      headers: { accept: 'application/json, text/event-stream' },
    })
  }

  /** Calls an MCP tool and returns { isError, data } with the JSON payload parsed. */
  async tool(name: string, args: Record<string, unknown> = {}) {
    const res = await this.mcp('tools/call', { name, arguments: args })
    const result = res.body.result
    const text: string = result.content[0].text
    let data: any = text
    try {
      data = JSON.parse(text)
    }
    catch {}
    return { isError: !!result.isError, data }
  }
}

/** Creates the first administrator once, then returns a signed-in admin client. */
export async function adminClient(): Promise<Client> {
  const c = new Client()
  const status = await c.request('/api/auth/status')
  if (status.body.needsSetup) await c.request('/api/auth/setup', { body: ADMIN })
  else await c.login(ADMIN.email, ADMIN.password)
  return c
}

let counter = 0
/** Creates a user with the given role and returns a client signed in as that user. */
export async function userClient(admin: Client, role: 'admin' | 'member' | 'viewer') {
  const email = `${role}-${++counter}-${randomBytes(3).toString('hex')}@example.test`
  const password = 'user-password-1'
  const user = await admin.ok('users_create', { email, name: `User ${counter}`, password, role })
  const client = new Client()
  await client.login(email, password)
  return { client, user, email, password }
}

export function isoDate(d: Date) {
  const p = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
}

/** Birth date of a child who is `months` months old today. */
export function bornMonthsAgo(months: number) {
  const d = new Date()
  d.setMonth(d.getMonth() - months)
  return isoDate(d)
}

export function daysAgo(n: number) {
  const d = new Date()
  d.setDate(d.getDate() - n)
  return isoDate(d)
}

export function pkce() {
  const verifier = randomBytes(40).toString('base64url')
  const challenge = createHash('sha256').update(verifier).digest('base64url')
  return { verifier, challenge }
}
