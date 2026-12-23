'use strict';

/**
 * Processus principal Electron H-MED Desktop.
 *
 * Le jeton local 256 bits est généré ici par crypto.randomBytes(32), conservé
 * en mémoire, transmis au utilityProcess moteur via postMessage et injecté
 * dans les requêtes loopback par le réseau Chromium. Il n'apparaît jamais
 * dans argv, l'environnement, un fichier ou un journal.
 */

const crypto = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {
  LOCAL_TOKEN_HEADER,
  DEFAULT_TOKEN_TTL_MS,
} = require('./security/local-guard.cjs');
const { SecretsError, ensureLocalSecrets } = require('./security/secrets.cjs');
const {
  assertSafeStorageAvailable,
  loadExistingLocalSecrets,
  createSetupProvisioner,
} = require('./security/setup-flow.cjs');
const { createSyncSchedulerBridge } = require('./engine/sync-scheduler-bridge.cjs');
const { resolveConfigPath, ensureLocalConfig } = require('./engine/local-config.cjs');

const APP_TITLE = 'H-MED Desktop';
const ENGINE_ENTRY = path.join(__dirname, 'engine', 'local-server.cjs');
const NETWORK_ENTRY = path.join(__dirname, 'network', 'worker.cjs');
const PRELOAD_ENTRY = path.join(__dirname, 'preload.cjs');
const SETUP_HTML_ENTRY = path.join(__dirname, 'setup.html');
const SETUP_PRELOAD_ENTRY = path.join(__dirname, 'setup-preload.cjs');
const SETUP_IPC_CHANNEL = 'hmed:setup:provision-admin';
const ENGINE_START_TIMEOUT_MS = 15000;
const DEFAULT_HONO_APP_BUNDLE = path.join('desktop-build', 'hono-app.cjs');

const activeUtilityChildren = new Set();

let electronModule = null;
try {
  // eslint-disable-next-line global-require
  const loaded = require('electron');
  if (loaded && typeof loaded === 'object' && loaded.app) electronModule = loaded;
} catch (error) {
  if (!error || error.code !== 'MODULE_NOT_FOUND') throw error;
}

function debugLog(message) {
  if (!process.env.HMED_DEBUG_LOG) return;
  try {
    fs.appendFileSync(process.env.HMED_DEBUG_LOG, new Date().toISOString() + ' ' + message + '\n', 'utf8');
  } catch { /* debug best-effort */ }
}

function codedError(code) {
  const error = new Error(code);
  error.code = code;
  return error;
}

function buildWebPreferences(preloadPath, options = {}) {
  if (typeof preloadPath !== 'string' || preloadPath.length === 0) {
    throw codedError('INVALID_PRELOAD_PATH');
  }
  const isPackaged = options.isPackaged === true;
  return {
    preload: preloadPath,
    contextIsolation: true,
    nodeIntegration: false,
    sandbox: true,
    webSecurity: true,
    allowRunningInsecureContent: false,
    webviewTag: false,
    nodeIntegrationInWorker: false,
    nodeIntegrationInSubFrames: false,
    experimentalFeatures: false,
    navigateOnDragDrop: false,
    devTools: !isPackaged,
  };
}

function isAllowedAppUrl(rawUrl, allowedOrigin) {
  if (typeof rawUrl !== 'string' || typeof allowedOrigin !== 'string') return false;
  let parsed;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return false;
  }
  return parsed.protocol === 'http:'
    && parsed.origin === allowedOrigin
    && parsed.username === ''
    && parsed.password === '';
}

function attachNavigationGuards(contents, options = {}) {
  const allowedOrigin = options.allowedOrigin;
  if (!contents || typeof contents.on !== 'function' || typeof contents.setWindowOpenHandler !== 'function') {
    throw codedError('INVALID_WEBCONTENTS');
  }
  if (typeof allowedOrigin !== 'string') throw codedError('INVALID_ALLOWED_ORIGIN');

  const blockExternal = (event, maybeUrl) => {
    const target = typeof maybeUrl === 'string'
      ? maybeUrl
      : (event && typeof event.url === 'string' ? event.url : '');
    if (!isAllowedAppUrl(target, allowedOrigin) && event && typeof event.preventDefault === 'function') {
      event.preventDefault();
    }
  };

  contents.on('will-navigate', blockExternal);
  contents.on('will-redirect', blockExternal);
  contents.on('will-frame-navigate', blockExternal);
  contents.on('will-attach-webview', (event) => {
    if (event && typeof event.preventDefault === 'function') event.preventDefault();
  });
  contents.setWindowOpenHandler(() => ({ action: 'deny' }));
}

