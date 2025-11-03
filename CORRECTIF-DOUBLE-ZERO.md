# 🔧 Correctif Double Zero ("00") - Calcul Downtime

## 📋 Problème Identifié

**Citation utilisateur:** "Les 60 minutes d'arrêts ne sont pas comptabilisées trouve et corrige la cause racine"

### Symptômes
- Lorsque l'utilisateur saisit "00" (aucune production), les 60 minutes de downtime ne s'affichent pas dans :
  - Les totaux de downtime
  - Les alertes prioritaires
  - Les graphiques/courbes

### Cause Racine
La valeur "00" (STRING) était convertie en 0 (NUMBER) **AVANT** d'atteindre la fonction `calculateDowntime()`, ce qui faisait échouer le test `isDoubleZero = quantityProduced === '00'`.

**Exemple du problème:**
```javascript
// ❌ AVANT (INCORRECT)
const produced = parseInt(producedInput.value) || 0;  // "00" → 0 (number)
const downtime = this.calculateDowntime(produced, hour);
// Dans calculateDowntime: isDoubleZero = quantityProduced === '00' → FALSE

// ✅ APRÈS (CORRECT)
const produced = window.safeParseValue(producedInput.value);  // "00" → "00" (string)
const downtime = this.calculateDowntime(produced, hour);
// Dans calculateDowntime: isDoubleZero = quantityProduced === '00' → TRUE
```

## 🛠️ Solution Appliquée

### 1. Principe de la Correction
- **Préserver** la valeur "00" comme STRING jusqu'à `calculateDowntime()`
- **Convertir** en nombre uniquement pour les calculs mathématiques (totaux, rebuts)
- **Utiliser** `safeParseValue()` au lieu de `parseInt()` pour préserver "00"

### 2. Fichiers Modifiés

#### `/home/user/webapp/public/static/app.js`
**Total: 15 corrections appliquées**

| Ligne | Fonction | Correction |
|-------|----------|-----------|
| 567, 573 | Extraction données tableau | `parseInt()` → `safeParseValue()` |
| 879-880 | `updateTableRowData()` | `parseInt()` → `safeParseValue()` |
| 1253-1254 | `updateGlobalTableStatistics()` | `parseInt()` → `safeParseValue()` + `toNumber()` pour totaux |
| 2889 | `createTableRow()` | Ajout `toNumber()` pour calculs rebuts |
| 3040 | `createTableRowAlternate()` | Ajout `toNumber()` pour calculs rebuts |
| 3255 | `updateHourlyTargets()` | `parseFloat()` → valeur directe |
| 3713 | `validateJustificationOnDowntimeChange()` | `parseFloat()` → valeur directe |
| 3953-3954 | Contexte ligne pour IA | `parseInt()` → `toNumber()` |
| 4688-4689 | Mise à jour rebuts | `parseInt()` → `toNumber()` |
| 4788, 4824 | `updateStats()` + `updateSingleTeamStats()` | `|| 0` → vérification null explicite |
| 5941-5942 | `updateRowCalculations()` | `parseInt()` → `safeParseValue()` |
| 6331-6332 | `updateKPIsFromTable()` | `parseInt()` → `safeParseValue()` + `toNumber()` |
| 6439-6440 | Cartes principales | `parseInt()` → `safeParseValue()` + `toNumber()` |
| 6497-6498 | Stats tableau | `parseInt()` → `safeParseValue()` + `toNumber()` |
| 6540 | Alertes critiques | `parseInt()` → `safeParseValue()` + `toNumber()` |
| 6801-6802 | Top 3 arrêts | `parseInt()` → `safeParseValue()` + `toNumber()` |
| 9686 | Analyse problème | `parseInt()` → `safeParseValue()` |
| 14063-14069 | `updateMainTableStats()` | Supprimer `parseInt()` avant `calculateDowntime()` |

#### `/home/user/webapp/public/static/fixes/double-zero-and-persistence.js`
**Déjà corrigé** - Les fonctions `safeParseValue()`, `displayValue()`, `toNumber()` existent.

#### `/home/user/webapp/public/static/modules/production-calculations.js`
**Déjà corrigé** - La détection `isDoubleZero` existe à la ligne 31.

### 3. Fonctions Utilisées

#### `safeParseValue(value)`
```javascript
// Préserve "00" comme STRING, convertit les autres en STRING aussi
safeParseValue("00")   // → "00" (string)
safeParseValue("42")   // → "42" (string)
safeParseValue("")     // → null
```

