import { describe, expect, it } from 'vitest'
import { PATHWAY_STEPS, STEP_BY_KEY, appliesTo, correctedAge, levelFor, stateLabel, stepState, watchMonths } from '~~/shared/pathway'
import type { PathwayStep } from '~~/shared/pathway'

const forChild = (birthDate: string) => PATHWAY_STEPS.filter(s => appliesTo(s, birthDate))
const keys = (steps: PathwayStep[]) => steps.map(s => s.key)

describe('rules that depend on the birth date', () => {
  it('declares coherent conditions', () => {
    for (const s of PATHWAY_STEPS) {
      for (const d of [s.bornFrom, s.bornBefore, s.mandatoryFrom]) if (d) expect(d, s.key).toMatch(/^\d{4}-\d{2}-\d{2}$/)
      if (s.bornFrom && s.bornBefore) expect(s.bornFrom < s.bornBefore, s.key).toBe(true)
      if (s.mandatoryFrom) expect(s.level, `${s.key}: mandatoryFrom only makes sense on a mandatory step`).toBe('obligatoire')
      if (s.months) {
        expect(s.kind, `${s.key}: seasons are for advice`).toBe('advice')
        expect(s.months.every(m => m >= 1 && m <= 12), s.key).toBe(true)
      }
    }
  })

  it('gives meningococcal ACWY and B to children born from 2023, never as an obligation before', () => {
    const infant = ['vac-menb-1', 'vac-menb-2', 'vac-menb-3', 'vac-menacwy-1', 'vac-menacwy-2']
    expect(keys(forChild('2023-01-01'))).toEqual(expect.arrayContaining(infant))
    expect(keys(forChild('2025-06-01'))).toEqual(expect.arrayContaining(infant))
    for (const k of infant) expect(keys(forChild('2022-12-31')), k).not.toContain(k)
  })

  it('gives children born from 2018 to 2022 meningococcal C and a recommended catch-up', () => {
    const born2020 = forChild('2020-09-03')
    expect(keys(born2020)).toEqual(expect.arrayContaining(['vac-menc-1', 'vac-menc-2', 'vac-men-rattrapage-acwy', 'vac-men-rattrapage-b']))
    expect(STEP_BY_KEY['vac-men-rattrapage-b']!.level).toBe('recommande')
    expect(keys(forChild('2017-06-01'))).not.toContain('vac-menc-1')
    expect(keys(forChild('2024-01-01'))).not.toContain('vac-menc-1')
    expect(keys(forChild('2024-01-01'))).not.toContain('vac-men-rattrapage-acwy')
  })

  it('makes infant vaccines mandatory only for children born from 2018', () => {
    for (const k of ['vac-hexa-1', 'vac-pneumo-1', 'vac-ror-1', 'vac-ror-2']) {
      expect(levelFor(STEP_BY_KEY[k]!, '2018-01-01'), k).toBe('obligatoire')
      expect(levelFor(STEP_BY_KEY[k]!, '2017-12-31'), k).toBe('recommande')
    }
    expect(levelFor(STEP_BY_KEY['exam-m8']!, '2010-01-01')).toBe('obligatoire')
    expect(levelFor(STEP_BY_KEY['vac-hpv-1']!, '2020-01-01')).toBe('recommande')
  })

  it('never shows the same child both meningococcal schedules', () => {
    for (const birth of ['2016-05-05', '2019-05-05', '2022-12-31', '2023-01-01', '2026-01-01']) {
      const k = keys(forChild(birth))
      expect(k.includes('vac-menc-1') && k.includes('vac-menb-1'), birth).toBe(false)
    }
  })
})

describe('corrected age of a child born before term', () => {
  const at = new Date('2026-12-04T12:00:00')

  it('counts from the expected date of birth until 2 years old', () => {
    // Born 2 months early, 6 months ago: 4 months of corrected age.
    expect(correctedAge('2026-06-04', '2026-08-04', at)).toBeCloseTo(4, 0)
    expect(correctedAge('2026-06-04', null, at)).toBeCloseTo(6, 0)
    // Not applied when the expected date is not after the birth.
    expect(correctedAge('2026-06-04', '2026-06-01', at)).toBeCloseTo(6, 0)
  })

  it('no longer applies after 2 years', () => {
    expect(correctedAge('2024-06-04', '2024-08-20', at)).toBeCloseTo(30, 0)
  })

  it('is never negative', () => {
    expect(correctedAge('2026-11-20', '2027-01-20', at)).toBe(0)
  })
})

describe('landmarks and seasons', () => {
  it('watches an early landmark for 3 months, a later one for a year', () => {
    expect(watchMonths({ to: 3 })).toBe(3)
    expect(watchMonths({ to: 18 })).toBe(12)
    const smile = STEP_BY_KEY['dev-3-sourire']!
    expect(stepState(smile, 4, false)).toBe('late')
    expect(stepState(smile, 7, false)).toBe('unknown')
  })

  it('words landmark states without the vocabulary of catching up', () => {
    expect(stateLabel('late', 'milestone')).toBe('À surveiller')
    expect(stateLabel('done', 'milestone')).toBe('Acquis')
    expect(stateLabel('late', 'action')).toBe('À rattraper')
    expect(stateLabel('done', 'action')).toBe('Fait')
  })

  it('shows seasonal advice only in season', () => {
    const flu = STEP_BY_KEY['vac-grippe']!
    expect(stepState(flu, 60, false, new Date('2026-11-15T12:00:00'))).toBe('current')
    expect(stepState(flu, 60, false, new Date('2026-07-15T12:00:00'))).toBe('upcoming')
    expect(stepState(flu, 2, false, new Date('2026-11-15T12:00:00'))).toBe('upcoming')
    expect(stepState(flu, 230, false, new Date('2026-11-15T12:00:00'))).toBe('past')
  })
})

