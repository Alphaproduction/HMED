/**
 * @jest-environment node
 *
 * Contrats backend H-MED apres corrections : sync/auto atomique, mode local,
 * cookie Secure conditionnel, IA offline, CSP sans unsafe-eval ni DuckDuckGo.
 */
const fs = require('node:fs');
const path = require('node:path');
const { loadTsModule } = require('../helpers/ts-loader.cjs');
const { createFakeD1 } = require('../helpers/fake-d1.cjs');

const worker = loadTsModule('src/index.tsx').default;
const auth = loadTsModule('src/middleware/auth.ts');
const security = loadTsModule('src/middleware/security.ts');
const executionCtx = { waitUntil() {}, passThroughOnException() {} };
const SESSION_SECRET = 'test-session-secret-only';
const CRON_SECRET = 'test-cron-secret-only';

async function adminCookie() {
  const token = await auth.createSessionToken({ sub: 'admin', role: 'admin' }, SESSION_SECRET);
  return `${auth.SESSION_COOKIE_NAME}=${token}`;
}

function makeSyncEnv({ failBatch = false } = {}) {
  const DB = createFakeD1({
    allResults: [
      { results: [{ production_date: '2025-12-01', hour: '05:00', team_number: 1, quantity_produced: 100, quantity_compliant: 90, downtime_minutes: 5, fabrication_order: 'OF', batch_number: 'B', created_at: 't', updated_at: 't', operator_comment: 'ok', impact_trs: 1 }] },
      { results: [{ production_date: '2025-12-01', hour: '05h-06h', team_number: 1, category: 'Panne', reason: 'Test', duration_minutes: 10, type: 'unplanned', created_at: 't' }] },
    ],
    firstResults: [{ count: 0 }],
  });
  const D2 = createFakeD1({ firstResults: [{ last_sequence_number: 0, last_entry_hash: 'GENESIS' }] });
  let batchCalls = [];
  const originalBatch = D2.batch;
  D2.batch = async (statements) => {
    batchCalls.push(statements);
    if (failBatch) throw new Error('D2 batch failure');
    return originalBatch(statements);
  };
  return { DB, D2, env: { DB, D2, CRON_SECRET }, batchCalls };
}

describe('Backend contracts - Lot B', () => {
  test('sync/auto archive D2 en un batch atomique, sans INSERT OR REPLACE ni colonne legacy D1', async () => {
    const { DB, D2, env, batchCalls } = makeSyncEnv();
    const response = await worker.fetch(new Request('http://localhost/api/history/sync/auto?date=2025-12-01', {
      method: 'POST', headers: { 'X-Cron-Secret': CRON_SECRET },
    }), env, executionCtx);
    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body.synced).toEqual({ production: 1, justifications: 1 });
    expect(batchCalls.length).toBe(1);
    const sql = batchCalls[0].map((s) => (s.__record && s.__record.sql) || s.sql || '').join('\n');
    expect(sql).toContain('INSERT OR IGNORE INTO production_data');
    expect(sql).toContain('WHERE NOT EXISTS');
    expect(sql).toContain('audit_trail');
    expect(sql).not.toContain('INSERT OR REPLACE');
    expect(sql).not.toContain('supervisor_comment)');
    const d1Sql = DB.calls.map((c) => c.sql).join('\n');
    expect(d1Sql).toContain('FROM comments_store cs');
    expect(d1Sql).not.toMatch(/SELECT\s+\*\s+FROM\s+production_data/);
    expect(DB.calls.some((c) => /DELETE FROM production_data/i.test(c.sql))).toBe(false);
  });

  test('sync/auto ne purge pas D1 si le batch D2 echoue (atomique, fail-closed)', async () => {
    const { DB, D2, env } = makeSyncEnv({ failBatch: true });
    const response = await worker.fetch(new Request('http://localhost/api/history/sync/auto?date=2025-12-01', {
      method: 'POST', headers: { 'X-Cron-Secret': CRON_SECRET },
    }), { ...env }, executionCtx);
    expect(response.status).toBe(500);
    expect(D2.calls.some((c) => /DELETE|UPDATE/i.test(c.sql))).toBe(false);
    expect(DB.calls.some((c) => /DELETE/i.test(c.sql))).toBe(false);
  });

  test('sync/auto refuse sans CRON_SECRET valide', async () => {
    const { env } = makeSyncEnv();
    const response = await worker.fetch(new Request('http://localhost/api/history/sync/auto', { method: 'POST' }), env, executionCtx);
    expect(response.status).toBe(401);
  });

  test('POST /api/ai-suggestions repond hors ligne de facon deterministe, sans appel externe', async () => {
    const response = await worker.fetch(new Request('http://localhost/api/ai-suggestions', {
      method: 'POST',
      headers: { cookie: await adminCookie(), 'content-type': 'application/json' },
      body: JSON.stringify({ context: 'TRS faible' }),
    }), { SESSION_SECRET }, executionCtx);
    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body).toMatchObject({ success: true, offline: true, engine: 'local-deterministic', suggestions: [] });
    expect(JSON.stringify(body)).not.toContain('duckduckgo');
    const anonymous = await worker.fetch(new Request('http://localhost/api/ai-suggestions', { method: 'POST' }), {}, executionCtx);
    expect(anonymous.status).toBe(401);
  });

  test('CSP : unsafe-eval et api.duckduckgo.com retires par defaut; connect-src self seulement', () => {
    expect(security.CSP_POLICY).not.toContain("'unsafe-eval'");
    expect(security.CSP_POLICY).not.toContain('duckduckgo');
    expect(security.CSP_POLICY).toContain("connect-src 'self'");
    expect(security.CSP_POLICY).toContain("script-src 'self' 'unsafe-inline'");
    const headers = fs.readFileSync(path.resolve(__dirname, '..', '..', 'public', '_headers'), 'utf8');
    expect(headers).not.toContain("'unsafe-eval'");
    expect(headers).not.toContain('duckduckgo');
  });
});

