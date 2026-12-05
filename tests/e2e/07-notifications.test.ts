import { beforeAll, describe, expect, it } from 'vitest'
import type { Client } from './helpers'
import { adminClient, bornMonthsAgo, daysAgo, isoDate, userClient } from './helpers'

let admin: Client
const inDays = (n: number) => daysAgo(-n)
const about = (items: any[], childId: number) => items.filter(n => n.childId === childId)
const list = async (c: Client) => (await c.ok('notifications_list', { limit: 200 })).items

beforeAll(async () => {
  admin = await adminClient()
})

describe('reminders from the pathway', () => {
  it('reminds what is due now, once, with a link to the pathway', async () => {
    const { client: parent } = await userClient(admin, 'member')
    const childId = (await parent.ok('children_create', { firstName: 'Rappel', birthDate: bornMonthsAgo(8) })).id

    const first = await parent.ok('notifications_check')
    expect(first.created).toBeGreaterThan(0)
    const mine = about(await list(parent), childId)
    const exam = mine.find(n => n.key === `pathway:${childId}:exam-m8:due`)
    expect(exam).toMatchObject({ kind: 'pathway_due', title: 'Rappel : Examen de 8 mois', url: `/children/${childId}?tab=pathway`, readAt: null })
    expect(exam.body).toMatch(/^Étape obligatoire, à faire avant le \d{2}\/\d{2}\/\d{4}\.$/)

    // Running again changes nothing: no duplicates.
    const before = mine.length
    await parent.ok('notifications_check')
    expect(about(await list(parent), childId)).toHaveLength(before)
  })

  it('stays quiet about history, targeted steps and developmental landmarks', async () => {
    const { client: parent } = await userClient(admin, 'member')
    const childId = (await parent.ok('children_create', { firstName: 'Silence', birthDate: bornMonthsAgo(8) })).id
    await parent.ok('notifications_check')
    const keys = about(await list(parent), childId).map(n => n.key)
    // The 2-month vaccine was missed half a year ago: shown in the pathway, not pushed.
    expect(keys).not.toContain(`pathway:${childId}:vac-hexa-1:late`)
    expect(keys.some(k => k.includes(':vac-bcg:'))).toBe(false)
    expect(keys.some(k => k.includes(':dev-'))).toBe(false)
    expect(keys.some(k => k.includes(':adv-'))).toBe(false)
  })

  it('reminds a step that has just become catchable', async () => {
    const { client: parent } = await userClient(admin, 'member')
    // 3 months and a few days old: the 2-month vaccine window closed days ago.
    const birth = new Date()
    birth.setMonth(birth.getMonth() - 3)
    birth.setDate(birth.getDate() - 5)
    const childId = (await parent.ok('children_create', { firstName: 'Retard', birthDate: isoDate(birth) })).id
    await parent.ok('notifications_check')
    const late = about(await list(parent), childId).find(n => n.key === `pathway:${childId}:vac-hexa-1:late`)
    expect(late).toMatchObject({ kind: 'pathway_late' })
    expect(late.title).toMatch(/à rattraper$/)
  })

  it('does not remind a step that is already ticked', async () => {
    const { client: parent } = await userClient(admin, 'member')
    const childId = (await parent.ok('children_create', { firstName: 'Fait', birthDate: bornMonthsAgo(8) })).id
    await parent.ok('pathway_complete', { childId, stepKey: 'exam-m8' })
    await parent.ok('notifications_check')
    expect(about(await list(parent), childId).map(n => n.key)).not.toContain(`pathway:${childId}:exam-m8:due`)
  })

  it('creates each user their own copy', async () => {
    const { client: a } = await userClient(admin, 'member')
    const { client: b } = await userClient(admin, 'viewer')
    const childId = (await a.ok('children_create', { firstName: 'Partagé', birthDate: bornMonthsAgo(8) })).id
    await a.ok('notifications_check')
    const key = `pathway:${childId}:exam-m8:due`
    const forA = (await list(a)).find(n => n.key === key)
    const forB = (await list(b)).find(n => n.key === key)
    expect(forA.id).not.toBe(forB.id)
    // Reading one's copy does not read the other's.
    await a.ok('notifications_read', { id: forA.id })
    expect((await list(b)).find(n => n.key === key).readAt).toBeNull()
    expect((await b.action('notifications_read', { id: forA.id })).body).toEqual({ read: 0 })
  })
})

describe('vaccine booster dates', () => {
  it('reminds a week before, then on the day', async () => {
    const { client: parent } = await userClient(admin, 'member')
    const childId = (await parent.ok('children_create', { firstName: 'Rappel vaccin', birthDate: bornMonthsAgo(30) })).id
    const soon = await parent.ok('vaccinations_create', { childId, date: daysAgo(300), vaccine: 'Vaccin A', nextDueDate: inDays(5) })
    const today = await parent.ok('vaccinations_create', { childId, date: daysAgo(300), vaccine: 'Vaccin B', nextDueDate: inDays(0) })
    await parent.ok('vaccinations_create', { childId, date: daysAgo(300), vaccine: 'Vaccin C', nextDueDate: inDays(40) })
    await parent.ok('vaccinations_create', { childId, date: daysAgo(300), vaccine: 'Vaccin D', nextDueDate: daysAgo(3) })

    await parent.ok('notifications_check')
    const boosters = about(await list(parent), childId).filter(n => n.kind === 'booster')
    expect(boosters.map(n => n.key).sort()).toEqual([`booster:${soon.id}:${inDays(5)}:7`, `booster:${today.id}:${inDays(0)}:0`].sort())
    expect(boosters.find(n => n.key.endsWith(':0')).title).toBe('Rappel vaccin : rappel Vaccin B aujourd\'hui')
    expect(boosters.find(n => n.key.endsWith(':7')).url).toBe(`/children/${childId}?tab=vaccinations`)
  })
})

