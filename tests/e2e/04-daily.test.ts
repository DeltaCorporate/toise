import { beforeAll, describe, expect, it } from 'vitest'
import { addDays, localDateTime } from '~~/shared/daily'
import type { Client } from './helpers'
import { adminClient } from './helpers'

let admin: Client
const today = localDateTime().slice(0, 10)
const yesterday = addDays(today, -1)
const baby = async (feedingMode?: string) =>
  (await admin.ok('children_create', { firstName: 'Bébé', birthDate: addDays(today, -20), ...(feedingMode ? { feedingMode } : {}) })).id

beforeAll(async () => {
  admin = await adminClient()
})

describe('daily log', () => {
  it('records feeds, nappies and crying, and totals the day', async () => {
    const id = await baby('mixte')
    await admin.ok('daily_create', { childId: id, kind: 'tetee', at: `${today}T02:10`, side: 'gauche', durationMin: 15 })
    await admin.ok('daily_create', { childId: id, kind: 'biberon', at: `${today}T05:40`, volumeMl: 90, milk: 'infantile' })
    await admin.ok('daily_create', { childId: id, kind: 'couche', at: `${today}T06:00`, urine: true, stool: true, stoolAspect: 'molle' })
    await admin.ok('daily_create', { childId: id, kind: 'pleurs', at: `${today}T07:00`, durationMin: 20 })
    await admin.ok('daily_create', { childId: id, kind: 'biberon', at: `${yesterday}T18:00`, volumeMl: 120 })

    const day = await admin.ok('daily_list', { childId: id, date: today })
    expect(day.feedingMode).toBe('mixte')
    expect(day.summary).toMatchObject({ feeds: 2, breastfeeds: 1, breastMinutes: 15, bottles: 1, bottleMl: 90, nappies: 1, urines: 1, stools: 1, cries: 1, cryMinutes: 20 })
    expect(day.entries.map((e: any) => e.label)).toEqual(['20 min', 'Urines et selles (molles)', '90 ml · Lait infantile', 'Sein gauche · 15 min'])
    expect(day.lastFeed).toMatchObject({ kind: 'biberon', at: `${today}T05:40` })

    const stats = await admin.ok('daily_stats', { childId: id, days: 2 })
    expect(stats.map((s: any) => [s.date, s.bottles, s.bottleMl])).toEqual([[today, 1, 90], [yesterday, 1, 120]])
  })

  it('defaults to now and to today', async () => {
    const id = await baby()
    const created = await admin.ok('daily_create', { childId: id, kind: 'biberon', volumeMl: 60 })
    expect(created.at.slice(0, 10)).toBe(today)
    expect((await admin.ok('daily_list', { childId: id })).entries).toHaveLength(1)
  })

  it('keeps only the fields of the entry kind', async () => {
    const id = await baby()
    const bottle = await admin.ok('daily_create', { childId: id, kind: 'biberon', volumeMl: 90, side: 'gauche', urine: true, durationMin: 10 })
    expect(bottle).toMatchObject({ volumeMl: 90, side: null, urine: null, durationMin: null })
    const nappy = await admin.ok('daily_create', { childId: id, kind: 'couche', urine: true, stoolAspect: 'dure' })
    expect(nappy).toMatchObject({ urine: true, stool: false, stoolAspect: null })
  })

  it('validates entries', async () => {
    const id = await baby()
    expect((await admin.action('daily_create', { childId: id, kind: 'couche' })).status).toBe(400)
    expect((await admin.action('daily_create', { childId: id, kind: 'biberon', volumeMl: 9000 })).status).toBe(400)
    expect((await admin.action('daily_create', { childId: id, kind: 'tetee', durationMin: 0 })).status).toBe(400)
    expect((await admin.action('daily_create', { childId: id, kind: 'sieste' })).status).toBe(400)
    expect((await admin.action('daily_create', { childId: id, kind: 'biberon', at: 'ce matin' })).status).toBe(400)
    expect((await admin.action('daily_create', { childId: 999999, kind: 'biberon', volumeMl: 90 })).status).toBe(404)
  })

  it('updates and deletes an entry', async () => {
    const id = await baby()
    const feed = await admin.ok('daily_create', { childId: id, kind: 'tetee', at: `${today}T03:00`, side: 'gauche', durationMin: 10 })
    const updated = await admin.ok('daily_update', { id: feed.id, durationMin: 12, note: 'S\'est endormi' })
    expect(updated).toMatchObject({ side: 'gauche', durationMin: 12, note: 'S\'est endormi', label: 'Sein gauche · 12 min' })
    await admin.ok('daily_delete', { id: feed.id })
    expect((await admin.action('daily_update', { id: feed.id, durationMin: 5 })).status).toBe(404)
    expect((await admin.action('daily_delete', { id: feed.id })).status).toBe(404)
  })
})

describe('sleep', () => {
  it('splits a night between the two days it covers', async () => {
    const id = await baby()
    await admin.ok('daily_create', { childId: id, kind: 'sommeil', at: `${yesterday}T21:30`, endAt: `${today}T00:30` })
    const [d0, d1] = await admin.ok('daily_stats', { childId: id, days: 2 })
    expect([d0.date, d0.sleepMinutes, d0.sleeps]).toEqual([today, 30, 1])
    expect([d1.date, d1.sleepMinutes, d1.sleeps]).toEqual([yesterday, 150, 1])
    // The night appears on both days.
    expect((await admin.ok('daily_list', { childId: id, date: today })).entries).toHaveLength(1)
    expect((await admin.ok('daily_list', { childId: id, date: yesterday })).entries).toHaveLength(1)
  })

  it('tracks one sleep in progress until the wake-up is recorded', async () => {
    const id = await baby()
    const start = localDateTime(new Date(Date.now() - 40 * 60000))
    const sleep = await admin.ok('daily_create', { childId: id, kind: 'sommeil', at: start })
    expect(sleep.endAt).toBeNull()
    expect(sleep.label).toMatch(/^En cours depuis/)
    expect((await admin.ok('daily_list', { childId: id })).ongoingSleep?.id).toBe(sleep.id)
    expect((await admin.action('daily_create', { childId: id, kind: 'sommeil' })).status).toBe(409)

    const woke = await admin.ok('daily_update', { id: sleep.id, endAt: localDateTime() })
    expect(woke.label).toMatch(/^jusqu'à/)
    expect((await admin.ok('daily_list', { childId: id })).ongoingSleep).toBeNull()
    expect((await admin.action('daily_create', { childId: id, kind: 'sommeil' })).status).toBe(200)
  })

  it('rejects a wake-up before the start, and sleeps longer than a day', async () => {
    const id = await baby()
    expect((await admin.action('daily_create', { childId: id, kind: 'sommeil', at: `${today}T12:00`, endAt: `${today}T11:00` })).status).toBe(400)
    expect((await admin.action('daily_create', { childId: id, kind: 'sommeil', at: `${addDays(today, -3)}T00:00`, endAt: `${yesterday}T12:00` })).status).toBe(400)
  })
})
