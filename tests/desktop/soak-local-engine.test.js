/** @jest-environment node */
'use strict';

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { runSoak, evaluateSoak } = require('../../scripts/soak-local-engine.cjs');

const tempDirs = [];
function makeTempDir() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hmed-soak-test-'));
  tempDirs.push(dir);
  return dir;
}

afterEach(() => {
  for (const dir of tempDirs.splice(0)) {
    try {
      fs.rmSync(dir, { recursive: true, force: true });
    } catch {
      // Nettoyage uniquement.
    }
  }
});

describe('soak local engine — couverture des critères du runbook', () => {
  test('évalue chaque critère et refuse le pass si un critère échoue', () => {
    const base = {
      hours_requested: 8,
      duration_seconds: 28800,
      cycles_run: 100,
      backups: { verified: 2, failed: 0 },
      exports: { verified: 2, failed: 0 },
      second_instance: { probes: 1, refused: 1 },
      single_writer: { probes: 1, ok: 1 },
      rss: { samples: 10, max_mb: 100, growth_mb: 5, limit_mb: 300, growth_limit_mb: 50 },
      http: { total: 100, errors_5xx: 0, errors_4xx: 0 },
      integrity: { checks: 2, ok: 2 },
    };

    const clean = evaluateSoak(base);
    expect(clean.criteria).toEqual(
      expect.objectContaining({
        duration_ok: true,
        backups_exports_ok: true,
        second_instance_refused: true,
        single_writer_ok: true,
        rss_stable: true,
        zero_5xx: true,
        zero_4xx: true,
        integrity_ok: true,
      })
    );
    expect(clean.pass).toBe(true);

    const failed = evaluateSoak({ ...base, http: { ...base.http, errors_5xx: 1 } });
    expect(failed.criteria.zero_5xx).toBe(false);
    expect(failed.pass).toBe(false);

    const tooShort = evaluateSoak({ ...base, duration_seconds: 600 });
    expect(tooShort.criteria.duration_ok).toBe(false);
    expect(tooShort.pass).toBe(false);

    const drifted = evaluateSoak({ ...base, backups: { verified: 1, failed: 1 } });
    expect(drifted.criteria.backups_exports_ok).toBe(false);
    expect(drifted.pass).toBe(false);

    const leak = evaluateSoak({ ...base, rss: { ...base.rss, growth_mb: 80 } });
    expect(leak.criteria.rss_stable).toBe(false);
    expect(leak.pass).toBe(false);
  });

  test('exécute un soak court sur dossiers temporaires et produit pass/fail par critère', async () => {
    const outDir = makeTempDir();
    const result = await runSoak({
      hours: 0.0007,
      rows: 48,
      getSeconds: 0.1,
      postSeconds: 0.1,
      burstSeconds: 0.05,
      getRate: 2,
      postRate: 1,
      burstRate: 3,
      backupIntervalSeconds: 1,
      outDir,
    });

    expect(result.cycles_run).toBeGreaterThanOrEqual(1);
    expect(result.criteria).toEqual(
      expect.objectContaining({
        duration_ok: true,
        backups_exports_ok: true,
        second_instance_refused: true,
        single_writer_ok: true,
        rss_stable: true,
        zero_5xx: true,
        zero_4xx: true,
        integrity_ok: true,
      })
    );
    expect(result.pass).toBe(true);
    expect(result.second_instance.probes).toBeGreaterThanOrEqual(1);
    expect(result.second_instance.refused).toBe(result.second_instance.probes);
    expect(result.single_writer.probes).toBeGreaterThanOrEqual(1);
    expect(result.single_writer.ok).toBe(result.single_writer.probes);
    expect(result.backups.verified).toBeGreaterThanOrEqual(2);
    expect(result.exports.verified).toBeGreaterThanOrEqual(2);
    expect(result.integrity.checks).toBeGreaterThanOrEqual(1);
    expect(result.integrity.ok).toBe(result.integrity.checks);
    expect(result.http.total).toBeGreaterThan(0);
    expect(result.http.errors_5xx).toBe(0);
    expect(result.http.errors_4xx).toBe(0);

    expect(fs.existsSync(path.join(outDir, 'soak-report.json'))).toBe(true);
    expect(fs.existsSync(path.join(outDir, 'cycle-0001.json'))).toBe(true);
    const saved = JSON.parse(fs.readFileSync(path.join(outDir, 'soak-report.json'), 'utf8'));
    expect(saved.criteria).toEqual(expect.objectContaining({ duration_ok: true, integrity_ok: true }));
    expect(saved.pass).toBe(true);
  }, 30000);
});
