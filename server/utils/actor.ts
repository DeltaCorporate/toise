import { createHash, randomBytes } from 'node:crypto'
import { eq } from 'drizzle-orm'
import type { H3Event } from 'h3'
import { schema, useDb } from '~~/server/db'

export type Role = 'admin' | 'member' | 'viewer'

/** The authenticated user an action runs as, whatever the entry point (web session or API token). */
export interface Actor {
  id: number
  email: string
  name: string
  role: Role
  /** session: web app · token: personal API token · oauth: application authorized through OAuth */
  via: 'session' | 'token' | 'oauth'
}

export const TOKEN_PREFIX = 'ssk_'

export function hashToken(token: string) {
  return createHash('sha256').update(token).digest('hex')
}

export function generateToken() {
  const token = TOKEN_PREFIX + randomBytes(32).toString('base64url')
  return { token, hash: hashToken(token), prefix: token.slice(0, 10) }
}

function toActor(u: typeof schema.users.$inferSelect, via: Actor['via']): Actor {
  return { id: u.id, email: u.email, name: u.name, role: u.role, via }
}

export function actorFromBearer(event: H3Event): Actor | null {
  const header = getRequestHeader(event, 'authorization') || ''
  const match = /^Bearer\s+(\S+)$/i.exec(header)
  if (!match) return null
  if (match[1]!.startsWith(OAUTH_TOKEN_PREFIX)) return actorFromOAuthToken(match[1]!)
  if (!match[1]!.startsWith(TOKEN_PREFIX)) return null
  const db = useDb()
  const row = db.select().from(schema.apiTokens)
    .innerJoin(schema.users, eq(schema.users.id, schema.apiTokens.userId))
    .where(eq(schema.apiTokens.tokenHash, hashToken(match[1]!)))
    .get()
  if (!row || !row.users.active) return null
  db.update(schema.apiTokens)
    .set({ lastUsedAt: new Date().toISOString() })
    .where(eq(schema.apiTokens.id, row.api_tokens.id))
    .run()
  return toActor(row.users, 'token')
}

/** Access token issued through the OAuth flow (see server/utils/oauth.ts). */
function actorFromOAuthToken(token: string): Actor | null {
  const db = useDb()
  const row = db.select().from(schema.oauthTokens)
    .innerJoin(schema.users, eq(schema.users.id, schema.oauthTokens.userId))
    .where(eq(schema.oauthTokens.accessHash, hashToken(token)))
    .get()
  if (!row || !row.users.active || row.oauth_tokens.accessExpiresAt < Math.floor(Date.now() / 1000)) return null
  db.update(schema.oauthTokens)
    .set({ lastUsedAt: new Date().toISOString() })
    .where(eq(schema.oauthTokens.id, row.oauth_tokens.id))
    .run()
  return toActor(row.users, 'oauth')
}

export async function actorFromSession(event: H3Event): Promise<Actor | null> {
  const session = await getUserSession(event)
  if (!session.user) return null
  // Re-read the user so role changes and deactivation apply immediately.
  const user = useDb().select().from(schema.users).where(eq(schema.users.id, session.user.id)).get()
  if (!user || !user.active) {
    await clearUserSession(event)
    return null
  }
  return toActor(user, 'session')
}

export async function resolveActor(event: H3Event): Promise<Actor | null> {
  return actorFromBearer(event) ?? await actorFromSession(event)
}
