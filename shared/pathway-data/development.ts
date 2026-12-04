import type { PathwayStep } from '../pathway'
import { between, years } from './helpers'

// Repères de développement : items « Développement » du carnet de santé 2025, identiques à ceux du
// livret officiel « Détecter les signes d'un développement inhabituel chez les enfants de moins de 7 ans »
// (2e édition, 2024). Formulations simplifiées pour les parents.

type Domain = 'Motricité' | 'Gestes fins' | 'Langage' | 'Relations' | 'Compréhension' | 'Autonomie'
type Item = [slug: string, domain: Domain, title: string]

const CONSULT = 'Chaque enfant avance à son rythme. Si ce repère n\'est pas acquis à cet âge, parlez-en au médecin ou à la PMI lors du prochain rendez-vous, sans attendre si plusieurs repères manquent.'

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
    ['sourire', 'Relations', 'Sourit en réponse à un sourire'],
  ]),
  ...landmarks(4, 2, 'vers 4 mois', [
    ['tete-droite', 'Motricité', 'Tient sa tête droite quand on le maintient assis'],
    ['avant-bras', 'Motricité', 'Sur le ventre, s\'appuie sur les avant-bras'],
    ['mains', 'Gestes fins', 'Joue avec ses mains et agrippe des objets'],
    ['vocalise', 'Langage', 'Vocalise et se tourne vers un bruit'],
    ['attention', 'Relations', 'S\'agite ou pleure pour attirer l\'attention, se calme à la voix'],
  ]),
  ...landmarks(6, 4, 'vers 6 mois', [
    ['assis-appui', 'Motricité', 'Tient assis en s\'appuyant sur ses mains'],
    ['saisit', 'Gestes fins', 'Attrape un objet qu\'on lui tend, d\'une main ou de l\'autre'],
    ['sons-varies', 'Langage', 'Fait des sons variés (« ba », « ga », « ma »)'],
    ['tourne-tete', 'Langage', 'Tourne la tête vers la personne qui lui parle'],
    ['cherche-regard', 'Relations', 'Cherche le regard de l\'autre'],
  ]),
  ...landmarks(9, 6, 'vers 9 mois', [
    ['assis', 'Motricité', 'Tient bien assis'],
    ['objet-cache', 'Compréhension', 'Cherche un objet qu\'on vient de cacher'],
    ['prenom', 'Langage', 'Réagit à son prénom'],
  ]),
  ...landmarks(12, 9, 'vers 12 mois', [
    ['assis-seul', 'Motricité', 'Passe seul de couché à assis et tient assis sans appui'],
    ['se-deplace', 'Motricité', 'Se déplace seul (quatre pattes ou autre)'],
    ['pince', 'Gestes fins', 'Attrape un petit objet entre le pouce et l\'index'],
    ['syllabes', 'Langage', 'Répète des syllabes (« ba-ba », « pa-pa »)'],
    ['non', 'Langage', 'Comprend le « non »'],
    ['gestes-sociaux', 'Relations', 'Fait « au revoir » ou « bravo »'],
    ['attention-conjointe', 'Relations', 'Regarde ce qu\'on lui montre du doigt'],
  ]),
  ...landmarks(18, 12, 'vers 18 mois', [
    ['marche', 'Motricité', 'Marche seul, sans aide'],
    ['se-leve', 'Motricité', 'Se relève seul du sol'],
    ['cubes-2', 'Gestes fins', 'Empile deux cubes'],
    ['mots-5', 'Langage', 'Dit spontanément au moins cinq mots'],
    ['consignes', 'Langage', 'Comprend une consigne simple et montre une image sur demande'],
    ['pointe', 'Relations', 'Montre du doigt ce qui l\'intéresse pour le partager'],
    ['refus', 'Relations', 'Sait exprimer un refus'],
  ]),
  ...landmarks(24, 18, 'vers 2 ans', [
    ['court', 'Motricité', 'Court et monte les escaliers marche par marche'],
    ['ballon', 'Motricité', 'Tape dans un ballon'],
    ['cubes-5', 'Gestes fins', 'Empile cinq cubes et encastre des formes simples'],
    ['mots-10', 'Langage', 'Utilise plus de dix mots courants'],
    ['deux-mots', 'Langage', 'Associe deux mots (« encore gâteau »)'],
    ['faire-semblant', 'Relations', 'Joue à faire semblant'],
    ['autres-enfants', 'Relations', 'S\'intéresse aux autres enfants'],
    ['cuillere', 'Autonomie', 'Mange seul à la cuillère'],
  ]),
  ...landmarks(36, 24, 'vers 3 ans', [
    ['escalier', 'Motricité', 'Monte l\'escalier seul en alternant les pieds'],
    ['cercle', 'Gestes fins', 'Copie un cercle et empile huit cubes'],
    ['phrases-3', 'Langage', 'Fait des phrases de trois mots'],
    ['je', 'Langage', 'Dit son prénom ou « je »'],
    ['consigne-sans-geste', 'Compréhension', 'Comprend une consigne simple sans qu\'on fasse le geste'],
    ['joue-avec', 'Relations', 'Aime jouer avec des enfants de son âge'],
    ['vetement', 'Autonomie', 'Enfile seul un vêtement'],
  ]),
  ...landmarks(48, 36, 'vers 4 ans', [
    ['saute', 'Motricité', 'Saute à pieds joints et pédale'],
    ['bonhomme', 'Gestes fins', 'Dessine un bonhomme têtard et copie une croix'],
    ['compris', 'Langage', 'Se fait comprendre par une personne extérieure à la famille'],
    ['pourquoi', 'Langage', 'Pose des questions (« pourquoi ? »)'],
    ['imaginaire', 'Compréhension', 'Invente des histoires dans ses jeux'],
    ['compte-4', 'Compréhension', 'Compte quatre objets et trie par couleur ou par forme'],
    ['tour', 'Relations', 'Attend son tour dans un jeu'],
    ['manteau', 'Autonomie', 'Met son manteau seul'],
  ]),
  ...landmarks(60, 48, 'vers 5 ans', [
    ['equilibre', 'Motricité', 'Tient en équilibre sur un pied cinq secondes'],
    ['prenom-ecrit', 'Gestes fins', 'Copie son prénom en majuscules et dessine un carré'],
    ['phrases-6', 'Langage', 'Fait des phrases de six mots bien construites'],
    ['couleurs', 'Langage', 'Nomme trois couleurs'],
    ['compte-10', 'Compréhension', 'Compte jusqu\'à dix'],
    ['attention-10', 'Compréhension', 'Reste concentré dix minutes sur une activité, hors écran'],
    ['regles', 'Relations', 'Respecte les règles d\'un jeu collectif'],
  ]),
  ...landmarks(72, 60, 'vers 6 ans', [
    ['cloche-pied', 'Motricité', 'Saute à cloche-pied plusieurs fois de suite'],
    ['triangle', 'Gestes fins', 'Copie un triangle'],
    ['raconte', 'Langage', 'Raconte une histoire avec un début et une fin'],
    ['chiffres', 'Compréhension', 'Reconnaît les chiffres de 0 à 9 et compte dix objets'],
    ['amis', 'Relations', 'Se fait des amis et les garde'],
    ['emotions', 'Relations', 'Reconnaît les émotions des autres'],
    ['routine', 'Autonomie', 'Enchaîne seul une routine (se laver les dents, mettre son pyjama)'],
  ]),
]

