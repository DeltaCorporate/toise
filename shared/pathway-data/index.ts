import type { PathwayStep } from '../pathway'
import { DEVELOPMENT_STEPS } from './development'
import { EXAM_STEPS } from './exams'
import { PREVENTION_STEPS } from './prevention'
import { VACCINE_STEPS } from './vaccines'

export const PATHWAY_VERSION = 'France, 6 décembre 2026'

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
    label: 'Les 20 examens de suivi médical de l\'enfant (service-public.gouv.fr, arrêté du 26 février 2019 modifié le 14 novembre 2024)',
    url: 'https://www.service-public.gouv.fr/particuliers/vosdroits/F967',
  },
  neonatal: {
    label: 'Programme national de dépistage néonatal : arrêté du 22 février 2018 modifié le 16 avril 2025 (Légifrance)',
    url: 'https://www.legifrance.gouv.fr/loda/article_lc/LEGIARTI000042524705',
  },
  hanches: {
    label: 'Luxation congénitale de la hanche : dépistage (Haute Autorité de santé)',
    url: 'https://www.has-sante.fr/upload/docs/application/pdf/2013-11/luxation_hanche_v2_mel.pdf',
  },
  vitamined: {
    label: 'Vitamine D : recommandations 2022 de la Société française de pédiatrie',
    url: 'https://www.sfpediatrie.com/ressource/recommandations-vitamine-d/',
  },
  alimentation: {
    label: 'Carnet de santé 2025 et repères d\'alimentation de 0 à 3 ans (Santé publique France, mangerbouger.fr)',
    url: 'https://www.mangerbouger.fr/',
  },
  vitaminek: {
    label: 'Vitamine K1 2 mg/0,2 ml nourrissons : résumé des caractéristiques du produit, mis à jour en avril 2025 (base de données publique des médicaments)',
    url: 'https://base-donnees-publique.medicaments.gouv.fr/medicament/64337140/extrait',
  },
  cardio: {
    label: 'Article L2132-2-3 du code de la santé publique, créé par la loi du 27 juillet 2026 (Légifrance)',
    url: 'https://www.legifrance.gouv.fr/codes/article_lc/LEGIARTI000054526984',
  },
  vision: {
    label: 'Carnet de santé 2025, recommandation de 2002 sur le dépistage de l\'amblyopie (Haute Autorité de santé) et décret du 26 avril 2022 sur le dépistage par les orthoptistes',
    url: 'https://www.legifrance.gouv.fr/jorf/article_jo/JORFARTI000045668579',
  },
  ecole: {
    label: 'Bilan de santé en école maternelle, guide 2026 (Haute Autorité de santé) et arrêté du 3 novembre 2015 sur les visites médicales scolaires',
    url: 'https://www.has-sante.fr/jcms/p_4070760/fr/bilan-de-sante-en-ecole-maternelle-guide',
  },
  dents: {
    label: 'M\'T dents tous les ans (service-public.gouv.fr), carnet de santé 2025 et recommandation de la Haute Autorité de santé sur la prévention de la carie (novembre 2026)',
    url: 'https://www.service-public.gouv.fr/particuliers/vosdroits/F243',
  },
  ados: {
    label: 'service-public.gouv.fr et ameli.fr (médecin traitant, sport, Mon soutien psy, contraception)',
    url: 'https://www.service-public.gouv.fr/particuliers/vosdroits/F163',
  },
  vaccins: {
    label: 'Calendrier des vaccinations et recommandations vaccinales, juillet 2026 (ministère de la Santé)',
    url: 'https://sante.gouv.fr/IMG/pdf/2026_07_calendrier_vaccinal-2026_a4_93p_v11.pdf',
  },
}

export const PATHWAY_STEPS: PathwayStep[] = [...EXAM_STEPS, ...VACCINE_STEPS, ...PREVENTION_STEPS, ...DEVELOPMENT_STEPS]
