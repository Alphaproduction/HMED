/**
 * @jest-environment node
 *
 * Regressions issues de l'audit du site deploye (2026-12-22) :
 * - redirection serveur de / vers /static/login sans session ;
 * - plus d'appel /api/auth/me automatique sur la page de login ;
 * - routes fusion/production compatibles avec le schema production_data apres 0025 ;
 * - plus d'ecriture de colonnes legacy absentes (downtime_justified, impactTRS/TRG, supervisor_comment).
 */
const fs = require('node:fs');
const path = require('node:path');
const { loadTsModule } = require('../helpers/ts-loader.cjs');
const { createFakeD1 } = require('../helpers/fake-d1.cjs');

const worker = loadTsModule('src/index.tsx').default;
const auth = loadTsModule('src/middleware/auth.ts');
const executionCtx = { waitUntil() {}, passThroughOnException() {} };
const TEST_SESSION_SECRET = 'test-session-secret-only';

async function adminCookie() {
  const token = await auth.createSessionToken({ sub: 'admin', role: 'admin' }, TEST_SESSION_SECRET);
  return `${auth.SESSION_COOKIE_NAME}=${token}`;
}

describe('Audit deploye - acces et page de connexion', () => {
  test('GET / sans session redirige cote serveur vers /static/login (302)', async () => {
    const response = await worker.fetch(new Request('http://localhost/'), {}, executionCtx);
    expect(response.status).toBe(302);
    expect(response.headers.get('location')).toBe('/static/login');
  });

  test('GET / avec session admin renvoie la page applicative (200)', async () => {
    const response = await worker.fetch(
      new Request('http://localhost/', { headers: { cookie: await adminCookie() } }),
      { SESSION_SECRET: TEST_SESSION_SECRET },
      executionCtx
    );
    expect(response.status).toBe(200);
    const html = await response.text();
    expect(html).toContain('/static/auth-check.js');
  });

  test('app.js ne redirige plus vers login depuis un ancien drapeau sessionStorage', () => {
    const appJs = fs.readFileSync(path.resolve(__dirname, '..', '..', 'public', 'static', 'app.js'), 'utf8');
    expect(appJs).not.toContain("sessionStorage.getItem('authenticated')");
    expect(appJs).not.toContain("window.location.href = '/static/login.html'");
    const authManager = fs.readFileSync(path.resolve(__dirname, '..', '..', 'public', 'static', 'modules', 'auth-manager.js'), 'utf8');
    expect(authManager).not.toContain('/static/login.html');
  });

  test('login.html ne contacte plus /api/auth/me automatiquement et auth-check pointe vers /static/login', () => {
    const html = fs.readFileSync(path.resolve(__dirname, '..', '..', 'public', 'static', 'login.html'), 'utf8');
    expect(html).not.toContain("fetch('/api/auth/me'");
    expect(html).toContain("fetch('/api/auth/login'");
    const js = fs.readFileSync(path.resolve(__dirname, '..', '..', 'public', 'static', 'auth-check.js'), 'utf8');
    expect(js).toContain("const LOGIN_PATH = '/static/login';");
    expect(js).not.toContain('/static/login.html');
  });
});

