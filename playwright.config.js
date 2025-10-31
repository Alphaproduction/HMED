/**
 * Configuration Playwright pour Tests End-to-End
 * Phase 5 - Tests & Optimisation v3.4.0
 */

import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  // Répertoire des tests E2E
  testDir: './tests/e2e',
  
  // Timeout par test (30 secondes)
  timeout: 30000,
  
  // Nombre de tentatives en cas d'échec
  retries: 1,
  
  // Parallélisation (1 worker en dev, 2 en CI)
  workers: process.env.CI ? 2 : 1,
  
  // Reporter pour les résultats
  reporter: [
    ['list'],
    ['html', { outputFolder: 'playwright-report' }]
  ],
  
  // Configuration globale
  use: {
    // URL de base pour les tests
    baseURL: 'http://localhost:3000',
    
    // Capture d'écran en cas d'échec
    screenshot: 'only-on-failure',
    
    // Vidéo en cas d'échec
    video: 'retain-on-failure',
    
    // Trace pour debug
    trace: 'on-first-retry',
    
    // Timeout pour actions
    actionTimeout: 10000
  },
  
  // Projets (navigateurs à tester)
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] }
    },
    
    // Optionnel : Firefox et WebKit
    // {
    //   name: 'firefox',
    //   use: { ...devices['Desktop Firefox'] }
    // },
    // {
    //   name: 'webkit',
    //   use: { ...devices['Desktop Safari'] }
    // }
  ],
  
  // Serveur de développement
  webServer: {
    command: 'npm run dev:sandbox',
    port: 3000,
    timeout: 120000,
    reuseExistingServer: !process.env.CI
  }
});
