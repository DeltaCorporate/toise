import type { PathwayStep } from '../pathway'
import { between, years } from './helpers'

// Dépistages, santé bucco-dentaire, vitamines, alimentation, bilans scolaires et prévention de l'adolescent.
// Seuls les repères retrouvés sur une source officielle ou de société savante sont repris.

type Draft = Omit<PathwayStep, 'kind' | 'level'> & { kind?: PathwayStep['kind'], level?: PathwayStep['level'] }

const visit = (kind: string, reason: string) => ({ type: 'visits' as const, values: { kind, reason } })

const drafts: Draft[] = [
  // --- Naissance ---
  {
    key: 'scr-neonatal',
    category: 'screening',
    title: 'Dépistage néonatal (quelques gouttes de sang au talon)',
    detail: 'Proposé à tous les nouveau-nés à la maternité, dans les premiers jours, avec l\'accord des parents. Il recherche 16 maladies rares mais graves, qui se soignent mieux quand elles sont repérées tôt. Gratuit. Sans nouvelles, le résultat est normal.',
    ...between(0, 0.25, 'dans les premiers jours'),
    source: 'neonatal',
  },
  {
    key: 'scr-audition-naissance',
    category: 'screening',
    title: 'Test de l\'audition à la maternité',
    detail: 'Test rapide et indolore, proposé pour tous les nouveau-nés avant la sortie de maternité.',
    ...between(0, 0.25, 'avant la sortie de maternité'),
    source: 'neonatal',
  },
  {
    key: 'prev-vitamine-k',
    category: 'prevention',
    title: 'Vitamine K',
    detail: 'Donnée à la naissance puis pendant la première semaine, pour prévenir les saignements du nouveau-né. Une dose supplémentaire est prévue à 1 mois si le bébé est nourri exclusivement au sein.',
    ...between(0, 0.25, 'à la naissance et la première semaine'),
    source: 'carnet',
  },
  {
    key: 'scr-hanches-echo',
    category: 'screening',
    level: 'cible',
    title: 'Échographie des hanches',
    detail: 'Seulement si le bébé est né par le siège, s\'il y a un antécédent familial proche ou si l\'examen des hanches le justifie. Le médecin examine les hanches à chaque visite jusqu\'à la marche.',
    ...between(1, 2, 'à 1 mois'),
    record: visit('autre', 'Échographie des hanches'),
    source: 'hanches',
  },

  // --- Vitamines ---
  {
    key: 'adv-vitamine-d-0-2',
    category: 'prevention',
    kind: 'advice',
    title: 'Vitamine D tous les jours',
    detail: 'De la naissance à 2 ans, une dose quotidienne de vitamine D (400 à 800 UI par jour), prescrite par le médecin, que le bébé soit allaité ou non. Utiliser un médicament plutôt qu\'un complément alimentaire.',
    ...between(0, years(2), 'de la naissance à 2 ans'),
    source: 'vitamined',
  },
  {
    key: 'adv-vitamine-d-2-18',
    category: 'prevention',
    kind: 'advice',
    title: 'Vitamine D, à poursuivre',
    detail: 'De 2 à 18 ans, la vitamine D reste recommandée : chaque jour, ou en doses espacées prescrites par le médecin, notamment à l\'entrée et à la sortie de l\'hiver.',
    ...between(years(2), years(18), 'de 2 à 18 ans'),
    source: 'vitamined',
  },

  // --- Alimentation ---
  {
    key: 'adv-allaitement',
    category: 'prevention',
    kind: 'advice',
    title: 'Lait maternel ou lait infantile, rien d\'autre au début',
    detail: 'L\'allaitement exclusif est recommandé jusqu\'à 6 mois si possible, et au moins 4 mois. Sinon, un lait infantile adapté à l\'âge. Pas de lait de vache en boisson avant 1 an.',
    ...between(0, 6, 'de la naissance à 6 mois'),
    source: 'alimentation',
  },
  {
    key: 'prev-diversification',
    category: 'prevention',
    title: 'Début de la diversification alimentaire',
    detail: 'À commencer entre 4 et 6 mois : jamais avant 4 mois révolus, pas après 6 mois. Tous les groupes d\'aliments peuvent être proposés dès le début, y compris l\'œuf, l\'arachide, les fruits à coque, le gluten et le poisson, sans les retarder.',
    ...between(4, 6.5, 'entre 4 et 6 mois'),
    record: { type: 'milestones', values: { title: 'Début de la diversification alimentaire' } },
    source: 'alimentation',
  },
  {
    key: 'adv-sel-sucre',
    category: 'prevention',
    kind: 'advice',
    title: 'Ni sel ni sucre ajoutés',
    detail: 'Ne pas ajouter de sel ni de sucre dans les repas. Éviter les boissons sucrées, les biscuits et le chocolat avant 3 ans. De 1 à 3 ans, environ un demi-litre de lait par jour (lait de croissance, ou lait entier).',
    ...between(4, years(3), 'de 4 mois à 3 ans'),
    source: 'alimentation',
  },

  // --- Vision ---
  {
    key: 'scr-vision-bebe',
    category: 'screening',
    title: 'Bilan visuel du bébé',
    detail: 'Un bilan chez l\'ophtalmologiste ou l\'orthoptiste est recommandé entre 9 et 15 mois, pour repérer tôt un strabisme ou un œil qui travaille moins bien. L\'orthoptiste peut être consulté sans ordonnance à cet âge. Reflet blanc dans la pupille ou œil qui louche : consulter sans attendre.',
    ...between(9, 15),
    record: visit('ophtalmo', 'Bilan visuel du bébé'),
    source: 'vision',
  },
  {
    key: 'scr-vision-maternelle',
    category: 'screening',
    title: 'Contrôle de la vue avant le CP',
    detail: 'Entre 2 ans et demi et 5 ans, un dépistage des troubles de la vue peut être fait par un orthoptiste, sans ordonnance. Il complète le contrôle fait à l\'école maternelle.',
    ...between(30, 60, 'entre 2 ans et demi et 5 ans'),
    record: visit('ophtalmo', 'Contrôle de la vue'),
    source: 'vision',
  },

  // --- École ---
  {
    key: 'scr-ecole-maternelle',
    category: 'screening',
    level: 'obligatoire',
    title: 'Bilan de santé à l\'école maternelle',
    detail: 'Réalisé à l\'école par la PMI, sur convocation, le plus souvent en moyenne section : vue, audition, langage, poids, taille, vaccinations. Les parents peuvent y assister. Pensez à y apporter le carnet de santé.',
    ...between(years(3), years(4.5), 'entre 3 et 4 ans'),
    record: visit('autre', 'Bilan de santé à l\'école maternelle'),
    source: 'ecole',
  },
  {
    key: 'scr-ecole-6ans',
    category: 'screening',
    level: 'obligatoire',
    title: 'Visite médicale de la 6e année à l\'école',
    detail: 'Faite par le médecin de l\'Éducation nationale, en grande section ou au CP : langage, apprentissages, vue, audition, dos, dents.',
    ...between(years(5), years(6), 'à 5 ans'),
    record: visit('autre', 'Visite médicale scolaire de la 6e année'),
    source: 'ecole',
  },
  {
    key: 'scr-cardio-6ans',
    category: 'screening',
    level: 'obligatoire',
    title: 'Dépistage cardio-vasculaire de la 7e année',
    detail: 'Un rendez-vous de dépistage précoce des maladies cardio-vasculaires, notamment l\'excès de cholestérol d\'origine familiale, est prévu dans l\'année qui suit le 6e anniversaire (loi du 27 juillet 2026). Ses modalités pratiques ne sont pas encore toutes précisées : demandez au médecin lors de l\'examen de 6 ans.',
    ...between(years(6), years(7), 'à 6 ans'),
    record: visit('autre', 'Dépistage cardio-vasculaire'),
    source: 'examens',
  },
  {
    key: 'scr-ecole-12ans',
    category: 'screening',
    level: 'obligatoire',
    title: 'Dépistage infirmier de la 12e année au collège',
    detail: 'Fait par l\'infirmier ou l\'infirmière de l\'Éducation nationale, en 6e : croissance, vue, audition, dos, bien-être.',
    ...between(years(11), years(12), 'à 11 ans'),
    record: visit('autre', 'Dépistage infirmier de la 12e année'),
    source: 'ecole',
  },

  // --- Dents ---
  {
    key: 'adv-brossage-bebe',
    category: 'dental',
    kind: 'advice',
    title: 'Brosser les dents dès la première dent',
    detail: 'Deux fois par jour, par un adulte, avec une trace de dentifrice fluoré à 1 000 ppm. Pas de biberon de lait ou de boisson sucrée pour s\'endormir.',
    ...between(6, years(3), 'de 6 mois à 3 ans'),
    source: 'dents',
  },
  {
    key: 'dent-premiere-visite',
    category: 'dental',
    title: 'Première visite chez le dentiste',
    detail: 'Conseillée dès 1 an par les chirurgiens-dentistes, pour vérifier que tout va bien et habituer l\'enfant au cabinet.',
    ...between(12, 24, 'à partir de 1 an'),
    record: visit('dentiste', 'Première visite chez le dentiste'),
    source: 'dents',
  },
  {
    key: 'adv-brossage-3-6',
    category: 'dental',
    kind: 'advice',
    title: 'Brossage : deux fois par jour, avec un adulte',
    detail: 'Deux minutes, matin et soir, avec la valeur d\'un petit pois de dentifrice fluoré à 1 000 ppm. L\'enfant recrache sans rincer. Un adulte brosse jusqu\'à 5 ans, puis surveille jusqu\'à 7 ou 8 ans.',
    ...between(years(3), years(6), 'de 3 à 6 ans'),
    source: 'dents',
  },
  {
    key: 'adv-brossage-6-plus',
    category: 'dental',
    kind: 'advice',
    title: 'Brossage : deux minutes, matin et soir',
    detail: 'Dentifrice fluoré dosé entre 1 000 et 1 450 ppm. Recracher sans rincer. Le dentiste peut conseiller un dosage plus fort en cas de caries fréquentes.',
    ...between(years(6), years(18), 'à partir de 6 ans'),
    source: 'dents',
  },
  // « M'T dents tous les ans ! » : un examen bucco-dentaire pris en charge chaque année de 3 à 24 ans.
  ...Array.from({ length: 15 }, (_, i): Draft => {
    const age = i + 3
    return {
      key: `dent-mt-${age}`,
      category: 'dental',
      title: `Rendez-vous dentaire annuel des ${age} ans`,
      detail: 'Examen de prévention « M\'T dents », pris en charge sans avance de frais chaque année de 3 à 24 ans. L\'invitation de l\'Assurance maladie n\'est pas nécessaire pour prendre rendez-vous. Les soins qui en découlent sont aussi pris en charge s\'ils sont faits dans les 6 mois.',
      ...between(years(age), years(age + 1), `à ${age} ans`),
      record: visit('dentiste', `Rendez-vous dentaire annuel des ${age} ans`),
      source: 'dents',
    }
  }),

  // --- Prévention générale ---
  {
    key: 'adv-bronchiolite',
    category: 'prevention',
    kind: 'advice',
    title: 'Bronchiolite : les bons gestes en automne et en hiver',
    detail: 'Se laver les mains avant de s\'occuper du bébé, porter un masque en cas de rhume, éviter les lieux fermés très fréquentés et les contacts avec des personnes enrhumées, aérer le logement chaque jour.',
    ...between(0, years(2), 'de la naissance à 2 ans'),
    source: 'carnet',
  },
  {
    key: 'adv-imc',
    category: 'prevention',
    kind: 'advice',
    title: 'Suivre la courbe de corpulence',
    detail: 'À partir de 2 ans, l\'IMC se calcule au moins une fois par an et se reporte sur la courbe du carnet. Il baisse normalement jusqu\'à 5 ou 6 ans avant de remonter : une remontée plus précoce se signale au médecin.',
    ...between(years(2), years(18), 'à partir de 2 ans'),
    source: 'carnet',
  },
  {
    key: 'adv-soutien-psy',
    category: 'prevention',
    kind: 'advice',
    title: 'Un psychologue pris en charge, si besoin',
    detail: 'Avec « Mon soutien psy », un enfant peut bénéficier dès 3 ans de 12 séances par an chez un psychologue partenaire, remboursées, avec l\'accord des parents.',
    ...between(years(3), years(18), 'à partir de 3 ans'),
    source: 'ados',
  },
  {
    key: 'adv-sport',
    category: 'prevention',
    kind: 'advice',
    title: 'Sport : un questionnaire de santé suffit',
    detail: 'Pour une licence sportive, un mineur n\'a plus besoin de certificat médical : un questionnaire de santé rempli avec les parents suffit. Un certificat reste nécessaire si une réponse le demande, et pour certaines disciplines (plongée, sports de combat, sports mécaniques, tir).',
    ...between(years(6), years(18), 'de 6 à 18 ans'),
    source: 'ados',
  },
  {
    key: 'adv-contraception',
    category: 'prevention',
    kind: 'advice',
    title: 'Santé sexuelle : une consultation gratuite et confidentielle',
    detail: 'Les filles et les garçons ont droit à une première consultation de contraception et de prévention, prise en charge à 100 %. La contraception est gratuite avant 26 ans, et le secret est garanti aux mineurs.',
    ...between(years(15), years(18), 'à partir de 15 ans'),
    source: 'ados',
  },
  {
    key: 'prev-medecin-traitant',
    category: 'prevention',
    title: 'Déclarer un médecin traitant',
    detail: 'À partir de 16 ans, le parcours de soins s\'applique : sans médecin traitant déclaré, les consultations sont moins bien remboursées. La déclaration est possible plus tôt, par un parent.',
    ...between(years(16), years(17), 'à 16 ans'),
    catchUpTo: years(18),
    source: 'ados',
  },
]

export const PREVENTION_STEPS: PathwayStep[] = drafts.map(d => ({ kind: 'action', level: 'recommande', ...d }))
