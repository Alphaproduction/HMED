# 🏗️ ARCHITECTURE v9.3.62 - DIRTY STATE PROTECTION

## 📊 Vue d'Ensemble

```
┌─────────────────────────────────────────────────────────────────┐
│                    🖥️ USER INTERFACE (DOM)                       │
│                                                                   │
│  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐             │
│  │  Cellule 1  │  │  Cellule 2  │  │  Cellule 3  │             │
│  │   "2000"    │  │   "1800"    │  │   "2200"    │             │
│  └──────┬──────┘  └──────┬──────┘  └──────┬──────┘             │
│         │                │                │                      │
└─────────┼────────────────┼────────────────┼──────────────────────┘
          │                │                │
          ▼                ▼                ▼
┌─────────────────────────────────────────────────────────────────┐
│              📦 PRODUCTION SYNC (v9.3.62)                        │
│                                                                   │
│  ┌────────────────────────────────────────────────────────┐     │
│  │  🔒 DIRTY STATE TRACKER                                │     │
│  │  dirtyRows = Set<rowId>                                │     │
│  │  ["15h-16h-1", "16h-17h-1", "17h-18h-1"]              │     │
│  └────────────────────────────────────────────────────────┘     │
│                                                                   │
│  enqueueRow(rowId) {                                            │
│    ├─ dirtyRows.add(rowId)           // Marquer DIRTY          │
│    ├─ setTimeout(5000ms) {                                     │
│    │    ├─ saveRow(rowId)             // Sauvegarder          │
│    │    └─ dirtyRows.delete(rowId)    // Marquer CLEAN        │
│    │  }                                                         │
│    └─ debounceTimers.set(rowId)                               │
│  }                                                               │
└─────────────────────────────────────────────────────────────────┘
          │                                    ▲
          │ (5s save)                          │ (3s polling)
          ▼                                    │
┌─────────────────────────────────────────────┼──────────────────┐
│              🗄️ CLOUDFLARE D1                │                  │
│                                               │                  │
│  ┌───────────────────────────────────┐       │                  │
│  │  production_data                  │       │                  │
│  │  ├─ hour: "15h-16h"              │       │                  │
│  │  ├─ team_number: 1                │       │                  │
│  │  ├─ quantity_produced: 83         │ ◄─────┤ (old value)      │
│  │  └─ ...                           │                          │
│  └───────────────────────────────────┘                          │
└─────────────────────────────────────────────────────────────────┘
                                                │
                                                │
          ┌─────────────────────────────────────┘
          │
          ▼
┌─────────────────────────────────────────────────────────────────┐
│          🔄 POLLING (reactive-priority-alerts.js)                │
│                                                                   │
│  setInterval(async () => {                                       │
│    // 1️⃣ Check dirty state                                      │
│    const dirtyRows = ProductionSync.getDirtyRows()              │
│    if (dirtyRows.size > 0) {                                    │
│      log(`🔒 ${dirtyRows.size} lignes protégées`)               │
│    }                                                              │
│                                                                   │
│    // 2️⃣ Reload from D1                                         │
│    await dashboard.loadProductionData()                          │
│  }, 3000)                                                        │
└─────────────────────────────────────────────────────────────────┘
          │
          ▼
┌─────────────────────────────────────────────────────────────────┐
│              🔀 MERGE LOGIC (app.js)                             │
│                                                                   │
│  mergeDataFromD1(d1Data, currentAppContextData) {               │
│    // 1️⃣ Get dirty rows                                         │
│    const dirtyRows = ProductionSync.getDirtyRows()              │
│                                                                   │
│    return d1Data.map(d1Row => {                                 │
│      const rowId = `${d1Row.hour}-${d1Row.team_number}`        │
│      const currentRow = find(currentAppContextData, rowId)      │
│                                                                   │
│      // 2️⃣ PROTECTION: Skip merge if dirty                      │
│      if (dirtyRows.has(rowId)) {                                │
│        log(`🔒 DIRTY → SKIP merge, preserve local`)             │
│        return currentRow  // ✅ Preserve user input             │
│      }                                                            │
│                                                                   │
│      // 3️⃣ Normal merge for clean rows                          │
│      return { ...d1Row, ...preserve(currentRow) }               │
│    })                                                             │
│  }                                                                │
└─────────────────────────────────────────────────────────────────┘
          │
          ▼
┌─────────────────────────────────────────────────────────────────┐
│              💾 APP CONTEXT (Single Source of Truth)             │
│                                                                   │
│  AppContext.freshData = [                                        │
│    {                                                              │
│      hour: "15h-16h",                                           │
│      team_number: 1,                                            │
│      quantity_produced: "2000",  // ✅ Preserved (dirty)        │
│    },                                                             │
│    {                                                              │
│      hour: "16h-17h",                                           │
│      team_number: 1,                                            │
│      quantity_produced: "1800",  // ✅ Preserved (dirty)        │
│    },                                                             │
│    // ... other rows merged normally                            │
│  ]                                                                │
└─────────────────────────────────────────────────────────────────┘
```

