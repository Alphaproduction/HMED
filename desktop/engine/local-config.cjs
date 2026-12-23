'use strict';

/**
 * Configuration locale H-MED Desktop — port loopback stable.
 *
 * Le port d'écoute du moteur local est persisté dans
 *   %LOCALAPPDATA%\H-MED\config.json
 * pour que l'origine http://127.0.0.1:<port> reste identique entre deux
 * lancements (localStorage / IndexedDB / cookies sont liés à l'origine).
 *
 * Format version 1 : { "version": 1, "port": <1..65535>, "createdAt": ISO }.
 * - premier lancement : choix d'un port libre dans une plage configurable
 *   (47820–47919 par défaut), ou port attribué par l'OS en mode éphémère
 *   (range { start: 0, end: 0 } ou port: 0), puis création atomique ;
 * - lancements suivants : relecture stricte, aucun nouveau tirage ;
 * - config corrompue : LocalConfigError LOCAL_CONFIG_CORRUPT sans écrasement ;
 * - aucun jeton, secret ou mot de passe n'est stocké dans ce fichier.
 */

const crypto = require('node:crypto');
const fs = require('node:fs');
const net = require('node:net');
const os = require('node:os');
const path = require('node:path');

const CONFIG_FILENAME = 'config.json';
const CONFIG_VERSION = 1;
const DEFAULT_PORT_RANGE = Object.freeze({ start: 47820, end: 47919 });
const LOOPBACK_HOST = '127.0.0.1';

const LOCAL_CONFIG_ERROR_CODES = Object.freeze({
  CORRUPT: 'LOCAL_CONFIG_CORRUPT',
  INVALID: 'LOCAL_CONFIG_INVALID',
  READ_FAILED: 'LOCAL_CONFIG_READ_FAILED',
  WRITE_FAILED: 'LOCAL_CONFIG_WRITE_FAILED',
  NOT_FOUND: 'LOCAL_CONFIG_NOT_FOUND',
  NO_FREE_PORT: 'NO_FREE_PORT',
});

class LocalConfigError extends Error {
  constructor(code, message, details = {}) {
    super(message);
    this.name = 'LocalConfigError';
    this.code = code;
    if (details && typeof details === 'object') Object.assign(this, details);
  }
}

function configError(code, message, details) {
  return new LocalConfigError(code, message, details);
}

