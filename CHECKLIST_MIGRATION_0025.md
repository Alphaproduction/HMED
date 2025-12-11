# ✅ CHECKLIST MIGRATION 0025

**Version**: v10.3.0  
**Date Prévue**: [À DÉFINIR]  
**Priorité**: ⚠️ **BASSE** (optionnel)  
**Durée Estimée**: 30 minutes (local + production)

---

## 📋 PRÉ-MIGRATION (À FAIRE AVANT)

### Validations Techniques

- [ ] **Vérifier cohérence données**
  ```bash
  # Local
  npx wrangler d1 execute webapp-production --local \
    --command="SELECT COUNT(*) FROM production_data WHERE operator_comment IS NOT NULL"
  
  npx wrangler d1 execute webapp-production --local \
    --command="SELECT COUNT(*) FROM production_comments"
  
  # Les deux nombres doivent être cohérents
  ```

- [ ] **Auditer backend pour operator_comment**
  ```bash
  cd /home/user/webapp
  grep -rn "operator_comment" src/routes/*.ts | grep -E "(INSERT|UPDATE|SET)" | grep -v "production_comments"
  
  # Résultat attendu: AUCUNE LIGNE (ou commentaires uniquement)
  # ⚠️ Si des lignes apparaissent: STOP et investiguer
  ```

- [ ] **Vérifier version backend**
  ```bash
  # Backend doit être v10.0.0+
  git log --oneline | grep "v10.0.0"
  
  # Vérifier que POST /api/comments utilise production_comments
  grep -A 10 "POST /api/comments" src/routes/comments.ts
  ```

### Backups de Sécurité

- [ ] **Créer backups locaux**
  ```bash
  npx wrangler d1 execute webapp-production --local \
    --command="SELECT * FROM production_data" > backup_local_production_data.json
  
  npx wrangler d1 execute webapp-production --local \
    --command="SELECT * FROM production_comments" > backup_local_comments.json
  ```

- [ ] **Créer backups production**
  ```bash
  npx wrangler d1 execute webapp-production \
    --command="SELECT * FROM production_data" > backup_prod_data_$(date +%Y%m%d_%H%M%S).json
  
  npx wrangler d1 execute webapp-production \
    --command="SELECT * FROM production_comments" > backup_prod_comments_$(date +%Y%m%d_%H%M%S).json
  ```

---

## 🧪 PHASE 1: TEST LOCAL

### Application Migration

- [ ] **Appliquer migration 0025 en local**
  ```bash
  npx wrangler d1 migrations apply webapp-production --local
  ```

- [ ] **Vérifier succès migration**
  ```bash
  echo $?  # Doit retourner 0
  ```

### Validation Schéma

- [ ] **Vérifier absence operator_comment**
  ```bash
  npx wrangler d1 execute webapp-production --local \
    --command="PRAGMA table_info(production_data)" | grep operator_comment
  
  # Résultat attendu: AUCUNE LIGNE
  ```

- [ ] **Vérifier colonnes présentes**
  ```bash
  npx wrangler d1 execute webapp-production --local \
    --command="PRAGMA table_info(production_data)"
  
  # Doit contenir: id, production_date, hour, team_number,
  # quantity_produced, quantity_compliant, downtime_minutes,
  # fabrication_order, batch_number, rework_quantity, 
  # hourly_objective, created_at, updated_at
  ```

### Validation Données

- [ ] **Compter lignes production_data**
  ```bash
  npx wrangler d1 execute webapp-production --local \
    --command="SELECT COUNT(*) as total FROM production_data"
  
  # Comparer avec backup (doit être identique)
  ```

- [ ] **Vérifier production_comments intact**
  ```bash
  npx wrangler d1 execute webapp-production --local \
    --command="SELECT COUNT(*) as total FROM production_comments"
  
  # Doit être identique au backup
  ```

- [ ] **Échantillon données**
  ```bash
  npx wrangler d1 execute webapp-production --local \
    --command="SELECT id, production_date, hour, quantity_produced FROM production_data LIMIT 5"
  ```

### Tests Fonctionnels

- [ ] **Démarrer serveur local**
  ```bash
  npm run build
  fuser -k 3000/tcp 2>/dev/null || true
  pm2 delete webapp 2>/dev/null || true
  pm2 start ecosystem.config.cjs
  sleep 5
  ```

- [ ] **Test GET /api/production/:date**
  ```bash
  curl http://localhost:3000/api/production/2025-12-11 | jq '.[0]'
  
  # Vérifier présence:
  # - quantity_produced ✅
  # - quantity_compliant ✅
  # - operator_comment ✅ (depuis production_comments via JOIN)
  ```

- [ ] **Test POST /api/production (quantité)**
  ```bash
  curl -X POST "http://localhost:3000/api/production" \
    -H "Content-Type: application/json" \
    -d '{
      "date": "2025-12-11",
      "changes": [{
        "id": 15092,
        "hour": "08h-09h",
        "team": 1,
        "produced": 2700,
        "compliant": 2650
      }]
    }'
  
  # Vérifier enregistrement
  npx wrangler d1 execute webapp-production --local \
    --command="SELECT quantity_produced FROM production_data WHERE id=15092"
  ```

- [ ] **Test POST /api/comments (commentaire)**
  ```bash
  curl -X POST "http://localhost:3000/api/comments" \
    -H "Content-Type: application/json" \
    -d '{
      "production_date": "2025-12-11",
      "hour_slot": "08h-09h",
      "team_number": 1,
      "operator_comment": "Test migration 0025 local"
    }'
  
  # Vérifier enregistrement dans production_comments
  npx wrangler d1 execute webapp-production --local \
    --command="SELECT operator_comment FROM production_comments WHERE production_date='2025-12-11' AND hour_slot='08h-09h' AND team_number=1"
  ```

