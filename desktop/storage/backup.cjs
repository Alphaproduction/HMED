'use strict';

const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const Database = require('better-sqlite3');
const { checkDatabaseIntegrity } = require('./databases.cjs');

function quoteIdent(name) {
  return `"${String(name).replace(/"/g, '""')}"`;
}

function backupError(code, message, cause) {
  const error = new Error(message);
  error.code = code;
  if (cause !== undefined) error.cause = cause;
  return error;
}

function validatePath(value, name) {
  if (typeof value !== 'string' || value.trim().length === 0) {
    throw new TypeError(`${name} doit être une chaîne non vide`);
  }
}

function sha256File(filePath) {
  const hash = crypto.createHash('sha256');
  const fd = fs.openSync(filePath, 'r');
  const buffer = Buffer.allocUnsafe(1024 * 1024);
  try {
    let bytesRead;
    while ((bytesRead = fs.readSync(fd, buffer, 0, buffer.length, null)) > 0) {
      hash.update(buffer.subarray(0, bytesRead));
    }
  } finally {
    fs.closeSync(fd);
  }
  return hash.digest('hex');
}

function removeSqliteSidecars(filePath) {
  for (const suffix of ['-wal', '-shm', '-journal']) {
    try {
      fs.rmSync(`${filePath}${suffix}`, { force: true });
    } catch {
      // Nettoyage best-effort des fichiers annexes SQLite.
    }
  }
}

function makeSiblingTempPath(targetPath, marker) {
  return path.join(
    path.dirname(targetPath),
    `.${path.basename(targetPath)}.${marker}-${process.pid}-${crypto.randomBytes(6).toString('hex')}`
  );
}

/**
 * Vérifie une sauvegarde SQLite hors ligne, en lecture seule.
 * Retourne un rapport (ok=false en cas de corruption ou d'empreinte différente)
 * sans jamais modifier le fichier.
 */
function verifyBackup(filePath, options = {}) {
  validatePath(filePath, 'filePath');
  const absolutePath = path.resolve(filePath);
  let stat;
  try {
    stat = fs.statSync(absolutePath);
  } catch (error) {
    throw backupError('BACKUP_NOT_FOUND', `Sauvegarde introuvable : ${absolutePath}`, error);
  }
  if (!stat.isFile()) {
    throw backupError('BACKUP_NOT_FOUND', `La sauvegarde n’est pas un fichier : ${absolutePath}`);
  }

  const sha256 = sha256File(absolutePath);
  const sha256Matches =
    options.expectedSha256 === undefined ? true : options.expectedSha256 === sha256;
  let db;
  try {
    db = new Database(absolutePath, { readonly: true, fileMustExist: true });
    const integrity = checkDatabaseIntegrity(db);
    const tables = {};
    const tableNames = db
      .prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name")
      .all();
    for (const { name } of tableNames) {
      tables[name] = Number(
        db.prepare(`SELECT COUNT(*) AS count FROM ${quoteIdent(name)}`).get().count
      ) || 0;
    }
    return {
      ok: integrity.ok && sha256Matches,
      filePath: absolutePath,
      sha256,
      sha256Matches,
      sizeBytes: stat.size,
      integrity: integrity.integrity,
      foreignKeyViolations: integrity.foreignKeyViolations,
      tables,
      error: null,
    };
  } catch (error) {
    return {
      ok: false,
      filePath: absolutePath,
      sha256,
      sha256Matches,
      sizeBytes: stat.size,
      integrity: [],
      foreignKeyViolations: [],
      tables: {},
      error: error.message,
    };
  } finally {
    if (db) {
      try {
        if (db.open) db.close();
      } catch {
        // Fermeture best-effort.
      }
    }
  }
}

/**
 * Sauvegarde à chaud cohérente via l'API backup() de better-sqlite3.
 * Écrit dans un fichier temporaire, vérifie intégrité + clés étrangères,
 * puis renomme atomiquement vers la destination.
 */
async function backupDatabase(db, destinationPath, options = {}) {
  if (!db || typeof db.backup !== 'function') {
    throw new TypeError('backupDatabase() attend une base better-sqlite3 ouverte');
  }
  validatePath(destinationPath, 'destinationPath');
  const absoluteDestination = path.resolve(destinationPath);
  const overwrite = Boolean(options.overwrite);
  if (fs.existsSync(absoluteDestination) && !overwrite) {
    throw backupError(
      'BACKUP_EXISTS',
      `La destination de sauvegarde existe déjà (overwrite requis) : ${absoluteDestination}`
    );
  }
  fs.mkdirSync(path.dirname(absoluteDestination), { recursive: true });
  const tempPath = makeSiblingTempPath(absoluteDestination, 'backup-tmp');

  try {
    await db.backup(tempPath);
    const verified = verifyBackup(tempPath);
    if (!verified.ok) {
      throw backupError(
        'BACKUP_VERIFICATION_FAILED',
        `Sauvegarde générée invalide : ${verified.error || verified.integrity.join('; ')}`
      );
    }
    if (fs.existsSync(absoluteDestination) && overwrite) {
      fs.rmSync(absoluteDestination, { force: true });
    }
    fs.renameSync(tempPath, absoluteDestination);
    return {
      filePath: absoluteDestination,
      database: options.database || 'generic',
      createdAt: new Date().toISOString(),
      sha256: verified.sha256,
      sizeBytes: verified.sizeBytes,
      integrity: 'ok',
      foreignKeyViolations: verified.foreignKeyViolations.length,
      tables: verified.tables,
    };
  } catch (error) {
    try {
      fs.rmSync(tempPath, { force: true });
    } catch {
      // Nettoyage best-effort.
    }
    throw error;
  }
}

