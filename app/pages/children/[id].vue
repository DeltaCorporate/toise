<script setup lang="ts">
import { CHILD_FIELDS, CONTACT_ROLE_OPTIONS, RESOURCES, RESOURCE_BY_KEY, ageLabel, formatDate, num, optionLabel } from '~~/shared/resources'
import type { ResourceDef } from '~~/shared/resources'
import { CATEGORY_META } from '~~/shared/pathway'

const route = useRoute()
const id = computed(() => Number(route.params.id))
const { call, attempt } = useApi()
const { canWrite, isAdmin } = useRole()
const { refresh: refreshChildren } = useChildren()

const child = ref<any>(null)
const timeline = ref<any[]>([])
// Entries without a date (contacts) are not part of the timeline: they are loaded on their own.
const undated = ref<Record<string, any[]>>({})
const UNDATED = RESOURCES.filter(r => r.undated)
const todo = ref<any[]>([])
// A reminder can open the page directly on a tab: /children/3?tab=pathway
const tab = ref(typeof route.query.tab === 'string' ? route.query.tab : 'summary')
const notFound = ref(false)

async function load() {
  try {
    const [c, t, p, ...lists] = await Promise.all([
      call('children_get', { id: id.value }),
      call('children_timeline', { id: id.value, limit: 1000 }),
      call('pathway_get', { childId: id.value, filter: 'todo' }),
      ...UNDATED.map(r => call(`${r.key}_list`, { childId: id.value })),
    ])
    child.value = c
    timeline.value = t
    undated.value = Object.fromEntries(UNDATED.map((r, i) => [r.key, lists[i]]))
    todo.value = p.steps.filter((s: any) => s.kind === 'action').sort((a: any, b: any) => a.from - b.from)
  }
  catch {
    notFound.value = true
  }
}

watch(id, (_now, before) => {
  child.value = null
  if (before !== undefined) tab.value = 'summary'
  load()
}, { immediate: true })

const color = computed(() => childColor(id.value))
const rowsOf = (key: string) => undated.value[key] ?? timeline.value.filter(i => i.type === key).map(i => i.record)
const contacts = computed(() => rowsOf('contacts'))
const roleLabel = (value: string) => CONTACT_ROLE_OPTIONS.find(o => o.value === value)?.label ?? value
const telHref = (phone: string) => `tel:${phone.replace(/[^+\d]/g, '')}`
const measurements = computed(() => rowsOf('measurements'))
const activeResource = computed<ResourceDef | undefined>(() => RESOURCE_BY_KEY[tab.value])
const activeRows = computed(() => activeResource.value ? rowsOf(activeResource.value.key) : [])
const listFields = computed(() => activeResource.value?.fields.filter(f => !f.hideInList) ?? [])

// --- Record create / edit / delete ---
const formOpen = ref(false)
const formResource = ref<ResourceDef>(RESOURCES[0]!)
const editing = ref<Record<string, any> | null>(null)

function openForm(resource: ResourceDef, record: Record<string, any> | null = null) {
  formResource.value = resource
  editing.value = record
  formOpen.value = true
}

async function saveRecord(values: Record<string, any>) {
  const key = formResource.value.key
  return attempt(async () => {
    if (editing.value) await call(`${key}_update`, { id: editing.value.id, ...values })
    else await call(`${key}_create`, { childId: id.value, ...values })
    await load()
  }, 'Enregistré')
}

async function removeRecord(resource: ResourceDef, record: Record<string, any>) {
  if (!confirm(`Supprimer cette entrée (${resource.singular}) ?`)) return
  await attempt(async () => {
    await call(`${resource.key}_delete`, { id: record.id })
    await load()
  }, 'Supprimé')
}

// --- Child identity ---
const childFormOpen = ref(false)

async function saveChild(values: Record<string, any>) {
  return attempt(async () => {
    await call('children_update', { id: id.value, ...values })
    await Promise.all([load(), refreshChildren()])
  }, 'Enregistré')
}

