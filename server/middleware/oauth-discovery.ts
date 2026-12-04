// OAuth discovery documents and CORS preflight for the OAuth endpoints.
// (Handled in a middleware because the paths start with a dot-folder.)
export default defineEventHandler((event) => {
  const path = event.path.split('?')[0]!
  const isOAuthApi = path === '/oauth/token' || path === '/oauth/register'
  const isDiscovery = path.startsWith('/.well-known/oauth-') || path === '/.well-known/openid-configuration'
  if (!isOAuthApi && !isDiscovery) return

  oauthCors(event)
  if (event.method === 'OPTIONS') return sendNoContent(event)
  if (!isDiscovery || event.method !== 'GET') return

  // RFC 9728: the resource metadata may be requested with the resource path appended.
  if (path === '/.well-known/oauth-protected-resource' || path === '/.well-known/oauth-protected-resource/mcp')
    return resourceMetadata(event)
  if (path === '/.well-known/oauth-authorization-server' || path === '/.well-known/openid-configuration')
    return oauthMetadata(event)
})
