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

const APP_TITLE = 'H-MED Desktop';
const ENGINE_ENTRY = path.join(__dirname, 'engine', 'local-server.cjs');
const NETWORK_ENTRY = path.join(__dirname, 'network', 'worker.cjs');
const PRELOAD_ENTRY = path.join(__dirname, 'preload.cjs');
const ENGINE_START_TIMEOUT_MS = 15000;
const DEFAULT_HONO_APP_BUNDLE = path.join('desktop-build', 'hono-app.cjs');

let electronModule = null;
try {
  // eslint-disable-next-line global-require
  const loaded = require('electron');
  if (loaded && typeof loaded === 'object' && loaded.app) electronModule = loaded;
} catch (error) {
  if (!error || error.code !== 'MODULE_NOT_FOUND') throw error;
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

  let staticDir = null;
  if (typeof env.HMED_STATIC_DIR === 'string' && env.HMED_STATIC_DIR.length > 0) {
    const configured = path.resolve(env.HMED_STATIC_DIR);
    if (isDirectory(configured)) staticDir = configured;
  }
  if (!staticDir) {
    const distDir = path.join(appPath, 'dist');
    const publicDir = path.join(appPath, 'public');
    if (isDirectory(distDir)) staticDir = distDir;
    else if (isDirectory(publicDir)) staticDir = publicDir;
  }

  let appModulePath = null;
  if (typeof env.HMED_HONO_APP_BUNDLE === 'string' && env.HMED_HONO_APP_BUNDLE.length > 0) {
    const configuredBundle = path.resolve(env.HMED_HONO_APP_BUNDLE);
    if (isFile(configuredBundle)) appModulePath = configuredBundle;
  }
  if (!appModulePath) {
    const defaultBundle = path.join(appPath, DEFAULT_HONO_APP_BUNDLE);
    if (isFile(defaultBundle)) appModulePath = defaultBundle;
  }

  return {
    appPath,
    staticDir,
    appModulePath,
    networkEnabled: env.HMED_DESKTOP_NETWORK === '1',
    secretsPath: userDataPath ? path.join(userDataPath, 'secrets.enc') : null,
    // Donnees runtime hors dossier d'installation et hors OneDrive.
    dataDir: (typeof env.HMED_DATA_DIR === 'string' && env.HMED_DATA_DIR.trim().length > 0)
      ? path.resolve(env.HMED_DATA_DIR)
      : path.join(env.LOCALAPPDATA || (app && typeof app.getPath === 'function' ? app.getPath('appData') : os.homedir()), 'H-MED', 'data'),
  };
}

async function initializeLocalSecrets(options = {}) {
  const { safeStorage, secretsPath, createAdminHash } = options;
  if (!safeStorage || typeof safeStorage.isAvailable !== 'function') {
    throw new SecretsError('SAFE_STORAGE_UNAVAILABLE');
  }
  let available = false;
  try {
    available = safeStorage.isAvailable() === true;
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

function loadProvisioningCallback(appModulePath) {
  if (!appModulePath) return undefined;
  try {
    // eslint-disable-next-line global-require, import/no-dynamic-require
    const mod = require(appModulePath);
    if (mod && typeof mod.provisionAdminHash === 'function') return mod.provisionAdminHash;
    if (mod && mod.default && typeof mod.default.provisionAdminHash === 'function') {
      return mod.default.provisionAdminHash;
    }
  } catch {
    return undefined;
  }
  return undefined;
}

function startLocalEngine(electron, options) {
  if (!electron || !electron.utilityProcess || typeof electron.utilityProcess.fork !== 'function') {
    return Promise.reject(codedError('UTILITY_PROCESS_UNAVAILABLE'));
  }
  const child = electron.utilityProcess.fork(ENGINE_ENTRY, [], {
    serviceName: 'H-MED Local Engine',
  });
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
      finish(reject, codedError(`ENGINE_EXITED_${typeof code === 'number' ? code : 'UNKNOWN'}`));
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
  child.postMessage({ type: 'hmed:network:init', enabled: true });
  return child;
}

function bootstrapDesktop(electron) {
  if (!electron || !electron.app) throw codedError('ELECTRON_REQUIRED');
  let mainWindow = null;
  let engineChild = null;
  let networkChild = null;
  let localOrigin = null;
  let shuttingDown = false;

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

  electron.app.on('before-quit', () => { shuttingDown = true; });
  electron.app.on('will-quit', stopChildren);
  electron.app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') electron.app.quit();
  });

  electron.app.whenReady().then(async () => {
    try {
      const runtime = resolveRuntimeConfig(electron.app, process.env);
      const defaultSession = electron.session.defaultSession;
      attachPermissionHandlers(defaultSession);

      let appEnv = {};
      const createAdminHash = loadProvisioningCallback(runtime.appModulePath);
      const secretState = await initializeLocalSecrets({
        safeStorage: electron.safeStorage,
        secretsPath: runtime.secretsPath,
        createAdminHash,
      });
      if (secretState.provisioned) {
        appEnv = {
          SESSION_SECRET: secretState.secrets.sessionSecret,
          ADMIN_PASSWORD_HASH: secretState.secrets.adminPasswordHash,
        };
      }

      const localToken = crypto.randomBytes(32).toString('base64url');
      const engine = await startLocalEngine(electron, {
        token: localToken,
        ttlMs: DEFAULT_TOKEN_TTL_MS,
        staticDir: runtime.staticDir,
        appModulePath: runtime.appModulePath,
        appEnv,
        dataDir: runtime.dataDir,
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

      if (runtime.networkEnabled) {
        networkChild = startNetworkWorker(electron);
      }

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
      const code = error && typeof error.code === 'string'
        ? error.code.replace(/[^A-Za-z0-9_.-]/g, '').slice(0, 64)
        : 'DESKTOP_START_FAILED';
      process.stderr.write(`[hmed-desktop] démarrage impossible (${code || 'DESKTOP_START_FAILED'})\n`);
      if (!shuttingDown && electron.dialog && typeof electron.dialog.showErrorBox === 'function') {
        try { electron.dialog.showErrorBox('H-MED', `Impossible de démarrer H-MED (${code || 'DESKTOP_START_FAILED'}).`); } catch { /* ignore */ }
      }
      electron.app.quit();
    }
  }).catch(() => {
    electron.app.quit();
  });
}

if (electronModule && require.main === module) {
  bootstrapDesktop(electronModule);
}

module.exports = {
  APP_TITLE,
  buildWebPreferences,
  isAllowedAppUrl,
  attachNavigationGuards,
  attachPermissionHandlers,
  withLocalTokenHeader,
  resolveRuntimeConfig,
  initializeLocalSecrets,
  startLocalEngine,
  startNetworkWorker,
  bootstrapDesktop,
};
