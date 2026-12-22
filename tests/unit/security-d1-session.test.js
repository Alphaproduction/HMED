/**
 * @jest-environment node
 *
 * Regression V1 : le middleware de session D1 est type sans cast any
 * (D1Database.withSession / D1DatabaseSession.getBookmark) et continue
 * de fonctionner avec ou sans support des sessions D1.
 */
const { loadTsModule } = require('../helpers/ts-loader.cjs');
const { createFakeD1 } = require('../helpers/fake-d1.cjs');

const worker = loadTsModule('src/index.tsx').default;
const executionCtx = { waitUntil() {}, passThroughOnException() {} };

function request(bookmark) {
  return new Request('http://localhost/api/health', {
    headers: bookmark ? { 'x-d1-bookmark': bookmark } : {},
  });
}

describe('Middleware session D1 (V1)', () => {
  test('avec withSession : transmet le bookmark entrant et retourne le bookmark de session', async () => {
    const db = createFakeD1({ firstResults: [{ name: 'production_data' }] });
    const requestedBookmarks = [];
    db.withSession = (bookmark) => {
      requestedBookmarks.push(bookmark);
      return {
        prepare: (sql) => db.prepare(sql),
        batch: (statements) => db.batch(statements),
        getBookmark: () => 'bookmark-apres-requete',
      };
    };

    const response = await worker.fetch(request('bookmark-entrant'), { DB: db }, executionCtx);

    expect(response.status).toBe(200);
    expect(requestedBookmarks).toEqual(['bookmark-entrant']);
    expect(response.headers.get('x-d1-bookmark')).toBe('bookmark-apres-requete');
  });

  test('sans withSession : utilise DB directement et ne renvoie pas de bookmark', async () => {
    const db = createFakeD1({ firstResults: [{ name: 'production_data' }] });
    const response = await worker.fetch(request('bookmark-entrant'), { DB: db }, executionCtx);

    expect(response.status).toBe(200);
    expect(response.headers.get('x-d1-bookmark')).toBeNull();
  });
});
