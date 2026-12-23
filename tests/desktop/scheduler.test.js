/**
 * @jest-environment node
 *
 * Planificateur local, connectivité (offline/connecting/online/degraded),
 * backoff+jitter et worker réseau désactivé par défaut — sans Electron.
 */
'use strict';

const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const {
  createScheduler,
  computeNextDailyRun,
  SCHEDULER_ERROR_CODES,
} = require('../../desktop/engine/scheduler.cjs');
const {
  STATES,
  computeBackoffDelay,
  createHttpProbe,
  createConnectivityMonitor,
} = require('../../desktop/network/connectivity.cjs');
const { createNetworkWorker } = require('../../desktop/network/worker.cjs');

const REPO_ROOT = path.resolve(__dirname, '..', '..');

function flush() {
  return new Promise((resolve) => setImmediate(resolve));
}

function createDeferred() {
  let resolve;
  let reject;
  const promise = new Promise((res, rej) => { resolve = res; reject = rej; });
  return { promise, resolve, reject };
}

/** Horloge et timers déterministes pour tester les états sans vraies attentes. */
function createTimerHarness(start = 0) {
  let now = start;
  let nextId = 1;
  const pending = new Map();
  return {
    get now() { return now; },
    setTimeout(fn, delay) {
      const id = nextId++;
      pending.set(id, { at: now + Math.max(0, Number(delay) || 0), fn });
      return id;
    },
    clearTimeout(id) {
      pending.delete(id);
    },
    pendingDelays() {
      return [...pending.values()].map((t) => t.at - now).sort((a, b) => a - b);
    },
    pendingCount() {
      return pending.size;
    },
    async advance(ms) {
      const target = now + ms;
      for (;;) {
        let dueId = null;
        let due = null;
        for (const [id, task] of pending) {
          if (task.at <= target && (!due || task.at < due.at || (task.at === due.at && id < dueId))) {
            due = task;
            dueId = id;
          }
        }
        if (!due) break;
        pending.delete(dueId);
        now = due.at;
        due.fn();
        await flush();
        await flush();
      }
      now = target;
      await flush();
      await flush();
    },
  };
}

