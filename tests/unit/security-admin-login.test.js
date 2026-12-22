/**
 * @jest-environment node
 *
 * Connexion administrateur native H-MED :
 * session HMAC existante + ADMIN_PASSWORD_HASH PBKDF2-SHA256 sale.
 * Aucun appel reseau reel ; le Worker est execute avec des bindings de test.
 */
const fs = require('node:fs');
const path = require('node:path');
const { loadTsModule } = require('../helpers/ts-loader.cjs');
const { createFakeD1 } = require('../helpers/fake-d1.cjs');

const worker = loadTsModule('src/index.tsx').default;
const auth = loadTsModule('src/middleware/auth.ts');
const executionCtx = { waitUntil() {}, passThroughOnException() {} };

const TEST_PASSWORD = 'Correct-Horse-Battery-Staple-Test-Only-2026!';
const TEST_SESSION_SECRET = 'test-session-secret-only';
const ORIGIN = 'http://localhost';
let PASSWORD_HASH;
let ipCounter = 0;

beforeAll(async () => {
  PASSWORD_HASH = await auth.createAdminPasswordHash(TEST_PASSWORD, { iterations: 10000 });
});

function nextIp() {
  ipCounter += 1;
  return `198.51.100.${ipCounter}`;
}

function loginRequest(password, { origin = ORIGIN, ip = nextIp(), rawBody, headers = {}, method = 'POST' } = {}) {
  const requestHeaders = {
    'content-type': 'application/json',
    'cf-connecting-ip': ip,
    ...(origin === null ? {} : { origin }),
    ...headers,
  };
  return new Request(`${ORIGIN}/api/auth/login`, {
    method,
    headers: requestHeaders,
    ...(method === 'GET' ? {} : { body: rawBody !== undefined ? rawBody : JSON.stringify({ password }) }),
  });
}

function loginEnv(overrides = {}) {
  return {
    SESSION_SECRET: TEST_SESSION_SECRET,
    ADMIN_PASSWORD_HASH: PASSWORD_HASH,
    ...overrides,
  };
}

function cookieFrom(response) {
  const setCookie = response.headers.get('set-cookie') || '';
  return setCookie.split(';')[0];
}

