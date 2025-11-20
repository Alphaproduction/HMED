# 🔬 TEST v4.0.259 - Persistance downtime_minutes

## 🎯 Objectif
Vérifier que `downtime_minutes` est **correctement persisté en D1** et **ne se perd PAS après F5**.

## 🐛 Problème Corrigé
- **Symptôme** : Après F5, colonne "Durée des arrêts" affichait `0 minutes` même pour lignes justifiées
- **Cause racine** : Ligne 8051 `app.js` utilisait fallback `currentRowData.downtime_minutes=0` depuis D1
- **Solution v4.0.259** : Force utilisation `downtime_minutes` calculé (ligne 7990), **pas de fallback**

## 📋 Procédure de Test

### Test 1 : Sauvegarde avec production normale
1. ✅ Ouvrir l'application : https://3000-iz2hf3wqdmacnmfql3kqd-cc2fbc16.sandbox.novita.ai
2. ✅ Saisir quantité produite = `2400` (objectif atteint)
3. ✅ Saisir quantité conforme = `2400`
4. ✅ Observer dans Console DevTools :
   ```
   🔥🔥🔥 [v4.0.259] DOWNTIME CALCULÉ POUR PERSISTENCE:
      → hour: 07h-08h, team: 1
      → downtime_minutes: 0 min
   ```
5. ✅ F5 pour recharger
6. ✅ **ATTENDU** : Downtime reste `0 min`

### Test 2 : Sauvegarde avec arrêt production (< objectif)
1. ✅ Saisir quantité produite = `0` (arrêt total)
2. ✅ Saisir quantité conforme = `0`
3. ✅ Observer dans Console DevTools :
   ```
   🔥🔥🔥 [v4.0.259] DOWNTIME CALCULÉ POUR PERSISTENCE:
      → hour: 07h-08h, team: 1
      → downtime_minutes: 60 min
   ```
4. ✅ Observer dans Console DevTools :
   ```
   🔥🔥🔥 [v4.0.259] PAYLOAD FINAL AVANT QUEUE:
      → downtime_minutes: 60
      → quantity_produced: 0
   ```
5. ✅ F5 pour recharger
6. ✅ **ATTENDU** : Colonne "Durée arrêts" affiche `60 min` (**PAS 0 min**)

### Test 3 : Arrêt justifié + F5
1. ✅ Créer un arrêt avec production=0
2. ✅ Justifier l'arrêt (Modal → Catégorie + Raison + Durée)
3. ✅ F5 pour recharger
4. ✅ **ATTENDU** : 
   - Downtime `60 min` affiché dans tableau
   - Justification présente
   - Alertes prioritaires **contiennent** cet arrêt

### Test 4 : Logs Backend
1. ✅ Ouvrir logs PM2 : `pm2 logs webapp-dev --nostream`
2. ✅ Chercher ligne :
   ```
   ✅ [v4.0.122] Downtime reçu du frontend: 60.00 min
   ```
3. ✅ **ATTENDU** : Backend REÇOIT bien `downtime_minutes` (pas 0)

## ✅ Critères de Réussite
- [ ] Logs frontend affichent `downtime_minutes` calculé (pas 0)
- [ ] Logs frontend affichent payload avec `downtime_minutes` correct
- [ ] Logs backend affichent `downtime_minutes` reçu
- [ ] Après F5, colonne tableau affiche downtime correct (pas 0)
- [ ] Alertes prioritaires affichent downtime correct (pas 0)
- [ ] Graphiques affichent données cohérentes

## 🔍 Points de Contrôle Techniques
- **Ligne 7990 `app.js`** : `calculateDowntime()` appelé
- **Ligne 7993-7997 `app.js`** : Logs `[v4.0.259] DOWNTIME CALCULÉ`
- **Ligne 8051 `app.js`** : `downtime_minutes: downtime_minutes` (PAS de fallback)
- **Ligne 8057-8060 `app.js`** : Logs `[v4.0.259] PAYLOAD FINAL`
- **Ligne 323-326 `production.ts`** : Backend UPDATE `downtime_minutes = ?`

## 📊 Résultat Attendu
Après v4.0.259, `downtime_minutes` est **TOUJOURS persisté correctement** :
1. Frontend calcule downtime (ligne 7990)
2. Frontend envoie au backend (ligne 8051)
3. Backend sauvegarde en D1 (ligne 325)
4. Après F5, valeur D1 est correcte (pas 0)

---
**Version testée** : v4.0.259
**Date** : 2025-11-20
**Status** : ⏳ En attente de validation utilisateur
