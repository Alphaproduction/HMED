# 🚀 GUIDE DE DÉPLOIEMENT v4.0.73

## 📦 BACKUP PRODUCTION-READY

### Lien de Téléchargement
```
https://page.gensparksite.com/project_backups/hmed-v4.0.73-production-ready.tar.gz
```

**Taille** : 98.43 MB  
**Date** : 2025-11-05 22:13 UTC  
**Version** : v4.0.73  
**Status** : ✅ PRODUCTION READY

---

## ✅ FONCTIONNALITÉS INCLUSES

### 🎨 Nouvelles Fonctionnalités (v4.0.73)
- ✅ **Badge "Améliorations en Attente"** : Affichage dynamique avec animation pulse
- ✅ **Click ouvre modal AIC** : Sur l'onglet "Consultation" (historique)
- ✅ **Rafraîchissement auto** : Toutes les 2 minutes
- ✅ **3 améliorations de test** : Créées en base de données

### 🛡️ Corrections de Bugs (v4.0.70-72)
- ✅ **Fix 502 Bad Gateway** : Retry automatique sur erreurs réseau temporaires
- ✅ **Fix erreurs 502 multiples** : Module fetch-with-retry.js centralisé
- ✅ **Fix Équipe 2 quantités** : Distinction virgule décimale vs milliers
- ✅ **DatabaseManager résilient** : Timeout 5s + retry 2 tentatives
- ✅ **Cross-device sync robuste** : Tolérance erreurs proxy

### 🎯 Fonctionnalités Existantes
- ✅ Tableau de production multi-équipes
- ✅ Système de justification arrêts
- ✅ Amélioration continue (AIC)
- ✅ Alertes prioritaires dynamiques
- ✅ Synchronisation multi-appareils
- ✅ Historique 7 jours glissants
- ✅ Export PDF/Excel
- ✅ Graphiques temps réel
- ✅ Système d'alerte intelligent

---

## 🏗️ STRUCTURE DU BACKUP

```
hmed-v4.0.73-production-ready.tar.gz
│
├── home/user/webapp/
│   ├── src/                      # Backend Hono + Cloudflare Workers
│   │   └── index.tsx             # Point d'entrée API
│   ├── public/static/            # Frontend Assets
│   │   ├── app.js                # Application principale (15,426 lignes)
│   │   ├── amelioration-continue.js  # Module AIC
│   │   ├── utils/
│   │   │   ├── fetch-with-retry.js   # 🆕 v4.0.71
│   │   │   ├── DatabaseManager.js    # Monitoring DB
│   │   │   └── cross-device-sync.js  # Sync multi-appareils
│   │   └── fixes/
│   │       └── double-zero-and-persistence.js  # Fix virgules
│   ├── migrations/               # Schémas base de données
│   ├── wrangler.jsonc            # Config Cloudflare
│   ├── package.json              # Dépendances Node.js
│   ├── vite.config.ts            # Config build
│   ├── ecosystem.config.cjs      # Config PM2
│   └── CHANGELOG_*.md            # Documentation versions
```

---

## 📋 PRÉ-REQUIS

### Environnement de Développement (Sandbox)
- ✅ Node.js 18+
- ✅ npm 9+
- ✅ PM2 (pré-installé)
- ✅ wrangler (Cloudflare CLI)
- ✅ Git

### Environnement de Production (Cloudflare Pages)
- ✅ Compte Cloudflare
- ✅ API Token Cloudflare (configuré)
- ✅ Base de données D1 créée
- ✅ Projet Cloudflare Pages créé

---

## 🚀 INSTALLATION SANDBOX (Développement)

### Étape 1 : Extraire le Backup
```bash
# Télécharger le backup
wget https://page.gensparksite.com/project_backups/hmed-v4.0.73-production-ready.tar.gz

# Extraire (restaure automatiquement le chemin /home/user/webapp)
tar -xzf hmed-v4.0.73-production-ready.tar.gz -C /

# Aller dans le dossier
cd /home/user/webapp
```

