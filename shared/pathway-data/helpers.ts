import type { PathwayStep } from '../pathway'

const unit = (m: number) => (m >= 24 && m % 12 === 0 ? `${m / 12} ans` : `${m} mois`)

/** A step expected "at" a given age: the window runs for `span` months, the wording stays "à N mois". */
export function at(months: number, span = 1): Pick<PathwayStep, 'from' | 'to' | 'ageLabel'> {
  return { from: months, to: months + span, ageLabel: `à ${unit(months)}` }
}

/** A step expected between two ages, both in months. */
export function between(from: number, to: number, label?: string): Pick<PathwayStep, 'from' | 'to' | 'ageLabel'> {
  return { from, to, ...(label ? { ageLabel: label } : {}) }
}

export const years = (n: number) => n * 12

/** Weeks of age expressed in months, for limits the official calendar gives in weeks. */
export const weeks = (n: number) => Math.round((n * 7 / 30.4375) * 100) / 100
