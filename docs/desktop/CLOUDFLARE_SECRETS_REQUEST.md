# Demande de secrets Cloudflare pour le déploiement CI — H-MED

**À l’attention de : DSI / DevOps — Référent Cloudflare**  
**Émetteur : équipe projet H-MED Desktop** — **date : 24 décembre 2026**  
**Dépôt GitHub : `AlphaProduction/HMED`** (branche `main`) — workflow `.github/workflows/build.yml` (« Build & Deploy », job « Deploy to Cloudflare »)

> **Ne jamais transmettre les valeurs de token ou d’identifiant de compte dans un ticket, un e-mail, un fichier ou un journal.** Ce document ne contient aucune valeur de secret. La transmission se fait uniquement via le coffre-fort de secrets ou la saisie masquée dans GitHub.

## 1. Contexte et état actuel

- Le workflow GitHub Actions construit l’application (Tailwind v3.4.18 + Vite, `dist/_worker.js` et `dist/_routes.json`) et exécute les tests unitaires : ces étapes sont vertes.
- Le job **Deploy to Cloudflare** existe pour livrer l’application web `https://h-med.pages.dev` (projet Cloudflare Pages `h-med`, configuration `wrangler.jsonc`).
- Le 24/12/2026 à 02:01, le dépôt comptait **0 secret GitHub Actions configuré** (`gh api repos/AlphaProduction/HMED/actions/secrets` → `total_count = 0`). Le job Deploy vérifie la présence des secrets et **saute proprement le déploiement avec un warning** tant qu’ils manquent ; le CI reste vert mais **aucun déploiement Cloudflare réel n’a lieu**.
- Le job utilise Wrangler **4.42.0 local** (verrouillé dans `package-lock.json`), Node.js 20 et `npx --no-install wrangler pages deploy dist --project-name=h-med` ; la sortie Wrangler est visible dans les logs (plus d’action tierce qui la masque).

## 2. Secrets requis

| Nom exact du secret GitHub Actions | Rôle | Où l’obtenir | Remarque |
|---|---|---|---|
| `CLOUDFLARE_API_TOKEN` | Authentification API Cloudflare pour Wrangler | Cloudflare Dashboard → My Profile → API Tokens → Create Token (ou jeton existant fourni par le coffre-fort après rotation) | Utiliser un **jeton dédié CI**, à privilèges minimaux, avec date d’expiration ; ne jamais le mettre dans le dépôt, un script, un log ou un ticket. Les anciens secrets Cloudflare sont considérés comme exposés et doivent être **rotés** conformément à `docs/security/SECRET_ROTATION_PLAYBOOK.md`. |
| `CLOUDFLARE_ACCOUNT_ID` | Identifiant du compte Cloudflare cible qui porte le projet Pages `h-med` et les bases D1/D2 | Cloudflare Dashboard → compte cible → Workers & Pages (ou `npx wrangler whoami` après authentification) | À traiter comme une donnée protégée : stocker uniquement dans les secrets GitHub, ne pas l’afficher dans les rapports/logs. |

### Permissions/scopes du jeton API Cloudflare

Créer le jeton avec des permissions **limitées au compte cible** :

- **Account → Cloudflare Pages → Edit** : obligatoire pour déployer le projet Pages `h-med`.
- **Account → D1 → Edit** : à inclure si les bindings D1/D2 sont utilisés ou validés lors du déploiement. `wrangler.jsonc` déclare :
  - binding `DB` → base `aic-760-production` ;
  - binding `D2` → base `h-med-history-d2` (`migrations_dir: migrations-d2`).
- Optionnel : **Account → Account Settings → Read** (ou permission de lecture du compte) si `wrangler whoami` ou la résolution du compte cible en a besoin ; vérifier les noms exacts des permissions dans l’écran « Create Custom Token » de Cloudflare.
- **Principe du moindre privilège** : ne pas créer de jeton Global API Key ni de jeton « all accounts » ; limiter au compte Cloudflare cible ; prévoir une rotation et une révocation en cas de doute.

## 3. Où configurer les secrets

**Important** : les secrets doivent être des **Repository secrets** (ou secrets d’organisation explicitement accessibles au dépôt), car le job Deploy n’utilise pas d’`environment` GitHub. Ils doivent être disponibles sur la branche `main`.

### Option interface GitHub (recommandée)