### Étape 2 : Installer les Dépendances
```bash
# Installer les packages npm
npm install
# ⏱️ Timeout: 300s recommandé
```

### Étape 3 : Build le Projet
```bash
# Build avec Vite
npm run build
# ✅ Durée attendue: ~2s
```

### Étape 4 : Initialiser la Base de Données Locale
```bash
# Appliquer les migrations D1 (local SQLite)
npm run db:migrate:local

# Charger les données de test (optionnel)
npm run db:seed
```

### Étape 5 : Démarrer le Service avec PM2
```bash
# Nettoyer le port 3000
fuser -k 3000/tcp 2>/dev/null || true

# Démarrer avec PM2
pm2 start ecosystem.config.cjs

# Vérifier le statut
pm2 list
```

### Étape 6 : Vérifier le Fonctionnement
```bash
# Test health check
curl http://localhost:3000/api/health
# ✅ {"status":"ok","database":"online"}

# Test API stats améliorations
curl http://localhost:3000/api/improvements/stats
# ✅ {"success":true,"pending":3,"validated":0}

# Accès navigateur
# http://localhost:3000
```

---

## 🌐 DÉPLOIEMENT CLOUDFLARE PAGES (Production)

### Étape 1 : Configurer Cloudflare API Key
```bash
# Dans GenSpark, aller dans l'onglet Deploy
# Configurer votre Cloudflare API Token

# Puis exécuter (dans sandbox)
# La fonction setup_cloudflare_api_key configurera automatiquement
```

### Étape 2 : Vérifier l'Authentification
```bash
npx wrangler whoami
# ✅ Devrait afficher votre compte Cloudflare
```

### Étape 3 : Créer la Base de Données D1 (Production)
```bash
# Créer la database D1
npx wrangler d1 create webapp-production

# Copier le database_id affiché dans wrangler.jsonc
```

### Étape 4 : Mettre à jour wrangler.jsonc
```jsonc
{
  "$schema": "node_modules/wrangler/config-schema.json",
  "name": "hmed-dashboard",
  "compatibility_date": "2024-01-01",
  "pages_build_output_dir": "./dist",
  "compatibility_flags": ["nodejs_compat"],
  
  "d1_databases": [
    {
      "binding": "DB",
      "database_name": "webapp-production",
      "database_id": "VOTRE-DATABASE-ID-ICI"  // ⚠️ À REMPLACER
    }
  ]
}
```

### Étape 5 : Appliquer les Migrations en Production
```bash
# Appliquer les migrations sur D1 production
npx wrangler d1 migrations apply webapp-production

# Vérifier que les tables sont créées
npx wrangler d1 execute webapp-production --command="SELECT name FROM sqlite_master WHERE type='table'"
```

### Étape 6 : Créer le Projet Cloudflare Pages
```bash
# Créer le projet (utiliser 'main' comme branche production)
npx wrangler pages project create hmed-dashboard \
  --production-branch main \
  --compatibility-date 2024-01-01
```

### Étape 7 : Build pour Production
```bash
# Build final
npm run build

# Vérifier que dist/ contient:
# - _worker.js (backend compilé)
# - _routes.json (routing)
# - static/ (assets frontend)
ls -lh dist/
```

### Étape 8 : Déployer sur Cloudflare Pages
```bash
# Déployer
npx wrangler pages deploy dist --project-name hmed-dashboard

# 🎉 Vous recevrez l'URL de production:
# https://hmed-dashboard.pages.dev
```

### Étape 9 : Configurer les Secrets (optionnel)
```bash
# Si vous utilisez des API externes, définir les secrets
npx wrangler pages secret put API_KEY --project-name hmed-dashboard

# Lister les secrets
npx wrangler pages secret list --project-name hmed-dashboard
```

---

## 🧪 TESTS POST-DÉPLOIEMENT

### Tests Sandbox (Développement)
```bash
# 1. Health check
curl http://localhost:3000/api/health

# 2. Badge améliorations
curl http://localhost:3000/api/improvements/stats

# 3. Charger la page
curl -I http://localhost:3000

# 4. Test production data
curl http://localhost:3000/api/production/2025-11-05
```

