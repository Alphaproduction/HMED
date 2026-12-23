/** @jest-environment node */
'use strict';

const Database = require('better-sqlite3');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {
  createD1Adapter,
  splitSqlStatements,
} = require('../../desktop/storage/d1-compat.cjs');
const { openLocalDatabases } = require('../../desktop/storage/databases.cjs');

// R2 : better-sqlite3 est un module natif partage entre les fichiers de test
// d'un meme processus Jest. La classe SqliteError qu'il leve appartient au
// contexte (realm) du premier fichier qui l'a charge ; dans un fichier
// execute ensuite, expect(promise).rejects.toThrow() de Jest ne la reconnait
// plus comme une Error (isError=false du realm courant) et echoue avec
// "Received function did not throw". Ces helpers capturent le rejet et
// verifient le message sans dependre de instanceof Error inter-contextes.
async function captureRejection(promise) {
  try {
    await promise;
    return null;
  } catch (error) {
    return error;
  }
}

function messageOf(error) {
  if (error === null || error === undefined) return '';
  return String(error.message || error);
}

function createMemoryAdapter() {
  const raw = new Database(':memory:');
  raw.pragma('foreign_keys = ON');
  return { raw, db: createD1Adapter(raw) };
}

describe('adaptateur D1-compatible better-sqlite3', () => {
  let raw;
  let db;

  beforeEach(async () => {
    ({ raw, db } = createMemoryAdapter());
    await db.exec(`
      CREATE TABLE items (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL UNIQUE,
        qty INTEGER DEFAULT NULL,
        flag INTEGER DEFAULT NULL,
        note TEXT DEFAULT NULL
      );
    `);
  });

  afterEach(() => {
    if (raw && raw.open) raw.close();
  });

  test('prepare().bind() est immuable et retourne une nouvelle instruction', async () => {
    const base = db.prepare('INSERT INTO items (name, qty) VALUES (?, ?)');
    const first = base.bind('alpha', 1);
    const second = base.bind('beta', 2);

    expect(first).not.toBe(base);
    expect(second).not.toBe(base);
    expect(first).not.toBe(second);

    await first.run();
    await second.run();

    const rows = await db.prepare('SELECT name FROM items ORDER BY id').all();
    expect(rows.results).toEqual([{ name: 'alpha' }, { name: 'beta' }]);
    await expect(base.all()).rejects.toThrow();
  });

  test('first() retourne la première ligne, null si vide, ou la colonne demandée', async () => {
    await db.prepare('INSERT INTO items (name, qty) VALUES (?, ?)').bind('alpha', 4).run();

    await expect(db.prepare('SELECT name, qty FROM items ORDER BY id').first()).resolves.toEqual({
      name: 'alpha',
      qty: 4,
    });
    await expect(db.prepare('SELECT name FROM items WHERE name = ?').bind('absent').first()).resolves.toBeNull();
    await expect(
      db.prepare('SELECT name FROM items WHERE name = ?').bind('absent').first('name')
    ).resolves.toBeNull();
    await expect(db.prepare('SELECT qty FROM items ORDER BY id').first('qty')).resolves.toBe(4);
  });

  test('all() retourne success, results et meta au format D1', async () => {
    await db.prepare('INSERT INTO items (name, qty) VALUES (?, ?)').bind('alpha', 3).run();

    const result = await db.prepare('SELECT id, name, qty FROM items ORDER BY id').all();

    expect(result.success).toBe(true);
    expect(result.results).toEqual([{ id: 1, name: 'alpha', qty: 3 }]);
    expect(result.meta).toEqual(
      expect.objectContaining({
        changes: 0,
        changed_db: false,
        rows_read: 1,
        rows_written: 0,
        last_row_id: 1,
      })
    );
    expect(typeof result.meta.duration).toBe('number');
    expect(result.meta.duration).toBeGreaterThanOrEqual(0);
    expect(result.meta.size_after).toBeGreaterThan(0);
  });

  test('run() retourne meta.changes, meta.last_row_id et les champs D1', async () => {
    const insert = await db
      .prepare('INSERT INTO items (name, qty) VALUES (?, ?)')
      .bind('alpha', 3)
      .run();

    expect(insert.success).toBe(true);
    expect(insert.results).toEqual([]);
    expect(insert.meta).toEqual(
      expect.objectContaining({
        changes: 1,
        changed_db: true,
        rows_written: 1,
        rows_read: 0,
        last_row_id: 1,
      })
    );
    expect(typeof insert.meta.duration).toBe('number');
    expect(insert.meta.size_after).toBeGreaterThan(0);

    const update = await db.prepare('UPDATE items SET qty = ? WHERE name = ?').bind(7, 'alpha').run();
    expect(update.meta.changes).toBe(1);
    expect(update.meta.changed_db).toBe(true);

    const noop = await db.prepare('UPDATE items SET qty = ? WHERE name = ?').bind(7, 'absent').run();
    expect(noop.meta.changes).toBe(0);
    expect(noop.meta.changed_db).toBe(false);
  });

  test('normalise undefined, booléens, dates et liaisons nommées ; rejette le reste', async () => {
    await db
      .prepare('INSERT INTO items (name, qty, flag, note) VALUES (?, ?, ?, ?)')
      .bind('norm', undefined, true, new Date('2026-01-02T03:04:05.000Z'))
      .run();
    await db
      .prepare('INSERT INTO items (name, qty, flag, note) VALUES (?, ?, ?, ?)')
      .bind('falsey', null, false, 'ok')
      .run();

    const rows = await db.prepare('SELECT name, qty, flag, note FROM items ORDER BY id').all();
    expect(rows.results).toEqual([
      { name: 'norm', qty: null, flag: 1, note: '2026-01-02T03:04:05.000Z' },
      { name: 'falsey', qty: null, flag: 0, note: 'ok' },
    ]);

    const named = await db.prepare('SELECT :label AS label, :count AS count').bind({
      label: 'nommé',
      count: 2,
    }).first();
    expect(named).toEqual({ label: 'nommé', count: 2 });

    expect(() => db.prepare('SELECT ?').bind(Symbol('nope'))).toThrow(TypeError);
    expect(() => db.prepare('SELECT ?').bind([1, 2])).toThrow(TypeError);
    expect(() => db.prepare('SELECT ?').bind(Number.NaN)).toThrow(TypeError);
  });

  test('rejette les paramètres manquants ou en excès à l’exécution', async () => {
    await expect(db.prepare('SELECT ? AS value').bind().first()).rejects.toThrow();
    await expect(db.prepare('SELECT ? AS value').bind(1, 2).first()).rejects.toThrow();
    await expect(
      db.prepare('SELECT :a AS a, :b AS b').bind({ a: 1 }).first()
    ).rejects.toThrow();
    const missingTableError = await captureRejection(db.prepare('SELECT * FROM table_inexistante').all());
    expect(missingTableError).not.toBeNull();
    expect(messageOf(missingTableError)).toMatch(/no such table/i);
  });

  test('conserve Unicode, accents, NULL et chaînes numériques sans altération', async () => {
    await db
      .prepare('INSERT INTO items (name, note) VALUES (?, ?)')
      .bind('équipe-été-🚀', 'Arrêt « presse » — 12 min\n\tfin')
      .run();
    await db.prepare('INSERT INTO items (name, note) VALUES (?, ?)').bind('texte-num', '007').run();

    const row = await db.prepare('SELECT name, note, qty FROM items WHERE name = ?').bind('équipe-été-🚀').first();
    expect(row).toEqual({ name: 'équipe-été-🚀', note: 'Arrêt « presse » — 12 min\n\tfin', qty: null });

    const textRow = await db.prepare('SELECT note FROM items WHERE name = ?').bind('texte-num').first();
    expect(textRow.note).toBe('007');
  });

  test('gère les colonnes générées et les contraintes UNIQUE', async () => {
    await db.exec(`
      CREATE TABLE production (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        produced INTEGER,
        compliant INTEGER,
        rejected INTEGER GENERATED ALWAYS AS (produced - compliant) VIRTUAL
      );
    `);
    await db.prepare('INSERT INTO production (produced, compliant) VALUES (?, ?)').bind(100, 90).run();

    const row = await db.prepare('SELECT produced, compliant, rejected FROM production').first();
    expect(row).toEqual({ produced: 100, compliant: 90, rejected: 10 });

    await db.prepare('INSERT INTO items (name) VALUES (?)').bind('alpha').run();
    const duplicateError = await captureRejection(
      db.prepare('INSERT INTO items (name) VALUES (?)').bind('alpha').run()
    );
    expect(duplicateError).not.toBeNull();
    expect(messageOf(duplicateError)).toMatch(/UNIQUE/);
  });

  test('une instruction bindée est réutilisable plusieurs fois', async () => {
    await db.exec('CREATE TABLE reuse_log (id INTEGER PRIMARY KEY AUTOINCREMENT, label TEXT);');
    const insert = db.prepare('INSERT INTO reuse_log (label) VALUES (?)').bind('reuse');

    const first = await insert.run();
    const second = await insert.run();

    expect(first.meta.changes).toBe(1);
    expect(second.meta.changes).toBe(1);
    const count = await db.prepare('SELECT COUNT(*) AS count FROM reuse_log').first('count');
    expect(count).toBe(2);
  });

  test('batch exécute DML et SELECT dans l’ordre avec des métadonnées par instruction', async () => {
    const results = await db.batch([
      db.prepare('INSERT INTO items (name, qty) VALUES (?, ?)').bind('a', 1),
      db.prepare('INSERT INTO items (name, qty) VALUES (?, ?)').bind('b', 2),
      db.prepare('SELECT name, qty FROM items ORDER BY id'),
      db.prepare('UPDATE items SET qty = qty + ? WHERE name = ?').bind(10, 'a'),
      db.prepare('SELECT qty FROM items WHERE name = ?').bind('a'),
    ]);

    expect(results).toHaveLength(5);
    expect(results[0].meta).toEqual(expect.objectContaining({ changes: 1, last_row_id: 1 }));
    expect(results[1].meta).toEqual(expect.objectContaining({ changes: 1, last_row_id: 2 }));
    expect(results[2].results).toEqual([
      { name: 'a', qty: 1 },
      { name: 'b', qty: 2 },
    ]);
    expect(results[2].meta.changes).toBe(0);
    expect(results[3].meta.changes).toBe(1);
    expect(results[4].results).toEqual([{ qty: 11 }]);

    await expect(db.batch([])).resolves.toEqual([]);
  });

  test('batch est atomique et annule toutes les écritures en cas d’erreur', async () => {
    await db.prepare('INSERT INTO items (name, qty) VALUES (?, ?)').bind('existant', 1).run();

    const batchError = await captureRejection(
      db.batch([
        db.prepare('INSERT INTO items (name, qty) VALUES (?, ?)').bind('nouveau-1', 2),
        db.prepare('UPDATE items SET qty = ? WHERE name = ?').bind(99, 'existant'),
        db.prepare('INSERT INTO items (name, qty) VALUES (?, ?)').bind('existant', 3),
      ])
    );
    expect(batchError).not.toBeNull();
    expect(messageOf(batchError)).toMatch(/UNIQUE/);

    const rows = await db.prepare('SELECT name, qty FROM items ORDER BY id').all();
    expect(rows.results).toEqual([{ name: 'existant', qty: 1 }]);
  });

  test('batch annule les écritures en cas de violation de clé étrangère', async () => {
    await db.exec(`
      CREATE TABLE parents (id INTEGER PRIMARY KEY);
      CREATE TABLE children (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        parent_id INTEGER NOT NULL REFERENCES parents(id)
      );
    `);

    const foreignKeyError = await captureRejection(
      db.batch([
        db.prepare('INSERT INTO parents (id) VALUES (?)').bind(1),
        db.prepare('INSERT INTO children (parent_id) VALUES (?)').bind(1),
        db.prepare('INSERT INTO children (parent_id) VALUES (?)').bind(999),
      ])
    );
    expect(foreignKeyError).not.toBeNull();
    expect(messageOf(foreignKeyError)).toMatch(/FOREIGN KEY/);

    expect(await db.prepare('SELECT COUNT(*) AS count FROM parents').first('count')).toBe(0);
    expect(await db.prepare('SELECT COUNT(*) AS count FROM children').first('count')).toBe(0);
  });

  test('batch refuse une instruction provenant d’un autre adaptateur ou non préparée', async () => {
    const other = createMemoryAdapter();
    try {
      const foreign = other.db.prepare('SELECT 1 AS value');
      await expect(db.batch([foreign])).rejects.toThrow(TypeError);
      await expect(db.batch([{ sql: 'SELECT 1' }])).rejects.toThrow(TypeError);
      await expect(db.batch('SELECT 1')).rejects.toThrow(TypeError);
    } finally {
      if (other.raw.open) other.raw.close();
    }
  });

  test('exec exécute plusieurs instructions, gère les triggers et retourne count/duration', async () => {
    const result = await db.exec(`
      -- création des tables de test
      CREATE TABLE a (id INTEGER PRIMARY KEY AUTOINCREMENT, v INTEGER);
      CREATE TABLE b (id INTEGER PRIMARY KEY AUTOINCREMENT, v INTEGER);
      CREATE TRIGGER tr_a AFTER INSERT ON a
      BEGIN
        INSERT INTO b (v) VALUES (NEW.v);
        INSERT INTO b (v) VALUES (NEW.v + 1);
      END;
      INSERT INTO a (v) VALUES (10); -- commentaire; avec point-virgule
      /* commentaire bloc; ignoré */
    `);

    expect(result.count).toBe(4);
    expect(typeof result.duration).toBe('number');
    expect(result.duration).toBeGreaterThanOrEqual(0);
    const rows = await db.prepare('SELECT v FROM b ORDER BY id').all();
    expect(rows.results).toEqual([{ v: 10 }, { v: 11 }]);
  });

  test('splitSqlStatements respecte chaînes, commentaires et corps de trigger', () => {
    const statements = splitSqlStatements(`
      SELECT 'a;b' AS txt; -- fin; commentaire
      /* bloc; commentaire */
      CREATE TRIGGER t AFTER INSERT ON x BEGIN
        UPDATE x SET y = CASE WHEN y IS NULL THEN 1 ELSE y END;
        INSERT INTO log VALUES ('end;');
      END;
      SELECT "col;onne" FROM x;
    `);

    expect(statements).toHaveLength(3);
    expect(statements[0]).toMatch(/^SELECT 'a;b'/);
    expect(statements[1]).toMatch(/^CREATE TRIGGER t/);
    expect(statements[2]).toMatch(/^SELECT "col;onne"/);
    expect(splitSqlStatements('   ')).toEqual([]);
  });

  test('withSession expose prepare/batch/exec/getBookmark et partage les écritures', async () => {
    const session = db.withSession('first-primary');
    expect(session.getBookmark).toEqual(expect.any(Function));
    expect(session.prepare).toEqual(expect.any(Function));
    expect(session.batch).toEqual(expect.any(Function));
    expect(session.exec).toEqual(expect.any(Function));

    const bookmarkBefore = session.getBookmark();
    expect(typeof bookmarkBefore).toBe('string');
    expect(bookmarkBefore.length).toBeGreaterThan(0);

    await session.prepare('INSERT INTO items (name, qty) VALUES (?, ?)').bind('via-session', 5).run();
    const bookmarkAfter = session.getBookmark();
    expect(bookmarkAfter).not.toBe(bookmarkBefore);

    const fromDb = await db.prepare('SELECT name FROM items WHERE name = ?').bind('via-session').first();
    expect(fromDb).toEqual({ name: 'via-session' });
    await expect(session.prepare('SELECT COUNT(*) AS count FROM items').first('count')).resolves.toBe(1);

    const resumed = db.withSession(bookmarkAfter);
    expect(typeof resumed.getBookmark()).toBe('string');
    await expect(session.prepare('SELECT 1 AS value').first('value')).resolves.toBe(1);
    expect(typeof db.getBookmark()).toBe('string');
    expect(() => db.withSession(123)).toThrow(TypeError);
  });

  test('all() sur une instruction sans résultat exécute quand même l’écriture', async () => {
    const result = await db.prepare('INSERT INTO items (name, qty) VALUES (?, ?)').bind('via-all', 8).all();
    expect(result.success).toBe(true);
    expect(result.results).toEqual([]);
    expect(result.meta.changes).toBe(1);
    expect(result.meta.changed_db).toBe(true);
    await expect(db.prepare('SELECT name FROM items WHERE name = ?').bind('via-all').first()).resolves.toEqual({
      name: 'via-all',
    });
  });

  test('run() avec RETURNING retourne les lignes et les métadonnées de mutation', async () => {
    const result = await db
      .prepare('INSERT INTO items (name, qty) VALUES (?, ?) RETURNING id, name, qty')
      .bind('ret', 6)
      .run();

    expect(result.success).toBe(true);
    expect(result.results).toEqual([{ id: 1, name: 'ret', qty: 6 }]);
    expect(result.meta).toEqual(expect.objectContaining({ changes: 1, last_row_id: 1, changed_db: true }));
  });

  test('raw() retourne des tableaux et peut inclure les noms de colonnes', async () => {
    await db.prepare('INSERT INTO items (name, qty) VALUES (?, ?)').bind('x', 1).run();
    await db.prepare('INSERT INTO items (name, qty) VALUES (?, ?)').bind('y', 2).run();

    const rows = await db.prepare('SELECT name, qty FROM items ORDER BY id').raw();
    expect(rows).toEqual([
      ['x', 1],
      ['y', 2],
    ]);

    const withNames = await db.prepare('SELECT name, qty FROM items ORDER BY id').raw({ columnNames: true });
    expect(withNames).toEqual([
      ['name', 'qty'],
      ['x', 1],
      ['y', 2],
    ]);
  });
});

