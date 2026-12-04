// The recommended health and development pathway of a child in France.
// Reference data lives in pathway-data.ts; this file holds the model and the status logic,
// shared by the server (actions, MCP) and the web app.
import { PATHWAY_STEPS } from './pathway-data'

export type PathwayCategory = 'exam' | 'vaccine' | 'screening' | 'dental' | 'development' | 'prevention'

/** obligatoire: required by law · recommande: official recommendation · cible: only for some children · repere: developmental landmark */
export type PathwayLevel = 'obligatoire' | 'recommande' | 'cible' | 'repere'

export interface PathwayStep {
  /** Stable identifier. Never rename once released: completions are stored against it. */
  key: string
  category: PathwayCategory
  title: string
  detail?: string
  /** Age window, in months since birth (fractions allowed: 0.25 ≈ one week). */
  from: number
  to: number
  level: PathwayLevel
  /** Overrides the computed age wording ("à 2 mois"). */
  ageLabel?: string
  /**
   * action: something to do once (exam, injection, appointment)
   * milestone: a skill the child acquires
   * advice: guidance for the period, nothing to tick
   */
  kind: 'action' | 'milestone' | 'advice'
  /** Still worth doing late, until this age in months (vaccine catch-up for instance). */
  catchUpTo?: number
  /** For milestones: when to talk to a doctor. */
  alert?: string
  /** Record created in the health record when the step is marked done with a date. */
  record?: { type: 'visits' | 'vaccinations' | 'milestones', values: Record<string, string> }
  /** Key into PATHWAY_SOURCES. */
  source: string
}

export interface PathwayStage { key: string, label: string, from: number, to: number }

export const PATHWAY_STAGES: PathwayStage[] = [
  { key: 'naissance', label: 'Naissance et premier mois', from: 0, to: 1 },
  { key: 'm1-3', label: '1 à 3 mois', from: 1, to: 4 },
  { key: 'm4-6', label: '4 à 6 mois', from: 4, to: 7 },
  { key: 'm7-12', label: '7 à 12 mois', from: 7, to: 13 },
  { key: 'm13-24', label: '13 à 24 mois', from: 13, to: 25 },
  { key: 'a2-3', label: '2 et 3 ans', from: 25, to: 48 },
  { key: 'a4-6', label: '4 à 6 ans', from: 48, to: 84 },
  { key: 'a7-10', label: '7 à 10 ans', from: 84, to: 132 },
  { key: 'a11-14', label: '11 à 14 ans', from: 132, to: 180 },
  { key: 'a15-18', label: '15 à 18 ans', from: 180, to: 217 },
]

export const CATEGORY_META: Record<PathwayCategory, { label: string, icon: string }> = {
  exam: { label: 'Examen médical', icon: 'i-lucide-stethoscope' },
  vaccine: { label: 'Vaccin', icon: 'i-lucide-syringe' },
  screening: { label: 'Dépistage', icon: 'i-lucide-scan-eye' },
  dental: { label: 'Dents', icon: 'i-lucide-smile' },
  development: { label: 'Éveil et développement', icon: 'i-lucide-sparkles' },
  prevention: { label: 'Prévention', icon: 'i-lucide-shield-check' },
}

export const LEVEL_LABEL: Record<PathwayLevel, string> = {
  obligatoire: 'Obligatoire',
  recommande: 'Recommandé',
  cible: 'Selon situation',
  repere: 'Repère',
}

/**
 * done: ticked · due: inside its age window · late: window passed but still worth doing ·
 * unknown: window long passed, never recorded · upcoming: not yet · current / past: advice in or out of its period
 */
export type StepState = 'done' | 'due' | 'late' | 'unknown' | 'upcoming' | 'current' | 'past'

export const STATE_LABEL: Record<StepState, string> = {
  done: 'Fait',
  due: 'À faire',
  late: 'À rattraper',
  unknown: 'Non renseigné',
  upcoming: 'À venir',
  current: 'En ce moment',
  past: 'Période passée',
}

const DAYS_PER_MONTH = 30.4375

export function ageInMonths(birthDate: string, at: Date = new Date()): number {
  return (at.getTime() - new Date(`${birthDate}T00:00:00`).getTime()) / (86400000 * DAYS_PER_MONTH)
}

/** Calendar date at which the child reaches `months`. */
export function dateAtAge(birthDate: string, months: number): string {
  const d = new Date(`${birthDate}T12:00:00`)
  const whole = Math.floor(months)
  d.setMonth(d.getMonth() + whole)
  d.setDate(d.getDate() + Math.round((months - whole) * DAYS_PER_MONTH))
  return d.toISOString().slice(0, 10)
}

export function stepState(step: PathwayStep, age: number, done: boolean): StepState {
  if (step.kind === 'advice') return age < step.from ? 'upcoming' : age <= step.to ? 'current' : 'past'
  if (done) return 'done'
  if (age < step.from) return 'upcoming'
  if (age <= step.to) return 'due'
  // Milestones past their expected age deserve attention; actions only if they can still be caught up.
  // Steps that only concern some children are never chased.
  if (step.level === 'cible') return 'unknown'
  if (step.kind === 'milestone') return age <= step.to + 12 ? 'late' : 'unknown'
  return step.catchUpTo != null && age <= step.catchUpTo ? 'late' : 'unknown'
}

/** "à 9 mois", "entre 16 et 18 mois", "entre 11 et 13 ans" */
export function ageWindowLabel(step: Pick<PathwayStep, 'from' | 'to'>): string {
  const fmt = (m: number) => {
    if (m < 1) {
      const days = Math.round(m * DAYS_PER_MONTH)
      return days <= 0 ? 'la naissance' : `${days} jour${days > 1 ? 's' : ''}`
    }
    if (m < 24 || m % 12 !== 0) return m % 1 === 0 ? `${m} mois` : `${String(m).replace('.', ',')} mois`
    return `${m / 12} ans`
  }
  if (step.to - step.from <= 0.5 || fmt(step.from) === fmt(step.to))
    return step.from < 1 && Math.round(step.from * DAYS_PER_MONTH) <= 0 ? 'à la naissance' : `à ${fmt(step.from)}`
  if (step.from === 0) return `avant ${fmt(step.to)}`
  // Same unit on both sides: "entre 16 et 18 mois"
  const a = fmt(step.from), b = fmt(step.to)
  const unitA = a.split(' ').slice(1).join(' '), unitB = b.split(' ').slice(1).join(' ')
  return unitA === unitB ? `entre ${a.split(' ')[0]} et ${b}` : `entre ${a} et ${b}`
}

export function stageOf(step: PathwayStep): PathwayStage {
  return PATHWAY_STAGES.find(s => step.from >= s.from && step.from < s.to) ?? PATHWAY_STAGES[PATHWAY_STAGES.length - 1]!
}

export const STEP_BY_KEY: Record<string, PathwayStep> = Object.fromEntries(PATHWAY_STEPS.map(s => [s.key, s]))

export { PATHWAY_STEPS }
export { PATHWAY_SOURCES, PATHWAY_VERSION } from './pathway-data'
