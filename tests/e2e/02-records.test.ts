import { beforeAll, describe, expect, it } from 'vitest'
import { RESOURCES } from '~~/shared/resources'
import type { FieldDef } from '~~/shared/resources'
import type { Client } from './helpers'
import { adminClient } from './helpers'

let admin: Client
let childId: number

beforeAll(async () => {
  admin = await adminClient()
  childId = (await admin.ok('children_create', { firstName: 'Carnet', lastName: 'Test', birthDate: '2024-03-12', sex: 'F', bloodType: 'O+' })).id
})

/** A valid value for a field, different on the second call so updates can be checked. */
function sample(f: FieldDef, variant = 0) {
  if (f.type === 'date') return variant ? '2025-06-15' : '2025-03-12'
  if (f.type === 'number') return variant ? 12.5 : 9.4
  if (f.type === 'select') return f.options![variant % f.options!.length]!.value
  if (f.type === 'tel') return variant ? '+33 6 12 34 56 78' : '01 23 45 67 89'
  if (f.type === 'email') return variant ? 'autre@example.test' : 'contact@example.test'
  return `${f.label} ${variant}`
}

describe('children', () => {
  it('validates the identity card', async () => {
    expect((await admin.action('children_create', { firstName: 'X' })).status).toBe(400)
    expect((await admin.action('children_create', { firstName: 'X', birthDate: '12/03/2024' })).status).toBe(400)
    expect((await admin.action('children_create', { firstName: 'X', birthDate: '2024-03-12', sex: 'Z' })).status).toBe(400)
    expect((await admin.action('children_get', { id: 999999 })).status).toBe(404)
  })

  it('updates only the fields given, and null clears an optional one', async () => {
    const updated = await admin.ok('children_update', { id: childId, lastName: null, feedingMode: 'mixte' })
    expect(updated).toMatchObject({ firstName: 'Carnet', lastName: null, feedingMode: 'mixte', bloodType: 'O+' })
  })

  it('lists children with their latest measurement', async () => {
    await admin.ok('measurements_create', { childId, date: '2024-06-01', weightKg: 6 })
    await admin.ok('measurements_create', { childId, date: '2025-01-01', weightKg: 9, heightCm: 72 })
    const me = (await admin.ok('children_list')).find((c: any) => c.id === childId)
    expect(me.lastMeasurement).toMatchObject({ date: '2025-01-01', weightKg: 9 })
  })
})

describe.each(RESOURCES.map(r => [r.key, r] as const))('record type %s', (key, resource) => {
  const required = resource.fields.filter(f => f.required)
  const full = () => Object.fromEntries(resource.fields.map(f => [f.name, sample(f)]))

  it('creates, lists, updates and deletes an entry', async () => {
    const created = await admin.ok(`${key}_create`, { childId, ...full() })
    expect(created).toMatchObject({ childId, ...full() })
    expect(created.createdBy).toBeGreaterThan(0)

    const listed = await admin.ok(`${key}_list`, { childId })
    expect(listed.map((r: any) => r.id)).toContain(created.id)

    const optional = resource.fields.find(f => !f.required)!
    const changed = resource.fields.find(f => f.name !== optional.name)!
    const updated = await admin.ok(`${key}_update`, { id: created.id, [optional.name]: null, [changed.name]: sample(changed, 1) })
    expect(updated[optional.name]).toBeNull()
    expect(updated[changed.name]).toEqual(sample(changed, 1))

    expect(await admin.ok(`${key}_delete`, { id: created.id })).toEqual({ ok: true })
    expect((await admin.action(`${key}_delete`, { id: created.id })).status).toBe(404)
    expect((await admin.ok(`${key}_list`, { childId })).map((r: any) => r.id)).not.toContain(created.id)
  })

  it('accepts the required fields alone and rejects a missing one', async () => {
    const minimal = Object.fromEntries(required.map(f => [f.name, sample(f)]))
    const created = await admin.ok(`${key}_create`, { childId, ...minimal })
    await admin.ok(`${key}_delete`, { id: created.id })
    for (const f of required) {
      const { [f.name]: _omitted, ...rest } = minimal
      expect((await admin.action(`${key}_create`, { childId, ...rest })).status, `without ${f.name}`).toBe(400)
    }
  })

  it('rejects invalid values and unknown children', async () => {
    const dateField = resource.fields.find(f => f.type === 'date')
    if (dateField) expect((await admin.action(`${key}_create`, { childId, ...full(), [dateField.name]: '31/12/2024' })).status).toBe(400)
    const select = resource.fields.find(f => f.type === 'select')
    if (select) expect((await admin.action(`${key}_create`, { childId, ...full(), [select.name]: 'does-not-exist' })).status).toBe(400)
    const number = resource.fields.find(f => f.type === 'number')
    if (number) expect((await admin.action(`${key}_create`, { childId, ...full(), [number.name]: -1 })).status).toBe(400)
    expect((await admin.action(`${key}_create`, { childId: 999999, ...full() })).status).toBe(404)
  })
})

