import type { PathwayStep } from '../pathway'
import { DEVELOPMENT_STEPS } from './development'
import { EXAM_STEPS } from './exams'
import { PREVENTION_STEPS } from './prevention'
import { VACCINE_STEPS } from './vaccines'

export const PATHWAY_VERSION = 'France, décembre 2026'

export const PATHWAY_SOURCES: Record<string, { label: string, url: string }> = {
  carnet: {
    label: 'Carnet de santé de l\'enfant, modèle 2025 (ministère de la Santé)',
    url: 'https://sante.gouv.fr/prevention-en-sante/sante-des-populations/enfants/carnet-de-sante',
  },
  developpement: {
    label: 'Carnet de santé 2025 et livret « Détecter les signes d\'un développement inhabituel chez les enfants de moins de 7 ans » (2024)',
    url: 'https://handicap.gouv.fr/reperer-et-orienter-les-enfants-presentant-des-troubles-du-neurodeveloppement',
  },
  ecrans: {
    label: 'Carnet de santé 2025 et rapport de la commission « enfants et écrans » (2024)',
    url: 'https://www.vie-publique.fr/files/rapport/pdf/293978.pdf',
  },
  activite: {
    label: 'Recommandations d\'activité physique de Santé publique France (mangerbouger.fr)',
    url: 'https://www.mangerbouger.fr/',
  },
  examens: {
    label: 'Les 20 examens de suivi médical de l\'enfant (service-public.gouv.fr, arrêté du 14 novembre 2024)',
    url: 'https://www.service-public.gouv.fr/particuliers/vosdroits/F967',
  },
  neonatal: {
    label: 'Programme national de dépistage néonatal (Haute Autorité de santé)',
    url: 'https://www.has-sante.fr/jcms/p_3296719/fr/depistage-neonatal-la-has-partie-prenante-du-programme-national',
  },
  hanches: {
    label: 'Luxation congénitale de la hanche : dépistage (Haute Autorité de santé)',
    url: 'https://www.has-sante.fr/upload/docs/application/pdf/2013-11/luxation_hanche_v2_mel.pdf',
  },
  vitamined: {
    label: 'Vitamine D : recommandations 2022 de la Société française de pédiatrie',
    url: 'https://www.larevuedupraticien.fr/outil/supplementation-en-vitamine-d-en-population-pediatrique-generale-recommandations-2022-de-la',
  },
  alimentation: {
    label: 'Repères d\'alimentation de l\'enfant de 0 à 3 ans (Santé publique France, mangerbouger.fr)',
    url: 'https://www.mangerbouger.fr/',
  },
  vision: {
    label: 'Dépistage des troubles visuels chez l\'enfant (sante.fr)',
    url: 'https://www.sante.fr/node/1134587',
  },
  ecole: {
    label: 'Bilan de santé en école maternelle, guide 2026 (Haute Autorité de santé) et visites médicales scolaires',
    url: 'https://www.has-sante.fr/jcms/p_4070760/fr/bilan-de-sante-en-ecole-maternelle-guide',
  },
  dents: {
    label: 'M\'T dents tous les ans (service-public.gouv.fr) et recommandations de l\'UFSBD',
    url: 'https://www.service-public.gouv.fr/particuliers/vosdroits/F243',
  },
  ados: {
    label: 'service-public.gouv.fr et ameli.fr (médecin traitant, sport, Mon soutien psy, contraception)',
    url: 'https://www.service-public.gouv.fr/particuliers/vosdroits/F163',
  },
  vaccins: {
    label: 'Calendrier des vaccinations 2026 (Santé publique France, ministère de la Santé)',
    url: 'https://sante.gouv.fr/prevention-en-sante/preserver-sa-sante/vaccination/calendrier-vaccinal',
  },
}

export const PATHWAY_STEPS: PathwayStep[] = [...EXAM_STEPS, ...VACCINE_STEPS, ...PREVENTION_STEPS, ...DEVELOPMENT_STEPS]
