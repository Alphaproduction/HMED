# Rapport d'exécution — fusion, déploiement et remédiation (2026-12-22)

## 1. Résumé exécutif

- Contrôles locaux initiaux passés : 28 commits, `tsc` 0 erreur, 190 tests, build Vite OK.
- Nom de projet Cloudflare aligné sur `h-med` / `https://h-med.pages.dev` (commit `c224fd4`, réécrit `37d8504`) ; projet Pages `h-med` créé (inexistant avant la mission), aucun déploiement effectué.
- `CRON_SECRET` et `SESSION_SECRET` rotés sur le projet `h-med` (valeurs jamais affichées) ; `CRON_SECRET` externe doit être mis à jour par un humain.
- Rotation bloquée pour les secrets du core dump (jeton API Cloudflare, clés privées) et le mot de passe partagé : accès/identification insuffisants.
- Fusion locale de la remédiation dans `main` faite (`42c6a80` → `a1f65b6` après réécriture) ; 190 tests et build OK.
- Patch v10.3.9 appliqué sur `feat/v10.3.9-trs-gauges`, vérifié (3 hunks, 17+/6-, 5 marqueurs), testé, fusionné dans `main` ; archive `docs/patches/patch-v10.3.9.patch` retirée dans un commit séparé.
- Purge d'historique exécutée localement avec `scripts/purge-history.sh` après deux bundles de sauvegarde ; `git log --all -- core` vide et aucun chemin d'artefact dans l'historique ; 2 lignes de messages de commit mentionnent encore `local_backup.db` (aucun fichier).
- **Bloqué — accès manquant :** push GitHub (authentification distante impossible : « Invalid username or token » / « could not read Username ») ; aucun push ni force-push effectué, `origin/main` non mis à jour ; clones collaborateurs à re-coordonner.
- **Bloqué — décision d'identité non prise :** aucun Cloudflare Access/Zero Trust configuré sur le compte ; déploiement en production volontairement non exécuté.
- **Bloqué — accès D1/D2 manquant :** `wrangler d1 list` vide et bases bound introuvables (code 7404) ; aucune migration vérifiée ni appliquée ; `ENABLE_LEGACY_D1_ROUTES=false` recommandé et retenu.
- Reste humain : identité + variables Access, provisionnement/correction D1/D2 et migrations 0028/0029, fin de rotation (core dump, mot de passe partagé, scheduler cron), authentification GitHub et push/force-push coordonné, déploiement `h-med.pages.dev`, contrôles post-déploiement et surveillance 24 h.

## 2. Tableau des étapes 0 à 9

