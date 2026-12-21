/**
 * Rate limiting simple par IP pour /api/* - H-MED
 *
 * Implementation en memoire, par isolate Cloudflare Workers :
 * - protection de base contre les rafales et le brute-force
 * - NON distribuee entre isolates (pour une limite globale, utiliser
 *   Cloudflare Rate Limiting / WAF ou un stockage partage KV/Durable Object)
 *
 * Configuration (variables d'environnement, optionnelles) :
 * - RATE_LIMIT_MAX_REQUESTS (defaut 300 requetes)
 * - RATE_LIMIT_WINDOW_SECONDS (defaut 60 secondes)
 */
import type { MiddlewareHandler } from 'hono'

export const DEFAULT_RATE_LIMIT_MAX_REQUESTS = 300
export const DEFAULT_RATE_LIMIT_WINDOW_SECONDS = 60

interface RateLimitBindings {
  RATE_LIMIT_MAX_REQUESTS?: string
  RATE_LIMIT_WINDOW_SECONDS?: string
}

interface Bucket {
  count: number
  resetAt: number
}

function positiveInt(raw: string | undefined, fallback: number): number {
  if (!raw) return fallback
  const value = Number.parseInt(raw, 10)
  return Number.isFinite(value) && value > 0 ? value : fallback
}

export function apiRateLimit(): MiddlewareHandler {
  const buckets = new Map<string, Bucket>()

  return async (c, next) => {
    // Les preflights CORS ne consomment pas de quota.
    if (c.req.method.toUpperCase() === 'OPTIONS') {
      await next()
      return
    }

    const env = (c.env || {}) as RateLimitBindings
    const maxRequests = positiveInt(env.RATE_LIMIT_MAX_REQUESTS, DEFAULT_RATE_LIMIT_MAX_REQUESTS)
    const windowSeconds = positiveInt(env.RATE_LIMIT_WINDOW_SECONDS, DEFAULT_RATE_LIMIT_WINDOW_SECONDS)

    const ip = c.req.header('CF-Connecting-IP')
      || c.req.header('X-Forwarded-For')?.split(',')[0]?.trim()
      || 'unknown'
    const now = Date.now()
    let bucket = buckets.get(ip)

    if (!bucket || now >= bucket.resetAt) {
      bucket = { count: 0, resetAt: now + windowSeconds * 1000 }
      buckets.set(ip, bucket)
    }

    bucket.count += 1

    // Nettoyage opportuniste pour borner la memoire de l'isolate.
    if (buckets.size > 5000) {
      for (const [key, value] of buckets) {
        if (now >= value.resetAt) buckets.delete(key)
      }
    }

    if (bucket.count > maxRequests) {
      const retryAfter = Math.max(1, Math.ceil((bucket.resetAt - now) / 1000))
      c.header('Retry-After', String(retryAfter))
      return c.json({ success: false, error: 'Trop de requetes, reessayez plus tard' }, 429)
    }

    await next()
  }
}
