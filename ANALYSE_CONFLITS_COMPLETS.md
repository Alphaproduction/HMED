# 🔍 ANALYSE COMPLÈTE DES CONFLITS - SOURCES DE PERTURBATION DES DONNÉES

**Date**: 2025-11-25  
**Version analysée**: v9.3.75  
**Objectif**: Identifier TOUTES les sources qui peuvent perturber les données saisies par l'opérateur

---

## 📊 RÉSUMÉ EXÉCUTIF

**PROBLÈME**: Malgré les corrections v9.3.73-75, l'utilisateur signale que les corrections ne sont pas efficaces.

**HYPOTHÈSE**: Il existe d'autres sources de conflits NON identifiées qui modifient les inputs PENDANT ou APRÈS la saisie.

---

## 🎯 SOURCES IDENTIFIÉES

### **CATÉGORIE 1: MODIFICATIONS DIRECTES input.value**

| # | Localisation | Fonction | Condition | Risque |
|---|--------------|----------|-----------|--------|
| 1 | app.js:1502 | updateTableRowData() | if (!isDirty) | ⚠️ MOYEN |
| 2 | app.js:1511 | updateTableRowData() | if (!isDirty) | ⚠️ MOYEN |
| 3 | app.js:1523 | updateTableRowData() | if (!isDirty) | ⚠️ MOYEN |
| 4 | app.js:1801 | AUTO-COPIE produced→compliant | TOUJOURS | 🔴 **CRITIQUE** |
| 5 | app.js:4163 | displayProductionData() vider | if (!isDirty) v9.3.72 | ⚠️ MOYEN |
| 6 | app.js:4167 | displayProductionData() vider | if (!isDirty) v9.3.72 | ⚠️ MOYEN |
| 7 | app.js:8007 | Validation compliant≤produced | Si compliant>produced | ⚠️ MOYEN |
| 8 | app.js:16397 | Détection tableau détaché | Sync tableaux | ⚠️ FAIBLE |
| 9 | app.js:16400 | Détection tableau détaché | Sync tableaux | ⚠️ FAIBLE |

---

### **CATÉGORIE 2: EVENT LISTENERS ACTIFS**

| # | Localisation | Type | Cible | Action | Risque |
|---|--------------|------|-------|--------|--------|
| 1 | app.js:1779 | `document.addEventListener('input')` | GLOBAL | AUTO-COPIE + calculs | 🔴 **CRITIQUE** |
| 2 | app.js:2040 | `window.addEventListener('blur')` | GLOBAL | Save avant fermeture | ⚠️ MOYEN |
| 3 | app.js:2046 | `document.addEventListener('visibilitychange')` | GLOBAL | Save avant tab switch | ⚠️ MOYEN |
| 4 | app.js:4558 | `quantityInput.addEventListener('input')` | Local | enqueueRow() | ✅ OK |
| 5 | app.js:4583 | `compliantInput.addEventListener('input')` | Local | enqueueRow() | ✅ OK |
| 6 | app.js:7779 | `input.addEventListener('input')` | Justification | Mise à jour justif | ⚠️ FAIBLE |
| 7 | app.js:7865 | `input.addEventListener('blur')` | Justification | Validation | ⚠️ FAIBLE |

---

### **CATÉGORIE 3: setInterval ACTIFS**

| # | Fichier | Ligne | Intervalle | Fonction | Risque |
|---|---------|-------|------------|----------|--------|
| 1 | reactive-priority-alerts.js | 289 | 6000ms | loadProductionData() | ✅ PROTÉGÉ v9.3.73 |
| 2 | production-sync.js | 714 | 6000ms | updateGraphAfterSave() | ✅ PROTÉGÉ v9.3.74 |
| 3 | kpi-patches.js | 406 | Variable | updateAllDisplays() | 🔴 **NON ANALYSÉ** |
| 4 | app.js | 351 | 30000ms | QueueManager stats | ✅ OK (debug) |
| 5 | app.js | 16061 | Variable | AI timer | ✅ OK (UI) |
| 6 | 4-layer-save-system.js | 487 | Variable | Layer 4 save | ⚠️ À VÉRIFIER |
| 7 | production-sync.js | 109 | 10000ms | syncQueue() | ⚠️ À VÉRIFIER |
| 8 | detached-chart.js | 148 | Variable | Chart sync | ⚠️ MOYEN |
| 9 | hourly-reminder.js | 507 | Variable | Reminders check | ✅ OK |
| 10 | performance-monitor.js | 423 | Variable | Performance stats | ✅ OK |
| 11 | production-chart.js | 1666 | Variable | Chart update | ⚠️ MOYEN |

---

### **CATÉGORIE 4: APPELS loadProductionData()**

