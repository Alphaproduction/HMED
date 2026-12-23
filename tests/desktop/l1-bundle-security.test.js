/**
 * @jest-environment node
 *
 * R6 — bundle Hono local sans reference Cloudflare residuelle, exports de provisioning,
 * et invariants statiques renderer/preload (jeton illisible, assistant admin).
 */
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const ROOT = path.resolve(__dirname, '..', '..');

describe('Bundle Hono local (desktop-build/hono-app.cjs)', () => {
  let bundle;
  beforeAll(() => {
    execFileSync(process.execPath, [path.join(ROOT, 'scripts', 'build-desktop.cjs')], { cwd: ROOT, stdio: 'pipe' });
    bundle = fs.readFileSync(path.join(ROOT, 'desktop-build', 'hono-app.cjs'), 'utf8');
  });

  test('aucune reference residuelle SELF_URL / cron-job.org / duckduckgo / bindings Workers', () => {
    expect(bundle.length).toBeGreaterThan(100000);
    for (const forbidden of ['SELF_URL', 'cron-job.org', 'duckduckgo', 'cloudflare:workers', 'KVNamespace', 'R2Bucket', 'D1DatabaseSession', 'caches.default', 'WebSocketPair']) {
      expect(bundle.toLowerCase()).not.toContain(forbidden.toLowerCase());
    }
  });

  test('expose le worker Hono et le provisioning admin sans secret embarque', () => {
    const mod = require(path.join(ROOT, 'desktop-build', 'hono-app.cjs'));
    const worker = mod.default || mod;
    expect(typeof worker.fetch).toBe('function');
    expect(typeof mod.provisionAdminHash).toBe('function');
    // Aucun secret réel ou hash PBKDF2 en dur dans le bundle.
    expect(bundle).not.toMatch(/pbkdf2-sha256\$\d+\$[A-Za-z0-9_-]{16,}\$[A-Za-z0-9_-]{20,}/);
    expect(bundle).not.toMatch(/SESSION_SECRET\s*[:=]\s*["'][A-Za-z0-9_-]{24,}["']/);
  });

  test('resolveSelfUrl est neutralise dans le bundle local (stub) et le mode web reste intact', () => {
    const localStub = fs.readFileSync(path.join(ROOT, 'desktop/engine/self-url-local.ts'), 'utf8');
    expect(localStub).toContain('resolveSelfUrl');
    expect(localStub).not.toContain('SELF_URL');
    expect(bundle).not.toContain('SELF_URL');
    const webHelper = fs.readFileSync(path.join(ROOT, 'src/config/self-url.ts'), 'utf8');
    expect(webHelper).toContain('SELF_URL');
  });
});

describe('R6 — renderer ne peut pas lire le jeton / preload minimal', () => {
  test('preload principal et preload setup n exposent ni jeton ni acces Node/SQL', () => {
    const preload = fs.readFileSync(path.join(ROOT, 'desktop/preload.cjs'), 'utf8');
    const setupPreload = fs.readFileSync(path.join(ROOT, 'desktop/setup-preload.cjs'), 'utf8');
    for (const src of [preload, setupPreload]) {
      expect(src).not.toMatch(/localToken|LOCAL_TOKEN_HEADER|X-Hmed-Local-Token/i);
      expect(src).not.toMatch(/require\(['"](?:node:)?(?:fs|child_process|better-sqlite3)/);
      expect(src).not.toMatch(/contextBridge\.exposeInMainWorld\([^)]*ipcRenderer\s*[,}]/s);
    }
    expect(setupPreload).toContain('hmed:setup:provision-admin');
    expect(setupPreload).toContain('contextBridge.exposeInMainWorld');
  });

  test('main genere le jeton en memoire (256 bits), l injecte via webRequest et ne l expose pas au renderer', () => {
    const main = fs.readFileSync(path.join(ROOT, 'desktop/main.cjs'), 'utf8');
    expect(main).toContain('crypto.randomBytes(32)');
    expect(main).toContain('onBeforeSendHeaders');
    expect(main).toContain('withLocalTokenHeader');
    expect(main).not.toMatch(/localStorage\.setItem\([^)]*token/i);
    expect(main).not.toMatch(/env\s*:\s*\{[^}]*LOCAL_TOKEN/i);
    // R1 : port stable persiste et transmis au moteur ; aucun repli silencieux.
    expect(main).toContain('ensureLocalConfig');
    expect(main).toContain('port: localConfig.config.port');
    expect(main).toContain('PORT_IN_USE');
    // R4/R5 : assistant et scheduler cables.
    expect(main).toContain('runFirstLaunchSetup');
    expect(main).toContain('createSyncSchedulerBridge');
    expect(main.toLowerCase()).not.toContain('cron-job.org');
  });

  test('setup.html applique une CSP stricte sans script externe ni connexion', () => {
    const html = fs.readFileSync(path.join(ROOT, 'desktop/setup.html'), 'utf8');
    expect(html).toContain("default-src 'none'");
    expect(html).toContain("connect-src 'none'");
    expect(html).toContain("script-src 'nonce-");
    expect(html).not.toMatch(/https?:\/\//);
    expect(html).not.toContain('ADMIN_PASSWORD_HASH');
    expect(html).not.toContain('SESSION_SECRET');
  });
});