---

## 🔄 Flux Temporel - Race Condition AVANT v9.3.62

```
Timeline:
─────────────────────────────────────────────────────────────────────

T=0s    User types "2000"
        │
        ├─► ProductionSync.enqueueRow("15h-16h-1")
        │   └─► setTimeout(5000ms) {
        │         saveRow("15h-16h-1")
        │       }
        │
        └─► DOM value: "2000"
            AppContext.freshData: "83" (old)

─────────────────────────────────────────────────────────────────────

T=3s    Polling triggers
        │
        ├─► loadProductionData()
        │   └─► Fetch from D1: {quantity_produced: 83}
        │
        ├─► mergeDataFromD1(d1Data, currentData)
        │   └─► ❌ No protection → Use D1 value
        │
        ├─► AppContext.freshData = {quantity_produced: 83}
        │
        └─► ❌ DOM overwritten with "83"
            User's "2000" is LOST

─────────────────────────────────────────────────────────────────────

T=5s    Save triggers
        │
        ├─► Read DOM value: "83" (already overwritten)
        │
        └─► ❌ Save "83" to D1
            Original "2000" is LOST FOREVER

═════════════════════════════════════════════════════════════════════
```

---

## 🔒 Flux Temporel - APRÈS v9.3.62 (Protected)

```
Timeline:
─────────────────────────────────────────────────────────────────────

T=0s    User types "2000"
        │
        ├─► ProductionSync.enqueueRow("15h-16h-1")
        │   ├─► dirtyRows.add("15h-16h-1")  // 🔒 MARK DIRTY
        │   │   log("🔒 Ligne marquée DIRTY")
        │   │
        │   └─► setTimeout(5000ms) {
        │         saveRow("15h-16h-1")
        │         dirtyRows.delete("15h-16h-1")
        │       }
        │
        └─► DOM value: "2000"
            AppContext.freshData: "83" (old)
            dirtyRows: Set(["15h-16h-1"])  // 🔒 TRACKED

─────────────────────────────────────────────────────────────────────

T=3s    Polling triggers
        │
        ├─► dirtyRows = ProductionSync.getDirtyRows()
        │   └─► Set(["15h-16h-1"])
        │       log("🔒 1 ligne(s) protégées")
        │
        ├─► loadProductionData()
        │   └─► Fetch from D1: {quantity_produced: 83}
        │
        ├─► mergeDataFromD1(d1Data, currentData)
        │   │
        │   ├─► if (dirtyRows.has("15h-16h-1")) {
        │   │     log("🔒 DIRTY → SKIP merge")
        │   │     return currentRow  // ✅ PRESERVE "2000"
        │   │   }
        │   │
        │   └─► AppContext.freshData = {quantity_produced: "2000"}
        │
        └─► ✅ DOM keeps "2000" (not overwritten)
            User's input is PRESERVED

─────────────────────────────────────────────────────────────────────

T=5s    Save triggers
        │
        ├─► Read DOM value: "2000" (preserved)
        │
        ├─► ✅ Save "2000" to D1
        │   log("✅ Sauvegardée")
        │
        └─► dirtyRows.delete("15h-16h-1")  // 🔒 MARK CLEAN
            log("✅ Ligne CLEAN")
            dirtyRows: Set([])

─────────────────────────────────────────────────────────────────────

T=6s    Next polling (now safe)
        │
        ├─► dirtyRows = Set([])  // Empty
        │
        ├─► loadProductionData()
        │   └─► Fetch from D1: {quantity_produced: "2000"}
        │
        ├─► mergeDataFromD1(d1Data, currentData)
        │   └─► No dirty rows → Normal merge
        │
        └─► ✅ AppContext.freshData = {quantity_produced: "2000"}
            Everything synchronized

═════════════════════════════════════════════════════════════════════
```

---

## 🔑 Composants Clés

### 1. **ProductionSync (production-sync.js)**

**Responsabilités** :
- ✅ Track des lignes avec saves en attente (`dirtyRows`)
- ✅ Marquer ligne DIRTY au démarrage du debounce
- ✅ Marquer ligne CLEAN après save réussie
- ✅ Exposer API publique (`getDirtyRows()`, `isRowDirty()`)

**API Publique** :
```javascript
class ProductionSync {
  dirtyRows: Set<string>              // Track rowId avec saves en attente
  
  isRowDirty(rowId: string): boolean  // Vérifie si ligne dirty
  getDirtyRows(): Set<string>          // Retourne copie des dirty rows
}
```

