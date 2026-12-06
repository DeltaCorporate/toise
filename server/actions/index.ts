import { z } from 'zod'
import type { Actor } from '~~/server/utils/actor'
import { accountActions } from './account'
import { attachmentActions } from './attachments'
import { dailyActions } from './daily'
import { ActionError, canAccess } from './define'
import type { ActionDef } from './define'
import { healthActions } from './health'
import { notificationActions } from './notifications'
import { pathwayActions } from './pathway'

// Validation messages in French.
z.config(z.locales.fr())

// The single registry of everything the app can do.
// The web app calls these through POST /api/actions/:name, MCP clients through /mcp.
export const actions: ActionDef[] = [...healthActions, ...attachmentActions, ...pathwayActions, ...dailyActions, ...notificationActions, ...accountActions]

const byName = new Map(actions.map(a => [a.name, a]))

export function actionsFor(actor: Actor) {
  return actions.filter(a => canAccess(actor.role, a.access))
}

export function describeAction(a: ActionDef) {
  return {
    name: a.name,
    title: a.title,
    description: a.description,
    access: a.access,
    destructive: !!a.destructive,
    inputSchema: z.toJSONSchema(a.input, { io: 'input' }),
  }
}

export async function runAction(name: string, actor: Actor, rawInput: unknown) {
  const action = byName.get(name)
  if (!action) throw new ActionError(404, `Action inconnue : ${name}`)
  if (!canAccess(actor.role, action.access))
    throw new ActionError(403, 'Votre rôle ne permet pas cette action')
  const parsed = action.input.safeParse(rawInput ?? {})
  if (!parsed.success) {
    const msg = parsed.error.issues.map(i => `${i.path.join('.') || 'entrée'} : ${i.message}`).join(' ; ')
    throw new ActionError(400, msg)
  }
  return await action.handler(actor, parsed.data)
}

export { ActionError }
