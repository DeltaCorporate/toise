// Links the entries of the health record (vaccinations, visits) to the steps of the pathway, so that a
// vaccine typed in the record is not asked again in the pathway. Nothing is stored: the link is computed
// on read, and disappears with the entry. Pure functions, shared by the server and the tests.
import { ageInMonths } from './pathway'
import type { PathwayStep } from './pathway'

export interface LinkableRecord { id: number, date: string, vaccine?: string | null, dose?: string | null, kind?: string | null, reason?: string | null }
export interface StepLink { recordType: 'vaccinations' | 'visits', recordId: number, date: string }

/** Lowercase, no accents, single spaces: free text typed by a parent compared loosely. */
export function normalize(text: string | null | undefined): string {
  return (text ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()
}

// Order matters: a hexavalent names diphtheria and hepatitis B, ACWY names meningococci.
const FAMILIES: [string, RegExp][] = [
  ['hexa', /\bhexa|hexyon|vaxelis/],
  ['vrs', /\bvrs\b|bronchiolite|beyfortus|nirsevimab|enflonsia|clesrovimab|synagis/],
  ['bcg', /\bbcg\b|tuberculose/],
  ['rota', /rotavirus|rotarix|rotateq/],
  ['pneumo', /pneumocoque|prevenar|vaxneuvance|\bvpc ?1[35]\b/],
  ['acwy', /acwy|acyw|nimenrix|menquadfi|menveo/],
  ['menb', /meningocoques? b\b|\bmen ?b\b|bexsero|trumenba/],
  ['menc', /meningocoques? c\b|\bmen ?c\b|neisvac|menjugate/],
  ['ror', /\bror\b|\brro\b|rougeole|priorix|vaxpro\b|\bmmr\b/],
  ['hpv', /\bhpv\b|papillomavirus|gardasil|cervarix/],
  ['varicelle', /varicelle|varivax|varilrix/],
  ['dtcap', /\bdtcap\b|\bdtcp\b|\bdtp\b|\bdtpc\b|diphterie|tetravac|infanrix ?tetra|repevax|boostrix|revaxis/],
  ['hepb', /hepatite b\b|engerix|hbvaxpro/],
  ['grippe', /grippe/],
]

/** The vaccine family of a free-text vaccine name, or null when it is not recognised. */
export function vaccineFamily(name: string | null | undefined): string | null {
  const n = normalize(name)
  if (!n) return null
  return FAMILIES.find(([, re]) => re.test(n))?.[0] ?? null
}

/** 1, 2, 3 or 'rappel', read from "1re dose", "2ème", "Rappel de 6 ans"… */
export function doseRank(dose: string | null | undefined): number | 'rappel' | null {
  const n = normalize(dose)
  if (!n) return null
  if (/\b(1|1re|1ere|1er|premiere)\b/.test(n)) return 1
  if (/\b(2|2e|2eme|2nde|deuxieme|seconde)\b/.test(n)) return 2
  if (/\b(3|3e|3eme|troisieme)\b/.test(n)) return 3
  if (/rappel/.test(n)) return 'rappel'
  return null
}

/** Kinds of visit precise enough to be matched by the age of the child alone. */
const KINDS_BY_AGE = new Set(['examen_obligatoire', 'dentiste', 'ophtalmo'])

/**
 * Which steps are already done according to the record.
 * `steps` are the steps still open for this child, `vaccinations` and `visits` the entries not already
 * attached to a ticked step. Each entry fills at most one step, each step takes at most one entry.
 */
export function linkRecords(steps: PathwayStep[], birthDate: string, vaccinations: LinkableRecord[], visits: LinkableRecord[]): Map<string, StepLink> {
  const links = new Map<string, StepLink>()
  const byDate = (a: LinkableRecord, b: LinkableRecord) => a.date.localeCompare(b.date) || a.id - b.id
  const ageAt = (r: LinkableRecord) => ageInMonths(birthDate, new Date(`${r.date}T12:00:00`))
  const open = (s: PathwayStep) => !links.has(s.key)
  const inWindow = (s: PathwayStep, age: number, early: number) => age >= s.from - early && age <= Math.max(s.to, s.catchUpTo ?? s.to)

  // --- Vaccines ---
  const vaccineSteps = steps.filter(s => s.record?.type === 'vaccinations').sort((a, b) => a.from - b.from)
  const families = new Map<string, PathwayStep[]>()
  for (const s of vaccineSteps) {
    const f = vaccineFamily(s.record!.values.vaccine)
    if (f) families.set(f, [...(families.get(f) ?? []), s])
  }
  const pending: { r: LinkableRecord, candidates: PathwayStep[] }[] = []
  for (const r of [...vaccinations].sort(byDate)) {
    const candidates = families.get(vaccineFamily(r.vaccine) ?? '')
    if (candidates) pending.push({ r, candidates })
  }
  const take = (pass: (r: LinkableRecord, candidates: PathwayStep[]) => PathwayStep | undefined) => {
    for (let i = 0; i < pending.length;) {
      const { r, candidates } = pending[i]!
      const step = pass(r, candidates.filter(open))
      if (!step) { i++; continue }
      links.set(step.key, { recordType: 'vaccinations', recordId: r.id, date: r.date })
      pending.splice(i, 1)
    }
  }
  // 1. Same dose wording as the step (entries created from the pathway, or typed alike).
  take((r, c) => r.dose ? c.find(s => normalize(s.record!.values.dose) === normalize(r.dose)) : undefined)
  // 2. Same dose number. A "3e dose" is the booster of a series that has none.
  take((r, c) => {
    let rank = doseRank(r.dose)
    if (rank == null) return undefined
    if (rank === 3 && !c.some(s => doseRank(s.record!.values.dose) === 3)) rank = 'rappel'
    const same = c.filter(s => doseRank(s.record!.values.dose) === rank)
    const age = ageAt(r)
    return same.find(s => inWindow(s, age, 0.5)) ?? (same.length === 1 ? same[0] : undefined)
  })
  // 3. No usable dose: the first open step the child was old enough for on that day.
  take((r, c) => doseRank(r.dose) == null ? c.find(s => inWindow(s, ageAt(r), 0.5)) : undefined)

  // --- Visits ---
  const visitSteps = steps.filter(s => s.record?.type === 'visits').sort((a, b) => a.from - b.from)
  const left: LinkableRecord[] = []
  for (const r of [...visits].sort(byDate)) {
    const step = visitSteps.find(s => open(s) && s.record!.values.kind === r.kind && normalize(s.record!.values.reason) === normalize(r.reason))
    if (step) links.set(step.key, { recordType: 'visits', recordId: r.id, date: r.date })
    else left.push(r)
  }
  for (const r of left) {
    if (!r.kind || !KINDS_BY_AGE.has(r.kind)) continue
    const age = ageAt(r)
    const step = visitSteps.find(s => open(s) && s.record!.values.kind === r.kind && inWindow(s, age, 0.25))
    if (step) links.set(step.key, { recordType: 'visits', recordId: r.id, date: r.date })
  }
  return links
}
