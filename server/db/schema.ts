import { sql } from 'drizzle-orm'
import { integer, real, index, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core'

const id = () => integer('id').primaryKey({ autoIncrement: true })
const createdAt = () => text('created_at').notNull().default(sql`(datetime('now'))`)
const updatedAt = () => text('updated_at').notNull().default(sql`(datetime('now'))`)

export const users = sqliteTable('users', {
  id: id(),
  email: text('email').notNull().unique(),
  name: text('name').notNull(),
  passwordHash: text('password_hash').notNull(),
  role: text('role', { enum: ['admin', 'member', 'viewer'] }).notNull().default('member'),
  active: integer('active', { mode: 'boolean' }).notNull().default(true),
  /** Reminder preferences; null means the defaults (everything on). */
  notificationPrefs: text('notification_prefs', { mode: 'json' }).$type<{ pathway?: boolean, boosters?: boolean }>(),
  createdAt: createdAt(),
})

export const apiTokens = sqliteTable('api_tokens', {
  id: id(),
  userId: integer('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  name: text('name').notNull(),
  tokenHash: text('token_hash').notNull().unique(),
  prefix: text('prefix').notNull(),
  lastUsedAt: text('last_used_at'),
  createdAt: createdAt(),
})

// --- Notifications ---

/** A reminder shown to one user in the app (and pushed to their devices). */
export const notifications = sqliteTable('notifications', {
  id: id(),
  userId: integer('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  childId: integer('child_id'),
  /** pathway_due | pathway_late | booster | test */
  kind: text('kind').notNull(),
  /** Deduplication key: the same reminder is never created twice for a user. */
  key: text('key').notNull(),
  title: text('title').notNull(),
  body: text('body'),
  /** Path to open in the app. */
  url: text('url'),
  readAt: text('read_at'),
  createdAt: createdAt(),
}, t => [uniqueIndex('notifications_user_key').on(t.userId, t.key), index('notifications_user_created').on(t.userId, t.createdAt)])

/** A browser or device that accepted push notifications for a user (Web Push). */
export const pushSubscriptions = sqliteTable('push_subscriptions', {
  id: id(),
  userId: integer('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  endpoint: text('endpoint').notNull().unique(),
  p256dh: text('p256dh').notNull(),
  auth: text('auth').notNull(),
  label: text('label'),
  createdAt: createdAt(),
})

/** Instance-level values generated at runtime (Web Push keys). */
export const settings = sqliteTable('settings', {
  key: text('key').primaryKey(),
  value: text('value').notNull(),
})

// --- OAuth 2.1 authorization server, for MCP clients that sign in through the browser ---

/** An application registered through dynamic client registration (RFC 7591). */
export const oauthClients = sqliteTable('oauth_clients', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  redirectUris: text('redirect_uris', { mode: 'json' }).$type<string[]>().notNull(),
  /** Set only for confidential clients; public clients rely on PKCE alone. */
  secretHash: text('secret_hash'),
  createdAt: createdAt(),
})

/** Short-lived, single-use authorization code. */
export const oauthCodes = sqliteTable('oauth_codes', {
  codeHash: text('code_hash').primaryKey(),
  clientId: text('client_id').notNull().references(() => oauthClients.id, { onDelete: 'cascade' }),
  userId: integer('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  redirectUri: text('redirect_uri').notNull(),
  codeChallenge: text('code_challenge').notNull(),
  expiresAt: integer('expires_at').notNull(),
})

/** A grant: one access token and its refresh token, for one user and one application. */
export const oauthTokens = sqliteTable('oauth_tokens', {
  id: id(),
  clientId: text('client_id').notNull().references(() => oauthClients.id, { onDelete: 'cascade' }),
  userId: integer('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  accessHash: text('access_hash').notNull().unique(),
  refreshHash: text('refresh_hash').notNull().unique(),
  accessExpiresAt: integer('access_expires_at').notNull(),
  refreshExpiresAt: integer('refresh_expires_at').notNull(),
  lastUsedAt: text('last_used_at'),
  createdAt: createdAt(),
})

export const children = sqliteTable('children', {
  id: id(),
  firstName: text('first_name').notNull(),
  lastName: text('last_name'),
  birthDate: text('birth_date').notNull(),
  /** Expected date of birth, when the child was born before term: gives the corrected age. */
  dueDate: text('due_date'),
  sex: text('sex'),
  bloodType: text('blood_type'),
  /** allaitement | biberon | mixte */
  feedingMode: text('feeding_mode'),
  note: text('note'),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
})

// Columns shared by every health-record entry table.
const record = () => ({
  id: id(),
  childId: integer('child_id').notNull().references(() => children.id, { onDelete: 'cascade' }),
  note: text('note'),
  createdBy: integer('created_by').references(() => users.id, { onDelete: 'set null' }),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
})

export const measurements = sqliteTable('measurements', {
  ...record(),
  date: text('date').notNull(),
  weightKg: real('weight_kg'),
  heightCm: real('height_cm'),
  headCm: real('head_cm'),
})

export const vaccinations = sqliteTable('vaccinations', {
  ...record(),
  date: text('date').notNull(),
  vaccine: text('vaccine').notNull(),
  dose: text('dose'),
  lot: text('lot'),
  practitioner: text('practitioner'),
  nextDueDate: text('next_due_date'),
})

export const visits = sqliteTable('visits', {
  ...record(),
  date: text('date').notNull(),
  kind: text('kind'),
  practitioner: text('practitioner'),
  reason: text('reason'),
  diagnosis: text('diagnosis'),
})

export const illnesses = sqliteTable('illnesses', {
  ...record(),
  startDate: text('start_date').notNull(),
  name: text('name').notNull(),
  endDate: text('end_date'),
})

export const allergies = sqliteTable('allergies', {
  ...record(),
  allergen: text('allergen').notNull(),
  kind: text('kind'),
  severity: text('severity'),
  reaction: text('reaction'),
  notedDate: text('noted_date'),
})

export const treatments = sqliteTable('treatments', {
  ...record(),
  startDate: text('start_date').notNull(),
  name: text('name').notNull(),
  dosage: text('dosage'),
  endDate: text('end_date'),
  reason: text('reason'),
})

export const milestones = sqliteTable('milestones', {
  ...record(),
  date: text('date').notNull(),
  title: text('title').notNull(),
})

// A pathway step ticked for a child (see shared/pathway.ts). The step itself is reference data, not stored.
export const pathwayChecks = sqliteTable('pathway_checks', {
  id: id(),
  childId: integer('child_id').notNull().references(() => children.id, { onDelete: 'cascade' }),
  stepKey: text('step_key').notNull(),
  date: text('date'),
  note: text('note'),
  /** Health-record entry created together with this check, if any. */
  recordType: text('record_type'),
  recordId: integer('record_id'),
  createdBy: integer('created_by').references(() => users.id, { onDelete: 'set null' }),
  createdAt: createdAt(),
}, t => [uniqueIndex('pathway_checks_child_step').on(t.childId, t.stepKey)])

// High-frequency daily log of a baby: feeds, nappies, sleep and crying. One row per event.
export const dailyLogs = sqliteTable('daily_logs', {
  id: id(),
  childId: integer('child_id').notNull().references(() => children.id, { onDelete: 'cascade' }),
  /** Local date and time of the event, 'YYYY-MM-DDTHH:MM'. */
  at: text('at').notNull(),
  kind: text('kind', { enum: ['tetee', 'biberon', 'couche', 'sommeil', 'pleurs'] }).notNull(),
  /** Sleep: local end date and time; null while the child is still asleep. */
  endAt: text('end_at'),
  // Breastfeed (side, duration) and crying (duration)
  side: text('side'),
  durationMin: integer('duration_min'),
  // Bottle
  volumeMl: integer('volume_ml'),
  milk: text('milk'),
  // Nappy
  urine: integer('urine', { mode: 'boolean' }),
  stool: integer('stool', { mode: 'boolean' }),
  stoolAspect: text('stool_aspect'),
  note: text('note'),
  createdBy: integer('created_by').references(() => users.id, { onDelete: 'set null' }),
  createdAt: createdAt(),
}, t => [index('daily_logs_child_at').on(t.childId, t.at)])

/** People to reach about a child: parents, relatives, doctors, nursery, school. */
export const contacts = sqliteTable('contacts', {
  ...record(),
  name: text('name').notNull(),
  role: text('role').notNull(),
  phone: text('phone'),
  email: text('email'),
  address: text('address'),
})

/** A document attached to a child: prescription, report, test result. The file itself is on disk. */
export const attachments = sqliteTable('attachments', {
  id: id(),
  childId: integer('child_id').notNull().references(() => children.id, { onDelete: 'cascade' }),
  title: text('title').notNull(),
  /** ordonnance | compte_rendu | resultat | certificat | courrier | autre */
  category: text('category').notNull().default('autre'),
  /** Date of the document itself, not of the upload. */
  date: text('date'),
  note: text('note'),
  /** Name of the file as it was uploaded: shown and used for downloads, never as a path. */
  fileName: text('file_name').notNull(),
  mime: text('mime').notNull(),
  size: integer('size').notNull(),
  /** Random name of the file inside the attachments folder. */
  storageKey: text('storage_key').notNull().unique(),
  sha256: text('sha256').notNull(),
  createdBy: integer('created_by').references(() => users.id, { onDelete: 'set null' }),
  createdAt: createdAt(),
}, t => [index('attachments_child').on(t.childId)])

export const recordTables = { measurements, vaccinations, visits, illnesses, allergies, treatments, milestones, contacts } as const
