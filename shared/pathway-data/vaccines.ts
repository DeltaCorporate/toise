import type { PathwayStep } from '../pathway'
import { at, between, weeks, years } from './helpers'

// Calendrier des vaccinations 2026 (population générale).
// Sources : calendrier simplifié 2026 de Santé publique France, mémo méningocoques des OMEDIT (mars 2026),
// puis confrontation ligne à ligne au calendrier complet du ministère (juillet 2026, 93 pages) et aux
// articles L3111-2 et R3111-2 à R3111-3 du code de la santé publique. Cette confrontation a été faite par
// une vérification documentaire externe, le 5 décembre 2026 : voir MEDICAL_REVIEW.md.
// Les limites d'âge du rotavirus sont en semaines dans le calendrier : elles sont converties ici en mois.

type Draft = Omit<PathwayStep, 'category' | 'kind' | 'source' | 'record'> & { vaccine: string, dose?: string, kind?: PathwayStep['kind'] }

const HEXA = 'Hexavalent (diphtérie, tétanos, polio, coqueluche, Hib, hépatite B)'

/** Infant vaccines became mandatory for children born from 2018 on. */
const SINCE_2018 = '2018-01-01'
/** Meningococcal ACWY and B replaced meningococcal C for children born from 2023 on. */
const SINCE_2023 = '2023-01-01'

const HEXA_NOTE = 'Protège contre six maladies en une injection. En cas de retard, les doses déjà reçues comptent toujours : on complète, on ne recommence pas. Le vaccin hexavalent est prévu pour les nourrissons : selon l\'âge de l\'enfant, le médecin choisit d\'autres vaccins pour rattraper les mêmes maladies.'
const MEN_NOTE = 'Obligatoire depuis le 1er janvier 2025, pour les enfants nés depuis le 1er janvier 2023. En cas de retard, le rattrapage reste obligatoire jusqu\'au 5e anniversaire. Le nombre de doses et leur espacement dépendent de l\'âge auquel la vaccination commence : le médecin adapte le schéma.'
const ROTA_NOTE = 'Vaccin à boire, contre les gastro-entérites à rotavirus, recommandé pour tous les nourrissons. Les limites d\'âge sont strictes et comptées en semaines. La première prise se fait à partir de 6 semaines, et au plus tard à 12 semaines pour le vaccin en trois prises, avant 16 semaines pour celui en deux prises. Tout doit être terminé avant 24 semaines pour le vaccin en deux prises, avant 32 semaines pour celui en trois prises, avec au moins 4 semaines entre deux prises et toujours le même vaccin. Passé ces âges, la vaccination ne se commence plus et ne se rattrape plus. Dans les 7 jours qui suivent, consultez sans attendre en cas de pleurs inhabituels, refus de boire, vomissements, pâleur ou sang dans les selles.'

