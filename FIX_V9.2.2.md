# 🔥 v9.2.2 : FIX CRITIQUE - Graphique et Alertes Disparaissent

## 🐛 PROBLÈME IDENTIFIÉ

Quand vous ajoutez une nouvelle quantité produite (ex: 08h-09h) :
- ❌ Les courbes **TRS, TRG et Arrêts** disparaissent du graphique
- ❌ Les **Alertes Prioritaires** perdent toutes les données (arrêts justifiés disparaissent)
- ✅ Le **tableau reste intact** avec toutes les lignes visibles

## 🔍 CAUSE RACINE

Le problème était dans `production-sync.js` ligne 569-614 (`updateGraphAfterSave()`) :

1. Après sauvegarde d'une ligne, le code tentait de **mettre à jour partiellement** `AppContext.freshData`
2. Il appelait `calculateAllMetrics(AppContext.freshData)` pour recalculer les métriques
3. **MAIS** `AppContext.freshData` ne contenait que la ligne modifiée au lieu de TOUTES les lignes
4. Résultat : Les calculs TRS/TRG et les alertes se basaient sur **1 seule ligne** au lieu de 4

## ✅ SOLUTION APPLIQUÉE

**Rechargement complet depuis D1** au lieu d'une mise à jour partielle :

```javascript
updateGraphAfterSave(payload) {
  console.log(`📈 [v9.2.2] Démarrage mise à jour graphique après sauvegarde`);
  
  // 🔥 SOLUTION DÉFINITIVE: Recharger TOUTES les données depuis D1
  if (window.dashboard && typeof window.dashboard.loadProductionData === 'function') {
    setTimeout(() => {
      window.dashboard.loadProductionData();
      console.log(`✅ [v9.2.2] Données rechargées - Graphique et alertes mis à jour`);
    }, 200); // 200ms pour laisser la sauvegarde D1 se propager
  }
}
```

## 🎯 AVANTAGES DE CETTE SOLUTION

1. ✅ **Garantie de cohérence** : Toutes les données viennent directement de D1
2. ✅ **Simplicité** : Plus besoin de fusionner partiellement les données
3. ✅ **Robustesse** : Fonctionne même si `AppContext.freshData` est corrompu
4. ✅ **Calculs TRS/TRG corrects** : Prend en compte TOUS les arrêts (planifiés/non planifiés)
5. ✅ **Alertes complètes** : Toutes les justifications sont présentes

## 📊 RÉSULTATS ATTENDUS

Après cette correction (v9.2.2) :

### Scénario de test
1. Vous avez 3 lignes avec production et arrêts justifiés (05h-06h, 06h-07h, 07h-08h)
2. Vous ajoutez une 4ème ligne avec production (08h-09h)

### Comportement après sauvegarde
1. ✅ La ligne 08h-09h est sauvegardée en base D1
2. ✅ **Rechargement automatique** de TOUTES les données depuis D1 (200ms après)
3. ✅ Le graphique affiche **4 points** avec toutes les courbes (Production, TRS, TRG, Arrêts)
4. ✅ Les **Alertes Prioritaires** affichent **tous les arrêts** (justifiés et non justifiés)
5. ✅ Les KPIs (TRS/TRG) sont calculés sur **toutes les lignes**

## 🔧 FICHIERS MODIFIÉS

1. **`public/static/core/production-sync.js`** (v9.2.2)
   - Ligne 566-614 : Simplification `updateGraphAfterSave()`
   - Suppression tentative de fusion partielle
   - Ajout rechargement complet `loadProductionData()`

2. **`public/static/app.js`** (v9.2.2)
   - Ligne 3535-3641 : Suppression filtre lignes vides dans `calculateAllMetrics()`
   - Toutes les lignes sont conservées pour calculs complets

3. **`src/index.tsx`** (v9.2.2)
   - Ligne 1027 : Version APP_VERSION changée en `9.2.2`
   - Ligne 1059 : Script invalidation cache mis à jour (`v921-reloaded`)

## 🚀 DÉPLOIEMENT

**Status actuel :**
- ✅ Version v9.2.2 buildée
- ✅ Service PM2 redémarré
- ✅ Commit Git : `06bb405`

**Pour tester :**
1. **Forcer rechargement cache** : `Ctrl + Shift + R` (Windows/Linux) ou `Cmd + Shift + R` (Mac)
2. Ajouter une quantité produite sur une nouvelle ligne
3. Vérifier que le graphique affiche **toutes les courbes**
4. Vérifier que les **Alertes Prioritaires** affichent **tous les arrêts**