describe('Isolation de deux bases temporaires (non-regression R2)', () => {
  test('deux dataDir mkdtempSync distincts restent isoles et ne partagent aucun singleton', async () => {
    const dirA = fs.mkdtempSync(path.join(os.tmpdir(), 'hmed-iso-a-'));
    const dirB = fs.mkdtempSync(path.join(os.tmpdir(), 'hmed-iso-b-'));
    let a;
    let b;
    try {
      a = openLocalDatabases({ dataDir: dirA });
      b = openLocalDatabases({ dataDir: dirB });

      expect(dirA).not.toBe(dirB);
      expect(a.productionPath).not.toBe(b.productionPath);
      expect(a.historyPath).not.toBe(b.historyPath);
      expect(a.DB).not.toBe(b.DB);
      expect(a.D2).not.toBe(b.D2);

      await a.DB.exec('CREATE TABLE iso_test (id INTEGER PRIMARY KEY, label TEXT)');
      await a.DB.prepare('INSERT INTO iso_test (label) VALUES (?)').bind('A').run();

      const tablesA = await a.DB.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'iso_test'").all();
      const tablesB = await b.DB.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'iso_test'").all();
      expect(tablesA.results).toHaveLength(1);
      expect(tablesB.results).toHaveLength(0);

      await b.DB.exec('CREATE TABLE iso_test (id INTEGER PRIMARY KEY, label TEXT)');
      await b.DB.prepare('INSERT INTO iso_test (label) VALUES (?)').bind('B').run();

      const rowsA = await a.DB.prepare('SELECT label FROM iso_test ORDER BY id').all();
      const rowsB = await b.DB.prepare('SELECT label FROM iso_test ORDER BY id').all();
      expect(rowsA.results).toEqual([{ label: 'A' }]);
      expect(rowsB.results).toEqual([{ label: 'B' }]);
    } finally {
      if (a) a.close();
      if (b) b.close();
      fs.rmSync(dirA, { recursive: true, force: true });
      fs.rmSync(dirB, { recursive: true, force: true });
    }
  });
});
