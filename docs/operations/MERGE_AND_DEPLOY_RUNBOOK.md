# Runbook de fusion et de déploiement — H-MED

Document opérationnel pour un humain. **Aucune commande de ce runbook n'a été exécutée pendant la mission de clôture** : ni fusion, ni application du patch, ni purge d'historique, ni déploiement, ni rotation de secret.

## Conventions

- Sauf mention contraire, exécuter les commandes dans **Git Bash** (sous Windows) depuis la racine du nouveau dépôt :
  ```bash
  REPO="/c/Users/blakh/OneDrive/Bureau/H-MED DEVELOPPEMENT/H-MED/H-MED-v9.7.7-nuclear-security Version Stable (Golden Master)/webapp-remediation-2026-12"
  cd "$REPO"
  ```
- Les valeurs entre chevrons (`<URL_DU_DEPOT>`, `<domaine>`, `<merge_commit_sha>`, `<bundle>`) sont à remplacer par l'humain. Aucune valeur de secret ne doit être écrite dans un fichier, un ticket ou l'historique du shell.
- Le dossier `webapp` d'origine n'est **jamais** modifié par ce runbook ; toutes les opérations se font dans le clone de travail `webapp-remediation-2026-12` ou dans un nouveau clone de secours.
- Références : rotation des secrets `docs/security/SECRET_ROTATION_PLAYBOOK.md` ; décision d'identité `docs/security/AUTH_DECISION.md` ; plan de couverture `docs/quality/COVERAGE_PLAN.md` ; rapport de remédiation `REMEDIATION_REPORT.md`.
- État de référence à la rédaction : branche `fix/security-remediation-2026-12`, 26 commits de remédiation jusqu'à `dd9dd0a`, plus 2 commits documentaires de clôture (présent runbook et mise à jour du rapport), soit **28 commits** depuis `main` (`b7faa64`) au moment de la rédaction. Les hash des commits documentaires sont visibles dans `git log --oneline main..HEAD`.

---

## Étape 1 — Prérequis avant toute fusion

### Prérequis (tous obligatoires, à cocher avec l'équipe)

- [ ] **Rotation des secrets effectuée** conformément à `docs/security/SECRET_ROTATION_PLAYBOOK.md`. Ordre recommandé : secrets exposés dans le core dump (jeton API Cloudflare, clés privées, jetons/cookies) → `CRON_SECRET` → `SESSION_SECRET` → mot de passe partagé et suppression du compte partagé. La rotation n'attend pas la purge d'historique git.
- [ ] **Décision d'identité tranchée** et documentée dans `docs/security/AUTH_DECISION.md` (Option A Cloudflare Access recommandée, ou Option B IdP interne OIDC/SAML). La configuration retenue est appliquée (par exemple application Cloudflare Access activée sur le projet Pages `h-med`, `ACCESS_TEAM_DOMAIN`, `ACCESS_AUD`, `ACCESS_ADMIN_EMAILS`, `ACCESS_DEFAULT_ROLE`, `SELF_URL` définis). Sans identité configurée, toutes les routes `/api/*` protégées répondent 401 et l'application n'est pas exploitable par les opérateurs.
- [ ] **Revue de code de la branche effectuée** : `fix/security-remediation-2026-12`, 26 commits de remédiation jusqu'à `dd9dd0a`, avec attention particulière à `cfda881` (remplacement des `any`, types D1, `ContentfulStatusCode`, `JustificationInput`), aux middlewares `auth.ts`/`security.ts`/`errors.ts`/`rateLimit.ts` et aux tests de sécurité. Revue approuvée par au moins un relecteur autre que l'auteur.
- [ ] **Migrations D1/D2 vérifiées** : état réel des migrations 0028/0029 sur `aic-760-production` (lecture seule) ; sauvegarde D1/D2 disponible ; aucune migration exécutée sans validation (voir P1-MIGR-08 dans `REMEDIATION_REPORT.md`).
- [ ] **Secrets Wrangler définis** : `CRON_SECRET`, `SESSION_SECRET` et, si le login applicatif est retenu, les secrets IdP ; `CLOUDFLARE_API_TOKEN`/`CLOUDFLARE_ACCOUNT_ID` valides pour le déploiement.
- [ ] **Poste de travail prêt** : `git status --porcelain` vide, `wrangler` authentifié (`npx wrangler whoami`), Node/npm disponibles.

