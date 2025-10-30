# 🧪 TEST EVENT-DRIVEN ARCHITECTURE v3.1.0

**Date:** 2025-10-30  
**Version:** 3.1.0  
**Statut:** ⏳ À TESTER

---

## ✅ CHECKLIST DE TEST

### 1. Build et Compilation
- [x] **Build réussi** sans erreurs
- [x] **Modules core présents** dans dist/
- [x] **Bundle size OK** (195KB)

### 2. Chargement des Modules (À tester en production)

#### Console Browser Commands:

```javascript
// ====================================================================
// TEST 1: Vérifier que les modules core sont chargés
// ====================================================================
console.log('EventBus:', window.eventBus ? '✅' : '❌');
console.log('AppContext:', window.appContext ? '✅' : '❌');
console.log('EVENTS:', window.EVENTS ? '✅' : '❌');
console.log('Dashboard:', window.dashboard ? '✅' : '❌');

// ====================================================================
// TEST 2: Voir tous les événements disponibles
// ====================================================================
window.listAllEvents()

// ====================================================================
// TEST 3: Stats EventBus
// ====================================================================
window.eventBus.getStats()

// Exemple de résultat attendu:
// {
//   totalEvents: 15+,
//   totalListeners: 20+,
//   events: {
//     'dashboard:init': 2,
//     'production:data:loaded': 3,
//     ...
//   }
// }

// ====================================================================
// TEST 4: Stats AppContext
// ====================================================================
window.appContext.getStats()

// Exemple de résultat attendu:
// {
//   initialized: true,
//   ready: true,
//   registeredInstances: ['dashboard', 'productionChart', ...],
//   registeredAPIs: ['dashboard', 'kpi', ...],
//   ...
// }

// ====================================================================
// TEST 5: API Dashboard
// ====================================================================
const dashboardAPI = window.appContext.getAPI('dashboard');
console.log('Dashboard API:', dashboardAPI);

// Méthodes disponibles:
// - getCurrentDate()
// - getCurrentTeam()
// - getProductionData()
// - loadData()
// - changeDate(newDate)
// - changeTeam(newTeam)
// - generateAICReport()

// ====================================================================
// TEST 6: Historique des événements
// ====================================================================
window.eventBus.getHistory(10)

// ====================================================================
// TEST 7: Activer mode debug
// ====================================================================
window.eventBus.setDebug(true)

// Maintenant tous les événements seront loggés dans la console

// ====================================================================
// TEST 8: Tester changement de date (ÉVÉNEMENTS)
// ====================================================================
// Écouter l'événement
window.eventBus.once('dashboard:date:changed', (data) => {
  console.log('✅ Événement reçu:', data);
});

// Changer la date via l'UI ou API
const api = window.appContext.getAPI('dashboard');
api.changeDate('2025-10-31');

// Vérifier dans console:
// - 📤 [EventBus] Émission: dashboard:date:changed
// - ✅ Événement reçu: {oldDate: '...', newDate: '2025-10-31'}

// ====================================================================
// TEST 9: Tester changement d'équipe (ÉVÉNEMENTS)
// ====================================================================
window.eventBus.once('dashboard:team:changed', (data) => {
  console.log('✅ Événement équipe:', data);
});

const api2 = window.appContext.getAPI('dashboard');
api2.changeTeam('1');

// Vérifier dans console:
// - 📤 [EventBus] Émission: dashboard:team:changed
// - ✅ Événement équipe: {oldTeam: 'all', newTeam: '1'}

// ====================================================================
// TEST 10: Simuler chargement de données
// ====================================================================
window.dashboardEvents.simulateDataLoad()

// Attendre 1 seconde et vérifier:
// - 📤 [EventBus] Émission: production:data:loading
// - 📤 [EventBus] Émission: production:data:loaded

// ====================================================================
// TEST 11: Simuler erreur
// ====================================================================
window.dashboardEvents.simulateError()

// Vérifier:
// - 📤 [EventBus] Émission: production:data:error

// ====================================================================
// TEST 12: État complet des modules
// ====================================================================
window.appModules.status()

// Vérifier tous les ✅

// ====================================================================
// TEST 13: API console complète
// ====================================================================
window.appModules.events.list()      // Liste événements
window.appModules.events.history()   // Historique
window.appModules.events.stats()     // Stats
window.appModules.context.stats()    // Contexte
window.appModules.context.state()    // État global
```

