/**
 * @jest-environment node
 *
 * Tests de non-regression - fuite d'erreurs et routes de debug (audit B3).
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

describe('Fuite d erreurs (B3)', () => {
  test('une erreur D1 renvoie un message generique et journalise le detail uniquement cote serveur', async () => {
    const spy = jest.spyOn(process.stderr, 'write').mockImplementation(() => true);
    const DB = createFakeD1({
      onAll() {
        throw new Error('SQLITE_ERROR: no such table production_data [detail interne sensible]');
      },
    });

    const response = await worker.fetch(
      new Request('http://localhost/api/production-fusion/2025-12-01', {
        headers: { cookie: await cookie('operator') },
      }),
      { DB, SESSION_SECRET: TEST_SESSION_SECRET },
      executionCtx
    );
    const body = await response.json();

    expect(response.status).toBe(500);
    expect(body).toEqual({ success: false, error: 'Erreur interne du serveur' });
    const serialized = JSON.stringify(body);
    expect(serialized).not.toContain('SQLITE');
    expect(serialized).not.toContain('detail interne');
    expect(serialized).not.toContain('production_data');

    const logged = spy.mock.calls.map((args) => String(args[0])).join('');
    expect(logged).toContain('[ERREUR SERVEUR]');
    expect(logged).toContain('detail interne sensible');
    spy.mockRestore();
  });
});

describe('Routes de debug et sauvegarde protegees (B3)', () => {
  test.each([
    ['/api/backups', 'GET'],
    ['/api/debug/justifications/2025-12-01', 'GET'],
    ['/api/diagnostic/databases', 'GET'],
    ['/backups', 'GET'],
    ['/test-gauges', 'GET'],
    ['/diagnostic-databases', 'GET'],
  ])('%s refuse un operator (403) et un anonyme (401)', async (path, method) => {
    const operator = await worker.fetch(
      new Request(`http://localhost${path}`, { method, headers: { cookie: await cookie('operator') } }),
      { SESSION_SECRET: TEST_SESSION_SECRET },
      executionCtx
    );
    expect(operator.status).toBe(403);

    const anonymous = await worker.fetch(new Request(`http://localhost${path}`, { method }), {}, executionCtx);
    expect(anonymous.status).toBe(401);
  });

  test('un admin peut consulter /api/backups', async () => {
    const response = await worker.fetch(
      new Request('http://localhost/api/backups', { headers: { cookie: await cookie('admin') } }),
      { SESSION_SECRET: TEST_SESSION_SECRET },
      executionCtx
    );
    expect(response.status).toBe(200);
  });

  test('/api/diagnostic/version n appelle plus localhost et exige SELF_URL', async () => {
    const fetchSpy = jest.spyOn(global, 'fetch');
    const response = await worker.fetch(
      new Request('http://localhost/api/diagnostic/version', { headers: { cookie: await cookie('admin') } }),
      { SESSION_SECRET: TEST_SESSION_SECRET },
      executionCtx
    );
    expect(response.status).toBe(503);
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });
});