function isPlainObject(value) {
  if (value === null || typeof value !== 'object') return false;
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

function assertOptions(options) {
  if (options === undefined) return {};
  if (!isPlainObject(options)) {
    throw configError(LOCAL_CONFIG_ERROR_CODES.INVALID, 'Options de configuration invalides');
  }
  return options;
}

/**
 * Résout le chemin du fichier de configuration.
 * Priorité : options.configPath (tests / injection), puis
 * %LOCALAPPDATA%\H-MED\config.json, puis repli par plateforme.
 */
function resolveConfigPath(options = {}) {
  const opts = assertOptions(options);
  if (opts.configPath !== undefined) {
    if (typeof opts.configPath !== 'string' || opts.configPath.trim().length === 0) {
      throw configError(LOCAL_CONFIG_ERROR_CODES.INVALID, 'configPath doit être une chaîne non vide');
    }
    return path.resolve(opts.configPath);
  }
  const env = opts.env && typeof opts.env === 'object' ? opts.env : process.env;
  const platform = typeof opts.platform === 'string' ? opts.platform : process.platform;
  const homedir = typeof opts.homedir === 'string' && opts.homedir.length > 0 ? opts.homedir : os.homedir();

  if (typeof env.LOCALAPPDATA === 'string' && env.LOCALAPPDATA.trim().length > 0) {
    return path.join(env.LOCALAPPDATA, 'H-MED', CONFIG_FILENAME);
  }
  if (platform === 'win32') {
    return path.join(homedir, 'AppData', 'Local', 'H-MED', CONFIG_FILENAME);
  }
  if (typeof env.XDG_CONFIG_HOME === 'string' && env.XDG_CONFIG_HOME.trim().length > 0) {
    return path.join(env.XDG_CONFIG_HOME, 'h-med', CONFIG_FILENAME);
  }
  return path.join(homedir, '.config', 'h-med', CONFIG_FILENAME);
}

/**
 * Valide la forme stricte d'une configuration version 1.
 * Retourne un objet gelé { version: 1, port, createdAt }.
 */
function validateLocalConfig(value) {
  if (!isPlainObject(value)) {
    throw configError(LOCAL_CONFIG_ERROR_CODES.INVALID, 'Configuration locale invalide : objet attendu');
  }
  const keys = Object.keys(value);
  const allowed = ['version', 'port', 'createdAt'];
  if (keys.length !== allowed.length || keys.some((key) => !allowed.includes(key))) {
    throw configError(
      LOCAL_CONFIG_ERROR_CODES.INVALID,
      'Configuration locale invalide : clés attendues version, port, createdAt'
    );
  }
  if (value.version !== CONFIG_VERSION) {
    throw configError(
      LOCAL_CONFIG_ERROR_CODES.INVALID,
      `Configuration locale invalide : version ${String(value.version)} non supportée (attendu ${CONFIG_VERSION})`
    );
  }
  if (!Number.isInteger(value.port) || value.port < 1 || value.port > 65535) {
    throw configError(
      LOCAL_CONFIG_ERROR_CODES.INVALID,
      'Configuration locale invalide : port doit être un entier compris entre 1 et 65535'
    );
  }
  if (typeof value.createdAt !== 'string'
    || value.createdAt.trim().length === 0
    || !Number.isFinite(Date.parse(value.createdAt))) {
    throw configError(
      LOCAL_CONFIG_ERROR_CODES.INVALID,
      'Configuration locale invalide : createdAt doit être une date ISO valide'
    );
  }
  return Object.freeze({ version: CONFIG_VERSION, port: value.port, createdAt: value.createdAt });
}

/**
 * Lit la configuration. Retourne null si le fichier est absent ; lève
 * LOCAL_CONFIG_CORRUPT (sans rien modifier) si le JSON ou le schéma est
 * invalide, LOCAL_CONFIG_READ_FAILED pour une autre erreur d'E/S.
 */
function loadLocalConfig(options = {}) {
  const opts = assertOptions(options);
  const filePath = resolveConfigPath(opts);
  let raw;
  try {
    raw = fs.readFileSync(filePath, 'utf8');
  } catch (error) {
    if (error && error.code === 'ENOENT') return null;
    throw configError(
      LOCAL_CONFIG_ERROR_CODES.READ_FAILED,
      `Lecture impossible de la configuration locale : ${filePath}`,
      { filePath, cause: error }
    );
  }
  let parsed;
  try {
    parsed = JSON.parse(raw);
  } catch (error) {
    throw configError(
      LOCAL_CONFIG_ERROR_CODES.CORRUPT,
      `Configuration locale corrompue (JSON invalide) : ${filePath}`,
      { filePath, cause: error }
    );
  }
  try {
    return validateLocalConfig(parsed);
  } catch (error) {
    throw configError(
      LOCAL_CONFIG_ERROR_CODES.CORRUPT,
      `Configuration locale corrompue ou invalide : ${filePath}`,
      { filePath, cause: error }
    );
  }
}

function writeTempFile(filePath, content) {
  const directory = path.dirname(filePath);
  fs.mkdirSync(directory, { recursive: true });
  const tempPath = path.join(
    directory,
    `.${path.basename(filePath)}.tmp-${process.pid}-${crypto.randomBytes(6).toString('hex')}`
  );
  let fd = null;
  try {
    fd = fs.openSync(tempPath, 'wx', 0o600);
    fs.writeFileSync(fd, content, 'utf8');
    fs.fsyncSync(fd);
    fs.closeSync(fd);
    fd = null;
    return tempPath;
  } catch (error) {
    if (fd !== null) {
      try { fs.closeSync(fd); } catch { /* ignore */ }
    }
    try { fs.rmSync(tempPath, { force: true }); } catch { /* ignore */ }
    throw error;
  }
}

function wrapWriteError(filePath, error) {
  if (error instanceof LocalConfigError) return error;
  return configError(
    LOCAL_CONFIG_ERROR_CODES.WRITE_FAILED,
    `Écriture impossible de la configuration locale : ${filePath}`,
    { filePath, cause: error }
  );
}

/**
 * Création atomique sans écrasement : le fichier complet est écrit et fsync
 * dans un temporaire du même répertoire, puis lié au chemin final. Si le
 * chemin existe déjà (course), retourne { created: false } sans y toucher.
 */
function createConfigAtomically(filePath, config) {
  const content = `${JSON.stringify(config, null, 2)}\n`;
  let tempPath = null;
  try {
    tempPath = writeTempFile(filePath, content);
  } catch (error) {
    throw wrapWriteError(filePath, error);
  }
  try {
    try {
      fs.linkSync(tempPath, filePath);
      return { created: true };
    } catch (error) {
      if (error && error.code === 'EEXIST') return { created: false };
      if (error && ['EPERM', 'ENOSYS', 'ENOTSUP', 'EXDEV'].includes(error.code)) {
        try {
          fs.copyFileSync(tempPath, filePath, fs.constants.COPYFILE_EXCL);
          return { created: true };
        } catch (copyError) {
          if (copyError && copyError.code === 'EEXIST') return { created: false };
          throw copyError;
        }
      }
      throw error;
    }
  } catch (error) {
    throw wrapWriteError(filePath, error);
  } finally {
    try { fs.rmSync(tempPath, { force: true }); } catch { /* ignore */ }
  }
}

function replaceConfigAtomically(filePath, config) {
  const content = `${JSON.stringify(config, null, 2)}\n`;
  let tempPath = null;
  try {
    tempPath = writeTempFile(filePath, content);
    fs.renameSync(tempPath, filePath);
    tempPath = null;
  } catch (error) {
    throw wrapWriteError(filePath, error);
  } finally {
    if (tempPath) {
      try { fs.rmSync(tempPath, { force: true }); } catch { /* ignore */ }
    }
  }
}

function resolveCreatedAt(nowOption) {
  const value = typeof nowOption === 'function'
    ? nowOption()
    : (nowOption === undefined ? new Date() : nowOption);
  const date = value instanceof Date ? new Date(value.getTime()) : new Date(value);
  if (Number.isNaN(date.getTime())) {
    throw configError(LOCAL_CONFIG_ERROR_CODES.INVALID, 'Date de création invalide');
  }
  return date.toISOString();
}

function tryBindLoopback(port, host) {
  return new Promise((resolve, reject) => {
    const server = net.createServer();
    const cleanup = () => {
      server.removeListener('error', onError);
      server.removeListener('listening', onListening);
    };
    const onError = (error) => {
      cleanup();
      if (error && (error.code === 'EADDRINUSE' || error.code === 'EACCES')) {
        resolve({ ok: false, code: error.code });
        return;
      }
      reject(error);
    };
    const onListening = () => {
      const address = server.address();
      const boundPort = address && typeof address === 'object' ? address.port : null;
      cleanup();
      try {
        server.close((closeError) => {
          if (closeError) reject(closeError);
          else resolve({ ok: true, port: boundPort });
        });
      } catch (error) {
        reject(error);
      }
    };
    server.once('error', onError);
    server.once('listening', onListening);
    server.listen(port, host);
  });
}

function assertLoopbackHost(host) {
  if (host !== LOOPBACK_HOST) {
    throw configError(
      LOCAL_CONFIG_ERROR_CODES.INVALID,
      'Le port local doit être sondé et lié exclusivement sur 127.0.0.1'
    );
  }
}

function validateProbePort(port) {
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw configError(LOCAL_CONFIG_ERROR_CODES.INVALID, 'Le port à sonder doit être un entier compris entre 1 et 65535');
  }
}

