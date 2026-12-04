<script setup lang="ts">
import { CHILD_FIELDS, ageLabel, formatDate, num } from '~~/shared/resources'

const { children, refresh } = useChildren()
const { call, attempt } = useApi()
const { canWrite, isAdmin } = useRole()
const { user } = useUserSession()
const formOpen = ref(false)
const loaded = ref(false)

onMounted(async () => {
  await refresh().catch(() => {})
  loaded.value = true
})

async function createChild(values: Record<string, any>) {
  return attempt(async () => {
    const child = await call('children_create', values)
    await refresh()
    await navigateTo(`/children/${child.id}`)
  }, 'Enfant ajouté')
}
</script>

<template>
  <div>
    <div class="page-header">
      <div>
        <h1 class="page-title">Bonjour {{ user?.name }}</h1>
        <p class="page-subtitle">Le carnet de santé de vos enfants</p>
      </div>
      <div class="flex flex-wrap gap-2">
        <UButton v-if="isAdmin" to="/users" icon="i-lucide-user-plus" label="Ajouter un parent" color="neutral" variant="soft" />
        <UButton v-if="canWrite && children.length" icon="i-lucide-plus" label="Ajouter un enfant" @click="formOpen = true" />
      </div>
    </div>

    <div v-if="loaded && !children.length" class="card py-12 text-center">
      <div class="avatar mx-auto mb-3 size-12 bg-violet-100">
        <UIcon name="i-lucide-baby" class="size-7 text-violet-700" />
      </div>
      <h2 class="text-lg font-semibold text-highlighted">Commencez le premier carnet</h2>
      <p class="mx-auto mb-4 max-w-sm text-sm text-muted">
        Ajoutez un enfant pour suivre sa croissance, ses vaccins et ses consultations.
      </p>
      <UButton v-if="canWrite" icon="i-lucide-plus" label="Ajouter un enfant" @click="formOpen = true" />
    </div>

    <div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      <NuxtLink v-for="c in children" :key="c.id" :to="`/children/${c.id}`" class="card transition-colors hover:border-line-strong">
        <div class="flex items-center gap-3">
          <div class="avatar size-14 text-xl" :class="childColor(c.id).chip">
            {{ c.firstName[0] }}
          </div>
          <div class="min-w-0">
            <p class="truncate text-lg font-semibold text-highlighted">{{ c.firstName }} {{ c.lastName }}</p>
            <p class="text-sm text-muted">{{ ageLabel(c.birthDate) }}</p>
          </div>
        </div>
        <div class="mt-4 grid grid-cols-2 gap-2 text-sm">
          <div class="stat" :class="resourceColor('measurements').soft">
            <p class="stat-label">Poids</p>
            <p class="stat-value">{{ c.lastMeasurement?.weightKg != null ? `${num(c.lastMeasurement.weightKg)} kg` : '—' }}</p>
          </div>
          <div class="stat" :class="resourceColor('vaccinations').soft">
            <p class="stat-label">Taille</p>
            <p class="stat-value">{{ c.lastMeasurement?.heightCm != null ? `${num(c.lastMeasurement.heightCm)} cm` : '—' }}</p>
          </div>
        </div>
        <p v-if="c.lastMeasurement" class="mt-2 text-xs text-muted">Dernière mesure le {{ formatDate(c.lastMeasurement.date) }}</p>
      </NuxtLink>
    </div>

    <RecordForm v-model:open="formOpen" title="Ajouter un enfant" :fields="CHILD_FIELDS" :save="createChild" />
  </div>
</template>
