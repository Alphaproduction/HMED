/**
 * @jest-environment node
 *
 * Tests de non-regression - reconciliation schema D3 / code (audit C1).
 */
const { loadTsModule } = require('../helpers/ts-loader.cjs');
const { createFakeD1 } = require('../helpers/fake-d1.cjs');

const worker = loadTsModule('src/index.tsx').default;
const auth = loadTsModule('src/middleware/auth.ts');
const executionCtx = { waitUntil() {}, passThroughOnException() {} };
const TEST_SESSION_SECRET = 'test-session-secret-only';

async function cookie(role) {
  const token = await auth.createSessionToken({ sub: 'test-user', role }, TEST_SESSION_SECRET);
  return `${auth.SESSION_COOKIE_NAME}=${token}`;
}

function req(path, { method = 'GET', role = 'admin', body } = {}) {
  return (async () => new Request(`http://localhost${path}`, {
    method,
    headers: {
      cookie: await cookie(role),
      ...(body ? { 'content-type': 'application/json' } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  }))();
}

describe('Reconciliation D3 - lecture des commentaires (C1)', () => {
  test('GET /api/production/all lit comments_store et plus production_comments', async () => {
    const DB = createFakeD1({ allResults: [{ results: [] }] });
    const response = await worker.fetch(
      await req('/api/production/all?limit=10', { role: 'operator' }),
      { DB, SESSION_SECRET: TEST_SESSION_SECRET },
      executionCtx
    );
    expect(response.status).toBe(200);
    const sql = DB.calls.map((call) => call.sql).join('\n');
    expect(sql).toContain('comments_store');
    expect(sql).not.toMatch(/JOIN\s+production_comments/i);
  });

  test('GET /api/top-downtimes/:date joint comments_store pour operator_comment', async () => {
    const DB = createFakeD1({ allResults: [{ results: [] }] });
    const response = await worker.fetch(
      await req('/api/top-downtimes/2025-12-01', { role: 'operator' }),
      { DB, SESSION_SECRET: TEST_SESSION_SECRET },
      executionCtx
    );
    expect(response.status).toBe(200);
    const sql = DB.calls.map((call) => call.sql).join('\n');
    expect(sql).toContain('comments_store');
    expect(sql).toMatch(/cs\.operator_comment\s+as\s+operator_comment/i);
    expect(sql).not.toMatch(/SELECT\s+hour,\s*team_number,\s*downtime_minutes,\s*operator_comment\s+FROM\s+production_data/i);
  });

  test('le diagnostic compte comments_store et non production_comments', async () => {
    const DB = createFakeD1();
    const D2 = createFakeD1();
    const response = await worker.fetch(
      await req('/api/diagnostic/databases'),
      { DB, D2, SESSION_SECRET: TEST_SESSION_SECRET },
      executionCtx
    );
    expect(response.status).toBe(200);
    const sql = DB.calls.map((call) => call.sql).join('\n');
    expect(sql).toContain('FROM comments_store');
    expect(sql).not.toContain('FROM production_comments');
  });
});

describe('Reconciliation D3 - ecritures et whitelist (C1)', () => {
  test('reset/:date ne touche plus operator_comment et purge comments_store dans le batch', async () => {
    const DB = createFakeD1();
    const response = await worker.fetch(
      await req('/api/production/reset/2025-12-01', { method: 'POST' }),
      { DB, SESSION_SECRET: TEST_SESSION_SECRET },
      executionCtx
    );
    expect(response.status).toBe(200);
    const batched = DB.calls.filter((call) => call.mode === 'batch');
    const sql = batched.map((call) => call.sql).join('\n');
    expect(sql).not.toMatch(/operator_comment\s*=/i);
    expect(sql).toContain('DELETE FROM comments_store WHERE production_date = ?');
    expect(sql).toContain('DELETE FROM downtime_justifications WHERE production_date = ?');
  });

  test('le rollback refuse operator_comment (colonne supprimee) avec 400', async () => {
    const DB = createFakeD1();
    const D2 = createFakeD1();
    const response = await worker.fetch(
      await req('/api/history/audit/rollback', {
        method: 'POST',
        body: {
          production_date: '2025-12-01',
          hour: '05h-06h',
          team_number: 1,
          field: 'operator_comment',
          restore_value: 'x',
        },
      }),
      { DB, D2, SESSION_SECRET: TEST_SESSION_SECRET },
      executionCtx
    );
    expect(response.status).toBe(400);
    expect(DB.calls.length + D2.calls.length).toBe(0);
  });

  test('cleanup-double-zero filtre via comments_store au lieu de production_data.operator_comment', async () => {
    const DB = createFakeD1({ firstResults: [{ count: 1 }, { count: 0 }] });
    const response = await worker.fetch(
      await req('/api/emergency/cleanup-double-zero', {
        method: 'POST',
        body: { date: '2025-12-01', confirm: true },
      }),
      { DB, SESSION_SECRET: TEST_SESSION_SECRET },
      executionCtx
    );
    expect(response.status).toBe(200);
    const sql = DB.calls.map((call) => call.sql).join('\n');
    expect(sql).toContain('comments_store');
    expect(sql).not.toMatch(/production_data\.operator_comment/i);
    expect(sql).not.toMatch(/WHERE\s+operator_comment/i);
  });
});

describe('Routes legacy D1 derriere flag (C1)', () => {
  test.each([
    ['/api/init/comments-table', 'POST'],
    ['/api/migration/comments', 'POST'],
    ['/api/migration/status', 'GET'],
    ['/api/migration/old-table', 'DELETE'],
    ['/api/emergency/recover-data', 'POST'],
    ['/api/db-init', 'POST'],
    ['/api/db-migrate', 'POST'],
  ])('%s renvoie 410 par defaut pour un admin', async (path, method) => {
    const DB = createFakeD1();
    const response = await worker.fetch(
      await req(path, { method, body: method === 'POST' ? {} : undefined }),
      { DB, SESSION_SECRET: TEST_SESSION_SECRET },
      executionCtx
    );
    expect(response.status).toBe(410);
    expect(DB.calls.length).toBe(0);
  });

  test('le flag ENABLE_LEGACY_D1_ROUTES=true reactive la route legacy (admin)', async () => {
    const DB = createFakeD1({ firstResults: [{ count: 0 }] });
    const response = await worker.fetch(
      await req('/api/migration/status'),
      { DB, SESSION_SECRET: TEST_SESSION_SECRET, ENABLE_LEGACY_D1_ROUTES: 'true' },
      executionCtx
    );
    // La requête legacy s'exécute à nouveau (elle échouerait sur une D1 migrée sans l'ancienne table).
    expect(response.status).not.toBe(410);
    expect(DB.calls.length).toBeGreaterThan(0);
  });
});

describe('Borne de limit sur GET /api/production/all (C4)', () => {
  test.each(['-1', '0', '1001', 'abc', '10.5', ''])('limit=%j est refuse avec 400 sans requete SQL', async (value) => {
    const DB = createFakeD1({ allResults: [{ results: [] }] });
    const response = await worker.fetch(
      await req(`/api/production/all?limit=${encodeURIComponent(value)}`, { role: 'operator' }),
      { DB, SESSION_SECRET: TEST_SESSION_SECRET },
      executionCtx
    );
    expect(response.status).toBe(400);
    expect(DB.calls.length).toBe(0);
  });

  test.each(['1', '100', '1000'])('limit=%s est accepte et borne le SQL', async (value) => {
    const DB = createFakeD1({ allResults: [{ results: [] }] });
    const response = await worker.fetch(
      await req(`/api/production/all?limit=${value}`, { role: 'operator' }),
      { DB, SESSION_SECRET: TEST_SESSION_SECRET },
      executionCtx
    );
    expect(response.status).toBe(200);
    const sql = DB.calls.map((call) => call.sql).join('\n');
    expect(sql).toContain(`LIMIT ${value}`);
  });

  test('sans parametre limit, la valeur par defaut 100 est appliquee', async () => {
    const DB = createFakeD1({ allResults: [{ results: [] }] });
    const response = await worker.fetch(
      await req('/api/production/all', { role: 'operator' }),
      { DB, SESSION_SECRET: TEST_SESSION_SECRET },
      executionCtx
    );
    expect(response.status).toBe(200);
    expect(DB.calls.map((call) => call.sql).join('\n')).toContain('LIMIT 100');
  });
});
