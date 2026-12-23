'use strict';

/**
 * Connectivité H-MED — machine d'état offline / connecting / online / degraded.
 * Sonde HTTP(S) réelle avec timeout, backoff exponentiel avec jitter.
 * Aucune dépendance Electron, aucun accès aux données locales.
 */

const http = require('node:http');
const https = require('node:https');

const STATES = Object.freeze({
  OFFLINE: 'offline',
  CONNECTING: 'connecting',
  ONLINE: 'online',
  DEGRADED: 'degraded',
});

const DEFAULT_TIMEOUT_MS = 3000;
const DEFAULT_HEALTHY_INTERVAL_MS = 30000;
const DEFAULT_DEGRADED_INTERVAL_MS = 5000;
const DEFAULT_BASE_DELAY_MS = 1000;
const DEFAULT_MAX_DELAY_MS = 60000;
const DEFAULT_JITTER_RATIO = 0.25;
const DEFAULT_FAILURE_THRESHOLD = 2;

function codedError(code) {
  const error = new Error(code);
  error.code = code;
  return error;
}

function assertPositiveNumber(value, code) {
  if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0) {
    throw codedError(code || 'INVALID_CONNECTIVITY_CONFIG');
  }
  return value;
}

function normalizeErrorCode(error) {
  const candidate = error && (error.code || error.name);
  if (typeof candidate === 'string' && /^[A-Za-z0-9_.-]{1,64}$/.test(candidate)) return candidate;
  return 'PROBE_FAILED';
}

function normalizeProbeResult(result) {
  if (typeof result === 'boolean') {
    return result ? { ok: true, degraded: false, code: null } : { ok: false, degraded: false, code: 'PROBE_FAILED' };
  }
  if (result && typeof result === 'object' && typeof result.ok === 'boolean') {
    if (result.ok) return { ok: true, degraded: result.degraded === true, code: null };
    const code = typeof result.code === 'string' && /^[A-Za-z0-9_.-]{1,64}$/.test(result.code)
      ? result.code
      : 'PROBE_FAILED';
    return { ok: false, degraded: false, code };
  }
  return { ok: false, degraded: false, code: 'PROBE_INVALID' };
}

/**
 * Backoff exponentiel plafonné, avec jitter multiplicatif dans
 * [base*(1-jitterRatio), base]. random() ∈ [0,1[ ; les bornes basses et
 * hautes restent déterministes pour les tests.
 */
function computeBackoffDelay(attempt, options = {}) {
  if (!Number.isInteger(attempt) || attempt < 1) throw codedError('INVALID_BACKOFF_ATTEMPT');
  const baseDelayMs = assertPositiveNumber(
    options.baseDelayMs === undefined ? DEFAULT_BASE_DELAY_MS : options.baseDelayMs,
    'INVALID_BACKOFF_CONFIG'
  );
  const maxDelayMs = assertPositiveNumber(
    options.maxDelayMs === undefined ? DEFAULT_MAX_DELAY_MS : options.maxDelayMs,
    'INVALID_BACKOFF_CONFIG'
  );
  const jitterRatio = options.jitterRatio === undefined ? DEFAULT_JITTER_RATIO : options.jitterRatio;
  if (typeof jitterRatio !== 'number' || !Number.isFinite(jitterRatio) || jitterRatio < 0 || jitterRatio > 1) {
    throw codedError('INVALID_BACKOFF_CONFIG');
  }
  const random = typeof options.random === 'function' ? options.random : Math.random;
  const randomValue = Math.min(1, Math.max(0, Number(random())));
  const rawDelay = Math.min(maxDelayMs, baseDelayMs * (2 ** (attempt - 1)));
  const factor = 1 - jitterRatio + jitterRatio * randomValue;
  return Math.max(0, Math.round(rawDelay * factor));
}

/**
 * Sonde HTTP(S) réelle : 2xx–4xx → joignable ; 5xx → joignable mais dégradé ;
 * erreur réseau → échec ; dépassement du délai → PROBE_TIMEOUT.
 */