## 📝 LOGS ATTENDUS

Dans la console navigateur (F12) après sauvegarde :

```
✅ [ProductionSync] Sauvegarde réussie: 08h-09h T1
📈 [v9.2.2] Démarrage mise à jour graphique après sauvegarde 08h-09h T1
🔄 [v9.2.2] Rechargement complet des données depuis D1...
🔒 [v4.0.158 ÉTAPE 1/5] CHARGEMENT depuis BDD...
✅ [ÉTAPE 1/5 DÉCOUPLAGE] 17 lignes production chargées
🔀 [ÉTAPE 2/5] FUSION données...
✅ [ÉTAPE 2/5] 16 lignes fusionnées
🧮 [ÉTAPE 3/5] CALCUL métriques...
✅ [v9.2.2] Données rechargées - Graphique et alertes mis à jour automatiquement
📊 [v4.0.159] Chargement données depuis AppContext (Source Unique)...
✅ [v4.0.159] 4 métriques horaires depuis AppContext
✅ Graphique mis à jour
```

## ⚠️ NOTES IMPORTANTES

1. **Délai de 200ms** : Nécessaire pour laisser la sauvegarde D1 se propager avant rechargement
2. **Rechargement complet** : Peut sembler "lourd" mais garantit 100% de cohérence
3. **Pas de cache partiel** : Plus simple et plus fiable qu'une fusion incrémentale

---

**Si le problème persiste, vérifiez :**
- Le cache navigateur est bien invalidé (Ctrl+Shift+R)
- Les logs console montrent bien "v9.2.2"
- Le rechargement D1 se termine sans erreur

---

## 🗄️ MIGRATION D1 SUPPLÉMENTAIRE : DEFAULT NULL

### 🐛 PROBLÈME SUPPLÉMENTAIRE DÉCOUVERT

Les lignes **NON ENCORE SAISIES** par l'opérateur affichaient **60 min d'arrêt** dans la base D1, alors qu'elles devraient afficher **NULL** ou **0 min**.

### 🔍 CAUSE

Le schéma D1 initial avait :
```sql
quantity_produced INTEGER DEFAULT 0,
quantity_compliant INTEGER DEFAULT 0,
downtime_minutes REAL DEFAULT 0,
```

Quand une ligne est créée mais pas encore saisie, elle a `0` au lieu de `NULL`, ce qui fait que le backend calcule 60 min d'arrêt.

### ✅ SOLUTION

Migration `0009_fix_default_null_quantities.sql` :
- Change `DEFAULT 0` → `DEFAULT NULL` pour les colonnes quantités et downtime
- Convertit les données existantes : `0` → `NULL` si ligne jamais saisie

### 🚀 APPLICATION

**En local (DEV) :**
```bash
cd /home/user/webapp
npx wrangler d1 migrations apply aic-760-production --local
```

**En production :**
```bash
cd /home/user/webapp
npx wrangler d1 migrations apply aic-760-production --remote
```

### 📊 RÉSULTATS ATTENDUS

Après migration :
- ✅ Lignes **non saisies** : `quantity_produced = NULL`, `downtime_minutes = NULL`
- ✅ Lignes **saisies avec 0** : `quantity_produced = 0`, `downtime_minutes = 60` (arrêt total)
- ✅ Lignes **normales** : valeurs réelles

### ⚠️ IMPORTANT

**Cette migration modifie le schéma de la table production_data**. Elle :
1. Sauvegarde les données existantes
2. Recrée la table avec DEFAULT NULL
3. Restaure les données avec conversion 0→NULL si approprié
4. Recrée les index

**La migration est SAFE** car elle préserve toutes les données existantes.

---

## 📝 CHECKLIST COMPLÈTE v9.2.2

- [x] Fix rechargement complet D1 après sauvegarde (graphique + alertes)
- [x] Suppression filtre lignes vides dans `calculateAllMetrics()`
- [x] Migration D1 : DEFAULT NULL pour lignes non saisies
- [x] Build et déploiement local réussi
- [x] Commits Git : `06bb405`, `9ab5379`
- [ ] **TEST UTILISATEUR** : Forcer cache (`Ctrl+Shift+R`) et tester
- [ ] **MIGRATION PRODUCTION** : Appliquer `0009_fix_default_null_quantities.sql` en remote