describe('scheduler — planification configurable, non-chevauchement, arrêt propre', () => {
  let harness;

  beforeEach(() => {
    harness = createTimerHarness(0);
  });

  function makeScheduler(tasks, extras = {}) {
    return createScheduler({
      tasks,
      now: () => harness.now,
      timers: { setTimeout: harness.setTimeout, clearTimeout: harness.clearTimeout },
      ...extras,
    });
  }

  test('valide la configuration et refuse les tâches ambiguës ou invalides', () => {
    const handler = async () => {};
    for (const bad of [
      { tasks: undefined },
      { tasks: [{ name: 'a', handler }] },
      { tasks: [{ name: 'a', handler, intervalMs: 0 }] },
      { tasks: [{ name: 'a', handler, intervalMs: -10 }] },
      { tasks: [{ name: 'a', handler, intervalMs: 1000, dailyAt: { hour: 3, minute: 0 } }] },
      { tasks: [{ name: 'a', handler, intervalMs: 1000 }, { name: 'a', handler, intervalMs: 2000 }] },
      { tasks: [{ name: 'a', handler: async () => {}, dailyAt: { hour: 24, minute: 0 } }] },
      { tasks: [{ name: 'a', handler: async () => {}, dailyAt: { hour: 3, minute: 60 } }] },
      { tasks: [{ name: 'a', handler: async () => {}, dailyAt: { hour: '3', minute: 0 } }] },
      { tasks: [{ name: '', handler, intervalMs: 1000 }] },
      { tasks: [{ name: 'a', handler: 'pas-une-fonction', intervalMs: 1000 }] },
    ]) {
      expect(() => makeScheduler(bad.tasks)).toThrow(expect.objectContaining({ code: SCHEDULER_ERROR_CODES.INVALID_CONFIG }));
    }
  });

  test('exécute un callback async à intervalle, sans chevauchement, et enchaîne après achèvement', async () => {
    const gate = createDeferred();
    const handler = jest.fn(() => gate.promise);
    const scheduler = makeScheduler([{ name: 'sync', intervalMs: 1000, handler }]);
    scheduler.start();
    scheduler.start(); // idempotent
    expect(harness.pendingDelays()).toEqual([1000]);
    expect(handler).not.toHaveBeenCalled();

    await harness.advance(1000);
    expect(handler).toHaveBeenCalledTimes(1);
    expect(handler).toHaveBeenCalledWith({ name: 'sync', trigger: 'schedule' });
    // Pas de nouveau timer tant que la tâche n'est pas terminée.
    expect(harness.pendingCount()).toBe(0);

    await harness.advance(10000);
    expect(handler).toHaveBeenCalledTimes(1);

    const overlap = await scheduler.runNow('sync');
    expect(overlap).toEqual({ executed: false, reason: 'overlap' });
    expect(scheduler.getState().tasks[0].skippedOverlaps).toBe(1);

    gate.resolve('ok');
    await flush();
    await flush();
    expect(harness.pendingDelays()).toEqual([1000]);
    expect(scheduler.getState().tasks[0]).toMatchObject({ running: false, runCount: 1, failureCount: 0 });

    const gate2 = createDeferred();
    handler.mockImplementationOnce(() => gate2.promise);
    await harness.advance(1000);
    expect(handler).toHaveBeenCalledTimes(2);
    gate2.resolve('ok2');
    await flush();
    await scheduler.stop();
    expect(harness.pendingCount()).toBe(0);
  });

  test('runImmediately lance la tâche dès start() puis planifie la suite', async () => {
    const handler = jest.fn(async () => 'fait');
    const scheduler = makeScheduler([{ name: 'init', intervalMs: 500, runImmediately: true, handler }]);
    scheduler.start();
    await flush();
    await flush();
    expect(handler).toHaveBeenCalledTimes(1);
    expect(harness.pendingDelays()).toEqual([500]);
    await harness.advance(500);
    expect(handler).toHaveBeenCalledTimes(2);
    await scheduler.stop();
  });

  test('une erreur async est capturée, signalée, et ne bloque pas les exécutions suivantes', async () => {
    const onError = jest.fn();
    const failure = new Error('échec');
    failure.code = 'E_TEST';
    const handler = jest.fn()
      .mockRejectedValueOnce(failure)
      .mockResolvedValueOnce('ok');
    const scheduler = makeScheduler([{ name: 'sync', intervalMs: 1000, runImmediately: true, handler }], { onError });
    scheduler.start();
    await flush();
    await flush();
    expect(onError).toHaveBeenCalledWith('sync', failure);
    expect(scheduler.getState().tasks[0]).toMatchObject({ failureCount: 1, lastErrorCode: 'E_TEST', running: false });
    expect(harness.pendingDelays()).toEqual([1000]);
    await harness.advance(1000);
    expect(handler).toHaveBeenCalledTimes(2);
    expect(scheduler.getState().tasks[0]).toMatchObject({ runCount: 2, failureCount: 1, lastErrorCode: null });
    await scheduler.stop();
  });

  test('runNow : exécute hors horaire, refuse le chevauchement, signale tâche inconnue ou arrêt', async () => {
    const gate = createDeferred();
    const handler = jest.fn(() => gate.promise);
    const scheduler = makeScheduler([{ name: 'sync', intervalMs: 1000, handler }]);
    await expect(scheduler.runNow('inconnu')).rejects.toMatchObject({ code: SCHEDULER_ERROR_CODES.UNKNOWN_TASK });
    scheduler.start();
    const manual = scheduler.runNow('sync');
    const overlap = await scheduler.runNow('sync');
    expect(overlap).toEqual({ executed: false, reason: 'overlap' });
    gate.resolve('ok');
    await expect(manual).resolves.toMatchObject({ executed: true, ok: true, result: 'ok' });
    // Le timer périodique initial de 1000 ms reste armé malgré le run manuel.
    expect(harness.pendingDelays()).toEqual([1000]);
    await scheduler.stop();
    await expect(scheduler.runNow('sync')).rejects.toMatchObject({ code: SCHEDULER_ERROR_CODES.STOPPED });
  });

  test('stop() attend la tâche en cours, annule les timers et empêche toute nouvelle exécution', async () => {
    const gate = createDeferred();
    const handler = jest.fn(() => gate.promise);
    const scheduler = makeScheduler([{ name: 'sync', intervalMs: 1000, runImmediately: true, handler }]);
    scheduler.start();
    await flush();
    expect(handler).toHaveBeenCalledTimes(1);
    let stopped = false;
    const stopPromise = scheduler.stop().then(() => { stopped = true; });
    await flush();
    expect(stopped).toBe(false);
    gate.resolve('fini');
    await stopPromise;
    expect(stopped).toBe(true);
    expect(harness.pendingCount()).toBe(0);
    await harness.advance(60000);
    await flush();
    expect(handler).toHaveBeenCalledTimes(1);
    await scheduler.stop(); // idempotent
  });

  test('arrêt sans tâche en cours et tâche quotidienne UTC', async () => {
    const startMs = Date.UTC(2026, 0, 1, 0, 0, 0);
    const h = createTimerHarness(startMs);
    const handler = jest.fn(async () => 'ok');
    const scheduler = createScheduler({
      tasks: [{ name: 'archive', dailyAt: { hour: 0, minute: 5, utc: true }, handler }],
      now: () => h.now,
      timers: { setTimeout: h.setTimeout, clearTimeout: h.clearTimeout },
    });
    scheduler.start();
    expect(h.pendingDelays()).toEqual([5 * 60 * 1000]);
    await h.advance(5 * 60 * 1000);
    expect(handler).toHaveBeenCalledTimes(1);
    expect(h.pendingDelays()).toEqual([24 * 60 * 60 * 1000]);
    await scheduler.stop();
    expect(h.pendingCount()).toBe(0);
  });

  test('computeNextDailyRun : strictement futur, UTC et heure locale', () => {
    const fromUtc = new Date('2026-12-23T02:30:00.000Z');
    expect(computeNextDailyRun(fromUtc, { hour: 3, minute: 0, utc: true }).toISOString()).toBe('2026-12-23T03:00:00.000Z');
    expect(computeNextDailyRun(new Date('2026-12-23T03:00:00.000Z'), { hour: 3, minute: 0, utc: true }).toISOString())
      .toBe('2026-12-24T03:00:00.000Z');
    expect(computeNextDailyRun(new Date('2026-12-23T04:00:00.000Z'), { hour: 3, minute: 0, utc: true }).toISOString())
      .toBe('2026-12-24T03:00:00.000Z');

    const localFrom = new Date(2026, 11, 23, 2, 30, 0, 0);
    const expected = new Date(2026, 11, 23, 3, 0, 0, 0);
    expect(computeNextDailyRun(localFrom, { hour: 3, minute: 0 }).getTime()).toBe(expected.getTime());
    const nextDay = new Date(2026, 11, 24, 3, 0, 0, 0);
    expect(computeNextDailyRun(new Date(2026, 11, 23, 3, 0, 0, 0), { hour: 3, minute: 0 }).getTime())
      .toBe(nextDay.getTime());
    expect(() => computeNextDailyRun(new Date(), { hour: -1, minute: 0 })).toThrow();
    expect(() => computeNextDailyRun(new Date(), { hour: 3, minute: 61 })).toThrow();
  });
});

