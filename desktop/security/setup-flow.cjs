'use strict';

/**
 * Assistant premier lancement H-MED — validation, provisioning et relecture
 * des secrets locaux. Aucun mot de passe, hash ou secret n'est journalisé ni
 * renvoyé dans les erreurs publiques.
 */

const fs = require('node:fs');
const { ensureLocalSecrets, SecretsError } = require('./secrets.cjs');

const ADMIN_PASSWORD_MIN_LENGTH = 12;
const ADMIN_PASSWORD_MAX_LENGTH = 1024;

const MESSAGES = Object.freeze({
  SETUP_PASSWORD_REQUIRED: 'Le mot de passe est requis.',
  SETUP_PASSWORD_TOO_SHORT: 'Le mot de passe doit contenir au moins 12 caractères.',
  SETUP_PASSWORD_TOO_LONG: 'Le mot de passe est trop long.',
  SETUP_PASSWORD_MISMATCH: 'Les deux mots de passe ne correspondent pas.',
  SAFE_STORAGE_UNAVAILABLE: 'Le stockage sécurisé Windows est indisponible. Configuration impossible.',
  SETUP_ALREADY_PROVISIONED: 'Le compte administrateur est déjà configuré.',
  SETUP_IN_PROGRESS: 'Création du compte administrateur déjà en cours.',
  PROVISIONING_UNAVAILABLE: 'Le module de configuration est indisponible.',
  ADMIN_HASH_GENERATION_FAILED: 'Impossible de générer le hash administrateur.',
  INVALID_ADMIN_HASH: 'Le hash administrateur généré est invalide.',
  SECRETS_CORRUPT: 'Le coffre de secrets local est corrompu ou illisible.',
  SETUP_REQUIRED: 'Le compte administrateur doit être configuré.',
  SETUP_FAILED: 'Création du compte administrateur impossible.',
});

class SetupFlowError extends Error {
  constructor(code) {
    super(code);
    this.name = 'SetupFlowError';
    this.code = Object.prototype.hasOwnProperty.call(MESSAGES, code) ? code : 'SETUP_FAILED';
  }
}

function setupError(code) {
  return new SetupFlowError(code);
}

function publicSetupError(error) {
  const code = error && typeof error.code === 'string'
    && Object.prototype.hasOwnProperty.call(MESSAGES, error.code)
    ? error.code
    : 'SETUP_FAILED';
  return Object.freeze({
    ok: false,
    errorCode: code,
    message: MESSAGES[code],
  });
}

function mapProvisioningError(error, loadingExisting = false) {
  if (error instanceof SetupFlowError) return error;
  const code = error && typeof error.code === 'string' ? error.code : '';
  if (code === 'SAFE_STORAGE_UNAVAILABLE') return setupError('SAFE_STORAGE_UNAVAILABLE');
  if (code === 'ADMIN_HASH_GENERATION_FAILED') return setupError('ADMIN_HASH_GENERATION_FAILED');
  if (code === 'INVALID_ADMIN_HASH') return setupError('INVALID_ADMIN_HASH');
  if (code === 'SECRETS_CORRUPT' && loadingExisting) return setupError('SECRETS_CORRUPT');
  return setupError('SETUP_FAILED');
}

/** Vérifie que le coffre chiffré Windows/Electron est disponible AVANT toute saisie. */
function assertSafeStorageAvailable(safeStorage) {
  let available = false;
  try {
    const probe = safeStorage && (
      typeof safeStorage.isEncryptionAvailable === 'function'
        ? safeStorage.isEncryptionAvailable
        : (typeof safeStorage.isAvailable === 'function' ? safeStorage.isAvailable : null)
    );
    available = Boolean(
      safeStorage
      && probe
      && typeof safeStorage.encryptString === 'function'
      && typeof safeStorage.decryptString === 'function'
      && probe.call(safeStorage) === true
    );
  } catch {
    available = false;
  }
  if (!available) throw setupError('SAFE_STORAGE_UNAVAILABLE');
  return true;
}

