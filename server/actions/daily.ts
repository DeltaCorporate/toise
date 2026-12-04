import { and, desc, eq, gte, like, ne } from 'drizzle-orm'
import { z } from 'zod'
import { MILK_OPTIONS, SIDE_OPTIONS, STOOL_OPTIONS, describeEntry, localDateTime, summarize } from '~~/shared/daily'
import { schema, useDb } from '~~/server/db'
import { ActionError, defineAction } from './define'
import { getChild } from './health'

const { dailyLogs } = schema

const values = (o: { value: string }[]) => o.map(x => x.value) as [string, ...string[]]
const childId = z.number().int().describe('Identifiant de l\'enfant (voir children_list)')
const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Date attendue au format AAAA-MM-JJ')
const at = z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/, 'Date et heure attendues au format AAAA-MM-JJTHH:MM')
  .describe('Date et heure locales de l\'événement (AAAA-MM-JJTHH:MM). Par défaut : maintenant.')

const fields = {
  side: z.enum(values(SIDE_OPTIONS)).nullish().describe('Tétée : sein donné (gauche, droit, les_deux)'),
  durationMin: z.number().int().min(1).max(180).nullish().describe('Tétée : durée en minutes'),
  volumeMl: z.number().int().min(1).max(500).nullish().describe('Biberon : quantité bue en millilitres'),
  milk: z.enum(values(MILK_OPTIONS)).nullish().describe('Biberon : infantile, ou maternel (lait tiré)'),
  urine: z.boolean().nullish().describe('Couche : présence d\'urines'),
  stool: z.boolean().nullish().describe('Couche : présence de selles'),
  stoolAspect: z.enum(values(STOOL_OPTIONS)).nullish().describe('Couche : aspect des selles'),
  note: z.string().trim().max(1000).nullish(),
}

/** Keeps only the fields that belong to the entry kind, and checks the entry says something. */
function clean(kind: string, v: Record<string, any>) {
  const out: Record<string, any> = { side: null, durationMin: null, volumeMl: null, milk: null, urine: null, stool: null, stoolAspect: null }
  if (kind === 'tetee') Object.assign(out, { side: v.side ?? null, durationMin: v.durationMin ?? null })
  else if (kind === 'biberon') Object.assign(out, { volumeMl: v.volumeMl ?? null, milk: v.milk ?? null })
  else {
    if (!v.urine && !v.stool) throw new ActionError(400, 'Une couche doit indiquer des urines, des selles, ou les deux')
    Object.assign(out, { urine: !!v.urine, stool: !!v.stool, stoolAspect: v.stool ? v.stoolAspect ?? null : null })
  }
  return out
}

const withLabel = <T extends Record<string, any>>(e: T) => ({ ...e, label: describeEntry(e as any) })

function getEntry(id: number) {
  const row = useDb().select().from(dailyLogs).where(eq(dailyLogs.id, id)).get()
  if (!row) throw new ActionError(404, 'Entrée du journal introuvable')
  return row
}

function addDays(date: string, n: number) {
  const d = new Date(`${date}T12:00:00`)
  d.setDate(d.getDate() + n)
  return localDateTime(d).slice(0, 10)
}