- [ ] **Test interface web**
  ```bash
  curl http://localhost:3000
  
  # Ouvrir dans navigateur: http://localhost:3000
  # Vérifier:
  # - Affichage quantités ✅
  # - Affichage commentaires ✅
  # - Graphiques TRS/TRG ✅
  # - Aucune erreur console ✅
  ```

---

## 🚀 PHASE 2: PRODUCTION

### Pré-Déploiement

- [ ] **Confirmer fenêtre maintenance**
  - Downtime estimé: ~30 secondes
  - Timing recommandé: Faible trafic utilisateur

- [ ] **Vérifier tests locaux 100% OK**
  - Tous les tests Phase 1 doivent être ✅

### Application Migration

- [ ] **Appliquer migration 0025 en production**
  ```bash
  npx wrangler d1 migrations apply webapp-production
  ```

- [ ] **Vérifier succès**
  ```bash
  echo $?  # Doit retourner 0
  ```

### Validation Production

- [ ] **Vérifier schéma**
  ```bash
  npx wrangler d1 execute webapp-production \
    --command="PRAGMA table_info(production_data)" | grep operator_comment
  
  # Résultat attendu: AUCUNE LIGNE
  ```

- [ ] **Vérifier données**
  ```bash
  npx wrangler d1 execute webapp-production \
    --command="SELECT COUNT(*) FROM production_data"
  
  npx wrangler d1 execute webapp-production \
    --command="SELECT COUNT(*) FROM production_comments"
  ```

### Redéploiement Application

- [ ] **Rebuild et déployer**
  ```bash
  npm run build
  npm run deploy:prod
  ```

- [ ] **Attendre déploiement**
  - Vérifier statut Cloudflare Pages
  - Attendre "Deployment successful"

### Tests Production

- [ ] **Test GET /api/production/:date**
  ```bash
  curl https://0c86e985.ch09.pages.dev/api/production/2025-12-11 | jq '.[0]'
  ```

- [ ] **Test GET /api/comments/:date**
  ```bash
  curl https://0c86e985.ch09.pages.dev/api/comments/2025-12-11 | jq '.comments[0]'
  ```

- [ ] **Test interface web**
  - Ouvrir: https://0c86e985.ch09.pages.dev
  - Vérifier affichage quantités + commentaires
  - Vérifier graphiques TRS/TRG
  - Tester sauvegarde quantité
  - Tester sauvegarde commentaire

- [ ] **Vérifier logs Cloudflare**
  ```bash
  npx wrangler pages deployment tail
  
  # Vérifier absence erreurs 500
  ```

---

## 📊 POST-MIGRATION

### Validation Finale

- [ ] **Comparer métriques avant/après**
  ```bash
  # Nombre lignes production_data: Identique
  # Nombre commentaires production_comments: Identique
  # TRS/TRG dashboard: Identique
  ```

- [ ] **Surveiller logs 24h**
  - Aucune erreur backend
  - Aucune régression performance
  - Aucun rapport utilisateur de bug

### Documentation

- [ ] **Mettre à jour README.md**
  ```markdown
  ## Base de Données
  
  - **production_data**: Quantités produites (quantity_produced, quantity_compliant)
  - **production_comments**: Commentaires opérateurs (table dédiée depuis v10.0.0)
  - **Architecture**: Séparation totale (migration 0025 appliquée)
  ```

- [ ] **Mettre à jour CHANGELOG.md**
  ```markdown
  ## v10.3.0 (2025-12-11)
  
  ### Migration 0025: Purification Architecturale
  - Suppression colonne `operator_comment` de `production_data`
  - Architecture finale: Une table = Une responsabilité
  - Compatibilité: 100% (aucune modification code)
  ```

---

## 🔄 ROLLBACK (Si Problème)

### Critères Rollback

⚠️ **Déclencher rollback SI**:
- Erreurs 500 massives (>10% requêtes)
- Perte de données détectée (COUNT incompatible)
- Fonctionnalité critique cassée (sauvegarde quantités/commentaires)

### Procédure Rollback Local

- [ ] **Désactiver migration 0025**
  ```bash
  mv migrations/0025_remove_operator_comment_column.sql \
     migrations/0025_remove_operator_comment_column.sql.disabled
  ```

- [ ] **Reset base locale**
  ```bash
  rm -rf .wrangler/state/v3/d1
  npx wrangler d1 migrations apply webapp-production --local
  ```

### Procédure Rollback Production

⚠️ **COMPLEXE** (SQLite ne permet pas d'ajouter colonne avec données)

- [ ] **Restaurer backup**
  ```bash
  # Script personnalisé de restauration
  # (à développer si nécessaire)
  ```

- [ ] **Alternative: Recréer colonne vide**
  ```sql
  -- Les données héritées seront perdues
  -- mais production_comments (table active) reste intacte
  ```

---

## 📝 NOTES IMPORTANTES

### Points Critiques

⚠️ **Ne PAS oublier**:
1. Backups avant toute action (local + production)
2. Tests locaux 100% validés avant production
3. Fenêtre maintenance confirmée (downtime ~30s)
4. Surveillance logs 24h post-migration

### Contacts Urgence

- **Support Cloudflare**: [Support Portal]
- **Équipe Technique**: [À DÉFINIR]
- **Documentation**: `GUIDE_MIGRATION_0025.md`

---

## ✅ SIGNATURE VALIDATION

**Date Exécution**: ____________

**Responsable**: ____________

**Tests Locaux**: ✅ / ❌

**Tests Production**: ✅ / ❌

**Rollback Requis**: OUI / NON

**Commentaires**:
_________________________________________________________________
_________________________________________________________________
_________________________________________________________________

---

**Version Checklist**: 1.0  
**Dernière Mise à Jour**: 2025-12-11
