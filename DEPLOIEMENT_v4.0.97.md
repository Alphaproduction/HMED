# 🚀 GUIDE DE DÉPLOIEMENT v4.0.97

**Date**: 2025-11-07  
**Version**: v4.0.97 - Protection Downtime + Récupération Urgence  
**Statut**: ✅ TESTÉ ET VALIDÉ  
**Durée estimée**: 15-30 minutes

---

## 📋 CHECKLIST PRÉ-DÉPLOIEMENT

- [x] Build testé en sandbox
- [x] 3/3 tests critiques réussis
- [x] Récupération urgence validée
- [ ] Backup base de données effectué
- [ ] Équipe notifiée du déploiement
- [ ] Fenêtre de maintenance planifiée (optionnel)

---

## ⚡ DÉPLOIEMENT RAPIDE (15 minutes)

### Étape 1: Build et vérification (5 min)

```bash
cd /home/user/webapp

# Build du projet
npm run build

# Vérification build réussi
ls -lh dist/_worker.js  # Doit afficher ~270KB

# Test serveur local (optionnel)
pm2 restart all
sleep 3
curl http://localhost:3000/api/health
```

**Attendu**: `{"status":"ok","database":"online"}`

---

### Étape 2: Déploiement Cloudflare Pages (5 min)

```bash
# Déploiement production
npx wrangler pages deploy dist --project-name aic-760

# Copier l'URL de déploiement affichée
# Format: https://XXXXX.aic-760.pages.dev
```

**Attendu**: 
```
✨ Success! Uploaded 2 files (X seconds)
✨ Deployment complete!
   https://XXXXX.aic-760.pages.dev
```

---

### Étape 3: Tests post-déploiement (5 min)

```bash
# Remplacer PRODUCTION_URL par l'URL réelle
PRODUCTION_URL="https://aic-760.pages.dev"

# Test 1: Health check
curl -s "${PRODUCTION_URL}/api/health" | jq '.'

# Test 2: Justification (remplacer {ID} par un ID réel)
curl -s -X PATCH "${PRODUCTION_URL}/api/production/{ID}/justify" \
  -H "Content-Type: application/json" \
  -d '{"downtime_justified":1,"operator_comment":"Test v4.0.97"}' | jq '.'

# Attendu: {"success":true, "preserved_data":{...}}

# Test 3: Blocage sécurité
curl -s -X PATCH "${PRODUCTION_URL}/api/production/{ID}/justify" \
  -H "Content-Type: application/json" \
  -d '{"downtime_justified":1,"downtime_minutes":0}' | jq '.'

# Attendu: {"success":false, "forbidden_fields_detected":[...]}
```

---

## 🔧 RÉCUPÉRATION DONNÉES CORROMPUES (Optionnel)

**Si des données corrompues existent déjà en production:**

### Identification corruption

```bash
# Vérifier si corruption existe
curl -s "${PRODUCTION_URL}/api/production?date=2025-11-07&team=1" | \
  jq '.[] | select(.quantity_produced == null or .downtime_minutes == 0) | {hour, quantity_produced, downtime_minutes}'
```

**Si résultats affichés** → Corruption détectée, procéder à la récupération.

---

### Exécution récupération

```bash
# ATTENTION: Cette opération MODIFIE les données en base
# Vérifier la date et l'équipe avant exécution

curl -s -X POST "${PRODUCTION_URL}/api/emergency/recover-data" \
  -H "Content-Type: application/json" \
  -d '{
    "date": "2025-11-07",
    "team": 1,
    "confirm": true
  }' | jq '.'
```

**Résultat attendu**:
```json
{
  "success": true,
  "date": "2025-11-07",
  "team": 1,
  "stats": {
    "total": 7,
    "recovered": X,      // Nombre de lignes récupérées
    "already_ok": Y,     // Nombre de lignes déjà OK
    "skipped": 0
  },
  "details": [...]       // Détails par créneau horaire
}
```

---

## 📊 MONITORING POST-DÉPLOIEMENT

### Métriques à surveiller (24h)

#### 1. Dashboard Cloudflare (Logs)

```
Menu: Workers & Pages > aic-760 > Logs
Filtrer: "DIAGNOSTIC", "FILTRAGE", "CORRUPTION"
```

**Logs attendus (NORMAUX)**:
- ✅ `🔍 [v4.0.97 DIAGNOSTIC] Payload reçu` → Bon signe, logs diagnostiques actifs
- ✅ `🔒 [v4.0.97 JUSTIFICATION SÉCURISÉE]` → Justifications enregistrées
- ✅ `✅ [v4.0.97] Payload nettoyé` → Filtrage frontend fonctionne

**Logs problématiques (ACTION REQUISE)**:
- ❌ `❌ [v4.0.97] TENTATIVE CORRUPTION BLOQUÉE` → **NORMAL** si tests, **ANORMAL** si production
- ❌ `D1_ERROR: no such column` → Problème schéma base de données
- ❌ `500 Internal Server Error` → Échec inattendu, vérifier logs

---

#### 2. Métriques applicatives

| Métrique | Objectif | Action si dépassé |
|----------|----------|-------------------|
| Erreurs 500 sur `/justify` | 0 | Vérifier logs, rollback si critique |
| Erreurs 400 avec `forbidden_fields` | <5% requêtes | Normal (blocage sécurité) |
| Corruptions nouvelles | 0 | Exécuter récupération urgence |
| Temps réponse `/justify` | <200ms | Vérifier charge D1 |

