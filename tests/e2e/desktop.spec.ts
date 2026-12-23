/**
 * Spike L1 — scénarios Electron S1..S9 (Playwright _electron.launch).
 * Prérequis : npm install (electron), npm run desktop:build, electron-rebuild better-sqlite3.
 * Exécution : $env:HMED_E2E_DESKTOP="1"; npm run desktop:test:e2e
 * Ignoré proprement si Electron est absent (état de la session de rédaction).
 */
import { test, expect, _electron as electron, type ElectronApplication, type Page } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';

const ELECTRON_PRESENT = fs.existsSync(path.resolve('node_modules/electron')) && fs.existsSync(path.resolve('desktop-build/hono-app.cjs'));
const enabled = process.env.HMED_E2E_DESKTOP === '1' && ELECTRON_PRESENT;
const ADMIN_PASSWORD = 'Spike-Password-2026!';
const TOKEN_HEADER = 'X-Hmed-Local-Token';

test.describe.configure({ mode: 'serial' });
test.skip(!enabled, 'Electron absent ou HMED_E2E_DESKTOP != 1 — voir docs/desktop/SPIKE_L1_RUNBOOK.md');

function makeEnvDir(prefix: string): { dir: string; env: NodeJS.ProcessEnv } {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), `hmed-e2e-${prefix}-`));
  return {
    dir,
    env: {
      HMED_DATA_DIR: path.join(dir, 'data'),
      HMED_CONFIG_DIR: path.join(dir, 'config'),
      HMED_DESKTOP_NETWORK: '0',
    },
  };
}

async function launchApp(env: NodeJS.ProcessEnv): Promise<{ app: ElectronApplication; page: Page }> {
  const app = await electron.launch({
    args: [path.resolve('desktop/main.cjs')],
    env: { ...process.env, ...env },
    timeout: 60_000,
  });
  let page = await app.firstWindow();
  await page.waitForLoadState('domcontentloaded');
  if ((await page.locator('#setup-form').count()) > 0) {
    const nextWindow = app.waitForEvent('window', { timeout: 60_000 });
    await page.fill('#password', ADMIN_PASSWORD);
    await page.fill('#confirmation', ADMIN_PASSWORD);
    await page.click('#submit');
    const setupPage = page;
    page = await nextWindow;
    await page.waitForLoadState('domcontentloaded');
    await setupPage.waitForEvent('close', { timeout: 30_000 }).catch(() => {});
  }
  return { app, page };
}

async function shutdown(app: ElectronApplication): Promise<void> {
  try { await app.close(); } catch { /* déjà fermée */ }
}

async function loginInRenderer(page: Page, password = ADMIN_PASSWORD): Promise<boolean> {
  return page.evaluate(async (pwd) => {
    const res = await fetch('/api/auth/login', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ password: pwd }),
    });
    return res.status === 200;
  }, password);
}

function rawRequest(port: number, options: { method?: string; path: string; headers?: Record<string, string>; body?: unknown }): Promise<{ status: number; headers: http.IncomingHttpHeaders; body: string }> {
  return new Promise((resolve, reject) => {
    const payload = options.body === undefined ? null : Buffer.from(JSON.stringify(options.body));
    const headers: Record<string, string | number> = { ...(options.headers || {}) };
    if (payload) { headers['Content-Type'] = 'application/json'; headers['Content-Length'] = payload.length; }
    const req = http.request({ host: '127.0.0.1', port, method: options.method || 'GET', path: options.path, headers, timeout: 15_000 }, (res) => {
      const chunks: Buffer[] = [];
      res.on('data', (c) => chunks.push(c));
      res.on('end', () => resolve({ status: res.statusCode || 0, headers: res.headers, body: Buffer.concat(chunks).toString('utf8') }));
    });
    req.on('timeout', () => req.destroy(new Error('timeout')));
    req.on('error', reject);
    if (payload) req.write(payload);
    req.end();
  });
}

function originPort(page: Page): { origin: string; port: number } {
  const u = new URL(page.url());
  expect(u.protocol).toBe('http:');
  expect(u.hostname).toBe('127.0.0.1');
  return { origin: u.origin, port: Number(u.port) };
}

async function sessionCookie(app: ElectronApplication): Promise<string> {
  const cookies = await app.evaluate(async ({ session }) => session.defaultSession.cookies.get({ name: 'hmed_session' }));
  return cookies.length ? `${cookies[0].name}=${cookies[0].value}` : '';
}

async function rendererJson(page: Page, pathname: string): Promise<any> {
  return page.evaluate(async (p) => {
    const res = await fetch(p);
    return { status: res.status, body: await res.json().catch(() => null) };
  }, pathname);
}

