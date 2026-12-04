// Validates an authorization request for the consent screen and describes the application.
export default defineEventHandler(async (event) => {
  const actor = await actorFromSession(event)
  if (!actor) throw createError({ statusCode: 401, message: 'Non authentifié' })
  try {
    const { client, redirectUri } = validateAuthorizeRequest(getQuery(event) as AuthorizeParams)
    const url = new URL(redirectUri)
    return {
      clientName: client.name,
      redirectHost: url.protocol === 'https:' || url.protocol === 'http:' ? url.host : `${url.protocol}//`,
      registeredAt: client.createdAt,
      user: { name: actor.name, role: actor.role },
    }
  }
  catch (e) {
    if (e instanceof OAuthError) throw createError({ statusCode: 400, message: e.message, data: { message: e.message } })
    throw e
  }
})
