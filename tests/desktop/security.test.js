/**
 * @jest-environment node
 *
 * Sécurité desktop H-MED — tests exécutables sans Electron installé.
 * Couvre : jeton local 256 bits, garde Host/Origin/CORS, serveur loopback,
 * fichiers statiques, secrets DPAPI injectés et invariants de main.cjs.
 */
'use strict';

const fs = require('node:fs');
const http = require('node:http');
const os = require('node:os');
const path = require('node:path');
const { EventEmitter } = require('node:events');

const {
  LOCAL_TOKEN_HEADER,
  TOKEN_BYTES,
  DEFAULT_TOKEN_TTL_MS,
  generateLocalToken,
  constantTimeTokenEqual,
  createLocalGuard,
} = require('../../desktop/security/local-guard.cjs');
const { startLocalServer } = require('../../desktop/engine/local-server.cjs');
const {
  SecretsError,
  generateSessionSecret,
  validateAdminPasswordHash,
  ensureLocalSecrets,
} = require('../../desktop/security/secrets.cjs');
const {
  buildWebPreferences,
  isAllowedAppUrl,
  attachNavigationGuards,
  attachPermissionHandlers,
  withLocalTokenHeader,
  resolveRuntimeConfig,
  initializeLocalSecrets,
} = require('../../desktop/main.cjs');

const REPO_ROOT = path.resolve(__dirname, '..', '..');

function rawRequest({ port, path: reqPath = '/', method = 'GET', headers = {}, body = null }) {
  return new Promise((resolve, reject) => {
    const req = http.request(
      {
        host: '127.0.0.1',
        port,
        path: reqPath,
        method,
        headers: { connection: 'close', ...headers },
        agent: false,
      },
      (res) => {
        const chunks = [];
        res.on('data', (chunk) => chunks.push(chunk));
        res.on('end', () => resolve({
          status: res.statusCode,
          headers: res.headers,
          body: Buffer.concat(chunks).toString('utf8'),
        }));
      }
    );
    req.on('error', reject);
    if (body) req.write(body);
    req.end();
  });
}

function makeTempStaticDir() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hmed-static-'));
  fs.mkdirSync(path.join(dir, 'static'), { recursive: true });
  fs.writeFileSync(path.join(dir, 'index.html'), '<!doctype html><title>H-MED</title>', 'utf8');
  fs.writeFileSync(path.join(dir, 'static', 'app.js'), 'window.__hmed_js_ok = true;', 'utf8');
  return dir;
}

/** Faux chiffrement réversible pour tester l’interface injectée (pas de crypto réelle). */
function createFakeSafeStorage({ available = true, key = 0x5a } = {}) {
  const xor = (buf) => Buffer.from(buf.map((byte) => byte ^ key));
  return {
    isAvailable: () => available,
    encryptString: (plain) => {
      if (typeof plain !== 'string') throw new Error('plain must be string');
      return xor(Buffer.from(plain, 'utf8'));
    },
    decryptString: (ciphertext) => {
      if (!Buffer.isBuffer(ciphertext)) throw new Error('ciphertext must be Buffer');
      return xor(ciphertext).toString('utf8');
    },
  };
}

function validAdminHash(iterations = 100000) {
  return [
    'pbkdf2-sha256',
    String(iterations),
    Buffer.alloc(16, 0x11).toString('base64url'),
    Buffer.alloc(32, 0x22).toString('base64url'),
  ].join('$');
}

