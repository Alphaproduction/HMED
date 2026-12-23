'use strict';

const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');

const MIGRATIONS_TABLE = 'schema_migrations';

const DEFAULT_MIGRATIONS_DIRS = Object.freeze({
  production: path.resolve(__dirname, '..', 'migrations', 'production'),
  history: path.resolve(__dirname, '..', 'migrations', 'history'),
});

function compareVersions(a, b) {
  if (a < b) return -1;
  if (a > b) return 1;
  return 0;
}

function normalizeLineEndings(content) {
  if (Buffer.isBuffer(content)) {
    const normalized = Buffer.allocUnsafe(content.length);
    let length = 0;
    for (let i = 0; i < content.length; i += 1) {
      if (content[i] === 0x0d && content[i + 1] === 0x0a) {
        normalized[length] = 0x0a;
        i += 1;
      } else {
        normalized[length] = content[i];
      }
      length += 1;
    }
    return normalized.subarray(0, length);
  }
  return content.replace(/\r\n/g, '\n');
}

function computeChecksum(content) {
  if (typeof content !== 'string' && !Buffer.isBuffer(content)) {
    throw new TypeError('computeChecksum() attend une chaîne ou un Buffer');
  }
  // Les migrations sont appliquées avec leurs octets LF ; on normalise CRLF -> LF
  // pour que le checksum reste identique quel que soit le checkout Git.
  return crypto.createHash('sha256').update(normalizeLineEndings(content)).digest('hex');
}

function ensureMigrationsTable(db) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS ${MIGRATIONS_TABLE} (
      version TEXT PRIMARY KEY,
      checksum TEXT NOT NULL,
      applied_at TEXT NOT NULL
    );
  `);
}

function loadMigrationFiles(migrationsDir) {
  if (typeof migrationsDir !== 'string' || migrationsDir.trim().length === 0) {
    throw new TypeError('Le répertoire de migrations doit être une chaîne non vide');
  }
  let stat;
  try {
    stat = fs.statSync(migrationsDir);
  } catch (error) {
    const wrapped = new Error(`Répertoire de migrations introuvable : ${migrationsDir}`);
    wrapped.code = 'MIGRATION_DIR_NOT_FOUND';
    wrapped.cause = error;
    throw wrapped;
  }
  if (!stat.isDirectory()) {
    const wrapped = new Error(`Le chemin de migrations n'est pas un répertoire : ${migrationsDir}`);
    wrapped.code = 'MIGRATION_DIR_NOT_FOUND';
    throw wrapped;
  }

  const filenames = fs
    .readdirSync(migrationsDir, { withFileTypes: true })
    .filter((entry) => entry.isFile() && entry.name.toLowerCase().endsWith('.sql'))
    .map((entry) => entry.name)
    .sort(compareVersions);

  const seen = new Set();
  return filenames.map((filename) => {
    const version = filename.slice(0, -4);
    if (!version) {
      const error = new Error(`Nom de migration invalide : ${filename}`);
      error.code = 'MIGRATION_INVALID_NAME';
      throw error;
    }
    if (seen.has(version)) {
      const error = new Error(`Version de migration dupliquée : ${version}`);
      error.code = 'MIGRATION_DUPLICATE_VERSION';
      throw error;
    }
    seen.add(version);
    const filePath = path.join(migrationsDir, filename);
    const buffer = fs.readFileSync(filePath);
    return {
      version,
      filename,
      filePath,
      sql: buffer.toString('utf8'),
      checksum: computeChecksum(buffer),
    };
  });
}

function schemaMigrationsTableExists(db) {
  const row = db
    .prepare("SELECT 1 AS present FROM sqlite_master WHERE type = 'table' AND name = ?")
    .get(MIGRATIONS_TABLE);
  return Boolean(row);
}

function getAppliedMigrations(db) {
  if (!schemaMigrationsTableExists(db)) return [];
  return db
    .prepare(`SELECT version, checksum, applied_at FROM ${MIGRATIONS_TABLE} ORDER BY version ASC`)
    .all()
    .map((row) => ({ version: row.version, checksum: row.checksum, applied_at: row.applied_at }));
}

function getMigrationStatus(db, migrationsDir) {
  const files = loadMigrationFiles(migrationsDir);
  const appliedRows = getAppliedMigrations(db);
  const appliedByVersion = new Map(appliedRows.map((row) => [row.version, row]));
  const fileVersions = new Set(files.map((file) => file.version));

  return {
    applied: appliedRows,
    pending: files.filter((file) => !appliedByVersion.has(file.version)).map((file) => file.version),
    drifted: files
      .filter((file) => {
        const applied = appliedByVersion.get(file.version);
        return applied && applied.checksum !== file.checksum;
      })
      .map((file) => file.version),
    missingFiles: appliedRows.filter((row) => !fileVersions.has(row.version)).map((row) => row.version),
    currentVersion: appliedRows.length > 0 ? appliedRows[appliedRows.length - 1].version : null,
  };
}