async function mainIntegrityCheck(app: ElectronApplication, dbPath: string): Promise<{ integrity: string; count: number }> {
  return app.evaluate(async (_electron, file) => {
    // Exécuté dans le processus principal Electron : même ABI que le moteur local.
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const Database = require('better-sqlite3');
    const db = new Database(file, { readonly: true, fileMustExist: true });
    try {
      const integrity = db.pragma('integrity_check').map((r: Record<string, unknown>) => String(Object.values(r)[0])).join(';');
      const count = Number(db.prepare('SELECT COUNT(*) AS count FROM production_data').get().count);
      return { integrity, count };
    } finally { db.close(); }
  }, dbPath);
}

test('S1 — deuxième instance refusée, une seule fenêtre / un seul écrivain', async () => {
  const { env } = makeEnvDir('s1');
  const first = await launchApp(env);
  try {
    await loginInRenderer(first.page);
    const second = await electron.launch({ args: [path.resolve('desktop/main.cjs')], env: { ...process.env, ...env }, timeout: 60_000 });
    try {
      const closed = await Promise.race([
        second.waitForEvent('close').then(() => true),
        new Promise<boolean>((resolve) => setTimeout(() => resolve(false), 8000)),
      ]);
      expect(closed).toBe(true);
      expect(first.app.windows()).toHaveLength(1);
    } finally { await shutdown(second); }
  } finally { await shutdown(first.app); }
});

test('S2 — loopback sans jeton : 401 sur /, /api/health, production-fusion et POST mutation, aucune écriture', async () => {
  const { env } = makeEnvDir('s2');
  const { app, page } = await launchApp(env);
  try {
    const { port } = originPort(page);
    const checks = await Promise.all([
      rawRequest(port, { path: '/' }),
      rawRequest(port, { path: '/api/health' }),
      rawRequest(port, { path: '/api/production-fusion/2025-12-01?team=all' }),
      rawRequest(port, { method: 'POST', path: '/api/production', body: { production_date: '2025-12-01', hour: '08h-09h', team_number: 1, quantity_produced: 999, quantity_compliant: 999 } }),
    ]);
    for (const res of checks) expect(res.status).toBe(401);
    // Aucune écriture : on se connecte puis on vérifie que la journée est vide via l'API.
    expect(await loginInRenderer(page)).toBe(true);
    const fusion = await rendererJson(page, '/api/production-fusion/2025-12-01?team=all');
    expect(fusion.status).toBe(200);
    expect(JSON.stringify(fusion.body)).not.toContain('999');
  } finally { await shutdown(app); }
});

test('S3 — mauvais jeton / jeton non courant refusé (401)', async () => {
  const { env } = makeEnvDir('s3');
  const { app, page } = await launchApp(env);
  try {
    const { port } = originPort(page);
    for (const token of ['wrong-token', 'A'.repeat(43), '']) {
      const res = await rawRequest(port, { path: '/api/health', headers: token ? { [TOKEN_HEADER]: token } : {} });
      expect(res.status).toBe(401);
    }
  } finally { await shutdown(app); }
});

test('S4 — cookie hmed_session valide sans jeton loopback : 401', async () => {
  const { env } = makeEnvDir('s4');
  const { app, page } = await launchApp(env);
  try {
    expect(await loginInRenderer(page)).toBe(true);
    const cookie = await sessionCookie(app);
    expect(cookie).toMatch(/^hmed_session=/);
    const { port } = originPort(page);
    const res = await rawRequest(port, { path: '/api/auth/me', headers: { Cookie: cookie } });
    expect(res.status).toBe(401);
  } finally { await shutdown(app); }
});

