import { and, eq, ne } from 'drizzle-orm'
import { z } from 'zod'
import { countRows, schema, useDb } from '~~/server/db'
import { ActionError, defineAction } from './define'

const { users, apiTokens, oauthTokens, oauthClients } = schema

const publicUser = {
  id: users.id,
  email: users.email,
  name: users.name,
  role: users.role,
  active: users.active,
  createdAt: users.createdAt,
}

const email = z.string().trim().toLowerCase().pipe(z.email('Adresse e-mail invalide'))
const password = z.string().min(8, 'Le mot de passe doit contenir au moins 8 caractères').max(200)
const role = z.enum(['admin', 'member', 'viewer'])
const name = z.string().trim().min(1).max(100)

function activeAdminCount(exceptId?: number) {
  const where = and(eq(users.role, 'admin'), eq(users.active, true), exceptId ? ne(users.id, exceptId) : undefined)
  return countRows(users, where)
}

export const accountActions = [
  defineAction({
    name: 'me_get',
    title: 'Mon profil',
    description: 'Retourne l\'utilisateur connecté (identité et rôle).',
    access: 'read',
    input: z.object({}),
    handler: actor => actor,
  }),
  defineAction({
    name: 'account_change_password',
    title: 'Changer mon mot de passe',
    description: 'Change le mot de passe de l\'utilisateur connecté.',
    access: 'read',
    input: z.object({ currentPassword: z.string(), newPassword: password }),
    handler: async (actor, input) => {
      const db = useDb()
      const user = db.select().from(users).where(eq(users.id, actor.id)).get()!
      if (!await verifyPassword(user.passwordHash, input.currentPassword))
        throw new ActionError(400, 'Mot de passe actuel incorrect')
      db.update(users).set({ passwordHash: await hashPassword(input.newPassword) }).where(eq(users.id, actor.id)).run()
      return { ok: true }
    },
  }),

  // --- User management (admin) ---
  defineAction({
    name: 'users_list',
    title: 'Lister les utilisateurs',
    description: 'Liste tous les comptes utilisateurs. Réservé aux administrateurs.',
    access: 'admin',
    input: z.object({}),
    handler: () => useDb().select(publicUser).from(users).orderBy(users.name).all(),
  }),
  defineAction({
    name: 'users_create',
    title: 'Créer un utilisateur',
    description: 'Crée un compte utilisateur. Rôles : admin (tout), member (lecture et écriture du carnet), viewer (lecture seule).',
    access: 'admin',
    input: z.object({ email, name, password, role: role.default('member') }),
    handler: async (_actor, input) => {
      const db = useDb()
      if (db.select({ id: users.id }).from(users).where(eq(users.email, input.email)).get())
        throw new ActionError(409, 'Un utilisateur existe déjà avec cette adresse e-mail')
      return db.insert(users)
        .values({ email: input.email, name: input.name, role: input.role, passwordHash: await hashPassword(input.password) })
        .returning(publicUser).get()
    },
  }),
  defineAction({
    name: 'users_update',
    title: 'Modifier un utilisateur',
    description: 'Modifie un compte : nom, e-mail, rôle, activation, ou nouveau mot de passe.',
    access: 'admin',
    input: z.object({
      id: z.number().int(),
      email: email.optional(),
      name: name.optional(),
      role: role.optional(),
      active: z.boolean().optional(),
      password: password.optional(),
    }),
    handler: async (actor, { id, password, ...rest }) => {
      const db = useDb()
      const user = db.select().from(users).where(eq(users.id, id)).get()
      if (!user) throw new ActionError(404, 'Utilisateur introuvable')
      const losesAdmin = user.role === 'admin' && user.active
        && ((rest.role && rest.role !== 'admin') || rest.active === false)
      if (losesAdmin && id === actor.id)
        throw new ActionError(400, 'Vous ne pouvez pas retirer vos propres droits administrateur')
      if (losesAdmin && activeAdminCount(id) === 0)
        throw new ActionError(400, 'Il doit rester au moins un administrateur actif')
      if (rest.email && rest.email !== user.email
        && db.select({ id: users.id }).from(users).where(eq(users.email, rest.email)).get())
        throw new ActionError(409, 'Un utilisateur existe déjà avec cette adresse e-mail')
      const patch: Partial<typeof users.$inferInsert> = { ...rest }
      if (password) patch.passwordHash = await hashPassword(password)
      if (Object.keys(patch).length) db.update(users).set(patch).where(eq(users.id, id)).run()
      return db.select(publicUser).from(users).where(eq(users.id, id)).get()
    },
  }),
  defineAction({
    name: 'users_delete',
    title: 'Supprimer un utilisateur',
    description: 'Supprime définitivement un compte utilisateur et ses tokens. Les données du carnet sont conservées.',
    access: 'admin',
    destructive: true,
    input: z.object({ id: z.number().int() }),
    handler: (actor, { id }) => {
      if (id === actor.id) throw new ActionError(400, 'Vous ne pouvez pas supprimer votre propre compte')
      const res = useDb().delete(users).where(eq(users.id, id)).run()
      if (!res.changes) throw new ActionError(404, 'Utilisateur introuvable')
      return { ok: true }
    },
  }),

  // --- Personal API tokens (used by MCP clients) ---
  defineAction({
    name: 'tokens_list',
    title: 'Lister mes tokens',
    description: 'Liste les tokens API de l\'utilisateur connecté (sans leur valeur).',
    access: 'read',
    input: z.object({}),
    handler: actor => useDb()
      .select({ id: apiTokens.id, name: apiTokens.name, prefix: apiTokens.prefix, lastUsedAt: apiTokens.lastUsedAt, createdAt: apiTokens.createdAt })
      .from(apiTokens).where(eq(apiTokens.userId, actor.id)).orderBy(apiTokens.createdAt).all(),
  }),
  defineAction({
    name: 'tokens_create',
    title: 'Créer un token',
    description: 'Crée un token API personnel pour connecter un client MCP. La valeur n\'est retournée qu\'une seule fois.',
    access: 'read',
    input: z.object({ name }),
    handler: (actor, input) => {
      // An application connected through OAuth must not mint a credential that outlives its own access.
      if (actor.via === 'oauth') throw new ActionError(403, 'Un token personnel se crée depuis l\'application web, dans Réglages')
      const { token, hash, prefix } = generateToken()
      const row = useDb().insert(apiTokens)
        .values({ userId: actor.id, name: input.name, tokenHash: hash, prefix })
        .returning({ id: apiTokens.id, name: apiTokens.name, prefix: apiTokens.prefix, createdAt: apiTokens.createdAt }).get()
      return { ...row, token }
    },
  }),
  defineAction({
    name: 'tokens_revoke',
    title: 'Révoquer un token',
    description: 'Révoque un des tokens API de l\'utilisateur connecté.',
    access: 'read',
    destructive: true,
    input: z.object({ id: z.number().int() }),
    handler: (actor, { id }) => {
      const res = useDb().delete(apiTokens).where(and(eq(apiTokens.id, id), eq(apiTokens.userId, actor.id))).run()
      if (!res.changes) throw new ActionError(404, 'Token introuvable')
      return { ok: true }
    },
  }),

  // --- Applications connected through OAuth ---
  defineAction({
    name: 'connections_list',
    title: 'Lister mes applications connectées',
    description: 'Liste les applications (ChatGPT, Claude, etc.) que l\'utilisateur connecté a autorisées à accéder au carnet via OAuth.',
    access: 'read',
    input: z.object({}),
    handler: actor => useDb()
      .select({ id: oauthTokens.id, application: oauthClients.name, connectedAt: oauthTokens.createdAt, lastUsedAt: oauthTokens.lastUsedAt })
      .from(oauthTokens).innerJoin(oauthClients, eq(oauthClients.id, oauthTokens.clientId))
      .where(eq(oauthTokens.userId, actor.id)).orderBy(oauthTokens.createdAt).all(),
  }),
  defineAction({
    name: 'connections_revoke',
    title: 'Déconnecter une application',
    description: 'Retire l\'accès d\'une application connectée via OAuth. Elle devra redemander l\'autorisation.',
    access: 'read',
    destructive: true,
    input: z.object({ id: z.number().int() }),
    handler: (actor, { id }) => {
      const res = useDb().delete(oauthTokens).where(and(eq(oauthTokens.id, id), eq(oauthTokens.userId, actor.id))).run()
      if (!res.changes) throw new ActionError(404, 'Connexion introuvable')
      return { ok: true }
    },
  }),
]
