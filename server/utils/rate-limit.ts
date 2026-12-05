import type { H3Event } from 'h3'

// In-memory rate limiting. Enough for a single-process monolith; counters reset on restart.

interface Bucket { count: number, resetAt: number }
const buckets = new Map<string, Bucket>()

function bucket(key: string, windowMs: number): Bucket {
  const now = Date.now()
  let b = buckets.get(key)
  if (!b || b.resetAt <= now) {
    b = { count: 0, resetAt: now + windowMs }
    buckets.set(key, b)
  }
  return b
}

/** Seconds to wait if `key` already reached `max` events in the current window, otherwise 0. */
export function retryAfter(key: string, max: number, windowMs: number): number {
  const b = bucket(key, windowMs)
  return b.count >= max ? Math.ceil((b.resetAt - Date.now()) / 1000) : 0
}

export function recordHit(key: string, windowMs: number) {
  bucket(key, windowMs).count++
}

export function clearHits(key: string) {
  buckets.delete(key)
}

/** Throws 429 when the limit is reached. */
export function assertNotLimited(event: H3Event, key: string, max: number, windowMs: number) {
  const wait = retryAfter(key, max, windowMs)
  if (wait > 0) {
    setResponseHeader(event, 'Retry-After', wait)
    throw createError({ statusCode: 429, message: `Trop de tentatives. Réessayez dans ${Math.ceil(wait / 60)} minute${wait > 60 ? 's' : ''}.` })
  }
}

export function clientIp(event: H3Event) {
  return getRequestIP(event, { xForwardedFor: true }) ?? 'unknown'
}

// Forget expired buckets now and then so the map cannot grow without bound.
setInterval(() => {
  const now = Date.now()
  for (const [key, b] of buckets) if (b.resetAt <= now) buckets.delete(key)
}, 10 * 60 * 1000).unref()
