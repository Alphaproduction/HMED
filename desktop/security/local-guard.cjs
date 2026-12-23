'use strict';

/**
 * Garde locale H-MED : jeton 256 bits par lancement, Host/Origin exacts,
 * aucune CORS. Le jeton n'est jamais accepté hors de l'en-tête dédié.
 */

const crypto = require('node:crypto');

const LOCAL_TOKEN_HEADER = 'x-hmed-local-token';
const TOKEN_BYTES = 32; // 256 bits
const DEFAULT_TOKEN_TTL_MS = 12 * 60 * 60 * 1000;

function codedError(code) {
  const error = new Error(code);
  error.code = code;
  return error;
}

/** Génère un jeton de 256 bits, encodé en base64url sans padding. */
function generateLocalToken() {
  return crypto.randomBytes(TOKEN_BYTES).toString('base64url');
}

function decodeCanonicalToken(value) {
  if (Buffer.isBuffer(value)) return Buffer.from(value);
  if (typeof value !== 'string' || !/^[A-Za-z0-9_-]+$/.test(value)) return null;
  const bytes = Buffer.from(value, 'base64url');
  if (bytes.toString('base64url') !== value) return null;
  return bytes;
}

/**
 * Compare deux jetons en temps constant (via SHA-256 + timingSafeEqual),
 * sans révéler la longueur exacte par retour anticipé sur le contenu.
 */
function constantTimeTokenEqual(provided, expected) {
  const a = decodeCanonicalToken(provided);
  const b = decodeCanonicalToken(expected);
  if (!a || !b) return false;
  const digestA = crypto.createHash('sha256').update(a).digest();
  const digestB = crypto.createHash('sha256').update(b).digest();
  const sameDigest = crypto.timingSafeEqual(digestA, digestB);
  return sameDigest && a.length === b.length;
}

function reject(status, code) {
  return Object.freeze({
    ok: false,
    status,
    code,
    error: status === 401 ? 'Unauthorized' : 'Forbidden',
  });
}

/**
 * @param {object} options
 * @param {string|Buffer} options.token jeton de 32 octets (base64url ou Buffer)
 * @param {number} [options.ttlMs]
 * @param {() => number} [options.now]
 */
function createLocalGuard(options = {}) {
  const tokenBytes = decodeCanonicalToken(options.token);
  if (!tokenBytes || tokenBytes.length !== TOKEN_BYTES) {
    throw codedError('INVALID_LOCAL_TOKEN');
  }
  const ttlMs = options.ttlMs === undefined ? DEFAULT_TOKEN_TTL_MS : options.ttlMs;
  if (!Number.isFinite(ttlMs) || ttlMs <= 0) {
    throw codedError('INVALID_LOCAL_TTL');
  }
  const clock = typeof options.now === 'function' ? options.now : Date.now;
  const nowMs = Number(clock());
  if (!Number.isFinite(nowMs)) throw codedError('INVALID_CLOCK');
  const expectedToken = tokenBytes.toString('base64url');
  const expiresAt = nowMs + ttlMs;

  function verify(request, context = {}) {
    const port = context.port;
    if (!Number.isInteger(port) || port < 1 || port > 65535) {
      throw codedError('INVALID_SERVER_PORT');
    }
    const headers = request && typeof request.headers === 'object' && request.headers !== null
      ? request.headers
      : {};
    const method = String((request && request.method) || 'GET').toUpperCase();
    const currentMs = context.now !== undefined ? Number(context.now) : Number(clock());

    // 1. Host strict : 127.0.0.1:<port> uniquement (pas localhost, pas ::1).
    const host = headers.host;
    if (typeof host !== 'string' || host !== `127.0.0.1:${port}`) {
      return reject(403, 'BAD_HOST');
    }

    // 2. Origin, si présent, doit être exactement l'origine loopback servie.
    const origin = headers.origin;
    if (origin !== undefined) {
      if (typeof origin !== 'string' || origin !== `http://127.0.0.1:${port}`) {
        return reject(403, 'BAD_ORIGIN');
      }
    }

    // 3. Fetch Metadata : seules les requêtes same-origin ou initiées par l'utilisateur.
    const fetchSite = headers['sec-fetch-site'];
    if (fetchSite !== undefined && fetchSite !== 'same-origin' && fetchSite !== 'none') {
      return reject(403, 'CROSS_SITE');
    }

    // 4. Aucune CORS : toute préflight ou requête CORS est refusée.
    if (
      method === 'OPTIONS'
      || headers['access-control-request-method'] !== undefined
      || headers['access-control-request-headers'] !== undefined
    ) {
      return reject(403, 'CORS_PREFLIGHT');
    }

    // 5. Jeton uniquement dans l'en-tête dédié (jamais query, cookie ou Authorization).
    const provided = headers[LOCAL_TOKEN_HEADER];
    if (provided === undefined || provided === null || provided === '') {
      return reject(401, 'TOKEN_MISSING');
    }
    if (typeof provided !== 'string' || !constantTimeTokenEqual(provided, expectedToken)) {
      return reject(401, 'TOKEN_INVALID');
    }
    if (!Number.isFinite(currentMs) || currentMs >= expiresAt) {
      return reject(401, 'TOKEN_EXPIRED');
    }
    return Object.freeze({ ok: true });
  }

  return Object.freeze({
    tokenHeader: LOCAL_TOKEN_HEADER,
    expiresAt,
    ttlMs,
    verify,
  });
}

module.exports = {
  LOCAL_TOKEN_HEADER,
  TOKEN_BYTES,
  DEFAULT_TOKEN_TTL_MS,
  generateLocalToken,
  constantTimeTokenEqual,
  createLocalGuard,
};