/** Fenêtre de première configuration : aucune navigation, aucun popup, aucune webview. */
function attachStrictNavigationGuards(contents) {
  if (!contents || typeof contents.on !== 'function' || typeof contents.setWindowOpenHandler !== 'function') {
    throw codedError('INVALID_WEBCONTENTS');
  }
  const block = (event) => {
    if (event && typeof event.preventDefault === 'function') event.preventDefault();
  };
  contents.on('will-navigate', block);
  contents.on('will-redirect', block);
  contents.on('will-frame-navigate', block);
  contents.on('will-attach-webview', block);
  contents.setWindowOpenHandler(() => ({ action: 'deny' }));
}

function attachPermissionHandlers(session) {
  if (
    !session
    || typeof session.setPermissionRequestHandler !== 'function'
    || typeof session.setPermissionCheckHandler !== 'function'
  ) {
    throw codedError('INVALID_SESSION');
  }
  session.setPermissionRequestHandler((_webContents, _permission, callback) => {
    if (typeof callback === 'function') callback(false);
  });
  session.setPermissionCheckHandler(() => false);
  if (typeof session.setDevicePermissionHandler === 'function') {
    session.setDevicePermissionHandler(() => false);
  }
}

function withLocalTokenHeader(headers, token) {
  if (typeof token !== 'string' || token.length === 0) throw codedError('INVALID_LOCAL_TOKEN');
  const result = {};
  for (const [key, value] of Object.entries(headers || {})) {
    if (key.toLowerCase() === LOCAL_TOKEN_HEADER) continue;
    result[key] = value;
  }
  result[LOCAL_TOKEN_HEADER] = token;
  return result;
}

function isDirectory(candidate) {
  try {
    return fs.statSync(candidate).isDirectory();
  } catch {
    return false;
  }
}

function isFile(candidate) {
  try {
    return fs.statSync(candidate).isFile();
  } catch {
    return false;
  }
}

/**
 * Résout les chemins runtime sans jamais lire ni exposer de jeton.
 * Le worker réseau est désactivé sauf activation explicite HMED_DESKTOP_NETWORK=1.
 */
function resolveRuntimeConfig(app, env = {}) {
  const appPath = app && typeof app.getAppPath === 'function' ? app.getAppPath() : process.cwd();
  const userDataPath = app && typeof app.getPath === 'function' ? app.getPath('userData') : null;
  // Selon le mode de lancement (electron . vs electron desktop/main.cjs), app.getAppPath()
  // peut pointer sur la racine du depot ou sur le dossier desktop/. On teste les deux racines.
  const codeRoot = path.resolve(__dirname, '..');
  const roots = [];
  for (const candidate of [appPath, codeRoot]) {
    if (candidate && !roots.includes(candidate)) roots.push(candidate);
  }

  let staticDir = null;
  if (typeof env.HMED_STATIC_DIR === 'string' && env.HMED_STATIC_DIR.length > 0) {
    const configured = path.resolve(env.HMED_STATIC_DIR);
    if (isDirectory(configured)) staticDir = configured;
  }
  if (!staticDir) {
    for (const base of roots) {
      const distDir = path.join(base, 'dist');
      const publicDir = path.join(base, 'public');
      if (isDirectory(distDir)) { staticDir = distDir; break; }
      if (isDirectory(publicDir)) { staticDir = publicDir; break; }
    }
  }

  let appModulePath = null;
  if (typeof env.HMED_HONO_APP_BUNDLE === 'string' && env.HMED_HONO_APP_BUNDLE.length > 0) {
    const configuredBundle = path.resolve(env.HMED_HONO_APP_BUNDLE);
    if (isFile(configuredBundle)) appModulePath = configuredBundle;
  }
  if (!appModulePath) {
    for (const base of roots) {
      const defaultBundle = path.join(base, DEFAULT_HONO_APP_BUNDLE);
      if (isFile(defaultBundle)) { appModulePath = defaultBundle; break; }
    }
  }

  return {
    appPath,
    appRoot: appModulePath ? path.resolve(appModulePath, '..', '..') : codeRoot,
    staticDir,
    appModulePath,
    networkEnabled: env.HMED_DESKTOP_NETWORK === '1',
    // Chemin de secrets surchargeable pour les tests/profils isoles ; par defaut userData Electron.
    secretsPath: (typeof env.HMED_SECRETS_PATH === 'string' && env.HMED_SECRETS_PATH.trim().length > 0)
      ? path.resolve(env.HMED_SECRETS_PATH)
      : (userDataPath ? path.join(userDataPath, 'secrets.enc') : null),
    // Donnees runtime hors dossier d'installation et hors OneDrive.
    dataDir: (typeof env.HMED_DATA_DIR === 'string' && env.HMED_DATA_DIR.trim().length > 0)
      ? path.resolve(env.HMED_DATA_DIR)
      : path.join(env.LOCALAPPDATA || (app && typeof app.getPath === 'function' ? app.getPath('appData') : os.homedir()), 'H-MED', 'data'),
    // Port loopback stable par installation : preserve l'origine localStorage/IndexedDB.
    configPath: (typeof env.HMED_CONFIG_DIR === 'string' && env.HMED_CONFIG_DIR.trim().length > 0)
      ? path.join(path.resolve(env.HMED_CONFIG_DIR), 'config.json')
      : resolveConfigPath({ env }),
  };
}

