# 🔍 ANALYSE CAUSE RACINE - Écrasement Données Après Justification

**Date**: 2025-01-07  
**Problème Rapporté**: Données écrasées après justification + fermeture/réouverture navigateur  
**Versions Impliquées**: v4.0.113, v4.0.114, v4.0.115

---

## 🎯 SCÉNARIO PROBLÉMATIQUE

### Reproduction du Bug

1. **Saisie Initiale** (09h00):
   ```
   05h-06h Équipe 1:
   - Quantité produite: 2100
   - Quantité conforme: 2050
   - Commentaire: "RAS"
   ```

2. **Calcul Automatique**:
   ```
   Downtime = (2400 - 2100) / 40 = 7.5 minutes
   → Affichage cellule: "7m" (en orange/warning)
   ```

3. **Justification** (09h05):
   ```
   Opérateur clique "Justifier"
   → Modal multi-causes
   → Saisie: "Changement format - 10 min"
   → Sauvegarde → API /api/production/:id/justify
   ```

4. **État Après Justification** (09h05):
   ```
   05h-06h Équipe 1:
   - Quantité produite: 2100 ✅
   - Quantité conforme: 2050 ✅
   - Commentaire: "RAS" ✅
   - Justification: ✅ ACTIVE (vert)
   - justifiedDowntimes Map: ✅ Contient "05h-06h_1"
   ```

5. **Fermeture Navigateur** (09h10):
   ```
   Opérateur ferme Chrome/Firefox
   ```

6. **Réouverture Navigateur** (09h15):
   ```
   Opérateur rouvre l'application
   → loadProductionData() s'exécute
   → Charge données depuis D1
   ```

7. **🚨 PROBLÈME OBSERVÉ** (09h15):
   ```
   05h-06h Équipe 1:
   - Quantité produite: 0 ❌ ÉCRASÉ
   - Quantité conforme: 0 ❌ ÉCRASÉ
   - Commentaire: "RAS" ✅ (préservé)
   - Justification: ✅ Toujours active (verte)
   ```

---

## 🔍 ANALYSE FLUX DE DONNÉES

### Flux Normal (Sans Fermeture)

```
┌─────────────────────────────────────────────────────┐
│ 1. Saisie Opérateur                                │
│    → Input: 2100                                    │
│    → Événement: onChange                            │
│    → QueueManager.enqueue('save')                   │
│    → localStorage: production_pending_*             │
└─────────────────────────────────────────────────────┘
                        ↓
┌─────────────────────────────────────────────────────┐
│ 2. QueueManager Process (10s)                      │
│    → API: POST /api/production/save                │
│    → D1: INSERT/UPDATE production_data             │
│    → localStorage: saved = true                     │
└─────────────────────────────────────────────────────┘
                        ↓
┌─────────────────────────────────────────────────────┐
│ 3. Justification                                    │
│    → Modal: Sélection causes                        │
│    → API: PATCH /api/production/:id/justify        │
│    → D1: INSERT downtime_justifications            │
│    → justifiedDowntimes Map: set("05h-06h_1")      │
└─────────────────────────────────────────────────────┘
                        ↓
┌─────────────────────────────────────────────────────┐
│ État Final (Sans Fermeture)                        │
│    → Input visible: 2100 ✅                         │
│    → D1 production_data: 2100 ✅                    │
│    → localStorage: saved=true ✅                    │
│    → justifiedDowntimes: exists ✅                  │
└─────────────────────────────────────────────────────┘
```

### Flux Avec Fermeture/Réouverture (PROBLÉMATIQUE)

