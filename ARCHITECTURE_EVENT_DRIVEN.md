# 🚀 ARCHITECTURE EVENT-DRIVEN - PLAN DE MIGRATION COMPLET

**Version:** 1.0.0  
**Date:** 2025-10-30  
**Statut:** 🟡 EN COURS - PHASE CONCEPTION

---

## 📋 TABLE DES MATIÈRES

1. [Problèmes Identifiés](#problèmes-identifiés)
2. [Solution Proposée](#solution-proposée)
3. [Architecture Cible](#architecture-cible)
4. [Plan de Migration](#plan-de-migration)
5. [Exemples de Code](#exemples-de-code)
6. [Bénéfices Attendus](#bénéfices-attendus)
7. [Risques et Mitigation](#risques-et-mitigation)

---

## 🚨 PROBLÈMES IDENTIFIÉS

### 1. Architecture Hybride Fragile

**État actuel:**
- **15+ fichiers legacy** (non-module, `<script src="">`)
- **10+ modules ES6** (`<script type="module" src="">`)
- **Chargement asynchrone** des modules → Race conditions
- **21+ expositions sur `window`** → Pollution globale

**Conséquences:**
- ❌ Bug récurrent: `aic-report.js` écrasé par `app.js`
- ❌ Ordre de chargement non garanti
- ❌ Dépendances implicites et fragiles
- ❌ Tests unitaires impossibles
- ❌ Difficile à débugger

### 2. Monkey-Patching via Prototype

**Exemple critique:**
```javascript
// aic-report.js (ligne 1644)
window.ProductionDashboard.prototype.generateAICReport = async function() {
  // Nouvelle implémentation
};
```

**Problèmes:**
- ⚠️ Si `app.js` se recharge → Patch écrasé
- ⚠️ Si ordre change → Régression silencieuse
- ⚠️ Impossible de tester isolément
- ⚠️ Maintenance cauchemardesque

### 3. Polling pour Dépendances

**Code actuel dans `main.js`:**
```javascript
function waitForLegacyApp() {
  return new Promise((resolve) => {
    const checkInterval = setInterval(() => {
      if (window.dashboard && window.ProductionDashboard) {
        clearInterval(checkInterval);
        resolve();
      }
    }, 100); // Polling toutes les 100ms !
  });
}
```

**Problèmes:**
- ❌ Performance dégradée
- ❌ Timeout de 5s arbitraire
- ❌ Pas de garantie d'état cohérent

---

## ✅ SOLUTION PROPOSÉE

### Architecture Event-Driven

**Principe:** Communication 100% découplée via EventBus central

```
┌─────────────────────────────────────────────────────────────┐
│                        EventBus                             │
│  ┌───────────────────────────────────────────────────────┐  │
│  │  on(event, handler)                                   │  │
│  │  emit(event, data)                                    │  │
│  │  once(event, handler)                                 │  │
│  │  waitFor(event, timeout)                              │  │
│  └───────────────────────────────────────────────────────┘  │
└─────────────────────────────────────────────────────────────┘
          ▲                    ▲                    ▲
          │                    │                    │
    ┌─────┴─────┐        ┌─────┴─────┐        ┌─────┴─────┐
    │ Dashboard │        │ AIC Report│        │ Production│
    │  Module   │        │   Module  │        │   Chart   │
    └───────────┘        └───────────┘        └───────────┘
```

**Avantages:**
- ✅ Zéro couplage direct
- ✅ Ordre de chargement irrelevant
- ✅ Tests unitaires faciles
- ✅ Extensibilité maximale
- ✅ Debug simplifié (historique événements)

---

## 🏗️ ARCHITECTURE CIBLE

### Nouveaux Composants Créés

#### 1. **EventBus** (`/core/event-bus.js`) ✅ CRÉÉ
- Système pub/sub robuste
- Support async/await
- Priorités des listeners
- Historique des événements
- Mode debug intégré

#### 2. **EventRegistry** (`/core/event-registry.js`) ✅ CRÉÉ
- 70+ événements documentés
- Namespaces organisés
- Validation des événements
- Helper functions

#### 3. **AppContext** (`/core/app-context.js`) ✅ CRÉÉ
- Remplace `window.*`
- État global centralisé
- API modulaire
- Observable (émet événements)

### Structure des Fichiers

```
/public/static/
├── core/                       [NOUVEAU]
│   ├── event-bus.js           ✅ Système événementiel
│   ├── event-registry.js      ✅ Registre événements
│   └── app-context.js         ✅ État global
│
├── modules/                    [REFACTORING]
│   ├── dashboard/             [À CRÉER]
│   │   ├── ProductionDashboard.js  [app.js extrait]
│   │   ├── dashboard-events.js
│   │   └── index.js
│   │
│   ├── reports/               [REFACTORING]
│   │   ├── aic-report.js      [Migration event-driven]
│   │   ├── report-generator.js
│   │   └── index.js
│   │
│   ├── charts/                [REFACTORING]
│   │   ├── production-chart.js
│   │   ├── chart-manager.js
│   │   └── index.js
│   │
│   └── ... (autres modules)
│
├── app.js                      [REFACTORING MAJEUR]
└── main.js                     [REFACTORING]
```

---

## 📝 PLAN DE MIGRATION

### PHASE 1: Foundation (✅ COMPLÉTÉ)

**Durée:** 1 heure

- [x] Créer EventBus central
- [x] Créer EventRegistry
- [x] Créer AppContext
- [x] Documentation architecture

### PHASE 2: Dashboard Migration (🔄 EN COURS)

**Durée:** 2-3 heures

#### 2.1 Extraire ProductionDashboard en module

**Avant:**
```javascript
// app.js (ligne 17-14299)
class ProductionDashboard {
  constructor() { /* ... */ }
  // 14,000+ lignes
}

const dashboard = new ProductionDashboard();
window.dashboard = dashboard;
window.ProductionDashboard = ProductionDashboard;
```

**Après:**
```javascript
// modules/dashboard/ProductionDashboard.js
import { eventBus } from '../../core/event-bus.js';
import { EVENTS } from '../../core/event-registry.js';
import { appContext } from '../../core/app-context.js';

export class ProductionDashboard {
  constructor() {
    // Enregistrer dans le contexte
    appContext.register('dashboard', this);
    
    // Émettre événement d'initialisation
    eventBus.emit(EVENTS.DASHBOARD.INIT, this);
  }
  
  async loadProductionData() {
    // Émettre début chargement
    eventBus.emit(EVENTS.PRODUCTION.DATA_LOADING);
    
    try {
      const data = await fetch(...);
      
      // Émettre succès
      eventBus.emit(EVENTS.PRODUCTION.DATA_LOADED, data);
      
      return data;
    } catch (error) {
      // Émettre erreur
      eventBus.emit(EVENTS.PRODUCTION.DATA_ERROR, error);
      throw error;
    }
  }
  
  // Plus besoin de window.* !
}

export default ProductionDashboard;
```

#### 2.2 Créer Dashboard Events Handler

```javascript
// modules/dashboard/dashboard-events.js
import { eventBus } from '../../core/event-bus.js';
import { EVENTS } from '../../core/event-registry.js';
import { appContext } from '../../core/app-context.js';

export function setupDashboardEvents() {
  // Écouter changement de date
  eventBus.on(EVENTS.DASHBOARD.DATE_CHANGED, async (newDate) => {
    logger.info(`📅 Date changée: ${newDate}`);
    const dashboard = appContext.get('dashboard');
    await dashboard.loadProductionData();
  });
  
  // Écouter changement d'équipe
  eventBus.on(EVENTS.DASHBOARD.TEAM_CHANGED, async (newTeam) => {
    logger.info(`👥 Équipe changée: ${newTeam}`);
    appContext.setState('currentTeam', newTeam);
    const dashboard = appContext.get('dashboard');
    await dashboard.loadProductionData();
  });
  
  // Écouter données chargées pour mettre à jour UI
  eventBus.on(EVENTS.PRODUCTION.DATA_LOADED, (data) => {
    logger.info(`✅ Données chargées: ${data.length} lignes`);
    appContext.setShared('productionData', data);
    
    // Émettre pour mise à jour graphiques, KPIs, etc.
    eventBus.emitSync(EVENTS.KPI.CALCULATING);
    eventBus.emitSync(EVENTS.CHART.UPDATED);
  });
}
```

### PHASE 3: Migrer AIC Report (⏳ À FAIRE)

**Durée:** 1 heure

#### 3.1 Remplacer Monkey-Patching

**Avant (aic-report.js):**
```javascript
window.ProductionDashboard.prototype.generateAICReport = async function() {
  // Implémentation
};
```

**Après:**
```javascript
// modules/reports/aic-report.js
import { eventBus } from '../../core/event-bus.js';
import { EVENTS } from '../../core/event-registry.js';
import { appContext } from '../../core/app-context.js';

export class AICReportGenerator {
  constructor() {
    // S'abonner à l'événement de génération
    eventBus.on(EVENTS.REPORT.AIC_GENERATE_START, async (options) => {
      await this.generate(options);
    });
  }
  
  async generate(options) {
    try {
      eventBus.emit(EVENTS.UI.LOADING_START, { message: 'Génération rapport AIC...' });
      
      // Obtenir données depuis le contexte
      const productionData = appContext.getShared('productionData');
      const securityReports = appContext.getShared('securityReports');
      const reworkData = appContext.getShared('reworkData');
      
      // Générer le rapport
      const report = await this._buildReport(productionData, securityReports, reworkData);
      
      // Émettre succès
      eventBus.emit(EVENTS.REPORT.AIC_GENERATE_SUCCESS, report);
      eventBus.emit(EVENTS.UI.LOADING_END);
      
      return report;
    } catch (error) {
      eventBus.emit(EVENTS.REPORT.AIC_GENERATE_ERROR, error);
      eventBus.emit(EVENTS.UI.LOADING_END);
      throw error;
    }
  }
  
  _buildReport(productionData, securityReports, reworkData) {
    // Logique de construction du rapport
  }
}

export function initAICReport() {
  const generator = new AICReportGenerator();
  appContext.registerAPI('aicReport', {
    generate: (options) => eventBus.emit(EVENTS.REPORT.AIC_GENERATE_START, options)
  });
}
```

#### 3.2 Utilisation depuis UI

**Avant:**
```javascript
// Dans dashboard
async generateAICReport() {
  // Implémentation dans app.js
}
```

**Après:**
```javascript
// N'importe où dans l'application
import { eventBus } from './core/event-bus.js';
import { EVENTS } from './core/event-registry.js';

// Déclencher génération
eventBus.emit(EVENTS.REPORT.AIC_GENERATE_START, { format: 'pdf' });

// Écouter résultat
eventBus.once(EVENTS.REPORT.AIC_GENERATE_SUCCESS, (report) => {
  console.log('Rapport généré:', report);
});
```

### PHASE 4: Main.js Bootstrap (⏳ À FAIRE)

**Durée:** 30 minutes

```javascript
// main.js (NOUVEAU)
import { eventBus } from './core/event-bus.js';
import { EVENTS } from './core/event-registry.js';
import { appContext } from './core/app-context.js';

// Modules
import ProductionDashboard from './modules/dashboard/ProductionDashboard.js';
import { setupDashboardEvents } from './modules/dashboard/dashboard-events.js';
import { initAICReport } from './modules/reports/aic-report.js';
import { initProductionChart } from './modules/charts/production-chart.js';

async function bootstrap() {
  logger.info('🚀 [Bootstrap] Démarrage application event-driven...');
  
  // 1. Setup event handlers
  setupDashboardEvents();
  
  // 2. Init modules
  initAICReport();
  initProductionChart();
  
  // 3. Create dashboard
  const dashboard = new ProductionDashboard();
  
  // 4. Attendre que tout soit prêt
  await eventBus.waitFor(EVENTS.DASHBOARD.READY, 10000);
  
  // 5. Marquer app comme prête
  appContext.markReady();
  
  logger.info('✅ [Bootstrap] Application prête !');
}

// Démarrer au chargement du DOM
document.addEventListener('DOMContentLoaded', () => {
  bootstrap().catch(error => {
    logger.error('❌ [Bootstrap] Erreur:', error);
    eventBus.emit(EVENTS.APP.ERROR, error);
  });
});
```

### PHASE 5: Tests & Validation (⏳ À FAIRE)

**Durée:** 2 heures

- [ ] Tests unitaires EventBus
- [ ] Tests intégration Dashboard
- [ ] Tests AIC Report
- [ ] Tests end-to-end
- [ ] Validation non-régression

---

## 💻 EXEMPLES DE CODE

### Exemple 1: Changement de Date

**Avant (couplage fort):**
```javascript
// UI
dateInput.addEventListener('change', (e) => {
  this.currentDate = e.target.value;
  this.loadProductionData();
  this.updateChart();
  this.updateKPIs();
  this.updateAlerts();
});
```

**Après (découplé):**
```javascript
// UI
dateInput.addEventListener('change', (e) => {
  eventBus.emit(EVENTS.DASHBOARD.DATE_CHANGED, e.target.value);
});

// Dashboard Module
eventBus.on(EVENTS.DASHBOARD.DATE_CHANGED, async (newDate) => {
  appContext.setState('currentDate', newDate);
  await this.loadProductionData();
});

// Chart Module
eventBus.on(EVENTS.PRODUCTION.DATA_LOADED, (data) => {
  this.updateChart(data);
});

// KPI Module
eventBus.on(EVENTS.PRODUCTION.DATA_LOADED, (data) => {
  this.updateKPIs(data);
});
```

### Exemple 2: Debug Console

```javascript
// Dans la console du navigateur

// Voir tous les événements
window.listAllEvents()

// Écouter un événement
window.eventBus.on('production:data:loaded', (data) => {
  console.log('📊 Données:', data);
});

// Voir l'historique
window.eventBus.getHistory()

// Voir les stats
window.eventBus.getStats()

// Voir le contexte
window.appContext.getStats()
```

---

## 🎯 BÉNÉFICES ATTENDUS

### Techniques

| Aspect | Avant | Après | Gain |
|--------|-------|-------|------|
| **Couplage** | Fort (window.*) | Zéro (events) | 🟢 100% |
| **Tests** | Impossibles | Faciles | 🟢 100% |
| **Debug** | Difficile | Historique | 🟢 90% |
| **Maintenance** | Cauchemardesque | Modulaire | 🟢 80% |
| **Extensibilité** | Limitée | Illimitée | 🟢 100% |
| **Race Conditions** | Fréquentes | Impossibles | 🟢 100% |

### Développement

- ✅ **Ajout de features:** Juste créer nouveau listener
- ✅ **Correction de bugs:** Module isolé
- ✅ **Tests unitaires:** Chaque module testable
- ✅ **TypeScript:** Migration facilitée
- ✅ **Documentation:** Auto-générée depuis events

---

## ⚠️ RISQUES ET MITIGATION

### Risque 1: Régression Fonctionnelle

**Probabilité:** Moyenne  
**Impact:** Élevé

**Mitigation:**
- Tests de non-régression complets
- Migration progressive (module par module)
- Compatibility layer temporaire
- Rollback plan

### Risque 2: Performance

**Probabilité:** Faible  
**Impact:** Moyen

**Mitigation:**
- EventBus optimisé (Set, Map)
- Debounce sur événements fréquents
- Profiling avant/après
- Monitoring performance

### Risque 3: Courbe d'Apprentissage

**Probabilité:** Élevée  
**Impact:** Faible

**Mitigation:**
- Documentation complète
- Exemples de code
- Registre d'événements
- Support développeur

---

## 📊 ESTIMATION TOTALE

| Phase | Durée | Statut |
|-------|-------|--------|
| Phase 1: Foundation | 1h | ✅ FAIT |
| Phase 2: Dashboard | 3h | 🔄 EN COURS |
| Phase 3: AIC Report | 1h | ⏳ À FAIRE |
| Phase 4: Bootstrap | 30m | ⏳ À FAIRE |
| Phase 5: Tests | 2h | ⏳ À FAIRE |
| **TOTAL** | **7h30** | **15% Complété** |

---

## 🚀 PROCHAINES ACTIONS

1. ✅ **Valider cette conception** avec l'équipe
2. ⏳ **Continuer Phase 2:** Extraire ProductionDashboard
3. ⏳ **Phase 3:** Migrer AIC Report
4. ⏳ **Tests complets**
5. ⏳ **Déploiement progressif**

---

**Document maintenu par:** AI Assistant  
**Dernière mise à jour:** 2025-10-30 21:45 UTC  
**Version:** 1.0.0