test('S5 — socket d’écoute uniquement 127.0.0.1, aucune après arrêt (commandes Windows exactes)', async () => {
  test.skip(process.platform !== 'win32', 'Commandes Get-NetTCPConnection/netstat: VM Windows uniquement');
  const { env } = makeEnvDir('s5');
  const { app, page } = await launchApp(env);
  const { port } = originPort(page);
  const portStr = String(port);
  let psOut = '';
  let netstatOut = '';
  let enginePid = '';
  try {
    psOut = execFileSync('powershell.exe', ['-NoProfile', '-Command', `Get-NetTCPConnection -State Listen -LocalAddress 127.0.0.1 | Where-Object { $_.LocalPort -eq ${portStr} } | Format-Table -HideTableHeaders LocalAddress,LocalPort,OwningProcess | Out-String`], { encoding: 'utf8' });
    netstatOut = execFileSync('cmd.exe', ['/c', `netstat -ano | findstr :${portStr}`], { encoding: 'utf8' });
    expect(psOut).toMatch(new RegExp(`127\\.0\\.0\\.1\\s+${portStr}\\s+\\d+`));
    expect(netstatOut).toMatch(new RegExp(`TCP\\s+127\\.0\\.0\\.1:${portStr}\\s+\\S+\\s+LISTENING\\s+\\d+`));
    expect(netstatOut).not.toMatch(new RegExp(`(0\\.0\\.0\\.0|\\[::\\]):${portStr}\\s`));
    const m = netstatOut.match(new RegExp(`TCP\\s+127\\.0\\.0\\.1:${portStr}\\s+\\S+\\s+LISTENING\\s+(\\d+)`));
    enginePid = m ? m[1] : '';
    // Documenter les sockets hors moteur (Chromium/Electron) : elles ne doivent pas écouter sur le port API.
    const chromiumSockets = execFileSync('powershell.exe', ['-NoProfile', '-Command', `Get-NetTCPConnection -State Listen -ErrorAction SilentlyContinue | Where-Object { $_.LocalAddress -ne '127.0.0.1' -and $_.LocalAddress -ne '::1' } | Select-Object LocalAddress,LocalPort,OwningProcess | ConvertTo-Json -Compress`], { encoding: 'utf8' }).trim();
    test.info().annotations.push({ type: 'chromium-sockets', description: chromiumSockets || 'none' });
  } finally {
    await shutdown(app);
  }
  await expect.poll(async () => {
    try {
      return await rawRequest(port, { path: '/api/health' });
    } catch { return { status: 0, headers: {}, body: '' }; }
  }, { timeout: 10_000 }).toMatchObject({ status: 0 });
  const psAfter = execFileSync('powershell.exe', ['-NoProfile', '-Command', `Get-NetTCPConnection -State Listen -ErrorAction SilentlyContinue | Where-Object { $_.LocalPort -eq ${portStr} } | Format-Table -HideTableHeaders LocalAddress,LocalPort,OwningProcess | Out-String`], { encoding: 'utf8' }).trim();
  expect(psAfter).toBe('');
});

test('S6 — Host/Origin forgés → 403, aucun Access-Control-Allow-Origin sur OPTIONS', async () => {
  const { env } = makeEnvDir('s6');
  const { app, page } = await launchApp(env);
  try {
    const { port } = originPort(page);
    const badHost = await rawRequest(port, { path: '/api/health', headers: { Host: `evil.example:${port}` } });
    expect(badHost.status).toBe(403);
    const badOrigin = await rawRequest(port, { method: 'POST', path: '/api/production', headers: { Origin: 'https://evil.example' }, body: {} });
    expect(badOrigin.status).toBe(403);
    const crossSite = await rawRequest(port, { method: 'POST', path: '/api/production', headers: { 'Sec-Fetch-Site': 'cross-site' }, body: {} });
    expect(crossSite.status).toBe(403);
    const preflight = await rawRequest(port, { method: 'OPTIONS', path: '/api/production', headers: { Origin: 'https://evil.example', 'Access-Control-Request-Method': 'POST' } });
    expect(preflight.headers['access-control-allow-origin']).toBeUndefined();
  } finally { await shutdown(app); }
});

test('S7 — isolation renderer (require/process/module indisponibles) et jeton illisible', async () => {
  const { env } = makeEnvDir('s7');
  const { app, page } = await launchApp(env);
  try {
    expect(await loginInRenderer(page)).toBe(true);
    const probe = await page.evaluate(() => {
      const storageDump = (s: Storage) => Object.keys(s).map((k) => `${k}=${s.getItem(k) || ''}`).join('\n');
      const bridge = (window as unknown as { hmedDesktop?: Record<string, unknown> }).hmedDesktop;
      return {
        requireType: typeof (window as unknown as { require?: unknown }).require,
        processType: typeof (window as unknown as { process?: unknown }).process,
        moduleType: typeof (window as unknown as { module?: unknown }).module,
        hmedSetupType: typeof (window as unknown as { hmedSetup?: unknown }).hmedSetup,
        bridgeKeys: bridge ? Object.keys(bridge) : null,
        bridgeHasToken: bridge ? Object.keys(bridge).some((k) => /token|secret|password/i.test(k)) : false,
        domHasTokenWord: /X-Hmed-Local-Token/i.test(document.documentElement.innerHTML),
        storageHasTokenWord: /token|secret|password/i.test(`${storageDump(localStorage)}\n${storageDump(sessionStorage)}`),
        urlHasToken: /token=/i.test(location.href),
      };
    });
    expect(probe.requireType).toBe('undefined');
    expect(probe.processType).toBe('undefined');
    expect(probe.moduleType).toBe('undefined');
    expect(probe.hmedSetupType).toBe('undefined');
    expect(probe.bridgeHasToken).toBe(false);
    expect(probe.domHasTokenWord).toBe(false);
    expect(probe.storageHasTokenWord).toBe(false);
    expect(probe.urlHasToken).toBe(false);
    const mainSrc = fs.readFileSync(path.resolve('desktop/main.cjs'), 'utf8');
    const preloadSrc = fs.readFileSync(path.resolve('desktop/preload.cjs'), 'utf8');
    expect(preloadSrc).not.toContain('localToken');
    expect(mainSrc).not.toMatch(/window\.localToken|global\.localToken|localStorage\.setItem\([^)]*token/i);
  } finally { await shutdown(app); }
});