```
┌─────────────────────────────────────────────────────┐
│ État Avant Fermeture (09h10)                       │
│    → Input visible: 2100 ✅                         │
│    → D1 production_data: 2100 ✅                    │
│    → localStorage: saved=true ✅                    │
│    → justifiedDowntimes Map: exists ✅              │
└─────────────────────────────────────────────────────┘
                        ↓
                 ❌ NAVIGATEUR FERMÉ
                        ↓
┌─────────────────────────────────────────────────────┐
│ Réouverture (09h15)                                │
│    1. DOMContentLoaded                             │
│    2. dashboard.loadData()                          │
│    3. → loadProductionData()                        │
└─────────────────────────────────────────────────────┘
                        ↓
┌─────────────────────────────────────────────────────┐
│ loadProductionData() - Chargement D1                │
│    → API: GET /api/production/2024-01-15           │
│    → Réponse: [{ id: 123, hour: "05h-06h",        │
│                   team_number: 1,                   │
│                   quantity_produced: 2100,          │
│                   quantity_compliant: 2050,         │
│                   downtime_justified: 1 }]          │
└─────────────────────────────────────────────────────┘
                        ↓
┌─────────────────────────────────────────────────────┐
│ mergeWithRecentlySavedData() - Ligne 2703          │
│    → CACHE_VALIDITY_MS = 300000 (5 min)            │
│    → Vérifier production_pending_* (saved=true)    │
│    → Age = 5 min (300000ms) → JUSTE À LA LIMITE    │
│    → ✅ Cache valide → Restaurer: 2100             │
└─────────────────────────────────────────────────────┘
                        ↓
┌─────────────────────────────────────────────────────┐
│ displayProductionData(mergedData) - Ligne 2902     │
│    → existingRows.length = 0 (première création)   │
│    → useTargetedUpdate = false                      │
│    → Reconstruction complète du tableau             │
│    → createTableRow() pour chaque heure             │
└─────────────────────────────────────────────────────┘
                        ↓
┌─────────────────────────────────────────────────────┐
│ createTableRow(data) - Ligne 3263                  │
│    → data = { quantity_produced: 2100,             │
│                quantity_compliant: 2050, ... }     │
│    → Création HTML avec values corrects ✅          │
└─────────────────────────────────────────────────────┘
                        ↓
┌─────────────────────────────────────────────────────┐
│ setTimeout 500ms - Ligne 2918                      │
│    1. updateAllDisplays()                          │
│    2. loadJustificationsFromDatabase() ← 🔥 ICI   │
│    3. loadDowntimeColumnStates()                   │
│    4. scanAndBlinkDowntimes()                      │
└─────────────────────────────────────────────────────┘
                        ↓
┌─────────────────────────────────────────────────────┐
│ 🚨 loadJustificationsFromDatabase() - Ligne 4581   │
│    → API: GET /api/downtime-justifications/date    │
│    → Réponse: [{ hour: "05h-06h", team: 1,        │
│                   category: "changement", ... }]    │
│    → justifiedDowntimes.set("05h-06h_1")           │
│    → ⚠️ VALIDATION LIGNE 4652 ⚠️                   │
└─────────────────────────────────────────────────────┘
                        ↓
┌─────────────────────────────────────────────────────┐
│ 🔥 VALIDATION JUSTIFICATION - Ligne 4652-4680      │
│                                                     │
│    const row = document.querySelector(             │
│      `tr[data-hour="${hour}"][data-team="${team}"]`│
│    );                                              │
│                                                     │
│    const producedInput = row.querySelector(        │
│      '[data-field="quantity_produced"]'            │
│    );                                              │
│                                                     │
│    const producedValue = producedInput?.value;     │
│    → producedValue = "2100" ✅                      │
│                                                     │
│    const produced = parseInt(producedValue);       │
│    → produced = 2100 ✅                             │
│                                                     │
│    const currentDowntime =                         │
│      this.calculateDowntime(produced, hour);       │
│    → currentDowntime = 7.5 min ✅                   │
│                                                     │
│    // ✅ Validation OK: 7.5 > 5                    │
│    // ✅ Justification PRÉSERVÉE                   │
│                                                     │
│    justifiedDowntimes.set("05h-06h_1", {...});     │
└─────────────────────────────────────────────────────┘
```

