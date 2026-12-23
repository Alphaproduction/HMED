/**
 * @jest-environment node
 *
 * Integration API Hono sur de VRAIES bases SQLite (adaptateur D1-compatible better-sqlite3),
 * deux fichiers separes production.db / history.db avec migrations baseline et triggers D2.
 */
'use strict';
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { loadTsModule } = require('../helpers/ts-loader.cjs');
const { openLocalDatabases } = require('../../desktop/storage/databases.cjs');
const { applyProductionMigrations, applyHistoryMigrations } = require('../../desktop/storage/migrations.cjs');
const { verifyBackup } = require('../../desktop/storage/backup.cjs');

const worker = loadTsModule('src/index.tsx').default;
const auth = loadTsModule('src/middleware/auth.ts');
const executionCtx = { waitUntil() {}, passThroughOnException() {} };

let dir;
let dbs;
let env;
let cookie;
const SESSION_SECRET = 'integration-session-secret-only';
const ADMIN_PASSWORD = 'Integration-Password-2026!';
const CRON_SECRET = 'integration-cron-secret-only';
const ORIGIN = 'http://127.0.0.1:47821';

beforeAll(async () => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hmed-api-sqlite-'));
  dbs = openLocalDatabases({ dataDir: dir });
  applyProductionMigrations(dbs.productionDb);
  applyHistoryMigrations(dbs.historyDb);
  const adminHash = await auth.createAdminPasswordHash(ADMIN_PASSWORD);
  env = {
    DB: dbs.DB, D2: dbs.D2, SESSION_SECRET, ADMIN_PASSWORD_HASH: adminHash,
    LOCAL_MODE: 'true', SELF_URL: 'https://h-med.pages.dev', CRON_SECRET,
  };
});

afterAll(() => {
  if (dbs) dbs.close();
  if (dir) fs.rmSync(dir, { recursive: true, force: true });
});

function api(pathname, options = {}) {
  const headers = { ...(options.headers || {}) };
  if (options.auth !== false && cookie) headers.cookie = cookie;
  if (options.body !== undefined) headers['content-type'] = 'application/json';
  return worker.fetch(new Request(`${ORIGIN}${pathname}`, {
    method: options.method || 'GET',
    headers,
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
  }), env, executionCtx);
}

