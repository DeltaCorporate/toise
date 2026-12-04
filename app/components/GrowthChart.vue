<script setup lang="ts">
// Minimal growth curve: one metric against age, drawn as inline SVG.
const props = defineProps<{ birthDate: string, measurements: Record<string, any>[] }>()

const metrics = [
  { key: 'heightCm', label: 'Taille', unit: 'cm' },
  { key: 'weightKg', label: 'Poids', unit: 'kg' },
  { key: 'headCm', label: 'Périmètre crânien', unit: 'cm' },
]
const metric = ref('heightCm')
const current = computed(() => metrics.find(m => m.key === metric.value)!)

const W = 600, H = 260, L = 40, R = 12, T = 12, B = 28

const months = (date: string) => (new Date(date).getTime() - new Date(props.birthDate).getTime()) / (86400000 * 30.4375)

const points = computed(() => props.measurements
  .filter(m => m[metric.value] != null)
  .map(m => ({ x: Math.max(0, months(m.date)), y: m[metric.value] as number, date: m.date }))
  .sort((a, b) => a.x - b.x))

const scale = computed(() => {
  const pts = points.value
  if (!pts.length) return null
  const maxX = Math.max(12, Math.ceil(pts[pts.length - 1]!.x / 12) * 12)
  const ys = pts.map(p => p.y)
  const lo = Math.min(...ys), hi = Math.max(...ys)
  const pad = Math.max((hi - lo) * 0.15, hi * 0.05, 1)
  const minY = Math.max(0, Math.floor(lo - pad)), maxY = Math.ceil(hi + pad)
  const x = (v: number) => L + (v / maxX) * (W - L - R)
  const y = (v: number) => H - B - ((v - minY) / (maxY - minY)) * (H - T - B)
  const yTicks = Array.from({ length: 5 }, (_, i) => minY + ((maxY - minY) * i) / 4)
  const stepYears = Math.max(1, Math.ceil(maxX / 12 / 6))
  const xTicks: number[] = []
  for (let yr = 0; yr * 12 <= maxX; yr += stepYears) xTicks.push(yr)
  return { x, y, yTicks, xTicks }
})

const fmt = (v: number) => String(Math.round(v * 10) / 10).replace('.', ',')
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
      Aucune mesure pour tracer cette courbe.
    </p>
    <svg v-else :viewBox="`0 0 ${W} ${H}`" class="w-full" role="img" :aria-label="`Courbe : ${current.label} en ${current.unit} selon l'âge`">
      <g v-for="t in scale.yTicks" :key="`y${t}`">
        <line :x1="L" :x2="W - R" :y1="scale.y(t)" :y2="scale.y(t)" class="stroke-(--ui-border)" stroke-width="1" />
        <text :x="L - 6" :y="scale.y(t) + 4" text-anchor="end" class="fill-(--ui-text-muted) text-[11px]">{{ fmt(t) }}</text>
      </g>
      <text v-for="t in scale.xTicks" :key="`x${t}`" :x="scale.x(t * 12)" :y="H - 8" text-anchor="middle" class="fill-(--ui-text-muted) text-[11px]">
        {{ t === 0 ? 'Naissance' : `${t} an${t > 1 ? 's' : ''}` }}
      </text>
      <polyline
        v-if="points.length > 1"
        :points="points.map(p => `${scale!.x(p.x)},${scale!.y(p.y)}`).join(' ')"
        fill="none"
        class="stroke-(--ui-primary)"
        stroke-width="2"
        stroke-linejoin="round"
      />
      <circle v-for="p in points" :key="p.date + p.y" :cx="scale.x(p.x)" :cy="scale.y(p.y)" r="3.5" class="fill-(--ui-primary)">
        <title>{{ fmt(p.y) }} {{ current.unit }} — {{ p.date.split('-').reverse().join('/') }}</title>
      </circle>
    </svg>
  </div>
</template>