| Étape | Statut | Preuve | Commit / commande associée |
|---|---|---|---|
| 0 — Contrôles préalables | Fait (réserve grep générique) | Branche `fix/security-remediation-2026-12`, HEAD `09e678f`, arbre propre, 28 commits `main..HEAD` ; `npx tsc --noEmit` exit 0 ; `npm test -- --runInBand` 15 suites / 190 tests ; `npx vite build` exit 0 (`_worker.js` 417,16 Ko). `git grep -iE "password\|secret\|token\|api[_-]?key" HEAD -- ':!*.md' ':!docs/'` retourne 140 lignes d'identifiants dans 24 fichiers (noms de variables, tests, `package-lock.json`, vendor), aucune valeur secrète ; contrôle ciblé des anciennes valeurs retirées (mot de passe, cron, compte partagé) : 0 occurrence. | `09e678f` ; commandes ci-dessus |
| 1 — Alignement projet `h-med` | Fait | `wrangler.jsonc` : `"name": "h-med"` et exemples `https://h-med.pages.dev` ; `.github/workflows/build.yml` : `--project-name=h-med`, URL `https://h-med.pages.dev` ; runbook, playbooks sécurité, README (commandes actives), rapport et commentaire diagnostic alignés. Restent dans `README.md` uniquement 4 URL de prévisualisation historiques à hash (`*.ch09.pages.dev`), non cibles. `tsc` 0, 190 tests, build OK. Projet Cloudflare `h-med` créé le 2026-12-22 (CLI, sortie « Successfully created the 'h-med' project »), visible dans `wrangler pages project list` avec domaine `h-med.pages.dev`. | `c224fd4` (pré-purge) → `37d8504` (post-purge) ; `npx wrangler pages project create h-med --production-branch main` |
| 2 — Rotation des secrets | Partiel — bloqué (accès manquant) | `CRON_SECRET` : `wrangler pages secret put` exit 0, listé « Value Encrypted ». `SESSION_SECRET` : exit 0, listé « Value Encrypted ». Projet `h-med` (production) : `CRON_SECRET`, `SESSION_SECRET` présents. Aucune valeur dans les logs/commits. Bloqués : jetons/clés du core dump (identité/revocation inconnues), mot de passe partagé (accès IdP émetteur absent), mise à jour du scheduler externe (accès absent). | `npx wrangler pages secret put CRON_SECRET --project-name h-med` ; idem `SESSION_SECRET` ; `npx wrangler pages secret list --project-name h-med` |
| 3 — Identité et configuration | Bloqué — décision d'identité non prise | Chrome authentifié sur le compte `0eedbfbc2523f2468e2b530cb96b3764` (onglet Workers & Pages) indique « Configurez le modèle Zero Trust avant d'exiger une connexion Access » ; aucun Cloudflare Access configuré sur `h-med` (projet Direct Upload neuf, sans Git Provider). Middleware JWT non activé en production faute de configuration `ACCESS_*` ; `/api/auth/login` non testé en prod (pas de déploiement). | Lecture `docs/security/AUTH_DECISION.md` ; inspection dashboard Chrome + `npx wrangler pages project list` |
| 4 — Migrations D1/D2 | Bloqué — accès D1/D2 manquant | `npx wrangler d1 list` : aucune base listée. `npx wrangler d1 migrations list DB --remote` : exit 1, `The database 44be7146-… could not be found [code: 7404]`. `npx wrangler d1 migrations list D2 --remote` : exit 1, `The database b7039627-… could not be found [code: 7404]`. Aucune migration appliquée, aucune sauvegarde D1 possible. Flag `ENABLE_LEGACY_D1_ROUTES` : valeur retenue `false` (défaut du code, non activé). Détail par migration ci-dessous. | `npx wrangler d1 list` ; `npx wrangler d1 migrations list DB --remote` ; `npx wrangler d1 migrations list D2 --remote` |
| 5 — Fusion remédiation dans `main` | Fusion faite ; push bloqué (échec auth GitHub) | Sauvegarde `backup-2026-12-22-premerge.bundle` (184 155 523 octets) créée et vérifiée. Fusion `--no-ff` sans conflit : `42c6a80` (pré-purge) → `c989bdb` (post-purge), message « merge: security remediation 2026-12 (28 commits) ». Sur `main` fusionnée : `tsc` exit 0, 190 tests, build exit 0. `git push origin main` : échec (exit 128), « fatal: could not read Username for 'https://github.com': terminal prompts disabled » (tentative précédente : « Invalid username or token »). `origin/main` non mis à jour ; branche `fix/security-remediation-2026-12` conservée (réécrite `37d8504`). | `git bundle create … --all` ; `git merge --no-ff fix/security-remediation-2026-12 -m "merge: security remediation 2026-12 (28 commits)"` ; `git push origin main` (échec) |
| 6 — Patch v10.3.9 | Fait localement ; push bloqué (échec auth GitHub) | Branche `feat/v10.3.9-trs-gauges` créée depuis `main` ; `git apply --check` exit 0 ; `git apply` exit 0 (1 avertissement d'espace final sur la ligne 19 du patch d'origine). Diff : `public/static/app.js`, 17 ajouts / 6 suppressions, 3 hunks, 5 occurrences `v10.3.9`. `tsc` exit 0, 190 tests, build exit 0. Commit `8bfa780` (pré-purge) → `4fa39c4` (post-purge) « feat: reapply v10.3.9 TRS/TRG gauges patch ». Archive retirée dans un commit séparé : `0736ae8` → `3b1da38` « chore: remove transitional patch archive ». Fusion `--no-ff` : `f7b7ec6` → `a1f65b6` « merge: apply v10.3.9 TRS/TRG gauges patch ». `git push origin main` : échec auth GitHub (exit 128). | `git switch -c feat/v10.3.9-trs-gauges` ; `git apply docs/patches/patch-v10.3.9.patch` ; `git commit -m "feat: reapply v10.3.9 TRS/TRG gauges patch"` ; `git rm docs/patches/patch-v10.3.9.patch` + commit ; `git merge --no-ff feat/v10.3.9-trs-gauges` ; `git push origin main` (échec) |
| 7 — Purge d'historique | Purge locale faite ; force-push non fait (coordination non acquise + auth GitHub manquante) | Sauvegarde `backup-2026-12-22-prepurge.bundle` (184 157 563 octets) créée et vérifiée avant purge ; `git-filter-repo` installé en user-level (2.47.0) ; `scripts/purge-history.sh` exécuté par Git Bash avec confirmation `PURGE-HISTORY`, exit 0 ; bundle du script : `webapp-backup-before-filter-repo-20261222-015142.bundle` (184 157 901 octets). Après purge : `git log --all -- core` = 0 ligne ; aucun chemin `backups/local_backup.db` dans les diffs/objets (`git log --all --oneline -- backups/local_backup.db` vide) ; `git log --all --stat \| grep -i local_backup.db` retourne 3 lignes provenant uniquement de messages de commit (texte « backups/local_backup.db » dans des messages de remédiation), pas de statistiques de fichiers. Aucun `git push --force-with-lease` exécuté. Branches réécrites conservées : `main` `a1f65b6`, `fix/security-remediation-2026-12` `37d8504`, `feat/v10.3.9-trs-gauges` `3b1da38`. `tsc` 0, 190 tests, build OK après purge. | `bash scripts/purge-history.sh` (via Git Bash + PATH utilisateur vers `git-filter-repo.exe`) ; vérifications `git log --all -- core`, `git log --all --oneline -- backups/local_backup.db` |
| 8 — Déploiement `h-med.pages.dev` | Bloqué — identité non configurée | `wrangler.jsonc` cible `h-med` ; projet `h-med` existant (`wrangler pages project list`), aucun déploiement (`wrangler pages deployment list --project-name h-med` vide). Conformément à la consigne, **aucun `wrangler pages deploy` exécuté** car étape 3 bloquée. Sonde `HEAD https://h-med.pages.dev/` : HTTP 522 (pas encore de déploiement). Aucun rollback tenté. | `npx wrangler pages project list` ; `npx wrangler pages deployment list --project-name h-med` ; `Invoke-WebRequest -Method Head https://h-med.pages.dev/` |
| 9 — Vérification post-déploiement | Bloqué (dépend de l'étape 8) | Aucune URL de production déployée ; contrôles HTTP de sécurité non exécutés sur `https://h-med.pages.dev` ; surveillance 24 h non démarrée. | — |

### Détail étape 4 — tableau `migration → statut → action requise`

Statut commun : **inconnu / non vérifiable** car aucune base D1/D2 n'est accessible sur le compte Cloudflare cible (liste vide, bases bound introuvables code 7404). Aucune migration n'a été appliquée.

| Migration | Statut | Action requise |
|---|---|---|
| `0001_initial_schema.sql` à `0011_quantity_to_text.sql` (hors doublons ci-dessous) | Inconnu — D1 inaccessible | Vérifier l'état appliqué sur la D1 réelle avant toute action ; ne pas rejouer à l'aveugle. |
| `0002_add_constraints_and_audit.sql.disabled` | Désactivée intentionnellement | Ne pas appliquer sauf décision explicite ; ne pas renommer sans audit. |
| `0002_add_downtime_justified.sql` | Inconnu — D1 inaccessible | Vérifier l'état appliqué. |
| `0003_add_order_batch_columns.sql.disabled` | Désactivée intentionnellement | Ne pas appliquer sauf décision explicite. |
| `0004_add_rework_quantity.sql` à `0011_quantity_to_text.sql` | Inconnu — D1 inaccessible | Vérifier l'état appliqué sur la D1 réelle. |
| `0012_clean_decimal_values.sql` et `0012_fix_default_null_quantities.sql` (doublon 0012) | Doublon non résolu ; état inconnu | Identifier laquelle est appliquée sur la D1 réelle, documenter et renuméroter selon P1-MIGR-08 sans casser l'historique appliqué. |
| `0013_add_justification_type_columns.sql` à `0019_add_supervisor_comment.sql` | Inconnu — D1 inaccessible | Vérifier l'état appliqué. |
| `0020_add_palettisation.sql` et `0020_create_history_table.sql` (doublon 0020) | Doublon non résolu ; état inconnu | Vérifier l'état réel sur la D1/D2, documenter et renuméroter. |
| `0021_fix_double_zero_to_null.sql` à `0027_migrate_comments_to_store.sql` | Inconnu — D1 inaccessible | Vérifier l'état appliqué ; ne pas appliquer sans sauvegarde. |
| `0028_drop_production_comments.sql` | **Inconnu — non vérifié** | **Bloquant** : confirmer qu'elle est appliquée sur la D1 réelle (ou l'appliquer après sauvegarde) avant déploiement ; sinon la lecture D3 peut échouer. |
| `0029_drop_operator_comment_column.sql` | **Inconnu — non vérifié** | **Bloquant** : confirmer qu'elle est appliquée sur la D1 réelle (ou l'appliquer après sauvegarde) ; le code attend `comments_store` et l'absence de `operator_comment`. |
| `0030_cleanup_duplicate_hours.sql` | Inconnu — D1 inaccessible | Vérifier l'état appliqué sur la D1 réelle. |
| D2 `0001_init_history_schema.sql` à `0004_nuclear_protection_triggers.sql` | Inconnus — D2 inaccessible (code 7404) | Vérifier l'état réel sur la base D2 de production ; sauvegarder avant toute migration. |

