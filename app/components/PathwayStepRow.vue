<script setup lang="ts">
import { formatDate } from '~~/shared/resources'
import { CATEGORY_META } from '~~/shared/pathway'

defineProps<{ step: any, canWrite: boolean }>()
defineEmits<{ complete: [], uncomplete: [] }>()

const open = ref(false)
</script>

<template>
  <li class="row">
    <span class="icon-tile" :class="categoryColor(step.category).chip">
      <UIcon :name="CATEGORY_META[step.category as keyof typeof CATEGORY_META].icon" class="size-4" />
    </span>
    <div class="min-w-0 flex-1">
      <button type="button" class="block w-full text-left" :aria-expanded="open" @click="open = !open">
        <span class="text-sm font-medium text-highlighted">{{ step.title }}</span>
        <span class="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted">
          <span class="first-letter:uppercase">{{ step.ageLabel }}</span>
          <span v-if="step.kind !== 'advice'">· {{ formatDate(step.windowStart) }}<template v-if="step.windowEnd !== step.windowStart"> au {{ formatDate(step.windowEnd) }}</template></span>
          <span class="chip" :class="step.level === 'obligatoire' ? 'bg-rose-100 text-rose-800' : 'bg-stone-100 text-stone-600'">{{ step.levelLabel }}</span>
          <span v-if="step.kind !== 'advice'" class="chip" :class="STATE_CHIP[step.state]">
            {{ step.kind === 'milestone' && step.state === 'done' ? 'Acquis' : step.kind === 'milestone' && step.state === 'late' ? 'À surveiller' : step.stateLabel }}<template v-if="step.doneDate"> le {{ formatDate(step.doneDate) }}</template>
          </span>
        </span>
      </button>
      <div v-if="open" class="mt-2 space-y-1.5 text-sm text-toned">
        <p v-if="step.detail" class="whitespace-pre-line">{{ step.detail }}</p>
        <p v-if="step.alert" class="rounded-md bg-amber-50 px-2.5 py-1.5 text-amber-900">{{ step.alert }}</p>
        <p v-if="step.doneFrom === 'record'" class="text-xs text-muted">
          Fait d'après le carnet : {{ step.linkedRecord?.type === 'visits' ? 'la consultation' : 'le vaccin' }} du {{ formatDate(step.doneDate) }} y est enregistré. Pour l'annuler, corrigez ou supprimez cette entrée.
        </p>
        <p v-if="step.doneNote" class="whitespace-pre-line"><span class="text-xs text-muted">Notes : </span>{{ step.doneNote }}</p>
        <p v-if="step.source" class="text-xs">
          Source : <a :href="step.source.url" target="_blank" rel="noopener" class="text-violet-700 underline">{{ step.source.label }}</a>
        </p>
      </div>
    </div>
    <template v-if="canWrite && step.kind !== 'advice'">
      <span v-if="step.doneFrom === 'record'" class="flex items-center gap-1 text-xs text-muted" title="Trouvé dans le carnet">
        <UIcon name="i-lucide-book-check" class="size-4" />
        <span class="hidden sm:inline">Carnet</span>
      </span>
      <UButton
        v-else-if="step.state === 'done'"
        icon="i-lucide-undo-2"
        color="neutral"
        variant="ghost"
        size="sm"
        aria-label="Décocher"
        @click="$emit('uncomplete')"
      />
      <UButton
        v-else
        icon="i-lucide-check"
        :label="step.kind === 'milestone' ? 'Acquis' : 'Fait'"
        color="neutral"
        variant="soft"
        size="sm"
        @click="$emit('complete')"
      />
    </template>
  </li>
</template>
