import { mkdirSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import Database from 'better-sqlite3'
import { count } from 'drizzle-orm'
import type { SQL } from 'drizzle-orm'
import type { SQLiteTable } from 'drizzle-orm/sqlite-core'
import { drizzle } from 'drizzle-orm/better-sqlite3'
import type { BetterSQLite3Database } from 'drizzle-orm/better-sqlite3'
import { migrate } from 'drizzle-orm/better-sqlite3/migrator'
import * as schema from './schema'

let db: BetterSQLite3Database<typeof schema> | undefined

export function useDb() {
  if (!db) {
    const file = resolve(process.env.DATABASE_PATH || 'data/toise.db')
    mkdirSync(dirname(file), { recursive: true })
    const sqlite = new Database(file)
    sqlite.pragma('journal_mode = WAL')
    sqlite.pragma('foreign_keys = ON')
    db = drizzle(sqlite, { schema })
    migrate(db, { migrationsFolder: resolve(process.env.MIGRATIONS_PATH || 'server/db/migrations') })
  }
  return db
}

export { schema }

/** Row count as a plain number (drizzle's $count is lazy and not usable synchronously). */
export function countRows(table: SQLiteTable, where?: SQL) {
  return useDb().select({ n: count() }).from(table).where(where).get()!.n
}
