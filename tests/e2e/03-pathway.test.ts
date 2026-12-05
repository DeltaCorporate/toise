import { beforeAll, describe, expect, it } from 'vitest'
import { PATHWAY_STEPS, appliesTo } from '~~/shared/pathway'
import type { Client } from './helpers'
import { adminClient, bornMonthsAgo, daysAgo } from './helpers'

let admin: Client
const child = async (months: number) => (await admin.ok('children_create', { firstName: `Parcours ${months}`, birthDate: bornMonthsAgo(months) })).id
const byKey = (p: any) => Object.fromEntries(p.steps.map((s: any) => [s.key, s]))

beforeAll(async () => {
  admin = await adminClient()
})

describe('pathway of a child', () => {
  it('returns every reference step with a state, a wording and a source', async () => {
    const p = await admin.ok('pathway_get', { childId: await child(8) })
    expect(p.steps.length).toBe(PATHWAY_STEPS.filter(s => appliesTo(s, p.child.birthDate)).length)
    expect(p.steps.length).toBeGreaterThan(150)
    expect(p.currentStage).toBe('m7-12')
    expect(p.child.ageMonths).toBeGreaterThan(7.5)
    expect(p.notice).toMatch(/médecin/)
    for (const s of p.steps) {
      expect(s.stateLabel, s.key).toBeTruthy()
      expect(s.ageLabel, s.key).toBeTruthy()
      expect(s.source?.url, s.key).toMatch(/^https:/)
      expect(s.windowStart <= s.windowEnd, s.key).toBe(true)
    }
  })

  it('computes states from the age of the child', async () => {
    const s = byKey(await admin.ok('pathway_get', { childId: await child(8) }))
    expect(s['exam-m8'].state).toBe('due')
    expect(s['exam-m11'].state).toBe('upcoming')
    // A past examination is not chased; a missed mandatory vaccine is.
    expect(s['exam-m2'].state).toBe('unknown')
    expect(s['vac-hexa-1'].state).toBe('late')
    // The first rotavirus dose cannot be caught up at this age.
    expect(s['vac-rota-1'].state).toBe('unknown')
    // BCG only concerns some children: offered during the first year, never chased afterwards.
    expect(s['vac-bcg']).toMatchObject({ state: 'due', level: 'cible', levelLabel: 'Selon situation' })
    expect(s['adv-ecrans-0-3'].state).toBe('current')
    expect(s['adv-ecrans-3-6'].state).toBe('upcoming')
  })

  it('filters what is due now and what comes next', async () => {
    const id = await child(8)
    const todo = await admin.ok('pathway_get', { childId: id, filter: 'todo' })
    expect(todo.steps.length).toBeGreaterThan(0)
    expect(todo.steps.every((s: any) => ['due', 'late', 'current'].includes(s.state))).toBe(true)
    const upcoming = await admin.ok('pathway_get', { childId: id, filter: 'upcoming' })
    expect(upcoming.steps.every((s: any) => s.state === 'upcoming')).toBe(true)
    expect(upcoming.steps.length).toBeLessThanOrEqual(15)
  })

  it('never chases a step that only concerns some children', async () => {
    const s = byKey(await admin.ok('pathway_get', { childId: await child(30) }))
    expect(s['vac-bcg'].state).toBe('unknown')
    expect(s['vac-vrs-naissance'].state).toBe('unknown')
  })

  it('gives a newborn nothing late and an adult nothing due', async () => {
    const newborn = await admin.ok('pathway_get', { childId: await child(0) })
    expect(newborn.steps.filter((s: any) => s.state === 'late')).toEqual([])
    const adult = await admin.ok('pathway_get', { childId: await child(19 * 12) })
    expect(adult.steps.filter((s: any) => s.state === 'due')).toEqual([])
  })
})

describe('rules that depend on the child', () => {
  it('follows the vaccine rules of the birth year', async () => {
    const recent = byKey(await admin.ok('pathway_get', { childId: (await admin.ok('children_create', { firstName: 'Né en 2024', birthDate: '2024-02-10' })).id }))
    expect(recent['vac-menb-1']).toMatchObject({ level: 'obligatoire' })
    expect(recent['vac-menc-1']).toBeUndefined()
    expect(recent['vac-hexa-1'].level).toBe('obligatoire')

    const olderId = (await admin.ok('children_create', { firstName: 'Né en 2021', birthDate: '2021-02-10' })).id
    const older = byKey(await admin.ok('pathway_get', { childId: olderId }))
    expect(older['vac-menb-1']).toBeUndefined()
    expect(older['vac-menc-1'].levelLabel).toBe('Obligatoire')
    expect(older['vac-men-rattrapage-acwy'].level).toBe('recommande')
    // A step that does not concern the child cannot be ticked.
    expect((await admin.action('pathway_complete', { childId: olderId, stepKey: 'vac-menb-1' })).status).toBe(400)

    const before2018 = byKey(await admin.ok('pathway_get', { childId: (await admin.ok('children_create', { firstName: 'Né en 2016', birthDate: '2016-02-10' })).id }))
    expect(before2018['vac-ror-1'].levelLabel).toBe('Recommandé')
  })

  it('uses the corrected age of a premature baby for landmarks, not for vaccines', async () => {
    // Born 6 months ago, 2 months early: 4 months of corrected age.
    const due = new Date()
    due.setMonth(due.getMonth() - 4)
    const p = await admin.ok('pathway_get', {
      childId: (await admin.ok('children_create', { firstName: 'Prématuré', birthDate: bornMonthsAgo(6), dueDate: due.toISOString().slice(0, 10) })).id,
    })
    expect(p.child.correctedAgeMonths).toBeGreaterThan(3.5)
    expect(p.child.correctedAgeMonths).toBeLessThan(4.5)
    const s = byKey(p)
    // At 6 months of real age this landmark would be watched; at 4 months corrected it is still expected.
    expect(s['dev-6-assis-appui'].state).toBe('due')
    expect(s['vac-hexa-2'].state).toBe('late')

    const term = await admin.ok('pathway_get', { childId: await child(6) })
    expect(term.child.correctedAgeMonths).toBeNull()
  })

  it('words landmark states for parents', async () => {
    const s = byKey(await admin.ok('pathway_get', { childId: await child(20) }))
    expect(s['dev-18-marche']).toMatchObject({ state: 'late', stateLabel: 'À surveiller' })
    expect(s['dev-24-court']).toMatchObject({ state: 'due', stateLabel: 'En cours d\'acquisition' })
  })
})