describe('connectivity — états, sonde réelle avec timeout, backoff exponentiel + jitter', () => {
  test('expose les quatre états attendus', () => {
    expect(STATES).toEqual({
      OFFLINE: 'offline',
      CONNECTING: 'connecting',
      ONLINE: 'online',
      DEGRADED: 'degraded',
    });
  });

  test('computeBackoffDelay : exponentiel, plafonné, jitter borné et reproductible', () => {
    const opts = { baseDelayMs: 1000, maxDelayMs: 8000, jitterRatio: 0.25 };
    expect(computeBackoffDelay(1, { ...opts, random: () => 0 })).toBe(750);
    expect(computeBackoffDelay(1, { ...opts, random: () => 1 })).toBe(1000);
    expect(computeBackoffDelay(2, { ...opts, random: () => 1 })).toBe(2000);
    expect(computeBackoffDelay(3, { ...opts, random: () => 1 })).toBe(4000);
    expect(computeBackoffDelay(4, { ...opts, random: () => 1 })).toBe(8000);
    expect(computeBackoffDelay(10, { ...opts, random: () => 1 })).toBe(8000);
    expect(computeBackoffDelay(10, { ...opts, random: () => 0 })).toBe(6000);
    for (let attempt = 1; attempt <= 8; attempt++) {
      const value = computeBackoffDelay(attempt, { ...opts, random: () => 0.5 });
      expect(value).toBeGreaterThanOrEqual(0);
      expect(value).toBeLessThanOrEqual(8000);
    }
    expect(() => computeBackoffDelay(0, opts)).toThrow();
    expect(() => computeBackoffDelay(1, { ...opts, baseDelayMs: 0 })).toThrow();
    expect(() => computeBackoffDelay(1, { ...opts, jitterRatio: 1.5 })).toThrow();
  });

  test('machine d’état : connecting → online → degraded → offline → online avec backoff jitteré', async () => {
    const harness = createTimerHarness(1000);
    const changes = [];
    const probe = jest.fn();
    const monitor = createConnectivityMonitor({
      probe,
      timeoutMs: 200,
      healthyIntervalMs: 30000,
      degradedIntervalMs: 4000,
      baseDelayMs: 1000,
      maxDelayMs: 8000,
      jitterRatio: 0.25,
      failureThreshold: 2,
      random: () => 0,
      now: () => harness.now,
      timers: { setTimeout: harness.setTimeout, clearTimeout: harness.clearTimeout },
      onStateChange: (change) => changes.push(change),
    });
    expect(monitor.getState().state).toBe(STATES.OFFLINE);

    const first = createDeferred();
    probe.mockImplementationOnce(() => first.promise);
    const startPromise = monitor.start();
    expect(monitor.getState().state).toBe(STATES.CONNECTING);
    expect(probe).toHaveBeenCalledTimes(1);
    expect(typeof probe.mock.calls[0][0].signal.aborted).toBe('boolean');
    first.resolve({ ok: true });
    expect((await startPromise).state).toBe(STATES.ONLINE);
    expect(monitor.getState()).toMatchObject({ state: STATES.ONLINE, failures: 0, lastErrorCode: null });
    expect(harness.pendingDelays()).toEqual([30000]);

    // 1er échec depuis online : degraded, backoff 1000 × 0.75 = 750 ms.
    probe.mockResolvedValueOnce({ ok: false, code: 'HTTP_503' });
    await monitor.checkNow();
    expect(monitor.getState()).toMatchObject({ state: STATES.DEGRADED, failures: 1, lastErrorCode: 'HTTP_503' });
    expect(harness.pendingDelays()).toEqual([750]);

    // Le timer déclenche une nouvelle sonde ; 2e échec → offline, backoff 1500 ms.
    const second = createDeferred();
    probe.mockImplementationOnce(() => second.promise);
    await harness.advance(750);
    expect(probe).toHaveBeenCalledTimes(3);
    expect(monitor.getState().state).toBe(STATES.DEGRADED); // pas de retour en connecting depuis degraded
    second.resolve({ ok: false, code: 'PROBE_TIMEOUT' });
    await flush();
    await flush();
    expect(monitor.getState()).toMatchObject({ state: STATES.OFFLINE, failures: 2, lastErrorCode: 'PROBE_TIMEOUT' });
    expect(harness.pendingDelays()).toEqual([1500]);

    // Le timer suivant relance une sonde ; succès → online et reset du backoff.
    const third = createDeferred();
    probe.mockImplementationOnce(() => third.promise);
    await harness.advance(1500);
    expect(probe).toHaveBeenCalledTimes(4);
    third.resolve({ ok: true });
    await flush();
    await flush();
    expect(monitor.getState()).toMatchObject({ state: STATES.ONLINE, failures: 0, lastErrorCode: null });
    expect(harness.pendingDelays()).toEqual([30000]);
    expect(changes.map((c) => c.state)).toEqual(['connecting', 'online', 'degraded', 'offline', 'connecting', 'online']);

    await monitor.stop();
    expect(harness.pendingCount()).toBe(0);
    expect(monitor.getState().state).toBe(STATES.OFFLINE);
  });

  test('degraded explicite et latence lente ; la sonde en timeout est annulée et notée PROBE_TIMEOUT', async () => {
    const harness = createTimerHarness(0);
    let mode = 'degraded';
    const probe = jest.fn(async () => {
      if (mode === 'hung') return new Promise(() => {});
      if (mode === 'degraded') return { ok: true, degraded: true };
      return { ok: true };
    });
    const monitor = createConnectivityMonitor({
      probe,
      timeoutMs: 100,
      healthyIntervalMs: 10000,
      degradedIntervalMs: 2000,
      slowThresholdMs: 50,
      failureThreshold: 2,
      jitterRatio: 0,
      now: () => harness.now,
      timers: { setTimeout: harness.setTimeout, clearTimeout: harness.clearTimeout },
    });
    const p1 = monitor.start();
    await p1;
    expect(monitor.getState().state).toBe(STATES.DEGRADED);
    expect(harness.pendingDelays()).toEqual([2000]);

    mode = 'hung';
    const p2 = monitor.checkNow();
    expect(monitor.getState().state).toBe(STATES.CONNECTING);
    await harness.advance(100);
    await p2;
    expect(monitor.getState()).toMatchObject({ state: STATES.OFFLINE, lastErrorCode: 'PROBE_TIMEOUT' });

    mode = 'ok';
    await monitor.checkNow();
    expect(monitor.getState().state).toBe(STATES.ONLINE);
    await monitor.stop();
  });

  test('stop() annule le timer, avorte la sonde en cours et attend sa fin', async () => {
    const harness = createTimerHarness(0);
    let receivedSignal = null;
    let release;
    const probe = jest.fn(({ signal }) => {
      receivedSignal = signal;
      return new Promise((resolve) => { release = resolve; });
    });
    const monitor = createConnectivityMonitor({
      probe,
      timeoutMs: 1000,
      healthyIntervalMs: 10000,
      jitterRatio: 0,
      now: () => harness.now,
      timers: { setTimeout: harness.setTimeout, clearTimeout: harness.clearTimeout },
    });
    const startPromise = monitor.start();
    expect(monitor.getState().state).toBe(STATES.CONNECTING);
    let stopped = false;
    const stopPromise = monitor.stop().then(() => { stopped = true; });
    expect(receivedSignal.aborted).toBe(true);
    await flush();
    expect(stopped).toBe(false);
    release({ ok: true });
    await stopPromise;
    await startPromise;
    expect(stopped).toBe(true);
    expect(harness.pendingCount()).toBe(0);
    expect(monitor.getState().state).toBe(STATES.OFFLINE);
    await expect(monitor.checkNow()).rejects.toMatchObject({ code: 'MONITOR_STOPPED' });
  });

  test('sonde HTTP réelle : 204 → ok, 503 → degraded, lenteur → timeout, port fermé → échec', async () => {
    let slowTimer = null;
    const server = http.createServer((req, res) => {
      if (req.url === '/ok') { res.writeHead(204); res.end(); return; }
      if (req.url === '/degraded') { res.writeHead(503); res.end('indisponible'); return; }
      if (req.url === '/slow') {
        slowTimer = setTimeout(() => { if (!res.writableEnded) { res.writeHead(200); res.end('tard'); } }, 500);
        return;
      }
      res.writeHead(404); res.end();
    });
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    const { port } = server.address();
    const probeOk = createHttpProbe(`http://127.0.0.1:${port}/ok`);
    const probeDegraded = createHttpProbe(`http://127.0.0.1:${port}/degraded`);
    const probeSlow = createHttpProbe(`http://127.0.0.1:${port}/slow`, { timeoutMs: 60 });
    try {
      const ok = await probeOk({ signal: new AbortController().signal, timeoutMs: 500 });
      expect(ok).toMatchObject({ ok: true, status: 204 });
      const degraded = await probeDegraded({ signal: new AbortController().signal, timeoutMs: 500 });
      expect(degraded).toMatchObject({ ok: true, degraded: true, status: 503 });
      const slow = await probeSlow({ signal: new AbortController().signal, timeoutMs: 60 });
      expect(slow).toMatchObject({ ok: false, code: 'PROBE_TIMEOUT' });
    } finally {
      if (slowTimer) clearTimeout(slowTimer);
      server.closeAllConnections();
      await new Promise((resolve) => server.close(resolve));
    }

    const closedProbe = createHttpProbe(`http://127.0.0.1:${port}/ok`, { timeoutMs: 200 });
    const failed = await closedProbe({ signal: new AbortController().signal, timeoutMs: 200 });
    expect(failed.ok).toBe(false);
    expect(failed.code).toMatch(/PROBE_FAILED|PROBE_TIMEOUT/);
    expect(() => createHttpProbe('ftp://127.0.0.1/x')).toThrow();
  });

  test('worker réseau : désactivé par défaut, aucune sonde ni accès base directe', async () => {
    const probe = jest.fn(async () => ({ ok: true }));
    const worker = createNetworkWorker({ enabled: false, probe });
    const started = await worker.start();
    expect(started).toMatchObject({ enabled: false, state: 'disabled' });
    expect(probe).not.toHaveBeenCalled();
    await worker.stop();
    expect(worker.getState()).toMatchObject({ enabled: false, state: 'disabled' });

    const src = fs.readFileSync(path.join(REPO_ROOT, 'desktop', 'network', 'worker.cjs'), 'utf8');
    expect(src).not.toMatch(/better-sqlite3/);
    expect(src).not.toMatch(/local-server/);
    expect(src).not.toMatch(/sync\/outbox/);
    expect(src).not.toMatch(/require\(['"]\.\.\/sync/);
    expect(src).not.toMatch(/require\(['"]node:fs['"]\)/);
    expect(src).not.toMatch(/require\(['"]fs['"]\)/);
  });

  test('worker réseau activé explicitement : démarre la connectivité et remonte l’état', async () => {
    const harness = createTimerHarness(0);
    const statuses = [];
    const probe = jest.fn(async () => ({ ok: true }));
    const worker = createNetworkWorker({
      enabled: true,
      probe,
      probeTimeoutMs: 200,
      healthyIntervalMs: 10000,
      jitterRatio: 0,
      now: () => harness.now,
      timers: { setTimeout: harness.setTimeout, clearTimeout: harness.clearTimeout },
      onStatus: (status) => statuses.push(status),
    });
    const state = await worker.start();
    expect(state).toMatchObject({ enabled: true, state: STATES.ONLINE });
    expect(probe).toHaveBeenCalledTimes(1);
    expect(statuses.at(-1)).toMatchObject({ enabled: true, state: STATES.ONLINE });
    expect(harness.pendingCount()).toBe(1);
    await worker.stop();
    expect(harness.pendingCount()).toBe(0);
    expect(worker.getState()).toMatchObject({ enabled: true, state: STATES.OFFLINE });
  });
});
