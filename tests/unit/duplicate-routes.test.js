/**
 * @jest-environment node
 *
 * Tests de non-regression - routes dupliquees (audit C2).
 */
const { loadTsModule } = require('../helpers/ts-loader.cjs');
const { createFakeD1 } = require('../helpers/fake-d1.cjs');

const worker = loadTsModule('src/index.tsx').default;
const auth = loadTsModule('src/middleware/auth.ts');
const executionCtx = { waitUntil() {}, passThroughOnException() {} };
const TEST_SESSION_SECRET = 'test-session-secret-only';

async function adminCookie() {
  const token = await auth.createSessionToken({ sub: 'test-admin', role: 'admin' }, TEST_SESSION_SECRET);
  return `${auth.SESSION_COOKIE_NAME}=${token}`;
}

function adminPost(path) {
  return (async () => new Request(`http://localhost${path}`, {
    method: 'POST',
    headers: { cookie: await adminCookie(), 'content-type': 'application/json' },
    body: '{}',
  }))();
}

describe('Routes dupliquees - seule la premiere definition est active (C2)', () => {
  test('POST /api/db-init execute la premiere implementation (team_config, system_config...)', async () => {
    const DB = createFakeD1();
    const response = await worker.fetch(
      await adminPost('/api/db-init'),
      { DB, SESSION_SECRET: TEST_SESSION_SECRET, ENABLE_LEGACY_D1_ROUTES: 'true' },
      executionCtx
    );
    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body.message).toBe('Database initialized successfully');
    expect(body.tables).toContain('team_config');
  });

  test('POST /api/production/repair/normalize-hour-formats execute la premiere implementation (v4.0.93)', async () => {
    const DB = createFakeD1();
    const response = await worker.fetch(
      await adminPost('/api/production/repair/normalize-hour-formats'),
      { DB, SESSION_SECRET: TEST_SESSION_SECRET },
      executionCtx
    );
    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body.message).toBe('Normalisation terminée avec succès');
    expect(body.deleted_count).toBe(0);
    expect(body.updated_count).toBe(0);
    // La premiere implementation parcourt la table de correspondance (~36 requêtes SELECT).
    expect(DB.calls.length).toBeGreaterThan(20);
  });
});
