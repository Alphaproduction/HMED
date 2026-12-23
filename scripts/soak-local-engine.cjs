#!/usr/bin/env node
/**
 * Soak local H-MED (L1) — surrogate Node du moteur Hono + better-sqlite3.
 * Vérifie les critères du runbook : durée effective demandée, sauvegardes et
 * exports périodiques vérifiés, refus d'une 2e instance du harnais, un seul
 * écrivain SQLite (sérialisation de deux connexions), RSS stable, 0 erreur
 * HTTP 4xx/5xx, et integrity_check = ok.
 *
 * Limites explicites : ce script n'est pas Electron. Le verrou d'instance est
 * celui du harnais de soak (fichier exclusif), pas le requestSingleInstanceLock
 * Electron (couvert par S1/E2E). Les métriques RSS/event-loop sont celles du
 * processus Node surrogate, pas celles du main et du utilityProcess Electron.
 */
'use strict';

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const http = require('node:http');
const crypto = require('node:crypto');
const { spawn, spawnSync } = require('node:child_process');
const { performance, monitorEventLoopDelay } = require('node:perf_hooks');

const { openDatabase, openLocalDatabases, checkDatabaseIntegrity } = require('../desktop/storage/databases.cjs');
const { applyProductionMigrations, applyHistoryMigrations } = require('../desktop/storage/migrations.cjs');
const { backupDatabase, verifyBackup } = require('../desktop/storage/backup.cjs');
const { exportDatabaseToFile, readExportFile } = require('../desktop/storage/import-export.cjs');
const { startLocalServer } = require('../desktop/engine/local-server.cjs');
const { LOCAL_TOKEN_HEADER } = require('../desktop/security/local-guard.cjs');

const DEFAULTS = Object.freeze({
  hours: 8,
  rows: 10000,
  getSeconds: 5,
  postSeconds: 5,
  burstSeconds: 2,
  // Débits volontairement sous la limite anti-abus par défaut (300 req/min = 5 req/s)
  // pour mesurer la stabilité sans confondre les rejets 429 du benchmark de charge.
  getRate: 2,
  postRate: 1,
  burstRate: 3,
  backupIntervalSeconds: 900,
  outDir: path.resolve('artifacts', 'soak'),
  cycles: null,
  smoke: false,
  rssMaxMb: 300,
  rssGrowthMaxMb: 50,
});

function argNumber(argv, name, fallback) {
  const i = argv.indexOf(name);
  if (i < 0) return fallback;
  const value = Number(argv[i + 1]);
  return Number.isFinite(value) ? value : fallback;
}

function parseArgs(argv) {
  const out = { ...DEFAULTS };
  out.hours = argNumber(argv, '--hours', out.hours);
  out.rows = argNumber(argv, '--rows', out.rows);
  out.getSeconds = argNumber(argv, '--get-seconds', out.getSeconds);
  out.postSeconds = argNumber(argv, '--post-seconds', out.postSeconds);
  out.burstSeconds = argNumber(argv, '--burst-seconds', out.burstSeconds);
  out.getRate = argNumber(argv, '--get-rate', out.getRate);
  out.postRate = argNumber(argv, '--post-rate', out.postRate);
  out.burstRate = argNumber(argv, '--burst-rate', out.burstRate);
  out.backupIntervalSeconds = argNumber(argv, '--backup-interval-seconds', out.backupIntervalSeconds);
  out.rssMaxMb = argNumber(argv, '--rss-max-mb', out.rssMaxMb);
  out.rssGrowthMaxMb = argNumber(argv, '--rss-growth-max-mb', out.rssGrowthMaxMb);
  const outIdx = argv.indexOf('--out-dir');
  if (outIdx >= 0 && argv[outIdx + 1]) out.outDir = path.resolve(argv[outIdx + 1]);
  const cyclesIdx = argv.indexOf('--cycles');
  if (cyclesIdx >= 0 && Number.isFinite(Number(argv[cyclesIdx + 1]))) out.cycles = Number(argv[cyclesIdx + 1]);
  out.smoke = argv.includes('--smoke');
  return out;
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function round(value, digits = 2) {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}

function pct(values, p) {
  if (!values.length) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.min(sorted.length - 1, Math.max(0, Math.ceil((p / 100) * sorted.length) - 1))];
}

function latencySummary(values) {
  return {
    requests: values.length,
    p50_ms: round(pct(values, 50)),
    p95_ms: round(pct(values, 95)),
    p99_ms: round(pct(values, 99)),
    max_ms: round(pct(values, 100)),
  };
}

