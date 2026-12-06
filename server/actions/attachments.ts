import { desc, eq } from 'drizzle-orm'
import { z } from 'zod'
import { ATTACHMENT_CATEGORIES, ATTACHMENT_MAX_BYTES, ATTACHMENT_TYPES, sniffMime } from '~~/shared/attachments'
import { schema, useDb } from '~~/server/db'
import { readStoredFile, removeStoredFile, storeFile } from '~~/server/utils/attachment-store'
import { ActionError, defineAction } from './define'
import { getChild } from './health'

const { attachments } = schema

const childId = z.number().int().describe('Identifiant de l\'enfant (voir children_list)')
const attachmentId = z.number().int().describe('Identifiant du document (voir attachments_list)')
const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Date attendue au format AAAA-MM-JJ')
const category = z.enum(ATTACHMENT_CATEGORIES.map(c => c.value) as [string, ...string[]])
  .describe(`Type de document (${ATTACHMENT_CATEGORIES.map(c => `${c.value} = ${c.label}`).join(', ')})`)
const title = z.string().trim().min(1).max(200).describe('Titre du document, par exemple « Ordonnance du pédiatre »')
const note = z.string().trim().max(5000)
const types = Object.values(ATTACHMENT_TYPES).join(', ')

type Row = typeof attachments.$inferSelect

/** What clients see: never the name of the file on disk. */
function present({ storageKey: _key, ...row }: Row) {
  return { ...row, url: `/api/attachments/${row.id}` }
}

function getRow(id: number) {
  const row = useDb().select().from(attachments).where(eq(attachments.id, id)).get()
  if (!row) throw new ActionError(404, 'Document introuvable')
  return row
}

/** The stored file of an attachment, for the download route. */
export function attachmentFile(id: number) {
  const row = getRow(id)
  const bytes = readStoredFile(row.storageKey)
  if (!bytes) throw new ActionError(404, 'Le fichier de ce document est introuvable sur le serveur')
  return { row, bytes }
}

export const attachmentActions = [
  defineAction({
    name: 'attachments_list',
    title: 'Documents : lister',
    description: 'Liste les documents joints au carnet d\'un enfant (ordonnances, comptes rendus, résultats, certificats), du plus récent au plus ancien, sans leur contenu.',
    access: 'read',
    input: z.object({ childId }),
    handler: (_actor, input) => {
      getChild(input.childId)
      return useDb().select().from(attachments).where(eq(attachments.childId, input.childId))
        .orderBy(desc(attachments.date), desc(attachments.id)).all().map(present)
    },
  }),
  defineAction({
    name: 'attachments_get',
    title: 'Documents : lire',
    description: 'Retourne un document joint. Avec includeContent, son contenu est renvoyé encodé en base64 ; sinon seules ses informations le sont.',
    access: 'read',
    input: z.object({ id: attachmentId, includeContent: z.boolean().default(false).describe('Renvoyer aussi le contenu du fichier, en base64') }),
    handler: (_actor, input) => {
      if (!input.includeContent) return present(getRow(input.id))
      const { row, bytes } = attachmentFile(input.id)
      return { ...present(row), contentBase64: bytes.toString('base64') }
    },
  }),
  defineAction({
    name: 'attachments_create',
    title: 'Documents : ajouter',
    description: `Joint un document au carnet d'un enfant. Le fichier est transmis encodé en base64. Types acceptés : ${types}. Taille maximale : ${ATTACHMENT_MAX_BYTES / 1024 / 1024} Mo.`,
    access: 'write',
    input: z.object({
      childId,
      title,
      category: category.default('autre'),
      date: isoDate.nullish().describe('Date du document'),
      note: note.nullish(),
      fileName: z.string().trim().min(1).max(200).describe('Nom du fichier, avec son extension'),
      contentBase64: z.string().min(16).max(Math.ceil(ATTACHMENT_MAX_BYTES / 3) * 4 + 4).describe('Contenu du fichier, encodé en base64'),
    }),
    handler: (actor, input) => {
      getChild(input.childId)
      if (!/^[A-Za-z0-9+/]*={0,2}$/.test(input.contentBase64)) throw new ActionError(400, 'Le contenu du fichier n\'est pas du base64 valide')
      const bytes = Buffer.from(input.contentBase64, 'base64')
      if (bytes.length > ATTACHMENT_MAX_BYTES) throw new ActionError(413, `Fichier trop volumineux : ${ATTACHMENT_MAX_BYTES / 1024 / 1024} Mo au maximum`)
      const mime = sniffMime(bytes)
      if (!mime) throw new ActionError(415, `Type de fichier non accepté. Types acceptés : ${types}.`)
      const stored = storeFile(bytes)
      try {
        const row = useDb().insert(attachments).values({
          childId: input.childId,
          title: input.title,
          category: input.category,
          date: input.date ?? null,
          note: input.note ?? null,
          // Keep only the last path segment, without control characters.
          fileName: input.fileName.split(/[\\/]/).pop()!.replace(/[\u0000-\u001F\u007F]/g, '').slice(0, 200) || 'document',
          mime,
          size: bytes.length,
          ...stored,
          createdBy: actor.id,
        }).returning().get()
        return present(row)
      }
      catch (e) {
        removeStoredFile(stored.storageKey)
        throw e
      }
    },
  }),
  defineAction({
    name: 'attachments_update',
    title: 'Documents : modifier',
    description: 'Modifie le titre, le type, la date ou les notes d\'un document. Le fichier lui-même ne change pas.',
    access: 'write',
    input: z.object({ id: attachmentId, title: title.optional(), category: category.optional(), date: isoDate.nullish(), note: note.nullish() }),
    handler: (_actor, { id, ...patch }) => {
      getRow(id)
      return present(useDb().update(attachments).set(patch).where(eq(attachments.id, id)).returning().get())
    },
  }),
  defineAction({
    name: 'attachments_delete',
    title: 'Documents : supprimer',
    description: 'Supprime définitivement un document joint et son fichier.',
    access: 'write',
    destructive: true,
    input: z.object({ id: attachmentId }),
    handler: (_actor, { id }) => {
      const row = getRow(id)
      useDb().delete(attachments).where(eq(attachments.id, id)).run()
      removeStoredFile(row.storageKey)
      return { ok: true }
    },
  }),
]