### Tests Production (Cloudflare Pages)
```bash
# Remplacer YOUR-PROJECT par votre nom de projet
export PROD_URL="https://hmed-dashboard.pages.dev"

# 1. Health check
curl $PROD_URL/api/health

# 2. Badge améliorations
curl $PROD_URL/api/improvements/stats

# 3. Charger la page
curl -I $PROD_URL

# 4. Test avec navigateur
# Ouvrir: https://hmed-dashboard.pages.dev
```

### Tests Fonctionnels (Navigateur)
1. ✅ **Page d'accueil** : Charge sans erreur
2. ✅ **Badge "3 en attente"** : Visible dans barre info tableau
3. ✅ **Click badge** : Ouvre modal AIC sur onglet Consultation
4. ✅ **Tableau production** : Affiche les données
5. ✅ **Saisie quantités** : Copie auto Produite → Conforme (Équipe 2: 1700 → 1700)
6. ✅ **Synchronisation** : Aucune erreur 502 dans console
7. ✅ **Justifications** : Boutons "Justifier" cliquables

---

## 🔧 SCRIPTS NPM DISPONIBLES

```json
{
  "dev": "vite",                              // Dev local (pas pour sandbox)
  "dev:sandbox": "wrangler pages dev dist",   // Dev sandbox
  "build": "vite build",                      // Build production
  "preview": "wrangler pages dev dist",       // Preview build
  "deploy": "npm run build && wrangler pages deploy dist",
  "deploy:prod": "npm run build && wrangler pages deploy dist --project-name hmed-dashboard",
  
  "db:migrate:local": "wrangler d1 migrations apply webapp-production --local",
  "db:migrate:prod": "wrangler d1 migrations apply webapp-production",
  "db:seed": "wrangler d1 execute webapp-production --local --file=./seed.sql",
  "db:reset": "rm -rf .wrangler/state/v3/d1 && npm run db:migrate:local && npm run db:seed",
  "db:console:local": "wrangler d1 execute webapp-production --local",
  "db:console:prod": "wrangler d1 execute webapp-production",
  
  "clean-port": "fuser -k 3000/tcp 2>/dev/null || true",
  "test": "curl http://localhost:3000"
}
```

---

## 🐛 DÉPANNAGE

### Erreur : "port 3000 already in use"
```bash
# Solution : Nettoyer le port
fuser -k 3000/tcp 2>/dev/null || true
# Ou
pm2 delete all
```

### Erreur : "DB binding not available"
```bash
# Vérifier que wrangler.jsonc contient le bon database_id
cat wrangler.jsonc | grep database_id

# Re-créer la database si nécessaire
npx wrangler d1 create webapp-production
```

### Erreur 502 : "Bad Gateway"
```bash
# Normal en sandbox (tunnel temporaire)
# Le code gère automatiquement avec retry

# Vérifier les logs
pm2 logs tableau-production --nostream
```

### Badge ne s'affiche pas
```bash
# Vérifier qu'il y a des améliorations en attente
curl http://localhost:3000/api/improvements/stats

# Créer une amélioration de test
curl -X POST http://localhost:3000/api/improvements \
  -H "Content-Type: application/json" \
  -d '{"date":"2025-11-05","hour":14,"team":"1","category":"qualite","description":"Test","impact":"Test","status":"pending"}'
```

### Build échoue
```bash
# Nettoyer et rebuild
rm -rf dist/ node_modules/
npm install
npm run build
```

---

## 📊 VERSIONS INCLUSES

### v4.0.70 (21:52 UTC)
- ✅ Fix 502 Bad Gateway dans DatabaseManager
- ✅ Retry automatique (2 tentatives)
- ✅ Timeout intelligent (5s)

### v4.0.71 (22:00 UTC)
- ✅ Module fetch-with-retry.js centralisé
- ✅ Fix 502 dans cross-device-sync.js
- ✅ Fix 502 dans updatePriorityAlerts

