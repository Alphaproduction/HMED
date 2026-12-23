#!/usr/bin/env node
/** Source unique de version : package.json. Verifie/synchronise README, version.json, vite et fallback APP_VERSION. */
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const pkgPath = path.join(root, 'package.json');
// Normalisation EOL : un clone Windows (core.autocrlf=true) produit du CRLF ; la comparaison est faite en LF.
const read = (rel) => fs.readFileSync(path.join(root, rel), 'utf8').replace(/\r\n/g, '\n');
const write = (rel, text) => fs.writeFileSync(path.join(root, rel), text, 'utf8');
function expectedFiles(version) {
  return {
    'README.md': read('README.md').replace(/^(# .* - v)\d+\.\d+\.\d+/m, '$1' + version).replace(/APP_VERSION: \d+\.\d+\.\d+/, 'APP_VERSION: ' + version),
    'public/static/version.json': JSON.stringify({ name: 'h-med', version, source: 'package.json' }, null, 2) + '\n',
    'src/index.tsx': read('src/index.tsx').replace(/__APP_VERSION__ === 'string' \? __APP_VERSION__ : '\d+\.\d+\.\d+'/, "__APP_VERSION__ === 'string' ? __APP_VERSION__ : '" + version + "'"),
    'package-lock.json': read('package-lock.json').replace(/("name": "webapp",\r?\n\s*"version": )"9\.2\.1"/, '$1"' + version + '"').replace(/(packages": \{\r?\n\s*"": \{\r?\n\s*"name": "webapp",\r?\n\s*"version": )"9\.2\.1"/, '$1"' + version + '"'),
  };
}
function check() {
  const version = JSON.parse(read('package.json')).version;
  const diffs = [];
  for (const [rel, expected] of Object.entries(expectedFiles(version))) {
    if (read(rel) !== expected) diffs.push(rel);
  }
  return { version, diffs, ok: diffs.length === 0 };
}
if (require.main === module) {
  const version = JSON.parse(read('package.json')).version;
  if (!/^\d+\.\d+\.\d+$/.test(version)) { console.error('Version invalide: ' + version); process.exit(1); }
  if (process.argv.includes('--check')) {
    const r = check();
    if (!r.ok) { console.error('Versions desalignees: ' + r.diffs.join(', ')); process.exit(1); }
    console.log('Version unique OK: ' + r.version);
  } else {
    for (const [rel, text] of Object.entries(expectedFiles(version))) write(rel, text);
    console.log('Version synchronisee: ' + version);
  }
}
module.exports = { check, expectedFiles };