describe('local-guard — jeton 256 bits et garde HTTP locale', () => {
  const TOKEN = generateLocalToken();
  const PORT = 45678;
  const ORIGIN = `http://127.0.0.1:${PORT}`;

  function req(overrides = {}) {
    return {
      method: 'GET',
      url: '/api/health',
      ...overrides,
      headers: {
        host: `127.0.0.1:${PORT}`,
        [LOCAL_TOKEN_HEADER]: TOKEN,
        ...(overrides.headers || {}),
      },
    };
  }

  test('génère un jeton base64url de exactement 32 octets, distinct à chaque lancement', () => {
    const a = generateLocalToken();
    const b = generateLocalToken();
    expect(TOKEN_BYTES).toBe(32);
    expect(Buffer.from(a, 'base64url')).toHaveLength(32);
    expect(a).not.toBe(b);
    expect(a).toMatch(/^[A-Za-z0-9_-]{43}$/);
  });

  test('refuse un jeton de configuration absent ou de mauvaise taille', () => {
    expect(() => createLocalGuard()).toThrow();
    expect(() => createLocalGuard({ token: 'trop-court' })).toThrow();
    expect(() => createLocalGuard({ token: Buffer.alloc(31, 1).toString('base64url') })).toThrow();
    expect(() => createLocalGuard({ token: Buffer.alloc(33, 1).toString('base64url') })).toThrow();
  });

  test('comparaison à temps constant : vraie seulement pour le jeton exact', () => {
    expect(constantTimeTokenEqual(TOKEN, TOKEN)).toBe(true);
    expect(constantTimeTokenEqual(generateLocalToken(), TOKEN)).toBe(false);
    expect(constantTimeTokenEqual('', TOKEN)).toBe(false);
    expect(constantTimeTokenEqual('%%%', TOKEN)).toBe(false);
  });

  test('accepte une requête valide même sans Origin (client natif de confiance)', () => {
    const guard = createLocalGuard({ token: TOKEN, now: () => 1000 });
    expect(guard.verify(req(), { port: PORT })).toEqual({ ok: true });
  });

  test('refuse jeton absent, malformé, faux ou de mauvaise longueur en 401', () => {
    const guard = createLocalGuard({ token: TOKEN, now: () => 1000 });
    const missing = guard.verify(req({ headers: { [LOCAL_TOKEN_HEADER]: undefined } }), { port: PORT });
    expect(missing).toMatchObject({ ok: false, status: 401, code: 'TOKEN_MISSING' });
    const wrong = guard.verify(req({ headers: { [LOCAL_TOKEN_HEADER]: generateLocalToken() } }), { port: PORT });
    expect(wrong).toMatchObject({ ok: false, status: 401, code: 'TOKEN_INVALID' });
    const short = guard.verify(req({ headers: { [LOCAL_TOKEN_HEADER]: 'abc' } }), { port: PORT });
    expect(short).toMatchObject({ ok: false, status: 401, code: 'TOKEN_INVALID' });
    const long = guard.verify(
      req({ headers: { [LOCAL_TOKEN_HEADER]: Buffer.alloc(48, 7).toString('base64url') } }),
      { port: PORT }
    );
    expect(long).toMatchObject({ ok: false, status: 401, code: 'TOKEN_INVALID' });
  });

  test('refuse un jeton expiré en 401 et accepte avant expiration', () => {
    let now = 1000;
    const guard = createLocalGuard({ token: TOKEN, ttlMs: 500, now: () => now });
    expect(guard.verify(req(), { port: PORT })).toEqual({ ok: true });
    now = 1500;
    expect(guard.verify(req(), { port: PORT })).toMatchObject({ ok: false, status: 401, code: 'TOKEN_EXPIRED' });
    // Un mauvais jeton reste « invalide » avant de révéler l'expiration.
    expect(guard.verify(req({ headers: { [LOCAL_TOKEN_HEADER]: generateLocalToken() } }), { port: PORT }))
      .toMatchObject({ ok: false, status: 401, code: 'TOKEN_INVALID' });
  });

  test('refuse tout jeton passé hors en-tête dédié (query string, cookie, autre en-tête)', () => {
    const guard = createLocalGuard({ token: TOKEN });
    expect(guard.verify(req({ url: `/api/health?token=${TOKEN}`, headers: { [LOCAL_TOKEN_HEADER]: undefined } }), { port: PORT }))
      .toMatchObject({ ok: false, status: 401, code: 'TOKEN_MISSING' });
    expect(guard.verify(req({ headers: { [LOCAL_TOKEN_HEADER]: undefined, cookie: `hmed_local=${TOKEN}` } }), { port: PORT }))
      .toMatchObject({ ok: false, status: 401, code: 'TOKEN_MISSING' });
    expect(guard.verify(req({ headers: { [LOCAL_TOKEN_HEADER]: undefined, authorization: `Bearer ${TOKEN}` } }), { port: PORT }))
      .toMatchObject({ ok: false, status: 401, code: 'TOKEN_MISSING' });
  });

  test('refuse Host non exact : localhost, autre port, hôte étranger ou dupliqué', () => {
    const guard = createLocalGuard({ token: TOKEN });
    for (const host of [
      `localhost:${PORT}`,
      '127.0.0.1:45679',
      '127.0.0.1',
      'evil.example:45678',
      `127.0.0.1:${PORT}.evil.example`,
      `[::1]:${PORT}`,
      `127.0.0.1:${PORT}, evil.example`,
    ]) {
      expect(guard.verify(req({ headers: { host } }), { port: PORT }))
        .toMatchObject({ ok: false, status: 403, code: 'BAD_HOST' });
    }
    expect(guard.verify(req({ headers: { host: [`127.0.0.1:${PORT}`, 'evil.example'] } }), { port: PORT }))
      .toMatchObject({ ok: false, status: 403, code: 'BAD_HOST' });
  });

  test('refuse Origin étranger, null, same-site et toute préflight CORS', () => {
    const guard = createLocalGuard({ token: TOKEN });
    for (const origin of ['https://evil.example', 'null', `http://localhost:${PORT}`, 'file://', 'http://127.0.0.1:45679']) {
      expect(guard.verify(req({ headers: { origin } }), { port: PORT }))
        .toMatchObject({ ok: false, status: 403, code: 'BAD_ORIGIN' });
    }
    for (const site of ['cross-site', 'same-site']) {
      expect(guard.verify(req({ headers: { 'sec-fetch-site': site } }), { port: PORT }))
        .toMatchObject({ ok: false, status: 403, code: 'CROSS_SITE' });
    }
    expect(guard.verify(req({ headers: { origin: ORIGIN, 'sec-fetch-site': 'same-origin' } }), { port: PORT }))
      .toEqual({ ok: true });
    expect(guard.verify(req({ method: 'OPTIONS', headers: { origin: ORIGIN } }), { port: PORT }))
      .toMatchObject({ ok: false, status: 403, code: 'CORS_PREFLIGHT' });
    expect(guard.verify(req({ headers: { 'access-control-request-method': 'POST' } }), { port: PORT }))
      .toMatchObject({ ok: false, status: 403, code: 'CORS_PREFLIGHT' });
  });

  test('TTL par défaut fini et positif', () => {
    expect(DEFAULT_TOKEN_TTL_MS).toBeGreaterThan(0);
    const guard = createLocalGuard({ token: TOKEN, now: () => 1000 });
    expect(guard.expiresAt).toBe(1000 + DEFAULT_TOKEN_TTL_MS);
  });
});

