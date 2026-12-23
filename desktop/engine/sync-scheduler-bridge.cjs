'use strict';

/**
 * R5 — planificateur local de synchronisation D1→D2.
 * Remplace le planificateur externe par un POST interne loopback authentifié
 * (X-Cron-Secret + jeton local), uniquement vers 127.0.0.1.
 * Aucun fetch, aucun secret journalisé, aucun appel réseau au démarrage.
 */

const http = require('node:http');
const { createScheduler } = require('./scheduler.cjs');
const { LOCAL_TOKEN_HEADER } = require('../security/local-guard.cjs');

const SYNC_PATH = '/api/history/sync/auto';
const LOOPBACK_HOST = '127.0.0.1';
const DEFAULT_SYNC_HOUR = 3;
const DEFAULT_SYNC_FALLBACK_INTERVAL_MS = 6 * 60 * 60 * 1000;
const MIN_SYNC_FALLBACK_INTERVAL_MS = 1000;
const MAX_SYNC_FALLBACK_INTERVAL_MS = 2147483647;
const DEFAULT_SYNC_TIMEOUT_MS = 120000;
const MAX_SYNC_RESPONSE_BYTES = 2 * 1024 * 1024;

function codedError(code) {
  const error = new Error(code);
  error.code = code;
  return error;
}

function safeErrorCode(error) {
  const candidate = error && (error.code || error.name);
  if (typeof candidate === 'string' && /^[A-Za-z0-9_.-]{1,64}$/.test(candidate)) return candidate;
  return 'SYNC_FAILED';
}

/** HMED_SYNC_HOUR (0..23, heure locale, défaut 3) + HMED_SYNC_INTERVAL_MS (secours). */
function parseSyncConfig(env = {}) {
  const source = env && typeof env === 'object' ? env : {};
  let hour = DEFAULT_SYNC_HOUR;
  const rawHour = source.HMED_SYNC_HOUR;
  if (typeof rawHour === 'string' && /^\d{1,2}$/.test(rawHour.trim())) {
    const parsed = Number(rawHour.trim());
    if (parsed >= 0 && parsed <= 23) hour = parsed;
  } else if (Number.isInteger(rawHour) && rawHour >= 0 && rawHour <= 23) {
    hour = rawHour;
  }

  let fallbackIntervalMs = DEFAULT_SYNC_FALLBACK_INTERVAL_MS;
  const rawInterval = source.HMED_SYNC_INTERVAL_MS;
  const intervalCandidate = typeof rawInterval === 'string' && /^\d+$/.test(rawInterval.trim())
    ? Number(rawInterval.trim())
    : rawInterval;
  if (Number.isInteger(intervalCandidate)
    && intervalCandidate >= MIN_SYNC_FALLBACK_INTERVAL_MS
    && intervalCandidate <= MAX_SYNC_FALLBACK_INTERVAL_MS) {
    fallbackIntervalMs = intervalCandidate;
  }

  return Object.freeze({
    hour,
    minute: 0,
    utc: false,
    fallbackIntervalMs,
  });
}