export const dailyActions = [
  defineAction({
    name: 'daily_list',
    title: 'Journal du quotidien : une journée',
    description: 'Retourne les tétées, biberons et couches d\'un enfant pour une journée, avec les totaux du jour (nombre de tétées et durée, biberons et millilitres, urines, selles) et l\'heure de la dernière prise alimentaire.',
    access: 'read',
    input: z.object({ childId, date: isoDate.optional().describe('Jour voulu (AAAA-MM-JJ). Par défaut : aujourd\'hui.') }),
    handler: (_actor, input) => {
      const child = getChild(input.childId)
      const db = useDb()
      const date = input.date ?? localDateTime().slice(0, 10)
      const entries = db.select().from(dailyLogs)
        .where(and(eq(dailyLogs.childId, child.id), like(dailyLogs.at, `${date}T%`)))
        .orderBy(desc(dailyLogs.at), desc(dailyLogs.id)).all()
      const lastFeed = db.select().from(dailyLogs)
        .where(and(eq(dailyLogs.childId, child.id), ne(dailyLogs.kind, 'couche')))
        .orderBy(desc(dailyLogs.at), desc(dailyLogs.id)).get()
      return {
        date,
        feedingMode: child.feedingMode,
        summary: summarize(entries as any),
        lastFeed: lastFeed ? withLabel(lastFeed) : null,
        entries: entries.map(withLabel),
      }
    },
  }),
  defineAction({
    name: 'daily_stats',
    title: 'Journal du quotidien : tendance',
    description: 'Retourne les totaux jour par jour (tétées, biberons, millilitres, urines, selles) sur les derniers jours, pour suivre l\'alimentation et les couches d\'un bébé.',
    access: 'read',
    input: z.object({ childId, days: z.number().int().min(1).max(90).default(7).describe('Nombre de jours, aujourd\'hui inclus') }),
    handler: (_actor, input) => {
      const child = getChild(input.childId)
      const today = localDateTime().slice(0, 10)
      const start = addDays(today, -(input.days - 1))
      const rows = useDb().select().from(dailyLogs)
        .where(and(eq(dailyLogs.childId, child.id), gte(dailyLogs.at, `${start}T00:00`))).all()
      return Array.from({ length: input.days }, (_, i) => {
        const date = addDays(today, -i)
        return { date, ...summarize(rows.filter(r => r.at.startsWith(date)) as any) }
      })
    },
  }),
  defineAction({
    name: 'daily_create',
    title: 'Journal du quotidien : ajouter',
    description: 'Ajoute une tétée, un biberon ou une couche au journal d\'un enfant. Tétée : sein et durée. Biberon : quantité en ml et type de lait. Couche : urines et/ou selles.',
    access: 'write',
    input: z.object({
      childId,
      kind: z.enum(['tetee', 'biberon', 'couche']).describe('tetee = tétée au sein, biberon, couche = change'),
      at: at.optional(),
      ...fields,
    }),
    handler: (actor, { childId, kind, at, note, ...rest }) => {
      getChild(childId)
      const row = useDb().insert(dailyLogs)
        .values({ childId, kind, at: at ?? localDateTime(), note: note ?? null, createdBy: actor.id, ...clean(kind, rest) })
        .returning().get()
      return withLabel(row)
    },
  }),
  defineAction({
    name: 'daily_update',
    title: 'Journal du quotidien : modifier',
    description: 'Modifie une entrée du journal (heure, quantité, durée, sein, urines, selles, note). Le type de l\'entrée ne change pas.',
    access: 'write',
    input: z.object({ id: z.number().int().describe('Identifiant de l\'entrée (voir daily_list)'), at: at.optional(), ...fields }),
    handler: (_actor, { id, at, note, ...rest }) => {
      const current = getEntry(id)
      const merged = { ...current, ...Object.fromEntries(Object.entries(rest).filter(([, v]) => v !== undefined)) }
      const row = useDb().update(dailyLogs)
        .set({ ...clean(current.kind, merged), at: at ?? current.at, note: note === undefined ? current.note : note })
        .where(eq(dailyLogs.id, id)).returning().get()
      return withLabel(row)
    },
  }),
  defineAction({
    name: 'daily_delete',
    title: 'Journal du quotidien : supprimer',
    description: 'Supprime définitivement une entrée du journal du quotidien.',
    access: 'write',
    destructive: true,
    input: z.object({ id: z.number().int().describe('Identifiant de l\'entrée (voir daily_list)') }),
    handler: (_actor, { id }) => {
      getEntry(id)
      useDb().delete(dailyLogs).where(eq(dailyLogs.id, id)).run()
      return { ok: true }
    },
  }),
]
