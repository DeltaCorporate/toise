/** Web Push on this device: whether it is possible, whether it is on, and how to switch it. */
export function usePush() {
  const { call } = useApi()
  const supported = ref(false)
  const enabled = ref(false)
  const permission = ref<NotificationPermission>('default')
  const busy = ref(false)

  const SCOPE = '/push/'

  /** The dedicated push service worker; registered on demand when `create` is set. */
  async function registration(create = false) {
    const existing = await navigator.serviceWorker.getRegistration(SCOPE)
    if (existing || !create) return existing ?? null
    const reg = await navigator.serviceWorker.register('/push/sw.js', { scope: SCOPE })
    // A subscription needs an active worker.
    const worker = reg.installing ?? reg.waiting
    if (worker && !reg.active) {
      await new Promise<void>((resolve) => {
        worker.addEventListener('statechange', () => worker.state === 'activated' && resolve())
      })
    }
    return reg
  }

  async function refresh() {
    supported.value = 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window
    if (!supported.value) return
    permission.value = Notification.permission
    const reg = await registration()
    enabled.value = !!(reg && await reg.pushManager.getSubscription())
  }

  function deviceLabel() {
    const ua = navigator.userAgent
    const device = /iPhone|iPad/.test(ua) ? 'iPhone ou iPad' : /Android/.test(ua) ? 'Android' : /Mac/.test(ua) ? 'Mac' : /Windows/.test(ua) ? 'Windows' : 'Ordinateur'
    const browser = /Edg\//.test(ua) ? 'Edge' : /Chrome\//.test(ua) ? 'Chrome' : /Firefox\//.test(ua) ? 'Firefox' : /Safari\//.test(ua) ? 'Safari' : 'Navigateur'
    return `${browser} sur ${device}`
  }

  /** Returns an error message, or nothing when notifications are now on. */
  async function enable(): Promise<string | undefined> {
    busy.value = true
    try {
      permission.value = await Notification.requestPermission()
      if (permission.value !== 'granted') return 'Les notifications sont bloquées pour ce site dans les réglages du navigateur.'
      const reg = await registration(true)
      if (!reg) return 'Impossible d\'activer les notifications sur cet appareil.'
      const { publicKey } = await call('push_public_key')
      const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: publicKey })
      const json = sub.toJSON()
      await call('push_subscribe', { endpoint: json.endpoint, keys: json.keys, label: deviceLabel() })
      enabled.value = true
    }
    catch (e) {
      return errorMessage(e)
    }
    finally {
      busy.value = false
    }
  }

  async function disable() {
    busy.value = true
    try {
      const sub = await (await registration())?.pushManager.getSubscription()
      if (sub) {
        await call('push_unsubscribe', { endpoint: sub.endpoint }).catch(() => {})
        await sub.unsubscribe()
      }
      enabled.value = false
    }
    finally {
      busy.value = false
    }
  }

  onMounted(refresh)
  return { supported, enabled, permission, busy, enable, disable, refresh }
}
