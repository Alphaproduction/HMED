# 🚀 Instructions de Déploiement H-MED MES v2.0

## 📦 Fichier de Sauvegarde

**Téléchargement :**
```
https://page.gensparksite.com/project_backups/hmed-mes-v2-refactored.tar.gz
```

**Taille :** 96.5 MB
**Contenu :** Application complète refactorisée avec architecture modulaire

## 🔧 Installation

### 1. Extraire l'archive

```bash
# Extraire dans votre répertoire de travail
tar -xzf hmed-mes-v2-refactored.tar.gz
cd webapp
```

### 2. Installer les dépendances

```bash
npm install --legacy-peer-deps
```

### 3. Configuration de la base de données

```bash
# Initialiser la base de données locale
npm run db:reset

# Ou manuellement :
# 1. Créer la structure
npm run db:migrate:local

# 2. Insérer les données de test
npm run db:seed
```

## 🏗️ Développement Local

### Méthode 1 : Mode Sandbox (Recommandé)

```bash
# 1. Build l'application
npm run build

# 2. Démarrer avec PM2
pm2 start ecosystem.config.cjs

# 3. Vérifier le statut
pm2 status

# 4. Voir les logs
pm2 logs --nostream

# 5. Tester l'API
curl http://localhost:3000/api/health
```

### Méthode 2 : Mode Développement Vite

```bash
# Serveur de développement avec hot-reload
npm run dev
```

## 📡 URLs de Test

| Endpoint | URL | Description |
|----------|-----|-------------|
| Interface | http://localhost:3000 | Application principale |
| Health Check | http://localhost:3000/api/health | Status API |
| Production | http://localhost:3000/api/production/2025-11-05 | Données production |
| Downtime | http://localhost:3000/api/downtime-justifications/2025-11-05 | Justifications |
| Config | http://localhost:3000/api/config/teams | Configuration équipes |

## 🔐 Configuration Cloudflare

### 1. Créer la base de données D1 (Production)

```bash
# Créer la base
npx wrangler d1 create hmed-production

# Copier l'ID retourné dans wrangler.jsonc
# Exemple :
# database_id: "xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx"
```

### 2. Appliquer les migrations en production

```bash
# Migrer la structure
npm run db:migrate:prod

# Optionnel : Insérer des données de test
npx wrangler d1 execute hmed-production --file=./seed.sql
```

### 3. Configuration wrangler.jsonc

```jsonc
{
  "$schema": "node_modules/wrangler/config-schema.json",
  "name": "h-med-mes-v2",
  "compatibility_date": "2025-10-04",
  "pages_build_output_dir": "./dist",
  "compatibility_flags": [
    "nodejs_compat"
  ],
  "d1_databases": [
    {
      "binding": "DB",
      "database_name": "hmed-production",
      "database_id": "VOTRE-DATABASE-ID-ICI"
    }
  ]
}
```

## 🌐 Déploiement sur Cloudflare Pages

### Méthode Automatique

```bash
# Build et déploiement en une commande
npm run deploy
```

### Méthode Manuel

```bash
# 1. Build l'application
npm run build

# 2. Déployer sur Cloudflare Pages
npx wrangler pages deploy dist --project-name h-med-mes-v2
```

### Résultat

Vous obtiendrez 2 URLs :
- **Production** : `https://h-med-mes-v2.pages.dev`
- **Branch** : `https://main.h-med-mes-v2.pages.dev`

## 🐛 Troubleshooting

### Problème : Port 3000 déjà utilisé

```bash
npm run clean-port
# ou
fuser -k 3000/tcp
```

### Problème : Erreur de migration

```bash
# Reset complet de la DB
npm run db:reset
```

### Problème : Build échoue

```bash
# Nettoyer le cache
rm -rf node_modules dist .wrangler
npm install --legacy-peer-deps
npm run build
```

### Problème : PM2 ne démarre pas

```bash
# Supprimer tous les processus
pm2 delete all

# Redémarrer
pm2 start ecosystem.config.cjs
```

## 📊 Vérification du Déploiement

### Tests API

```bash
# Health check
curl https://h-med-mes-v2.pages.dev/api/health

# Production data (remplacer la date)
curl https://h-med-mes-v2.pages.dev/api/production/2025-11-05

# Teams configuration
curl https://h-med-mes-v2.pages.dev/api/config/teams
```

### Tests Frontend

1. Ouvrir `https://h-med-mes-v2.pages.dev` dans un navigateur
2. Vérifier l'affichage du tableau de production
3. Tester la navigation par date
4. Vérifier les KPIs (TRS, TRG, Production, Qualité)
5. Tester la saisie de données

## 🔄 Mise à jour de l'application

```bash
# 1. Pull les dernières modifications
git pull origin main

# 2. Installer les nouvelles dépendances
npm install --legacy-peer-deps

# 3. Appliquer les migrations
npm run db:migrate:local   # Local
npm run db:migrate:prod    # Production

# 4. Rebuild
npm run build

# 5. Redéployer
npm run deploy
```

## 📝 Scripts Utiles

```bash
# Développement
npm run dev                # Vite dev server
npm run dev:sandbox       # Wrangler avec D1 local
npm run build             # Build production

# Base de données
npm run db:migrate:local  # Migrer local
npm run db:migrate:prod   # Migrer production
npm run db:seed           # Insérer données test
npm run db:reset          # Reset complet local

# Git
npm run git:init          # Init git repo
npm run git:commit "msg"  # Commit rapide

# Utilitaires
npm run clean-port        # Libérer port 3000
```

## 🆘 Support

### Documentation

- **README.md** : Guide complet de l'application
- **REFACTORING_REPORT.md** : Rapport de refactorisation
- **ARCHITECTURE_ES6.md** : Architecture frontend (ancien projet)
- **ANALYSE_APPROFONDIE_AMELIORATIONS.md** : Analyse détaillée (ancien projet)

### Logs

```bash
# Logs PM2
pm2 logs --nostream

# Logs Cloudflare
npx wrangler pages deployment tail
```

### URLs Utiles

- **Cloudflare Dashboard** : https://dash.cloudflare.com
- **D1 Console** : https://dash.cloudflare.com/d1
- **Pages Console** : https://dash.cloudflare.com/pages

---

**H-MED MES v2.0** - *Déploiement simplifié pour production edge* 🚀
