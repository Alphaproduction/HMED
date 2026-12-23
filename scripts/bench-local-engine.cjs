#!/usr/bin/env node
/**
 * Benchmark moteur local H-MED (spike L1). Sans Electron : mesure le couple
 * Hono loopback + better-sqlite3 dans un processus Node. Pour les seuils
 * Electron (main event-loop, RSS main), utiliser le runbook L1 sur Electron.
 */
'use strict';
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const http = require('node:http');
const crypto = require('node:crypto');
const { performance, monitorEventLoopDelay } = require('node:perf_hooks');
const { openLocalDatabases } = require('../desktop/storage/databases.cjs');
const { applyProductionMigrations, applyHistoryMigrations } = require('../desktop/storage/migrations.cjs');
const { startLocalServer } = require('../desktop/engine/local-server.cjs');
const { LOCAL_TOKEN_HEADER } = require('../desktop/security/local-guard.cjs');

function parseArgs(argv) {
  const out = { rows: 10000, getSeconds: 2, postSeconds: 2, burstSeconds: 2, getRate: 30, postRate: 30, burstRate: 50, proxy: false, out: null, smoke: true };
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i];
    if (a === '--rows') out.rows = Number(argv[++i]);
    else if (a === '--get-seconds') out.getSeconds = Number(argv[++i]);
    else if (a === '--post-seconds') out.postSeconds = Number(argv[++i]);
    else if (a === '--burst-seconds') out.burstSeconds = Number(argv[++i]);
    else if (a === '--get-rate') out.getRate = Number(argv[++i]);
    else if (a === '--post-rate') out.postRate = Number(argv[++i]);
    else if (a === '--burst-rate') out.burstRate = Number(argv[++i]);
    else if (a === '--out') out.out = argv[++i];
    else if (a === '--proxy-ab') out.proxy = true;
    else if (a === '--full') { out.smoke = false; out.getSeconds = 1800; out.postSeconds = 1800; out.burstSeconds = 120; }
  }
  if (out.smoke) {
    // valeurs par défaut du runbook si --full n'est pas passé mais l'appelant a surchargé les durées
  }
  return out;
}

let sessionCookie = '';
function sleep(ms) { return new Promise((resolve) => setTimeout(resolve, ms)); }
function pct(values, p) {
  if (!values.length) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.min(sorted.length - 1, Math.max(0, Math.ceil((p / 100) * sorted.length) - 1))];
}
function request(port, token, method, pathname, body) {
  return new Promise((resolve, reject) => {
    const payload = body === undefined ? null : Buffer.from(JSON.stringify(body));
    const headers = { [LOCAL_TOKEN_HEADER]: token };
    if (sessionCookie) headers.Cookie = sessionCookie;
    if (payload) { headers['Content-Type'] = 'application/json'; headers['Content-Length'] = String(payload.length); }
    const started = performance.now();
    const req = http.request({ host: '127.0.0.1', port, method, path: pathname, headers, timeout: 30000 }, (res) => {
      const chunks = [];
      res.on('data', (c) => chunks.push(c));
      res.on('end', () => {
        resolve({ status: res.statusCode, ms: performance.now() - started, body: Buffer.concat(chunks).toString('utf8') });
      });
    });
    req.on('timeout', () => req.destroy(new Error('timeout')));
    req.on('error', reject);
    if (payload) req.write(payload);
    req.end();
  });
}
async function measure(port, token, { method, pathFn, bodyFn, rate, seconds }) {
  const latencies = [];
  const errors = [];
  let i = 0;
  const total = Math.max(1, Math.floor(rate * seconds));
  const interval = 1000 / rate;
  const started = performance.now();
  let nextAt = started;
  const tasks = [];
  while (i < total) {
    const wait = nextAt - performance.now();
    if (wait > 0) await sleep(wait);
    const idx = i;
    nextAt += interval;
    i += 1;
    tasks.push((async () => {
      try {
        const res = await request(port, token, method, pathFn(idx), bodyFn ? bodyFn(idx) : undefined);
        if (res.status >= 500 || res.status >= 400) errors.push(`HTTP ${res.status}`);
        latencies.push(res.ms);
      } catch (e) { errors.push(e.code || e.message); }
    })());
    if (tasks.length > 256) await Promise.all(tasks.splice(0, 128));
  }
  await Promise.all(tasks);
  return {
    requests: total, errors: errors.length, errorSample: errors.slice(0, 5),
    p50_ms: Number(pct(latencies, 50).toFixed(2)), p95_ms: Number(pct(latencies, 95).toFixed(2)),
    p99_ms: Number(pct(latencies, 99).toFixed(2)), max_ms: Number(pct(latencies, 100).toFixed(2)),
  };
}

