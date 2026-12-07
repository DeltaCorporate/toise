<script setup lang="ts">
import type { FieldDef } from '~~/shared/resources'
import { CATEGORY_META } from '~~/shared/pathway'

// The recommended pathway of one child: what is due now, then every stage from birth to 18.
// With `summary`, only the steps due now are shown, as a short card for the child's summary tab.
const props = defineProps<{ childId: number, summary?: boolean }>()
const emit = defineEmits<{ changed: [], more: [] }>()

const { call, attempt } = useApi()
const toast = useToast()
const { canWrite } = useRole()

const data = ref<any>(null)
const category = ref<string>('all')
const openStages = ref<Set<string>>(new Set())

async function load() {
  data.value = await call('pathway_get', { childId: props.childId })
}

watch(() => props.childId, async () => {
  data.value = null
  await load()
  openStages.value = new Set(data.value.currentStage ? [data.value.currentStage] : [])
}, { immediate: true })

const categories = computed(() => [
  { key: 'all', label: 'Tout' },
  ...Object.entries(CATEGORY_META).map(([key, m]) => ({ key, label: m.label })),
])

const steps = computed<any[]>(() => (data.value?.steps ?? []).filter((s: any) => category.value === 'all' || s.category === category.value))
const pending = computed(() => steps.value.filter(s => s.state === 'due' || s.state === 'late').sort((a, b) => a.from - b.from))
const todo = computed(() => pending.value.filter(s => s.kind === 'action'))
const landmarks = computed(() => pending.value.filter(s => s.kind === 'milestone'))
const advice = computed(() => steps.value.filter(s => s.state === 'current'))

const stages = computed(() => (data.value?.stages ?? [])
  .map((stage: any) => {
    const list = steps.value.filter(s => s.stage === stage.key).sort((a, b) => a.from - b.from || a.category.localeCompare(b.category))
    const tickable = list.filter(s => s.kind !== 'advice')
    return {
      ...stage,
      steps: list,
      total: tickable.length,
      done: tickable.filter(s => s.state === 'done').length,
      pending: tickable.filter(s => s.state === 'unknown' || s.state === 'late').map(s => s.key),
      isCurrent: stage.key === data.value.currentStage,
    }
  })
  .filter((s: any) => s.steps.length))

function toggleStage(key: string) {
  const next = new Set(openStages.value)
  if (next.has(key)) next.delete(key)
  else next.add(key)
  openStages.value = next
}

// --- Ticking a step ---
const formOpen = ref(false)
const active = ref<any>(null)
const fields = computed<FieldDef[]>(() => [
  {
    name: 'date',
    label: active.value?.kind === 'milestone' ? 'Acquis le' : 'Fait le',
    type: 'date',
    default: active.value?.state === 'due' ? new Date().toISOString().slice(0, 10) : '',
    help: 'Avec une date, l\'entrée est aussi ajoutée au carnet.',
  },
  { name: 'note', label: 'Notes', type: 'textarea' },
])

function openForm(step: any) {
  active.value = step
  formOpen.value = true
}

async function refresh() {
  await load()
  emit('changed')
}

async function complete(values: Record<string, any>) {
  return attempt(async () => {
    await call('pathway_complete', { childId: props.childId, stepKey: active.value.key, ...values })
    await refresh()
  }, 'Étape enregistrée')
}

async function uncomplete(step: any) {
  await attempt(async () => {
    const res = await call('pathway_uncomplete', { childId: props.childId, stepKey: step.key })
    await refresh()
    if (res?.stillDoneFromRecord)
      toast.add({ title: 'L\'étape reste faite d\'après le carnet', description: 'L\'entrée correspondante y est toujours enregistrée. Supprimez-la pour rouvrir l\'étape.', icon: 'i-lucide-book-check' })
  })
}

async function completeStage(stage: any) {
  if (!confirm(`Marquer comme faites les ${stage.pending.length} étapes non cochées de « ${stage.label} » ?`)) return
  await attempt(async () => {
    await call('pathway_complete_many', { childId: props.childId, stepKeys: stage.pending })
    await refresh()
  }, 'Étapes marquées comme faites')
}
</script>

