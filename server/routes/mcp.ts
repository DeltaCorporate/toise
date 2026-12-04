import { Server } from '@modelcontextprotocol/sdk/server/index.js'
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js'
import { CallToolRequestSchema, ListToolsRequestSchema } from '@modelcontextprotocol/sdk/types.js'
import { ActionError, actionsFor, describeAction, runAction } from '~~/server/actions'
import { APP_NAME } from '~~/shared/app'

// MCP endpoint (Streamable HTTP, stateless). Every registered action is exposed as a tool,
// running as the user who owns the Bearer token.
export default defineEventHandler(async (event) => {
  const actor = actorFromBearer(event)
  if (!actor) {
    // Points OAuth-capable clients to the discovery document (RFC 9728).
    setResponseHeader(event, 'WWW-Authenticate', `Bearer resource_metadata="${baseUrl(event)}/.well-known/oauth-protected-resource"`)
    throw createError({ statusCode: 401, message: 'Token API manquant ou invalide' })
  }
  if (event.method !== 'POST') {
    setResponseHeader(event, 'Allow', 'POST')
    throw createError({ statusCode: 405, message: 'Method not allowed' })
  }

  const server = new Server(
    { name: APP_NAME.toLowerCase(), title: APP_NAME, version: '0.1.0' },
    {
      capabilities: { tools: {} },
      instructions: `${APP_NAME} est le carnet de santé des enfants de la famille. Commence par children_list pour obtenir les identifiants des enfants. Les dates sont au format AAAA-MM-JJ.`,
    },
  )

  server.setRequestHandler(ListToolsRequestSchema, () => ({
    tools: actionsFor(actor).map((a) => {
      const d = describeAction(a)
      return {
        name: d.name,
        title: d.title,
        description: d.description,
        inputSchema: d.inputSchema as any,
        annotations: { readOnlyHint: a.access === 'read' && !a.destructive && !a.name.startsWith('tokens_create') && a.name !== 'account_change_password', destructiveHint: !!a.destructive, openWorldHint: false },
      }
    }),
  }))

  server.setRequestHandler(CallToolRequestSchema, async (req) => {
    try {
      const result = await runAction(req.params.name, actor, req.params.arguments ?? {})
      return { content: [{ type: 'text', text: JSON.stringify(result ?? null, null, 2) }] }
    }
    catch (e) {
      if (e instanceof ActionError) return { isError: true, content: [{ type: 'text', text: e.message }] }
      console.error('[mcp]', e)
      return { isError: true, content: [{ type: 'text', text: 'Erreur interne' }] }
    }
  })

  const body = await readBody(event)
  const { req, res } = event.node
  const transport = new StreamableHTTPServerTransport({ sessionIdGenerator: undefined, enableJsonResponse: true })
  res.on('close', () => { transport.close(); server.close() })
  await server.connect(transport)
  await transport.handleRequest(req, res, body)
  // The transport writes the response itself; wait for it so h3 does not send its own.
  if (!res.writableEnded) await new Promise<void>(resolve => res.once('close', () => resolve()))
})
