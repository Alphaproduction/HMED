/**
 * Authentification serveur native - H-MED
 *
 * Mode unique : session signee HMAC-SHA256 (cookie HttpOnly; Secure; SameSite=Lax)
 * emise par le backend apres verification du mot de passe administrateur.
 * Le hash PBKDF2-SHA256 sale est fourni uniquement par le secret Worker
 * ADMIN_PASSWORD_HASH ; aucun mot de passe n'est code en dur dans ce module.
 */
import type { Context, MiddlewareHandler } from 'hono'
import { getCookie, setCookie } from 'hono/cookie'

export const SESSION_COOKIE_NAME = 'hmed_session'
export const DEFAULT_SESSION_TTL_SECONDS = 8 * 60 * 60

export interface AuthBindings {
  SESSION_SECRET?: string
  ADMIN_PASSWORD_HASH?: string
  ENVIRONMENT?: string
  /** Mode desktop/loopback : le cookie de session ne porte pas Secure sur HTTP local. */
  LOCAL_MODE?: string
}

export interface AuthUser {
  sub: string
  role: string
  email?: string
  via: 'session'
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
 * - endpoints de session (login administrateur natif)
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

export const ADMIN_PASSWORD_HASH_ALGORITHM = 'pbkdf2-sha256'
export const DEFAULT_ADMIN_PBKDF2_ITERATIONS = 100000
const MIN_ADMIN_PBKDF2_ITERATIONS = 10000
const MAX_ADMIN_PBKDF2_ITERATIONS = 600000
const ADMIN_PASSWORD_SALT_BYTES = 16
const ADMIN_PASSWORD_KEY_BITS = 256
const MAX_ADMIN_PASSWORD_LENGTH = 1024

/**
 * Derive un hash PBKDF2-SHA256 sale au format :
 * pbkdf2-sha256$<iterations>$<salt base64url>$<hash base64url>
 * A utiliser cote serveur pour provisionner ADMIN_PASSWORD_HASH.
 */
export async function createAdminPasswordHash(
  password: string,
  options: { iterations?: number; salt?: Uint8Array } = {}
): Promise<string> {
  if (typeof password !== 'string' || password.length === 0 || password.length > MAX_ADMIN_PASSWORD_LENGTH) {
    throw new Error('Invalid admin password')
  }
  const iterations = options.iterations ?? DEFAULT_ADMIN_PBKDF2_ITERATIONS
  if (!Number.isInteger(iterations) || iterations < MIN_ADMIN_PBKDF2_ITERATIONS || iterations > MAX_ADMIN_PBKDF2_ITERATIONS) {
    throw new Error('Invalid PBKDF2 iterations')
  }
  const salt = options.salt ?? crypto.getRandomValues(new Uint8Array(ADMIN_PASSWORD_SALT_BYTES))
  if (salt.length < ADMIN_PASSWORD_SALT_BYTES) throw new Error('Invalid PBKDF2 salt')

  const key = await crypto.subtle.importKey('raw', encoder.encode(password), 'PBKDF2', false, ['deriveBits'])
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', hash: 'SHA-256', salt, iterations },
    key,
    ADMIN_PASSWORD_KEY_BITS
  )
  return `${ADMIN_PASSWORD_HASH_ALGORITHM}$${iterations}$${toBase64Url(salt)}$${toBase64Url(new Uint8Array(bits))}`
}

/**
 * Verifie la forme du hash configure (sans verifier le mot de passe).
 * Permet de distinguer une configuration absente/malforme d'un mauvais mot de passe.
 */
export function isAdminPasswordHashFormatValid(storedHash: string | undefined): boolean {
  if (typeof storedHash !== 'string') return false
  const parts = storedHash.split('$')
  if (parts.length !== 4 || parts[0] !== ADMIN_PASSWORD_HASH_ALGORITHM) return false
  const iterations = Number(parts[1])
  if (!Number.isInteger(iterations) || iterations < MIN_ADMIN_PBKDF2_ITERATIONS || iterations > MAX_ADMIN_PBKDF2_ITERATIONS) return false
  try {
    const salt = fromBase64Url(parts[2])
    const expected = fromBase64Url(parts[3])
    return salt.length >= ADMIN_PASSWORD_SALT_BYTES && expected.length === ADMIN_PASSWORD_KEY_BITS / 8
  } catch {
    return false
  }
}

/**
 * Verifie un mot de passe administrateur contre ADMIN_PASSWORD_HASH.
 * Retourne false (fail-closed) si le hash est absent ou malforme.
 * La comparaison finale parcourt des octets de taille fixe sans retour anticipe.
 */
export async function verifyAdminPassword(password: string, storedHash: string | undefined): Promise<boolean> {
  if (typeof password !== 'string' || password.length === 0 || password.length > MAX_ADMIN_PASSWORD_LENGTH) return false
  if (typeof storedHash !== 'string') return false
  const parts = storedHash.split('$')
  if (parts.length !== 4 || parts[0] !== ADMIN_PASSWORD_HASH_ALGORITHM) return false
  const iterations = Number(parts[1])
  if (!Number.isInteger(iterations) || iterations < MIN_ADMIN_PBKDF2_ITERATIONS || iterations > MAX_ADMIN_PBKDF2_ITERATIONS) return false

  let salt: Uint8Array
  let expected: Uint8Array
  try {
    salt = fromBase64Url(parts[2])
    expected = fromBase64Url(parts[3])
  } catch {
    return false
  }
  if (salt.length < ADMIN_PASSWORD_SALT_BYTES || expected.length !== ADMIN_PASSWORD_KEY_BITS / 8) return false

  try {
    const key = await crypto.subtle.importKey('raw', encoder.encode(password), 'PBKDF2', false, ['deriveBits'])
    const bits = await crypto.subtle.deriveBits(
      { name: 'PBKDF2', hash: 'SHA-256', salt, iterations },
      key,
      ADMIN_PASSWORD_KEY_BITS
    )
    const actual = new Uint8Array(bits)
    let diff = 0
    for (let i = 0; i < expected.length; i++) diff |= expected[i] ^ actual[i]
    return diff === 0
  } catch {
    return false
  }
}

export async function getAuthUser<E extends { Bindings: AuthBindings; Variables?: AuthVariables }>(
  c: Context<E>
): Promise<AuthUser | null> {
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
    // En production HTTPS : Secure. En mode local loopback explicite uniquement, HTTP est autorise.
    secure: (c.env as AuthBindings | undefined)?.LOCAL_MODE !== 'true',
    sameSite: 'Lax',
    path: '/',
    maxAge: maxAgeSeconds,
  })
}

export function clearSessionCookie(c: Context): void {
  setCookie(c, SESSION_COOKIE_NAME, '', {
    httpOnly: true,
    secure: (c.env as AuthBindings | undefined)?.LOCAL_MODE !== 'true',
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
