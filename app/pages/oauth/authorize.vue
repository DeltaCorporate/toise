<script setup lang="ts">
import { ROLE_OPTIONS } from '~~/shared/resources'
import { APP_NAME } from '~~/shared/app'

// OAuth consent screen: a signed-in user approves or refuses an application asking for access.
definePageMeta({ layout: 'auth' })

const route = useRoute()
const params = computed(() => route.query as Record<string, string>)
const info = ref<any>(null)
const error = ref('')
const busy = ref(false)

onMounted(async () => {
  try {
    info.value = await $fetch('/api/oauth/request', { query: params.value })
  }
  catch (e) {
    error.value = errorMessage(e)
  }
})

const roleLabel = computed(() => ROLE_OPTIONS.find(o => o.value === info.value?.user.role)?.label.split(' (')[0])
const canWrite = computed(() => info.value?.user.role !== 'viewer')

async function decide(approve: boolean) {
  busy.value = true
  try {
    const { redirect } = await $fetch<{ redirect: string }>('/api/oauth/decision', { method: 'POST', body: { params: params.value, approve } })
    window.location.href = redirect
  }
  catch (e) {
    error.value = errorMessage(e)
    busy.value = false
  }
}
</script>

<template>
  <div class="card w-full max-w-md p-6 sm:p-7">
    <div class="mb-5 flex items-center gap-2">
      <UIcon name="i-lucide-ruler" class="size-6 text-primary" />
      <span class="text-lg font-semibold text-highlighted">{{ APP_NAME }}</span>
    </div>

    <div v-if="error">
      <h1 class="page-title mb-2">Demande d'accès invalide</h1>
      <p class="text-sm text-toned">{{ error }}</p>
      <p class="mt-2 text-sm text-muted">Rien n'a été autorisé. Vous pouvez fermer cette page.</p>
      <UButton to="/" label="Retour à l'accueil" variant="soft" class="mt-4" />
    </div>

    <div v-else-if="info">
      <h1 class="page-title mb-2">Autoriser « {{ info.clientName }} » ?</h1>
      <p class="text-sm text-toned">
        Cette application demande à accéder au carnet de santé en votre nom, {{ info.user.name }}.
      </p>

      <ul class="my-4 space-y-2 rounded-lg bg-stone-50 p-4 text-sm text-toned">
        <li class="flex gap-2">
          <UIcon name="i-lucide-eye" class="mt-0.5 size-4 shrink-0 text-muted" />
          <span>Lire le carnet de tous les enfants : croissance, vaccins, consultations, parcours, quotidien.</span>
        </li>
        <li v-if="canWrite" class="flex gap-2">
          <UIcon name="i-lucide-pencil" class="mt-0.5 size-4 shrink-0 text-muted" />
          <span>Ajouter, modifier et supprimer des entrées, avec vos droits de « {{ roleLabel }} ».</span>
        </li>
        <li class="flex gap-2">
          <UIcon name="i-lucide-external-link" class="mt-0.5 size-4 shrink-0 text-muted" />
          <span>Après votre choix, vous serez renvoyé vers <strong class="font-semibold text-highlighted">{{ info.redirectHost }}</strong>.</span>
        </li>
      </ul>

      <p class="mb-5 text-xs text-muted">
        Les données consultées seront transmises à cette application. N'autorisez que si vous êtes à l'origine de cette demande. L'accès se retire à tout moment dans Réglages.
      </p>

      <div class="flex justify-end gap-2">
        <UButton label="Refuser" color="neutral" variant="ghost" :disabled="busy" @click="decide(false)" />
        <UButton label="Autoriser" :loading="busy" @click="decide(true)" />
      </div>
    </div>
  </div>
</template>
