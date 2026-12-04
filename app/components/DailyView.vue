<script setup lang="ts">
import { FEEDING_OPTIONS, formatDate } from '~~/shared/resources'
import { DAILY_KINDS, MILK_OPTIONS, SIDE_OPTIONS, STOOL_OPTIONS, durationLabel, localDateTime, sinceLabel, timeLabel } from '~~/shared/daily'

// Daily log of a baby: feeds, nappies, sleep and crying, with quick entry, totals of the day and a 7-day trend.
const props = defineProps<{ childId: number }>()

const { call, attempt } = useApi()
const { canWrite } = useRole()

const today = () => localDateTime().slice(0, 10)
const date = ref(today())
const day = ref<any>(null)
const stats = ref<any[]>([])

async function load() {
  const [d, s] = await Promise.all([
    call('daily_list', { childId: props.childId, date: date.value }),
    call('daily_stats', { childId: props.childId, days: 7 }),
  ])
  day.value = d
  stats.value = s
}

watch([() => props.childId, date], load, { immediate: true })

function shiftDay(n: number) {
  const d = new Date(`${date.value}T12:00:00`)
  d.setDate(d.getDate() + n)
  date.value = localDateTime(d).slice(0, 10)
}

const isToday = computed(() => date.value === today())
const dayLabel = computed(() => isToday.value ? 'Aujourd\'hui' : formatDate(date.value))
const feedingLabel = computed(() => FEEDING_OPTIONS.find(o => o.value === day.value?.feedingMode)?.label)
const kindMeta = (kind: string) => DAILY_KINDS.find(k => k.value === kind)!

// --- Entry form ---
const formOpen = ref(false)
const saving = ref(false)
const form = reactive<Record<string, any>>({})

function openForm(kind: string, entry: any = null) {
  Object.assign(form, {
    id: entry?.id ?? null,
    kind,
    // New entries on a past day keep that day, at the current time.
    at: entry?.at ?? (isToday.value ? localDateTime() : `${date.value}T${localDateTime().slice(11)}`),
    side: entry?.side ?? null,
    durationMin: entry?.durationMin ?? '',
    volumeMl: entry?.volumeMl ?? '',
    milk: entry?.milk ?? (day.value?.feedingMode === 'allaitement' ? 'maternel' : 'infantile'),
    urine: entry ? !!entry.urine : true,
    stool: entry ? !!entry.stool : false,
    stoolAspect: entry?.stoolAspect ?? '',
    endAt: entry?.endAt ?? '',
    note: entry?.note ?? '',
  })
  formOpen.value = true
}

async function save() {
  const num = (v: any) => (v === '' || v == null ? null : Number(v))
  const payload = {
    at: form.at,
    side: form.side,
    durationMin: num(form.durationMin),
    volumeMl: num(form.volumeMl),
    milk: form.milk,
    urine: form.urine,
    stool: form.stool,
    stoolAspect: form.stoolAspect || null,
    endAt: form.endAt || null,
    note: form.note || null,
  }
  saving.value = true
  const ok = await attempt(async () => {
    if (form.id) await call('daily_update', { id: form.id, ...payload })
    else await call('daily_create', { childId: props.childId, kind: form.kind, ...payload })
    date.value = form.at.slice(0, 10)
    await load()
  }, 'Enregistré')
  saving.value = false
  if (ok) formOpen.value = false
}

async function wakeUp() {
  await attempt(async () => {
    await call('daily_update', { id: day.value.ongoingSleep.id, endAt: localDateTime() })
    await load()
  }, 'Réveil noté')
}

async function remove(entry: any) {
  if (!confirm('Supprimer cette entrée du journal ?')) return
  await attempt(async () => {
    await call('daily_delete', { id: entry.id })
    await load()
  }, 'Supprimé')
}
</script>

