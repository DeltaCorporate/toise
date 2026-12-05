import { eq } from 'drizzle-orm'
import { schema, useDb } from '~~/server/db'

// Emergency access recovery for whoever runs the server.
// Start once with TOISE_RESET_PASSWORD="email:new-password" to set that user's password,
// reactivate the account and make it administrator. Remove the variable afterwards.
export default defineNitroPlugin(async () => {
  const value = process.env.TOISE_RESET_PASSWORD
  if (!value) return
  const separator = value.indexOf(':')
  const email = value.slice(0, separator).trim().toLowerCase()
  const password = value.slice(separator + 1)
  if (separator < 1 || password.length < 8) {
    console.error('[toise] TOISE_RESET_PASSWORD ignoré : format attendu "email:mot-de-passe" (8 caractères minimum).')
    return
  }
  const db = useDb()
  const user = db.select({ id: schema.users.id }).from(schema.users).where(eq(schema.users.email, email)).get()
  if (!user) {
    console.error(`[toise] TOISE_RESET_PASSWORD ignoré : aucun compte avec l'adresse ${email}.`)
    return
  }
  db.update(schema.users)
    .set({ passwordHash: await hashPassword(password), active: true, role: 'admin' })
    .where(eq(schema.users.id, user.id)).run()
  console.warn(`[toise] Mot de passe réinitialisé pour ${email}. Retirez maintenant la variable TOISE_RESET_PASSWORD.`)
})
