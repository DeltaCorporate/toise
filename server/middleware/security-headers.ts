// Security headers on every response.
export default defineEventHandler((event) => {
  setResponseHeaders(event, {
    // The app is never meant to be framed: this protects the consent screen from clickjacking.
    'X-Frame-Options': 'DENY',
    // connect-src: the pages may only talk to this server, never to a third-party API.
    'Content-Security-Policy': 'frame-ancestors \'none\'; base-uri \'self\'; form-action \'self\'; object-src \'none\'; connect-src \'self\'',
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'same-origin',
    'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=()',
  })
  // Health data: API answers must never be cached by a browser or a proxy.
  const path = event.path
  if (path.startsWith('/api/') || path.startsWith('/mcp') || path.startsWith('/oauth/'))
    setResponseHeader(event, 'Cache-Control', 'no-store')
  // Tell browsers to stay on https once they have seen the site over https.
  if (getRequestProtocol(event, { xForwardedProto: true }) === 'https')
    setResponseHeader(event, 'Strict-Transport-Security', 'max-age=31536000; includeSubDomains')
})
