/** @jest-environment node */
'use strict';

const crypto = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {
  openDatabase,
  openProductionDatabase,
  openHistoryDatabase,
  checkDatabaseIntegrity,
} = require('../../desktop/storage/databases.cjs');
const {
  applyProductionMigrations,
  applyHistoryMigrations,
} = require('../../desktop/storage/migrations.cjs');
const {
  EXPORT_FORMAT,
  createExportBundle,
  validateExportBundle,
  writeExportFile,
  readExportFile,
  exportDatabaseToFile,
  importDatabase,
} = require('../../desktop/storage/import-export.cjs');
const {
  backupDatabase,
  verifyBackup,
  restoreDatabase,
} = require('../../desktop/storage/backup.cjs');

// R2 : helper de verification des erreurs SQLite (SqliteError d'un autre realm
// Jest apres chargement de better-sqlite3 par un autre fichier de test).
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
const FIXED_DATE = '2026-01-02T03:04:05.000Z';

function track(db) {
  openDbs.push(db);
  return db;
}

function makeTempDir() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hmed-desktop-io-'));
  tempDirs.push(dir);
  return dir;
}

function sha256File(filePath) {
  return crypto.createHash('sha256').update(fs.readFileSync(filePath)).digest('hex');
}

function count(db, table) {
  return db.prepare(`SELECT COUNT(*) AS count FROM "${table}"`).get().count;
}

function openFreshProduction(dir, name = 'production.db') {
  const db = track(openDatabase(path.join(dir, name)));
  applyProductionMigrations(db);
  return db;
}

function openFreshHistory(dir, name = 'history.db') {
  const db = track(openDatabase(path.join(dir, name)));
  applyHistoryMigrations(db);
  return db;
}