// ---------------------------------------------------------------------------
// Verrou d'instance du harnais (exclusif, avec récupération d'un verrou mort)
// ---------------------------------------------------------------------------
function acquireInstanceLock(lockPath, options = {}) {
  fs.mkdirSync(path.dirname(lockPath), { recursive: true });
  try {
    const fd = fs.openSync(lockPath, 'wx');
    try {
      fs.writeSync(fd, JSON.stringify({ pid: process.pid, startedAt: new Date().toISOString() }));
    } finally {
      fs.closeSync(fd);
    }
    return { acquired: true, lockPath };
  } catch (error) {
    if (error && error.code === 'EEXIST') {
      if (options.recoverStale !== false) {
        try {
          const info = JSON.parse(fs.readFileSync(lockPath, 'utf8'));
          if (info && Number.isInteger(info.pid) && info.pid > 0 && info.pid !== process.pid) {
            let alive = true;
            try {
              process.kill(info.pid, 0);
            } catch (killError) {
              alive = Boolean(killError && killError.code === 'EPERM');
            }
            if (!alive) {
              fs.rmSync(lockPath, { force: true });
              return acquireInstanceLock(lockPath, { recoverStale: false });
            }
          }
        } catch {
          // Verrou illisible : on le considère comme actif (pas de suppression hasardeuse).
        }
      }
      return { acquired: false, lockPath, reason: 'INSTANCE_LOCK_HELD' };
    }
    throw error;
  }
}

function releaseInstanceLock(lockPath) {
  try {
    if (!fs.existsSync(lockPath)) return;
    const info = JSON.parse(fs.readFileSync(lockPath, 'utf8'));
    if (info && info.pid === process.pid) fs.rmSync(lockPath, { force: true });
  } catch {
    // Libération best-effort.
  }
}

function runInstanceProbe(lockPath) {
  const lock = acquireInstanceLock(lockPath, { recoverStale: false });
  if (lock.acquired) {
    releaseInstanceLock(lockPath);
    process.stdout.write(`${JSON.stringify({ refused: false, reason: 'LOCK_ACQUIRED' })}\n`);
    process.exit(0);
  }
  process.stdout.write(`${JSON.stringify({ refused: true, reason: lock.reason })}\n`);
  process.exit(42);
}

function probeSecondInstance(lockPath) {
  const result = spawnSync(process.execPath, [__filename, '--instance-probe', '--lock-file', lockPath], {
    encoding: 'utf8',
    timeout: 15000,
  });
  let parsed = null;
  try {
    const lines = String(result.stdout || '').trim().split('\n').filter(Boolean);
    parsed = JSON.parse(lines[lines.length - 1]);
  } catch {
    parsed = null;
  }
  return {
    ok: result.status === 42 && Boolean(parsed && parsed.refused === true),
    exitStatus: result.status,
    reason: parsed ? parsed.reason : result.error ? String(result.error.code || result.error.message) : 'NO_JSON',
  };
}

