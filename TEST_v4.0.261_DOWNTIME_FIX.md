# TEST v4.0.261 : FIX calculateDowntime() - "0" → 60 min

## 🎯 OBJECTIF DU TEST
Vérifier que la correction du calcul de `downtime_minutes` fonctionne correctement :
- ✅ Production "0" doit générer `downtime_minutes: 60 min` (arrêt complet 1h)
- ✅ Après justification, le downtime est recalculé et sauvegardé
- ✅ Après F5, les valeurs persistent correctement

## 🔥 PROBLÈME RÉSOLU

### Avant v4.0.261 (BROKEN)
```javascript
// Ligne 7930-7936: Transformation "0" → null
const produced = (rawProduced === '' || rawProduced === '0') 
  ? null   // ← PROBLÈME !
  : (window.safeParseValue ? window.safeParseValue(rawProduced) : rawProduced);

// Ligne 7990: Appel avec valeur transformée
const downtime_minutes = this.calculateDowntime(produced, hour, compliant);
// produced = null → calculateDowntime(null) → return 0 (ligne 44-45)

// RÉSULTAT: downtime_minutes = 0 min (FAUX!)
```

### Après v4.0.261 (FIXED)
```javascript
// Ligne 7990: Appel avec valeur RAW (avant transformation)
const downtime_minutes = this.calculateDowntime(rawProduced, hour, rawCompliant);
// rawProduced = "0" → calculateDowntime("0") → calcul correct → return 60

// RÉSULTAT: downtime_minutes = 60 min (CORRECT!)
```

## 📋 PROCÉDURE DE TEST

### Étape 1 : Préparation
1. ✅ Ouvrir l'application : https://3000-iz2hf3wqdmacnmfql3kqd-cc2fbc16.sandbox.novita.ai
2. ✅ Ouvrir DevTools (F12) → Console
3. ✅ Vérifier version chargée : Chercher `APP_VERSION` dans les logs

### Étape 2 : Test avec ligne production=0
1. Trouver une ligne avec `quantity_produced = 0` (ou créer une nouvelle ligne avec 0)
2. Entrer justification pour l'arrêt (ex: "Arrêt technique")
3. **OBSERVER dans Console DevTools** :
   ```
   🔥🔥🔥 [v4.0.261] DOWNTIME CALCULÉ POUR PERSISTENCE:
      → hour: 05h-06h, team: 1
      → rawProduced: "0" (avant transformation)
      → downtime_minutes: 60 min   ← DOIT ÊTRE 60 !
      → Ce sera envoyé au backend et sauvegardé en D1
   ```

4. **VÉRIFIER** que la sauvegarde automatique se déclenche :
   ```
   🔥🔥🔥 [v4.0.260] DÉCLENCHEMENT SAUVEGARDE AUTOMATIQUE après justification
   ✅ [v4.0.260] autoSaveRow appelé (avec options)
   ```

### Étape 3 : Validation après F5
1. Rafraîchir la page (F5)
2. **VÉRIFIER dans le tableau** :
   - Colonne "Durée des arrêts" doit afficher **60 min** (ou 1h00)
   - La ligne justifiée doit avoir le commentaire préservé
3. **VÉRIFIER les alertes prioritaires** :
   - L'alerte pour cette ligne doit afficher **60 minutes d'arrêt**
4. **VÉRIFIER les graphiques de production** :
   - Le downtime doit être reflété correctement dans les graphiques

### Étape 4 : Test backend (optionnel)
```bash
# Vérifier en base de données que downtime_minutes = 60
npx wrangler d1 execute webapp-production --local --command="
SELECT hour, team, quantity_produced, downtime_minutes, justification_comment 
FROM production_data 
WHERE quantity_produced = 0 OR quantity_produced IS NULL
ORDER BY hour DESC LIMIT 5;"
```

## ✅ CRITÈRES DE SUCCÈS

