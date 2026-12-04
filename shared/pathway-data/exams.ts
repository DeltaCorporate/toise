import type { PathwayStep } from '../pathway'
import { between, years } from './helpers'

// Les 20 examens médicaux obligatoires de l'enfant (arrêté du 14 novembre 2024, en vigueur depuis le
// 1er janvier 2025 ; articles R2132-1 à R2132-3 du code de la santé publique).
// Pris en charge à 100 % par l'Assurance maladie, sans avance de frais.

const COMMON = 'Pris en charge à 100 %, sans avance de frais. Le médecin note les résultats dans le carnet de santé.'
const CERT = 'Cet examen donne lieu à un certificat de santé obligatoire, que le médecin transmet à la PMI.'

type Draft = [key: string, title: string, from: number, to: number, label: string, content: string, certificate?: boolean]

const drafts: Draft[] = [
  ['exam-j8', 'Examen des 8 premiers jours', 0, 0.27, 'dans les 8 jours après la naissance', 'Examen complet du nouveau-né par un médecin : poids, taille, périmètre crânien, cœur, hanches, tonus, yeux.', true],
  ['exam-s2', 'Examen de la 2e semaine', 0.27, 0.5, 'au cours de la 2e semaine', 'Poids, taille, périmètre crânien, alimentation, examen clinique, vision et audition.'],
  ['exam-m1', 'Examen de 1 mois', 1, 2, 'à 1 mois', 'Croissance, examen clinique, vision, audition, développement. Information sur les premières vaccinations.'],
  ['exam-m2', 'Examen de 2 mois', 2, 3, 'à 2 mois', 'Croissance, examen clinique, développement. Début des vaccinations.'],
  ['exam-m3', 'Examen de 3 mois', 3, 4, 'à 3 mois', 'Croissance, examen clinique, développement. Conseils sur le couchage et la prévention du bébé secoué. Point sur le moral des parents.'],
  ['exam-m4', 'Examen de 4 mois', 4, 5, 'à 4 mois', 'Croissance, examen clinique, vision, audition, développement, vaccinations.'],
  ['exam-m5', 'Examen de 5 mois', 5, 6, 'à 5 mois', 'Croissance, examen clinique et première grille de repérage du développement.'],
  ['exam-m8', 'Examen de 8 mois', 8, 9, 'à 8 mois', 'Examen approfondi : croissance, vision, audition, développement, prévention des accidents domestiques, vaccinations.', true],
  ['exam-m11', 'Examen de 11 mois', 11, 12, 'à 11 mois', 'Croissance, vision, audition, développement, vaccinations.'],
  ['exam-m12', 'Examen de 12 mois', 12, 13, 'à 12 mois', 'Croissance, vision, développement avec grille de repérage, vaccinations.'],
  ['exam-m16', 'Examen de 16 à 18 mois', 16, 19, 'entre 16 et 18 mois', 'Croissance, marche, langage, grille de repérage du développement, vaccinations.'],
  ['exam-m24', 'Examen de 23 à 24 mois', 23, 25, 'entre 23 et 24 mois', 'Examen approfondi : croissance, vision, audition, langage, développement, prévention des accidents domestiques.', true],
  ['exam-a2', 'Examen de 2 ans', 25, 36, 'à 2 ans', 'Croissance avec calcul de l\'IMC, dents, vision, audition, langage, développement.'],
  ['exam-a3', 'Examen de 3 ans', 36, 48, 'à 3 ans', 'Croissance, tension artérielle, acuité visuelle, audition, langage, développement, usage des écrans.'],
  ['exam-a4', 'Examen de 4 ans', 48, 60, 'à 4 ans', 'Croissance et IMC, dents, acuité visuelle, audition, langage, développement, bien-être.'],
  ['exam-a5', 'Examen de 5 ans', 60, 72, 'à 5 ans', 'Croissance et IMC, dents, vision, audition, langage, vie avec les autres enfants.'],
  ['exam-a6', 'Examen de 6 ans', 72, 84, 'à 6 ans', 'Croissance et IMC, dents, acuité visuelle, audition, test de langage, dernière grille de repérage du développement, vaccinations. Examen créé en 2025.'],
  ['exam-a8', 'Examen de 8 à 9 ans', years(8), years(10), 'entre 8 et 9 ans', 'Croissance et IMC, début de la puberté, dents, vision, audition, apprentissages scolaires, harcèlement, écrans.'],
  ['exam-a11', 'Examen de 11 à 13 ans', years(11), years(14), 'entre 11 et 13 ans', 'Croissance, puberté, dos, moral et harcèlement, écrans, vaccinations. Une partie de la consultation peut se faire sans les parents.'],
  ['exam-a15', 'Examen de 15 à 16 ans', years(15), years(17), 'entre 15 et 16 ans', 'Croissance, puberté, moral, santé sexuelle et contraception, prévention des addictions. Une partie de la consultation se fait sans les parents.'],
]

export const EXAM_STEPS: PathwayStep[] = drafts.map(([key, title, from, to, label, content, certificate]) => ({
  key,
  category: 'exam',
  kind: 'action',
  level: 'obligatoire',
  title,
  detail: [content, certificate ? CERT : null, COMMON].filter(Boolean).join(' '),
  ...between(from, to, label),
  record: { type: 'visits', values: { kind: 'examen_obligatoire', reason: title } },
  source: 'examens',
}))