function createHttpProbe(urlString, options = {}) {
  let parsed;
  try {
    parsed = new URL(urlString);
  } catch {
    throw codedError('INVALID_PROBE_URL');
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw codedError('INVALID_PROBE_URL');
  }
  const defaultTimeoutMs = assertPositiveNumber(
    options.timeoutMs === undefined ? DEFAULT_TIMEOUT_MS : options.timeoutMs,
    'INVALID_PROBE_TIMEOUT'
  );
  const transport = parsed.protocol === 'https:' ? https : http;

  return function httpProbe(context = {}) {
    return new Promise((resolve) => {
      const outerSignal = context && context.signal;
      const timeoutMs = context && Number.isFinite(context.timeoutMs) && context.timeoutMs > 0
        ? context.timeoutMs
        : defaultTimeoutMs;
      let settled = false;
      let req = null;
      let timer = null;
      const finish = (value) => {
        if (settled) return;
        settled = true;
        if (timer !== null) clearTimeout(timer);
        if (outerSignal && typeof outerSignal.removeEventListener === 'function') {
          outerSignal.removeEventListener('abort', onOuterAbort);
        }
        if (req && !req.destroyed) req.destroy();
        resolve(value);
      };
      const onOuterAbort = () => finish({ ok: false, code: 'PROBE_ABORTED' });
      if (outerSignal) {
        if (outerSignal.aborted) {
          finish({ ok: false, code: 'PROBE_ABORTED' });
          return;
        }
        if (typeof outerSignal.addEventListener === 'function') {
          outerSignal.addEventListener('abort', onOuterAbort, { once: true });
        }
      }
      timer = setTimeout(() => finish({ ok: false, code: 'PROBE_TIMEOUT' }), timeoutMs);
      try {
        req = transport.request(parsed, {
          method: 'GET',
          headers: { 'user-agent': 'H-MED-probe/1', accept: '*/*', connection: 'close' },
        }, (res) => {
          const status = res.statusCode || 0;
          res.resume();
          if (status >= 500) finish({ ok: true, degraded: true, status });
          else if (status >= 200) finish({ ok: true, degraded: false, status });
          else finish({ ok: false, code: `HTTP_${status}` });
        });
        req.on('error', () => finish({ ok: false, code: 'PROBE_FAILED' }));
        req.end();
      } catch {
        finish({ ok: false, code: 'PROBE_FAILED' });
      }
    });
  };
}

function runProbeWithTimeout(probe, { timeoutMs, signal, abortProbe, timers }) {
  return new Promise((resolve) => {
    let settled = false;
    let timer = null;
    const finish = (value) => {
      if (settled) return;
      settled = true;
      if (timer !== null) timers.clearTimeout(timer);
      resolve(value);
    };
    timer = timers.setTimeout(() => {
      timer = null;
      if (settled) return;
      settled = true;
      try { abortProbe(); } catch { /* ignore */ }
      resolve({ ok: false, degraded: false, code: 'PROBE_TIMEOUT' });
    }, timeoutMs);

    let probePromise;
    try {
      probePromise = Promise.resolve(probe({ signal, timeoutMs }));
    } catch (error) {
      probePromise = Promise.reject(error);
    }
    probePromise.then(
      (value) => finish(normalizeProbeResult(value)),
      (error) => finish({ ok: false, degraded: false, code: normalizeErrorCode(error) })
    );
  });
}