| # | Localisation | Trigger | Protection DIRTY | Status |
|---|--------------|---------|------------------|--------|
| 1 | app.js:659 | needsTeamReload | ❌ NON | 🔴 **À CORRIGER** |
| 2 | app.js:1624 | Tableau vide détecté | ✅ OUI v9.3.75 | ✅ OK |
| 3 | app.js:2566 | Date change | ❌ NON | ⚠️ **À CORRIGER** |
| 4 | app.js:2615 | Team change (après save) | ❌ NON | ⚠️ **À CORRIGER** |
| 5 | app.js:2979 | loadInitialData() | ❌ NON | ⚠️ **À VÉRIFIER** |
| 6 | app.js:8921 | resetAllData() | ❌ NON | ✅ OK (reset) |
| 7 | app.js:14522 | syncTableContent() | ✅ OUI v9.3.75 | ✅ OK |
| 8 | app.js:16935 | External call | ❌ NON | ⚠️ **À CORRIGER** |
| 9 | app.js:17104 | External call | ❌ NON | ⚠️ **À CORRIGER** |

---

### **CATÉGORIE 5: APPELS displayProductionData()**

**26 appels identifiés** - Voici les CRITIQUES :

| # | Localisation | Appelé par | Protection | Status |
|---|--------------|------------|------------|--------|
| 1 | app.js:3780 | loadProductionData() échec | N/A | ✅ OK (fallback) |
| 2 | app.js:3935 | loadProductionData() success | Indirect (fonction parente) | ⚠️ **VÉRIFIE PARENT** |

---

### **CATÉGORIE 6: APPELS updateTableRowData()**

**6 appels identifiés** :

| # | Localisation | Appelé par | Protection | Status |
|---|--------------|------------|------------|--------|
| 1 | app.js:1433 | Définition fonction | N/A | N/A |
| 2 | app.js:4130 | displayProductionData() | Vérifie DIRTY interne | ✅ OK |

---

## 🔥 SOURCES CRITIQUES IDENTIFIÉES

### **1. AUTO-COPIE LIGNE 1779-1801 (CRITIQUE)**

**Fichier**: app.js ligne 1779  
**Type**: `document.addEventListener('input')` GLOBAL  
**Action**: Copie automatique `quantity_produced` → `quantity_compliant`

**CODE**:
```javascript
document.addEventListener('input', (e) => {
  const target = e.target;
  if (!target.matches('input[data-field]')) return;
  
  const field = target.dataset.field;
  
  if (field === 'quantity_produced') {
    const compliantInput = row.querySelector('[data-field="quantity_compliant"]');
    if (compliantInput) {
      compliantInput.value = target.value; // 🔴 MODIFICATION IMMÉDIATE
      logger.info(`✅ [AUTO-COPIE] Qté Produite (${target.value}) → Qté Conforme`);
    }
    this.handleProduiteChange(row, target, compliantInput);
  }
});
```

**PROBLÈME**:
- **Événement GLOBAL** déclenché sur CHAQUE saisie
- **Aucune vérification DIRTY** avant modification compliant
- **Race condition**: Si un reload met à jour `quantity_produced`, l'auto-copie écrase `quantity_compliant` immédiatement

**SCÉNARIO**:
```
T+0s:   Utilisateur saisit produced=1000
        → AUTO-COPIE compliant=1000 ✅

T+5s:   Save déclenché → D1 UPDATE

T+7s:   loadProductionData() (sans dirty check)
        → updateTableRowData(produced=42) [anciennes données]
        → Trigger event 'input' sur produced
        → AUTO-COPIE écrase compliant=42 ❌
```

---

### **2. LIGNES 659, 2566, 2615 - loadProductionData() SANS PROTECTION**

**Problème**: 3 appels à `loadProductionData()` sans vérifier `dirtyRows`:

1. **Ligne 659**: `if (needsTeamReload)` - Changement équipe
2. **Ligne 2566**: `dateInput.addEventListener('change')` - Changement date
3. **Ligne 2615**: `teamFilter.addEventListener('change')` - Changement filtre équipe

**Impact**: Peuvent déclencher `loadProductionData()` PENDANT une saisie active.

---

### **3. updateAllDisplays() - INTERVALLE NON ANALYSÉ**

**Fichier**: kpi-patches.js ligne 406  
**Action**: `setInterval(() => { updateAllDisplays() }, intervalSeconds * 1000)`

**Problème**: Fonction `updateAllDisplays()` NON TROUVÉE dans app.js.  
**Risque**: Peut appeler indirectement des fonctions qui modifient les inputs.

---

## 🛡️ RECOMMANDATIONS CORRECTIONS

### **PRIORITÉ 1: DÉSACTIVER AUTO-COPIE PENDANT DIRTY STATE**