describe('Integration API sur vrai SQLite', () => {
  test('GET /api/health repond sans base distante ni reseau', async () => {
    const response = await api('/api/health', { auth: false });
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ status: 'ok' });
  });

  test('login local reel PBKDF2/HMAC : cookie HttpOnly sans Secure sur loopback, mauvaise origine refusee', async () => {
    const badOrigin = await worker.fetch(new Request(`${ORIGIN}/api/auth/login`, {
      method: 'POST', headers: { origin: 'https://evil.example', 'content-type': 'application/json', 'cf-connecting-ip': '198.51.100.211' },
      body: JSON.stringify({ password: ADMIN_PASSWORD }),
    }), env, executionCtx);
    expect(badOrigin.status).toBe(403);
    const wrong = await worker.fetch(new Request(`${ORIGIN}/api/auth/login`, {
      method: 'POST', headers: { origin: ORIGIN, 'content-type': 'application/json', 'cf-connecting-ip': '198.51.100.212' },
      body: JSON.stringify({ password: 'mauvais-mot-de-passe' }),
    }), env, executionCtx);
    expect(wrong.status).toBe(401);
    const response = await worker.fetch(new Request(`${ORIGIN}/api/auth/login`, {
      method: 'POST', headers: { origin: ORIGIN, 'content-type': 'application/json', 'cf-connecting-ip': '198.51.100.213' },
      body: JSON.stringify({ password: ADMIN_PASSWORD }),
    }), env, executionCtx);
    expect(response.status).toBe(200);
    const setCookie = response.headers.get('set-cookie') || '';
    expect(setCookie).toMatch(/hmed_session=/);
    expect(setCookie).toMatch(/HttpOnly/i);
    expect(setCookie).toMatch(/SameSite=Lax/i);
    expect(setCookie).not.toMatch(/Secure/i);
    cookie = setCookie.split(';')[0];
    const me = await api('/api/auth/me');
    expect(me.status).toBe(200);
    expect((await me.json()).user).toMatchObject({ role: 'admin' });
  });

  test('POST /api/production ecrit reellement dans production.db (et non une base distante)', async () => {
    const response = await api('/api/production', {
      method: 'POST',
      body: { production_date: '2026-12-22', hour: '08h-09h', team_number: 1, quantity_produced: 100, quantity_compliant: 90 },
    });
    expect([200, 201]).toContain(response.status);
    const body = await response.json();
    expect(body.success).not.toBe(false);
    const row = dbs.productionDb.prepare('SELECT production_date, hour, team_number, quantity_produced, quantity_compliant FROM production_data WHERE production_date = ?').get('2026-12-22');
    expect(row).toMatchObject({ production_date: '2026-12-22', hour: '08h-09h', team_number: 1, quantity_produced: 100, quantity_compliant: 90 });
  });

  test('GET /api/production-fusion/:date lit SQLite reel et renvoie la journee', async () => {
    const response = await api('/api/production-fusion/2026-12-22?team=all');
    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body.success).toBe(true);
    expect(JSON.stringify(body)).toContain('2026-12-22');
  });

  test('POST /api/downtime-justifications persiste une justification dans SQLite reel', async () => {
    const response = await api('/api/downtime-justifications', {
      method: 'POST',
      body: {
        date: '2026-12-22', hour: '08h-09h', team: 1,
        justifications: [{ category: 'Panne', reason: 'Carte capteur', duration: 12, type: 'unplanned', impactTRS: true, impactTRG: false }],
      },
    });
    expect(response.status).toBe(200);
    const rows = dbs.productionDb.prepare('SELECT category, reason, duration_minutes, type FROM downtime_justifications WHERE production_date = ?').all('2026-12-22');
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ category: 'Panne', reason: 'Carte capteur', duration_minutes: 12, type: 'unplanned' });
  });

  test('POST /api/comments-store persiste commentaire dans comments_store et reste lisible par production-fusion', async () => {
    const response = await api('/api/comments-store', {
      method: 'POST',
      body: { production_date: '2026-12-22', hour_slot: '08h-09h', team_number: 1, operator_comment: 'Commentaire integration <b>sûr</b>', justifications: [] },
    });
    expect([200, 201]).toContain(response.status);
    const row = dbs.productionDb.prepare('SELECT operator_comment FROM comments_store WHERE production_date = ? AND hour_slot = ? AND team_number = ?').get('2026-12-22', '08h-09h', 1);
    expect(row && row.operator_comment).toContain('Commentaire integration');
  });

  test('sync/auto archive D1 vers D2 reelle (triggers immuables) sans doublon au second passage', async () => {
    const first = await api('/api/history/sync/auto?date=2026-12-22', { method: 'POST', auth: false, headers: { 'X-Cron-Secret': CRON_SECRET } });
    expect(first.status).toBe(200);
    const body1 = await first.json();
    expect(body1.success).toBe(true);
    expect(body1.synced.production).toBeGreaterThanOrEqual(1);
    const second = await api('/api/history/sync/auto?date=2026-12-22', { method: 'POST', auth: false, headers: { 'X-Cron-Secret': CRON_SECRET } });
    expect(second.status).toBe(200);
    const archived = dbs.historyDb.prepare('SELECT production_date, hour, team_number, quantity_produced, operator_comment FROM production_data WHERE production_date = ?').all('2026-12-22');
    expect(archived).toHaveLength(1);
    expect(archived[0].operator_comment).toContain('Commentaire integration');
    const justifs = dbs.historyDb.prepare('SELECT COUNT(*) AS count FROM downtime_justifications WHERE production_date = ?').get('2026-12-22');
    expect(justifs.count).toBe(1);
    const audits = dbs.historyDb.prepare("SELECT COUNT(*) AS count FROM audit_trail WHERE action_type = 'CRON_SYNC'").get();
    expect(audits.count).toBeGreaterThanOrEqual(2);
    expect(() => dbs.historyDb.prepare("UPDATE production_data SET operator_comment = 'x' WHERE production_date = '2026-12-22'").run()).toThrow(/immutable|archive|interdit|abort/i);
  });

  test('backup verifie de production.db reelle : integrite + SHA-256', async () => {
    const report = verifyBackup(dbs.productionPath);
    expect(report.ok).toBe(true);
    expect(report.integrity).toEqual(['ok']);
    expect(report.sha256).toMatch(/^[a-f0-9]{64}$/);
    expect(report.tables.production_data).toBeGreaterThanOrEqual(1);
  });
});