# 🔍 ANALYSE DES CAUSES RACINES: Écrasement des Données après Réouverture Navigateur

**Date**: 2025-11-07  
**Version**: v4.0.113  
**Problème**: Les données saisies par l'opérateur sont écrasées par des données obsolètes après réouverture du navigateur

---

## ⚠️ SYMPTÔMES OBSERVÉS

1. **Scénario de reproduction**:
   - Opérateur saisit données de production (quantités, commentaires)
   - Ferme le navigateur
   - Rouvre le navigateur
   - Les données affichées sont anciennes/obsolètes

2. **Éléments impactés**:
   - Quantités produites/conformes
   - Commentaires opérateurs
   - Justifications d'arrêts
   - États des cellules d'arrêt

---

## 🧬 ARCHITECTURE ACTUELLE: Flux de Données

### 1. Sources de Données (Ordre de priorité attendu)

```
┌─────────────────────────────────────────────────────────┐
│  PRIORITÉ 1: Input Utilisateur Actif                    │
│  - Champs avec focus                                     │
│  - Classes .modified, .sync-pending                      │
│  - ⚠️ PROBLÈME: Ne fonctionne QUE pendant la session    │
└─────────────────────────────────────────────────────────┘
                          ↓
┌─────────────────────────────────────────────────────────┐
│  PRIORITÉ 2: Cache localStorage (< 30s)                 │
│  - Clé: production_cache_{date}_{hour}_{team}           │
│  - Expiration: 30 secondes                              │
│  - ⚠️ PROBLÈME: Invalide après fermeture navigateur    │
└─────────────────────────────────────────────────────────┘
                          ↓
┌─────────────────────────────────────────────────────────┐
│  PRIORITÉ 3: Base de données D1                         │
│  - Table: production_data                                │
│  - Eventual consistency: 5-30s de lag possible          │
│  - ⚠️ PROBLÈME: Peut contenir données obsolètes         │
└─────────────────────────────────────────────────────────┘
                          ↓
┌─────────────────────────────────────────────────────────┐
│  PRIORITÉ 4: États de cellules (downtime_state)         │
│  - Restauration visuelle des arrêts                      │
│  - ⚠️ PROBLÈME CRITIQUE: Peut écraser données fraîches │
└─────────────────────────────────────────────────────────┘
```

### 2. Flux de Chargement (`loadProductionData()`)

```javascript
async loadProductionData() {
  // ÉTAPE 1: Fetch depuis D1 ✅
  const result = await d1Fetch(`/api/production/${this.currentDate}?team=${this.currentTeam}`);
  
  // ÉTAPE 2: Merge avec cache récent (< 30s) ✅
  let mergedData = this.mergeWithRecentlySavedData(result.data);
  
  // ÉTAPE 3: Déduplication ✅
  mergedData = this.deduplicateProductionData(mergedData);
  
  // ÉTAPE 4: Affichage des données ✅
  this.displayProductionData(mergedData);
  
  // ÉTAPE 5: Après 500ms - RESTAURATION ÉTATS ⚠️ PROBLÈME ICI
  setTimeout(async () => {
    // 5A. Charger justifications depuis downtime_justifications
    await this.loadJustificationsFromDatabase();
    
    // 5B. ❌ CAUSE RACINE #1: Restaurer états cellules d'arrêt
    // Cette fonction peut ÉCRASER les données fraîches de D1
    await this.loadDowntimeColumnStates();
    
    // 5C. Restaurer icônes cerveaux IA
    this.restoreAllAIBrainIcons();
    
    // 5D. Scanner arrêts non justifiés
    this.scanAndBlinkDowntimes();
    
    // 5E. Mise à jour dashboard
    this.updateAllDashboardTools();
  }, 500);
}
```

---

## 🐛 CAUSE RACINE #1: `loadDowntimeColumnStates()` Écrase les Données

### Fonction Problématique (lignes 4718-4745)

```javascript
async loadDowntimeColumnStates() {
  // Récupère TOUS les états de cellules depuis downtime_state
  const result = await apiClient.get(`/api/downtime-state/${this.currentDate}`);
  const states = result.states || [];
  
  // ❌ PROBLÈME: Restaure l'état visuel SANS vérifier si plus récent que données D1
  for (const state of states) {
    await this.restoreDowntimeCellState(state);
  }
}
```

### Fonction `restoreDowntimeCellState()` (lignes 4748-4778)

```javascript
async restoreDowntimeCellState(state) {
  const hour = state.hour;
  const team = state.team_number;
  
  // ℹ️ v2.6.34: NE charge PLUS les justifications ici (corrigé)
  // Justifications viennent uniquement de loadJustificationsFromDatabase()
  
  // ❌ PROBLÈME CRITIQUE: Appelle updateDowntimeCell() qui RECALCULE tout
  this.updateDowntimeCell(hour, team);
}
```

### Impact de `updateDowntimeCell()` (lignes 3998-4097)

