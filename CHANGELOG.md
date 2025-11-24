# CHANGELOG - MES Production Dashboard

## v9.3.62 - 2025-11-24 - 🔒 DIRTY STATE PROTECTION (Critical Bug Fix)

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
