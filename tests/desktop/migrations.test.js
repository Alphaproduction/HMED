/** @jest-environment node */
'use strict';

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const Database = require('better-sqlite3');
const {
  openDatabase,
  openProductionDatabase,
  openHistoryDatabase,
  openLocalDatabases,
  getDefaultDataDir,
  checkDatabaseIntegrity,
} = require('../../desktop/storage/databases.cjs');
const {
  applyMigrations,
  applyProductionMigrations,
  applyHistoryMigrations,
  computeChecksum,
  loadMigrationFiles,
  getAppliedMigrations,
  getMigrationStatus,
  DEFAULT_MIGRATIONS_DIRS,
} = require('../../desktop/storage/migrations.cjs');

// R2 : better-sqlite3 est un module natif partage entre les fichiers de test
// d'un meme processus Jest ; la classe SqliteError appartient au contexte
// (realm) du premier fichier qui l'a charge. Le matcher toThrow de Jest ne la
// reconnait plus comme une Error dans un fichier execute ensuite. Ce helper
// capture l'exception et verifie son message sans dependre du realm.
function expectThrows(fn) {
  return {
    toThrow(pattern) {
      let error = null;
      try {
        fn();
      } catch (caught) {
        error = caught;
      }
      expect(error).not.toBeNull();
      const message = error === null || error === undefined ? '' : String(error.message || error);
      if (pattern instanceof RegExp) {
        expect(message).toMatch(pattern);
      } else if (typeof pattern === 'string') {
        expect(message).toContain(pattern);
      }
    },
  };
}

const openDbs = [];
const tempDirs = [];

function track(db) {
  openDbs.push(db);
  return db;
}

function makeTempDir() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hmed-migrations-'));
  tempDirs.push(dir);
  return dir;
}

function tableNames(db) {
  return db
    .prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name")
    .all()
    .map((row) => row.name);
}

function count(db, table) {
  return db.prepare(`SELECT COUNT(*) AS count FROM "${table}"`).get().count;
}

