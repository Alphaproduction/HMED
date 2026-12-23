/** @jest-environment node */
'use strict';

const fs = require('node:fs');
const http = require('node:http');
const net = require('node:net');
const os = require('node:os');
const path = require('node:path');
const {
  CONFIG_VERSION,
  DEFAULT_PORT_RANGE,
  LOCAL_CONFIG_ERROR_CODES,
  resolveConfigPath,
  validateLocalConfig,
  loadLocalConfig,
  ensureLocalConfig,
  findFreePort,
  migrateLocalPort,
} = require('../../desktop/engine/local-config.cjs');
const { startLocalServer } = require('../../desktop/engine/local-server.cjs');
const { generateLocalToken, LOCAL_TOKEN_HEADER } = require('../../desktop/security/local-guard.cjs');

const tempDirs = [];
const controllers = [];
const tcpServers = [];
const FIXED_NOW = () => new Date('2026-01-02T03:04:05.000Z');

function makeTempDir() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hmed-local-port-'));
  tempDirs.push(dir);
  return dir;
}

function listenTcp(port) {
  return new Promise((resolve, reject) => {
    const server = net.createServer((socket) => socket.end());
    server.once('error', reject);
    server.listen(port, '127.0.0.1', () => resolve(server));
  });
}

function closeTcp(server) {
  return new Promise((resolve) => {
    try {
      if (!server.listening) {
        resolve();
        return;
      }
      server.close(() => resolve());
      if (typeof server.closeAllConnections === 'function') server.closeAllConnections();
    } catch {
      resolve();
    }
  });
}

function httpGet(port, reqPath, headers = {}) {
  return new Promise((resolve, reject) => {
    const req = http.request(
      {
        host: '127.0.0.1',
        port,
        path: reqPath,
        method: 'GET',
        headers: { connection: 'close', ...headers },
        agent: false,
      },
      (res) => {
        const chunks = [];
        res.on('data', (chunk) => chunks.push(chunk));
        res.on('end', () => resolve({ status: res.statusCode, body: Buffer.concat(chunks).toString('utf8') }));
      }
    );
    req.on('error', reject);
    req.end();
  });
}