Flag `ENABLE_LEGACY_D1_ROUTES` : valeur retenue **`false`** en production (les routes legacy restent désactivées par défaut) ; ne pas l'activer sans besoin opérationnel validé.

## 3. Accès manquants

- **GitHub (`origin`)** : aucun identifiant disponible dans l'environnement (`GITHUB_TOKEN`/`GH_TOKEN` absents, `gh` non utilisé) ; `git fetch`/`git push` vers `https://github.com/Alphaplproduction/HMED.git` échouent avec une erreur d'authentification (exit 128). Le nouvel clone avait initialement `origin` pointant vers le dossier local `webapp` d'origine ; son URL a été repositionnée sur le dépôt GitHub dans le nouveau clone uniquement, sans jamais pousser vers le dossier d'origine. Aucun push ni force-push possible.
- **Cloudflare — jeton API d'environnement** : `CLOUDFLARE_API_TOKEN` et `CLOUDFLARE_ACCOUNT_ID` ne sont pas présents dans l'environnement du processus. Wrangler disposait toutefois d'une session OAuth stockée (`pages` write, compte `0eedbfbc2523f2468e2b530cb96b3764`) qui a permis de créer le projet `h-med` et d'écrire les deux secrets Pages ; aucune valeur de jeton n'a été affichée.
- **Cloudflare Access / Zero Trust / décision d'identité** : aucun accès de configuration d'identité n'est nécessaire pour l'instant car la décision n'est pas prise (Option A vs B dans `docs/security/AUTH_DECISION.md`) et le compte n'a pas de modèle Zero Trust configuré. Le déploiement est bloqué par cette décision.
- **D1/D2** : bases de production introuvables sur le compte cible (`wrangler d1 list` vide ; IDs de `wrangler.jsonc` en erreur 7404) — accès D1/D2 et sauvegardes impossibles.
- **Secrets du core dump** (jeton API Cloudflare, clés privées) : pas d'identification des secrets concernés ni d'accès à leur émetteur pour révocation/rotation.
- **IdP / compte partagé** : aucun accès à l'annuaire ou à l'émetteur d'identité pour changer le mot de passe partagé et supprimer le compte retiré.
- **Scheduler externe (ex. planificateur local H-MED)** : aucun accès pour mettre à jour l'en-tête `x-cron-secret` avec le nouveau `CRON_SECRET` ; l'ancienne valeur est invalidée.
- **Coordination d'équipe** : non acquise pour le force-push après réécriture d'historique ; le force-push n'a donc pas été exécuté (en plus de l'auth GitHub manquante).

## 4. Actions humaines restantes

1. **Identité (étape 3)** : trancher `docs/security/AUTH_DECISION.md` (Cloudflare Access recommandé ou IdP interne), configurer Zero Trust/Access sur le projet Pages `h-med` et définir les variables `ACCESS_TEAM_DOMAIN`, `ACCESS_AUD`, `ACCESS_ADMIN_EMAILS`, `ACCESS_DEFAULT_ROLE`, `SELF_URL` ; vérifier `/api/auth/login` (501 ou redirection Access) et les routes protégées 401/403.
2. **D1/D2 (étape 4)** : provisionner ou rattacher les bases D1/D2 réelles au compte `0eedbfbc2523f2468e2b530cb96b3764` et corriger les `database_id` de `wrangler.jsonc` si nécessaire ; sauvegarder, vérifier/appliquer les migrations manquantes (notamment 0028 et 0029) sur les bases de production ; confirmer que `ENABLE_LEGACY_D1_ROUTES` reste `false`.
3. **Rotation restante (étape 2)** : révoquer/régénérer le jeton API Cloudflare et les clés privées exposés dans le core dump ; changer le mot de passe partagé et supprimer le compte partagé dans l'IdP ; mettre à jour le scheduler externe avec le nouveau `CRON_SECRET` (valeur chiffrée dans Cloudflare) et vérifier le déclenchement planifié. Les valeurs ne doivent jamais être reproduites dans un document ou un log.
4. **GitHub / push (étapes 5–6)** : fournir des identifiants GitHub autorisés pour `https://github.com/Alphaplproduction/HMED.git` (ou exécuter depuis un poste authentifié), pousser `main` et les branches conservées (`fix/security-remediation-2026-12`, `feat/v10.3.9-trs-gauges`). L'historique local de `main` a été réécrit : coordonner l'équipe avant tout push.
5. **Purge — force-push (étape 7)** : une fois la coordination acquise et l'auth GitHub disponible, après vérification des bundles et de l'absence d'artefacts, exécuter `git push --force-with-lease origin main` et pousser toutes les refs réécrites ; faire re-cloner tous les postes ; conserver les bundles en lieu sûr jusqu'à validation. Le force-push n'a pas été fait.
6. **Déploiement (étape 8)** : après identité configurée et bases D1/D2 opérationnelles, exécuter `npx wrangler pages deploy dist --project-name h-med` (le projet `h-med` existe déjà) ; contrôles : `curl -I https://h-med.pages.dev/` (CSP, HSTS, X-Frame-Options, nosniff, Referrer-Policy), `/api/health` 200, `/api/auth/login` 501 ou redirection Access, `POST /api/production/reset/2026-12-22` sans session 401/403, `GET /api/debug/justifications/2026-12-22` sans session 401/403. En cas d'échec, ne pas rollback automatiquement sans vérification humaine.
7. **Post-déploiement (étape 9)** : vérifier à nouveau les routes destructives/debug sans session (401/403), l'absence de fuite de `error.message`, consigner l'URL et les codes HTTP, puis assurer la surveillance des logs pendant 24 h et vérifier en continu que les routes debug sont admin-only.
8. **Nettoyage / verification** : si le contrôle littéral `git log --all --stat \| grep -i local_backup.db` doit être totalement vide, faire décider par l'équipe d'une passe de réécriture des messages de commit concernés (hors périmètre de ce runbook) ; aucun fichier `local_backup.db` n'est présent dans l'historique ni dans l'arbre.

