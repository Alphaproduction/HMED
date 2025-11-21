# 🤖 GitHub Actions Workflows

## 📋 Workflows Disponibles

### 1. 🚀 Build & Deploy (`build.yml`)

**Déclencheurs**:
- Push sur `main` ou `develop`
- Pull Request vers `main`
- Déclenchement manuel (workflow_dispatch)

**Jobs**:
- **build**: Compile l'application et crée l'artifact
- **deploy**: Déploie sur Cloudflare Pages (main uniquement)
- **test**: Exécute les tests unitaires

**Durée**: ~5-10 minutes

---

### 2. 🔍 PR Checks (`pr-checks.yml`)

**Déclencheurs**:
- Pull Request (ouverture, synchronisation)

**Jobs**:
- **lint**: Vérification qualité code TypeScript
- **build-check**: Validation que le build passe
- **size-check**: Vérification taille bundle (<10 MB)
- **pr-summary**: Résumé des résultats

**Durée**: ~5-8 minutes

---

## 🔧 Configuration Requise

### Secrets GitHub

Pour activer le déploiement automatique, ajoutez ces secrets dans GitHub:

1. **CLOUDFLARE_API_TOKEN**: Token API Cloudflare
   - Aller sur: https://dash.cloudflare.com/profile/api-tokens
   - Créer un token avec permissions "Cloudflare Pages"

2. **CLOUDFLARE_ACCOUNT_ID**: ID compte Cloudflare
   - Visible dans l'URL du dashboard Cloudflare
   - Format: `abc123def456...`

**Ajout des secrets**:
```
GitHub Repo → Settings → Secrets and variables → Actions → New repository secret
```

---

## 📊 Artifacts

### Build Artifacts
Les artifacts sont conservés **30 jours** :
- `dist-{sha}`: Build complet prêt à déployer
- Téléchargeable via: Actions → Run → Artifacts

---

## 🚀 Utilisation

### Déploiement Manuel

1. Aller sur: **Actions** → **Build & Deploy**
2. Cliquer: **Run workflow**
3. Sélectionner la branche
4. Cliquer: **Run workflow**

### Build Local puis Upload

```bash
# 1. Build localement
npm run build

# 2. Déployer avec wrangler
npx wrangler pages deploy dist --project-name=webapp
```

---

## 🐛 Dépannage

### Build Timeout
Si le build timeout dans GitHub Actions:
1. Vérifier la taille des fichiers (`app.js`, `index.tsx`)
2. Considérer le refactoring modulaire (voir `docs/REFACTORING_PLAN.md`)
3. Augmenter `timeout-minutes` dans le workflow

### Déploiement Échoue
1. Vérifier les secrets GitHub (CLOUDFLARE_API_TOKEN)
2. Vérifier que le projet Cloudflare existe
3. Vérifier les logs dans Actions

### Tests Échouent
Les tests sont configurés avec `continue-on-error: true` pour ne pas bloquer le build.
Pour les activer:
1. Configurer les tests (`npm test`)
2. Retirer `continue-on-error` du workflow

---

## 📈 Améliorations Futures

- [ ] Ajout de tests E2E avec Playwright
- [ ] Cache des dépendances npm
- [ ] Notifications Slack/Discord
- [ ] Preview deployments pour PRs
- [ ] Semantic versioning automatique
- [ ] Changelog automatique

---

## 📝 Notes

- Les workflows utilisent Node.js 20 LTS
- Le cache npm est activé pour accélérer les builds
- Les artifacts sont conservés 30 jours
- Le déploiement est automatique sur `main` uniquement
