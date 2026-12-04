// Daily log of a baby (feeds, nappies, sleep, crying): labels and the per-day summary,
// shared by server and web app.

export const DAILY_KINDS = [
  { value: 'tetee', label: 'Tétée', icon: 'i-lucide-heart' },
  { value: 'biberon', label: 'Biberon', icon: 'i-lucide-milk' },
  { value: 'couche', label: 'Couche', icon: 'i-lucide-droplets' },
  { value: 'sommeil', label: 'Sommeil', icon: 'i-lucide-moon' },
  { value: 'pleurs', label: 'Pleurs', icon: 'i-lucide-cloud-rain' },
] as const

export type DailyKind = typeof DAILY_KINDS[number]['value']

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
  kind: DailyKind
  endAt?: string | null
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
  /** Minutes asleep within the day, across all sleep periods that overlap it. */
  sleepMinutes: number
  sleeps: number
  cries: number
  cryMinutes: number
}

/** Local 'YYYY-MM-DDTHH:MM' for a Date. */
export function localDateTime(d: Date = new Date()): string {
  const p = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`
}

export function addDays(date: string, n: number): string {
  const d = new Date(`${date}T12:00:00`)
  d.setDate(d.getDate() + n)
  return localDateTime(d).slice(0, 10)
}

const minutesBetween = (from: string, to: string) => Math.round((new Date(to).getTime() - new Date(from).getTime()) / 60000)

/** Minutes of a sleep period that fall inside `date`. A period still running counts up to `now`. */
export function sleepMinutesOn(e: Pick<DailyEntry, 'at' | 'endAt'>, date: string, now: string = localDateTime()): number {
  const dayStart = `${date}T00:00`
  const dayEnd = `${addDays(date, 1)}T00:00`
  const start = e.at > dayStart ? e.at : dayStart
  const rawEnd = e.endAt ?? now
  const end = rawEnd < dayEnd ? rawEnd : dayEnd
  return end > start ? minutesBetween(start, end) : 0
}

/** Totals of one day. `entries` may include sleep periods that started the day before. */
export function summarize(entries: DailyEntry[], date: string, now: string = localDateTime()): DailySummary {
  const s: DailySummary = {
    feeds: 0, breastfeeds: 0, breastMinutes: 0, bottles: 0, bottleMl: 0, nappies: 0, urines: 0, stools: 0,
    sleepMinutes: 0, sleeps: 0, cries: 0, cryMinutes: 0,
  }
  for (const e of entries) {
    if (e.kind === 'sommeil') {
      const minutes = sleepMinutesOn(e, date, now)
      if (minutes > 0 || e.at.startsWith(date)) s.sleeps++
      s.sleepMinutes += minutes
      continue
    }
    if (!e.at.startsWith(date)) continue
    if (e.kind === 'tetee') {
      s.breastfeeds++
      s.breastMinutes += e.durationMin ?? 0
    }
    else if (e.kind === 'biberon') {
      s.bottles++
      s.bottleMl += e.volumeMl ?? 0
    }
    else if (e.kind === 'pleurs') {
      s.cries++
      s.cryMinutes += e.durationMin ?? 0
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

/** "45 min", "9 h 30", "2 h" */
export function durationLabel(minutes: number): string {
  if (minutes < 60) return `${minutes} min`
  const h = Math.floor(minutes / 60), m = minutes % 60
  return m ? `${h} h ${String(m).padStart(2, '0')}` : `${h} h`
}

export const timeLabel = (at: string) => at.slice(11, 16).replace(':', ' h ')

const label = (options: { value: string, label: string }[], v?: string | null) => options.find(o => o.value === v)?.label

/** One-line description: "Sein gauche · 15 min", "120 ml · Lait infantile", "Urines et selles (molles)", "jusqu'à 06 h 30 · 9 h 30". */
export function describeEntry(e: DailyEntry, now: string = localDateTime()): string {
  if (e.kind === 'tetee')
    return [label(SIDE_OPTIONS, e.side), e.durationMin != null && `${e.durationMin} min`].filter(Boolean).join(' · ') || 'Tétée'
  if (e.kind === 'biberon')
    return [e.volumeMl != null && `${e.volumeMl} ml`, label(MILK_OPTIONS, e.milk)].filter(Boolean).join(' · ') || 'Biberon'
  if (e.kind === 'sommeil') {
    if (!e.endAt) return `En cours depuis ${durationLabel(Math.max(0, minutesBetween(e.at, now)))}`
    const nextDay = e.endAt.slice(0, 10) !== e.at.slice(0, 10) ? ' le lendemain' : ''
    return `jusqu'à ${timeLabel(e.endAt)}${nextDay} · ${durationLabel(minutesBetween(e.at, e.endAt))}`
  }
  if (e.kind === 'pleurs') return e.durationMin != null ? durationLabel(e.durationMin) : 'Épisode de pleurs'
  const aspect = e.stool && e.stoolAspect ? ` (${label(STOOL_OPTIONS, e.stoolAspect)?.toLowerCase()})` : ''
  if (e.urine && e.stool) return `Urines et selles${aspect}`
  if (e.stool) return `Selles${aspect}`
  return 'Urines'
}

/** "il y a 2 h 10", "il y a 25 min" */
export function sinceLabel(at: string, now: Date = new Date()): string {
  const min = Math.round((now.getTime() - new Date(at).getTime()) / 60000)
  if (min < 0) return ''
  if (min < 1) return 'à l\'instant'
  if (min < 60 * 24) return `il y a ${durationLabel(min)}`
  const d = Math.floor(min / (60 * 24))
  return `il y a ${d} jour${d > 1 ? 's' : ''}`
}
