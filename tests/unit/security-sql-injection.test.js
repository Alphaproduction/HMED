/**
 * @jest-environment node
 *
 * Tests de non-regression - injections SQL (audit CRIT-4 et CRIT-5).
 * Les tests chargent le vrai worker Hono (src/index.tsx) et espionnent
 * les requetes SQL preparees via un faux binding D1.
 */
const { loadTsModule } = require('../helpers/ts-loader.cjs');
const { createFakeD1 } = require('../helpers/fake-d1.cjs');

const worker = loadTsModule('src/index.tsx').default;
const { createSessionToken, SESSION_COOKIE_NAME } = loadTsModule('src/middleware/auth.ts');
const executionCtx = { waitUntil() {}, passThroughOnException() {} };

// Valeur de test uniquement (jamais un secret de production).
const TEST_SESSION_SECRET = 'test-session-secret-only';
async function adminCookie() {
  const token = await createSessionToken({ sub: 'test-admin', role: 'admin' }, TEST_SESSION_SECRET);
  return `${SESSION_COOKIE_NAME}=${token}`;
}

const SQL_PAYLOADS = ["x' OR '1'='1", "2025-01-01'; DROP TABLE production_data; --"];

describe('Securite SQL - cleanup-double-zero (CRIT-4)', () => {
  test.each(SQL_PAYLOADS)(
    'la date %j est liee par placeholder et jamais concatenee dans le SQL',
    async (payload) => {
      const DB = createFakeD1({
        firstResults: [{ count: 1 }, { count: 0 }],
      });
      const request = new Request('http://localhost/api/emergency/cleanup-double-zero', {
        method: 'POST',
        headers: { 'content-type': 'application/json', cookie: await adminCookie() },
        body: JSON.stringify({ date: payload, confirm: true }),
      });

      const response = await worker.fetch(request, { DB, SESSION_SECRET: TEST_SESSION_SECRET }, executionCtx);

      expect(response.status).toBe(200);
      const dateQueries = DB.calls.filter((call) => /production_date/.test(call.sql));
      // 3 requetes attendues (count, update quantity_produced, update quantity_compliant)
      expect(dateQueries.length).toBeGreaterThanOrEqual(3);

      for (const call of dateQueries) {
        expect(call.sql).not.toContain(payload);
        expect(call.sql).not.toMatch(/production_date\s*=\s*'/i);
        expect(call.sql).not.toMatch(/DROP\s+TABLE/i);
        expect(call.bindings).toContain(payload);
      }
    }
  );
});

describe('Securite SQL - audit/rollback (CRIT-5)', () => {
  const ROLLBACK_PAYLOADS = ["x' OR '1'='1", 'quantity_produced; DROP TABLE audit_trail; --'];

  test.each(ROLLBACK_PAYLOADS)(
    'le champ %j est rejete avec HTTP 400 avant toute requete SQL',
    async (payload) => {
      const DB = createFakeD1();
      const D2 = createFakeD1();
      const request = new Request('http://localhost/api/history/audit/rollback', {
        method: 'POST',
        headers: { 'content-type': 'application/json', cookie: await adminCookie() },
        body: JSON.stringify({
          production_date: '2025-12-01',
          hour: '05h-06h',
          team_number: 1,
          field: payload,
          restore_value: 1,
          operator_name: 'test',
          reason: 'test injection',
        }),
      });

      const response = await worker.fetch(request, { DB, D2, SESSION_SECRET: TEST_SESSION_SECRET }, executionCtx);
      const body = await response.json();

      expect(response.status).toBe(400);
      expect(body.success).toBe(false);
      expect(typeof body.error).toBe('string');
      expect(JSON.stringify(body)).not.toContain(payload);

      const allSql = [...DB.calls, ...D2.calls].map((call) => call.sql).join('\n');
      expect(allSql).not.toContain(payload);
      expect(allSql).not.toMatch(/DROP\s+TABLE/i);
      expect(DB.calls.length + D2.calls.length).toBe(0);
    }
  );
});
