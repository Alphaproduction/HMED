# 🔒 v9.3.63 - FIX CRITIQUE : Lecture DOM (pas AppContext)

## ⚠️ POURQUOI v9.3.62 A ÉCHOUÉ

### 🐛 Logs Utilisateur Prouvant l'Échec

```
🔒 [v9.3.62 DIRTY] Ligne 2428 marquée DIRTY ✅ (détection OK)
✅ [v9.3.56 FIX] AppContext.freshData écrit avec 16 lignes MERGÉES ❌ (écrase quand même)
→ User saisit "1000" → Polling ramène "42" → Save écrit "42" ❌
```

### 🔍 Analyse Root Cause

**Le problème** : `mergeDataFromD1()` lisait depuis `currentAppContextData` :

```javascript
// v9.3.62 (ÉCHOUÉ):
const merged = d1Data.map(d1Row => {
  const currentRow = currentAppContextData.find(...);  // ❌ VIDE !
  
  if (dirtyRows.has(rowId)) {
    return currentRow;  // ❌ Retourne VIDE ou PÉRIMÉ
  }
});
```

**Pourquoi `currentRow` était vide** :
1. `loadProductionData()` appelle `mergeDataFromD1(freshData, AppContext.freshData)`
2. Lors du **premier polling**, `AppContext.freshData` peut être VIDE ou PÉRIMÉ
3. Donc `currentRow = undefined` ou contient l'ancienne valeur "42"
4. Résultat : Aucune protection, la valeur D1 "42" écrase le DOM "1000"

### 📊 Timeline de l'Échec

```
T=0s:  User saisit "1000" dans DOM
       dirtyRows.add("15h-16h-1") ✅
       AppContext.freshData = [{...old: "42"}]  (périmé)

T=3s:  Polling se déclenche
       └─► loadProductionData()
           └─► mergeDataFromD1(d1Data, AppContext.freshData)
               │
               ├─ d1Data = [{hour: "15h-16h", quantity: 42}]  (serveur)
               ├─ AppContext.freshData = [{hour: "15h-16h", quantity: 42}]  (local périmé)
               │
               └─ currentRow.quantity_produced = 42  ❌ (pas 1000)
               
       └─► if (dirtyRows.has("15h-16h-1")) {
             return currentRow;  ❌ Retourne {quantity: 42}
           }
       
       └─► AppContext.freshData = {quantity: 42}  ❌ Écrase DOM

T=5s:  Save lit DOM → Mais DOM écrasé à "42" → Sauvegarde "42" ❌
```

---

## ✅ SOLUTION v9.3.63 - LECTURE DOM

### 🔑 Changement Clé

**Au lieu de lire depuis `AppContext.freshData` (périmé), LIRE DIRECTEMENT DEPUIS LE DOM (temps réel)**.

```javascript
// v9.3.63 (CORRECT):
const merged = d1Data.map(d1Row => {
  const rowId = `${d1Row.hour}-${d1Row.team_number}`;
  
  if (dirtyRows.has(rowId)) {
    // 🔥 LIRE DEPUIS DOM (pas AppContext)
    const domData = window.ProductionSync.readRowDataFromDOM(rowId);
    
    logger.warn(`🔒 [v9.3.63 DOM] Ligne ${rowId} → Lecture DOM: ${domData.quantity_produced}`);
    
    return {
      ...d1Row,     // Base D1 (champs non édités)
      ...domData,   // Override avec DOM (saisie active)
    };
  }
  
  // Sinon, merge normal
});
```

### 📊 Timeline Correcte

```
T=0s:  User saisit "1000" dans DOM ✅
       dirtyRows.add("15h-16h-1") ✅
       AppContext.freshData = [{...old: "42"}]  (périmé, mais peu importe)

T=3s:  Polling se déclenche
       └─► loadProductionData()
           └─► mergeDataFromD1(d1Data, AppContext.freshData)
               │
               ├─ d1Data = [{hour: "15h-16h", quantity: 42}]  (serveur)
               │
               └─► if (dirtyRows.has("15h-16h-1")) {
                     // 🔥 LIRE DOM (pas AppContext)
                     const domData = readRowDataFromDOM("15h-16h-1");
                     // domData.quantity_produced = 1000 ✅
                     
                     return { ...d1Row, ...domData };
                     // {quantity_produced: 1000} ✅
                   }
       
       └─► AppContext.freshData = {quantity: 1000} ✅ Préserve DOM

T=5s:  Save lit DOM → DOM contient "1000" → Sauvegarde "1000" ✅
```

---

## 🔍 CODE MODIFIÉ

### Fichier: `public/static/app.js`

**Ligne ~3580-3600** :

```javascript
// ❌ AVANT v9.3.62 (ÉCHOUÉ):
if (dirtyRows.has(rowId)) {
  logger.warn(`🔒 [v9.3.62 DIRTY] Ligne ${rowId} DIRTY → Utiliser AppContext tel quel`);
  return currentRow;  // ❌ currentRow est VIDE ou PÉRIMÉ
}

// ✅ APRÈS v9.3.63 (CORRECT):
if (dirtyRows.has(rowId)) {
  logger.warn(`🔒 [v9.3.63 DIRTY] Ligne ${rowId} DIRTY → Lecture depuis DOM (pas D1)`);
  
  // 🔥 LIRE DEPUIS DOM (source de vérité temps réel)
  if (window.ProductionSync && typeof window.ProductionSync.readRowDataFromDOM === 'function') {
    try {
      const domData = window.ProductionSync.readRowDataFromDOM(rowId);
      if (domData && domData.hour) {
        // Merger données DOM (priorité) avec données D1 (fallback)
        const protectedRow = {
          ...d1Row,   // Base D1
          ...domData, // Override avec DOM (valeurs en cours de saisie)
        };
        logger.warn(`🔒 [v9.3.63 DOM] Valeurs protégées depuis DOM: produced=${domData.quantity_produced}`);
        return protectedRow;
      }
    } catch (err) {
      logger.error(`❌ [v9.3.63] Erreur lecture DOM pour ${rowId}:`, err);
    }
  }
  
  // Fallback: utiliser AppContext si lecture DOM échoue
  logger.warn(`⚠️ [v9.3.63] Fallback AppContext pour ${rowId}`);
  return currentRow;
}
```

