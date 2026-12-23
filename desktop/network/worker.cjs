'use strict';

/**
 * Processus réseau H-MED — utilityProcess séparé, désactivé par défaut.
 * Ne lit ni n'écrit aucune donnée locale ; ne reçoit aucun jeton local.
 * En V1, il ne fait que surveiller la connectivité lorsqu'il est activé
 * explicitement avec une URL de sonde ; aucune synchronisation n'est lancée.
 */

const {
  STATES,
  createHttpProbe,
  createConnectivityMonitor,
} = require('./connectivity.cjs');

function disabledStatus() {
  return Object.freeze({ enabled: false, state: 'disabled' });
}

function createNetworkWorker(options = {}) {
  const requestedEnabled = options.enabled === true;
  const probeUrl = typeof options.probeUrl === 'string' && options.probeUrl.length > 0
    ? options.probeUrl
    : null;
  let providedProbe = typeof options.probe === 'function' ? options.probe : null;
  if (!providedProbe && requestedEnabled && probeUrl) {
    providedProbe = createHttpProbe(probeUrl, { timeoutMs: options.probeTimeoutMs });
  }
  const canRun = requestedEnabled && typeof providedProbe === 'function';
  const onStatus = typeof options.onStatus === 'function' ? options.onStatus : null;
  let monitor = null;
  let started = false;

  function buildStatus() {
    if (!monitor) return disabledStatus();
    return Object.freeze({ enabled: true, ...monitor.getState() });
  }

  function notify(status) {
    if (!onStatus) return;
    try { onStatus(status); } catch { /* le parent n'est plus à l'écoute */ }
  }

  function handleMonitorChange(change) {
    notify(Object.freeze({ enabled: true, ...change }));
  }

  function ensureMonitor() {
    if (monitor) return monitor;
    monitor = createConnectivityMonitor({
      probe: providedProbe,
      timeoutMs: options.probeTimeoutMs,
      healthyIntervalMs: options.healthyIntervalMs,
      degradedIntervalMs: options.degradedIntervalMs,
      baseDelayMs: options.baseDelayMs,
      maxDelayMs: options.maxDelayMs,
      jitterRatio: options.jitterRatio,
      failureThreshold: options.failureThreshold,
      slowThresholdMs: options.slowThresholdMs,
      now: options.now,
      random: options.random,
      timers: options.timers,
      onStateChange: handleMonitorChange,
    });
    return monitor;
  }

  async function start() {
    if (!canRun) {
      notify(disabledStatus());
      return disabledStatus();
    }
    if (started) return buildStatus();
    started = true;
    await ensureMonitor().start();
    const status = buildStatus();
    notify(status);
    return status;
  }

  async function stop() {
    if (!monitor) return disabledStatus();
    started = false;
    await monitor.stop();
    return buildStatus();
  }

  return Object.freeze({
    start,
    stop,
    getState: buildStatus,
  });
}

function runAsUtilityProcess() {
  const parentPort = process.parentPort;
  const hasElectronParent = parentPort
    && typeof parentPort.on === 'function'
    && typeof parentPort.postMessage === 'function';
  const hasNodeParent = typeof process.send === 'function' && typeof process.on === 'function';
  if (!hasElectronParent && !hasNodeParent) {
    process.stderr.write('worker.cjs doit être lancé comme utilityProcess avec un message hmed:network:init\n');
    process.exitCode = 2;
    return;
  }
  let worker = null;
  const send = (message) => {
    try {
      if (hasElectronParent) parentPort.postMessage(message);
      else process.send(message);
    } catch {
      // Parent déjà terminé.
    }
  };
  const sendStatus = (status) => send({ type: 'hmed:network:status', ...status });
  const handleInit = async (message) => {
    if (!message || message.type !== 'hmed:network:init') return;
    if (worker) return;
    try {
      worker = createNetworkWorker({
        enabled: message.enabled === true && typeof message.probeUrl === 'string' && message.probeUrl.length > 0,
        probeUrl: message.probeUrl,
        probeTimeoutMs: message.probeTimeoutMs,
        healthyIntervalMs: message.healthyIntervalMs,
        onStatus: sendStatus,
      });
      const status = await worker.start();
      sendStatus(status);
    } catch (error) {
      const code = error && typeof error.code === 'string' ? error.code : 'NETWORK_WORKER_ERROR';
      sendStatus(Object.freeze({ enabled: false, state: 'disabled', errorCode: code }));
    }
  };
  const shutdown = () => {
    if (worker) worker.stop().catch(() => {});
  };
  if (hasElectronParent) {
    parentPort.on('message', (event) => {
      const data = event && event.data !== undefined ? event.data : event;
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
  STATES,
  createNetworkWorker,
};
