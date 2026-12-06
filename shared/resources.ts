// Single source of truth for the health-record entry types.
// Drives the Zod schemas (server), the MCP tool definitions and the web forms.

export type FieldType = 'text' | 'textarea' | 'date' | 'number' | 'select' | 'email' | 'password' | 'tel'

export interface FieldDef {
  name: string
  label: string
  type: FieldType
  required?: boolean
  unit?: string
  options?: { value: string, label: string }[]
  /** Pre-filled value when creating. */
  default?: string
  help?: string
  /** Hidden from the list table (still in the form). */
  hideInList?: boolean
  /** Values offered while typing; anything else stays allowed. */
  suggestions?: string[]
}

export interface ResourceDef {
  key: string
  label: string
  singular: string
  icon: string
  description: string
  /** Field used for ordering and for the timeline date. */
  dateField: string
  /** Entries without a date (contacts): listed in ascending order and kept out of the timeline. */
  undated?: boolean
  fields: FieldDef[]
}

const note: FieldDef = { name: 'note', label: 'Notes', type: 'textarea', hideInList: true }

export const SEX_OPTIONS = [
  { value: 'F', label: 'Fille' },
  { value: 'M', label: 'Garçon' },
]

export const BLOOD_OPTIONS = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'].map(v => ({ value: v, label: v }))

export const FEEDING_OPTIONS = [
  { value: 'allaitement', label: 'Allaitement maternel' },
  { value: 'biberon', label: 'Biberon (lait infantile)' },
  { value: 'mixte', label: 'Mixte (sein et biberon)' },
]

export const ROLE_OPTIONS = [
  { value: 'admin', label: 'Parent administrateur (tout, dont les accès)' },
  { value: 'member', label: 'Parent ou proche (lecture et écriture)' },
  { value: 'viewer', label: 'Lecteur (lecture seule)' },
]

/**
 * Vaccine names offered when typing a vaccination. Each one of the first group is recognised by the
 * pathway (shared/pathway-links.ts), so the matching step is marked done.
 */
export const VACCINE_SUGGESTIONS = [
  'Hexavalent (diphtérie, tétanos, polio, coqueluche, Hib, hépatite B)',
  'Pneumocoque',
  'Rotavirus',
  'Méningocoque B',
  'Méningocoques ACWY',
  'Méningocoque C',
  'ROR (rougeole, oreillons, rubéole)',
  'DTCaP (diphtérie, tétanos, polio, coqueluche)',
  'Papillomavirus (HPV)',
  'BCG',
  'Anticorps anti-VRS (bronchiolite)',
  'Hépatite B',
  'Varicelle',
  'Grippe saisonnière',
  'Covid-19',
  'Hépatite A',
  'Fièvre jaune',
]

export const DOSE_SUGGESTIONS = ['1re dose', '2e dose', '3e dose', 'Rappel', 'Dose unique']

export const CONTACT_ROLE_OPTIONS = [
  { value: 'parent', label: 'Parent' },
  { value: 'proche', label: 'Proche à prévenir' },
  { value: 'medecin_traitant', label: 'Médecin traitant' },
  { value: 'pediatre', label: 'Pédiatre' },
  { value: 'pmi', label: 'PMI' },
  { value: 'dentiste', label: 'Dentiste' },
  { value: 'specialiste', label: 'Spécialiste' },
  { value: 'pharmacie', label: 'Pharmacie' },
  { value: 'garde', label: 'Crèche, nounou ou assistante maternelle' },
  { value: 'ecole', label: 'École' },
  { value: 'autre', label: 'Autre' },
]

export const CHILD_FIELDS: FieldDef[] = [
  { name: 'firstName', label: 'Prénom', type: 'text', required: true },
  { name: 'lastName', label: 'Nom', type: 'text' },
  { name: 'birthDate', label: 'Date de naissance', type: 'date', required: true },
  { name: 'dueDate', label: 'Date prévue du terme', type: 'date', help: 'À remplir seulement si l\'enfant est né prématuré : les repères d\'éveil suivent alors l\'âge corrigé jusqu\'à 2 ans.' },
  { name: 'sex', label: 'Sexe', type: 'select', options: SEX_OPTIONS },
  { name: 'bloodType', label: 'Groupe sanguin', type: 'select', options: BLOOD_OPTIONS },
  { name: 'feedingMode', label: 'Alimentation du bébé', type: 'select', options: FEEDING_OPTIONS },
  note,
]

