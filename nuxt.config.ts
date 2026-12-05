import { APP_NAME, APP_TAGLINE } from './shared/app'

export default defineNuxtConfig({
  compatibilityDate: '2025-07-15',
  devtools: { enabled: false },
  // Authenticated app shell: rendered client-side, the server only serves the API and MCP endpoint.
  ssr: false,
  modules: ['@nuxt/ui', 'nuxt-auth-utils', '@vite-pwa/nuxt'],
  css: ['~/assets/css/main.css'],
  // Light, pastel look only: no dark mode.
  ui: { colorMode: false },
  devServer: { port: 3210 },
  app: {
    head: {
      title: APP_NAME,
      htmlAttrs: { lang: 'fr' },
      meta: [
        { name: 'description', content: APP_TAGLINE },
        { name: 'theme-color', content: '#ede9fe' },
        { name: 'viewport', content: 'width=device-width, initial-scale=1, viewport-fit=cover' },
      ],
      link: [
        { rel: 'icon', type: 'image/svg+xml', href: '/icon.svg' },
        { rel: 'apple-touch-icon', href: '/apple-touch-icon.png' },
      ],
    },
  },
  // Icons are bundled or served by this server only: a health record must never call a third-party API.
  icon: {
    provider: 'server',
    fallbackToApi: false,
    serverBundle: 'local',
    clientBundle: { scan: { globInclude: ['app/**/*.{vue,ts}', 'shared/**/*.ts'] }, includeCustomCollections: true },
  },
  nitro: {
    // Native module: keep it external so its binary is copied into .output.
    externals: { external: ['better-sqlite3'] },
  },
  pwa: {
    registerType: 'autoUpdate',
    manifest: {
      name: `${APP_NAME} — ${APP_TAGLINE}`,
      short_name: APP_NAME,
      description: APP_TAGLINE,
      lang: 'fr',
      display: 'standalone',
      start_url: '/',
      theme_color: '#ede9fe',
      background_color: '#fffbf5',
      icons: [
        { src: '/pwa-192.png', sizes: '192x192', type: 'image/png' },
        { src: '/pwa-512.png', sizes: '512x512', type: 'image/png' },
        { src: '/pwa-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
      ],
    },
    workbox: {
      navigateFallback: '/',
      navigateFallbackDenylist: [/^\/api\//, /^\/mcp/, /^\/oauth\/(token|register)/, /^\/\.well-known\//, /^\/push\//],
      globPatterns: ['**/*.{js,css,html,svg,png,woff2}'],
    },
    devOptions: { enabled: false },
  },
})
