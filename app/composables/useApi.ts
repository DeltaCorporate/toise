/** Calls a server action by name. The same actions are exposed as MCP tools. */
export function useApi() {
  const toast = useToast()
  const { clear } = useUserSession()

  async function call<T = any>(name: string, input: Record<string, any> = {}): Promise<T> {
    try {
      return await $fetch<T>(`/api/actions/${name}`, { method: 'POST', body: input })
    }
    catch (e: any) {
      if (e?.statusCode === 401) {
        await clear()
        await navigateTo('/login')
      }
      throw e
    }
  }

  /** Runs `fn`, shows a toast on failure, and returns whether it succeeded. */
  async function attempt(fn: () => Promise<unknown>, success?: string) {
    try {
      await fn()
      if (success) toast.add({ title: success, color: 'success', icon: 'i-lucide-check' })
      return true
    }
    catch (e: any) {
      toast.add({ title: errorMessage(e), color: 'error', icon: 'i-lucide-circle-alert' })
      return false
    }
  }

  return { call, attempt }
}

export function errorMessage(e: any): string {
  return e?.data?.data?.message || e?.data?.message || e?.message || 'Une erreur est survenue'
}

export function useChildren() {
  const children = useState<any[]>('children', () => [])
  const { call } = useApi()
  async function refresh() {
    children.value = await call('children_list')
  }
  return { children, refresh }
}

export function useRole() {
  const { user } = useUserSession()
  return {
    isAdmin: computed(() => user.value?.role === 'admin'),
    canWrite: computed(() => user.value?.role === 'admin' || user.value?.role === 'member'),
  }
}

/** Only same-site paths are accepted as a post-login destination. */
export function safeRedirect(target: unknown): string {
  return typeof target === 'string' && target.startsWith('/') && !target.startsWith('//') && !target.includes('\\') ? target : '/'
}

/** Number of unread reminders, shared by the header badge and the reminders page. */
export function useUnread() {
  const unread = useState('unread-notifications', () => 0)
  async function refresh() {
    try {
      const res = await $fetch<{ unread: number }>('/api/actions/notifications_list', { method: 'POST', body: { limit: 1 } })
      unread.value = res.unread
    }
    catch {}
  }
  return { unread, refresh }
}
