import { ActionError } from '~~/server/actions'
import { attachmentFile } from '~~/server/actions/attachments'

// Serves the file of an attachment to a signed-in user. Only the accepted types (PDF and images) are
// ever stored, so showing them in the browser is safe; ?download=1 forces a download instead.
export default defineEventHandler(async (event) => {
  const actor = await resolveActor(event)
  if (!actor) throw createError({ statusCode: 401, statusMessage: 'Non authentifié' })
  const id = Number(getRouterParam(event, 'id'))
  if (!Number.isInteger(id)) throw createError({ statusCode: 404, statusMessage: 'Document introuvable' })
  try {
    const { row, bytes } = attachmentFile(id)
    const mode = getQuery(event).download ? 'attachment' : 'inline'
    setResponseHeaders(event, {
      'Content-Type': row.mime,
      'Content-Length': String(bytes.length),
      'Content-Disposition': `${mode}; filename*=UTF-8''${encodeURIComponent(row.fileName)}`,
      'X-Content-Type-Options': 'nosniff',
      'Cache-Control': 'private, no-store',
    })
    return bytes
  }
  catch (e) {
    if (e instanceof ActionError) throw createError({ statusCode: e.status, statusMessage: 'Document introuvable', message: e.message })
    throw e
  }
})