### v4.0.72 (22:06 UTC)
- ✅ Fix virgule milliers (1,700 → 1700)
- ✅ Équipe 2 quantités conformes correctes
- ✅ Regex pour distinguer décimale vs milliers

### v4.0.73 (22:13 UTC) - **ACTUEL**
- ✅ Badge "Améliorations en Attente" activé
- ✅ Appel initial checkPendingImprovements()
- ✅ Animation pulse orange/jaune
- ✅ Click ouvre modal AIC

---

## 📁 FICHIERS IMPORTANTS

### Configuration
- `wrangler.jsonc` : Config Cloudflare (database_id à adapter)
- `package.json` : Dépendances et scripts
- `vite.config.ts` : Config build Vite
- `ecosystem.config.cjs` : Config PM2 (sandbox uniquement)

### Backend
- `src/index.tsx` : API Hono (routes, DB, HTML)
- `migrations/*.sql` : Schémas base de données

### Frontend
- `public/static/app.js` : Application principale
- `public/static/amelioration-continue.js` : Module AIC
- `public/static/utils/fetch-with-retry.js` : Retry logic
- `public/static/utils/DatabaseManager.js` : Monitoring DB

### Documentation
- `CHANGELOG_v4.0.*.md` : Historique des versions
- `DIAGNOSTIC_v4.0.*.md` : Diagnostics techniques
- `DEPLOYMENT_v4.0.73.md` : Ce fichier

---

## 🔒 SÉCURITÉ

### Sandbox (Développement)
- ✅ `.dev.vars` pour variables d'environnement (pas commité)
- ✅ `.gitignore` configuré correctement
- ✅ Pas de secrets dans le code

### Production (Cloudflare)
- ✅ Utiliser `wrangler pages secret put` pour API keys
- ✅ Variables d'environnement via dashboard Cloudflare
- ✅ HTTPS forcé (automatique avec Cloudflare Pages)
- ✅ Base de données D1 isolée par environnement

---

## 📞 SUPPORT

### Logs
```bash
# Sandbox
pm2 logs tableau-production --nostream

# Production
npx wrangler pages tail --project-name hmed-dashboard
```

### Reset Complet (Sandbox)
```bash
# Arrêter services
pm2 delete all

# Nettoyer
rm -rf dist/ .wrangler/ node_modules/

# Réinstaller
npm install
npm run build
npm run db:reset
pm2 start ecosystem.config.cjs
```

---

## ✅ CHECKLIST DE DÉPLOIEMENT

### Avant Déploiement
- [ ] Backup téléchargé et extrait
- [ ] Node.js 18+ installé
- [ ] npm install réussi
- [ ] npm run build réussi
- [ ] Tests locaux passés

### Sandbox (Développement)
- [ ] PM2 configuré et démarré
- [ ] Service accessible sur localhost:3000
- [ ] Badge "3 en attente" visible
- [ ] Aucune erreur 502 persistante
- [ ] Synchronisation fonctionne

### Production (Cloudflare)
- [ ] API Token Cloudflare configuré
- [ ] Database D1 créée et migrée
- [ ] Projet Cloudflare Pages créé
- [ ] Build production réussi
- [ ] Déploiement réussi
- [ ] URL production accessible
- [ ] Tests fonctionnels passés

---

## 🎯 RÉSUMÉ

**Ce backup contient une application complète, testée et prête à déployer.**

### Garanties
- ✅ **0 erreur de build**
- ✅ **Toutes fonctionnalités testées**
- ✅ **Base de données avec données de test**
- ✅ **Documentation complète**
- ✅ **Scripts de déploiement fournis**

### Temps de Déploiement Estimé
- **Sandbox** : 5-10 minutes
- **Production** : 15-20 minutes (première fois)

---

**📦 Lien du Backup**
```
https://page.gensparksite.com/project_backups/hmed-v4.0.73-production-ready.tar.gz
```

**🎉 Prêt à déployer ! Suivez le guide ci-dessus pour une installation sans erreur.**
