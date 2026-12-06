import { and, asc, desc, eq, gte, sql } from 'drizzle-orm'
import { z } from 'zod'
import { GROWTH_SOURCE, growthPosition, monthsBetween } from '~~/shared/growth'
import { CHILD_FIELDS, RESOURCES, bmi, recordTitle } from '~~/shared/resources'
import type { FieldDef, ResourceDef } from '~~/shared/resources'
import { countRows, schema, useDb } from '~~/server/db'
import { removeStoredFile } from '~~/server/utils/attachment-store'
import { ActionError, defineAction } from './define'

const { children, recordTables } = schema

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Date attendue au format AAAA-MM-JJ')
const childId = z.number().int().describe('Identifiant de l\'enfant (voir children_list)')
const now = sql`(datetime('now'))`

function fieldSchema(f: FieldDef): z.ZodType {
  let s: z.ZodType
  if (f.type === 'date') s = isoDate
  else if (f.type === 'number') s = z.number().positive()
  else if (f.type === 'select') s = z.enum(f.options!.map(o => o.value) as [string, ...string[]])
  else if (f.type === 'email') s = z.string().trim().max(300).email('Adresse e-mail invalide')
  else if (f.type === 'tel') s = z.string().trim().min(3).max(30).regex(/^[+\d][\d\s().-]*$/, 'Numéro de téléphone invalide')
  else s = z.string().trim().min(1).max(f.type === 'textarea' ? 5000 : 300)
  const hint = f.type === 'select' ? ` (${f.options!.map(o => `${o.value} = ${o.label}`).join(', ')})` : ''
  return s.describe(`${f.label}${f.unit ? ` en ${f.unit}` : ''}${hint}`)
}

/** Create shape: required fields mandatory, others optional. Update shape: everything optional, null clears. */
function shapes(fields: FieldDef[]) {
  const create: Record<string, z.ZodType> = {}
  const update: Record<string, z.ZodType> = {}
  for (const f of fields) {
    const s = fieldSchema(f)
    create[f.name] = f.required ? s : s.nullish()
    update[f.name] = f.required ? s.optional() : s.nullish()
  }
  return { create, update }
}

export function getChild(id: number) {
  const child = useDb().select().from(children).where(eq(children.id, id)).get()
  if (!child) throw new ActionError(404, 'Enfant introuvable')
  return child
}

const childShapes = shapes(CHILD_FIELDS)