export const RESOURCES: ResourceDef[] = [
  {
    key: 'measurements',
    label: 'Croissance',
    singular: 'mesure',
    icon: 'i-lucide-ruler',
    description: 'Mesures de croissance (poids, taille, périmètre crânien)',
    dateField: 'date',
    fields: [
      { name: 'date', label: 'Date', type: 'date', required: true },
      { name: 'weightKg', label: 'Poids', type: 'number', unit: 'kg' },
      { name: 'heightCm', label: 'Taille', type: 'number', unit: 'cm' },
      { name: 'headCm', label: 'Périmètre crânien', type: 'number', unit: 'cm' },
      note,
    ],
  },
  {
    key: 'vaccinations',
    label: 'Vaccins',
    singular: 'vaccin',
    icon: 'i-lucide-syringe',
    description: 'Vaccinations et rappels',
    dateField: 'date',
    fields: [
      { name: 'date', label: 'Date', type: 'date', required: true },
      { name: 'vaccine', label: 'Vaccin', type: 'text', required: true, suggestions: VACCINE_SUGGESTIONS, help: 'Choisissez dans la liste ou saisissez le nom du vaccin : l\'étape du parcours se coche alors toute seule.' },
      { name: 'dose', label: 'Dose / rappel', type: 'text', suggestions: DOSE_SUGGESTIONS },
      { name: 'lot', label: 'N° de lot', type: 'text', hideInList: true },
      { name: 'practitioner', label: 'Praticien', type: 'text', hideInList: true },
      { name: 'nextDueDate', label: 'Prochain rappel', type: 'date' },
      note,
    ],
  },
  {
    key: 'visits',
    label: 'Consultations',
    singular: 'consultation',
    icon: 'i-lucide-stethoscope',
    description: 'Consultations, examens, urgences et hospitalisations',
    dateField: 'date',
    fields: [
      { name: 'date', label: 'Date', type: 'date', required: true },
      {
        name: 'kind',
        label: 'Type',
        type: 'select',
        options: [
          { value: 'pediatre', label: 'Pédiatre / généraliste' },
          { value: 'examen_obligatoire', label: 'Examen obligatoire' },
          { value: 'specialiste', label: 'Spécialiste' },
          { value: 'dentiste', label: 'Dentiste' },
          { value: 'ophtalmo', label: 'Ophtalmologue' },
          { value: 'urgences', label: 'Urgences' },
          { value: 'hospitalisation', label: 'Hospitalisation' },
          { value: 'autre', label: 'Autre' },
        ],
      },
      { name: 'practitioner', label: 'Praticien', type: 'text' },
      { name: 'reason', label: 'Motif', type: 'text' },
      { name: 'diagnosis', label: 'Diagnostic / conclusion', type: 'textarea', hideInList: true },
      note,
    ],
  },
  {
    key: 'illnesses',
    label: 'Maladies',
    singular: 'maladie',
    icon: 'i-lucide-thermometer',
    description: 'Maladies et épisodes (varicelle, otite, etc.)',
    dateField: 'startDate',
    fields: [
      { name: 'startDate', label: 'Début', type: 'date', required: true },
      { name: 'name', label: 'Maladie', type: 'text', required: true },
      { name: 'endDate', label: 'Fin', type: 'date' },
      note,
    ],
  },
  {
    key: 'allergies',
    label: 'Allergies',
    singular: 'allergie',
    icon: 'i-lucide-triangle-alert',
    description: 'Allergies et intolérances',
    dateField: 'notedDate',
    fields: [
      { name: 'allergen', label: 'Allergène', type: 'text', required: true },
      {
        name: 'kind',
        label: 'Type',
        type: 'select',
        options: [
          { value: 'alimentaire', label: 'Alimentaire' },
          { value: 'medicament', label: 'Médicamenteuse' },
          { value: 'environnement', label: 'Environnementale' },
          { value: 'autre', label: 'Autre' },
        ],
      },
      {
        name: 'severity',
        label: 'Sévérité',
        type: 'select',
        options: [
          { value: 'legere', label: 'Légère' },
          { value: 'moderee', label: 'Modérée' },
          { value: 'severe', label: 'Sévère' },
        ],
      },
      { name: 'reaction', label: 'Réaction', type: 'text' },
      { name: 'notedDate', label: 'Constatée le', type: 'date' },
      note,
    ],
  },
  {
    key: 'treatments',
    label: 'Traitements',
    singular: 'traitement',
    icon: 'i-lucide-pill',
    description: 'Traitements et médicaments',
    dateField: 'startDate',
    fields: [
      { name: 'startDate', label: 'Début', type: 'date', required: true },
      { name: 'name', label: 'Médicament / traitement', type: 'text', required: true },
      { name: 'dosage', label: 'Posologie', type: 'text' },
      { name: 'endDate', label: 'Fin', type: 'date' },
      { name: 'reason', label: 'Motif', type: 'text', hideInList: true },
      note,
    ],
  },
  {
    key: 'milestones',
    label: 'Étapes',
    singular: 'étape',
    icon: 'i-lucide-baby',
    description: 'Étapes du développement (premiers pas, premiers mots, etc.)',
    dateField: 'date',
    fields: [
      { name: 'date', label: 'Date', type: 'date', required: true },
      { name: 'title', label: 'Étape', type: 'text', required: true },
      note,
    ],
  },
  {
    key: 'contacts',
    label: 'Contacts',
    singular: 'contact',
    icon: 'i-lucide-contact',
    description: 'Parents, proches à prévenir, médecin traitant, pédiatre, PMI, dentiste, pharmacie, crèche ou école',
    dateField: 'name',
    undated: true,
    fields: [
      { name: 'name', label: 'Nom', type: 'text', required: true },
      { name: 'role', label: 'Rôle', type: 'select', required: true, options: CONTACT_ROLE_OPTIONS },
      { name: 'phone', label: 'Téléphone', type: 'tel' },
      { name: 'email', label: 'E-mail', type: 'email' },
      { name: 'address', label: 'Adresse', type: 'text', hideInList: true },
      note,
    ],
  },
]

