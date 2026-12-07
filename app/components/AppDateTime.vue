<script setup lang="ts">
import { parseTime } from '@internationalized/date'

// Day and time side by side. The value is a local "AAAA-MM-JJTHH:mm", or an empty string.
defineProps<{ required?: boolean, min?: string, max?: string }>()
const model = defineModel<string | null>({ default: '' })

const day = computed({
  get: () => model.value?.slice(0, 10) ?? '',
  set: (d: string) => { model.value = d ? `${d}T${model.value?.slice(11, 16) || '12:00'}` : '' },
})
const time = computed<any>({
  get: () => {
    try { return model.value && model.value.length >= 16 ? parseTime(model.value.slice(11, 16)) : null }
    catch { return null }
  },
  set: (t: any) => {
    if (!t || !day.value) return
    model.value = `${day.value}T${String(t.hour).padStart(2, '0')}:${String(t.minute).padStart(2, '0')}`
  },
})
</script>

<template>
  <div class="flex gap-2">
    <AppDate v-model="day" :required="required" :min="min?.slice(0, 10)" :max="max?.slice(0, 10)" aria-label="Jour" class="flex-1" />
    <UInputTime v-model="time" :hour-cycle="24" :required="required" :disabled="!day" color="neutral" size="lg" aria-label="Heure" icon="i-lucide-clock" />
  </div>
</template>
