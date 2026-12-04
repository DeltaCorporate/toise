import { and, desc, eq, gte, inArray, isNull, like, lt, or } from 'drizzle-orm'
import { z } from 'zod'
import { MILK_OPTIONS, SIDE_OPTIONS, STOOL_OPTIONS, addDays, describeEntry, localDateTime, summarize } from '~~/shared/daily'
import { schema, useDb } from '~~/server/db'
import { ActionError, defineAction } from './define'
import { getChild } from './health'

const { dailyLogs } = schema

const values = (o: { value: string }[]) => o.map(x => x.value) as [string, ...string[]]
const childId = z.number().int().describe('Identifiant de l\'enfant (voir children_list)')
const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Date attendue au format AAAA-MM-JJ')
const dateTime = z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/, 'Date et heure attendues au format AAAA-MM-JJTHH:MM')
const at = dateTime.describe('Date et heure locales de l\'événement, ou du début pour le sommeil et les pleurs (AAAA-MM-JJTHH:MM). Par défaut : maintenant.')
const kind = z.enum(['tetee', 'biberon', 'couche', 'sommeil', 'pleurs'])
  .describe('tetee = tétée au sein, biberon, couche = change, sommeil = sieste ou nuit, pleurs = épisode de pleurs')

const fields = {
  side: z.enum(values(SIDE_OPTIONS)).nullish().describe('Tétée : sein donné (gauche, droit, les_deux)'),
  durationMin: z.number().int().min(1).max(600).nullish().describe('Tétée ou pleurs : durée en minutes'),
  volumeMl: z.number().int().min(1).max(500).nullish().describe('Biberon : quantité bue en millilitres'),
  milk: z.enum(values(MILK_OPTIONS)).nullish().describe('Biberon : infantile, ou maternel (lait tiré)'),
  urine: z.boolean().nullish().describe('Couche : présence d\'urines'),
  stool: z.boolean().nullish().describe('Couche : présence de selles'),
  stoolAspect: z.enum(values(STOOL_OPTIONS)).nullish().describe('Couche : aspect des selles'),
  endAt: dateTime.nullish().describe('Sommeil : date et heure du réveil (AAAA-MM-JJTHH:MM). Absent ou null tant que l\'enfant dort encore.'),
  note: z.string().trim().max(1000).nullish(),
}