```javascript
updateDowntimeCell(hour, team) {
  // 1. Trouve la ligne dans le tableau
  const row = /* ... */;
  
  // 2. Récupère la quantité produite ACTUELLE de l'input
  const quantityProducedInput = row.querySelector('[data-field="quantity_produced"]');
  const quantityProduced = quantityProducedInput?.value;
  
  // 3. ✅ BON: Recalcule l'arrêt depuis l'input (pas d'écrasement)
  const downtime = this.calculateDowntime(quantityProduced, hour);
  
  // 4. ✅ BON: Re-render la cellule avec l'état actuel
  const newHTML = this.getSmartDowntimeDisplay(downtime, comment, isBreakTime, hour, team, quantityProduced, isJustified);
  downtimeCell.innerHTML = newHTML;
}
```

**ANALYSE**: `updateDowntimeCell()` ne semble PAS écraser directement les inputs, mais il y a un risque si:
- Les données D1 ne sont pas à jour
- Le timing d'affichage est incorrect
- Une autre fonction modifie les inputs

---

## 🐛 CAUSE RACINE #2: `mergeWithRecentlySavedData()` Ne Capture Pas Après Fermeture

### Fonction Problématique (lignes 2695-2800)

```javascript
mergeWithRecentlySavedData(dbData) {
  // 1. Capture UNIQUEMENT les inputs avec focus ou classes spéciales
  const currentInputValues = new Map();
  document.querySelectorAll('tr[data-hour][data-team]').forEach(row => {
    const isFocused = document.activeElement === producedInput || ...;
    const hasModifiedClass = row.classList.contains('modified') || ...;
    
    // ❌ PROBLÈME: Après fermeture navigateur, aucun élément n'a focus
    // ❌ PROBLÈME: Classes .modified/.sync-pending ne persistent pas après reload
    if (isFocused || hasModifiedClass) {
      currentInputValues.set(key, { /* user values */ });
    }
  });
  
  // 2. Merge avec localStorage cache (< 30s)
  // ❌ PROBLÈME: Cache expiré après fermeture navigateur (> 30s)
  for (let i = 0; i < localStorage.length; i++) {
    const cache = JSON.parse(localStorage.getItem(key));
    if ((now - cache.timestamp) < 30000) {
      Object.assign(mergedData[dbIndex], cache);
    }
  }
}
```

**ANALYSE**: Cette fonction est conçue pour les cas suivants:
- ✅ Rafraîchissement manuel (F5)
- ✅ Changement d'équipe avec inputs actifs
- ❌ Fermeture/réouverture navigateur (> 30s)

---

## 🐛 CAUSE RACINE #3: D1 Peut Avoir des Données Obsolètes

### Problème de Cohérence Éventuelle

```javascript
// Sauvegarde via QueueManager
enqueueEmergencySave(row) {
  window.queueManager.enqueueSafe({
    type: 'save',
    data: { produced, compliant, comment }
  });
}

// ⚠️ Flux de sauvegarde:
// 1. Input onChange → enqueue() → localStorage (1-2ms) ✅
// 2. setInterval(10s) → processQueue() → API POST → D1 (asynch) ⏳
// 3. D1 réplication: 5-30s de lag possible ⚠️
// 4. Fermeture navigateur AVANT réplication complète → DONNÉES PERDUES ❌
```

### Scénario de Perte de Données

```
T+0s:   Opérateur saisit "120" → enqueue()
T+0.01s: localStorage mis à jour ✅
T+5s:   Opérateur ferme navigateur ❌
T+10s:  processQueue() NE S'EXÉCUTE PAS (navigateur fermé)
        → Données jamais envoyées à D1
T+60s:  Réouverture navigateur
        → loadProductionData() charge depuis D1
        → D1 a toujours l'ancienne valeur "100"
        → localStorage cache expiré (> 30s)
        → Données "120" PERDUES ❌
```

---

## 🐛 CAUSE RACINE #4: Justifications Obsolètes

### Problème Similaire aux Données de Production

```javascript
// 1. Justifications chargées APRÈS displayProductionData (500ms delay)
setTimeout(async () => {
  await this.loadJustificationsFromDatabase();
  await this.loadDowntimeColumnStates(); // ⚠️ Peut restaurer états obsolètes
}, 500);

// 2. updateJustifiedDowntimes() avec protection v4.0.112
updateJustifiedDowntimes(justifiedDowntimesArray) {
  // 🔥 v4.0.112: Protection contre écrasement par KV vide
  if (justifiedDowntimesArray.length === 0 && this.justifiedDowntimes.size > 0) {
    logger.warn('⚠️ KV-sync veut vider justifications - IGNORÉ');
    return;
  }
  
  // ⚠️ PROBLÈME: Protection uniquement contre KV-sync
  // Pas de protection si D1 retourne justifications obsolètes
}
```

---

## 🔧 SOLUTIONS PROPOSÉES

### Solution 1: Persistance Longue Durée (Recommandé)

**Créer un cache localStorage PERMANENT pour les données non sauvegardées**:

