import { and, eq, inArray } from 'drizzle-orm'
import { z } from 'zod'
import {
  CATEGORY_META, LEVEL_LABEL, PATHWAY_SOURCES, PATHWAY_STAGES, PATHWAY_STEPS, PATHWAY_VERSION, STEP_BY_KEY,
  ageInMonths, ageWindowLabel, appliesTo, correctedAge, dateAtAge, levelFor, stageOf, stateLabel, stepState,
} from '~~/shared/pathway'
import { schema, useDb } from '~~/server/db'
import { ActionError, defineAction } from './define'
import { getChild, insertRecord } from './health'
import { pathwayProgress } from '~~/server/utils/pathway-links'

const { pathwayChecks } = schema

const childId = z.number().int().describe('Identifiant de l\'enfant (voir children_list)')
const stepKey = z.string().describe('Clé de l\'étape du parcours (voir pathway_get)')
const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Date attendue au format AAAA-MM-JJ')

function getStep(key: string, birthDate?: string) {
  const step = STEP_BY_KEY[key]
  if (!step) throw new ActionError(404, `Étape de parcours inconnue : ${key}`)
  if (birthDate && !appliesTo(step, birthDate))
    throw new ActionError(400, 'Cette étape ne concerne pas un enfant né à cette date')
  return step
}

