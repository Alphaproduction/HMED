/**
 * Faux binding D1 en memoire pour les tests unitaires.
 * Enregistre chaque requete preparee (SQL + bindings) sans toucher a une vraie base.
 */
function createFakeD1(options = {}) {
  const calls = [];
  let firstResults = [...(options.firstResults || [])];
  let allResults = [...(options.allResults || [])];

  function makeStatement(sql) {
    const record = { sql, bindings: [], ran: false, mode: null };
    const statement = {
      bind(...args) {
        record.bindings = args;
        return statement;
      },
      async first() {
        record.ran = true;
        record.mode = 'first';
        calls.push(record);
        if (typeof options.onFirst === 'function') return options.onFirst(record);
        return firstResults.length ? firstResults.shift() : null;
      },
      async all() {
        record.ran = true;
        record.mode = 'all';
        calls.push(record);
        if (typeof options.onAll === 'function') return options.onAll(record);
        return allResults.length ? allResults.shift() : { results: [] };
      },
      async run() {
        record.ran = true;
        record.mode = 'run';
        calls.push(record);
        if (typeof options.onRun === 'function') return options.onRun(record);
        return { meta: { changes: 1 }, success: true };
      },
      async raw() {
        return statement.all();
      },
      __record: record,
    };
    return statement;
  }

  const db = {
    prepare(sql) {
      return makeStatement(sql);
    },
    async batch(statements) {
      return statements.map((statement) => {
        if (statement && statement.__record) {
          statement.__record.ran = true;
          statement.__record.mode = 'batch';
          calls.push(statement.__record);
        }
        return { meta: { changes: 1 }, success: true };
      });
    },
    async exec(sql) {
      calls.push({ sql, bindings: [], ran: true, mode: 'exec' });
      return { count: 1 };
    },
    calls,
  };

  return db;
}

module.exports = { createFakeD1 };
