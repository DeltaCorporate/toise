import { and, desc, eq, isNull } from 'drizzle-orm'
import { z } from 'zod'
import { countRows, schema, useDb } from '~~/server/db'
import { ActionError, defineAction } from './define'

const { notifications, pushSubscriptions, users } = schema

export const notificationActions = [
  defineAction({
    name: 'notifications_list',
    title: 'Mes rappels',
    description: 'Liste les rappels de l\'utilisateur connecté (étapes du parcours à faire ou à rattraper, rappels de vaccins), du plus récent au plus ancien, avec le nombre de rappels non lus.',
    access: 'read',
    input: z.object({
      unreadOnly: z.boolean().default(false).describe('Seulement les rappels non lus'),
      limit: z.number().int().min(1).max(200).default(50),
    }),
    handler: (actor, input) => {
      const mine = eq(notifications.userId, actor.id)
      const unread = and(mine, isNull(notifications.readAt))
      return {
        unread: countRows(notifications, unread),
        items: useDb().select().from(notifications).where(input.unreadOnly ? unread : mine)
          .orderBy(desc(notifications.createdAt), desc(notifications.id)).limit(input.limit).all(),
      }
    },
  }),
  defineAction({
    name: 'notifications_read',
    title: 'Marquer des rappels comme lus',
    description: 'Marque un rappel comme lu, ou tous les rappels si aucun identifiant n\'est donné.',
    access: 'read',
    input: z.object({ id: z.number().int().optional().describe('Identifiant du rappel ; absent pour tout marquer comme lu') }),
    handler: (actor, { id }) => {
      const where = and(eq(notifications.userId, actor.id), isNull(notifications.readAt), id ? eq(notifications.id, id) : undefined)
      const res = useDb().update(notifications).set({ readAt: new Date().toISOString() }).where(where).run()
      return { read: res.changes }
    },
  }),
  defineAction({
    name: 'notifications_check',
    title: 'Vérifier les rappels maintenant',
    description: 'Calcule dès maintenant les rappels à créer pour tous les enfants (normalement fait automatiquement chaque heure en journée). Ne crée jamais de doublon.',
    access: 'read',
    input: z.object({}),
    handler: () => generateNotifications(),
  }),
  defineAction({
    name: 'notifications_settings_get',
    title: 'Mes réglages de rappels',
    description: 'Retourne les préférences de rappels de l\'utilisateur connecté et le nombre d\'appareils qui reçoivent les notifications.',
    access: 'read',
    input: z.object({}),
    handler: (actor) => {
      const db = useDb()
      const user = db.select().from(users).where(eq(users.id, actor.id)).get()!
      return {
        ...prefsOf(user),
        devices: db.select({ id: pushSubscriptions.id, label: pushSubscriptions.label, createdAt: pushSubscriptions.createdAt })
          .from(pushSubscriptions).where(eq(pushSubscriptions.userId, actor.id)).all(),
      }
    },
  }),
  defineAction({
    name: 'notifications_settings_update',
    title: 'Modifier mes réglages de rappels',
    description: 'Active ou désactive les rappels du parcours (examens, vaccins, dépistages, dents) et les rappels de dates de rappel de vaccins, pour l\'utilisateur connecté.',
    access: 'read',
    input: z.object({
      pathway: z.boolean().optional().describe('Rappels des étapes du parcours'),
      boosters: z.boolean().optional().describe('Rappels des dates de rappel de vaccins saisies dans le carnet'),
    }),
    handler: (actor, input) => {
      const db = useDb()
      const user = db.select().from(users).where(eq(users.id, actor.id)).get()!
      const next = { ...prefsOf(user), ...Object.fromEntries(Object.entries(input).filter(([, v]) => v !== undefined)) }
      db.update(users).set({ notificationPrefs: next }).where(eq(users.id, actor.id)).run()
      return next
    },
  }),
  defineAction({
    name: 'push_public_key',
    title: 'Clé publique des notifications',
    description: 'Retourne la clé publique Web Push de l\'instance, dont un navigateur a besoin pour s\'abonner aux notifications.',
    access: 'read',
    input: z.object({}),
    handler: () => ({ publicKey: vapidKeys().publicKey }),
  }),
  defineAction({
    name: 'push_subscribe',
    title: 'Activer les notifications sur un appareil',
    description: 'Enregistre l\'abonnement Web Push d\'un navigateur pour l\'utilisateur connecté. Appelée par l\'application web depuis l\'appareil concerné.',
    access: 'read',
    input: z.object({
      endpoint: z.url().max(2000).refine(u => u.startsWith('https://'), 'L\'adresse d\'abonnement doit être en https'),
      keys: z.object({ p256dh: z.string().min(10).max(300), auth: z.string().min(10).max(100) }),
      label: z.string().trim().max(100).nullish().describe('Nom de l\'appareil, pour le reconnaître dans la liste'),
    }),
    handler: (actor, input) => {
      const db = useDb()
      // An endpoint belongs to one browser profile: it follows whoever is signed in there now.
      db.delete(pushSubscriptions).where(eq(pushSubscriptions.endpoint, input.endpoint)).run()
      const row = db.insert(pushSubscriptions)
        .values({ userId: actor.id, endpoint: input.endpoint, p256dh: input.keys.p256dh, auth: input.keys.auth, label: input.label ?? null })
        .returning({ id: pushSubscriptions.id, label: pushSubscriptions.label, createdAt: pushSubscriptions.createdAt }).get()
      return row
    },
  }),
  defineAction({
    name: 'push_unsubscribe',
    title: 'Désactiver les notifications sur un appareil',
    description: 'Supprime un abonnement aux notifications de l\'utilisateur connecté, par son identifiant ou son adresse d\'abonnement.',
    access: 'read',
    destructive: true,
    input: z.object({ id: z.number().int().optional(), endpoint: z.string().optional() }),
    handler: (actor, { id, endpoint }) => {
      if (!id && !endpoint) throw new ActionError(400, 'Indiquez l\'identifiant ou l\'adresse de l\'abonnement')
      const res = useDb().delete(pushSubscriptions).where(and(
        eq(pushSubscriptions.userId, actor.id),
        id ? eq(pushSubscriptions.id, id) : eq(pushSubscriptions.endpoint, endpoint!),
      )).run()
      if (!res.changes) throw new ActionError(404, 'Abonnement introuvable')
      return { ok: true }
    },
  }),
  defineAction({
    name: 'notifications_test',
    title: 'Envoyer une notification de test',
    description: 'Crée un rappel de test et l\'envoie aux appareils de l\'utilisateur connecté, pour vérifier que les notifications arrivent.',
    access: 'read',
    input: z.object({}),
    handler: async (actor) => {
      const title = 'Les notifications fonctionnent'
      const body = 'Vous recevrez ici les rappels du carnet de santé.'
      useDb().insert(notifications).values({ userId: actor.id, kind: 'test', key: `test:${Date.now()}`, title, body, url: '/notifications' }).run()
      return { devices: await pushToUser(actor.id, { title, body, url: '/notifications' }) }
    },
  }),
]
