import type { PathwayStep } from '../pathway'
import { between, years } from './helpers'

// Les 20 examens médicaux obligatoires de l'enfant : arrêté du 26 février 2019 modifié par l'arrêté du
// 14 novembre 2024 (en vigueur depuis le 1er janvier 2025), articles R2132-1 à R2132-3 du code de la
// santé publique. Les textes parlent en rang (« au cours du 9e mois »), le carnet et ce fichier en âge
// révolu (« à 8 mois ») : ce sont les mêmes examens. Contenus : pages d'examen du carnet de santé 2025.

const COMMON = 'Pris en charge à 100 %, sans avance de frais, hors dépassements d\'honoraires. Il peut être fait par un médecin généraliste, un pédiatre ou, avant 6 ans, en PMI. Les résultats sont notés dans le carnet de santé.'
const CERT = 'Cet examen donne lieu à un certificat de santé obligatoire, que le médecin transmet à la PMI.'
const FIRST_YEAR = 'Le médecin examine aussi les hanches et rappelle les conseils de couchage.'

type Draft = { key: string, title: string, from: number, to: number, label: string, content: string, certificate?: boolean, catchUpTo?: number }

const drafts: Draft[] = [
  { key: 'exam-j8', title: 'Examen des 8 premiers jours', from: 0, to: 0.27, label: 'dans les 8 jours après la naissance', content: 'Examen complet du nouveau-né par un médecin : poids, taille, périmètre crânien, cœur, hanches, tonus, yeux.', certificate: true },
  { key: 'exam-s2', title: 'Examen de la 2e semaine', from: 0.23, to: 0.5, label: 'au cours de la 2e semaine', content: 'Poids, taille, périmètre crânien, alimentation, couleur des selles, examen clinique, vision et audition.' },
  { key: 'exam-m1', title: 'Examen de 1 mois', from: 1, to: 2, label: 'à 1 mois', content: `Croissance, examen clinique, vision, audition, développement. Information sur les premières vaccinations. ${FIRST_YEAR}` },
  { key: 'exam-m2', title: 'Examen de 2 mois', from: 2, to: 3, label: 'à 2 mois', content: `Croissance, examen clinique, développement. Début des vaccinations. ${FIRST_YEAR}` },
  { key: 'exam-m3', title: 'Examen de 3 mois', from: 3, to: 4, label: 'à 3 mois', content: `Croissance, examen clinique, développement, vaccinations. Point sur le moral des parents. ${FIRST_YEAR}` },
  { key: 'exam-m4', title: 'Examen de 4 mois', from: 4, to: 5, label: 'à 4 mois', content: `Croissance, examen clinique, vision, audition, développement, vaccinations. C'est le moment de parler de la diversification alimentaire. ${FIRST_YEAR}` },
  { key: 'exam-m5', title: 'Examen de 5 mois', from: 5, to: 6, label: 'à 5 mois', content: `Croissance, examen clinique et première grille de repérage du développement. Si certains repères manquent, le médecin revoit l'enfant à 6 mois. ${FIRST_YEAR}` },
  { key: 'exam-m8', title: 'Examen de 8 mois', from: 8, to: 9, label: 'à 8 mois', content: 'Examen approfondi : croissance, vision, test d\'audition, développement, prévention des accidents domestiques, vaccinations.', certificate: true, catchUpTo: 10 },
  { key: 'exam-m11', title: 'Examen de 11 mois', from: 11, to: 12, label: 'à 11 mois', content: 'Croissance, vision, audition, développement, vaccinations.' },
  { key: 'exam-m12', title: 'Examen de 12 mois', from: 12, to: 13, label: 'à 12 mois', content: 'Croissance, vision, développement avec grille de repérage, vaccinations.' },
  { key: 'exam-m16', title: 'Examen de 16 à 18 mois', from: 16, to: 19, label: 'entre 16 et 18 mois', content: 'Croissance, marche, langage, grille de repérage du développement, vaccinations.' },
  { key: 'exam-m24', title: 'Examen de 23 à 24 mois', from: 23, to: 25, label: 'entre 23 et 24 mois', content: 'Examen approfondi : croissance, vision, audition, langage, développement, prévention des accidents domestiques. Les textes le prévoient au cours du 24e ou du 25e mois.', certificate: true },
  { key: 'exam-a2', title: 'Examen de 2 ans', from: 25, to: 36, label: 'entre 2 et 3 ans', content: 'Croissance avec calcul de l\'IMC, dents, vision, audition, langage, développement.' },
  { key: 'exam-a3', title: 'Examen de 3 ans', from: 36, to: 48, label: 'entre 3 et 4 ans', content: 'Croissance, tension artérielle, acuité visuelle, audition, langage, développement, usage des écrans.' },
  { key: 'exam-a4', title: 'Examen de 4 ans', from: 48, to: 60, label: 'entre 4 et 5 ans', content: 'Croissance et IMC, tension artérielle, dents, acuité visuelle, audition, langage, développement, bien-être.' },
  { key: 'exam-a5', title: 'Examen de 5 ans', from: 60, to: 72, label: 'entre 5 et 6 ans', content: 'Croissance et IMC, dents, vision, audition, langage, vie avec les autres enfants. Il est le plus souvent fait à l\'école par le médecin scolaire. S\'il n\'a pas lieu à l\'école, pensez à le faire pratiquer par votre médecin.' },
  { key: 'exam-a6', title: 'Examen de 6 ans', from: 72, to: 84, label: 'entre 6 et 7 ans', content: 'Croissance et IMC, dents, acuité visuelle et vision des couleurs, audition, test de langage, dernière grille de repérage du développement, vaccinations. De préférence au deuxième trimestre de l\'année scolaire. Examen créé en 2025.' },
  { key: 'exam-a8', title: 'Examen de 8 à 9 ans', from: years(8), to: years(10), label: 'entre 8 et 9 ans', content: 'Croissance et IMC, début de la puberté, dos, dents, vision, audition, apprentissages scolaires, anxiété, écrans.' },
  { key: 'exam-a11', title: 'Examen de 11 à 13 ans', from: years(11), to: years(14), label: 'entre 11 et 13 ans', content: 'Croissance, puberté, dos, moral et harcèlement, écrans, consommations, vaccinations. L\'adolescent peut demander à voir le médecin seul.' },
  { key: 'exam-a15', title: 'Examen de 15 à 16 ans', from: years(15), to: years(17), label: 'entre 15 et 16 ans', content: 'Croissance, puberté, dos, moral, santé sexuelle et contraception, prévention des addictions. Il est recommandé qu\'une partie de la consultation se fasse sans les parents.' },
]

export const EXAM_STEPS: PathwayStep[] = drafts.map(({ key, title, from, to, label, content, certificate, catchUpTo }) => ({
  key,
  category: 'exam',
  kind: 'action',
  level: 'obligatoire',
  title,
  detail: [content, certificate ? CERT : null, COMMON].filter(Boolean).join(' '),
  ...between(from, to, label),
  ...(catchUpTo ? { catchUpTo } : {}),
  record: { type: 'visits', values: { kind: 'examen_obligatoire', reason: title } },
  source: 'examens',
}))