/**
 * Teste si un port TCP loopback est libre (bind puis fermeture immédiate).
 * Retourne true si le bind a réussi, false si EADDRINUSE/EACCES.
 */
async function probeLoopbackPort(port, host = LOOPBACK_HOST) {
  validateProbePort(port);
  assertLoopbackHost(host);
  const result = await tryBindLoopback(port, host);
  return result.ok;
}

function normalizePortRange(input) {
  const range = input === undefined ? DEFAULT_PORT_RANGE : input;
  if (!isPlainObject(range)) {
    throw configError(LOCAL_CONFIG_ERROR_CODES.INVALID, 'Plage de ports invalide');
  }
  const start = range.start !== undefined ? range.start : range.startPort;
  const end = range.end !== undefined ? range.end : range.endPort;
  if (!Number.isInteger(start) || !Number.isInteger(end)
    || start < 0 || end > 65535 || start > end) {
    throw configError(
      LOCAL_CONFIG_ERROR_CODES.INVALID,
      'Plage de ports invalide : entiers attendus, 0 ≤ start ≤ end ≤ 65535'
    );
  }
  if (start === 0 && end !== 0) {
    throw configError(
      LOCAL_CONFIG_ERROR_CODES.INVALID,
      'Plage de ports invalide : le mode éphémère doit être exactement { start: 0, end: 0 }'
    );
  }
  return { start, end };
}