<template>
  <div v-if="day" class="space-y-4">
    <!-- Quick entry -->
    <div v-if="canWrite" class="grid grid-cols-3 gap-3 sm:grid-cols-5">
      <button
        v-for="k in DAILY_KINDS"
        :key="k.value"
        type="button"
        class="stat flex flex-col items-center gap-1.5 text-center transition-colors hover:brightness-95"
        :class="dailyColor(k.value).chip"
        @click="openForm(k.value)"
      >
        <UIcon :name="k.icon" class="size-6" />
        <span class="text-sm font-semibold">{{ k.label }}</span>
      </button>
    </div>

    <!-- Sleep in progress -->
    <div v-if="day.ongoingSleep" class="card flex flex-wrap items-center gap-3" :class="dailyColor('sommeil').soft">
      <span class="icon-tile" :class="dailyColor('sommeil').chip">
        <UIcon name="i-lucide-moon" class="size-4" />
      </span>
      <div class="min-w-0 flex-1">
        <p class="text-sm font-semibold text-highlighted">Dort depuis {{ timeLabel(day.ongoingSleep.at) }}</p>
        <p class="text-xs text-toned">{{ day.ongoingSleep.label }}</p>
      </div>
      <UButton v-if="canWrite" icon="i-lucide-sun" label="Noter le réveil" @click="wakeUp" />
    </div>

    <!-- Day -->
    <section class="card">
      <div class="card-head">
        <div class="min-w-0">
          <h2 class="card-title">{{ dayLabel }}</h2>
          <p class="text-xs text-muted">
            <template v-if="feedingLabel">{{ feedingLabel }}</template>
            <template v-if="feedingLabel && day.lastFeed"> · </template>
            <template v-if="day.lastFeed">Dernière prise {{ sinceLabel(day.lastFeed.at) }}</template>
          </p>
        </div>
        <div class="flex shrink-0 items-center gap-1">
          <UButton icon="i-lucide-chevron-left" color="neutral" variant="ghost" size="sm" aria-label="Jour précédent" @click="shiftDay(-1)" />
          <input v-model="date" type="date" class="field w-auto py-1" :max="today()" aria-label="Jour affiché">
          <UButton icon="i-lucide-chevron-right" color="neutral" variant="ghost" size="sm" aria-label="Jour suivant" :disabled="isToday" @click="shiftDay(1)" />
        </div>
      </div>

      <div class="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <div class="stat" :class="dailyColor('tetee').soft">
          <p class="stat-label">Tétées</p>
          <p class="stat-value">{{ day.summary.breastfeeds }}</p>
          <p class="stat-hint">{{ day.summary.breastMinutes ? `${day.summary.breastMinutes} min au total` : ' ' }}</p>
        </div>
        <div class="stat" :class="dailyColor('biberon').soft">
          <p class="stat-label">Biberons</p>
          <p class="stat-value">{{ day.summary.bottles }}</p>
          <p class="stat-hint">{{ day.summary.bottleMl ? `${day.summary.bottleMl} ml au total` : ' ' }}</p>
        </div>
        <div class="stat" :class="dailyColor('couche').soft">
          <p class="stat-label">Urines</p>
          <p class="stat-value">{{ day.summary.urines }}</p>
          <p class="stat-hint">{{ day.summary.nappies }} couche{{ day.summary.nappies > 1 ? 's' : '' }}</p>
        </div>
        <div class="stat" :class="dailyColor('couche').soft">
          <p class="stat-label">Selles</p>
          <p class="stat-value">{{ day.summary.stools }}</p>
          <p class="stat-hint"> </p>
        </div>
        <div class="stat" :class="dailyColor('sommeil').soft">
          <p class="stat-label">Sommeil</p>
          <p class="stat-value">{{ day.summary.sleepMinutes ? durationLabel(day.summary.sleepMinutes) : '—' }}</p>
          <p class="stat-hint">{{ day.summary.sleeps ? `en ${day.summary.sleeps} période${day.summary.sleeps > 1 ? 's' : ''}` : ' ' }}</p>
        </div>
        <div class="stat" :class="dailyColor('pleurs').soft">
          <p class="stat-label">Pleurs</p>
          <p class="stat-value">{{ day.summary.cries }}</p>
          <p class="stat-hint">{{ day.summary.cryMinutes ? `${durationLabel(day.summary.cryMinutes)} au total` : ' ' }}</p>
        </div>
      </div>

      <p v-if="!day.entries.length" class="empty">Rien de noté ce jour-là.</p>
      <ul v-else class="rows">
        <li v-for="e in day.entries" :key="e.id" class="row items-center">
          <span class="icon-tile" :class="dailyColor(e.kind).chip">
            <UIcon :name="kindMeta(e.kind).icon" class="size-4" />
          </span>
          <span class="w-14 shrink-0 text-sm tabular-nums text-muted">{{ e.at.startsWith(date) ? timeLabel(e.at) : 'la veille' }}</span>
          <div class="min-w-0 flex-1">
            <p class="text-sm font-medium text-highlighted">{{ kindMeta(e.kind).label }} · {{ e.label }}</p>
            <p v-if="e.note" class="truncate text-xs text-muted">{{ e.note }}</p>
          </div>
          <div v-if="canWrite" class="flex shrink-0">
            <UButton icon="i-lucide-pencil" color="neutral" variant="ghost" size="sm" aria-label="Modifier" @click="openForm(e.kind, e)" />
            <UButton icon="i-lucide-trash-2" color="error" variant="ghost" size="sm" aria-label="Supprimer" @click="remove(e)" />
          </div>
        </li>
      </ul>
    </section>

    <!-- 7-day trend -->
    <section class="card">
      <h2 class="card-title mb-4">Les 7 derniers jours</h2>
      <div class="overflow-x-auto">
        <table class="w-full min-w-[40rem] text-sm">
          <thead>
            <tr class="text-left text-xs text-muted">
              <th class="pb-2 font-medium">Jour</th>
              <th class="pb-2 text-right font-medium">Tétées</th>
              <th class="pb-2 text-right font-medium">Biberons</th>
              <th class="pb-2 text-right font-medium">Lait au biberon</th>
              <th class="pb-2 text-right font-medium">Urines</th>
              <th class="pb-2 text-right font-medium">Selles</th>
              <th class="pb-2 text-right font-medium">Sommeil</th>
              <th class="pb-2 text-right font-medium">Pleurs</th>
            </tr>
          </thead>
          <tbody class="rows tabular-nums">
            <tr v-for="s in stats" :key="s.date" class="cursor-pointer hover:bg-stone-50" @click="date = s.date">
              <td class="py-2 text-highlighted">{{ s.date === today() ? 'Aujourd\'hui' : formatDate(s.date) }}</td>
              <td class="py-2 text-right">{{ s.breastfeeds || '—' }}<span v-if="s.breastMinutes" class="text-xs text-muted"> · {{ s.breastMinutes }} min</span></td>
              <td class="py-2 text-right">{{ s.bottles || '—' }}</td>
              <td class="py-2 text-right">{{ s.bottleMl ? `${s.bottleMl} ml` : '—' }}</td>
              <td class="py-2 text-right">{{ s.urines || '—' }}</td>
              <td class="py-2 text-right">{{ s.stools || '—' }}</td>
              <td class="py-2 text-right">{{ s.sleepMinutes ? durationLabel(s.sleepMinutes) : '—' }}</td>
              <td class="py-2 text-right">{{ s.cries || '—' }}<span v-if="s.cryMinutes" class="text-xs text-muted"> · {{ durationLabel(s.cryMinutes) }}</span></td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>

    <UModal v-model:open="formOpen" :title="form.kind ? kindMeta(form.kind).label : ''" :description="form.id ? 'Modifier l\'entrée' : 'Ajouter au journal'">
      <template #body>
        <form id="daily-form" class="space-y-4" @submit.prevent="save">
          <label class="block">
            <span class="field-label">{{ form.kind === 'sommeil' || form.kind === 'pleurs' ? 'Début' : 'Date et heure' }}</span>
            <input v-model="form.at" type="datetime-local" class="field" required>
          </label>

          <template v-if="form.kind === 'tetee'">
            <div>
              <span class="field-label">Sein</span>
              <div class="grid grid-cols-3 gap-2">
                <button v-for="o in SIDE_OPTIONS" :key="o.value" type="button" class="choice" :class="{ 'choice-on': form.side === o.value }" :aria-pressed="form.side === o.value" @click="form.side = form.side === o.value ? null : o.value">
                  {{ o.label }}
                </button>
              </div>
            </div>
            <div>
              <label class="block">
                <span class="field-label">Durée (minutes)</span>
                <input v-model="form.durationMin" type="number" inputmode="numeric" min="1" max="180" class="field">
              </label>
              <div class="mt-2 flex flex-wrap gap-2">
                <button v-for="n in [5, 10, 15, 20, 30]" :key="n" type="button" class="choice px-2.5 py-1" :class="{ 'choice-on': Number(form.durationMin) === n }" @click="form.durationMin = n">
                  {{ n }} min
                </button>
              </div>
            </div>
          </template>

          <template v-else-if="form.kind === 'biberon'">
            <div>
              <label class="block">
                <span class="field-label">Quantité bue (ml)</span>
                <input v-model="form.volumeMl" type="number" inputmode="numeric" min="1" max="500" class="field">
              </label>
              <div class="mt-2 flex flex-wrap gap-2">
                <button v-for="n in [30, 60, 90, 120, 150, 180, 210, 240]" :key="n" type="button" class="choice px-2.5 py-1" :class="{ 'choice-on': Number(form.volumeMl) === n }" @click="form.volumeMl = n">
                  {{ n }}
                </button>
              </div>
            </div>
            <div>
              <span class="field-label">Lait</span>
              <div class="grid grid-cols-2 gap-2">
                <button v-for="o in MILK_OPTIONS" :key="o.value" type="button" class="choice" :class="{ 'choice-on': form.milk === o.value }" :aria-pressed="form.milk === o.value" @click="form.milk = o.value">
                  {{ o.label }}
                </button>
              </div>
            </div>
          </template>

          <template v-else-if="form.kind === 'sommeil'">
            <label class="block">
              <span class="field-label">Réveil</span>
              <input v-model="form.endAt" type="datetime-local" class="field" :min="form.at">
              <span class="mt-1 block text-xs text-muted">Laisser vide si l'enfant dort encore. Le réveil se note ensuite d'un clic.</span>
            </label>
          </template>

          <template v-else-if="form.kind === 'pleurs'">
            <div>
              <label class="block">
                <span class="field-label">Durée (minutes)</span>
                <input v-model="form.durationMin" type="number" inputmode="numeric" min="1" max="600" class="field">
              </label>
              <div class="mt-2 flex flex-wrap gap-2">
                <button v-for="n in [5, 10, 15, 30, 45, 60]" :key="n" type="button" class="choice px-2.5 py-1" :class="{ 'choice-on': Number(form.durationMin) === n }" @click="form.durationMin = n">
                  {{ n }} min
                </button>
              </div>
            </div>
          </template>

          <template v-else>
            <div>
              <span class="field-label">Dans la couche</span>
              <div class="grid grid-cols-2 gap-2">
                <button type="button" class="choice" :class="{ 'choice-on': form.urine }" :aria-pressed="form.urine" @click="form.urine = !form.urine">Urines</button>
                <button type="button" class="choice" :class="{ 'choice-on': form.stool }" :aria-pressed="form.stool" @click="form.stool = !form.stool">Selles</button>
              </div>
            </div>
            <label v-if="form.stool" class="block">
              <span class="field-label">Aspect des selles</span>
              <select v-model="form.stoolAspect" class="field">
                <option value="">—</option>
                <option v-for="o in STOOL_OPTIONS" :key="o.value" :value="o.value">{{ o.label }}</option>
              </select>
            </label>
          </template>

          <label class="block">
            <span class="field-label">Notes</span>
            <textarea v-model="form.note" class="field" rows="2" />
          </label>
        </form>
      </template>
      <template #footer>
        <div class="flex w-full justify-end gap-2">
          <UButton label="Annuler" color="neutral" variant="ghost" @click="formOpen = false" />
          <UButton type="submit" form="daily-form" label="Enregistrer" :loading="saving" />
        </div>
      </template>
    </UModal>
  </div>
</template>
