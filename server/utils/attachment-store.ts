import { createHash, randomBytes } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'

// Files live next to the database, under random names: nothing a user types ever becomes a path.
// The folder is part of the data to back up, like the database file.

export function attachmentsDir() {
  const dir = resolve(process.env.ATTACHMENTS_PATH || join(dirname(resolve(process.env.DATABASE_PATH || 'data/toise.db')), 'attachments'))
  mkdirSync(dir, { recursive: true })
  return dir
}

const KEY = /^[a-f0-9]{32}$/

function pathOf(key: string) {
  if (!KEY.test(key)) throw new Error('Invalid storage key')
  return join(attachmentsDir(), key)
}

export function storeFile(bytes: Buffer) {
  const storageKey = randomBytes(16).toString('hex')
  writeFileSync(pathOf(storageKey), bytes, { mode: 0o600 })
  return { storageKey, sha256: createHash('sha256').update(bytes).digest('hex') }
}

export function readStoredFile(key: string): Buffer | null {
  const file = pathOf(key)
  return existsSync(file) ? readFileSync(file) : null
}

export function removeStoredFile(key: string) {
  rmSync(pathOf(key), { force: true })
}