async function initializeLocalSecrets(options = {}) {
  const { safeStorage, secretsPath, createAdminHash } = options;
  if (!safeStorage || typeof safeStorage.encryptString !== 'function' || typeof safeStorage.decryptString !== 'function') {
    throw new SecretsError('SAFE_STORAGE_UNAVAILABLE');
  }
  // Electron 39 expose isEncryptionAvailable() ; les doubles de test exposent isAvailable().
  const availabilityProbe = typeof safeStorage.isEncryptionAvailable === 'function'
    ? safeStorage.isEncryptionAvailable
    : (typeof safeStorage.isAvailable === 'function' ? safeStorage.isAvailable : null);
  if (!availabilityProbe) throw new SecretsError('SAFE_STORAGE_UNAVAILABLE');
  let available = false;
  try {
    available = availabilityProbe.call(safeStorage) === true;
  } catch {
    available = false;
  }
  if (!available) throw new SecretsError('SAFE_STORAGE_UNAVAILABLE');
  if (typeof secretsPath !== 'string' || secretsPath.length === 0) {
    throw new SecretsError('INVALID_SECRETS_PATH');
  }
  const exists = fs.existsSync(secretsPath);
  if (!exists && typeof createAdminHash !== 'function') {
    // Le premier lancement sans callback de provisionnement reste en mode setup :
    // aucun secret n'est écrit tant que l'administrateur n'est pas créé.
    return { provisioned: false, secrets: null };
  }
  const secrets = await ensureLocalSecrets({
    filePath: secretsPath,
    safeStorage,
    createAdminHash: exists ? undefined : createAdminHash,
  });
  return { provisioned: true, secrets };
}

function loadProvisioningModule(appModulePath) {
  if (typeof appModulePath !== 'string' || appModulePath.length === 0) {
    throw codedError('APP_MODULE_LOAD_FAILED');
  }
  let mod;
  try {
    // eslint-disable-next-line global-require, import/no-dynamic-require
    mod = require(appModulePath);
  } catch {
    throw codedError('APP_MODULE_LOAD_FAILED');
  }
  const app = mod && mod.default && typeof mod.default.fetch === 'function'
    ? mod.default
    : (mod && typeof mod.fetch === 'function' ? mod : null);
  const fromDefault = mod && mod.default && typeof mod.default.provisionAdminHash === 'function'
    ? mod.default.provisionAdminHash
    : null;
  const provisionAdminHash = mod && typeof mod.provisionAdminHash === 'function'
    ? mod.provisionAdminHash
    : fromDefault;
  return Object.freeze({ module: mod, app, provisionAdminHash });
}

function loadProvisioningCallback(appModulePath) {
  if (!appModulePath) return undefined;
  try {
    const loaded = loadProvisioningModule(appModulePath);
    return typeof loaded.provisionAdminHash === 'function' ? loaded.provisionAdminHash : undefined;
  } catch {
    return undefined;
  }
}