- [ ] Console DevTools affiche `downtime_minutes: 60 min` pour production=0
- [ ] Sauvegarde automatique se déclenche après justification
- [ ] Après F5, colonne "Durée des arrêts" affiche 60 min
- [ ] Alertes prioritaires affichent 60 minutes
- [ ] Graphiques reflètent le downtime correct
- [ ] Backend D1 contient `downtime_minutes = 60.0`

## 🔍 DIAGNOSTICS EN CAS D'ÉCHEC

### Si downtime_minutes = 0 au lieu de 60
```javascript
// Vérifier dans Console DevTools :
// 1. Version chargée (doit être v4.0.261+)
APP_VERSION  // Devrait contenir "4.0.261"

// 2. Tracer l'appel calculateDowntime
// Chercher les logs :
"🔥🔥🔥 [v4.0.261] DOWNTIME CALCULÉ POUR PERSISTENCE"
// → rawProduced doit être "0" (string), PAS null

// 3. Vérifier production-calculations.js
// La fonction NE doit PAS retourner 0 pour rawProduced="0"
```

### Si sauvegarde auto ne se déclenche pas
```javascript
// Chercher dans Console :
"🔥🔥🔥 [v4.0.260] DÉCLENCHEMENT SAUVEGARDE AUTOMATIQUE"
// Si absent → problème dans multi-downtime-justification.js ligne 1472+
```

## 📊 LOGS ATTENDUS (v4.0.261)

```javascript
// 1. Avant transformation (valeurs RAW)
🔥🔥🔥 [v4.0.241] VALEURS BRUTES:
   → rawProduced: "0"
   → rawCompliant: "0"

// 2. Après transformation (pour backend)
🔥🔥🔥 [v4.0.241] VALEURS TRANSFORMÉES:
   → produced: null    // OK pour backend
   → compliant: null   // OK pour backend

// 3. Calcul downtime AVEC RAW (v4.0.261 FIX)
🔥🔥🔥 [v4.0.261] DOWNTIME CALCULÉ POUR PERSISTENCE:
   → hour: 05h-06h, team: 1
   → rawProduced: "0" (avant transformation)  ← CRITIQUE !
   → downtime_minutes: 60 min   ← DOIT ÊTRE 60 !
   → Ce sera envoyé au backend et sauvegardé en D1

// 4. Sauvegarde automatique (v4.0.260)
🔥🔥🔥 [v4.0.260] DÉCLENCHEMENT SAUVEGARDE AUTOMATIQUE après justification
✅ [v4.0.260] autoSaveRow appelé (avec options)
```

## 🎉 VERSION DÉPLOYÉE

- **Version** : v4.0.261
- **Date** : 2025-11-20
- **URL** : https://3000-iz2hf3wqdmacnmfql3kqd-cc2fbc16.sandbox.novita.ai
- **Commit** : `95b9800` - "v4.0.261: FIX calculateDowntime() - Utiliser rawProduced au lieu de produced"

## 📝 CHANGEMENTS TECHNIQUES

### /home/user/webapp/public/static/app.js
**Ligne 7990** : Utiliser `rawProduced` au lieu de `produced`
```javascript
// AVANT (v4.0.260)
const downtime_minutes = this.calculateDowntime(produced, hour, compliant);

// APRÈS (v4.0.261)
const downtime_minutes = this.calculateDowntime(rawProduced, hour, rawCompliant);
```

**Ligne 7993-7997** : Logs de diagnostic mis à jour
```javascript
console.log(`🔥🔥🔥 [v4.0.261] DOWNTIME CALCULÉ POUR PERSISTENCE:`);
console.log(`   → rawProduced: "${rawProduced}" (avant transformation)`);
console.log(`   → downtime_minutes: ${downtime_minutes} min`);
```

### /home/user/webapp/src/index.tsx
**Ligne 1015** : Version mise à jour
```typescript
const APP_VERSION = '4.0.261-' + Date.now();
```

---

**STATUS** : ✅ DÉPLOYÉ - EN ATTENTE DE TEST UTILISATEUR