afterEach(() => {
  for (const db of openDbs.splice(0)) {
    try {
      if (db.open) db.close();
    } catch {
      // Nettoyage uniquement.
    }
  }
  for (const dir of tempDirs.splice(0)) {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

describe('bases SQLite locales et PRAGMAs', () => {
  test('openDatabase applique WAL, foreign_keys, synchronous=FULL et busy_timeout', () => {
    const dir = makeTempDir();
    const db = track(openDatabase(path.join(dir, 'local.db')));

    expect(db.pragma('journal_mode', { simple: true })).toBe('wal');
    expect(db.pragma('foreign_keys', { simple: true })).toBe(1);
    expect(db.pragma('synchronous', { simple: true })).toBe(2);
    expect(db.pragma('busy_timeout', { simple: true })).toBe(5000);
    expect(checkDatabaseIntegrity(db)).toEqual({ ok: true, integrity: ['ok'], foreignKeyViolations: [] });

    db.exec("CREATE TABLE t (v TEXT); INSERT INTO t (v) VALUES ('alpha');");
    const second = track(new Database(path.join(dir, 'local.db')));
    expect(second.pragma('journal_mode', { simple: true })).toBe('wal');
    expect(second.prepare('SELECT v FROM t').get()).toEqual({ v: 'alpha' });

    const custom = track(openDatabase(path.join(dir, 'custom.db'), { busyTimeoutMs: 2500 }));
    expect(custom.pragma('busy_timeout', { simple: true })).toBe(2500);
  });

  test('openLocalDatabases ouvre deux fichiers distincts avec les adaptateurs D1', async () => {
    const dir = makeTempDir();
    const local = openLocalDatabases({ dataDir: dir });
    track(local.productionDb);
    track(local.historyDb);

    expect(local.productionPath).not.toBe(local.historyPath);
    expect(fs.existsSync(local.productionPath)).toBe(true);
    expect(fs.existsSync(local.historyPath)).toBe(true);
    expect(path.basename(local.productionPath)).toBe('production.db');
    expect(path.basename(local.historyPath)).toBe('history.db');
    expect(local.env.DB).toBe(local.productionAdapter);
    expect(local.env.D2).toBe(local.historyAdapter);
    expect(local.productionDb.pragma('journal_mode', { simple: true })).toBe('wal');
    expect(local.historyDb.pragma('journal_mode', { simple: true })).toBe('wal');

    await local.env.DB.prepare('CREATE TABLE ping (v INTEGER)').run();
    await local.env.DB.prepare('INSERT INTO ping (v) VALUES (?)').bind(42).run();
    expect(await local.env.DB.prepare('SELECT v FROM ping').first('v')).toBe(42);
    expect(await local.env.D2.prepare("SELECT COUNT(*) AS count FROM sqlite_master WHERE name = 'ping'").first('count')).toBe(0);

    local.close();
    expect(local.productionDb.open).toBe(false);
    expect(local.historyDb.open).toBe(false);

    expect(getDefaultDataDir({ LOCALAPPDATA: path.join(dir, 'AppData', 'Local') }, 'win32')).toBe(
      path.join(dir, 'AppData', 'Local', 'H-MED', 'data')
    );
  });
});

describe('baseline production', () => {
  test('applique la baseline, journalise schema_migrations et ne crée aucune donnée métier', () => {
    const dir = makeTempDir();
    const db = track(openProductionDatabase(dir));
    const result = applyProductionMigrations(db);

    expect(result.applied).toEqual(['0001_baseline']);
    expect(result.skipped).toEqual([]);
    expect(result.currentVersion).toBe('0001_baseline');

    const expectedTables = [
      'break_config',
      'comments_store',
      'continuous_improvements',
      'custom_downtime_causes',
      'downtime_justifications',
      'downtime_justifications_history',
      'palettisation',
      'palettisation_historique',
      'production_data',
      'production_history',
      'schema_migrations',
      'system_config',
      'team_config',
    ];
    expect(tableNames(db)).toEqual(expectedTables);
    expect(
      db.prepare("SELECT name FROM sqlite_master WHERE type = 'view' ORDER BY name").all().map((r) => r.name)
    ).toEqual(['improvements_stats']);
    expect(
      db.prepare("SELECT name FROM sqlite_master WHERE type = 'trigger'").all()
    ).toEqual([]);

    for (const table of expectedTables.filter((name) => name !== 'schema_migrations')) {
      expect(count(db, table)).toBe(0);
    }

    const migrations = db.prepare('SELECT version, checksum, applied_at FROM schema_migrations').all();
    expect(migrations).toHaveLength(1);
    expect(migrations[0].version).toBe('0001_baseline');
    expect(migrations[0].checksum).toBe(
      computeChecksum(fs.readFileSync(path.join(DEFAULT_MIGRATIONS_DIRS.production, '0001_baseline.sql')))
    );
    expect(migrations[0].checksum).toMatch(/^[a-f0-9]{64}$/);
    expect(Number.isNaN(Date.parse(migrations[0].applied_at))).toBe(false);
    expect(checkDatabaseIntegrity(db).ok).toBe(true);
  });

  test('production_data reflète le schéma final (post-0025) avec contraintes et index', () => {
    const dir = makeTempDir();
    const db = track(openProductionDatabase(dir));
    applyProductionMigrations(db);

    const xinfo = db.prepare("PRAGMA table_xinfo('production_data')").all();
    expect(xinfo.filter((col) => col.hidden === 0).map((col) => col.name)).toEqual([
      'id',
      'production_date',
      'hour',
      'team_number',
      'quantity_produced',
      'quantity_compliant',
      'downtime_minutes',
      'fabrication_order',
      'batch_number',
      'rework_quantity',
      'hourly_objective',
      'created_at',
      'updated_at',
    ]);
    expect(xinfo.filter((col) => col.hidden === 2 || col.hidden === 3).map((col) => col.name)).toEqual([
      'quantity_rejected',
    ]);
    const names = xinfo.map((col) => col.name);
    for (const legacy of ['operator_comment', 'supervisor_comment', 'downtime_justified', 'impactTRS', 'impactTRG']) {
      expect(names).not.toContain(legacy);
    }
    const producedColumn = xinfo.find((col) => col.name === 'quantity_produced');
    expect(producedColumn.type).toBe('INTEGER');
    expect(producedColumn.notnull).toBe(0);
    expect(producedColumn.dflt_value).toBe('NULL');

    const explicitIndexes = db
      .prepare("SELECT name FROM sqlite_master WHERE type = 'index' AND sql IS NOT NULL ORDER BY name")
      .all()
      .map((row) => row.name);
    expect(explicitIndexes).toEqual([
      'idx_comments_composite',
      'idx_comments_date',
      'idx_custom_causes_active',
      'idx_custom_causes_category',
      'idx_custom_causes_unique',
      'idx_history_date',
      'idx_history_date_team',
      'idx_improvements_date',
      'idx_improvements_status',
      'idx_improvements_team',
      'idx_justif_history_date',
      'idx_justifications_date_hour_team',
      'idx_justifications_production_id',
      'idx_justifications_type',
      'idx_palettisation_date',
      'idx_palettisation_hist_date',
      'idx_production_date_hour',
      'idx_production_full',
      'idx_production_team',
    ]);

    const insertProd = db.prepare(
      'INSERT INTO production_data (production_date, hour, team_number, quantity_produced, quantity_compliant) VALUES (?, ?, ?, ?, ?)'
    );
    const info = insertProd.run('2026-12-22', '08h-09h', 1, 100, 90);
    expectThrows(() => insertProd.run('2026-12-22', '08h-09h', 1, 120, 110)).toThrow(/UNIQUE/);
    expect(
      db.prepare('SELECT quantity_rejected FROM production_data WHERE id = ?').get(info.lastInsertRowid)
    ).toEqual({ quantity_rejected: 10 });
    expect(
      db.prepare('SELECT quantity_rejected FROM production_data WHERE id = ?').get(
        db.prepare(
          "INSERT INTO production_data (production_date, hour, team_number, quantity_produced, quantity_compliant) VALUES ('2026-12-22', '09h-10h', 1, NULL, NULL)"
        ).run().lastInsertRowid
      )
    ).toEqual({ quantity_rejected: null });

    const dji = db.prepare(
      'INSERT INTO downtime_justifications (production_date, hour, team_number, category, reason, duration_minutes, production_id) VALUES (?, ?, ?, ?, ?, ?, ?)'
    ).run('2026-12-22', '08h-09h', 1, 'pause', 'Pause équipe', 15, info.lastInsertRowid);
    expect(dji.changes).toBe(1);
    const justifCols = db.prepare("PRAGMA table_info('downtime_justifications')").all().map((c) => c.name);
    expect(justifCols).toEqual(expect.arrayContaining(['type', 'impactTRS', 'impactTRG', 'production_id']));
    const defaults = db.prepare('SELECT type, impactTRS, impactTRG FROM downtime_justifications WHERE id = ?').get(dji.lastInsertRowid);
    expect(defaults).toEqual({ type: 'legacy', impactTRS: 1, impactTRG: 1 });

    db.prepare('DELETE FROM production_data WHERE id = ?').run(info.lastInsertRowid);
    expect(count(db, 'downtime_justifications')).toBe(0);
  });
});

describe('baseline history', () => {
  test('crée les tables/triggers D2, les métadonnées et bloque toute modification d’archive', () => {
    const dir = makeTempDir();
    const db = track(openHistoryDatabase(dir));
    const result = applyHistoryMigrations(db);

    expect(result.applied).toEqual(['0001_baseline']);
    expect(tableNames(db)).toEqual([
      'audit_chain_metadata',
      'audit_trail',
      'downtime_justifications',
      'equipment',
      'production_data',
      'schema_migrations',
      'security_blocked_attempts',
      'security_metadata',
      'sync_metadata',
      'team_config',
    ]);
    expect(
      db.prepare("SELECT name FROM sqlite_master WHERE type = 'trigger' ORDER BY name").all().map((r) => r.name)
    ).toEqual([
      'lock_archives_no_delete_justifications',
      'lock_archives_no_delete_production',
      'lock_archives_no_update_justifications',
      'lock_archives_no_update_production',
      'lock_audit_no_delete',
      'lock_audit_no_update',
    ]);
    expect(db.prepare('SELECT * FROM sync_metadata WHERE id = 1').get()).toEqual(
      expect.objectContaining({ id: 1, records_synced: 0 })
    );
    expect(db.prepare('SELECT * FROM audit_chain_metadata WHERE id = 1').get()).toEqual(
      expect.objectContaining({ id: 1, last_sequence_number: 0, total_entries: 0 })
    );
    expect(db.prepare('SELECT version, protection_level FROM security_metadata WHERE id = 1').get()).toEqual({
      version: '9.7.7',
      protection_level: 'NUCLEAR',
    });

    const auditCols = db.prepare("PRAGMA table_info('audit_trail')").all().map((col) => col.name);
    expect(auditCols).toEqual(
      expect.arrayContaining([
        'timestamp',
        'action_type',
        'production_date',
        'hour',
        'team_number',
        'previous_hash',
        'entry_hash',
        'sequence_number',
      ])
    );

    db.prepare(
      "INSERT INTO production_data (production_date, hour, team_number, quantity_produced, quantity_compliant) VALUES ('2026-12-20', '08h-09h', 1, '120', '115')"
    ).run();
    expectThrows(() => db.prepare("UPDATE production_data SET quantity_produced = '999'").run()).toThrow(/Interdiction formelle/);
    expectThrows(() => db.prepare('DELETE FROM production_data').run()).toThrow(/Interdiction formelle/);

    db.prepare(
      "INSERT INTO downtime_justifications (production_date, hour, team_number, duration_minutes, cause) VALUES ('2026-12-20', '08h-09h', 1, 10, 'panne')"
    ).run();
    expectThrows(() => db.prepare('UPDATE downtime_justifications SET duration_minutes = 20').run()).toThrow(/Interdiction formelle/);
    expectThrows(() => db.prepare('DELETE FROM downtime_justifications').run()).toThrow(/Interdiction formelle/);

    db.prepare(
      "INSERT INTO audit_trail (action_type, production_date, hour, team_number, entry_hash) VALUES ('CREATE', '2026-12-20', '08h-09h', 1, 'hash-1')"
    ).run();
    expectThrows(() => db.prepare("UPDATE audit_trail SET entry_hash = 'falsifie'").run()).toThrow(/Interdiction formelle/);
    expectThrows(() => db.prepare('DELETE FROM audit_trail').run()).toThrow(/Interdiction formelle/);
    expect(count(db, 'production_data')).toBe(1);
    expect(count(db, 'audit_trail')).toBe(1);
    expect(checkDatabaseIntegrity(db).ok).toBe(true);
  });

  test('production et history sont physiquement séparées et n’échangent aucune table', () => {
    const dir = makeTempDir();
    const prod = track(openProductionDatabase(dir));
    const hist = track(openHistoryDatabase(dir));
    applyProductionMigrations(prod);
    applyHistoryMigrations(hist);

    expect(tableNames(prod)).not.toContain('audit_trail');
    expect(tableNames(prod)).not.toContain('security_metadata');
    expect(tableNames(hist)).not.toContain('comments_store');
    expect(tableNames(hist)).not.toContain('palettisation');
    expect(tableNames(hist)).not.toContain('manual_audit_logs');
    expect(fs.existsSync(path.join(dir, 'production.db'))).toBe(true);
    expect(fs.existsSync(path.join(dir, 'history.db'))).toBe(true);
  });
});

describe('runner de migrations', () => {
  function writeMigration(dir, name, sql) {
    fs.writeFileSync(path.join(dir, name), sql, 'utf8');
  }

  test('est idempotent, détecte les dérives de checksum et expose le statut', () => {
    const root = makeTempDir();
    const migDir = path.join(root, 'migrations');
    fs.mkdirSync(migDir);
    writeMigration(migDir, '0001_init.sql', 'CREATE TABLE notes (id INTEGER PRIMARY KEY, body TEXT NOT NULL);');
    const db = track(openDatabase(path.join(root, 'runner.db')));

    const first = applyMigrations(db, migDir);
    expect(first.applied).toEqual(['0001_init']);
    expect(first.skipped).toEqual([]);
    expect(getAppliedMigrations(db)).toHaveLength(1);

    const second = applyMigrations(db, migDir);
    expect(second.applied).toEqual([]);
    expect(second.skipped).toEqual(['0001_init']);
    expect(getAppliedMigrations(db)).toHaveLength(1);
    expect(getMigrationStatus(db, migDir)).toEqual(
      expect.objectContaining({ pending: [], drifted: [], missingFiles: [] })
    );

    fs.appendFileSync(path.join(migDir, '0001_init.sql'), '\n-- contenu modifié après application\n');
    expect(() => applyMigrations(db, migDir)).toThrow(/checksum/i);
    expect(getMigrationStatus(db, migDir).drifted).toEqual(['0001_init']);
    expect(count(db, 'schema_migrations')).toBe(1);
  });

  test('trie les migrations, rollback une migration en échec et reprend après correction', () => {
    const root = makeTempDir();
    const migDir = path.join(root, 'migrations');
    fs.mkdirSync(migDir);
    writeMigration(migDir, '0010_third.sql', 'CREATE TABLE third (id INTEGER PRIMARY KEY);');
    writeMigration(migDir, '0002_second.sql', 'CREATE TABLE second (id INTEGER PRIMARY KEY, label TEXT);');
    writeMigration(
      migDir,
      '0001_first.sql',
      "CREATE TABLE first (id INTEGER PRIMARY KEY, label TEXT); INSERT INTO first (label) VALUES ('ok');"
    );
    expect(loadMigrationFiles(migDir).map((file) => file.version)).toEqual([
      '0001_first',
      '0002_second',
      '0010_third',
    ]);

    const db = track(openDatabase(path.join(root, 'rollback.db')));
    const result = applyMigrations(db, migDir);
    expect(result.applied).toEqual(['0001_first', '0002_second', '0010_third']);

    const migDir2 = path.join(root, 'migrations-rollback');
    fs.mkdirSync(migDir2);
    writeMigration(migDir2, '0001_ok.sql', 'CREATE TABLE ok (id INTEGER PRIMARY KEY);');
    writeMigration(
      migDir2,
      '0002_broken.sql',
      "CREATE TABLE broken (id INTEGER PRIMARY KEY); INSERT INTO broken (id) VALUES (1); INSERT INTO table_absente (id) VALUES (1);"
    );
    const db2 = track(openDatabase(path.join(root, 'rollback2.db')));
    expect(() => applyMigrations(db2, migDir2)).toThrow(/0002_broken/);
    expect(tableNames(db2)).toEqual(['ok', 'schema_migrations']);
    expect(getAppliedMigrations(db2).map((row) => row.version)).toEqual(['0001_ok']);
    expect(getMigrationStatus(db2, migDir2).pending).toEqual(['0002_broken']);

    writeMigration(
      migDir2,
      '0002_broken.sql',
      "CREATE TABLE broken (id INTEGER PRIMARY KEY); INSERT INTO broken (id) VALUES (1); INSERT INTO ok (id) VALUES (7);"
    );
    const resumed = applyMigrations(db2, migDir2);
    expect(resumed.applied).toEqual(['0002_broken']);
    expect(resumed.skipped).toEqual(['0001_ok']);
    expect(count(db2, 'broken')).toBe(1);
    expect(count(db2, 'ok')).toBe(1);
  });

  test('refuse une migration non appliquée antérieure à la dernière version et les fichiers disparus', () => {
    const root = makeTempDir();
    const migDir = path.join(root, 'migrations');
    fs.mkdirSync(migDir);
    writeMigration(migDir, '0002_late.sql', 'CREATE TABLE late (id INTEGER PRIMARY KEY);');
    const db = track(openDatabase(path.join(root, 'out-of-order.db')));
    expect(applyMigrations(db, migDir).applied).toEqual(['0002_late']);

    writeMigration(migDir, '0001_early.sql', 'CREATE TABLE early (id INTEGER PRIMARY KEY);');
    expect(() => applyMigrations(db, migDir)).toThrow(/antérieure|ordre|out-of-order/i);
    expect(tableNames(db)).not.toContain('early');
    const forced = applyMigrations(db, migDir, { allowOutOfOrder: true });
    expect(forced.applied).toEqual(['0001_early']);
    expect(tableNames(db)).toContain('early');

    fs.rmSync(path.join(migDir, '0002_late.sql'));
    const otherDb = track(openDatabase(path.join(root, 'missing.db')));
    expect(getAppliedMigrations(otherDb)).toEqual([]);
    fs.mkdirSync(path.join(root, 'migrations-missing'));
    const missingDir = path.join(root, 'migrations-missing');
    writeMigration(missingDir, '0001_one.sql', 'CREATE TABLE one (id INTEGER PRIMARY KEY);');
    writeMigration(missingDir, '0002_two.sql', 'CREATE TABLE two (id INTEGER PRIMARY KEY);');
    applyMigrations(otherDb, missingDir);
    fs.rmSync(path.join(missingDir, '0002_two.sql'));
    expect(getMigrationStatus(otherDb, missingDir).missingFiles).toEqual(['0002_two']);
    expect(() => applyMigrations(otherDb, missingDir)).toThrow(/introuvable|disparu|missing/i);
    expect(() => applyMigrations(db, path.join(root, 'dossier-inexistant'))).toThrow();
  });

  test('calcule un checksum identique en LF et CRLF et conserve les checksums des baselines', () => {
    const sql = "CREATE TABLE notes (id INTEGER PRIMARY KEY, body TEXT);\nINSERT INTO notes (body) VALUES ('éà');\n";
    const lf = Buffer.from(sql, 'utf8');
    const crlf = Buffer.from(sql.replace(/\n/g, '\r\n'), 'utf8');
    expect(computeChecksum(crlf)).toBe(computeChecksum(lf));

    const productionLf = Buffer.from(
      fs.readFileSync(path.join(DEFAULT_MIGRATIONS_DIRS.production, '0001_baseline.sql'), 'utf8').replace(/\r\n/g, '\n'),
      'utf8'
    );
    const historyLf = Buffer.from(
      fs.readFileSync(path.join(DEFAULT_MIGRATIONS_DIRS.history, '0001_baseline.sql'), 'utf8').replace(/\r\n/g, '\n'),
      'utf8'
    );
    expect(computeChecksum(productionLf)).toBe(
      '39415b503d5ac4f97cf48cc53fac2ce687ca17447900464a13d8cf03963495f0'
    );
    expect(computeChecksum(historyLf)).toBe(
      'c160d43dfc05cedc1b0dd30a3e79808a2c89a58685dd77b5a8719a7a7ade0fbf'
    );

    const root = makeTempDir();
    const migDir = path.join(root, 'migrations');
    fs.mkdirSync(migDir);
    const migFile = path.join(migDir, '0001_init.sql');
    fs.writeFileSync(migFile, lf);
    const db = track(openDatabase(path.join(root, 'eol.db')));
    expect(applyMigrations(db, migDir).applied).toEqual(['0001_init']);

    // Le même SQL avec des fins de ligne CRLF ne doit pas être vu comme une dérive.
    fs.writeFileSync(migFile, crlf);
    expect(() => applyMigrations(db, migDir)).not.toThrow();
    const second = applyMigrations(db, migDir);
    expect(second.applied).toEqual([]);
    expect(second.skipped).toEqual(['0001_init']);
    expect(getMigrationStatus(db, migDir).drifted).toEqual([]);
  });
});