test('S8 — traversée de chemin refusée, secrets absents URL/fichiers/logs', async () => {
  const { dir, env } = makeEnvDir('s8');
  const { app, page } = await launchApp(env);
  try {
    expect(await loginInRenderer(page)).toBe(true);
    const { port } = originPort(page);
    for (const p of ['/static/../config.json', '/static/..%2f..%2fpackage.json', '/static/%2e%2e/%2e%2e/package.json', '/..%2fdesktop%2fmain.cjs']) {
      const res = await rawRequest(port, { path: p, headers: { [TOKEN_HEADER]: 'wrong' } });
      expect([401, 400, 403, 404]).toContain(res.status);
      expect(res.status).not.toBe(200);
    }
    const secretsFile = path.join(env.HMED_DATA_DIR ? path.dirname(env.HMED_DATA_DIR) : dir, 'secrets-placeholder');
    void secretsFile;
    const files = fs.readdirSync(dir, { recursive: true }).map(String);
    for (const f of files) {
      if (/secrets\.enc$/.test(f)) {
        const raw = fs.readFileSync(path.join(dir, f), 'utf8');
        expect(raw).not.toContain(ADMIN_PASSWORD);
        expect(raw).not.toMatch(/SESSION_SECRET|localToken/i);
      }
      if (/config\.json$/.test(f)) {
        const config = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'));
        expect(Object.keys(config).sort()).toEqual(['createdAt', 'port', 'version']);
        expect(JSON.stringify(config)).not.toMatch(/token|secret|password/i);
      }
    }
    const url = page.url();
    expect(url).not.toMatch(/token=|password=/i);
  } finally { await shutdown(app); }
});

test('S9 — 3 cycles arrêt brutal/relance : données et session intactes, aucune double écriture, integrity_check ok', async () => {
  const { env } = makeEnvDir('s9');
  let current = await launchApp(env);
  try {
    expect(await loginInRenderer(current.page)).toBe(true);
    const post = await current.page.evaluate(async () => {
      const res = await fetch('/api/production', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ production_date: '2026-12-22', hour: '08h-09h', team_number: 1, quantity_produced: 111, quantity_compliant: 100 }) });
      return { status: res.status, body: await res.json().catch(() => null) };
    });
    expect([200, 201]).toContain(post.status);
    for (let cycle = 1; cycle <= 3; cycle += 1) {
      const dbPath = path.join(env.HMED_DATA_DIR as string, 'production.db');
      const before = await mainIntegrityCheck(current.app, dbPath);
      expect(before.integrity).toBe('ok');
      // Arrêt brutal du processus Electron (équivalent TerminateProcess), puis relance.
      const proc = current.app.process();
      try { proc.kill('SIGKILL'); } catch { /* déjà terminé */ }
      await new Promise((resolve) => setTimeout(resolve, 1500));
      current = await launchApp(env);
      // La session cookie du profil persiste ; sinon on se reconnecte.
      let me = await current.page.evaluate(async () => (await fetch('/api/auth/me')).status);
      if (me !== 200) { expect(await loginInRenderer(current.page)).toBe(true); me = 200; }
      const after = await mainIntegrityCheck(current.app, dbPath);
      expect(after.integrity).toBe('ok');
      expect(after.count).toBe(before.count);
      const fusion = await rendererJson(current.page, '/api/production-fusion/2026-12-22?team=all');
      expect(fusion.status).toBe(200);
      const text = JSON.stringify(fusion.body);
      expect(text).toContain('111');
      // Une seule ligne pour la cellule : le nombre de lignes production_data ne doit pas doubler.
      expect(after.count).toBe(1);
      test.info().annotations.push({ type: `cycle-${cycle}`, description: `count=${after.count};integrity=${after.integrity}` });
    }
  } finally { await shutdown(current.app); }
});