/**
 * Ouvre la fenêtre de configuration admin et attend le provisioning réussi.
 * En cas de fermeture volontaire, rejette avec SETUP_CANCELLED sans rien écrire.
 */
function runFirstLaunchSetup(electron, options) {
  const { runtime, safeStorage, provisionAdminHash } = options;
  if (!electron || !electron.BrowserWindow || !electron.ipcMain) {
    return Promise.reject(codedError('SETUP_UNAVAILABLE'));
  }
  return new Promise((resolve, reject) => {
    let settled = false;
    let setupWindow = null;
    let provisioner = null;
    const cleanup = () => {
      try {
        if (typeof electron.ipcMain.removeHandler === 'function') {
          electron.ipcMain.removeHandler(SETUP_IPC_CHANNEL);
        }
      } catch { /* handler déjà retiré */ }
    };
    const finish = (fn, value) => {
      if (settled) return;
      settled = true;
      cleanup();
      fn(value);
    };
    try {
      assertSafeStorageAvailable(safeStorage);
      setupWindow = new electron.BrowserWindow({
        width: 640,
        height: 660,
        resizable: false,
        minimizable: false,
        maximizable: false,
        show: false,
        title: 'H-MED — Première configuration',
        autoHideMenuBar: true,
        backgroundColor: '#f1f5f9',
        webPreferences: buildWebPreferences(SETUP_PRELOAD_ENTRY, {
          isPackaged: electron.app && electron.app.isPackaged === true,
        }),
      });
      attachStrictNavigationGuards(setupWindow.webContents);
      provisioner = createSetupProvisioner({
        secretsPath: runtime.secretsPath,
        safeStorage,
        provisionAdminHash,
        onProvisioned: (secrets) => {
          finish(resolve, secrets);
          setTimeout(() => {
            try {
              const destroyed = typeof setupWindow.isDestroyed === 'function' && setupWindow.isDestroyed();
              if (!destroyed) setupWindow.close();
            } catch { /* fenêtre déjà fermée */ }
          }, 0);
        },
      });
      electron.ipcMain.handle(SETUP_IPC_CHANNEL, async (event, payload) => {
        if (!setupWindow || !event || event.sender !== setupWindow.webContents) {
          return { ok: false, errorCode: 'SETUP_FORBIDDEN', message: 'Requête refusée.' };
        }
        if (event.senderFrame && setupWindow.webContents.mainFrame
          && event.senderFrame !== setupWindow.webContents.mainFrame) {
          return { ok: false, errorCode: 'SETUP_FORBIDDEN', message: 'Requête refusée.' };
        }
        return provisioner.handleRequest(payload);
      });
      debugLog('setupWindow constructed');
      setupWindow.webContents.on('did-fail-load', (_e, code, desc) => debugLog('setup did-fail-load ' + code + ' ' + desc));
      setupWindow.webContents.on('did-finish-load', () => debugLog('setup did-finish-load'));
      setupWindow.once('ready-to-show', () => {
        debugLog('setup ready-to-show');
        if (setupWindow) setupWindow.show();
      });
      setupWindow.on('closed', () => {
        if (!settled) finish(reject, codedError('SETUP_CANCELLED'));
      });
      Promise.resolve(setupWindow.loadFile(SETUP_HTML_ENTRY)).then(() => debugLog('setup loadFile resolved')).catch((e) => {
        debugLog('setup loadFile failed ' + (e && e.message));
        finish(reject, codedError('SETUP_WINDOW_LOAD_FAILED'));
      });
    } catch (error) {
      finish(reject, error);
    }
  });
}

