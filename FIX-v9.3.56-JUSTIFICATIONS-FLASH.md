# FIX v9.3.56 - Correction Justifications qui Clignotent

## 🐛 Problème Identifié

Les arrêts justifiés apparaissaient en VERT dans les Alertes Prioritaires, puis disparaissaient (redevenaient ROUGES) après 2 secondes.

### Symptômes Observés
- ✅ Ajout justification → Alerte passe au VERT immédiatement
- ⏱️ Après 2 secondes → Alerte redevient ROUGE
- 🔄 F5 (refresh) → Alerte redevient VERTE (justification existe dans D1)

## 🔍 Cause Racine

**Séquence du Bug**:

1. **T+0s**: Utilisateur ajoute une justification
   - `app.js` ligne 5978 met à jour `rowToUpdate.justifications = [...]`
   - `rowToUpdate.is_justified = 1`
   - Événement `appcontext-updated` déclenché
   - ✅ Alerte devient VERTE

2. **T+2s**: Timer dans `production-sync.js` expire
   - Appel `dashboard.loadProductionData()`
   - Reload COMPLET depuis Cloudflare D1

3. **Problème**: `loadProductionData()` → `mergeDataFromD1()`
   - ✅ Préserve `quantity_produced`
   - ✅ Préserve `quantity_compliant`
   - ✅ Préserve `operator_comment`
   - ❌ **NE préserve PAS `justifications`** ← BUG!

4. **Résultat**: `AppContext.freshData` écrasé sans justifications
   - ❌ Alerte redevient ROUGE

## ✅ Correction Appliquée

### Fichier: `/home/user/webapp/public/static/app.js`

#### 1. Préservation des Justifications dans Merge (lignes 3572-3593)

**AVANT v9.3.56**:
```javascript
const mergedRow = {
  ...d1Row,
  quantity_produced: ...,
  quantity_compliant: ...,
};
// ❌ Justifications IGNORÉES
```

**APRÈS v9.3.56**:
```javascript
const mergedRow = {
  ...d1Row,
  quantity_produced: ...,
  quantity_compliant: ...,
};

// 🔥 v9.3.56: CRITIQUE - PRÉSERVER JUSTIFICATIONS de AppContext
if (currentRow.justifications && Array.isArray(currentRow.justifications) && currentRow.justifications.length > 0) {
  mergedRow.justifications = currentRow.justifications;
  mergedRow.is_justified = 1;
  mergedRow.hasJustification = true;
  mergedRow.downtime_justified = 1;
  logger.warn(`🔒 [v9.3.56] JUSTIFICATIONS PRÉSERVÉES`);
}
```

#### 2. Utilisation de mergedFreshData au lieu de freshData (ligne 3791)

**AVANT v9.3.56**:
```javascript
const mergedFreshData = this.mergeDataFromD1(freshData, window.AppContext.freshData || []);

// ❌ BUG: On merge mais on utilise l'original!
window.AppContext.freshData = freshData;
```

**APRÈS v9.3.56**:
```javascript
const mergedFreshData = this.mergeDataFromD1(freshData, window.AppContext.freshData || []);

// ✅ FIX: Utiliser le résultat du merge
window.AppContext.freshData = mergedFreshData;
```

#### 3. Événement avec Données Mergées (ligne 3800)

**AVANT v9.3.56**:
```javascript
document.dispatchEvent(new CustomEvent('appcontext-updated', {
  detail: { freshData, count: freshData.length }  // ❌ Données brutes
}));
```

**APRÈS v9.3.56**:
```javascript
document.dispatchEvent(new CustomEvent('appcontext-updated', {
  detail: { 
    freshData: mergedFreshData,  // ✅ Données mergées avec justifs
    count: mergedFreshData.length,
    trigger: 'd1-reload'
  }
}));
```

## 🎯 Comportement Attendu APRÈS v9.3.56

### Scénario de Test
1. Opérateur ajoute une justification sur un arrêt
2. Alerte passe au VERT immédiatement
3. Après 2 secondes, `loadProductionData()` reload depuis D1
4. **NOUVEAU**: Merge préserve les justifications locales
5. ✅ Alerte RESTE VERTE (ne clignote plus)

### Flow de Données Corrigé

```
Ajout Justification
    ↓
rowToUpdate.justifications = [...]  (app.js L5978)
    ↓
appcontext-updated → Alerte VERTE
    ↓
[2 secondes...]
    ↓
production-sync → loadProductionData()
    ↓
mergeDataFromD1() → PRÉSERVE justifications  ← FIX v9.3.56
    ↓
AppContext.freshData = mergedFreshData  ← FIX v9.3.56
    ↓
appcontext-updated → Alerte RESTE VERTE  ✅
```

## 📋 Fichiers Modifiés

1. **`/home/user/webapp/public/static/app.js`**
   - Ligne 3572-3593: Préservation justifications dans merge
   - Ligne 3791: Utilisation mergedFreshData
   - Ligne 3800: Événement avec données mergées

2. **`/home/user/webapp/src/index.tsx`**
   - Ligne 1096: Version bump `9.3.54` → `9.3.56`

## 🧪 Tests de Validation

### Test 1: Justification Ajoutée
- ✅ Alerte devient verte immédiatement
- ✅ Après 2s, alerte RESTE verte
- ✅ Pas de clignotement

### Test 2: Justification Supprimée
- ✅ Alerte devient rouge immédiatement
- ✅ Après 2s, alerte RESTE rouge

### Test 3: Multiple Justifications
- ✅ Plusieurs justifs sur même heure
- ✅ Toutes préservées après reload

## 🔧 Logs de Debug

Console devrait montrer:
```
🔀 [PAC v4.0.242] MERGE intelligent D1 + AppContext...
🔒 [v9.3.56] JUSTIFICATIONS PRÉSERVÉES (AppContext prioritaire): 1 justifs pour 08:00 T1
✅ [v9.3.56 FIX] AppContext.freshData écrit avec 42 lignes MERGÉES
🔔 [v9.3.56] Événement appcontext-updated déclenché (42 lignes MERGÉES)
```

## 📝 Version History

- **v9.3.54**: Tentative de fix (inefficace) - Mise à jour `justifications` array
- **v9.3.55**: Debug logging ajouté pour tracer le problème
- **v9.3.56**: Fix définitif - Préservation justifications dans merge

## ✅ Status: DÉPLOYÉ

- Build: ✅ Succès
- Deploy: ✅ PM2 redémarré
- Service: ✅ HTTP 200
- Version: **9.3.56**
