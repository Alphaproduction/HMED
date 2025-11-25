# 🐛 DEBUG v9.3.78 - Persistence D1 NULL Après Save Réussi

## 📊 **PROBLÈME IDENTIFIÉ**

L'utilisateur a signalé un bug critique :

1. **Saisie utilisateur** : `1000` dans cellule production (05h-06h T1)
2. **Frontend** : Save déclenché après 5s debounce → Success 200
3. **Backend** : `affected: 1` (ligne modifiée)
4. **Lecture D1** : `quantity_produced: NULL` (données PERDUES)
5. **UI** : La cellule se vide automatiquement (écrasée par NULL)

## 🔍 **ANALYSE EFFECTUÉE**

### **Backend Investigation**

**Fichier** : `src/routes/production.ts` (POST `/api/production`)

```typescript
// 1️⃣ INSERT OR IGNORE avec valeurs NULL
await DB.prepare(`INSERT OR IGNORE ...`).bind(date, hour, team).run()

// 2️⃣ UPDATE avec valeurs du payload
const result = await DB.prepare(`UPDATE ... SET quantity_produced = ?, ...`)
  .bind(quantity_produced ?? null, ...)
  .run()

// 3️⃣ result.meta.changes === 1 ✅ (ligne modifiée)

// 4️⃣ Vérification immédiate (ajoutée en v9.3.2)
const verification = await DB.prepare(`SELECT ...`).first()
// ❌ Mais cette vérification n'apparaît PAS dans les logs utilisateur
```

**Hypothèses** :
- ✅ Code backend correct (UPDATE + vérification)
- ❌ Vérification pas exécutée (version antérieure) OU données perdues malgré UPDATE

### **Frontend Investigation**

**Fichier** : `public/static/core/production-sync.js`

```javascript
// Lecture DOM correcte
const payload = {
  quantity_produced: 1000,  // ✅ Valeur correcte lue
  quantity_compliant: 1000,
  hour: '05h-06h',
  team_number: 1
}

// Envoi POST /api/production
fetch('/api/production', { body: JSON.stringify(payload) })
// → Réponse: {success: true, affected: 1} ✅

// MAIS GET suivant retourne:
// {quantity_produced: NULL, quantity_compliant: NULL} ❌
```

## 🚨 **SOLUTIONS IMPLÉMENTÉES**

### **Version v9.3.78 - Logs Ultra-Détaillés**

#### **Backend (production.ts)**

```typescript
console.log(`💾 [v9.3.78 DEBUG] POST /api/production REÇU`)
console.log(`   → payload complet:`, JSON.stringify(payload))
console.log(`   → quantity_produced: ${JSON.stringify(quantity_produced)} (type: ${typeof quantity_produced})`)

// Logs SQL + Bindings
console.log(`🔍 [v9.3.78] SQL UPDATE:`, updateSQL)
console.log(`🔍 [v9.3.78] Bindings:`, bindings.map((b, i) => `[${i}]=${JSON.stringify(b)} (${typeof b})`).join(', '))

// Vérification immédiate APRÈS UPDATE
const verification = await DB.prepare(`SELECT ...`).first()
console.log(`🔍 [v9.3.78 VÉRIFICATION] DB après UPDATE:`, verification)

// 🚨 ALERTE SI MISMATCH
if (verification?.quantity_produced !== quantity_produced) {
  console.error(`🚨🚨🚨 [v9.3.78 MISMATCH DÉTECTÉ] 🚨🚨🚨`)
  console.error(`   ENVOYÉ: ${quantity_produced}`)
  console.error(`   LU:     ${verification?.quantity_produced}`)
}

// Retourner la vérification au frontend
return c.json({ 
  success: true,
  verification: verification  // 🔥 NOUVEAU
})
```

#### **Frontend (production-sync.js)**

```javascript
// Vérifier la réponse backend
if (responseBody.verification) {
  console.log(`🔍 [v9.3.78 FRONTEND] Vérification backend retournée:`)
  
  const sentProduced = payload.quantity_produced;
  const receivedProduced = responseBody.verification.quantity_produced;
  
  if (receivedProduced !== sentProduced) {
    console.error(`🚨🚨🚨 [v9.3.78 FRONTEND MISMATCH] 🚨🚨🚨`);
    console.error(`   ENVOYÉ: ${sentProduced}`);
    console.error(`   REÇU:   ${receivedProduced}`);
  }
}
```