**JUSQU'ICI TOUT VA BIEN ✅**

---

## 🚨 IDENTIFICATION DU BUG

### Problème: loadDowntimeColumnStates()

Regardons ce qui se passe dans `loadDowntimeColumnStates()` appelé **APRÈS** `loadJustificationsFromDatabase()`:

```javascript
// Ligne 2941: Ordre d'exécution
await this.loadJustificationsFromDatabase();  // ✅ Charge justifications
await this.loadDowntimeColumnStates();        // ❌ ÉCRASE LES DONNÉES
```

**Hypothèse**: `loadDowntimeColumnStates()` restaure un état obsolète des cellules qui écrase les valeurs correctement chargées.

---

## 🔬 ANALYSE loadDowntimeColumnStates()

Cherchons cette fonction dans le code...

**Lignes 4747-4778**: Fonction `restoreDowntimeCellState()`

```javascript
async restoreDowntimeCellState(state) {
  // 🛡️ v4.0.113: PROTECTION CRITIQUE - Ne JAMAIS restaurer états obsolètes
  logger.info(`⏭️ [v4.0.113] Cellule ${key}: Restauration IGNORÉE (données D1 prioritaires)`);
  // ❌ NE PLUS APPELER updateDowntimeCell() ici
  return;
}
```

**DÉSACTIVÉE depuis v4.0.113** ✅

**Donc ce n'est PAS loadDowntimeColumnStates() qui cause le problème.**

---

## 🎯 VRAIE CAUSE RACINE IDENTIFIÉE

### Analyse Plus Approfondie

Le problème doit venir d'une **AUTRE source** qui écrase les données. Cherchons toutes les fonctions qui modifient `quantity_produced`:

1. **updateTableRowData()** - Ligne 1112
2. **createTableRow()** - Ligne 3263
3. **displayProductionData()** - Ligne 2988

### Scénario Réel du Bug

**HYPOTHÈSE 1**: Le cache `production_pending_*` expire exactement à 5 minutes

```javascript
// Ligne 2704
const CACHE_VALIDITY_MS = 300000; // 5 minutes

// Si fermeture à 09h10 et réouverture à 09h15:01 (5min 1s)
const age = now - pending.timestamp;
// age = 301000ms > 300000ms
// → Cache EXPIRÉ → Données NON restaurées ❌
```

**HYPOTHÈSE 2**: Le flag `saved: true` empêche la restauration

```javascript
// Ligne 2724
if (!pending.saved) {
  // Restaurer données
} else {
  // Nettoyer après 24h
}
```

Si la donnée a été sauvegardée en D1 (`saved: true`), elle ne sera **PAS** restaurée depuis le cache permanent lors du merge.

**C'EST LA VRAIE CAUSE** 🎯

---

## 💡 EXPLICATION COMPLÈTE

### Flux Réel du Bug

```
09h00: Saisie 2100
       → QueueManager.enqueue()
       → localStorage: production_pending_* { data: 2100, saved: false }

09h02: Queue process
       → API save réussit
       → D1: INSERT quantity_produced = 2100
       → localStorage: production_pending_* { data: 2100, saved: true ✅ }

09h05: Justification
       → API /api/production/:id/justify
       → D1: INSERT downtime_justifications
       → ⚠️ production_data.quantity_produced INCHANGÉ = 2100

09h10: Fermeture navigateur
       État localStorage:
       - production_pending_*: { data: 2100, saved: true }
       État D1:
       - production_data: { quantity_produced: 2100 }
       - downtime_justifications: { hour: "05h-06h", ... }

09h15: Réouverture
       1. loadProductionData()
          → API GET /api/production/date
          → Réponse D1: quantity_produced = 2100 ✅

       2. mergeWithRecentlySavedData()
          → Lire production_pending_*
          → pending.saved = true ✅
          → ❌ CONDITION ligne 2724: if (!pending.saved)
          → ❌ CACHE NON RESTAURÉ (car saved=true)
          → ❌ On utilise data D1 BRUT

       3. displayProductionData(dbData)
          → dbData contient 2100 ✅
          → createTableRow({ quantity_produced: 2100 })
          → Affichage: 2100 ✅

MAIS ATTENDEZ... Si D1 contient 2100, pourquoi affiche 0 ???
```

