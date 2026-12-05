import type { PathwayStep } from '../pathway'
import { between, years } from './helpers'

// Repères de développement, formulés pour les parents.
// De 6 mois à 6 ans : items des grilles du livret officiel « Détecter les signes d'un développement
// inhabituel chez les enfants de moins de 7 ans » (2e édition, 2024), repris par le carnet de santé 2025.
// Ce sont les âges où l'absence d'une acquisition devient inhabituelle (acquise par 90 % des enfants).
// Avant 6 mois et à 8-9 ans : items des examens du carnet de santé 2025, sans seuil d'orientation.
// Conseils : carnet de santé 2025, sauf mention contraire.

type Domain = 'Motricité' | 'Gestes fins' | 'Langage' | 'Relations' | 'Compréhension' | 'Autonomie'
type Item = [slug: string, domain: Domain, title: string]

const CONSULT = 'Chaque enfant avance à son rythme, et un seul repère manquant ne suffit pas à conclure. Parlez-en à votre médecin ou à la PMI, sans attendre le prochain examen si plusieurs repères manquent ou si vous êtes inquiet. Si votre enfant perd une compétence qu\'il avait acquise, consultez rapidement. Le médecin peut l\'orienter vers une plateforme de coordination et d\'orientation, qui organise bilans et interventions sans avance de frais. Pour un enfant né prématuré, c\'est l\'âge corrigé qui compte jusqu\'à 2 ans.'

/** Landmarks expected by `age` months, usually emerging from `from` months. */
function landmarks(age: number, from: number, label: string, items: Item[]): PathwayStep[] {
  return items.map(([slug, domain, title]) => ({
    key: `dev-${age}-${slug}`,
    category: 'development',
    kind: 'milestone',
    level: 'repere',
    title,
    detail: `${domain}. Repère attendu ${label}.`,
    alert: CONSULT,
    ...between(from, age, label),
    record: { type: 'milestones', values: { title } },
    source: 'developpement',
  }))
}

