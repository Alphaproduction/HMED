'use strict';

/**
 * Adaptateur D1-compatible au-dessus de better-sqlite3.
 *
 * Objectif : exécuter les routes Hono existantes sans les réécrire, en
 * remplaçant uniquement le binding Cloudflare D1 par une API asynchrone de
 * même contrat (prepare/bind/first/all/run/raw/batch/exec/withSession).
 *
 * Limites assumées :
 *  - une seule connexion locale, pas de réplication ni de cohérence forte
 *    distribuée : withSession() est un façade sans effet réseau ;
 *  - getBookmark() retourne un jeton local opaque, monotone sur les écritures ;
 *  - les BLOB ne sont pas sérialisés en JSON par l'export logique.
 */

const STATEMENT_META = new WeakMap();
const INFO_SQL = 'SELECT changes() AS changes, last_insert_rowid() AS last_row_id';

function isPlainObject(value) {
  if (value === null || typeof value !== 'object') return false;
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

/**
 * Normalise une valeur de liaison vers un type accepté par better-sqlite3.
 * D1 accepte undefined/null, nombres, chaînes, bigint et données binaires ;
 * les booléens sont convertis en 0/1 et les Date en ISO-8601.
 */
function normalizeParam(value, index = 0) {
  if (value === undefined || value === null) return null;
  if (typeof value === 'boolean') return value ? 1 : 0;
  if (typeof value === 'string' || typeof value === 'bigint') return value;
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) {
      throw new TypeError(`Paramètre non fini à l'index ${index}`);
    }
    return value;
  }
  if (value instanceof Date) {
    if (Number.isNaN(value.getTime())) {
      throw new TypeError(`Date invalide à l'index ${index}`);
    }
    return value.toISOString();
  }
  if (Buffer.isBuffer(value)) return value;
  if (value instanceof ArrayBuffer) return Buffer.from(value);
  if (ArrayBuffer.isView(value)) {
    return Buffer.from(value.buffer, value.byteOffset, value.byteLength);
  }
  throw new TypeError(`Type de paramètre non supporté à l'index ${index}: ${typeof value}`);
}

function normalizeBindings(values) {
  if (values.length === 1 && isPlainObject(values[0])) {
    const normalized = {};
    for (const [key, value] of Object.entries(values[0])) {
      normalized[key] = normalizeParam(value, key);
    }
    return { named: true, value: normalized };
  }
  return { named: false, value: values.map((value, index) => normalizeParam(value, index)) };
}

function bindingArgs(binding) {
  return binding.named ? [binding.value] : binding.value;
}

function copyRows(rows) {
  return rows.map((row) => ({ ...row }));
}

function readInfo(db) {
  const row = db.prepare(INFO_SQL).get();
  return {
    changes: Number(row.changes) || 0,
    last_row_id: Number(row.last_row_id) || 0,
  };
}

function readerInfo(db, sql) {
  const info = readInfo(db);
  if (/\bRETURNING\b/i.test(sql)) return info;
  return { changes: 0, last_row_id: info.last_row_id };
}

function databaseSize(db) {
  try {
    const pages = Number(db.pragma('page_count', { simple: true })) || 0;
    const pageSize = Number(db.pragma('page_size', { simple: true })) || 0;
    return pages * pageSize;
  } catch {
    return 0;
  }
}

function makeMeta(db, info, startedAt, rowsRead = 0, rowsWritten = info.changes) {
  return {
    duration: Number(process.hrtime.bigint() - startedAt) / 1e6,
    size_after: databaseSize(db),
    rows_read: rowsRead,
    rows_written: rowsWritten,
    last_row_id: info.last_row_id,
    changed_db: info.changes > 0,
    changes: info.changes,
  };
}

function bumpBookmarkIfChanged(state, changes) {
  if (changes > 0) state.bookmark += 1;
}

function isTriggerStillOpen(cleaned) {
  if (!/^\s*CREATE\s+(?:TEMP(?:ORARY)?\s+)?TRIGGER\b/i.test(cleaned)) return false;
  const beginMatch = /\bBEGIN\b/i.exec(cleaned);
  if (!beginMatch) return true;
  const body = cleaned.slice(beginMatch.index + beginMatch[0].length);
  let nesting = 1;
  const wordPattern = /\b(CASE|END)\b/gi;
  let match;
  while ((match = wordPattern.exec(body)) !== null) {
    if (match[1].toUpperCase() === 'CASE') nesting += 1;
    else nesting -= 1;
  }
  return nesting > 0;
}