## 5. Sauvegardes

| Date/heure (2026-12-22, Europe/Paris) | Fichier | Taille (octets) | Usage |
|---|---|---:|---|
| 01:43:39 | `C:\Users\blakh\OneDrive\Bureau\H-MED DEVELOPPEMENT\H-MED\H-MED-v9.7.7-nuclear-security Version Stable (Golden Master)\webapp-remediation-2026-12-backups\backup-2026-12-22-premerge.bundle` | 184 155 523 | Sauvegarde avant fusion dans `main` (historique complet, avant réécriture). |
| 01:50:53 | `C:\Users\blakh\OneDrive\Bureau\H-MED DEVELOPPEMENT\H-MED\H-MED-v9.7.7-nuclear-security Version Stable (Golden Master)\webapp-remediation-2026-12-backups\backup-2026-12-22-prepurge.bundle` | 184 157 563 | Sauvegarde complète avant purge d'historique. |
| 01:51:44 | `C:\Users\blakh\OneDrive\Bureau\H-MED DEVELOPPEMENT\H-MED\H-MED-v9.7.7-nuclear-security Version Stable (Golden Master)\webapp-backup-before-filter-repo-20261222-015142.bundle` | 184 157 901 | Bundle automatique créé par `scripts/purge-history.sh` avant `git filter-repo`. |

Les trois bundles contiennent l'historique ancien avec les artefacts/secrets historiques : ils doivent être conservés dans un emplacement sécurisé, ne jamais être commités ni partagés, et supprimés seulement après validation complète de la purge et coordination de l'équipe. `git bundle verify` a confirmé l'historique complet. Les commits de référence pré-purge → post-purge : `c224fd4`→`37d8504`, `09e678f`→`f2f9488`, `42c6a80`→`c989bdb`, `8bfa780`→`4fa39c4`, `0736ae8`→`3b1da38`, `f7b7ec6`→`a1f65b6`.

## 6. Déploiement

- **URL cible :** `https://h-med.pages.dev`
- **Projet Cloudflare Pages :** `h-med` (compte `0eedbfbc2523f2468e2b530cb96b3764`) — créé par `npx wrangler pages project create h-med --production-branch main` ; domaine `h-med.pages.dev` enregistré ; aucun Git Provider.
- **Déploiement :** **non effectué**. Heure de déploiement : sans objet. Motif : étape 3 bloquée, décision d'identité non prise / Cloudflare Access non configuré ; de plus les bases D1/D2 bindées sont introuvables sur le compte cible. Aucun rollback tenté.
- **État Cloudflare constaté :** `wrangler pages project list` liste `h-med` ; `wrangler pages deployment list --project-name h-med` ne retourne aucun déploiement ; `HEAD https://h-med.pages.dev/` → **HTTP 522** (site non déployé).

| Contrôle HTTP demandé | Résultat |
|---|---|
| `curl -I https://h-med.pages.dev/` (CSP, HSTS, X-Frame-Options, nosniff, Referrer-Policy) | Non exécuté — aucun déploiement (sonde HEAD préalable : 522). |
| `GET https://h-med.pages.dev/api/health` → 200 | Non exécuté — aucun déploiement. |
| `GET https://h-med.pages.dev/api/auth/login` → 501 ou redirection Access | Non exécuté — aucun déploiement ; de plus accès non configuré. |
| `POST https://h-med.pages.dev/api/production/reset/2026-12-22` sans session → 401/403 | Non exécuté — aucun déploiement ; aucune requête destructive envoyée. |
| `GET https://h-med.pages.dev/api/debug/justifications/2026-12-22` sans session → 401/403 | Non exécuté — aucun déploiement. |

Surveillance 24 h : à faire par un humain après le déploiement effectif.

## 7. Confirmation finale

- **`main` locale :** branche courante `main` ; HEAD avant le commit de ce rapport : `a1f65b6` (merge v10.3.9) ; HEAD final : commit qui ajoute ce rapport (parent `a1f65b6`). **34 commits ajoutés** depuis la base `main` réécrite `7e53193` (équivalent réécrit de `b7faa64`) : 29 commits de remédiation/alignement, 2 commits de patch, 2 fusions, plus ce rapport. Total historique `main` : 1 778 commits avant ce rapport.
- **`origin` / `origin/main` :** remote `origin` reconfiguré localement vers `https://github.com/Alphaplproduction/HMED.git` (après retrait par `filter-repo`) ; **aucune ref de suivi `origin/main`** après la purge ; **aucun push ni force-push effectué** ; le dépôt GitHub distant n'a pas été mis à jour (dernière réf connue avant purge : `b7faa64`). La branche `fix/security-remediation-2026-12` est conservée (réécrite `37d8504`) et `feat/v10.3.9-trs-gauges` également (`3b1da38`).
- **Dossier d'origine `webapp` :** strictement intact — branche `main`, HEAD `b7faa64`, 32 entrées modifiées non commitées, aucune écriture, aucun push vers ce dossier.
- **Secrets :** aucune valeur secrète dans ce rapport, les commits, les logs ou la réponse ; seuls les noms des secrets et des variables sont cités. Les anciennes valeurs retirées ont 0 occurrence dans `HEAD` (contrôle ciblé).
- **Actions irréversibles :** fusion locale et réécriture d'historique locale exécutées après bundles de sauvegarde ; aucun push, aucun force-push, aucun déploiement, aucune migration D1/D2. Rotation partielle effectuée sur `CRON_SECRET` et `SESSION_SECRET` du projet `h-med` (valeurs non affichées). Le dossier d'origine et le dépôt GitHub distant restent inchangés.

## 8. Addendum — jeton Cloudflare fourni après le rapport initial

Un jeton API Cloudflare a été fourni après la rédaction initiale. Vérification sans affichage de la valeur :

- `GET https://api.cloudflare.com/client/v4/user/tokens/verify` → `success=True`, `status=active` : le jeton est **valide**.
- `npx wrangler whoami` avec ce jeton en `CLOUDFLARE_API_TOKEN` → compte **`dee4ea7ed77b6d5c7f3fd404a440d8ef`** (User API Token), différent du compte cible **`0eedbfbc2523f2468e2b530cb96b3764`**.
- `npx wrangler d1 list` avec ce jeton → `Authentication error [code: 10000]` sur `/accounts/0eedbfbc2523f2468e2b530cb96b3764/d1/database` (exit 1).
- `npx wrangler d1 migrations list DB --remote` et `D2 --remote` avec ce jeton → `The given account is not valid or is not authorized to access this service [code: 7403]` (exit 1).