afterEach(async () => {
  for (const ctrl of controllers.splice(0)) {
    try {
      await ctrl.close();
    } catch {
      // Nettoyage uniquement.
    }
  }
  for (const server of tcpServers.splice(0)) await closeTcp(server);
  for (const dir of tempDirs.splice(0)) {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

describe('local-config — chemin, création atomique et port stable', () => {
  test('résout %LOCALAPPDATA%\\H-MED\\config.json et accepte un chemin injecté', () => {
    const dir = makeTempDir();
    expect(resolveConfigPath({ env: { LOCALAPPDATA: dir }, platform: 'win32' })).toBe(
      path.join(dir, 'H-MED', 'config.json')
    );
    const custom = path.join(dir, 'injecte', 'config.json');
    expect(resolveConfigPath({ configPath: custom })).toBe(path.resolve(custom));
    expect(CONFIG_VERSION).toBe(1);
    expect(DEFAULT_PORT_RANGE).toEqual({ start: 47820, end: 47919 });
  });

  test('premier lancement : choisit un port libre dans la plage, crée atomiquement, puis relit sans réécrire', async () => {
    const dir = makeTempDir();
    const configPath = path.join(dir, 'H-MED', 'config.json');
    const probePort = jest.fn(async (port) => port !== 47820);

    const first = await ensureLocalConfig({
      configPath,
      range: { start: 47820, end: 47830 },
      probePort,
      now: FIXED_NOW,
    });

    expect(first.created).toBe(true);
    expect(first.filePath).toBe(path.resolve(configPath));
    expect(first.config).toEqual({
      version: 1,
      port: 47821,
      createdAt: '2026-01-02T03:04:05.000Z',
    });
    expect(probePort).toHaveBeenCalledTimes(2);
    expect(probePort.mock.calls.map((call) => call[0])).toEqual([47820, 47821]);
    expect(fs.readdirSync(path.dirname(configPath))).toEqual(['config.json']);

    const raw = fs.readFileSync(configPath, 'utf8');
    expect(JSON.parse(raw)).toEqual(first.config);
    expect(Object.keys(JSON.parse(raw))).toEqual(['version', 'port', 'createdAt']);
    expect(raw).not.toMatch(/token|secret/i);

    const bytesBefore = fs.readFileSync(configPath);
    const probeAgain = jest.fn(async () => {
      throw new Error('le port ne doit pas être re-sondé quand la config est valide');
    });
    const second = await ensureLocalConfig({
      configPath,
      range: { start: 50000, end: 50010 },
      probePort: probeAgain,
      now: () => new Date('2030-01-01T00:00:00.000Z'),
    });

    expect(second.created).toBe(false);
    expect(second.config).toEqual(first.config);
    expect(second.config.port).toBe(47821);
    expect(probeAgain).not.toHaveBeenCalled();
    expect(fs.readFileSync(configPath).equals(bytesBefore)).toBe(true);
    expect(loadLocalConfig({ configPath })).toEqual(first.config);
  });

  test('findFreePort saute un port occupé, échoue sans repli si aucun port libre, et gère le port 0', async () => {
    const probe = jest.fn(async (port) => port !== 47820);
    await expect(findFreePort({ range: { start: 47820, end: 47822 }, probePort: probe })).resolves.toBe(47821);

    const occupied = await listenTcp(0);
    tcpServers.push(occupied);
    const busyPort = occupied.address().port;
    await expect(findFreePort({ range: { start: busyPort, end: busyPort } })).rejects.toMatchObject({
      code: LOCAL_CONFIG_ERROR_CODES.NO_FREE_PORT,
    });

    const ephemeral = await findFreePort({ range: { start: 0, end: 0 } });
    expect(Number.isInteger(ephemeral)).toBe(true);
    expect(ephemeral).toBeGreaterThan(0);
    expect(ephemeral).toBeLessThanOrEqual(65535);

    await expect(findFreePort({ range: { start: 50000, end: 49999 } })).rejects.toMatchObject({
      code: LOCAL_CONFIG_ERROR_CODES.INVALID,
    });
  });

  test('mode port 0 : le port attribué par l’OS est persisté, jamais 0, puis relu au redémarrage', async () => {
    const dir = makeTempDir();
    const configPath = path.join(dir, 'config.json');
    const first = await ensureLocalConfig({ configPath, port: 0 });
    expect(first.created).toBe(true);
    expect(first.config.port).toBeGreaterThan(0);
    expect(Number.isInteger(first.config.port)).toBe(true);
    expect(JSON.parse(fs.readFileSync(configPath, 'utf8')).port).toBe(first.config.port);
    expect(JSON.parse(fs.readFileSync(configPath, 'utf8')).port).not.toBe(0);

    const bytesBefore = fs.readFileSync(configPath);
    const second = await ensureLocalConfig({ configPath, port: 0 });
    expect(second.created).toBe(false);
    expect(second.config).toEqual(first.config);
    expect(fs.readFileSync(configPath).equals(bytesBefore)).toBe(true);

    const ephemeral = await ensureLocalConfig({
      configPath: path.join(dir, 'range', 'config.json'),
      range: { start: 0, end: 0 },
    });
    expect(ephemeral.config.port).toBeGreaterThan(0);
    expect(ephemeral.config.port).not.toBe(0);
  });

  test('config corrompue ou invalide : erreur explicite sans écrasement ni résidu temporaire', async () => {
    const dir = makeTempDir();
    const configPath = path.join(dir, 'config.json');
    const invalidContents = [
      '{ceci n’est pas du JSON',
      '',
      JSON.stringify({ version: 1, port: 0, createdAt: '2026-01-01T00:00:00.000Z' }),
      JSON.stringify({ version: 1, port: 65536, createdAt: '2026-01-01T00:00:00.000Z' }),
      JSON.stringify({ version: 1, port: '47820', createdAt: '2026-01-01T00:00:00.000Z' }),
      JSON.stringify({ version: 2, port: 47820, createdAt: '2026-01-01T00:00:00.000Z' }),
      JSON.stringify({ version: 1, port: 47820, createdAt: 'pas-une-date' }),
      JSON.stringify({ version: 1, port: 47820, createdAt: '2026-01-01T00:00:00.000Z', extra: true }),
    ];

    for (const content of invalidContents) {
      fs.writeFileSync(configPath, content, 'utf8');
      const before = fs.readFileSync(configPath);
      const probePort = jest.fn(async () => true);
      await expect(
        ensureLocalConfig({ configPath, range: { start: 47820, end: 47830 }, probePort })
      ).rejects.toMatchObject({ code: LOCAL_CONFIG_ERROR_CODES.CORRUPT });
      expect(fs.readFileSync(configPath).equals(before)).toBe(true);
      expect(probePort).not.toHaveBeenCalled();
      expect(fs.readdirSync(dir)).toEqual(['config.json']);
      expect(() => loadLocalConfig({ configPath })).toThrow(
        expect.objectContaining({ code: LOCAL_CONFIG_ERROR_CODES.CORRUPT })
      );
    }
  });

  test('validateLocalConfig accepte les bornes 1 et 65535 et rejette les ports invalides', () => {
    const createdAt = '2026-01-01T00:00:00.000Z';
    for (const port of [1, 47820, 65535]) {
      const config = validateLocalConfig({ version: 1, port, createdAt });
      expect(config).toEqual({ version: 1, port, createdAt });
      expect(Object.isFrozen(config)).toBe(true);
    }
    for (const port of [-1, 0, 65536, 1.5, Number.NaN, '47820', null, undefined]) {
      expect(() => validateLocalConfig({ version: 1, port, createdAt })).toThrow(
        expect.objectContaining({ code: LOCAL_CONFIG_ERROR_CODES.INVALID })
      );
    }
  });

  test('deux créations concurrentes convergent vers une seule configuration valide', async () => {
    const dir = makeTempDir();
    const configPath = path.join(dir, 'config.json');
    const probePort = async () => {
      await new Promise((resolve) => setTimeout(resolve, 10));
      return true;
    };
    const [a, b] = await Promise.all([
      ensureLocalConfig({ configPath, range: { start: 47820, end: 47830 }, probePort, now: FIXED_NOW }),
      ensureLocalConfig({ configPath, range: { start: 47820, end: 47830 }, probePort, now: FIXED_NOW }),
    ]);
    expect(a.config).toEqual(b.config);
    expect(a.config.port).toBe(47820);
    expect([a.created, b.created].sort()).toEqual([false, true]);
    expect(fs.readdirSync(dir)).toEqual(['config.json']);
  });

  test('migrateLocalPort est explicite, atomique et conserve createdAt ; config corrompue refusée', async () => {
    const dir = makeTempDir();
    const configPath = path.join(dir, 'config.json');
    const initial = await ensureLocalConfig({ configPath, port: 55123, now: FIXED_NOW });
    const probePort = jest.fn(async (port) => port === 55005);

    const migrated = await migrateLocalPort({
      configPath,
      range: { start: 55000, end: 55010 },
      probePort,
    });
    expect(migrated.changed).toBe(true);
    expect(migrated.previousPort).toBe(55123);
    expect(migrated.config).toEqual({
      version: 1,
      port: 55005,
      createdAt: initial.config.createdAt,
    });
    expect(loadLocalConfig({ configPath })).toEqual(migrated.config);
    expect(fs.readdirSync(dir)).toEqual(['config.json']);

    const same = await migrateLocalPort({ configPath, port: 55005 });
    expect(same.changed).toBe(false);
    expect(same.config.port).toBe(55005);

    fs.writeFileSync(configPath, '{corrompu', 'utf8');
    const before = fs.readFileSync(configPath);
    await expect(migrateLocalPort({ configPath, port: 55006 })).rejects.toMatchObject({
      code: LOCAL_CONFIG_ERROR_CODES.CORRUPT,
    });
    expect(fs.readFileSync(configPath).equals(before)).toBe(true);
  });
});

describe('local-server — port explicite stable, PORT_IN_USE sans repli, port 0 compatible', () => {
  function launch(options = {}) {
    const ctrl = startLocalServer({
      token: generateLocalToken(),
      logger: { error: jest.fn(), warn: jest.fn() },
      ...options,
    });
    return ctrl;
  }

  test('un port explicite libre est respecté exactement et le serveur reste sur 127.0.0.1', async () => {
    const probe = await listenTcp(0);
    const chosen = probe.address().port;
    await closeTcp(probe);
    const token = generateLocalToken();
    const ctrl = await launch({ port: chosen, token });
    controllers.push(ctrl);

    expect(ctrl.port).toBe(chosen);
    expect(ctrl.origin).toBe(`http://127.0.0.1:${chosen}`);
    expect(ctrl.server.address()).toMatchObject({ address: '127.0.0.1', port: chosen, family: 'IPv4' });
    const health = await httpGet(chosen, '/__hmed/local/health', { [LOCAL_TOKEN_HEADER]: token });
    expect(health.status).toBe(200);
  });

  test('port fourni occupé : PORT_IN_USE clair, aucun repli silencieux, config intacte', async () => {
    const dir = makeTempDir();
    const configPath = path.join(dir, 'config.json');
    const ensured = await ensureLocalConfig({ configPath, port: 0 });
    const port = ensured.config.port;
    const bytesBefore = fs.readFileSync(configPath);

    const blocker = await listenTcp(port);
    tcpServers.push(blocker);

    let caught = null;
    try {
      await launch({ port });
    } catch (error) {
      caught = error;
    }
    expect(caught).not.toBeNull();
    expect(caught.code).toBe('PORT_IN_USE');
    expect(caught.errno).toBe('EADDRINUSE');
    expect(caught.port).toBe(port);
    expect(caught.cause && caught.cause.code).toBe('EADDRINUSE');
    expect(caught.message).toContain(String(port));
    expect(controllers).toHaveLength(0);
    expect(fs.readFileSync(configPath).equals(bytesBefore)).toBe(true);

    const reloaded = await ensureLocalConfig({ configPath, port: 0 });
    expect(reloaded.created).toBe(false);
    expect(reloaded.config.port).toBe(port);
    expect(fs.readFileSync(configPath).equals(bytesBefore)).toBe(true);

    // Aucun autre port n'a été ouvert par un repli : seul le serveur bloquant écoute.
    const stillBlocked = await new Promise((resolve) => {
      const socket = net.connect({ host: '127.0.0.1', port }, () => {
        socket.end();
        resolve(true);
      });
      socket.on('error', () => resolve(false));
    });
    expect(stillBlocked).toBe(true);
  });

  test('sans port ou avec port 0 : compatibilité port éphémère et santé accessible avec jeton', async () => {
    const token = generateLocalToken();
    const omitted = await launch({ token });
    controllers.push(omitted);
    const explicitZero = await launch({ token, port: 0 });
    controllers.push(explicitZero);

    expect(omitted.port).toBeGreaterThan(0);
    expect(explicitZero.port).toBeGreaterThan(0);
    expect(omitted.origin).toBe(`http://127.0.0.1:${omitted.port}`);
    expect(explicitZero.origin).toBe(`http://127.0.0.1:${explicitZero.port}`);
    const health = await httpGet(omitted.port, '/__hmed/local/health', { [LOCAL_TOKEN_HEADER]: token });
    expect(health.status).toBe(200);
    expect(JSON.parse(health.body)).toEqual({ ok: true, mode: 'desktop' });
    const noToken = await httpGet(omitted.port, '/__hmed/local/health');
    expect(noToken.status).toBe(401);
  });

  test('valeur de port invalide : rejet INVALID_PORT sans ouvrir de socket', async () => {
    for (const port of [-1, 65536, 1.5, '47820', null, Number.NaN, true]) {
      await expect(launch({ port })).rejects.toMatchObject({ code: 'INVALID_PORT' });
    }
    expect(controllers).toHaveLength(0);
  });
});
