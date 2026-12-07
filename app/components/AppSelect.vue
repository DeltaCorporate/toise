<script setup lang="ts">
// Dropdown list in the app's style. Values are plain strings; an empty string means no choice.
const props = defineProps<{
  options: { value: string, label: string }[]
  required?: boolean
  placeholder?: string
  ariaLabel?: string
}>()
const model = defineModel<string | null>({ default: '' })

// The list component refuses an empty value, so "no choice" travels under a private name.
const NONE = '__none__'
const items = computed(() => props.required ? props.options : [{ value: NONE, label: 'Aucun' }, ...props.options])
const inner = computed({
  get: () => model.value || undefined,
  set: (v: string | undefined) => { model.value = !v || v === NONE ? '' : v },
})
</script>

<template>
  <USelect
    v-model="inner"
    :items="items"
    :required="required"
    :placeholder="placeholder ?? 'Choisir'"
    :aria-label="ariaLabel"
    color="neutral"
    size="lg"
    class="w-full"
  />
</template>