## 📋 **INSTRUCTIONS POUR L'UTILISATEUR**

### **1. Accéder à l'application**

🔗 **URL DE TEST** : https://3000-i7zkuoql3ok16kwjk65o4-cbeee0f9.sandbox.novita.ai

### **2. Reproduire le bug**

1. **Ouvrir la console développeur** (F12)
2. **Saisir une valeur** dans une cellule production (ex: `1000`)
3. **Attendre 5 secondes** (debounce auto-save)
4. **Observer les logs**

### **3. Logs à rechercher**

#### **A. Logs Backend (vérification persistance)**

```
💾 [v9.3.78 DEBUG] POST /api/production REÇU
   → quantity_produced: 1000 (type: number)
   
✅ [v9.3.78] UPDATE exécuté
   → result.meta.changes: 1

🔍 [v9.3.78 VÉRIFICATION] DB après UPDATE:
   → quantity_produced: 1000 (type: number)  ✅ OK
   OU
   → quantity_produced: null (type: object)  ❌ MISMATCH DÉTECTÉ
```

#### **B. Logs Frontend (vérification réponse)**

```
🔍 [v9.3.78 FRONTEND] Vérification backend retournée:
   → quantity_produced: 1000  ✅ OK
   OU
   → quantity_produced: null  ❌ MISMATCH DÉTECTÉ
```

#### **C. Alertes Mismatch**

Si D1 ne persiste pas correctement :

```
🚨🚨🚨 [v9.3.78 MISMATCH DÉTECTÉ] 🚨🚨🚨
   ENVOYÉ: 1000
   LU:     null
   → D1 N'A PAS PERSISTÉ LES DONNÉES CORRECTEMENT !
```

### **4. Captures à fournir**

1. **Console logs complets** (Ctrl+A → Ctrl+C dans console)
2. **Screenshot de la cellule** qui se vide
3. **Timestamp précis** du bug

### **5. Informations critiques**

- **Environnement** : Sandbox (wrangler --local)
- **D1 Mode** : Local SQLite (`.wrangler/state/v3/d1`)
- **Version** : v9.3.78
- **Debounce** : 5 secondes
- **Dirty State Protection** : 5 secondes post-save

## 🎯 **HYPOTHÈSES À TESTER**

### **Hypothèse 1 : D1 Eventual Consistency**
- **Symptôme** : UPDATE réussit mais lecture immédiate retourne ancienne valeur
- **Test** : Vérifier si `verification` dans logs backend retourne NULL
- **Solution** : Augmenter délai dirty state protection

### **Hypothèse 2 : Transaction Non Committée**
- **Symptôme** : UPDATE exécuté mais rollback implicite
- **Test** : Vérifier si `result.meta.changes === 0` ou erreur SQL
- **Solution** : Ajouter transaction explicite

### **Hypothèse 3 : Second Save Écrase Valeur**
- **Symptôme** : Deuxième save avec NULL écrase le premier
- **Test** : Chercher DEUX logs `💾 [v9.3.78 DEBUG]` pour même rowId
- **Solution** : Renforcer debounce/dirty state

### **Hypothèse 4 : Payload Incomplet**
- **Symptôme** : `quantity_produced` absent du payload
- **Test** : Vérifier logs `payload complet:`
- **Solution** : Corriger `readRowDataFromDOM()`

### **Hypothèse 5 : Type Mismatch (String vs Number)**
- **Symptôme** : Backend reçoit string au lieu de number
- **Test** : Vérifier `(type: string)` dans logs
- **Solution** : Forcer `parseInt()` avant envoi

## 📞 **SUPPORT**

Si le bug persiste après cette version :

1. **Copier les logs complets** de la console
2. **Créer un fichier** `DEBUG_LOGS_v9.3.78.txt`
3. **Inclure** :
   - Logs backend `[v9.3.78 DEBUG]`
   - Logs frontend `[v9.3.78 FRONTEND]`
   - Screenshot cellule vide
   - Étapes de reproduction exactes

---

**Version** : v9.3.78  
**Date** : 2025-11-25  
**Commit** : `151133e`  
**Status** : 🔍 DEBUG EN COURS
