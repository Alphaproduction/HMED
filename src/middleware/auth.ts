/**
 * Authentification serveur - H-MED
 *
 * Deux modes d'authentification sont acceptes :
 * 1. Session signee HMAC-SHA256 (cookie HttpOnly; Secure; SameSite=Lax)
 *    emise par le backend avec SESSION_SECRET.
 * 2. JWT Cloudflare Access (en-tete CF-Access-Jwt-Assertion) verifie
 *    cryptographiquement contre les cles JWKS de l'equipe Access.
 *
 * Aucun mot de passe ni identite n'est defini dans ce module.
 */
import type { Context, MiddlewareHandler } from 'hono'
import { getCookie, setCookie } from 'hono/cookie'

export const SESSION_COOKIE_NAME = 'hmed_session'
export const DEFAULT_SESSION_TTL_SECONDS = 8 * 60 * 60

export interface AuthBindings {
  SESSION_SECRET?: string
  ACCESS_TEAM_DOMAIN?: string
  ACCESS_AUD?: string
  ACCESS_JWKS_URL?: string
  ACCESS_ADMIN_EMAILS?: string
  ACCESS_DEFAULT_ROLE?: string
  ENVIRONMENT?: string
}

export interface AuthUser {
  sub: string
  role: string
  email?: string
  via: 'session' | 'cloudflare-access'
  exp?: number
}

export type AuthVariables = {
  user?: AuthUser
}

type AuthEnv = { Bindings: AuthBindings; Variables: AuthVariables }

export interface SessionClaims {
  sub: string
  role: string
  email?: string
  exp?: number
}

interface SessionPayload extends SessionClaims {
  iat: number
  exp: number
}

/**
 * Routes accessibles sans session :
 * - sante publique
 * - endpoints de session (le login serveur reste a brancher sur l'identite cible)
 * - synchronisation planifiee : authentifiee par CRON_SECRET dans la route elle-meme
 */
const PUBLIC_API_PATHS = new Set([
  '/api/health',
  '/api/auth/me',
  '/api/auth/login',
  '/api/auth/logout',
])

const CRON_API_PATHS = new Set([
  '/api/history/sync/auto',
  '/api/production/history/sync/auto',
])

const encoder = new TextEncoder()
const decoder = new TextDecoder()

function toBase64Url(bytes: Uint8Array): string {
  let binary = ''
  for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i])
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

function fromBase64Url(value: string): Uint8Array {
  const normalized = value.replace(/-/g, '+').replace(/_/g, '/')
  const padded = normalized + '='.repeat((4 - (normalized.length % 4)) % 4)
  const binary = atob(padded)
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i)
  return bytes
}

async function importHmacKey(secret: string): Promise<CryptoKey> {
  return crypto.subtle.importKey(
    'raw',
    encoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign', 'verify']
  )
}

/**
 * Emet un jeton de session signe. A utiliser uniquement cote serveur
 * (route de login a brancher sur l'identite cible).
 */
export async function createSessionToken(
  claims: Pick<SessionClaims, 'sub' | 'role' | 'email'>,
  secret: string,
  ttlSeconds: number = DEFAULT_SESSION_TTL_SECONDS,
  nowSeconds: number = Math.floor(Date.now() / 1000)
): Promise<string> {
  if (!secret) throw new Error('SESSION_SECRET is required')
  if (!claims.sub || !claims.role) throw new Error('sub and role are required')

  const payload: SessionPayload = {
    sub: claims.sub,
    role: claims.role,
    email: claims.email,
    iat: nowSeconds,
    exp: nowSeconds + ttlSeconds,
  }
  const body = toBase64Url(encoder.encode(JSON.stringify(payload)))
  const key = await importHmacKey(secret)
  const signature = await crypto.subtle.sign('HMAC', key, encoder.encode(body))
  return `${body}.${toBase64Url(new Uint8Array(signature))}`
}

export async function verifySessionToken(
  token: string,
  secret: string,
  nowSeconds: number = Math.floor(Date.now() / 1000)
): Promise<AuthUser | null> {
  if (!token || !secret) return null
  const parts = token.split('.')
  if (parts.length !== 2 || !parts[0] || !parts[1]) return null

  try {
    const key = await importHmacKey(secret)
    const valid = await crypto.subtle.verify(
      'HMAC',
      key,
      fromBase64Url(parts[1]),
      encoder.encode(parts[0])
    )
    if (!valid) return null

    const payload = JSON.parse(decoder.decode(fromBase64Url(parts[0]))) as Partial<SessionPayload>
    if (typeof payload.sub !== 'string' || !payload.sub) return null
    if (typeof payload.role !== 'string' || !payload.role) return null
    if (typeof payload.exp !== 'number' || payload.exp <= nowSeconds) return null
    if (typeof payload.iat === 'number' && payload.iat > nowSeconds + 60) return null

    return {
      sub: payload.sub,
      role: payload.role,
      email: typeof payload.email === 'string' ? payload.email : undefined,
      via: 'session',
      exp: payload.exp,
    }
  } catch {
    return null
  }
}

interface AccessJwtHeader {
  alg?: string
  kid?: string
}

interface AccessJwtPayload {
  sub?: string
  email?: string
  aud?: string | string[]
  iss?: string
  exp?: number
  nbf?: number
}