describe('child overview', () => {
  it('summarises allergies, current treatments, upcoming boosters and counts', async () => {
    const id = (await admin.ok('children_create', { firstName: 'Synthèse', birthDate: '2023-01-01' })).id
    await admin.ok('allergies_create', { childId: id, allergen: 'Arachide', severity: 'severe' })
    await admin.ok('treatments_create', { childId: id, startDate: '2020-01-01', name: 'Terminé', endDate: '2020-01-10' })
    await admin.ok('treatments_create', { childId: id, startDate: '2026-01-01', name: 'En cours' })
    await admin.ok('vaccinations_create', { childId: id, date: '2024-01-01', vaccine: 'ROR', nextDueDate: '2099-01-01' })
    await admin.ok('vaccinations_create', { childId: id, date: '2023-03-01', vaccine: 'Ancien', nextDueDate: '2023-05-01' })

    const child = await admin.ok('children_get', { id })
    expect(child.counts).toMatchObject({ allergies: 1, treatments: 2, vaccinations: 2, visits: 0 })
    expect(child.allergies.map((a: any) => a.allergen)).toEqual(['Arachide'])
    expect(child.currentTreatments.map((t: any) => t.name)).toEqual(['En cours'])
    expect(child.upcomingVaccinations.map((v: any) => v.vaccine)).toEqual(['ROR'])
  })

  it('orders the timeline from newest to oldest across record types', async () => {
    const id = (await admin.ok('children_create', { firstName: 'Chrono', birthDate: '2023-01-01' })).id
    await admin.ok('milestones_create', { childId: id, date: '2024-02-01', title: 'Premiers pas' })
    await admin.ok('visits_create', { childId: id, date: '2025-05-01', kind: 'pediatre', reason: 'Otite' })
    await admin.ok('measurements_create', { childId: id, date: '2023-06-01', weightKg: 7.2 })
    const timeline = await admin.ok('children_timeline', { id })
    expect(timeline.map((t: any) => t.type)).toEqual(['visits', 'milestones', 'measurements'])
    expect(timeline[0].title).toBe('Pédiatre / généraliste — Otite')
    expect((await admin.ok('children_timeline', { id, limit: 1 }))).toHaveLength(1)
  })

  it('deletes a child together with all their entries', async () => {
    const id = (await admin.ok('children_create', { firstName: 'Supprimé', birthDate: '2023-01-01' })).id
    const m = await admin.ok('measurements_create', { childId: id, date: '2023-06-01', weightKg: 7 })
    await admin.ok('children_delete', { id })
    expect((await admin.action('children_get', { id })).status).toBe(404)
    expect((await admin.action('measurements_update', { id: m.id, weightKg: 8 })).status).toBe(404)
  })
})

describe('growth against the WHO references', () => {
  it('gives each measure a percentile for the age and sex, and computes the BMI', async () => {
    const id = (await admin.ok('children_create', { firstName: 'Courbe', birthDate: '2024-03-12', sex: 'F' })).id
    await admin.ok('measurements_create', { childId: id, date: '2025-03-12', weightKg: 8.9, heightCm: 74, headCm: 44.9 })
    await admin.ok('measurements_create', { childId: id, date: '2024-03-12', weightKg: 3.2 })
    const stats = await admin.ok('growth_stats', { childId: id })
    expect(stats.referenceAvailable).toBe(true)
    expect(stats.reference.url).toMatch(/^https:\/\/www\.who\.int\//)
    expect(stats.measurements.map((m: any) => m.date)).toEqual(['2024-03-12', '2025-03-12'])
    const [birth, oneYear] = stats.measurements
    // Medians of the WHO tables for a girl: 3.2 kg at birth, 8.9 kg and 74 cm at 12 months.
    expect(birth.weightKg.value).toBe(3.2)
    expect(Math.abs(birth.weightKg.percentile - 50)).toBeLessThan(5)
    expect(Math.abs(birth.weightKg.z)).toBeLessThan(0.15)
    expect(birth.heightCm).toBeNull()
    expect(oneYear.ageMonths).toBeCloseTo(12, 0)
    expect(oneYear.weightKg.percentile).toBeGreaterThan(45)
    expect(oneYear.weightKg.percentile).toBeLessThan(55)
    expect(oneYear.heightCm.percentile).toBeGreaterThan(45)
    expect(oneYear.heightCm.percentile).toBeLessThan(55)
    expect(oneYear.bmi.value).toBe(16.3)
    expect(oneYear.bmi.percentile).toBeGreaterThan(30)
    expect(oneYear.bmi.percentile).toBeLessThan(70)
  })

  it('gives the measures without a percentile when the sex is unknown', async () => {
    const id = (await admin.ok('children_create', { firstName: 'Sans sexe', birthDate: '2024-03-12' })).id
    await admin.ok('measurements_create', { childId: id, date: '2024-09-12', weightKg: 7 })
    const stats = await admin.ok('growth_stats', { childId: id })
    expect(stats.referenceAvailable).toBe(false)
    expect(stats.hint).toMatch(/sexe/)
    expect(stats.measurements[0].weightKg).toEqual({ value: 7, z: null, percentile: null })
  })
})

