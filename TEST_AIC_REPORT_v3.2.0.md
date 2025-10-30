# 📊 GUIDE DE TEST - AIC REPORT v3.2.0 (Event-Driven)

**Version** : v3.2.0  
**Date** : 30 Octobre 2025  
**Déploiement** : https://d4b65d4e.ch09.pages.dev  
**Objectif** : Valider la migration du système AIC Report vers l'architecture événementielle

---

## 🎯 Prérequis

1. Ouvrir l'application : https://d4b65d4e.ch09.pages.dev
2. Ouvrir la console navigateur (F12 → Console)
3. Avoir des données de production saisies (au moins quelques lignes)

---

## 📋 Tests de Validation

### ✅ TEST 1 : Vérifier que les modules sont chargés

**Commande Console** :
```javascript
window.appModules.status()
```

**Résultat Attendu** :
```
📊 État des modules:
- Dashboard: ✅
- AppContext: ✅
- EventBus: ✅
- EventBus Listeners: 33 (ou plus)
- AIC Report (Event-Driven): ✅
- Dashboard API: ✅
```

**✅ SUCCÈS si** : `AIC Report (Event-Driven): ✅`

---

### ✅ TEST 2 : Vérifier l'API AIC Report

**Commande Console** :
```javascript
window.aicReportAPI
```

**Résultat Attendu** :
```javascript
{
  generateReport: ƒ,
  downloadPDF: ƒ,
  emailReport: ƒ,
  printReport: ƒ,
  getProductionData: ƒ,
  calculateKPIs: ƒ,
  version: "1.0.0",
  mode: "event-driven"
}
```

**✅ SUCCÈS si** : `mode: "event-driven"` présent

---

### ✅ TEST 3 : Générer un rapport AIC (avec événements)

**Étape 1 - Activer le debug événements** :
```javascript
window.eventBus.setDebug(true)
```

**Étape 2 - Cliquer sur le bouton "📊 Rapport AIC"** dans l'interface

**OU générer via console** :
```javascript
window.aicReportAPI.generateReport()
```

**Résultat Attendu dans Console** :
```
🚀 [EventBus] Event: report:aic:generate:start
📊 [v3.2.0] Génération rapport AIC...
📊 [v3.2.0] Début génération rapport AIC: 2025-10-30 (Équipe all)
🚀 [EventBus] Event: ui:loading:start
📊 [AICReportWrapper] Wrapping AIC report methods...
✅ [v3.2.0] Rapport AIC généré avec succès
🚀 [EventBus] Event: report:aic:generate:success
🚀 [EventBus] Event: ui:loading:end
🚀 [EventBus] Event: notification:show
✅ [v3.2.0] Rapport AIC généré avec succès
```

**✅ SUCCÈS si** :
- Événements `report:aic:generate:start` et `report:aic:generate:success` émis
- Rapport s'affiche correctement dans le modal
- Message "Rapport AIC généré avec succès" visible (toast/notification)

---

### ✅ TEST 4 : Export PDF (avec événements)

**Étape 1 - Ouvrir le rapport AIC** (si pas déjà ouvert)

**Étape 2 - Cliquer sur "🖨️ Télécharger PDF"**

**OU via console** :
```javascript
window.aicReportAPI.downloadPDF()
```

**Résultat Attendu dans Console** :
```
🚀 [EventBus] Event: report:pdf:export:start
🖨️ [v3.2.0] Export PDF...
📊 [v3.2.0] Début export PDF: 2025-10-30
✅ [v3.2.0] Export PDF réussi
🚀 [EventBus] Event: report:pdf:export:success
🚀 [EventBus] Event: notification:show
```

**✅ SUCCÈS si** :
- Événements `report:pdf:export:start` et `report:pdf:export:success` émis
- Fenêtre d'impression s'ouvre avec le rapport complet
- Graphique visible dans le PDF

---

### ✅ TEST 5 : Historique des événements

**Commande Console** :
```javascript
window.appModules.events.history(10)
```

**Résultat Attendu** :
```javascript
[
  {
    event: "report:pdf:export:success",
    data: { date: "2025-10-30", timestamp: 1730300000000 },
    timestamp: 1730300000000
  },
  {
    event: "report:aic:generate:success",
    data: { date: "2025-10-30", team: "all", timestamp: 1730299980000 },
    timestamp: 1730299980000
  },
  ...
]
```

**✅ SUCCÈS si** : Événements AIC Report présents dans l'historique

---

### ✅ TEST 6 : Statistiques EventBus

**Commande Console** :
```javascript
window.appModules.events.stats()
```

