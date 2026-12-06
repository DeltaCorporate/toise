import { describe, expect, it } from 'vitest'
import { GROWTH_LMS } from '~~/shared/growth-data'
import { REFERENCE_LINES, growthPosition, lmsAt, monthsBetween, referenceCurves, referenceEnd, valueAtZ } from '~~/shared/growth'

const at = (sex: string, metric: any, months: number, z: number) => valueAtZ(lmsAt(sex, metric, months)!, z)

describe('WHO reference tables', () => {
  it('cover the expected ages, in order, with plausible values', () => {
    for (const sex of ['M', 'F'] as const) {
      expect(referenceEnd(sex, 'weightKg')).toBe(120)
      expect(referenceEnd(sex, 'heightCm')).toBe(228)
      expect(referenceEnd(sex, 'headCm')).toBe(60)
      expect(referenceEnd(sex, 'bmi')).toBe(228)
      for (const [metric, rows] of Object.entries(GROWTH_LMS[sex])) {
        expect(rows[0]![0], metric).toBe(0)
        for (let i = 1; i < rows.length; i++) expect(rows[i]![0], `${sex} ${metric}`).toBeGreaterThan(rows[i - 1]![0])
        for (const [, l, m, s] of rows) {
          expect(Math.abs(l), `${sex} ${metric} L`).toBeLessThan(4)
          expect(m, `${sex} ${metric} M`).toBeGreaterThan(2)
          expect(s, `${sex} ${metric} S`).toBeGreaterThan(0.02)
          expect(s, `${sex} ${metric} S`).toBeLessThan(0.3)
        }
      }
    }
  })

  // Values printed in the z-score tables published by the WHO (columns SD2neg, SD0, SD2).
  it('reproduce the values published by the WHO', () => {
    expect(at('M', 'weightKg', 0, 0)).toBeCloseTo(3.3, 1)
    expect(at('M', 'weightKg', 0, -2)).toBeCloseTo(2.5, 1)
    expect(at('M', 'weightKg', 0, 2)).toBeCloseTo(4.4, 1)
    expect(at('F', 'weightKg', 60, 2)).toBeCloseTo(24.9, 1)
    expect(at('M', 'weightKg', 120, 2)).toBeCloseTo(45.038, 2)
    expect(at('F', 'heightCm', 0, -2)).toBeCloseTo(45.4, 1)
    expect(at('M', 'heightCm', 60, 2)).toBeCloseTo(119.2, 1)
    expect(at('F', 'heightCm', 228, 0)).toBeCloseTo(163.155, 2)
    expect(at('M', 'headCm', 60, -2)).toBeCloseTo(47.7, 1)
    expect(at('F', 'headCm', 0, 2)).toBeCloseTo(36.2, 1)
    expect(at('M', 'bmi', 24, 2)).toBeCloseTo(18.9, 1)
    expect(at('F', 'bmi', 228, 2)).toBeCloseTo(29.67, 2)
  })

  it('switches from the length table to the height table at 24 months', () => {
    // 87.1 cm is the standing height of the WHO table; the length lying down would be 87.8 cm.
    expect(at('M', 'heightCm', 24, 0)).toBeCloseTo(87.1, 1)
    expect(at('M', 'heightCm', 23, 0)).toBeCloseTo(86.9, 1)
    expect(at('M', 'heightCm', 23.5, 0)).toBeCloseTo(86.9, 1)
  })
})

describe('position of a measure', () => {
  it('puts the median at the 50th percentile and the usual lines at theirs', () => {
    const median = lmsAt('F', 'weightKg', 12)!.m
    expect(growthPosition('F', 'weightKg', 12, median)).toEqual({ z: 0, percentile: 50 })
    for (const line of REFERENCE_LINES)
      expect(growthPosition('M', 'heightCm', 30, at('M', 'heightCm', 30, line.z))!.percentile).toBe(line.percentile)
  })

  it('interpolates between two ages', () => {
    const mid = lmsAt('M', 'weightKg', 6.5)!.m
    expect(mid).toBeGreaterThan(lmsAt('M', 'weightKg', 6)!.m)
    expect(mid).toBeLessThan(lmsAt('M', 'weightKg', 7)!.m)
  })

  it('stays silent rather than guess', () => {
    expect(growthPosition(null, 'weightKg', 12, 9)).toBeNull()
    expect(growthPosition('X', 'weightKg', 12, 9)).toBeNull()
    expect(growthPosition('M', 'weightKg', 121, 30)).toBeNull()
    expect(growthPosition('M', 'headCm', 61, 51)).toBeNull()
    expect(growthPosition('M', 'weightKg', -1, 3)).toBeNull()
    expect(growthPosition('M', 'weightKg', 12, 0)).toBeNull()
    expect(growthPosition('M', 'weightKg', 12, null)).toBeNull()
  })

  it('never reports a percentile of 0 or 100', () => {
    expect(growthPosition('M', 'weightKg', 12, 30)!.percentile).toBe(99)
    expect(growthPosition('M', 'weightKg', 12, 4)!.percentile).toBe(1)
  })

  it('counts the age in months between two dates', () => {
    expect(monthsBetween('2024-03-12', '2025-03-12')).toBeCloseTo(12, 1)
    expect(monthsBetween('2024-03-12', '2024-03-12')).toBe(0)
  })
})

describe('reference lines for the chart', () => {
  it('draws five ordered lines up to the age shown, or to the end of the reference', () => {
    const lines = referenceCurves('F', 'weightKg', 36)
    expect(lines.map(l => l.percentile)).toEqual([3, 15, 50, 85, 97])
    for (const l of lines) {
      expect(l.points[0]!.x).toBe(0)
      expect(l.points.at(-1)!.x).toBe(36)
    }
    for (let i = 1; i < lines.length; i++) expect(lines[i]!.points[10]!.y).toBeGreaterThan(lines[i - 1]!.points[10]!.y)
    expect(referenceCurves('M', 'headCm', 120)[0]!.points.at(-1)!.x).toBe(60)
    expect(referenceCurves(null, 'weightKg', 36)).toEqual([])
  })
})
