# 🚀 GUIDE DÉPLOIEMENT - HMED Production Dashboard v4.0.79

## ✅ VERSION FINALE PRÊTE POUR PRODUCTION

**Date**: 2025-11-06  
**Version**: v4.0.79  
**Statut**: ✅ TESTÉ ET VALIDÉ  
**Backup**: https://page.gensparksite.com/project_backups/hmed_production_v4079_ready.tar.gz

---

## 📦 CONTENU DU BACKUP

Le backup contient la version complète et fonctionnelle de l'application avec tous les problèmes résolus :

### ✅ Corrections Incluses

1. **Système Justifications Fonctionnel**
   - Modal s'ouvre correctement
   - Score 100/100 affiché
   - Pas d'erreur "système indisponible"

2. **Cases Vides Correctes**
   - Cellules non saisies = blanc (pas "0")
   - Schema DB utilise DEFAULT NULL
   - Migration appliquée

3. **Sauvegarde Sans Erreurs**
   - IDs temporaires gérés automatiquement
   - Pas d'erreurs 404 sur PUT
   - production_date dans payload

4. **Date Correcte**
   - Fuseau horaire fixé
   - Affiche date locale (pas UTC)
   - Fonction window.getLocalDateString()

---

## 🛠️ RESTAURATION DU BACKUP

### Option 1: Restauration Locale

```bash
# Télécharger le backup
wget https://page.gensparksite.com/project_backups/hmed_production_v4079_ready.tar.gz

# Extraire (préserve les chemins absolus)
tar -xzf hmed_production_v4079_ready.tar.gz -C /

# Vérifier l'extraction
ls -la /home/user/webapp/

# Le projet est maintenant dans /home/user/webapp/
# avec tous les fichiers et l'historique git
```

### Option 2: Restauration dans Nouveau Répertoire

```bash
# Créer répertoire temporaire
mkdir -p /tmp/webapp-restore

# Extraire dans temp
tar -xzf hmed_production_v4079_ready.tar.gz -C /tmp/webapp-restore

# Copier vers destination
cp -r /tmp/webapp-restore/home/user/webapp /votre/destination/

# Nettoyer
rm -rf /tmp/webapp-restore
```

---

## 🚀 DÉPLOIEMENT SUR CLOUDFLARE PAGES

### Prérequis

1. **Compte Cloudflare** avec Pages activé
2. **Token API Cloudflare** (si automatisation)
3. **wrangler CLI** installé : `npm install -g wrangler`
4. **Node.js** v16+ et npm installés

### Étape 1: Préparation

```bash
# Naviguer vers le projet
cd /home/user/webapp

# Installer dépendances
npm install

# Vérifier configuration
cat wrangler.jsonc
```

### Étape 2: Authentification Cloudflare

**Option A: Via Browser**
```bash
npx wrangler login
```

**Option B: Via Token API**
```bash
# Exporter token
export CLOUDFLARE_API_TOKEN="votre-token-ici"

# Vérifier authentification
npx wrangler whoami
```

### Étape 3: Build du Projet

```bash
# Build production
npm run build

# Vérifier sortie
ls -la dist/
# Doit contenir: _worker.js, _routes.json, static/
```

### Étape 4: Déploiement

**Premier Déploiement (Nouveau Projet)**
```bash
# Créer projet Cloudflare Pages
npx wrangler pages project create ch09 \
  --production-branch main \
  --compatibility-date 2025-10-04

# Déployer
npx wrangler pages deploy dist --project-name ch09
```

**Déploiements Suivants (Mise à Jour)**
```bash
# Déployer mise à jour
npx wrangler pages deploy dist --project-name ch09
```

### Étape 5: Configuration Database D1

**Si première installation:**
```bash
# Créer base de données D1
npx wrangler d1 create aic-760-production

# Copier le database_id dans wrangler.jsonc
```

**Appliquer le schema:**
```bash
# Via endpoint API (RECOMMANDÉ)
curl -X POST https://votre-url.pages.dev/api/db-init

# OU via wrangler (si token a permissions)
npx wrangler d1 execute aic-760-production --file=migration_v4077.sql
```

---

## 🔧 CONFIGURATION POST-DÉPLOIEMENT

### 1. Variables d'Environnement

Si l'application nécessite des secrets:

```bash
# Ajouter secrets
npx wrangler pages secret put API_KEY --project-name ch09
npx wrangler pages secret put OTHER_SECRET --project-name ch09

# Lister secrets
npx wrangler pages secret list --project-name ch09
```

### 2. Domaine Personnalisé (Optionnel)

```bash
# Ajouter domaine custom
npx wrangler pages domain add example.com --project-name ch09

# Vérifier DNS
npx wrangler pages domain list --project-name ch09
```

### 3. Vérification Déploiement

```bash
# Tester URL déployée
curl -I https://ch09.pages.dev

# Tester API
curl https://ch09.pages.dev/api/db-status

# Vérifier date correcte
curl https://ch09.pages.dev | grep -o '<input.*productionDate.*value="[^"]*"'
# Doit afficher date du jour locale
```

---

## 🧪 TESTS DE VALIDATION

### Test 1: Date Correcte
```bash
# Console navigateur
window.getLocalDateString()
# Résultat: "2025-11-06" (date du jour)
```

### Test 2: Système Justifications
1. Saisir arrêt: 15
2. Cliquer icône 🔍
3. ✅ Modal s'ouvre
4. Ajouter justification
5. ✅ Score 100/100

### Test 3: Sauvegarde Sans Erreurs
1. Saisir données
2. Ouvrir Console F12
3. ✅ Pas d'erreurs 404
4. ✅ PUT 200 OK