```javascript
// AVANT (ligne 1779)
document.addEventListener('input', (e) => {
  const target = e.target;
  if (!target.matches('input[data-field]')) return;
  
  const field = target.dataset.field;
  
  if (field === 'quantity_produced') {
    const compliantInput = row.querySelector('[data-field="quantity_compliant"]');
    compliantInput.value = target.value; // ❌ TOUJOURS
  }
});

// APRÈS (v9.3.76)
document.addEventListener('input', (e) => {
  const target = e.target;
  if (!target.matches('input[data-field]')) return;
  
  const row = target.closest('tr');
  const field = target.dataset.field;
  
  if (field === 'quantity_produced') {
    // 🔥 v9.3.76: VÉRIFIER si c'est une VRAIE saisie utilisateur
    // Ne PAS déclencher si c'est un update programmatique (displayProductionData)
    const rowId = row.dataset.id || `${row.dataset.hour}-${row.dataset.team}`;
    const isDirty = window.ProductionSync?.getDirtyRows()?.has(rowId);
    
    // AUTO-COPIE seulement si PAS dirty (= vraie saisie utilisateur)
    if (!isDirty) {
      const compliantInput = row.querySelector('[data-field="quantity_compliant"]');
      compliantInput.value = target.value;
    } else {
      logger.warn(`🛡️ [v9.3.76 AUTO-COPIE] ${rowId} DIRTY → SKIP auto-copie`);
    }
  }
});
```

**Problème avec cette approche**: L'auto-copie ne se déclenchera PAS pendant les 10 secondes DIRTY.

**MEILLEURE SOLUTION**:
Utiliser un flag `event.isTrusted` pour détecter si c'est une vraie saisie utilisateur :

```javascript
if (field === 'quantity_produced' && e.isTrusted) {
  // isTrusted=true → saisie utilisateur réelle
  // isTrusted=false → modification programmatique
  compliantInput.value = target.value;
}
```

---

### **PRIORITÉ 2: PROTÉGER loadProductionData() LIGNE 659, 2566, 2615**

**Ligne 659**:
```javascript
// AVANT
if (this.needsTeamReload) {
  setTimeout(() => {
    this.loadProductionData();
  }, 800);
}

// APRÈS
if (this.needsTeamReload) {
  setTimeout(() => {
    const dirtyRows = window.ProductionSync?.getDirtyRows() || new Set();
    if (dirtyRows.size > 0) {
      logger.warn(`🛡️ [v9.3.76] needsTeamReload SKIP: ${dirtyRows.size} dirty rows`);
    } else {
      this.loadProductionData();
    }
  }, 800);
}
```

**Ligne 2566**:
```javascript
// AVANT
dateInput.addEventListener('change', (e) => {
  this.loadProductionData();
});

// APRÈS
dateInput.addEventListener('change', (e) => {
  const dirtyRows = window.ProductionSync?.getDirtyRows() || new Set();
  if (dirtyRows.size > 0) {
    logger.warn(`🛡️ [v9.3.76] dateChange SKIP: ${dirtyRows.size} dirty rows`);
    // TODO: Réessayer après saves terminés
  } else {
    this.loadProductionData();
  }
});
```

---

### **PRIORITÉ 3: ANALYSER updateAllDisplays()**

**Tâche**: Trouver la définition de `updateAllDisplays()` et analyser si elle modifie les inputs.

---

## 📈 COVERAGE ACTUEL

| Catégorie | Sources identifiées | Sources protégées | % Protection |
|-----------|--------------------:|------------------:|-------------:|
| Modifications input.value | 9 | 3 | 33% |
| Event listeners | 7 | 4 | 57% |
| setInterval | 11 | 2 | 18% |
| loadProductionData() | 9 | 2 | 22% |
| displayProductionData() | 26 | 1 (parent) | 4% |
| updateTableRowData() | 6 | 1 | 17% |

**COUVERTURE GLOBALE: ~25%** ⚠️

---

## 🎯 CONCLUSION

**CAUSES RACINES PROBABLES**:

1. **AUTO-COPIE (ligne 1779)** - 🔴 **TRÈS PROBABLE**
   - Déclenché sur CHAQUE modification d'input (même programmatique)
   - Aucune protection DIRTY
   - Race condition avec reload

2. **loadProductionData() non protégés** - 🔴 **PROBABLE**
   - Lignes 659, 2566, 2615, 16935, 17104
   - Peuvent se déclencher pendant saisie

3. **updateAllDisplays()** - ⚠️ **À VÉRIFIER**
   - Fonction non analysée
   - Intervalle actif

**PROCHAINES ÉTAPES**:
1. Corriger AUTO-COPIE avec `event.isTrusted`
2. Protéger tous les loadProductionData() non protégés
3. Analyser updateAllDisplays()
4. Tester en production

---

**Version**: ANALYSE v1.0  
**Date**: 2025-11-25