const LANDMARKS: PathwayStep[] = [
  ...landmarks(1, 0, 'vers 1 mois', [
    ['tete-ventre', 'Motricité', 'Sur le ventre, soulève la tête'],
    ['suit-yeux', 'Gestes fins', 'Suit des yeux un visage ou un objet'],
    ['reagit-voix', 'Langage', 'Réagit à la voix et aux bruits'],
    ['regard', 'Relations', 'Regarde dans les yeux'],
  ]),
  ...landmarks(2, 1, 'vers 2 mois', [
    ['membres', 'Motricité', 'Bouge bras et jambes de façon variée et symétrique'],
    ['gazouille', 'Langage', 'Gazouille'],
  ]),
  ...landmarks(3, 1, 'vers 3 mois', [
    ['sourire', 'Relations', 'Sourit en réponse à un sourire'],
  ]),
  ...landmarks(4, 2, 'vers 4 mois', [
    ['tete-droite', 'Motricité', 'Tient sa tête droite quand on le maintient assis'],
    ['avant-bras', 'Motricité', 'Sur le ventre, s\'appuie sur les avant-bras'],
    ['mains', 'Gestes fins', 'Joue avec ses mains et commence à attraper des objets'],
    ['vocalise', 'Langage', 'Vocalise et se tourne vers un bruit'],
    ['attention', 'Relations', 'S\'agite ou pleure pour attirer l\'attention, se calme à la voix'],
  ]),
  ...landmarks(6, 4, 'vers 6 mois', [
    ['assis-appui', 'Motricité', 'Tient assis en s\'appuyant sur ses mains'],
    ['saisit', 'Gestes fins', 'Attrape un objet qu\'on lui présente'],
    ['deux-mains', 'Gestes fins', 'Se sert autant d\'une main que de l\'autre'],
    ['sons-varies', 'Langage', 'Fait des sons variés (« ba », « ga », « ma »)'],
    ['tourne-tete', 'Langage', 'Tourne la tête vers la personne qui lui parle'],
    ['cherche-regard', 'Relations', 'Cherche le regard de l\'autre'],
  ]),
  ...landmarks(9, 6, 'vers 9 mois', [
    ['objet-cache', 'Compréhension', 'Cherche un objet qu\'on vient de cacher'],
    ['prenom', 'Langage', 'Réagit à son prénom'],
  ]),
  ...landmarks(12, 9, 'vers 12 mois', [
    ['assis-seul', 'Motricité', 'Passe seul de couché à assis et tient assis sans appui'],
    ['se-deplace', 'Motricité', 'Se déplace seul en s\'aidant de ses bras et de ses jambes'],
    ['pince', 'Gestes fins', 'Attrape un petit objet entre le pouce et l\'index'],
    ['manipule', 'Gestes fins', 'Manipule des objets avec les deux mains'],
    ['syllabes', 'Langage', 'Répète des syllabes (« ba-ba », « pa-pa »)'],
    ['non', 'Langage', 'Comprend le « non »'],
    ['gestes-sociaux', 'Relations', 'Fait « au revoir » ou « bravo »'],
    ['attention-conjointe', 'Relations', 'Regarde ce qu\'on lui montre du doigt'],
  ]),
  ...landmarks(18, 12, 'vers 18 mois', [
    ['marche', 'Motricité', 'Marche seul, sans aide, sur plus de cinq pas'],
    ['se-leve', 'Motricité', 'Se relève seul du sol'],
    ['cubes-2', 'Gestes fins', 'Empile deux cubes'],
    ['recipient', 'Gestes fins', 'Met un petit objet dans un petit récipient'],
    ['mots-5', 'Langage', 'Dit spontanément au moins cinq mots'],
    ['consignes', 'Langage', 'Comprend une consigne simple et montre une image sur demande'],
    ['pointe', 'Relations', 'Montre du doigt ce qui l\'intéresse pour le partager'],
    ['refus', 'Relations', 'Sait exprimer un refus'],
  ]),
  ...landmarks(24, 18, 'vers 2 ans', [
    ['court', 'Motricité', 'Court, et monte les escaliers marche par marche, même tenu par la main'],
    ['ballon', 'Motricité', 'Tape dans un ballon quand on lui montre'],
    ['cubes-5', 'Gestes fins', 'Empile cinq cubes et encastre des formes simples'],
    ['mots-10', 'Langage', 'Utilise plus de dix mots courants'],
    ['deux-mots', 'Langage', 'Associe deux mots (« encore gâteau »)'],
    ['faire-semblant', 'Relations', 'Joue à faire semblant'],
    ['autres-enfants', 'Relations', 'S\'intéresse aux autres enfants'],
    ['cuillere', 'Autonomie', 'Se sert seul d\'une cuillère, même maladroitement'],
  ]),
  ...landmarks(36, 24, 'vers 3 ans', [
    ['escalier', 'Motricité', 'Monte l\'escalier seul en alternant les pieds, en se tenant à la rampe'],
    ['saute-marche', 'Motricité', 'Saute d\'une marche'],
    ['cercle', 'Gestes fins', 'Copie un cercle et empile huit cubes'],
    ['phrases-3', 'Langage', 'Fait des phrases de trois mots'],
    ['je', 'Langage', 'Dit son prénom ou « je »'],
    ['consigne-sans-geste', 'Compréhension', 'Comprend une consigne simple sans qu\'on fasse le geste'],
    ['joue-avec', 'Relations', 'Aime jouer avec des enfants de son âge'],
    ['vetement', 'Autonomie', 'Enfile seul un vêtement'],
  ]),
  ...landmarks(48, 36, 'vers 4 ans', [
    ['saute', 'Motricité', 'Saute à pieds joints et pédale (tricycle ou vélo à petites roues)'],
    ['lance', 'Motricité', 'Lance un ballon dans la direction voulue'],
    ['reste-assis', 'Motricité', 'Sait rester assis quand il le faut'],
    ['bonhomme', 'Gestes fins', 'Dessine un bonhomme têtard et copie une croix'],
    ['compris', 'Langage', 'Se fait comprendre par une personne extérieure à la famille'],
    ['pourquoi', 'Langage', 'Pose des questions (« pourquoi ? »)'],
    ['imaginaire', 'Compréhension', 'Invente des histoires dans ses jeux'],
    ['compte-4', 'Compréhension', 'Compte quatre objets et trie par couleur ou par forme'],
    ['termine', 'Compréhension', 'Termine une activité commencée, hors écran'],
    ['tour', 'Relations', 'Attend son tour dans un jeu'],
    ['manteau', 'Autonomie', 'Met son manteau seul'],
  ]),
  ...landmarks(60, 48, 'vers 5 ans', [
    ['equilibre', 'Motricité', 'Tient en équilibre sur un pied au moins cinq secondes'],
    ['ligne', 'Motricité', 'Marche sur une ligne et attrape un ballon à deux mains'],
    ['prenom-ecrit', 'Gestes fins', 'Copie son prénom en majuscules d\'après un modèle, et copie un carré'],
    ['phrases-6', 'Langage', 'Fait des phrases de six mots bien construites'],
    ['couleurs', 'Langage', 'Nomme au moins trois couleurs'],
    ['dans-sur', 'Langage', 'Comprend « dans », « sur » et « derrière »'],
    ['image', 'Compréhension', 'Décrit une image'],
    ['compte-10', 'Compréhension', 'Compte jusqu\'à dix'],
    ['attention-10', 'Compréhension', 'Reste concentré dix minutes sur une activité qui l\'intéresse, hors écran'],
    ['regles', 'Relations', 'Respecte les règles d\'un jeu collectif'],
    ['prenoms', 'Relations', 'Connaît le prénom de plusieurs camarades'],
  ]),
  ...landmarks(72, 60, 'vers 6 ans', [
    ['cloche-pied', 'Motricité', 'Saute à cloche-pied trois à cinq fois de suite'],
    ['court-arret', 'Motricité', 'Court avec aisance et s\'arrête net'],
    ['triangle', 'Gestes fins', 'Copie un triangle'],
    ['raconte', 'Langage', 'Raconte une histoire avec un début et une fin'],
    ['tour-parole', 'Langage', 'Attend son tour pour parler'],
    ['chiffres', 'Compréhension', 'Reconnaît les chiffres de 0 à 9 et compte dix objets'],
    ['repete-chiffres', 'Compréhension', 'Répète trois chiffres dans l\'ordre'],
    ['amis', 'Relations', 'Se fait des amis et les garde'],
    ['emotions', 'Relations', 'Reconnaît les émotions des autres'],
    ['routine', 'Autonomie', 'Enchaîne seul une routine (se laver les dents, mettre son pyjama)'],
    ['vetement', 'Autonomie', 'Ferme seul son vêtement, se lave et s\'essuie les mains'],
  ]),
  ...landmarks(108, 96, 'vers 8-9 ans', [
    ['habille', 'Autonomie', 'S\'habille entièrement seul'],
    ['jours', 'Compréhension', 'Connaît les jours de la semaine'],
  ]),
]