const childActions = [
  defineAction({
    name: 'children_list',
    title: 'Lister les enfants',
    description: 'Liste les enfants du carnet de santé, avec leur dernière mesure de croissance.',
    access: 'read',
    input: z.object({}),
    handler: () => {
      const db = useDb()
      const m = recordTables.measurements
      return db.select().from(children).orderBy(asc(children.birthDate)).all().map(child => ({
        ...child,
        lastMeasurement: db.select().from(m).where(eq(m.childId, child.id)).orderBy(desc(m.date), desc(m.id)).get() ?? null,
      }))
    },
  }),
  defineAction({
    name: 'children_get',
    title: 'Fiche d\'un enfant',
    description: 'Retourne la fiche d\'un enfant : identité, dernière mesure, allergies, traitements en cours, prochains rappels de vaccins et nombre d\'entrées par rubrique.',
    access: 'read',
    input: z.object({ id: childId }),
    handler: (_actor, { id }) => {
      const db = useDb()
      const child = getChild(id)
      const today = new Date().toISOString().slice(0, 10)
      const { measurements: m, vaccinations: v, allergies: a, treatments: t } = recordTables
      const counts: Record<string, number> = {}
      for (const r of RESOURCES) {
        const table = recordTables[r.key as keyof typeof recordTables]
        counts[r.key] = countRows(table, eq(table.childId, id))
      }
      counts.attachments = countRows(schema.attachments, eq(schema.attachments.childId, id))
      return {
        ...child,
        counts,
        lastMeasurement: db.select().from(m).where(eq(m.childId, id)).orderBy(desc(m.date), desc(m.id)).get() ?? null,
        allergies: db.select().from(a).where(eq(a.childId, id)).all(),
        currentTreatments: db.select().from(t).where(eq(t.childId, id)).all().filter(x => !x.endDate || x.endDate >= today),
        upcomingVaccinations: db.select().from(v).where(and(eq(v.childId, id), gte(v.nextDueDate, today))).orderBy(asc(v.nextDueDate)).all(),
      }
    },
  }),
  defineAction({
    name: 'growth_stats',
    title: 'Croissance : position par rapport aux repères',
    description: 'Retourne les mesures de croissance d\'un enfant (poids, taille, périmètre crânien, IMC calculé) avec, pour chacune, le percentile et le z-score selon les références de l\'OMS pour son âge et son sexe. Ce ne sont pas les courbes du carnet de santé français. Information générale : seule l\'évolution sur plusieurs mesures, interprétée par un médecin, a un sens.',
    access: 'read',
    input: z.object({ childId }),
    handler: (_actor, input) => {
      const child = getChild(input.childId)
      const m = recordTables.measurements
      const rows = useDb().select().from(m).where(eq(m.childId, child.id)).orderBy(asc(m.date), asc(m.id)).all()
      const known = child.sex === 'M' || child.sex === 'F'
      return {
        reference: GROWTH_SOURCE,
        referenceAvailable: known,
        ...(known ? {} : { hint: 'Le sexe de l\'enfant n\'est pas renseigné : aucun repère ne peut être calculé.' }),
        measurements: rows.map((row) => {
          const ageMonths = Math.max(0, monthsBetween(child.birthDate, row.date))
          const entry = (metric: 'weightKg' | 'heightCm' | 'headCm' | 'bmi', value: number | null) =>
            value == null ? null : { value, ...(growthPosition(child.sex, metric, ageMonths, value) ?? { z: null, percentile: null }) }
          return {
            id: row.id,
            date: row.date,
            ageMonths: Math.round(ageMonths * 10) / 10,
            weightKg: entry('weightKg', row.weightKg),
            heightCm: entry('heightCm', row.heightCm),
            headCm: entry('headCm', row.headCm),
            bmi: entry('bmi', bmi(row.weightKg, row.heightCm)),
          }
        }),
      }
    },
  }),
  defineAction({
    name: 'children_create',
    title: 'Ajouter un enfant',
    description: 'Ajoute un enfant au carnet de santé.',
    access: 'write',
    input: z.object(childShapes.create),
    handler: (_actor, input) => useDb().insert(children).values(input as any).returning().get(),
  }),
  defineAction({
    name: 'children_update',
    title: 'Modifier un enfant',
    description: 'Modifie la fiche d\'identité d\'un enfant. Seuls les champs fournis sont modifiés ; null efface un champ facultatif.',
    access: 'write',
    input: z.object({ id: childId, ...childShapes.update }),
    handler: (_actor, { id, ...patch }) => {
      getChild(id)
      return useDb().update(children).set({ ...patch, updatedAt: now } as any).where(eq(children.id, id)).returning().get()
    },
  }),
  defineAction({
    name: 'children_delete',
    title: 'Supprimer un enfant',
    description: 'Supprime définitivement un enfant ET tout son carnet de santé. Irréversible. Réservé aux administrateurs.',
    access: 'admin',
    destructive: true,
    input: z.object({ id: childId }),
    handler: (_actor, { id }) => {
      getChild(id)
      // Rows go with the child (cascade); the files on disk have to be removed by hand.
      for (const row of useDb().select().from(schema.attachments).where(eq(schema.attachments.childId, id)).all()) removeStoredFile(row.storageKey)
      useDb().delete(children).where(eq(children.id, id)).run()
      return { ok: true }
    },
  }),
  defineAction({
    name: 'children_timeline',
    title: 'Chronologie d\'un enfant',
    description: 'Retourne toutes les entrées du carnet d\'un enfant (toutes rubriques confondues), de la plus récente à la plus ancienne.',
    access: 'read',
    input: z.object({
      id: childId,
      limit: z.number().int().min(1).max(1000).default(200).describe('Nombre maximal d\'entrées'),
    }),
    handler: (_actor, { id, limit }) => {
      getChild(id)
      const db = useDb()
      const items: { type: string, id: number, date: string | null, title: string, record: any }[] = []
      for (const r of RESOURCES.filter(r => !r.undated)) {
        const table = recordTables[r.key as keyof typeof recordTables]
        for (const row of db.select().from(table).where(eq(table.childId, id)).all() as any[])
          items.push({ type: r.key, id: row.id, date: row[r.dateField] ?? null, title: recordTitle(r.key, row), record: row })
      }
      items.sort((x, y) => (y.date ?? '').localeCompare(x.date ?? '') || y.id - x.id)
      return items.slice(0, limit)
    },
  }),
]

