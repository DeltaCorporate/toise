// Pastel palette. Class names are written in full so Tailwind picks them up.
export interface Pastel { soft: string, chip: string, text: string, dot: string }

const PASTELS: Record<string, Pastel> = {
  mint: { soft: 'bg-emerald-50', chip: 'bg-emerald-100 text-emerald-800', text: 'text-emerald-700', dot: 'bg-emerald-300' },
  sky: { soft: 'bg-sky-50', chip: 'bg-sky-100 text-sky-800', text: 'text-sky-700', dot: 'bg-sky-300' },
  lilac: { soft: 'bg-violet-50', chip: 'bg-violet-100 text-violet-800', text: 'text-violet-700', dot: 'bg-violet-300' },
  rose: { soft: 'bg-rose-50', chip: 'bg-rose-100 text-rose-800', text: 'text-rose-700', dot: 'bg-rose-300' },
  peach: { soft: 'bg-orange-50', chip: 'bg-orange-100 text-orange-800', text: 'text-orange-700', dot: 'bg-orange-300' },
  pink: { soft: 'bg-pink-50', chip: 'bg-pink-100 text-pink-800', text: 'text-pink-700', dot: 'bg-pink-300' },
  butter: { soft: 'bg-amber-50', chip: 'bg-amber-100 text-amber-800', text: 'text-amber-700', dot: 'bg-amber-300' },
}

const RESOURCE_COLOR: Record<string, string> = {
  measurements: 'mint',
  vaccinations: 'sky',
  visits: 'lilac',
  illnesses: 'rose',
  allergies: 'peach',
  treatments: 'pink',
  milestones: 'butter',
  contacts: 'sky',
  attachments: 'lilac',
}

const CHILD_COLORS = ['sky', 'pink', 'mint', 'butter', 'lilac', 'peach']

export function resourceColor(key: string): Pastel {
  return PASTELS[RESOURCE_COLOR[key] ?? 'lilac']!
}

export function childColor(id: number): Pastel {
  return PASTELS[CHILD_COLORS[(id - 1) % CHILD_COLORS.length]!]!
}

const CATEGORY_COLOR: Record<string, string> = {
  exam: 'lilac',
  vaccine: 'sky',
  screening: 'mint',
  dental: 'pink',
  development: 'butter',
  prevention: 'peach',
}

export function categoryColor(category: string): Pastel {
  return PASTELS[CATEGORY_COLOR[category] ?? 'lilac']!
}

/** Chip classes for a pathway step state. */
export const STATE_CHIP: Record<string, string> = {
  done: 'bg-emerald-100 text-emerald-800',
  due: 'bg-violet-100 text-violet-800',
  late: 'bg-amber-100 text-amber-800',
  unknown: 'bg-stone-100 text-stone-600',
  upcoming: 'bg-stone-100 text-stone-600',
  current: 'bg-sky-100 text-sky-800',
  past: 'bg-stone-100 text-stone-600',
}

const DAILY_COLOR: Record<string, string> = { tetee: 'pink', biberon: 'sky', couche: 'butter', sommeil: 'lilac', pleurs: 'peach' }

export function dailyColor(kind: string): Pastel {
  return PASTELS[DAILY_COLOR[kind] ?? 'lilac']!
}
