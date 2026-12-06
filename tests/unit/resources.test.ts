import { describe, expect, it } from 'vitest'
import { CHILD_FIELDS, RESOURCES, RESOURCE_BY_KEY, ageLabel, bmi, formatDate, num, optionLabel, recordTitle } from '~~/shared/resources'

describe('resource definitions', () => {
  it('declares unique record types with a valid date field', () => {
    const keys = RESOURCES.map(r => r.key)
    expect(new Set(keys).size).toBe(keys.length)
    for (const r of RESOURCES) {
      const names = r.fields.map(f => f.name)
      expect(new Set(names).size, r.key).toBe(names.length)
      expect(names, `${r.key} date field`).toContain(r.dateField)
      // Dated entries are ordered by a date; undated ones (contacts) by a required text field.
      const order = r.fields.find(f => f.name === r.dateField)!
      if (r.undated) expect(order.required, r.key).toBe(true)
      else expect(order.type, r.key).toBe('date')
      for (const f of r.fields.filter(f => f.type === 'select')) expect(f.options?.length, `${r.key}.${f.name}`).toBeGreaterThan(1)
    }
  })

  it('requires a first name and a birth date for a child', () => {
    expect(CHILD_FIELDS.filter(f => f.required).map(f => f.name)).toEqual(['firstName', 'birthDate'])
  })
})

describe('formatting', () => {
  it('formats dates and decimals the French way', () => {
    expect(formatDate('2026-03-05')).toBe('05/03/2026')
    expect(formatDate(null)).toBe('')
    expect(num(13.4)).toBe('13,4')
    expect(num(92)).toBe('92')
  })

  it('labels field values', () => {
    const weight = RESOURCE_BY_KEY.measurements!.fields.find(f => f.name === 'weightKg')!
    const kind = RESOURCE_BY_KEY.visits!.fields.find(f => f.name === 'kind')!
    expect(optionLabel(weight, 9.4)).toBe('9,4 kg')
    expect(optionLabel(kind, 'dentiste')).toBe('Dentiste')
    expect(optionLabel(kind, null)).toBe('')
  })

  it('titles records for the timeline', () => {
    expect(recordTitle('measurements', { weightKg: 13.4, heightCm: 92 })).toBe('13,4 kg · 92 cm')
    expect(recordTitle('measurements', {})).toBe('Mesure')
    expect(recordTitle('vaccinations', { vaccine: 'ROR', dose: '2e dose' })).toBe('ROR — 2e dose')
    expect(recordTitle('visits', { kind: 'pediatre', reason: 'Otite' })).toBe('Pédiatre / généraliste — Otite')
    expect(recordTitle('allergies', { allergen: 'Arachide' })).toBe('Allergie : Arachide')
  })

  it('words an age', () => {
    expect(ageLabel('2026-12-04', '2026-12-04')).toBe('naissance')
    expect(ageLabel('2026-11-13', '2026-12-04')).toBe('21 jours')
    expect(ageLabel('2026-06-04', '2026-12-04')).toBe('6 mois')
    expect(ageLabel('2025-01-04', '2026-12-04')).toBe('23 mois')
    expect(ageLabel('2024-12-04', '2026-12-04')).toBe('2 ans')
    expect(ageLabel('2024-04-04', '2026-12-04')).toBe('2 ans 8 mois')
    expect(ageLabel('2027-01-01', '2026-12-04')).toBe('')
  })
})

describe('body mass index', () => {
  it('divides the weight by the squared height in metres', () => {
    expect(bmi(9.4, 74)).toBe(17.2)
    expect(bmi(20, 110)).toBe(16.5)
  })

  it('needs both measures', () => {
    expect(bmi(null, 74)).toBeNull()
    expect(bmi(9.4, undefined)).toBeNull()
    expect(bmi(9.4, 0)).toBeNull()
  })
})
