// Growth references: where a measure sits among children of the same age and sex.
// Reference tables in growth-data.ts (World Health Organization); this file holds the arithmetic,
// shared by the chart, the server action and the tests.
import { GROWTH_LMS } from './growth-data'
import type { GrowthMetric, LmsRow } from './growth-data'

export type { GrowthMetric }

export const GROWTH_SOURCE = {
  label: 'Références de croissance de l\'OMS (standards 2006 de 0 à 5 ans, référence 2007 de 5 à 19 ans)',
  url: 'https://www.who.int/tools/child-growth-standards',
  notice: 'Repères de l\'Organisation mondiale de la santé. Ce ne sont pas les courbes du carnet de santé français, qui sont un peu plus hautes. Seul le médecin interprète la croissance d\'un enfant, sur plusieurs mesures.',
}

/** The percentile lines drawn on the chart, with their z-score. */
export const REFERENCE_LINES = [
  { percentile: 3, z: -1.88079 },
  { percentile: 15, z: -1.03643 },
  { percentile: 50, z: 0 },
  { percentile: 85, z: 1.03643 },
  { percentile: 97, z: 1.88079 },
]

const DAYS_PER_MONTH = 30.4375

export function monthsBetween(birthDate: string, date: string): number {
  return (new Date(`${date.slice(0, 10)}T12:00:00`).getTime() - new Date(`${birthDate}T12:00:00`).getTime()) / (86400000 * DAYS_PER_MONTH)
}

const rowsOf = (sex: string | null | undefined, metric: GrowthMetric): LmsRow[] | null =>
  sex === 'M' || sex === 'F' ? GROWTH_LMS[sex][metric] : null

/** Last age, in months, covered by the reference for this metric; null without a known sex. */
export function referenceEnd(sex: string | null | undefined, metric: GrowthMetric): number | null {
  const rows = rowsOf(sex, metric)
  return rows ? rows[rows.length - 1]![0] : null
}

/** L, M and S at an age, interpolated between two rows; null outside the reference. */
export function lmsAt(sex: string | null | undefined, metric: GrowthMetric, months: number): { l: number, m: number, s: number } | null {
  const rows = rowsOf(sex, metric)
  if (!rows || !(months >= 0) || months > rows[rows.length - 1]![0]) return null
  let i = rows.findIndex(r => r[0] >= months)
  if (i <= 0) i = 1
  const a = rows[i - 1]!, b = rows[i]!
  // Length (lying) and height (standing) are two different measures: no blending across 24 months.
  // Between 23 and 24 months the last length row is kept; the height table starts at 24 months exactly.
  const t = a[0] === 23 && b[0] === 24 ? (months >= 24 ? 1 : 0) : (months - a[0]) / (b[0] - a[0])
  const mix = (k: 1 | 2 | 3) => a[k] + (b[k] - a[k]) * t
  return { l: mix(1), m: mix(2), s: mix(3) }
}

/** The measure of a child sitting at `z` standard deviations from the median. */
export function valueAtZ({ l, m, s }: { l: number, m: number, s: number }, z: number): number {
  return Math.abs(l) < 1e-6 ? m * Math.exp(s * z) : m * (1 + l * s * z) ** (1 / l)
}

export function zOf({ l, m, s }: { l: number, m: number, s: number }, value: number): number {
  return Math.abs(l) < 1e-6 ? Math.log(value / m) / s : ((value / m) ** l - 1) / (l * s)
}

/** Standard normal cumulative distribution (Abramowitz and Stegun 26.2.17). */
function normalCdf(z: number): number {
  const t = 1 / (1 + 0.2316419 * Math.abs(z))
  const d = 0.3989422804014327 * Math.exp(-z * z / 2)
  const p = d * t * (0.319381530 + t * (-0.356563782 + t * (1.781477937 + t * (-1.821255978 + t * 1.330274429))))
  return z >= 0 ? 1 - p : p
}

/**
 * Where a measure sits for the age and sex: z-score and percentile (1 to 99).
 * Null when the sex is unknown, the age is outside the reference, or the value is not usable.
 */
export function growthPosition(sex: string | null | undefined, metric: GrowthMetric, months: number, value: number | null | undefined) {
  if (value == null || !(value > 0)) return null
  const lms = lmsAt(sex, metric, months)
  if (!lms) return null
  const z = zOf(lms, value)
  if (!Number.isFinite(z)) return null
  return { z: Math.round(z * 100) / 100 + 0, percentile: Math.min(99, Math.max(1, Math.round(normalCdf(z) * 100))) }
}

/** Points of the reference lines up to `maxMonths`, for drawing. */
export function referenceCurves(sex: string | null | undefined, metric: GrowthMetric, maxMonths: number) {
  const end = referenceEnd(sex, metric)
  if (end == null) return []
  const last = Math.min(maxMonths, end)
  const step = last <= 36 ? 0.5 : last <= 96 ? 1 : 3
  const ages: number[] = []
  for (let m = 0; m < last; m += step) ages.push(m)
  ages.push(last)
  ages.sort((a, b) => a - b)
  return REFERENCE_LINES.map(line => ({
    ...line,
    points: ages.filter(m => m <= last).map(m => ({ x: m, y: valueAtZ(lmsAt(sex, metric, m)!, line.z) })),
  }))
}