### Commandes de contrôle

```bash
cd "$REPO"
git status --porcelain
git branch --show-current
npx wrangler whoami
npx wrangler pages secret list --project-name h-med
npx wrangler d1 migrations list aic-760-production --remote
```

### Vérification post-étape

- `git status --porcelain` ne retourne rien ; la branche courante est `fix/security-remediation-2026-12`.
- `wrangler whoami` identifie le bon compte ; `pages secret list` montre au minimum `CRON_SECRET` et `SESSION_SECRET` (les valeurs ne sont jamais affichées) ; la liste des migrations distingue clairement les migrations appliquées et en attente.
- Les cases de la checklist sont cochées et datées dans le journal de déploiement de l'équipe.

### Rollback

Aucune modification n'est faite à cette étape. Si un prérequis manque, **arrêter ici** : ne pas fusionner, ne pas déployer, planifier l'action manquante (rotation, décision d'identité, revue, sauvegarde).

---

## Étape 2 — Revue finale de la branche

### Prérequis

Étape 1 validée ; arbre de travail propre ; aucune modification non commitée.

### Commandes

```bash
cd "$REPO"
git status --porcelain
git branch --show-current
git log --oneline main..HEAD
git diff --stat main...HEAD
npx tsc --noEmit
npm test -- --runInBand
npx vite build
bash -n scripts/purge-history.sh
```

### Vérification post-étape

- `git branch --show-current` affiche `fix/security-remediation-2026-12`.
- `git log --oneline main..HEAD` liste l'historique attendu : les **26 commits de remédiation** de `45b1365` à `dd9dd0a`, complétés par les **2 commits documentaires de clôture** (présent runbook et mise à jour du rapport), soit **28 commits** au moment de la rédaction ; vérifier qu'aucun commit étranger ou hors périmètre n'apparaît (le hash des 2 commits documentaires se lit dans la sortie).
- `git diff --stat main...HEAD` montre les fichiers de remédiation et de documentation attendus, sans fichier d'artefact sensible (`core`, `coverage/`, `backups/`, `.har`, logs).
- `npx tsc --noEmit` : **0 erreur**, exit 0.
- `npm test -- --runInBand` : **15 suites, 190 tests passés**, exit 0.
- `npx vite build` : exit 0, `dist/_worker.js` d'environ 417 Ko, `_routes.json`, `_headers` et assets vendorisés présents dans `dist/`.
- `bash -n scripts/purge-history.sh` : exit 0 (script non exécuté).

### Rollback

Étape en lecture seule. En cas d'échec, corriger sur la branche par un ou plusieurs commits supplémentaires (revue), sans réécrire l'historique ni amender les commits déjà revus.

---

## Étape 3 — Fusion de la branche

### Prérequis

Étape 2 validée ; `main` locale à jour (`b7faa64` ou successeur autorisé) ; arbre propre ; décision de stratégie de fusion prise par l'équipe.

### Stratégie recommandée

**Merge commit (`git merge --no-ff`)** plutôt que rebase :

- il préserve les **hash exacts** des 26 commits de remédiation et des commits de clôture, qui sont cités dans `REMEDIATION_REPORT.md`, les tickets P1, les playbooks et les messages de commit (`cfda881`, `dd9dd0a`, etc.) ;
- il conserve la granularité et l'ordre de revue des lots A/B/C et des correctifs de clôture ;
- il permet un rollback unique de l'intégration via `git revert -m 1 <merge_commit_sha>` sans réécrire `main`.

Un rebase reste possible si l'équipe impose un historique linéaire, mais il réécrirait tous les hashes de la branche et imposerait de mettre à jour les références documentaires ; il n'est pas recommandé ici.

### Commandes

```bash
cd "$REPO"
git switch main
git status --porcelain
git fetch origin
git merge --ff-only origin/main
git merge --no-ff fix/security-remediation-2026-12 -m "Merge branch 'fix/security-remediation-2026-12' into main"
git log --oneline -5
npm ci
npx tsc --noEmit
npm test -- --runInBand
npx vite build
```

### Vérification post-fusion

- La fusion se termine sans conflit ; `git log --oneline -5` montre le commit de fusion en tête, puis les commits récents de la branche (dont `dd9dd0a`).
- `git status --porcelain` est vide.
- Sur `main` fusionnée : `npx tsc --noEmit` (0 erreur), `npm test -- --runInBand` (15 suites, 190 tests), `npx vite build` (exit 0) passent à l'identique.

### Rollback

- En cas de conflit pendant la fusion : `git merge --abort` (aucune modification conservée).
- Après une fusion locale **non poussée** : `git reset --hard ORIG_HEAD` pour revenir à l'état antérieur de `main` (commande locale destructive pour les modifications non suivies : vérifier d'abord `git status`).
- Après fusion partagée/poussée : `git revert -m 1 <merge_commit_sha>`, relancer `npm test`, `npx tsc --noEmit`, `npx vite build`, puis redéployer la version saine ; ne pas réécrire `main` hors purge d'historique approuvée.

