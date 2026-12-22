/**
 * Rate limiting dedie a la connexion administrateur (/api/auth/login).
 *
 * Memoire par isolate Cloudflare Workers, par IP (CF-Connecting-IP).
 * Protection contre le brute-force ; non distribuee entre isolates.
 *
 * Configuration optionnelle :
 * - LOGIN_RATE_LIMIT_MAX_ATTEMPTS (defaut 5)
 * - LOGIN_RATE_LIMIT_WINDOW_SECONDS (defaut 900)
 */
import type { MiddlewareHandler } from 'hono'

export const DEFAULT_LOGIN_RATE_LIMIT_MAX_ATTEMPTS = 5
export const DEFAULT_LOGIN_RATE_LIMIT_WINDOW_SECONDS = 900

interface LoginRateLimitBindings {
  LOGIN_RATE_LIMIT_MAX_ATTEMPTS?: string
  LOGIN_RATE_LIMIT_WINDOW_SECONDS?: string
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

export function loginRateLimit(): MiddlewareHandler {
  const buckets = new Map<string, Bucket>()

  return async (c, next) => {
    const env = (c.env || {}) as LoginRateLimitBindings
    const maxAttempts = positiveInt(env.LOGIN_RATE_LIMIT_MAX_ATTEMPTS, DEFAULT_LOGIN_RATE_LIMIT_MAX_ATTEMPTS)
    const windowSeconds = positiveInt(env.LOGIN_RATE_LIMIT_WINDOW_SECONDS, DEFAULT_LOGIN_RATE_LIMIT_WINDOW_SECONDS)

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

    if (buckets.size > 5000) {
      for (const [key, value] of buckets) {
        if (now >= value.resetAt) buckets.delete(key)
      }
    }

    if (bucket.count > maxAttempts) {
      const retryAfter = Math.max(1, Math.ceil((bucket.resetAt - now) / 1000))
      c.header('Retry-After', String(retryAfter))
      return c.json({ success: false, error: 'Trop de tentatives, réessayez plus tard' }, 429)
    }

    await next()
  }
}