export const pathwayActions = [
  defineAction({
    name: 'pathway_get',
    title: 'Parcours de santé et d\'éveil',
    description: 'Retourne le parcours recommandé en France pour un enfant (examens obligatoires, vaccins, dépistages, dents, repères d\'éveil, prévention), avec l\'état de chaque étape selon son âge : fait, à faire, à rattraper, à venir. Un vaccin ou une consultation déjà saisis dans le carnet comptent : l\'étape correspondante est faite (doneFrom = record). Information générale, ne remplace pas un avis médical.',
    access: 'read',
    input: z.object({
      childId,
      filter: z.enum(['all', 'todo', 'upcoming']).default('all')
        .describe('all = tout le parcours ; todo = à faire maintenant ou à rattraper, plus les conseils du moment ; upcoming = prochaines étapes'),
    }),
    handler: (_actor, input) => {
      const child = getChild(input.childId)
      const age = ageInMonths(child.birthDate)
      const { checks, links } = pathwayProgress(child)

      // Landmarks follow the corrected age of a child born before term, until 2 years old.
      const developmentAge = correctedAge(child.birthDate, child.dueDate)

      let steps = PATHWAY_STEPS.filter(step => appliesTo(step, child.birthDate)).map((step) => {
        const check = checks.get(step.key) ?? null
        // Not ticked, but the health record already holds the matching vaccination or visit.
        const link = check ? null : links.get(step.key) ?? null
        const state = stepState(step, step.kind === 'milestone' ? developmentAge : age, !!check || !!link)
        const level = levelFor(step, child.birthDate)
        return {
          key: step.key,
          stage: stageOf(step).key,
          category: step.category,
          categoryLabel: CATEGORY_META[step.category].label,
          kind: step.kind,
          level,
          levelLabel: LEVEL_LABEL[level],
          title: step.title,
          detail: step.detail ?? null,
          alert: step.alert ?? null,
          from: step.from,
          to: step.to,
          ageLabel: step.ageLabel ?? ageWindowLabel(step),
          windowStart: dateAtAge(child.birthDate, step.from),
          windowEnd: dateAtAge(child.birthDate, step.to),
          state,
          stateLabel: stateLabel(state, step.kind),
          doneDate: check?.date ?? link?.date ?? null,
          doneNote: check?.note ?? null,
          // check: ticked in the pathway · record: found in the health record
          doneFrom: check ? 'check' : link ? 'record' : null,
          linkedRecord: check?.recordId != null ? { type: check.recordType, id: check.recordId } : link ? { type: link.recordType, id: link.recordId } : null,
          source: PATHWAY_SOURCES[step.source] ?? null,
        }
      })
      if (input.filter === 'todo') steps = steps.filter(s => ['due', 'late', 'current'].includes(s.state))
      if (input.filter === 'upcoming') steps = steps.filter(s => s.state === 'upcoming').sort((a, b) => a.from - b.from).slice(0, 15)

      return {
        version: PATHWAY_VERSION,
        notice: 'Repères généraux issus des recommandations françaises. Ils ne remplacent pas l\'avis du médecin qui suit l\'enfant.',
        child: {
          id: child.id,
          firstName: child.firstName,
          birthDate: child.birthDate,
          ageMonths: Math.round(age * 10) / 10,
          // Set only when it differs from the real age (child born before term, under 2 years old).
          correctedAgeMonths: developmentAge < age ? Math.round(developmentAge * 10) / 10 : null,
        },
        currentStage: PATHWAY_STAGES.find(s => age >= s.from && age < s.to)?.key ?? null,
        stages: PATHWAY_STAGES,
        steps,
      }
    },
  }),
  defineAction({
    name: 'pathway_complete',
    title: 'Parcours : marquer une étape faite',
    description: 'Marque une étape du parcours comme faite (ou un repère d\'éveil comme acquis). Avec une date, crée aussi par défaut l\'entrée correspondante dans le carnet (consultation, vaccin ou étape).',
    access: 'write',
    input: z.object({
      childId,
      stepKey,
      date: isoDate.nullish().describe('Date de réalisation'),
      note: z.string().trim().max(2000).nullish(),
      createRecord: z.boolean().default(true).describe('Créer aussi l\'entrée correspondante dans le carnet (nécessite une date)'),
    }),
    handler: (actor, input) => {
      const child = getChild(input.childId)
      const step = getStep(input.stepKey, child.birthDate)
      if (step.kind === 'advice') throw new ActionError(400, 'Cette étape est un conseil : il n\'y a rien à cocher')
      const db = useDb()
      const where = and(eq(pathwayChecks.childId, child.id), eq(pathwayChecks.stepKey, step.key))
      if (db.select({ id: pathwayChecks.id }).from(pathwayChecks).where(where).get())
        throw new ActionError(409, 'Cette étape est déjà marquée comme faite')
      if (pathwayProgress(child).links.has(step.key))
        throw new ActionError(409, 'Cette étape est déjà faite d\'après le carnet : le vaccin ou la consultation y est enregistré')

      let record: { type: string, id: number } | null = null
      if (input.createRecord && input.date && step.record) {
        const row = insertRecord(step.record.type, actor.id, child.id, { ...step.record.values, date: input.date, note: input.note ?? null })
        record = { type: step.record.type, id: row.id }
      }
      const check = db.insert(pathwayChecks).values({
        childId: child.id,
        stepKey: step.key,
        date: input.date ?? null,
        note: input.note ?? null,
        recordType: record?.type ?? null,
        recordId: record?.id ?? null,
        createdBy: actor.id,
      }).returning().get()
      return { ...check, record }
    },
  }),
  defineAction({
    name: 'pathway_complete_many',
    title: 'Parcours : marquer plusieurs étapes faites',
    description: 'Marque d\'un coup plusieurs étapes passées comme faites, sans date et sans créer d\'entrée dans le carnet. Utile pour un enfant plus grand dont le suivi passé n\'a pas été saisi.',
    access: 'write',
    input: z.object({ childId, stepKeys: z.array(stepKey).min(1).max(300) }),
    handler: (actor, input) => {
      const child = getChild(input.childId)
      const keys = [...new Set(input.stepKeys)].filter(k => getStep(k, child.birthDate).kind !== 'advice')
      const db = useDb()
      const existing = new Set(keys.length
        ? db.select({ k: pathwayChecks.stepKey }).from(pathwayChecks)
            .where(and(eq(pathwayChecks.childId, child.id), inArray(pathwayChecks.stepKey, keys))).all().map(r => r.k)
        : [])
      const linked = pathwayProgress(child).links
      const todo = keys.filter(k => !existing.has(k) && !linked.has(k))
      if (todo.length) db.insert(pathwayChecks).values(todo.map(k => ({ childId: child.id, stepKey: k, createdBy: actor.id }))).run()
      return { completed: todo.length }
    },
  }),
  defineAction({
    name: 'pathway_uncomplete',
    title: 'Parcours : décocher une étape',
    description: 'Retire la coche d\'une étape du parcours. L\'entrée du carnet éventuellement créée avec elle est conservée : si elle correspond toujours à l\'étape, celle-ci reste faite d\'après le carnet.',
    access: 'write',
    destructive: true,
    input: z.object({ childId, stepKey }),
    handler: (_actor, input) => {
      const res = useDb().delete(pathwayChecks)
        .where(and(eq(pathwayChecks.childId, input.childId), eq(pathwayChecks.stepKey, input.stepKey))).run()
      if (!res.changes) {
        const child = getChild(input.childId)
        if (pathwayProgress(child).links.has(input.stepKey))
          throw new ActionError(409, 'Cette étape est faite d\'après le carnet : pour l\'annuler, supprimez ou corrigez le vaccin ou la consultation correspondante')
        throw new ActionError(404, 'Cette étape n\'est pas cochée')
      }
      // The entry created with the tick is kept: it may still cover the step on its own.
      return { ok: true, stillDoneFromRecord: pathwayProgress(getChild(input.childId)).links.has(input.stepKey) }
    },
  }),
]
