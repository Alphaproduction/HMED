/**
 * @jest-environment node
 *
 * Tests de non-regression - CORS allowlist et en-tetes de securite (audit B1/B2).
 */
const fs = require('node:fs');
const path = require('node:path');
const { loadTsModule, ROOT } = require('../helpers/ts-loader.cjs');
const { createFakeD1 } = require('../helpers/fake-d1.cjs');

const worker = loadTsModule('src/index.tsx').default;
const { parseAllowedOrigins, CSP_POLICY } = loadTsModule('src/middleware/security.ts');
const executionCtx = { waitUntil() {}, passThroughOnException() {} };

function healthRequest(headers = {}, method = 'GET') {
  return new Request('http://localhost/api/health', { method, headers });
}

describe('En-tetes de securite (B2)', () => {
  test('les reponses du worker portent CSP, anti-framing, nosniff, referrer, HSTS et Permissions-Policy', async () => {
    const DB = createFakeD1({ firstResults: [{ name: 'production_data' }] });
    const response = await worker.fetch(healthRequest(), { DB }, executionCtx);
    expect(response.status).toBe(200);

    const csp = response.headers.get('content-security-policy') || '';
    expect(csp).toContain("default-src 'self'");
    expect(csp).toContain("object-src 'none'");
    expect(csp).toContain("frame-ancestors 'none'");
    expect(csp).not.toMatch(/script-src[^;]*https?:\/\//);
    expect(csp).not.toContain('*');

    expect(response.headers.get('x-frame-options')).toBe('DENY');
    expect(response.headers.get('x-content-type-options')).toBe('nosniff');
    expect(response.headers.get('referrer-policy')).toBe('strict-origin-when-cross-origin');
    expect(response.headers.get('strict-transport-security')).toContain('max-age=31536000');
    const permissions = response.headers.get('permissions-policy') || '';
    expect(permissions).toContain('camera=()');
    expect(permissions).toContain('microphone=()');
    expect(permissions).toContain('geolocation=()');
  });

  test('les reponses 401 portent aussi les en-tetes de securite', async () => {
    const DB = createFakeD1();
    const response = await worker.fetch(new Request('http://localhost/api/production-fusion/2025-12-01'), { DB }, executionCtx);
    expect(response.status).toBe(401);
    expect(response.headers.get('x-frame-options')).toBe('DENY');
    expect(response.headers.get('x-content-type-options')).toBe('nosniff');
  });
});

describe('CORS allowlist (B1)', () => {
  test('parseAllowedOrigins nettoie espaces et slashs terminaux', () => {
    expect(parseAllowedOrigins(' https://a.example.com/ , https://b.example.com ,, ')).toEqual([
      'https://a.example.com',
      'https://b.example.com',
    ]);
    expect(parseAllowedOrigins(undefined)).toEqual([]);
  });

  test('refuse une origine inconnue sans renvoyer Access-Control-Allow-Origin', async () => {
    const DB = createFakeD1({ firstResults: [{ name: 'production_data' }] });
    const response = await worker.fetch(
      healthRequest({ Origin: 'https://evil.example' }),
      { DB, ALLOWED_ORIGINS: 'https://app.example.com' },
      executionCtx
    );
    expect(response.headers.get('access-control-allow-origin')).toBeNull();
    expect(response.headers.get('access-control-allow-origin')).not.toBe('*');
  });

  test('autorise uniquement les origines configurees dans ALLOWED_ORIGINS', async () => {
    const DB = createFakeD1({ firstResults: [{ name: 'production_data' }] });
    const env = { DB, ALLOWED_ORIGINS: 'https://app.example.com, https://admin.example.com/' };

    const allowed = await worker.fetch(healthRequest({ Origin: 'https://admin.example.com' }), env, executionCtx);
    expect(allowed.headers.get('access-control-allow-origin')).toBe('https://admin.example.com');
    expect(allowed.headers.get('access-control-allow-credentials')).toBe('true');

    const refused = await worker.fetch(healthRequest({ Origin: 'https://other.example.com' }), env, executionCtx);
    expect(refused.headers.get('access-control-allow-origin')).toBeNull();
  });

  test('sans ALLOWED_ORIGINS, seules les requetes de meme origine sont autorisees', async () => {
    const DB = createFakeD1({ firstResults: [{ name: 'production_data' }] });
    const sameOrigin = await worker.fetch(healthRequest({ Origin: 'http://localhost' }), { DB }, executionCtx);
    expect(sameOrigin.headers.get('access-control-allow-origin')).toBe('http://localhost');

    const crossOrigin = await worker.fetch(healthRequest({ Origin: 'https://evil.example' }), { DB }, executionCtx);
    expect(crossOrigin.headers.get('access-control-allow-origin')).toBeNull();
  });

  test('le preflight OPTIONS pour une origine non autorisee ne renvoie pas d allow-origin', async () => {
    const response = await worker.fetch(
      new Request('http://localhost/api/health', {
        method: 'OPTIONS',
        headers: {
          Origin: 'https://evil.example',
          'Access-Control-Request-Method': 'POST',
        },
      }),
      { ALLOWED_ORIGINS: 'https://app.example.com' },
      executionCtx
    );
    expect(response.headers.get('access-control-allow-origin')).toBeNull();
  });
});

describe('Vendorisation des actifs frontend (B2)', () => {
  test('les bibliotheques vendorisees existent et la CSP ne contient aucune source script externe', () => {
    const vendor = path.join(ROOT, 'public', 'static', 'vendor');
    for (const relative of [
      'chart.umd.min.js',
      'html2pdf.bundle.min.js',
      'fontawesome/css/all.min.css',
      'fontawesome/webfonts/fa-solid-900.woff2',
    ]) {
      expect(fs.existsSync(path.join(vendor, relative))).toBe(true);
    }
    expect(CSP_POLICY).toContain("script-src 'self'");
    expect(CSP_POLICY).not.toContain('cdn.jsdelivr.net');
    expect(CSP_POLICY).not.toContain('cdnjs.cloudflare.com');
    expect(CSP_POLICY).not.toContain('cdn.tailwindcss.com');
  });
});
