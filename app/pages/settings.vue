<script setup lang="ts">
import { APP_NAME } from '~~/shared/app'

const { call, attempt } = useApi()
const { user } = useUserSession()
const toast = useToast()

const tokens = ref<any[]>([])
const connections = ref<any[]>([])
const actions = ref<any[]>([])
const tokenName = ref('')
const newToken = ref('')
const pwd = reactive({ currentPassword: '', newPassword: '' })

const mcpUrl = computed(() => `${location.origin}/mcp`)
const cliCommand = computed(() =>
  `claude mcp add --transport http ${APP_NAME.toLowerCase()} ${mcpUrl.value} --header "Authorization: Bearer ${newToken.value || 'VOTRE_TOKEN'}"`)

async function load() {
  [tokens.value, connections.value] = await Promise.all([call('tokens_list'), call('connections_list')])
}

async function disconnect(c: any) {
  if (!confirm(`Déconnecter « ${c.application} » ? Elle n'aura plus accès au carnet.`)) return
  await attempt(async () => {
    await call('connections_revoke', { id: c.id })
    await load()
  }, 'Application déconnectée')
}

const day = (iso?: string | null) => iso ? iso.slice(0, 10).split('-').reverse().join('/') : ''

onMounted(async () => {
  await load()
  actions.value = await $fetch('/api/actions')
})

async function createToken() {
  await attempt(async () => {
    const t = await call('tokens_create', { name: tokenName.value })
    newToken.value = t.token
    tokenName.value = ''
    await load()
  })
}

async function revoke(t: any) {
  if (!confirm(`Révoquer le token « ${t.name} » ?`)) return
  await attempt(async () => {
    await call('tokens_revoke', { id: t.id })
    await load()
  }, 'Token révoqué')
}

async function changePassword() {
  const ok = await attempt(() => call('account_change_password', pwd), 'Mot de passe modifié')
  if (ok) Object.assign(pwd, { currentPassword: '', newPassword: '' })
}

async function copy(text: string) {
  await navigator.clipboard.writeText(text)
  toast.add({ title: 'Copié', color: 'success', icon: 'i-lucide-check' })
}
</script>

<template>
  <div class="space-y-4">
    <div>
      <h1 class="page-title">Réglages</h1>
      <p class="page-subtitle">{{ user?.name }} · {{ user?.email }}</p>
    </div>

    <section class="card">
      <h2 class="card-title mb-1">Connexion MCP</h2>
      <p class="mb-3 text-sm text-muted">
        Tout ce que fait l'application est aussi disponible pour un assistant IA via MCP. Avec ChatGPT, Claude et les clients compatibles OAuth, il suffit d'indiquer l'adresse du serveur : l'assistant vous renvoie ici pour vous connecter et donner votre accord. Pour les autres clients, créez un token personnel.
      </p>

      <h3 class="mb-2 text-sm font-semibold text-highlighted">Applications connectées</h3>
      <p v-if="!connections.length" class="mb-4 text-sm text-muted">Aucune application connectée pour l'instant.</p>
      <ul v-else class="rows mb-4">
        <li v-for="c in connections" :key="c.id" class="row items-center text-sm">
          <UIcon name="i-lucide-plug" class="size-4 text-muted" />
          <div class="min-w-0 flex-1">
            <p class="truncate font-medium text-highlighted">{{ c.application }}</p>
            <p class="text-xs text-muted">Connectée le {{ day(c.connectedAt) }} · {{ c.lastUsedAt ? `utilisée le ${day(c.lastUsedAt)}` : 'jamais utilisée' }}</p>
          </div>
          <UButton label="Déconnecter" color="error" variant="ghost" size="sm" @click="disconnect(c)" />
        </li>
      </ul>

      <h3 class="mb-2 text-sm font-semibold text-highlighted">Tokens personnels</h3>

      <form class="mb-3 flex gap-2" @submit.prevent="createToken">
        <input v-model="tokenName" class="field" placeholder="Claude sur mon ordinateur" required maxlength="100">
        <UButton type="submit" label="Créer un token" class="shrink-0" />
      </form>

      <div v-if="newToken" class="mb-3 rounded-lg bg-amber-50 p-3">
        <p class="mb-1 text-sm font-semibold text-amber-800">Copiez ce token maintenant, il ne sera plus affiché.</p>
        <div class="flex items-center gap-2">
          <code class="min-w-0 flex-1 break-all text-xs text-amber-900">{{ newToken }}</code>
          <UButton icon="i-lucide-copy" color="neutral" variant="ghost" size="sm" aria-label="Copier le token" @click="copy(newToken)" />
        </div>
      </div>

      <ul v-if="tokens.length" class="mb-3 rows">
        <li v-for="t in tokens" :key="t.id" class="flex items-center gap-3 py-2 text-sm">
          <UIcon name="i-lucide-key-round" class="size-4 text-muted" />
          <div class="min-w-0 flex-1">
            <p class="truncate font-semibold text-highlighted">{{ t.name }}</p>
            <p class="text-xs text-muted">{{ t.prefix }}… · {{ t.lastUsedAt ? `utilisé le ${t.lastUsedAt.slice(0, 10).split('-').reverse().join('/')}` : 'jamais utilisé' }}</p>
          </div>
          <UButton icon="i-lucide-trash-2" color="error" variant="ghost" size="sm" aria-label="Révoquer" @click="revoke(t)" />
        </li>
      </ul>

      <dl class="space-y-2 text-sm">
        <div>
          <dt class="text-xs text-muted">Adresse du serveur (HTTP streamable)</dt>
          <dd class="flex items-center gap-2">
            <code class="break-all">{{ mcpUrl }}</code>
            <UButton icon="i-lucide-copy" color="neutral" variant="ghost" size="xs" aria-label="Copier l'adresse" @click="copy(mcpUrl)" />
          </dd>
        </div>
        <div>
          <dt class="text-xs text-muted">En-tête d'authentification</dt>
          <dd><code>Authorization: Bearer VOTRE_TOKEN</code></dd>
        </div>
        <div>
          <dt class="text-xs text-muted">Avec Claude Code</dt>
          <dd class="flex items-start gap-2">
            <code class="min-w-0 flex-1 break-all rounded-md bg-stone-50 p-2 text-xs">{{ cliCommand }}</code>
            <UButton icon="i-lucide-copy" color="neutral" variant="ghost" size="xs" aria-label="Copier la commande" @click="copy(cliCommand)" />
          </dd>
        </div>
      </dl>

      <details class="mt-3 text-sm">
        <summary class="cursor-pointer font-semibold text-violet-700">{{ actions.length }} actions disponibles avec votre rôle</summary>
        <ul class="mt-2 space-y-1">
          <li v-for="a in actions" :key="a.name">
            <code class="text-xs">{{ a.name }}</code> <span class="text-muted">— {{ a.description }}</span>
          </li>
        </ul>
      </details>
    </section>

    <section class="card">
      <h2 class="card-title mb-4">Mot de passe</h2>
      <form class="grid max-w-md gap-3" @submit.prevent="changePassword">
        <UFormField label="Mot de passe actuel">
          <input v-model="pwd.currentPassword" aria-label="Mot de passe actuel" type="password" class="field" required autocomplete="current-password">
        </UFormField>
        <UFormField label="Nouveau mot de passe" help="8 caractères minimum">
          <input v-model="pwd.newPassword" aria-label="Nouveau mot de passe" type="password" class="field" required minlength="8" autocomplete="new-password">
        </UFormField>
        <div><UButton type="submit" label="Changer le mot de passe" variant="soft" /></div>
      </form>
    </section>
  </div>
</template>
