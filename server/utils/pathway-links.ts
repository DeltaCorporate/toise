import { eq } from 'drizzle-orm'
import { PATHWAY_STEPS, appliesTo } from '~~/shared/pathway'
import { linkRecords } from '~~/shared/pathway-links'
import type { StepLink } from '~~/shared/pathway-links'
import { schema, useDb } from '~~/server/db'

const { pathwayChecks, recordTables } = schema

/** Ticks of a child, and the steps its health record already covers without a tick. */
export function pathwayProgress(child: { id: number, birthDate: string }) {
  const db = useDb()
  const checks = new Map(db.select().from(pathwayChecks).where(eq(pathwayChecks.childId, child.id)).all().map(c => [c.stepKey, c]))
  // An entry created together with a tick already belongs to that step.
  const used = new Set([...checks.values()].filter(c => c.recordId != null).map(c => `${c.recordType}:${c.recordId}`))
  const free = <T extends { id: number }>(type: string, rows: T[]) => rows.filter(r => !used.has(`${type}:${r.id}`))
  const vaccinations = free('vaccinations', db.select().from(recordTables.vaccinations).where(eq(recordTables.vaccinations.childId, child.id)).all())
  const visits = free('visits', db.select().from(recordTables.visits).where(eq(recordTables.visits.childId, child.id)).all())
  const steps = PATHWAY_STEPS.filter(s => s.kind === 'action' && appliesTo(s, child.birthDate) && !checks.has(s.key))
  const links: Map<string, StepLink> = linkRecords(steps, child.birthDate, vaccinations, visits)
  return { checks, links }
}
