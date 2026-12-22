/**
 * @jest-environment node
 *
 * Tests de non-regression - rate limiting /api/* (audit B5).
 */
const { loadTsModule } = require('../helpers/ts-loader.cjs');
const { createFakeD1 } = require('../helpers/fake-d1.cjs');

const worker = loadTsModule('src/index.tsx').default;
const { DEFAULT_RATE_LIMIT_MAX_REQUESTS, DEFAULT_RATE_LIMIT_WINDOW_SECONDS } = loadTsModule('src/middleware/rateLimit.ts');
const executionCtx = { waitUntil() {}, passThroughOnException() {} };

function health(ip) {
  return new Request('http://localhost/api/health', { headers: { 'CF-Connecting-IP': ip } });
}

describe('Rate limiting /api/* (B5)', () => {
  test('documente les valeurs par defaut (300 requetes / 60 s)', () => {
    expect(DEFAULT_RATE_LIMIT_MAX_REQUESTS).toBe(300);
    expect(DEFAULT_RATE_LIMIT_WINDOW_SECONDS).toBe(60);
  });

  test('renvoie 429 avec Retry-After au-dela de la limite pour une meme IP', async () => {
    const env = {
      DB: createFakeD1({ firstResults: Array.from({ length: 5 }, () => ({ name: 'production_data' })) }),
      RATE_LIMIT_MAX_REQUESTS: '3',
      RATE_LIMIT_WINDOW_SECONDS: '60',
    };
    const ip = '203.0.113.10';

    for (let i = 0; i < 3; i++) {
      const ok = await worker.fetch(health(ip), env, executionCtx);
      expect(ok.status).toBe(200);
    }

    const limited = await worker.fetch(health(ip), env, executionCtx);
    expect(limited.status).toBe(429);
    expect(Number(limited.headers.get('retry-after'))).toBeGreaterThanOrEqual(1);
    const body = await limited.json();
    expect(body.success).toBe(false);
    expect(typeof body.error).toBe('string');
    expect(body.error).not.toMatch(/SQLITE|stack|Error:/);

    // Une autre IP n'est pas penalisee.
    const other = await worker.fetch(health('203.0.113.11'), env, executionCtx);
    expect(other.status).toBe(200);
  });
});
