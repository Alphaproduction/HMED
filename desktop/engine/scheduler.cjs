'use strict';

/**
 * Planificateur local H-MED — remplace planificateur local H-MED pour les tâches locales.
 * - Planification par intervalle ou quotidienne (heure locale ou UTC).
 * - Callback async attendu, jamais de chevauchement pour une même tâche.
 * - Arrêt propre : timers annulés, tâches en cours attendues.
 */

const MAX_TIMEOUT_MS = 2147483647;
const SCHEDULER_ERROR_CODES = Object.freeze({
  INVALID_CONFIG: 'SCHEDULER_INVALID_CONFIG',
  UNKNOWN_TASK: 'SCHEDULER_UNKNOWN_TASK',
  STOPPED: 'SCHEDULER_STOPPED',
});

function codedError(code) {
  const error = new Error(code);
  error.code = code;
  return error;
}

function validateDailyAt(dailyAt) {
  if (!dailyAt || typeof dailyAt !== 'object' || Array.isArray(dailyAt)) {
    throw codedError(SCHEDULER_ERROR_CODES.INVALID_CONFIG);
  }
  const { hour, minute } = dailyAt;
  if (!Number.isInteger(hour) || hour < 0 || hour > 23) {
    throw codedError(SCHEDULER_ERROR_CODES.INVALID_CONFIG);
  }
  if (!Number.isInteger(minute) || minute < 0 || minute > 59) {
    throw codedError(SCHEDULER_ERROR_CODES.INVALID_CONFIG);
  }
  if (dailyAt.utc !== undefined && typeof dailyAt.utc !== 'boolean') {
    throw codedError(SCHEDULER_ERROR_CODES.INVALID_CONFIG);
  }
  return { hour, minute, utc: dailyAt.utc === true };
}

function computeNextDailyRun(from, dailyAt) {
  const spec = validateDailyAt(dailyAt);
  const date = from instanceof Date ? from : new Date(from);
  const fromMs = date.getTime();
  if (!Number.isFinite(fromMs)) throw codedError(SCHEDULER_ERROR_CODES.INVALID_CONFIG);

  if (spec.utc) {
    const year = date.getUTCFullYear();
    const month = date.getUTCMonth();
    const day = date.getUTCDate();
    let candidate = Date.UTC(year, month, day, spec.hour, spec.minute, 0, 0);
    if (candidate <= fromMs) candidate = Date.UTC(year, month, day + 1, spec.hour, spec.minute, 0, 0);
    return new Date(candidate);
  }
  const year = date.getFullYear();
  const month = date.getMonth();
  const day = date.getDate();
  let candidate = new Date(year, month, day, spec.hour, spec.minute, 0, 0).getTime();
  if (candidate <= fromMs) candidate = new Date(year, month, day + 1, spec.hour, spec.minute, 0, 0).getTime();
  return new Date(candidate);
}

function validateTaskSpec(task, seenNames) {
  if (!task || typeof task !== 'object' || Array.isArray(task)) {
    throw codedError(SCHEDULER_ERROR_CODES.INVALID_CONFIG);
  }
  if (typeof task.name !== 'string' || task.name.trim().length === 0 || task.name.length > 64) {
    throw codedError(SCHEDULER_ERROR_CODES.INVALID_CONFIG);
  }
  if (seenNames.has(task.name)) throw codedError(SCHEDULER_ERROR_CODES.INVALID_CONFIG);
  if (typeof task.handler !== 'function') throw codedError(SCHEDULER_ERROR_CODES.INVALID_CONFIG);
  if (task.runImmediately !== undefined && typeof task.runImmediately !== 'boolean') {
    throw codedError(SCHEDULER_ERROR_CODES.INVALID_CONFIG);
  }
  const hasInterval = task.intervalMs !== undefined;
  const hasDaily = task.dailyAt !== undefined;
  if (hasInterval === hasDaily) throw codedError(SCHEDULER_ERROR_CODES.INVALID_CONFIG);

  let intervalMs = null;
  let dailyAt = null;
  if (hasInterval) {
    if (!Number.isFinite(task.intervalMs)
      || task.intervalMs <= 0
      || task.intervalMs > MAX_TIMEOUT_MS) {
      throw codedError(SCHEDULER_ERROR_CODES.INVALID_CONFIG);
    }
    intervalMs = Math.floor(task.intervalMs);
    if (intervalMs < 1) throw codedError(SCHEDULER_ERROR_CODES.INVALID_CONFIG);
  } else {
    dailyAt = validateDailyAt(task.dailyAt);
  }
  seenNames.add(task.name);
  return {
    name: task.name,
    handler: task.handler,
    intervalMs,
    dailyAt,
    runImmediately: task.runImmediately === true,
  };
}

