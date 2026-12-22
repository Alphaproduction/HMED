/**
 * Durcissement HTTP - H-MED
 * - CORS restreint a une allowlist configurable (ALLOWED_ORIGINS)
 * - En-tetes de securite (CSP, X-Frame-Options, nosniff, Referrer-Policy,
 *   HSTS, Permissions-Policy) appliques a toutes les reponses du worker.
 */
import { cors } from 'hono/cors'
import type { MiddlewareHandler } from 'hono'

export interface SecurityBindings {
  ALLOWED_ORIGINS?: string
}

export const CSP_POLICY = [
  "default-src 'self'",
  "base-uri 'self'",
  "object-src 'none'",
  "frame-ancestors 'none'",
  "form-action 'self'",
  // Le template et app.js contiennent des scripts/handlers inline et cinq appels eval() legacy.
  // Ces deux sources restent necessaires pour ne pas casser l'existant ; les hotes externes sont interdits.
  "script-src 'self' 'unsafe-inline' 'unsafe-eval'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self' data:",
  // Seule API externe appelee par le frontend : recherche de definitions (cosmetic-ai-chat.js).
  "connect-src 'self' https://api.duckduckgo.com",
  "media-src 'self' blob:",
  "worker-src 'self' blob:",
].join('; ')

export const SECURITY_HEADERS: Readonly<Record<string, string>> = {
  'Content-Security-Policy': CSP_POLICY,
  'X-Frame-Options': 'DENY',
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Strict-Transport-Security': 'max-age=31536000; includeSubDomains',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=(), usb=()',
  'Cross-Origin-Resource-Policy': 'same-origin',
}

export function parseAllowedOrigins(raw: string | undefined): string[] {
  return (raw || '')
    .split(',')
    .map((origin) => origin.trim().replace(/\/+$/, ''))
    .filter(Boolean)
}

/**
 * CORS allowlist :
 * - ALLOWED_ORIGINS="https://app.example.com,https://admin.example.com" si configure
 * - sinon, l'origine de l'application elle-meme (meme-origine uniquement)
 * Une origine inconnue ne recoit aucun en-tete Access-Control-Allow-Origin.
 */
export function apiCors(): MiddlewareHandler {
  return async (c, next) => {
    const configured = parseAllowedOrigins((c.env as SecurityBindings | undefined)?.ALLOWED_ORIGINS)
    const appOrigin = new URL(c.req.url).origin
    const allowed = configured.length > 0 ? configured : [appOrigin]

    const middleware = cors({
      origin: (origin) => (allowed.includes(origin.replace(/\/+$/, '')) ? origin : null),
      allowMethods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
      allowHeaders: ['Content-Type', 'X-D1-Bookmark', 'X-Cron-Secret'],
      exposeHeaders: ['x-d1-bookmark'],
      credentials: true,
      maxAge: 600,
    })
    return middleware(c, next)
  }
}

export const securityHeaders: MiddlewareHandler = async (c, next) => {
  await next()
  const headers = c.res.headers
  for (const [name, value] of Object.entries(SECURITY_HEADERS)) {
    if (!headers.has(name)) headers.set(name, value)
  }
}