type Advice = Pick<PathwayStep, 'key' | 'title' | 'detail' | 'from' | 'to' | 'ageLabel' | 'months'> & { category?: PathwayStep['category'], source?: string }

const advice: Advice[] = [
  {
    key: 'adv-eveil-bebe',
    title: 'Parler, regarder, porter et laisser bouger',
    detail: 'Dès la naissance, prendre le bébé dans les bras, lui parler et le regarder nourrit son éveil. Quand il est éveillé, l\'installer au sol sur un tapis ferme, dans un espace protégé, libre de ses mouvements, sur le dos ou sur le ventre, avec un adulte qui joue avec lui. Le trotteur est déconseillé : il expose aux chutes et peut retarder la marche.',
    ...between(0, 12, 'de la naissance à 1 an'),
  },
  {
    key: 'adv-couchage',
    category: 'prevention',
    title: 'Couchage sécurisé : sur le dos, dans son lit, sans rien autour',
    detail: 'Toujours coucher le bébé sur le dos, à plat : jamais sur le ventre ni sur le côté, même s\'il régurgite. Dans son propre lit à barreaux, en turbulette à sa taille, sur un matelas ferme avec un drap-housse bien fixé. Rien dans le lit : ni oreiller, ni couette, ni couverture, ni tour de lit, ni cale-bébé, ni coussin d\'allaitement, ni doudou, ni jouet. Pas de second matelas dans un lit parapluie. Chambre entre 18 et 20 °C, sans tabac. Si possible, lit dans la chambre des parents les six premiers mois. Jamais de sommeil dans un lit d\'adulte, un canapé, un fauteuil ou un pouf, même pour une courte sieste, et ne vous endormez pas avec le bébé dans les bras. Jamais de médicament pour le faire dormir.',
    ...between(0, 12, 'la première année'),
  },
  {
    key: 'adv-pleurs',
    category: 'prevention',
    title: 'Pleurs : ne jamais secouer un bébé',
    detail: 'Un bébé pleure en moyenne jusqu\'à deux heures par jour. Si les pleurs deviennent trop difficiles à supporter, couchez-le sur le dos dans son lit, sortez de la pièce et demandez de l\'aide. Ne criez pas, ne le secouez jamais : secouer un bébé peut provoquer des lésions du cerveau irréversibles et un handicap à vie. S\'il ne pleure pas comme d\'habitude et que rien ne le console, contactez un professionnel de santé.',
    ...between(0, 12, 'la première année'),
  },
  {
    key: 'adv-parents-fatigue',
    category: 'prevention',
    title: 'Parents : demander de l\'aide n\'est pas un échec',
    detail: 'La fatigue et le découragement sont fréquents après une naissance, chez la mère comme chez l\'autre parent. Une tristesse qui dure, une anxiété envahissante ou le sentiment de ne pas y arriver se disent au médecin, à la sage-femme ou à la PMI : la dépression après une naissance se soigne. Le numéro 0 805 382 300 écoute et soutient les parents.',
    ...between(0, 12, 'la première année'),
  },
  {
    key: 'adv-securite-bebe',
    category: 'prevention',
    title: 'Sécurité du tout-petit',
    detail: 'Ne jamais laisser un bébé seul dans son bain, sur la table à langer ou dans la voiture. Pas de collier, de chaîne ni de cordon autour du cou. Bain à 37 °C. Toujours l\'attacher dans sa chaise haute et dans sa poussette. En porte-bébé, le garder vertical, le visage dégagé.',
    ...between(0, years(2), 'de la naissance à 2 ans'),
  },
  {
    key: 'adv-tabac',
    category: 'prevention',
    title: 'Un air sain à la maison',
    detail: 'Ne jamais fumer ni vapoter en présence de l\'enfant, à la maison comme en voiture. Aérer le logement au moins dix minutes chaque jour, en toute saison.',
    ...between(0, years(3), 'de la naissance à 3 ans'),
  },
  {
    key: 'adv-sommeil-nourrisson',
    title: 'Sommeil du nourrisson',
    detail: 'Un nouveau-né dort 15 à 17 heures par jour jusqu\'à 2 mois. Entre 4 et 9 mois, il fait en général trois siestes, puis deux entre 9 et 12 mois. De 6 mois à 1 an, le coucher encore éveillé l\'aide à s\'endormir seul. Pas de biberon au lit.',
    ...between(0, 12, 'la première année'),
  },
  {
    key: 'adv-ecrans-0-3',
    title: 'Avant 3 ans, pas d\'écrans',
    detail: 'C\'est la consigne du carnet de santé. Ne pas laisser l\'enfant dans une pièce où un écran est allumé, même s\'il ne le regarde pas. Pas de téléphone, de tablette, de casque ni d\'écouteurs pour le calmer ou l\'endormir. Les adultes gagnent aussi à réduire leur propre temps d\'écran en sa présence.',
    ...between(0, years(3), 'de la naissance à 3 ans'),
    source: 'ecrans',
  },
  {
    key: 'adv-vue-audition',
    category: 'prevention',
    title: 'Vue et audition : les signes à connaître',
    detail: 'Un reflet blanc dans la pupille, un œil qui louche, un bébé qui ne suit pas du regard ou qui ne réagit pas aux bruits : parlez-en au médecin sans attendre le prochain examen.',
    ...between(0, years(6), 'de la naissance à 6 ans'),
  },
  {
    key: 'adv-education',
    title: 'Éduquer sans violence',
    detail: 'La loi interdit les violences physiques et psychologiques dans l\'éducation : fessées, gifles, cris répétés, humiliations. Éduquer sans violence ne veut pas dire tout laisser faire : poser des limites claires et rester calme aide l\'enfant à grandir. En cas de difficulté, le 0 805 382 300 soutient les parents. Le 119 répond pour tout enfant en danger.',
    ...between(0, years(18), 'à tout âge'),
  },
  {
    key: 'adv-accidents',
    category: 'prevention',
    title: 'Prévenir les accidents à la maison',
    detail: 'Dès que l\'enfant se déplace : barrières aux escaliers, fenêtres sécurisées, médicaments et produits ménagers hors de portée, piles boutons et petits objets rangés, casseroles et boissons chaudes éloignées. Ne jamais le quitter des yeux près de l\'eau, même peu profonde. En cas de brûlure, passer la peau sous l\'eau fraîche cinq à dix minutes.',
    ...between(6, years(6), 'de 6 mois à 6 ans'),
  },
  {
    key: 'adv-coucher',
    title: 'Un coucher régulier',
    detail: 'La même routine chaque soir, y compris le week-end et en vacances, aide l\'enfant à s\'endormir. Aller au lit ne doit jamais être une punition. De la lumière le matin, la pénombre le soir. Se réveiller la nuit est normal chez le jeune enfant.',
    ...between(6, years(6), 'de 6 mois à 6 ans'),
  },
  {
    key: 'adv-transport',
    category: 'prevention',
    title: 'En voiture et à vélo',
    detail: 'En voiture, l\'enfant voyage dans un siège adapté à sa taille jusqu\'à 10 ans. À vélo, le casque est obligatoire jusqu\'à 12 ans, sur son vélo comme sur un siège enfant.',
    ...between(0, years(12), 'de la naissance à 12 ans'),
  },
  {
    key: 'adv-soleil',
    category: 'prevention',
    title: 'Soleil : protéger sa peau',
    detail: 'Pas d\'exposition entre 11 h et 16 h. Chapeau, vêtements couvrants, lunettes et crème solaire. Un bébé ne s\'expose jamais directement au soleil.',
    ...between(0, years(18), 'à tout âge, aux beaux jours'),
    months: [4, 5, 6, 7, 8, 9],
  },
  {
    key: 'adv-histoires',
    title: 'Histoires, jeux et sorties',
    detail: 'Vers 16 à 18 mois, l\'enfant aime qu\'on lui raconte des histoires : c\'est un bon moment pour lire ensemble. À partir de 2 ans, favoriser les sorties, les jeux d\'extérieur et les rencontres avec d\'autres enfants. Dans les transports, préférer un livre, un jeu ou un dessin au téléphone.',
    ...between(12, years(6), 'de 1 à 6 ans'),
  },
  {
    key: 'adv-activite-petit',
    title: 'Bouger au moins trois heures par jour',
    detail: 'Jusqu\'à 5 ans, un enfant a besoin d\'au moins trois heures d\'activités physiques variées et ludiques chaque jour.',
    ...between(years(2), years(6), 'de 2 à 5 ans'),
    source: 'activite',
  },
  {
    key: 'adv-ecrans-3-6',
    title: 'De 3 à 6 ans, des écrans occasionnels et accompagnés',
    detail: 'Un usage occasionnel, limité à des contenus de qualité éducative, avec un adulte à côté. Pas d\'écran pendant les repas ni dans la chambre, et tous les écrans éteints une heure avant le coucher. Pas d\'images en 3D avant 5 ans.',
    ...between(years(3), years(6), 'de 3 à 6 ans'),
    source: 'ecrans',
  },
  {
    key: 'adv-langage-3-4',
    title: 'Langage : quand en parler',
    detail: 'Vers 3 ou 4 ans, parlez-en au médecin si l\'on comprend mal ce que dit votre enfant, s\'il bute sur les mots, s\'il tombe souvent ou si l\'école signale une difficulté.',
    ...between(years(3), years(5), 'vers 3-4 ans'),
  },
  {
    key: 'adv-sommeil-3-5',
    title: 'Sommeil de 3 à 5 ans',
    detail: 'Entre 3 et 5 ans, un enfant dort 10 à 12 heures par jour. La sieste s\'arrête entre 3 et 6 ans.',
    ...between(years(3), years(6), 'de 3 à 5 ans'),
  },
  {
    key: 'adv-activite-grand',
    title: 'Bouger au moins une heure par jour',
    detail: 'À partir de 6 ans, au moins une heure d\'activité physique par jour, dont trois fois par semaine une activité intense. Limiter le temps passé assis et se lever au moins toutes les deux heures.',
    ...between(years(6), years(18), 'de 6 à 18 ans'),
    source: 'activite',
  },
  {
    key: 'adv-ecrans-6-plus',
    title: 'Écrans : des règles claires à la maison',
    detail: 'Pas d\'écran dans la chambre ni pendant les repas, écrans éteints une heure avant le coucher, temps limité et contenus surveillés. La commission d\'experts « enfants et écrans » (2024) conseille de ne pas donner de téléphone avant 11 ans, pas de téléphone connecté à internet avant 13 ans, pas de réseaux sociaux avant 15 ans, puis seulement des réseaux jugés éthiques. Ce sont des recommandations, pas des obligations légales.',
    ...between(years(6), years(18), 'de 6 à 18 ans'),
    source: 'ecrans',
  },
  {
    key: 'adv-autonomie',
    title: 'Autonomie : traverser, rouler',
    detail: 'Vers 6 à 8 ans, l\'enfant apprend à traverser la rue et à faire du vélo sans petites roues, toujours avec un casque. Il a encore besoin d\'un adulte pour évaluer les dangers de la circulation.',
    ...between(years(6), years(9), 'de 6 à 8 ans'),
  },
  {
    key: 'adv-apprentissages',
    title: 'Lecture, écriture, calcul : repérer les difficultés',
    detail: 'Des difficultés qui durent en lecture, en écriture, en calcul ou pour rester attentif, malgré l\'aide de l\'école, méritent d\'en parler au médecin. Entre 7 et 12 ans, il peut orienter vers une plateforme de coordination et d\'orientation, qui organise les bilans sans frais pour la famille.',
    ...between(years(6), years(12), 'de 6 à 12 ans'),
  },
  {
    key: 'adv-puberte',
    title: 'Puberté : les repères',
    detail: 'Dans la grande majorité des cas, la puberté débute entre 8 et 13 ans chez la fille et entre 9 et 15 ans chez le garçon. Des signes nettement plus précoces, ou une inquiétude sur un démarrage tardif, se discutent avec le médecin. Les premières règles sont l\'occasion de parler des douleurs et de l\'endométriose.',
    ...between(years(8), years(15), 'de 8 à 15 ans'),
  },
  {
    key: 'adv-sante-mentale',
    title: 'Moral, harcèlement : rester attentif',
    detail: 'Un changement de comportement, une tristesse qui dure, un refus d\'aller en cours ou des difficultés scolaires soudaines doivent alerter. Numéros utiles : 3018 pour le harcèlement et le cyberharcèlement, 3114 pour la prévention du suicide, 119 pour l\'enfance en danger. Fil Santé Jeunes (filsantejeunes.com) écoute les jeunes de façon anonyme.',
    ...between(years(8), years(18), 'de 8 à 18 ans'),
  },
  {
    key: 'adv-ado-consultation',
    title: 'Adolescent : un temps seul avec le médecin',
    detail: 'À partir de 11 ou 12 ans, une partie de la consultation peut se faire sans les parents, et le médecin est tenu au secret. C\'est l\'occasion d\'aborder le moral, le sommeil, le tabac, l\'alcool, les autres consommations, la sexualité et le consentement.',
    ...between(years(11), years(18), 'de 11 à 18 ans'),
  },
  {
    key: 'adv-bruit',
    category: 'prevention',
    title: 'Préserver son audition',
    detail: 'La musique trop forte au casque ou en concert abîme l\'audition de façon définitive. Des sifflements ou une baisse d\'audition après une exposition au bruit se signalent au médecin.',
    ...between(years(11), years(18), 'de 11 à 18 ans'),
  },
]

const ADVICE: PathwayStep[] = advice.map(({ category, source, ...a }) => ({
  ...a,
  category: category ?? 'development',
  kind: 'advice',
  level: 'recommande',
  source: source ?? 'carnet',
}))

export const DEVELOPMENT_STEPS: PathwayStep[] = [...LANDMARKS, ...ADVICE]
