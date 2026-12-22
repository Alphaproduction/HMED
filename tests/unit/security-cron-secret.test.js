/**
 * @jest-environment node
 *
 * Tests de non-regression - secret cron (audit CRIT-6).
 * Le secret de test est une valeur factice, jamais un secret reel.
 */
const { loadTsModule } = require('../helpers/ts-loader.cjs');
const { createFakeD1 } = require('../helpers/fake-d1.cjs');

const worker = loadTsModule('src/index.tsx').default;
const { timingSafeEqualString } = loadTsModule('src/middleware/auth.ts');
const executionCtx = { waitUntil() {}, passThroughOnException() {} };

const TEST_CRON_SECRET = 'test-cron-secret-only';

function syncRequest(path, headers = {}) {
  return new Request(`http://localhost${path}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...headers },
    body: JSON.stringify({}),
  });
}

describe('Secret cron - /api/history/sync/auto (CRIT-6)', () => {
  test('accepte le secret configure dans c.env.CRON_SECRET (sans session)', async () => {
    const DB = createFakeD1();
    const D2 = createFakeD1();
    const response = await worker.fetch(
      syncRequest('/api/history/sync/auto', { 'X-Cron-Secret': TEST_CRON_SECRET }),
      { DB, D2, CRON_SECRET: TEST_CRON_SECRET },
      executionCtx
    );
    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body.success).toBe(true);
  });

  test('refuse un secret incorrect (401)', async () => {
    const DB = createFakeD1();
    const D2 = createFakeD1();
    const response = await worker.fetch(
      syncRequest('/api/history/sync/auto', { 'X-Cron-Secret': 'wrong-cron-secret' }),
      { DB, D2, CRON_SECRET: TEST_CRON_SECRET },
      executionCtx
    );
    expect(response.status).toBe(401);
    expect(DB.calls.length).toBe(0);
    expect(D2.calls.length).toBe(0);
  });

  test('refuse quand aucun secret n est fourni (401)', async () => {
    const DB = createFakeD1();
    const D2 = createFakeD1();
    const response = await worker.fetch(
      syncRequest('/api/history/sync/auto'),
      { DB, D2, CRON_SECRET: TEST_CRON_SECRET },
      executionCtx
    );
    expect(response.status).toBe(401);
    expect(DB.calls.length).toBe(0);
  });

  test('fail-closed : refuse si CRON_SECRET n est pas configure cote serveur', async () => {
    const DB = createFakeD1();
    const D2 = createFakeD1();
    const response = await worker.fetch(
      syncRequest('/api/history/sync/auto', { 'X-Cron-Secret': 'anything' }),
      { DB, D2 },
      executionCtx
    );
    expect(response.status).toBe(401);
    expect(DB.calls.length).toBe(0);
  });

  test('refuse l ancien secret statique (401)', async () => {
    const DB = createFakeD1();
    const D2 = createFakeD1();
    // Ancienne valeur connue du depot, reconstruite par fragments pour ne pas la recopier.
    const legacy = ['SYNC', 'AUTO', '2025'].join('_');
    const response = await worker.fetch(
      syncRequest('/api/history/sync/auto', { 'X-Cron-Secret': legacy }),
      { DB, D2, CRON_SECRET: TEST_CRON_SECRET },
      executionCtx
    );
    expect(response.status).toBe(401);
  });

  test('la route montee sous /api/production/history utilise aussi CRON_SECRET', async () => {
    const DB = createFakeD1();
    const D2 = createFakeD1();
    const denied = await worker.fetch(
      syncRequest('/api/production/history/sync/auto', { 'X-Cron-Secret': 'wrong-cron-secret' }),
      { DB, D2, CRON_SECRET: TEST_CRON_SECRET },
      executionCtx
    );
    expect(denied.status).toBe(401);
    const allowed = await worker.fetch(
      syncRequest('/api/production/history/sync/auto', { 'X-Cron-Secret': TEST_CRON_SECRET }),
      { DB, D2, CRON_SECRET: TEST_CRON_SECRET },
      executionCtx
    );
    expect(allowed.status).toBe(200);
  });
});

describe('Comparaison a temps constant', () => {
  test('retourne true pour deux chaines identiques et false sinon', async () => {
    await expect(timingSafeEqualString('abc', 'abc')).resolves.toBe(true);
    await expect(timingSafeEqualString('abc', 'abd')).resolves.toBe(false);
    await expect(timingSafeEqualString('abc', 'abcdef')).resolves.toBe(false);
    await expect(timingSafeEqualString('', '')).resolves.toBe(true);
  });
});