describe('Audit deploye - schema production_data apres migration 0025', () => {
  test('production-fusion calcule is_justified et impact depuis downtime_justifications', async () => {
    const DB = createFakeD1({ allResults: [{ results: [] }, { results: [] }] });
    const response = await worker.fetch(
      new Request('http://localhost/api/production-fusion/2025-12-01', {
        headers: { cookie: await adminCookie() },
      }),
      { DB, SESSION_SECRET: TEST_SESSION_SECRET },
      executionCtx
    );
    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body.success).toBe(true);
    const sql = DB.calls.map((call) => call.sql).join('\n');
    expect(sql).toContain('downtime_justifications dj');
    expect(sql).not.toMatch(/downtime_justified\s+as\s+is_justified/);
  });

  test('GET /api/production/:date (redirection interne vers fusion) repond 200', async () => {
    const DB = createFakeD1({ allResults: [{ results: [] }, { results: [] }] });
    const response = await worker.fetch(
      new Request('http://localhost/api/production/2025-12-01?team=all', {
        headers: { cookie: await adminCookie() },
      }),
      { DB, SESSION_SECRET: TEST_SESSION_SECRET },
      executionCtx
    );
    expect(response.status).toBe(200);
    expect((await response.json()).success).toBe(true);
  });

  test('POST /api/production ne selectionne plus supervisor_comment dans production_data', async () => {
    const DB = createFakeD1({
      firstResults: [{ id: 1, production_date: '2025-12-01', hour: '05h-06h', team_number: 1, quantity_produced: 100, quantity_compliant: 90 }],
    });
    const response = await worker.fetch(
      new Request('http://localhost/api/production', {
        method: 'POST',
        headers: { cookie: await adminCookie(), 'content-type': 'application/json' },
        body: JSON.stringify({ production_date: '2025-12-01', hour: '05h-06h', team_number: 1, quantity_produced: 100, quantity_compliant: 90 }),
      }),
      { DB, SESSION_SECRET: TEST_SESSION_SECRET },
      executionCtx
    );
    expect(response.status).toBe(200);
    const sql = DB.calls.map((call) => call.sql).join('\n');
    expect(sql).not.toContain('supervisor_comment');
  });

  test('POST /api/downtime-justifications ne met plus a jour les colonnes legacy de production_data', async () => {
    const DB = createFakeD1({ allResults: [{ results: [] }] });
    const response = await worker.fetch(
      new Request('http://localhost/api/downtime-justifications', {
        method: 'POST',
        headers: { cookie: await adminCookie(), 'content-type': 'application/json' },
        body: JSON.stringify({
          date: '2025-12-01', hour: '05h-06h', team: 1,
          justifications: [{ category: 'Panne', reason: 'Test', duration: 10, type: 'unplanned', impactTRS: true, impactTRG: true }],
        }),
      }),
      { DB, SESSION_SECRET: TEST_SESSION_SECRET },
      executionCtx
    );
    expect(response.status).toBe(200);
    const updates = DB.calls.filter((call) => /UPDATE production_data/i.test(call.sql));
    for (const call of updates) {
      expect(call.sql).not.toContain('downtime_justified');
      expect(call.sql).not.toContain('impactTRS');
      expect(call.sql).not.toContain('impactTRG');
    }
  });

  test('POST /api/production/sync/push ne met plus a jour downtime_justified dans production_data', async () => {
    const DB = createFakeD1({ firstResults: [{ updated_at: '2025-01-01T00:00:00.000Z' }] });
    const response = await worker.fetch(
      new Request('http://localhost/api/production/sync/push', {
        method: 'POST',
        headers: { cookie: await adminCookie(), 'content-type': 'application/json' },
        body: JSON.stringify({
          deviceId: 'test-device',
          changes: [{ id: 1, data: { id: 1, quantity_produced: 120, quantity_compliant: 110 }, timestamp: '2026-12-22T00:00:00.000Z' }],
        }),
      }),
      { DB, SESSION_SECRET: TEST_SESSION_SECRET },
      executionCtx
    );
    expect(response.status).toBe(200);
    const sql = DB.calls.map((call) => call.sql).join('\n');
    expect(sql).not.toContain('downtime_justified');
  });

  test('la migration 0029 est un no-op sur du SQL uniquement (ne reference plus de colonne legacy)', () => {
    const sql = fs.readFileSync(path.resolve(__dirname, '..', '..', 'migrations', '0029_drop_operator_comment_column.sql'), 'utf8');
    expect(sql).toContain('SELECT 1;');
    const executable = sql.split('\n').filter((line) => !line.trim().startsWith('--')).join('\n');
    expect(executable).not.toContain('downtime_justified');
    expect(executable).not.toContain('operator_comment');
    expect(executable).not.toContain('impactTRS');
    expect(executable).not.toContain('impactTRG');
  });
});
