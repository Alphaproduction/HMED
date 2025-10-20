# 🚀 GUIDE DE DÉPLOIEMENT - Tableau de Bord Production Cosmétique

## 📦 BACKUP DISPONIBLE

**URL de téléchargement :**
```
https://page.gensparksite.com/project_backups/webapp_production_v1_enriched.tar.gz
```

**Taille :** 7.8 MB  
**Contenu :** Projet complet avec :
- 21 catégories MES (210+ causes d'arrêts)
- IA Expert enrichie avec solutions contextuelles
- Interface complète production cosmétique
- Base de données D1 configurée
- Tous les scripts et assets

---

## 🔧 DÉPLOIEMENT LOCAL (Développement)

### Prérequis
```bash
Node.js 18+
npm ou pnpm
Wrangler CLI
```

### Installation
```bash
# 1. Extraire le backup
tar -xzf webapp_production_v1_enriched.tar.gz
cd webapp

# 2. Installer les dépendances
npm install

# 3. Build du projet
npm run build

# 4. Démarrage développement
npm run dev
# Ou avec PM2 (daemon)
pm2 start ecosystem.config.cjs
```

### Test local
```bash
# L'application sera disponible sur
http://localhost:3000
```

---

## ☁️ DÉPLOIEMENT CLOUDFLARE PAGES

### Étape 1 : Configuration API Cloudflare

1. Allez sur https://dash.cloudflare.com/profile/api-tokens
2. Créez un token avec permissions :
   - `Cloudflare Pages:Edit`
   - `Account:Read`
3. Copiez le token généré

### Étape 2 : Configuration Wrangler

```bash
# Connecter Wrangler avec votre compte
npx wrangler login

# Ou utiliser le token directement
export CLOUDFLARE_API_TOKEN="votre-token-ici"
```

### Étape 3 : Créer le projet Pages

```bash
# Créer le projet Cloudflare Pages
npx wrangler pages project create ch09 \
  --production-branch main \
  --compatibility-date 2024-01-01
```

### Étape 4 : Déployer

```bash
# Build du projet
npm run build

# Déployer sur Cloudflare Pages
npx wrangler pages deploy dist --project-name ch09
```

**URLs générées :**
- Production : `https://random-id.ch09.pages.dev`
- Branch : `https://main.ch09.pages.dev`

### Étape 5 : Configuration D1 Database (Optionnel)

Si vous souhaitez activer la base de données :

```bash
# Créer la base D1
npx wrangler d1 create ch09-production

# Copier le database_id dans wrangler.jsonc
# Puis appliquer les migrations
npx wrangler d1 migrations apply ch09-production
```

---

## 🐙 DÉPLOIEMENT GITHUB

### Configuration GitHub

1. **Créer un dépôt GitHub**
   ```bash
   # Aller sur github.com et créer un nouveau dépôt
   # Puis :
   git remote add origin https://github.com/VOTRE-USERNAME/webapp.git
   ```

2. **Pousser le code**
   ```bash
   git push -u origin main
   ```

### GitHub Actions (CI/CD automatique)

Créer `.github/workflows/deploy.yml` :

```yaml
name: Deploy to Cloudflare Pages

on:
  push:
    branches: [main]

jobs:
  deploy:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v3
      
      - name: Setup Node.js
        uses: actions/setup-node@v3
        with:
          node-version: '18'
      
      - name: Install dependencies
        run: npm ci
      
      - name: Build
        run: npm run build
      
      - name: Deploy to Cloudflare Pages
        uses: cloudflare/pages-action@v1
        with:
          apiToken: ${{ secrets.CLOUDFLARE_API_TOKEN }}
          accountId: ${{ secrets.CLOUDFLARE_ACCOUNT_ID }}
          projectName: ch09
          directory: dist
```

Ajouter dans GitHub Secrets :
- `CLOUDFLARE_API_TOKEN`
- `CLOUDFLARE_ACCOUNT_ID`

---

## 📊 STRUCTURE DU PROJET

```
webapp/
├── src/
│   └── index.tsx              # Template HTML principal + Routes API
├── public/
│   └── static/
│       ├── app.js            # Application principale (419KB)
│       ├── cosmetic-ai-chat.js # IA Expert (45KB)
│       ├── production-chart.js # Graphiques
│       ├── style.css         # Styles (102KB)
│       └── ... (autres scripts)
├── dist/                      # Build output (généré)
├── wrangler.jsonc            # Config Cloudflare
├── package.json              # Dépendances
├── ecosystem.config.cjs      # Config PM2
└── DEPLOYMENT.md             # Ce fichier
```

---

## 🎯 FONCTIONNALITÉS DÉPLOYÉES

### ✅ 21 Catégories MES
- 🕐 Début/Fin de Poste
- ☕ Pauses Réglementaires
- 🔄 Changements Série/Format
- 🔧 Maintenance Préventive
- 🎯 Contrôle Qualité
- 📦 Matières Premières
- ⚡ Incidents Techniques
- 🏭 8 Machines spécifiques

### ✅ 210+ Causes d'Arrêts
Toutes les causes standards d'une ligne cosmétique de tubes de crème

### ✅ IA Expert Enrichie
- Détection automatique 13 catégories
- Solutions procédurales contextuelles
- Durées standard indiquées
- Protocoles BPF intégrés
- Numéros urgence (Maintenance: 2345, Magasin: 1234)

### ✅ Interface Production
- Tableau temps réel
- Graphiques évolution
- KPIs dynamiques (TRS, TRG, TRQ)
- Alertes prioritaires
- Traçabilité complète

---

## 🔑 VARIABLES D'ENVIRONNEMENT

### Production Cloudflare
Aucune variable requise pour fonctionnement de base.

### Avec D1 Database (Optionnel)
Configuré dans `wrangler.jsonc` :
```jsonc
{
  "d1_databases": [
    {
      "binding": "DB",
      "database_name": "ch09-production",
      "database_id": "your-database-id"
    }
  ]
}
```

---

## 📞 SUPPORT

### Logs Application
```bash
# Développement local
pm2 logs tableau-production --nostream

# Production Cloudflare
npx wrangler pages deployment tail
```

### Debugging
```bash
# Test endpoints API
curl https://ch09.pages.dev/api/production/2024-01-20

# Vérifier build
npm run build && ls -lh dist/
```

---

## 📝 CHANGELOG

### Version 1.0 - Enrichissement MES
- ✅ 21 catégories MES complètes
- ✅ 210+ causes d'arrêts spécifiques
- ✅ IA Expert avec solutions contextuelles
- ✅ Détection automatique catégories
- ✅ Protocoles BPF intégrés
- ✅ Interface optimisée
- ✅ Toutes erreurs 404 corrigées
- ✅ Cerveau IA fonctionnel
- ✅ Colonnes tableau alignées

---

## 🎉 STATUT

✅ **Projet prêt pour déploiement**  
✅ **Backup sauvegardé**  
✅ **Code committé (Git)**  
⏳ **Configuration Cloudflare API requise**  
⏳ **Configuration GitHub requise**

---

**Développé avec ❤️ pour la production cosmétique**
