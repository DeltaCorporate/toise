import { describe, expect, it } from 'vitest'
import { PATHWAY_STEPS, appliesTo, dateAtAge } from '~~/shared/pathway'
import { doseRank, linkRecords, normalize, vaccineFamily } from '~~/shared/pathway-links'
import type { LinkableRecord } from '~~/shared/pathway-links'
import { DOSE_SUGGESTIONS, VACCINE_SUGGESTIONS } from '~~/shared/resources'

const BIRTH = '2024-03-10'
const steps = (birth = BIRTH) => PATHWAY_STEPS.filter(s => s.kind === 'action' && appliesTo(s, birth))
const at = (months: number, birth = BIRTH) => dateAtAge(birth, months)
let id = 0
const vac = (vaccine: string, dose: string | null, months: number, birth = BIRTH): LinkableRecord => ({ id: ++id, date: at(months, birth), vaccine, dose })
const visit = (kind: string, reason: string | null, months: number): LinkableRecord => ({ id: ++id, date: at(months), kind, reason })
const link = (v: LinkableRecord[], visits: LinkableRecord[] = [], birth = BIRTH) => linkRecords(steps(birth), birth, v, visits)

describe('reading what a parent typed', () => {
  it('ignores case, accents and punctuation', () => {
    expect(normalize('  Méningocoque-B ')).toBe('meningocoque b')
  })

  it('recognises vaccine families by disease or brand name', () => {
    const cases: [string, string | null][] = [
      ['Hexavalent (diphtérie, tétanos, polio, coqueluche, Hib, hépatite B)', 'hexa'],
      ['Infanrix Hexa', 'hexa'], ['hexyon', 'hexa'],
      ['Prevenar 13', 'pneumo'], ['pneumocoque', 'pneumo'],
      ['ROR', 'ror'], ['Priorix', 'ror'], ['Rougeole oreillons rubéole', 'ror'],
      ['Bexsero', 'menb'], ['Méningocoque B', 'menb'], ['Méningocoques ACWY', 'acwy'], ['Nimenrix', 'acwy'], ['Neisvac', 'menc'],
      ['Rotarix', 'rota'], ['Gardasil 9', 'hpv'], ['BCG', 'bcg'], ['Beyfortus', 'vrs'],
      ['DTCaP (diphtérie, tétanos, polio, coqueluche)', 'dtcap'], ['Tetravac', 'dtcap'], ['Engerix B10', 'hepb'],
      ['Fièvre jaune', null], ['', null],
    ]
    for (const [name, family] of cases) expect(vaccineFamily(name), name).toBe(family)
  })

  it('recognises every vaccine of the pathway among the names offered when typing', () => {
    const families = new Set(VACCINE_SUGGESTIONS.map(vaccineFamily))
    for (const step of PATHWAY_STEPS.filter(s => s.record?.type === 'vaccinations')) {
      const family = vaccineFamily(step.record!.values.vaccine)
      expect(family, step.key).not.toBeNull()
      expect(families.has(family), `${step.key}: no suggestion for ${family}`).toBe(true)
    }
    for (const dose of DOSE_SUGGESTIONS.slice(0, 4)) expect(doseRank(dose), dose).not.toBeNull()
  })

  it('never takes an unrelated word for a vaccine', () => {
    expect(vaccineFamily('Erreur de saisie')).toBeNull()
    expect(vaccineFamily('Vitamine D')).toBeNull()
  })

  it('reads dose numbers', () => {
    expect(doseRank('1re dose')).toBe(1)
    expect(doseRank('2ème injection')).toBe(2)
    expect(doseRank('Rappel de 6 ans')).toBe('rappel')
    expect(doseRank(null)).toBeNull()
    expect(doseRank('bras gauche')).toBeNull()
  })
})

describe('linking vaccinations to pathway steps', () => {
  it('links an entry worded like the step', () => {
    const links = link([vac('Hexavalent', '1re dose', 2.1), vac('ROR', '2e dose', 17)])
    expect(links.get('vac-hexa-1')?.date).toBe(at(2.1))
    expect(links.has('vac-ror-2')).toBe(true)
    // The first ROR dose is not in the record: it must stay open.
    expect(links.has('vac-ror-1')).toBe(false)
    expect(links.has('vac-hexa-2')).toBe(false)
  })

  it('fills a series in order when no dose is given', () => {
    const links = link([vac('Infanrix hexa', null, 2), vac('Infanrix hexa', null, 4.2), vac('Hexyon', null, 11.5)])
    expect([links.get('vac-hexa-1')?.date, links.get('vac-hexa-2')?.date, links.get('vac-hexa-3')?.date]).toEqual([at(2), at(4.2), at(11.5)])
  })

  it('reads a third dose as the booster of a two-dose-and-booster series', () => {
    const links = link([vac('Prevenar', '3e dose', 11)])
    expect(links.has('vac-pneumo-3')).toBe(true)
    expect(links.has('vac-pneumo-1')).toBe(false)
  })

  it('uses each entry once and each step once', () => {
    const links = link([vac('ROR', '1re dose', 12), vac('ROR', '1re dose', 12.5)])
    expect(links.has('vac-ror-1')).toBe(true)
    expect(links.has('vac-ror-2')).toBe(false)
    expect(new Set([...links.values()].map(l => l.recordId)).size).toBe(links.size)
  })

  it('sends a booster to the step of the right age', () => {
    const birth = '2013-05-01'
    const links = link([vac('Tetravac', 'Rappel', 12 * 12 + 2, birth)], [], birth)
    expect(links.has('vac-dtcap-11ans')).toBe(true)
    expect(links.has('vac-dtcap-6ans')).toBe(false)
  })

  it('does not mix meningococcal vaccines, nor a hexavalent with a later booster', () => {
    const links = link([vac('Bexsero', null, 3), vac('Nimenrix', null, 6), vac('Hexavalent', null, 2)])
    expect(links.has('vac-menb-1')).toBe(true)
    expect(links.has('vac-menacwy-1')).toBe(true)
    expect(links.has('vac-dtcap-6ans')).toBe(false)
    expect(links.has('vac-hepb-rattrapage')).toBe(false)
  })

  it('leaves unknown vaccines and impossible ages alone', () => {
    expect(link([vac('Fièvre jaune', null, 14)]).size).toBe(0)
    // A dose given before the child could receive that step.
    expect(link([vac('ROR', null, 6)]).size).toBe(0)
  })
})

describe('linking visits to pathway steps', () => {
  it('links a mandatory exam by its title or by the age of the child', () => {
    const links = link([], [visit('examen_obligatoire', 'Examen de 2 mois', 2.3), visit('examen_obligatoire', null, 8.4)])
    expect(links.has('exam-m2')).toBe(true)
    expect(links.has('exam-m8')).toBe(true)
    expect(links.has('exam-m3')).toBe(false)
  })

  it('links a dentist visit to the yearly appointment of that age', () => {
    const birth = '2020-01-15'
    const links = linkRecords(steps(birth), birth, [], [{ id: 900, date: dateAtAge(birth, 12 * 4 + 3), kind: 'dentiste', reason: 'Contrôle' }])
    expect(links.has('dent-mt-4')).toBe(true)
  })

  it('never turns an ordinary consultation into a mandatory exam', () => {
    expect(link([], [visit('pediatre', 'Fièvre', 8.2), visit('autre', 'Radio', 1.2)]).size).toBe(0)
  })
})
