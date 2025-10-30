# 📋 PHASE 5 - PLAN DE TESTS & OPTIMISATION

**Version** : v3.4.0 (Future)  
**Statut** : 📝 PLANIFIÉ  
**Durée Estimée** : 3-4 heures  
**Progression** : 0% (Non démarré)

---

## 🎯 Objectifs de la Phase 5

Finaliser la migration événementielle avec:
1. ✅ Tests unitaires pour garantir la qualité
2. ✅ Tests d'intégration pour valider le flow complet
3. ✅ Tests end-to-end pour la non-régression
4. ✅ Optimisations performances

**Résultat attendu** : **100% migration événementielle complète** avec couverture de tests

---

## 📦 1. TESTS UNITAIRES

### 1.1 EventBus Core (`/tests/unit/event-bus.test.js`)

```javascript
import { EventBus } from '../../public/static/core/event-bus.js';

describe('EventBus', () => {
  let bus;
  
  beforeEach(() => {
    bus = new EventBus();
  });
  
  test('on() - doit enregistrer un listener', () => {
    const handler = jest.fn();
    bus.on('test.event', handler);
    expect(bus.listeners.size).toBe(1);
  });
  
  test('emit() - doit appeler le listener', () => {
    const handler = jest.fn();
    bus.on('test.event', handler);
    bus.emit('test.event', { data: 'test' });
    expect(handler).toHaveBeenCalledWith({ data: 'test' });
  });
  
  test('emitSync() - doit être synchrone', () => {
    let called = false;
    bus.on('test.event', () => { called = true; });
    bus.emitSync('test.event');
    expect(called).toBe(true);
  });
  
  test('off() - doit retirer le listener', () => {
    const handler = jest.fn();
    const id = bus.on('test.event', handler);
    bus.off(id);
    bus.emit('test.event');
    expect(handler).not.toHaveBeenCalled();
  });
  
  test('Priority - doit respecter l\'ordre', async () => {
    const order = [];
    bus.on('test.event', () => order.push('low'), { priority: 50 });
    bus.on('test.event', () => order.push('high'), { priority: 100 });
    await bus.emit('test.event');
    expect(order).toEqual(['high', 'low']);
  });
  
  test('Once - doit appeler une seule fois', () => {
    const handler = jest.fn();
    bus.once('test.event', handler);
    bus.emit('test.event');
    bus.emit('test.event');
    expect(handler).toHaveBeenCalledTimes(1);
  });
  
  test('waitFor() - doit résoudre au bon événement', async () => {
    setTimeout(() => bus.emit('test.event', { data: 'result' }), 100);
    const result = await bus.waitFor('test.event');
    expect(result.data).toBe('result');
  });
  
  test('waitFor() - timeout doit rejeter', async () => {
    await expect(bus.waitFor('never.happens', 100))
      .rejects.toThrow('Timeout');
  });
});
```

### 1.2 Bootstrap Orchestrator (`/tests/unit/bootstrap-orchestrator.test.js`)

```javascript
import { setupBootstrapOrchestration, startBootstrap, getBootstrapStats } from '../../public/static/modules/bootstrap/bootstrap-orchestrator.js';

describe('Bootstrap Orchestrator', () => {
  beforeEach(() => {
    // Reset bootstrap state
    window.eventBus = new EventBus();
    setupBootstrapOrchestration();
  });
  
  test('startBootstrap() - doit émettre APP.INIT', (done) => {
    eventBus.once('APP.INIT', ({ version }) => {
      expect(version).toBeDefined();
      done();
    });
    startBootstrap();
  });
  
  test('DASHBOARD.INIT - doit émettre bootstrap:modules:load:start', (done) => {
    eventBus.once('bootstrap:modules:load:start', () => {
      done();
    });
    eventBus.emit('DASHBOARD.INIT', { dashboard: {} });
  });
  
  test('getBootstrapStats() - doit retourner stats', () => {
    const stats = getBootstrapStats();
    expect(stats).toHaveProperty('started');
    expect(stats).toHaveProperty('ready');
    expect(stats).toHaveProperty('loadTimes');
  });
  
  test('Bootstrap complet - doit émettre APP.READY', (done) => {
    eventBus.once('APP.READY', ({ totalTime }) => {
      expect(totalTime).toBeGreaterThan(0);
      done();
    });
    
    // Simuler le flow complet
    startBootstrap();
    eventBus.emit('DASHBOARD.INIT', { dashboard: {} });
    // Simuler chargement des 6 modules
    ['kpi', 'emptyfields', 'realtimesync', 'autocopy', 'productionchart', 'cosmeticchat'].forEach(mod => {
      eventBus.emit('bootstrap:module:loaded', { module: mod, duration: 10 });
    });
  });
});
```

### 1.3 Module Loaders (`/tests/unit/module-loaders.test.js`)

```javascript
describe('Module Loaders', () => {
  test('KPI Loader - doit charger et émettre', (done) => {
    eventBus.once('bootstrap:module:loaded', ({ module, api }) => {
      expect(module).toBe('kpi');
      expect(api).toBeDefined();
      done();
    });
    eventBus.emit('bootstrap:modules:kpi:load', { dashboard: {} });
  });
  
  // Répéter pour chaque module...
});
```

---

## 🔗 2. TESTS D'INTÉGRATION

### 2.1 Bootstrap Flow Complet (`/tests/integration/bootstrap-flow.test.js`)