describe('ticking steps', () => {
  it('marks a vaccine done and writes it to the health record', async () => {
    const id = await child(8)
    const date = daysAgo(30)
    const check = await admin.ok('pathway_complete', { childId: id, stepKey: 'vac-hexa-1', date, note: 'Chez le pédiatre' })
    expect(check.record).toMatchObject({ type: 'vaccinations' })

    const s = byKey(await admin.ok('pathway_get', { childId: id }))['vac-hexa-1']
    expect(s).toMatchObject({ state: 'done', doneDate: date, doneNote: 'Chez le pédiatre' })

    const vaccinations = await admin.ok('vaccinations_list', { childId: id })
    expect(vaccinations).toHaveLength(1)
    expect(vaccinations[0]).toMatchObject({ date, dose: '1re dose', note: 'Chez le pédiatre' })
    expect(vaccinations[0].vaccine).toMatch(/Hexavalent/)
  })

  it('writes examinations as visits and landmarks as milestones', async () => {
    const id = await child(13)
    await admin.ok('pathway_complete', { childId: id, stepKey: 'exam-m12', date: daysAgo(10) })
    await admin.ok('pathway_complete', { childId: id, stepKey: 'dev-12-pince', date: daysAgo(40) })
    expect((await admin.ok('visits_list', { childId: id }))[0]).toMatchObject({ kind: 'examen_obligatoire', reason: 'Examen de 12 mois' })
    expect((await admin.ok('milestones_list', { childId: id }))[0].title).toMatch(/pouce et l'index/)
  })

  it('creates no record without a date, or when asked not to', async () => {
    const id = await child(8)
    const noDate = await admin.ok('pathway_complete', { childId: id, stepKey: 'vac-hexa-1' })
    expect(noDate.record).toBeNull()
    const optOut = await admin.ok('pathway_complete', { childId: id, stepKey: 'vac-hexa-2', date: daysAgo(5), createRecord: false })
    expect(optOut.record).toBeNull()
    expect(await admin.ok('vaccinations_list', { childId: id })).toEqual([])
  })

  it('refuses a second tick, advice, unknown steps and bad dates', async () => {
    const id = await child(8)
    await admin.ok('pathway_complete', { childId: id, stepKey: 'exam-m8' })
    expect((await admin.action('pathway_complete', { childId: id, stepKey: 'exam-m8' })).status).toBe(409)
    expect((await admin.action('pathway_complete', { childId: id, stepKey: 'adv-ecrans-0-3' })).status).toBe(400)
    expect((await admin.action('pathway_complete', { childId: id, stepKey: 'no-such-step' })).status).toBe(404)
    expect((await admin.action('pathway_complete', { childId: id, stepKey: 'exam-m5', date: 'hier' })).status).toBe(400)
    expect((await admin.action('pathway_complete', { childId: 999999, stepKey: 'exam-m5' })).status).toBe(404)
  })

  it('unticks a step and keeps the record that was created with it', async () => {
    const id = await child(8)
    await admin.ok('pathway_complete', { childId: id, stepKey: 'vac-hexa-1', date: daysAgo(20) })
    await admin.ok('pathway_uncomplete', { childId: id, stepKey: 'vac-hexa-1' })
    expect(byKey(await admin.ok('pathway_get', { childId: id }))['vac-hexa-1'].state).toBe('late')
    expect(await admin.ok('vaccinations_list', { childId: id })).toHaveLength(1)
    expect((await admin.action('pathway_uncomplete', { childId: id, stepKey: 'vac-hexa-1' })).status).toBe(404)
  })

  it('ticks many past steps at once, skipping advice and steps already done', async () => {
    const id = await child(80)
    await admin.ok('pathway_complete', { childId: id, stepKey: 'exam-m1' })
    const res = await admin.ok('pathway_complete_many', { childId: id, stepKeys: ['exam-m1', 'exam-m2', 'exam-m2', 'exam-m3', 'adv-couchage'] })
    expect(res).toEqual({ completed: 2 })
    const s = byKey(await admin.ok('pathway_get', { childId: id }))
    expect([s['exam-m1'].state, s['exam-m2'].state, s['exam-m3'].state]).toEqual(['done', 'done', 'done'])
    expect(await admin.ok('visits_list', { childId: id })).toEqual([])
    expect((await admin.action('pathway_complete_many', { childId: id, stepKeys: ['nope'] })).status).toBe(404)
  })

  it('keeps ticks separate between children', async () => {
    const a = await child(8), b = await child(8)
    await admin.ok('pathway_complete', { childId: a, stepKey: 'exam-m8' })
    expect(byKey(await admin.ok('pathway_get', { childId: b }))['exam-m8'].state).toBe('due')
  })
})