**Résultat Attendu** :
```javascript
{
  totalEvents: 50,
  totalEmitted: 120,
  totalListeners: 33,
  eventBreakdown: {
    "report:aic:generate:start": 2,
    "report:aic:generate:success": 2,
    "report:pdf:export:start": 1,
    "report:pdf:export:success": 1,
    ...
  }
}
```

**✅ SUCCÈS si** : Événements `report:*` présents dans `eventBreakdown`

---

### ✅ TEST 7 : Compatibilité backward (méthodes legacy)

**Commande Console** :
```javascript
// Vérifier que les méthodes legacy fonctionnent toujours
window.dashboard.generateAICReport()
```

**Résultat Attendu** :
- Rapport s'affiche correctement
- Événements émis comme en TEST 3
- Aucune erreur dans la console

**✅ SUCCÈS si** : Méthode legacy fonctionne ET émet des événements

---

## 🐛 Tests de Non-Régression

### ✅ NR-1 : Génération rapport avec données vides

**Action** : Générer un rapport sur une date sans données
**Résultat Attendu** : Rapport vide avec KPIs à 0, pas d'erreur

### ✅ NR-2 : Multiple générations consécutives

**Action** : Générer 3 rapports d'affilée
**Résultat Attendu** : 3 rapports générés, 3 paires d'événements émis

### ✅ NR-3 : Fermeture/ouverture modal

**Action** : Ouvrir rapport → fermer → rouvrir
**Résultat Attendu** : Rapport se recharge correctement

---

## 📊 Tests de Performance

### ⚡ PERF-1 : Temps de génération

**Commande Console** :
```javascript
console.time('AIC Report Generation');
await window.aicReportAPI.generateReport();
console.timeEnd('AIC Report Generation');
```

**Résultat Attendu** : < 500ms (pour ~20 lignes)

### ⚡ PERF-2 : Nombre d'événements

**Commande Console** :
```javascript
const before = window.eventBus.getHistory().length;
await window.aicReportAPI.generateReport();
const after = window.eventBus.getHistory().length;
console.log('Événements émis:', after - before);
```

**Résultat Attendu** : Entre 5-10 événements (start, loading, success, notifications, etc.)

---

## 🎯 Critères de Succès Global

### ✅ TOUS LES TESTS DOIVENT PASSER :
- [ ] TEST 1 : Modules chargés (status OK)
- [ ] TEST 2 : API disponible (mode event-driven)
- [ ] TEST 3 : Génération rapport (événements émis)
- [ ] TEST 4 : Export PDF (événements émis)
- [ ] TEST 5 : Historique événements (présent)
- [ ] TEST 6 : Statistiques EventBus (report:* présent)
- [ ] TEST 7 : Compatibilité backward (legacy fonctionne)
- [ ] NR-1 : Données vides (pas d'erreur)
- [ ] NR-2 : Générations multiples (OK)
- [ ] NR-3 : Modal fermeture/ouverture (OK)
- [ ] PERF-1 : Temps génération (< 500ms)
- [ ] PERF-2 : Nombre événements (5-10)

### 🎉 SI TOUS LES TESTS PASSENT :
✅ **v3.2.0 VALIDÉE - AIC Report Event-Driven opérationnel !**

---

## 🔧 Dépannage

### Problème : "AIC Report (Event-Driven): ❌"

**Solution** : Vérifier console pour erreurs d'import
```javascript
// Vérifier logs d'initialisation
window.eventBus.getHistory().filter(e => e.event.includes('aic'))
```

### Problème : Événements non émis

**Solution** : Vérifier que EventBus est activé
```javascript
window.eventBus.setDebug(true)
window.aicReportAPI.generateReport()
```

### Problème : Rapport ne s'affiche pas

**Solution** : Vérifier méthodes legacy
```javascript
typeof window.dashboard.generateAICReport // Should be 'function'
```

---

## 📝 Rapport de Test

**Testeur** : _________________  
**Date** : _________________  
**Build** : v3.2.0 (199.64 kB)  
**URL** : https://d4b65d4e.ch09.pages.dev

### Résultat :
- [ ] ✅ TOUS LES TESTS PASSÉS
- [ ] ⚠️ TESTS PARTIELLEMENT RÉUSSIS (spécifier lesquels)
- [ ] ❌ ÉCHEC (rollback nécessaire vers v3.1.0)

**Notes** :  
_________________________________________________________________  
_________________________________________________________________  
_________________________________________________________________

---

**FIN DU GUIDE DE TEST v3.2.0**
