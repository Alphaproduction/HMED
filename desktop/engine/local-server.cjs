'use strict';

/**
 * Moteur local H-MED — serveur HTTP minimal sur 127.0.0.1:<port>.
 *
 * - Garde locale obligatoire (jeton 256 bits, Host/Origin exacts, aucune CORS).
 * - Port explicite stable (options.port, persisté par local-config.cjs) :
 *   s'il est occupé, rejet PORT_IN_USE sans repli silencieux ni changement de
 *   port (l'origine localStorage/IndexedDB doit rester stable).
 * - Compatibilité : options.port absent ou 0 => port éphémère attribué par l'OS.
 * - Reçoit l'application Hono via une factory injectée : voir README desktop
 *   pour le branchement de src/index.tsx (bundle CJS exportant createApp/default).
 * - Sert les fichiers statiques sous staticDir avec blocage de traversée.
 * - En mode utilityProcess Electron, attend le jeton par message mémoire
 *   (process.parentPort), jamais par argv, environnement ou fichier.
 */

const fs = require('node:fs');
const fsp = require('node:fs/promises');
const http = require('node:http');
const path = require('node:path');
const {
  LOCAL_TOKEN_HEADER,
  DEFAULT_TOKEN_TTL_MS,
  createLocalGuard,
} = require('../security/local-guard.cjs');

const LOOPBACK_HOST = '127.0.0.1';
const HEALTH_PATH = '/__hmed/local/health';
const PORT_IN_USE_CODE = 'PORT_IN_USE';
const DEFAULT_MAX_BODY_BYTES = 1024 * 1024;
const MAX_BODY_BYTES_LIMIT = 64 * 1024 * 1024;
const BOOTSTRAP_PAGE = '<!doctype html><html lang="fr"><head><meta charset="utf-8"><title>H-MED Desktop</title></head>'
  + '<body><p>H-MED Desktop — moteur applicatif non branché.</p></body></html>';

const HOP_BY_HOP_HEADERS = new Set([
  'connection',
  'keep-alive',
  'proxy-authenticate',
  'proxy-authorization',
  'te',
  'trailer',
  'transfer-encoding',
  'upgrade',
]);

const MIME_TYPES = Object.freeze({
  '.html': 'text/html; charset=utf-8',
  '.htm': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.cjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.map': 'application/json; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.md': 'text/plain; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.otf': 'font/otf',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.pdf': 'application/pdf',
  '.wasm': 'application/wasm',
});

function codedError(code) {
  const error = new Error(code);
  error.code = code;
  return error;
}

function safeErrorCode(error) {
  const candidate = error && (error.code || error.name);
  if (typeof candidate === 'string' && /^[A-Za-z0-9_.-]{1,64}$/.test(candidate)) {
    return candidate;
  }
  return 'INTERNAL_ERROR';
}

function writeJson(res, status, payload) {
  if (res.headersSent || res.writableEnded) return;
  const body = Buffer.from(JSON.stringify(payload), 'utf8');
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Content-Length', String(body.length));
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.end(body);
}

function contentTypeFor(filePath) {
  return MIME_TYPES[path.extname(filePath).toLowerCase()] || 'application/octet-stream';
}

/**
 * Résout un chemin statique de façon stricte. Les segments dangereux sont
 * détectés sur le chemin BRUT avant toute normalisation d'URL, puis le fichier
 * réel est vérifié (realpath) sous la racine réelle.
 *
 * @returns {Promise<{kind:'ok', filePath:string, size:number, contentType:string}|{kind:'forbidden'}|{kind:'not_found'}>}
 */