describe('safety wording', () => {
  const text = (k: string) => `${STEP_BY_KEY[k]!.title} ${STEP_BY_KEY[k]!.detail}`

  it('never suggests whole nuts for a young child', () => {
    expect(text('prev-diversification')).toMatch(/jamais entiers avant 6 ans/)
    expect(text('prev-diversification')).toMatch(/poudre ou en purée/)
    expect(text('adv-aliments-risque')).toMatch(/Pas de miel avant 1 an/)
  })

  it('keeps the safe sleeping rules explicit', () => {
    const t = text('adv-couchage')
    for (const rule of ['sur le dos', 'jamais sur le ventre ni sur le côté', 'ni oreiller', 'turbulette', 'Jamais de médicament'])
      expect(t, rule).toContain(rule)
  })

  it('states the screen rule of the health record', () => {
    expect(STEP_BY_KEY['adv-ecrans-0-3']!.title).toBe('Avant 3 ans, pas d\'écrans')
    expect(text('adv-ecrans-6-plus')).toMatch(/recommandations, pas des obligations légales/)
  })

  it('tells parents when a landmark deserves a consultation, without alarming', () => {
    const alert = STEP_BY_KEY['dev-18-mots-5']!.alert!
    expect(alert).toMatch(/un seul repère manquant ne suffit pas/)
    expect(alert).toMatch(/perd une compétence/)
    expect(alert).toMatch(/âge corrigé/)
  })

  it('gives the emergency numbers where they matter', () => {
    expect(text('adv-sante-mentale')).toMatch(/3018/)
    expect(text('adv-sante-mentale')).toMatch(/3114/)
    expect(text('adv-sante-mentale')).toMatch(/119/)
    expect(text('adv-soutien-psy')).toMatch(/3114/)
  })

  it('never offers a rotavirus dose past the age limits of the official calendar', () => {
    const first = STEP_BY_KEY['vac-rota-1']!
    // 12 weeks, the stricter of the two vaccines: 84 days.
    expect(first.to * 30.4375).toBeGreaterThan(83)
    expect(first.to * 30.4375).toBeLessThan(85)
    expect(first.catchUpTo).toBeUndefined()
    expect(stepState(first, 2.5, false)).toBe('due')
    expect(stepState(first, 3, false)).toBe('unknown')
    // The two-dose course must end before 24 weeks, not 6 calendar months.
    const second = STEP_BY_KEY['vac-rota-2']!
    expect(stepState(second, 5.4, false)).toBe('late')
    expect(stepState(second, 5.8, false)).toBe('unknown')
    expect(text('vac-rota-1')).toMatch(/avant 24 semaines/)
    expect(text('vac-rota-1')).toMatch(/avant 32 semaines/)
  })

  it('keeps the third oral vitamin K dose for every breastfed baby, even partly', () => {
    const t = text('prev-vitamine-k-3')
    expect(t).not.toMatch(/si allaitement exclusif/)
    expect(t).toMatch(/uniquement au lait infantile/)
    expect(t).toMatch(/même partiel/)
  })

  it('does not turn vitamin D or fluoride into a single dose for everyone', () => {
    for (const k of ['adv-vitamine-d-0-2', 'adv-vitamine-d-2-18']) {
      expect(text(k), k).toMatch(/complément alimentaire/)
      expect(text(k), k).not.toMatch(/\d+ UI/)
    }
    expect(text('adv-brossage-bebe')).toMatch(/demandez au dentiste/)
    expect(text('adv-brossage-3-6')).toMatch(/conseil du dentiste/)
  })

  it('states the vaccine rules confirmed against the full official calendar', () => {
    expect(text('vac-bcg')).toMatch(/Île-de-France/)
    expect(text('vac-menb-1')).toMatch(/depuis le 1er janvier 2025/)
    expect(text('vac-hexa-1')).toMatch(/doses déjà reçues comptent/)
    expect(text('vac-hpv-2')).toMatch(/Entre 5 et 13 mois/)
    expect(text('vac-pneumo-1')).toMatch(/âge réel/)
    for (const k of ['vac-dtcap-6ans', 'vac-dtcap-11ans']) {
      expect(STEP_BY_KEY[k]!.level, k).toBe('recommande')
      expect(text(k), k).toMatch(/non obligatoire/)
    }
  })

  it('presents the cardiovascular screening with the legal right to refuse', () => {
    expect(text('scr-cardio-6ans')).toMatch(/fait ou qu'il a été refusé/)
    expect(text('scr-neonatal')).toMatch(/16 maladies/)
    expect(text('scr-ecole-6ans')).toMatch(/ne remplace pas l'examen de 6 ans/)
  })

  it('does not present school check-ups as appointments parents must book', () => {
    for (const k of ['scr-ecole-maternelle', 'scr-ecole-6ans', 'scr-ecole-12ans']) expect(STEP_BY_KEY[k]!.kind, k).toBe('advice')
  })
})
