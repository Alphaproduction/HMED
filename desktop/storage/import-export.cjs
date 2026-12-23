'use strict';

const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const { checkDatabaseIntegrity } = require('./databases.cjs');

const EXPORT_FORMAT = 'hmed-export-v1';
const INTERNAL_TABLES = new Set(['schema_migrations', 'sqlite_sequence', 'd1_migrations']);

function isPlainObject(value) {
  if (value === null || typeof value !== 'object') return false;
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

function quoteIdent(name) {
  return `"${String(name).replace(/"/g, '""')}"`;
}

function isInternalTable(name) {
  return (
    INTERNAL_TABLES.has(name) ||
    name.startsWith('sqlite_') ||
    name.startsWith('_cf_')
  );
}

function sha256File(filePath) {
  return crypto.createHash('sha256').update(fs.readFileSync(filePath)).digest('hex');
}

function listImportableTables(db) {
  return db
    .prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name")
    .all()
    .map((row) => row.name)
    .filter((name) => !isInternalTable(name));
}

function getTableMeta(db, table) {
  const exists = db
    .prepare("SELECT 1 AS present FROM sqlite_master WHERE type = 'table' AND name = ?")
    .get(table);
  if (!exists) {
    const error = new Error(`Table introuvable dans la base cible : ${table}`);
    error.code = 'IMPORT_UNKNOWN_TABLE';
    throw error;
  }
  const xinfo = db.pragma(`table_xinfo(${quoteIdent(table)})`);
  const columns = xinfo.filter((col) => col.hidden === 0).map((col) => col.name);
  const generated = xinfo.filter((col) => col.hidden === 2 || col.hidden === 3).map((col) => col.name);
  const primaryKey = xinfo
    .filter((col) => Number(col.pk) > 0)
    .sort((a, b) => Number(a.pk) - Number(b.pk))
    .map((col) => col.name);
  return { name: table, columns, generated, primaryKey };
}

function getTableCount(db, table) {
  return Number(db.prepare(`SELECT COUNT(*) AS count FROM ${quoteIdent(table)}`).get().count) || 0;
}

function assertExportableValue(table, column, value) {
  if (value === null || typeof value === 'string' || typeof value === 'boolean') return;
  if (typeof value === 'number' && Number.isFinite(value)) return;
  const error = new Error(
    `Valeur non exportable en JSON dans ${table}.${column} (${Buffer.isBuffer(value) ? 'BLOB' : typeof value})`
  );
  error.code = 'EXPORT_UNSUPPORTED_VALUE';
  throw error;
}

/**
 * Produit un bundle logique JSON portable (hmed-export-v1) d'une base SQLite.
 * Les tables internes (schema_migrations, sqlite_sequence, _cf_*, d1_migrations)
 * et les colonnes générées sont exclues. Les lignes sont triées par clé primaire.
 */
function createExportBundle(db, options = {}) {
  if (!db || typeof db.prepare !== 'function') {
    throw new TypeError('createExportBundle() attend une base better-sqlite3');
  }
  const database = options.database === undefined ? 'generic' : options.database;
  const exportedAt = options.exportedAt === undefined ? new Date().toISOString() : options.exportedAt;
  if (typeof database !== 'string' || database.trim().length === 0) {
    throw new TypeError('database doit être une chaîne non vide');
  }
  if (typeof exportedAt !== 'string' || exportedAt.trim().length === 0) {
    throw new TypeError('exportedAt doit être une chaîne non vide');
  }

  const available = new Set(listImportableTables(db));
  let tableNames;
  if (options.tables !== undefined) {
    if (!Array.isArray(options.tables) || options.tables.some((table) => typeof table !== 'string')) {
      throw new TypeError('options.tables doit être un tableau de noms de tables');
    }
    for (const table of options.tables) {
      if (!available.has(table)) {
        const error = new Error(`Table inconnue ou interne, export refusé : ${table}`);
        error.code = 'EXPORT_UNKNOWN_TABLE';
        throw error;
      }
    }
    tableNames = Array.from(new Set(options.tables)).sort();
  } else {
    tableNames = Array.from(available).sort();
  }

  const tables = {};
  for (const table of tableNames) {
    const meta = getTableMeta(db, table);
    if (meta.columns.length === 0) {
      tables[table] = [];
      continue;
    }
    const selectColumns = meta.columns.map(quoteIdent).join(', ');
    const orderBy =
      meta.primaryKey.length > 0
        ? meta.primaryKey.map(quoteIdent).join(', ')
        : 'rowid';
    const statement = db.prepare(
      `SELECT ${selectColumns} FROM ${quoteIdent(table)} ORDER BY ${orderBy}`
    );
    tables[table] = statement.all().map((rawRow) => {
      const row = {};
      for (const column of meta.columns) {
        const value = rawRow[column];
        assertExportableValue(table, column, value);
        row[column] = value;
      }
      return row;
    });
  }

  return {
    format: EXPORT_FORMAT,
    database,
    exportedAt,
    tables,
  };
}

function validateExportBundle(bundle) {
  if (!isPlainObject(bundle)) {
    throw new TypeError('Bundle d’export invalide : objet attendu');
  }
  if (bundle.format !== EXPORT_FORMAT) {
    throw new TypeError(`Format d’export invalide : ${String(bundle.format)} (attendu ${EXPORT_FORMAT})`);
  }
  if (typeof bundle.database !== 'string' || bundle.database.trim().length === 0) {
    throw new TypeError('Bundle d’export invalide : database manquant');
  }
  if (typeof bundle.exportedAt !== 'string' || bundle.exportedAt.trim().length === 0) {
    throw new TypeError('Bundle d’export invalide : exportedAt manquant');
  }
  if (!isPlainObject(bundle.tables)) {
    throw new TypeError('Bundle d’export invalide : tables doit être un objet');
  }
  for (const [table, rows] of Object.entries(bundle.tables)) {
    if (typeof table !== 'string' || table.length === 0 || isInternalTable(table)) {
      throw new TypeError(`Bundle d’export invalide : table interdite ou vide « ${table} »`);
    }
    if (!Array.isArray(rows)) {
      throw new TypeError(`Bundle d’export invalide : ${table} doit être un tableau`);
    }
    for (let index = 0; index < rows.length; index += 1) {
      const row = rows[index];
      if (!isPlainObject(row)) {
        throw new TypeError(`Bundle d’export invalide : ${table}[${index}] n’est pas un objet`);
      }
      for (const [column, value] of Object.entries(row)) {
        if (typeof column !== 'string' || column.length === 0) {
          throw new TypeError(`Bundle d’export invalide : nom de colonne vide dans ${table}`);
        }
        const valid =
          value === null ||
          typeof value === 'string' ||
          typeof value === 'boolean' ||
          (typeof value === 'number' && Number.isFinite(value));
        if (!valid) {
          throw new TypeError(
            `Bundle d’export invalide : valeur non JSON supportée dans ${table}.${column}`
          );
        }
      }
    }
  }
  return bundle;
}

function writeExportFile(bundle, filePath) {
  validateExportBundle(bundle);
  if (typeof filePath !== 'string' || filePath.trim().length === 0) {
    throw new TypeError('filePath doit être une chaîne non vide');
  }
  const absolutePath = path.resolve(filePath);
  const directory = path.dirname(absolutePath);
  fs.mkdirSync(directory, { recursive: true });
  const tempPath = path.join(
    directory,
    `.${path.basename(absolutePath)}.tmp-${process.pid}-${crypto.randomBytes(6).toString('hex')}`
  );
  try {
    fs.writeFileSync(tempPath, `${JSON.stringify(bundle, null, 2)}\n`, 'utf8');
    fs.renameSync(tempPath, absolutePath);
  } catch (error) {
    try {
      fs.rmSync(tempPath, { force: true });
    } catch {
      // Nettoyage best-effort.
    }
    throw error;
  }
  return {
    filePath: absolutePath,
    sha256: sha256File(absolutePath),
    sizeBytes: fs.statSync(absolutePath).size,
  };
}

function readExportFile(filePath) {
  if (typeof filePath !== 'string' || filePath.trim().length === 0) {
    throw new TypeError('filePath doit être une chaîne non vide');
  }
  const raw = fs.readFileSync(filePath, 'utf8');
  let parsed;
  try {
    parsed = JSON.parse(raw);
  } catch (error) {
    const wrapped = new Error(`Export JSON illisible (${filePath}) : ${error.message}`);
    wrapped.code = 'EXPORT_INVALID_JSON';
    wrapped.cause = error;
    throw wrapped;
  }
  return validateExportBundle(parsed);
}

function exportDatabaseToFile(db, filePath, options = {}) {
  const bundle = createExportBundle(db, options);
  const written = writeExportFile(bundle, filePath);
  const tableCounts = {};
  for (const [table, rows] of Object.entries(bundle.tables)) {
    tableCounts[table] = rows.length;
  }
  return {
    ...written,
    format: bundle.format,
    database: bundle.database,
    exportedAt: bundle.exportedAt,
    tableCounts,
  };
}

function normalizeImportValue(value) {
  if (typeof value === 'boolean') return value ? 1 : 0;
  return value;
}

function valuesEquivalent(left, right) {
  if (left === null || left === undefined || right === null || right === undefined) {
    return (left === null || left === undefined) && (right === null || right === undefined);
  }
  if (Buffer.isBuffer(left) || Buffer.isBuffer(right)) {
    return Buffer.isBuffer(left) && Buffer.isBuffer(right) && left.equals(right);
  }
  if (typeof left === 'number' && typeof right === 'number') {
    return Object.is(left, right) || left === right;
  }
  if (
    (typeof left === 'number' || typeof left === 'bigint' || typeof left === 'string') &&
    (typeof right === 'number' || typeof right === 'bigint' || typeof right === 'string')
  ) {
    return String(left) === String(right);
  }
  return left === right;
}

function rowsEquivalent(existingRow, sourceRow, columns) {
  for (const column of columns) {
    if (!valuesEquivalent(existingRow[column], normalizeImportValue(sourceRow[column]))) {
      return false;
    }
  }
  return true;
}

function orderTablesForImport(tableNames, metaByTable) {
  const remaining = new Set(tableNames);
  const dependencies = new Map();
  for (const table of tableNames) {
    const meta = metaByTable.get(table);
    dependencies.set(
      table,
      new Set(meta.foreignKeys.filter((parent) => parent !== table && remaining.has(parent)))
    );
  }
  const ordered = [];
  while (remaining.size > 0) {
    const ready = Array.from(remaining)
      .filter((table) => Array.from(dependencies.get(table)).every((parent) => !remaining.has(parent)))
      .sort();
    if (ready.length === 0) {
      // Cycle de clés étrangères : l'ordre est laissé à defer_foreign_keys.
      ordered.push(...Array.from(remaining).sort());
      break;
    }
    for (const table of ready) {
      ordered.push(table);
      remaining.delete(table);
    }
  }
  return ordered;
}

class DryRunRollback extends Error {
  constructor(report) {
    super('ROLLBACK_DRY_RUN');
    this.name = 'DryRunRollback';
    this.report = report;
  }
}

function importError(code, message, details = {}) {
  const error = new Error(message);
  error.code = code;
  Object.assign(error, details);
  return error;
}

/**
 * Importe un bundle logique dans une base cible de façon transactionnelle et
 * idempotente :
 *  - dryRun exécute tout dans une transaction puis annule (rapport projeté) ;
 *  - une ligne existante identique est ignorée (unchanged) ;
 *  - une ligne existante divergente déclenche IMPORT_CONFLICT et rollback total ;
 *  - les compteurs et l'intégrité (integrity_check + foreign_key_check) sont
 *    vérifiés avant validation.
 */
async function importDatabase(targetDb, source, options = {}) {
  if (!targetDb || typeof targetDb.prepare !== 'function' || typeof targetDb.transaction !== 'function') {
    throw new TypeError('importDatabase() attend une base better-sqlite3 ouverte');
  }
  const bundle = typeof source === 'string' ? readExportFile(source) : validateExportBundle(source);
  const dryRun = Boolean(options.dryRun);
  const ignoreUnknownTables = Boolean(options.ignoreUnknownTables);
  const targetTables = new Set(listImportableTables(targetDb));
  const sourceTableNames = Object.keys(bundle.tables).sort();
  const unknownTables = sourceTableNames.filter((table) => !targetTables.has(table));

  if (unknownTables.length > 0 && !ignoreUnknownTables) {
    throw importError(
      'IMPORT_UNKNOWN_TABLE',
      `Table(s) inconnue(s) dans l’export : ${unknownTables.join(', ')}`,
      { tables: unknownTables }
    );
  }

  const includedTables = sourceTableNames.filter((table) => targetTables.has(table));
  const metaByTable = new Map();

  for (const table of includedTables) {
    const meta = getTableMeta(targetDb, table);
    const foreignKeys = targetDb
      .pragma(`foreign_key_list(${quoteIdent(table)})`)
      .map((fk) => fk.table);
    meta.foreignKeys = foreignKeys;
    const insertableSet = new Set(meta.columns);
    const generatedSet = new Set(meta.generated);
    const rows = bundle.tables[table];

    if (rows.length > 0 && meta.primaryKey.length === 0) {
      throw importError(
        'IMPORT_NO_PRIMARY_KEY',
        `Import idempotent impossible : la table ${table} n’a pas de clé primaire`,
        { table }
      );
    }

    for (let index = 0; index < rows.length; index += 1) {
      const row = rows[index];
      for (const column of meta.columns) {
        if (!Object.prototype.hasOwnProperty.call(row, column)) {
          throw importError(
            'IMPORT_MISSING_COLUMN',
            `Colonne manquante dans l’export pour ${table}[${index}] : ${column}`,
            { table, column, index }
          );
        }
      }
      for (const key of Object.keys(row)) {
        if (!insertableSet.has(key) && !generatedSet.has(key)) {
          throw importError(
            'IMPORT_UNKNOWN_COLUMN',
            `Colonne inconnue dans l’export pour ${table}[${index}] : ${key}`,
            { table, column: key, index }
          );
        }
      }
    }
    metaByTable.set(table, meta);
  }

  const importOrder = orderTablesForImport(includedTables, metaByTable);
  const executeImport = targetDb.transaction(() => {
    targetDb.pragma('defer_foreign_keys = ON');
    const tableReports = [];

    for (const table of importOrder) {
      const meta = metaByTable.get(table);
      const rows = bundle.tables[table];
      const quotedTable = quoteIdent(table);
      const columnList = meta.columns.map(quoteIdent).join(', ');
      const placeholders = meta.columns.map(() => '?').join(', ');
      const before = getTableCount(targetDb, table);
      const insertStatement = targetDb.prepare(
        `INSERT INTO ${quotedTable} (${columnList}) VALUES (${placeholders})`
      );
      const selectStatement =
        meta.primaryKey.length > 0
          ? targetDb.prepare(
              `SELECT ${columnList} FROM ${quotedTable} WHERE ${meta.primaryKey
                .map((column) => `${quoteIdent(column)} = ?`)
                .join(' AND ')} LIMIT 1`
            )
          : null;

      let inserted = 0;
      let unchanged = 0;

      for (const row of rows) {
        if (selectStatement) {
          const pkValues = meta.primaryKey.map((column) => normalizeImportValue(row[column]));
          const existing = selectStatement.get(...pkValues);
          if (existing) {
            if (rowsEquivalent(existing, row, meta.columns)) {
              unchanged += 1;
              continue;
            }
            throw importError(
              'IMPORT_CONFLICT',
              `Conflit d’import dans ${table} : la ligne ${JSON.stringify(
                Object.fromEntries(meta.primaryKey.map((column, i) => [column, pkValues[i]]))
              )} existe déjà avec des valeurs différentes`,
              {
                table,
                primaryKey: Object.fromEntries(meta.primaryKey.map((column, i) => [column, pkValues[i]])),
              }
            );
          }
        }
        insertStatement.run(...meta.columns.map((column) => normalizeImportValue(row[column])));
        inserted += 1;
      }

      const after = getTableCount(targetDb, table);
      if (after !== before + inserted) {
        throw importError(
          'IMPORT_COUNT_MISMATCH',
          `Vérification des compteurs échouée pour ${table} : avant=${before}, insérées=${inserted}, après=${after}`,
          { table, before, inserted, after }
        );
      }
      tableReports.push({
        table,
        sourceRows: rows.length,
        targetRowsBefore: before,
        targetRowsAfter: after,
        inserted,
        unchanged,
        conflicts: 0,
      });
    }

    const integrity = checkDatabaseIntegrity(targetDb);
    if (!integrity.ok) {
      throw importError(
        'IMPORT_INTEGRITY_FAILED',
        `Contrôle d’intégrité échoué après import : ${JSON.stringify(integrity)}`,
        { integrity }
      );
    }

    const totals = tableReports.reduce(
      (accumulator, item) => {
        accumulator.sourceRows += item.sourceRows;
        accumulator.targetRowsBefore += item.targetRowsBefore;
        accumulator.targetRowsAfter += item.targetRowsAfter;
        accumulator.inserted += item.inserted;
        accumulator.unchanged += item.unchanged;
        accumulator.conflicts += item.conflicts;
        return accumulator;
      },
      {
        sourceRows: 0,
        targetRowsBefore: 0,
        targetRowsAfter: 0,
        inserted: 0,
        unchanged: 0,
        conflicts: 0,
      }
    );

    const report = {
      format: bundle.format,
      database: bundle.database,
      exportedAt: bundle.exportedAt,
      dryRun,
      applied: !dryRun,
      tables: tableReports,
      totals,
      checks: {
        integrity: integrity.integrity[0],
        foreignKeyViolations: integrity.foreignKeyViolations.length,
      },
    };

    if (dryRun) throw new DryRunRollback(report);
    return report;
  });

  try {
    return executeImport.immediate();
  } catch (error) {
    if (error instanceof DryRunRollback) return error.report;
    throw error;
  }
}

module.exports = {
  EXPORT_FORMAT,
  INTERNAL_TABLES,
  listImportableTables,
  createExportBundle,
  exportDatabase: createExportBundle,
  validateExportBundle,
  writeExportFile,
  readExportFile,
  exportDatabaseToFile,
  importDatabase,
  importBundle: importDatabase,
  importExport: importDatabase,
};
