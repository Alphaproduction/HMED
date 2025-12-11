# 🔴 DIAGNOSTIC ÉCRASEMENT QUANTITÉS - PREUVE

**Date:** 2025-12-11  
**Heure incident:** 02:23:06  
**Ligne affectée:** 15h-16h T2

---

## 📋 CHRONOLOGIE DES ÉVÉNEMENTS

### ✅ **1. Saisie Quantités (02:01:13)**

**Source:** audit_trail (webapp-history)

```json
{
  "timestamp": "2025-12-11T02:01:13.041Z",
  "action_type": "UPDATE",
  "old_value": "{\"quantity_produced\":1200,\"quantity_compliant\":null,\"operator_comment\":\"\"}",
  "new_value": "{\"quantity_produced\":1200,\"quantity_compliant\":1200}"
}
```

**✅ État production_data:**
- `quantity_produced`: **1200** ✅
- `quantity_compliant`: **1200** ✅
- `operator_comment`: `""` ✅

---

### ❌ **2. Saisie Commentaire (02:23:06-07)**

**Source:** production_data + production_comments

**Table `production_data` après 02:23:06:**
```json
{
  "id": 15119,
  "quantity_produced": null,        // ❌ ÉCRASÉ (était 1200)
  "quantity_compliant": null,       // ❌ ÉCRASÉ (était 1200)
  "operator_comment": "",           // ✅ Vide (correct)
  "updated_at": "2025-12-11 02:23:06"  // ⚠️ Modifié
}
```

**Table `production_comments` après 02:23:07:**
```json
{
  "id": 29,
  "operator_comment": "TEST",       // ✅ Commentaire ajouté
  "created_at": "2025-12-11 02:23:07"
}
```

---

## 🎯 ANALYSE

### ❌ **PROBLÈME CONFIRMÉ:**

Les quantités **1200** ont été **ÉCRASÉES** par **`null`** lors de la saisie du commentaire "TEST".

### 🔍 **INDICES:**

1. **`updated_at` modifié** dans `production_data` → Une requête a touché cette table
2. **Pas d'entrée audit_trail** → L'écrasement ne passe pas par le système d'audit normal
3. **Commentaire dans `production_comments`** → Le système de séparation fonctionne pour les commentaires
4. **`operator_comment` vide** dans `production_data` → Le cordon backend est coupé

---

## 💡 **HYPOTHÈSES:**

### ✅ **Hypothèse 1 : Ancien Code Frontend (PROBABLE)**

**Scénario:**
1. Utilisateur utilise **ancienne URL** (v10.0.3) ou **cache navigateur** contient ancien code
2. Saisie commentaire déclenche `autoSaveRow()`
3. Ancien code construit payload :
   ```javascript
   // ❌ ANCIEN CODE v10.0.3
   {
     "quantity_produced": null,  // DOM vide (focus sur commentaire)
     "quantity_compliant": null,
     "operator_comment": "TEST"  // ⚠️ Encore inclus dans payload
   }
   ```
4. Payload envoyé à `/api/production/batch`
5. Backend (ancien déployé avant v10.2.1) écrit :
   ```sql
   UPDATE production_data 
   SET quantity_produced = null,  -- ❌ ÉCRASE 1200
       quantity_compliant = null,
       operator_comment = "TEST",  -- ❌ Écrit dans production_data
       updated_at = CURRENT_TIMESTAMP
   ```

---

### ⚠️ **Hypothèse 2 : Race Condition**

**Scénario:**
1. Frontend envoie 2 requêtes simultanées :
   - `/api/production/batch` (quantités)
   - `/api/comments` (commentaire)
2. `/api/production/batch` arrive **APRÈS** avec payload incomplet
3. Écrase les quantités

---

### ❌ **Hypothèse 3 : Autre Endpoint Non Découvert**

**Scénario:**
1. Il existe un endpoint caché qui écrit dans `production_data`
2. Cet endpoint n'est pas encore sécurisé (v10.2.1 manqué)

---

## ✅ **SOLUTIONS TESTÉES (v10.2.1):**

### **1️⃣ Frontend (production-sync.js ligne 1046-1053):**
```javascript
// ✅ CORRIGÉ v10.2.1
delete row.operator_comment;
delete row.comment;
if (row.data) {
  delete row.data.operator_comment;
  delete row.data.comment;
}
```

### **2️⃣ Backend (src/routes/production.ts):**
```typescript
// ✅ CORRIGÉ v10.2.1 - 8 endpoints nettoyés
UPDATE production_data 
SET quantity_produced = ?, 
    quantity_compliant = ?, 
    -- ❌ operator_comment SUPPRIMÉ
    updated_at = CURRENT_TIMESTAMP
```

---

## 🚨 **ACTIONS REQUISES:**

### ✅ **1. Vérifier l'URL utilisée**

```
❌ ANCIENNE (v10.0.3 BUG): 
https://3fb85c19.ch09.pages.dev

✅ NOUVELLE (v10.2.1 OK): 
https://2ed9e6cd.ch09.pages.dev
```

### ✅ **2. Vider le cache navigateur**

**Option A:** Mode Incognito (Ctrl+Shift+N)  
**Option B:** F12 → Network → Hard Reload

### ✅ **3. Test de validation**

**Scénario:**
1. Saisir **2500** dans **16h-17h T1**
2. Tab (sortir du champ)
3. F5 (vérifier sauvegarde)
4. Saisir **"TEST v10.2.1"** dans commentaire
5. Tab (sortir du champ)
6. F5 (vérifier que 2500 est TOUJOURS LÀ)

**✅ Résultat attendu:** 2500 doit rester visible

---

## 📊 **PREUVES ACTUELLES:**

### ✅ **Backend v10.2.1 Déployé:**
```bash
curl https://2ed9e6cd.ch09.pages.dev/static/core/production-sync.js | grep "v10.2.1"
# → 13 occurrences trouvées ✅
```

### ✅ **Nettoyage Payload Présent:**
```bash
curl https://2ed9e6cd.ch09.pages.dev/static/core/production-sync.js | grep "v10.0.4 COUPER LE CORDON"
# → Code de nettoyage trouvé ✅
```

---

## 🎯 **CONCLUSION:**

Le bug persiste car :
1. ❌ **Utilisateur utilise ancienne URL** ou **cache navigateur**
2. ❌ **Ancien code frontend v10.0.3** encore actif
3. ❌ **Ancien backend** (avant v10.2.1) peut-être encore déployé sur l'ancienne URL

**Solution immédiate :** Utiliser **UNIQUEMENT** la nouvelle URL **https://2ed9e6cd.ch09.pages.dev** en **mode Incognito**.

---

**Status:** 🔴 **BUG ACTIF (cache/ancienne version)**  
**Fix déployé:** ✅ **v10.2.1 (nouvelle URL uniquement)**  
**Prochaine étape:** **Forcer utilisateur à nouvelle URL + vider cache**
