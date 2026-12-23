/**
 * @jest-environment node
 *
 * R4/R5 — assistant premier lancement, provisioning PBKDF2 réel, persistance
 * chiffrée, redémarrage, et planificateur de sync local D1→D2 sur vrai SQLite.
 * Exécutable sans Electron installé.
 */
'use strict';

const crypto = require('node:crypto');
const fs = require('node:fs');
const http = require('node:http');
const os = require('node:os');
const path = require('node:path');
const { EventEmitter } = require('node:events');

const main = require('../../desktop/main.cjs');
const {
  SetupFlowError,
  ADMIN_PASSWORD_MIN_LENGTH,
  validateAdminSetupPassword,
  assertSafeStorageAvailable,
  provisionLocalSecrets,
  loadExistingLocalSecrets,
  createSetupProvisioner,
  publicSetupError,
} = require('../../desktop/security/setup-flow.cjs');
const {
  DEFAULT_SYNC_HOUR,
  DEFAULT_SYNC_FALLBACK_INTERVAL_MS,
  parseSyncConfig,
  createSyncSchedulerBridge,
} = require('../../desktop/engine/sync-scheduler-bridge.cjs');
const { LOCAL_TOKEN_HEADER, generateLocalToken } = require('../../desktop/security/local-guard.cjs');
const { validateAdminPasswordHash } = require('../../desktop/security/secrets.cjs');
const { startLocalServer } = require('../../desktop/engine/local-server.cjs');
const { openLocalDatabases } = require('../../desktop/storage/databases.cjs');
const {
  applyProductionMigrations,
  applyHistoryMigrations,
} = require('../../desktop/storage/migrations.cjs');

const REPO_ROOT = path.resolve(__dirname, '..', '..');
const BUNDLE_PATH = path.join(REPO_ROOT, 'desktop-build', 'hono-app.cjs');
const ADMIN_PASSWORD = 'MotDePasseAdmin-2026!';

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

function rawRequest({ port, path: reqPath = '/', method = 'GET', headers = {}, body = null }) {
  return new Promise((resolve, reject) => {
    const req = http.request({
      host: '127.0.0.1',
      port,
      path: reqPath,
      method,
      headers: { connection: 'close', ...headers },
      agent: false,
    }, (res) => {
      const chunks = [];
      res.on('data', (chunk) => chunks.push(chunk));
      res.on('end', () => resolve({
        status: res.statusCode,
        headers: res.headers,
        body: Buffer.concat(chunks).toString('utf8'),
      }));
    });
    req.on('error', reject);
    if (body !== null) req.write(body);
    req.end();
  });
}

function apiRequest(ctrl, token, pathname, options = {}) {
  const headers = { [LOCAL_TOKEN_HEADER]: token, ...(options.headers || {}) };
  if (options.cookie) headers.cookie = options.cookie;
  if (options.origin) headers.origin = options.origin;
  let body = null;
  if (options.body !== undefined) {
    body = JSON.stringify(options.body);
    headers['content-type'] = 'application/json';
  }
  return rawRequest({ port: ctrl.port, path: pathname, method: options.method || 'GET', headers, body });
}

function yesterdayUtc() {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  return d.toISOString().split('T')[0];
}

function makeEnv(secrets, dbs, cronSecret) {
  return {
    DB: dbs.DB,
    D2: dbs.D2,
    SESSION_SECRET: secrets.sessionSecret,
    ADMIN_PASSWORD_HASH: secrets.adminPasswordHash,
    CRON_SECRET: cronSecret,
    LOCAL_MODE: 'true',
  };
}