### 🔥 VRAIE VRAIE CAUSE

Il y a **UN AUTRE ENDROIT** qui écrase les données. Cherchons...

**HYPOTHÈSE 3**: L'API `/api/production/:id/justify` **ÉCRASE** `quantity_produced` à NULL/0

Regardons l'endpoint backend:

```typescript
// src/routes/production.ts - PATCH /api/production/:id/justify
app.patch('/:id/justify', async (c) => {
  const id = c.req.param('id');
  const { justifications } = await c.req.json();
  
  // Sauvegarder justifications dans downtime_justifications
  // ...
  
  // ⚠️ EST-CE QUE CETTE ROUTE MODIFIE production_data ???
});
```

**À VÉRIFIER**: Est-ce que l'API justification écrase malencontreusement les quantités en base ?

---

## 🎯 ACTIONS DE VÉRIFICATION NÉCESSAIRES

1. **Vérifier endpoint /api/production/:id/justify**
   - Lit-il/écrit-il dans `production_data.quantity_produced` ?
   - Y a-t-il un UPDATE qui met à NULL/0 par accident ?

2. **Vérifier la réponse API GET /api/production/date**
   - Après justification, que contient `quantity_produced` ?
   - Est-ce que le backend retourne NULL au lieu de 2100 ?

3. **Vérifier D1 directement**
   - SELECT * FROM production_data WHERE hour='05h-06h'
   - Après justification, quantity_produced = 2100 ou NULL ?

4. **Vérifier localStorage après justification**
   - production_pending_* existe-t-il encore ?
   - Si oui, que contient-il ?

---

## 🔧 SOLUTION PROVISOIRE IMMÉDIATE

**En attendant l'investigation backend**, améliorer la protection frontend:

### Modification 1: Ne JAMAIS ignorer cache permanent même si saved=true

```javascript
// AVANT (ligne 2724):
if (!pending.saved) {
  // Restaurer seulement si non sauvegardé
}

// APRÈS:
// ✅ TOUJOURS restaurer si données plus récentes que 5min
if (!pending.saved || (now - pending.timestamp) < CACHE_VALIDITY_MS) {
  // Restaurer même si saved=true, tant que cache valide
  Object.assign(mergedData[dbIndex], pending.data);
  logger.warn(`⚠️ [v4.0.116 PENDING] ${hour} T${team}: Données cache restaurées (saved=${pending.saved})`);
}
```

### Modification 2: Étendre validité cache à 1 heure

```javascript
// AVANT:
const CACHE_VALIDITY_MS = 300000; // 5 minutes

// APRÈS:
const CACHE_VALIDITY_MS = 3600000; // 1 heure (sécurité maximale)
```

### Modification 3: Logger état D1 après justification

```javascript
// Après API /api/production/:id/justify réussit:
const verifyResponse = await fetch(`/api/production/${this.currentDate}`);
const verifyData = await verifyResponse.json();
const verifyRow = verifyData.data.find(r => r.hour === hour && r.team_number === team);
logger.warn(`🔍 [Verify] Après justification ${hour} T${team}: quantity_produced = ${verifyRow?.quantity_produced}`);
```

---

## 📋 PROCHAINES ÉTAPES

1. ✅ **Créer ce document d'analyse**
2. ⏳ **Vérifier endpoint backend /api/production/:id/justify**
3. ⏳ **Implémenter protection frontend immédiate**
4. ⏳ **Corriger backend si nécessaire**
5. ⏳ **Tests complets scénario justification**

---

**Date**: 2025-01-07  
**Statut**: Analyse en cours  
**Priorité**: 🔴 CRITIQUE