function createScheduler(options = {}) {
  if (!Array.isArray(options.tasks)) throw codedError(SCHEDULER_ERROR_CODES.INVALID_CONFIG);
  const now = typeof options.now === 'function' ? options.now : Date.now;
  const timers = options.timers && typeof options.timers === 'object' ? options.timers : {};
  const setTimer = typeof timers.setTimeout === 'function'
    ? timers.setTimeout
    : (fn, ms) => setTimeout(fn, ms);
  const clearTimer = typeof timers.clearTimeout === 'function'
    ? timers.clearTimeout
    : (id) => clearTimeout(id);
  const onError = typeof options.onError === 'function' ? options.onError : null;
  const onOverlap = typeof options.onOverlap === 'function' ? options.onOverlap : null;

  function currentMs() {
    const value = Number(now());
    if (!Number.isFinite(value)) throw codedError(SCHEDULER_ERROR_CODES.INVALID_CONFIG);
    return value;
  }

  const seenNames = new Set();
  const tasks = options.tasks.map((spec) => {
    const validated = validateTaskSpec(spec, seenNames);
    return {
      ...validated,
      running: false,
      timer: null,
      inFlight: null,
      runCount: 0,
      failureCount: 0,
      skippedOverlaps: 0,
      lastStartedAt: null,
      lastFinishedAt: null,
      lastErrorCode: null,
    };
  });

  let started = false;
  let stopped = false;
  let stopPromise = null;

  function nextDelay(task) {
    if (task.intervalMs !== null) return task.intervalMs;
    const current = currentMs();
    const next = computeNextDailyRun(new Date(current), task.dailyAt).getTime();
    return Math.max(1, next - current);
  }

  function arm(task, delay) {
    if (!started || stopped) return;
    if (task.timer !== null) {
      clearTimer(task.timer);
      task.timer = null;
    }
    task.timer = setTimer(() => {
      task.timer = null;
      if (!started || stopped) return;
      execute(task, 'schedule');
    }, delay);
  }

  function execute(task, trigger) {
    if (task.running) {
      task.skippedOverlaps += 1;
      if (onOverlap) {
        try { onOverlap({ name: task.name, trigger, at: currentMs() }); } catch { /* ignore */ }
      }
      return Promise.resolve({ executed: false, reason: 'overlap' });
    }
    task.running = true;
    task.runCount += 1;
    task.lastStartedAt = currentMs();
    const runPromise = (async () => {
      try {
        const result = await task.handler(Object.freeze({ name: task.name, trigger }));
        task.lastErrorCode = null;
        return { executed: true, ok: true, result };
      } catch (error) {
        task.failureCount += 1;
        const candidate = error && (error.code || error.name);
        task.lastErrorCode = typeof candidate === 'string' && candidate.length <= 64
          ? candidate
          : 'TASK_ERROR';
        if (onError) {
          try { onError(task.name, error); } catch { /* ignore */ }
        }
        return { executed: true, ok: false, errorCode: task.lastErrorCode };
      } finally {
        task.running = false;
        task.lastFinishedAt = currentMs();
      }
    })();
    task.inFlight = runPromise;
    runPromise.finally(() => {
      if (task.inFlight === runPromise) task.inFlight = null;
      if (started && !stopped && task.timer === null) arm(task, nextDelay(task));
    });
    return runPromise;
  }

  function start() {
    if (started || stopped) return;
    started = true;
    for (const task of tasks) {
      if (task.runImmediately) execute(task, 'schedule');
      else arm(task, nextDelay(task));
    }
  }

  function stop() {
    if (stopPromise) return stopPromise;
    stopped = true;
    started = false;
    for (const task of tasks) {
      if (task.timer !== null) {
        clearTimer(task.timer);
        task.timer = null;
      }
    }
    stopPromise = Promise.all(tasks.map((task) => (
      task.inFlight ? task.inFlight.catch(() => undefined) : Promise.resolve()
    ))).then(() => undefined);
    return stopPromise;
  }

  async function runNow(name) {
    const task = tasks.find((candidate) => candidate.name === name);
    if (!task) throw codedError(SCHEDULER_ERROR_CODES.UNKNOWN_TASK);
    if (stopped) throw codedError(SCHEDULER_ERROR_CODES.STOPPED);
    return execute(task, 'manual');
  }

  function getState() {
    return Object.freeze({
      started,
      stopped,
      tasks: Object.freeze(tasks.map((task) => Object.freeze({
        name: task.name,
        running: task.running,
        runCount: task.runCount,
        failureCount: task.failureCount,
        skippedOverlaps: task.skippedOverlaps,
        lastStartedAt: task.lastStartedAt,
        lastFinishedAt: task.lastFinishedAt,
        lastErrorCode: task.lastErrorCode,
        intervalMs: task.intervalMs,
        dailyAt: task.dailyAt ? Object.freeze({ ...task.dailyAt }) : null,
      }))),
    });
  }

  return Object.freeze({ start, stop, runNow, getState });
}

module.exports = {
  SCHEDULER_ERROR_CODES,
  MAX_TIMEOUT_MS,
  computeNextDailyRun,
  createScheduler,
};