function createSyncSchedulerBridge(options = {}) {
  const port = options.port;
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw codedError('INVALID_SYNC_PORT');
  const host = options.host === undefined ? LOOPBACK_HOST : options.host;
  if (host !== LOOPBACK_HOST) throw codedError('INVALID_SYNC_HOST');
  if (typeof options.localToken !== 'string' || options.localToken.length === 0) {
    throw codedError('INVALID_SYNC_LOCAL_TOKEN');
  }
  if (typeof options.cronSecret !== 'string' || options.cronSecret.length === 0) {
    throw codedError('INVALID_SYNC_CRON_SECRET');
  }
  const timeoutMs = options.timeoutMs === undefined ? DEFAULT_SYNC_TIMEOUT_MS : options.timeoutMs;
  if (!Number.isInteger(timeoutMs) || timeoutMs < 100 || timeoutMs > 10 * 60 * 1000) {
    throw codedError('INVALID_SYNC_TIMEOUT');
  }
  const localToken = options.localToken;
  const cronSecret = options.cronSecret;
  const env = options.env && typeof options.env === 'object' ? options.env : {};
  const config = parseSyncConfig(env);
  const onErrorCallback = typeof options.onError === 'function' ? options.onError : null;

  let inFlight = null;
  let lastRunAt = null;
  let lastResult = null;
  let lastErrorCode = null;

  function postSync() {
    return new Promise((resolve, reject) => {
      let settled = false;
      const done = (fn, value) => {
        if (settled) return;
        settled = true;
        fn(value);
      };
      const body = Buffer.from('{}', 'utf8');
      const req = http.request({
        host: LOOPBACK_HOST,
        port,
        path: SYNC_PATH,
        method: 'POST',
        headers: {
          host: `${LOOPBACK_HOST}:${port}`,
          [LOCAL_TOKEN_HEADER]: localToken,
          'X-Cron-Secret': cronSecret,
          'Content-Type': 'application/json',
          'Content-Length': String(body.length),
          Connection: 'close',
        },
      }, (res) => {
        const chunks = [];
        let size = 0;
        res.on('data', (chunk) => {
          size += chunk.length;
          if (size > MAX_SYNC_RESPONSE_BYTES) {
            req.destroy();
            done(reject, codedError('SYNC_RESPONSE_TOO_LARGE'));
            return;
          }
          chunks.push(chunk);
        });
        res.on('end', () => {
          if (settled) return;
          const status = res.statusCode || 0;
          let parsed = null;
          try {
            const text = Buffer.concat(chunks).toString('utf8');
            parsed = text.length > 0 ? JSON.parse(text) : {};
          } catch {
            done(reject, codedError('SYNC_INVALID_RESPONSE'));
            return;
          }
          if (status >= 200 && status < 300 && parsed && parsed.success !== false) {
            done(resolve, { ok: true, status, body: parsed });
          } else {
            done(reject, codedError(`SYNC_HTTP_${status}`));
          }
        });
        res.on('error', () => done(reject, codedError('SYNC_NETWORK_ERROR')));
      });
      req.setTimeout(timeoutMs, () => {
        req.destroy();
        done(reject, codedError('SYNC_TIMEOUT'));
      });
      req.on('error', () => done(reject, codedError('SYNC_NETWORK_ERROR')));
      req.end(body);
    });
  }

  function runSync() {
    if (inFlight) return Promise.resolve(Object.freeze({ executed: false, reason: 'overlap' }));
    inFlight = (async () => {
      try {
        const response = await postSync();
        lastRunAt = new Date().toISOString();
        lastErrorCode = null;
        lastResult = Object.freeze({
          executed: true,
          ok: true,
          status: response.status,
          synced: response.body.synced ?? null,
          purged: response.body.purged ?? 0,
        });
        return lastResult;
      } catch (error) {
        const code = safeErrorCode(error);
        lastRunAt = new Date().toISOString();
        lastErrorCode = code;
        lastResult = Object.freeze({ executed: true, ok: false, errorCode: code });
        throw codedError(code);
      } finally {
        inFlight = null;
      }
    })();
    return inFlight;
  }

  const scheduler = createScheduler({
    tasks: [
      {
        name: 'sync-daily',
        dailyAt: { hour: config.hour, minute: config.minute, utc: false },
        handler: () => runSync(),
      },
      {
        name: 'sync-fallback',
        intervalMs: config.fallbackIntervalMs,
        handler: () => runSync(),
      },
    ],
    now: options.now,
    timers: options.timers,
    onError: (name, error) => {
      const code = safeErrorCode(error);
      if (onErrorCallback) {
        try { onErrorCallback(name, code); } catch { /* callback de journalisation isolé */ }
      }
    },
  });

  function start() {
    scheduler.start();
    return bridge;
  }

  function stop() {
    return scheduler.stop();
  }

  function runNow(name) {
    return scheduler.runNow(name);
  }

  function getConfig() {
    return Object.freeze({ ...config });
  }

  function getState() {
    return Object.freeze({
      config: getConfig(),
      lastRunAt,
      lastResult,
      lastErrorCode,
      scheduler: scheduler.getState(),
    });
  }

  const bridge = Object.freeze({
    start,
    stop,
    runSync,
    runNow,
    getConfig,
    getState,
  });
  return bridge;
}

module.exports = {
  SYNC_PATH,
  LOOPBACK_HOST,
  DEFAULT_SYNC_HOUR,
  DEFAULT_SYNC_FALLBACK_INTERVAL_MS,
  MIN_SYNC_FALLBACK_INTERVAL_MS,
  DEFAULT_SYNC_TIMEOUT_MS,
  parseSyncConfig,
  createSyncSchedulerBridge,
};
