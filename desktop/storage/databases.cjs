'use strict';

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const Database = require('better-sqlite3');
const { createD1Adapter } = require('./d1-compat.cjs');

const DB_FILENAMES = Object.freeze({
  production: 'production.db',
  history: 'history.db',
});

const DEFAULT_BUSY_TIMEOUT_MS = 5000;

function validateNonEmptyString(value, name) {
  if (typeof value !== 'string' || value.trim().length === 0) {
    throw new TypeError(`${name} doit être une chaîne non vide`);
  }
}

function validateBusyTimeout(value) {
  if (!Number.isInteger(value) || value < 0) {
    throw new TypeError('busyTimeoutMs doit être un entier positif ou nul');
  }
}

/**
 * Répertoire de données par défaut : %LOCALAPPDATA%\H-MED\data sous Windows.
 * Ne jamais stocker les bases dans Program Files ni dans un dossier OneDrive.
 */
function getDefaultDataDir(env = process.env, platform = process.platform) {
  if (env && typeof env.LOCALAPPDATA === 'string' && env.LOCALAPPDATA.trim().length > 0) {
    return path.join(env.LOCALAPPDATA, 'H-MED', 'data');
  }
  if (platform === 'win32') {
    return path.join(os.homedir(), 'AppData', 'Local', 'H-MED', 'data');
  }
  return path.join(os.homedir(), '.local', 'share', 'h-med', 'data');
}

/**
 * Ouvre une base SQLite disque et impose les PRAGMAs de fiabilité H-MED :
 * WAL, foreign_keys=ON, synchronous=FULL, busy_timeout.
 */
function openDatabase(filePath, options = {}) {
  validateNonEmptyString(filePath, 'filePath');
  if (filePath === ':memory:') {
    throw new TypeError('openDatabase() attend un fichier disque (WAL requis)');
  }
  const busyTimeoutMs = options.busyTimeoutMs === undefined ? DEFAULT_BUSY_TIMEOUT_MS : options.busyTimeoutMs;
  validateBusyTimeout(busyTimeoutMs);

  const absolutePath = path.resolve(filePath);
  fs.mkdirSync(path.dirname(absolutePath), { recursive: true });

  const db = new Database(absolutePath);
  try {
    db.pragma('journal_mode = WAL');
    db.pragma('foreign_keys = ON');
    db.pragma('synchronous = FULL');
    db.pragma(`busy_timeout = ${busyTimeoutMs}`);

    const journalMode = String(db.pragma('journal_mode', { simple: true })).toLowerCase();
    const foreignKeys = Number(db.pragma('foreign_keys', { simple: true }));
    const synchronous = Number(db.pragma('synchronous', { simple: true }));
    const effectiveBusyTimeout = Number(db.pragma('busy_timeout', { simple: true }));

    if (journalMode !== 'wal') {
      throw new Error(`PRAGMA journal_mode=WAL non appliqué (obtenu: ${journalMode})`);
    }
    if (foreignKeys !== 1) {
      throw new Error('PRAGMA foreign_keys=ON non appliqué');
    }
    if (synchronous !== 2) {
      throw new Error(`PRAGMA synchronous=FULL non appliqué (obtenu: ${synchronous})`);
    }
    if (effectiveBusyTimeout !== busyTimeoutMs) {
      throw new Error(`PRAGMA busy_timeout non appliqué (obtenu: ${effectiveBusyTimeout})`);
    }
    return db;
  } catch (error) {
    try {
      if (db.open) db.close();
    } catch {
      // La base peut déjà être fermée ou invalide.
    }
    throw error;
  }
}

function openProductionDatabase(dataDir, options = {}) {
  validateNonEmptyString(dataDir, 'dataDir');
  return openDatabase(path.join(dataDir, DB_FILENAMES.production), options);
}

function openHistoryDatabase(dataDir, options = {}) {
  validateNonEmptyString(dataDir, 'dataDir');
  return openDatabase(path.join(dataDir, DB_FILENAMES.history), options);
}

/**
 * Ouvre les deux bases locales et retourne les bindings D1-compatibles
 * attendus par Hono (env.DB = production, env.D2 = historique).
 */
function openLocalDatabases(options = {}) {
  const dataDir = options.dataDir === undefined ? getDefaultDataDir() : options.dataDir;
  validateNonEmptyString(dataDir, 'dataDir');
  const productionPath = path.join(dataDir, DB_FILENAMES.production);
  const historyPath = path.join(dataDir, DB_FILENAMES.history);
  const productionDb = openProductionDatabase(dataDir, options);
  let historyDb;
  try {
    historyDb = openHistoryDatabase(dataDir, options);
  } catch (error) {
    try {
      productionDb.close();
    } catch {
      // Déjà fermée ou invalide.
    }
    throw error;
  }

  const productionAdapter = createD1Adapter(productionDb, { label: 'production' });
  const historyAdapter = createD1Adapter(historyDb, { label: 'history' });
  let closed = false;

  return {
    dataDir,
    productionPath,
    historyPath,
    productionDb,
    historyDb,
    productionAdapter,
    historyAdapter,
    DB: productionAdapter,
    D2: historyAdapter,
    env: { DB: productionAdapter, D2: historyAdapter },
    close() {
      if (closed) return;
      closed = true;
      for (const db of [productionDb, historyDb]) {
        try {
          if (db.open) db.close();
        } catch {
          // La fermeture doit continuer pour l'autre base.
        }
      }
    },
  };
}

/**
 * Contrôle d'intégrité SQLite et des clés étrangères.
 * Retourne { ok, integrity: string[], foreignKeyViolations: object[] }.
 */
function checkDatabaseIntegrity(db) {
  if (!db || typeof db.pragma !== 'function') {
    throw new TypeError('checkDatabaseIntegrity() attend une base better-sqlite3');
  }
  const integrityRows = db.pragma('integrity_check');
  const integrity = integrityRows.map((row) => String(Object.values(row)[0]));
  const foreignKeyViolations = db.pragma('foreign_key_check');
  return {
    ok: integrity.length === 1 && integrity[0] === 'ok' && foreignKeyViolations.length === 0,
    integrity,
    foreignKeyViolations,
  };
}

module.exports = {
  DB_FILENAMES,
  DEFAULT_BUSY_TIMEOUT_MS,
  getDefaultDataDir,
  openDatabase,
  openProductionDatabase,
  openHistoryDatabase,
  openLocalDatabases,
  checkDatabaseIntegrity,
};
