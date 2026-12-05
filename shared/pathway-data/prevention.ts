import type { PathwayStep } from '../pathway'
import { between, years } from './helpers'

// Dépistages, santé bucco-dentaire, vitamines, alimentation, bilans scolaires et prévention de l'adolescent.
// Seuls les repères retrouvés sur une source officielle ou de société savante sont repris.
// Ce qui dépend d'une convocation (école, PMI) est un conseil, pas une action à cocher.

type Draft = Omit<PathwayStep, 'kind' | 'level'> & { kind?: PathwayStep['kind'], level?: PathwayStep['level'] }

const visit = (kind: string, reason: string) => ({ type: 'visits' as const, values: { kind, reason } })

const VITAMIN_K = 'La vitamine K prévient des saignements rares mais graves du nouveau-né.'
const MT_DENTS = 'Examen de prévention « M\'T dents », pris en charge sans avance de frais chaque année de 3 à 24 ans. L\'invitation de l\'Assurance maladie n\'est pas nécessaire pour prendre rendez-vous. Les soins qui en découlent sont pris en charge s\'ils sont faits dans les 6 mois, hors orthodontie et prothèses.'

const drafts: Draft[] = [
  // --- Naissance ---
  {
    key: 'scr-neonatal',
    category: 'screening',
    title: 'Dépistage néonatal (quelques gouttes de sang au talon)',
    detail: 'Proposé à tous les nouveau-nés deux à trois jours après la naissance, le plus souvent à la maternité, avec l\'accord des parents. Il recherche des maladies rares mais graves, qui se soignent mieux quand elles sont repérées tôt : 16 maladies pour les enfants nés depuis le 1er septembre 2025. Gratuit. Vérifiez que le prélèvement est bien noté dans le carnet de santé : vous n\'êtes recontacté que si un résultat demande un contrôle.',
    ...between(0, 0.25, 'dans les premiers jours'),
    source: 'neonatal',
  },
  {
    key: 'scr-audition-naissance',
    category: 'screening',
    title: 'Test de l\'audition à la maternité',
    detail: 'Test rapide et indolore, proposé pour tous les nouveau-nés avant la sortie de maternité. Si le résultat est à recontrôler, un rendez-vous est donné : il ne veut pas dire que l\'enfant entend mal.',
    ...between(0, 0.25, 'avant la sortie de maternité'),
    source: 'carnet',
  },
  {
    key: 'prev-vitamine-k',
    category: 'prevention',
    title: 'Vitamine K, 1re dose',
    detail: `${VITAMIN_K} La première dose est donnée à la naissance : soit une injection unique, soit une dose par la bouche, suivie alors de deux autres. Pour un bébé prématuré ou malade, c'est l'équipe médicale qui fixe le schéma.`,
    ...between(0, 0.07, 'à la naissance'),
    source: 'vitaminek',
  },
  {
    key: 'prev-vitamine-k-2',
    category: 'prevention',
    title: 'Vitamine K, 2e dose',
    detail: `${VITAMIN_K} Quand elle est donnée par la bouche, une deuxième dose est prévue entre le 4e et le 7e jour, souvent après le retour à la maison. Inutile si le bébé a reçu la vitamine K en injection à la naissance.`,
    ...between(0.1, 0.25, 'entre le 4e et le 7e jour'),
    source: 'vitaminek',
  },
  {
    key: 'prev-vitamine-k-3',
    category: 'prevention',
    level: 'cible',
    title: 'Vitamine K, 3e dose',
    detail: `${VITAMIN_K} Quand elle est donnée par la bouche, une troisième dose est prévue à 1 mois. Elle ne peut être omise que si le bébé est nourri uniquement au lait infantile : elle reste nécessaire en cas d'allaitement, même partiel. Inutile si le bébé a reçu la vitamine K en injection à la naissance.`,
    ...between(1, 1.25, 'à 1 mois'),
    source: 'vitaminek',
  },
  {
    key: 'adv-jaunisse',
    category: 'prevention',
    kind: 'advice',
    title: 'Teint jaune ou selles décolorées : consulter',
    detail: 'Si la peau ou le blanc des yeux du bébé restent jaunes au-delà de 15 jours, ou si ses selles sont très claires, blanches ou beiges, consultez votre médecin sans attendre. Le carnet de santé contient une échelle des couleurs de selles.',
    ...between(0, 2, 'les premières semaines'),
    source: 'carnet',
  },
  {
    key: 'scr-hanches-echo',
    category: 'screening',
    level: 'cible',
    title: 'Échographie des hanches',
    detail: 'Seulement si le bébé est né par le siège, s\'il y a un antécédent familial proche, en cas de torticolis ou de déformation des pieds, ou si le médecin le demande. Elle se fait à l\'âge de 1 mois, plus tôt si l\'examen des hanches est anormal. Le médecin examine les hanches à chaque visite jusqu\'à la marche.',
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
    detail: 'De la naissance à 2 ans, une dose quotidienne de vitamine D est recommandée. Suivez la prescription du médecin : il s\'agit d\'un médicament, dont le nombre de gouttes dépend du produit. N\'y ajoutez pas et ne le remplacez pas par un complément alimentaire, qui expose à des erreurs de dose.',
    ...between(0, years(2), 'de la naissance à 2 ans'),
    source: 'vitamined',
  },
  {
    key: 'adv-vitamine-d-2-18',
    category: 'prevention',
    kind: 'advice',
    title: 'Vitamine D, à poursuivre',
    detail: 'De 2 à 18 ans, la vitamine D reste recommandée : chaque jour de préférence, ou en doses espacées prescrites par le médecin, par exemple en automne et en hiver. Utilisez le médicament prescrit, pas un complément alimentaire. Les besoins sont plus élevés pour certains enfants, par exemple en cas de peau foncée, d\'obésité, de régime végétalien ou de très faible exposition au soleil.',
    ...between(years(2), years(18), 'de 2 à 18 ans'),
    source: 'vitamined',
  },

  // --- Alimentation ---
  {
    key: 'adv-allaitement',
    category: 'prevention',
    kind: 'advice',
    title: 'Les premiers mois : uniquement du lait',
    detail: 'Lait maternel, aussi longtemps que vous le souhaitez et le pouvez, ou lait infantile adapté à l\'âge. Les boissons végétales (soja, amande, riz) et le lait de vache ne conviennent pas avant 1 an.',
    ...between(0, 4, 'de la naissance à 4 mois'),
    source: 'alimentation',
  },
  {
    key: 'prev-diversification',
    category: 'prevention',
    title: 'Début de la diversification alimentaire',
    detail: 'Elle commence entre 4 et 6 mois : pas avant 4 mois, et après 6 mois le lait seul ne suffit plus. Tous les groupes d\'aliments peuvent être proposés dès le début, y compris l\'œuf, le poisson, le gluten, l\'arachide et les fruits à coque. Arachide et fruits à coque se donnent uniquement en poudre ou en purée, jamais entiers avant 6 ans, à cause du risque d\'étouffement. En cas d\'allergie dans la famille, ou pour un bébé né prématuré, parlez-en d\'abord au médecin.',
    ...between(4, 6.5, 'entre 4 et 6 mois'),
    record: { type: 'milestones', values: { title: 'Début de la diversification alimentaire' } },
    source: 'alimentation',
  },
  {
    key: 'adv-sel-sucre',
    category: 'prevention',
    kind: 'advice',
    title: 'Ni sel ni sucre ajoutés',
    detail: 'Ne pas ajouter de sel ni de sucre dans les repas. Éviter les boissons sucrées, les jus de fruits, les biscuits et le chocolat avant 3 ans. De 1 à 3 ans, environ un demi-litre de lait par jour, de préférence un lait de croissance ou du lait entier.',
    ...between(4, years(3), 'de 4 mois à 3 ans'),
    source: 'alimentation',
  },
  {
    key: 'adv-aliments-risque',
    category: 'prevention',
    kind: 'advice',
    title: 'Aliments à éviter chez le jeune enfant',
    detail: 'Pas de miel avant 1 an. Jusqu\'à 5 ans : pas de lait cru ni de fromage au lait cru (sauf les fromages à pâte pressée cuite comme l\'emmental ou le comté), pas d\'œuf cru, de poisson ou de coquillage crus, et viande hachée bien cuite à cœur. Jamais de fruits à coque entiers ni d\'arachides entières avant 6 ans.',
    ...between(4, years(6), 'de 4 mois à 6 ans'),
    source: 'carnet',
  },

  // --- Vision ---
  {
    key: 'scr-vision-bebe',
    category: 'screening',
    level: 'cible',
    title: 'Bilan visuel du bébé',
    detail: 'Le médecin vérifie les yeux à chaque examen. Une recommandation de 2002, toujours en ligne à la Haute Autorité de santé, propose un bilan visuel entre 9 et 15 mois, même sans signe particulier. Entre 9 et 15 mois, un orthoptiste peut faire ce dépistage sans ordonnance. Le contrôle chez l\'ophtalmologiste compte surtout si l\'enfant est né prématuré ou avec un petit poids, ou si un parent, un frère ou une sœur a un strabisme ou un œil paresseux. Reflet blanc dans la pupille ou œil qui louche : consulter sans attendre, sans patienter jusqu\'au prochain examen.',
    ...between(9, 15),
    record: visit('ophtalmo', 'Bilan visuel du bébé'),
    source: 'vision',
  },
  {
    key: 'scr-vision-maternelle',
    category: 'screening',
    level: 'cible',
    title: 'Contrôle de la vue avant le CP',
    detail: 'La vue est mesurée aux examens de 3, 4, 5 et 6 ans. Un bilan visuel est proposé entre 2 ans et demi et 4 ans par une recommandation de 2002. Entre 2 ans et demi et 5 ans, un orthoptiste peut dépister un trouble de la vue sans ordonnance.',
    ...between(30, 60, 'entre 2 ans et demi et 5 ans'),
    record: visit('ophtalmo', 'Contrôle de la vue'),
    source: 'vision',
  },

  // --- École ---
  {
    key: 'scr-ecole-maternelle',
    category: 'screening',
    kind: 'advice',
    level: 'obligatoire',
    title: 'Bilan de santé à l\'école maternelle',
    detail: 'Obligatoire sur convocation, pour les enfants de 3 à 4 ans. Il est organisé à l\'école par la PMI, ou à défaut par le médecin de l\'Éducation nationale : vue, audition, langage, poids, taille. La présence d\'un parent est demandée, avec le carnet de santé. Vous n\'avez pas de rendez-vous à prendre. S\'il n\'a pas lieu dans l\'école de votre enfant, l\'examen chez votre médecin le remplace.',
    ...between(years(3), years(5), 'entre 3 et 4 ans'),
    source: 'ecole',
  },
  {
    key: 'scr-ecole-6ans',
    category: 'screening',
    kind: 'advice',
    level: 'obligatoire',
    title: 'Visite médicale à l\'école, en grande section ou au CP',
    detail: 'Une visite par le médecin de l\'Éducation nationale est prévue au cours de la sixième année. Quand elle a lieu, elle tient lieu d\'examen de 5 ans, mais elle ne remplace pas l\'examen de 6 ans. Elle n\'est pas organisée partout : si votre enfant n\'est pas convoqué, faites faire l\'examen de 5 ans par votre médecin.',
    ...between(years(5), years(6), 'entre 5 et 6 ans'),
    source: 'ecole',
  },
  {
    key: 'scr-cardio-6ans',
    category: 'screening',
    level: 'obligatoire',
    title: 'Dépistage cardio-neuro-vasculaire de la 7e année',
    detail: 'Un rendez-vous de dépistage précoce des maladies du cœur et des vaisseaux, notamment l\'excès de cholestérol d\'origine familiale, est prévu dans l\'année qui suit le 6e anniversaire (loi du 27 juillet 2026). Il doit être réalisé par un médecin spécialement formé. Les parents peuvent le refuser : l\'obligation est remplie dès que le médecin note dans le carnet de santé que le dépistage a été fait ou qu\'il a été refusé. La loi s\'applique depuis le 29 juillet 2026, mais son contenu pratique n\'est pas détaillé : parlez-en au médecin lors de l\'examen de 6 ans.',
    ...between(years(6), years(7), 'entre 6 et 7 ans'),
    record: visit('autre', 'Dépistage cardio-neuro-vasculaire'),
    source: 'cardio',
  },
  {
    key: 'scr-ecole-12ans',
    category: 'screening',
    kind: 'advice',
    level: 'obligatoire',
    title: 'Dépistage infirmier au collège',
    detail: 'Un bilan par l\'infirmier ou l\'infirmière de l\'Éducation nationale est prévu au cours de la douzième année, le plus souvent en 6e. Un parent peut y assister. Il n\'est pas organisé partout : l\'examen de 11 à 13 ans chez le médecin reste à faire dans tous les cas.',
    ...between(years(11), years(12), 'à 11 ans'),
    source: 'ecole',
  },

  // --- Dents ---
  {
    key: 'adv-brossage-bebe',
    category: 'dental',
    kind: 'advice',
    title: 'Brosser les dents dès la première dent',
    detail: 'Deux fois par jour, par un adulte, avec une trace de dentifrice fluoré, de la taille d\'un grain de riz. La Haute Autorité de santé retient depuis novembre 2026 un dentifrice à 1 000 ppm de fluor dès la première dent, mais toutes les sources officielles ne donnent pas encore le même dosage : demandez au dentiste ou au médecin celui qui convient à votre enfant. Pas de biberon de lait ou de boisson sucrée pour s\'endormir.',
    ...between(6, years(3), 'de 6 mois à 3 ans'),
    source: 'dents',
  },
  {
    key: 'dent-premiere-visite',
    category: 'dental',
    title: 'Première visite chez le dentiste',
    detail: 'Conseillée au cours de la première année, dès les premières dents, et au plus tard à 1 an, même si tout va bien, puis au moins une fois par an. Elle habitue aussi l\'enfant au cabinet.',
    ...between(12, 24, 'à partir de 1 an'),
    record: visit('dentiste', 'Première visite chez le dentiste'),
    source: 'dents',
  },
  {
    key: 'dent-visite-2ans',
    category: 'dental',
    title: 'Visite chez le dentiste des 2 ans',
    detail: 'Le suivi chez le dentiste est conseillé chaque année dès 1 an. À partir de 3 ans, le rendez-vous annuel est pris en charge par le programme « M\'T dents ».',
    ...between(years(2), years(3), 'à 2 ans'),
    record: visit('dentiste', 'Visite chez le dentiste des 2 ans'),
    source: 'dents',
  },
  {
    key: 'adv-brossage-3-6',
    category: 'dental',
    kind: 'advice',
    title: 'Brossage : deux fois par jour, avec un adulte',
    detail: 'Deux minutes, matin et soir, avec la valeur d\'un petit pois de dentifrice fluoré. Le dosage en fluor diffère encore selon les sources officielles, de 500 à 1 000 ppm et plus : suivez le conseil du dentiste. L\'enfant recrache sans rincer. Un adulte brosse jusqu\'à 5 ans, puis surveille jusqu\'à 7 ou 8 ans. La brosse se change tous les trois mois.',
    ...between(years(3), years(6), 'de 3 à 6 ans'),
    source: 'dents',
  },
  {
    key: 'adv-brossage-6-plus',
    category: 'dental',
    kind: 'advice',
    title: 'Brossage : deux minutes, matin et soir',
    detail: 'Dentifrice fluoré, à 1 450 ppm selon la Haute Autorité de santé. Recracher sans rincer. Le dentiste peut conseiller un dosage plus fort en cas de caries fréquentes. Après un choc sur une dent, consultez un dentiste rapidement.',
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
      detail: MT_DENTS,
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
    detail: 'Se laver les mains avant de s\'occuper du bébé, éviter de l\'embrasser sur le visage et les mains quand on est enrhumé, éviter les lieux publics très fréquentés, aérer le logement chaque jour. Une injection d\'anticorps protège aussi les nourrissons du principal virus en cause : voir l\'étape correspondante dans les vaccins.',
    ...between(0, years(2), 'de la naissance à 2 ans'),
    months: [9, 10, 11, 12, 1, 2, 3],
    source: 'carnet',
  },
  {
    key: 'adv-saturnisme',
    category: 'prevention',
    kind: 'advice',
    level: 'cible',
    title: 'Plomb : en parler si le logement est ancien',
    detail: 'Un logement construit avant 1949, avec des peintures écaillées ou en travaux, peut exposer l\'enfant au plomb. Le médecin pose la question aux examens jusqu\'à 6 ans et peut prescrire une prise de sang.',
    ...between(6, years(6), 'de 6 mois à 6 ans'),
    source: 'carnet',
  },
  {
    key: 'adv-imc',
    category: 'prevention',
    kind: 'advice',
    title: 'Suivre la courbe de corpulence',
    detail: 'À partir de 2 ans, le médecin calcule l\'IMC à chaque examen et le reporte sur la courbe du carnet. C\'est lui qui interprète la courbe : une valeur isolée ne dit rien, c\'est l\'évolution qui compte.',
    ...between(years(2), years(18), 'à partir de 2 ans'),
    source: 'carnet',
  },
  {
    key: 'adv-soutien-psy',
    category: 'prevention',
    kind: 'advice',
    title: 'Un psychologue pris en charge, si besoin',
    detail: 'Avec « Mon soutien psy », un enfant peut bénéficier dès 3 ans de jusqu\'à 12 séances chez un psychologue partenaire, en partie remboursées, avec l\'accord des parents. Ce dispositif s\'adresse aux difficultés légères à modérées. Ce n\'est pas un service d\'urgence : en cas d\'idées suicidaires, appelez le 3114.',
    ...between(years(3), years(18), 'à partir de 3 ans'),
    source: 'ados',
  },
  {
    key: 'adv-sport',
    category: 'prevention',
    kind: 'advice',
    title: 'Sport : un questionnaire de santé suffit le plus souvent',
    detail: 'Pour une licence sportive, un mineur n\'a en général plus besoin de certificat médical : un questionnaire de santé rempli avec les parents suffit. Un certificat reste nécessaire si une réponse le demande, et pour certaines disciplines, notamment la plongée, certains sports de combat en compétition, le tir et les sports mécaniques.',
    ...between(years(4), years(18), 'à partir de 4 ans'),
    source: 'ados',
  },
  {
    key: 'adv-contraception',
    category: 'prevention',
    kind: 'advice',
    title: 'Santé sexuelle : une consultation gratuite et confidentielle',
    detail: 'Les filles et les garçons ont droit à une première consultation de contraception et de prévention, prise en charge à 100 %. De nombreux moyens de contraception sont gratuits avant 26 ans, les préservatifs de certaines marques sont délivrés gratuitement en pharmacie, et la contraception d\'urgence est gratuite. Un mineur peut demander le secret, sans accord des parents.',
    ...between(years(13), years(18), 'à l\'adolescence'),
    source: 'ados',
  },
  {
    key: 'prev-medecin-traitant',
    category: 'prevention',
    title: 'Vérifier qu\'un médecin traitant est déclaré',
    detail: 'À partir de 16 ans, le parcours de soins s\'applique : sans médecin traitant déclaré, les consultations sont moins bien remboursées. La déclaration peut être faite plus tôt par un parent. C\'est aussi l\'âge de la carte Vitale personnelle.',
    ...between(years(15.5), years(17), 'à 16 ans'),
    catchUpTo: years(18),
    source: 'ados',
  },
]

export const PREVENTION_STEPS: PathwayStep[] = drafts.map(d => ({ kind: 'action', level: 'recommande', ...d }))