function normalizeTeamDomain(value: string): string {
  return value.replace(/^https?:\/\//i, '').replace(/\/+$/, '')
}

async function verifyAccessAssertion(
  token: string,
  env: AuthBindings | undefined
): Promise<AuthUser | null> {
  const teamDomain = env?.ACCESS_TEAM_DOMAIN ? normalizeTeamDomain(env.ACCESS_TEAM_DOMAIN) : ''
  const expectedAud = env?.ACCESS_AUD
  // Sans configuration Access complete, aucun jeton n'est accepte.
  if (!teamDomain || !expectedAud) return null

  const parts = token.split('.')
  if (parts.length !== 3) return null

  try {
    const header = JSON.parse(decoder.decode(fromBase64Url(parts[0]))) as AccessJwtHeader
    // RS256 uniquement : refuse alg=none et les algorithmes symetriques.
    if (header.alg !== 'RS256' || !header.kid) return null

    const jwksUrl = env?.ACCESS_JWKS_URL || `https://${teamDomain}/cdn-cgi/access/certs`
    const response = await fetch(jwksUrl)
    if (!response.ok) return null
    const jwks = (await response.json()) as { keys?: Array<JsonWebKey & { kid?: string }> }
    const jwk = jwks.keys?.find((key) => key.kid === header.kid && key.kty === 'RSA')
    if (!jwk) return null

    const key = await crypto.subtle.importKey(
      'jwk',
      jwk,
      { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
      false,
      ['verify']
    )
    const valid = await crypto.subtle.verify(
      'RSASSA-PKCS1-v1_5',
      key,
      fromBase64Url(parts[2]),
      encoder.encode(`${parts[0]}.${parts[1]}`)
    )
    if (!valid) return null

    const payload = JSON.parse(decoder.decode(fromBase64Url(parts[1]))) as AccessJwtPayload
    const now = Math.floor(Date.now() / 1000)
    if (typeof payload.exp !== 'number' || payload.exp <= now) return null
    if (typeof payload.nbf === 'number' && payload.nbf > now + 60) return null

    const issuer = typeof payload.iss === 'string' ? payload.iss.replace(/\/+$/, '') : ''
    if (issuer !== `https://${teamDomain}`) return null

    const audiences = Array.isArray(payload.aud) ? payload.aud : [payload.aud]
    if (!audiences.includes(expectedAud)) return null

    const sub = typeof payload.sub === 'string' && payload.sub ? payload.sub : payload.email
    if (!sub) return null

    const email = typeof payload.email === 'string' ? payload.email : undefined
    const adminEmails = (env?.ACCESS_ADMIN_EMAILS || '')
      .split(',')
      .map((value) => value.trim().toLowerCase())
      .filter(Boolean)
    const role = email && adminEmails.includes(email.toLowerCase())
      ? 'admin'
      : (env?.ACCESS_DEFAULT_ROLE || 'operator')

    return { sub, email, role, via: 'cloudflare-access', exp: payload.exp }
  } catch {
    return null
  }
}

/**
 * Retourne l'utilisateur authentifie pour la requete, ou null.
 * Un en-tete Access present mais invalide n'est jamais contourne par un cookie.
 */
export async function getAuthUser<E extends { Bindings: AuthBindings; Variables?: AuthVariables }>(
  c: Context<E>
): Promise<AuthUser | null> {
  const assertion = c.req.header('CF-Access-Jwt-Assertion')
  if (assertion) return verifyAccessAssertion(assertion, c.env)

  const token = getCookie(c, SESSION_COOKIE_NAME)
  const secret = c.env?.SESSION_SECRET
  if (!token || !secret) return null
  return verifySessionToken(token, secret)
}

export function setSessionCookie(
  c: Context,
  token: string,
  maxAgeSeconds: number = DEFAULT_SESSION_TTL_SECONDS
): void {
  setCookie(c, SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    secure: true,
    sameSite: 'Lax',
    path: '/',
    maxAge: maxAgeSeconds,
  })
}

export function clearSessionCookie(c: Context): void {
  setCookie(c, SESSION_COOKIE_NAME, '', {
    httpOnly: true,
    secure: true,
    sameSite: 'Lax',
    path: '/',
    maxAge: 0,
  })
}

/**
 * Middleware global /api/* : exige une session valide (ou un JWT Access valide).
 * Les chemins publics, le preflight CORS et la synchronisation cron (secret dedie)
 * poursuivent sans session.
 */
export const requireAuth: MiddlewareHandler<AuthEnv> = async (c, next) => {
  const path = c.req.path
  const method = c.req.method.toUpperCase()
  if (method === 'OPTIONS' || PUBLIC_API_PATHS.has(path) || CRON_API_PATHS.has(path)) {
    await next()
    return
  }

  const user = await getAuthUser(c)
  if (!user) {
    return c.json({ success: false, error: 'Authentification requise' }, 401)
  }
  c.set('user', user)
  await next()
}

/**
 * Middleware de controle de role. Re-authentifie si requireAuth n'a pas deja tourne.
 */
export function requireRole(...roles: string[]): MiddlewareHandler<AuthEnv> {
  return async (c, next) => {
    let user = c.get('user')
    if (!user) {
      user = (await getAuthUser(c)) || undefined
      if (!user) {
        return c.json({ success: false, error: 'Authentification requise' }, 401)
      }
      c.set('user', user)
    }
    if (!roles.includes(user.role)) {
      return c.json({ success: false, error: 'Acces refuse' }, 403)
    }
    await next()
  }
}

/**
 * Comparaison de chaines a temps constant.
 * Les deux entrees sont d'abord hachees (SHA-256) pour comparer des tailles fixes.
 */
export async function timingSafeEqualString(a: string, b: string): Promise<boolean> {
  const [hashA, hashB] = await Promise.all([
    crypto.subtle.digest('SHA-256', encoder.encode(a)),
    crypto.subtle.digest('SHA-256', encoder.encode(b)),
  ])
  const bytesA = new Uint8Array(hashA)
  const bytesB = new Uint8Array(hashB)
  let diff = 0
  for (let i = 0; i < bytesA.length; i++) diff |= bytesA[i] ^ bytesB[i]
  return diff === 0
}
