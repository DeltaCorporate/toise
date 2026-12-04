import { ActionError, runAction } from '~~/server/actions'

// REST entry point of the action registry: POST /api/actions/<name> with the input as JSON body.
export default defineEventHandler(async (event) => {
  const actor = await resolveActor(event)
  if (!actor) throw createError({ statusCode: 401, statusMessage: 'Non authentifié' })
  const body = await readBody(event).catch(() => ({}))
  try {
    return (await runAction(getRouterParam(event, 'name')!, actor, body)) ?? null
  }
  catch (e) {
    if (e instanceof ActionError)
      throw createError({ statusCode: e.status, statusMessage: 'Action error', message: e.message, data: { message: e.message } })
    throw e
  }
})
