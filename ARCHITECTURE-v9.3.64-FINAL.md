# 🏗️ Architecture v9.3.64 SMART MERGE - Protection Dirty State

## 📐 Vue d'Ensemble

Le système implémente une **protection intelligente contre la perte de données** causée par la race condition entre :
- **Sauvegarde debounced** (5 secondes après saisie)
- **Polling automatique** (toutes les 3 secondes pour alertes prioritaires)

## 🔄 Flux de Données Complet

```
┌─────────────────────────────────────────────────────────────────┐
│                    UTILISATEUR SAISIT "1000"                     │
└────────────────────┬────────────────────────────────────────────┘
                     │
                     ▼
┌─────────────────────────────────────────────────────────────────┐
│         handleProduiteChange() ou handleConformeChange()         │
│                                                                  │
│  1. Met à jour le DOM (input.value = "1000")                    │
│  2. Appelle window.ProductionSync.enqueueRow("15h-16h-1")       │
│     ├─ Ajoute "15h-16h-1" dans dirtyRows Set                    │
│     ├─ Déclenche debounce 5s pour save                          │
│     └─ Log: 🔒 [v9.3.62 DIRTY] Ligne 2428 marquée DIRTY        │
└────────────────────┬────────────────────────────────────────────┘
                     │
                     ├──── T+2s: Polling démarre ────┐
                     │                                 │
                     │                                 ▼
                     │              ┌──────────────────────────────────────┐
                     │              │   startPeriodicCheck() polling D1    │
                     │              │   (toutes les 3 secondes)            │
                     │              │                                      │
                     │              │   Appelle loadProductionData()       │
                     │              └──────────┬───────────────────────────┘
                     │                         │
                     │                         ▼
                     │              ┌──────────────────────────────────────┐
                     │              │      loadProductionData()            │
                     │              │                                      │
                     │              │  1. Fetch D1 (valeur = 42)           │
                     │              │  2. mergeData() - ancien merge       │
                     │              │  3. mergeDataFromD1() ◄── v9.3.64    │
                     │              └──────────┬───────────────────────────┘
                     │                         │
                     │                         ▼
                     │              ┌──────────────────────────────────────┐
                     │              │   mergeDataFromD1() - SMART MERGE    │
                     │              │                                      │
                     │              │  A. getDirtyRows() → ["2428"]        │
                     │              │                                      │
                     │              │  B. NORMALISATION IDs:               │
                     │              │     dataset.id "2428" → "15h-16h-1"  │
                     │              │     Log: 🔄 [v9.3.64 NORMALIZE]      │
                     │              │                                      │
                     │              │  C. POUR CHAQUE LIGNE D1:            │
                     │              │     rowId = "15h-16h-1"              │
                     │              │                                      │
                     │              │     SI rowId in dirtyRows:           │
                     │              │       ├─ LECTURE DOM (pas D1!)      │
                     │              │       ├─ readRowDataFromDOM()       │
                     │              │       │  └─ Lit depuis input DOM:   │
                     │              │       │     quantity_produced=1000  │
                     │              │       │                              │
                     │              │       ├─ MERGE:                     │
                     │              │       │  {                           │
                     │              │       │    ...d1Row (base 42),      │
                     │              │       │    ...domData (1000)        │
                     │              │       │  }                           │
                     │              │       │                              │
                     │              │       └─ Log: 🛡️ SMART MERGE       │
                     │              │          Protection pour 15h-16h-1  │
                     │              │                                      │
                     │              │     SINON:                           │
                     │              │       └─ Utiliser valeur D1 (42)    │
                     │              │                                      │
                     │              │  D. RETOURNER mergedFreshData        │
                     │              │     (1000 protégé, pas écrasé!)     │
                     │              └──────────┬───────────────────────────┘
                     │                         │
                     │                         ▼
                     │              ┌──────────────────────────────────────┐
                     │              │   AppContext.freshData = merged      │
                     │              │                                      │
                     │              │   Log: ✅ [v9.3.64 SMART MERGE]     │
                     │              │        48 lignes (1 protégée)       │
                     │              └──────────┬───────────────────────────┘
                     │                         │
                     │                         ▼
                     │              ┌──────────────────────────────────────┐
                     │              │   UI REFRESH                         │
                     │              │   Valeur affichée: 1000 ✅           │
                     │              └──────────────────────────────────────┘
                     │
                     ▼
         T+5s: Debounce expire, save exécutée
┌─────────────────────────────────────────────────────────────────┐
│              ProductionSync.saveRow("15h-16h-1")                 │
│                                                                  │
│  1. POST /api/production/:id avec quantity_produced=1000        │
│  2. D1 database updated                                         │
│  3. dirtyRows.delete("15h-16h-1")                               │
│  4. Log: ✅ [SAVE] Row 15h-16h-1 saved successfully             │
└─────────────────────────────────────────────────────────────────┘
```

