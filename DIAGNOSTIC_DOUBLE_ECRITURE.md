# 🔥 DIAGNOSTIC CRITIQUE - DOUBLE ÉCRITURE DES COMMENTAIRES

## 🎯 PROBLÈME IDENTIFIÉ PAR L'UTILISATEUR

**OBSERVATION :** Les commentaires sont sauvegardés dans **DEUX ENDROITS** :
1. ✅ Table `production_comments` (via `/api/comments`)  
2. ❌ Table `production_data` (via un autre endpoint)

**CONSÉQUENCE :** Quand l'utilisateur saisit un commentaire, le système écrase les quantités existantes dans `production_data` avec des valeurs incorrectes (0 ou valeurs affichées).

---

## 📊 ARCHITECTURE ACTUELLE

### Workflow Attendu (Séparation Stricte)

```
┌─────────────────────────────────────────────┐
│  FRONTEND                                   │
├─────────────────────────────────────────────┤
│                                             │
│  Saisie QUANTITÉ                            │
│       ↓                                      │
│  autoSaveRow() / ProductionSync             │
│       ↓                                      │
│  POST /api/production/batch                 │
│       ↓                                      │
│  UPDATE production_data                     │
│       (quantity_produced, quantity_compliant)│
│                                             │
│  ─────────────────────────────────────────  │
│                                             │
│  Saisie COMMENTAIRE                         │
│       ↓                                      │
│  CommentHandler.handleCommentBlur()         │
│       ↓                                      │
│  ProductionSync.saveCommentOnly()           │
│       ↓                                      │
│  POST /api/comments                         │
│       ↓                                      │
│  UPDATE production_comments                 │
│       (operator_comment)                    │
│                                             │
└─────────────────────────────────────────────┘
```

### Workflow Réel (Double Écriture - BUG)

```
┌─────────────────────────────────────────────┐
│  FRONTEND                                   │
├─────────────────────────────────────────────┤
│                                             │
│  Saisie COMMENTAIRE                         │
│       ↓                                      │
│  ┌──────────────────────────┐               │
│  │ CommentHandler BLOQUÉ    │               │
│  │ (v10.1.6: blur ignoré)   │               │
│  └──────────────────────────┘               │
│       OU                                     │
│  ┌──────────────────────────┐               │
│  │ dashboard.js blur        │               │
│  │ scheduleRowSave('blur')  │               │
│  └──────────────────────────┘               │
│       ↓                                      │
│  autoSaveRow() / ProductionSync             │
│       ↓                                      │
│  POST /api/production/batch                 │
│       {                                      │
│         quantity_produced: 0,  ❌ VIDE      │
│         quantity_compliant: 0, ❌ VIDE      │
│         operator_comment: "Test" ✅         │
│       }                                      │
│       ↓                                      │
│  UPDATE production_data                     │
│       ❌ ÉCRASE quantités avec 0            │
│       ❌ ÉCRIT commentaire dans production_data│
│                                             │
│  ET EN PARALLÈLE (peut-être) :             │
│       ↓                                      │
│  POST /api/comments                         │
│       ↓                                      │
│  UPDATE production_comments                 │
│       ✅ Commentaire sauvegardé            │
│                                             │
└─────────────────────────────────────────────┘
```

---

## 🐛 CAUSE RACINE

### Problème 1 : `dashboard.js` intercepte TOUS les blur

**Fichier :** `public/static/app/core/dashboard.js` ligne 7466

```javascript
// ❌ AVANT v10.1.6 : Intercepte TOUS les blur (y compris operator_comment)
input.addEventListener('blur', (e) => {
  scheduleRowSave('blur');
});

// ✅ APRÈS v10.1.6 : Exclut operator_comment
input.addEventListener('blur', (e) => {
  const field = e.target.dataset.field;
  if (field === 'operator_comment') {
    console.log('🔄 [v10.1.6] blur sur operator_comment - IGNORÉ');
    return; // ✅ Ne pas déclencher scheduleRowSave
  }
  scheduleRowSave('blur');
});
```

**MAIS** : Même si le blur est ignoré pour `operator_comment`, il se peut que d'autres mécanismes déclenchent quand même `autoSaveRow`.

### Problème 2 : `/api/production/batch` écrit dans `production_data`

**Endpoint :** `/api/production/batch` (à localiser)