1. Ouvrir `https://github.com/AlphaProduction/HMED/settings/secrets/actions`.
2. Cliquer **New repository secret**.
3. Créer `CLOUDFLARE_API_TOKEN` et coller la valeur du jeton (saisie masquée).
4. Créer `CLOUDFLARE_ACCOUNT_ID` et coller l’identifiant du compte.
5. Ne pas créer de secret dans un environnement de déploiement distinct sauf si le workflow est modifié pour le référencer.

### Option ligne de commande (`gh`)

```powershell
# Saisie sécurisée / masquée demandée par gh — ne jamais passer la valeur en argument visible ni l'écrire dans un fichier :
gh secret set CLOUDFLARE_API_TOKEN --repo AlphaProduction/HMED
gh secret set CLOUDFLARE_ACCOUNT_ID --repo AlphaProduction/HMED

# Vérification : seuls les NOMS doivent être affichés (aucune valeur) :
gh secret list --repo AlphaProduction/HMED
```

- Utiliser un poste protégé et une session `gh` authentifiée avec les droits d’administration du dépôt.
- Effacer les variables temporaires/collatables après usage ; ne pas journaliser les sorties contenant des valeurs.

## 4. Vérification après configuration

1. **Contrôler les noms (sans valeurs)** : `gh secret list --repo AlphaProduction/HMED` doit afficher `CLOUDFLARE_API_TOKEN` et `CLOUDFLARE_ACCOUNT_ID` (les valeurs ne sont jamais consultables).
2. **Relancer le workflow** sur `main` :
   - soit un nouveau push sur `main` ;
   - soit manuellement : `gh workflow run build.yml --repo AlphaProduction/HMED --ref main` (ou GitHub → Actions → Build & Deploy → Run workflow).
   - La condition du job Deploy accepte désormais `push` **et** `workflow_dispatch` sur `main`.
3. **Suivre le run** : `gh run list --repo AlphaProduction/HMED --workflow build.yml --limit 3`, puis `gh run view <id> --repo AlphaProduction/HMED` ou `gh run view <id> --log`.
4. **Critères de succès** :
   - job **Build Application** vert (Tailwind, Vite, `dist/_worker.js`, `dist/_routes.json`, artefact uploadé) ;
   - job **Run Tests** vert ;
   - job **Deploy to Cloudflare** : `Check Cloudflare credentials` sans warning, `Download Build Artifact` **success** (non skippée), `Deploy to Cloudflare Pages` **success** (non skippée), `Deployment Summary` affiche l’URL `https://h-med.pages.dev` ;
   - la **sortie Wrangler apparaît** dans le log de l’étape `Deploy to Cloudflare Pages` (commande directe `npx --no-install wrangler pages deploy dist --project-name=h-med`) ;
   - contrôle post-déploiement : `GET https://h-med.pages.dev/api/health` répond `200` avec `status: ok` (sans donnée sensible).
5. **En cas d’échec** : la sortie Wrangler complète est désormais visible dans les logs du job Deploy (pas de message masqué par une action tierce). Relever uniquement le message d’erreur et le code de sortie, **sans copier de token/cookie/identifiant complet**, et ouvrir un ticket DSI/DevOps. Vérifier notamment : jeton expiré/révoqué, mauvais compte/account ID, permission `Cloudflare Pages → Edit` manquante, permission D1 manquante ou droit insuffisant sur le projet `h-med`.

## 5. Checklist de remise DSI/DevOps

- [ ] Jeton Cloudflare dédié CI créé ou ancien jeton **roté**, avec expiration et périmètre minimal : Account → Cloudflare Pages → Edit (+ D1 → Edit si bindings utilisés).
- [ ] Compte cible confirmé : projet Pages `h-med`, bases `aic-760-production` (DB) et `h-med-history-d2` (D2) accessibles.
- [ ] `CLOUDFLARE_API_TOKEN` configuré dans **GitHub → Settings → Secrets and variables → Actions** (secret de dépôt).
- [ ] `CLOUDFLARE_ACCOUNT_ID` configuré de la même façon.
- [ ] Aucune valeur de secret communiquée par ticket/e-mail/fichier/log ; valeurs effacées des variables temporaires.
- [ ] `gh secret list --repo AlphaProduction/HMED` montre les deux noms uniquement.
- [ ] Workflow relancé (push `main` ou `workflow_dispatch`) ; job Deploy non skippé, étape Wrangler verte, URL `https://h-med.pages.dev` mise à jour.
- [ ] Si échec : message Wrangler complet transmis (sans secret) à l’équipe projet pour correction.

**Contact projet** : Architecte/Chef de projet H-MED — **Responsable côté DSI/DevOps** : ______________________ — **date de remise attendue** : avant le prochain déploiement web de `main`.
