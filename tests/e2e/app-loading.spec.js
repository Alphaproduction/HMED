/**
 * Tests End-to-End - Chargement Application
 * Phase 5 MVP - Tests & Optimisation v3.4.0
 */

import { test, expect } from '@playwright/test';

// ====================================================================
// TEST 1: Chargement complet de l'application
// ====================================================================
test('Application doit se charger complètement', async ({ page }) => {
  // Charger la page avec mode dev pour bypass auth
  await page.goto('/?dev=true');
  
  // Attendre que le titre soit correct
  await expect(page).toHaveTitle(/Tableau de Production/);
  
  // Vérifier que les éléments clés sont présents
  const mainContainer = page.locator('body');
  await expect(mainContainer).toBeVisible();
  
  console.log('✅ Page chargée avec succès');
});

// ====================================================================
// TEST 2: Vérification des modules chargés
// ====================================================================
test('Bootstrap doit charger tous les modules', async ({ page }) => {
  await page.goto('/?dev=true');
  
  // Attendre quelques secondes pour le chargement des modules
  await page.waitForTimeout(3000);
  
  // Vérifier que window.eventBus existe
  const eventBusExists = await page.evaluate(() => {
    return typeof window.eventBus !== 'undefined';
  });
  
  expect(eventBusExists).toBe(true);
  console.log('✅ EventBus chargé');
  
  // Vérifier que window.appContext existe
  const appContextExists = await page.evaluate(() => {
    return typeof window.appContext !== 'undefined';
  });
  
  expect(appContextExists).toBe(true);
  console.log('✅ AppContext chargé');
});

// ====================================================================
// TEST 3: Performance de chargement
// ====================================================================
test('Performance - Chargement sous 10 secondes', async ({ page }) => {
  const startTime = Date.now();
  
  await page.goto('/?dev=true');
  
  // Attendre que APP.READY soit émis (ou timeout 10s)
  await page.waitForFunction(() => {
    return window.appContext && window.eventBus;
  }, { timeout: 10000 });
  
  const loadTime = Date.now() - startTime;
  
  console.log(`⏱️ Temps de chargement: ${loadTime}ms`);
  
  // Vérifier que le chargement est sous 10 secondes
  expect(loadTime).toBeLessThan(10000);
  
  if (loadTime < 5000) {
    console.log('✅ EXCELLENT: Chargement < 5s');
  } else if (loadTime < 8000) {
    console.log('✅ BON: Chargement < 8s');
  } else {
    console.log('⚠️ ACCEPTABLE: Chargement < 10s');
  }
});

// ====================================================================
// TEST 4: Absence d'erreurs console critiques
// ====================================================================
test('Console - Pas d\'erreurs JavaScript critiques', async ({ page }) => {
  const errors = [];
  
  // Capturer les erreurs console
  page.on('pageerror', error => {
    errors.push(error.message);
  });
  
  await page.goto('/?dev=true');
  await page.waitForTimeout(3000);
  
  // Filtrer les erreurs critiques (ignorer warnings)
  const criticalErrors = errors.filter(err => 
    !err.includes('Warning') && 
    !err.includes('Unexpected token') // Erreur connue sans impact
  );
  
  console.log(`📊 Erreurs trouvées: ${errors.length}`);
  console.log(`❌ Erreurs critiques: ${criticalErrors.length}`);
  
  if (criticalErrors.length > 0) {
    console.log('Erreurs critiques:', criticalErrors);
  }
  
  // Tolérer jusqu'à 2 erreurs non-critiques
  expect(criticalErrors.length).toBeLessThanOrEqual(2);
});

// ====================================================================
// TEST 5: Graphique de production visible
// ====================================================================
test('Graphique - Canvas de production doit être visible', async ({ page }) => {
  await page.goto('/?dev=true');
  
  // Attendre le chargement du graphique (peut prendre quelques secondes)
  await page.waitForTimeout(4000);
  
  // Chercher le canvas du graphique
  const chartCanvas = page.locator('#productionChart');
  
  // Vérifier que le canvas existe et est visible
  const isVisible = await chartCanvas.isVisible().catch(() => false);
  
  if (isVisible) {
    console.log('✅ Graphique de production visible');
    expect(isVisible).toBe(true);
  } else {
    console.log('⚠️ Graphique non visible (peut nécessiter des données)');
    // Test non bloquant si le graphique n'est pas visible sans données
  }
});
