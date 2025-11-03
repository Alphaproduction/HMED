# 🚀 PLAN DE DÉPLOIEMENT PRODUCTION - v1.0.5

**Date**: 2025-11-03  
**Version**: v1.0.5  
**Status**: ⏳ EN ATTENTE VALIDATION UTILISATEUR

---

## 📋 PRÉREQUIS

### ✅ Tests Obligatoires AVANT Déploiement

| # | Test | Status | Critère de Validation |
|---|------|--------|----------------------|
| 1 | Interface utilisateur | ⏳ À faire | Tous les tests du guide passent |
| 2 | Indicateurs TRS/TRG | ⏳ À faire | Ne restent pas bloqués à 100% |
| 3 | Alertes downtime | ⏳ À faire | "00" déclenche les alertes |
| 4 | Graphiques | ⏳ À faire | Downtime visible dans les graphs |
| 5 | Navigateurs multiples | ⏳ À faire | Chrome, Firefox, Safari, Edge |

**⚠️ NE PAS DÉPLOYER tant que tous les tests ne sont pas validés**

---

## 🎯 ÉTAPES DE DÉPLOIEMENT

### ÉTAPE 1 : Backup de la Production Actuelle

```bash
# 1. Sauvegarder la base de données production
npx wrangler d1 export aic-760-production --output backup-$(date +%Y%m%d-%H%M%S).sql

# 2. Créer un backup du code actuel
cd /home/user/webapp
git tag -a v1.0.4-backup -m "Backup avant déploiement v1.0.5"
git push origin v1.0.4-backup
```

**✅ Validation** : Confirmer que le backup existe

---

### ÉTAPE 2 : Appliquer les Migrations en Production

```bash
# 1. Vérifier les migrations à appliquer
npx wrangler d1 migrations list aic-760-production

# 2. Appliquer migration 0011 (INTEGER → TEXT)
npx wrangler d1 migrations apply aic-760-production

# 3. Vérifier que la migration a réussi
npx wrangler d1 execute aic-760-production --command="
SELECT sql FROM sqlite_master WHERE name='production_data'
"

# 4. Nettoyer les valeurs .0 existantes
npx wrangler d1 execute aic-760-production --command="
UPDATE production_data 
SET 
  quantity_produced = CASE
    WHEN quantity_produced = '00' THEN '00'
    WHEN quantity_produced IS NULL OR quantity_produced = '' THEN NULL
    WHEN CAST(quantity_produced AS TEXT) LIKE '%.%' THEN 
      CAST(CAST(CAST(quantity_produced AS TEXT) AS REAL) AS INTEGER) || ''
    ELSE quantity_produced
  END,
  quantity_compliant = CASE
    WHEN quantity_compliant = '00' THEN '00'
    WHEN quantity_compliant IS NULL OR quantity_compliant = '' THEN NULL
    WHEN CAST(quantity_compliant AS TEXT) LIKE '%.%' THEN 
      CAST(CAST(CAST(quantity_compliant AS TEXT) AS REAL) AS INTEGER) || ''
    ELSE quantity_compliant
  END
WHERE quantity_produced LIKE '%.%' OR quantity_compliant LIKE '%.%';
"

# 5. Vérifier le nettoyage
npx wrangler d1 execute aic-760-production --command="
SELECT COUNT(*) as with_decimal FROM production_data 
WHERE quantity_produced LIKE '%.%' OR quantity_compliant LIKE '%.%'
"
```

**✅ Validation** : 
- `with_decimal` doit être 0
- Pas d'erreurs SQL

---

### ÉTAPE 3 : Build et Déploiement du Code

```bash
# 1. S'assurer d'être sur la branche main
cd /home/user/webapp
git checkout main
git pull origin main

# 2. Build de production
npm run build

# 3. Vérifier que le build est clean
ls -lh dist/_worker.js
# Doit afficher ~235 KB

# 4. Déployer vers Cloudflare Pages
npx wrangler pages deploy dist --project-name ch09

# 5. Noter l'URL de déploiement
# Format: https://[hash].ch09.pages.dev
```

**✅ Validation** :
- Build sans erreur
- Déploiement réussi
- URL de production accessible

---

### ÉTAPE 4 : Tests Post-Déploiement

```bash
# Remplacer PROD_URL par l'URL de production
PROD_URL="https://ch09.pages.dev"

# 1. Test Health
curl -s "$PROD_URL/api/health" | jq

# 2. Test API Production
curl -s "$PROD_URL/api/production/2025-11-03?team=all" | jq '.data[0:3]'

# 3. Test Preservation "00"
curl -s "$PROD_URL/api/production/2025-11-03?team=all" | grep -o '"quantity_produced":"00"'

# 4. Test Downtime
curl -s "$PROD_URL/api/production/2025-11-03?team=all" | grep -o '"downtime_minutes":60'
```

