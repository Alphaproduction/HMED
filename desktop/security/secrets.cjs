'use strict';

/**
 * Secrets locaux H-MED — premier lancement et stockage chiffré.
 *
 * Interface injectée (safeStorage Electron / DPAPI) :
 *   { isAvailable(): boolean, encryptString(plain: string): Buffer,
 *     decryptString(ciphertext: Buffer): string }
 *
 * Aucun secret n'est journalisé par ce module. Les erreurs sont converties
 * en codes génériques afin qu'aucune valeur sensible n'apparaisse dans un log.
 */

const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');

const SECRETS_VERSION = 1;
const SESSION_SECRET_BYTES = 32;
const MAX_SECRETS_FILE_BYTES = 1024 * 1024;
const MIN_PBKDF2_ITERATIONS = 10000;
const MAX_PBKDF2_ITERATIONS = 600000;
const ADMIN_SALT_MIN_BYTES = 16;
const ADMIN_KEY_BYTES = 32;

class SecretsError extends Error {
  constructor(code) {
    super(code);
    this.name = 'SecretsError';
    this.code = code;
  }
}

function generateSessionSecret() {
  return crypto.randomBytes(SESSION_SECRET_BYTES).toString('base64url');
}

function isCanonicalBase64Url(value) {
  if (typeof value !== 'string' || !/^[A-Za-z0-9_-]+$/.test(value)) return false;
  return Buffer.from(value, 'base64url').toString('base64url') === value;
}

function decodeBase64Url(value) {
  if (!isCanonicalBase64Url(value)) return null;
  return Buffer.from(value, 'base64url');
}

/** Valide le format PBKDF2-SHA256 salé attendu par src/middleware/auth.ts. */
function validateAdminPasswordHash(hash) {
  if (typeof hash !== 'string') return false;
  const parts = hash.split('$');
  if (parts.length !== 4 || parts[0] !== 'pbkdf2-sha256') return false;
  if (!/^\d+$/.test(parts[1])) return false;
  const iterations = Number(parts[1]);
  if (!Number.isSafeInteger(iterations)
    || iterations < MIN_PBKDF2_ITERATIONS
    || iterations > MAX_PBKDF2_ITERATIONS) {
    return false;
  }
  const salt = decodeBase64Url(parts[2]);
  const key = decodeBase64Url(parts[3]);
  return Boolean(salt && key && salt.length >= ADMIN_SALT_MIN_BYTES && key.length === ADMIN_KEY_BYTES);
}

function validateSafeStorage(safeStorage) {
  if (
    !safeStorage
    || typeof safeStorage.encryptString !== 'function'
    || typeof safeStorage.decryptString !== 'function'
  ) {
    throw new SecretsError('SAFE_STORAGE_UNAVAILABLE');
  }
  // Electron expose isEncryptionAvailable() ; les doubles de test exposent isAvailable().
  const availabilityProbe = typeof safeStorage.isEncryptionAvailable === 'function'
    ? safeStorage.isEncryptionAvailable
    : (typeof safeStorage.isAvailable === 'function' ? safeStorage.isAvailable : null);
  if (!availabilityProbe) throw new SecretsError('SAFE_STORAGE_UNAVAILABLE');
  let available = false;
  try {
    available = availabilityProbe.call(safeStorage) === true;
  } catch {
    available = false;
  }
  if (!available) throw new SecretsError('SAFE_STORAGE_UNAVAILABLE');
}

function validateSecretsRecord(record) {
  if (!record || typeof record !== 'object') throw new SecretsError('SECRETS_CORRUPT');
  if (record.version !== SECRETS_VERSION) throw new SecretsError('SECRETS_CORRUPT');
  const sessionBytes = decodeBase64Url(record.sessionSecret);
  if (!sessionBytes || sessionBytes.length !== SESSION_SECRET_BYTES) {
    throw new SecretsError('SECRETS_CORRUPT');
  }
  if (!validateAdminPasswordHash(record.adminPasswordHash)) {
    throw new SecretsError('SECRETS_CORRUPT');
  }
  if (typeof record.createdAt !== 'string' || Number.isNaN(Date.parse(record.createdAt))) {
    throw new SecretsError('SECRETS_CORRUPT');
  }
  return Object.freeze({
    version: SECRETS_VERSION,
    sessionSecret: record.sessionSecret,
    adminPasswordHash: record.adminPasswordHash,
    createdAt: record.createdAt,
  });
}

