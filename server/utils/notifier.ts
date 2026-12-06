import { and, eq, gte, inArray, lte } from 'drizzle-orm'
import { generateVAPIDKeys, sendNotification } from 'web-push'
import { PATHWAY_STEPS, ageInMonths, appliesTo, dateAtAge, levelFor, stepState } from '~~/shared/pathway'
import { formatDate } from '~~/shared/resources'
import { schema, useDb } from '~~/server/db'
import { pathwayProgress } from './pathway-links'

// Reminders: what is created, for whom, and how it reaches their devices.
//
// A reminder is created once per user (deduplicated by key) when:
// - a step of the pathway becomes due for a child (its age window opens);
// - a step that can still be caught up has just passed its window;
// - a vaccine booster date entered by hand is one week away, then on the day.
// Developmental landmarks never trigger reminders: they are not appointments.

const { children, notifications, pushSubscriptions, settings, users } = schema

export const DEFAULT_PREFS = { pathway: true, boosters: true }
export type NotificationPrefs = typeof DEFAULT_PREFS

export function prefsOf(user: { notificationPrefs: Partial<NotificationPrefs> | null }): NotificationPrefs {
  return { ...DEFAULT_PREFS, ...(user.notificationPrefs ?? {}) }
}

interface Draft { childId: number, kind: string, key: string, title: string, body: string, url: string }

const isoDay = (d: Date) => {
  const p = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
}
const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n, 12)

/** A step became late less than this many days ago: older ones are history, not news. */
const RECENTLY_LATE_DAYS = 30

/** Reminders that should exist today for one child, whoever the recipient. */
export function remindersFor(child: typeof children.$inferSelect, doneKeys: Set<string>, boosters: (typeof schema.recordTables.vaccinations.$inferSelect)[], now: Date) {
  const pathway: Draft[] = []
  const booster: Draft[] = []
  const age = ageInMonths(child.birthDate, now)
  const today = isoDay(now)
  const url = `/children/${child.id}?tab=pathway`

  for (const step of PATHWAY_STEPS) {
    if (step.kind !== 'action' || !appliesTo(step, child.birthDate) || doneKeys.has(step.key)) continue
    // Steps that only concern some children are shown in the pathway but never pushed.
    if (step.level === 'cible') continue
    const state = stepState(step, age, false, now)
    const mandatory = levelFor(step, child.birthDate) === 'obligatoire'
    if (state === 'due') {
      pathway.push({
        childId: child.id,
        kind: 'pathway_due',
        key: `pathway:${child.id}:${step.key}:due`,
        title: `${child.firstName} : ${step.title}`,
        body: `${mandatory ? 'Étape obligatoire' : 'Étape recommandée'}, à faire avant le ${formatDate(dateAtAge(child.birthDate, step.to))}.`,
        url,
      })
    }
    else if (state === 'late' && dateAtAge(child.birthDate, step.to) >= isoDay(addDays(now, -RECENTLY_LATE_DAYS))) {
      pathway.push({
        childId: child.id,
        kind: 'pathway_late',
        key: `pathway:${child.id}:${step.key}:late`,
        title: `${child.firstName} : ${step.title}, à rattraper`,
        body: 'La période prévue est passée, mais cette étape peut encore être faite. Parlez-en au médecin.',
        url,
      })
    }
  }

  for (const v of boosters) {
    if (!v.nextDueDate) continue
    const base = { childId: child.id, kind: 'booster', url: `/children/${child.id}?tab=vaccinations` }
    if (v.nextDueDate === today)
      booster.push({ ...base, key: `booster:${v.id}:${v.nextDueDate}:0`, title: `${child.firstName} : rappel ${v.vaccine} aujourd'hui`, body: 'Date de rappel notée dans le carnet.' })
    else if (v.nextDueDate > today && v.nextDueDate <= isoDay(addDays(now, 7)))
      booster.push({ ...base, key: `booster:${v.id}:${v.nextDueDate}:7`, title: `${child.firstName} : rappel ${v.vaccine} le ${formatDate(v.nextDueDate)}`, body: 'Pensez à prendre rendez-vous.' })
  }
  return { pathway, booster }
}

/**
 * Creates the missing reminders for every active user, then pushes what is new.
 * Safe to run as often as wanted: existing reminders are never duplicated.
 */