<template>
  <!-- Summary tab: the steps due now, tickable right there -->
  <div v-if="data && summary">
    <section v-if="todo.length" class="card">
      <div class="card-head">
        <h2 class="card-title">À faire maintenant</h2>
        <UButton label="Voir le parcours" trailing-icon="i-lucide-arrow-right" variant="soft" size="sm" @click="emit('more')" />
      </div>
      <p v-if="canWrite" class="mb-3 text-sm text-muted">Cochez la case d'une étape quand elle est faite.</p>
      <ul class="rows">
        <PathwayStepRow v-for="s in todo.slice(0, 5)" :key="s.key" :step="s" :can-write="canWrite" @complete="openForm(s)" @uncomplete="uncomplete(s)" />
      </ul>
      <p v-if="todo.length > 5" class="mt-3 text-xs text-muted">Et {{ todo.length - 5 }} autres dans le parcours.</p>
    </section>
    <RecordForm v-model:open="formOpen" :title="active?.title ?? ''" :fields="fields" :save="complete" />
  </div>

  <div v-else-if="data" class="space-y-4">
    <p v-if="canWrite" class="flex items-start gap-2 rounded-lg bg-stone-100 px-3 py-2 text-sm text-toned">
      <span class="tick tick-on mt-0 size-5"><UIcon name="i-lucide-check" class="size-3.5" /></span>
      <span>Cochez la case d'une étape quand elle est faite, et décochez-la en cas d'erreur. Les vaccins et les consultations saisis dans le carnet sont cochés automatiquement.</span>
    </p>
    <div class="flex flex-wrap gap-1">
      <button
        v-for="c in categories"
        :key="c.key"
        type="button"
        class="tab"
        :class="category === c.key ? (c.key === 'all' ? 'bg-stone-800 text-white hover:bg-stone-800' : categoryColor(c.key).chip) : ''"
        @click="category = c.key"
      >
        {{ c.label }}
      </button>
    </div>

    <p v-if="!data.steps.length" class="card empty">Le référentiel du parcours n'est pas encore chargé.</p>

    <!-- Due now -->
    <section v-if="todo.length" class="card">
      <div class="card-head">
        <h2 class="card-title">À faire maintenant</h2>
        <span class="chip bg-violet-100 text-violet-800">{{ todo.length }}</span>
      </div>
      <ul class="rows">
        <PathwayStepRow v-for="s in todo" :key="s.key" :step="s" :can-write="canWrite" @complete="openForm(s)" @uncomplete="uncomplete(s)" />
      </ul>
    </section>

    <!-- Developmental landmarks of the moment -->
    <section v-if="landmarks.length" class="card">
      <div class="card-head">
        <h2 class="card-title">Repères d'éveil du moment</h2>
        <span class="chip bg-amber-100 text-amber-800">{{ landmarks.length }}</span>
      </div>
      <p class="mb-3 text-sm text-muted">Cochez ce que votre enfant sait déjà faire. Chaque enfant avance à son rythme.</p>
      <ul class="rows">
        <PathwayStepRow v-for="s in landmarks" :key="s.key" :step="s" :can-write="canWrite" @complete="openForm(s)" @uncomplete="uncomplete(s)" />
      </ul>
    </section>

    <!-- Advice for the period -->
    <section v-if="advice.length" class="card">
      <div class="card-head">
        <h2 class="card-title">Conseils du moment</h2>
      </div>
      <ul class="rows">
        <PathwayStepRow v-for="s in advice" :key="s.key" :step="s" :can-write="false" />
      </ul>
    </section>

    <!-- Every stage -->
    <section v-for="stage in stages" :key="stage.key" class="card">
      <button type="button" class="flex w-full items-center gap-3 text-left" :aria-expanded="openStages.has(stage.key)" @click="toggleStage(stage.key)">
        <UIcon :name="openStages.has(stage.key) ? 'i-lucide-chevron-down' : 'i-lucide-chevron-right'" class="size-4 shrink-0 text-muted" />
        <h2 class="card-title flex-1">{{ stage.label }}</h2>
        <span v-if="stage.isCurrent" class="chip bg-violet-100 text-violet-800">Période actuelle</span>
        <span v-if="stage.total" class="text-xs tabular-nums text-muted">{{ stage.done }}/{{ stage.total }}</span>
      </button>
      <div v-if="openStages.has(stage.key)" class="mt-4">
        <ul class="rows">
          <PathwayStepRow v-for="s in stage.steps" :key="s.key" :step="s" :can-write="canWrite" @complete="openForm(s)" @uncomplete="uncomplete(s)" />
        </ul>
        <div v-if="canWrite && stage.pending.length > 1" class="mt-4 border-t border-line pt-3">
          <UButton
            icon="i-lucide-check-check"
            :label="`Tout cocher (${stage.pending.length})`"
            color="neutral"
            variant="soft"
            size="sm"
            @click="completeStage(stage)"
          />
        </div>
      </div>
    </section>

    <p class="px-1 text-xs text-muted">
      {{ data.notice }} Référentiel : {{ data.version }}.
    </p>

    <RecordForm
      v-model:open="formOpen"
      :title="active?.title ?? ''"
      :fields="fields"
      :save="complete"
    />
  </div>
</template>