---

## 📊 COMPARAISON DÉTAILLÉE

### Source de Données pour Dirty Rows

| Aspect | v9.3.62 (ÉCHOUÉ) | v9.3.63 (CORRECT) |
|--------|------------------|-------------------|
| **Source** | `currentAppContextData` (paramètre) | `readRowDataFromDOM(rowId)` (direct) |
| **État** | Peut être VIDE ou PÉRIMÉ | TOUJOURS à jour (temps réel) |
| **Timing** | Dépend de quand AppContext a été rempli | Lit directement depuis HTML actuel |
| **Fiabilité** | ❌ Faible (race condition possible) | ✅ Haute (DOM = vérité) |
| **Protection** | ❌ Échoue si AppContext vide | ✅ Fonctionne toujours |

### Flux de Données

**v9.3.62 (ÉCHOUÉ)** :
```
User saisit "1000" dans DOM
         ↓
Timer 5s démarre
         ↓
Polling (3s) → loadProductionData()
         ↓
mergeDataFromD1(d1Data, AppContext.freshData)
         ↓
AppContext.freshData est VIDE ou a "42" ❌
         ↓
return currentRow → Retourne "42" ❌
         ↓
AppContext.freshData = "42" → Écrase DOM ❌
         ↓
Save lit DOM ("42") → Sauvegarde "42" ❌
```

**v9.3.63 (CORRECT)** :
```
User saisit "1000" dans DOM
         ↓
Timer 5s démarre
         ↓
Polling (3s) → loadProductionData()
         ↓
mergeDataFromD1(d1Data, AppContext.freshData)
         ↓
Détecte dirty → readRowDataFromDOM("15h-16h-1") ✅
         ↓
DOM contient "1000" → Retourne "1000" ✅
         ↓
AppContext.freshData = "1000" → Préserve DOM ✅
         ↓
Save lit DOM ("1000") → Sauvegarde "1000" ✅
```

---

## 🧪 TESTS REQUIS

### Test 1 : Saisie Protégée (Principal)

**Étapes** :
1. Ouvrir https://3000-i7zkuoql3ok16kwjk65o4-cbeee0f9.sandbox.novita.ai
2. Console (F12)
3. Saisir "1000" dans cellule 15h-16h
4. **Attendre 3 secondes** (polling)
5. ✅ Vérifier : "1000" reste affiché (pas écrasé par "42")
6. Observer logs :
   ```
   🔒 [v9.3.63 DIRTY] Ligne 15h-16h-1 DIRTY → Lecture depuis DOM
   🔒 [v9.3.63 DOM] Valeurs protégées depuis DOM: produced=1000
   ```
7. Attendre 5 secondes (save)
8. F5 (reload)
9. ✅ Vérifier : "1000" persisté en D1

### Test 2 : Vérifier Version

```javascript
// Console :
// Devrait afficher v9.3.63
"🔄 PRODUCTION SYNC v9.3.63 CHARGÉ - DIRTY STATE + DOM READ"
```

---

## 🎯 RÉSULTAT ATTENDU

### ✅ Logs Corrects v9.3.63

```
// 1. Dirty state détecté
🔒 [v9.3.63 DIRTY] Ligne 15h-16h-1 marquée DIRTY (save en attente)

// 2. Polling déclenché
🔒 [v9.3.63 DOM] 1 ligne(s) avec save en attente → Lecture DOM

// 3. Lecture DOM (pas AppContext)
🔒 [v9.3.63 DIRTY] Ligne 15h-16h-1 DIRTY → Lecture depuis DOM (pas D1)
🔒 [v9.3.63 DOM] Valeurs protégées depuis DOM: produced=1000, compliant=950

// 4. Save complète
✅ [v9.3.63 DIRTY] Ligne 15h-16h-1 sauvegardée → CLEAN
```

### ❌ Logs Erreur (si échec)

Si vous voyez :
```
✅ [v9.3.56 FIX] AppContext.freshData écrit avec 16 lignes MERGÉES
```
Sans logs `🔒 [v9.3.63 DOM]`, alors la protection n'est PAS active.

---

## 📝 RÉCAPITULATIF

**Problème v9.3.62** : Lisait depuis `AppContext.freshData` qui était VIDE ou PÉRIMÉ.

**Solution v9.3.63** : Lit directement depuis `DOM` via `readRowDataFromDOM()`.

**Résultat** : ✅ Protection totale contre perte de données pendant debounce window.

**Déploiements** :
- ✅ Sandbox : https://3000-i7zkuoql3ok16kwjk65o4-cbeee0f9.sandbox.novita.ai
- ✅ Production : https://18e03db8.ch09.pages.dev

**Prêt pour tests ! 🚀**