/**
 * Trouve un port libre sur 127.0.0.1.
 * - range { start, end } : essai séquentiel des ports de la plage ;
 * - range { start: 0, end: 0 } : port attribué par l'OS (port 0) ;
 * - options.probePort(port, host) : sonde injectable pour les tests ;
 * - options.excludePorts : ports à ignorer (migration explicite) ;
 * - options.allocatePort() : allocation éphémère injectable.
 * Lève NO_FREE_PORT si la plage est épuisée, sans repli hors plage.
 */
async function findFreePort(options = {}) {
  const opts = assertOptions(options);
  const rangeInput = opts.range !== undefined ? opts.range : opts.portRange;
  const range = normalizePortRange(rangeInput);
  const host = opts.host === undefined ? LOOPBACK_HOST : opts.host;
  assertLoopbackHost(host);

  if (range.start === 0) {
    if (typeof opts.allocatePort === 'function') {
      const assigned = await opts.allocatePort();
      validateProbePort(assigned);
      return assigned;
    }
    const binding = await tryBindLoopback(0, host);
    if (!binding.ok || !Number.isInteger(binding.port) || binding.port < 1) {
      throw configError(
        LOCAL_CONFIG_ERROR_CODES.NO_FREE_PORT,
        'Impossible d’obtenir un port loopback éphémère auprès du système'
      );
    }
    return binding.port;
  }

  const excluded = new Set(
    Array.isArray(opts.excludePorts)
      ? opts.excludePorts.filter((port) => Number.isInteger(port))
      : []
  );
  const customProbe = typeof opts.probePort === 'function' ? opts.probePort : null;
  for (let port = range.start; port <= range.end; port += 1) {
    if (excluded.has(port)) continue;
    let free;
    if (customProbe) {
      free = Boolean(await customProbe(port, host));
    } else {
      const binding = await tryBindLoopback(port, host);
      free = binding.ok;
    }
    if (free) return port;
  }
  throw configError(
    LOCAL_CONFIG_ERROR_CODES.NO_FREE_PORT,
    `Aucun port loopback libre dans la plage ${range.start}–${range.end}`
  );
}

/**
 * Charge la configuration existante ou la crée atomiquement au premier
 * lancement. Retourne { config, filePath, created }.
 * Une configuration corrompue lève LOCAL_CONFIG_CORRUPT avant toute écriture.
 */
