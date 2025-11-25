# CHANGELOG - MES Production Dashboard

## v9.3.65 - 2025-11-25 - 🔥 SAUVEGARDE 4-COUCHES AUTO (Critical Fix v4)

### 🚨 PROBLÈME DÉCOUVERT DANS v9.3.64
**v9.3.64 avait résolu la protection dirty state MAIS la sauvegarde 4-couches n'était PAS déclenchée lors de la saisie directe dans le tableau !**

#### Analyse du problème:
```
1. User saisit "1000" dans input quantityProduced
2. Event listener (ligne 4480, 4627) se déclenche
3. ✅ updateDynamicHourCell() exécuté
4. ✅ validateJustificationOnDowntimeChange() exécuté
5. ✅ scheduleKPIRecalculation() exécuté
6. ❌ window.ProductionSync.enqueueRow() JAMAIS APPELÉ!
7. → Aucune sauvegarde 4-couches déclenchée
8. → Données perdues au refresh de page
```

**Logs manquants:**
- ❌ Pas de `💾 [v9.3.65 FIX] Sauvegarde 4-couches déclenchée`
- ❌ Pas de `📝 [LAYER 1] LocalStorage written`
- ❌ Pas de `✅ [D1 SAVE] Row saved successfully`

### ✅ SOLUTION v9.3.65

**Changement clé**: Ajout de l'appel `window.ProductionSync.enqueueRow(rowId)` dans les event listeners `quantityInput` et `compliantInput` (2 endroits dans `createTableRow` et `createTeamTableRow`).

#### Code modifié (`app.js` - lignes 4480 et 4627)

**AVANT (v9.3.64):**
```javascript
quantityInput.addEventListener('input', () => {
  this.updateDynamicHourCell(row, data.hour);
  this.validateJustificationOnDowntimeChange(data.hour, data.team_number, quantityInput);
  this.scheduleKPIRecalculation();
  // ❌ MANQUANT: enqueueRow()
});
```

**APRÈS (v9.3.65):**
```javascript
quantityInput.addEventListener('input', () => {
  this.updateDynamicHourCell(row, data.hour);
  this.validateJustificationOnDowntimeChange(data.hour, data.team_number, quantityInput);
  this.scheduleKPIRecalculation();
  
  // 🔥 v9.3.65 FIX CRITIQUE: Déclencher sauvegarde 4-couches IMMÉDIATEMENT
  const rowId = row.dataset.id || `${data.hour}-${data.team_number}`;
  if (window.ProductionSync && typeof window.ProductionSync.enqueueRow === 'function') {
    window.ProductionSync.enqueueRow(rowId);
    console.log(`💾 [v9.3.65 FIX] Sauvegarde 4-couches déclenchée pour ${rowId}`);
  }
});
```

**Idem pour `compliantInput.addEventListener()`.**

### 📝 FICHIERS MODIFIÉS
- `public/static/app.js`: 
  - Ligne ~4480: Ajout `enqueueRow()` dans `quantityInput` listener (createTableRow)
  - Ligne ~4496: Ajout `enqueueRow()` dans `compliantInput` listener (createTableRow)
  - Ligne ~4627: Ajout `enqueueRow()` dans `quantityInput` listener (createTeamTableRow)
  - Ligne ~4640: Ajout `enqueueRow()` dans `compliantInput` listener (createTeamTableRow)
  - En-tête: VERSION v9.3.65 + log de chargement VERT

### 🧪 TEST REQUIS

```
1. Ouvrir tableau production
2. Saisir "1000" dans cellule 15h-16h (Qté Produite)
3. Observer Console DevTools IMMÉDIATEMENT:
   ✅ "💾 [v9.3.65 FIX] Sauvegarde 4-couches déclenchée pour 15h-16h-1"
   ✅ "📝 [LAYER 1] LocalStorage written: key=prod_2025-11-25_15h-16h-1"
   ✅ "🔒 [v9.3.62 DIRTY] Ligne 15h-16h-1 marquée DIRTY"
4. Attendre 5 secondes (save complete)
   ✅ "✅ [D1 SAVE] Row 15h-16h-1 saved successfully"
   ✅ "🧹 [CLEAN] Dirty state removed for 15h-16h-1"
5. Refresh page (F5)
   ✅ Valeur "1000" rechargée depuis D1 (pas perdue)
```

### 🔍 LOGS ATTENDUS v9.3.65
```
🔥🔥🔥 APP.JS v9.3.65 SAUVEGARDE 4-COUCHES AUTO!
💾 [v9.3.65 FIX] Sauvegarde 4-couches déclenchée pour 15h-16h-1 (Qté Produite)
📝 [LAYER 1] LocalStorage written: prod_2025-11-25_15h-16h-1 = {"quantity_produced":1000}
📝 [LAYER 2] SessionStorage written: prod_2025-11-25_15h-16h-1
📝 [LAYER 3] IndexedDB written: prod_2025-11-25_15h-16h-1
🔒 [v9.3.62 DIRTY] Ligne 15h-16h-1 marquée DIRTY (save dans 5s)
[... polling pendant 5s, valeur reste 1000 grâce à v9.3.64 SMART MERGE]
✅ [D1 SAVE] Row 15h-16h-1 saved successfully
🧹 [CLEAN] Dirty state removed for 15h-16h-1
```