function validateAdminSetupPassword(password, confirmation) {
  if (typeof password !== 'string' || password.length === 0 || password.trim().length === 0) {
    throw setupError('SETUP_PASSWORD_REQUIRED');
  }
  const length = Array.from(password).length;
  if (length < ADMIN_PASSWORD_MIN_LENGTH) throw setupError('SETUP_PASSWORD_TOO_SHORT');
  if (length > ADMIN_PASSWORD_MAX_LENGTH) throw setupError('SETUP_PASSWORD_TOO_LONG');
  if (typeof confirmation !== 'string' || confirmation !== password) {
    throw setupError('SETUP_PASSWORD_MISMATCH');
  }
  return true;
}

/**
 * Première création : valide la politique, calcule le hash via le callback
 * fourni par le bundle (jamais ici de hash en dur), génère SESSION_SECRET et
 * stocke le tout chiffré via safeStorage.
 */
async function provisionLocalSecrets(options = {}) {
  const { password, confirmation, secretsPath, safeStorage, provisionAdminHash, now } = options;
  assertSafeStorageAvailable(safeStorage);
  if (typeof secretsPath !== 'string' || secretsPath.length === 0) {
    throw setupError('SETUP_FAILED');
  }
  if (fs.existsSync(secretsPath)) throw setupError('SETUP_ALREADY_PROVISIONED');
  validateAdminSetupPassword(password, confirmation);
  if (typeof provisionAdminHash !== 'function') throw setupError('PROVISIONING_UNAVAILABLE');
  try {
    return await ensureLocalSecrets({
      filePath: secretsPath,
      safeStorage,
      createAdminHash: () => provisionAdminHash(password),
      now,
    });
  } catch (error) {
    throw mapProvisioningError(error);
  }
}

/** Redémarrage : relit le coffre existant sans redemander ni recalculer le mot de passe. */
async function loadExistingLocalSecrets(options = {}) {
  const { secretsPath, safeStorage } = options;
  assertSafeStorageAvailable(safeStorage);
  if (typeof secretsPath !== 'string' || secretsPath.length === 0) {
    throw setupError('SETUP_FAILED');
  }
  if (!fs.existsSync(secretsPath)) throw setupError('SETUP_REQUIRED');
  try {
    return await ensureLocalSecrets({ filePath: secretsPath, safeStorage });
  } catch (error) {
    throw mapProvisioningError(error, true);
  }
}

/**
 * Contrôleur IPC du setup : sérialise les demandes, n'accepte qu'une
 * création, et ne renvoie que {ok:true} ou une erreur publique générique.
 */
function createSetupProvisioner(options = {}) {
  const { secretsPath, safeStorage, provisionAdminHash, now, onProvisioned } = options;
  let provisioned = false;
  let inFlight = false;

  async function handleRequest(payload) {
    if (inFlight) return publicSetupError(setupError('SETUP_IN_PROGRESS'));
    if (provisioned) return publicSetupError(setupError('SETUP_ALREADY_PROVISIONED'));
    if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
      return publicSetupError(setupError('SETUP_FAILED'));
    }
    inFlight = true;
    try {
      const secrets = await provisionLocalSecrets({
        password: payload.password,
        confirmation: payload.confirmation,
        secretsPath,
        safeStorage,
        provisionAdminHash,
        now,
      });
      provisioned = true;
      if (typeof onProvisioned === 'function') {
        try { onProvisioned(secrets); } catch { /* le démarrage gère ses propres erreurs */ }
      }
      return Object.freeze({ ok: true });
    } catch (error) {
      return publicSetupError(error);
    } finally {
      inFlight = false;
    }
  }

  return Object.freeze({
    handleRequest,
    isProvisioned: () => provisioned,
  });
}

module.exports = {
  SetupFlowError,
  SecretsError,
  ADMIN_PASSWORD_MIN_LENGTH,
  ADMIN_PASSWORD_MAX_LENGTH,
  MESSAGES,
  validateAdminSetupPassword,
  assertSafeStorageAvailable,
  publicSetupError,
  provisionLocalSecrets,
  loadExistingLocalSecrets,
  createSetupProvisioner,
};