// ---------------------------------------------------------------------------
// Sonde d'écriture concurrente (processus enfant séparé sur la même base)
// ---------------------------------------------------------------------------
function writerProbeDate(probeIndex) {
  const day = 1 + (probeIndex % 28);
  const month = 1 + (Math.floor(probeIndex / 28) % 12);
  return `2099-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

async function runWriterProbe(dataDir, parentDb, probeIndex) {
  const batchParent = `SOAK-PARENT-${process.pid}-${probeIndex}`;
  const probeDate = writerProbeDate(probeIndex);
  const child = spawn(
    process.execPath,
    [__filename, '--writer-probe', '--data-dir', dataDir, '--probe-index', String(probeIndex), '--probe-date', probeDate],
    { stdio: ['ignore', 'pipe', 'pipe'] }
  );
  let stdout = '';
  let stderr = '';
  child.stdout.on('data', (chunk) => {
    stdout += String(chunk);
  });
  child.stderr.on('data', (chunk) => {
    stderr += String(chunk);
  });

  let parentResult;
  try {
    parentDb.exec('BEGIN IMMEDIATE');
    try {
      const info = parentDb
        .prepare(
          `INSERT INTO production_data
           (production_date, hour, team_number, quantity_produced, quantity_compliant, downtime_minutes, fabrication_order, batch_number, updated_at)
           VALUES (?, ?, ?, ?, ?, 0, 'SOAK', ?, CURRENT_TIMESTAMP)`
        )
        .run(probeDate, '00h-01h', 7, 1, 1, batchParent);
      // Maintient le verrou d'écriture pendant que l'enfant tente sa propre écriture.
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 400);
      parentDb.exec('COMMIT');
      parentResult = { ok: true, id: Number(info.lastInsertRowid), batch: batchParent };
    } catch (error) {
      try {
        parentDb.exec('ROLLBACK');
      } catch {
        // Déjà annulée.
      }
      parentResult = { ok: false, error: error.code || error.message };
    }
  } catch (error) {
    parentResult = { ok: false, error: error.code || error.message };
  }

  const outcome = await new Promise((resolve) => {
    let settled = false;
    const timer = setTimeout(() => {
      if (settled) return;
      settled = true;
      try {
        child.kill();
      } catch {
        // Déjà terminé.
      }
      resolve({ code: null, timedOut: true, parsed: null });
    }, 15000);
    child.on('close', (code) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      let parsed = null;
      try {
        const lines = stdout.trim().split('\n').filter(Boolean);
        parsed = JSON.parse(lines[lines.length - 1]);
      } catch {
        parsed = null;
      }
      resolve({ code, timedOut: false, parsed });
    });
  });

  let rows = 0;
  const childResult = outcome.parsed;
  if (parentResult.ok && childResult && childResult.ok === true) {
    try {
      rows = Number(
        parentDb
          .prepare('SELECT COUNT(*) AS count FROM production_data WHERE batch_number IN (?, ?)')
          .get(batchParent, childResult.batch).count
      );
    } catch {
      rows = 0;
    }
  }
  return {
    ok:
      parentResult.ok === true &&
      outcome.code === 0 &&
      Boolean(childResult && childResult.ok === true) &&
      rows === 2 &&
      !outcome.timedOut,
    parent: parentResult,
    child: childResult,
    childExitStatus: outcome.code,
    childTimedOut: outcome.timedOut,
    rowsWithProbeMarkers: rows,
    stderrTail: stderr.trim().slice(0, 300),
  };
}

function runWriterProbeChild(options) {
  const { dataDir, probeIndex = 0 } = options;
  const probeDate = options.probeDate || writerProbeDate(probeIndex);
  const batch = `SOAK-CHILD-${process.pid}-${probeIndex}`;
  let db;
  try {
    db = openDatabase(path.join(dataDir, 'production.db'), { busyTimeoutMs: 10000 });
    const info = db
      .prepare(
        `INSERT INTO production_data
         (production_date, hour, team_number, quantity_produced, quantity_compliant, downtime_minutes, fabrication_order, batch_number, updated_at)
         VALUES (?, ?, ?, ?, ?, 0, 'SOAK', ?, CURRENT_TIMESTAMP)`
      )
      .run(probeDate, '00h-01h', 8, 1, 1, batch);
    process.stdout.write(`${JSON.stringify({ ok: true, id: Number(info.lastInsertRowid), batch })}\n`);
    if (db.open) db.close();
    process.exit(0);
  } catch (error) {
    try {
      if (db && db.open) db.close();
    } catch {
      // Ignoré.
    }
    process.stdout.write(`${JSON.stringify({ ok: false, error: error.code || error.message })}\n`);
    process.exit(1);
  }
}

// ---------------------------------------------------------------------------
// Sauvegardes, exports, intégrité
// ---------------------------------------------------------------------------
function tableCounts(db) {
  const names = db
    .prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name")
    .all()
    .map((row) => row.name);
  const counts = {};
  for (const name of names) {
    counts[name] = Number(db.prepare(`SELECT COUNT(*) AS count FROM "${name.replace(/"/g, '""')}"`).get().count);
  }
  return counts;
}

function countsMatch(expected, actual, keys) {
  return keys.every((key) => Number(expected[key]) === Number(actual[key]));
}