---

### 2. **Dashboard (app.js - mergeDataFromD1())**

**Responsabilités** :
- ✅ Interroger dirty state avant merge
- ✅ Skip merge pour lignes dirty (préserver AppContext)
- ✅ Merge normal pour lignes clean
- ✅ Logger protections pour debug

**Logique** :
```javascript
mergeDataFromD1(d1Data, currentData) {
  const dirtyRows = ProductionSync.getDirtyRows()
  
  return d1Data.map(d1Row => {
    if (dirtyRows.has(rowId)) {
      return currentRow  // PRESERVE local
    }
    return merge(d1Row, currentRow)  // NORMAL merge
  })
}
```

---

### 3. **Reactive Alerts (reactive-priority-alerts.js)**

**Responsabilités** :
- ✅ Polling D1 toutes les 3 secondes
- ✅ Logger nombre de dirty rows avant polling
- ✅ Awareness du dirty state (informatif)

**Logique** :
```javascript
setInterval(() => {
  const dirtyRows = ProductionSync.getDirtyRows()
  if (dirtyRows.size > 0) {
    log(`🔒 ${dirtyRows.size} lignes protégées`)
  }
  await loadProductionData()
}, 3000)
```

---

## 🎯 États du Système

### État 1 : Clean (Normal)
```
dirtyRows: Set([])
Polling: ✅ Peut merger normalement
Saves: ✅ Aucune en attente
```

### État 2 : Dirty (Protected)
```
dirtyRows: Set(["15h-16h-1", "16h-17h-1"])
Polling: 🔒 Skip merge pour ces 2 lignes
Saves: ⏳ 2 sauvegardes en attente (timers actifs)
```

### État 3 : Mixed (Partial Protection)
```
dirtyRows: Set(["15h-16h-1"])
Polling: 
  ├─ 🔒 Skip merge pour "15h-16h-1"
  └─ ✅ Merge normal pour autres lignes
Saves: ⏳ 1 sauvegarde en attente
```

---

## 🚀 Avantages de cette Architecture

### ✅ Sécurité
- **Aucune perte de données** pendant debounce window
- **Protection automatique** sans intervention utilisateur
- **Granularité ligne par ligne** (pas global)

### ✅ Performance
- **Pas de blocage** : Polling continue de fonctionner
- **Overhead minimal** : Set lookup est O(1)
- **Pas de latence** : Protection en mémoire

### ✅ Maintenabilité
- **Logs détaillés** pour debug
- **API claire** (`getDirtyRows()`)
- **Separation of Concerns** (chaque composant a son rôle)

### ✅ Scalabilité
- **Multi-utilisateur** : Chaque client a son dirty state
- **Multiple lignes** : Peut protéger N lignes simultanément
- **Extensible** : Facile d'ajouter d'autres protections

---

## 📊 Métriques de Protection

| Métrique | Valeur |
|----------|--------|
| **Debounce Window** | 5 secondes |
| **Polling Interval** | 3 secondes |
| **Protection Window** | 0-5s (pendant debounce) |
| **Dirty Check Overhead** | ~0.1ms (Set lookup) |
| **Max Dirty Rows** | Illimité (Set) |

---

## 🔍 Debug & Monitoring

### Logs à surveiller :

```javascript
// 1. Ligne devient dirty
🔒 [v9.3.62 DIRTY] Ligne 15h-16h-1 marquée DIRTY - Total: 1

// 2. Polling détecte dirty rows
🔒 [v9.3.62 DIRTY] 1 ligne(s) avec save en attente seront PRÉSERVÉES

// 3. Merge skip dirty row
🔒 [v9.3.62 DIRTY] Ligne 15h-16h-1 DIRTY → SKIP merge

// 4. Save complète → clean
✅ [v9.3.62 DIRTY] Ligne 15h-16h-1 sauvegardée → CLEAN - Total: 0
```

### Commandes debug console :

```javascript
// Voir dirty rows actuel
window.ProductionSync.getDirtyRows()

// Vérifier si ligne spécifique est dirty
window.ProductionSync.isRowDirty("15h-16h-1")

// Voir état complet
console.table({
  dirtyCount: window.ProductionSync.dirtyRows.size,
  dirtyRows: Array.from(window.ProductionSync.dirtyRows)
})
```

---

## 🎓 Conclusion

**v9.3.62 implémente une protection robuste et élégante contre la race condition.**

**Principe** : Track l'état "dirty" des lignes pour empêcher le polling de les écraser.

**Résultat** : ✅ **Zéro perte de données utilisateur** pendant la fenêtre de debounce 5 secondes.