function buildAppEnv(dbs, adminHash, sourceEnv = process.env) {
  const env = { DB: dbs.DB, D2: dbs.D2, SESSION_SECRET: 'bench-session-secret-only', ADMIN_PASSWORD_HASH: adminHash, LOCAL_MODE: 'true', CRON_SECRET: 'bench-cron-only' };
  // Configuration du limiteur pour le banc uniquement (le middleware métier lit déjà ces variables dans c.env) :
  for (const key of ['RATE_LIMIT_MAX_REQUESTS', 'RATE_LIMIT_WINDOW_SECONDS']) {
    if (typeof sourceEnv[key] === 'string' && sourceEnv[key].trim().length > 0) env[key] = sourceEnv[key];
  }
  return env;
}

async function runBenchmark(options = {}) {
  const cfg = { rows: 10000, getSeconds: 2, postSeconds: 2, burstSeconds: 2, getRate: 30, postRate: 30, burstRate: 50, ...options };
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hmed-bench-'));
  const dataDir = path.join(dir, 'data');
  const dbs = openLocalDatabases({ dataDir });
  let controller;
  let proxyServer;
  const lag = monitorEventLoopDelay({ resolution: 10 });
  try {
    applyProductionMigrations(dbs.productionDb);
    applyHistoryMigrations(dbs.historyDb);
    const insert = dbs.productionDb.prepare(`INSERT OR IGNORE INTO production_data
      (production_date, hour, team_number, quantity_produced, quantity_compliant, downtime_minutes, fabrication_order, batch_number, updated_at)
      VALUES (?, ?, ?, ?, ?, 0, 'BENCH', 'BENCH', CURRENT_TIMESTAMP)`);
    const seed = dbs.productionDb.transaction((count) => {
      for (let i = 0; i < count; i += 1) {
        const dayOffset = Math.floor(i / 24);
        const d = new Date(Date.UTC(2024, 0, 1 + dayOffset));
        const date = d.toISOString().slice(0, 10);
        const h = i % 24;
        const hour = `${String(h).padStart(2, '0')}h-${String(h + 1).padStart(2, '0')}h`;
        insert.run(date, hour, 1, 1000 + (i % 100), 990 + (i % 90));
      }
    });
    seed(cfg.rows);
    const bundlePath = path.resolve(__dirname, '..', 'desktop-build', 'hono-app.cjs');
    const bundle = require(bundlePath);
    const worker = bundle.default || bundle;
    const adminHash = await bundle.provisionAdminHash('Bench-Password-2026!');
    const token = crypto.randomBytes(32).toString('base64url');
    const env = buildAppEnv(dbs, adminHash, process.env);
    controller = await startLocalServer({ token, staticDir: null, appFactory: worker, env });
    const port = controller.port;
    const origin = `http://127.0.0.1:${port}`;
    // login réel pour obtenir le cookie de session (Origin loopback, LOCAL_MODE)
    const loginResult = await new Promise((resolve, reject) => {
      const payload = Buffer.from(JSON.stringify({ password: 'Bench-Password-2026!' }));
      const req = http.request({ host: '127.0.0.1', port, method: 'POST', path: '/api/auth/login', headers: { [LOCAL_TOKEN_HEADER]: token, 'Content-Type': 'application/json', 'Content-Length': payload.length, Origin: origin, 'cf-connecting-ip': '198.51.100.250' } }, (res) => {
        const chunks = []; res.on('data', (c) => chunks.push(c));
        res.on('end', () => {
          const set = res.headers['set-cookie'];
          const ck = Array.isArray(set) ? String(set[0]).split(';')[0] : '';
          resolve({ status: res.statusCode, cookie: ck, body: Buffer.concat(chunks).toString('utf8') });
        });
      }); req.on('error', reject); req.end(payload);
    });
    sessionCookie = loginResult.cookie;
    if (loginResult.status !== 200 || !sessionCookie) throw new Error('BENCH_LOGIN_FAILED ' + loginResult.status + ' ' + loginResult.body.slice(0, 200));
    // Le POST de benchmark exige le cookie : étendre request pour l'envoyer
    function authedRequest(method, pathname, body) {
      return new Promise((resolve, reject) => {
        const payload = body === undefined ? null : Buffer.from(JSON.stringify(body));
        const headers = { [LOCAL_TOKEN_HEADER]: token };
        if (sessionCookie) headers.Cookie = sessionCookie;
        if (payload) { headers['Content-Type'] = 'application/json'; headers['Content-Length'] = String(payload.length); }
        const started = performance.now();
        const req = http.request({ host: '127.0.0.1', port, method, path: pathname, headers, timeout: 30000 }, (res) => {
          const chunks = []; res.on('data', (c) => chunks.push(c));
          res.on('end', () => resolve({ status: res.statusCode, ms: performance.now() - started, body: Buffer.concat(chunks).toString('utf8') }));
        });
        req.on('timeout', () => req.destroy(new Error('timeout'))); req.on('error', reject); if (payload) req.write(payload); req.end();
      });
    }
    const days = Array.from({ length: Math.max(1, Math.ceil(cfg.rows / 24)) }, (_, i) => new Date(Date.UTC(2024, 0, 1 + i)).toISOString().slice(0, 10));
    lag.enable();
    const get = await measure(port, token, { method: 'GET', pathFn: (i) => `/api/production-fusion/${days[i % days.length]}?team=all`, rate: cfg.getRate, seconds: cfg.getSeconds });
    // POST : écritures réelles dans des cellules hors jeu de lecture (dates 2030+)
    const postLat = []; const postErr = []; let idx = 0; let nextAt = performance.now(); const postTotal = Math.max(1, Math.floor(cfg.postRate * cfg.postSeconds));
    const postTasks = [];
    while (idx < postTotal) {
      const wait = nextAt - performance.now(); if (wait > 0) await sleep(wait);
      const i = idx; nextAt += 1000 / cfg.postRate; idx += 1;
      postTasks.push((async () => {
        const cell = Math.floor(i / 8); const day = 1 + (cell % 28); const month = 1 + (Math.floor(cell / 28) % 12); const hour = `${String(cell % 24).padStart(2, '0')}h-${String((cell % 24) + 1).padStart(2, '0')}h`;
        const date = `2030-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
        try { const r = await authedRequest('POST', '/api/production', { production_date: date, hour, team_number: 1 + (i % 8), quantity_produced: 100 + (i % 50), quantity_compliant: 90 + (i % 40) }); if (r.status >= 400 || r.status >= 500) postErr.push(`HTTP ${r.status}`); postLat.push(r.ms); } catch (e) { postErr.push(e.code || e.message); }
      })());
      if (postTasks.length > 256) await Promise.all(postTasks.splice(0, 128));
    }
    await Promise.all(postTasks);
    const post = { requests: postTotal, errors: postErr.length, errorSample: postErr.slice(0, 5), p50_ms: Number(pct(postLat, 50).toFixed(2)), p95_ms: Number(pct(postLat, 95).toFixed(2)), p99_ms: Number(pct(postLat, 99).toFixed(2)), max_ms: Number(pct(postLat, 100).toFixed(2)) };
    const burst = await measure(port, token, { method: 'GET', pathFn: (i) => `/api/production-fusion/${days[i % days.length]}?team=all`, rate: cfg.burstRate, seconds: cfg.burstSeconds });
    let proxyResult = null;
    if (cfg.proxy) {
      proxyServer = http.createServer((req, res) => {
        const target = http.request({ host: '127.0.0.1', port, method: req.method, path: req.url, headers: req.headers }, (upstream) => { res.writeHead(upstream.statusCode, upstream.headers); upstream.pipe(res); });
        target.on('error', () => { res.statusCode = 502; res.end('proxy error'); }); req.pipe(target);
      });
      await new Promise((resolve) => proxyServer.listen(0, '127.0.0.1', resolve));
      const proxyPort = proxyServer.address().port;
      const proxyMeasure = await (async () => {
        const lats = []; const total = Math.max(1, Math.floor(cfg.getRate * cfg.getSeconds));
        for (let i = 0; i < total; i += 1) {
          const started = performance.now();
          await new Promise((resolve, reject) => {
            const req = http.request({ host: '127.0.0.1', port: proxyPort, method: 'GET', path: `/api/production-fusion/${days[i % days.length]}?team=all`, headers: { [LOCAL_TOKEN_HEADER]: token, Cookie: sessionCookie } }, (res) => { res.resume(); res.on('end', resolve); });
            req.on('error', reject); req.end();
          }).catch(() => {}).finally(() => lats.push(performance.now() - started));
        }
        return { requests: total, p50_ms: Number(pct(lats, 50).toFixed(2)), p95_ms: Number(pct(lats, 95).toFixed(2)), p99_ms: Number(pct(lats, 99).toFixed(2)) };
      })();
      proxyResult = { loopback_direct: get, proxy_main_simulated: proxyMeasure, delta_p95_ms: Number((proxyMeasure.p95_ms - get.p95_ms).toFixed(2)) };
    }
    lag.disable();
    const report = {
      generated_at: new Date().toISOString(), rows: cfg.rows, process: 'node-bench (surrogate; Electron main metrics require runbook L1)',
      event_loop_lag_ms: { p95: Number((lag.percentile(95) / 1e6).toFixed(2)), max: Number((lag.max / 1e6).toFixed(2)) },
      rss_mb: Number((process.memoryUsage().rss / 1024 / 1024).toFixed(1)),
      get, post, burst, proxy_ab: proxyResult,
      thresholds: { get_p95_ms_max: 100, post_p95_ms_max: 150, burst_get_p95_ms_max: 250, five_xx_allowed: 0 },
      pass: get.p95_ms <= 100 && post.p95_ms <= 150 && burst.p95_ms <= 250 && get.errors === 0 && post.errors === 0 && burst.errors === 0,
    };
    if (cfg.out) { fs.mkdirSync(path.dirname(path.resolve(cfg.out)), { recursive: true }); fs.writeFileSync(path.resolve(cfg.out), JSON.stringify(report, null, 2)); }
    return report;
  } finally {
    try { if (proxyServer) await new Promise((r) => proxyServer.close(r)); } catch {}
    try { if (controller) await controller.close(); } catch {}
    try { dbs.close(); } catch {}
    try { fs.rmSync(dir, { recursive: true, force: true }); } catch {}
  }
}

if (require.main === module) {
  const args = parseArgs(process.argv.slice(2));
  runBenchmark(args).then((report) => { console.log(JSON.stringify(report, null, 2)); process.exit(report.pass ? 0 : 1); }).catch((e) => { console.error(e); process.exit(2); });
}
module.exports = { runBenchmark, parseArgs, buildAppEnv };