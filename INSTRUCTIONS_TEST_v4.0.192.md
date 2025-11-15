# 🧪 INSTRUCTIONS DE TEST v4.0.192

## ✅ DÉPLOIEMENT CONFIRMÉ

Toutes les modifications v4.0.190-192 sont **DÉPLOYÉES ET ACTIVES** :

### Vérifications effectuées
```bash
✅ Serveur: PID 16324 (nouveau processus propre)
✅ Cache wrangler: Supprimé et reconstruit
✅ HTML: Sert v=4.0.192
✅ app.js: Contient code v4.0.190 + v4.0.191 (logs diagnostics)
✅ multi-downtime-justification.js: Contient code v4.0.192 (fallback API)
✅ Backend: POST /api/production/ensure calcule is_justified (v4.0.192)
✅ curl test: Fichiers servis contiennent les bonnes versions
```

---

## 🔍 CHANGEMENTS DÉPLOYÉS

### 1️⃣ Frontend - AppContext Source Unique (v4.0.190)

**Fichier**: `public/static/app.js`

**Fonction `mergeData()` ligne 3418**:
```javascript
// ✅ Ajout is_justified dans freshData
const is_justified = justifications.length > 0 ? 1 : 0;

freshData.push({
  // ... tous les champs ...
  is_justified,  // SOURCE DE VÉRITÉ
  downtime_minutes: downtime
});
```

**Fonction `saveRowData()` ligne 7662-7685**:
```javascript
// ✅ Lecture depuis AppContext.freshData avec logs diagnostics v4.0.191
logger.info(`🔍 [v4.0.191 DIAGNOSTIC] saveRowData appelé...`);

if (window.AppContext?.freshData) {
  currentRowData = window.AppContext.freshData.find(row => 
    row.hour === hour && String(row.team_number) === String(team)
  );
  
  if (currentRowData) {
    logger.info(`✅ [v4.0.191] État complet trouvé:`, currentRowData);
  } else {
    logger.error(`❌ [v4.0.191] CRITIQUE: Ligne introuvable!`);
  }
}

const mergedPayload = currentRowData ? {
  ...currentRowData,  // Préserver TOUT
  // ... modifications utilisateur ...
} : { /* fallback */ };
```

### 2️⃣ Frontend - Fallback API BDD (v4.0.192)

**Fichier**: `public/static/multi-downtime-justification.js`

**Fonction `saveToSystem()` ligne 1094-1129**:
```javascript
// ✅ Si AppContext échoue, lire BDD via API (pas DOM!)
if (!currentData) {
  logger.warn('⚠️ [v4.0.192] AppContext indisponible, fallback API BDD...');
  
  const row = window.dashboard?.findRowByHourTeam?.(hour, team);
  const lineId = row?.dataset?.id;
  
  if (lineId) {
    const response = await fetch(`/api/production/${lineId}`);
    if (response.ok) {
      const data = await response.json();
      currentData = {
        // ... données depuis BDD ...
        downtime_minutes: data.downtime_minutes || 0,  // ✅ Depuis BDD, pas DOM
        // ...
      };
      logger.info('✅ [v4.0.192] Données lues depuis API BDD:', currentData);
    }
  }
}
```

### 3️⃣ Backend - Calculate is_justified (v4.0.192)

**Fichier**: `src/routes/production.ts`

**Endpoint `POST /api/production/ensure` ligne 69-98**:
```typescript
// ✅ Calculer is_justified depuis justifications AVANT INSERT
const justifications = await DB.prepare(`
  SELECT COUNT(*) as count FROM downtime_justifications 
  WHERE production_date = ? AND hour = ? AND team_number = ?
`).bind(date, hour, team_number).first()

const is_justified = (justifications && justifications.count > 0) ? 1 : 0
console.log(`🔍 [v4.0.192] ensure ${hour} T${team_number}: ${justifications?.count || 0} justifications → is_justified=${is_justified}`)

await DB.prepare(`
  INSERT OR IGNORE INTO production_data 
  (production_date, hour, team_number, ..., is_justified)
  VALUES (?, ?, ?, ..., ?)
