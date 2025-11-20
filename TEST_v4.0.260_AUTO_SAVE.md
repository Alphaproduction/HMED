# 🔬 TEST v4.0.260 - Sauvegarde Automatique Après Justification

## 🎯 Objectif
Vérifier que **après validation d'une justification**, le bouton **💾 de sauvegarde automatique est cliqué programmatiquement** pour recalculer et persister `downtime_minutes` en D1.

## 🐛 Problème Corrigé
- **Symptôme** : Après justification, `downtime_minutes` reste à `0` en D1 (pas recalculé)
- **Cause racine** : La justification met à jour `impactTRS`/`impactTRG` mais ne déclenche PAS `saveRowData`
- **Solution v4.0.260** : Simule clic sur bouton 💾 automatiquement après validation justification (ligne 1477)

## 📋 Procédure de Test Complète

### Test 1 : Justification Simple + F5
1. ✅ Ouvrir : https://3000-iz2hf3wqdmacnmfql3kqd-cc2fbc16.sandbox.novita.ai
2. ✅ Saisir production = `0` sur ligne (ex: 07h-08h Team 1)
3. ✅ Observer colonne "Durée arrêts" : doit afficher `60 min` (vert si justifié, rouge sinon)
4. ✅ Cliquer sur **"Justifier"** dans la colonne
5. ✅ Remplir modal justification :
   - Catégorie : `Panne Machine`
   - Raison : `Bourrage ligne remplissage`
   - Durée : `30` minutes
   - Type : `Non planifié`
6. ✅ **Valider** la justification
7. ✅ Observer Console DevTools :
   ```
   🔥🔥🔥 [v4.0.260] DÉCLENCHEMENT SAUVEGARDE AUTOMATIQUE après justification
   ✅ [v4.0.260] ID trouvé: 105, déclenchement saveRowData...
   🔥🔥🔥 [v4.0.259] DOWNTIME CALCULÉ POUR PERSISTENCE:
      → hour: 07h-08h, team: 1
      → downtime_minutes: 60 min
   🔥🔥🔥 [v4.0.259] PAYLOAD FINAL AVANT QUEUE:
      → downtime_minutes: 60
   ```
8. ✅ **F5** pour recharger
9. ✅ **ATTENDU** : 
   - Downtime `60 min` affiché dans tableau
   - Badge "✅ Justifié 30m" présent
   - Alertes prioritaires contiennent l'arrêt avec `60 min`

### Test 2 : Justification Multiple + Vérification Backend
1. ✅ Créer 3 arrêts (production=0) sur heures différentes
2. ✅ Justifier chaque arrêt avec durées différentes :
   - 07h-08h : 30 min (Panne Machine)
   - 08h-09h : 15 min (Manque Matière)
   - 09h-10h : 45 min (Réglage Qualité)
3. ✅ Ouvrir logs backend (PM2) :
   ```bash
   pm2 logs webapp-dev --nostream | grep "v4.0.122"
   ```
4. ✅ **ATTENDU** :
   ```
   ✅ [v4.0.122] Downtime reçu du frontend: 60.00 min
   ✅ [v4.0.122] Downtime reçu du frontend: 60.00 min
   ✅ [v4.0.122] Downtime reçu du frontend: 60.00 min
   ```
5. ✅ F5 → Vérifier que tous les downtimes persistent

### Test 3 : Vérification Base de Données D1
1. ✅ Accéder à D1 local :
   ```bash
   cd /home/user/webapp
   npx wrangler d1 execute aic-760-production --local \
     --command="SELECT hour, team_number, quantity_produced, downtime_minutes FROM production_data WHERE production_date='2025-11-20' AND downtime_minutes > 0"
   ```
2. ✅ **ATTENDU** : Résultats montrent `downtime_minutes` != 0
   ```
   07h-08h | 1 | 0 | 60.0
   08h-09h | 1 | 0 | 60.0
   09h-10h | 1 | 0 | 60.0
   ```

### Test 4 : Alertes Prioritaires Cohérence
1. ✅ Justifier un arrêt
2. ✅ Observer **Alertes Prioritaires** :
   - Badge "🔴 60min" affiché (downtime total)
   - Badge "✅ Justifié 30m" affiché (durée justifiée)
   - Badge "⚠️ Non-justifié 30m" affiché (reste)
3. ✅ F5 → Vérifier badges conservés

## ✅ Critères de Réussite
- [ ] Logs `[v4.0.260] DÉCLENCHEMENT SAUVEGARDE` après validation justification
- [ ] Logs `[v4.0.259] DOWNTIME CALCULÉ` avec valeur correcte (pas 0)
- [ ] Logs `[v4.0.259] PAYLOAD FINAL` contient `downtime_minutes` correct
- [ ] Backend logs `[v4.0.122] Downtime reçu` avec valeur correcte
- [ ] Après F5, colonne tableau affiche downtime correct (pas 0)
- [ ] Après F5, justifications persistent
- [ ] Après F5, alertes prioritaires affichent downtime correct
- [ ] D1 database contient `downtime_minutes` != 0

## 🔍 Points de Contrôle Techniques
- **Ligne 1477 `multi-downtime-justification.js`** : Appel `autoSaveRow` après justification
- **Ligne 7990 `app.js`** : `calculateDowntime()` appelé
- **Ligne 8051 `app.js`** : `downtime_minutes: downtime_minutes` (pas fallback)
- **Ligne 323-326 `production.ts`** : Backend UPDATE `downtime_minutes = ?`
- **Event `downtimeJustificationSaved`** : Émis après sauvegarde

## 📊 Flux Complet v4.0.260
```
1️⃣ Utilisateur valide justification → Modal "Enregistrement..." 
2️⃣ Ligne 1477: autoSaveRow() appelé automatiquement
3️⃣ Ligne 7990: calculateDowntime() → downtime_minutes = 60 min
4️⃣ Ligne 8051: mergedPayload contient downtime_minutes = 60
5️⃣ QueueManager envoie payload au backend
6️⃣ Backend (ligne 325): UPDATE downtime_minutes = 60 en D1
7️⃣ Après F5: loadProductionData() lit downtime_minutes = 60 ✅
8️⃣ Tableau affiche "60 min" dans colonne "Durée arrêts" ✅
9️⃣ Alertes prioritaires affichent "🔴 60min" ✅
```

## 🚀 Améliorations v4.0.260
1. ✅ **Automatisation complète** : Plus besoin de cliquer manuellement sur 💾
2. ✅ **Cohérence garantie** : downtime_minutes toujours synchronisé avec justifications
3. ✅ **Persistence robuste** : Valeurs conservées après F5
4. ✅ **UX améliorée** : Workflow justification seamless

---
**Version testée** : v4.0.260
**Date** : 2025-11-20
**Status** : ✅ **DÉPLOYÉ - PRÊT POUR TESTS**
**URL** : https://3000-iz2hf3wqdmacnmfql3kqd-cc2fbc16.sandbox.novita.ai
