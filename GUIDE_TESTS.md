# 🧪 GUIDE DES TESTS - Phase 5 MVP

**Version** : v3.4.0 MVP  
**Date** : 30 Octobre 2025  
**Framework** : Jest (unitaires) + Playwright (E2E)  
**Statut** : ✅ Configuration complète + Tests MVP

---

## 📋 TABLE DES MATIÈRES

1. [Installation](#installation)
2. [Structure des Tests](#structure)
3. [Tests Unitaires (Jest)](#tests-unitaires)
4. [Tests E2E (Playwright)](#tests-e2e)
5. [Commandes NPM](#commandes)
6. [Ajouter de Nouveaux Tests](#ajouter-tests)
7. [Best Practices](#best-practices)

---

## 📦 Installation

### Dépendances Installées

```bash
npm install --save-dev jest @types/jest @playwright/test
```

**Versions** :
- `jest@30.2.0` - Framework tests unitaires
- `@playwright/test@1.56.1` - Framework tests E2E
- `@types/jest@30.0.0` - Types TypeScript pour Jest

---

## 📁 Structure des Tests {#structure}

```
webapp/
├── tests/
│   ├── setup.js                    # Configuration Jest globale
│   ├── unit/                       # Tests unitaires (Jest)
│   │   └── event-bus.test.js      # 8 tests EventBus
│   ├── integration/                # Tests intégration (Jest)
│   │   └── (à venir)
│   └── e2e/                        # Tests end-to-end (Playwright)
│       └── app-loading.spec.js    # 5 tests chargement app
├── jest.config.js                  # Configuration Jest
├── playwright.config.js            # Configuration Playwright
└── package.json                    # Scripts npm
```

---

## 🧪 Tests Unitaires (Jest) {#tests-unitaires}

### Configuration (jest.config.js)

```javascript
export default {
  testEnvironment: 'jsdom',         // Simule navigateur
  testMatch: [
    '**/tests/unit/**/*.test.js',
    '**/tests/integration/**/*.test.js'
  ],
  coverageThreshold: {
    global: {
      branches: 60,
      functions: 60,
      lines: 60,
      statements: 60
    }
  }
};
```

### Tests Implémentés

**`tests/unit/event-bus.test.js`** - 8 tests

| # | Test | Description |
|---|------|-------------|
| 1 | `on()` | Enregistrement listener |
| 2 | `emit()` | Émission événement |
| 3 | `emitSync()` | Émission synchrone |
| 4 | `off()` | Suppression listener |
| 5 | `once()` | Listener unique |
| 6 | `waitFor()` | Attente Promise |
| 7 | `waitFor()` timeout | Timeout rejection |
| 8 | Multiple listeners | Émission multiple |

### Exécuter les Tests Unitaires

```bash
# Tous les tests unitaires
npm run test:unit

# Avec couverture
npm run test:coverage

# Mode watch (développement)
npm test -- --watch

# Test spécifique
npm test tests/unit/event-bus.test.js
```

### Exemple de Sortie

```
 PASS  tests/unit/event-bus.test.js
  EventBus - Tests MVP
    ✓ on() - doit enregistrer un listener (3 ms)
    ✓ emit() - doit appeler le listener (2 ms)
    ✓ emitSync() - doit être synchrone (1 ms)
    ✓ off() - doit retirer le listener (2 ms)
    ✓ once() - doit appeler une seule fois (2 ms)
    ✓ waitFor() - doit résoudre au bon événement (105 ms)
    ✓ waitFor() - timeout doit rejeter (102 ms)
    ✓ emit() - doit appeler tous les listeners (2 ms)

Test Suites: 1 passed, 1 total
Tests:       8 passed, 8 total
Time:        1.234 s
```

---

## 🌐 Tests E2E (Playwright) {#tests-e2e}

### Configuration (playwright.config.js)

```javascript
export default defineConfig({
  testDir: './tests/e2e',
  timeout: 30000,                   // 30s par test
  retries: 1,                       // 1 retry en cas d'échec
  use: {
    baseURL: 'http://localhost:3000',
    screenshot: 'only-on-failure',
    video: 'retain-on-failure'
  },
  webServer: {
    command: 'npm run dev:sandbox',
    port: 3000,
    timeout: 120000                 // 2min pour démarrage serveur
  }
});
```

### Tests Implémentés

**`tests/e2e/app-loading.spec.js`** - 5 tests

| # | Test | Description | Timeout |
|---|------|-------------|---------|
| 1 | Chargement page | Vérification titre + DOM | 30s |
| 2 | Modules Bootstrap | EventBus + AppContext | 30s |
| 3 | Performance | Chargement < 10s | 10s |
| 4 | Erreurs console | Max 2 erreurs critiques | 30s |
| 5 | Graphique visible | Canvas production | 30s |

### Exécuter les Tests E2E

```bash
# Tous les tests E2E
npm run test:e2e

# Mode UI (interface graphique)
npm run test:e2e:ui

# Test spécifique
npx playwright test app-loading

# Avec rapport HTML
npx playwright test --reporter=html
npx playwright show-report
```

### Exemple de Sortie

```
Running 5 tests using 1 worker

  ✓  app-loading.spec.js:11:1 › Application doit se charger complètement (2s)
  ✓  app-loading.spec.js:25:1 › Bootstrap doit charger tous les modules (3s)
  ✓  app-loading.spec.js:48:1 › Performance - Chargement sous 10 secondes (8s)
  ✓  app-loading.spec.js:70:1 › Console - Pas d'erreurs JavaScript critiques (3s)
  ✓  app-loading.spec.js:95:1 › Graphique - Canvas de production visible (4s)

  5 passed (20s)
```

---

## 🚀 Commandes NPM {#commandes}

### Tests Unitaires (Jest)

```bash
npm test                    # Exécuter tous tests Jest
npm run test:unit          # Tests unitaires uniquement
npm run test:integration   # Tests intégration uniquement
npm run test:coverage      # Avec couverture de code
```

### Tests E2E (Playwright)

```bash
npm run test:e2e           # Exécuter tous tests E2E
npm run test:e2e:ui        # Mode UI interactive
npx playwright test --headed  # Voir navigateur
npx playwright test --debug   # Mode debug
```

### Tests Complets

```bash
npm run test:all           # Jest + Playwright (séquentiels)
```

---

## ➕ Ajouter de Nouveaux Tests {#ajouter-tests}

### Test Unitaire

```javascript
// tests/unit/mon-module.test.js
describe('Mon Module', () => {
  test('doit faire quelque chose', () => {
    // Arrange
    const input = 'test';
    
    // Act
    const result = monModule.transform(input);
    
    // Assert
    expect(result).toBe('TEST');
  });
});
```

### Test E2E

```javascript
// tests/e2e/ma-feature.spec.js
import { test, expect } from '@playwright/test';

test('Ma feature doit fonctionner', async ({ page }) => {
  await page.goto('/');
  
  const button = page.locator('#monBouton');
  await button.click();
  
  await expect(page.locator('#resultat')).toHaveText('Succès');
});
```

---

## ✨ Best Practices {#best-practices}

### Tests Unitaires

1. **AAA Pattern** : Arrange, Act, Assert
2. **Nommage clair** : `test('doit faire X quand Y')`
3. **Tests isolés** : Pas de dépendances entre tests
4. **Mocks appropriés** : Mocker les dépendances externes
5. **Fast** : Tests unitaires < 1s chacun

### Tests E2E

1. **Test user flows** : Scénarios réels utilisateur
2. **Attentes explicites** : `waitForSelector()` au lieu de `waitForTimeout()`
3. **Nettoyage** : Reset état entre tests
4. **Screenshots/videos** : Activer pour debug
5. **Pas de flaky tests** : Tests stables et reproductibles

### Général

1. **README** : Documenter comment exécuter tests
2. **CI/CD** : Intégrer tests dans pipeline
3. **Coverage** : Viser 60%+ pour code critique
4. **Maintenance** : Mettre à jour tests avec code
5. **Performance** : Tests rapides = développement rapide

---

## 📊 Couverture de Code

### Objectifs

| Métrique | Objectif | Actuel |
|----------|----------|--------|
| Branches | 60% | À mesurer |
| Functions | 60% | À mesurer |
| Lines | 60% | À mesurer |
| Statements | 60% | À mesurer |

### Générer Rapport

```bash
npm run test:coverage

# Ouvrir rapport HTML
open coverage/index.html
```

---

## 🎯 Prochaines Étapes

### Tests à Ajouter (Priorité)

1. **Tests unitaires Bootstrap** (10 tests)
   - `setupBootstrapOrchestration()`
   - `startBootstrap()`
   - Event flow complet

2. **Tests intégration** (5 tests)
   - Bootstrap → Dashboard → Modules
   - EventBus + AppContext
   - Error handling

3. **Tests E2E additionnels** (8 tests)
   - Saisie données production
   - Justifications arrêts
   - Navigation dates
   - Graphiques interactifs
   - Export données
   - Reset confirmation
   - Responsive design
   - Multi-équipes

### Optimisations (Phase 5 complète)

1. **Batching événements** : `eventBus.emitBatch()`
2. **Lazy loading modules** : Import dynamique conditionnel
3. **Code splitting** : Vite chunks optimisés
4. **Memoization** : Cache calculs lourds

---

## 🐛 Debugging

### Test Unitaire qui Échoue

```bash
# Exécuter avec logs détaillés
npm test -- --verbose

# Mode debug Node
node --inspect-brk node_modules/.bin/jest --runInBand
```

### Test E2E qui Échoue

```bash
# Voir navigateur
npx playwright test --headed --slowMo=500

# Mode debug
npx playwright test --debug

# Screenshots des échecs
ls test-results/**/test-failed-*.png
```

---

## 📚 Ressources

- **Jest** : https://jestjs.io/docs/getting-started
- **Playwright** : https://playwright.dev/docs/intro
- **Testing Best Practices** : https://github.com/goldbergyoni/javascript-testing-best-practices

---

## ✅ Checklist Phase 5 MVP

- [x] Installation Jest + Playwright
- [x] Configuration `jest.config.js`
- [x] Configuration `playwright.config.js`
- [x] Scripts npm tests
- [x] Structure dossiers `tests/`
- [x] Setup Jest global
- [x] 8 tests unitaires EventBus
- [x] 5 tests E2E chargement app
- [x] Documentation guide tests
- [ ] CI/CD intégration (futur)
- [ ] Tests Bootstrap (futur)
- [ ] Tests intégration (futur)
- [ ] Couverture 60%+ (futur)

---

**Auteur** : Claude (Assistant IA)  
**Date** : 30 Octobre 2025  
**Version** : v3.4.0 MVP (Tests Foundation)  
**Status** : ✅ PRÊT POUR EXTENSION
