<script setup lang="ts">
import { ROLE_OPTIONS } from '~~/shared/resources'
import type { FieldDef } from '~~/shared/resources'

const { call, attempt } = useApi()
const { isAdmin } = useRole()
const { user: me } = useUserSession()
const users = ref<any[]>([])
const formOpen = ref(false)
const editing = ref<Record<string, any> | null>(null)

const fields = computed<FieldDef[]>(() => [
  { name: 'name', label: 'Nom', type: 'text', required: true },
  { name: 'email', label: 'E-mail', type: 'email', required: true, help: 'Sert d\'identifiant de connexion.' },
  { name: 'role', label: 'Rôle', type: 'select', required: true, options: ROLE_OPTIONS, default: 'member' },
  editing.value
    ? { name: 'password', label: 'Nouveau mot de passe', type: 'password', help: 'Laisser vide pour ne pas le changer.' }
    : { name: 'password', label: 'Mot de passe provisoire', type: 'password', required: true, help: '8 caractères minimum. La personne pourra le changer dans Réglages.' },
])

const roleLabel = (r: string) => ROLE_OPTIONS.find(o => o.value === r)?.label.split(' (')[0]
const roleChip: Record<string, string> = {
  admin: 'bg-violet-100 text-violet-800',
  member: 'bg-emerald-100 text-emerald-800',
  viewer: 'bg-sky-100 text-sky-800',
}

async function load() {
  users.value = await call('users_list')
}

onMounted(() => {
  if (!isAdmin.value) return navigateTo('/')
  load()
})

function openForm(u: Record<string, any> | null = null) {
  editing.value = u ? { ...u, password: '' } : null
  formOpen.value = true
}

async function save(values: Record<string, any>) {
  if (values.password == null) delete values.password
  return attempt(async () => {
    if (editing.value) await call('users_update', { id: editing.value.id, ...values })
    else await call('users_create', values)
    await load()
  }, editing.value ? 'Enregistré' : 'Accès créé')
}

async function toggleActive(u: any) {
  await attempt(async () => {
    await call('users_update', { id: u.id, active: !u.active })
    await load()
  }, u.active ? 'Compte désactivé' : 'Compte réactivé')
}

async function remove(u: any) {
  if (!confirm(`Supprimer le compte de ${u.name} ?`)) return
  await attempt(async () => {
    await call('users_delete', { id: u.id })
    await load()
  }, 'Compte supprimé')
}
</script>

<template>
  <div>
    <div class="page-header">
      <div>
        <h1 class="page-title">Famille et accès</h1>
        <p class="page-subtitle">Les parents et les proches qui ont accès au carnet</p>
      </div>
      <UButton icon="i-lucide-user-plus" label="Ajouter un parent" @click="openForm()" />
    </div>

    <ul class="card rows">
      <li v-for="u in users" :key="u.id" class="flex flex-wrap items-center gap-3 py-3" :class="{ 'opacity-60': !u.active }">
        <div class="avatar size-10" :class="childColor(u.id).chip">
          {{ u.name[0] }}
        </div>
        <div class="min-w-0 flex-1">
          <p class="truncate font-semibold text-highlighted">
            {{ u.name }} <span v-if="u.id === me?.id" class="text-xs font-normal text-muted">(vous)</span>
          </p>
          <p class="truncate text-sm text-muted">{{ u.email }}</p>
        </div>
        <span class="chip" :class="roleChip[u.role]">{{ roleLabel(u.role) }}</span>
        <span v-if="!u.active" class="chip bg-stone-200 text-stone-700">Désactivé</span>
        <div class="flex">
          <UButton icon="i-lucide-pencil" color="neutral" variant="ghost" size="sm" aria-label="Modifier" @click="openForm(u)" />
          <template v-if="u.id !== me?.id">
            <UButton :icon="u.active ? 'i-lucide-user-x' : 'i-lucide-user-check'" color="neutral" variant="ghost" size="sm" :aria-label="u.active ? 'Désactiver' : 'Réactiver'" @click="toggleActive(u)" />
            <UButton icon="i-lucide-trash-2" color="error" variant="ghost" size="sm" aria-label="Supprimer" @click="remove(u)" />
          </template>
        </div>
      </li>
    </ul>

    <RecordForm v-model:open="formOpen" :title="editing ? 'Modifier un accès' : 'Ajouter un parent ou un proche'" :fields="fields" :record="editing" :save="save" />
  </div>
</template>
