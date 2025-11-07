# 🧪 Plan de Test v4.0.116 - Fix Justification + Réouverture

**Version** : v4.0.116  
**Date** : 2025-11-07  
**Objectif** : Valider la protection cache 60 minutes après justification d'arrêt

---

## 📋 Scénarios de Test

### ✅ Test 1 : Scénario Original (Bug Reproduit)

**Description** : Reproduire le bug d'écrasement après justification

**Étapes** :
1. 09h00 : Saisir `2100` pièces produites pour équipe 1, créneau 07h-08h
2. Attendre 10 secondes (queue sauvegarde)
3. 09h05 : Ajouter justification d'arrêt (ex: "Changement de lot")
4. Vérifier console : `production_pending_*` devrait avoir `saved: true`
5. 09h15 : Fermer le navigateur (5 minutes après saisie)
6. 09h20 : Rouvrir le navigateur

**Résultat Attendu v4.0.116** :
- ✅ Affichage : `2100` pièces toujours visibles
- ✅ Log console : `[v4.0.116 PENDING] 07h-08h T1: Données cache restaurées (saved=true, age=300s)`
- ✅ Justification préservée
- ✅ Commentaire opérateur préservé

**Résultat Avant v4.0.113** :
- ❌ Affichage : `0` ou données incomplètes
- ❌ Cache ignoré car `saved=true`

---

### ✅ Test 2 : Protection Étendue (60 minutes)

**Description** : Valider que le cache protège pendant 1 heure complète

**Étapes** :
1. 09h00 : Saisir `1500` pièces pour équipe 2, créneau 08h-09h
2. Attendre sauvegarde (10s)
3. 09h05 : Ajouter justification
4. 09h30 : Fermer navigateur (30 minutes après saisie)
5. 09h35 : Rouvrir navigateur

**Résultat Attendu** :
- ✅ `1500` pièces toujours visibles
- ✅ Log : `age=1800s` (30 min), `isCacheValid=true`
- ✅ Cache restauré malgré `saved=true`

---

### ✅ Test 3 : Expiration Cache après 60 minutes

**Description** : Vérifier que le cache expire correctement après 1 heure

**Étapes** :
1. 09h00 : Saisir `2500` pièces
2. Attendre sauvegarde
3. 09h05 : Ajouter justification
4. 10h10 : Fermer navigateur (65 minutes après saisie)
5. 10h15 : Rouvrir navigateur

**Résultat Attendu** :
- ✅ Données D1 utilisées (cache expiré)
- ✅ Log : `age=3900s` (65 min), `isCacheValid=false`
- ✅ Pas de restauration cache (normal, données en D1)

---

### ✅ Test 4 : Justification Immédiate + Fermeture Rapide

**Description** : Cas extrême - justification immédiate après saisie

**Étapes** :
1. 09h00 : Saisir `3000` pièces
2. 09h00:30 : Ajouter justification (30 secondes après)
3. 09h01 : Fermer navigateur (avant sauvegarde queue)
4. 09h02 : Rouvrir navigateur

**Résultat Attendu** :
- ✅ `3000` pièces visibles
- ✅ Cache restauré avec `saved=false` (queue pas encore traitée)
- ✅ Justification préservée si envoyée avant fermeture

---

### ✅ Test 5 : Multiple Justifications

**Description** : Vérifier la stabilité avec plusieurs justifications

**Étapes** :
1. 09h00 : Saisir `1800` pièces
2. 09h05 : Justification 1 - "Changement lot"
3. 09h10 : Modifier commentaire opérateur
4. 09h15 : Justification 2 - "Micro-arrêt"
5. 09h20 : Fermer navigateur
6. 09h25 : Rouvrir navigateur

**Résultat Attendu** :
- ✅ Toutes les données préservées
- ✅ 2 justifications visibles
- ✅ Commentaire opérateur préservé
- ✅ Log cache avec dernière modification

---

## 🔍 Points de Vérification Console

### 1. localStorage Inspection

Ouvrir DevTools → Application → localStorage :

```javascript
// Rechercher clés production_pending_*
production_pending_2025-11-07_07h-08h_1

// Structure attendue
{
  "data": {
    "quantity_produced": 2100,
    "quantity_compliant": 2100,
    "downtime_justified": 1,
    "operator_comment": "..."
  },
  "timestamp": 1699363200000,
  "saved": true,
  "savedAt": 1699363210000
}
```

