import { beforeAll, describe, expect, it } from 'vitest'
import { Client, adminClient, baseUrl, userClient } from './helpers'

let admin: Client
let childId: number

// Smallest files that carry the right signature.
const PDF = Buffer.from('%PDF-1.4\n1 0 obj\n<<>>\nendobj\ntrailer\n<<>>\n%%EOF\n')
const PNG = Buffer.concat([Buffer.from([0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A]), Buffer.alloc(32)])
const b64 = (b: Buffer) => b.toString('base64')

/** Raw download, with the session of a client. */
async function download(c: Client, path: string) {
  const res = await fetch(baseUrl + path, { headers: c.cookie ? { cookie: c.cookie } : {} })
  return { status: res.status, headers: res.headers, bytes: Buffer.from(await res.arrayBuffer()) }
}

beforeAll(async () => {
  admin = await adminClient()
  childId = (await admin.ok('children_create', { firstName: 'Documents', birthDate: '2024-03-12' })).id
})

describe('contacts of a child', () => {
  it('lists contacts by name and keeps them out of the timeline', async () => {
    await admin.ok('contacts_create', { childId, name: 'Dr Zola', role: 'pediatre', phone: '01 23 45 67 89' })
    await admin.ok('contacts_create', { childId, name: 'Crèche des Lilas', role: 'garde', email: 'contact@example.test' })
    expect((await admin.ok('contacts_list', { childId })).map((c: any) => c.name)).toEqual(['Crèche des Lilas', 'Dr Zola'])
    expect((await admin.ok('children_timeline', { id: childId })).some((i: any) => i.type === 'contacts')).toBe(false)
    expect((await admin.ok('children_get', { id: childId })).counts.contacts).toBe(2)
  })

  it('refuses a malformed phone number, e-mail or role', async () => {
    expect((await admin.action('contacts_create', { childId, name: 'X', role: 'pediatre', phone: 'appelle-moi' })).status).toBe(400)
    expect((await admin.action('contacts_create', { childId, name: 'X', role: 'pediatre', email: 'pas-un-mail' })).status).toBe(400)
    expect((await admin.action('contacts_create', { childId, name: 'X', role: 'voisin' })).status).toBe(400)
    expect((await admin.action('contacts_create', { childId, name: 'X' })).status).toBe(400)
  })
})