const drafts: Draft[] = [
  {
    key: 'vac-vrs-naissance',
    title: 'Protection contre le VRS, principal virus de la bronchiolite',
    vaccine: 'Anticorps anti-VRS (nirsévimab ou clesrovimab)',
    dose: 'Dose unique',
    detail: 'Une injection d\'anticorps, à la maternité pour les bébés nés pendant la campagne (de mi-septembre à fin février en métropole, dates différentes outre-mer), ou avant la saison pour ceux nés plus tôt dans l\'année. Elle n\'est en général pas nécessaire si la mère a été vaccinée contre le VRS pendant la grossesse, entre 32 et 36 semaines d\'aménorrhée et au moins 14 jours avant la naissance, sauf prématurité ou situation particulière. Certains enfants fragiles peuvent être protégés une deuxième saison, avant 2 ans. Elle protège contre les formes dues à ce virus, pas contre toutes les bronchiolites.',
    ...between(0, 12, 'la première année, selon la saison'),
    level: 'cible',
  },
  {
    key: 'vac-bcg',
    title: 'BCG (tuberculose)',
    vaccine: 'BCG',
    dose: 'Dose unique',
    detail: 'Recommandé seulement pour les enfants exposés à un risque élevé de tuberculose : enfant né ou ayant un parent originaire d\'un pays où la maladie est fréquente, séjour prévu d\'au moins un mois dans un tel pays, cas de tuberculose dans la famille, vie en Île-de-France, en Guyane ou à Mayotte, ou situation jugée à risque par le médecin, par exemple un logement précaire ou surpeuplé. Une seule dose, sans rappel, en PMI ou en centre de vaccination, à partir de 1 mois et jusqu\'à 15 ans. En Guyane, à Mayotte, ou s\'il y a eu récemment une tuberculose dans l\'entourage, elle se fait avant la sortie de maternité.',
    ...between(1, 12, 'à partir de 1 mois'),
    level: 'cible',
  },
  { key: 'vac-hexa-1', title: 'Hexavalent, 1re dose', vaccine: HEXA, dose: '1re dose', detail: HEXA_NOTE, ...at(2), level: 'obligatoire', mandatoryFrom: SINCE_2018, catchUpTo: years(5) },
  { key: 'vac-pneumo-1', title: 'Pneumocoque, 1re dose', vaccine: 'Pneumocoque', dose: '1re dose', detail: 'Les bébés prématurés ou à risque reçoivent une dose supplémentaire à 3 mois. Pour un bébé né avant terme, tous les vaccins se font à l\'âge réel, sans attendre l\'âge corrigé. En cas de retard, un enfant de 12 à 23 mois jamais vacciné reçoit deux doses à au moins deux mois d\'écart. Après 2 ans, le rattrapage ne concerne que les enfants à risque.', ...at(2), level: 'obligatoire', mandatoryFrom: SINCE_2018, catchUpTo: 24 },
  // 12 semaines : la plus stricte des deux limites de première prise.
  { key: 'vac-rota-1', title: 'Rotavirus, 1re dose', vaccine: 'Rotavirus', dose: '1re dose', detail: ROTA_NOTE, ...between(2, weeks(12), 'à 2 mois'), level: 'recommande' },
  { key: 'vac-menb-1', title: 'Méningocoque B, 1re dose', vaccine: 'Méningocoque B', dose: '1re dose', detail: MEN_NOTE, ...at(3), level: 'obligatoire', bornFrom: SINCE_2023, catchUpTo: years(5) },
  { key: 'vac-rota-2', title: 'Rotavirus, 2e dose', vaccine: 'Rotavirus', dose: '2e dose', detail: `C'est la dernière dose pour le vaccin en deux prises. ${ROTA_NOTE}`, ...at(3), level: 'recommande', catchUpTo: weeks(24) },
  { key: 'vac-hexa-2', title: 'Hexavalent, 2e dose', vaccine: HEXA, dose: '2e dose', detail: HEXA_NOTE, ...at(4), level: 'obligatoire', mandatoryFrom: SINCE_2018, catchUpTo: years(5) },
  { key: 'vac-pneumo-2', title: 'Pneumocoque, 2e dose', vaccine: 'Pneumocoque', dose: '2e dose', ...at(4), level: 'obligatoire', mandatoryFrom: SINCE_2018, catchUpTo: 24 },
  { key: 'vac-rota-3', title: 'Rotavirus, 3e dose', vaccine: 'Rotavirus', dose: '3e dose', detail: `Uniquement si le vaccin utilisé est celui en trois prises. ${ROTA_NOTE}`, ...at(4), level: 'cible' },
  {
    key: 'vac-menc-1',
    title: 'Méningocoque C, 1re dose',
    vaccine: 'Méningocoque C',
    dose: '1re dose',
    detail: 'Vaccination obligatoire à 5 et 12 mois pour les enfants nés entre 2018 et 2022. Ce vaccin n\'est plus commercialisé : en cas de retard, il est remplacé par le vaccin contre les méningocoques ACWY.',
    ...at(5),
    level: 'obligatoire',
    bornFrom: SINCE_2018,
    bornBefore: SINCE_2023,
  },
  { key: 'vac-menb-2', title: 'Méningocoque B, 2e dose', vaccine: 'Méningocoque B', dose: '2e dose', detail: MEN_NOTE, ...at(5), level: 'obligatoire', bornFrom: SINCE_2023, catchUpTo: years(5) },
  { key: 'vac-menacwy-1', title: 'Méningocoques ACWY, 1re dose', vaccine: 'Méningocoques ACWY', dose: '1re dose', detail: MEN_NOTE, ...at(6), level: 'obligatoire', bornFrom: SINCE_2023, catchUpTo: years(5) },
  { key: 'vac-hexa-3', title: 'Hexavalent, rappel', vaccine: HEXA, dose: 'Rappel', detail: HEXA_NOTE, ...at(11), level: 'obligatoire', mandatoryFrom: SINCE_2018, catchUpTo: years(5) },
  { key: 'vac-pneumo-3', title: 'Pneumocoque, rappel', vaccine: 'Pneumocoque', dose: 'Rappel', ...at(11), level: 'obligatoire', mandatoryFrom: SINCE_2018, catchUpTo: 24 },
  {
    key: 'vac-ror-1',
    title: 'ROR (rougeole, oreillons, rubéole), 1re dose',
    vaccine: 'ROR (rougeole, oreillons, rubéole)',
    dose: '1re dose',
    detail: 'Deux doses protègent durablement. Si une dose a été faite avant 12 mois, par exemple avant un voyage, il en faut trois au total. En cas de retard, on complète à deux doses reçues après 12 mois, à au moins un mois d\'écart.',
    ...at(12),
    level: 'obligatoire',
    mandatoryFrom: SINCE_2018,
    catchUpTo: years(18),
  },
  {
    key: 'vac-menc-2',
    title: 'Méningocoque C, rappel',
    vaccine: 'Méningocoque C',
    dose: 'Rappel',
    detail: 'Vaccination obligatoire à 5 et 12 mois pour les enfants nés entre 2018 et 2022. Ce vaccin n\'est plus commercialisé : en cas de retard, il est remplacé par le vaccin contre les méningocoques ACWY.',
    ...at(12),
    level: 'obligatoire',
    bornFrom: SINCE_2018,
    bornBefore: SINCE_2023,
  },
  { key: 'vac-menacwy-2', title: 'Méningocoques ACWY, rappel', vaccine: 'Méningocoques ACWY', dose: 'Rappel', detail: MEN_NOTE, ...at(12), level: 'obligatoire', bornFrom: SINCE_2023, catchUpTo: years(5) },
  { key: 'vac-menb-3', title: 'Méningocoque B, rappel', vaccine: 'Méningocoque B', dose: 'Rappel', detail: MEN_NOTE, ...at(12), level: 'obligatoire', bornFrom: SINCE_2023, catchUpTo: years(5) },
  {
    key: 'vac-ror-2',
    title: 'ROR (rougeole, oreillons, rubéole), 2e dose',
    vaccine: 'ROR (rougeole, oreillons, rubéole)',
    dose: '2e dose',
    ...between(16, 19, 'entre 16 et 18 mois'),
    level: 'obligatoire',
    mandatoryFrom: SINCE_2018,
    catchUpTo: years(18),
  },
  {
    key: 'vac-men-rattrapage-acwy',
    title: 'Méningocoques ACWY, rattrapage',
    vaccine: 'Méningocoques ACWY',
    dose: 'Rattrapage (1 dose)',
    detail: 'Pour les enfants nés avant 2023 : une dose est recommandée entre 2 et 4 ans, même s\'ils ont déjà reçu le vaccin contre le méningocoque C.',
    ...between(years(2), years(5), 'entre 2 et 4 ans'),
    level: 'recommande',
    bornBefore: SINCE_2023,
  },
  {
    key: 'vac-men-rattrapage-b',
    title: 'Méningocoque B, rattrapage',
    vaccine: 'Méningocoque B',
    dose: 'Rattrapage (2 doses)',
    detail: 'Pour les enfants nés avant 2023 : deux doses sont recommandées entre 2 et 4 ans. Le calendrier officiel indique selon les pages un écart minimal d\'un mois ou de deux mois : le médecin fixe la date de la seconde dose.',
    ...between(years(2), years(5), 'entre 2 et 4 ans'),
    level: 'recommande',
    bornBefore: SINCE_2023,
  },
  {
    key: 'vac-grippe',
    kind: 'advice',
    title: 'Vaccin contre la grippe, chaque automne',
    vaccine: 'Grippe saisonnière',
    detail: 'La vaccination annuelle contre la grippe peut être proposée à tous les enfants de 2 à 17 ans. Elle est recommandée dès 6 mois pour les enfants qui ont une maladie chronique. Avant 9 ans, la première vaccination se fait en deux doses à au moins quatre semaines d\'écart, puis une dose chaque année.',
    ...between(6, years(18), 'chaque automne, dès 6 mois si maladie chronique'),
    level: 'cible',
    months: [10, 11, 12, 1],
  },
  {
    key: 'vac-dtcap-6ans',
    title: 'Rappel diphtérie, tétanos, polio, coqueluche',
    vaccine: 'DTCaP (diphtérie, tétanos, polio, coqueluche)',
    dose: 'Rappel de 6 ans',
    detail: 'Rappel recommandé, non obligatoire : seules les vaccinations du nourrisson le sont.',
    ...at(years(6), 12),
    level: 'recommande',
    catchUpTo: years(11),
  },
  {
    key: 'vac-dtcap-11ans',
    title: 'Rappel diphtérie, tétanos, polio, coqueluche',
    vaccine: 'Diphtérie, tétanos, polio, coqueluche',
    dose: 'Rappel de 11-13 ans',
    detail: 'Rappel recommandé, non obligatoire. Le rappel suivant se fait à 25 ans.',
    ...between(years(11), years(14), 'entre 11 et 13 ans'),
    level: 'recommande',
    catchUpTo: years(18),
  },
  {
    key: 'vac-hpv-1',
    title: 'Papillomavirus (HPV), 1re dose',
    vaccine: 'Papillomavirus (HPV)',
    dose: '1re dose',
    detail: 'Pour les filles et les garçons : deux doses entre 11 et 14 ans. La vaccination est proposée gratuitement au collège, en classe de 5e, avec l\'accord des parents. Elle peut aussi se faire chez le médecin, le pharmacien, l\'infirmier ou la sage-femme. Elle protège contre plusieurs cancers.',
    ...between(years(11), years(15), 'entre 11 et 14 ans'),
    level: 'recommande',
    catchUpTo: years(27),
  },
  {
    key: 'vac-hpv-2',
    title: 'Papillomavirus (HPV), 2e dose',
    vaccine: 'Papillomavirus (HPV)',
    dose: '2e dose',
    detail: 'Entre 5 et 13 mois après la première dose. C\'est l\'âge à la première dose qui compte : si la vaccination commence à 15 ans ou plus, elle se fait en trois doses sur moins d\'un an. Le rattrapage est possible jusqu\'à 26 ans, pour les filles comme pour les garçons.',
    ...between(years(11.5), years(15), 'entre 11 et 14 ans'),
    level: 'recommande',
    catchUpTo: years(27),
  },
  {
    key: 'vac-menacwy-ado',
    title: 'Méningocoques ACWY, dose de l\'adolescent',
    vaccine: 'Méningocoques ACWY',
    dose: 'Dose de l\'adolescent',
    detail: 'Une dose pour tous les adolescents, même s\'ils ont été vaccinés bébés. Elle est souvent proposée au collège en même temps que le vaccin HPV. Rattrapage possible jusqu\'à 24 ans.',
    ...between(years(11), years(15), 'entre 11 et 14 ans'),
    level: 'recommande',
    catchUpTo: years(25),
  },
  {
    key: 'vac-hepb-rattrapage',
    title: 'Hépatite B, si l\'enfant n\'a pas été vacciné',
    vaccine: 'Hépatite B',
    dose: 'Rattrapage',
    detail: 'Pour les enfants et adolescents qui n\'ont pas reçu ce vaccin bébés : le rattrapage est recommandé jusqu\'à 15 ans inclus. Il se fait en trois doses, ou entre 11 et 15 ans en deux doses à six mois d\'écart.',
    ...between(years(11), years(16), 'jusqu\'à 15 ans'),
    level: 'cible',
  },
  {
    key: 'vac-varicelle-ado',
    title: 'Varicelle, si l\'enfant ne l\'a jamais eue',
    vaccine: 'Varicelle',
    dose: '2 doses',
    detail: 'Proposé aux adolescents de 12 à 18 ans qui n\'ont pas eu la varicelle, ou dont l\'histoire est incertaine : deux doses à quelques semaines d\'écart. Une prise de sang peut être faite avant. Ce vaccin ne se fait pas pendant une grossesse, et une grossesse est à éviter dans le mois qui suit.',
    ...between(years(12), years(18), 'entre 12 et 18 ans'),
    level: 'cible',
  },
  {
    key: 'vac-menb-ado',
    title: 'Méningocoque B, pour les 15-24 ans',
    vaccine: 'Méningocoque B',
    dose: 'Schéma de l\'adolescent',
    detail: 'Cette vaccination peut être proposée entre 15 et 24 ans, et elle est prise en charge par l\'Assurance maladie. Elle se fait en deux ou trois doses selon le vaccin, toujours le même du début à la fin. À discuter avec le médecin.',
    ...between(years(15), years(18), 'à partir de 15 ans'),
    level: 'cible',
  },
  {
    key: 'adv-coqueluche-entourage',
    kind: 'advice',
    title: 'Coqueluche : protéger le bébé par son entourage',
    vaccine: 'Coqueluche',
    detail: 'La coqueluche est grave avant 3 mois, et le bébé n\'est pas encore protégé par ses propres vaccins. La vaccination de la mère pendant chaque grossesse le protège. Elle se fait dès le deuxième trimestre, de préférence entre 20 et 36 semaines d\'aménorrhée. Si elle n\'a pas été faite, ou si l\'accouchement a eu lieu moins d\'un mois après, la mère est vaccinée avant la sortie de maternité et un rappel est recommandé pour les proches qui s\'occupent du bébé et dont la dernière dose date de plus de 5 ans.',
    ...between(0, 3, 'les premiers mois'),
    level: 'recommande',
  },
  {
    key: 'adv-vaccins-situation',
    kind: 'advice',
    title: 'D\'autres vaccins selon la situation de l\'enfant',
    vaccine: 'Vaccins ciblés',
    detail: 'Certains vaccins ne concernent que quelques enfants : Covid-19 chaque automne dès 6 mois en cas de risque de forme grave, hépatite A dès 12 mois selon les voyages ou certaines maladies, fièvre jaune en Guyane, où elle est obligatoire à partir de 1 an, dengue ou chikungunya dans certains territoires d\'outre-mer, vaccins du voyage. Le médecin ou le centre de vaccination indique ce qui convient.',
    ...between(6, years(18), 'à tout âge, selon la situation'),
    level: 'cible',
  },
]

export const VACCINE_STEPS: PathwayStep[] = drafts.map(({ vaccine, dose, kind, ...d }) => ({
  ...d,
  category: 'vaccine',
  kind: kind ?? 'action',
  source: 'vaccins',
  ...(kind === 'advice' ? {} : { record: { type: 'vaccinations' as const, values: { vaccine, ...(dose ? { dose } : {}) } } }),
}))