```javascript
// Nouvelle clé: production_pending_{date}_{hour}_{team}
// Expiration: JAMAIS (jusqu'à confirmation de sauvegarde D1)

enqueue(operation) {
  // 1. Sauvegarder dans localStorage PERMANENT
  localStorage.setItem(`production_pending_${key}`, JSON.stringify({
    data: operation.data,
    timestamp: Date.now(),
    saved: false
  }));
}

// 2. Marquer comme sauvegardé UNIQUEMENT après succès D1
processQueue() {
  const response = await apiClient.post('/api/production', payload);
  if (response.success) {
    localStorage.setItem(`production_pending_${key}`, JSON.stringify({
      ...cached,
      saved: true,
      savedAt: Date.now()
    }));
  }
}

// 3. Merge prioritaire dans loadProductionData()
mergeWithRecentlySavedData(dbData) {
  // PRIORITÉ 1: Cache permanent non sauvegardé
  const pending = localStorage.getItem(`production_pending_${key}`);
  if (pending && !pending.saved) {
    Object.assign(mergedData[dbIndex], pending.data);
  }
}
```

### Solution 2: Protection `loadDowntimeColumnStates()` (Rapide)

**Empêcher restauration si données plus récentes existent**:

```javascript
async restoreDowntimeCellState(state) {
  // ❌ DÉSACTIVER complètement cette fonction
  // Les justifications viennent déjà de loadJustificationsFromDatabase()
  // La restauration visuelle est gérée par updateDowntimeCell() depuis displayProductionData()
  
  logger.info(`⏭️ [v4.0.113] restoreDowntimeCellState() DÉSACTIVÉE - Données D1 prioritaires`);
  return;
}
```

### Solution 3: Vérification Timestamp (Moyen Terme)

**Ajouter timestamp à chaque donnée pour déterminer la plus récente**:

```javascript
// Dans production_data table
ALTER TABLE production_data ADD COLUMN last_updated_at INTEGER;

// Comparaison lors du merge
if (cachedData.timestamp > dbData.last_updated_at) {
  // Cache plus récent → priorité au cache
  mergedData = cachedData;
} else {
  // DB plus récente → priorité à la DB
  mergedData = dbData;
}
```

### Solution 4: Beacon API pour Sauvegarde Immédiate (Sécurité Max)

**Envoyer requête même lors de la fermeture navigateur**:

```javascript
window.addEventListener('beforeunload', (event) => {
  // 1. Récupérer toutes les données pending
  const pendingData = Array.from(queueManager.getQueue());
  
  // 2. Envoyer via Beacon API (garanti même si navigateur ferme)
  if (pendingData.length > 0) {
    const blob = new Blob([JSON.stringify(pendingData)], { type: 'application/json' });
    navigator.sendBeacon('/api/production/batch', blob);
  }
});
```

---

## 📊 PRIORITÉ DES SOLUTIONS

| Solution | Impact | Complexité | Temps | Recommandation |
|----------|--------|------------|-------|----------------|
| **Solution 2** | ⭐⭐⭐ | 🟢 Faible | 10min | ✅ **IMPLÉMENTER EN PREMIER** |
| **Solution 1** | ⭐⭐⭐⭐⭐ | 🟡 Moyenne | 1h | ✅ **IMPLÉMENTER ENSUITE** |
| **Solution 4** | ⭐⭐⭐⭐ | 🟡 Moyenne | 30min | ✅ **AJOUTER POUR SÉCURITÉ** |
| **Solution 3** | ⭐⭐⭐ | 🔴 Élevée | 2h | ⏸️ **OPTIONNEL** |

---

## 🎯 PLAN D'ACTION IMMÉDIAT

### Phase 1: Correction Rapide (v4.0.113)

1. **Désactiver `restoreDowntimeCellState()`** (Solution 2)
   - Ajouter flag de désactivation
   - Logger l'information
   - Tester impact

2. **Augmenter validité cache à 5min** (Solution 1 - partiel)
   - `CACHE_VALIDITY_MS = 300000` (au lieu de 30000)
   - Permet survie à fermeture/réouverture rapide

### Phase 2: Persistance Longue Durée (v4.0.114)

3. **Implémenter cache permanent** (Solution 1)
   - Nouvelle clé `production_pending_*`
   - Marquage `saved: true` après succès API
   - Nettoyage après 24h

4. **Beacon API pour fermeture navigateur** (Solution 4)
   - `beforeunload` event listener
   - `navigator.sendBeacon()` pour batch save

### Phase 3: Test & Validation

5. **Scénario de test**:
   - Saisir données
   - Attendre 2s (queue pas encore traitée)
   - Fermer navigateur
   - Rouvrir après 1 minute
   - Vérifier données présentes ✅

---

## 📝 CHANGELOG

- **v4.0.112**: Protection KV-sync vide (ne pas vider justifications D1)
- **v4.0.113**: ⏳ EN COURS - Désactivation `restoreDowntimeCellState()` + cache 5min
- **v4.0.114**: ⏳ À VENIR - Cache permanent + Beacon API

---

**Document généré le**: 2025-11-07  
**Analysé par**: Claude (Anthropic)  
**Version webapp**: v4.0.113 (en développement)