## 🔑 Composants Clés

### 1. **production-sync.js** - Gestionnaire Dirty State

```javascript
class ProductionSync {
  constructor() {
    this.dirtyRows = new Set();  // Track pending saves
    this.pendingSaves = new Map();  // Debounced save queue
  }

  // Marquer une ligne comme "dirty" (pending save)
  enqueueRow(rowId) {
    this.dirtyRows.add(rowId);  // ✅ Ajouter au Set
    logger.info(`🔒 [v9.3.62 DIRTY] Ligne ${rowId} marquée DIRTY (save dans 5s)`);
    
    // Debounce 5s
    clearTimeout(this.pendingSaves.get(rowId));
    const timerId = setTimeout(() => {
      this.saveRow(rowId);
    }, 5000);
    this.pendingSaves.set(rowId, timerId);
  }

  // Sauvegarder et nettoyer dirty state
  async saveRow(rowId) {
    try {
      // POST /api/production/:id
      const response = await fetch(`/api/production/${id}`, {
        method: 'PUT',
        body: JSON.stringify(data)
      });
      
      if (response.ok) {
        this.dirtyRows.delete(rowId);  // ✅ Nettoyer dirty state
        logger.info(`✅ [SAVE] Row ${rowId} saved`);
      }
    } catch (error) {
      logger.error(`❌ [SAVE] Error:`, error);
    }
  }

  // Lire les valeurs actuelles depuis le DOM
  readRowDataFromDOM(rowId) {
    const rowElement = document.querySelector(`tr[data-id]`);
    if (!rowElement) return null;

    const produiteInput = rowElement.querySelector('input[name="quantityProduced"]');
    const conformeInput = rowElement.querySelector('input[name="quantityCompliant"]');

    return {
      hour: rowElement.dataset.hour,
      team_number: parseInt(rowElement.dataset.team),
      quantity_produced: produiteInput?.value || null,
      quantity_compliant: conformeInput?.value || null
    };
  }

  // API publique pour vérifier dirty state
  getDirtyRows() {
    return this.dirtyRows;  // Set<string>
  }

  isRowDirty(rowId) {
    return this.dirtyRows.has(rowId);
  }
}
```

### 2. **app.js - mergeDataFromD1()** - SMART MERGE v9.3.64