async function ensureLocalConfig(options = {}) {
  const opts = assertOptions(options);
  const filePath = resolveConfigPath(opts);
  const existing = loadLocalConfig({ configPath: filePath });
  if (existing) return { config: existing, filePath, created: false };

  let port;
  if (opts.port !== undefined) {
    if (!Number.isInteger(opts.port) || opts.port < 0 || opts.port > 65535) {
      throw configError(
        LOCAL_CONFIG_ERROR_CODES.INVALID,
        'port doit être un entier compris entre 0 et 65535'
      );
    }
    if (opts.port === 0) {
      port = await findFreePort({
        range: { start: 0, end: 0 },
        allocatePort: opts.allocatePort,
      });
    } else {
      port = opts.port;
    }
  } else {
    port = await findFreePort({
      range: opts.range !== undefined ? opts.range : opts.portRange,
      probePort: opts.probePort,
      allocatePort: opts.allocatePort,
      host: opts.host,
      excludePorts: opts.excludePorts,
    });
  }

  const config = validateLocalConfig({
    version: CONFIG_VERSION,
    port,
    createdAt: resolveCreatedAt(opts.now),
  });
  const outcome = createConfigAtomically(filePath, config);
  if (!outcome.created) {
    const concurrent = loadLocalConfig({ configPath: filePath });
    if (concurrent) return { config: concurrent, filePath, created: false };
    throw configError(
      LOCAL_CONFIG_ERROR_CODES.WRITE_FAILED,
      `Création de la configuration locale impossible : ${filePath}`,
      { filePath }
    );
  }
  return { config, filePath, created: true };
}

/**
 * Migration explicite du port stable : sélectionne un nouveau port (ou utilise
 * options.port), puis remplace atomiquement la configuration en conservant
 * createdAt. Refuse une configuration absente ou corrompue sans l'écraser.
 * ATTENTION : changer de port change l'origine et donc le stockage
 * localStorage/IndexedDB du renderer ; voir docs/desktop/PORT_STABLE.md.
 */
async function migrateLocalPort(options = {}) {
  const opts = assertOptions(options);
  const filePath = resolveConfigPath(opts);
  const existing = loadLocalConfig({ configPath: filePath });
  if (!existing) {
    throw configError(
      LOCAL_CONFIG_ERROR_CODES.NOT_FOUND,
      `Aucune configuration locale à migrer : ${filePath}`,
      { filePath }
    );
  }

  let newPort;
  if (opts.port !== undefined) {
    if (!Number.isInteger(opts.port) || opts.port < 0 || opts.port > 65535) {
      throw configError(
        LOCAL_CONFIG_ERROR_CODES.INVALID,
        'port doit être un entier compris entre 0 et 65535'
      );
    }
    if (opts.port === 0) {
      for (let attempt = 0; attempt < 5; attempt += 1) {
        const candidate = await findFreePort({
          range: { start: 0, end: 0 },
          allocatePort: opts.allocatePort,
        });
        if (candidate !== existing.port) {
          newPort = candidate;
          break;
        }
      }
      if (newPort === undefined) {
        throw configError(
          LOCAL_CONFIG_ERROR_CODES.NO_FREE_PORT,
          'Impossible d’obtenir un port éphémère distinct du port actuel'
        );
      }
    } else {
      newPort = opts.port;
    }
  } else {
    newPort = await findFreePort({
      range: opts.range !== undefined ? opts.range : opts.portRange,
      probePort: opts.probePort,
      allocatePort: opts.allocatePort,
      host: opts.host,
      excludePorts: [existing.port],
    });
  }

  const updated = validateLocalConfig({
    version: CONFIG_VERSION,
    port: newPort,
    createdAt: existing.createdAt,
  });
  if (newPort === existing.port) {
    return {
      config: existing,
      filePath,
      previousPort: existing.port,
      changed: false,
    };
  }
  replaceConfigAtomically(filePath, updated);
  return {
    config: updated,
    filePath,
    previousPort: existing.port,
    changed: true,
  };
}

module.exports = {
  CONFIG_FILENAME,
  CONFIG_VERSION,
  DEFAULT_PORT_RANGE,
  LOCAL_CONFIG_ERROR_CODES,
  LocalConfigError,
  resolveConfigPath,
  getConfigPath: resolveConfigPath,
  validateLocalConfig,
  loadLocalConfig,
  readLocalConfig: loadLocalConfig,
  ensureLocalConfig,
  loadOrCreateLocalConfig: ensureLocalConfig,
  findFreePort,
  findAvailablePort: findFreePort,
  probeLoopbackPort,
  migrateLocalPort,
};
