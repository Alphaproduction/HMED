#!/usr/bin/env node
/** Verification statique du socle desktop H-MED (sans lancer Electron). */
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const failures = [];
function check(cond, message) { if (!cond) failures.push(message); }
const required = [
  'desktop/main.cjs', 'desktop/preload.cjs', 'desktop/engine/local-server.cjs',
  'desktop/engine/scheduler.cjs', 'desktop/network/worker.cjs', 'desktop/network/connectivity.cjs',
  'desktop/security/local-guard.cjs', 'desktop/security/secrets.cjs', 'desktop/sync/outbox.cjs',
  'desktop/storage/d1-compat.cjs', 'desktop/storage/databases.cjs', 'desktop/storage/migrations.cjs',
  'desktop/storage/import-export.cjs', 'desktop/storage/backup.cjs',
  'desktop/migrations/production/0001_baseline.sql', 'desktop/migrations/history/0001_baseline.sql',
];
for (const rel of required) check(fs.existsSync(path.join(root, rel)), 'fichier desktop manquant: ' + rel);
if (fs.existsSync(path.join(root, 'desktop/main.cjs'))) {
  const main = fs.readFileSync(path.join(root, 'desktop/main.cjs'), 'utf8');
  check(/contextIsolation\s*:\s*true/.test(main), 'main.cjs: contextIsolation:true manquant');
  check(/nodeIntegration\s*:\s*false/.test(main), 'main.cjs: nodeIntegration:false manquant');
  check(/sandbox\s*:\s*true/.test(main), 'main.cjs: sandbox:true manquant');
  check(/webSecurity\s*:\s*true/.test(main), 'main.cjs: webSecurity:true manquant');
  check(!/nodeIntegration\s*:\s*true|contextIsolation\s*:\s*false|webSecurity\s*:\s*false/.test(main), 'main.cjs: option Electron dangereuse');
}
const headers = fs.readFileSync(path.join(root, 'public/_headers'), 'utf8');
check(!headers.includes("'unsafe-eval'"), 'CSP _headers contient encore unsafe-eval');
check(!headers.includes('duckduckgo'), 'CSP _headers contient encore DuckDuckGo');
const appJs = fs.readFileSync(path.join(root, 'public/static/app.js'), 'utf8');
check(!/\beval\s*\(/.test(appJs), 'app.js contient encore eval(');
check(!/new\s+Function\s*\(/.test(appJs), 'app.js contient encore new Function');
const chat = fs.readFileSync(path.join(root, 'public/static/modules/cosmetic-ai-chat.js'), 'utf8');
check(!/api\.duckduckgo\.com/.test(chat), 'cosmetic-ai-chat.js appelle encore DuckDuckGo');
// Verification configuration packaging (Phase B) : nom hmed, NSIS x64, icone, prebuild preserve.
const ebPath = path.join(root, 'electron-builder.yml');
check(fs.existsSync(ebPath), 'electron-builder.yml manquant');
if (fs.existsSync(ebPath)) {
  const eb = fs.readFileSync(ebPath, 'utf8');
  check(/^productName:\s*H-MED\s*$/m.test(eb), 'electron-builder.yml: productName H-MED manquant');
  check(/^extraMetadata:\s*\n\s+name:\s*hmed\s*$/m.test(eb), 'electron-builder.yml: extraMetadata.name hmed manquant');
  check(/^npmRebuild:\s*false\s*$/m.test(eb), 'electron-builder.yml: npmRebuild false manquant');
  check(/asarUnpack:/.test(eb) && /node_modules\/better-sqlite3/.test(eb), 'electron-builder.yml: asarUnpack better-sqlite3 manquant');
  check(/target:\s*nsis/.test(eb) && /x64/.test(eb), 'electron-builder.yml: cible NSIS x64 manquante');
  const iconPath = path.join(root, 'build', 'icon.ico');
  check(fs.existsSync(iconPath), 'build/icon.ico manquant');
  if (fs.existsSync(iconPath)) {
    const ico = fs.readFileSync(iconPath);
    check(ico.length > 1000 && ico[0] === 0 && ico[1] === 0 && ico[2] === 1 && ico[3] === 0, 'build/icon.ico invalide');
  }
}
// Aucun chemin userData/installateur code en dur sur l ancien nom de paquet.
for (const rel of ['desktop/main.cjs','desktop/preload.cjs','desktop/setup-preload.cjs','desktop/security/secrets.cjs','desktop/security/setup-flow.cjs']) {
  if (fs.existsSync(path.join(root, rel))) {
    const src = fs.readFileSync(path.join(root, rel), 'utf8');
    check(!/Roaming[\\/]webapp|Programs[\\/]webapp/.test(src), rel + ': chemin webapp code en dur');
  }
}
const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
const readme = fs.readFileSync(path.join(root, 'README.md'), 'utf8');
check(/^\d+\.\d+\.\d+$/.test(pkg.version), 'package.json version invalide');
check(readme.includes('APP_VERSION: ' + pkg.version), 'README APP_VERSION desaligne');
const src = fs.readFileSync(path.join(root, 'src/index.tsx'), 'utf8');
check(src.includes(": '" + pkg.version + "'"), 'fallback APP_VERSION desaligne');
if (failures.length) { console.error('desktop-check: ECHEC\n- ' + failures.join('\n- ')); process.exit(1); }
console.log('desktop-check: OK — ' + required.length + ' fichiers requis, CSP/eval/version conformes.');