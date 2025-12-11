# 🔴 TEST DIAGNOSTIC COMPLET - ÉCRASEMENT QUANTITÉS

**URL à utiliser :** https://2ed9e6cd.ch09.pages.dev  
**Mode :** Navigation privée (cache vidé)

---

## 📋 PROTOCOLE DE TEST

### **Étape 1 : Préparation**

1. Ouvrir **F12** (DevTools)
2. Onglet **Console**
3. Coller ce code pour activer les logs détaillés :
   ```javascript
   window.LOG_LEVEL = 'DEBUG';
   console.log('✅ Logs détaillés activés');
   ```

---

### **Étape 2 : Saisir une quantité**

1. Choisir un créneau vide (ex: **17h-18h T1**)
2. Saisir **3000** dans "Produit"
3. **Tab** (sortir du champ)
4. **CAPTURE LOGS CONSOLE** (copier tous les logs)
5. **F5** (actualiser)
6. **Vérifier** que 3000 est toujours là

**✅ Logs attendus :**
```
🔄 [v9.5.7] autoSaveRow(17h-18h T1) → Redirigé vers ProductionSync
✅ [v9.6.92 PRE-LOCK] enqueueRow(...) ACCEPTÉ - Changements: ...
📦 Buffer: ... ajouté
[v10.0.4 CORDON COUPÉ] Aucun operator_comment dans payload
✅ [v9.6.13 BATCH] 1/1 lignes en ...ms
```

---

### **Étape 3 : Vérifier AppContext.freshData**

**Dans la console, exécuter :**
```javascript
const row = window.AppContext.freshData.find(r => r.hour === '17h-18h' && r.team_number === 1);
console.log('📊 AppContext.freshData pour 17h-18h T1:', {
  quantity_produced: row?.quantity_produced,
  quantity_compliant: row?.quantity_compliant,
  operator_comment: row?.operator_comment
});
```

**✅ Résultat attendu :**
```json
{
  "quantity_produced": 3000,
  "quantity_compliant": null,
  "operator_comment": ""
}
```

---

### **Étape 4 : Saisir un commentaire**

1. Sur la **MÊME ligne** (17h-18h T1 avec 3000)
2. Cliquer dans le champ **Commentaire**
3. Saisir **"DIAGNOSTIC TEST"**
4. **Tab** (sortir du champ)
5. **CAPTURE LOGS CONSOLE** (copier TOUS les nouveaux logs)

**✅ Logs attendus :**
```
🔄 [v10.1.6] blur sur operator_comment - IGNORÉ
📝 [v10.0.0 COMMENT ONLY] Sauvegarde commentaire pour ...
📤 [v10.0.0] POST /api/comments
✅ [v10.0.0] Commentaire sauvegardé: ...
```

**❌ Logs INTERDITS (si présents = BUG) :**
```
🔄 [v9.5.7] autoSaveRow(17h-18h T1) → Redirigé vers ProductionSync
📦 Buffer: ... ajouté
```

---

### **Étape 5 : Vérifier AppContext APRÈS commentaire**

**Dans la console, exécuter :**
```javascript
const row = window.AppContext.freshData.find(r => r.hour === '17h-18h' && r.team_number === 1);
console.log('📊 AppContext.freshData APRÈS commentaire:', {
  quantity_produced: row?.quantity_produced,
  quantity_compliant: row?.quantity_compliant,
  operator_comment: row?.operator_comment
});
```

**✅ Résultat attendu :**
```json
{
  "quantity_produced": 3000,  // ← DOIT RESTER 3000
  "quantity_compliant": null,
  "operator_comment": "DIAGNOSTIC TEST"
}
```

---

### **Étape 6 : Actualiser et vérifier**

1. **F5** (actualiser la page)
2. **Vérifier visuellement** :
   - Quantité 3000 ✅ toujours visible ?
   - Commentaire "DIAGNOSTIC TEST" ✅ visible ?

---

### **Étape 7 : Vérifier la base de données**

**Exécuter ces commandes :**

```bash
# Production_data (quantités)
npx wrangler d1 execute aic-760-production --remote --command "SELECT id, hour, team_number, quantity_produced, quantity_compliant, operator_comment FROM production_data WHERE hour='17h-18h' AND team_number=1 ORDER BY production_date DESC LIMIT 1"

# Production_comments (commentaires)
npx wrangler d1 execute aic-760-production --remote --command "SELECT * FROM production_comments WHERE hour_slot='17h-18h' AND team_number=1 ORDER BY created_at DESC LIMIT 1"
```

**✅ Résultats attendus :**

**production_data :**
```json
{
  "quantity_produced": 3000,
  "quantity_compliant": null,
  "operator_comment": ""  // VIDE
}
```

**production_comments :**
```json
{
  "operator_comment": "DIAGNOSTIC TEST"
}
```

---

## 📊 SCÉNARIOS DE BUG POSSIBLES

### **Scénario A : autoSaveRow appelé après commentaire**

**Symptôme :** Logs montrent `🔄 autoSaveRow` après saisie commentaire  
**Cause :** Event `blur` mal géré  
**Fix requis :** Renforcer la protection dans `dashboard.js`

---

### **Scénario B : AppContext.freshData non mis à jour**

**Symptôme :** AppContext montre `quantity_produced: null` après saisie  
**Cause :** Synchronisation AppContext échoue  
**Fix requis :** Corriger la synchronisation dans `dashboard.js` ligne 7420

---

### **Scénario C : buildRowData() ne lit pas le fallback**

**Symptôme :** Logs montrent `DOM vide` MAIS pas de `AppContext.freshData` utilisé  
**Cause :** Condition `if` ligne 910 ne se déclenche pas  
**Fix requis :** Debug la condition de fallback

---

### **Scénario D : enqueueRow() appelé avec payload incomplet**

**Symptôme :** Payload envoyé contient `{produced: null, compliant: null}`  
**Cause :** `deepDirtyCheck` ne fonctionne pas correctement  
**Fix requis :** Vérifier la comparaison DOM vs Cache

---

## 🎯 ACTIONS SELON RÉSULTAT

### ✅ **Si le test RÉUSSIT (quantités restent) :**

→ Le bug était bien lié au cache/ancienne version  
→ v10.2.1 fonctionne correctement  
→ Utilisateur doit TOUJOURS utiliser nouvelle URL

---

### ❌ **Si le test ÉCHOUE (quantités écrasées) :**

→ Envoyer **TOUS les logs console** capturés  
→ Envoyer les résultats des vérifications AppContext  
→ Envoyer les résultats des requêtes SQL  
→ Nous analyserons le scénario exact du bug

---

**Ce test permettra de diagnostiquer EXACTEMENT où se situe le problème !**
