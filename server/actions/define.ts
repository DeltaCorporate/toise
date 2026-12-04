import type { z } from 'zod'
import type { Actor, Role } from '~~/server/utils/actor'

/** read: any user · write: admin + member · admin: admin only */
export type Access = 'read' | 'write' | 'admin'

export interface ActionDef<S extends z.ZodObject = z.ZodObject> {
  /** Unique name; also the MCP tool name and the REST path segment. */
  name: string
  title: string
  description: string
  access: Access
  destructive?: boolean
  input: S
  handler: (actor: Actor, input: z.infer<S>) => unknown | Promise<unknown>
}

export function defineAction<S extends z.ZodObject>(def: ActionDef<S>): ActionDef<any> {
  return def
}

export class ActionError extends Error {
  constructor(public status: number, message: string) {
    super(message)
  }
}

export function canAccess(role: Role, access: Access) {
  if (role === 'admin') return true
  if (role === 'member') return access !== 'admin'
  return access === 'read'
}