### Test 4: Cases Vides
1. Observer cellules non saisies
2. ✅ Affichent blanc (pas "0")

---

## 📊 STRUCTURE DATABASE D1

### Tables Principales

```sql
-- production_data (avec DEFAULT NULL)
CREATE TABLE production_data (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  production_date DATE NOT NULL,
  hour TEXT NOT NULL,
  team_number INTEGER NOT NULL,
  quantity_produced TEXT DEFAULT NULL,
  quantity_compliant TEXT DEFAULT NULL,
  downtime_minutes REAL DEFAULT NULL,      -- ✅ NULL pas 0
  downtime_justified INTEGER DEFAULT NULL,  -- ✅ NULL pas 0
  rework_quantity INTEGER DEFAULT NULL,     -- ✅ NULL pas 0
  fabrication_order TEXT DEFAULT '',
  batch_number TEXT DEFAULT '',
  operator_comment TEXT,
  hourly_objective INTEGER DEFAULT 2400,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(production_date, hour, team_number)
);

-- downtime_justifications
CREATE TABLE downtime_justifications (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  production_date DATE NOT NULL,
  hour TEXT NOT NULL,
  team_number INTEGER NOT NULL,
  cause TEXT NOT NULL,
  duration REAL NOT NULL,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- Autres tables: team_config, break_config, system_config
```

---

## 🔍 TROUBLESHOOTING

### Problème: Date Incorrecte

**Symptôme**: Affiche date d'hier  
**Solution**: Vérifier que la version v4.0.79 est déployée
```bash
# Console navigateur
window.getLocalDateString()
# Doit exister et retourner date locale
```

### Problème: Erreurs 404 sur PUT

**Symptôme**: Console montre PUT /api/production/temp-* 404  
**Solution**: Vérifier version v4.0.78+
```bash
# Vérifier routes API
curl https://votre-url.pages.dev/api/db-status
```

### Problème: Cases Affichent 0

**Symptôme**: Cellules vides montrent "0"  
**Solution**: Réappliquer migration DB
```bash
curl -X POST https://votre-url.pages.dev/api/db-init
```

### Problème: Modal Justifications Ne S'ouvre Pas

**Symptôme**: Erreur "système indisponible"  
**Solution**: Vider cache navigateur + CTRL+F5
```bash
# Vérifier console
window.dashboard
# Doit retourner objet ProductionDashboard
```

---

## 📝 NOTES IMPORTANTES

### ⚠️ Avant Déploiement

1. ✅ Vérifier `wrangler.jsonc` contient bon `database_id`
2. ✅ Tester build local: `npm run build`
3. ✅ Vérifier authentification: `npx wrangler whoami`
4. ✅ Backup base de données existante (si mise à jour)

### ✅ Après Déploiement

1. ✅ Tester URL production
2. ✅ Vérifier date affichée
3. ✅ Tester système justifications
4. ✅ Vérifier sauvegarde données
5. ✅ Valider cases vides (pas de 0)
6. ✅ Monitorer console erreurs

### 🔒 Sécurité

- ✅ Fichier `.dev.vars` dans `.gitignore`
- ✅ Secrets via `wrangler pages secret`
- ✅ Pas de tokens hardcodés dans code
- ✅ CORS configuré correctement

---

## 📦 FICHIERS INCLUS DANS LE BACKUP

```
webapp/
├── src/
│   └── index.tsx               # Backend Hono + routes API
├── public/
│   └── static/
│       ├── app.js              # Frontend principal (v4.0.79)
│       ├── utils/
│       │   ├── queueManager.js # Gestion file sauvegarde
│       │   └── d1-session.js   # Session D1
│       ├── hourly-reminder.js  # Alertes horaires
│       └── multi-downtime-justification.js  # Système justifications
├── dist/                       # Build production (généré)
├── wrangler.jsonc             # Config Cloudflare
├── package.json               # Dépendances
├── .git/                      # Historique complet
├── SESSION_RECAP_2025-11-06.md
├── DEPLOYMENT_GUIDE_v4079.md  # Ce fichier
└── VERIFICATION_v4077.md      # Tests validation

Total: ~100 MB (avec node_modules)
Sans node_modules: ~2 MB
```

---

## 🎯 RÉSULTATS GARANTIS

Après déploiement de ce backup, vous aurez:

✅ Application fonctionnelle 100%  
✅ Système justifications opérationnel  
✅ Cases vides affichent blanc (pas 0)  
✅ Sauvegarde sans erreurs 404  
✅ Date correcte (fuseau horaire local)  
✅ Console propre sans erreurs  
✅ Tous tests passent  

---

## 🔗 LIENS UTILES

- **Backup**: https://page.gensparksite.com/project_backups/hmed_production_v4079_ready.tar.gz
- **Production Actuelle**: https://121df585.ch09.pages.dev
- **Dashboard Cloudflare**: https://dash.cloudflare.com
- **Documentation Wrangler**: https://developers.cloudflare.com/workers/wrangler/
- **Documentation D1**: https://developers.cloudflare.com/d1/

---

## 📞 SUPPORT

En cas de problème lors du déploiement:

1. Vérifier logs Cloudflare Pages
2. Consulter `SESSION_RECAP_2025-11-06.md` pour détails techniques
3. Vérifier versions Git: `git log --oneline`
4. Restaurer version précédente si nécessaire

---

**Version Guide**: 1.0  
**Date**: 2025-11-06  
**Validé**: ✅ OUI  
**Prêt Production**: ✅ OUI