```javascript
mergeDataFromD1(d1Data, currentAppContextData) {
  // A. RÉCUPÉRER DIRTY ROWS
  const dirtyRowsRaw = window.ProductionSync?.getDirtyRows() || new Set();
  
  // B. NORMALISATION IDs (CRITIQUE!)
  // Convertir dataset.id (ex: "2428") → format hour-team (ex: "15h-16h-1")
  const dirtyRows = new Set();
  for (const rawId of dirtyRowsRaw) {
    const rowElement = document.querySelector(`tr[data-id="${String(rawId)}"]`);
    if (rowElement) {
      const hour = rowElement.dataset.hour;
      const team = rowElement.dataset.team;
      const normalizedId = `${hour}-${team}`;
      dirtyRows.add(normalizedId);
      logger.info(`🔄 [v9.3.64 NORMALIZE] ${rawId} → ${normalizedId}`);
    } else {
      dirtyRows.add(String(rawId));  // Fallback
    }
  }

  if (dirtyRows.size > 0) {
    logger.warn(`🔒 [v9.3.64 DIRTY] ${dirtyRows.size} ligne(s) avec save en attente`);
  }

  // C. MERGE INTELLIGENT
  const merged = d1Data.map(d1Row => {
    const rowId = `${d1Row.hour}-${d1Row.team_number}`;

    // SI DIRTY: Lire depuis DOM (pas D1, pas AppContext)
    if (dirtyRows.has(rowId)) {
      logger.warn(`🛡️ [v9.3.64 SMART MERGE] Protection active pour ${rowId}`);

      if (window.ProductionSync?.readRowDataFromDOM) {
        const domData = window.ProductionSync.readRowDataFromDOM(rowId);
        if (domData && domData.hour) {
          const protectedRow = {
            ...d1Row,      // Base D1 (fallback)
            ...domData,    // Override avec DOM (priorité)
          };
          logger.warn(`🔒 [v9.3.63 DOM] Valeurs protégées: produced=${domData.quantity_produced}`);
          return protectedRow;
        }
      }
    }

    // SI PAS DIRTY: Utiliser D1
    return d1Row;
  });

  // D. LOG RÉSUMÉ
  const protectedCount = Array.from(dirtyRows).filter(rowId => {
    const [hour, team] = rowId.split('-');
    return d1Data.some(d => d.hour === hour && String(d.team_number) === team);
  }).length;

  if (protectedCount > 0) {
    logger.warn(`🛡️ [v9.3.64 SMART MERGE] ${protectedCount} ligne(s) PROTÉGÉE(S)`);
  }

  return merged;
}
```

### 3. **Event Listeners** - handleProduiteChange/handleConformeChange

```javascript
function handleProduiteChange(input, rowId) {
  // 1. Mettre à jour le DOM
  input.value = newValue;

  // 2. CRITIQUE: Marquer comme dirty + déclencher debounce 5s
  if (window.ProductionSync) {
    window.ProductionSync.enqueueRow(rowId);  // ✅ v9.3.64 FIX
  }

  // 3. NE PAS appeler autoSaveRow() (60s debounce obsolète)
  // autoSaveRow(rowId);  ❌ RETIRÉ en v9.3.64
}
```

## 🎯 Problèmes Résolus

### ❌ v9.3.62 (ÉCHEC)
**Problème:** `mergeDataFromD1()` comparait `dirtyRows` avec `AppContext.freshData`, mais `AppContext` était vide ou périmé lors du premier merge.

**Symptôme:** `protectedCount = 0` (aucune protection)

### ✅ v9.3.63 (CORRECTION)
**Solution:** Lire directement depuis le DOM via `readRowDataFromDOM()` pour les dirty rows.

**Résultat:** Protection active, mais logs montraient encore `(0 protégées DOM)` parfois.

### ✅ v9.3.64 FIX (EVENT LISTENERS)
**Problème:** `handleProduiteChange()` et `handleConformeChange()` appelaient `autoSaveRow()` (60s debounce) au lieu de `enqueueRow()` (5s debounce + dirty state).

**Symptôme:** Dirty state jamais activé car `dirtyRows` jamais rempli.

**Solution:** Remplacer `autoSaveRow()` par `window.ProductionSync.enqueueRow()`.

### ✅ v9.3.64 SMART MERGE (NORMALISATION IDs)
**Problème:** Comparaison d'IDs échouait car :
- `dirtyRows` contenait: `"2428"` (dataset.id)
- `mergeDataFromD1` cherchait: `"15h-16h-1"` (hour-team)
- Résultat: `dirtyRows.has(rowId)` retournait toujours `false`

**Symptôme:** Logs `🔒 [v9.3.62 DIRTY] Ligne 2428` mais `✅ [MERGE] (0 protégées DOM)`.

**Solution:** Normaliser TOUS les `dataset.id` en format `hour-team` avant comparaison.