#### `toNumber(value)`
```javascript
// Convertit en nombre pour calculs mathématiques
toNumber("00")   // → 0 (number)
toNumber("42")   // → 42 (number)
toNumber("")     // → 0 (number)
```

#### `displayValue(value)`
```javascript
// Affiche la valeur telle quelle
displayValue("00")   // → "00"
displayValue("42")   // → "42"
displayValue(null)   // → ""
```

## ✅ Validation

### Test Unitaire
Un fichier de test a été créé : `/home/user/webapp/public/test-double-zero.html`

**URL de test:** `http://localhost:3000/test-double-zero.html`

### Comportement Attendu
Pour une saisie "00" à 06:00 (heure normale) :
1. `safeParseValue("00")` → `"00"` (string)
2. `isDoubleZero` → `true`
3. `calculateDowntime("00", "06:00")` → `60` minutes
4. Le downtime de 60 minutes doit apparaître dans :
   - Total downtime (`#totalDowntime`, `#tableStatDowntime`)
   - Alertes prioritaires
   - Graphiques/courbes

### Cas de Test
| Valeur | Heure | Downtime Attendu | Explication |
|--------|-------|------------------|-------------|
| "00" | 06:00 | 60 min | Aucune production sur heure complète |
| "00" | 10:00 | 30 min | Aucune production sur heure de pause (30 min) |
| "00" | 11h-11h45 | 45 min | Aucune production sur période vendredi (45 min) |
| "0" | 06:00 | 60 min | Zéro production (même comportement) |
| "" | 06:00 | 0 min | Non saisie (ligne vide) |

## 🚀 Déploiement

### Actions Effectuées
1. ✅ Correction de 15 points de conversion dans `app.js`
2. ✅ Build du projet (`npm run build`)
3. ✅ Redémarrage du serveur (`pm2 restart tableau-production`)
4. ✅ Création du fichier de test (`test-double-zero.html`)

### Prochaines Étapes
1. Tester dans l'interface utilisateur :
   - Saisir "00" dans une cellule de production
   - Vérifier que le downtime affiché est 60 minutes
   - Actualiser la page (F5) et vérifier la persistence
   - Vérifier que les 60 minutes apparaissent dans les totaux
   - Vérifier les alertes prioritaires
   - Vérifier les graphiques

2. Si le test échoue :
   - Ouvrir la console navigateur (F12)
   - Chercher les logs `[v1.0.4] "00" détecté`
   - Vérifier les valeurs avec `console.log()`

## 📝 Notes Techniques

### Pourquoi "00" et pas juste 0 ?
- `"00"` (string) permet de différencier :
  - **"00"** = Aucune production (arrêt volontaire)
  - **0** = Zéro production (peut être calculé, ex: rebuts = produit - conforme)
  - **""** = Non saisie (ligne vide, pas encore travaillée)

### Stockage Base de Données
- Migration `0011_quantity_to_text.sql` a changé le type de `INTEGER` à `TEXT`
- Ancienne valeur code `-999999` convertie en `"00"`
- Nouvelles saisies "00" stockées directement comme `"00"`

### Compatibilité
- Toutes les fonctions existantes continuent de fonctionner
- Les conversions numériques se font uniquement pour les calculs mathématiques
- L'affichage préserve "00" visuellement

## 🐛 Débogage

Si les 60 minutes n'apparaissent toujours pas :

1. **Console navigateur** (F12) :
   ```javascript
   // Vérifier que les fonctions sont chargées
   console.log(typeof window.safeParseValue);  // "function"
   console.log(typeof window.toNumber);        // "function"
   console.log(typeof window.dashboard.calculateDowntime);  // "function"
   
   // Tester manuellement
   console.log(window.safeParseValue("00"));  // "00"
   console.log(window.dashboard.calculateDowntime("00", "06:00"));  // 60
   ```

2. **Vérifier le réseau** (F12 > Network) :
   - `/static/fixes/double-zero-and-persistence.js` doit se charger (200 OK)
   - `/static/modules/production-calculations.js` doit se charger (200 OK)

3. **Logs serveur** :
   ```bash
   pm2 logs tableau-production --nostream
   ```

## 📊 Impact

### Avant la Correction
- "00" → 0 → `isDoubleZero = false` → `downtime = 0`
- Les arrêts complets non comptabilisés

### Après la Correction
- "00" → "00" → `isDoubleZero = true` → `downtime = 60`
- Les arrêts complets correctement comptabilisés

---

**Date de correction:** 2025-11-03  
**Version:** v1.0.5  
**Testeur:** À valider par l'utilisateur
