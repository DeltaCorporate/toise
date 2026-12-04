<script setup lang="ts">
import { APP_NAME, APP_TAGLINE } from '~~/shared/app'

definePageMeta({ layout: 'auth' })

const { fetch: fetchSession } = useUserSession()
const { data: status } = await useFetch('/api/auth/status')
const needsSetup = computed(() => status.value?.needsSetup)

const form = reactive({ name: '', email: '', password: '' })
const error = ref('')
const loading = ref(false)

async function submit() {
  error.value = ''
  loading.value = true
  try {
    await $fetch(needsSetup.value ? '/api/auth/setup' : '/api/auth/login', { method: 'POST', body: form })
    await fetchSession()
    await navigateTo(safeRedirect(useRoute().query.redirect))
  }
  catch (e) {
    error.value = errorMessage(e)
  }
  finally {
    loading.value = false
  }
}
</script>

<template>
  <div class="card w-full max-w-sm p-6 sm:p-7">
    <div class="mb-5 flex items-center gap-2">
      <UIcon name="i-lucide-ruler" class="size-6 text-primary" />
      <div>
        <h1 class="text-lg font-medium text-highlighted">{{ APP_NAME }}</h1>
        <p class="text-sm text-muted">{{ APP_TAGLINE }}</p>
      </div>
    </div>
    <p v-if="needsSetup" class="mb-4 text-sm text-toned">
      Première utilisation : créez le compte administrateur.
    </p>
    <form class="space-y-3" @submit.prevent="submit">
      <UFormField v-if="needsSetup" label="Nom">
        <UInput v-model="form.name" class="w-full" required autocomplete="name" />
      </UFormField>
      <UFormField label="E-mail">
        <UInput v-model="form.email" type="email" class="w-full" required autocomplete="email" />
      </UFormField>
      <UFormField label="Mot de passe" :help="needsSetup ? '8 caractères minimum' : undefined">
        <UInput
          v-model="form.password"
          type="password"
          class="w-full"
          required
          :minlength="needsSetup ? 8 : undefined"
          :autocomplete="needsSetup ? 'new-password' : 'current-password'"
        />
      </UFormField>
      <p v-if="error" class="text-sm text-error">{{ error }}</p>
      <UButton type="submit" block :loading="loading" :label="needsSetup ? 'Créer le compte' : 'Se connecter'" />
    </form>
  </div>
</template>
