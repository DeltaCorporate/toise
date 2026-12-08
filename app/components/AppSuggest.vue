<script setup lang="ts">
// Free text field with a list of suggestions in the app's style. Any text is accepted.
const props = defineProps<{ suggestions: string[], required?: boolean, ariaLabel?: string }>()
const model = defineModel<string | null>({ default: '' })

const open = ref(false)
const active = ref(-1)
const fold = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
const filtered = computed(() => {
  const q = fold(model.value ?? '').trim()
  // An exact match means the choice is made: show the whole list again rather than a single line.
  if (!q || props.suggestions.some(s => fold(s) === q)) return props.suggestions
  return props.suggestions.filter(s => fold(s).includes(q))
})

function choose(s: string) {
  model.value = s
  open.value = false
}

function onKey(e: KeyboardEvent) {
  if (e.key === 'Escape' && open.value) {
    e.stopPropagation()
    open.value = false
    return
  }
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
    e.preventDefault()
    if (!open.value) { open.value = true; return }
    const n = filtered.value.length
    if (n) active.value = (active.value + (e.key === 'ArrowDown' ? 1 : -1) + n) % n
  }
  else if (e.key === 'Enter' && open.value && active.value >= 0 && filtered.value[active.value]) {
    e.preventDefault()
    choose(filtered.value[active.value]!)
  }
}

watch(() => model.value, () => { active.value = -1 })
</script>

<template>
  <UPopover
    :open="open && filtered.length > 0"
    :dismissible="false"
    :content="{ align: 'start', sideOffset: 6, onOpenAutoFocus: (e: Event) => e.preventDefault() }"
    :ui="{ content: 'w-(--reka-popper-anchor-width) p-1' }"
  >
    <template #anchor>
      <div class="relative">
        <input
          v-model="model"
          class="field pr-9"
          type="text"
          role="combobox"
          autocomplete="off"
          aria-autocomplete="list"
          :aria-expanded="open"
          :aria-label="ariaLabel"
          :required="required"
          @focus="open = true"
          @click="open = true"
          @input="open = true"
          @blur="open = false"
          @keydown="onKey"
        >
        <UIcon name="i-lucide-chevron-down" class="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-dimmed" />
      </div>
    </template>
    <template #content>
      <ul role="listbox" class="max-h-60 overflow-y-auto">
        <li
          v-for="(s, i) in filtered"
          :key="s"
          role="option"
          :aria-selected="s === model"
          class="flex cursor-pointer items-center justify-between gap-2 rounded-md px-2.5 py-2 text-sm text-highlighted"
          :class="i === active || s === model ? 'bg-stone-100' : 'hover:bg-stone-50'"
          @mousedown.prevent="choose(s)"
        >
          <span class="min-w-0">{{ s }}</span>
          <UIcon v-if="s === model" name="i-lucide-check" class="size-4 shrink-0" />
        </li>
      </ul>
    </template>
  </UPopover>
</template>
