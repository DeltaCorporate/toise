<script setup lang="ts">
import { APP_NAME } from '~~/shared/app'

const { user, clear } = useUserSession()
const { isAdmin } = useRole()
const { children, refresh } = useChildren()
const route = useRoute()

onMounted(() => refresh().catch(() => {}))

async function logout() {
  await $fetch('/api/auth/logout', { method: 'POST' })
  await clear()
  await navigateTo('/login')
}
</script>

<template>
  <div class="min-h-dvh bg-canvas">
    <header class="sticky top-0 z-20 border-b border-line bg-white/90 backdrop-blur pt-[env(safe-area-inset-top)]">
      <div class="mx-auto flex max-w-5xl items-center gap-1 px-3 py-2">
        <NuxtLink to="/" class="mr-2 flex shrink-0 items-center gap-2 font-semibold text-violet-700">
          <UIcon name="i-lucide-ruler" class="size-5 text-primary" />
          <span>{{ APP_NAME }}</span>
        </NuxtLink>
        <nav class="flex min-w-0 flex-1 items-center gap-1 overflow-x-auto">
          <NuxtLink
            v-for="c in children"
            :key="c.id"
            :to="`/children/${c.id}`"
            class="shrink-0 rounded-md px-2.5 py-1 text-sm font-medium"
            :class="[route.params.id == c.id ? childColor(c.id).chip : 'text-muted hover:bg-elevated']"
          >
            {{ c.firstName }}
          </NuxtLink>
        </nav>
        <UButton v-if="isAdmin" to="/users" icon="i-lucide-users" color="neutral" variant="ghost" aria-label="Famille et accès" />
        <UButton to="/settings" icon="i-lucide-settings" color="neutral" variant="ghost" aria-label="Réglages" />
        <UButton icon="i-lucide-log-out" color="neutral" variant="ghost" :aria-label="`Se déconnecter (${user?.name})`" @click="logout" />
      </div>
    </header>
    <main class="mx-auto max-w-5xl px-3 py-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))]">
      <slot />
    </main>
  </div>
</template>
