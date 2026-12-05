import { lt } from 'drizzle-orm'
import { schema, useDb } from '~~/server/db'

// Background work of the monolith: reminders, and cleanup of expired OAuth data.
// Set TOISE_DISABLE_SCHEDULER=1 to turn it off (tests, or several instances on one database).
export default defineNitroPlugin((nitro) => {
  if (process.env.TOISE_DISABLE_SCHEDULER) return

  const run = async () => {
    try {
      // Reminders are only sent during the day, never at night.
      const hour = new Date().getHours()
      if (hour >= 8 && hour < 21) await generateNotifications()

      const db = useDb()
      const now = nowSeconds()
      db.delete(schema.oauthCodes).where(lt(schema.oauthCodes.expiresAt, now)).run()
      db.delete(schema.oauthTokens).where(lt(schema.oauthTokens.refreshExpiresAt, now)).run()
    }
    catch (e) {
      console.error('[toise] scheduler:', e)
    }
  }

  const first = setTimeout(run, 60_000)
  const timer = setInterval(run, 60 * 60 * 1000)
  nitro.hooks.hook('close', () => {
    clearTimeout(first)
    clearInterval(timer)
  })
})
