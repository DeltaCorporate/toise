<script setup lang="ts">
import { parseDate } from '@internationalized/date'
import type { DateValue } from '@internationalized/date'

// Date field in the app's style: the day can be typed (JJ/MM/AAAA) or picked in a calendar.
// The value is an ISO day (AAAA-MM-JJ), or an empty string.
const props = defineProps<{ required?: boolean, min?: string, max?: string, ariaLabel?: string, compact?: boolean }>()
const model = defineModel<string | null>({ default: '' })

const toValue = (s?: string | null) => {
  try { return s ? parseDate(s.slice(0, 10)) : undefined }
  catch { return undefined }
}
const inner = computed<any>({
  get: () => toValue(model.value) ?? null,
  set: (v: DateValue | null | undefined) => { model.value = v ? v.toString() : '' },
})
const minValue = computed<any>(() => toValue(props.min))
const maxValue = computed<any>(() => toValue(props.max))

const open = ref(false)
const input = useTemplateRef<any>('input')

function pick(v: any) {
  inner.value = v
  open.value = false
}
</script>

<template>
  <UInputDate
    ref="input"
    v-model="inner"
    :required="required"
    :min-value="minValue"
    :max-value="maxValue"
    :aria-label="ariaLabel"
    color="neutral"
    :size="compact ? 'md' : 'lg'"
    :class="compact ? '' : 'w-full'"
  >
    <template #trailing>
      <UPopover v-model:open="open" :reference="input?.inputsRef?.[0]?.$el">
        <UButton color="neutral" variant="link" size="sm" icon="i-lucide-calendar" aria-label="Ouvrir le calendrier" class="px-0" />
        <template #content>
          <UCalendar
            :model-value="inner"
            :min-value="minValue"
            :max-value="maxValue"
            class="p-2"
            @update:model-value="pick"
          />
        </template>
      </UPopover>
    </template>
  </UInputDate>
</template>
