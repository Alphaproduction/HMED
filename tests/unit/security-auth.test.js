/**
 * @jest-environment node
 *
 * Tests de non-regression - authentification serveur (audit CRIT-1 / CRIT-3).
 */
const { loadTsModule } = require('../helpers/ts-loader.cjs');
const { createFakeD1 } = require('../helpers/fake-d1.cjs');

const worker = loadTsModule('src/index.tsx').default;
const auth = loadTsModule('src/middleware/auth.ts');
const executionCtx = { waitUntil() {}, passThroughOnException() {} };

// Valeur de test uniquement (jamais un secret de production).
const TEST_SESSION_SECRET = 'test-session-secret-only';

async function sessionCookie(role, sub = 'test-user') {
  const token = await auth.createSessionToken({ sub, role }, TEST_SESSION_SECRET);
  return `${auth.SESSION_COOKIE_NAME}=${token}`;
}

function request(path, { method = 'GET', cookie, headers = {}, body } = {}) {
  return new Request(`http://localhost${path}`, {
    method,
    headers: {
      ...(body ? { 'content-type': 'application/json' } : {}),
      ...(cookie ? { cookie } : {}),
      ...headers,
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
}

describe('Authentification serveur - requireAuth', () => {
  test('laisse /api/health accessible sans session', async () => {
    const DB = createFakeD1({ firstResults: [{ name: 'production_data' }] });
    const response = await worker.fetch(request('/api/health'), { DB }, executionCtx);
    expect(response.status).toBe(200);
    expect((await response.json()).status).toBe('ok');
  });

  test('refuse une route /api protegee sans session (401) sans toucher la base', async () => {
    const DB = createFakeD1();
    const response = await worker.fetch(request('/api/production-fusion/2025-12-01'), { DB }, executionCtx);
    expect(response.status).toBe(401);
    expect(DB.calls.length).toBe(0);
  });

  test('refuse une route destructive sans session (401)', async () => {
    const DB = createFakeD1();
    const response = await worker.fetch(
      request('/api/production/reset/2025-12-01', { method: 'POST' }),
      { DB },
      executionCtx
    );
    expect(response.status).toBe(401);
    expect(DB.calls.length).toBe(0);
  });

  test('accepte une session valide de role operator sur une route de lecture', async () => {
    const DB = createFakeD1({ allResults: [{ results: [] }, { results: [] }] });
    const response = await worker.fetch(
      request('/api/production-fusion/2025-12-01', { cookie: await sessionCookie('operator') }),
      { DB, SESSION_SECRET: TEST_SESSION_SECRET },
      executionCtx
    );
    expect(response.status).toBe(200);
  });

  test('refuse un cookie dont la signature a ete alteree (401)', async () => {
    const cookie = await sessionCookie('admin');
    const tampered = cookie.slice(0, -2) + (cookie.endsWith('AA') ? 'BB' : 'AA');
    const DB = createFakeD1();
    const response = await worker.fetch(
      request('/api/production-fusion/2025-12-01', { cookie: tampered }),
      { DB, SESSION_SECRET: TEST_SESSION_SECRET },
      executionCtx
    );
    expect(response.status).toBe(401);
    expect(DB.calls.length).toBe(0);
  });

  test('refuse une session expiree (401)', async () => {
    const now = Math.floor(Date.now() / 1000);
    const expired = await auth.createSessionToken(
      { sub: 'test-user', role: 'admin' },
      TEST_SESSION_SECRET,
      -60,
      now - 3600
    );
    const DB = createFakeD1();
    const response = await worker.fetch(
      request('/api/production-fusion/2025-12-01', {
        cookie: `${auth.SESSION_COOKIE_NAME}=${expired}`,
      }),
      { DB, SESSION_SECRET: TEST_SESSION_SECRET },
      executionCtx
    );
    expect(response.status).toBe(401);
  });

  test('refuse une session signee avec un autre secret (401)', async () => {
    const token = await auth.createSessionToken({ sub: 'test-user', role: 'admin' }, 'another-secret');
    const DB = createFakeD1();
    const response = await worker.fetch(
      request('/api/production-fusion/2025-12-01', {
        cookie: `${auth.SESSION_COOKIE_NAME}=${token}`,
      }),
      { DB, SESSION_SECRET: TEST_SESSION_SECRET },
      executionCtx
    );
    expect(response.status).toBe(401);
  });

  test('ignore un en-tete Cloudflare Access et ne s appuie que sur la session native', async () => {
    const anonymous = await worker.fetch(
      request('/api/auth/me', { headers: { 'CF-Access-Jwt-Assertion': 'not.a.jwt' } }),
      { SESSION_SECRET: TEST_SESSION_SECRET },
      executionCtx
    );
    expect(anonymous.status).toBe(401);

    const authenticated = await worker.fetch(
      request('/api/auth/me', {
        cookie: await sessionCookie('admin', 'alice'),
        headers: { 'CF-Access-Jwt-Assertion': 'not.a.jwt' },
      }),
      { SESSION_SECRET: TEST_SESSION_SECRET },
      executionCtx
    );
    expect(authenticated.status).toBe(200);
    const body = await authenticated.json();
    expect(body.user).toMatchObject({ sub: 'alice', role: 'admin', via: 'session' });
  });
});

describe('Authentification serveur - requireRole(admin)', () => {
  test('refuse un operator sur une route destructive (403)', async () => {
    const DB = createFakeD1();
    const response = await worker.fetch(
      request('/api/production/reset/2025-12-01', {
        method: 'POST',
        cookie: await sessionCookie('operator'),
      }),
      { DB, SESSION_SECRET: TEST_SESSION_SECRET },
      executionCtx
    );
    expect(response.status).toBe(403);
    expect(DB.calls.length).toBe(0);
  });

  test('refuse un operator sur cleanup-double-zero et rollback (403)', async () => {
    const operator = await sessionCookie('operator');
    const DB = createFakeD1();
    const cleanup = await worker.fetch(
      request('/api/emergency/cleanup-double-zero', {
        method: 'POST',
        cookie: operator,
        body: { date: '2025-12-01', confirm: true },
      }),
      { DB, SESSION_SECRET: TEST_SESSION_SECRET },
      executionCtx
    );
    expect(cleanup.status).toBe(403);

    const rollback = await worker.fetch(
      request('/api/history/audit/rollback', {
        method: 'POST',
        cookie: operator,
        body: {
          production_date: '2025-12-01',
          hour: '05h-06h',
          team_number: 1,
          field: 'quantity_produced',
          restore_value: 1,
        },
      }),
      { DB, SESSION_SECRET: TEST_SESSION_SECRET },
      executionCtx
    );
    expect(rollback.status).toBe(403);
    expect(DB.calls.length).toBe(0);
  });

  test('autorise un admin sur une route destructive', async () => {
    const DB = createFakeD1();
    const response = await worker.fetch(
      request('/api/production/reset/2025-12-01', {
        method: 'POST',
        cookie: await sessionCookie('admin'),
      }),
      { DB, SESSION_SECRET: TEST_SESSION_SECRET },
      executionCtx
    );
    expect(response.status).toBe(200);
  });

  test('/api/auth/me expose l utilisateur de la session et refuse sans session', async () => {
    const ok = await worker.fetch(
      request('/api/auth/me', { cookie: await sessionCookie('admin', 'alice') }),
      { SESSION_SECRET: TEST_SESSION_SECRET },
      executionCtx
    );
    expect(ok.status).toBe(200);
    const body = await ok.json();
    expect(body.authenticated).toBe(true);
    expect(body.user.sub).toBe('alice');
    expect(body.user.role).toBe('admin');

    const anonymous = await worker.fetch(request('/api/auth/me'), {}, executionCtx);
    expect(anonymous.status).toBe(401);
  });

  test('le cookie de session est HttpOnly, Secure, SameSite=Lax et supprime a la deconnexion', async () => {
    const response = await worker.fetch(
      request('/api/auth/logout', { method: 'POST' }),
      {},
      executionCtx
    );
    expect(response.status).toBe(200);
    const setCookie = response.headers.get('set-cookie') || '';
    expect(setCookie).toContain(`${auth.SESSION_COOKIE_NAME}=`);
    expect(setCookie).toMatch(/HttpOnly/i);
    expect(setCookie).toMatch(/Secure/i);
    expect(setCookie).toMatch(/SameSite=Lax/i);
    expect(setCookie).toMatch(/Max-Age=0/i);
  });
});
