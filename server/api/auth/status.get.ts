import { countRows, schema } from '~~/server/db'

// Public: tells the login page whether the first-run setup is still needed.
export default defineEventHandler(() => ({ needsSetup: countRows(schema.users) === 0 }))
