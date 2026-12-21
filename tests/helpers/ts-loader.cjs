/**
 * Charge un module TypeScript/TSX du dossier src/ dans Jest (CommonJS)
 * en le bundlant a la volee avec esbuild (deja present via vite).
 * Aucun fichier n'est ecrit sur disque.
 */
const path = require('node:path');
const Module = require('node:module');
const esbuild = require('esbuild');

const ROOT = path.resolve(__dirname, '..', '..');
const cache = new Map();

function loadTsModule(relativePath) {
  if (cache.has(relativePath)) return cache.get(relativePath);

  const entry = path.resolve(ROOT, relativePath);
  const result = esbuild.buildSync({
    entryPoints: [entry],
    bundle: true,
    format: 'cjs',
    platform: 'node',
    target: 'node22',
    write: false,
    logLevel: 'silent',
    absWorkingDir: ROOT,
  });

  const code = result.outputFiles[0].text;
  const mod = new Module(entry, module);
  mod.filename = entry;
  mod.paths = Module._nodeModulePaths(path.dirname(entry));
  mod._compile(code, entry);

  cache.set(relativePath, mod.exports);
  return mod.exports;
}

module.exports = { loadTsModule, ROOT };
