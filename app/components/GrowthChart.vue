<script setup lang="ts">
// Minimal growth curve: one metric against age, drawn as inline SVG.
import { bmi } from '~~/shared/resources'
import { GROWTH_SOURCE, growthPosition, referenceCurves, referenceEnd } from '~~/shared/growth'
import type { GrowthMetric } from '~~/shared/growth'

const props = defineProps<{ birthDate: string, measurements: Record<string, any>[], sex?: string | null }>()

const metrics: { key: GrowthMetric, label: string, unit: string }[] = [
  { key: 'heightCm', label: 'Taille', unit: 'cm' },
  { key: 'weightKg', label: 'Poids', unit: 'kg' },
  { key: 'headCm', label: 'Périmètre crânien', unit: 'cm' },
  // Computed from a weight and a height taken the same day.
  { key: 'bmi', label: 'IMC', unit: 'kg/m²' },
]
const metric = ref<GrowthMetric>('heightCm')
const current = computed(() => metrics.find(m => m.key === metric.value)!)

const W = 600, H = 260, L = 40, R = 34, T = 12, B = 28

const months = (date: string) => (new Date(date).getTime() - new Date(props.birthDate).getTime()) / (86400000 * 30.4375)

const valueOf = (m: Record<string, any>): number | null => metric.value === 'bmi' ? bmi(m.weightKg, m.heightCm) : m[metric.value] ?? null

const points = computed(() => props.measurements
  .map(m => ({ x: Math.max(0, months(m.date)), y: valueOf(m), date: m.date as string }))
  .filter((p): p is { x: number, y: number, date: string } => p.y != null)
  .sort((a, b) => a.x - b.x))

const scale = computed(() => {
  const pts = points.value
  if (!pts.length) return null
  const maxX = Math.max(12, Math.ceil(pts[pts.length - 1]!.x / 12) * 12)
  // Reference lines of the WHO, when the sex is known and the age is covered.
  const lines = referenceCurves(props.sex, metric.value, maxX)
  const ys = [...pts.map(p => p.y), ...lines.flatMap(l => l.points.map(p => p.y))]
  const lo = Math.min(...ys), hi = Math.max(...ys)
  const pad = Math.max((hi - lo) * 0.15, hi * 0.05, 1)
  const minY = Math.max(0, Math.floor(lo - pad)), maxY = Math.ceil(hi + pad)
  const x = (v: number) => L + (v / maxX) * (W - L - R)
  const y = (v: number) => H - B - ((v - minY) / (maxY - minY)) * (H - T - B)
  const yTicks = Array.from({ length: 5 }, (_, i) => minY + ((maxY - minY) * i) / 4)
  const stepYears = Math.max(1, Math.ceil(maxX / 12 / 6))
  const xTicks: number[] = []
  for (let yr = 0; yr * 12 <= maxX; yr += stepYears) xTicks.push(yr)
  return { x, y, yTicks, xTicks, lines }
})

const fmt = (v: number) => String(Math.round(v * 10) / 10).replace('.', ',')

/** "25e percentile", or nothing when the reference does not cover this point. */
function position(p: { x: number, y: number }) {
  const pos = growthPosition(props.sex, metric.value, p.x, p.y)
  return pos ? `${pos.percentile}${pos.percentile === 1 ? 'er' : 'e'} percentile` : ''
}
const lastPosition = computed(() => points.value.length ? position(points.value[points.value.length - 1]!) : '')
const beyond = computed(() => {
  const end = referenceEnd(props.sex, metric.value)
  return end != null && points.value.some(p => p.x > end) ? end / 12 : null
})
</script>

<template>
  <div>
    <div class="mb-2 flex flex-wrap gap-1">
      <button
        v-for="m in metrics"
        :key="m.key"
        type="button"
        class="rounded-md px-2.5 py-1 text-sm"
        :class="metric === m.key ? 'bg-accented text-highlighted' : 'text-muted hover:bg-elevated'"
        @click="metric = m.key"
      >
        {{ m.label }}
      </button>
    </div>
    <p v-if="!scale" class="empty">
      {{ metric === 'bmi' ? 'L\'IMC se calcule quand le poids et la taille sont mesurés le même jour.' : 'Aucune mesure pour tracer cette courbe.' }}
    </p>
    <svg v-else :viewBox="`0 0 ${W} ${H}`" class="w-full" role="img" :aria-label="`Courbe : ${current.label} en ${current.unit} selon l'âge`">
      <g v-for="t in scale.yTicks" :key="`y${t}`">
        <line :x1="L" :x2="W - R" :y1="scale.y(t)" :y2="scale.y(t)" class="stroke-(--ui-border)" stroke-width="1" />
        <text :x="L - 6" :y="scale.y(t) + 4" text-anchor="end" class="fill-(--ui-text-muted) text-[11px]">{{ fmt(t) }}</text>
      </g>
      <text v-for="t in scale.xTicks" :key="`x${t}`" :x="scale.x(t * 12)" :y="H - 8" text-anchor="middle" class="fill-(--ui-text-muted) text-[11px]">
        {{ t === 0 ? 'Naissance' : `${t} an${t > 1 ? 's' : ''}` }}
      </text>
      <g v-for="l in scale.lines" :key="`p${l.percentile}`" aria-hidden="true">
        <polyline
          :points="l.points.map(p => `${scale!.x(p.x)},${scale!.y(p.y)}`).join(' ')"
          fill="none"
          class="stroke-stone-300"
          :stroke-width="l.percentile === 50 ? 1.5 : 1"
          :stroke-dasharray="l.percentile === 50 ? undefined : '3 3'"
        />
        <text :x="scale.x(l.points.at(-1)!.x) + 4" :y="scale.y(l.points.at(-1)!.y) + 3" class="fill-(--ui-text-dimmed) text-[10px]">P{{ l.percentile }}</text>
      </g>
      <polyline
        v-if="points.length > 1"
        :points="points.map(p => `${scale!.x(p.x)},${scale!.y(p.y)}`).join(' ')"
        fill="none"
        class="stroke-(--ui-primary)"
        stroke-width="2"
        stroke-linejoin="round"
      />
      <circle v-for="p in points" :key="p.date + p.y" :cx="scale.x(p.x)" :cy="scale.y(p.y)" r="3.5" class="fill-(--ui-primary)">
        <title>{{ fmt(p.y) }} {{ current.unit }} — {{ p.date.split('-').reverse().join('/') }}{{ position(p) ? ` — ${position(p)}` : '' }}</title>
      </circle>
    </svg>
    <div v-if="scale" class="mt-2 space-y-1 text-xs text-muted">
      <template v-if="scale.lines.length">
        <p v-if="lastPosition">Dernière mesure : {{ lastPosition }} pour l'âge. Entre P3 et P97 se trouvent 94 enfants sur 100.</p>
        <p v-if="beyond">Au-delà de {{ beyond }} ans, l'OMS ne publie pas de repère pour cette mesure.</p>
        <p>
          Lignes grises : <a :href="GROWTH_SOURCE.url" target="_blank" rel="noopener" class="underline">repères de l'OMS</a>, qui ne sont pas les courbes du carnet de santé français. C'est l'allure de la courbe sur plusieurs mesures qui compte : le médecin l'interprète.
        </p>
      </template>
      <p v-else-if="sex !== 'M' && sex !== 'F'">Renseignez le sexe de l'enfant sur sa fiche pour afficher les repères de croissance de l'OMS.</p>
    </div>
  </div>
</template>
