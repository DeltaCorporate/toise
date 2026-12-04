import { actionsFor, describeAction } from '~~/server/actions'

// Lists the actions the current user may call (same list as the MCP tools).
export default defineEventHandler(async (event) => {
  const actor = await resolveActor(event)
  if (!actor) throw createError({ statusCode: 401, statusMessage: 'Non authentifié' })
  return actionsFor(actor).map(describeAction)
})
