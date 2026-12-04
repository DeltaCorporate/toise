import { useDb } from '~~/server/db'

// Open the database and apply pending migrations at startup.
export default defineNitroPlugin(() => {
  useDb()
})