---

## Étape 4 — Application du patch v10.3.9

### Prérequis

Étape 3 terminée sur `main` ; arbre propre ; patch archivé vérifié : `docs/patches/patch-v10.3.9.patch` (2 573 octets, SHA-256 `73062F40AE237C9C3665A4DAD3D710B2197070EE34CDA0535F211F139F33F062`, 1 fichier `public/static/app.js`, 3 hunks, 17 ajouts / 6 suppressions, 5 marqueurs `v10.3.9`). Décision humaine d'appliquer le patch prise après revue.

### Commandes

```bash
cd "$REPO"
git switch main
git switch -c feat/v10.3.9-trs-gauges
git apply --check docs/patches/patch-v10.3.9.patch
git apply docs/patches/patch-v10.3.9.patch
git diff --numstat
git diff -U0 -- public/static/app.js | grep -c '^@@'
grep -c 'v10.3.9' public/static/app.js
git diff -- public/static/app.js
npx tsc --noEmit
npm test -- --runInBand
npx vite build
git add public/static/app.js
git commit -m "feat: apply v10.3.9 TRS/TRG gauge fixes from archive"
```

### Vérification post-étape

- `git apply --check` puis `git apply` : exit 0.
- `git diff --numstat` : une seule ligne `17	6	public/static/app.js`.
- `git diff -U0 -- public/static/app.js | grep -c '^@@'` : `3`.
- `grep -c 'v10.3.9' public/static/app.js` : `5` (recalcul des jauges TRS/TRG après reset, déblocage de `_isInitializing`, mises à jour des jauges).
- `npx tsc --noEmit` : 0 erreur ; `npm test -- --runInBand` : 15 suites, 190 tests ; `npx vite build` : exit 0.
- Contrôle fonctionnel manuel sur un environnement de test : après réinitialisation d'une cellule d'arrêt, les jauges TRS/TRG se mettent à jour sans rechargement complet (comportement v10.3.9).
- **Sort du patch archivé :** après application et validation, recommandation de retirer `docs/patches/patch-v10.3.9.patch` dans un **commit séparé** pour éviter un doublon obsolète et une double application accidentelle :
  ```bash
  git rm docs/patches/patch-v10.3.9.patch
  git commit -m "chore: remove archived v10.3.9 patch after application"
  ```
  Le contenu reste dans l'historique git du commit d'application. Si l'équipe préfère conserver l'archive, la laisser en place mais ne jamais réappliquer le patch une seconde fois.

### Rollback

