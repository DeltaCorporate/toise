import { describe, expect, it } from 'vitest'
import {
  PATHWAY_SOURCES, PATHWAY_STAGES, PATHWAY_STEPS, STEP_BY_KEY,
  ageInMonths, ageWindowLabel, dateAtAge, stageOf, stepState,
} from '~~/shared/pathway'
import type { PathwayStep } from '~~/shared/pathway'
import { RESOURCE_BY_KEY } from '~~/shared/resources'

const step = (over: Partial<PathwayStep>): PathwayStep => ({
  key: 'x', category: 'exam', title: 'X', from: 2, to: 3, level: 'obligatoire', kind: 'action', source: 'examens', ...over,
})

describe('reference data integrity', () => {
  it('has unique, stable-looking keys', () => {
    const keys = PATHWAY_STEPS.map(s => s.key)
    expect(new Set(keys).size).toBe(keys.length)
    for (const k of keys) expect(k).toMatch(/^[a-z0-9]+(-[a-z0-9]+)+$/)
  })

  it('gives every step a known source with an https link', () => {
    for (const s of PATHWAY_STEPS) expect(PATHWAY_SOURCES[s.source], `source of ${s.key}`).toBeDefined()
    for (const src of Object.values(PATHWAY_SOURCES)) {
      expect(src.label.length).toBeGreaterThan(5)
      expect(src.url).toMatch(/^https:\/\//)
    }
  })

  it('has coherent age windows between birth and 18 years', () => {
    for (const s of PATHWAY_STEPS) {
      expect(s.from, s.key).toBeGreaterThanOrEqual(0)
      expect(s.to, s.key).toBeGreaterThan(s.from)
      expect(s.from, s.key).toBeLessThan(18 * 12)
      if (s.catchUpTo != null) expect(s.catchUpTo, s.key).toBeGreaterThanOrEqual(s.to)
    }
  })

  it('places every step in a stage, and stages cover 0 to 18 years without gaps', () => {
    for (const s of PATHWAY_STEPS) expect(PATHWAY_STAGES).toContain(stageOf(s))
    expect(PATHWAY_STAGES[0]!.from).toBe(0)
    for (let i = 1; i < PATHWAY_STAGES.length; i++) expect(PATHWAY_STAGES[i]!.from).toBe(PATHWAY_STAGES[i - 1]!.to)
    expect(PATHWAY_STAGES.at(-1)!.to).toBeGreaterThanOrEqual(18 * 12)
  })

  it('only creates health-record entries that the record type accepts', () => {
    for (const s of PATHWAY_STEPS) {
      if (!s.record) continue
      const resource = RESOURCE_BY_KEY[s.record.type]
      expect(resource, s.key).toBeDefined()
      const fields = new Map(resource!.fields.map(f => [f.name, f]))
      for (const [name, value] of Object.entries(s.record.values)) {
        const field = fields.get(name)
        expect(field, `${s.key}: field ${name}`).toBeDefined()
        if (field!.type === 'select') expect(field!.options!.map(o => o.value), `${s.key}: ${name}`).toContain(value)
        expect(value.length, `${s.key}: ${name}`).toBeLessThanOrEqual(300)
      }
      // The completion date fills the only other required field.
      const required = resource!.fields.filter(f => f.required && f.name !== 'date').map(f => f.name)
      for (const name of required) expect(Object.keys(s.record.values), `${s.key} must set ${name}`).toContain(name)
    }
  })

  it('never lets advice carry a record, a catch-up age or a tick', () => {
    for (const s of PATHWAY_STEPS.filter(s => s.kind === 'advice')) {
      expect(s.record, s.key).toBeUndefined()
      expect(s.catchUpTo, s.key).toBeUndefined()
    }
  })

  it('writes titles and details for parents', () => {
    for (const s of PATHWAY_STEPS) {
      expect(s.title.trim(), s.key).toBe(s.title)
      expect(s.title.length, s.key).toBeGreaterThan(3)
      expect(s.title.length, s.key).toBeLessThanOrEqual(90)
      if (s.detail) expect(s.detail.trim().length, s.key).toBeGreaterThan(20)
      if (s.kind === 'advice') expect(s.detail, `${s.key} needs a detail`).toBeTruthy()
    }
  })

  it('contains the 20 mandatory examinations, all marked mandatory', () => {
    const exams = PATHWAY_STEPS.filter(s => s.category === 'exam')
    expect(exams).toHaveLength(20)
    expect(exams.every(s => s.level === 'obligatoire' && s.kind === 'action')).toBe(true)
    // Three of them come with a health certificate: first week, 8 months, 24 months.
    expect(exams.filter(s => s.detail?.includes('certificat de santé'))).toHaveLength(3)
  })

  it('exposes steps by key', () => {
    expect(STEP_BY_KEY['exam-m8']?.title).toContain('8 mois')
    expect(Object.keys(STEP_BY_KEY)).toHaveLength(PATHWAY_STEPS.length)
  })
})

describe('stepState', () => {
  it('follows an action through its life', () => {
    const s = step({ from: 2, to: 3 })
    expect(stepState(s, 1, false)).toBe('upcoming')
    expect(stepState(s, 2, false)).toBe('due')
    expect(stepState(s, 3, false)).toBe('due')
    expect(stepState(s, 3.1, false)).toBe('unknown')
    expect(stepState(s, 1, true)).toBe('done')
    expect(stepState(s, 50, true)).toBe('done')
  })

  it('asks to catch up only while it is still useful', () => {
    const s = step({ from: 2, to: 3, catchUpTo: 60 })
    expect(stepState(s, 30, false)).toBe('late')
    expect(stepState(s, 60, false)).toBe('late')
    expect(stepState(s, 61, false)).toBe('unknown')
  })

  it('never chases a step that only concerns some children', () => {
    const s = step({ level: 'cible', from: 1, to: 2, catchUpTo: 180 })
    expect(stepState(s, 1.5, false)).toBe('due')
    expect(stepState(s, 12, false)).toBe('unknown')
  })

  it('watches a developmental landmark for a year after its expected age', () => {
    const s = step({ kind: 'milestone', level: 'repere', from: 12, to: 18 })
    expect(stepState(s, 11, false)).toBe('upcoming')
    expect(stepState(s, 15, false)).toBe('due')
    expect(stepState(s, 20, false)).toBe('late')
    expect(stepState(s, 31, false)).toBe('unknown')
    expect(stepState(s, 20, true)).toBe('done')
  })

  it('shows advice during its period only, ticked or not', () => {
    const s = step({ kind: 'advice', level: 'recommande', from: 0, to: 36 })
    expect(stepState(s, 10, false)).toBe('current')
    expect(stepState(s, 10, true)).toBe('current')
    expect(stepState(s, 40, false)).toBe('past')
    expect(stepState(step({ kind: 'advice', from: 36, to: 72 }), 10, false)).toBe('upcoming')
  })
})

describe('ages and dates', () => {
  it('computes an age in months', () => {
    expect(ageInMonths('2024-01-01', new Date('2024-01-01T00:00:00'))).toBe(0)
    expect(ageInMonths('2024-01-01', new Date('2025-01-01T00:00:00'))).toBeCloseTo(12, 0)
    expect(ageInMonths('2020-06-15', new Date('2026-06-15T00:00:00'))).toBeCloseTo(72, 0)
  })

  it('finds the calendar date at a given age', () => {
    expect(dateAtAge('2024-03-12', 0)).toBe('2024-03-12')
    expect(dateAtAge('2024-03-12', 2)).toBe('2024-05-12')
    expect(dateAtAge('2024-03-12', 12)).toBe('2025-03-12')
    expect(dateAtAge('2024-03-12', 72)).toBe('2030-03-12')
    // A quarter of a month is about a week.
    expect(dateAtAge('2024-03-12', 0.25)).toBe('2024-03-20')
  })

  it('words an age window', () => {
    expect(ageWindowLabel({ from: 9, to: 15 })).toBe('entre 9 et 15 mois')
    expect(ageWindowLabel({ from: 36, to: 48 })).toBe('entre 3 et 4 ans')
    expect(ageWindowLabel({ from: 0, to: 12 })).toBe('avant 12 mois')
    expect(ageWindowLabel({ from: 8, to: 8.5 })).toBe('à 8 mois')
    expect(ageWindowLabel({ from: 0, to: 0.25 })).toBe('à la naissance')
  })
})