async function runBackupExport(dbs, outDir, label) {
  const result = { verified: 0, failed: 0, errors: [], files: [] };
  const backupsDir = path.join(outDir, 'backups');
  const exportsDir = path.join(outDir, 'exports');
  fs.mkdirSync(backupsDir, { recursive: true });
  fs.mkdirSync(exportsDir, { recursive: true });

  for (const [name, db] of [
    ['production', dbs.productionDb],
    ['history', dbs.historyDb],
  ]) {
    const liveCounts = tableCounts(db);

    const backupPath = path.join(backupsDir, `${name}-${label}.db`);
    try {
      const backup = await backupDatabase(db, backupPath, { database: name, overwrite: true });
      const verified = verifyBackup(backupPath, { expectedSha256: backup.sha256 });
      const tablesOk = countsMatch(liveCounts, verified.tables, Object.keys(liveCounts));
      const ok = verified.ok === true && verified.sha256Matches === true && tablesOk;
      if (ok) {
        result.verified += 1;
        result.files.push({ type: 'backup', database: name, filePath: backupPath, sha256: backup.sha256, sizeBytes: backup.sizeBytes, tablesOk });
      } else {
        result.failed += 1;
        result.errors.push({ type: 'backup', database: name, error: verified.error || (tablesOk ? 'integrity_or_sha_mismatch' : 'table_counts_mismatch') });
      }
    } catch (error) {
      result.failed += 1;
      result.errors.push({ type: 'backup', database: name, error: error.code || error.message });
    }

    const exportPath = path.join(exportsDir, `${name}-${label}.json`);
    try {
      const exported = exportDatabaseToFile(db, exportPath, { database: name });
      const bundle = readExportFile(exportPath);
      const bundleCounts = Object.fromEntries(Object.entries(bundle.tables).map(([table, rows]) => [table, rows.length]));
      const exportedCounts = exported.tableCounts || {};
      const bundleTablesOk = countsMatch(liveCounts, bundleCounts, Object.keys(bundleCounts));
      const tableCountsOk = countsMatch(liveCounts, exportedCounts, Object.keys(exportedCounts));
      const ok = bundleTablesOk && tableCountsOk;
      if (ok) {
        result.verified += 1;
        result.files.push({ type: 'export', database: name, filePath: exportPath, sha256: exported.sha256, sizeBytes: exported.sizeBytes, tablesOk: true });
      } else {
        result.failed += 1;
        result.errors.push({ type: 'export', database: name, error: 'table_counts_mismatch' });
      }
    } catch (error) {
      result.failed += 1;
      result.errors.push({ type: 'export', database: name, error: error.code || error.message });
    }
  }
  return result;
}

function runIntegrity(dbs, acc) {
  for (const [name, db] of [
    ['production', dbs.productionDb],
    ['history', dbs.historyDb],
  ]) {
    acc.checks += 1;
    try {
      const check = checkDatabaseIntegrity(db);
      if (check.ok === true) {
        acc.ok += 1;
      } else {
        acc.failures += 1;
        acc.errors.push({ database: name, integrity: check.integrity, foreignKeyViolations: check.foreignKeyViolations });
      }
    } catch (error) {
      acc.failures += 1;
      acc.errors.push({ database: name, error: error.code || error.message });
    }
  }
}

// ---------------------------------------------------------------------------
// HTTP load helpers (faibles débits pour le soak)
// ---------------------------------------------------------------------------
function httpRequest(port, token, method, pathname, body, cookie) {
  return new Promise((resolve, reject) => {
    const payload = body === undefined ? null : Buffer.from(JSON.stringify(body));
    const headers = {};
    if (token) headers[LOCAL_TOKEN_HEADER] = token;
    if (cookie) headers.Cookie = cookie;
    if (payload) {
      headers['Content-Type'] = 'application/json';
      headers['Content-Length'] = String(payload.length);
    }
    const started = performance.now();
    const req = http.request({ host: '127.0.0.1', port, method, path: pathname, headers, timeout: 30000 }, (res) => {
      const chunks = [];
      res.on('data', (chunk) => chunks.push(chunk));
      res.on('end', () =>
        resolve({ status: res.statusCode, ms: performance.now() - started, body: Buffer.concat(chunks).toString('utf8') })
      );
    });
    req.on('timeout', () => req.destroy(Object.assign(new Error('timeout'), { code: 'ETIMEDOUT' })));
    req.on('error', reject);
    if (payload) req.write(payload);
    req.end();
  });
}