describe('R4 — bundle Hono, loadProvisioningModule et provisioning PBKDF2 réel', () => {
  test('charge le vrai bundle desktop-build/hono-app.cjs et expose app.fetch + provisionAdminHash', () => {
    const provisioning = main.loadProvisioningModule(BUNDLE_PATH);
    expect(provisioning.app).toEqual(expect.objectContaining({ fetch: expect.any(Function) }));
    expect(typeof provisioning.provisionAdminHash).toBe('function');
    expect(main.loadProvisioningCallback(BUNDLE_PATH)).toBe(provisioning.provisionAdminHash);
  });

  test('loadProvisioningModule échoue proprement si bundle absent ou sans callback', () => {
    expect(() => main.loadProvisioningModule('')).toThrow(expect.objectContaining({ code: 'APP_MODULE_LOAD_FAILED' }));
    expect(() => main.loadProvisioningModule(path.join(REPO_ROOT, 'desktop-build', 'absent.cjs')))
      .toThrow(expect.objectContaining({ code: 'APP_MODULE_LOAD_FAILED' }));
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hmed-module-'));
    try {
      const fakePath = path.join(dir, 'fake.cjs');
      fs.writeFileSync(fakePath, 'module.exports = { default: { fetch: async () => new Response("ok") } };', 'utf8');
      const loaded = main.loadProvisioningModule(fakePath);
      expect(loaded.provisionAdminHash).toBeNull();
      expect(typeof loaded.app.fetch).toBe('function');
      expect(main.loadProvisioningCallback(fakePath)).toBeUndefined();
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  test('le callback réel du bundle applique la politique et calcule un hash PBKDF2-SHA256 salé valide', async () => {
    const { provisionAdminHash } = main.loadProvisioningModule(BUNDLE_PATH);
    await expect(provisionAdminHash('court')).rejects.toMatchObject({ message: 'ADMIN_PASSWORD_TOO_SHORT' });
    const hash = await provisionAdminHash(ADMIN_PASSWORD);
    expect(validateAdminPasswordHash(hash)).toBe(true);
    expect(hash).toMatch(/^pbkdf2-sha256\$100000\$[A-Za-z0-9_-]{22}\$[A-Za-z0-9_-]{43}$/);
    expect(hash).not.toContain(ADMIN_PASSWORD);
    const second = await provisionAdminHash(ADMIN_PASSWORD);
    expect(second).not.toBe(hash);
  });
});

describe('R4 — setup-flow : politique, safeStorage, persistance chiffrée', () => {
  let dirs = [];
  afterEach(() => {
    for (const dir of dirs) fs.rmSync(dir, { recursive: true, force: true });
    dirs = [];
  });
  function tempSecrets() {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hmed-setup-'));
    dirs.push(dir);
    return path.join(dir, 'secrets.enc');
  }
  const validHash = [
    'pbkdf2-sha256',
    '100000',
    Buffer.alloc(16, 0x11).toString('base64url'),
    Buffer.alloc(32, 0x22).toString('base64url'),
  ].join('$');

  test('politique de mot de passe : minimum 12, confirmation exacte, bornes et types', () => {
    expect(ADMIN_PASSWORD_MIN_LENGTH).toBe(12);
    expect(validateAdminSetupPassword('123456789012', '123456789012')).toBe(true);
    expect(() => validateAdminSetupPassword('12345678901', '12345678901'))
      .toThrow(expect.objectContaining({ code: 'SETUP_PASSWORD_TOO_SHORT' }));
    expect(() => validateAdminSetupPassword('123456789012', '123456789013'))
      .toThrow(expect.objectContaining({ code: 'SETUP_PASSWORD_MISMATCH' }));
    expect(() => validateAdminSetupPassword('x'.repeat(1025), 'x'.repeat(1025)))
      .toThrow(expect.objectContaining({ code: 'SETUP_PASSWORD_TOO_LONG' }));
    for (const bad of [null, undefined, 123456789012, '', '           ']) {
      expect(() => validateAdminSetupPassword(bad, bad)).toThrow(SetupFlowError);
    }
  });

  test('safeStorage indisponible : erreur fermée avant callback, aucun fichier ni mot de passe en clair', async () => {
    const secretsPath = tempSecrets();
    const provisionAdminHash = jest.fn(async () => validHash);
    await expect(provisionLocalSecrets({
      password: ADMIN_PASSWORD,
      confirmation: ADMIN_PASSWORD,
      secretsPath,
      safeStorage: createFakeSafeStorage({ available: false }),
      provisionAdminHash,
    })).rejects.toMatchObject({ code: 'SAFE_STORAGE_UNAVAILABLE' });
    expect(provisionAdminHash).not.toHaveBeenCalled();
    expect(fs.existsSync(secretsPath)).toBe(false);
    expect(() => assertSafeStorageAvailable(null)).toThrow(expect.objectContaining({ code: 'SAFE_STORAGE_UNAVAILABLE' }));
  });

  test('provisionnement : fichier chiffré sans clair, relecture/redémarrage, refus de double provisionnement', async () => {
    const secretsPath = tempSecrets();
    const safeStorage = createFakeSafeStorage();
    const provisionAdminHash = jest.fn(async () => validHash);
    const secrets = await provisionLocalSecrets({
      password: ADMIN_PASSWORD,
      confirmation: ADMIN_PASSWORD,
      secretsPath,
      safeStorage,
      provisionAdminHash,
      now: () => Date.UTC(2026, 0, 2, 3, 4, 5),
    });
    expect(provisionAdminHash).toHaveBeenCalledTimes(1);
    expect(provisionAdminHash).toHaveBeenCalledWith(ADMIN_PASSWORD);
    expect(secrets.created).toBe(true);
    expect(Buffer.from(secrets.sessionSecret, 'base64url')).toHaveLength(32);
    expect(secrets.adminPasswordHash).toBe(validHash);
    const disk = fs.readFileSync(secretsPath, 'utf8');
    for (const forbidden of [ADMIN_PASSWORD, validHash, secrets.sessionSecret, 'sessionSecret', 'password']) {
      expect(disk).not.toContain(forbidden);
    }
    const reloaded = await loadExistingLocalSecrets({ secretsPath, safeStorage });
    expect(reloaded.created).toBe(false);
    expect(reloaded.sessionSecret).toBe(secrets.sessionSecret);
    expect(reloaded.adminPasswordHash).toBe(validHash);

    await expect(provisionLocalSecrets({
      password: ADMIN_PASSWORD,
      confirmation: ADMIN_PASSWORD,
      secretsPath,
      safeStorage,
      provisionAdminHash,
    })).rejects.toMatchObject({ code: 'SETUP_ALREADY_PROVISIONED' });
    expect(provisionAdminHash).toHaveBeenCalledTimes(1);

    await expect(loadExistingLocalSecrets({ secretsPath, safeStorage: createFakeSafeStorage({ key: 0x33 }) }))
      .rejects.toMatchObject({ code: 'SECRETS_CORRUPT' });
    await expect(loadExistingLocalSecrets({ secretsPath: tempSecrets(), safeStorage }))
      .rejects.toMatchObject({ code: 'SETUP_REQUIRED' });
  });

  test('erreurs du callback ou coffre en échec : aucun fichier, messages sans secret', async () => {
    const secretsPath = tempSecrets();
    const safeStorage = createFakeSafeStorage();
    let caught = null;
    try {
      await provisionLocalSecrets({
        password: ADMIN_PASSWORD,
        confirmation: ADMIN_PASSWORD,
        secretsPath,
        safeStorage,
        provisionAdminHash: async () => { throw new Error(`fuite ${ADMIN_PASSWORD} ${validHash}`); },
      });
    } catch (error) { caught = error; }
    expect(caught).toBeInstanceOf(SetupFlowError);
    expect(caught.code).toBe('ADMIN_HASH_GENERATION_FAILED');
    expect(JSON.stringify(publicSetupError(caught))).not.toContain(ADMIN_PASSWORD);
    expect(JSON.stringify(publicSetupError(caught))).not.toContain(validHash);
    expect(fs.existsSync(secretsPath)).toBe(false);
  });

  test('createSetupProvisioner : réponses publiques minimales, sérialisation, already/in-progress', async () => {
    const secretsPath = tempSecrets();
    const safeStorage = createFakeSafeStorage();
    let release;
    const gate = new Promise((resolve) => { release = resolve; });
    const onProvisioned = jest.fn();
    const provisioner = createSetupProvisioner({
      secretsPath,
      safeStorage,
      provisionAdminHash: async () => { await gate; return validHash; },
      onProvisioned,
    });
    const mismatch = await provisioner.handleRequest({ password: ADMIN_PASSWORD, confirmation: 'AutreMotDePasse-2026!' });
    expect(mismatch).toMatchObject({ ok: false, errorCode: 'SETUP_PASSWORD_MISMATCH' });
    expect(mismatch.message).toEqual(expect.any(String));
    expect(JSON.stringify(mismatch)).not.toContain(ADMIN_PASSWORD);

    const first = provisioner.handleRequest({ password: ADMIN_PASSWORD, confirmation: ADMIN_PASSWORD, extra: 'ignore' });
    const second = await provisioner.handleRequest({ password: ADMIN_PASSWORD, confirmation: ADMIN_PASSWORD });
    expect(second).toMatchObject({ ok: false, errorCode: 'SETUP_IN_PROGRESS' });
    release();
    await expect(first).resolves.toEqual({ ok: true });
    expect(provisioner.isProvisioned()).toBe(true);
    expect(onProvisioned).toHaveBeenCalledTimes(1);
    const third = await provisioner.handleRequest({ password: ADMIN_PASSWORD, confirmation: ADMIN_PASSWORD });
    expect(third).toMatchObject({ ok: false, errorCode: 'SETUP_ALREADY_PROVISIONED' });
    expect(fs.existsSync(secretsPath)).toBe(true);
  });

  test('createSetupProvisioner avec safeStorage indisponible : refus sans écrire ni exposer le mot de passe', async () => {
    const secretsPath = tempSecrets();
    const provisionAdminHash = jest.fn(async () => validHash);
    const provisioner = createSetupProvisioner({
      secretsPath,
      safeStorage: createFakeSafeStorage({ available: false }),
      provisionAdminHash,
    });
    const result = await provisioner.handleRequest({ password: ADMIN_PASSWORD, confirmation: ADMIN_PASSWORD });
    expect(result).toMatchObject({ ok: false, errorCode: 'SAFE_STORAGE_UNAVAILABLE' });
    expect(JSON.stringify(result)).not.toContain(ADMIN_PASSWORD);
    expect(provisionAdminHash).not.toHaveBeenCalled();
    expect(fs.existsSync(secretsPath)).toBe(false);
  });
});

describe('R4 — invariants main.cjs, preload setup et HTML sans secret', () => {
  const PRELOAD = path.join(REPO_ROOT, 'desktop', 'setup-preload.cjs');

  test('fenêtre setup : mêmes webPreferences durcies que la fenêtre principale', () => {
    const prefs = main.buildWebPreferences(PRELOAD, { isPackaged: true });
    expect(prefs).toMatchObject({
      preload: PRELOAD,
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true,
      allowRunningInsecureContent: false,
      webviewTag: false,
      devTools: false,
    });
  });

  test('garde stricte de la fenêtre setup : toute navigation, redirection, frame, webview et popup est bloquée', () => {
    const contents = new EventEmitter();
    let openHandler = null;
    contents.setWindowOpenHandler = jest.fn((handler) => { openHandler = handler; });
    main.attachStrictNavigationGuards(contents);
    for (const eventName of ['will-navigate', 'will-redirect', 'will-frame-navigate']) {
      for (const url of ['https://evil.example', `file://${path.join(REPO_ROOT, 'desktop', 'setup.html')}`, 'file:///C:/Windows/win.ini', 'about:blank']) {
        const event = { prevented: false, preventDefault() { this.prevented = true; } };
        contents.emit(eventName, event, url);
        expect(event.prevented).toBe(true);
      }
    }
    const webview = { prevented: false, preventDefault() { this.prevented = true; } };
    contents.emit('will-attach-webview', webview);
    expect(webview.prevented).toBe(true);
    expect(openHandler({ url: 'https://example.com' })).toEqual({ action: 'deny' });
    expect(openHandler({ url: `file://${path.join(REPO_ROOT, 'desktop', 'setup.html')}` })).toEqual({ action: 'deny' });
  });

  test('main.cjs câble setup IPC, sender validé, CRON_SECRET éphémère, bridge sync et arrêt propre', () => {
    const src = fs.readFileSync(path.join(REPO_ROOT, 'desktop', 'main.cjs'), 'utf8');
    expect(src).toContain('loadProvisioningModule');
    expect(src).toContain('setup-preload.cjs');
    expect(src).toContain('setup.html');
    expect(src).toContain("'hmed:setup:provision-admin'");
    expect(src).toContain('event.sender !== setupWindow.webContents');
    expect(src).toContain('createSyncSchedulerBridge');
    expect(src).toMatch(/cronSecret\s*=\s*crypto\.randomBytes\(32\)/);
    expect(src).toContain('CRON_SECRET: cronSecret');
    expect(src).toContain('before-quit');
    expect(src).toContain('will-quit');
    expect(src).toContain('syncBridge.stop');
    expect(src).not.toMatch(/console\.(log|info|warn|error)\([^\n]*(password|adminPasswordHash|sessionSecret|cronSecret|localToken)\b/);
    expect(src).not.toMatch(/SESSION_SECRET\s*:\s*['"]/);
  });

  test('setup.html : CSP sans réseau, deux champs mot de passe, aucun script externe ni secret embarqué', () => {
    const html = fs.readFileSync(path.join(REPO_ROOT, 'desktop', 'setup.html'), 'utf8');
    expect(html).toContain('Content-Security-Policy');
    expect(html).toContain("default-src 'none'");
    expect(html).toContain("connect-src 'none'");
    expect(html).toContain("script-src 'nonce-");
    expect(html).not.toMatch(/<script[^>]+src=/i);
    expect(html).not.toMatch(/https?:\/\//i);
    const passwordInputs = html.match(/type="password"/g) || [];
    expect(passwordInputs.length).toBeGreaterThanOrEqual(2);
    expect(html).toContain('minlength="12"');
    expect(html).toContain('confirmation');
    for (const forbidden of ['SESSION_SECRET', 'ADMIN_PASSWORD_HASH', 'CRON_SECRET', 'sessionSecret', 'adminPasswordHash', 'ipcRenderer', 'require(']) {
      expect(html).not.toContain(forbidden);
    }
  });

  test('setup-preload.cjs : un seul canal IPC, aucun accès Node/FS/jeton', () => {
    const src = fs.readFileSync(PRELOAD, 'utf8');
    expect(src).toContain('contextBridge.exposeInMainWorld');
    expect(src).toContain("ipcRenderer.invoke('hmed:setup:provision-admin'");
    expect(src).not.toContain('ipcRenderer.on');
    expect(src).not.toContain('ipcRenderer.send');
    expect(src).not.toContain("require('node:fs')");
    expect(src).not.toContain('require("node:fs")');
    expect(src).not.toContain('localToken');
    expect(src).not.toContain('SESSION_SECRET');
  });
});

describe('R4/R5 — parcours hors ligne complet et sync réelle SQLite D1→D2', () => {
  let dir;
  let ctrl = null;
  let dbs = null;
  const LOCAL_TOKEN = generateLocalToken();
  const CRON_SECRET = crypto.randomBytes(32).toString('base64url');

  beforeEach(() => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hmed-e2e-desktop-'));
  });

  afterEach(async () => {
    if (ctrl) { try { await ctrl.close(); } catch { /* déjà fermé */ } ctrl = null; }
    if (dbs) { try { dbs.close(); } catch { /* déjà fermé */ } dbs = null; }
    fs.rmSync(dir, { recursive: true, force: true });
  });

  test('premier lancement : création admin réelle → login → saisie production → redémarrage → session et données intactes', async () => {
    const safeStorage = createFakeSafeStorage();
    const secretsPath = path.join(dir, 'secrets.enc');
    const dataDir = path.join(dir, 'data');
    const bundle = main.loadProvisioningModule(BUNDLE_PATH);

    const secrets = await provisionLocalSecrets({
      password: ADMIN_PASSWORD,
      confirmation: ADMIN_PASSWORD,
      secretsPath,
      safeStorage,
      provisionAdminHash: bundle.provisionAdminHash,
    });
    expect(validateAdminPasswordHash(secrets.adminPasswordHash)).toBe(true);
    expect(fs.readFileSync(secretsPath, 'utf8')).not.toContain(ADMIN_PASSWORD);

    dbs = openLocalDatabases({ dataDir });
    applyProductionMigrations(dbs.productionDb);
    applyHistoryMigrations(dbs.historyDb);
    ctrl = await startLocalServer({
      token: LOCAL_TOKEN,
      appFactory: bundle.app,
      env: makeEnv(secrets, dbs, CRON_SECRET),
    });
    const badLogin = await apiRequest(ctrl, LOCAL_TOKEN, '/api/auth/login', {
      method: 'POST', origin: ctrl.origin, body: { password: 'MauvaisMotDePasse-2026!' },
    });
    expect(badLogin.status).toBe(401);

    const login = await apiRequest(ctrl, LOCAL_TOKEN, '/api/auth/login', {
      method: 'POST', origin: ctrl.origin, body: { password: ADMIN_PASSWORD },
    });
    expect(login.status).toBe(200);
    const setCookie = login.headers['set-cookie'];
    expect(Array.isArray(setCookie) ? setCookie[0] : setCookie).toMatch(/hmed_session=/);
    const cookie = (Array.isArray(setCookie) ? setCookie[0] : setCookie).split(';')[0];
    const me = await apiRequest(ctrl, LOCAL_TOKEN, '/api/auth/me', { cookie });
    expect(me.status).toBe(200);
    expect(JSON.parse(me.body).user).toMatchObject({ role: 'admin' });

    const productionDate = '2026-12-22';
    const save = await apiRequest(ctrl, LOCAL_TOKEN, '/api/production', {
      method: 'POST',
      origin: ctrl.origin,
      cookie,
      body: {
        production_date: productionDate,
        hour: '08h-09h',
        team_number: 1,
        quantity_produced: 123,
        quantity_compliant: 120,
      },
    });
    expect([200, 201]).toContain(save.status);
    expect(dbs.productionDb.prepare('SELECT quantity_produced, quantity_compliant FROM production_data WHERE production_date = ?').get(productionDate))
      .toMatchObject({ quantity_produced: 123, quantity_compliant: 120 });

    await ctrl.close();
    ctrl = null;
    dbs.close();
    dbs = null;

    const reloadedSecrets = await loadExistingLocalSecrets({ secretsPath, safeStorage });
    expect(reloadedSecrets.sessionSecret).toBe(secrets.sessionSecret);
    expect(reloadedSecrets.adminPasswordHash).toBe(secrets.adminPasswordHash);
    dbs = openLocalDatabases({ dataDir });
    applyProductionMigrations(dbs.productionDb);
    applyHistoryMigrations(dbs.historyDb);
    ctrl = await startLocalServer({
      token: LOCAL_TOKEN,
      appFactory: bundle.app,
      env: makeEnv(reloadedSecrets, dbs, CRON_SECRET),
    });

    const meAfterRestart = await apiRequest(ctrl, LOCAL_TOKEN, '/api/auth/me', { cookie });
    expect(meAfterRestart.status).toBe(200);
    expect(JSON.parse(meAfterRestart.body).user).toMatchObject({ role: 'admin' });
    const factory = await apiRequest(ctrl, LOCAL_TOKEN, `/api/production-fusion/${productionDate}?team=all`, { cookie });
    expect(factory.status).toBe(200);
    expect(factory.body).toContain('123');
    const rowAfterRestart = dbs.productionDb.prepare('SELECT quantity_produced, quantity_compliant FROM production_data WHERE production_date = ?').get(productionDate);
    expect(rowAfterRestart).toMatchObject({ quantity_produced: 123, quantity_compliant: 120 });
  });

  test('R5 — bridge sync : POST loopback authentifié, D1→D2 réel, triggers, idempotence, config horaire', async () => {
    const dataDir = path.join(dir, 'data');
    const secrets = {
      sessionSecret: crypto.randomBytes(32).toString('base64url'),
      adminPasswordHash: 'pbkdf2-sha256$100000$' + Buffer.alloc(16, 1).toString('base64url') + '$' + Buffer.alloc(32, 2).toString('base64url'),
    };
    dbs = openLocalDatabases({ dataDir });
    applyProductionMigrations(dbs.productionDb);
    applyHistoryMigrations(dbs.historyDb);
    const bundle = main.loadProvisioningModule(BUNDLE_PATH);
    ctrl = await startLocalServer({
      token: LOCAL_TOKEN,
      appFactory: bundle.app,
      env: makeEnv(secrets, dbs, CRON_SECRET),
    });

    const targetDate = yesterdayUtc();
    dbs.productionDb.prepare(`
      INSERT INTO production_data (production_date, hour, team_number, quantity_produced, quantity_compliant, downtime_minutes)
      VALUES (?, '08h-09h', 1, 321, 320, 5)
    `).run(targetDate);
    dbs.productionDb.prepare(`
      INSERT INTO comments_store (production_date, hour_slot, team_number, operator_comment, justifications)
      VALUES (?, '08h-09h', 1, 'Commentaire archivé D3', '[]')
    `).run(targetDate);
    dbs.productionDb.prepare(`
      INSERT INTO downtime_justifications (production_date, hour, team_number, category, reason, duration_minutes, type)
      VALUES (?, '08h-09h', 1, 'Panne', 'Capteur', 12, 'unplanned')
    `).run(targetDate);

    const onError = jest.fn();
    const bridge = createSyncSchedulerBridge({
      port: ctrl.port,
      localToken: LOCAL_TOKEN,
      cronSecret: CRON_SECRET,
      env: { HMED_SYNC_HOUR: '4' },
      onError,
    });
    expect(bridge.getConfig()).toMatchObject({ hour: 4, minute: 0, utc: false });
    bridge.start();
    expect(dbs.historyDb.prepare("SELECT COUNT(*) AS n FROM audit_trail WHERE action_type = 'CRON_SYNC'").get().n).toBe(0);

    const first = await bridge.runNow('sync-daily');
    expect(first).toMatchObject({ executed: true, ok: true });
    expect(first.result).toMatchObject({ executed: true, ok: true, status: 200 });
    const archived = dbs.historyDb.prepare('SELECT production_date, hour, team_number, quantity_produced, quantity_compliant, operator_comment FROM production_data WHERE production_date = ?').all(targetDate);
    expect(archived).toHaveLength(1);
    expect(archived[0]).toMatchObject({
      production_date: targetDate,
      hour: '08h-09h',
      team_number: 1,
      operator_comment: 'Commentaire archivé D3',
    });
    expect(String(archived[0].quantity_produced)).toBe('321');
    expect(String(archived[0].quantity_compliant)).toBe('320');
    expect(dbs.historyDb.prepare('SELECT COUNT(*) AS n FROM downtime_justifications WHERE production_date = ?').get(targetDate).n).toBe(1);
    expect(dbs.historyDb.prepare('SELECT COUNT(*) AS n FROM audit_trail WHERE action_type = ?').get('CRON_SYNC').n).toBeGreaterThanOrEqual(1);

    expect(() => dbs.historyDb.prepare("UPDATE production_data SET operator_comment = 'x' WHERE production_date = ?").run(targetDate))
      .toThrow(/immutable|archive|interdit|abort/i);
    expect(() => dbs.historyDb.prepare('DELETE FROM production_data WHERE production_date = ?').run(targetDate))
      .toThrow(/immutable|archive|interdit|abort/i);

    const second = await bridge.runNow('sync-daily');
    expect(second).toMatchObject({ executed: true, ok: true });
    expect(dbs.historyDb.prepare('SELECT COUNT(*) AS n FROM production_data WHERE production_date = ?').get(targetDate).n).toBe(1);
    expect(dbs.historyDb.prepare('SELECT COUNT(*) AS n FROM downtime_justifications WHERE production_date = ?').get(targetDate).n).toBe(1);
    expect(dbs.historyDb.prepare('SELECT COUNT(*) AS n FROM audit_trail WHERE action_type = ?').get('CRON_SYNC').n).toBeGreaterThanOrEqual(2);
    expect(onError).not.toHaveBeenCalled();
    await bridge.stop();

    const errors = [];
    const badBridge = createSyncSchedulerBridge({
      port: ctrl.port,
      localToken: LOCAL_TOKEN,
      cronSecret: 'mauvais-secret-cron-test',
      env: {},
      onError: (name, code) => errors.push([name, code]),
    });
    const denied = await badBridge.runNow('sync-daily');
    expect(denied).toMatchObject({ executed: true, ok: false, errorCode: 'SYNC_HTTP_401' });
    expect(errors).toContainEqual(['sync-daily', 'SYNC_HTTP_401']);
    expect(JSON.stringify(errors)).not.toContain('mauvais-secret-cron-test');
    expect(JSON.stringify(errors)).not.toContain(CRON_SECRET);
    await badBridge.stop();
  });

  test('R5 — configuration cron locale : valeurs par défaut, HMED_SYNC_HOUR et intervalle de secours', () => {
    expect(DEFAULT_SYNC_HOUR).toBe(3);
    expect(DEFAULT_SYNC_FALLBACK_INTERVAL_MS).toBeGreaterThanOrEqual(60 * 60 * 1000);
    expect(parseSyncConfig({})).toMatchObject({ hour: 3, minute: 0, utc: false });
    expect(parseSyncConfig({ HMED_SYNC_HOUR: '0' }).hour).toBe(0);
    expect(parseSyncConfig({ HMED_SYNC_HOUR: '23' }).hour).toBe(23);
    for (const bad of ['24', '-1', 'abc', '3.5', '']) {
      expect(parseSyncConfig({ HMED_SYNC_HOUR: bad }).hour).toBe(3);
    }
    expect(parseSyncConfig({ HMED_SYNC_INTERVAL_MS: '60000' }).fallbackIntervalMs).toBe(60000);
    expect(parseSyncConfig({ HMED_SYNC_INTERVAL_MS: '10' }).fallbackIntervalMs).toBe(DEFAULT_SYNC_FALLBACK_INTERVAL_MS);
    expect(() => createSyncSchedulerBridge({
      port: 1234, localToken: 'x', cronSecret: 'y', host: '0.0.0.0',
    })).toThrow(expect.objectContaining({ code: 'INVALID_SYNC_HOST' }));
    expect(() => createSyncSchedulerBridge({ port: 0, localToken: 'x', cronSecret: 'y' })).toThrow();
    expect(() => createSyncSchedulerBridge({ port: 1234, localToken: '', cronSecret: 'y' })).toThrow();
    expect(() => createSyncSchedulerBridge({ port: 1234, localToken: 'x', cronSecret: '' })).toThrow();
  });

  test('R5 — aucune configuration cron externe ni fetch dans le bridge ; pas de secret en dur', () => {
    const files = [
      'desktop/main.cjs',
      'desktop/setup-preload.cjs',
      'desktop/security/setup-flow.cjs',
      'desktop/engine/sync-scheduler-bridge.cjs',
    ];
    for (const rel of files) {
      const src = fs.readFileSync(path.join(REPO_ROOT, rel), 'utf8');
      expect(src).not.toContain('SYNC_AUTO_2025');
      expect(src).not.toMatch(/cron-job\.org/i);
      expect(src).not.toMatch(/https?:\/\/[^\s'"`]*cron/i);
    }
    const bridgeSrc = fs.readFileSync(path.join(REPO_ROOT, 'desktop', 'engine', 'sync-scheduler-bridge.cjs'), 'utf8');
    expect(bridgeSrc).toContain("require('node:http')");
    expect(bridgeSrc).toContain('http.request');
    expect(bridgeSrc).toContain('X-Cron-Secret');
    expect(bridgeSrc).toContain('127.0.0.1');
    expect(bridgeSrc).not.toMatch(/\bfetch\s*\(/);
    expect(bridgeSrc).not.toMatch(/cron-job/i);
    const mainSrc = fs.readFileSync(path.join(REPO_ROOT, 'desktop', 'main.cjs'), 'utf8');
    expect(mainSrc).toContain('HMED_SYNC_HOUR');
  });
});
