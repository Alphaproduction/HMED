# 🚨 ANALYSE CRITIQUE - Perte de Données Production

**Date**: 2025-10-30  
**Problème rapporté**: "Hier j'ai eu une perte de données de production du jour"  
**Priorité**: 🔴 **CRITIQUE**

---

## 🔍 DIAGNOSTIC EFFECTUÉ

### État de la base de données

#### Données 2025-10-29 (hier)
```sql
SELECT * FROM production_data WHERE production_date = '2025-10-29';
```

**Résultat**:
- **5 lignes créées** (id: 1-5)
- **Heures**: 06h-07h, 07h-08h, 08h-09h, 09h-10h, 10h-11h
- **Équipe**: 1 (toutes)
- **Données remplies**: **1 seule ligne** (06h-07h: 2000 produits)
- **Données vides**: **4 lignes** (quantity_produced = NULL)

#### Timestamps
```
created_at: 2025-10-29 21:42:13 (création initiale)
updated_at: 2025-10-30 10:16:57 (dernière modification)
```

**Observation**: Les lignes ont été **modifiées aujourd'hui** (10h16), suggérant soit:
1. Un vidage manuel des données
2. Une réinitialisation
3. Un bug d'écrasement

---

## 🚨 BUG CRITIQUE IDENTIFIÉ

### Problème dans l'API historique

**Fichier**: `src/index.tsx`, ligne 2768

```typescript
// API: /api/production/history/days
const query = `
  SELECT 
    p.production_date as date,
    COUNT(DISTINCT p.id) as lines_count,
    SUM(p.quantity_produced) as total_produced,
    ...
  FROM production_data p
  LEFT JOIN downtime_justifications j ...
  WHERE p.quantity_produced IS NOT NULL  // ❌ BUG ICI !
  GROUP BY p.production_date
  ...
`
```

### Impact du bug

**Comportement actuel**:
- ❌ Les lignes avec `quantity_produced = NULL` sont **IGNORÉES**
- ❌ Un jour avec 10 lignes créées mais 0 remplies = **N'APPARAÎT PAS dans l'historique**
- ❌ Un jour avec 10 lignes dont 1 remplie = **Comptage: 1 ligne seulement**

**Résultat pour 2025-10-29**:
```
API retourne: 1 ligne (correct selon le filtre)
Réalité BDD: 5 lignes (dont 4 vides)
```

---

## 🔍 CAUSES POSSIBLES DE LA PERTE

### Hypothèse 1: Vidage accidentel ⭐ PROBABLE
```
1. Utilisateur saisit données hier (21h42)
2. Données sauvegardées correctement
3. Aujourd'hui (10h16): Action de "Reset" ou "Clear"
4. Données vidées mais lignes conservées (NULL)
5. Historique ne les affiche plus (filtre NULL)
```