describe('local-server — loopback, Hono injecté, statiques et traversée', () => {
  const TOKEN = generateLocalToken();
  let statics = [];
  let servers = [];

  afterEach(async () => {
    for (const s of servers) await s.close();
    servers = [];
    for (const dir of statics) fs.rmSync(dir, { recursive: true, force: true });
    statics = [];
  });

  async function launch(options = {}) {
    const ctrl = await startLocalServer({
      token: TOKEN,
      logger: { error: jest.fn(), warn: jest.fn() },
      ...options,
    });
    servers.push(ctrl);
    return ctrl;
  }

  test('refuse de démarrer sans jeton 256 bits valide', async () => {
    await expect(startLocalServer({ token: 'abc' })).rejects.toMatchObject({ code: 'INVALID_LOCAL_TOKEN' });
    await expect(startLocalServer({})).rejects.toMatchObject({ code: 'INVALID_LOCAL_TOKEN' });
  });

  test('écoute uniquement sur 127.0.0.1 avec un port éphémère', async () => {
    const ctrl = await launch();
    expect(ctrl.port).toBeGreaterThan(0);
    expect(ctrl.origin).toBe(`http://127.0.0.1:${ctrl.port}`);
    const addr = ctrl.server.address();
    expect(addr.address).toBe('127.0.0.1');
    expect(addr.family).toBe('IPv4');
  });

  test('sans jeton ou avec mauvais jeton : 401, aucune invocation de l’application, aucun en-tête CORS', async () => {
    const fetchSpy = jest.fn(async () => new Response('ok'));
    const ctrl = await launch({ appFactory: () => ({ fetch: fetchSpy }) });
    const noToken = await rawRequest({ port: ctrl.port, path: '/api/production/2026-01-01' });
    expect(noToken.status).toBe(401);
    expect(noToken.headers['access-control-allow-origin']).toBeUndefined();
    expect(noToken.headers['access-control-allow-credentials']).toBeUndefined();
    expect(noToken.body).not.toContain(TOKEN);
    expect(fetchSpy).not.toHaveBeenCalled();

    const badToken = await rawRequest({
      port: ctrl.port,
      path: '/api/production/2026-01-01',
      headers: { [LOCAL_TOKEN_HEADER]: generateLocalToken() },
    });
    expect(badToken.status).toBe(401);
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  test('jeton expiré en cours de vie : 401', async () => {
    let now = 5000;
    const ctrl = await launch({ ttlMs: 1000, now: () => now });
    const before = await rawRequest({ port: ctrl.port, path: '/__hmed/local/health', headers: { [LOCAL_TOKEN_HEADER]: TOKEN } });
    expect(before.status).toBe(200);
    now = 6000;
    const after = await rawRequest({ port: ctrl.port, path: '/__hmed/local/health', headers: { [LOCAL_TOKEN_HEADER]: TOKEN } });
    expect(after.status).toBe(401);
    expect(after.body).toContain('Unauthorized');
  });

  test('Host ou Origin invalides et préflight CORS : 403 sans en-tête CORS et sans appeler l’application', async () => {
    const fetchSpy = jest.fn(async () => new Response('ok'));
    const ctrl = await launch({ appFactory: () => ({ fetch: fetchSpy }) });
    const badHost = await rawRequest({
      port: ctrl.port,
      path: '/api/health',
      headers: { host: `localhost:${ctrl.port}`, [LOCAL_TOKEN_HEADER]: TOKEN },
    });
    expect(badHost.status).toBe(403);
    expect(badHost.headers['access-control-allow-origin']).toBeUndefined();

    const badOrigin = await rawRequest({
      port: ctrl.port,
      path: '/api/health',
      headers: { origin: 'https://evil.example', [LOCAL_TOKEN_HEADER]: TOKEN },
    });
    expect(badOrigin.status).toBe(403);
    expect(badOrigin.headers['access-control-allow-origin']).toBeUndefined();

    const preflight = await rawRequest({
      port: ctrl.port,
      path: '/api/health',
      method: 'OPTIONS',
      headers: {
        origin: ctrl.origin,
        'access-control-request-method': 'POST',
        [LOCAL_TOKEN_HEADER]: TOKEN,
      },
    });
    expect(preflight.status).toBe(403);
    expect(preflight.headers['access-control-allow-origin']).toBeUndefined();
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  test('injecte une application Hono via factory, transmet la requête, retire le jeton et les en-têtes CORS', async () => {
    const seen = [];
    const factory = jest.fn(({ env }) => ({
      fetch: async (request) => {
        seen.push({
          url: request.url,
          method: request.method,
          env,
          tokenHeader: request.headers.get(LOCAL_TOKEN_HEADER),
          body: request.method === 'POST' ? await request.text() : null,
        });
        return new Response(JSON.stringify({ success: true, route: new URL(request.url).pathname }), {
          status: 201,
          headers: {
            'content-type': 'application/json',
            'set-cookie': 'hmed_session=abc; HttpOnly; SameSite=Lax',
            'access-control-allow-origin': '*',
            [LOCAL_TOKEN_HEADER]: 'do-not-echo',
          },
        });
      },
    }));
    const ctrl = await launch({ appFactory: factory, env: { SAMPLE: 'bindings' } });
    const res = await rawRequest({
      port: ctrl.port,
      path: '/api/production/batch',
      method: 'POST',
      headers: {
        origin: ctrl.origin,
        'content-type': 'application/json',
        [LOCAL_TOKEN_HEADER]: TOKEN,
      },
      body: JSON.stringify({ changes: [] }),
    });
    expect(factory).toHaveBeenCalledWith(expect.objectContaining({ env: { SAMPLE: 'bindings' } }));
    expect(res.status).toBe(201);
    expect(JSON.parse(res.body)).toEqual({ success: true, route: '/api/production/batch' });
    expect(seen).toHaveLength(1);
    expect(seen[0].tokenHeader).toBeNull();
    expect(seen[0].body).toBe(JSON.stringify({ changes: [] }));
    expect(seen[0].env).toEqual({ SAMPLE: 'bindings' });
    expect(res.headers['access-control-allow-origin']).toBeUndefined();
    expect(res.headers[LOCAL_TOKEN_HEADER]).toBeUndefined();
    expect(res.headers['set-cookie']).toEqual(['hmed_session=abc; HttpOnly; SameSite=Lax']);
  });

  test('sert les fichiers statiques avec MIME et nosniff, et l’endpoint santé local avec jeton', async () => {
    const dir = makeTempStaticDir();
    statics.push(dir);
    const ctrl = await launch({ staticDir: dir });
    const html = await rawRequest({ port: ctrl.port, path: '/index.html', headers: { [LOCAL_TOKEN_HEADER]: TOKEN } });
    expect(html.status).toBe(200);
    expect(html.headers['content-type']).toContain('text/html');
    expect(html.headers['x-content-type-options']).toBe('nosniff');
    expect(html.headers['access-control-allow-origin']).toBeUndefined();
    expect(html.body).toContain('H-MED');

    const js = await rawRequest({ port: ctrl.port, path: '/static/app.js', headers: { [LOCAL_TOKEN_HEADER]: TOKEN } });
    expect(js.status).toBe(200);
    expect(js.headers['content-type']).toContain('javascript');
    expect(js.body).toBe('window.__hmed_js_ok = true;');

    const head = await rawRequest({ port: ctrl.port, path: '/index.html', method: 'HEAD', headers: { [LOCAL_TOKEN_HEADER]: TOKEN } });
    expect(head.status).toBe(200);
    expect(head.body).toBe('');

    const health = await rawRequest({ port: ctrl.port, path: '/__hmed/local/health', headers: { [LOCAL_TOKEN_HEADER]: TOKEN } });
    expect(health.status).toBe(200);
    expect(JSON.parse(health.body)).toEqual({ ok: true, mode: 'desktop' });
  });

  test('bloque toute traversée de chemin, y compris encodée, double, backslash et lecteur Windows', async () => {
    const dir = makeTempStaticDir();
    statics.push(dir);
    const ctrl = await launch({ staticDir: dir });
    const traversals = [
      '/../package.json',
      '/static/../../package.json',
      '/%2e%2e/package.json',
      '/static/%2e%2e/%2e%2e/package.json',
      '/..%2fpackage.json',
      '/static/..%5c..%5cpackage.json',
      '/..\\package.json',
      '/static/%252e%252e/%252e%252e/package.json',
      '/C:%5cWindows%5cwin.ini',
      '/index.html%00.js',
      '/.env',
      '/static/.hidden/app.js',
    ];
    for (const attack of traversals) {
      const res = await rawRequest({ port: ctrl.port, path: attack, headers: { [LOCAL_TOKEN_HEADER]: TOKEN } });
      expect([400, 403, 404]).toContain(res.status);
      expect(res.status).not.toBe(200);
      expect(res.body).not.toContain('"dependencies"');
      expect(res.body).not.toContain('root:x');
    }
    const explicit = await rawRequest({ port: ctrl.port, path: '/static/../../package.json', headers: { [LOCAL_TOKEN_HEADER]: TOKEN } });
    expect(explicit.status).toBe(400);
  });

  test('un fichier statique inexistant retombe sur Hono, ou 404 sans application', async () => {
    const dir = makeTempStaticDir();
    statics.push(dir);
    const ctrlApp = await launch({
      staticDir: dir,
      appFactory: () => ({ fetch: async (request) => new Response(`hono:${new URL(request.url).pathname}`, { status: 200 }) }),
    });
    const fallback = await rawRequest({ port: ctrlApp.port, path: '/', headers: { [LOCAL_TOKEN_HEADER]: TOKEN } });
    expect(fallback.status).toBe(200);
    expect(fallback.body).toBe('hono:/');

    const ctrlNoApp = await launch({ staticDir: dir });
    const missing = await rawRequest({ port: ctrlNoApp.port, path: '/inconnu.html', headers: { [LOCAL_TOKEN_HEADER]: TOKEN } });
    expect(missing.status).toBe(404);
    const apiNoApp = await rawRequest({ port: ctrlNoApp.port, path: '/api/health', headers: { [LOCAL_TOKEN_HEADER]: TOKEN } });
    expect(apiNoApp.status).toBe(503);
  });

  test('une exception de l’application produit un 500 générique sans pile ni jeton', async () => {
    const logger = { error: jest.fn(), warn: jest.fn() };
    const ctrl = await launch({
      logger,
      appFactory: () => ({
        fetch: async () => { throw new Error(`boom ${TOKEN} secret-stack-detail`); },
      }),
    });
    const res = await rawRequest({ port: ctrl.port, path: '/api/health', headers: { [LOCAL_TOKEN_HEADER]: TOKEN } });
    expect(res.status).toBe(500);
    expect(JSON.parse(res.body)).toEqual({ success: false, error: 'Erreur interne' });
    expect(res.body).not.toContain(TOKEN);
    expect(res.body).not.toContain('secret-stack-detail');
    expect(JSON.stringify(logger.error.mock.calls)).not.toContain(TOKEN);
    expect(JSON.stringify(logger.error.mock.calls)).not.toContain('secret-stack-detail');
  });

  test('refuse un corps au-delà de la limite (413) avant d’appeler l’application', async () => {
    const fetchSpy = jest.fn(async () => new Response('ok'));
    const ctrl = await launch({ appFactory: () => ({ fetch: fetchSpy }), maxBodyBytes: 64 });
    const res = await rawRequest({
      port: ctrl.port,
      path: '/api/echo',
      method: 'POST',
      headers: { 'content-type': 'application/json', [LOCAL_TOKEN_HEADER]: TOKEN },
      body: JSON.stringify({ data: 'x'.repeat(200) }),
    });
    expect(res.status).toBe(413);
    expect(fetchSpy).not.toHaveBeenCalled();
  });
});

describe('secrets — premier lancement, DPAPI injecté, aucun secret en clair', () => {
  let dirs = [];
  afterEach(() => {
    for (const dir of dirs) fs.rmSync(dir, { recursive: true, force: true });
    dirs = [];
  });
  function tempSecretsPath() {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hmed-secrets-'));
    dirs.push(dir);
    return path.join(dir, 'secrets.enc');
  }

  test('generateSessionSecret : 256 bits, base64url, valeurs distinctes', () => {
    const a = generateSessionSecret();
    const b = generateSessionSecret();
    expect(Buffer.from(a, 'base64url')).toHaveLength(32);
    expect(a).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(a).not.toBe(b);
  });

  test('validateAdminPasswordHash accepte le format PBKDF2-SHA256 attendu et rejette le reste', () => {
    expect(validateAdminPasswordHash(validAdminHash())).toBe(true);
    expect(validateAdminPasswordHash(validAdminHash(600000))).toBe(true);
    expect(validateAdminPasswordHash(validAdminHash(9999))).toBe(false);
    expect(validateAdminPasswordHash(validAdminHash(600001))).toBe(false);
    expect(validateAdminPasswordHash('admin')).toBe(false);
    expect(validateAdminPasswordHash(null)).toBe(false);
    expect(validateAdminPasswordHash(`pbkdf2-sha256$100000$${Buffer.alloc(32, 1).toString('base64url')}`)).toBe(false);
  });

  test('refuse si safeStorage est indisponible, sans appeler le callback ni créer de fichier', async () => {
    const filePath = tempSecretsPath();
    const createAdminHash = jest.fn(async () => validAdminHash());
    await expect(ensureLocalSecrets({
      filePath,
      safeStorage: createFakeSafeStorage({ available: false }),
      createAdminHash,
    })).rejects.toMatchObject({ code: 'SAFE_STORAGE_UNAVAILABLE', name: 'SecretsError' });
    expect(createAdminHash).not.toHaveBeenCalled();
    expect(fs.existsSync(filePath)).toBe(false);
  });

  test('premier lancement : génère SESSION_SECRET, délègue le hash admin, chiffre et ne stocke aucun clair', async () => {
    const filePath = tempSecretsPath();
    const adminHash = validAdminHash();
    const createAdminHash = jest.fn(async () => adminHash);
    const safeStorage = createFakeSafeStorage();
    const secrets = await ensureLocalSecrets({
      filePath,
      safeStorage,
      createAdminHash,
      now: () => Date.UTC(2026, 0, 2, 3, 4, 5),
    });
    expect(createAdminHash).toHaveBeenCalledTimes(1);
    expect(secrets.created).toBe(true);
    expect(secrets.sessionSecret).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(secrets.adminPasswordHash).toBe(adminHash);
    expect(secrets.createdAt).toBe('2026-01-02T03:04:05.000Z');

    const onDisk = fs.readFileSync(filePath, 'utf8');
    const envelope = JSON.parse(onDisk);
    expect(envelope).toMatchObject({ version: 1, protection: 'safeStorage' });
    expect(typeof envelope.ciphertext).toBe('string');
    expect(onDisk).not.toContain(secrets.sessionSecret);
    expect(onDisk).not.toContain(adminHash);
    expect(onDisk).not.toContain('sessionSecret');
    expect(onDisk).not.toContain('password');
  });

  test('relance : recharge le fichier chiffré sans redemander de hash admin', async () => {
    const filePath = tempSecretsPath();
    const adminHash = validAdminHash();
    const safeStorage = createFakeSafeStorage();
    const first = await ensureLocalSecrets({ filePath, safeStorage, createAdminHash: async () => adminHash });
    const createAdminHash = jest.fn(async () => { throw new Error('ne doit pas être appelé'); });
    const second = await ensureLocalSecrets({ filePath, safeStorage, createAdminHash });
    expect(second.created).toBe(false);
    expect(second.sessionSecret).toBe(first.sessionSecret);
    expect(second.adminPasswordHash).toBe(adminHash);
    expect(second.createdAt).toBe(first.createdAt);
    expect(createAdminHash).not.toHaveBeenCalled();
  });

  test('callback en échec ou hash admin invalide : aucun fichier partiel ni secret écrit', async () => {
    const filePathA = tempSecretsPath();
    await expect(ensureLocalSecrets({
      filePath: filePathA,
      safeStorage: createFakeSafeStorage(),
      createAdminHash: async () => { throw new Error('mot-de-passe-ne-doit-pas-fuiter'); },
    })).rejects.toMatchObject({ code: 'ADMIN_HASH_GENERATION_FAILED' });
    expect(fs.existsSync(filePathA)).toBe(false);

    const filePathB = tempSecretsPath();
    await expect(ensureLocalSecrets({
      filePath: filePathB,
      safeStorage: createFakeSafeStorage(),
      createAdminHash: async () => 'hash-trop-faible',
    })).rejects.toMatchObject({ code: 'INVALID_ADMIN_HASH' });
    expect(fs.existsSync(filePathB)).toBe(false);

    const filePathC = tempSecretsPath();
    await expect(ensureLocalSecrets({ filePath: filePathC, safeStorage: createFakeSafeStorage() }))
      .rejects.toMatchObject({ code: 'ADMIN_PROVISIONING_REQUIRED' });
    expect(fs.existsSync(filePathC)).toBe(false);
  });

  test('fichier corrompu ou illisible : échec fermé, pas de régénération silencieuse', async () => {
    const filePath = tempSecretsPath();
    const adminHash = validAdminHash();
    await ensureLocalSecrets({ filePath, safeStorage: createFakeSafeStorage(), createAdminHash: async () => adminHash });
    const before = fs.readFileSync(filePath, 'utf8');
    const wrongKeyStorage = createFakeSafeStorage({ key: 0x33 });
    const createAdminHash = jest.fn(async () => adminHash);
    await expect(ensureLocalSecrets({ filePath, safeStorage: wrongKeyStorage, createAdminHash }))
      .rejects.toMatchObject({ code: 'SECRETS_CORRUPT' });
    expect(fs.readFileSync(filePath, 'utf8')).toBe(before);
    expect(createAdminHash).not.toHaveBeenCalled();

    fs.writeFileSync(filePath, '{"version":1,"protection":"safeStorage","ciphertext":"!!!"}', 'utf8');
    const afterCorruptEnvelope = fs.readFileSync(filePath, 'utf8');
    await expect(ensureLocalSecrets({ filePath, safeStorage: createFakeSafeStorage(), createAdminHash }))
      .rejects.toBeInstanceOf(SecretsError);
    expect(fs.readFileSync(filePath, 'utf8')).toBe(afterCorruptEnvelope);
  });
});

describe('main.cjs — invariants de sécurité testables sans Electron', () => {
  const ORIGIN = 'http://127.0.0.1:41234';
  const PRELOAD = path.join(REPO_ROOT, 'desktop', 'preload.cjs');

  test('webPreferences : isolation, sandbox, pas de Node, webSecurity conservée', () => {
    const prefs = buildWebPreferences(PRELOAD, { isPackaged: false });
    expect(prefs).toMatchObject({
      preload: PRELOAD,
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true,
      allowRunningInsecureContent: false,
      webviewTag: false,
      nodeIntegrationInWorker: false,
      nodeIntegrationInSubFrames: false,
      experimentalFeatures: false,
    });
    expect(buildWebPreferences(PRELOAD, { isPackaged: true }).devTools).toBe(false);
  });

  test('seule l’origine loopback exacte est navigable ; tout le reste est refusé', () => {
    expect(isAllowedAppUrl('http://127.0.0.1:41234/', ORIGIN)).toBe(true);
    expect(isAllowedAppUrl('http://127.0.0.1:41234/static/app.js?x=1', ORIGIN)).toBe(true);
    for (const url of [
      'https://example.com/',
      'http://127.0.0.1:41235/',
      'http://localhost:41234/',
      'file:///C:/Windows/win.ini',
      'javascript:alert(1)',
      'data:text/html,<script>alert(1)</script>',
      'http://127.0.0.1:41234@evil.example/',
      'http://evil.example/?u=http://127.0.0.1:41234/',
    ]) {
      expect(isAllowedAppUrl(url, ORIGIN)).toBe(false);
    }
  });

  test('garde de navigation : bloque externes, redirections, frames, webviews et popups', () => {
    const contents = new EventEmitter();
    let openHandler = null;
    contents.setWindowOpenHandler = jest.fn((handler) => { openHandler = handler; });
    attachNavigationGuards(contents, { allowedOrigin: ORIGIN });

    const makeEvent = () => ({ prevented: false, preventDefault() { this.prevented = true; } });
    const localEvent = makeEvent();
    contents.emit('will-navigate', localEvent, `${ORIGIN}/dashboard`);
    expect(localEvent.prevented).toBe(false);

    for (const eventName of ['will-navigate', 'will-redirect', 'will-frame-navigate']) {
      const event = makeEvent();
      contents.emit(eventName, event, 'https://evil.example/phish');
      expect(event.prevented).toBe(true);
      const fileEvent = makeEvent();
      contents.emit(eventName, fileEvent, 'file:///C:/secret.txt');
      expect(fileEvent.prevented).toBe(true);
    }
    const webviewEvent = makeEvent();
    contents.emit('will-attach-webview', webviewEvent);
    expect(webviewEvent.prevented).toBe(true);

    expect(openHandler).toEqual(expect.any(Function));
    expect(openHandler({ url: 'https://example.com' })).toEqual({ action: 'deny' });
    expect(openHandler({ url: `${ORIGIN}/popup` })).toEqual({ action: 'deny' });
  });

  test('toutes les permissions de session sont refusées', () => {
    const ses = {
      setPermissionRequestHandler: jest.fn(),
      setPermissionCheckHandler: jest.fn(),
    };
    attachPermissionHandlers(ses);
    const callback = jest.fn();
    ses.setPermissionRequestHandler.mock.calls[0][0]({}, 'media', callback);
    expect(callback).toHaveBeenCalledWith(false);
    callback.mockClear();
    ses.setPermissionRequestHandler.mock.calls[0][0]({}, 'geolocation', callback);
    expect(callback).toHaveBeenCalledWith(false);
    expect(ses.setPermissionCheckHandler.mock.calls[0][0]({}, 'notifications', ORIGIN)).toBe(false);
  });

  test('injection du jeton : remplace toute variante fournie par le renderer sans muter l’objet d’origine', () => {
    const token = generateLocalToken();
    const original = { Accept: 'application/json', 'X-Hmed-Local-Token': 'faux', 'x-hmed-local-token': 'faux2' };
    const result = withLocalTokenHeader(original, token);
    expect(result[LOCAL_TOKEN_HEADER]).toBe(token);
    expect(Object.keys(result).filter((k) => k.toLowerCase() === LOCAL_TOKEN_HEADER)).toHaveLength(1);
    expect(original['X-Hmed-Local-Token']).toBe('faux');
    expect(result.Accept).toBe('application/json');
  });

  test('configuration runtime : réseau désactivé par défaut, activable seulement explicitement', () => {
    const app = { getAppPath: () => REPO_ROOT, isPackaged: false };
    const defaults = resolveRuntimeConfig(app, {});
    expect(defaults.networkEnabled).toBe(false);
    expect(defaults.appModulePath === null || fs.existsSync(defaults.appModulePath)).toBe(true);
    expect(defaults.staticDir === null || fs.existsSync(defaults.staticDir)).toBe(true);
    const explicit = resolveRuntimeConfig(app, { HMED_DESKTOP_NETWORK: '1' });
    expect(explicit.networkEnabled).toBe(true);
    for (const value of ['0', 'true', 'yes', '']) {
      expect(resolveRuntimeConfig(app, { HMED_DESKTOP_NETWORK: value }).networkEnabled).toBe(false);
    }
  });

  test('initialisation des secrets dans main : refus si safeStorage indisponible, sinon provisionne une fois', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hmed-main-secrets-'));
    try {
      const secretsPath = path.join(dir, 'secrets.enc');
      const unavailable = createFakeSafeStorage({ available: false });
      await expect(initializeLocalSecrets({ safeStorage: unavailable, secretsPath, createAdminHash: undefined }))
        .rejects.toMatchObject({ code: 'SAFE_STORAGE_UNAVAILABLE' });
      const available = createFakeSafeStorage();
      const adminHash = validAdminHash();
      const noProvisioning = await initializeLocalSecrets({ safeStorage: available, secretsPath, createAdminHash: undefined });
      expect(noProvisioning).toEqual({ provisioned: false, secrets: null });
      const provisioned = await initializeLocalSecrets({
        safeStorage: available,
        secretsPath,
        createAdminHash: async () => adminHash,
      });
      expect(provisioned.provisioned).toBe(true);
      expect(provisioned.secrets.adminPasswordHash).toBe(adminHash);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  test('le code source de main.cjs contient les garde-fous structurants et aucun jeton en argv/env', () => {
    const src = fs.readFileSync(path.join(REPO_ROOT, 'desktop', 'main.cjs'), 'utf8');
    expect(src).toContain('requestSingleInstanceLock');
    expect(src).toContain('utilityProcess.fork');
    expect(src).toContain('randomBytes(32)');
    const guardSrc = fs.readFileSync(path.join(REPO_ROOT, 'desktop', 'security', 'local-guard.cjs'), 'utf8');
    expect(guardSrc).toContain('timingSafeEqual');
    expect(guardSrc).toContain('randomBytes(TOKEN_BYTES)');
    expect(src).not.toMatch(/args\s*:\s*\[[^\]]*token/i);
    expect(src).not.toMatch(/env\s*:\s*\{[^}]*TOKEN\s*:/i);
    expect(src).not.toMatch(/additionalArguments\s*:[^\n]*token/i);
    expect(src).not.toMatch(/console\.(log|info|warn|error)\([^\n]*(localToken|token)\b/);
  });
});