export async function generateNotifications(now: Date = new Date()) {
  const db = useDb()
  const recipients = db.select().from(users).where(eq(users.active, true)).all()
  if (!recipients.length) return { created: 0, pushed: 0 }

  const today = isoDay(now)
  const drafts: { draft: Draft, type: 'pathway' | 'boosters' }[] = []
  for (const child of db.select().from(children).all()) {
    // Done means ticked, or already present in the health record.
    const progress = pathwayProgress(child)
    const done = new Set([...progress.checks.keys(), ...progress.links.keys()])
    const v = schema.recordTables.vaccinations
    const boosters = db.select().from(v)
      .where(and(eq(v.childId, child.id), gte(v.nextDueDate, today), lte(v.nextDueDate, isoDay(addDays(now, 7))))).all()
    const r = remindersFor(child, done, boosters, now)
    drafts.push(...r.pathway.map(draft => ({ draft, type: 'pathway' as const })), ...r.booster.map(draft => ({ draft, type: 'boosters' as const })))
  }

  let created = 0
  let pushed = 0
  for (const user of recipients) {
    const prefs = prefsOf(user)
    const wanted = drafts.filter(d => prefs[d.type]).map(d => d.draft)
    if (!wanted.length) continue
    const existing = new Set(db.select({ k: notifications.key }).from(notifications)
      .where(and(eq(notifications.userId, user.id), inArray(notifications.key, wanted.map(d => d.key)))).all().map(r => r.k))
    const fresh = wanted.filter(d => !existing.has(d.key))
    if (!fresh.length) continue
    db.insert(notifications).values(fresh.map(d => ({ userId: user.id, ...d }))).onConflictDoNothing().run()
    created += fresh.length

    // One push per child and per run: several new reminders are grouped.
    const byChild = new Map<number, Draft[]>()
    for (const d of fresh) byChild.set(d.childId, [...(byChild.get(d.childId) ?? []), d])
    for (const group of byChild.values()) {
      const first = group[0]!
      const payload = group.length === 1
        ? { title: first.title, body: first.body, url: first.url }
        : { title: `${first.title.split(' : ')[0]} : ${group.length} rappels`, body: group.map(d => d.title.split(' : ').slice(1).join(' : ')).slice(0, 4).join(' · '), url: first.url }
      pushed += await pushToUser(user.id, payload)
    }
  }
  return { created, pushed }
}

// --- Web Push ---

let vapid: { publicKey: string, privateKey: string } | undefined

/** The instance's Web Push key pair, generated on first use and kept in the database. */
export function vapidKeys() {
  if (vapid) return vapid
  const db = useDb()
  const row = db.select().from(settings).where(eq(settings.key, 'vapid')).get()
  if (row) vapid = JSON.parse(row.value)
  else {
    vapid = generateVAPIDKeys()
    db.insert(settings).values({ key: 'vapid', value: JSON.stringify(vapid) }).onConflictDoNothing().run()
    vapid = JSON.parse(db.select().from(settings).where(eq(settings.key, 'vapid')).get()!.value)
  }
  return vapid!
}

/** Sends a push to every device of a user. Returns how many were accepted by the push services. */
export async function pushToUser(userId: number, payload: { title: string, body?: string | null, url?: string | null }) {
  const db = useDb()
  const subs = db.select().from(pushSubscriptions).where(eq(pushSubscriptions.userId, userId)).all()
  if (!subs.length) return 0
  const keys = vapidKeys()
  const subject = process.env.APP_URL?.startsWith('https://') ? process.env.APP_URL : 'https://github.com/DeltaCorporate/toise'
  let sent = 0
  await Promise.all(subs.map(async (s) => {
    try {
      await sendNotification(
        { endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
        JSON.stringify(payload),
        { vapidDetails: { subject, publicKey: keys.publicKey, privateKey: keys.privateKey }, TTL: 24 * 3600, timeout: 10_000 },
      )
      sent++
    }
    catch (e: any) {
      // The device unsubscribed or the subscription expired: forget it.
      if (e?.statusCode === 404 || e?.statusCode === 410)
        db.delete(pushSubscriptions).where(eq(pushSubscriptions.id, s.id)).run()
      else console.warn('[toise] push failed:', e?.statusCode ?? e?.message)
    }
  }))
  return sent
}