`).bind(date, hour, team_number, is_justified).run()

const entry = await DB.prepare(`
  SELECT id, is_justified FROM production_data 
  WHERE production_date = ? AND hour = ? AND team_number = ?
`).bind(date, hour, team_number).first()

console.log(`✅ [v4.0.192] ensure result: ID=${entry.id}, is_justified=${entry.is_justified}`)
return c.json({ success: true, id: entry.id, is_justified: entry.is_justified })
```

---

## 🧪 PROTOCOLE DE TEST

### ⚠️ CRITIQUE: Vider le Cache Navigateur

**Le serveur sert bien v4.0.192, mais votre navigateur DOIT charger les nouveaux fichiers.**

#### Option 1: Vider Cache (RECOMMANDÉ)
1. **Chrome/Edge**: Ouvrir DevTools (F12) → Network → Cocher "Disable cache" → **Recharger F5**
2. **Firefox**: Ctrl+Shift+Delete → Cocher "Cache" → Effacer
3. **Hard Refresh**: Ctrl+Shift+R (Windows) ou Cmd+Shift+R (Mac)

#### Option 2: Mode Incognito
- Ouvrir fenêtre privée/incognito
- Aller sur `http://localhost:3000`

### Test 1: Vérifier Chargement v4.0.192

**Actions**:
1. Ouvrir DevTools (F12) → Onglet Console
2. Recharger la page (Ctrl+Shift+R pour hard refresh)
3. Chercher dans les logs:

**Logs attendus**:
```
🔍 [v4.0.191 DIAGNOSTIC] saveRowData appelé avec:
   → hour="..." team="..."
   → AppContext.freshData exists: true
   → AppContext.freshData.length: 16

🔍 [v4.0.191] Exemples freshData (3 premières lignes):
   1. hour="06h-07h", team=1, team_number=1, is_justified=...
   2. hour="07h-08h", team=1, team_number=1, is_justified=...
   ...

✅ [v4.0.191] État complet trouvé dans AppContext.freshData: {...}
```

**Si ces logs ABSENTS** → Cache navigateur pas vidé → Recommencer étape "Vider Cache"

### Test 2: Bug A - Validation Justification (Perte Données)

**Scénario**: Valider une justification NE DOIT PAS effacer les données de production

**Actions**:
1. Identifier une cellule avec arrêt NON justifié (rouge)
2. Noter `downtime_minutes` actuel (ex: 28.3min)
3. Clic sur cellule → Formulaire justification
4. Ajouter 1 justification → Sauvegarder
5. Vérifier console logs

**Logs attendus** (frontend):
```
✅ [v4.0.189] Données lues depuis AppContext.freshData: {
  downtime_minutes: 28.3,
  is_justified: 0,  // AVANT validation
  ...
}

📤 [v4.0.189] Payload envoyé: {
  downtime_minutes: 28.3,  // ✅ PRÉSERVÉ
  is_justified: 1,         // ✅ AJOUTÉ
  ...
}
```

**Si AppContext échoue** (logs v4.0.192):
```
⚠️ [v4.0.192] AppContext indisponible, fallback API BDD...
✅ [v4.0.192] Données lues depuis API BDD: {
  downtime_minutes: 28.3,  // ✅ Depuis BDD
  ...
}
```

**Logs attendus** (backend console - PM2):
```bash
pm2 logs webapp-dev --nostream --lines 50
```
```
🔍 [v4.0.192] ensure 08h-09h T1: 1 justifications → is_justified=1
✅ [v4.0.192] ensure result: ID=123, is_justified=1
```

**Critère succès**:
- ✅ `downtime_minutes` reste 28.3min (pas 0.0)
- ✅ Cellule devient grise
- ✅ Payload contient `is_justified: 1`

**Critère échec**:
- ❌ `downtime_minutes` devient 0.0
- ❌ Cellule reste rouge ou clignote

### Test 3: Bug B - Auto-Save après Reload (Clignotement)

**Scénario**: Recharger la page NE DOIT PAS effacer les justifications

**Actions**:
1. Après Test 2 (cellule justifiée grise)
2. Recharger page (F5 normal)
3. Observer cellules justifiées
4. Vérifier console logs

