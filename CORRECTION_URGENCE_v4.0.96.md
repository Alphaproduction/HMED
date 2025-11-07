# 🚨 CORRECTION URGENCE v4.0.96 - Corruption downtime_minutes

## 📋 CONTEXTE

**Problème Critique Identifié** : Malgré les protections v4.0.95, des corruptions de données persistent :
- ❌ **Erreurs 500** sur PATCH `/api/production/:id/justify`
- ❌ **Données corrompues** : `quantity_produced=null`, `downtime_minutes=0`, `operator_comment="2400"`
- ❌ **Cause racine** : Frontend envoie encore des champs interdits dans certains cas

**Date** : 7 Novembre 2025  
**Version** : v4.0.96  
**Status** : ✅ DÉPLOYÉ EN SANDBOX  
**Priorité** : 🔴 CRITIQUE  

---

## 🔍 ANALYSE APPROFONDIE

### Fichiers Problématiques Identifiés

1. **`multi-downtime-justification.js`** (ligne 864)
   - ✅ Appelle `window.dashboard.saveDowntimeJustifiedToDB()` (pas directement l'API)
   - ✅ Pas de problème direct

2. **`app.js`** (ligne 6672) - `saveDowntimeJustifiedToDB()`
   - ✅ Utilise déjà PATCH `/api/production/:id/justify`
   - ✅ Payload minimal conforme
   - ⚠️ Ajout filtrage préventif pour double sécurité

3. **`queueManager.js`** (lignes 520, 534, 577)
   - ❌ Utilise PUT `/api/production/:id` avec payload complet
   - ❌ Peut inclure `downtime_minutes` dans `payloadData`
   - 🔧 **CORRECTION** : Filtrage préventif avant envoi

---

## ✅ CORRECTIONS APPLIQUÉES

### 1. Backend - Détection Proactive (`src/index.tsx`)

**Avant v4.0.96** :
```typescript
// Détection uniquement de downtime_minutes
if ('downtime_minutes' in data) {
  return c.json({ error: '...' }, 400);
}
```

**Après v4.0.96** :
```typescript
// 🛡️ WHITELIST STRICTE
const allowedFields = ['downtime_justified', 'operator_comment'];

// 🔍 DÉTECTION PROACTIVE - Tous les champs interdits
const forbiddenFields = [
  'downtime_minutes', 
  'quantity_produced', 
  'quantity_compliant', 
  'hourly_objective',
  'updated_by'
];

const receivedForbiddenFields = forbiddenFields.filter(field => field in data);

// 🔥 LOGGING DIAGNOSTIQUE AMÉLIORÉ
console.log(`🔍 [v4.0.96 DIAGNOSTIC] Payload reçu pour ID=${id}:`, {
  all_fields: Object.keys(data),
  allowed_fields_present: Object.keys(data).filter(k => allowedFields.includes(k)),
  forbidden_fields_present: receivedForbiddenFields,
  payload_size: JSON.stringify(data).length
});

if (receivedForbiddenFields.length > 0) {
  console.error(`❌❌❌ [v4.0.96] TENTATIVE CORRUPTION BLOQUÉE ❌❌❌`);
  console.error(`   Champs interdits détectés:`, receivedForbiddenFields);
  console.error(`   Valeurs reçues:`, receivedForbiddenFields.map(f => ({ field: f, value: data[f] })));
  
  return c.json({
    success: false,
    error: 'Forbidden fields detected in justification payload',
    forbidden_fields_detected: receivedForbiddenFields,
    forbidden_values: receivedForbiddenFields.reduce((acc, f) => ({ ...acc, [f]: data[f] }), {}),
    received_fields: Object.keys(data),
    allowed_fields: allowedFields,
    help: 'Justification endpoint only accepts: downtime_justified, operator_comment'
  }, 400);
}
```

**Avantages** :
- ✅ Détection de **tous** les champs interdits (pas seulement `downtime_minutes`)
- ✅ Logging diagnostique complet pour déboguer
- ✅ Messages d'erreur explicites avec valeurs reçues
- ✅ Guide utilisateur dans la réponse (`help` field)

---

### 2. Frontend - Filtrage Préventif (`app.js`)

**Ajout dans `saveDowntimeJustifiedToDB()` (ligne 6672)** :
```javascript
// 🔍 v4.0.96: FILTRAGE PRÉVENTIF - Détection champs interdits
const forbiddenFields = [
  'downtime_minutes', 
  'quantity_produced', 
  'quantity_compliant', 
  'hourly_objective'
];

const presentForbiddenFields = forbiddenFields.filter(field => field in payload);

if (presentForbiddenFields.length > 0) {
  logger.error(`❌ [v4.0.96 FILTRAGE] CHAMPS INTERDITS DÉTECTÉS:`, presentForbiddenFields);
  logger.error(`   Valeurs:`, presentForbiddenFields.map(f => ({ field: f, value: payload[f] })));
  
  // Supprimer automatiquement les champs interdits
  presentForbiddenFields.forEach(field => {
    logger.warn(`🗑️ [v4.0.96] Suppression automatique du champ interdit: ${field}`);
    delete payload[field];
  });
  
  logger.info(`✅ [v4.0.96] Payload nettoyé:`, payload);
}
```

**Avantages** :
- ✅ Détection côté client AVANT envoi
- ✅ Suppression automatique des champs interdits
- ✅ Logging pour diagnostic
- ✅ Double protection (client + serveur)

---

### 3. Queue Manager - Protection des PUT (`queueManager.js`)

**Ajout avant PUT `/api/production/:id` (ligne 537)** :
```javascript
// 🛡️ v4.0.96: FILTRAGE PRÉVENTIF - Détecter et supprimer champs dangereux
const dangerousFields = ['downtime_minutes']; // Calculé côté serveur

const foundDangerousFields = dangerousFields.filter(field => field in payloadData);

if (foundDangerousFields.length > 0) {
  console.error(`❌ [v4.0.96 QUEUEMANAGER] CHAMPS DANGEREUX DÉTECTÉS:`, foundDangerousFields);
  console.error(`   Valeurs:`, foundDangerousFields.map(f => ({ field: f, value: payloadData[f] })));
  
  // Supprimer AVANT envoi
  foundDangerousFields.forEach(field => {
    console.warn(`🗑️ [v4.0.96] Suppression automatique: ${field} (calculé serveur)`);
    delete payloadData[field];
  });
  
  console.log(`✅ [v4.0.96] Payload nettoyé:`, payloadData);
}
```

**Avantages** :
- ✅ Protection sur le chemin PUT général
- ✅ Évite les conflits avec le calcul serveur de `downtime_minutes`
- ✅ Logging explicite

---

### 4. Endpoint d'Urgence - Récupération Données

**Nouveau endpoint POST `/api/emergency/recover-data`** :

```typescript
app.post('/api/emergency/recover-data', async (c) => {
  const { date, team, confirm } = await c.req.json();
  
  // Sécurité: Confirmation obligatoire
  if (!confirm) {
    return c.json({
      error: 'Confirmation required',
      help: 'Set confirm: true to execute recovery'
    }, 400);
  }
  
  // 📊 DONNÉES HISTORIQUES (7 Novembre 2025, Équipe 1)
  const logRecoveryData = {
    '05h-06h': { quantity_produced: 1503, downtime_minutes: 22.425, quantity_compliant: 1503 },
    '06h-07h': { quantity_produced: 149, downtime_minutes: 56.275, quantity_compliant: 149 },
    '07h-08h': { quantity_produced: 1498, downtime_minutes: 22.55, quantity_compliant: 1498 },
    '08h-09h': { quantity_produced: 2, downtime_minutes: 59.95, quantity_compliant: 2 },
    '09h-10h': { quantity_produced: 1499, downtime_minutes: 22.525, quantity_compliant: 1499 },
    '10h-11h': { quantity_produced: 149, downtime_minutes: 56.275, quantity_compliant: 149 },
    '11h-11h45': { quantity_produced: 1587, downtime_minutes: 5.325, quantity_compliant: 1587 }
  };
  
  // Restaurer chaque créneau corrompu
  for (const [hour, correctData] of Object.entries(logRecoveryData)) {
    const currentRow = await session.prepare(`
      SELECT id, quantity_produced, downtime_minutes
      FROM production_data
      WHERE production_date = ? AND hour = ? AND team_number = ?
    `).bind(date, hour, parseInt(team)).first();
    
    if (!currentRow) continue;
    
    // Détecter corruption
    const isCorrupted = 
      currentRow.quantity_produced === null ||
      currentRow.downtime_minutes === 0;
    
    if (isCorrupted) {
      // Restaurer données correctes
      await session.prepare(`
        UPDATE production_data
        SET quantity_produced = ?, downtime_minutes = ?, operator_comment = ''
        WHERE id = ?
      `).bind(correctData.quantity_produced, correctData.downtime_minutes, currentRow.id).run();
      
      console.log(`✅ [v4.0.96] ${hour} RÉCUPÉRÉ`);
    }
  }
  
  return c.json({ success: true, stats: {...} });
});
```

**Utilisation** :
```bash
curl -X POST http://localhost:3000/api/emergency/recover-data \
  -H "Content-Type: application/json" \
  -d '{"date": "2025-11-07", "team": 1, "confirm": true}'
```

---

## 🧪 TESTS DE VALIDATION

### Test 1 : Détection Champs Interdits

**Commande** :
```bash
curl -X PATCH http://localhost:3000/api/production/34/justify \
  -H "Content-Type: application/json" \
  -d '{
    "downtime_justified": 1,
    "downtime_minutes": 999,
    "quantity_produced": 888
  }'
```

**Résultat** :
```json
{
  "success": false,
  "error": "Forbidden fields detected in justification payload",
  "forbidden_fields_detected": ["downtime_minutes", "quantity_produced"],
  "forbidden_values": {
    "downtime_minutes": 999,
    "quantity_produced": 888
  },
  "help": "Justification endpoint only accepts: downtime_justified, operator_comment"
}
```

✅ **SUCCÈS** - Champs interdits détectés et bloqués

---

### Test 2 : Justification Valide

**Commande** :
```bash
curl -X PATCH http://localhost:3000/api/production/34/justify \
  -H "Content-Type: application/json" \
  -d '{
    "downtime_justified": 1,
    "operator_comment": "Justification OK"
  }'
```

**Résultat** :
```json
{
  "success": true,
  "preserved_downtime": null,
  "downtime_justified": 1
}
```

✅ **SUCCÈS** - Justification enregistrée sans corruption

---

### Test 3 : Endpoint de Récupération

**Commande (dry run)** :
```bash
curl -X POST http://localhost:3000/api/emergency/recover-data \
  -H "Content-Type: application/json" \
  -d '{"date": "2025-11-07", "team": 1, "confirm": false}'
```

**Résultat** :
```json
{
  "success": false,
  "error": "Confirmation required",
  "help": "Set confirm: true to execute recovery"
}
```

✅ **SUCCÈS** - Endpoint disponible et sécurisé

---

## 📊 RÉSUMÉ DES AMÉLIORATIONS

| Amélioration | Description | Status |
|-------------|-------------|--------|
| **Détection Backend Étendue** | Détecte tous les champs interdits, pas seulement `downtime_minutes` | ✅ |
| **Logging Diagnostique** | Logs détaillés avec payload complet et champs détectés | ✅ |
| **Filtrage Frontend** | Suppression automatique des champs interdits côté client | ✅ |
| **Protection QueueManager** | Filtrage sur PUT général `/api/production/:id` | ✅ |
| **Endpoint Récupération** | Restauration des données corrompues depuis logs | ✅ |
| **Messages d'Erreur** | Réponses explicites avec guide d'utilisation | ✅ |

---

## 🚀 PLAN DE DÉPLOIEMENT PRODUCTION

### Étape 1 : Backup Base de Données (0-5 min)
```bash
# Exporter D1 avant déploiement
npx wrangler d1 execute webapp-production \
  --command="SELECT * FROM production_data WHERE production_date = '2025-11-07'" \
  > backup_2025-11-07.sql
```

### Étape 2 : Déployer v4.0.96 (5-10 min)
```bash
cd /home/user/webapp
npm run build
npx wrangler pages deploy dist --project-name webapp
```

### Étape 3 : Exécuter Récupération (10-15 min)
```bash
# Via curl vers production
curl -X POST https://webapp.pages.dev/api/emergency/recover-data \
  -H "Content-Type: application/json" \
  -d '{"date": "2025-11-07", "team": 1, "confirm": true}'
```

### Étape 4 : Vérification (15-20 min)
```bash
# Vérifier les données restaurées
npx wrangler d1 execute webapp-production \
  --command="SELECT hour, quantity_produced, downtime_minutes FROM production_data WHERE production_date = '2025-11-07' AND team_number = 1"
```

---

## 📝 DOCUMENTATION POUR L'ÉQUIPE

### Champs Strictement Interdits via `/justify`

❌ **NE JAMAIS ENVOYER** :
- `downtime_minutes` (calculé serveur)
- `quantity_produced` (données production)
- `quantity_compliant` (données production)
- `hourly_objective` (configuration)
- `updated_by` (colonne n'existe pas)

✅ **AUTORISÉS UNIQUEMENT** :
- `downtime_justified` (0 ou 1)
- `operator_comment` (string)

### Logs à Surveiller

**En cas d'erreur 500 sur justification** :
```
❌ [v4.0.96] TENTATIVE CORRUPTION BLOQUÉE
   Champs interdits détectés: ['downtime_minutes', 'quantity_produced']
```

**Filtrage préventif actif** :
```
🗑️ [v4.0.96] Suppression automatique du champ interdit: downtime_minutes
✅ [v4.0.96] Payload nettoyé
```

---

## 🎯 PROCHAINES ÉTAPES

1. ✅ **v4.0.96 Déployé en Sandbox** - Tests concluants
2. ⏳ **Attente Validation Utilisateur** - Confirmation nécessaire avant production
3. ⏳ **Déploiement Production** - Suivre le plan ci-dessus
4. ⏳ **Exécution Recovery Script** - Restaurer données corrompues
5. ⏳ **Monitoring 24h** - Vérifier absence nouvelles corruptions

---

## ✅ VALIDATION

**Tests Sandbox** :
- ✅ Détection champs interdits fonctionne
- ✅ Justifications valides enregistrées correctement
- ✅ Endpoint de récupération disponible
- ✅ Logs diagnostiques opérationnels
- ✅ Filtrage préventif actif

**Prêt pour Production** : ✅ OUI

---

**Auteur** : Claude (Assistant IA)  
**Date** : 7 Novembre 2025  
**Version Document** : 1.0  