Conclusion : le jeton fourni ne donne pas accès au compte Cloudflare cible `0eedbfbc2523f2468e2b530cb96b3764`. Il ne débloque ni les migrations D1/D2, ni l'identité/Access, ni le déploiement `h-med.pages.dev` ; il n'a été utilisé que pour ces contrôles en lecture seule. Aucun jeton n'a été enregistré dans le dépôt, les fichiers de rapport ou les logs Wrangler (contrôle : 0 occurrence dans les logs). Le jeton ayant été exposé dans la conversation, il est recommandé de le révoquer ou de le régénérer. Les statuts des étapes 2, 3, 4, 8 et 9 restent inchangés : bloqués.

## 9. Addendum — tentative de déploiement du 2026-12-22 02:10 (Europe/Paris)

- Commande exécutée : `npx wrangler pages deploy dist --project-name h-med` (après `npx vite build` exit 0, 140 modules, `_worker.js` 417,16 Ko), sur `main` HEAD `029cd32`.
- Début 02:10:08, fin 02:10:24 ; sortie : 140 fichiers téléversés, `_headers`, Worker compilé, `_routes.json`, puis **`DEPLOY_EXIT=1`** avec l'erreur : « Failed to publish your Function. Got error: D1 binding 'DB' references database '44be7146-bc40-4e6e-81e9-e06064306641' which was not found. Verify the database exists in your account and that the database_id in your configuration is correct. »
- État Cloudflare après échec : `npx wrangler pages deployment list --project-name h-med` montre un déploiement en échec `fbd632d4-4cfa-444e-bf69-07bd06624d5e` (Production, branche `main`, statut **Failure**, URL `https://fbd632d4.h-med.pages.dev`). Aucun déploiement sain antérieur n'existait. La sonde `HEAD https://h-med.pages.dev/` répond toujours **HTTP 522**.
- Aucun rollback automatique n'a été tenté (consigne en cas d'échec) ; état précédent laissé intact. Cause bloquante : la base D1 `DB` référencée dans `wrangler.jsonc` est introuvable sur le compte cible `0eedbfbc2523f2468e2b530cb96b3764` (voir étape 4 et addendum 8). L'identité/Access reste par ailleurs non configurée.
- Action humaine requise : rattacher/créer la base D1 réelle et corriger `database_id` dans `wrangler.jsonc` (puis vérifier D2), vérifier/appliquer les migrations 0028/0029, configurer l'identité, puis relancer le déploiement et les contrôles HTTP des étapes 8–9.

## 10. Addendum — bases D1 recréées via le dashboard Chrome et déploiement réussi (2026-12-22 02:23, Europe/Paris)

- **Création D1 (dashboard Cloudflare, compte `0eedbfbc2523f2468e2b530cb96b3764`)** : `aic-760-production` créée à 01:19:01 UTC, UUID `6f28074a-20da-43bf-bd57-0fd9e4190d63` ; `h-med-history-d2` créée à 01:20:31 UTC, UUID `badb712f-1b00-437b-b361-b91355adf9b0`. Les deux bases sont neuves et vides (0 ligne).
- **Configuration** : `wrangler.jsonc` mis à jour (nouvelles `database_id`, `database_name` D2 `h-med-history-d2`, `migrations_dir: migrations-d2`) — commit `f6cda62` « chore(deploy): bind recreated D1 databases for h-med ».
- **Migrations DB `aic-760-production`** : `npx wrangler d1 migrations apply DB --remote` a appliqué avec succès `0001` à `0028` (y compris les doublons `0012_clean_decimal_values.sql` + `0012_fix_default_null_quantities.sql` et `0020_add_palettisation.sql` + `0020_create_history_table.sql`). **Échec sur `0029_drop_operator_comment_column.sql`** : `no such column: downtime_justified at offset 578: SQLITE_ERROR [code: 7500]` (exit 1) ; `0030_cleanup_duplicate_hours.sql` reste en attente. Contrôle schéma : les colonnes `operator_comment` et `downtime_justified` sont déjà absentes de `production_data` ; la base contient 0 ligne de production et 0 commentaire. La migration 0029 devra être corrigée/validée par un humain (ticket P1-MIGR-08), elle n'a pas été modifiée dans cette exécution.
- **Migrations D2 `h-med-history-d2`** : `npx wrangler d1 migrations apply D2 --remote` a appliqué avec succès `0001_init_history_schema.sql`, `0002_add_audit_log.sql`, `0003_immutable_audit_log.sql`, `0004_nuclear_protection_triggers.sql` (18 commandes, exit 0).
- **Déploiement** : `npx wrangler pages deploy dist --project-name h-med` exécuté de 02:22:55 à 02:23:09, **exit 0**, 140 fichiers, `_headers`, Worker compilé, `_routes.json` ; « Deployment complete! » ; déploiement `9ac75a1d-35bb-4199-8413-e11fd8df0d19` en Production, branche `main`, source `f6cda62`, URL `https://9ac75a1d.h-med.pages.dev` ; alias de production `https://h-med.pages.dev`. Le déploiement en échec antérieur `fbd632d4-…` reste dans l'historique.
- **Contrôles HTTP post-déploiement (02:23 UTC / 01:23:27–28 GMT, soit 02:23 Europe/Paris)** :
  - `HEAD https://h-med.pages.dev/` → **200** ; en-têtes présents : `Content-Security-Policy` (valeur durcie livrée), `Strict-Transport-Security: max-age=31536000; includeSubDomains`, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=(), usb=()`, `Cross-Origin-Resource-Policy: same-origin`.
  - `GET https://h-med.pages.dev/api/health` → **200**, `{"status":"ok","database":"online","timestamp":"2026-12-22T01:23:27.829Z"}`.
  - `GET https://h-med.pages.dev/api/auth/login` → **501**, `{"success":false,"error":"Connexion serveur non configurée"}` (comportement attendu, Cloudflare Access non configuré).
  - `POST https://h-med.pages.dev/api/production/reset/2026-12-22` sans session → **401**, `{"success":false,"error":"Authentification requise"}` (aucune action destructive exécutée).
  - `GET https://h-med.pages.dev/api/debug/justifications/2026-12-22` sans session → **401**, `{"success":false,"error":"Authentification requise"}`.
  - Contrôles complémentaires sans session : `/api/backups` 401, `/api/diagnostic/databases` 401, `/api/production-fusion/2026-12-22` 401 ; corps d'erreur génériques, aucune fuite de `error.message`, pile ou SQL.