function seedProduction(db) {
  db.prepare("INSERT INTO team_config (team_number, start_time, end_time) VALUES (1, '06:00', '13:00')").run();
  db.prepare(
    `INSERT INTO production_data
      (production_date, hour, team_number, quantity_produced, quantity_compliant, downtime_minutes,
       fabrication_order, batch_number, rework_quantity, hourly_objective)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run('2026-12-20', '08h-09h', 1, 1200, 1180, 12.5, 'OF-001', 'LOT-A', 2, 2400);
  db.prepare(
    `INSERT INTO production_data
      (production_date, hour, team_number, quantity_produced, quantity_compliant, downtime_minutes, hourly_objective)
     VALUES (?, ?, ?, ?, ?, ?, ?)`
  ).run('2026-12-20', '09h-10h', 2, 0, 0, 0, 2500);
  const firstProductionId = db.prepare('SELECT id FROM production_data ORDER BY id LIMIT 1').get().id;

  db.prepare(
    `INSERT INTO downtime_justifications
      (production_date, hour, team_number, category, reason, duration_minutes, priority, status,
       type, impactTRS, impactTRG, production_id)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run('2026-12-20', '08h-09h', 1, 'panne_mecanique', 'Panne « presse »', 12.5, 'high', 'confirmed', 'unplanned', 1, 1, firstProductionId);
  db.prepare(
    `INSERT INTO downtime_justifications
      (production_date, hour, team_number, category, reason, duration_minutes, type, impactTRS, impactTRG)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run('2026-12-20', '09h-10h', 2, 'pause', 'Pause café', 15, 'planned', 0, 1);

  db.prepare(
    `INSERT INTO comments_store (production_date, hour_slot, team_number, operator_comment, justifications, updated_at)
     VALUES (?, ?, ?, ?, ?, ?)`
  ).run(
    '2026-12-20',
    '08h-09h',
    1,
    'Opératrice été – café ☕',
    JSON.stringify([{ reason: 'Arrêt presse', duration_minutes: 12.5, planned: false }]),
    '2026-12-20 08:30:00'
  );
  db.prepare("INSERT INTO custom_downtime_causes (cause_text, category, created_by) VALUES (?, ?, ?)").run(
    'Panne capteur',
    'custom',
    'op-1'
  );
  db.prepare(
    `INSERT INTO continuous_improvements (date, hour, team, description, category, status, impact)
     VALUES (?, ?, ?, ?, ?, ?, ?)`
  ).run('2026-12-20', 8, '1', 'Réduire le temps de changement de série', 'productivity', 'pending', '5 min');
  db.prepare(
    `INSERT INTO palettisation
      (production_date, team_number, numero_palette_base, produits_par_carton, cartons_par_palette,
       cartons_initial_palette, cartons_produits_jour)
     VALUES (?, ?, ?, ?, ?, ?, ?)`
  ).run('2026-12-20', 1, 10, 24, 48, 6, 20);
  db.prepare(
    `INSERT INTO palettisation_historique
      (production_date, team_number, heure, cartons_ajoutes, cartons_total, numero_palette)
     VALUES (?, ?, ?, ?, ?, ?)`
  ).run('2026-12-20', 1, '08h-09h', 20, 26, 10);
  db.prepare(
    `INSERT INTO production_history
      (production_date, hour, team_number, quantity_produced, quantity_compliant, operator_comment, supervisor_comment)
     VALUES (?, ?, ?, ?, ?, ?, ?)`
  ).run('2026-12-19', '08h-09h', 1, '800', '790', 'Commentaire historique', 'Validé');
  db.prepare(
    `INSERT INTO downtime_justifications_history
      (production_date, hour, team_number, equipment_id, equipment_name, cause, duration_minutes, is_planned, comment)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run('2026-12-19', '08h-09h', 1, 3, 'Remplisseuse', 'Nettoyage', 10, 1, 'Planifié');
}

function seedHistory(db) {
  db.prepare(
    `INSERT INTO production_data
      (production_date, hour, team_number, quantity_produced, quantity_compliant, downtime_minutes,
       operator_comment, supervisor_comment, fabrication_order, batch_number)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run('2026-12-19', '08h-09h', 1, '1200', '1190', 10, 'Équipe A', 'RAS', 'OF-77', 'LOT-H');
  db.prepare(
    `INSERT INTO downtime_justifications
      (production_date, hour, team_number, equipment_id, equipment_name, cause, duration_minutes, is_planned, comment)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run('2026-12-19', '08h-09h', 1, 2, 'Étiqueteuse', 'Réglage', 8, 1, 'Début de série');
  db.prepare("INSERT INTO team_config (team_number, team_name, start_time, end_time) VALUES (1, 'Équipe matin', '06:00', '13:00')").run();
  db.prepare("INSERT INTO equipment (name, category, is_active, display_order) VALUES ('Étiqueteuse', 'planned', 1, 1)").run();
  db.prepare(
    `INSERT INTO audit_trail (action_type, production_date, hour, team_number, field_name, old_value, new_value, entry_hash, sequence_number)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run('UPDATE', '2026-12-19', '08h-09h', 1, 'quantity_produced', '1100', '1200', 'hash-a', 1);
  db.prepare(
    `INSERT INTO audit_trail (action_type, production_date, hour, team_number, field_name, old_value, new_value, previous_hash, entry_hash, sequence_number)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run('UPDATE', '2026-12-19', '08h-09h', 1, 'quantity_compliant', '1100', '1190', 'hash-a', 'hash-b', 2);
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

describe('export / import logique D1-D2', () => {
  test('exporte un bundle portable sans tables internes ni colonne générée', () => {
    const dir = makeTempDir();
    const sourceDir = path.join(dir, 'source');
    fs.mkdirSync(sourceDir);
    const source = openFreshProduction(sourceDir);
    seedProduction(source);

    const bundle = createExportBundle(source, { database: 'production', exportedAt: FIXED_DATE });
    expect(bundle.format).toBe(EXPORT_FORMAT);
    expect(bundle.database).toBe('production');
    expect(bundle.exportedAt).toBe(FIXED_DATE);
    expect(Object.keys(bundle.tables)).toEqual(Object.keys(bundle.tables).slice().sort());
    expect(Object.keys(bundle.tables)).toHaveLength(12);
    expect(bundle.tables).not.toHaveProperty('schema_migrations');
    expect(bundle.tables).not.toHaveProperty('sqlite_sequence');
    expect(bundle.tables.production_data).toHaveLength(2);
    expect(bundle.tables.production_data[0]).toEqual(
      expect.objectContaining({
        production_date: '2026-12-20',
        hour: '08h-09h',
        team_number: 1,
        quantity_produced: 1200,
        quantity_compliant: 1180,
      })
    );
    expect(Object.keys(bundle.tables.production_data[0])).not.toContain('quantity_rejected');
    expect(bundle.tables.comments_store[0].operator_comment).toBe('Opératrice été – café ☕');
    expect(JSON.parse(bundle.tables.comments_store[0].justifications)).toEqual([
      { reason: 'Arrêt presse', duration_minutes: 12.5, planned: false },
    ]);
    expect(bundle.tables.downtime_justifications[0].reason).toBe('Panne « presse »');
    expect(bundle.tables.team_config).toHaveLength(1);
    expect(bundle.tables.audit_trail).toBeUndefined();
    expect(validateExportBundle(bundle)).toBe(bundle);

    const filePath = path.join(dir, 'exports', 'production.json');
    const written = exportDatabaseToFile(source, filePath, { database: 'production', exportedAt: FIXED_DATE });
    expect(written.filePath).toBe(filePath);
    expect(written.sha256).toBe(sha256File(filePath));
    expect(written.tableCounts.comments_store).toBe(1);
    expect(readExportFile(filePath)).toEqual(bundle);

    const secondPath = path.join(dir, 'exports', 'production-copy.json');
    const manualWrite = writeExportFile(bundle, secondPath);
    expect(manualWrite.sha256).toBe(written.sha256);
    expect(secondPath).not.toBe(filePath);
  });

  test('import en dry-run calcule le rapport complet sans modifier la cible', async () => {
    const dir = makeTempDir();
    const sourceDir = path.join(dir, 'source');
    fs.mkdirSync(sourceDir);
    const source = openFreshProduction(sourceDir);
    seedProduction(source);
    const bundle = createExportBundle(source, { database: 'production', exportedAt: FIXED_DATE });
    const sourceTotal = Object.values(bundle.tables).reduce((sum, rows) => sum + rows.length, 0);

    const targetDir = path.join(dir, 'target');
    fs.mkdirSync(targetDir);
    const target = openFreshProduction(targetDir);

    const report = await importDatabase(target, bundle, { dryRun: true });
    expect(report.dryRun).toBe(true);
    expect(report.applied).toBe(false);
    expect(report.database).toBe('production');
    expect(report.totals).toEqual(
      expect.objectContaining({ sourceRows: sourceTotal, inserted: sourceTotal, unchanged: 0, conflicts: 0 })
    );
    expect(report.checks).toEqual({ integrity: 'ok', foreignKeyViolations: 0 });

    for (const [table, rows] of Object.entries(bundle.tables)) {
      const entry = report.tables.find((item) => item.table === table);
      expect(entry).toEqual(
        expect.objectContaining({
          table,
          sourceRows: rows.length,
          targetRowsBefore: 0,
          targetRowsAfter: rows.length,
          inserted: rows.length,
          unchanged: 0,
          conflicts: 0,
        })
      );
    }

    for (const table of Object.keys(bundle.tables)) {
      expect(count(target, table)).toBe(0);
    }
    expect(checkDatabaseIntegrity(target)).toEqual({ ok: true, integrity: ['ok'], foreignKeyViolations: [] });
  });

  test('import transactionnel préserve clés, relations, JSON et Unicode en production', async () => {
    const dir = makeTempDir();
    const sourceDir = path.join(dir, 'source');
    fs.mkdirSync(sourceDir);
    const source = openFreshProduction(sourceDir);
    seedProduction(source);
    const bundle = createExportBundle(source, { database: 'production', exportedAt: FIXED_DATE });
    const sourceTotal = Object.values(bundle.tables).reduce((sum, rows) => sum + rows.length, 0);

    const targetDir = path.join(dir, 'target');
    fs.mkdirSync(targetDir);
    const target = openFreshProduction(targetDir);
    const report = await importDatabase(target, bundle);

    expect(report.dryRun).toBe(false);
    expect(report.applied).toBe(true);
    expect(report.totals).toEqual(
      expect.objectContaining({ sourceRows: sourceTotal, inserted: sourceTotal, unchanged: 0, conflicts: 0 })
    );
    expect(report.checks).toEqual({ integrity: 'ok', foreignKeyViolations: 0 });

    for (const [table, rows] of Object.entries(bundle.tables)) {
      expect(count(target, table)).toBe(rows.length);
    }

    const production = target
      .prepare('SELECT id, quantity_produced, quantity_compliant, quantity_rejected FROM production_data ORDER BY id')
      .all();
    expect(production).toEqual([
      { id: 1, quantity_produced: 1200, quantity_compliant: 1180, quantity_rejected: 20 },
      { id: 2, quantity_produced: 0, quantity_compliant: 0, quantity_rejected: 0 },
    ]);
    const justification = target
      .prepare('SELECT production_id, reason, duration_minutes, type, impactTRS, impactTRG FROM downtime_justifications ORDER BY id LIMIT 1')
      .get();
    expect(justification).toEqual({
      production_id: 1,
      reason: 'Panne « presse »',
      duration_minutes: 12.5,
      type: 'unplanned',
      impactTRS: 1,
      impactTRG: 1,
    });
    const comment = target.prepare('SELECT operator_comment, justifications FROM comments_store').get();
    expect(comment.operator_comment).toBe('Opératrice été – café ☕');
    expect(JSON.parse(comment.justifications)).toEqual([
      { reason: 'Arrêt presse', duration_minutes: 12.5, planned: false },
    ]);
    expect(target.prepare('SELECT COUNT(*) AS total FROM improvements_stats').get().total).toBe(1);
    expect(target.prepare('PRAGMA foreign_key_check').all()).toEqual([]);
    expect(checkDatabaseIntegrity(target)).toEqual({ ok: true, integrity: ['ok'], foreignKeyViolations: [] });
  });

  test('import history fonctionne avec les triggers immuables et les métadonnées préexistantes', async () => {
    const dir = makeTempDir();
    const sourceDir = path.join(dir, 'hist-source');
    fs.mkdirSync(sourceDir);
    const source = openFreshHistory(sourceDir);
    seedHistory(source);
    const bundle = createExportBundle(source, { database: 'history', exportedAt: FIXED_DATE });

    const targetDir = path.join(dir, 'hist-target');
    fs.mkdirSync(targetDir);
    const target = openFreshHistory(targetDir);
    const report = await importDatabase(target, bundle);

    expect(report.applied).toBe(true);
    expect(report.checks).toEqual({ integrity: 'ok', foreignKeyViolations: 0 });
    expect(report.tables.find((t) => t.table === 'production_data')).toEqual(
      expect.objectContaining({ sourceRows: 1, inserted: 1, unchanged: 0 })
    );
    expect(report.tables.find((t) => t.table === 'audit_trail')).toEqual(
      expect.objectContaining({ sourceRows: 2, inserted: 2, unchanged: 0 })
    );
    expect(report.tables.find((t) => t.table === 'sync_metadata')).toEqual(
      expect.objectContaining({ sourceRows: 1, inserted: 0, unchanged: 1 })
    );
    expect(report.tables.find((t) => t.table === 'audit_chain_metadata')).toEqual(
      expect.objectContaining({ sourceRows: 1, inserted: 0, unchanged: 1 })
    );
    expect(report.tables.find((t) => t.table === 'security_metadata')).toEqual(
      expect.objectContaining({ sourceRows: 1, inserted: 0, unchanged: 1 })
    );

    expect(count(target, 'production_data')).toBe(1);
    expect(count(target, 'audit_trail')).toBe(2);
    expect(target.prepare('SELECT operator_comment FROM production_data').get().operator_comment).toBe('Équipe A');
    expect(target.prepare('SELECT last_sync_date, records_synced FROM sync_metadata WHERE id = 1').get()).toEqual({
      last_sync_date: null,
      records_synced: 0,
    });
    expect(
      target.prepare("SELECT COUNT(*) AS count FROM sqlite_master WHERE type = 'trigger'").get().count
    ).toBe(6);
    expectThrows(() => target.prepare("UPDATE production_data SET operator_comment = 'modifié'").run()).toThrow(
      /Interdiction formelle/
    );
    expect(checkDatabaseIntegrity(target).ok).toBe(true);
  });

  test('réimport est idempotent et un conflit annule tout l’import sans écrasement', async () => {
    const dir = makeTempDir();
    const sourceDir = path.join(dir, 'source');
    fs.mkdirSync(sourceDir);
    const source = openFreshProduction(sourceDir);
    seedProduction(source);
    const bundle = createExportBundle(source, { database: 'production', exportedAt: FIXED_DATE });
    const sourceTotal = Object.values(bundle.tables).reduce((sum, rows) => sum + rows.length, 0);
    const targetDir = path.join(dir, 'target');
    fs.mkdirSync(targetDir);
    const target = openFreshProduction(targetDir);

    const first = await importDatabase(target, bundle);
    expect(first.totals.inserted).toBe(sourceTotal);
    const second = await importDatabase(target, bundle);
    expect(second.applied).toBe(true);
    expect(second.totals).toEqual(
      expect.objectContaining({ sourceRows: sourceTotal, inserted: 0, unchanged: sourceTotal, conflicts: 0 })
    );
    expect(count(target, 'comments_store')).toBe(1);
    expect(count(target, 'production_data')).toBe(2);

    const conflicting = JSON.parse(JSON.stringify(bundle));
    const originalRow = conflicting.tables.comments_store[0];
    const newRow = {
      ...originalRow,
      id: 999,
      hour_slot: '10h-11h',
      team_number: 2,
      operator_comment: 'Ligne nouvelle qui doit être annulée',
    };
    originalRow.operator_comment = 'Valeur divergente';
    conflicting.tables.comments_store = [newRow, originalRow];

    await expect(importDatabase(target, conflicting)).rejects.toMatchObject({ code: 'IMPORT_CONFLICT' });
    expect(count(target, 'comments_store')).toBe(1);
    expect(target.prepare('SELECT id, operator_comment FROM comments_store').get()).toEqual({
      id: 1,
      operator_comment: 'Opératrice été – café ☕',
    });
  });

  test('rejette les bundles invalides, tables inconnues et colonnes manquantes', async () => {
    const dir = makeTempDir();
    const sourceDir = path.join(dir, 'source');
    fs.mkdirSync(sourceDir);
    const source = openFreshProduction(sourceDir);
    seedProduction(source);
    const bundle = createExportBundle(source, { database: 'production', exportedAt: FIXED_DATE });
    const targetDir = path.join(dir, 'target');
    fs.mkdirSync(targetDir);
    const target = openFreshProduction(targetDir);

    expect(() => validateExportBundle(null)).toThrow();
    expect(() => validateExportBundle({ ...bundle, format: 'autre-format' })).toThrow(/format/i);
    expect(() => validateExportBundle({ ...bundle, tables: { comments_store: 'pas-un-tableau' } })).toThrow();

    await expect(
      importDatabase(target, {
        format: EXPORT_FORMAT,
        database: 'production',
        exportedAt: FIXED_DATE,
        tables: { table_inconnue: [{ id: 1 }] },
      })
    ).rejects.toThrow(/inconnue|inconnu/i);

    const missingColumns = JSON.parse(JSON.stringify(bundle));
    missingColumns.tables.comments_store = [{ id: 50, production_date: '2026-12-20' }];
    await expect(importDatabase(target, missingColumns)).rejects.toThrow(/colonne|manquant/i);

    const extraColumn = JSON.parse(JSON.stringify(bundle));
    extraColumn.tables.comments_store = [{ ...extraColumn.tables.comments_store[0], id: 51, colonne_inconnue: 1 }];
    await expect(importDatabase(target, extraColumn)).rejects.toThrow(/colonne inconnue/i);

    await expect(importDatabase(target, path.join(dir, 'fichier-absent.json'))).rejects.toThrow();
    expect(count(target, 'comments_store')).toBe(0);
    expect(count(target, 'production_data')).toBe(0);
  });
});

describe('sauvegarde et restauration vérifiées', () => {
  test('backup à chaud en WAL produit une sauvegarde vérifiée et autonome', async () => {
    const dir = makeTempDir();
    const sourceDir = path.join(dir, 'source');
    fs.mkdirSync(sourceDir);
    const db = openFreshProduction(sourceDir);
    seedProduction(db);
    expect(db.pragma('journal_mode', { simple: true })).toBe('wal');
    expect(fs.existsSync(path.join(sourceDir, 'production.db-wal'))).toBe(true);

    const backupPath = path.join(dir, 'backups', 'production-backup.db');
    const manifest = await backupDatabase(db, backupPath, { database: 'production' });
    expect(manifest).toEqual(
      expect.objectContaining({
        filePath: backupPath,
        database: 'production',
        integrity: 'ok',
        foreignKeyViolations: 0,
      })
    );
    expect(manifest.sha256).toMatch(/^[a-f0-9]{64}$/);
    expect(manifest.sizeBytes).toBeGreaterThan(0);
    expect(manifest.tables.production_data).toBe(2);
    expect(manifest.tables.comments_store).toBe(1);
    expect(manifest.tables.schema_migrations).toBe(1);
    expect(Number.isNaN(Date.parse(manifest.createdAt))).toBe(false);
    await expect(backupDatabase(db, backupPath, { database: 'production' })).rejects.toThrow(/existe|overwrite/i);

    const verified = verifyBackup(backupPath, { expectedSha256: manifest.sha256 });
    expect(verified.ok).toBe(true);
    expect(verified.sha256).toBe(manifest.sha256);
    expect(verified.sha256Matches).toBe(true);
    expect(verified.tables).toEqual(manifest.tables);

    await db
      .prepare('INSERT INTO custom_downtime_causes (cause_text, category, created_by) VALUES (?, ?, ?)')
      .run('Après sauvegarde', 'custom', 'op-2');
    db.close();

    for (const suffix of ['', '-wal', '-shm']) {
      fs.rmSync(path.join(sourceDir, `production.db${suffix}`), { force: true });
    }

    const restoredPath = path.join(dir, 'restored', 'production.db');
    const restored = restoreDatabase(backupPath, restoredPath, { expectedSha256: manifest.sha256 });
    expect(restored).toEqual(
      expect.objectContaining({
        targetPath: restoredPath,
        restoredFrom: backupPath,
        sha256: manifest.sha256,
        integrity: 'ok',
        foreignKeyViolations: 0,
      })
    );

    const reopened = track(openDatabase(restoredPath));
    expect(reopened.pragma('journal_mode', { simple: true })).toBe('wal');
    expect(reopened.pragma('foreign_keys', { simple: true })).toBe(1);
    expect(reopened.pragma('synchronous', { simple: true })).toBe(2);
    expect(count(reopened, 'production_data')).toBe(2);
    expect(count(reopened, 'comments_store')).toBe(1);
    expect(count(reopened, 'custom_downtime_causes')).toBe(1);
    expect(
      reopened.prepare('SELECT COUNT(*) AS count FROM custom_downtime_causes WHERE cause_text = ?').get('Après sauvegarde').count
    ).toBe(0);
    expect(verifyBackup(restoredPath).ok).toBe(true);
    expect(checkDatabaseIntegrity(reopened).ok).toBe(true);
  });

  test('refuse une sauvegarde corrompue ou une empreinte incorrecte sans toucher la cible', async () => {
    const dir = makeTempDir();
    const sourceDir = path.join(dir, 'source');
    fs.mkdirSync(sourceDir);
    const source = openFreshProduction(sourceDir);
    seedProduction(source);
    const backupPath = path.join(dir, 'good-backup.db');
    const manifest = await backupDatabase(source, backupPath, { database: 'production' });
    source.close();

    const targetPath = path.join(dir, 'cible', 'production.db');
    const target = openFreshProduction(path.dirname(targetPath), 'production.db');
    target
      .prepare('INSERT INTO custom_downtime_causes (cause_text, category, created_by) VALUES (?, ?, ?)')
      .run('Sentinelle existante', 'custom', 'test');
    target.close();
    const bytesBefore = fs.readFileSync(targetPath);

    const corruptPath = path.join(dir, 'corrupt.db');
    fs.writeFileSync(corruptPath, 'ceci n’est pas une base SQLite valide', 'utf8');
    const corruptReport = verifyBackup(corruptPath);
    expect(corruptReport.ok).toBe(false);
    expect(corruptReport.error).toEqual(expect.any(String));

    expect(() => restoreDatabase(corruptPath, targetPath, { overwrite: true })).toThrow(/invalide|corrompue|intégrité/i);
    expect(fs.readFileSync(targetPath).equals(bytesBefore)).toBe(true);

    expect(() =>
      restoreDatabase(backupPath, targetPath, { overwrite: true, expectedSha256: '0'.repeat(64) })
    ).toThrow(/empreinte|checksum|sha/i);
    expect(fs.readFileSync(targetPath).equals(bytesBefore)).toBe(true);

    expect(() => restoreDatabase(backupPath, targetPath, { overwrite: false })).toThrow(/existe|overwrite/i);
    expect(fs.readFileSync(targetPath).equals(bytesBefore)).toBe(true);
    expect(manifest.sha256).toBe(sha256File(backupPath));

    const leftovers = fs
      .readdirSync(path.dirname(targetPath))
      .filter((name) => /restore|\.tmp|\.old-/.test(name));
    expect(leftovers).toEqual([]);
  });

  test('restauration vérifiée remplace une cible existante avec overwrite', async () => {
    const dir = makeTempDir();
    const sourceDir = path.join(dir, 'source');
    fs.mkdirSync(sourceDir);
    const source = openFreshProduction(sourceDir);
    seedProduction(source);
    const backupPath = path.join(dir, 'production-backup.db');
    const manifest = await backupDatabase(source, backupPath, { database: 'production' });
    source.close();

    const targetDir = path.join(dir, 'target');
    fs.mkdirSync(targetDir);
    const targetPath = path.join(targetDir, 'production.db');
    const target = openFreshProduction(targetDir);
    target
      .prepare('INSERT INTO custom_downtime_causes (cause_text, category, created_by) VALUES (?, ?, ?)')
      .run('Ancienne cible', 'custom', 'test');
    target.close();

    const restored = restoreDatabase(backupPath, targetPath, {
      overwrite: true,
      expectedSha256: manifest.sha256,
    });
    expect(restored.sha256).toBe(manifest.sha256);

    const reopened = track(openDatabase(targetPath));
    expect(reopened.prepare('SELECT cause_text FROM custom_downtime_causes').all()).toEqual([
      { cause_text: 'Panne capteur' },
    ]);
    expect(count(reopened, 'production_data')).toBe(2);
    expect(count(reopened, 'comments_store')).toBe(1);
    expect(count(reopened, 'palettisation')).toBe(1);
    expect(verifyBackup(targetPath).ok).toBe(true);
    expect(fs.readdirSync(targetDir).filter((name) => /restore|\.tmp|\.old-/.test(name))).toEqual([]);
  });
});