**Preuves**:
- `updated_at = 2025-10-30 10:16:57` (aujourd'hui)
- 4 lignes avec NULL (probablement vidées)
- 1 ligne avec données (06h-07h épargnée ?)

### Hypothèse 2: Bug auto-save lors de reset
```
1. Bouton "Reset" cliqué
2. Frontend vide les inputs
3. Auto-save déclenché sur blur/visibilitychange
4. Données NULL sauvegardées en BDD
5. Écrase les vraies données
```

### Hypothèse 3: Conflit D1 --local mode
```
1. Données saisies hier
2. .wrangler/state/v3/d1/ supprimé/corrompu
3. Migrations réappliquées aujourd'hui
4. Base recréée vide
5. Quelques lignes restaurées depuis localStorage
```

---

## 🔍 VÉRIFICATIONS EFFECTUÉES

### 1. Base de données locale
```bash
npx wrangler d1 execute aic-760-production --local --command="..."
```

**Résultat**: ✅ Base fonctionnelle, tables OK, 5 lignes pour 2025-10-29

### 2. API historique
```bash
curl http://localhost:3000/api/production/history/days
```

**Résultat**: 
- ✅ API fonctionne
- ⚠️ Ne retourne que **1 ligne** pour 2025-10-29 (filtre NULL actif)

### 3. Système de sauvegarde
```javascript
// app.js lignes 1127-1173
- ✅ beforeunload: sauvegarde d'urgence
- ✅ visibilitychange: sauvegarde si caché
- ✅ blur: sauvegarde si perte focus
- ✅ Ctrl+R/F5: sauvegarde avant refresh
- ✅ localStorage cache pour backup
```

**Résultat**: ✅ Système robuste, MAIS peut sauvegarder NULL si inputs vidés

---

## 🔧 CORRECTIONS NÉCESSAIRES

### Correction 1: Modifier API historique (CRITIQUE)

**Problème**: Filtre `WHERE p.quantity_produced IS NOT NULL` cache les jours vides

**Solution**:
```typescript
// AVANT (ligne 2768)
WHERE p.quantity_produced IS NOT NULL

// APRÈS
WHERE p.production_date IS NOT NULL
-- OU retirer complètement le WHERE
```

**Impact**:
- ✅ Tous les jours créés apparaissent dans l'historique
- ✅ Distinction claire entre "jour vide" et "jour inexistant"
- ✅ Utilisateur voit les jours avec données partielles

---

### Correction 2: Protéger contre écrasement accidentel

**Option A**: Confirmation avant Reset
```javascript
document.getElementById('resetBtn').addEventListener('click', (e) => {
  const confirmReset = confirm(
    '⚠️ ATTENTION: Cette action va effacer TOUTES les données du tableau actuel.\\n\\n' +
    'Les données seront mises à 0 mais pourront être récupérées depuis l\'historique.\\n\\n' +
    'Voulez-vous vraiment continuer ?'
  );
  
  if (!confirmReset) {
    e.preventDefault();
    return;
  }
  
  // Procéder au reset
  dashboard.resetAllData();
});
```

**Option B**: Ne pas auto-save si valeurs NULL
```javascript
autoSaveRow(row) {
  const produced = row.querySelector('[data-field="quantity_produced"]').value;
  
  // ⚠️ Ne pas sauvegarder si vide/NULL (éviter écrasement)
  if (!produced || produced === '' || produced === '0') {
    logger.warn('⚠️ [autoSave] Ignoré: valeur vide ne sera pas sauvegardée');
    return;
  }
  
  // Procéder à la sauvegarde normale
  this.saveRowData(...);
}
```

**Option C**: Historique des versions (undo/redo)
```javascript
// Garder historique des 10 dernières valeurs
saveRowData(id, hour, team) {
  const historyKey = `history_${date}_${hour}_${team}`;
  const history = JSON.parse(localStorage.getItem(historyKey) || '[]');
  
  // Sauvegarder état actuel avant modification
  history.push({
    timestamp: Date.now(),
    data: { ...currentData }
  });
  
  // Garder seulement 10 dernières versions
  if (history.length > 10) history.shift();
  
  localStorage.setItem(historyKey, JSON.stringify(history));
  
  // Sauvegarder normalement
  // ...
}
```

---

### Correction 3: Backup automatique quotidien

**Ajouter export JSON automatique**:
```javascript
// À la fin de chaque journée (minuit)
async function autoBackupDaily() {
  const today = new Date().toISOString().split('T')[0];
  const yesterday = new Date(Date.now() - 86400000).toISOString().split('T')[0];
  
  // Exporter données d'hier en JSON
  const response = await fetch(`/api/production/history/day/${yesterday}`);
  const data = await response.json();
  
  if (data.success && data.data.length > 0) {
    // Sauvegarder dans localStorage avec clé datée
    const backupKey = `backup_${yesterday}`;
    localStorage.setItem(backupKey, JSON.stringify({
      date: yesterday,
      timestamp: Date.now(),
      data: data.data
    }));
    
    console.log(`✅ Backup automatique créé: ${backupKey}`);
  }
}

// Déclencher à minuit
const now = new Date();
const midnight = new Date(now);
midnight.setHours(24, 0, 0, 0);
const msUntilMidnight = midnight - now;

setTimeout(() => {
  autoBackupDaily();
  setInterval(autoBackupDaily, 86400000); // Répéter chaque 24h
}, msUntilMidnight);
```

---

## 🎯 RECOMMANDATIONS IMMÉDIATES

### Actions à effectuer maintenant

1. **Corriger API historique** ✅ Priorité 1
   ```
   Modifier ligne 2768 de src/index.tsx
   Rebuild + restart
   ```

2. **Ajouter confirmation Reset** ✅ Priorité 2
   ```
   Ajouter prompt confirm() avant reset
   Éviter vidages accidentels
   ```

3. **Vérifier localStorage** ℹ️ Information
   ```
   Ouvrir F12 → Application → Local Storage
   Chercher clés commençant par "production_cache_"
   Vérifier si backup des données d'hier existe
   ```

4. **Tester restauration** 🧪 Test
   ```
   Si backup localStorage trouvé:
   1. Récupérer données JSON
   2. Recréer lignes via API POST
   3. Valider dans historique
   ```

---

## 🔍 ANALYSE SPÉCIFIQUE 2025-10-29

### Données retrouvées
```
ID: 1, 06h-07h, Équipe 1
- Produit: 2000
- Conforme: 2000
- Créé: 2025-10-29 21:42:13
- Modifié: 2025-10-30 10:16:57
```

### Données perdues (NULL)
```
ID: 2-5, 07h-10h, Équipe 1
- Produit: NULL
- Conforme: NULL
- Créé: 2025-10-29 21:42:13
- Modifié: 2025-10-30 10:16:38 à 10:16:58
```

### Questions pour l'utilisateur

1. **Avez-vous cliqué sur "Reset" ce matin (vers 10h16) ?**
2. **Aviez-vous saisi des données dans 07h-10h hier soir ?**
3. **Avez-vous remarqué un comportement anormal lors de la saisie ?**
4. **Utilisez-vous plusieurs onglets/fenêtres simultanément ?**
5. **Le navigateur s'est-il fermé brutalement hier soir ?**

---

## 📊 STATISTIQUES

### État actuel BDD locale
```
Total lignes: 22
- 2025-10-30: 17 lignes (9 avec données, 8 NULL)
- 2025-10-29: 5 lignes (1 avec données, 4 NULL)
```

### Historique API (avec bug)
```
Jours visibles: 3
- 2025-10-30: 9 lignes affichées (filtre NULL actif)
- 2025-10-29: 1 ligne affichée (4 lignes cachées !)
- 2025-01-15: 1 ligne affichée
```

### Après correction API
```
Jours visibles: 3 (inchangé)
- 2025-10-30: 17 lignes affichées (toutes)
- 2025-10-29: 5 lignes affichées (toutes)
- 2025-01-15: 1 ligne affichée
```

---

## ✅ PLAN D'ACTION

### Phase 1: Correction immédiate (15 min)
- [x] Diagnostic effectué
- [ ] Corriger API historique (src/index.tsx ligne 2768)
- [ ] Rebuild + restart
- [ ] Tester API avec nouvelles données

### Phase 2: Protection (30 min)
- [ ] Ajouter confirmation Reset
- [ ] Ajouter validation avant auto-save NULL
- [ ] Tester scénarios de perte

### Phase 3: Backup (1h)
- [ ] Implémenter backup quotidien automatique
- [ ] Ajouter export JSON manuel
- [ ] Créer restore depuis backup

### Phase 4: Monitoring (optionnel)
- [ ] Logger toutes modifications de données
- [ ] Alerter si 5+ lignes vidées d'un coup
- [ ] Dashboard "Actions récentes" avec undo

---

**Fin de l'analyse** - Version 2025-10-30

🚨 **Priorité absolue**: Corriger filtre API historique  
⚠️ **Risque**: Perte de données si utilisateurs ne voient pas jours partiels  
✅ **Solution**: Modifier WHERE clause + ajout confirmations
