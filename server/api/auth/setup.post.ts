import { z } from 'zod'
import { countRows, schema, useDb } from '~~/server/db'

const body = z.object({
  email: z.string().trim().toLowerCase().pipe(z.email()),
  name: z.string().trim().min(1).max(100),
  password: z.string().min(8).max(200),
})

// First-run only: creates the initial administrator. Refused as soon as one user exists.
export default defineEventHandler(async (event) => {
  const key = `setup:${clientIp(event)}`
  assertNotLimited(event, key, 20, 15 * 60 * 1000)
  recordHit(key, 15 * 60 * 1000)
  const db = useDb()
  if (countRows(schema.users) > 0)
    throw createError({ statusCode: 403, message: 'L\'installation est déjà faite' })
  const parsed = body.safeParse(await readBody(event))
  if (!parsed.success)
    throw createError({ statusCode: 400, message: 'E-mail valide, nom et mot de passe de 8 caractères minimum requis' })
  const { email, name, password } = parsed.data
  const user = db.insert(schema.users)
    .values({ email, name, role: 'admin', passwordHash: await hashPassword(password) })
    .returning().get()
  await setUserSession(event, { user: { id: user.id, email: user.email, name: user.name, role: user.role } })
  return { ok: true }
})