async function resolveStaticPath(staticRootReal, rawTarget) {
  if (typeof rawTarget !== 'string' || !rawTarget.startsWith('/')) return { kind: 'forbidden' };
  const rawPath = rawTarget.split(/[?#]/, 1)[0];
  if (rawPath.includes('\\') || /%5c|%2f|%00/i.test(rawPath)) return { kind: 'forbidden' };
  let decoded;
  try {
    decoded = decodeURIComponent(rawPath);
  } catch {
    return { kind: 'forbidden' };
  }
  if (decoded.includes('\\') || decoded.includes('\0') || decoded.includes(':')) {
    return { kind: 'forbidden' };
  }
  const segments = decoded.split('/');
  for (const segment of segments) {
    if (!segment) continue;
    if (segment.startsWith('.') || /[. ]$/.test(segment)) return { kind: 'forbidden' };
  }
  const relativePath = decoded.replace(/^\/+/, '');
  if (!relativePath) return { kind: 'not_found' };

  async function probe(rel) {
    const candidate = path.resolve(staticRootReal, rel);
    const relativeCandidate = path.relative(staticRootReal, candidate);
    if (!relativeCandidate || relativeCandidate.startsWith('..') || path.isAbsolute(relativeCandidate)) {
      return { kind: 'forbidden' };
    }
    try {
      const realPath = await fsp.realpath(candidate);
      const realRelative = path.relative(staticRootReal, realPath);
      if (!realRelative || realRelative.startsWith('..') || path.isAbsolute(realRelative)) {
        return { kind: 'forbidden' };
      }
      const stat = await fsp.stat(realPath);
      if (!stat.isFile()) return { kind: 'not_found' };
      return { kind: 'ok', filePath: realPath, size: stat.size, contentType: contentTypeFor(realPath) };
    } catch (error) {
      if (error && (error.code === 'ENOENT' || error.code === 'ENOTDIR')) return { kind: 'not_found' };
      return { kind: 'forbidden' };
    }
  }

  const direct = await probe(relativePath);
  if (direct.kind !== 'not_found') return direct;
  // Cloudflare Pages sert /static/login depuis login.html ; le moteur local doit conserver ce contrat.
  if (path.extname(relativePath) === '') {
    const htmlFallback = await probe(relativePath + '.html');
    if (htmlFallback.kind === 'ok') return htmlFallback;
  }
  return direct;
}

function readBody(req, maxBodyBytes) {
  return new Promise((resolve, reject) => {
    const declaredLength = Number(req.headers['content-length']);
    if (Number.isFinite(declaredLength) && declaredLength > maxBodyBytes) {
      req.resume();
      reject(codedError('BODY_TOO_LARGE'));
      return;
    }
    const chunks = [];
    let total = 0;
    let settled = false;
    const finish = (fn, value) => {
      if (settled) return;
      settled = true;
      fn(value);
    };
    req.on('data', (chunk) => {
      total += chunk.length;
      if (total > maxBodyBytes) {
        req.resume();
        finish(reject, codedError('BODY_TOO_LARGE'));
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => finish(resolve, Buffer.concat(chunks)));
    req.on('error', () => finish(reject, codedError('BODY_READ_FAILED')));
    req.on('aborted', () => finish(reject, codedError('BODY_ABORTED')));
  });
}

function toWebHeaders(nodeHeaders, port) {
  const headers = new Headers();
  for (const [key, value] of Object.entries(nodeHeaders || {})) {
    const lower = key.toLowerCase();
    if (lower === 'host' || lower === LOCAL_TOKEN_HEADER || HOP_BY_HOP_HEADERS.has(lower)) continue;
    if (value === undefined) continue;
    if (Array.isArray(value)) {
      for (const item of value) headers.append(key, String(item));
    } else {
      headers.set(key, String(value));
    }
  }
  headers.set('host', `${LOOPBACK_HOST}:${port}`);
  return headers;
}

function copyResponseHeaders(res, response) {
  const setCookies = typeof response.headers.getSetCookie === 'function'
    ? response.headers.getSetCookie()
    : [];
  for (const [key, value] of response.headers.entries()) {
    const lower = key.toLowerCase();
    if (lower === 'set-cookie') continue;
    if (lower.startsWith('access-control-') || HOP_BY_HOP_HEADERS.has(lower)) continue;
    if (lower === LOCAL_TOKEN_HEADER) continue;
    res.setHeader(key, value);
  }
  if (setCookies.length > 0) res.setHeader('set-cookie', setCookies);
}

function normalizeApp(app) {
  if (!app) return null;
  if (typeof app === 'function') {
    return (request, env, ctx) => app(request, env, ctx);
  }
  if (typeof app.fetch === 'function') {
    return (request, env, ctx) => app.fetch(request, env, ctx);
  }
  throw codedError('INVALID_APP');
}

function serveStatic(req, res, resolved, logger) {
  res.statusCode = 200;
  res.setHeader('Content-Type', resolved.contentType);
  res.setHeader('Content-Length', String(resolved.size));
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('Cross-Origin-Resource-Policy', 'same-origin');
  if (req.method === 'HEAD') {
    res.end();
    return;
  }
  const stream = fs.createReadStream(resolved.filePath);
  stream.on('error', () => {
    if (logger && typeof logger.error === 'function') logger.error('static_read_error');
    if (!res.headersSent) writeJson(res, 404, { success: false, error: 'Not Found' });
    else res.destroy();
  });
  res.on('close', () => stream.destroy());
  stream.pipe(res);
}

/**
 * Démarre le serveur local. Toutes les dépendances sont injectables.
 * @param {object} options
 * @param {string|Buffer} options.token jeton 256 bits (mémoire uniquement)
 * @param {string} [options.staticDir]
 * @param {function|object} [options.appFactory] ({env}) => Hono app | Hono app
 * @param {object} [options.env] bindings transmis à la factory et à app.fetch
 * @param {number} [options.ttlMs]
 * @param {() => number} [options.now]
 * @param {number} [options.maxBodyBytes]
 * @param {number} [options.port=0] port loopback fixe 1..65535, ou 0/absent pour un port éphémère
 * @param {{error?: Function}} [options.logger]
 */
async function startLocalServer(options = {}) {
  debugLog('startLocalServer enter');
  const guard = createLocalGuard({
    token: options.token,
    ttlMs: options.ttlMs === undefined ? DEFAULT_TOKEN_TTL_MS : options.ttlMs,
    now: options.now,
  });

  const requestedPort = options.port === undefined ? 0 : options.port;
  if (!Number.isInteger(requestedPort) || requestedPort < 0 || requestedPort > 65535) {
    throw codedError('INVALID_PORT');
  }

  let staticRootReal = null;
  if (options.staticDir !== undefined && options.staticDir !== null) {
    if (typeof options.staticDir !== 'string' || options.staticDir.length === 0) {
      throw codedError('INVALID_STATIC_DIR');
    }
    try {
      const real = await fsp.realpath(options.staticDir);
      const stat = await fsp.stat(real);
      if (!stat.isDirectory()) throw codedError('INVALID_STATIC_DIR');
      staticRootReal = real;
    } catch (error) {
      if (error && error.code === 'INVALID_STATIC_DIR') throw error;
      throw codedError('INVALID_STATIC_DIR');
    }
  }

  const maxBodyBytes = options.maxBodyBytes === undefined
    ? DEFAULT_MAX_BODY_BYTES
    : options.maxBodyBytes;
  if (!Number.isInteger(maxBodyBytes) || maxBodyBytes < 1 || maxBodyBytes > MAX_BODY_BYTES_LIMIT) {
    throw codedError('INVALID_BODY_LIMIT');
  }

  const env = options.env && typeof options.env === 'object' ? options.env : {};
  const logger = options.logger && typeof options.logger === 'object' ? options.logger : null;
  let app = null;
  if (typeof options.appFactory === 'function' && typeof options.appFactory.fetch !== 'function') {
    app = await options.appFactory({ env });
  } else if (options.appFactory !== undefined) {
    app = options.appFactory;
  }
  let fetchApp = null;
  if (app !== null && app !== undefined) fetchApp = normalizeApp(app);

  const executionCtx = {
    waitUntil(promise) {
      if (promise && typeof promise.then === 'function') {
        Promise.resolve(promise).catch((error) => {
          if (logger && typeof logger.error === 'function') {
            logger.error('wait_until_error', { code: safeErrorCode(error) });
          }
        });
      }
    },
    passThroughOnException() {},
  };

  function logAppError(error) {
    if (logger && typeof logger.error === 'function') {
      logger.error('local_app_error', { code: safeErrorCode(error) });
    }
  }

  debugLog('creating http server; staticRoot=' + Boolean(staticRootReal) + ' hasApp=' + Boolean(fetchApp));
  const server = http.createServer((req, res) => {
    handleRequest(req, res).catch((error) => {
      logAppError(error);
      if (!res.headersSent) writeJson(res, 500, { success: false, error: 'Erreur interne' });
      else res.destroy();
    });
  });
  server.keepAliveTimeout = 5000;
  server.headersTimeout = 15000;
  server.requestTimeout = 30000;
  server.maxHeadersCount = 100;

  async function handleRequest(req, res) {
    const { port } = server.address();
    const verdict = guard.verify(req, { port });
    if (!verdict.ok) {
      req.resume();
      res.setHeader('Connection', 'close');
      writeJson(res, verdict.status, { success: false, error: verdict.error });
      return;
    }

    if (req.url === HEALTH_PATH) {
      if (req.method !== 'GET' && req.method !== 'HEAD') {
        writeJson(res, 405, { success: false, error: 'Méthode non autorisée' });
        return;
      }
      writeJson(res, 200, { ok: true, mode: 'desktop' });
      return;
    }

    const rawTarget = typeof req.url === 'string' ? req.url : '';
    if (!rawTarget.startsWith('/')) {
      writeJson(res, 400, { success: false, error: 'Requête invalide' });
      return;
    }
    const pathOnly = rawTarget.split(/[?#]/, 1)[0];
    const isApiPath = pathOnly === '/api' || pathOnly.startsWith('/api/');

    if ((req.method === 'GET' || req.method === 'HEAD') && staticRootReal && !isApiPath) {
      const resolved = await resolveStaticPath(staticRootReal, rawTarget);
      if (resolved.kind === 'forbidden') {
        writeJson(res, 400, { success: false, error: 'Requête invalide' });
        return;
      }
      if (resolved.kind === 'ok') {
        serveStatic(req, res, resolved, logger);
        return;
      }
      if (!fetchApp && pathOnly === '/') {
        const index = await resolveStaticPath(staticRootReal, '/index.html');
        if (index.kind === 'ok') {
          serveStatic(req, res, index, logger);
          return;
        }
      }
    }

    if (!fetchApp) {
      if (isApiPath) {
        writeJson(res, 503, { success: false, error: 'Moteur applicatif indisponible' });
        return;
      }
      if (pathOnly === '/' && (req.method === 'GET' || req.method === 'HEAD')) {
        const page = Buffer.from(BOOTSTRAP_PAGE, 'utf8');
        res.statusCode = 200;
        res.setHeader('Content-Type', 'text/html; charset=utf-8');
        res.setHeader('Content-Length', String(page.length));
        res.setHeader('Content-Security-Policy', "default-src 'none'; base-uri 'none'; frame-ancestors 'none'");
        res.setHeader('X-Content-Type-Options', 'nosniff');
        res.setHeader('Cache-Control', 'no-store');
        res.end(req.method === 'HEAD' ? undefined : page);
        return;
      }
      writeJson(res, 404, { success: false, error: 'Not Found' });
      return;
    }

    let body;
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      try {
        body = await readBody(req, maxBodyBytes);
      } catch (error) {
        const code = error && error.code;
        if (code === 'BODY_TOO_LARGE') {
          res.setHeader('Connection', 'close');
          writeJson(res, 413, { success: false, error: 'Contenu trop volumineux' });
        } else {
          writeJson(res, 400, { success: false, error: 'Requête invalide' });
        }
        return;
      }
    }

    let response;
    try {
      const webRequest = new Request(`http://${LOOPBACK_HOST}:${port}${rawTarget}`, {
        method: req.method,
        headers: toWebHeaders(req.headers, port),
        body: body && body.length > 0 ? body : undefined,
      });
      response = await fetchApp(webRequest, env, executionCtx);
      if (!(response instanceof Response)) throw codedError('INVALID_APP_RESPONSE');
    } catch (error) {
      logAppError(error);
      writeJson(res, 500, { success: false, error: 'Erreur interne' });
      return;
    }

    res.statusCode = response.status;
    copyResponseHeaders(res, response);
    if (req.method === 'HEAD' || response.status === 204 || response.status === 304) {
      res.end();
      return;
    }
    try {
      const payload = Buffer.from(await response.arrayBuffer());
      res.end(payload);
    } catch (error) {
      logAppError(error);
      if (!res.headersSent) writeJson(res, 500, { success: false, error: 'Erreur interne' });
      else res.destroy();
    }
  }

  debugLog('about to listen port=' + requestedPort);
  await new Promise((resolve, reject) => {
    const onError = (error) => {
      debugLog('listen error ' + (error && (error.code || error.message)));
      server.removeListener('listening', onListening);
      if (error && error.code === 'EADDRINUSE') {
        const portError = new Error(
          `Port loopback ${requestedPort} déjà utilisé (${PORT_IN_USE_CODE})`
        );
        portError.code = PORT_IN_USE_CODE;
        portError.errno = 'EADDRINUSE';
        portError.port = requestedPort;
        portError.cause = error;
        reject(portError);
        return;
      }
      reject(error);
    };
    const onListening = () => {
      server.removeListener('error', onError);
      resolve();
    };
    server.once('error', onError);
    server.once('listening', onListening);
    server.listen(requestedPort, LOOPBACK_HOST);
  });

  debugLog('listen promise resolved');
  const address = server.address();
  if (!address || address.address !== LOOPBACK_HOST
    || (requestedPort !== 0 && address.port !== requestedPort)) {
    server.close();
    throw codedError('INVALID_BIND_ADDRESS');
  }
  const port = address.port;
  const origin = `http://${LOOPBACK_HOST}:${port}`;
  let closed = false;

  function close() {
    if (closed) return Promise.resolve();
    closed = true;
    return new Promise((resolve) => {
      server.close(() => resolve());
      if (typeof server.closeAllConnections === 'function') server.closeAllConnections();
    });
  }

  const controller = {
    port,
    origin,
    url: origin,
    tokenHeader: LOCAL_TOKEN_HEADER,
    guard,
    server,
    address: Object.freeze({ host: LOOPBACK_HOST, port }),
    close,
  };
  if (options.onReady) options.onReady(controller);
  return controller;
}

function loadAppFromModule(appModulePath, exportName) {
  let mod;
  try {
    // eslint-disable-next-line global-require, import/no-dynamic-require
    mod = require(appModulePath);
  } catch {
    throw codedError('APP_MODULE_LOAD_FAILED');
  }
  let candidate;
  if (exportName) candidate = mod && mod[exportName];
  else if (mod && typeof mod.createApp === 'function') candidate = mod.createApp;
  else if (mod && mod.default !== undefined) candidate = mod.default;
  else candidate = mod;
  if (candidate && typeof candidate === 'object' && typeof candidate.fetch === 'function') {
    return candidate;
  }
  if (typeof candidate === 'function') return candidate;
  throw codedError('INVALID_APP_MODULE');
}

function debugLog(message) {
  if (!process.env.HMED_DEBUG_LOG) return;
  try { fs.appendFileSync(process.env.HMED_DEBUG_LOG, new Date().toISOString() + ' [engine] ' + message + '\n', 'utf8'); } catch { /* debug */ }
}

function runAsUtilityProcess() {
  const parentPort = process.parentPort;
  debugLog('runAsUtilityProcess start pid=' + process.pid + ' parentPort=' + typeof parentPort + ' send=' + typeof process.send);
  const hasElectronParent = parentPort
    && typeof parentPort.on === 'function'
    && typeof parentPort.postMessage === 'function';
  const hasNodeParent = typeof process.send === 'function' && typeof process.on === 'function';
  debugLog('hasElectronParent=' + hasElectronParent + ' hasNodeParent=' + hasNodeParent);
  if (!hasElectronParent && !hasNodeParent) {
    process.stderr.write('local-server.cjs doit être lancé comme utilityProcess avec un message hmed:init\n');
    process.exitCode = 2;
    return;
  }
  let started = false;
  let controller = null;
  let localDatabases = null;
  const send = (message) => {
    try {
      if (hasElectronParent) parentPort.postMessage(message);
      else process.send(message);
    } catch {
      // Le parent est probablement déjà terminé.
    }
  };
  const handleInit = async (message) => {
    if (started || !message || message.type !== 'hmed:init') return;
    started = true;
    debugLog('handleInit received keys=' + Object.keys(message).join(','));
    try {
      let appFactory;
      if (message.appModulePath) {
        appFactory = loadAppFromModule(message.appModulePath, message.exportName);
      }
      let appEnv = message.appEnv && typeof message.appEnv === 'object' ? { ...message.appEnv } : {};
      if (typeof message.dataDir === 'string' && message.dataDir.length > 0) {
        // Bases locales separees ex-D1 / ex-D2, migrees baseline avant ouverture au serveur.
        debugLog('requiring storage modules');
        const { openLocalDatabases } = require('../storage/databases.cjs');
        const { applyProductionMigrations, applyHistoryMigrations } = require('../storage/migrations.cjs');
        debugLog('opening local databases at ' + message.dataDir);
        localDatabases = openLocalDatabases({ dataDir: message.dataDir });
        debugLog('local databases opened');
        debugLog('applying production migrations');
        applyProductionMigrations(localDatabases.productionDb);
        debugLog('production migrations applied; applying history');
        applyHistoryMigrations(localDatabases.historyDb);
        debugLog('history migrations applied');
        appEnv = { ...appEnv, DB: localDatabases.DB, D2: localDatabases.D2, LOCAL_MODE: 'true' };
      }
      controller = await startLocalServer({
        token: message.token,
        ttlMs: message.ttlMs,
        port: message.port,
        staticDir: message.staticDir,
        appFactory,
        env: appEnv,
      });
      debugLog('local server started port=' + controller.port);
      send({ type: 'hmed:ready', port: controller.port });
      debugLog('ready message posted');
    } catch (error) {
      debugLog('handleInit error ' + (error && (error.code || error.message)));
      send({ type: 'hmed:error', code: safeErrorCode(error) });
    }
  };
  const shutdown = () => {
    debugLog('shutdown called controller=' + Boolean(controller));
    if (controller) controller.close().catch(() => {});
    if (localDatabases) {
      try { localDatabases.close(); } catch { /* fermeture best-effort */ }
      localDatabases = null;
    }
  };
  if (hasElectronParent) {
    parentPort.on('message', (event) => {
      const data = event && event.data !== undefined ? event.data : event;
      debugLog('parentPort message event keys=' + Object.keys(event || {}).join(','));
      handleInit(data).catch(() => {});
    });
    parentPort.on('close', shutdown);
  } else {
    process.on('message', (message) => { handleInit(message).catch(() => {}); });
    process.on('disconnect', shutdown);
  }
  process.on('SIGTERM', shutdown);
}

if (require.main === module) runAsUtilityProcess();

module.exports = {
  LOOPBACK_HOST,
  HEALTH_PATH,
  PORT_IN_USE_CODE,
  startLocalServer,
  resolveStaticPath,
};