---

## 🎯 CRITÈRES DE RÉUSSITE

### ✅ OBLIGATOIRES

1. **Modules chargés**
   - [ ] EventBus disponible (`window.eventBus`)
   - [ ] AppContext disponible (`window.appContext`)
   - [ ] EventRegistry disponible (`window.EVENTS`)

2. **Wrapper fonctionnel**
   - [ ] Dashboard wrappé sans erreurs
   - [ ] API dashboard enregistrée
   - [ ] Événements émis automatiquement

3. **Événements fonctionnels**
   - [ ] Changement de date émet `dashboard:date:changed`
   - [ ] Changement d'équipe émet `dashboard:team:changed`
   - [ ] Chargement données émet `production:data:loading/loaded`

4. **Compatibilité legacy**
   - [ ] `window.dashboard` fonctionne toujours
   - [ ] Toutes les fonctionnalités existantes OK
   - [ ] Aucune régression détectée

### 🟢 OPTIONNELS (Bonus)

5. **Performance**
   - [ ] Pas de ralentissement perceptible
   - [ ] Historique événements fonctionne
   - [ ] Mode debug activable

6. **API Console**
   - [ ] Commandes `window.appModules.*` fonctionnent
   - [ ] Simulation événements OK
   - [ ] Stats lisibles

---

## 🚨 PROBLÈMES POTENTIELS

### Si EventBus non chargé:
```javascript
// Vérifier l'ordre de chargement dans HTML
// Les modules core doivent charger AVANT app.js
```

### Si Dashboard non wrappé:
```javascript
// Vérifier logs console pour erreur import
// Logs attendus:
// - "✅ [v3.1.0] Dashboard wrapper event-driven activé"
// - "✅ [DashboardWrapper] Wrapper appliqué avec succès"
```

### Si événements non émis:
```javascript
// Activer debug
window.eventBus.setDebug(true)

// Réessayer action
// Vérifier logs "📤 [EventBus] Émission: ..."
```

---

## 📊 RÉSULTATS ATTENDUS

### Console au Démarrage

```
🚀 [EventBus] Initialisé en mode debug
✅ [EventBus] Instance globale disponible: window.eventBus
📋 [EventRegistry] Registre disponible: window.EVENTS
🎯 [AppContext] Initialisé
✅ [AppContext] Instance globale disponible: window.appContext
📡 [DashboardEvents] Configuration des handlers...
✅ [DashboardEvents] Tous les handlers configurés
🔄 [DashboardWrapper] Application du wrapper event-driven...
✅ [DashboardWrapper] Wrapper appliqué avec succès
✅ [v3.1.0] Dashboard wrapper event-driven activé
🚀 [Main Module v3.1.0] Initialisation de l'application modulaire event-driven...
✅ [Main Module] Dashboard initialisé (via événement)
```

### Stats EventBus (Exemple)

```javascript
{
  totalEvents: 18,
  totalListeners: 25,
  historySize: 42,
  events: {
    'dashboard:init': 2,
    'dashboard:date:changed': 1,
    'dashboard:team:changed': 1,
    'production:data:loading': 3,
    'production:data:loaded': 3,
    'table:rendered': 2,
    'kpi:updated': 4,
    // ...
  }
}
```

---

## 🔄 ROLLBACK SI ÉCHEC

Si tests échouent, désactiver le wrapper:

```javascript
// Dans app.js, commenter:
// import('./modules/dashboard/index.js').then(...)

// Rebuild et redéployer
```

---

**Prochaine étape:** Déployer en environnement de test et exécuter cette checklist.