/** Inserts a health-record entry outside of its own action (used by the pathway). */
export function insertRecord(type: keyof typeof recordTables, actorId: number, childId: number, values: Record<string, unknown>) {
  return useDb().insert(recordTables[type] as any).values({ ...values, childId, createdBy: actorId }).returning().get() as { id: number }
}

/** The four CRUD actions of one record type, generated from its shared definition. */
function recordActions(r: ResourceDef) {
  const table = recordTables[r.key as keyof typeof recordTables] as any
  const { create, update } = shapes(r.fields)
  const recordId = z.number().int().describe(`Identifiant de l'entrée (voir ${r.key}_list)`)

  const getRow = (id: number) => {
    const row = useDb().select().from(table).where(eq(table.id, id)).get()
    if (!row) throw new ActionError(404, `Entrée introuvable (${r.singular})`)
    return row
  }

  return [
    defineAction({
      name: `${r.key}_list`,
      title: `${r.label} : lister`,
      description: `Liste les entrées « ${r.label} » d'un enfant, de la plus récente à la plus ancienne. ${r.description}.`,
      access: 'read',
      input: z.object({ childId }),
      handler: (_actor, input) => {
        getChild(input.childId)
        return useDb().select().from(table).where(eq(table.childId, input.childId))
          .orderBy(r.undated ? asc(table[r.dateField]) : desc(table[r.dateField]), desc(table.id)).all()
      },
    }),
    defineAction({
      name: `${r.key}_create`,
      title: `${r.label} : ajouter`,
      description: `Ajoute une entrée « ${r.label} » (${r.singular}) au carnet d'un enfant. ${r.description}.`,
      access: 'write',
      input: z.object({ childId, ...create }),
      handler: (actor, input) => {
        getChild(input.childId)
        return useDb().insert(table).values({ ...input, createdBy: actor.id }).returning().get()
      },
    }),
    defineAction({
      name: `${r.key}_update`,
      title: `${r.label} : modifier`,
      description: `Modifie une entrée « ${r.label} » (${r.singular}). Seuls les champs fournis sont modifiés ; null efface un champ facultatif.`,
      access: 'write',
      input: z.object({ id: recordId, ...update }),
      handler: (_actor, { id, ...patch }) => {
        getRow(id)
        return useDb().update(table).set({ ...patch, updatedAt: now }).where(eq(table.id, id)).returning().get()
      },
    }),
    defineAction({
      name: `${r.key}_delete`,
      title: `${r.label} : supprimer`,
      description: `Supprime définitivement une entrée « ${r.label} » (${r.singular}).`,
      access: 'write',
      destructive: true,
      input: z.object({ id: recordId }),
      handler: (_actor, { id }) => {
        getRow(id)
        useDb().delete(table).where(eq(table.id, id)).run()
        return { ok: true }
      },
    }),
  ]
}

export const healthActions = [...childActions, ...RESOURCES.flatMap(recordActions)]
