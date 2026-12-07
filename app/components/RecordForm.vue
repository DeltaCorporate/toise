<script setup lang="ts">
import type { FieldDef } from '~~/shared/resources'

// Generic create/edit dialog driven by a field definition list.
const props = defineProps<{
  title: string
  fields: FieldDef[]
  /** Existing record when editing, otherwise undefined. */
  record?: Record<string, any> | null
  /** Persists the cleaned values; returns true on success. */
  save: (values: Record<string, any>) => Promise<boolean>
}>()

const open = defineModel<boolean>('open', { default: false })
const values = reactive<Record<string, any>>({})
const saving = ref(false)

watch(open, (isOpen) => {
  if (!isOpen) return
  for (const f of props.fields) values[f.name] = props.record?.[f.name] ?? f.default ?? ''
})

async function submit() {
  const clean: Record<string, any> = {}
  for (const f of props.fields) {
    const v = values[f.name]
    clean[f.name] = v === '' || v == null ? null : f.type === 'number' ? Number(v) : v
  }
  saving.value = true
  const ok = await props.save(clean)
  saving.value = false
  if (ok) open.value = false
}
</script>

<template>
  <UModal v-model:open="open" :title="title" :description="record ? 'Modifier les informations' : 'Renseigner les informations'">
    <template #body>
      <form :id="`form-${title}`" class="grid grid-cols-1 gap-3 sm:grid-cols-2" @submit.prevent="submit">
        <component
          :is="f.type === 'select' || f.type === 'date' ? 'div' : 'label'"
          v-for="f in fields"
          :key="f.name"
          class="block text-sm"
          :class="f.type === 'textarea' ? 'sm:col-span-2' : ''"
        >
          <span class="field-label">
            {{ f.unit ? `${f.label} (${f.unit})` : f.label }}<span v-if="f.required" class="text-error"> *</span>
          </span>
          <textarea v-if="f.type === 'textarea'" v-model="values[f.name]" class="field" rows="3" :required="f.required" />
          <AppSelect v-else-if="f.type === 'select'" v-model="values[f.name]" :options="f.options ?? []" :required="f.required" :aria-label="f.label" />
          <AppDate v-else-if="f.type === 'date'" v-model="values[f.name]" :required="f.required" :aria-label="f.label" />
          <input
            v-else
            v-model="values[f.name]"
            class="field"
            :type="f.type === 'number' ? 'number' : f.type"
            :step="f.type === 'number' ? 'any' : undefined"
            :min="f.type === 'number' ? 0 : undefined"
            :inputmode="f.type === 'number' ? 'decimal' : undefined"
            :required="f.required"
            :minlength="f.type === 'password' ? 8 : undefined"
            :autocomplete="f.type === 'password' ? 'new-password' : 'off'"
            :list="f.suggestions ? `suggest-${f.name}` : undefined"
          >
          <datalist v-if="f.suggestions" :id="`suggest-${f.name}`">
            <option v-for="s in f.suggestions" :key="s" :value="s" />
          </datalist>
          <span v-if="f.help" class="mt-1 block text-xs text-muted">{{ f.help }}</span>
        </component>
      </form>
    </template>
    <template #footer>
      <div class="flex w-full justify-end gap-2">
        <UButton label="Annuler" color="neutral" variant="ghost" @click="open = false" />
        <UButton type="submit" :form="`form-${title}`" label="Enregistrer" :loading="saving" />
      </div>
    </template>
  </UModal>
</template>