describe('reading and preferences', () => {
  it('counts unread reminders and marks them read', async () => {
    const { client: parent } = await userClient(admin, 'member')
    await parent.ok('children_create', { firstName: 'Lecture', birthDate: bornMonthsAgo(8) })
    await parent.ok('notifications_check')
    // Every user is reminded about every child, including those created by other tests.
    const all = { limit: 200 }
    const before = await parent.ok('notifications_list', all)
    expect(before.unread).toBeGreaterThan(0)
    expect(before.unread).toBe(before.items.filter((n: any) => !n.readAt).length)

    expect(await parent.ok('notifications_read', { id: before.items[0].id })).toEqual({ read: 1 })
    expect((await parent.ok('notifications_list')).unread).toBe(before.unread - 1)
    expect((await parent.ok('notifications_list', { ...all, unreadOnly: true })).items.map((n: any) => n.id)).not.toContain(before.items[0].id)

    await parent.ok('notifications_read')
    expect((await parent.ok('notifications_list')).unread).toBe(0)
  })

  it('respects what each user switched off', async () => {
    const { client: parent } = await userClient(admin, 'member')
    expect(await parent.ok('notifications_settings_get')).toMatchObject({ pathway: true, boosters: true, devices: [] })
    expect(await parent.ok('notifications_settings_update', { pathway: false })).toEqual({ pathway: false, boosters: true })

    const childId = (await parent.ok('children_create', { firstName: 'Préférences', birthDate: bornMonthsAgo(8) })).id
    await parent.ok('vaccinations_create', { childId, date: daysAgo(100), vaccine: 'Vaccin', nextDueDate: inDays(3) })
    await parent.ok('notifications_check')
    const mine = about(await list(parent), childId)
    expect(mine.map(n => n.kind)).toEqual(['booster'])
    // The administrator kept the defaults and does get the pathway reminder.
    expect((await list(admin)).map(n => n.key)).toContain(`pathway:${childId}:exam-m8:due`)
  })

  it('creates a test reminder', async () => {
    const { client: parent } = await userClient(admin, 'member')
    expect(await parent.ok('notifications_test')).toEqual({ devices: 0 })
    expect((await list(parent))[0]).toMatchObject({ kind: 'test', title: 'Les notifications fonctionnent' })
  })
})

describe('push subscriptions', () => {
  const subscription = (n: number) => ({
    endpoint: `https://push.example.test/send/${n}-${Date.now()}`,
    keys: { p256dh: 'BKJ0Jq3yR7b1m0dQ2Yy8u6Yb0kq3zQJ2v8Hk1L9o6a8F2nD5s7W3xE1cV4bN6mQ8', auth: 'aB3dE5gH7jK9mN1pQ3sT5v' },
  })

  it('serves a stable public key', async () => {
    const a = await admin.ok('push_public_key')
    expect(a.publicKey).toMatch(/^[A-Za-z0-9_-]{80,}$/)
    expect(await admin.ok('push_public_key')).toEqual(a)
  })

  it('stores a device, lists it and removes it', async () => {
    const { client: parent } = await userClient(admin, 'member')
    const sub = subscription(1)
    const stored = await parent.ok('push_subscribe', { ...sub, label: 'Chrome sur Mac' })
    expect((await parent.ok('notifications_settings_get')).devices).toEqual([expect.objectContaining({ id: stored.id, label: 'Chrome sur Mac' })])
    // The keys are never sent back.
    expect(JSON.stringify(await parent.ok('notifications_settings_get'))).not.toContain(sub.keys.auth)

    expect((await admin.action('push_unsubscribe', { id: stored.id })).status).toBe(404)
    await parent.ok('push_unsubscribe', { endpoint: sub.endpoint })
    expect((await parent.ok('notifications_settings_get')).devices).toEqual([])
    expect((await parent.action('push_unsubscribe', {})).status).toBe(400)
  })

  it('moves a browser to whoever signs in on it', async () => {
    const { client: a } = await userClient(admin, 'member')
    const { client: b } = await userClient(admin, 'member')
    const sub = subscription(2)
    await a.ok('push_subscribe', sub)
    await b.ok('push_subscribe', sub)
    expect((await a.ok('notifications_settings_get')).devices).toEqual([])
    expect((await b.ok('notifications_settings_get')).devices).toHaveLength(1)
  })

  it('rejects subscriptions that are not https push endpoints', async () => {
    const good = subscription(3)
    expect((await admin.action('push_subscribe', { ...good, endpoint: 'http://push.example.test/x' })).status).toBe(400)
    expect((await admin.action('push_subscribe', { ...good, endpoint: 'not-a-url' })).status).toBe(400)
    expect((await admin.action('push_subscribe', { endpoint: good.endpoint })).status).toBe(400)
  })
})
