<script setup lang="ts">
const { call, attempt } = useApi()
const { unread, refresh: refreshUnread } = useUnread()
const toast = useToast()
const push = usePush()

const items = ref<any[]>([])
const prefs = ref<any>(null)
const loaded = ref(false)

const ICON: Record<string, string> = {
  pathway_due: 'i-lucide-calendar-check',
  pathway_late: 'i-lucide-calendar-clock',
  booster: 'i-lucide-syringe',
  test: 'i-lucide-bell-ring',
}
const TONE: Record<string, string> = {
  pathway_due: 'bg-violet-100 text-violet-800',
  pathway_late: 'bg-amber-100 text-amber-800',
  booster: 'bg-sky-100 text-sky-800',
  test: 'bg-stone-100 text-stone-700',
}

async function load() {
  const [list, settings] = await Promise.all([call('notifications_list', { limit: 100 }), call('notifications_settings_get')])
  items.value = list.items
  unread.value = list.unread
  prefs.value = settings
  loaded.value = true
}

onMounted(async () => {
  // Make sure the list is up to date when the page opens.
  await call('notifications_check').catch(() => {})
  await load()
})

const when = (iso: string) => {
  const [d, t] = iso.replace('T', ' ').split(' ')
  return `${d!.split('-').reverse().join('/')}${t ? ` à ${t.slice(0, 5).replace(':', ' h ')}` : ''}`
}

async function open(n: any) {
  if (!n.readAt) await call('notifications_read', { id: n.id }).catch(() => {})
  await refreshUnread()
  if (n.url && n.url !== '/notifications') await navigateTo(n.url)
  else await load()
}

async function readAll() {
  await attempt(async () => {
    await call('notifications_read')
    await load()
  })
}

async function setPref(name: 'pathway' | 'boosters', value: boolean) {
  await attempt(async () => {
    prefs.value = { ...prefs.value, ...(await call('notifications_settings_update', { [name]: value })) }
  })
}

async function togglePush() {
  if (push.enabled.value) {
    await push.disable()
  }
  else {
    const error = await push.enable()
    if (error) return toast.add({ title: error, color: 'error', icon: 'i-lucide-circle-alert' })
    toast.add({ title: 'Notifications activées sur cet appareil', color: 'success', icon: 'i-lucide-check' })
  }
  prefs.value = await call('notifications_settings_get')
}

async function sendTest() {
  await attempt(async () => {
    const res = await call('notifications_test')
    await load()
    toast.add({
      title: res.devices ? `Notification envoyée à ${res.devices} appareil${res.devices > 1 ? 's' : ''}` : 'Rappel de test créé. Aucun appareil n\'a les notifications activées.',
      color: res.devices ? 'success' : 'neutral',
    })
  })
}
</script>

<template>
  <div class="space-y-4">
    <div class="page-header">
      <div>
        <h1 class="page-title">Rappels</h1>
        <p class="page-subtitle">Ce qui arrive pour vos enfants : examens, vaccins, dépistages, rendez-vous dentaires.</p>
      </div>
      <UButton v-if="unread" icon="i-lucide-check-check" label="Tout marquer comme lu" color="neutral" variant="soft" @click="readAll" />
    </div>

    <section class="card">
      <p v-if="loaded && !items.length" class="empty">Aucun rappel pour l'instant. Ils apparaîtront ici quand une étape du parcours arrivera.</p>
      <ul v-else class="rows">
        <li v-for="n in items" :key="n.id">
          <button type="button" class="flex w-full items-center gap-3 py-3 text-left" @click="open(n)">
            <span class="icon-tile" :class="TONE[n.kind] ?? TONE.test">
              <UIcon :name="ICON[n.kind] ?? ICON.test!" class="size-4" />
            </span>
            <span class="min-w-0 flex-1">
              <span class="block text-sm text-highlighted" :class="n.readAt ? 'font-normal' : 'font-semibold'">{{ n.title }}</span>
              <span v-if="n.body" class="block text-xs text-muted">{{ n.body }}</span>
              <span class="block text-xs text-dimmed">{{ when(n.createdAt) }}</span>
            </span>
            <span v-if="!n.readAt" class="size-2 shrink-0 rounded-full bg-violet-600" aria-label="Non lu" />
          </button>
        </li>
      </ul>
    </section>

    <section v-if="prefs" class="card">
      <h2 class="card-title mb-1">Réglages des rappels</h2>
      <p class="mb-4 text-sm text-muted">Les rappels sont calculés chaque heure en journée. Ils ne concernent jamais les repères d'éveil.</p>

      <div class="space-y-3">
        <label class="flex items-start gap-3">
          <input type="checkbox" class="mt-1 size-4 accent-violet-600" :checked="prefs.pathway" @change="setPref('pathway', ($event.target as HTMLInputElement).checked)">
          <span>
            <span class="block text-sm font-medium text-highlighted">Étapes du parcours</span>
            <span class="block text-xs text-muted">Quand un examen, un vaccin, un dépistage ou un rendez-vous dentaire est à faire, ou peut encore être rattrapé.</span>
          </span>
        </label>
        <label class="flex items-start gap-3">
          <input type="checkbox" class="mt-1 size-4 accent-violet-600" :checked="prefs.boosters" @change="setPref('boosters', ($event.target as HTMLInputElement).checked)">
          <span>
            <span class="block text-sm font-medium text-highlighted">Dates de rappel de vaccins</span>
            <span class="block text-xs text-muted">Une semaine avant, puis le jour même, pour les dates saisies dans la rubrique Vaccins.</span>
          </span>
        </label>
      </div>

      <div class="mt-5 border-t border-line pt-4">
        <h3 class="mb-1 text-sm font-semibold text-highlighted">Notifications sur cet appareil</h3>
        <p v-if="!push.supported.value" class="text-sm text-muted">
          Ce navigateur ne propose pas les notifications. Sur iPhone et iPad, installez d'abord l'application sur l'écran d'accueil.
        </p>
        <template v-else>
          <p class="mb-3 text-sm text-muted">
            {{ push.enabled.value ? 'Cet appareil reçoit les rappels, même quand l\'application est fermée.' : 'Recevez les rappels sur cet appareil, même quand l\'application est fermée.' }}
          </p>
          <div class="flex flex-wrap gap-2">
            <UButton
              :icon="push.enabled.value ? 'i-lucide-bell-off' : 'i-lucide-bell-ring'"
              :label="push.enabled.value ? 'Désactiver sur cet appareil' : 'Activer sur cet appareil'"
              :variant="push.enabled.value ? 'soft' : 'solid'"
              :color="push.enabled.value ? 'neutral' : 'primary'"
              :loading="push.busy.value"
              @click="togglePush"
            />
            <UButton icon="i-lucide-send" label="Envoyer un test" color="neutral" variant="ghost" @click="sendTest" />
          </div>
        </template>
        <p v-if="prefs.devices.length" class="mt-3 text-xs text-muted">
          Appareils abonnés : {{ prefs.devices.map((d: any) => d.label || 'Appareil').join(', ') }}.
        </p>
      </div>
    </section>
  </div>
</template>