/**
 * Découpe un script SQL en instructions de premier niveau.
 * Les chaînes, identifiants entre guillemets, commentaires et corps de
 * triggers (BEGIN ... END) sont respectés. Utilisé pour le compteur de exec().
 */
function splitSqlStatements(sql) {
  if (typeof sql !== 'string') throw new TypeError('Le SQL doit être une chaîne');
  const statements = [];
  let raw = '';
  let cleaned = '';
  let index = 0;
  const length = sql.length;

  const flush = () => {
    const text = raw.trim();
    if (text.length > 0 && cleaned.trim().length > 0) statements.push(text);
    raw = '';
    cleaned = '';
  };

  while (index < length) {
    const char = sql[index];
    const next = sql[index + 1];

    if (char === '-' && next === '-') {
      while (index < length && sql[index] !== '\n') index += 1;
      raw += ' ';
      cleaned += ' ';
      continue;
    }
    if (char === '/' && next === '*') {
      index += 2;
      while (index < length && !(sql[index] === '*' && sql[index + 1] === '/')) index += 1;
      index += 2;
      raw += ' ';
      cleaned += ' ';
      continue;
    }
    if (char === "'" || char === '"' || char === '`') {
      const quote = char;
      raw += char;
      cleaned += ' ';
      index += 1;
      while (index < length) {
        const current = sql[index];
        raw += current;
        if (current === quote) {
          if (sql[index + 1] === quote) {
            raw += sql[index + 1];
            index += 2;
            continue;
          }
          index += 1;
          break;
        }
        index += 1;
      }
      continue;
    }
    if (char === '[') {
      raw += char;
      cleaned += ' ';
      index += 1;
      while (index < length) {
        raw += sql[index];
        if (sql[index] === ']') {
          index += 1;
          break;
        }
        index += 1;
      }
      continue;
    }
    if (char === ';') {
      if (isTriggerStillOpen(cleaned)) {
        raw += ';';
        cleaned += ';';
        index += 1;
        continue;
      }
      flush();
      index += 1;
      continue;
    }
    raw += char;
    cleaned += char;
    index += 1;
  }
  flush();
  return statements;
}

function createStatement(state, sql, binding) {
  if (typeof sql !== 'string' || sql.trim().length === 0) {
    throw new TypeError('SQL invalide : chaîne non vide requise');
  }

  const statement = {
    bind(...values) {
      return createStatement(state, sql, normalizeBindings(values));
    },

    async first(columnName) {
      const db = state.db;
      const sqliteStatement = db.prepare(sql);
      const args = bindingArgs(binding);
      if (!sqliteStatement.reader) {
        const info = sqliteStatement.run(...args);
        bumpBookmarkIfChanged(state, Number(info.changes) || 0);
        return null;
      }
      const row = sqliteStatement.get(...args);
      if (row === undefined) return null;
      const copy = { ...row };
      if (columnName === undefined) return copy;
      return Object.prototype.hasOwnProperty.call(copy, columnName) ? copy[columnName] : null;
    },

    async all() {
      const db = state.db;
      const startedAt = process.hrtime.bigint();
      const sqliteStatement = db.prepare(sql);
      const args = bindingArgs(binding);

      if (!sqliteStatement.reader) {
        const info = sqliteStatement.run(...args);
        const normalizedInfo = {
          changes: Number(info.changes) || 0,
          last_row_id: Number(info.lastInsertRowid) || 0,
        };
        bumpBookmarkIfChanged(state, normalizedInfo.changes);
        return {
          success: true,
          results: [],
          meta: makeMeta(db, normalizedInfo, startedAt, 0, normalizedInfo.changes),
        };
      }

      const rows = sqliteStatement.all(...args);
      const lastRowId = readInfo(db).last_row_id;
      return {
        success: true,
        results: copyRows(rows),
        meta: makeMeta(db, { changes: 0, last_row_id: lastRowId }, startedAt, rows.length, 0),
      };
    },

    async run() {
      const db = state.db;
      const startedAt = process.hrtime.bigint();
      const sqliteStatement = db.prepare(sql);
      const args = bindingArgs(binding);

      if (sqliteStatement.reader) {
        const rows = sqliteStatement.all(...args);
        const info = readerInfo(db, sql);
        bumpBookmarkIfChanged(state, info.changes);
        return {
          success: true,
          results: copyRows(rows),
          meta: makeMeta(db, info, startedAt, 0, info.changes),
        };
      }

      const info = sqliteStatement.run(...args);
      const normalizedInfo = {
        changes: Number(info.changes) || 0,
        last_row_id: Number(info.lastInsertRowid) || 0,
      };
      bumpBookmarkIfChanged(state, normalizedInfo.changes);
      return {
        success: true,
        results: [],
        meta: makeMeta(db, normalizedInfo, startedAt, 0, normalizedInfo.changes),
      };
    },

    async raw(options) {
      const db = state.db;
      const sqliteStatement = db.prepare(sql);
      const args = bindingArgs(binding);
      if (!sqliteStatement.reader) {
        const info = sqliteStatement.run(...args);
        bumpBookmarkIfChanged(state, Number(info.changes) || 0);
        return [];
      }
      const includeNames = options === true || (options && options.columnNames === true);
      const rows = sqliteStatement.raw().all(...args).map((row) => row.slice());
      if (!includeNames) return rows;
      const names = sqliteStatement.columns().map((column) => column.name);
      return [names, ...rows];
    },
  };

  STATEMENT_META.set(statement, { state, sql, binding });
  return statement;
}