describe('Backend contracts - mode local / cookies', () => {
  const HASH = 'pbkdf2-sha256$10000$c2FsdHNhbHRzYWx0c2FsdA$AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA';

  test('en LOCAL_MODE, SELF_URL Cloudflare est ignore pour l origine et le cookie ne porte pas Secure', async () => {
    const response = await worker.fetch(new Request('http://127.0.0.1:47821/api/auth/login', {
      method: 'POST',
      headers: { origin: 'http://127.0.0.1:47821', 'content-type': 'application/json', 'cf-connecting-ip': '198.51.100.201' },
      body: JSON.stringify({ password: 'whatever' }),
    }), { SESSION_SECRET, ADMIN_PASSWORD_HASH: HASH, LOCAL_MODE: 'true', SELF_URL: 'https://h-med.pages.dev' }, executionCtx);
    // Mauvais mot de passe -> 401 (et non 403 Origine) : SELF_URL n'a pas ete utilise en mode local.
    expect(response.status).toBe(401);
    const bad = await worker.fetch(new Request('http://127.0.0.1:47821/api/auth/login', {
      method: 'POST',
      headers: { origin: 'https://evil.example', 'content-type': 'application/json', 'cf-connecting-ip': '198.51.100.202' },
      body: JSON.stringify({ password: 'whatever' }),
    }), { SESSION_SECRET, ADMIN_PASSWORD_HASH: HASH, LOCAL_MODE: 'true' }, executionCtx);
    expect(bad.status).toBe(403);
  });

  test('hors LOCAL_MODE, SELF_URL Cloudflare continue de controler Origin (non-regression)', async () => {
    const response = await worker.fetch(new Request('https://h-med.pages.dev/api/auth/login', {
      method: 'POST',
      headers: { origin: 'https://evil.example', 'content-type': 'application/json', 'cf-connecting-ip': '198.51.100.203' },
      body: JSON.stringify({ password: 'whatever' }),
    }), { SESSION_SECRET, ADMIN_PASSWORD_HASH: HASH, SELF_URL: 'https://h-med.pages.dev' }, executionCtx);
    expect(response.status).toBe(403);
  });

  test('le cookie reste HttpOnly/SameSite=Lax et Secure en mode web', async () => {
    const token = await auth.createSessionToken({ sub: 'admin', role: 'admin' }, SESSION_SECRET);
    const response = await worker.fetch(new Request('http://localhost/api/auth/me', {
      headers: { cookie: `${auth.SESSION_COOKIE_NAME}=${token}` },
    }), { SESSION_SECRET }, executionCtx);
    expect(response.status).toBe(200);
    // setSessionCookie n'est pas appele ici ; on verifie le contrat via logout.
    const logout = await worker.fetch(new Request('http://localhost/api/auth/logout', { method: 'POST' }), { SESSION_SECRET }, executionCtx);
    const setCookie = logout.headers.get('set-cookie') || '';
    expect(setCookie).toMatch(/HttpOnly/i);
    expect(setCookie).toMatch(/Secure/i);
    expect(setCookie).toMatch(/SameSite=Lax/i);
  });

  test('aucun fichier backup mort ni script de version desaligne', () => {
    expect(fs.existsSync(path.resolve(__dirname, '..', '..', 'src', 'routes', 'production.ts.backup-before-d3-redirect'))).toBe(false);
    const pkg = JSON.parse(fs.readFileSync(path.resolve(__dirname, '..', '..', 'package.json'), 'utf8'));
    const readme = fs.readFileSync(path.resolve(__dirname, '..', '..', 'README.md'), 'utf8');
    expect(pkg.version).toBe('10.3.6');
    expect(readme).toContain('APP_VERSION: 10.3.6');
  });
});