async function measurePhase(port, token, cookie, ctx, options) {
  const { method, pathFn, bodyFn, rate, seconds, bucket } = options;
  const latencies = [];
  const total = Math.max(1, Math.floor(rate * seconds));
  const interval = 1000 / rate;
  const started = performance.now();
  let nextAt = started;
  let i = 0;
  const tasks = [];
  while (i < total) {
    const wait = nextAt - performance.now();
    if (wait > 0) await sleep(wait);
    const index = i;
    nextAt += interval;
    i += 1;
    tasks.push(
      (async () => {
        ctx.http.total += 1;
        try {
          const res = await httpRequest(port, token, method, pathFn(index), bodyFn ? bodyFn(index) : undefined, cookie);
          latencies.push(res.ms);
          ctx.allLatencies[bucket].push(res.ms);
          if (res.status >= 500) ctx.http.errors_5xx += 1;
          else if (res.status >= 400) ctx.http.errors_4xx += 1;
          else ctx.http.successes += 1;
        } catch (error) {
          ctx.http.errors_5xx += 1;
          ctx.http.network_errors += 1;
          ctx.http.errors.push(String(error.code || error.message));
        }
      })()
    );
    if (tasks.length > 128) await Promise.all(tasks.splice(0, 64));
  }
  await Promise.all(tasks);
  return { ...latencySummary(latencies), requests: total };
}

function rssStats(samples, limitMb, growthLimitMb) {
  if (!samples.length) {
    return { samples: 0, min_mb: 0, max_mb: 0, avg_mb: 0, first_window_avg_mb: 0, last_window_avg_mb: 0, growth_mb: 0, limit_mb: limitMb, growth_limit_mb: growthLimitMb };
  }
  const window = Math.min(samples.length, Math.max(1, Math.ceil(samples.length / 10)));
  const avg = (list) => list.reduce((sum, value) => sum + value, 0) / list.length;
  const firstAvg = avg(samples.slice(0, window));
  const lastAvg = avg(samples.slice(-window));
  return {
    samples: samples.length,
    min_mb: round(Math.min(...samples)),
    max_mb: round(Math.max(...samples)),
    avg_mb: round(avg(samples)),
    first_window_avg_mb: round(firstAvg),
    last_window_avg_mb: round(lastAvg),
    growth_mb: round(lastAvg - firstAvg),
    limit_mb: limitMb,
    growth_limit_mb: growthLimitMb,
  };
}

function evaluateSoak(result) {
  const criteria = {
    duration_ok:
      Number(result.duration_seconds) >= Number(result.hours_requested) * 3600 - 1e-6 &&
      Number(result.duration_seconds) > 0,
    backups_exports_ok:
      result.backups.failed === 0 &&
      result.exports.failed === 0 &&
      result.backups.verified >= 1 &&
      result.exports.verified >= 1,
    second_instance_refused: result.second_instance.probes >= 1 && result.second_instance.refused === result.second_instance.probes,
    single_writer_ok: result.single_writer.probes >= 1 && result.single_writer.ok === result.single_writer.probes,
    rss_stable:
      result.rss.samples >= 1 &&
      result.rss.max_mb <= result.rss.limit_mb &&
      result.rss.growth_mb <= result.rss.growth_limit_mb,
    zero_5xx: result.http.total > 0 && result.http.errors_5xx === 0,
    zero_4xx: result.http.errors_4xx === 0,
    integrity_ok: result.integrity.checks >= 1 && result.integrity.ok === result.integrity.checks,
  };
  return { criteria, pass: Object.values(criteria).every(Boolean) };
}