function createFacade(state) {
  const facade = {
    prepare(sql) {
      return createStatement(state, sql, { named: false, value: [] });
    },

    async batch(statements) {
      if (!Array.isArray(statements)) {
        throw new TypeError('batch() attend un tableau de statements préparés');
      }
      const metas = statements.map((statement, index) => {
        const meta = statement && typeof statement === 'object' ? STATEMENT_META.get(statement) : null;
        if (!meta) {
          throw new TypeError(`batch() : l'élément ${index} n'est pas une instruction préparée`);
        }
        if (meta.state !== state) {
          throw new TypeError(`batch() : l'élément ${index} provient d'un autre adaptateur`);
        }
        return meta;
      });
      if (metas.length === 0) return [];

      const db = state.db;
      const transaction = db.transaction((items) => {
        const results = [];
        let totalChanges = 0;
        for (const meta of items) {
          const startedAt = process.hrtime.bigint();
          const sqliteStatement = db.prepare(meta.sql);
          const args = bindingArgs(meta.binding);
          if (sqliteStatement.reader) {
            const rows = sqliteStatement.all(...args);
            const info = readerInfo(db, meta.sql);
            totalChanges += info.changes;
            results.push({
              success: true,
              results: copyRows(rows),
              meta: makeMeta(db, info, startedAt, rows.length, info.changes),
            });
          } else {
            const info = sqliteStatement.run(...args);
            const normalizedInfo = {
              changes: Number(info.changes) || 0,
              last_row_id: Number(info.lastInsertRowid) || 0,
            };
            totalChanges += normalizedInfo.changes;
            results.push({
              success: true,
              results: [],
              meta: makeMeta(db, normalizedInfo, startedAt, 0, normalizedInfo.changes),
            });
          }
        }
        return { results, totalChanges };
      });

      const outcome = transaction(metas);
      bumpBookmarkIfChanged(state, outcome.totalChanges);
      return outcome.results;
    },

    async exec(sql) {
      if (typeof sql !== 'string') throw new TypeError('exec() attend une chaîne SQL');
      const db = state.db;
      const startedAt = process.hrtime.bigint();
      const before = Number(db.prepare('SELECT total_changes() AS total').get().total) || 0;
      const count = splitSqlStatements(sql).length;
      db.exec(sql);
      const after = Number(db.prepare('SELECT total_changes() AS total').get().total) || 0;
      bumpBookmarkIfChanged(state, after - before);
      return {
        count,
        duration: Number(process.hrtime.bigint() - startedAt) / 1e6,
      };
    },

    withSession(bookmark) {
      if (bookmark !== undefined && bookmark !== null && typeof bookmark !== 'string') {
        throw new TypeError('withSession() attend un bookmark sous forme de chaîne');
      }
      return createFacade(state);
    },

    getBookmark() {
      return `hmed-local-v1:${state.bookmark}`;
    },
  };

  return facade;
}

/**
 * Crée un adaptateur D1-compatible autour d'une base better-sqlite3 ouverte.
 * @param {import('better-sqlite3').Database} db
 * @param {{ label?: string }} [options]
 */
function createD1Adapter(db, options = {}) {
  if (!db || typeof db.prepare !== 'function' || typeof db.exec !== 'function') {
    throw new TypeError('createD1Adapter() attend une base better-sqlite3 ouverte');
  }
  const state = {
    db,
    bookmark: 0,
    label: options.label || 'local',
  };
  return createFacade(state);
}

module.exports = {
  createD1Adapter,
  normalizeParam,
  splitSqlStatements,
};