Cet endpoint reçoit :
```json
{
  "rows": [
    {
      "production_date": "2025-12-11",
      "hour": "07h-08h",
      "team_number": 1,
      "quantity_produced": 0,      ← ❌ Cellule vide = 0
      "quantity_compliant": 0,     ← ❌ Cellule vide = 0
      "operator_comment": "ESSAIE" ← ✅ Nouveau commentaire
    }
  ]
}
```

Et exécute :
```sql
UPDATE production_data 
SET 
  quantity_produced = 0,      -- ❌ ÉCRASE 1500 par 0
  quantity_compliant = 0,     -- ❌ ÉCRASE 1500 par 0
  operator_comment = 'ESSAIE',-- ❌ ÉCRIT dans production_data
  updated_at = CURRENT_TIMESTAMP
WHERE ... ;
```

**RÉSULTAT :** Données perdues + commentaire dupliqué

---

## ✅ SOLUTION COMPLÈTE

### Option A : Exclure `operator_comment` de `/api/production/batch`

**Modifier l'endpoint** pour ignorer le champ `operator_comment` :

```typescript
// Dans /api/production/batch
app.post('/api/production/batch', async (c) => {
  const { rows } = await c.req.json();
  
  for (const row of rows) {
    // ✅ Exclure operator_comment de la mise à jour
    const { operator_comment, ...productionData } = row;
    
    await DB.prepare(`
      UPDATE production_data 
      SET 
        quantity_produced = ?,
        quantity_compliant = ?,
        -- ❌ NE PAS ÉCRIRE operator_comment
        updated_at = CURRENT_TIMESTAMP
      WHERE ...
    `).bind(
      productionData.quantity_produced,
      productionData.quantity_compliant
    ).run();
  }
});
```

### Option B : Séparer complètement les workflows frontend

**Modifier `autoSaveRow` pour NE JAMAIS envoyer `operator_comment` :**

```javascript
// Dans dashboard.js ou production-sync.js
async autoSaveRow(rowData) {
  // ✅ Retirer operator_comment avant envoi
  const { operator_comment, ...quantitiesOnly } = rowData;
  
  await fetch('/api/production/batch', {
    method: 'POST',
    body: JSON.stringify({
      rows: [quantitiesOnly]  // ✅ Seulement quantités
    })
  });
}
```

### Option C : Protection backend avec validation stricte

**Empêcher l'écriture de `operator_comment` dans `production_data` :**

```sql
-- Migration pour supprimer la colonne operator_comment de production_data
-- Forcer l'utilisation exclusive de production_comments

ALTER TABLE production_data DROP COLUMN operator_comment;
-- Note: SQLite ne supporte pas DROP COLUMN
-- Solution: Recréer la table sans cette colonne
```

---

## 🧪 VALIDATION

### Test 1 : Vérifier que `/api/comments` fonctionne

```bash
curl -X POST "https://68480729.ch09.pages.dev/api/comments" \
  -H "Content-Type: application/json" \
  -d '{
    "production_date": "2025-12-11",
    "hour_slot": "15h-16h",
    "team_number": 2,
    "operator_comment": "Test separation"
  }'
```

**Résultat attendu :**
```json
{
  "success": true,
  "action": "updated",
  "message": "Commentaire sauvegardé avec succès (quantités protégées)"
}
```

### Test 2 : Vérifier tables séparées

```bash
# Commentaires dans production_comments
curl "https://68480729.ch09.pages.dev/api/comments/2025-12-11?team=2"

# Quantités dans production_data (sans commentaire)
curl "https://68480729.ch09.pages.dev/api/production/2025-12-11?team=2"
```

**Résultat attendu :**
- `production_comments` : Contient `operator_comment`
- `production_data` : Contient `quantity_produced`, `quantity_compliant` (PAS de `operator_comment`)

---

## 📋 ACTIONS PRIORITAIRES

1. ✅ **Localiser `/api/production/batch`** dans le backend
2. ✅ **Modifier l'endpoint** pour exclure `operator_comment`
3. ✅ **Tester séparation** avec saisie commentaire
4. ✅ **Vérifier** que quantités ne sont PAS écrasées
5. ✅ **Déployer** la correction

---

**PRIORITÉ ABSOLUE :** Empêcher `/api/production/batch` d'écrire `operator_comment` dans `production_data`.

**RÉSULTAT ATTENDU :** Séparation stricte :
- `production_data` : Quantités SEULEMENT
- `production_comments` : Commentaires SEULEMENT