- Avant le commit d'application : `git restore public/static/app.js` (ou supprimer la branche `feat/v10.3.9-trs-gauges`).
- Après le commit d'application : `git revert <sha_du_commit_d_application>` puis relancer les tests et le build.
- Ne pas supprimer `docs/patches/patch-v10.3.9.patch` avant que l'application du patch et les tests soient validés ; en cas de rollback, l'archive doit être restaurée depuis `main` (ou `git checkout <merge_sha> -- docs/patches/patch-v10.3.9.patch`).

---

## Étape 5 — Purge d'historique (si décidée)

### Prérequis

- Décision d'équipe prise et **coordination effectuée** : la réécriture change tous les hashes et un force-push sera nécessaire ; tous les postes devront re-cloner.
- `git-filter-repo` installé (`pip install git-filter-repo`), arbre de travail propre, aucune autre opération git en cours.
- **Cette étape est indépendante du déploiement** : elle peut être faite avant ou après l'étape 6. La rotation des secrets (étape 1) ne doit pas attendre cette purge.
- Nota : après la réécriture, les hash cités dans les rapports (`45b1365`, `cfda881`, `dd9dd0a`, etc.) deviennent historiques ; conserver les rapports tels quels et noter la date de purge dans le journal d'exploitation.

### Commandes

Sauvegarde complète préalable (le script en crée aussi une, mais une sauvegarde explicite est recommandée) :

```bash
cd "$REPO"
git status --porcelain
STAMP="$(date +%Y%m%d-%H%M%S)"
BACKUP="../webapp-backup-before-filter-repo-${STAMP}.bundle"
git bundle create "$BACKUP" --all
git bundle verify "$BACKUP"
sha256sum "$BACKUP" | tee "${BACKUP}.sha256"
# Conserver le bundle et son empreinte dans un emplacement sécurisé hors dépôt :
# il contient encore les anciens secrets et artefacts.
```

Exécution (interactive, non automatisée) :

```bash
cd "$REPO"
pip install git-filter-repo
bash scripts/purge-history.sh
# Taper exactement PURGE-HISTORY à l'invite ; le script crée un bundle de secours,
# réécrit l'historique et retire le remote origin.
```

Vérification post-purge :

```bash
cd "$REPO"
git log --all -- core
git log --all -- backups coverage '*.har' 'logs-*.txt'
git status --porcelain
npx tsc --noEmit
npm test -- --runInBand
npx vite build
```