// ---------------------------------------------------------------------------
// Soak principal
// ---------------------------------------------------------------------------
async function runSoak(rawOptions = {}) {
  const options = { ...DEFAULTS, ...rawOptions };
  if (!(options.hours > 0)) throw new Error('SOAK_INVALID_HOURS');
  if (!(options.rows > 0)) throw new Error('SOAK_INVALID_ROWS');
  const outDir = path.resolve(options.outDir);
  const lockPath = path.join(outDir, 'soak.lock');
  const lock = acquireInstanceLock(lockPath);
  if (!lock.acquired) {
    const error = new Error('SOAK_INSTANCE_LOCKED');
    error.code = 'SOAK_INSTANCE_LOCKED';
    throw error;
  }

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'hmed-soak-'));
  const dataDir = path.join(tmpDir, 'data');
  const acc = {
    backups: { errors: [] },
    exports: { errors: [] },
    second_instance: { probes: 0, refused: 0, failures: [] },
    single_writer: { probes: 0, ok: 0, failures: [] },
    integrity: { checks: 0, ok: 0, failures: 0, errors: [] },
    http: { total: 0, successes: 0, errors_4xx: 0, errors_5xx: 0, network_errors: 0, errors: [] },
    rssSamples: [],
    allLatencies: { get: [], post: [], burst: [] },
  };
  const maintenanceEvents = [];
  const summarizeMaintenance = () => {
    const counts = { backups: { verified: 0, failed: 0 }, exports: { verified: 0, failed: 0 } };
    for (const event of maintenanceEvents) {
      for (const f of event.files.files) {
        if (f.type === 'backup') counts.backups.verified += 1;
        else if (f.type === 'export') counts.exports.verified += 1;
      }
      for (const err of event.files.errors) {
        if (err.type === 'backup') counts.backups.failed += 1;
        else if (err.type === 'export') counts.exports.failed += 1;
      }
    }
    return counts;
  };
  const startedAt = new Date();
  const startedMs = Date.now();
  const durationMs = Math.max(1, options.hours * 3600 * 1000);
  const backupIntervalMs = Math.max(0, options.backupIntervalSeconds) * 1000;
  let lastMaintenanceMs = startedMs;
  let maintenanceIndex = 0;
  let cyclesRun = 0;
  let controller = null;
  let dbs = null;
  let lag = null;
  let completed = false;

  try {
    fs.mkdirSync(outDir, { recursive: true });
    fs.mkdirSync(path.join(outDir, 'backups'), { recursive: true });
    fs.mkdirSync(path.join(outDir, 'exports'), { recursive: true });
    dbs = openLocalDatabases({ dataDir });
    applyProductionMigrations(dbs.productionDb);
    applyHistoryMigrations(dbs.historyDb);
    const insert = dbs.productionDb.prepare(`INSERT OR IGNORE INTO production_data
      (production_date, hour, team_number, quantity_produced, quantity_compliant, downtime_minutes, fabrication_order, batch_number, updated_at)
      VALUES (?, ?, ?, ?, ?, 0, 'SOAK', 'SOAK', CURRENT_TIMESTAMP)`);
    const seed = dbs.productionDb.transaction((count) => {
      for (let i = 0; i < count; i += 1) {
        const dayOffset = Math.floor(i / 24);
        const date = new Date(Date.UTC(2024, 0, 1 + dayOffset)).toISOString().slice(0, 10);
        const hourNumber = i % 24;
        const hour = `${String(hourNumber).padStart(2, '0')}h-${String(hourNumber + 1).padStart(2, '0')}h`;
        insert.run(date, hour, 1, 1000 + (i % 100), 990 + (i % 90));
      }
    });
    seed(Math.floor(options.rows));

    const bundlePath = path.resolve(__dirname, '..', 'desktop-build', 'hono-app.cjs');
    const bundle = require(bundlePath);
    const worker = bundle.default || bundle;
    const adminHash = await bundle.provisionAdminHash('Soak-Password-2026!');
    const token = crypto.randomBytes(32).toString('base64url');
    const env = {
      DB: dbs.DB,
      D2: dbs.D2,
      SESSION_SECRET: 'soak-session-secret-only',
      ADMIN_PASSWORD_HASH: adminHash,
      LOCAL_MODE: 'true',
      CRON_SECRET: 'soak-cron-only',
    };
    controller = await startLocalServer({ token, staticDir: null, appFactory: worker, env });
    const port = controller.port;
    const origin = `http://127.0.0.1:${port}`;

    const loginPayload = Buffer.from(JSON.stringify({ password: 'Soak-Password-2026!' }));
    const loginResult = await new Promise((resolve, reject) => {
      const req = http.request(
        {
          host: '127.0.0.1',
          port,
          method: 'POST',
          path: '/api/auth/login',
          headers: {
            [LOCAL_TOKEN_HEADER]: token,
            'Content-Type': 'application/json',
            'Content-Length': String(loginPayload.length),
            Origin: origin,
            'cf-connecting-ip': '198.51.100.250',
          },
        },
        (res) => {
          const chunks = [];
          res.on('data', (c) => chunks.push(c));
          res.on('end', () => {
            const set = res.headers['set-cookie'];
            const ck = Array.isArray(set) ? String(set[0]).split(';')[0] : '';
            resolve({ status: res.statusCode, cookie: ck, body: Buffer.concat(chunks).toString('utf8') });
          });
        }
      );
      req.on('error', reject);
      req.end(loginPayload);
    });
    const cookie = loginResult.cookie;
    if (loginResult.status !== 200 || !cookie) {
      throw new Error(`SOAK_LOGIN_FAILED ${loginResult.status} ${loginResult.body.slice(0, 160)}`);
    }

    const days = Array.from({ length: Math.max(1, Math.ceil(options.rows / 24)) }, (_, i) =>
      new Date(Date.UTC(2024, 0, 1 + i)).toISOString().slice(0, 10)
    );

    const maintenance = async (label) => {
      runIntegrity(dbs, acc.integrity);
      const writer = await runWriterProbe(dataDir, dbs.productionDb, maintenanceIndex);
      acc.single_writer.probes += 1;
      if (writer.ok) acc.single_writer.ok += 1;
      else acc.single_writer.failures.push({ label, ...writer });
      const second = probeSecondInstance(lockPath);
      acc.second_instance.probes += 1;
      if (second.ok) acc.second_instance.refused += 1;
      else acc.second_instance.failures.push({ label, ...second });
      const files = await runBackupExport(dbs, outDir, label);
      acc.backups.errors.push(...files.errors.filter((e) => e.type === 'backup'));
      acc.exports.errors.push(...files.errors.filter((e) => e.type === 'export'));
      maintenanceEvents.push({ label, at: new Date().toISOString(), files, writer, second });
      maintenanceIndex += 1;
      lastMaintenanceMs = Date.now();
    };

    await maintenance('initial');
    acc.rssSamples.push(round(process.memoryUsage().rss / 1024 / 1024, 2));

    lag = monitorEventLoopDelay({ resolution: 10 });
    lag.enable();

    let postSequence = 0;

    while (true) {
      if (options.cycles !== null && cyclesRun >= options.cycles) break;
      if (options.smoke && cyclesRun >= 1) break;
      if (Date.now() - startedMs >= durationMs) break;
      cyclesRun += 1;

      const cycleStarted = Date.now();
      const get = await measurePhase(port, token, cookie, acc, {
        method: 'GET',
        pathFn: (i) => `/api/production-fusion/${days[i % days.length]}?team=all`,
        rate: options.getRate,
        seconds: options.getSeconds,
        bucket: 'get',
      });
      const post = await measurePhase(port, token, cookie, acc, {
        method: 'POST',
        pathFn: () => '/api/production',
        bodyFn: (i) => {
          const cell = Math.floor(postSequence / 8);
          postSequence += 1;
          const day = 1 + (cell % 28);
          const month = 1 + (Math.floor(cell / 28) % 12);
          const hourNumber = cell % 24;
          const hour = `${String(hourNumber).padStart(2, '0')}h-${String(hourNumber + 1).padStart(2, '0')}h`;
          const date = `2030-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
          return {
            production_date: date,
            hour,
            team_number: 1 + (i % 8),
            quantity_produced: 100 + (i % 50),
            quantity_compliant: 90 + (i % 40),
          };
        },
        rate: options.postRate,
        seconds: options.postSeconds,
        bucket: 'post',
      });
      const burst = await measurePhase(port, token, cookie, acc, {
        method: 'GET',
        pathFn: (i) => `/api/production-fusion/${days[i % days.length]}?team=all`,
        rate: options.burstRate,
        seconds: options.burstSeconds,
        bucket: 'burst',
      });

      const rssMb = round(process.memoryUsage().rss / 1024 / 1024, 2);
      acc.rssSamples.push(rssMb);
      const cycleReport = {
        cycle: cyclesRun,
        started_at: new Date(cycleStarted).toISOString(),
        duration_ms: Date.now() - cycleStarted,
        get,
        post,
        burst,
        rss_mb: rssMb,
        http_so_far: { total: acc.http.total, errors_4xx: acc.http.errors_4xx, errors_5xx: acc.http.errors_5xx, network_errors: acc.http.network_errors },
      };
      fs.writeFileSync(path.join(outDir, `cycle-${String(cyclesRun).padStart(4, '0')}.json`), JSON.stringify(cycleReport, null, 2));

      if (backupIntervalMs === 0 || Date.now() - lastMaintenanceMs >= backupIntervalMs) {
        await maintenance(`cycle-${String(cyclesRun).padStart(4, '0')}`);
      }
    }

    if (lag) lag.disable();
    await maintenance('final');
    acc.rssSamples.push(round(process.memoryUsage().rss / 1024 / 1024, 2));
    completed = true;
  } finally {
    if (lag) {
      try {
        lag.disable();
      } catch {
        // Ignoré.
      }
    }
    if (controller) {
      try {
        await controller.close();
      } catch {
        // Fermeture best-effort.
      }
    }
    if (dbs) {
      try {
        dbs.close();
      } catch {
        // Fermeture best-effort.
      }
    }
    try {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    } catch {
      // Nettoyage best-effort.
    }
    releaseInstanceLock(lockPath);
  }

  if (!completed) throw new Error('SOAK_INCOMPLETE');
  const endedMs = Date.now();
  const durationSeconds = round((endedMs - startedMs) / 1000, 3);
  const counts = summarizeMaintenance();
  const summary = {
    generated_at: new Date().toISOString(),
    process: 'node-soak (surrogate; Electron main/utilityProcess metrics require Electron)',
    hours_requested: options.hours,
    duration_seconds: durationSeconds,
    started_at: startedAt.toISOString(),
    ended_at: new Date(endedMs).toISOString(),
    cycles_run: cyclesRun,
    cycle_limits: { cycles_option: options.cycles, smoke: Boolean(options.smoke) },
    profile: {
      rows: options.rows,
      getRate: options.getRate,
      getSeconds: options.getSeconds,
      postRate: options.postRate,
      postSeconds: options.postSeconds,
      burstRate: options.burstRate,
      burstSeconds: options.burstSeconds,
      backupIntervalSeconds: options.backupIntervalSeconds,
    },
    backups: { ...counts.backups, errors: acc.backups.errors },
    exports: { ...counts.exports, errors: acc.exports.errors },
    second_instance: acc.second_instance,
    single_writer: acc.single_writer,
    rss: rssStats(acc.rssSamples, options.rssMaxMb, options.rssGrowthMaxMb),
    http: {
      total: acc.http.total,
      successes: acc.http.successes,
      errors_4xx: acc.http.errors_4xx,
      errors_5xx: acc.http.errors_5xx,
      network_errors: acc.http.network_errors,
      errorSample: acc.http.errors.slice(0, 5),
    },
    integrity: acc.integrity,
    event_loop_lag_ms: lag
      ? { p95: round(lag.percentile(95) / 1e6), max: round(lag.max / 1e6) }
      : { p95: 0, max: 0 },
    aggregate: {
      get: latencySummary(acc.allLatencies.get),
      post: latencySummary(acc.allLatencies.post),
      burst: latencySummary(acc.allLatencies.burst),
    },
    maintenance_events: maintenanceEvents.map((m) => ({
      label: m.label,
      at: m.at,
      files_ok: m.files.verified,
      files_failed: m.files.failed,
      writer_ok: m.writer.ok,
      second_instance_refused: m.second.ok,
    })),
  };
  const evaluated = evaluateSoak(summary);
  summary.criteria = evaluated.criteria;
  summary.pass = evaluated.pass;
  fs.writeFileSync(path.join(outDir, 'soak-report.json'), JSON.stringify(summary, null, 2));
  return summary;
}

async function main() {
  const argv = process.argv.slice(2);
  if (argv.includes('--instance-probe')) {
    const i = argv.indexOf('--lock-file');
    const lockFile = i >= 0 && argv[i + 1] ? path.resolve(argv[i + 1]) : path.resolve('artifacts', 'soak', 'soak.lock');
    runInstanceProbe(lockFile);
    return;
  }
  if (argv.includes('--writer-probe')) {
    const d = argv.indexOf('--data-dir');
    const dataDir = d >= 0 && argv[d + 1] ? path.resolve(argv[d + 1]) : '';
    const p = argv.indexOf('--probe-index');
    const dIdx = argv.indexOf('--probe-date');
    runWriterProbeChild({
      dataDir,
      probeIndex: p >= 0 ? Number(argv[p + 1]) : 0,
      probeDate: dIdx >= 0 && argv[dIdx + 1] ? argv[dIdx + 1] : undefined,
    });
    return;
  }
  const options = parseArgs(argv);
  options.outDir = path.resolve(options.outDir);
  fs.mkdirSync(options.outDir, { recursive: true });
  try {
    const report = await runSoak(options);
    process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
    process.exit(report.pass ? 0 : 1);
  } catch (error) {
    process.stdout.write(`${JSON.stringify({ error: error.code || error.message, pass: false })}\n`);
    process.exit(error.code === 'SOAK_INSTANCE_LOCKED' ? 42 : 2);
  }
}

if (require.main === module) {
  main().catch((error) => {
    console.error(error);
    process.exit(2);
  });
}

module.exports = { runSoak, evaluateSoak, parseArgs, acquireInstanceLock, releaseInstanceLock, DEFAULTS };