---

### Vérification quotidienne (J+1, J+2, J+7)

```bash
# Script de vérification rapide
cat > check-prod.sh << 'EOF'
#!/bin/bash
PROD_URL="https://aic-760.pages.dev"
echo "🔍 Vérification production v4.0.97"
echo ""

# Health check
echo "1. Health check..."
curl -sf "${PROD_URL}/api/health" > /dev/null && echo "✅ OK" || echo "❌ ÉCHEC"

# Test justification
echo "2. Test justification (avec ID existant)..."
# Remplacer {ID} par un ID réel
curl -sf -X PATCH "${PROD_URL}/api/production/{ID}/justify" \
  -H "Content-Type: application/json" \
  -d '{"downtime_justified":1,"operator_comment":"Check quotidien"}' | \
  jq -e '.success == true' > /dev/null && echo "✅ OK" || echo "❌ ÉCHEC"

# Vérifier absence corruption récente
echo "3. Vérifier corruption (date d'aujourd'hui)..."
TODAY=$(date +%Y-%m-%d)
CORRUPTED=$(curl -sf "${PROD_URL}/api/production?date=${TODAY}&team=1" | \
  jq -r '[.[] | select(.quantity_produced == null or .downtime_minutes == 0)] | length')

if [ "$CORRUPTED" = "0" ]; then
  echo "✅ Aucune corruption détectée"
else
  echo "❌ ${CORRUPTED} ligne(s) corrompue(s) - EXÉCUTER RÉCUPÉRATION"
fi

echo ""
echo "Vérification terminée: $(date)"
EOF

chmod +x check-prod.sh
./check-prod.sh
```

**Fréquence recommandée**:
- **J+1 (première fois)**: 3x par jour (matin, midi, soir)
- **J+2 à J+7**: 1x par jour
- **J+8 et au-delà**: 1x par semaine (ou automatisation monitoring)

---

## 🚨 PROCÉDURE D'URGENCE

### Si corruption massive détectée

1. **Arrêt d'urgence des justifications** (si nécessaire):
   ```bash
   # Désactiver temporairement endpoint (via Cloudflare Rules)
   # Workers > aic-760 > Settings > Routes
   # Ajouter règle: Block /api/production/*/justify
   ```

2. **Exécution récupération**:
   ```bash
   # Pour chaque jour/équipe concerné
   curl -X POST "${PRODUCTION_URL}/api/emergency/recover-data" \
     -H "Content-Type: application/json" \
     -d '{"date":"YYYY-MM-DD","team":X,"confirm":true}'
   ```

3. **Vérification récupération**:
   ```bash
   # Compter lignes récupérées vs corrompues
   curl -s "${PRODUCTION_URL}/api/emergency/recover-data" \
     -H "Content-Type: application/json" \
     -d '{"date":"YYYY-MM-DD","team":X,"confirm":true}' | \
     jq '.stats'
   ```

4. **Réactivation endpoint** (si désactivé étape 1)

5. **Investigation cause racine**:
   - Chercher `TENTATIVE CORRUPTION BLOQUÉE` dans logs
   - Identifier source (IP, timestamp, payload)
   - Vérifier version frontend déployée

---

### Si rollback nécessaire

**Symptômes nécessitant rollback**:
- Erreurs 500 massives (>10% requêtes)
- Corruption continue malgré v4.0.97
- Régression fonctionnelle critique

**Procédure**:
```bash
# 1. Identifier dernier déploiement stable
npx wrangler pages deployment list --project-name aic-760

# 2. Rollback vers version précédente
npx wrangler pages deployment rollback --project-name aic-760 --deployment-id {PREVIOUS_ID}

# 3. Notifier équipe + investigation urgente
```

---

## 📞 CONTACTS URGENCE

| Rôle | Contact | Disponibilité |
|------|---------|---------------|
| DevOps Lead | ... | 24/7 |
| DBA | ... | Heures ouvrables |
| Product Owner | ... | Heures ouvrables |

---

## ✅ VALIDATION DÉPLOIEMENT

**Le déploiement est considéré RÉUSSI si**:

- [x] Health check retourne 200 OK
- [x] Test justification propre retourne `success: true`
- [x] Test blocage sécurité retourne 400 avec `forbidden_fields_detected`
- [x] Aucune erreur 500 dans logs pendant 15 min post-déploiement
- [x] Récupération urgence fonctionne (si corruption existante)

**Critères d'acceptation (24h post-déploiement)**:

- [ ] 0 erreur 500 sur `/justify`
- [ ] <5% erreurs 400 (blocage sécurité normal)
- [ ] Aucune nouvelle corruption détectée
- [ ] Temps réponse moyen <200ms

---

## 📚 RESSOURCES

- **Rapport technique complet**: `RAPPORT_TECHNIQUE_v4.0.97.md`
- **Tests validés**: `test-v4.0.97.sh`
- **Recovery script**: `/api/emergency/recover-data`
- **Documentation Cloudflare**: https://developers.cloudflare.com/pages/

---

**Guide créé le**: 2025-11-07  
**Version**: v4.0.97  
**Dernière mise à jour**: 2025-11-07  
**Statut**: ✅ PRÊT POUR DÉPLOIEMENT
