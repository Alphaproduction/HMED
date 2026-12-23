#!/usr/bin/env node
/** Soak local H-MED (spike L1) : répète des cycles GET/POST/backup ; électrons absents = surrogate Node. */
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { runBenchmark } = require('./bench-local-engine.cjs');
function arg(name, fallback) { const i = process.argv.indexOf(name); return i >= 0 ? Number(process.argv[i + 1]) : fallback; }
(async () => {
  const hours = arg('--hours', 8);
  const rows = arg('--rows', 10000);
  const cycles = arg('--cycles', Math.max(1, Math.ceil((hours * 3600) / 20)));
  const outDir = path.resolve('artifacts', 'soak');
  fs.mkdirSync(outDir, { recursive: true });
  const started = Date.now();
  let failures = 0;
  for (let i = 0; i < cycles; i += 1) {
    const report = await runBenchmark({ rows, getSeconds: 5, postSeconds: 5, burstSeconds: 2, getRate: 20, postRate: 10, burstRate: 30 });
    if (!report.pass) failures += 1;
    fs.writeFileSync(path.join(outDir, `cycle-${String(i + 1).padStart(4, '0')}.json`), JSON.stringify(report, null, 2));
    if (hours >= 1 && Date.now() - started >= hours * 3600 * 1000) break;
    if (process.argv.includes('--smoke')) break;
  }
  console.log(JSON.stringify({ hours_requested: hours, cycles_run: Math.min(cycles, fs.readdirSync(outDir).filter((f) => f.startsWith('cycle-')).length), failures }));
  process.exit(failures ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });