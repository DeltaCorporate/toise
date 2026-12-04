import { schema, useDb } from '~~/server/db'

// The signed-in user approves or refuses an application. Returns the URL to send the browser back to.
export default defineEventHandler(async (event) => {
  const actor = await actorFromSession(event)
  if (!actor) throw createError({ statusCode: 401, message: 'Non authentifié' })
  const body = (await readBody(event)) ?? {}
  try {
    const { client, redirectUri, codeChallenge, state } = validateAuthorizeRequest(body.params ?? {})
    if (body.approve !== true)
      return { redirect: redirectWith(redirectUri, { error: 'access_denied', error_description: 'The user refused the request', state }) }

    const code = randomToken()
    useDb().insert(schema.oauthCodes).values({
      codeHash: sha256(code),
      clientId: client.id,
      userId: actor.id,
      redirectUri,
      codeChallenge,
      expiresAt: nowSeconds() + CODE_TTL,
    }).run()
    return { redirect: redirectWith(redirectUri, { code, state }) }
  }
  catch (e) {
    if (e instanceof OAuthError) throw createError({ statusCode: 400, message: e.message, data: { message: e.message } })
    throw e
  }
})