function migrationError(code, message, version, cause) {
  const error = new Error(message);
  error.code = code;
  if (version !== undefined) error.version = version;
  if (cause !== undefined) error.cause = cause;
  return error;
}

/**
 * Applique les migrations .sql d'un répertoire, dans l'ordre lexicographique.
 * Chaque migration est atomique (SQL + ligne schema_migrations dans la même
 * transaction). L'opération est idempotente ; une dérive de checksum, un
 * fichier appliqué disparu ou une migration hors ordre font échouer avant
 * toute nouvelle écriture.
 *
 * @returns {{ applied: string[], skipped: string[], currentVersion: string|null }}
 */
function applyMigrations(db, migrationsDir, options = {}) {
  if (!db || typeof db.exec !== 'function' || typeof db.prepare !== 'function' || typeof db.transaction !== 'function') {
    throw new TypeError('applyMigrations() attend une base better-sqlite3 ouverte');
  }
  const allowOutOfOrder = Boolean(options.allowOutOfOrder);
  const allowMissingFiles = Boolean(options.allowMissingFiles);
  const files = loadMigrationFiles(migrationsDir);

  ensureMigrationsTable(db);
  const appliedRows = getAppliedMigrations(db);
  const appliedByVersion = new Map(appliedRows.map((row) => [row.version, row]));
  const fileVersions = new Set(files.map((file) => file.version));

  if (!allowMissingFiles) {
    const missing = appliedRows.filter((row) => !fileVersions.has(row.version));
    if (missing.length > 0) {
      throw migrationError(
        'MIGRATION_MISSING_FILE',
        `Migration(s) appliquée(s) introuvable(s) dans ${migrationsDir} : ${missing.map((row) => row.version).join(', ')}`
      );
    }
  }

  for (const file of files) {
    const applied = appliedByVersion.get(file.version);
    if (applied && applied.checksum !== file.checksum) {
      throw migrationError(
        'MIGRATION_CHECKSUM_MISMATCH',
        `Checksum modifié pour la migration ${file.version} : appliqué ${applied.checksum}, fichier ${file.checksum}`,
        file.version
      );
    }
  }

  let currentVersion = appliedRows.length > 0 ? appliedRows[appliedRows.length - 1].version : null;
  const pending = files.filter((file) => !appliedByVersion.has(file.version));

  if (!allowOutOfOrder && currentVersion !== null) {
    const outOfOrder = pending.filter((file) => compareVersions(file.version, currentVersion) < 0);
    if (outOfOrder.length > 0) {
      throw migrationError(
        'MIGRATION_OUT_OF_ORDER',
        `Migration(s) non appliquée(s) antérieure(s) à ${currentVersion} : ${outOfOrder.map((file) => file.version).join(', ')}`
      );
    }
  }

  const applied = [];
  const skipped = files
    .filter((file) => appliedByVersion.has(file.version))
    .map((file) => file.version);

  const insertMigration = db.prepare(
    `INSERT INTO ${MIGRATIONS_TABLE} (version, checksum, applied_at) VALUES (?, ?, ?)`
  );

  for (const file of pending) {
    const migrate = db.transaction(() => {
      db.exec(file.sql);
      insertMigration.run(file.version, file.checksum, new Date().toISOString());
    });
    try {
      migrate();
    } catch (error) {
      throw migrationError(
        'MIGRATION_FAILED',
        `Échec de la migration ${file.version} : ${error.message}`,
        file.version,
        error
      );
    }
    applied.push(file.version);
    currentVersion = file.version;
  }

  return {
    applied,
    skipped,
    currentVersion,
  };
}

function applyProductionMigrations(db, options = {}) {
  return applyMigrations(db, DEFAULT_MIGRATIONS_DIRS.production, options);
}

function applyHistoryMigrations(db, options = {}) {
  return applyMigrations(db, DEFAULT_MIGRATIONS_DIRS.history, options);
}

module.exports = {
  MIGRATIONS_TABLE,
  DEFAULT_MIGRATIONS_DIRS,
  computeChecksum,
  ensureMigrationsTable,
  loadMigrationFiles,
  getAppliedMigrations,
  getMigrationStatus,
  applyMigrations,
  runMigrations: applyMigrations,
  applyProductionMigrations,
  applyHistoryMigrations,
};