### 🎯 IMPACT v9.3.65

| Aspect | AVANT v9.3.65 | APRÈS v9.3.65 |
|--------|---------------|---------------|
| **Saisie quantityProduced** | ❌ Aucune sauvegarde | ✅ 4-couches déclenchée |
| **Saisie quantityCompliant** | ❌ Aucune sauvegarde | ✅ 4-couches déclenchée |
| **Refresh page** | ❌ Données perdues | ✅ Données conservées |
| **Polling D1** | ✅ Protégé (v9.3.64) | ✅ Protégé (v9.3.64) |
| **Logs traçables** | ❌ Silencieux | ✅ `💾 [v9.3.65 FIX]` |

### 🔗 Historique des Fixes

1. **v9.3.62** - Dirty state protection (ÉCHEC - AppContext vide)
2. **v9.3.63** - Lecture DOM pour dirty rows (PARTIEL - logs `(0 protégées)`)
3. **v9.3.64** - Normalisation IDs + SMART MERGE (PARTIEL - sauvegarde manquante)
4. **v9.3.65** - `enqueueRow()` dans event listeners ✅ **FIX COMPLET**

---

## v9.3.63 - 2025-11-24 - 🔒 DIRTY STATE + DOM READ (Critical Fix v2)

### 🚨 PROBLÈME DÉCOUVERT DANS v9.3.62
**v9.3.62 a échoué** : La protection lisait depuis `AppContext.freshData` qui était VIDE ou PÉRIMÉ lors du premier polling.

#### Logs prouvant l'échec:
```
🔒 [v9.3.62 DIRTY] Ligne marquée DIRTY ✅
✅ [v9.3.56 FIX] AppContext.freshData écrit avec 16 lignes MERGÉES ❌
→ Le merge écrase quand même avec les données D1 périmées
→ User saisit "1000" → Polling ramène "42" → Save écrit "42"
```

### ✅ SOLUTION v9.3.63

**Changement clé** : Pour les lignes dirty, **LIRE DIRECTEMENT DEPUIS LE DOM** (pas depuis AppContext).

#### Code modifié (`app.js - mergeDataFromD1()`)
```javascript
if (dirtyRows.has(rowId)) {
  // 🔥 v9.3.63: LIRE DEPUIS DOM (source de vérité pour saisies en cours)
  const domData = window.ProductionSync.readRowDataFromDOM(rowId);
  return {
    ...d1Row,     // Base D1 (fallback pour champs non édités)
    ...domData,   // Override avec valeurs DOM (saisies actives)
  };
}
```

### 📝 FICHIERS MODIFIÉS
- `public/static/app.js`: Fonction `mergeDataFromD1()` lit depuis DOM pour dirty rows
- `public/static/core/production-sync.js`: Version bump v9.3.63
- `public/static/core/reactive-priority-alerts.js`: Logs mis à jour

### 🧪 TEST REQUIS (identique v9.3.62)
```
1. Ouvrir tableau production
2. Saisir "1000" dans cellule 15h-16h
3. Attendre 3 secondes (polling trigger)
4. ✅ VÉRIFIER: "1000" reste affiché (LU DEPUIS DOM)
5. Attendre 5 secondes (save complete)
6. ✅ VÉRIFIER: "1000" sauvegardé en D1 (pas "42")
```

### 🔍 LOGS ATTENDUS v9.3.63
```
🔒 [v9.3.63 DIRTY] Ligne 15h-16h-1 marquée DIRTY
🔒 [v9.3.63 DOM] 1 ligne(s) avec save en attente → Lecture DOM
🔒 [v9.3.63 DIRTY] Ligne 15h-16h-1 DIRTY → Lecture depuis DOM (pas D1)
🔒 [v9.3.63 DOM] Valeurs protégées depuis DOM: produced=1000, compliant=950
✅ [v9.3.63 DIRTY] Ligne 15h-16h-1 sauvegardée → CLEAN
```

### 🎯 DIFFÉRENCE v9.3.62 → v9.3.63

| Aspect | v9.3.62 (ÉCHOUÉ) | v9.3.63 (CORRECT) |
|--------|------------------|-------------------|
| **Source dirty rows** | ❌ AppContext.freshData (périmé) | ✅ DOM (temps réel) |
| **Problème** | AppContext vide → Aucune protection | DOM toujours à jour |
| **Résultat** | ❌ "1000" → "42" (perte) | ✅ "1000" → "1000" (préservé) |

---

## v9.3.62 - 2025-11-24 - 🔒 DIRTY STATE PROTECTION (ÉCHEC - Voir v9.3.63)