describe('Connexion admin native - POST /api/auth/login', () => {
  test('accepte le mot de passe admin, emet une session admin et donne acces a /api/auth/me', async () => {
    const ip = nextIp();
    const response = await worker.fetch(loginRequest(TEST_PASSWORD, { ip }), loginEnv(), executionCtx);
    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body).toMatchObject({ success: true, user: { sub: 'admin', role: 'admin', via: 'session' } });

    const setCookie = response.headers.get('set-cookie') || '';
    expect(setCookie).toContain(`${auth.SESSION_COOKIE_NAME}=`);
    expect(setCookie).toMatch(/HttpOnly/i);
    expect(setCookie).toMatch(/Secure/i);
    expect(setCookie).toMatch(/SameSite=Lax/i);
    expect(setCookie).toMatch(/Max-Age=28800/i);
    expect(setCookie).toMatch(/Path=\//i);

    const me = await worker.fetch(
      new Request(`${ORIGIN}/api/auth/me`, { headers: { cookie: cookieFrom(response) } }),
      loginEnv(),
      executionCtx
    );
    expect(me.status).toBe(200);
    const meBody = await me.json();
    expect(meBody.authenticated).toBe(true);
    expect(meBody.user).toMatchObject({ sub: 'admin', role: 'admin', via: 'session' });
  });

  test('la session admin ouvre une route destructive alors qu elle reste fermee sans session', async () => {
    const ip = nextIp();
    const anonymous = await worker.fetch(
      new Request(`${ORIGIN}/api/production/reset/2025-12-01`, { method: 'POST' }),
      { ...loginEnv(), DB: createFakeD1() },
      executionCtx
    );
    expect(anonymous.status).toBe(401);

    const login = await worker.fetch(loginRequest(TEST_PASSWORD, { ip }), loginEnv(), executionCtx);
    expect(login.status).toBe(200);
    const admin = await worker.fetch(
      new Request(`${ORIGIN}/api/production/reset/2025-12-01`, {
        method: 'POST',
        headers: { cookie: cookieFrom(login) },
      }),
      { ...loginEnv(), DB: createFakeD1() },
      executionCtx
    );
    expect(admin.status).toBe(200);
  });

  test('refuse un mauvais mot de passe avec un message generique et sans cookie', async () => {
    const response = await worker.fetch(loginRequest('mauvais-mot-de-passe', { ip: nextIp() }), loginEnv(), executionCtx);
    expect(response.status).toBe(401);
    const body = await response.json();
    expect(body).toEqual({ success: false, error: 'Échec de la connexion' });
    expect(JSON.stringify(body)).not.toContain('PBKDF2');
    expect(JSON.stringify(body)).not.toContain('ADMIN_PASSWORD_HASH');
    expect(response.headers.get('set-cookie')).toBeNull();
  });

  test('refuse une origine absente ou differente (403) avant de verifier le mot de passe', async () => {
    const missing = await worker.fetch(loginRequest(TEST_PASSWORD, { origin: null, ip: nextIp() }), loginEnv(), executionCtx);
    expect(missing.status).toBe(403);
    expect(await missing.json()).toEqual({ success: false, error: 'Requête refusée' });
    expect(missing.headers.get('set-cookie')).toBeNull();

    const foreign = await worker.fetch(
      loginRequest(TEST_PASSWORD, { origin: 'https://attaquant.example', ip: nextIp() }),
      loginEnv(),
      executionCtx
    );
    expect(foreign.status).toBe(403);
    expect(foreign.headers.get('set-cookie')).toBeNull();
  });

  test('refuse un corps invalide ou un mot de passe manquant avec un message generique', async () => {
    const invalidJson = await worker.fetch(loginRequest(null, { rawBody: '{not-json', ip: nextIp() }), loginEnv(), executionCtx);
    expect(invalidJson.status).toBe(400);
    expect(await invalidJson.json()).toEqual({ success: false, error: 'Requête invalide' });

    const missing = await worker.fetch(loginRequest('', { ip: nextIp() }), loginEnv(), executionCtx);
    expect(missing.status).toBe(400);
    expect(await missing.json()).toEqual({ success: false, error: 'Requête invalide' });
  });

  test('refuse la connexion si ADMIN_PASSWORD_HASH est absent ou malforme (503 generique)', async () => {
    const absent = await worker.fetch(loginRequest(TEST_PASSWORD, { ip: nextIp() }), loginEnv({ ADMIN_PASSWORD_HASH: undefined }), executionCtx);
    expect(absent.status).toBe(503);
    expect(await absent.json()).toEqual({ success: false, error: 'Connexion indisponible' });

    const malformed = await worker.fetch(loginRequest(TEST_PASSWORD, { ip: nextIp() }), loginEnv({ ADMIN_PASSWORD_HASH: 'not-a-valid-hash' }), executionCtx);
    expect(malformed.status).toBe(503);
    expect(malformed.headers.get('set-cookie')).toBeNull();
  });

  test('la deconnexion efface le cookie et /api/auth/me redevient 401 sans session', async () => {
    const login = await worker.fetch(loginRequest(TEST_PASSWORD, { ip: nextIp() }), loginEnv(), executionCtx);
    const cookie = cookieFrom(login);
    const logout = await worker.fetch(
      new Request(`${ORIGIN}/api/auth/logout`, { method: 'POST', headers: { cookie } }),
      loginEnv(),
      executionCtx
    );
    expect(logout.status).toBe(200);
    const setCookie = logout.headers.get('set-cookie') || '';
    expect(setCookie).toContain(`${auth.SESSION_COOKIE_NAME}=`);
    expect(setCookie).toMatch(/Max-Age=0/i);
    expect(setCookie).toMatch(/HttpOnly/i);
    expect(setCookie).toMatch(/Secure/i);
    expect(setCookie).toMatch(/SameSite=Lax/i);

    const me = await worker.fetch(new Request(`${ORIGIN}/api/auth/me`), loginEnv(), executionCtx);
    expect(me.status).toBe(401);
    expect((await me.json()).authenticated).toBe(false);
  });

  test('limite les tentatives par IP (429 + Retry-After) et bloque le brute force', async () => {
    const ip = nextIp();
    const limitedEnv = loginEnv({
      LOGIN_RATE_LIMIT_MAX_ATTEMPTS: '3',
      LOGIN_RATE_LIMIT_WINDOW_SECONDS: '60',
    });

    for (let attempt = 0; attempt < 3; attempt += 1) {
      const response = await worker.fetch(loginRequest('mauvais', { ip }), limitedEnv, executionCtx);
      expect(response.status).toBe(401);
    }

    const blocked = await worker.fetch(loginRequest(TEST_PASSWORD, { ip }), limitedEnv, executionCtx);
    expect(blocked.status).toBe(429);
    expect(Number(blocked.headers.get('retry-after'))).toBeGreaterThan(0);
    expect(blocked.headers.get('set-cookie')).toBeNull();
    expect(await blocked.json()).toEqual({ success: false, error: 'Trop de tentatives, réessayez plus tard' });

    const otherIp = nextIp();
    const allowed = await worker.fetch(loginRequest(TEST_PASSWORD, { ip: otherIp }), limitedEnv, executionCtx);
    expect(allowed.status).toBe(200);
  });
});