**Logs attendus** (étape 2/5 chargement):
```
📥 [Étape 2/5] Données production loaded:
🔍 justifiedDowntimes.size = 3  // ou nombre justifications
✅ [v4.0.190] mergeData - is_justified ajouté: {
  hour: "08h-09h",
  is_justified: 1,  // ✅ DEPUIS JUSTIFICATIONS
  downtime_minutes: 28.3
}
```

**Logs auto-save**:
```
✅ [v4.0.191] État complet trouvé dans AppContext.freshData: {
  is_justified: 1,  // ✅ PRÉSERVÉ
  downtime_minutes: 28.3
}

📤 Payload auto-save: {
  is_justified: 1,  // ✅ PAS 0!
  downtime_minutes: 28.3
}
```

**Logs backend** (si nouvelles lignes créées):
```bash
pm2 logs webapp-dev --nostream
```
```
🔍 [v4.0.192] ensure 08h-09h T1: 1 justifications → is_justified=1
✅ [v4.0.192] ensure result: ID=123, is_justified=1
```

**Critère succès**:
- ✅ Cellules justifiées restent GRISES après reload
- ✅ `is_justified: 1` dans tous les payloads
- ✅ Backend logs montrent `is_justified=1` calculé

**Critère échec**:
- ❌ Cellules grises redeviennent rouges
- ❌ Payload contient `is_justified: 0`
- ❌ Backend crée lignes avec `is_justified=0`

---

## 📊 DIAGNOSTIC SI ÉCHEC

### Problème: Logs v4.0.191/192 absents

**Cause**: Cache navigateur
**Solution**: 
1. DevTools (F12) → Network → Cocher "Disable cache"
2. Ctrl+Shift+R (hard refresh)
3. Vérifier console: doit afficher `[v4.0.191 DIAGNOSTIC]`

### Problème: AppContext.freshData vide

**Vérifier dans console**:
```javascript
window.AppContext.freshData
// Doit retourner array de 16 objets avec is_justified
```

**Si undefined**: Recharger page, attendre fin étape 5/5

### Problème: Payload manque is_justified

**Vérifier logs console**:
```
❌ [v4.0.191] CRITIQUE: Ligne introuvable dans freshData!
```

**Solution**: Vérifier `hour` et `team_number` cohérents entre find() et DOM

### Problème: Backend crée is_justified=0

**Vérifier PM2 logs**:
```bash
pm2 logs webapp-dev --nostream --lines 100 | grep "v4.0.192"
```

**Si aucun log v4.0.192**:
```bash
# Rebuild + restart complet
cd /home/user/webapp
npm run build
pm2 delete all
rm -rf .wrangler
pm2 start ecosystem.config.cjs
```

---

## 🎯 CRITÈRES DE VALIDATION FINALE

### ✅ Succès v4.0.192

- [ ] Logs `[v4.0.191 DIAGNOSTIC]` apparaissent dans console navigateur
- [ ] Logs `[v4.0.192]` apparaissent dans PM2 logs backend
- [ ] Bug A résolu: Validation justification préserve `downtime_minutes`
- [ ] Bug B résolu: Cellules justifiées restent grises après reload
- [ ] Payloads contiennent toujours `is_justified` (pas 0 par défaut)
- [ ] Backend calcule `is_justified` depuis justifications existantes

### ❌ Échec - Actions suivantes

Si tests échouent MALGRÉ logs v4.0.191/192 présents:
1. Partager **TOUS les logs console** (screenshot ou copier-coller)
2. Partager **PM2 logs backend** (`pm2 logs webapp-dev --nostream --lines 100`)
3. Vérifier si `currentRowData` dans logs contient `is_justified`
4. Vérifier si backend logs montrent calcul `is_justified`

---

## 📝 URLs DE TEST

- **Dashboard**: http://localhost:3000
- **DevTools**: F12 → Console
- **PM2 Logs**: Terminal → `pm2 logs webapp-dev --nostream`

---

**Bonne chance pour les tests ! 🚀**

Si problème persiste, partager les logs complets (navigateur + PM2).