**✅ Validation** :
- ✅ Health API retourne `"status":"ok"`
- ✅ Production API retourne `"success":true`
- ✅ "00" est préservé
- ✅ Downtime = 60 pour "00"

---

### ÉTAPE 5 : Tests Interface Utilisateur Production

**Ouvrir** : https://ch09.pages.dev

**Tests à effectuer** :

1. ✅ Saisir "00" → Vérifie 60 min downtime
2. ✅ Saisir "500" → Vérifie affichage propre
3. ✅ Recharger page → Vérifie persistance
4. ✅ TRS/TRG → Vérifie calculs corrects
5. ✅ Graphiques → Vérifie affichage downtime

**Console développeur** :
- Rechercher : `✅ "00" détecté`
- Rechercher : `🔧 [normalizeValue]`
- **Aucune erreur rouge**

---

### ÉTAPE 6 : Monitoring Post-Déploiement

**Pendant 24h après déploiement** :

```bash
# Vérifier les logs Cloudflare
npx wrangler pages deployment list --project-name ch09

# Surveiller les erreurs
# Via Dashboard Cloudflare → Analytics → Errors
```

**Métriques à surveiller** :
- Taux d'erreur API < 1%
- Temps de réponse < 500ms
- Aucune erreur 503/500

---

## 🔄 PLAN DE ROLLBACK

**EN CAS DE PROBLÈME CRITIQUE** :

### Option A : Rollback Base de Données

```bash
# 1. Restaurer le backup
npx wrangler d1 import aic-760-production --file backup-YYYYMMDD-HHMMSS.sql

# 2. Vérifier la restauration
npx wrangler d1 execute aic-760-production --command="
SELECT COUNT(*) FROM production_data
"
```

### Option B : Rollback Code

```bash
# 1. Retour à la version précédente
git checkout v1.0.4-backup

# 2. Rebuild
npm run build

# 3. Redéployer
npx wrangler pages deploy dist --project-name ch09
```

---

## 📞 CONTACTS URGENCE

**En cas de problème** :
1. Vérifier logs PM2 : `pm2 logs --nostream`
2. Vérifier logs Cloudflare : Dashboard Analytics
3. Contacter support Cloudflare si nécessaire

---

## ✅ CHECKLIST DE DÉPLOIEMENT

### Avant Déploiement
- [ ] Tous les tests sandbox validés
- [ ] Tests utilisateur effectués
- [ ] Backup production créé
- [ ] Équipe informée du déploiement
- [ ] Fenêtre de maintenance planifiée (si nécessaire)

### Pendant Déploiement
- [ ] Migrations appliquées sans erreur
- [ ] Nettoyage .0 effectué
- [ ] Build réussi
- [ ] Déploiement Cloudflare réussi
- [ ] Tests post-déploiement passés

### Après Déploiement
- [ ] Interface utilisateur testée
- [ ] TRS/TRG fonctionnent correctement
- [ ] Alertes fonctionnent
- [ ] Graphiques affichent le downtime
- [ ] Aucune erreur dans les logs
- [ ] Monitoring actif pendant 24h
- [ ] Documentation mise à jour
- [ ] Tag git v1.0.5 créé

---

## 📊 MÉTRIQUES DE SUCCÈS

**Déploiement considéré réussi si** :

| Métrique | Objectif | Status |
|----------|----------|--------|
| Taux d'erreur API | < 1% | ⏳ |
| Temps de réponse | < 500ms | ⏳ |
| "00" préservé | 100% | ⏳ |
| Downtime calculé | Correct | ⏳ |
| TRS/TRG fonctionnels | Oui | ⏳ |
| Satisfaction utilisateur | Positive | ⏳ |

---

## 📝 NOTES IMPORTANTES

### Différences Sandbox vs Production

| Aspect | Sandbox (Local) | Production (Cloudflare) |
|--------|----------------|------------------------|
| Base de données | SQLite local | Cloudflare D1 global |
| Cache | .wrangler local | Edge cache global |
| Logs | PM2 logs | Cloudflare Analytics |
| Rollback | Immédiat | Quelques minutes |

### Points d'Attention

1. **Cache navigateur** : Utilisateurs devront faire Ctrl+Shift+R
2. **Migration irréversible** : INTEGER → TEXT ne peut pas être rollback facilement
3. **Données existantes** : Le nettoyage .0 est permanent
4. **Performance** : Premiers requêtes peuvent être lentes (cold start)

---

## 🎯 PROCHAINE VERSION (v1.0.6)

**Améliorations futures** :
- [ ] Optimisation TRS/TRG si nécessaire
- [ ] Alertes personnalisables
- [ ] Export Excel avec "00" préservé
- [ ] Graphiques temps réel
- [ ] Notification push pour alertes critiques

---

**Status Actuel** : ⏳ EN ATTENTE VALIDATION TESTS UTILISATEUR

**Prochain Jalon** : Validation des 6 tests interface utilisateur
