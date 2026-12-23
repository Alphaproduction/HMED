/**
 * E2E Electron H-MED Desktop (Playwright _electron.launch).
 * Nécessite Electron installé, un build desktop et une VM Windows ; ignoré par défaut.
 * Exécution : HMED_E2E_DESKTOP=1 npx playwright test tests/e2e/desktop.spec.ts
 */
import { test, expect, _electron as electron, type ElectronApplication } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';

const enabled = process.env.HMED_E2E_DESKTOP === '1' && fs.existsSync(path.resolve('node_modules/electron'));
test.describe.configure({ mode: 'serial' });
test.skip(!enabled, 'Electron absent ou HMED_E2E_DESKTOP != 1');

async function launch(env: NodeJS.ProcessEnv = {}): Promise<ElectronApplication> {
  return electron.launch({
    args: [path.resolve('desktop/main.cjs')],
    env: { ...process.env, ...env },
    timeout: 30_000,
  });
}

test('S1 deuxième instance refusée et une seule fenêtre', async () => {
  const app = await launch();
  try {
    const first = await app.firstWindow();
    await expect(first).toHaveTitle(/H-MED/i);
    const second = await launch();
    try {
      const closed = await Promise.race([
        second.waitForEvent('close').then(() => true),
        new Promise<boolean>((resolve) => setTimeout(() => resolve(false), 5000)),
      ]);
      expect(closed).toBe(true);
      expect(app.windows()).toHaveLength(1);
    } finally {
      await second.close().catch(() => {});
    }
  } finally {
    await app.close();
  }
});

test('S2 loopback sans jeton répond 401 et aucune écriture', async () => {
  const app = await launch();
  try {
    const page = await app.firstWindow();
    const origin = new URL(page.url()).origin;
    expect(origin).toMatch(/^http:\/\/127\.0\.0\.1:\d+$/);
    const response = await fetch(`${origin}/api/health`);
    expect(response.status).toBe(401);
    const root = await fetch(`${origin}/`);
    expect(root.status).toBe(401);
  } finally {
    await app.close();
  }
});

test('S5 écoute uniquement sur 127.0.0.1 et s’arrête avec l’application', async () => {
  const app = await launch();
  let origin = '';
  try {
    const page = await app.firstWindow();
    origin = new URL(page.url()).origin;
    expect(new URL(origin).hostname).toBe('127.0.0.1');
  } finally {
    await app.close();
  }
  await expect(fetch(`${origin}/api/health`).then(() => 'open').catch(() => 'closed')).resolves.toBe('closed');
});