describe('Derivation PBKDF2-SHA256 du mot de passe admin', () => {
  test('produit un hash sale au format attendu et verifie le bon mot de passe', async () => {
    const first = await auth.createAdminPasswordHash(TEST_PASSWORD, { iterations: 10000 });
    const second = await auth.createAdminPasswordHash(TEST_PASSWORD, { iterations: 10000 });
    expect(first).toMatch(/^pbkdf2-sha256\$10000\$[A-Za-z0-9_-]+\$[A-Za-z0-9_-]+$/);
    expect(first).not.toBe(second);
    await expect(auth.verifyAdminPassword(TEST_PASSWORD, first)).resolves.toBe(true);
    await expect(auth.verifyAdminPassword('mauvais', first)).resolves.toBe(false);
  });

  test('refuse un hash malforme, un algorithme inconnu ou des iterations hors bornes', async () => {
    await expect(auth.verifyAdminPassword(TEST_PASSWORD, '')).resolves.toBe(false);
    await expect(auth.verifyAdminPassword(TEST_PASSWORD, 'pbkdf2-sha256$999999999$c2FsdHNhbHRzYWx0c2FsdA$aGFzaA')).resolves.toBe(false);
    await expect(auth.verifyAdminPassword(TEST_PASSWORD, 'md5$10000$c2FsdHNhbHRzYWx0c2FsdA$aGFzaA')).resolves.toBe(false);
    await expect(auth.verifyAdminPassword(TEST_PASSWORD, 'pbkdf2-sha256$bad$c2FsdHNhbHRzYWx0c2FsdA$aGFzaA')).resolves.toBe(false);
  });
});

describe('Page de connexion et client sans stockage', () => {
  test('login.html contient le champ, le bouton, le fetch async et aucun stockage client', () => {
    const html = fs.readFileSync(path.resolve(__dirname, '..', '..', 'public', 'static', 'login.html'), 'utf8');
    expect(html).toContain('Mot de passe administrateur');
    expect(html).toContain('Se connecter');
    expect(html).toContain("fetch('/api/auth/login'");
    expect(html).not.toMatch(/localStorage|sessionStorage/);
    expect(html).not.toContain('Authentification gérée par le serveur');
  });

  test('auth-check.js ne stocke aucun retour de navigation cote client', () => {
    const js = fs.readFileSync(path.resolve(__dirname, '..', '..', 'public', 'static', 'auth-check.js'), 'utf8');
    expect(js).not.toMatch(/localStorage|sessionStorage/);
  });
});
