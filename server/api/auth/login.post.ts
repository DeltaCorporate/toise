import { eq } from 'drizzle-orm'
import { schema, useDb } from '~~/server/db'

export default defineEventHandler(async (event) => {
  const { email, password } = (await readBody(event)) ?? {}
  if (typeof email !== 'string' || typeof password !== 'string')
    throw createError({ statusCode: 400, message: 'E-mail et mot de passe requis' })
  const user = useDb().select().from(schema.users).where(eq(schema.users.email, email.trim().toLowerCase())).get()
  if (!user || !user.active || !await verifyPassword(user.passwordHash, password))
    throw createError({ statusCode: 401, message: 'E-mail ou mot de passe incorrect' })
  await setUserSession(event, { user: { id: user.id, email: user.email, name: user.name, role: user.role } })
  return { ok: true }
})