async function removeChild() {
  if (!confirm(`Supprimer ${child.value.firstName} et tout son carnet de santé ? Cette action est irréversible.`)) return
  const ok = await attempt(() => call('children_delete', { id: id.value }), 'Enfant supprimé')
  if (ok) {
    await refreshChildren()
    await navigateTo('/')
  }
}

const addMenu = computed(() => [RESOURCES.map(r => ({ label: r.label, icon: r.icon, onSelect: () => openForm(r) }))])
const nextVaccine = computed(() => child.value?.upcomingVaccinations?.[0])
</script>

<template>
  <div v-if="notFound" class="card py-12 text-center">
    <p class="mb-3 text-muted">Cet enfant est introuvable.</p>
    <UButton to="/" label="Retour à l'accueil" variant="soft" />
  </div>

  <div v-else-if="child">
    <!-- Identity -->
    <div class="mb-4 flex flex-wrap items-center gap-3">
      <div class="avatar size-16 text-2xl" :class="color.chip">
        {{ child.firstName[0] }}
      </div>
      <div class="min-w-40 flex-1">
        <h1 class="truncate text-2xl font-semibold text-highlighted">{{ child.firstName }} {{ child.lastName }}</h1>
        <p class="text-sm text-muted">
          {{ child.sex === 'F' ? 'Née' : 'Né' }} le {{ formatDate(child.birthDate) }} · {{ ageLabel(child.birthDate) }}
          <template v-if="child.bloodType"> · {{ child.bloodType }}</template>
        </p>
      </div>
      <div class="ml-auto flex items-center gap-1">
        <UDropdownMenu v-if="canWrite" :items="addMenu">
          <UButton icon="i-lucide-plus" label="Ajouter" />
        </UDropdownMenu>
        <UButton v-if="canWrite" icon="i-lucide-pencil" color="neutral" variant="ghost" aria-label="Modifier la fiche" @click="childFormOpen = true" />
        <UButton v-if="isAdmin" icon="i-lucide-trash-2" color="error" variant="ghost" aria-label="Supprimer l'enfant" @click="removeChild" />
      </div>
    </div>

    <div v-if="child.allergies.length" class="mb-4 flex flex-wrap gap-2">
      <span v-for="a in child.allergies" :key="a.id" class="chip px-2.5 py-1 text-sm" :class="resourceColor('allergies').chip">
        <UIcon name="i-lucide-triangle-alert" class="size-4" /> Allergie : {{ a.allergen }}
      </span>
    </div>

    <!-- Tabs -->
    <div class="tabs">
      <button
        type="button"
        class="tab"
        :class="tab === 'summary' ? 'bg-stone-800 text-white hover:bg-stone-800' : ''"
        @click="tab = 'summary'"
      >
        Résumé
      </button>
      <button
        type="button"
        class="tab"
        :class="tab === 'pathway' ? 'bg-stone-800 text-white hover:bg-stone-800' : ''"
        @click="tab = 'pathway'"
      >
        <UIcon name="i-lucide-route" class="size-4" />
        Parcours
      </button>
      <button
        type="button"
        class="tab"
        :class="tab === 'daily' ? 'bg-stone-800 text-white hover:bg-stone-800' : ''"
        @click="tab = 'daily'"
      >
        <UIcon name="i-lucide-baby" class="size-4" />
        Quotidien
      </button>
      <button
        v-for="r in RESOURCES"
        :key="r.key"
        type="button"
        class="tab"
        :class="tab === r.key ? resourceColor(r.key).chip : ''"
        @click="tab = r.key"
      >
        <UIcon :name="r.icon" class="size-4" />
        {{ r.label }}
        <span v-if="child.counts[r.key]" class="tab-count">{{ child.counts[r.key] }}</span>
      </button>
      <button
        type="button"
        class="tab"
        :class="tab === 'attachments' ? resourceColor('attachments').chip : ''"
        @click="tab = 'attachments'"
      >
        <UIcon name="i-lucide-paperclip" class="size-4" />
        Documents
        <span v-if="child.counts.attachments" class="tab-count">{{ child.counts.attachments }}</span>
      </button>
    </div>

    <!-- Summary -->
    <div v-if="tab === 'summary'" class="space-y-4">
      <div class="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div class="stat" :class="resourceColor('measurements').soft">
          <p class="stat-label">Poids</p>
          <p class="stat-value">{{ child.lastMeasurement?.weightKg != null ? `${num(child.lastMeasurement.weightKg)} kg` : '—' }}</p>
        </div>
        <div class="stat" :class="resourceColor('milestones').soft">
          <p class="stat-label">Taille</p>
          <p class="stat-value">{{ child.lastMeasurement?.heightCm != null ? `${num(child.lastMeasurement.heightCm)} cm` : '—' }}</p>
        </div>
        <div class="stat" :class="resourceColor('vaccinations').soft">
          <p class="stat-label">Prochain rappel</p>
          <p class="stat-value">{{ nextVaccine ? formatDate(nextVaccine.nextDueDate) : '—' }}</p>
          <p v-if="nextVaccine" class="stat-hint">{{ nextVaccine.vaccine }}</p>
        </div>
        <div class="stat" :class="resourceColor('treatments').soft">
          <p class="stat-label">Traitements en cours</p>
          <p class="stat-value">{{ child.currentTreatments.length || 'Aucun' }}</p>
          <p v-if="child.currentTreatments.length" class="stat-hint">{{ child.currentTreatments.map((t: any) => t.name).join(', ') }}</p>
        </div>
      </div>

      <div v-if="todo.length" class="card">
        <div class="card-head">
          <h2 class="card-title">À faire maintenant</h2>
          <UButton label="Voir le parcours" trailing-icon="i-lucide-arrow-right" variant="soft" size="sm" @click="tab = 'pathway'" />
        </div>
        <ul class="rows">
          <li v-for="s in todo.slice(0, 5)" :key="s.key" class="row items-center">
            <span class="icon-tile" :class="categoryColor(s.category).chip">
              <UIcon :name="CATEGORY_META[s.category as keyof typeof CATEGORY_META].icon" class="size-4" />
            </span>
            <div class="min-w-0 flex-1">
              <p class="truncate text-sm font-medium text-highlighted">{{ s.title }}</p>
              <p class="text-xs text-muted first-letter:uppercase">{{ s.ageLabel }} · {{ s.levelLabel }}</p>
            </div>
            <span class="chip" :class="STATE_CHIP[s.state]">{{ s.stateLabel }}</span>
          </li>
        </ul>
        <p v-if="todo.length > 5" class="mt-3 text-xs text-muted">Et {{ todo.length - 5 }} autres dans le parcours.</p>
      </div>

      <div class="grid items-start gap-4 lg:grid-cols-2">
        <div class="card">
          <h2 class="card-title mb-4">Croissance</h2>
          <GrowthChart :birth-date="child.birthDate" :measurements="measurements" :sex="child.sex" />
        </div>
        <div class="card">
          <h2 class="card-title mb-4">Chronologie</h2>
          <p v-if="!timeline.length" class="empty">
            Le carnet est vide. Ajoutez une première entrée.
          </p>
          <ul class="rows">
            <li v-for="item in timeline.slice(0, 12)" :key="item.type + item.id" class="row">
              <span class="icon-tile" :class="resourceColor(item.type).chip">
                <UIcon :name="RESOURCE_BY_KEY[item.type]!.icon" class="size-4" />
              </span>
              <div class="min-w-0">
                <p class="truncate text-sm font-semibold text-highlighted">{{ item.title }}</p>
                <p class="text-xs text-muted">
                  {{ formatDate(item.date) || 'Sans date' }}
                  <template v-if="item.date"> · {{ ageLabel(child.birthDate, item.date) }}</template>
                </p>
              </div>
            </li>
          </ul>
        </div>
      </div>

      <div v-if="contacts.length" class="card">
        <div class="card-head">
          <h2 class="card-title">Contacts utiles</h2>
          <UButton label="Tous les contacts" trailing-icon="i-lucide-arrow-right" variant="soft" size="sm" @click="tab = 'contacts'" />
        </div>
        <ul class="grid gap-x-6 gap-y-3 sm:grid-cols-2">
          <li v-for="c in contacts" :key="c.id" class="flex items-center gap-3">
            <span class="icon-tile" :class="resourceColor('contacts').chip">
              <UIcon name="i-lucide-contact" class="size-4" />
            </span>
            <div class="min-w-0 flex-1">
              <p class="truncate text-sm font-medium text-highlighted">{{ c.name }}</p>
              <p class="truncate text-xs text-muted">{{ roleLabel(c.role) }}<template v-if="c.phone"> · {{ c.phone }}</template></p>
            </div>
            <UButton v-if="c.phone" :to="telHref(c.phone)" external icon="i-lucide-phone" color="neutral" variant="soft" size="sm" :aria-label="`Appeler ${c.name}`" />
          </li>
        </ul>
      </div>

      <p v-if="child.note" class="card whitespace-pre-line text-sm text-toned">{{ child.note }}</p>
    </div>

    <PathwayView v-else-if="tab === 'pathway'" :child-id="id" @changed="load" />

    <DailyView v-else-if="tab === 'daily'" :child-id="id" />

    <AttachmentsView v-else-if="tab === 'attachments'" :child-id="id" @changed="load" />

    <!-- One record type -->
    <div v-else-if="activeResource" class="space-y-4">
      <div v-if="activeResource.key === 'measurements' && activeRows.length" class="card">
        <GrowthChart :birth-date="child.birthDate" :measurements="measurements" :sex="child.sex" />
      </div>

      <div class="card">
        <div class="card-head">
          <h2 class="card-title">{{ activeResource.label }}</h2>
          <UButton v-if="canWrite" icon="i-lucide-plus" :label="`Ajouter`" size="sm" variant="soft" @click="openForm(activeResource)" />
        </div>

        <p v-if="!activeRows.length" class="empty">
          Aucune entrée pour l'instant.
        </p>

        <ul v-else class="rows">
          <li v-for="row in activeRows" :key="row.id" class="row">
            <span class="mt-1 size-2.5 shrink-0 rounded-full" :class="resourceColor(activeResource.key).dot" />
            <div class="min-w-0 flex-1">
              <dl class="flex flex-wrap gap-x-5 gap-y-1 text-sm">
                <template v-for="f in listFields" :key="f.name">
                  <div v-if="row[f.name] != null && row[f.name] !== ''">
                    <dt class="text-xs text-muted">{{ f.label }}</dt>
                    <dd class="font-semibold text-highlighted">
                      <a v-if="f.type === 'tel'" :href="telHref(row[f.name])" class="underline decoration-dotted">{{ row[f.name] }}</a>
                      <a v-else-if="f.type === 'email'" :href="`mailto:${row[f.name]}`" class="underline decoration-dotted">{{ row[f.name] }}</a>
                      <template v-else>{{ optionLabel(f, row[f.name]) }}</template>
                    </dd>
                  </div>
                </template>
              </dl>
              <template v-for="f in activeResource.fields.filter(x => x.hideInList)" :key="f.name">
                <p v-if="row[f.name]" class="mt-1 whitespace-pre-line text-sm text-toned">
                  <span class="text-xs text-muted">{{ f.label }} : </span>{{ row[f.name] }}
                </p>
              </template>
            </div>
            <div v-if="canWrite" class="flex shrink-0">
              <UButton icon="i-lucide-pencil" color="neutral" variant="ghost" size="sm" aria-label="Modifier" @click="openForm(activeResource, row)" />
              <UButton icon="i-lucide-trash-2" color="error" variant="ghost" size="sm" aria-label="Supprimer" @click="removeRecord(activeResource, row)" />
            </div>
          </li>
        </ul>
      </div>
    </div>

    <RecordForm
      v-model:open="formOpen"
      :title="`${formResource.label} : ${editing ? 'modifier' : 'ajouter'}`"
      :fields="formResource.fields"
      :record="editing"
      :save="saveRecord"
    />
    <RecordForm v-model:open="childFormOpen" title="Fiche de l'enfant" :fields="CHILD_FIELDS" :record="child" :save="saveChild" />
  </div>
</template>
