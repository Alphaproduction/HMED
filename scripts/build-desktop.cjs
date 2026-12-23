#!/usr/bin/env node
/** Bundle le backend Hono existant pour le utilityProcess Electron (sans reecrire les routes). */
const path = require('node:path');
const fs = require('node:fs');
const esbuild = require('esbuild');
const root = path.resolve(__dirname, '..');
const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
(async () => {
  const outdir = path.join(root, 'desktop-build');
  fs.mkdirSync(outdir, { recursive: true });
  const result = await esbuild.build({
    entryPoints: [path.join(root, 'desktop/engine/hono-entry.ts')],
    bundle: true, platform: 'node', format: 'cjs', target: 'node22',
    outfile: path.join(outdir, 'hono-app.cjs'),
    external: ['better-sqlite3', 'electron'],
    plugins: [{
      name: 'hmed-local-self-url-stub',
      setup(build) {
        build.onResolve({ filter: /(^|\/)config\/self-url(\.ts)?$/ }, () => ({ path: path.join(root, 'desktop/engine/self-url-local.ts') }));
      },
    }],
    define: { __APP_VERSION__: JSON.stringify(pkg.version) },
    legalComments: 'none',
    logLevel: 'warning',
  });
  if (result.errors.length) process.exit(1);
  const out = path.join(outdir, 'hono-app.cjs');
  console.log('desktop-build/hono-app.cjs', fs.statSync(out).size, 'bytes');
})().catch((e) => { console.error(e.message || e); process.exit(1); });