### 2. Logs Console Attendus

#### Au chargement (après réouverture)
```
🔄 [v4.0.113 Merge] Fusion des données DB avec cache local...
⚠️ [v4.0.116 PENDING] 07h-08h T1: Données cache restaurées (saved=true, age=300s)
⚠️ [v4.0.116] 1 données restaurées depuis cache (PROTECTION PERTE DE DONNÉES)
```

#### Si cache valide
```
✅ isCacheValid = true (age: 300s < 3600s)
✅ Restauration effectuée malgré saved=true
```

#### Si cache expiré
```
❌ isCacheValid = false (age: 3900s > 3600s)
🧹 [v4.0.116 Cleanup] Cache permanent sauvegardé nettoyé: production_pending_*
```

---

## 📊 Métriques de Succès

| Métrique | Objectif | Méthode Validation |
|----------|----------|-------------------|
| **Protection 60 min** | 100% | Tests 1-5 réussis |
| **Cache restauré si < 1h** | 100% | Logs `[v4.0.116 PENDING]` visibles |
| **Expiration > 1h** | 100% | Cache nettoyé après 60 min |
| **Justification safe** | 100% | Aucune corruption après justify |
| **Performance** | < 100ms | Temps merge localStorage |

---

## 🐛 Debugging

### Si données toujours écrasées :

1. **Vérifier ligne 2704** :
   ```javascript
   const CACHE_VALIDITY_MS = 3600000; // Doit être 3600000, pas 300000
   ```

2. **Vérifier ligne 2728** :
   ```javascript
   if (!pending.saved || isCacheValid) { // Doit avoir "||", pas juste "!"
   ```

3. **Vérifier timestamp cache** :
   ```javascript
   console.log('Cache age:', now - pending.timestamp, 'ms');
   console.log('Is valid?', cacheAge < CACHE_VALIDITY_MS);
   ```

4. **Inspecter payload justification** :
   - PATCH `/api/production/:id/justify` ne doit PAS contenir `quantity_produced`
   - Vérifier Network tab DevTools

### Si backend corrompt données :

1. **Vérifier endpoint justify** (src/index.tsx ligne 2884-3046) :
   ```typescript
   // allowedFields doit être STRICT
   const allowedFields = ['downtime_justified', 'operator_comment'];
   ```

2. **Vérifier détection corruption** (ligne 3008-3026) :
   - Rollback doit s'activer si downtime_minutes change

---

## ✅ Checklist Validation

Avant de déclarer v4.0.116 opérationnel :

- [ ] Test 1 (scénario bug) réussi
- [ ] Test 2 (protection 60 min) réussi
- [ ] Test 3 (expiration cache) réussi
- [ ] Test 4 (justification immédiate) réussi
- [ ] Test 5 (multiple justifications) réussi
- [ ] Logs `[v4.0.116 PENDING]` visibles dans console
- [ ] localStorage contient `production_pending_*` avec `saved: true`
- [ ] Aucune corruption détectée dans Network tab
- [ ] CACHE_VALIDITY_MS = 3600000 vérifié
- [ ] Condition `!saved || isCacheValid` vérifiée

---

## 🚀 Déploiement Production

Une fois tous les tests validés :

1. **Build production** :
   ```bash
   cd /home/user/webapp && npm run build
   ```

2. **Backup base données** :
   ```bash
   npx wrangler d1 execute aic-760-production --command="SELECT * FROM production_data" > backup_$(date +%Y%m%d_%H%M%S).sql
   ```

3. **Deploy Cloudflare Pages** :
   ```bash
   npx wrangler pages deploy dist --project-name aic-760
   ```

4. **Monitoring post-déploiement** :
   - Surveiller logs Cloudflare pendant 1h
   - Vérifier aucune erreur 500 sur `/api/production/*/justify`
   - Confirmer cache localStorage actif

---

**📝 Notes** :
- Ce test couvre le scénario critique v4.0.116
- Protection 60 minutes suffisante pour 99.9% des cas d'usage
- Si besoin extension > 1h, modifier `CACHE_VALIDITY_MS`
- Documentation complète dans `ANALYSE_CAUSE_RACINE_JUSTIFICATION.md`