Force-push coordonné (uniquement après vérification et accord de l'équipe) :

```bash
git remote add origin <URL_DU_DEPOT>
git push --force-with-lease origin main
git push --force-with-lease origin fix/security-remediation-2026-12
# Ajouter les autres branches réécrites (ex. feat/v10.3.9-trs-gauges) si elles existent et sont validées.
```

### Vérification post-étape

- `git log --all -- core` ne retourne **rien** (doit être vide), de même que `git log --all -- backups coverage '*.har' 'logs-*.txt'`.
- `git fsck --full` ne signale pas d'objet corrompu ; `git status --porcelain` est vide ; tests, typecheck et build restent verts.
- Les anciens hashes ont changé ; l'équipe est informée et tous les postes ont re-cloné le dépôt.
- Le bundle de sauvegarde est stocké en sécurité, vérifié, puis supprimé seulement après validation complète.

### Rollback

- Le bundle `webapp-backup-before-filter-repo-<horodatage>.bundle` est la sauvegarde de rollback : restaurer avec `git clone "$BACKUP" ../webapp-restore-<date>` (ou `git fetch "$BACKUP" --all` dans un dépôt neuf), vérifier `git log --all -- core` et les tests, puis rétablir le remote et pousser selon la procédure validée.
- Après un force-push réussi, les anciens objets peuvent rester indisponibles côté serveur ; ne pas compter sur le serveur comme sauvegarde. En cas d'échec du push avec `--force-with-lease`, ne jamais utiliser `--force` nu : récupérer d'abord l'état distant et coordonner.

---

## Étape 6 — Déploiement

### Prérequis

Étapes 1–4 terminées (étape 5 optionnelle et indépendante) ; branche de déploiement validée (`main` fusionnée, ou branche de release explicitement choisie) ; arbre propre ; secrets et variables configurés ; build vérifié.

### Commandes

```bash
cd "$REPO"
git branch --show-current
git status --porcelain
grep -n '"name"\|pages_build_output_dir\|"binding"\|"database_name"' wrangler.jsonc
# Attendu : "name": "h-med", "pages_build_output_dir": "./dist", bindings DB et D2.
npm ci
npx tsc --noEmit
npm test -- --runInBand
npx vite build
test -f dist/_worker.js && test -f dist/_routes.json && test -f dist/_headers
npx wrangler pages deploy dist --project-name h-med
```

Pour les vérifications HTTP, définir le domaine cible (adapter si domaine personnalisé) :

```bash
DOMAIN="https://h-med.pages.dev"
curl -sS "$DOMAIN/api/health"
curl -sSI "$DOMAIN/api/health"
curl -sSI "$DOMAIN/"
curl -sSI "$DOMAIN/static/login.html"
```

Contrôles de sécurité (sans session / avec session de test) :

```bash
# /api/auth/login : 501 attendu si la requête atteint le Worker (derrière Cloudflare Access,
# un appel non authentifié peut recevoir 302 vers la page de connexion Access : comportement normal).
curl -sS -o /dev/null -w '%{http_code}\n' "$DOMAIN/api/auth/login"

# Routes protégées sans session : 401 attendu (ou 302 Access si Access protège tout le domaine).
curl -sS -o /dev/null -w '%{http_code}\n' "$DOMAIN/api/production-fusion/2025-12-01"
curl -sS -o /dev/null -w '%{http_code}\n' -X POST "$DOMAIN/api/emergency/cleanup-double-zero"
curl -sS -o /dev/null -w '%{http_code}\n' "$DOMAIN/api/backups"
curl -sS -o /dev/null -w '%{http_code}\n' "$DOMAIN/api/diagnostic/databases"

# Avec un cookie de session opérateur valide (variable d'environnement, jamais en clair dans un fichier) :
# curl -sS -o /dev/null -w '%{http_code}\n' -H "Cookie: $OPERATOR_SESSION_COOKIE" -X POST "$DOMAIN/api/emergency/cleanup-double-zero"
# Attendu : 403 (rôle operator insuffisant). Ne jamais appeler une route destructive avec une session admin en test de fumée.
```

### Vérification post-déploiement

- `wrangler.jsonc` confirme `name: "h-med"`, `pages_build_output_dir: "./dist"`, les bindings `DB` (production) et `D2` (historique).
- `GET /api/health` retourne `status: "ok"`, `database: "online"`.
- `curl -sSI` sur `/api/health`, `/` et `/static/login.html` montre les en-têtes de sécurité : `Content-Security-Policy` (celle de `public/_headers`/`src/middleware/security.ts`), `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Strict-Transport-Security: max-age=31536000; includeSubDomains`, `Permissions-Policy` minimale.
- `/api/auth/login` répond **501** « Connexion serveur non configurée » lorsqu'il atteint le Worker (ou redirection Access si Access protège le domaine) : comportement attendu tant que le login applicatif n'est pas implémenté.
- Les routes destructives et de debug sans session retournent 401 (ou 302 Access) ; avec une session opérateur, 403 ; aucun accès anonyme aux données ni aux actions admin.
- `GET /static/login.html` sert la page d'information sans identifiant en clair.

### Rollback

- **Rollback code (Cloudflare Pages)** : ouvrir le tableau de bord Cloudflare → Workers & Pages → projet `h-med` → Deployments → sélectionner le dernier déploiement sain antérieur → « Rollback to this deployment ». Alternative : depuis un checkout du commit de release précédent, reconstruire (`npm ci`, `npx vite build`) puis redéployer avec `npx wrangler pages deploy dist --project-name h-med`. Lister les déploiements avec `npx wrangler pages deployment list --project-name h-med` (selon version Wrangler).
- **Rollback configuration Access** : en cas d'erreur de politique Access, corriger la politique dans Zero Trust sans désactiver la protection ; si nécessaire revenir à la politique précédente exportée/documentée.
- **Rollback secrets** : suivre uniquement la section Rollback de `SECRET_ROTATION_PLAYBOOK.md` ; ne jamais restaurer un secret compromis. Les sessions peuvent être invalidées par rotation de `SESSION_SECRET` si nécessaire.
- Après rollback : vérifier `/api/health`, les en-têtes et les contrôles d'accès, puis consigner l'incident.

---

## Étape 7 — Post-déploiement (24 premières heures)

### Prérequis

Étape 6 réussie ; accès en lecture aux logs Cloudflare et aux métriques ; astreinte ou référent identifié.

### Commandes et contrôles

Surveillance des logs pendant 24 h (tableau de bord Cloudflare → Workers & Pages → `h-med` → Logs / Real-time logs, ou selon la version Wrangler `npx wrangler pages deployment tail --project-name h-med`) :

```bash
# Exemples de filtres à surveiller dans les logs (adapter l'outil de logs) :
# - erreurs 5xx et exceptions [ERREUR SERVEUR]
# - pics 401/403 (tentatives d'accès non autorisées, boucles de session)
# - 429 (rate limiting) anormaux
# - erreurs D1/D2, migrations manquantes, échecs de synchronisation D2
# - violations CSP signalées par les navigateurs (report-only ou console)
```

Vérifier que les routes debug sont admin-only :

```bash
DOMAIN="https://h-med.pages.dev"
for p in /api/backups /api/debug/justifications/2025-12-01 /api/diagnostic/databases /backups /test-gauges; do
  code=$(curl -sS -o /dev/null -w '%{http_code}' "$DOMAIN$p")
  echo "$p -> $code"
done
# Attendu sans session : 401 (ou 302 Access). Avec session opérateur : 403. Avec session admin (GET sans effet de bord) : 200.
# Ne pas appeler de route destructive admin pour ce contrôle.
```

Vérifier que les erreurs ne fuient plus de `error.message` :

```bash
# Réponses d'erreur attendues : {"success":false,"error":"Erreur interne du serveur"} ou message générique,
# sans pile, sans SQL, sans nom de table ni détail interne.
# Exemple de contrôle non destructif avec une session opérateur valide :
# curl -sS -H "Cookie: $OPERATOR_SESSION_COOKIE" "$DOMAIN/api/production/all?limit=-1"
# Attendu : 400 {"success":false,"error":"limit doit être un entier compris entre 1 et 1000"}.
# Contrôler dans les réponses 401/403/429/500 qu'aucun détail interne n'apparaît ; le détail complet doit rester dans les logs serveur.
```

### Vérification post-étape

- Aucune anomalie bloquante pendant 24 h : pas de pic inexpliqué de 5xx, pas de fuite de données, pas d'accès anonyme à une route admin ou destructive.
- Les routes debug répondent 401 sans session et 403 pour un opérateur ; aucun accès admin n'est possible sans session admin.
- Les corps d'erreur observés sont génériques ; les logs serveur contiennent le détail `[ERREUR SERVEUR]` sans exposition côté client.
- Les journaux de déploiement et de surveillance sont archivés ; le journal de rotation est complété.

### Rollback

En cas de régression fonctionnelle, de fuite d'erreur, d'accès non autorisé à une route debug/destructive ou d'incident de sécurité : appliquer immédiatement le rollback de l'étape 6 (déploiement sain précédent et/ou politique Access), ouvrir un incident, préserver les logs, et si une fuite de secret est suspectée appliquer la rotation d'urgence du `SECRET_ROTATION_PLAYBOOK.md`.

---

## Journal de déploiement (à remplir par l'humain)

| Étape | Date/heure | Opérateur | Résultat | Preuve / lien | Rollback effectué ? |
|---|---|---|---|---|---|
| 1. Prérequis | | | | | |
| 2. Revue finale | | | | | |
| 3. Fusion | | | | | |
| 4. Patch v10.3.9 | | | | | |
| 5. Purge historique (optionnelle) | | | | | |
| 6. Déploiement | | | | | |
| 7. Post-déploiement 24 h | | | | | |