```javascript
// AVANT (v9.3.63):
dirtyRows = Set(["2428", "2429"])  // dataset.id
rowId = "15h-16h-1"  // hour-team
dirtyRows.has(rowId)  // ❌ false (formats différents)

// APRÈS (v9.3.64):
dirtyRows = Set(["15h-16h-1", "16h-17h-1"])  // normalisé hour-team
rowId = "15h-16h-1"  // hour-team
dirtyRows.has(rowId)  // ✅ true (formats identiques)
```

### ✅ v9.3.64 HEADER FIX
**Problème:** L'en-tête de `app.js` affichait encore `v9.3.11`, causant confusion.

**Solution:** Mettre à jour l'en-tête et le log de chargement pour afficher `v9.3.64 SMART MERGE` avec fond VERT.

## 📊 Logs de Vérification

### ✅ Protection Active (v9.3.64 correct)

```
🔥🔥🔥 APP.JS v9.3.64 SMART MERGE CHARGÉ!        ← Fond VERT
🔒 [v9.3.62 DIRTY] Ligne 2428 marquée DIRTY       ← Dirty state activé
🔄 [v9.3.64 NORMALIZE] 2428 → 15h-16h-1           ← Normalisation ID
🔒 [v9.3.64 DIRTY] 1 ligne(s) avec save en attente ← Dirty rows détectées
🛡️ [v9.3.64 SMART MERGE] Protection pour 15h-16h-1 ← Protection active
🔒 [v9.3.63 DOM] Valeurs protégées: produced=1000  ← Lecture DOM
🛡️ [v9.3.64 SMART MERGE] 1 ligne(s) PROTÉGÉE(S)  ← Résumé
✅ [v9.3.64 SMART MERGE] 48 lignes (1 protégées)  ← Succès
```

### ❌ Version Obsolète (v9.3.11 incorrect)

```
🔥🔥🔥 APP.JS v9.3.11 CHARGÉ                       ← Fond ORANGE (cache)
🔀 [FUSION v9.3.11] Données reçues                 ← Ancien code
✅ [v9.3.63 MERGE] (0 protégées DOM)               ← Aucune protection
```

## 🔍 Tests de Non-Régression

### Test 1: Race Condition Basique
1. Saisir "1000" dans Qté Produite
2. Attendre 2-3s (polling s'exécute)
3. ✅ Vérifier: Valeur reste "1000" (pas écrasée par "42")

### Test 2: Multi-Champs
1. Saisir "1000" dans Qté Produite
2. Saisir "950" dans Qté Conforme
3. Attendre 2-3s (polling)
4. ✅ Vérifier: Les deux valeurs restent "1000" et "950"

### Test 3: Save + Nouveau Polling
1. Saisir "1000", attendre 6s (save exécutée)
2. Log: `✅ [SAVE] Row saved`
3. Saisir "2000" immédiatement
4. Attendre 2s (nouveau polling)
5. ✅ Vérifier: "2000" reste affiché (nouveau dirty state)

### Test 4: Multiple Lignes
1. Saisir "1000" ligne 1 (15h-16h T1)
2. Saisir "2000" ligne 2 (16h-17h T1)
3. Attendre 2-3s (polling)
4. ✅ Vérifier: `🛡️ 2 ligne(s) PROTÉGÉE(S)` dans logs
5. ✅ Vérifier: Les deux valeurs restent "1000" et "2000"

## 📚 Documentation Liée

- `CHANGELOG.md` - Historique complet des versions
- `TEST-v9.3.62-DIRTY-STATE.md` - Protocole de test détaillé
- `FIX-v9.3.63-DOM-READ.md` - Explication v9.3.63
- `FIX-v9.3.64-EVENT-LISTENERS.md` - Explication v9.3.64 event listeners
- `VERIFICATION-v9.3.64-HEADER-FIX.md` - Instructions de vérification

## 🚀 Statut Déploiement

- **Sandbox:** ✅ Déployé (PM2 actif)
- **Production Cloudflare:** ✅ Déployé (`https://9f958644.ch09.pages.dev`)
- **Commit:** `245fb61` (v9.3.64 HEADER FIX)
- **Date:** 2025-11-25

---

**IMPORTANT:** Après déploiement, **effacer le cache navigateur + hard refresh** pour voir la version v9.3.64 avec log VERT !