function startLocalEngine(electron, options) {
  if (!electron || !electron.utilityProcess || typeof electron.utilityProcess.fork !== 'function') {
    return Promise.reject(codedError('UTILITY_PROCESS_UNAVAILABLE'));
  }
  const child = electron.utilityProcess.fork(ENGINE_ENTRY, [], {
    serviceName: 'H-MED Local Engine',
  });
  // Reference forte : sans elle, le wrapper UtilityProcess peut etre GC avant hmed:ready.
  activeUtilityChildren.add(child);
  child.once('exit', () => activeUtilityChildren.delete(child));
  child.on('spawn', () => debugLog('engine event spawn pid=' + child.pid));
  child.on('message', (m) => debugLog('engine event message ' + JSON.stringify(m)));
  child.on('exit', (code) => debugLog('engine event exit code=' + code + ' pid=' + child.pid));
  const ready = new Promise((resolve, reject) => {
    let settled = false;
    const cleanup = () => {
      clearTimeout(timer);
      child.removeListener('message', onMessage);
      child.removeListener('exit', onExit);
    };
    const finish = (fn, value) => {
      if (settled) return;
      settled = true;
      cleanup();
      fn(value);
    };
    const onMessage = (message) => {
      if (!message || typeof message !== 'object') return;
      if (message.type === 'hmed:ready' && Number.isInteger(message.port) && message.port > 0 && message.port <= 65535) {
        finish(resolve, message.port);
      } else if (message.type === 'hmed:error') {
        const code = typeof message.code === 'string' ? message.code : 'ENGINE_START_FAILED';
        finish(reject, codedError(code));
      }
    };
    const onExit = (code) => {
      // Electron 39 peut emettre exit avant que le message hmed:ready du utilityProcess ne soit delivre.
      // On laisse une courte fenetre de grace pour recevoir ready ; sinon on rejette.
      debugLog('onExit handler code=' + code);
      setTimeout(() => {
        if (!settled) finish(reject, codedError(`ENGINE_EXITED_${typeof code === 'number' ? code : 'UNKNOWN'}`));
      }, 300);
    };
    const timer = setTimeout(() => finish(reject, codedError('ENGINE_START_TIMEOUT')), options.timeoutMs);
    child.on('message', onMessage);
    child.on('exit', onExit);
  });
  child.postMessage({
    type: 'hmed:init',
    token: options.token,
    ttlMs: options.ttlMs,
    staticDir: options.staticDir,
    appModulePath: options.appModulePath,
    appEnv: options.appEnv,
    dataDir: options.dataDir,
    port: options.port,
  });
  return ready.then((port) => ({
    child,
    port,
    origin: `http://127.0.0.1:${port}`,
  }));
}

function startNetworkWorker(electron) {
  if (!electron || !electron.utilityProcess || typeof electron.utilityProcess.fork !== 'function') return null;
  const child = electron.utilityProcess.fork(NETWORK_ENTRY, [], {
    serviceName: 'H-MED Network Engine',
  });
  activeUtilityChildren.add(child);
  child.once('exit', () => activeUtilityChildren.delete(child));
  child.postMessage({ type: 'hmed:network:init', enabled: true });
  return child;
}