function createConnectivityMonitor(options = {}) {
  if (typeof options.probe !== 'function') throw codedError('INVALID_PROBE');
  const probe = options.probe;
  const timeoutMs = assertPositiveNumber(options.timeoutMs === undefined ? DEFAULT_TIMEOUT_MS : options.timeoutMs);
  const healthyIntervalMs = assertPositiveNumber(
    options.healthyIntervalMs === undefined ? DEFAULT_HEALTHY_INTERVAL_MS : options.healthyIntervalMs
  );
  const degradedIntervalMs = assertPositiveNumber(
    options.degradedIntervalMs === undefined ? DEFAULT_DEGRADED_INTERVAL_MS : options.degradedIntervalMs
  );
  const baseDelayMs = assertPositiveNumber(
    options.baseDelayMs === undefined ? DEFAULT_BASE_DELAY_MS : options.baseDelayMs
  );
  const maxDelayMs = assertPositiveNumber(
    options.maxDelayMs === undefined ? DEFAULT_MAX_DELAY_MS : options.maxDelayMs
  );
  const jitterRatio = options.jitterRatio === undefined ? DEFAULT_JITTER_RATIO : options.jitterRatio;
  if (typeof jitterRatio !== 'number' || !Number.isFinite(jitterRatio) || jitterRatio < 0 || jitterRatio > 1) {
    throw codedError('INVALID_CONNECTIVITY_CONFIG');
  }
  const failureThreshold = options.failureThreshold === undefined
    ? DEFAULT_FAILURE_THRESHOLD
    : options.failureThreshold;
  if (!Number.isInteger(failureThreshold) || failureThreshold < 1) {
    throw codedError('INVALID_CONNECTIVITY_CONFIG');
  }
  const slowThresholdMs = options.slowThresholdMs === undefined ? 0 : options.slowThresholdMs;
  if (typeof slowThresholdMs !== 'number' || !Number.isFinite(slowThresholdMs) || slowThresholdMs < 0) {
    throw codedError('INVALID_CONNECTIVITY_CONFIG');
  }
  const now = typeof options.now === 'function' ? options.now : Date.now;
  const random = typeof options.random === 'function' ? options.random : Math.random;
  const timers = options.timers && typeof options.timers === 'object' ? options.timers : {};
  const setTimer = typeof timers.setTimeout === 'function'
    ? timers.setTimeout
    : (fn, ms) => setTimeout(fn, ms);
  const clearTimer = typeof timers.clearTimeout === 'function'
    ? timers.clearTimeout
    : (id) => clearTimeout(id);
  const onStateChange = typeof options.onStateChange === 'function' ? options.onStateChange : null;
  const timerApi = { setTimeout: setTimer, clearTimeout: clearTimer };

  let state = STATES.OFFLINE;
  let failures = 0;
  let lastCheckedAt = null;
  let lastErrorCode = null;
  let nextCheckDelayMs = null;
  let started = false;
  let stopped = false;
  let timer = null;
  let inFlight = null;
  let abortController = null;
  let stopPromise = null;

  function currentMs() {
    const value = Number(now());
    if (!Number.isFinite(value)) throw codedError('INVALID_CLOCK');
    return value;
  }

  function snapshot() {
    return Object.freeze({
      state,
      failures,
      lastCheckedAt,
      lastErrorCode,
      nextCheckDelayMs,
    });
  }

  function setState(nextState, change) {
    const previous = state;
    state = nextState;
    if (previous !== nextState && onStateChange) {
      try {
        onStateChange(Object.freeze({
          previous,
          state: nextState,
          failures,
          at: currentMs(),
          ...(change || {}),
        }));
      } catch { /* un observateur défaillant ne casse pas la machine */ }
    }
  }

  function clearScheduledTimer() {
    if (timer !== null) {
      clearTimer(timer);
      timer = null;
    }
    nextCheckDelayMs = null;
  }

  function scheduleNext(delay) {
    clearScheduledTimer();
    if (stopped) return;
    nextCheckDelayMs = Math.max(0, Math.round(delay));
    timer = setTimer(() => {
      timer = null;
      nextCheckDelayMs = null;
      if (stopped) return;
      runCheck(false).catch(() => {});
    }, nextCheckDelayMs);
  }

  function runCheck(manual) {
    if (inFlight) return inFlight;
    clearScheduledTimer();
    if (state === STATES.OFFLINE) {
      setState(STATES.CONNECTING);
    } else if (manual && state === STATES.DEGRADED) {
      setState(STATES.CONNECTING);
    }
    const reachableAtProbeStart = state === STATES.ONLINE || state === STATES.DEGRADED;
    const startedMs = currentMs();
    const controller = new AbortController();
    abortController = controller;

    const promise = (async () => {
      const result = await runProbeWithTimeout(probe, {
        timeoutMs,
        signal: controller.signal,
        abortProbe: () => controller.abort(),
        timers: timerApi,
      });
      lastCheckedAt = currentMs();
      if (stopped) {
        state = STATES.OFFLINE;
        return snapshot();
      }
      let nextDelay;
      if (result.ok) {
        failures = 0;
        lastErrorCode = null;
        const elapsed = lastCheckedAt - startedMs;
        const isDegraded = result.degraded === true
          || (slowThresholdMs > 0 && elapsed > slowThresholdMs);
        setState(isDegraded ? STATES.DEGRADED : STATES.ONLINE);
        nextDelay = isDegraded ? degradedIntervalMs : healthyIntervalMs;
      } else {
        failures += 1;
        lastErrorCode = result.code || 'PROBE_FAILED';
        const holdDegraded = reachableAtProbeStart && failures < failureThreshold;
        setState(holdDegraded ? STATES.DEGRADED : STATES.OFFLINE, { cause: lastErrorCode });
        nextDelay = computeBackoffDelay(failures, {
          baseDelayMs,
          maxDelayMs,
          jitterRatio,
          random,
        });
      }
      scheduleNext(nextDelay);
      return snapshot();
    })();

    inFlight = promise;
    promise.finally(() => {
      if (inFlight === promise) inFlight = null;
      if (abortController === controller) abortController = null;
    });
    return promise;
  }

  function start() {
    if (stopped) return Promise.reject(codedError('MONITOR_STOPPED'));
    if (started) return inFlight || Promise.resolve(snapshot());
    started = true;
    return checkNow();
  }

  function checkNow() {
    if (stopped) return Promise.reject(codedError('MONITOR_STOPPED'));
    return runCheck(true);
  }

  function stop() {
    if (stopPromise) return stopPromise;
    stopped = true;
    started = false;
    clearScheduledTimer();
    if (abortController) abortController.abort();
    stopPromise = (async () => {
      if (inFlight) {
        try { await inFlight; } catch { /* ignore */ }
      }
      clearScheduledTimer();
      state = STATES.OFFLINE;
      return snapshot();
    })();
    return stopPromise;
  }

  return Object.freeze({
    start,
    stop,
    checkNow,
    getState: snapshot,
  });
}

module.exports = {
  STATES,
  DEFAULT_TIMEOUT_MS,
  computeBackoffDelay,
  createHttpProbe,
  createConnectivityMonitor,
};
