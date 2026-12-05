import { eq } from 'drizzle-orm'
import { schema, useDb } from '~~/server/db'

const WINDOW = 15 * 60 * 1000
// Per account: stops password guessing on one email. Per address: stops spraying many emails.
const MAX_PER_ACCOUNT = 8
const MAX_PER_IP = 40

// Verified when the email is unknown, so that the response time does not reveal which emails exist.
let decoyHash: Promise<string> | undefined

export default defineEventHandler(async (event) => {
  const { email, password } = (await readBody(event)) ?? {}
  if (typeof email !== 'string' || typeof password !== 'string')
    throw createError({ statusCode: 400, message: 'E-mail et mot de passe requis' })

  const normalized = email.trim().toLowerCase().slice(0, 320)
  const accountKey = `login:account:${normalized}`
  const ipKey = `login:ip:${clientIp(event)}`
  assertNotLimited(event, accountKey, MAX_PER_ACCOUNT, WINDOW)
  assertNotLimited(event, ipKey, MAX_PER_IP, WINDOW)

  const user = useDb().select().from(schema.users).where(eq(schema.users.email, normalized)).get()
  decoyHash ??= hashPassword('decoy-password-never-used')
  const valid = await verifyPassword(user?.passwordHash ?? await decoyHash, password)

  if (!user || !user.active || !valid) {
    recordHit(accountKey, WINDOW)
    recordHit(ipKey, WINDOW)
    throw createError({ statusCode: 401, message: 'E-mail ou mot de passe incorrect' })
  }

  clearHits(accountKey)
  await setUserSession(event, { user: { id: user.id, email: user.email, name: user.name, role: user.role } })
  return { ok: true }
})