describe('documents attached to a child', () => {
  it('stores a file, lists it without its content and serves it back unchanged', async () => {
    const created = await admin.ok('attachments_create', {
      childId, title: 'Ordonnance du pédiatre', category: 'ordonnance', date: '2026-11-20', fileName: 'ordonnance.pdf', contentBase64: b64(PDF),
    })
    expect(created).toMatchObject({ childId, title: 'Ordonnance du pédiatre', category: 'ordonnance', mime: 'application/pdf', size: PDF.length, fileName: 'ordonnance.pdf', url: `/api/attachments/${created.id}` })
    expect(created.storageKey).toBeUndefined()
    expect(created.sha256).toMatch(/^[a-f0-9]{64}$/)

    const listed = await admin.ok('attachments_list', { childId })
    expect(listed).toHaveLength(1)
    expect(listed[0].contentBase64).toBeUndefined()
    expect((await admin.ok('children_get', { id: childId })).counts.attachments).toBe(1)

    const file = await download(admin, created.url)
    expect(file.status).toBe(200)
    expect(file.bytes.equals(PDF)).toBe(true)
    expect(file.headers.get('content-type')).toBe('application/pdf')
    expect(file.headers.get('content-disposition')).toBe('inline; filename*=UTF-8\'\'ordonnance.pdf')
    expect(file.headers.get('x-content-type-options')).toBe('nosniff')
    expect(file.headers.get('cache-control')).toMatch(/no-store/)
    expect((await download(admin, `${created.url}?download=1`)).headers.get('content-disposition')).toMatch(/^attachment;/)

    // Same content through the action, for MCP clients.
    expect((await admin.ok('attachments_get', { id: created.id })).contentBase64).toBeUndefined()
    expect((await admin.ok('attachments_get', { id: created.id, includeContent: true })).contentBase64).toBe(b64(PDF))
  })

  it('reads the type from the content, never from the name', async () => {
    const image = await admin.ok('attachments_create', { childId, title: 'Photo', fileName: 'faux.pdf', contentBase64: b64(PNG) })
    expect(image).toMatchObject({ mime: 'image/png', category: 'autre' })

    const html = Buffer.from('<html><script>alert(1)</script></html>')
    expect((await admin.action('attachments_create', { childId, title: 'Piège', fileName: 'page.pdf', contentBase64: b64(html) })).status).toBe(415)
    const svg = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>')
    expect((await admin.action('attachments_create', { childId, title: 'Piège', fileName: 'image.png', contentBase64: b64(svg) })).status).toBe(415)
    expect((await admin.action('attachments_create', { childId, title: 'Piège', fileName: 'x.pdf', contentBase64: 'pas du base64 !!!!' })).status).toBe(400)
  })

  it('never lets a file name become a path', async () => {
    const created = await admin.ok('attachments_create', { childId, title: 'Chemin', fileName: '../../etc/passwd.pdf', contentBase64: b64(PDF) })
    expect(created.fileName).toBe('passwd.pdf')
    expect((await download(admin, '/api/attachments/..%2F..%2Ftoise.db')).status).toBe(404)
    expect((await download(admin, '/api/attachments/abc')).status).toBe(404)
  })

  it('refuses a file over the size limit', async () => {
    const big = Buffer.concat([PDF, Buffer.alloc(10 * 1024 * 1024)])
    const res = await admin.action('attachments_create', { childId, title: 'Trop gros', fileName: 'gros.pdf', contentBase64: b64(big) })
    expect([400, 413]).toContain(res.status)
  })

  it('requires a session to download, and write access to add or delete', async () => {
    const [doc] = await admin.ok('attachments_list', { childId })
    const anonymous = await fetch(baseUrl + doc.url)
    expect(anonymous.status).toBe(401)

    const { client: viewer } = await userClient(admin, 'viewer')
    expect((await download(viewer, doc.url)).status).toBe(200)
    expect((await viewer.action('attachments_create', { childId, title: 'Non', fileName: 'a.pdf', contentBase64: b64(PDF) })).status).toBe(403)
    expect((await viewer.action('attachments_delete', { id: doc.id })).status).toBe(403)
    expect((await viewer.action('attachments_update', { id: doc.id, title: 'Non' })).status).toBe(403)
  })

  it('updates the description and deletes the document with its file', async () => {
    const created = await admin.ok('attachments_create', { childId, title: 'Résultat', fileName: 'r.pdf', contentBase64: b64(PDF) })
    const updated = await admin.ok('attachments_update', { id: created.id, title: 'Bilan sanguin', category: 'resultat', date: '2026-10-01', note: 'À montrer au médecin' })
    expect(updated).toMatchObject({ title: 'Bilan sanguin', category: 'resultat', date: '2026-10-01', note: 'À montrer au médecin', mime: 'application/pdf' })

    await admin.ok('attachments_delete', { id: created.id })
    expect((await download(admin, created.url)).status).toBe(404)
    expect((await admin.action('attachments_get', { id: created.id })).status).toBe(404)
  })

  it('removes the documents of a deleted child', async () => {
    const other = (await admin.ok('children_create', { firstName: 'Éphémère', birthDate: '2025-01-01' })).id
    const doc = await admin.ok('attachments_create', { childId: other, title: 'Doc', fileName: 'd.pdf', contentBase64: b64(PDF) })
    await admin.ok('children_delete', { id: other })
    expect((await download(admin, doc.url)).status).toBe(404)
  })

  it('offers the same documents through MCP', async () => {
    const mcp = new Client()
    mcp.bearer = (await admin.ok('tokens_create', { name: 'Documents' })).token
    const names = (await mcp.mcp('tools/list')).body.result.tools.map((t: any) => t.name)
    expect(names).toEqual(expect.arrayContaining(['attachments_list', 'attachments_get', 'attachments_create', 'attachments_update', 'attachments_delete', 'contacts_list', 'contacts_create']))
    const listed = await mcp.tool('attachments_list', { childId })
    expect(listed.isError).toBe(false)
    expect(listed.data.length).toBeGreaterThan(0)
  })
})