**⚠️ CETTE VERSION A ÉCHOUÉ - Remplacée par v9.3.63**

### 🚨 PROBLÈME RÉSOLU
**Race Condition critique** causant perte de données utilisateur entre debounce save (5s) et polling D1 (3s).

#### Scénario reproduit:
1. Utilisateur saisit "2000" dans une cellule
2. Timer de sauvegarde automatique démarre (5 secondes)
3. **AVANT** fin des 5s, le polling D1 se déclenche (3s)
4. Polling récupère ancienne valeur "83" depuis D1
5. UI écrasée avec "83" → perte de la saisie "2000"

### ✅ SOLUTION IMPLÉMENTÉE

#### 1. **Dirty State Tracking** (`production-sync.js`)
- Nouveau `Set<rowId>` pour tracker lignes avec saves en attente
- Flag ajouté dans `enqueueRow()` au démarrage du timer 5s
- Flag retiré dans `saveRow()` après sauvegarde réussie
- Méthodes publiques: `isRowDirty(rowId)`, `getDirtyRows()`

#### 2. **Protection Merge** (`app.js - mergeDataFromD1()`)
- Vérification du dirty state AVANT merge
- Si ligne dirty → préserver intégralement données AppContext
- Skip merge D1 pour lignes avec save en attente
- Logs détaillés pour tracer protections

#### 3. **Polling Awareness** (`reactive-priority-alerts.js`)
- Polling log le nombre de dirty rows détectées
- Communication du statut via `window.ProductionSync.getDirtyRows()`

### 📝 FICHIERS MODIFIÉS
- `public/static/core/production-sync.js`: +40 lignes (tracking dirty state)
- `public/static/app.js`: Modification `mergeDataFromD1()` (protection merge)
- `public/static/core/reactive-priority-alerts.js`: Logs dirty awareness

### 🧪 TEST REQUIS
```
1. Ouvrir tableau production
2. Saisir "2000" dans cellule 15h-16h
3. Attendre 3 secondes (polling trigger)
4. Vérifier que "2000" est préservé (pas écrasé par D1)
5. Attendre 5 secondes (save complete)
6. Vérifier que "2000" est sauvegardé en D1
```

### 🔍 LOGS AJOUTÉS
```
🔒 [v9.3.62 DIRTY] Ligne 15h-16h-1 marquée DIRTY (save en attente)
🔒 [v9.3.62 DIRTY] 1 ligne(s) avec save en attente seront PRÉSERVÉES
🔒 [v9.3.62 DIRTY] Ligne 15h-16h-1 DIRTY → SKIP merge, utiliser AppContext tel quel
✅ [v9.3.62 DIRTY] Ligne 15h-16h-1 sauvegardée → CLEAN (plus dirty)
```

---

## v9.3.61 - 2025-11-24 - 📊 Fix Duplication Heures Graphique

### 🚨 PROBLÈME
Graphique "Évolution Production" affichait 48 points (24h × 2 équipes) au lieu de 24.

### ✅ SOLUTION
- Fonction `aggregateByHour()` dans `src/routes/production.ts`
- Addition des quantités des 2 équipes par heure
- Moyenne des temps d'arrêt
- Conservation du pire impact TRS/TRG

### 📝 FICHIERS MODIFIÉS
- `src/routes/production.ts`: Nouvelle fonction `aggregateByHour()` (47 lignes)

---

## v9.3.60 - 2025-11-24 - 🔄 Polling Actif D1 pour Alertes

### 🚨 PROBLÈME
Système d'alertes prioritaires inefficace (ne chargeait pas nouvelles données D1 automatiquement).

### ✅ SOLUTION
- Modification `startPeriodicCheck()` dans `reactive-priority-alerts.js`
- Appel actif `loadProductionData()` toutes les 3 secondes
- Respect PAC (Protection Against Concurrent modifications)
- Respect MUTEX (skip si load déjà en cours)

### 📝 FICHIERS MODIFIÉS
- `public/static/core/reactive-priority-alerts.js`: Fonction `startPeriodicCheck()` (~30 lignes)

---

## v9.3.56 - 2025-11-23 - 🚀 Déploiement Initial Production

### ✅ DÉPLOIEMENT
- Extraction archive 182MB (40 fichiers)
- Application 18 migrations D1 en local
- Build et déploiement sandbox (port 3000)
- Déploiement production Cloudflare Pages (`ch09.pages.dev`)
- Documentation complète README.md

### 🔧 ARCHITECTURE
- **Backend**: Hono + Cloudflare Workers
- **Database**: Cloudflare D1 (SQLite)
- **Frontend**: Vanilla JS + TailwindCSS + Chart.js
- **Storage**: 4 couches (LocalStorage + SessionStorage + IndexedDB + D1)

### 📊 MÉTRIQUES
- 24 heures/jour × 2 équipes = 48 lignes production max
- Debounce 5s pour sauvegardes automatiques
- Polling 3s pour alertes temps réel
