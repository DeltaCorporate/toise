// Fails fast, with a clear message, when the production configuration is incomplete.
// Without this, the first sign-in attempt would fail with an obscure error.
export default defineNitroPlugin(() => {
  if (import.meta.dev) return
  const secret = process.env.NUXT_APP_SECRET ?? ''
  if (secret.length < 32) {
    console.error(
      '\n[toise] Configuration incomplète : la variable NUXT_APP_SECRET est absente ou trop courte.\n'
      + '        Elle doit contenir au moins 32 caractères. Générez-la avec : openssl rand -base64 32\n'
      + '        Voir .env.example.\n',
    )
    process.exit(1)
  }
})