type Advice = Pick<PathwayStep, 'key' | 'title' | 'detail' | 'from' | 'to' | 'ageLabel'> & { category?: PathwayStep['category'], source?: string }

const advice: Advice[] = [
  {
    key: 'adv-eveil-bebe',
    title: 'Parler, regarder, porter et laisser bouger',
    detail: 'Dès la naissance, prendre le bébé dans les bras, lui parler et le regarder nourrit son éveil. Quand il est éveillé, l\'installer au sol sur un tapis ferme, libre de ses mouvements, sur le dos ou sur le ventre, avec un adulte qui joue avec lui. Le trotteur est déconseillé.',
    ...between(0, 12, 'de la naissance à 1 an'),
  },
  {
    key: 'adv-couchage',
    category: 'prevention',
    title: 'Couchage sécurisé : sur le dos, dans son lit, sans rien autour',
    detail: 'Toujours coucher le bébé sur le dos, à plat, dans son propre lit à barreaux, en turbulette à sa taille, sur un matelas ferme. Rien dans le lit : ni oreiller, ni couette, ni tour de lit, ni cale-bébé, ni peluche. Chambre entre 18 et 20 °C, sans tabac. Si possible, lit dans la chambre des parents les six premiers mois. Jamais de sommeil dans un lit d\'adulte, un canapé ou un fauteuil.',
    ...between(0, 12, 'de la naissance à 1 an'),
  },
  {
    key: 'adv-pleurs',
    category: 'prevention',
    title: 'Ne jamais secouer un bébé',
    detail: 'Un bébé peut pleurer jusqu\'à deux heures par jour. Si les pleurs deviennent trop difficiles à supporter, poser le bébé en sécurité dans son lit, sortir de la pièce et demander de l\'aide. Secouer un bébé peut le blesser gravement.',
    ...between(0, 12, 'de la naissance à 1 an'),
  },
  {
    key: 'adv-sommeil-nourrisson',
    title: 'Sommeil du nourrisson',
    detail: 'Un nouveau-né dort 15 à 17 heures par jour jusqu\'à 2 mois. Entre 4 et 9 mois, il fait en général trois siestes, puis deux entre 9 et 12 mois. À partir de 6 mois, le coucher encore éveillé l\'aide à s\'endormir seul. Pas de biberon au lit.',
    ...between(0, 12, 'de la naissance à 1 an'),
  },
  {
    key: 'adv-ecrans-0-3',
    title: 'Avant 3 ans, pas d\'écrans',
    detail: 'C\'est la consigne du carnet de santé. Ne pas laisser l\'enfant dans une pièce où un écran est allumé, même s\'il ne le regarde pas. Pas de téléphone ni de tablette pour le calmer ou l\'endormir. Les adultes gagnent aussi à réduire leur propre temps d\'écran en sa présence.',
    ...between(0, years(3), 'de la naissance à 3 ans'),
    source: 'ecrans',
  },
  {
    key: 'adv-histoires',
    title: 'Histoires, jeux et sorties',
    detail: 'Lire des histoires chaque jour, dès 16 à 18 mois et même avant. À partir de 2 ans, multiplier les sorties, les jeux d\'extérieur et les rencontres avec d\'autres enfants. Dans les transports, préférer un livre ou un jeu au téléphone.',
    ...between(12, years(6), 'de 1 à 6 ans'),
  },
  {
    key: 'adv-activite-petit',
    title: 'Bouger au moins trois heures par jour',
    detail: 'Jusqu\'à 5 ans, un enfant a besoin d\'au moins trois heures d\'activités physiques variées et ludiques chaque jour.',
    ...between(12, years(6), 'de 1 à 5 ans'),
    source: 'activite',
  },
  {
    key: 'adv-ecrans-3-6',
    title: 'De 3 à 6 ans, des écrans occasionnels et accompagnés',
    detail: 'Un usage occasionnel, limité à des contenus éducatifs de qualité, avec un adulte à côté. Pas d\'écran pendant les repas, pas d\'écran dans la chambre, et tous les écrans éteints une heure avant le coucher. Pas d\'images en 3D avant 5 ans.',
    ...between(years(3), years(6), 'de 3 à 6 ans'),
    source: 'ecrans',
  },
  {
    key: 'adv-sommeil-3-5',
    title: 'Sommeil de 3 à 5 ans',
    detail: 'Entre 3 et 5 ans, un enfant dort 10 à 12 heures par jour. La sieste s\'arrête entre 3 et 6 ans. Garder les mêmes horaires le week-end aide à bien dormir.',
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
    detail: 'Pas d\'écran dans la chambre ni pendant les repas, écrans éteints une heure avant le coucher, temps limité et contenus choisis ensemble. La commission d\'experts « enfants et écrans » (2024) conseille de ne pas donner de téléphone avant 11 ans, pas de smartphone connecté avant 13 ans et pas de réseaux sociaux avant 15 ans.',
    ...between(years(6), years(18), 'de 6 à 18 ans'),
    source: 'ecrans',
  },
  {
    key: 'adv-apprentissages',
    title: 'Lecture, écriture, calcul : repérer les difficultés',
    detail: 'Des difficultés qui durent en lecture, en écriture, en calcul ou pour rester attentif méritent d\'en parler au médecin. Entre 7 et 12 ans, il peut orienter vers une plateforme de coordination et d\'orientation, qui organise les bilans sans frais pour la famille.',
    ...between(years(6), years(12), 'de 6 à 12 ans'),
  },
  {
    key: 'adv-puberte',
    title: 'Puberté : les repères',
    detail: 'La puberté débute le plus souvent entre 8 et 13 ans chez la fille et entre 9 et 15 ans chez le garçon. Des signes plus précoces ou une absence de signes à la fin de cette période se discutent avec le médecin. Les premières règles sont l\'occasion de parler des douleurs et de l\'endométriose.',
    ...between(years(8), years(15), 'de 8 à 15 ans'),
  },
  {
    key: 'adv-sante-mentale',
    title: 'Moral, harcèlement : rester attentif',
    detail: 'Un changement de comportement, une tristesse qui dure, un refus d\'aller en cours ou des difficultés scolaires soudaines doivent alerter. Numéros utiles : 3018 pour le harcèlement, 3114 pour la prévention du suicide, 119 pour l\'enfance en danger. La maison des adolescents accueille les jeunes et leurs parents.',
    ...between(years(8), years(18), 'de 8 à 18 ans'),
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