function readSecretsFile(filePath, safeStorage) {
  let raw;
  try {
    const stat = fs.statSync(filePath);
    if (!stat.isFile() || stat.size > MAX_SECRETS_FILE_BYTES) throw new SecretsError('SECRETS_CORRUPT');
    raw = fs.readFileSync(filePath, 'utf8');
  } catch (error) {
    if (error instanceof SecretsError) throw error;
    throw new SecretsError('SECRETS_READ_FAILED');
  }
  let envelope;
  try {
    envelope = JSON.parse(raw);
  } catch {
    throw new SecretsError('SECRETS_CORRUPT');
  }
  if (
    !envelope
    || envelope.version !== SECRETS_VERSION
    || envelope.protection !== 'safeStorage'
    || typeof envelope.ciphertext !== 'string'
    || envelope.ciphertext.length === 0
  ) {
    throw new SecretsError('SECRETS_CORRUPT');
  }
  const ciphertext = Buffer.from(envelope.ciphertext, 'base64');
  if (ciphertext.length === 0) throw new SecretsError('SECRETS_CORRUPT');
  let plaintext;
  try {
    plaintext = safeStorage.decryptString(ciphertext);
  } catch {
    throw new SecretsError('SECRETS_CORRUPT');
  }
  let parsed;
  try {
    parsed = JSON.parse(plaintext);
  } catch {
    throw new SecretsError('SECRETS_CORRUPT');
  }
  return validateSecretsRecord(parsed);
}

function writeSecretsFile(filePath, safeStorage, record) {
  let ciphertext;
  try {
    ciphertext = safeStorage.encryptString(JSON.stringify(record));
  } catch {
    throw new SecretsError('SECRETS_ENCRYPT_FAILED');
  }
  if (!Buffer.isBuffer(ciphertext) || ciphertext.length === 0) {
    throw new SecretsError('SECRETS_ENCRYPT_FAILED');
  }
  const envelope = JSON.stringify({
    version: SECRETS_VERSION,
    protection: 'safeStorage',
    ciphertext: ciphertext.toString('base64'),
  });
  const dir = path.dirname(filePath);
  const tmpPath = path.join(
    dir,
    `.${path.basename(filePath)}.${process.pid}.${crypto.randomBytes(6).toString('hex')}.tmp`
  );
  try {
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(tmpPath, envelope, { encoding: 'utf8', mode: 0o600, flag: 'wx' });
    fs.renameSync(tmpPath, filePath);
  } catch {
    try { fs.rmSync(tmpPath, { force: true }); } catch { /* rien à nettoyer */ }
    throw new SecretsError('SECRETS_WRITE_FAILED');
  }
}

function toIsoDate(now) {
  const value = typeof now === 'function' ? now() : Date.now();
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) throw new SecretsError('INVALID_CLOCK');
  return date.toISOString();
}

/**
 * Charge les secrets locaux ou les provisionne au premier lancement.
 * Le hash admin est délégué à createAdminHash() ; aucun mot de passe n'est
 * stocké ni reçu ici en clair.
 */
async function ensureLocalSecrets(options = {}) {
  const { filePath, safeStorage, createAdminHash, now } = options;
  if (typeof filePath !== 'string' || filePath.length === 0) {
    throw new SecretsError('INVALID_SECRETS_PATH');
  }
  validateSafeStorage(safeStorage);

  if (fs.existsSync(filePath)) {
    const record = readSecretsFile(filePath, safeStorage);
    return Object.freeze({ ...record, created: false });
  }

  if (typeof createAdminHash !== 'function') {
    throw new SecretsError('ADMIN_PROVISIONING_REQUIRED');
  }
  let adminPasswordHash;
  try {
    adminPasswordHash = await createAdminHash();
  } catch {
    throw new SecretsError('ADMIN_HASH_GENERATION_FAILED');
  }
  if (!validateAdminPasswordHash(adminPasswordHash)) {
    throw new SecretsError('INVALID_ADMIN_HASH');
  }
  const record = {
    version: SECRETS_VERSION,
    sessionSecret: generateSessionSecret(),
    adminPasswordHash,
    createdAt: toIsoDate(now),
  };
  writeSecretsFile(filePath, safeStorage, record);
  return Object.freeze({ ...record, created: true });
}

module.exports = {
  SecretsError,
  SECRETS_VERSION,
  MIN_PBKDF2_ITERATIONS,
  MAX_PBKDF2_ITERATIONS,
  generateSessionSecret,
  validateAdminPasswordHash,
  ensureLocalSecrets,
};