export const RESOURCE_BY_KEY: Record<string, ResourceDef> = Object.fromEntries(RESOURCES.map(r => [r.key, r]))

/** Short human title for a record, used by the timeline. */
export function recordTitle(key: string, r: Record<string, any>): string {
  switch (key) {
    case 'measurements':
      return [
        r.weightKg != null && `${num(r.weightKg)} kg`,
        r.heightCm != null && `${num(r.heightCm)} cm`,
        r.headCm != null && `PC ${num(r.headCm)} cm`,
      ].filter(Boolean).join(' · ') || 'Mesure'
    case 'vaccinations':
      return [r.vaccine, r.dose].filter(Boolean).join(' — ')
    case 'visits': {
      const kind = RESOURCE_BY_KEY.visits!.fields.find(f => f.name === 'kind')!.options!.find(o => o.value === r.kind)?.label
      return [kind || 'Consultation', r.reason].filter(Boolean).join(' — ')
    }
    case 'illnesses':
      return r.name
    case 'allergies':
      return `Allergie : ${r.allergen}`
    case 'treatments':
      return [r.name, r.dosage].filter(Boolean).join(' — ')
    case 'milestones':
      return r.title
    case 'contacts':
      return r.name
    default:
      return key
  }
}

export function optionLabel(field: FieldDef, value: unknown): string {
  if (value == null || value === '') return ''
  if (field.type === 'select') return field.options?.find(o => o.value === value)?.label ?? String(value)
  if (field.type === 'date') return formatDate(String(value))
  if (field.unit) return `${num(value)} ${field.unit}`
  return String(value)
}

/** Body mass index in kg/m², to one decimal; null unless both measures are usable. */
export function bmi(weightKg: unknown, heightCm: unknown): number | null {
  const w = Number(weightKg), h = Number(heightCm)
  if (weightKg == null || heightCm == null || !(w > 0) || !(h > 0)) return null
  return Math.round((w / (h / 100) ** 2) * 10) / 10
}

/** French decimal comma. */
export function num(v: unknown): string {
  return String(v).replace('.', ',')
}

export function formatDate(iso?: string | null): string {
  if (!iso) return ''
  const [y, m, d] = iso.slice(0, 10).split('-')
  return `${d}/${m}/${y}`
}

/** Age at `at` (default today), in French: "3 mois", "2 ans 4 mois". */
export function ageLabel(birthDate: string, at?: string): string {
  const b = new Date(`${birthDate}T00:00:00`)
  const t = at ? new Date(`${at.slice(0, 10)}T00:00:00`) : new Date()
  let months = (t.getFullYear() - b.getFullYear()) * 12 + (t.getMonth() - b.getMonth())
  if (t.getDate() < b.getDate()) months--
  if (months < 0) return ''
  if (months < 1) {
    const days = Math.max(0, Math.round((t.getTime() - b.getTime()) / 86400000))
    return days === 0 ? 'naissance' : `${days} jour${days > 1 ? 's' : ''}`
  }
  if (months < 24) return `${months} mois`
  const years = Math.floor(months / 12)
  const rest = months % 12
  return rest ? `${years} ans ${rest} mois` : `${years} ans`
}