- **État final** : le site `https://h-med.pages.dev` est **déployé et en ligne**. L'identité/Access n'est toujours pas configurée (décision humaine) ; les routes protégées répondent 401 et `/api/auth/login` 501. Les bases D1/D2 sont neuves et vides : aucune donnée de production historique n'a été restaurée ; la migration 0029 et la 0030 restent à traiter. Le push GitHub/force-push reste non effectué (auth GitHub manquante) et la surveillance 24 h reste à faire par un humain.

## 11. Addendum — configuration Cloudflare Access / One-time PIN : état et blocage (2026-12-22 02:40, Europe/Paris)

- **État avant toute action** : le compte cible `0eedbfbc2523f2468e2b530cb96b3764` n'a **pas de compte Zero Trust initialisé**. `dash.cloudflare.com/.../one/insights/overview` et `.../one/access-controls/apps` affichent « Bienvenue sur Cloudflare Zero Trust » avec « Démarrez avec Zero Trust » et le bouton « Commencer » (onboarding). Aucune application Access, politique ou fournisseur d'identité n'est listé tant que l'organisation Zero Trust n'est pas créée. `curl -I https://h-med.pages.dev/` répond directement **HTTP 200** (aucune redirection 302 vers `*.cloudflareaccess.com`) : la protection Access n'est pas active sur le domaine ; la page « Authentification gérée par le serveur » est celle servie par l'application / son écran de connexion, pas une page Access.
- **Action tentée via Chrome (dashboard authentifié)** : ouverture de Zero Trust → « Commencer » → choix du forfait **Zero Trust Free** (0 $/siège/mois, jusqu'à 50 utilisateurs) → redirection vers `https://dash.cloudflare.com/0eedbfbc2523f2468e2b530cb96b3764/zero-trust/checkout/payment`.
- **Blocage** : l'activation du forfait même gratuit exige une page de paiement/facturation (« Activer Zero Trust Free », PayPal, adresse de facturation, coordonnées de carte non renseignées). Aucun moyen de paiement ni information de facturation n'est disponible dans cette session ; aucune donnée bancaire n'a été saisie et aucun paiement n'a été soumis. La configuration Access (création de l'application Self-hosted « H-MED », politique Allow `Emails`, fournisseur `One-time PIN`) ne peut pas être atteinte tant que l'organisation Zero Trust n'est pas activée.
- **Vérifications qui n'ont pas pu être faites** : liste des applications Access existantes (impossible avant initialisation Zero Trust), création/fusion d'applications, activation du fournisseur One-time PIN, test de connexion PIN en navigation privée. Aucune modification n'a été apportée au compte Cloudflare, au projet `h-med`, à la CSP ou au code applicatif dans cet addendum.
- **Actions humaines requises** : (1) sur le compte cible, soit ajouter le moyen de paiement/la facturation accepté par Cloudflare pour activer Zero Trust Free (opération contractuelle et financière à faire par le propriétaire du compte), soit faire activer Zero Trust par un administrateur disposant déjà d'une organisation ; (2) une fois l'organisation créée, créer l'application Access Self-hosted « H-MED » couvrant `h-med.pages.dev` (et éventuellement `*.h-med.pages.dev`), politique Allow Include = Emails avec l'adresse autorisée, activer One-time PIN dans Integrations → Identity providers, vérifier l'absence de doublons/conflits, puis tester `curl -I https://h-med.pages.dev` → 302 vers `https://<equipe>.cloudflareaccess.com` et le parcours e-mail → code PIN à 6 chiffres. Les variables `ACCESS_TEAM_DOMAIN`, `ACCESS_AUD`, `ACCESS_ADMIN_EMAILS`, `ACCESS_DEFAULT_ROLE`, `SELF_URL` devront ensuite être configurées dans le projet Pages et l'application redéployée si nécessaire.
- **État après** : inchangé — `h-med.pages.dev` répond 200 sans Access ; aucune application, politique ou fournisseur d'identité créé. Aucun secret n'a été exposé.

## 12. Addendum — authentification admin native gratuite (2026-12-22 02:54–03:05, Europe/Paris)

- **Abandon définitif de Cloudflare Zero Trust / Access** : l'offre gratuite exigeait un moyen de paiement ; la stratégie retenue est l'authentification native H-MED (zéro coût, zéro carte, zéro fournisseur externe, zéro identifiant côté client). `docs/security/AUTH_DECISION.md` remplace l'ancienne décision Access par cette solution.
- **Code livré** (branche `feat/native-admin-login`, commits `12a599d` tests RED → `edb9dff` implémentation GREEN → `4fb1dbb` documentation → fusion `3df7802` dans `main`) :
  - `POST /api/auth/login` actif : schéma Zod strict `{ password }`, vérification d'origine (`Origin` = origine `SELF_URL` ou de la requête, sinon 403), vérification PBKDF2-SHA256 salé (100 000 itérations, sel 16 octets, clé 32 octets, comparaison à temps constant) contre le secret Worker `ADMIN_PASSWORD_HASH`, rate limiting dédié par IP (5 tentatives / 15 min par défaut, `429` + `Retry-After`), messages génériques (`401 Échec de la connexion`, `400 Requête invalide`, `403 Requête refusée`, `503 Connexion indisponible`), logs sans mot de passe/hash/cookie.
  - Session `hmed_session` HMAC-SHA256 avec `sub: "admin"`, `role: "admin"`, `Max-Age=28800`, cookie `HttpOnly; Secure; SameSite=Lax; Path=/`.
  - Chemin Cloudflare Access (`CF-Access-Jwt-Assertion`, `ACCESS_*`, vérification JWKS RS256) retiré de `src/middleware/auth.ts` et des bindings : seule la session native authentifie.
  - `public/static/login.html` remplacée par un formulaire simple : label « Mot de passe administrateur », bouton « Se connecter », `fetch('/api/auth/login')` asynchrone, champ vidé après tentative, aucun `localStorage`/`sessionStorage` ; `public/static/auth-check.js` ne stocke plus de `returnUrl`.
  - `tests/unit/security-admin-login.test.js` (12 tests) ajouté ; `tests/unit/security-auth.test.js` adapté au mode session uniquement.
- **Secret de production** : `ADMIN_PASSWORD_HASH` défini sur le projet Pages `h-med` (production) via `npx wrangler pages secret put ADMIN_PASSWORD_HASH --project-name h-med` (exit 0) ; `npx wrangler pages secret list --project-name h-med` confirme `ADMIN_PASSWORD_HASH`, `CRON_SECRET`, `SESSION_SECRET` chiffrés. Le mot de passe administrateur (32 caractères aléatoires) n'est jamais écrit en clair dans le dépôt, les logs ou ce rapport ; une copie chiffrée DPAPI (portée utilisateur Windows courant) est enregistrée dans `C:\Users\blakh\.hmed-admin-password.dpapi` (262 octets, déchiffrable uniquement par ce compte Windows). Le hash seul est stocké côté Cloudflare.
- **Validation locale** : `npx tsc --noEmit` → 0 erreur ; `npm test -- --runInBand` → **16 suites, 202 tests passés** ; `npx vite build` → exit 0, `dist/_worker.js` 419,09 Ko.
- **Déploiements** : build et déploiement `h-med` réussis (ex. `a32501cd` à 02:54:38, puis redéploiements de vérification `b6eee3db` et `7307c48e` avec le même build) ; alias `https://h-med.pages.dev` actif.
- **Vérifications production (https://h-med.pages.dev)** :
  - `GET /` → **200** ; `GET /api/health` → **200** `{"status":"ok","database":"online"}`.
  - `GET /api/auth/me` sans session → **401** ; `POST /api/production/reset/2026-12-22` sans session → **401** `{"success":false,"error":"Authentification requise"}` (aucune action destructive exécutée).
  - `POST /api/auth/login` avec le mot de passe administrateur → **200** `{"success":true,"user":{"sub":"admin","role":"admin","via":"session"}}` ; `Set-Cookie` vérifié : `hmed_session`, `HttpOnly`, `Secure`, `SameSite=Lax`, `Max-Age=28800`, `Path=/`.
  - `GET /api/auth/me` avec le cookie de session (CookieContainer HttpClient) → **200** `{"success":true,"authenticated":true,"user":{"sub":"admin","role":"admin","via":"session"}}`.
  - `POST /api/auth/logout` avec session → **200**, cookie effacé (`Max-Age=0`), 0 cookie restant ; `GET /api/auth/me` après logout → **401**.
  - Mauvais mot de passe → **401** `{"success":false,"error":"Échec de la connexion"}`, aucun `Set-Cookie`.
  - Brute force même IP : statuts successifs `401,401,401,429`, `Retry-After: 900`, corps `{"success":false,"error":"Trop de tentatives, réessayez plus tard"}`.
  - Page `/static/login.html` (redirigée 308 vers `/static/login`, suivie en 200) : label « Mot de passe administrateur », bouton « Se connecter », `fetch('/api/auth/login')`, aucune occurrence `localStorage`/`sessionStorage`, ancienne mention « Authentification gérée par le serveur » absente.
- **Réserves** : le rate limiting login reste en mémoire par isolate (non distribué) ; le logout sans état efface le cookie mais ne révoque pas un jeton volé avant expiration (rotation de `SESSION_SECRET` possible) ; `GET /api/production-fusion/2026-12-22` avec session admin a retourné 500 lors du test (problème de schéma/migration D1 résiduel, 0029 en échec et 0030 en attente, sans rapport avec l'authentification). Le push GitHub/force-push reste non effectué (auth GitHub manquante).

## 13. Audit du site déployé et corrections (2026-12-22 03:05–03:25, Europe/Paris)

### Erreurs détectées avant correction

1. **`GET https://h-med.pages.dev/` sans session → HTTP 200 avec le HTML complet de l'application** (puis redirection JavaScript vers `/static/login.html` → 308 → `/static/login`). Le chargement initial déclenchait des appels authentifiés en rafale : `/api/improvements/stats` 401, `/api/auth/me` 401 (erreurs console), et des ressources inutiles avant redirection.
2. **Page `/static/login`** : le formulaire existait déjà, mais son script appelait automatiquement `/api/auth/me` au chargement → réponse 401 et erreur réseau dans la console. `auth-check.js` redirigeait encore vers `/static/login.html` (308 intermédiaire).
3. **Boucle de connexion / accès bloqué après login réussi** : `POST /api/auth/login` retournait 200 avec cookie valide et `/api/auth/me` 200, mais `public/static/app.js` (handler `DOMContentLoaded` d'intro) exigeait `sessionStorage.getItem('authenticated') === 'true'` — drapeau supprimé par la session native — et redirigeait l'utilisateur authentifié vers `/static/login.html` (et `hideIntro()` faisait de même). L'utilisateur revenait donc sur la page de connexion / page d'état au lieu d'accéder à l'application.
4. **`GET /api/production-fusion/2026-12-22` et `GET /api/production/2026-12-22?team=all` avec session admin → HTTP 500** : la requête fusion SELECTait `production_data.downtime_justified`, `impactTRS`, `impactTRG`, colonnes absentes du schéma `production_data` après migration 0025 ; le frontend réessayait en boucle et déclenchait des 429 en cascade.
5. **Écritures/lectures incompatibles schéma post-0025** : `POST /api/production` sélectionnait `supervisor_comment` dans `production_data` (colonne absente) ; `POST /api/production/sync/push` mettait à jour `downtime_justified` (absente) ; le doublon legacy `POST /api/downtime-justifications` dans `index.tsx` mettait à jour `downtime_justified/impactTRS/impactTRG` (absentes).
6. **Migration `0029_drop_operator_comment_column.sql` en échec** (`no such column: downtime_justified`, SQLite 7500) et `0030_cleanup_duplicate_hours.sql` en attente ; la migration 0029 recopiait des colonnes déjà supprimées par 0025.

### Fichiers modifiés et corrections appliquées

- `src/index.tsx` : route `GET /` asynchrone avec `getAuthUser(c)` et redirection serveur `302 Location: /static/login` si non authentifié ; suppression de `downtime_justified` dans `sync/push` ; le handler legacy `POST /api/downtime-justifications` ne touche plus qu'à `updated_at` (les impacts restent lus depuis `downtime_justifications`).
- `src/routes/productionFusionRoutes.ts` : `is_justified` calculé par `EXISTS` sur `downtime_justifications`, `impact_trs`/`impact_trg` par sous-requêtes `COALESCE(..., 1)` ; plus de référence aux colonnes absentes de `production_data`.
- `src/routes/production.ts` : `SELECT` de vérification après sauvegarde sans `supervisor_comment`.
- `public/static/login.html` : suppression de l'appel automatique `/api/auth/me` au chargement (le formulaire, le label « Mot de passe administrateur », le bouton « Se connecter » et `fetch('/api/auth/login')` restent inchangés ; aucun `localStorage`/`sessionStorage`).
- `public/static/auth-check.js` : `LOGIN_PATH = '/static/login'` (plus de 308 via `.html`).
- `public/static/app.js` : suppression des deux contrôles `sessionStorage.getItem('authenticated')` et des deux redirections `/static/login.html` ; la session serveur est seule autorité.
- `public/static/modules/auth-manager.js` : chemins legacy alignés sur `/static/login`.
- `migrations/0029_drop_operator_comment_column.sql` : migration idempotente `SELECT 1;` documentée (schéma déjà purifié par 0025) ; appliquée avec `0030` sur la D1 distante, sauvegarde SQL préalable `webapp-remediation-2026-12-backups\d1-aic-760-production-2026-12-22-prefix0029.sql` (13 408 octets) ; `wrangler d1 migrations list DB --remote` → « No migrations to apply! ».
- `tests/unit/audit-regressions.test.js` : 10 tests de régression (redirection serveur `/`, session admin `/` 200, absence de redirection legacy app.js, formulaire sans `/api/auth/me`, fusion depuis `downtime_justifications`, `/api/production/:date` 200, POST production sans `supervisor_comment`, justifications/sync sans colonnes legacy, migration 0029 no-op).
- `docs/operations/EXECUTION_REPORT.md` : cet addendum.

Commits : `4ed8a34` (correctifs backend/auth/root/migration + tests), `f0db9ee` (correctif boucle de redirection app.js + test), puis commit de ce rapport. `npx tsc --noEmit` : 0 erreur ; `npm test -- --runInBand` : **17 suites, 212 tests passés** ; `npx vite build` : exit 0, `dist/_worker.js` 420,07 Ko.

### Résultats tests avant / après

| Test | Attendu | Avant | Après | Statut |
|---|---|---|---|---|
| `GET /` sans session | 302 vers `/static/login` | 200 HTML complet de l'app, puis redirection JS ; console 401 (`/api/improvements/stats`, `/api/auth/me`) | **302**, `Location: /static/login` | OK |
| `GET /static/login` (ou `/` suivi) | 200, formulaire visible | 200 formulaire, mais appel auto `/api/auth/me` → 401 console | **200**, label + bouton + `fetch('/api/auth/login')`, `calls_auth_me=False`, ancienne mention absente, `localStorage`/`sessionStorage` absents | OK |
| Console navigateur page login (Chrome headless) | 0 erreur JS/réseau 404/500 | 401 `/api/auth/me` | **0 console error, 0 pageerror, 0 réponse ≥400, 0 requête échouée** | OK |
| Console navigateur après connexion (Chrome headless) | Page app, 0 erreur | Redirection vers `/static/login.html` (sessionStorage absent), 500/429 API | URL `https://h-med.pages.dev/`, titre « Tableau de Production Cosmétique », 16 lignes, **0 erreur console/page/réseau** | OK |
| Cookie après login (`POST /api/auth/login`) | `hmed_session` HttpOnly; Secure; SameSite=Lax | Cookie OK mais accès bounce vers login | **200** `success:true, user:{sub:admin, role:admin, via:session}` ; cookie `HttpOnly=True`, `Secure=True`, `Path=/`, durée ~9 h (Max-Age=28800), SameSite=Lax | OK |
| `GET /api/auth/me` sans session | 401 | 401 | **401** `authenticated:false` | OK |
| Session invalide (`hmed_session=invalid.token.signature`) | 401 | non testé avant | **401** `authenticated:false` (session expirée couverte par test unitaire) | OK |
| `GET /api/health` sans session | 200 | 200 | **200** `status:ok, database:online` | OK |
| `POST /api/production/reset/2026-12-22` sans session | 401 | 401 | **401** `{"success":false,"error":"Authentification requise"}` (aucune action destructive) | OK |
| `GET /api/debug/justifications/2026-12-22` sans session | 401 | 401 | **401** | OK |
| Connexion bon mot de passe → `/api/auth/me` avec cookie | 200 admin | 200 mais rebond UI vers login | **200** `authenticated:true, user:{sub:admin, role:admin, via:session}` | OK |
| `GET /api/production/2026-12-22?team=all` avec session | 200 | **500** | **200**, `count:16`, données fusionnées | OK |
| `GET /api/production-fusion/2026-12-22` avec session | 200 | **500** (puis 429 en rafale) | **200**, `count:16`, `is_justified`/impacts calculés | OK |
| Routes protégées principales avec session (`history/days`, `palettisation`, `improvements/stats`, `comments-store/stats`, `downtime-justifications/stats`, `diagnostic/databases`, `backups`, `debug/justifications`) | 200 | certaines 200, fusion/production 500 | **toutes 200** | OK |
| Mauvais mot de passe | 401 générique, pas de cookie | 401 | **401** `{"success":false,"error":"Échec de la connexion"}`, 0 cookie | OK |
| Logout puis accès protégé | cookie effacé, accès 401 | cookie effacé mais rebond login | **200** logout, 0 cookie restant ; `/api/auth/me` **401**, `/api/production-fusion/2026-12-22` **401**, navigateur redirigé vers `/static/login` | OK |
| Brute force même IP | 429 + Retry-After | limiteur déjà testé unitairement | statuts `401,401,401,401,401,429`, `Retry-After: 900`, message générique | OK |
| Migrations D1 | 0029/0030 appliquées, aucune en attente | 0029 échec `no such column: downtime_justified`, 0030 en attente | **0029 ✅, 0030 ✅**, « No migrations to apply! » | OK |
| `npx tsc --noEmit` | 0 erreur | (référence) 0 | **0 erreur** | OK |
| `npm test -- --runInBand` | tous passent | 202 tests (avant ajout régressions) | **17 suites, 212 tests passés** | OK |
| `npx vite build` | exit 0 | exit 0 | **exit 0**, `_worker.js` 420,07 Ko | OK |

### Déploiements finaux

- Déploiement de correction backend/auth : `97c3ab41-f98e-4023-98ef-de106f9dc3dd` (source `4ed8a34`).
- Déploiement incluant le correctif frontend `app.js` : `78c42c44` (source `f0db9ee`), validé par audit Chrome headless.
- Dernier déploiement de vérification (même build `f0db9ee`) : `6b3082df` puis redéploiement final de remise à zéro du limiteur en mémoire ; alias de production **https://h-med.pages.dev**.

### Étapes pour se connecter manuellement

1. Ouvrir `https://h-med.pages.dev/` dans un navigateur (ou navigation privée).
2. Le serveur redirige vers `https://h-med.pages.dev/static/login` ; saisir le mot de passe administrateur dans le champ **« Mot de passe administrateur »**.
3. Cliquer **« Se connecter »** ; l'application s'ouvre sur `https://h-med.pages.dev/` (tableau de production, session `hmed_session` HttpOnly/Secure/SameSite=Lax, 8 h).
4. Le bouton de déconnexion de l'interface appelle `/api/auth/logout` puis ramène à la page de connexion ; toute nouvelle requête API sans cookie retourne 401.
   Le mot de passe est récupérable localement par le propriétaire via la commande DPAPI fournie précédemment (fichier `C:\Users\blakh\.hmed-admin-password.dpapi`), sans valeur stockée côté client.
