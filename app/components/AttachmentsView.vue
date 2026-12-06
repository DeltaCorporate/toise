<script setup lang="ts">
import { ATTACHMENT_ACCEPT, ATTACHMENT_CATEGORIES, ATTACHMENT_MAX_BYTES, ATTACHMENT_TYPES, formatSize } from '~~/shared/attachments'
import { formatDate } from '~~/shared/resources'
import type { FieldDef } from '~~/shared/resources'

// Documents attached to a child: prescriptions, reports, test results.
const props = defineProps<{ childId: number }>()
const emit = defineEmits<{ changed: [] }>()

const { call, attempt } = useApi()
const { canWrite } = useRole()
const toast = useToast()

const items = ref<any[] | null>(null)
async function load() {
  items.value = await call('attachments_list', { childId: props.childId })
}
watch(() => props.childId, load, { immediate: true })

const categoryLabel = (value: string) => ATTACHMENT_CATEGORIES.find(c => c.value === value)?.label ?? 'Autre'
const typeLabel = (mime: string) => ATTACHMENT_TYPES[mime] ?? 'Fichier'
const icon = (mime: string) => mime === 'application/pdf' ? 'i-lucide-file-text' : 'i-lucide-image'

const meta: FieldDef[] = [
  { name: 'title', label: 'Titre', type: 'text', required: true },
  { name: 'category', label: 'Type de document', type: 'select', required: true, options: ATTACHMENT_CATEGORIES, default: 'ordonnance' },
  { name: 'date', label: 'Date du document', type: 'date' },
  { name: 'note', label: 'Notes', type: 'textarea' },
]

// --- Upload: pick a file first, then describe it ---
const input = ref<HTMLInputElement | null>(null)
const picked = ref<File | null>(null)
const formOpen = ref(false)
const editing = ref<any>(null)
const fields = computed<FieldDef[]>(() => editing.value
  ? meta
  : meta.map(f => f.name === 'title' ? { ...f, default: picked.value?.name.replace(/\.[^.]+$/, '') ?? '' } : f.name === 'date' ? { ...f, default: new Date().toISOString().slice(0, 10) } : f))

function onPick(event: Event) {
  const file = (event.target as HTMLInputElement).files?.[0]
  if (input.value) input.value.value = ''
  if (!file) return
  if (file.size > ATTACHMENT_MAX_BYTES) {
    toast.add({ title: `Fichier trop volumineux : ${ATTACHMENT_MAX_BYTES / 1024 / 1024} Mo au maximum`, color: 'error', icon: 'i-lucide-circle-alert' })
    return
  }
  picked.value = file
  editing.value = null
  formOpen.value = true
}

function edit(item: any) {
  editing.value = item
  formOpen.value = true
}

/** File content as base64, without the data: prefix. */
function toBase64(file: File) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result).split(',')[1] ?? '')
    reader.onerror = () => reject(reader.error)
    reader.readAsDataURL(file)
  })
}

async function save(values: Record<string, any>) {
  return attempt(async () => {
    if (editing.value) await call('attachments_update', { id: editing.value.id, ...values })
    else await call('attachments_create', { childId: props.childId, ...values, fileName: picked.value!.name, contentBase64: await toBase64(picked.value!) })
    await load()
    emit('changed')
  }, editing.value ? 'Enregistré' : 'Document ajouté')
}

async function remove(item: any) {
  if (!confirm(`Supprimer définitivement le document « ${item.title} » ?`)) return
  await attempt(async () => {
    await call('attachments_delete', { id: item.id })
    await load()
    emit('changed')
  }, 'Document supprimé')
}
</script>

<template>
  <div class="card">
    <div class="card-head">
      <h2 class="card-title">Documents</h2>
      <template v-if="canWrite">
        <input ref="input" type="file" class="sr-only" :accept="ATTACHMENT_ACCEPT" aria-label="Choisir un fichier à joindre" @change="onPick">
        <UButton icon="i-lucide-upload" label="Ajouter" size="sm" variant="soft" @click="input?.click()" />
      </template>
    </div>

    <p v-if="items && !items.length" class="empty">
      Aucun document pour l'instant. Ajoutez une ordonnance, un compte rendu ou un résultat, en PDF ou en photo.
    </p>

    <ul v-else-if="items" class="rows">
      <li v-for="item in items" :key="item.id" class="row">
        <span class="icon-tile" :class="resourceColor('attachments').chip">
          <UIcon :name="icon(item.mime)" class="size-4" />
        </span>
        <div class="min-w-0 flex-1">
          <a :href="item.url" target="_blank" rel="noopener" class="block truncate text-sm font-medium text-highlighted hover:underline">{{ item.title }}</a>
          <p class="text-xs text-muted">
            {{ categoryLabel(item.category) }}<template v-if="item.date"> · {{ formatDate(item.date) }}</template> · {{ typeLabel(item.mime) }}, {{ formatSize(item.size) }}
          </p>
          <p v-if="item.note" class="mt-1 whitespace-pre-line text-sm text-toned">{{ item.note }}</p>
        </div>
        <div class="flex shrink-0">
          <UButton :to="`${item.url}?download=1`" external icon="i-lucide-download" color="neutral" variant="ghost" size="sm" aria-label="Télécharger" />
          <template v-if="canWrite">
            <UButton icon="i-lucide-pencil" color="neutral" variant="ghost" size="sm" aria-label="Modifier" @click="edit(item)" />
            <UButton icon="i-lucide-trash-2" color="error" variant="ghost" size="sm" aria-label="Supprimer" @click="remove(item)" />
          </template>
        </div>
      </li>
    </ul>

    <p class="mt-4 text-xs text-muted">
      PDF ou image, {{ ATTACHMENT_MAX_BYTES / 1024 / 1024 }} Mo au maximum. Les documents sont enregistrés sur le serveur de la famille, avec le reste du carnet.
    </p>

    <RecordForm
      v-model:open="formOpen"
      :title="editing ? 'Document : modifier' : `Document : ${picked?.name ?? 'ajouter'}`"
      :fields="fields"
      :record="editing"
      :save="save"
    />
  </div>
</template>
