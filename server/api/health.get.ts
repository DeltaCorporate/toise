import { sql } from 'drizzle-orm'
import { useDb } from '~~/server/db'

// Liveness probe for containers and reverse proxies: the server answers and the database is readable.
export default defineEventHandler(() => {
  useDb().run(sql`select 1`)
  return { status: 'ok' }
})
