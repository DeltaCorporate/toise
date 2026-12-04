// Daily log of a baby (feeds and nappies): labels and the per-day summary, shared by server and web app.

export const DAILY_KINDS = [
  { value: 'tetee', label: 'Tétée', icon: 'i-lucide-heart' },
  { value: 'biberon', label: 'Biberon', icon: 'i-lucide-milk' },
  { value: 'couche', label: 'Couche', icon: 'i-lucide-droplets' },
] as const

export const SIDE_OPTIONS = [
  { value: 'gauche', label: 'Sein gauche' },
  { value: 'droit', label: 'Sein droit' },
  { value: 'les_deux', label: 'Les deux' },
]

export const MILK_OPTIONS = [
  { value: 'infantile', label: 'Lait infantile' },
  { value: 'maternel', label: 'Lait maternel tiré' },
]

export const STOOL_OPTIONS = [
  { value: 'normale', label: 'Normales' },
  { value: 'molle', label: 'Molles' },
  { value: 'liquide', label: 'Liquides' },
  { value: 'dure', label: 'Dures' },
]

export interface DailyEntry {
  id: number
  at: string
  kind: 'tetee' | 'biberon' | 'couche'
  side?: string | null
  durationMin?: number | null
  volumeMl?: number | null
  milk?: string | null
  urine?: boolean | null
  stool?: boolean | null
  stoolAspect?: string | null
  note?: string | null
}

export interface DailySummary {
  feeds: number
  breastfeeds: number
  breastMinutes: number
  bottles: number
  bottleMl: number
  nappies: number
  urines: number
  stools: number
}

export function summarize(entries: DailyEntry[]): DailySummary {
  const s: DailySummary = { feeds: 0, breastfeeds: 0, breastMinutes: 0, bottles: 0, bottleMl: 0, nappies: 0, urines: 0, stools: 0 }
  for (const e of entries) {
    if (e.kind === 'tetee') {
      s.breastfeeds++
      s.breastMinutes += e.durationMin ?? 0
    }
    else if (e.kind === 'biberon') {
      s.bottles++
      s.bottleMl += e.volumeMl ?? 0
    }
    else {
      s.nappies++
      if (e.urine) s.urines++
      if (e.stool) s.stools++
    }
  }
  s.feeds = s.breastfeeds + s.bottles
  return s
}

const label = (options: { value: string, label: string }[], v?: string | null) => options.find(o => o.value === v)?.label

/** One-line description of an entry: "Sein gauche · 15 min", "120 ml · Lait infantile", "Urines et selles (molles)". */
export function describeEntry(e: DailyEntry): string {
  if (e.kind === 'tetee')
    return [label(SIDE_OPTIONS, e.side), e.durationMin != null && `${e.durationMin} min`].filter(Boolean).join(' · ') || 'Tétée'
  if (e.kind === 'biberon')
    return [e.volumeMl != null && `${e.volumeMl} ml`, label(MILK_OPTIONS, e.milk)].filter(Boolean).join(' · ') || 'Biberon'
  const aspect = e.stool && e.stoolAspect ? ` (${label(STOOL_OPTIONS, e.stoolAspect)?.toLowerCase()})` : ''
  if (e.urine && e.stool) return `Urines et selles${aspect}`
  if (e.stool) return `Selles${aspect}`
  return 'Urines'
}

/** Local 'YYYY-MM-DDTHH:MM' for a Date. */
export function localDateTime(d: Date = new Date()): string {
  const p = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`
}

/** "il y a 2 h 10", "il y a 25 min" */
export function sinceLabel(at: string, now: Date = new Date()): string {
  const min = Math.round((now.getTime() - new Date(at).getTime()) / 60000)
  if (min < 0) return ''
  if (min < 1) return 'à l\'instant'
  if (min < 60) return `il y a ${min} min`
  const h = Math.floor(min / 60)
  if (h < 24) return `il y a ${h} h${min % 60 ? ` ${String(min % 60).padStart(2, '0')}` : ''}`
  const d = Math.floor(h / 24)
  return `il y a ${d} jour${d > 1 ? 's' : ''}`
}