function bootstrapDesktop(electron) {
  if (!electron || !electron.app) throw codedError('ELECTRON_REQUIRED');
  let mainWindow = null;
  let engineChild = null;
  let networkChild = null;
  let syncBridge = null;
  let localOrigin = null;
  let shuttingDown = false;
  let quitAfterCleanup = false;
  // La fermeture de la fenetre setup avant creation de la fenetre principale ne doit pas quitter l app.
  let startupInProgress = true;

  const gotLock = electron.app.requestSingleInstanceLock();
  if (!gotLock) {
    electron.app.quit();
    return;
  }

  electron.app.on('second-instance', () => {
    if (!mainWindow) return;
    if (typeof mainWindow.isMinimized === 'function' && mainWindow.isMinimized()) mainWindow.restore();
    mainWindow.show();
    mainWindow.focus();
  });

  electron.app.on('certificate-error', (event, _webContents, _url, _error, _certificate, callback) => {
    if (event && typeof event.preventDefault === 'function') event.preventDefault();
    if (typeof callback === 'function') callback(false);
  });

  const stopChildren = () => {
    for (const child of [networkChild, engineChild]) {
      if (child && typeof child.kill === 'function') {
        try { child.kill(); } catch { /* déjà arrêté */ }
      }
    }
    networkChild = null;
    engineChild = null;
  };

  const stopAll = async () => {
    debugLog('stopAll start');
    if (syncBridge) {
      const bridge = syncBridge;
      syncBridge = null;
      try { await bridge.stop(); } catch { /* arrêt best-effort */ }
    }
    stopChildren();
    debugLog('stopAll done');
  };

  electron.app.on('before-quit', () => {
    debugLog('before-quit');
    shuttingDown = true;
    if (syncBridge) syncBridge.stop().catch(() => {});
  });
  electron.app.on('will-quit', (event) => {
    debugLog('will-quit quitAfterCleanup=' + quitAfterCleanup + ' engine=' + Boolean(engineChild) + ' network=' + Boolean(networkChild) + ' bridge=' + Boolean(syncBridge));
    if (quitAfterCleanup) {
      stopChildren();
      return;
    }
    if (syncBridge || engineChild || networkChild) {
      if (event && typeof event.preventDefault === 'function') event.preventDefault();
      quitAfterCleanup = true;
      Promise.resolve().then(stopAll).catch((e) => debugLog('stopAll err ' + (e && e.message))).finally(() => {
        debugLog('calling app.exit(0) after cleanup');
        try { electron.app.exit(0); } catch (e) { debugLog('exit err '+e.message); }
      });
      return;
    }
    stopChildren();
  });
  electron.app.on('window-all-closed', () => {
    if (process.platform !== 'darwin' && !startupInProgress) electron.app.quit();
  });

  electron.app.whenReady().then(async () => {
    try {
      debugLog('whenReady start');
      const runtime = resolveRuntimeConfig(electron.app, process.env);
      debugLog('runtime ' + JSON.stringify({ staticDir: runtime.staticDir, appModulePath: runtime.appModulePath, secretsPath: runtime.secretsPath, dataDir: runtime.dataDir, configPath: runtime.configPath }));
      const defaultSession = electron.session.defaultSession;
      attachPermissionHandlers(defaultSession);

      let secrets;
      if (runtime.secretsPath && fs.existsSync(runtime.secretsPath)) {
        secrets = await loadExistingLocalSecrets({
          secretsPath: runtime.secretsPath,
          safeStorage: electron.safeStorage,
        });
      } else {
        // Refus fermé AVANT toute fenêtre de saisie si le coffre Windows est indisponible.
        debugLog('setup branch: check safeStorage');
        assertSafeStorageAvailable(electron.safeStorage);
        debugLog('safeStorage OK; load provisioning module');
        const provisioning = loadProvisioningModule(runtime.appModulePath);
        debugLog('provisioning module loaded provisionAdminHash=' + typeof provisioning.provisionAdminHash);
        if (typeof provisioning.provisionAdminHash !== 'function') {
          throw codedError('PROVISIONING_CALLBACK_MISSING');
        }
        debugLog('opening setup window');
        secrets = await runFirstLaunchSetup(electron, {
          runtime,
          safeStorage: electron.safeStorage,
          provisionAdminHash: provisioning.provisionAdminHash,
        });
        debugLog('setup completed');
      }

      // CRON_SECRET éphémère : mémoire uniquement, transmis au moteur via appEnv.
      const cronSecret = crypto.randomBytes(32).toString('base64url');
      const appEnv = {
        SESSION_SECRET: secrets.sessionSecret,
        ADMIN_PASSWORD_HASH: secrets.adminPasswordHash,
        CRON_SECRET: cronSecret,
      };
      // Port stable persiste dans %LOCALAPPDATA%\\H-MED\\config.json (ou HMED_CONFIG_DIR).
      // Aucun repli silencieux : si le port persiste est occupe, le moteur renvoie PORT_IN_USE
      // et l'application s'arrete avec un message recuperable sans reecrire la configuration.
      const localConfig = await ensureLocalConfig({ env: process.env, configPath: runtime.configPath });
      const localToken = crypto.randomBytes(32).toString('base64url');
      const engine = await startLocalEngine(electron, {
        token: localToken,
        ttlMs: DEFAULT_TOKEN_TTL_MS,
        staticDir: runtime.staticDir,
        appModulePath: runtime.appModulePath,
        appEnv,
        dataDir: runtime.dataDir,
        port: localConfig.config.port,
        timeoutMs: ENGINE_START_TIMEOUT_MS,
      });
      engineChild = engine.child;
      localOrigin = engine.origin;

      defaultSession.webRequest.onBeforeSendHeaders(
        { urls: [`${localOrigin}/*`] },
        (details, callback) => {
          if (typeof details.url === 'string' && details.url.startsWith(`${localOrigin}/`)) {
            callback({ requestHeaders: withLocalTokenHeader(details.requestHeaders, localToken) });
            return;
          }
          callback({ requestHeaders: details.requestHeaders });
        }
      );

      // Config locale de la sync : HMED_SYNC_HOUR (défaut 3h) et HMED_SYNC_INTERVAL_MS (secours).
      // Un échec du planificateur ne bloque jamais le démarrage de l'application.
      try {
        syncBridge = createSyncSchedulerBridge({
          port: engine.port,
          localToken,
          cronSecret,
          env: process.env,
          onError: (name, code) => {
            const safeName = String(name).replace(/[^A-Za-z0-9_-]/g, '').slice(0, 32) || 'sync';
            const safeCode = String(code).replace(/[^A-Za-z0-9_.-]/g, '').slice(0, 48) || 'SYNC_FAILED';
            process.stderr.write(`[hmed-desktop] sync ${safeName} echec (${safeCode})\n`);
          },
        });
        syncBridge.start();
      } catch (error) {
        syncBridge = null;
        const code = error && typeof error.code === 'string'
          ? error.code.replace(/[^A-Za-z0-9_.-]/g, '').slice(0, 64)
          : 'SYNC_SCHEDULER_UNAVAILABLE';
        process.stderr.write(`[hmed-desktop] planificateur sync indisponible (${code})\n`);
      }

      if (runtime.networkEnabled) {
        networkChild = startNetworkWorker(electron);
      }

      startupInProgress = false;
      mainWindow = new electron.BrowserWindow({
        width: 1440,
        height: 900,
        minWidth: 1024,
        minHeight: 700,
        show: false,
        backgroundColor: '#ffffff',
        autoHideMenuBar: true,
        title: APP_TITLE,
        webPreferences: buildWebPreferences(PRELOAD_ENTRY, { isPackaged: electron.app.isPackaged === true }),
      });
      attachNavigationGuards(mainWindow.webContents, { allowedOrigin: localOrigin });
      mainWindow.once('ready-to-show', () => {
        if (mainWindow) mainWindow.show();
      });
      mainWindow.on('closed', () => { mainWindow = null; });
      await mainWindow.loadURL(`${localOrigin}/`);
    } catch (error) {
      debugLog('startup catch ' + (error && (error.code || error.message)));
      const code = error && typeof error.code === 'string'
        ? error.code.replace(/[^A-Za-z0-9_.-]/g, '').slice(0, 64)
        : 'DESKTOP_START_FAILED';
      process.stderr.write(`[hmed-desktop] démarrage impossible (${code || 'DESKTOP_START_FAILED'})\n`);
      if (code !== 'SETUP_CANCELLED' && !shuttingDown && electron.dialog && typeof electron.dialog.showErrorBox === 'function') {
        try {
          const message = code === 'PORT_IN_USE'
            ? 'Le port local H-MED persiste est deja utilise par un autre programme. Liberez ce port puis relancez H-MED. La configuration et les preferences locales ne sont pas modifiees automatiquement.'
            : (code === 'LOCAL_CONFIG_CORRUPT' || code === 'LOCAL_CONFIG_INVALID')
              ? 'La configuration locale H-MED est invalide ou corrompue. Corrigez ou restaurez le fichier de configuration apres sauvegarde ; il n a pas ete ecrase automatiquement.'
              : `Impossible de dÃ©marrer H-MED (${code || 'DESKTOP_START_FAILED'}).`;
          electron.dialog.showErrorBox('H-MED', message);
        } catch { /* ignore */ }
      }
      electron.app.quit();
    }
  }).catch(() => {
    electron.app.quit();
  });
}

// Electron 39 peut charger le main script sans require.main === module ; on detecte l'API app.
if (electronModule && electronModule.app) {
  bootstrapDesktop(electronModule);
}

module.exports = {
  APP_TITLE,
  buildWebPreferences,
  isAllowedAppUrl,
  attachNavigationGuards,
  attachStrictNavigationGuards,
  attachPermissionHandlers,
  withLocalTokenHeader,
  resolveRuntimeConfig,
  initializeLocalSecrets,
  loadProvisioningModule,
  loadProvisioningCallback,
  runFirstLaunchSetup,
  startLocalEngine,
  startNetworkWorker,
  bootstrapDesktop,
  SETUP_HTML_ENTRY,
  SETUP_PRELOAD_ENTRY,
  SETUP_IPC_CHANNEL,
};
