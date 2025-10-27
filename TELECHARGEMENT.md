# 📦 Téléchargement Application - Version v2.5.12

## 🔗 Lien de Téléchargement

### ⬇️ **Archive Complète**
**https://page.gensparksite.com/project_backups/tableau-production-v2.5.12-final.tar.gz**

---

## 📊 Informations Archive

- **Nom**: `tableau-production-v2.5.12-final.tar.gz`
- **Taille**: ~48.3 MB
- **Format**: TAR.GZ (compressé)
- **Version**: v2.5.12 (FINALE - Tous problèmes résolus)
- **Date**: 27 Octobre 2025

---

## 📝 Contenu de l'Archive

### ✅ Code Source Complet
```
webapp/
├── src/              # Code TypeScript/Hono
├── public/           # Fichiers statiques (JS, CSS, images)
├── migrations/       # Migrations base de données D1
├── dist/             # Build production (prêt à déployer)
├── wrangler.jsonc    # Configuration Cloudflare
├── package.json      # Dépendances npm
└── README.md         # Documentation
```

### ✅ Corrections Incluses

#### v2.5.12 (FINALE)
- ✅ Fix SyntaxError "Unexpected token '&'" (emoji UTF-8)
- ✅ Application 100% opérationnelle

#### v2.5.11
- ✅ Fix erreur 500 Internal Server Error
- ✅ Endpoint `/api/db-migrate` pour migrations
- ✅ Migration base D1 production

#### v2.5.9
- ✅ Fix persistance justifications d'arrêts
- ✅ Schéma DB aligné avec API
- ✅ Table `downtime_column_state` créée

---

## 🚀 Installation et Déploiement

### 1. Extraction de l'Archive

```bash
# Télécharger
wget https://page.gensparksite.com/project_backups/tableau-production-v2.5.12-final.tar.gz

# Extraire
tar -xzf tableau-production-v2.5.12-final.tar.gz

# Accéder au projet
cd home/user/webapp
```

### 2. Installation des Dépendances

```bash
npm install
```

### 3. Configuration Cloudflare

Modifiez `wrangler.jsonc` avec vos identifiants :

```jsonc
{
  "name": "votre-projet",
  "d1_databases": [{
    "binding": "DB",
    "database_name": "votre-base-production",
    "database_id": "votre-database-id"
  }]
}
```

### 4. Créer la Base de Données D1

```bash
# Créer base D1
npx wrangler d1 create votre-base-production

# Copier le database_id dans wrangler.jsonc
```

### 5. Build de l'Application

```bash
npm run build
```

### 6. Déploiement sur Cloudflare Pages

```bash
# Définir token API
export CLOUDFLARE_API_TOKEN='votre-token-api'

# Déployer
npx wrangler pages deploy dist --project-name votre-projet
```

### 7. Migration de la Base de Données

Après le premier déploiement, initialisez la base :

```bash
# Via curl sur votre URL déployée
curl -X POST https://votre-projet.pages.dev/api/db-migrate
```

---

## 🌐 Application Déployée (Référence)

### URL de Production (ch09)
**https://cb305acc.ch09.pages.dev**

Cette URL est la version de référence avec toutes les corrections appliquées.

---

## 📋 Fichiers de Configuration Importants

### `wrangler.jsonc`
Configuration Cloudflare Workers/Pages et binding D1

### `package.json`
Scripts disponibles :
- `npm run build` - Build production
- `npm run dev` - Développement local
- `npm run deploy` - Build + Deploy
- `npm run db:migrate:local` - Migration locale
- `npm run db:migrate:prod` - Migration production

### `vite.config.ts`
Configuration Vite pour build Cloudflare Pages

---

## 🔧 Maintenance

### Mettre à Jour la Base de Données

Si vous ajoutez des migrations :

```bash
# Local
npx wrangler d1 migrations apply votre-base --local

# Production
curl -X POST https://votre-projet.pages.dev/api/db-migrate
```

### Vérifier les Logs

```bash
# Logs Wrangler
npx wrangler pages deployment tail

# Console navigateur
F12 → Console (doit afficher 0 erreurs)
```

---

## 📞 Support

### Structure du Projet
- `src/index.tsx` - Backend Hono (API routes)
- `public/static/` - Frontend JavaScript/CSS
- `migrations/` - Fichiers SQL de migration
- `dist/` - Build production

### Endpoints API Importants
- `/api/db-migrate` - Migration automatique base de données
- `/api/downtime-state/:date` - États colonnes arrêts
- `/api/downtime-justifications` - Justifications arrêts
- `/api/production/:date` - Données production

### Troubleshooting
1. **Erreur 500** : Exécutez `/api/db-migrate`
2. **Table manquante** : Vérifiez migrations appliquées
3. **Données perdues** : Vérifiez schéma DB
4. **SyntaxError** : Vérifiez encodage UTF-8 fichiers

---

## ✅ Checklist Post-Installation

- [ ] npm install réussi
- [ ] Base D1 créée
- [ ] wrangler.jsonc configuré
- [ ] npm run build réussi
- [ ] Déploiement Cloudflare réussi
- [ ] /api/db-migrate exécuté
- [ ] Console navigateur sans erreurs
- [ ] Authentification fonctionnelle
- [ ] Justifications persistées après refresh

---

## 🎉 Version Finale

**Cette archive contient la version FINALE et OPÉRATIONNELLE de l'application avec tous les bugs résolus.**

- ✅ Persistance justifications
- ✅ Erreur 500 corrigée
- ✅ SyntaxError résolu
- ✅ Encodage UTF-8 correct
- ✅ Base de données migrée
- ✅ Tests validés

**Prêt pour la production !** 🚀
