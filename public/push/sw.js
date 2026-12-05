// Service worker dedicated to push notifications. It is registered on the /push/ scope by the app
// (app/composables/usePush.ts), separately from the offline service worker of the PWA plugin.

self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', event => event.waitUntil(self.clients.claim()))

self.addEventListener('push', (event) => {
  let data = {}
  try {
    data = event.data ? event.data.json() : {}
  }
  catch {
    data = { title: 'Toise', body: event.data ? event.data.text() : '' }
  }
  event.waitUntil(self.registration.showNotification(data.title || 'Toise', {
    body: data.body || '',
    icon: '/pwa-192.png',
    badge: '/pwa-192.png',
    data: { url: data.url || '/notifications' },
  }))
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  // Only ever open a path of this app.
  const path = String(event.notification.data?.url || '/notifications')
  const target = new URL(path.startsWith('/') && !path.startsWith('//') ? path : '/notifications', self.location.origin).href
  event.waitUntil((async () => {
    const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true })
    for (const client of windows) {
      if (new URL(client.url).origin === self.location.origin) {
        await client.focus()
        return client.navigate(target)
      }
    }
    return self.clients.openWindow(target)
  })())
})