```javascript
describe('Bootstrap Integration', () => {
  test('Flow complet DOM → APP.READY', async () => {
    // Simuler DOMContentLoaded
    const readyPromise = eventBus.waitFor('APP.READY', 5000);
    
    // Déclencher bootstrap
    initBootstrap();
    
    // Simuler dashboard ready
    window.dashboard = { getCurrentHourlyTarget: () => 2400 };
    eventBus.emit('DASHBOARD.INIT', { dashboard: window.dashboard });
    
    // Attendre APP.READY
    const result = await readyPromise;
    expect(result.modules).toHaveLength(6);
  });
  
  test('Gestion erreur module', async () => {
    const errorPromise = eventBus.waitFor('bootstrap:module:error');
    
    // Simuler erreur de chargement
    eventBus.emit('bootstrap:modules:kpi:load', { dashboard: null });
    
    const error = await errorPromise;
    expect(error.module).toBe('kpi');
  });
});
```

### 2.2 EventBus + Dashboard (`/tests/integration/eventbus-dashboard.test.js`)

```javascript
describe('EventBus avec Dashboard', () => {
  test('DASHBOARD.INIT doit initialiser dashboard', async () => {
    const dashboard = { name: 'test' };
    eventBus.emit('DASHBOARD.INIT', { dashboard });
    
    // Vérifier que dashboard est accessible
    expect(window.dashboard).toBe(dashboard);
  });
});
```

---

## 🌐 3. TESTS END-TO-END

### 3.1 Playwright E2E (`/tests/e2e/full-load.spec.js`)

```javascript
const { test, expect } = require('@playwright/test');

test('Chargement complet de l\'application', async ({ page }) => {
  // Charger la page
  await page.goto('http://localhost:3000');
  
  // Attendre APP.READY
  await page.waitForFunction(() => {
    return window.appModules && window.appModules.bootstrap.isReady();
  }, { timeout: 10000 });
  
  // Vérifier que tous les modules sont chargés
  const stats = await page.evaluate(() => window.appModules.bootstrap.stats());
  expect(stats.moduleCount).toBe(6);
  expect(stats.ready).toBe(true);
});

test('Graphique s\'affiche', async ({ page }) => {
  await page.goto('http://localhost:3000');
  
  // Attendre APP.READY
  await page.waitForSelector('#chartContainer canvas', { timeout: 10000 });
  
  // Vérifier que le canvas existe
  const canvas = await page.$('#productionChart');
  expect(canvas).toBeTruthy();
});

test('Performance de chargement', async ({ page }) => {
  const startTime = Date.now();
  await page.goto('http://localhost:3000');
  
  await page.waitForFunction(() => window.appModules?.bootstrap.isReady());
  const loadTime = Date.now() - startTime;
  
  // Vérifier que le chargement est sous 5 secondes
  expect(loadTime).toBeLessThan(5000);
});
```

---

## ⚡ 4. OPTIMISATIONS

### 4.1 Batching d'Événements

```javascript
// event-bus.js
class EventBus {
  emitBatch(events) {
    // Émettre plusieurs événements en une seule frame
    requestAnimationFrame(() => {
      events.forEach(({ event, data }) => this.emitSync(event, data));
    });
  }
}
```

### 4.2 Lazy Loading Modules Non Critiques

```javascript
// module-loaders.js
// Charger cosmeticchat seulement quand nécessaire
eventBus.on('bootstrap:modules:cosmeticchat:load', async () => {
  // Lazy import
  const { initCosmeticChat } = await import('../cosmetic-ai-chat.js');
  await initCosmeticChat();
});
```

### 4.3 Code Splitting Avancé

```javascript
// vite.config.ts
export default {
  build: {
    rollupOptions: {
      output: {
        manualChunks: {
          'vendor': ['hono'],
          'charts': ['chart.js'],
          'modules': [
            './public/static/modules/kpi-patches.js',
            './public/static/modules/production-chart.js'
          ]
        }
      }
    }
  }
}
```

### 4.4 Memoization & Caching

```javascript
// production-calculations.js
const memoizedCalculations = new Map();

export function calculateMetrics(data) {
  const key = JSON.stringify(data);
  if (memoizedCalculations.has(key)) {
    return memoizedCalculations.get(key);
  }
  
  const result = _calculateMetrics(data);
  memoizedCalculations.set(key, result);
  return result;
}
```

---

## 📋 CHECKLIST PHASE 5

### Tests
- [ ] EventBus unitaires (8 tests)
- [ ] Bootstrap Orchestrator unitaires (4 tests)
- [ ] Module Loaders unitaires (6 tests)
- [ ] Bootstrap Flow intégration (2 tests)
- [ ] EventBus + Dashboard intégration (1 test)
- [ ] Playwright E2E (3 tests)

### Optimisations
- [ ] Batching événements
- [ ] Lazy loading modules
- [ ] Code splitting
- [ ] Memoization calculs
- [ ] Performance monitoring

### Documentation
- [ ] Guide de tests
- [ ] Rapport performances
- [ ] Migration complète (README)

---

## 🎯 Résultat Attendu

**Version finale** : v3.4.0  
**Couverture tests** : >80%  
**Performance** : <3s chargement  
**Architecture** : **100% événementielle**

---

## 📊 Prochaines Actions

Pour démarrer la Phase 5:

1. **Installer dépendances tests**:
   ```bash
   npm install --save-dev jest @playwright/test
   ```

2. **Créer structure tests**:
   ```bash
   mkdir -p tests/{unit,integration,e2e}
   ```

3. **Configuration Jest** (`jest.config.js`)

4. **Configuration Playwright** (`playwright.config.js`)

5. **Implémenter tests progressivement**

---

**Auteur** : Claude (Assistant IA)  
**Date** : 30 Octobre 2025  
**Version** : v3.3.1 → v3.4.0 (Plan)  
**Statut** : 📝 PLANIFIÉ - Prêt pour implémentation