/**
 * Restauration vérifiée d'une sauvegarde vers un chemin cible.
 * La cible doit être fermée (aucune connexion SQLite ouverte). La sauvegarde
 * est d'abord vérifiée, copiée dans un fichier temporaire du même répertoire,
 * vérifiée à nouveau, puis installée par renommage atomique. En cas d'échec,
 * la cible préexistante n'est pas modifiée.
 */
function restoreDatabase(backupPath, targetPath, options = {}) {
  validatePath(backupPath, 'backupPath');
  validatePath(targetPath, 'targetPath');
  const absoluteBackup = path.resolve(backupPath);
  const absoluteTarget = path.resolve(targetPath);
  const overwrite = Boolean(options.overwrite);

  if (!fs.existsSync(absoluteBackup) || !fs.statSync(absoluteBackup).isFile()) {
    throw backupError('BACKUP_NOT_FOUND', `Sauvegarde introuvable : ${absoluteBackup}`);
  }
  if (fs.existsSync(absoluteTarget) && !overwrite) {
    throw backupError(
      'RESTORE_TARGET_EXISTS',
      `La cible existe déjà (overwrite requis) : ${absoluteTarget}`
    );
  }

  const sourceCheck = verifyBackup(
    absoluteBackup,
    options.expectedSha256 === undefined ? {} : { expectedSha256: options.expectedSha256 }
  );
  if (!sourceCheck.ok) {
    if (!sourceCheck.sha256Matches) {
      throw backupError(
        'RESTORE_CHECKSUM_MISMATCH',
        `Empreinte SHA-256 incorrecte pour la sauvegarde : ${absoluteBackup}`
      );
    }
    throw backupError(
      'RESTORE_INVALID_BACKUP',
      `Sauvegarde invalide ou corrompue (intégrité) : ${sourceCheck.error || sourceCheck.integrity.join('; ')}`
    );
  }

  fs.mkdirSync(path.dirname(absoluteTarget), { recursive: true });
  const tempPath = makeSiblingTempPath(absoluteTarget, 'restore-tmp');
  const oldPath = makeSiblingTempPath(absoluteTarget, 'old');
  let movedOld = false;
  let installed = false;

  try {
    fs.copyFileSync(absoluteBackup, tempPath, fs.constants.COPYFILE_EXCL);
    const copyCheck = verifyBackup(tempPath, { expectedSha256: sourceCheck.sha256 });
    removeSqliteSidecars(tempPath);
    if (!copyCheck.ok || copyCheck.sha256 !== sourceCheck.sha256) {
      throw backupError('RESTORE_COPY_INVALID', 'La copie temporaire de restauration est invalide');
    }

    if (fs.existsSync(absoluteTarget)) {
      try {
        fs.renameSync(absoluteTarget, oldPath);
      } catch (error) {
        throw backupError(
          'RESTORE_TARGET_LOCKED',
          `Impossible de déplacer la base cible (fermez toutes les connexions SQLite) : ${absoluteTarget}`,
          error
        );
      }
      movedOld = true;
      for (const suffix of ['-wal', '-shm', '-journal']) {
        try {
          fs.rmSync(`${absoluteTarget}${suffix}`, { force: true });
        } catch {
          // Les fichiers annexes résiduels sont best-effort.
        }
      }
    }

    fs.renameSync(tempPath, absoluteTarget);
    installed = true;

    if (movedOld) {
      fs.rmSync(oldPath, { force: true });
      movedOld = false;
    }

    return {
      targetPath: absoluteTarget,
      restoredFrom: absoluteBackup,
      restoredAt: new Date().toISOString(),
      sha256: sourceCheck.sha256,
      sizeBytes: sourceCheck.sizeBytes,
      integrity: sourceCheck.integrity[0] || 'ok',
      foreignKeyViolations: sourceCheck.foreignKeyViolations.length,
      tables: sourceCheck.tables,
    };
  } catch (error) {
    try {
      fs.rmSync(tempPath, { force: true });
      removeSqliteSidecars(tempPath);
    } catch {
      // Nettoyage best-effort.
    }
    if (movedOld && !installed) {
      try {
        if (!fs.existsSync(absoluteTarget) && fs.existsSync(oldPath)) {
          fs.renameSync(oldPath, absoluteTarget);
          movedOld = false;
        }
      } catch {
        // L'ancienne cible reste dans oldPath pour récupération manuelle.
      }
    }
    throw error;
  } finally {
    if (installed && movedOld) {
      try {
        fs.rmSync(oldPath, { force: true });
      } catch {
        // Nettoyage best-effort.
      }
    }
  }
}

module.exports = {
  sha256File,
  verifyBackup,
  backupDatabase,
  restoreDatabase,
};