/** Keeps only the fields that belong to the entry kind, and checks the entry is coherent. */
function clean(kind: string, startAt: string, v: Record<string, any>) {
  const out: Record<string, any> = { side: null, durationMin: null, volumeMl: null, milk: null, urine: null, stool: null, stoolAspect: null, endAt: null }
  if (kind === 'tetee') Object.assign(out, { side: v.side ?? null, durationMin: v.durationMin ?? null })
  else if (kind === 'biberon') Object.assign(out, { volumeMl: v.volumeMl ?? null, milk: v.milk ?? null })
  else if (kind === 'pleurs') Object.assign(out, { durationMin: v.durationMin ?? null })
  else if (kind === 'sommeil') {
    if (v.endAt) {
      if (v.endAt < startAt) throw new ActionError(400, 'Le réveil ne peut pas être avant le début du sommeil')
      if (new Date(v.endAt).getTime() - new Date(startAt).getTime() > 24 * 3600 * 1000)
        throw new ActionError(400, 'Une période de sommeil ne peut pas dépasser 24 heures')
    }
    out.endAt = v.endAt ?? null
  }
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

/** Sleep periods that started before `from` and are still running, or ended at or after it. */
function sleepCarriedInto(child: number, from: string) {
  const start = `${from}T00:00`
  return and(
    eq(dailyLogs.childId, child),
    eq(dailyLogs.kind, 'sommeil'),
    lt(dailyLogs.at, start),
    gte(dailyLogs.at, `${addDays(from, -2)}T00:00`),
    or(isNull(dailyLogs.endAt), gte(dailyLogs.endAt, start)),
  )
}

export const dailyActions = [
  defineAction({
    name: 'daily_list',
    title: 'Journal du quotidien : une journée',
    description: 'Retourne les tétées, biberons, couches, périodes de sommeil et pleurs d\'un enfant pour une journée, avec les totaux du jour (tétées et durée, biberons et millilitres, urines, selles, temps de sommeil, pleurs), l\'heure de la dernière prise alimentaire et le sommeil en cours s\'il y en a un.',
    access: 'read',
    input: z.object({ childId, date: isoDate.optional().describe('Jour voulu (AAAA-MM-JJ). Par défaut : aujourd\'hui.') }),
    handler: (_actor, input) => {
      const child = getChild(input.childId)
      const db = useDb()
      const date = input.date ?? localDateTime().slice(0, 10)
      // The day's events, plus any sleep that began earlier and runs into this day.
      const entries = db.select().from(dailyLogs)
        .where(or(and(eq(dailyLogs.childId, child.id), like(dailyLogs.at, `${date}T%`)), sleepCarriedInto(child.id, date)))
        .orderBy(desc(dailyLogs.at), desc(dailyLogs.id)).all()
      const lastFeed = db.select().from(dailyLogs)
        .where(and(eq(dailyLogs.childId, child.id), inArray(dailyLogs.kind, ['tetee', 'biberon'])))
        .orderBy(desc(dailyLogs.at), desc(dailyLogs.id)).get()
      const ongoingSleep = db.select().from(dailyLogs)
        .where(and(eq(dailyLogs.childId, child.id), eq(dailyLogs.kind, 'sommeil'), isNull(dailyLogs.endAt)))
        .orderBy(desc(dailyLogs.at)).get()
      return {
        date,
        feedingMode: child.feedingMode,
        summary: summarize(entries as any, date),
        lastFeed: lastFeed ? withLabel(lastFeed) : null,
        ongoingSleep: ongoingSleep ? withLabel(ongoingSleep) : null,
        entries: entries.map(withLabel),
      }
    },
  }),
  defineAction({
    name: 'daily_stats',
    title: 'Journal du quotidien : tendance',
    description: 'Retourne les totaux jour par jour (tétées, biberons, millilitres, urines, selles, minutes de sommeil, pleurs) sur les derniers jours, pour suivre l\'alimentation, les couches, le sommeil et les pleurs d\'un bébé.',
    access: 'read',
    input: z.object({ childId, days: z.number().int().min(1).max(90).default(7).describe('Nombre de jours, aujourd\'hui inclus') }),
    handler: (_actor, input) => {
      const child = getChild(input.childId)
      const today = localDateTime().slice(0, 10)
      const start = addDays(today, -(input.days - 1))
      const rows = useDb().select().from(dailyLogs)
        .where(or(and(eq(dailyLogs.childId, child.id), gte(dailyLogs.at, `${start}T00:00`)), sleepCarriedInto(child.id, start))).all()
      return Array.from({ length: input.days }, (_, i) => {
        const date = addDays(today, -i)
        return { date, ...summarize(rows as any, date) }
      })
    },
  }),
  defineAction({
    name: 'daily_create',
    title: 'Journal du quotidien : ajouter',
    description: 'Ajoute une entrée au journal d\'un enfant. Tétée : sein et durée. Biberon : quantité en ml et type de lait. Couche : urines et/ou selles. Sommeil : début (at) et réveil (endAt), sans endAt si l\'enfant dort encore. Pleurs : début et durée en minutes.',
    access: 'write',
    input: z.object({ childId, kind, at: at.optional(), ...fields }),
    handler: (actor, { childId, kind, at, note, ...rest }) => {
      getChild(childId)
      const db = useDb()
      const startAt = at ?? localDateTime()
      if (kind === 'sommeil' && !rest.endAt
        && db.select({ id: dailyLogs.id }).from(dailyLogs)
          .where(and(eq(dailyLogs.childId, childId), eq(dailyLogs.kind, 'sommeil'), isNull(dailyLogs.endAt))).get())
        throw new ActionError(409, 'Un sommeil est déjà en cours : notez d\'abord le réveil (daily_update avec endAt)')
      const row = db.insert(dailyLogs)
        .values({ childId, kind, at: startAt, note: note ?? null, createdBy: actor.id, ...clean(kind, startAt, rest) })
        .returning().get()
      return withLabel(row)
    },
  }),
  defineAction({
    name: 'daily_update',
    title: 'Journal du quotidien : modifier',
    description: 'Modifie une entrée du journal (heure, quantité, durée, sein, urines, selles, note). Pour noter un réveil, renseigner endAt sur le sommeil en cours. Le type de l\'entrée ne change pas.',
    access: 'write',
    input: z.object({ id: z.number().int().describe('Identifiant de l\'entrée (voir daily_list)'), at: at.optional(), ...fields }),
    handler: (_actor, { id, at, note, ...rest }) => {
      const current = getEntry(id)
      const startAt = at ?? current.at
      const merged = { ...current, ...Object.fromEntries(Object.entries(rest).filter(([, v]) => v !== undefined)) }
      const row = useDb().update(dailyLogs)
        .set({ ...clean(current.kind, startAt, merged), at: startAt, note: note === undefined ? current.note : note })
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
