# Rapport de remédiation — webapp H-MED (2026-12)

## 1. Résumé exécutif

La remédiation a été réalisée dans un clone neuf `webapp-remediation-2026-12`, créé depuis `main` (commit `b7faa64`) ; le dossier d'origine est resté strictement intact (32 entrées modifiées non commitées, aucun stash, aucun commit, aucune suppression). La branche `fix/security-remediation-2026-12` contient les lots A, B et C en commits atomiques, sans aucun push. Les six constats CRIT et les trois constats ÉLEVÉ de l'audit sont traités dans l'arbre, sauf ce qui exige un humain : rotation des secrets, réécriture de l'historique git et arbitrage de l'identité cible. Les injections SQL sont paramétrées ou rejetées, l'API est fermée par défaut derrière une authentification serveur (session HMAC ou JWT Cloudflare Access), les routes destructives exigent le rôle `admin`, les secrets en dur sont retirés de l'arbre, et les en-têtes/CORS/rate limiting/erreurs sont durcis. `npx tsc --noEmit` retourne 0 erreur, `npm test` passe 14 suites / 188 tests (119 avant, 69 nouveaux) et `npx vite build` produit un Worker de 416,86 Ko. Le login serveur reste volontairement non implémenté : l'application reste inutilisable pour les opérateurs tant que l'équipe n'a pas arbitré l'identité cible. Les secrets déjà exposés (historique git, core dump) doivent être rotés et l'historique purgé par un humain.

## 2. Ligne de base et vérifications

| Étape | Commande | Résultat |
|---|---|---|
| Clone | `git clone --no-hardlinks --branch main <ancien dossier> webapp-remediation-2026-12` | HEAD `b7faa645ed0a0dabd08abc83d2999487477d3102` identique à `main` d'origine ; arbre propre (0 entrée) ; 923,1 Mo |
| Installation | `npm ci --no-audit --no-fund` | exit 0, 560 paquets ; téléchargements navigateurs ignorés (`PUPPETEER_SKIP_DOWNLOAD`, `PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD`) |
| Ligne de base tests | `npm test -- --runInBand` | 6 suites, 119 tests passés, exit 0 |
| Ligne de base types | `npx tsc --noEmit` | TypeScript n'était pas déclaré : échec `npx` (tentative de téléchargement du paquet `tsc`). Ajout de `typescript@5.9.3` et `@cloudflare/workers-types@4.20260702.1` puis `tsconfig.json` limité à `src/**/*.{ts,tsx}` (le script hors application `scripts/clean-ghost-row.ts(25,17)` a une erreur de syntaxe préexistante `TS1005`) : 92 erreurs préexistantes dans `src/` |
| Final types | `npx tsc --noEmit --pretty false` | exit 0, 0 erreur |
| Final tests | `npm test -- --runInBand` | 14 suites, 188 tests passés, exit 0 |
| Final tests CI | `npm run test:unit -- --runInBand` | 13 suites, 180 tests passés, exit 0 |
| Final build | `npx vite build` | exit 0, 140 modules, `dist/_worker.js` 416,86 Ko (407 Ko), `_routes.json`, `_headers`, assets vendorisés et `login.html` présents |
| Couverture | `npm run test:coverage -- --runInBand` | 188 tests passent mais exit 1 : seuils globaux 80 % non atteints (0 % mesuré ; erreurs d'analyse Babel sur des fichiers legacy non testés). Dette préexistante, non bloquante en CI (voir C5) |

Contrôles finaux : `git status --porcelain` vide dans le nouveau clone ; `main` locale inchangée à `b7faa64` ; `origin/main` inchangée ; aucun push. Contrôle `git grep` sur `HEAD` : 0 occurrence du mot de passe partagé retiré, 0 occurrence de l'ancien secret cron, 0 occurrence de l'ancien compte partagé dans les fichiers suivis.

## 3. Tableau de traçabilité

Statuts : Traité = corrigé et vérifié dans l'arbre ; Traité partiellement = code corrigé mais action humaine requise ; Reporté = hors périmètre de cette mission, documenté ; Hors périmètre = volontairement non fait.

| ID audit | Constat | Statut | Commit(s) | Fichier(s) | Test associé |
|---|---|---|---|---|---|
| CRIT-1 | Authentification uniquement cliente, bypass `?dev=true`, API ouverte | Traité (identité cible et login à arbitrer) | `c151161` | `src/middleware/auth.ts`, `src/index.tsx`, `public/static/auth-check.js`, `public/static/modules/auth-manager.js` | `tests/unit/security-auth.test.js` (13 tests), cookies admin dans `security-sql-injection.test.js` |
| CRIT-2 | Mot de passe partagé en clair dans une page publique | Traité dans l'arbre ; rotation requise par un humain | `284bda1`, `ecabcca` | `public/static/login.html`, `test-alerts.js`, `test-api.sh` | Contrôle `git grep` HEAD = 0 ; pas de test unitaire pertinent |
| CRIT-3 | Routes destructives/administration sans autorisation | Traité | `c151161`, `f741b19` | `src/index.tsx`, `src/middleware/auth.ts` | `security-auth.test.js`, `security-error-handling.test.js`, `schema-reconciliation.test.js` |
| CRIT-4 | Injection SQL `cleanup-double-zero` (date concaténée) | Traité | `048fbc3`, `f741b19` | `src/index.tsx` | `tests/unit/security-sql-injection.test.js` (4 tests) |
| CRIT-5 | Injection SQL `audit/rollback` (nom de colonne) | Traité | `048fbc3`, `f741b19` | `src/routes/history.ts` | `security-sql-injection.test.js` (4 tests), `schema-reconciliation.test.js` |
| CRIT-6 | Secret cron statique dans le code et les commentaires | Traité ; rotation humaine requise | `e6e158f`, `ecabcca` | `src/routes/history.ts`, `wrangler.jsonc`, `README.md`, `FICHE_TECHNIQUE_v9.7.7.md` | `tests/unit/security-cron-secret.test.js` (7 tests) |
| ÉLEVÉ-1 | CORS `*` sur `/api/*` | Traité | `19d3aa3` | `src/middleware/security.ts`, `src/index.tsx` | `tests/unit/security-http-hardening.test.js` (8 tests) |
| ÉLEVÉ-2 | Aucun en-tête de sécurité, CDN sans intégrité | Traité ; `'unsafe-inline'`/`'unsafe-eval'` résiduels documentés | `19d3aa3` | `src/middleware/security.ts`, `public/_headers`, `public/static/vendor/**`, template et frontend | `security-http-hardening.test.js`, `npx vite build` |
| ÉLEVÉ-3 | `core`, base de sauvegarde, couverture, HAR, logs suivis dans git | Traité partiellement : untrack + `.gitignore` + script ; réécriture historique et rotations humaines | `50e8659`, `2cca960` | `.gitignore`, `scripts/purge-history.sh`, index git | `git check-ignore` (5/5), `git ls-files` (0 artefact restant) ; audit core sans valeurs |
| MOYEN-1 | Fuite de `error.message`/`String(error)`/`details` et routes de debug | Traité pour les fuites d'erreurs et routes debug ; logs verbeux restants | `853b9cd` | `src/middleware/errors.ts`, `src/index.tsx`, `src/diagnostic.tsx`, `src/routes/*.ts` | `tests/unit/security-error-handling.test.js` (9 tests) |
| MOYEN-2 | `eval()` dans `app.js`, nombreux `innerHTML` | Reporté (CSP restrictif sur les sources, mais `'unsafe-inline'`/`'unsafe-eval'` conservés) | partiel `19d3aa3` | `public/static/app.js`, `src/middleware/security.ts` | Directive CSP vérifiée dans `security-http-hardening.test.js` |
| MOYEN-3 | Aucun rate limiting | Traité (mémoire par isolate, non distribué) | `629d456` | `src/middleware/rateLimit.ts`, `src/index.tsx` | `tests/unit/security-rate-limit.test.js` (2 tests) |
| C1 | Références à `production_comments` / `operator_comment` supprimées par 0028/0029 | Traité ; routes legacy derrière flag ; plan de renumérotation non exécuté | `f741b19` | `src/routes/production.ts`, `src/routes/history.ts`, `src/routes/comments.ts`, `src/diagnostic.tsx`, `src/index.tsx` | `tests/unit/schema-reconciliation.test.js` (14 tests, dont 10 de borne C4) |
| C2 | Routes dupliquées `db-init`, `db-migrate`, `normalize-hour-formats` | Traité (secondes occurrences commentées avec renvoi) | `4d39642` | `src/index.tsx` | `tests/unit/duplicate-routes.test.js` (2 tests) |
| C3 | Code mort frontend | Traité : inventaire livré, aucune suppression | `787d55e` | `docs/security/FRONTEND_DEAD_CODE_INVENTORY.md` | Inventaire statique croisé |
| C4 | `limit=-1` non borné sur `GET /api/production/all` | Traité | `fc74e8e` | `src/routes/production.ts`, `src/index.tsx` | `schema-reconciliation.test.js` (10 tests de borne) |
| C5 | CI sans gate (tsc/Jest/déploiement en `continue-on-error`) | Traité ; couverture retirée du gate, décision humaine | `c3b9583`, `14b6aa2` | `.github/workflows/build.yml`, `.github/workflows/pr-checks.yml`, `tsconfig.json`, `package.json`, sources TS | `npx tsc --noEmit`, `npm test`, `npm run test:unit`, `npx vite build` |
| Audit | Refactor `index.tsx` (6 982 → 6 996 lignes) et monolithes frontend | Hors périmètre | — | — | — |
| Audit | Dérive de version (`package.json` 9.2.1, README 10.3.x, `APP_VERSION` 10.3.3) | Reporté | — | — | — |

## 4. Détail des correctifs

### Lot A — P0 sécurité critique

- **A1 CRIT-4** : `cleanup-double-zero` concaténait `date` dans trois requêtes ; les filtres passent désormais par `?` + `.bind(...dateBindings)` pour le comptage, les deux `UPDATE` et le recomptage. En complément C1, la condition sur `operator_comment` (colonne supprimée par 0029) utilise `NOT EXISTS` sur `comments_store`.
- **A1 CRIT-5** : `audit/rollback` utilisait `fieldMap[field] || field` comme nom de colonne SQL ; tout champ hors whitelist retourne 400 avant toute requête, et `operator_comment`/`comment` ont été retirés de la whitelist (colonne supprimée par 0029, 400 générique).
- **A2 CRIT-1/CRIT-3** : nouveau middleware `src/middleware/auth.ts` avec `requireAuth`, `requireRole(...roles)`, session HMAC-SHA256 (`hmed_session`, cookie `HttpOnly; Secure; SameSite=Lax`, TTL 8 h), vérification RS256 du JWT Cloudflare Access contre JWKS (`ACCESS_TEAM_DOMAIN`, `ACCESS_AUD`, `ACCESS_JWKS_URL`, `ACCESS_ADMIN_EMAILS`), émission `createSessionToken`/`setSessionCookie`, `getAuthUser`, `clearSessionCookie`. `app.use('/api/*', requireAuth)` s'applique à tout `/api/*` sauf `/api/health`, `/api/auth/*`, préflight `OPTIONS` et `/api/history/sync/auto` (authentifié par `CRON_SECRET` dans la route). `requireRole('admin')` protège toutes les routes listées (reset, emergency, cleanup-duplicates, normalize-all-hours, repair, migration, db-init, db-migrate, init, preservation/backup, sync/push) ainsi que reset-cell, team-correction, fix-team-assignments, rollback et les pages debug/sauvegarde. `/api/auth/me` renvoie l'utilisateur de session, `/api/auth/logout` efface le cookie, `/api/auth/login` répond 501 « Connexion serveur non configurée » (aucun login inventé).
- **A2 frontend** : `auth-check.js` et `auth-manager.js` n'accordent plus aucune confiance à `sessionStorage` ni au paramètre `?dev=true` ; l'état vient de `GET /api/auth/me` et l'indicateur utilisateur est construit avec `textContent`.
- **A3 CRIT-6** : `POST /sync/auto` (monté sous `/api/history` et `/api/production/history`) lit `c.env.CRON_SECRET` et compare des empreintes SHA-256 en temps constant (accumulateur XOR sur 32 octets) ; fail-closed si le secret n'est pas configuré ; le secret littéral est retiré du code et des commentaires `wrangler.jsonc`.
- **A4 CRIT-2** : `public/static/login.html` ne contient plus de formulaire avec identifiants ni de comparaison cliente ; la page indique que l'authentification est gérée côté serveur et interroge `/api/auth/me`. Les occurrences restantes dans `test-alerts.js`, `test-api.sh`, `README.md` et `FICHE_TECHNIQUE_v9.7.7.md` ont été retirées (scripts sur variables d'environnement `HMED_TEST_USERNAME`/`HMED_TEST_PASSWORD`, docs sur `<CRON_SECRET>`). Audit `password|secret|token` de `public/static` : seuls des noms de clés localStorage (`auth_token`) et une mention dans le brevet subsistent, sans valeur.

### Lot B — P1 durcissement

- **B1 CORS** : `cors()` global remplacé par `apiCors()` ; allowlist `ALLOWED_ORIGINS` (liste séparée par virgules), fallback origine de l'application ; origines inconnues sans `Access-Control-Allow-Origin` ; `credentials: true` uniquement pour les origines autorisées.
- **B2 en-têtes** : middleware `securityHeaders` sur `*` (CSP, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, HSTS `max-age=31536000; includeSubDomains`, `Permissions-Policy` caméra/micro/géoloc/paiement/USB, `Cross-Origin-Resource-Policy: same-origin`), dupliqué dans `public/_headers` pour les assets statiques Cloudflare Pages.
- **B2 CDN** : Chart.js était chargé sans version (`cdn.jsdelivr.net/npm/chart.js`), donc sans hash stable : vendorisé en version épinglée 4.4.7 (`public/static/vendor/chart.umd.min.js`, SHA-256 `206b6e8b…f5d0e`). html2pdf.js 0.10.1 et Font Awesome Free 6.4.0 (CSS + 4 WOFF2 + 4 TTF) ont aussi été vendorisés pour supprimer toute origine CDN ; Tailwind CDN est remplacé par le CSS local `/static/tailwind-output.css`. Toutes les URLs CDN du template et du frontend (y compris chaînes de rapports générées) pointent vers `/static/vendor/` ou le CSS local. Manifeste et empreintes : `public/static/vendor/README.md`. CSP : `default-src 'self'`, `script-src 'self' 'unsafe-inline' 'unsafe-eval'`, `style-src 'self' 'unsafe-inline'`, `connect-src 'self' https://api.duckduckgo.com` (seule API externe du frontend, `cosmetic-ai-chat.js`), aucun hôte CDN.
- **B3 erreurs** : `src/middleware/errors.ts` (`serverError`, `onError`) remplace les retours bruts dans `index.tsx` (43), `production.ts` (10), `history.ts` (20), `aic.ts` (3), `audit.ts` (3), `comments.ts` (5), `commentsStoreRoutes.ts` (3), `justification.ts` (4), `migrationRoutes.ts` (3), `productionFusionRoutes.ts` (2) et `diagnostic.tsx` : le client reçoit un message générique et le code HTTP d'origine, le détail complet reste dans `console.error` serveur. `app.onError(onError)` couvre les exceptions non capturées.
- **B3 debug** : `/api/debug/*`, `/api/backups`, `/api/diagnostic/*`, `/backup`, `/backups`, `/test-gauges`, `/diagnostic-databases*`, `/diagnostic-pause`, `/static/backups.html` exigent le rôle `admin`. `/api/diagnostic/version` utilise `c.env.SELF_URL` (503 si absent) au lieu de `http://localhost:3000`.
- **B4 hygiène git** : `.gitignore` complété (`core`, `*.db`, `*.sqlite`, `*.sqlite3`, `coverage/`, `backups/`, `*.har`, `logs-*.txt`) ; `git rm -r --cached` sur les artefacts (copies locales conservées) ; `scripts/purge-history.sh` préparé pour `git filter-repo` (sauvegarde bundle, confirmation `PURGE-HISTORY`, aucun push) et **non exécuté**. Aucun fichier de code supprimé.
- **B5 rate limiting** : `apiRateLimit()` sur `/api/*`, fenêtre fixe par IP (`CF-Connecting-IP`, repli `X-Forwarded-For`), **300 requêtes / 60 s par défaut**, configurable via `RATE_LIMIT_MAX_REQUESTS` et `RATE_LIMIT_WINDOW_SECONDS` ; `429` avec `Retry-After` ; préflight `OPTIONS` non compté ; nettoyage opportuniste au-delà de 5 000 IP. Limite en mémoire par isolate, non distribuée : pour une protection globale, utiliser Cloudflare Rate Limiting/WAF ou KV/Durable Object.

### Lot C — P2 qualité

- **C1 réconciliation D3** : voir tableau ci-dessous. Les routes legacy qui dépendent du schéma pré-D3 sont désactivées par défaut (410, `deprecated: true`) derrière `ENABLE_LEGACY_D1_ROUTES === 'true'`, en plus du rôle admin : `POST /api/init/comments-table`, `/api/migration/*` (3 routes), `POST /api/emergency/recover-data`, `POST /api/db-init`, `POST /api/db-migrate`.
- **C2 doublons** : les secondes définitions de `POST /api/db-init`, `POST /api/db-migrate` et `POST /api/production/repair/normalize-hour-formats` sont inatteignables (Hono retient la première) ; elles sont conservées en commentaires bloqués avec renvoi vers la définition active. Les tests prouvent que la première implémentation répond.
- **C3 code mort** : inventaire `docs/security/FRONTEND_DEAD_CODE_INVENTORY.md` : 89 fichiers JS analysés (hors vendor), 50 non référencés directement par le template (2 094,3 Ko), dont 23 jamais mentionnés ailleurs (1 154,7 Ko). Aucune suppression.
- **C4 `limit`** : `GET /api/production/all` exige un entier 1..1000 (défaut 100), sinon 400 avant toute requête SQL. Les redirections `/api/production/:date` (index et `productionRoutes`) ne matchent plus que les dates ISO `YYYY-MM-DD`, sinon `/api/production/all` était capturé comme une date et n'atteignait jamais le handler borné ; `session` est aussi initialisée dans `productionRoutes /:date`.
- **C5 CI** : `pr-checks.yml` exécute `npx tsc --noEmit` sans `continue-on-error` ni `|| echo` ; `build.yml` exécute `npm run test:unit` de façon bloquante, le déploiement n'a plus `continue-on-error` et cible `--project-name=ch09` (URL de résumé `https://ch09.pages.dev`). L'étape de couverture a été retirée du gate CI car les seuils historiques de 80 % sont inatteignables (0 % mesuré, erreurs Babel sur fichiers legacy) : sa réactivation est une décision humaine. Aucun workflow n'a été poussé.

### C1 — Réconciliation schéma ↔ code (détail)

| Route / emplacement | Référence au schéma supprimé | Décision |
|---|---|---|
| `GET /api/production/all` (`production.ts`) | `LEFT JOIN production_comments` | Corrigé : `LEFT JOIN comments_store pc` (`pc.hour_slot`, `pc.team_number`) |
| `GET /api/production/:date` legacy (`productionRoutes.get('/:date')`) | `LEFT JOIN production_comments`, `pc.created_at` | Corrigé : `comments_store`, `pc.updated_at as created_at` ; route paramétrique limitée aux dates ISO |
| `GET /api/production/:date` wrapper (`index.tsx`) | redirige vers fusion | Corrigé C4 : ne matche que les dates ISO |
| `POST /api/production` vérification (`production.ts`) | `SELECT ... operator_comment FROM production_data` | Corrigé : colonne retirée du SELECT et du log |
| `POST /api/production/reset/:date` | `operator_comment = ''` | Corrigé : écriture retirée ; ajout `DELETE FROM comments_store WHERE production_date = ?` au batch atomique |
| `POST /api/production/fix-team-assignments` | `SELECT ... operator_comment FROM production_data` | Corrigé : colonne retirée du SELECT et du destructuring |
| `POST /api/emergency/cleanup-double-zero` | `operator_comment` dans les 3 requêtes | Corrigé : `NOT EXISTS (SELECT 1 FROM comments_store ...)` |
| `GET /api/top-downtimes/:date` | `SELECT operator_comment FROM production_data` | Corrigé : `LEFT JOIN comments_store cs` |
| `POST /api/history/audit/rollback` | `operator_comment`/`comment` dans la whitelist | `operator_comment` et `comment` retirés (400 générique) ; `supervisor_comment` conservé |
| `GET /api/diagnostic/databases` | `COUNT(*) FROM production_comments` | Corrigé : `COUNT(*) FROM comments_store` |
| `POST /api/init/comments-table` | recrée `production_comments` | Deprecated, 410 sauf `ENABLE_LEGACY_D1_ROUTES=true` + admin |
| `/api/migration/*` (3 routes) | lit/supprime `production_comments` | Deprecated, 410 sauf flag + admin |
| `POST /api/emergency/recover-data` | `operator_comment` sur `production_data` | Deprecated, 410 sauf flag + admin (route ponctuelle du 07/11/2025) |
| `POST /api/db-init`, `POST /api/db-migrate` | DDL legacy avec `operator_comment` | Deprecated, 410 sauf flag + admin ; secondes définitions commentées (C2) |
| `src/routes/comments.ts` (5 routes) | `production_comments` | Déjà non monté dans `index.tsx` ; marqué `@deprecated` dans l'en-tête, non supprimé |
| `src/routes/history.ts` synchronisations D2 | écrivent `operator_comment` dans `production_data` de D2 | D2 conserve la colonne historique ; D1 `SELECT *` ne fournit plus `operator_comment` après 0029 : les commentaires D1 ne sont plus recopiés vers D2 (écart fonctionnel résiduel signalé, aucune erreur SQL) |

**Migrations en double — plan proposé, non exécuté :** deux fichiers portent `0012` (`0012_clean_decimal_values.sql`, `0012_fix_default_null_quantities.sql`) et deux portent `0020` (`0020_add_palettisation.sql`, `0020_create_history_table.sql`) ; `0002_add_constraints_and_audit.sql.disabled` et `0003_add_order_batch_columns.sql.disabled` sont désactivés. Plan : (1) lire `wrangler d1 migrations list aic-760-production --remote` pour identifier ce qui est réellement appliqué ; (2) ne jamais renommer une migration déjà appliquée (checksum Wrangler) ; (3) si le déploiement n'est pas encore fait, renuméroter dans une PR séparée en ordre strictement croissant et déplacer les `.disabled` hors du dossier `migrations/` ; (4) sinon, créer une nouvelle migration forward-only (par ex. `0031_…`) documentant les écarts. Aucune migration D1/D2 n'a été exécutée.

## 5. Artefacts exclus

`git rm -r --cached` exécuté dans le nouveau clone uniquement (commit `50e8659`, 198 entrées retirées du suivi ; copies locales conservées et désormais ignorées) :

| Artefact | Taille / nature | Raison | Statut |
|---|---|---|---|
| `core` | 675 311 616 octets, core dump ELF 64 bits de type 4 (mémoire de processus, très probablement outillage Wrangler/Node) | Peut contenir jetons, clés, cookies et secret cron (voir audit ci-dessous) | Retiré de l'index, ignoré ; présent dans l'historique et le remote tant que la purge n'est pas exécutée |
| `backups/local_backup.db` | 45 056 octets, SQLite : 16 lignes `production_backup`, 1 justification, 1 snapshot `data_json` | Données de production et commentaires opérateurs | Retiré de l'index, ignoré ; historique non réécrit |
| `coverage/` | Rapport HTML/lcov (~194 fichiers), 0 % mesuré | Artefact généré, ancienne ligne de base | Retiré de l'index, ignoré |
| `debug-persistance-issue.har`, `debug-race-condition.har` | Traces réseau HAR | En-têtes/cookies/payloads possibles | Retirés de l'index, ignorés |
| `logs-vide-puis-42.txt` | 350 366 octets de logs applicatifs | Journaux internes | Retiré de l'index, ignoré |

Aucun fichier de code n'a été supprimé. `scripts/purge-history.sh` (commit `2cca960`) est le seul mécanisme préparé pour retirer ces artefacts de tout l'historique via `git filter-repo` ; il n'a pas été exécuté et demande une confirmation explicite.

## 6. Audit du core dump (sans aucune valeur reproduite)

Méthode : lecture binaire en flux, comptage de mots-clés et de motifs, classification par longueur/type uniquement ; aucune chaîne secrète n'a été imprimée ni écrite dans le dépôt.

- En-tête : magie ELF valide, classe 64 bits, type 4 (core dump) ; 675 311 616 octets.
- Mots-clés (occurrences, insensibles à la casse) : `password` 88, `secret` 298, `token` 591, `api_key` 2, `apikey` 6, `authorization` 74, `bearer` 5, `cookie` 481, `session` 510, `cloudflare` 456, `wrangler` 167 637, `database` 119, `oauth` 13, `private key` 5, `d1_` 18 ; `passwd` 0, `database_url` 0, `postgres://` 0, `mysql://` 0.
- Motifs structurés observés : **1 bloc PEM `EC PRIVATE KEY`** (corps base64 de 168 caractères avec marqueur de fin), **2 valeurs de type jeton** après `Bearer` (longueur 40, jeu de caractères type jeton), **noms de variables Cloudflare** `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_API_KEY`, `CF_API_TOKEN`, `CF_API_KEY`, `CLOUDFLARE_ACCOUNT_ID` présents (au moins une affectation de type jeton Cloudflare détectée), **4 occurrences de la forme de l'ancien secret cron statique**, **12 affectations `password`/`pwd`**, **6 affectations `secret`**, **32 affectations `token`** dont un `api_token` de longueur 40 de type jeton.
- Motifs non détectés : clés AWS `AKIA…` (0), jetons GitHub `ghp_`/`github_pat_` (0), clés OpenAI `sk-…` (0), clés Google `AIza…` (0), jetons Slack (0), JWT à trois segments (0), chaînes de connexion URI (0).
- Interprétation prudente : une partie des occurrences provient du code ou de l’outillage Wrangler/Miniflare présent en mémoire, mais la présence d’un bloc de clé privée EC, de jetons Bearer, de variables Cloudflare et de l’ancien secret cron impose de considérer **tous les secrets présents dans l’environnement ayant produit ce core dump comme exposés** (mot de passe partagé, `CRON_SECRET`, `CLOUDFLARE_API_TOKEN`/clés API et account id, clés privées TLS/EC, cookies et jetons d’autorisation). Aucune valeur n’est reproduite ici.

## 7. Patch v10.3.9 (chantier séparé, non réappliqué)

Le dossier d'origine contient un patch non commité dans `public/static/app.js` (marqué v10.3.9 : recalcul des jauges TRS/TRG après reset, déblocage de `_isInitializing` avant `updateTRSGauges`), soit 18 insertions / 7 suppressions réelles ; les 31 autres fichiers modifiés ne diffèrent que par les fins de ligne. Ce patch n'a pas été réappliqué dans le nouveau dossier.

Extraction depuis l'ancien dossier (lecture seule, écrit le patch à côté) :

```bash
OLD="/c/Users/blakh/OneDrive/Bureau/H-MED DEVELOPPEMENT/H-MED/H-MED-v9.7.7-nuclear-security Version Stable (Golden Master)/webapp"
git -C "$OLD" diff -- public/static/app.js > "$(dirname "$OLD")/patch-v10.3.9.patch"
```

Réapplication après remédiation, dans le nouveau dossier (à faire seulement après revue) :

```bash
cd "/c/Users/blakh/OneDrive/Bureau/H-MED DEVELOPPEMENT/H-MED/H-MED-v9.7.7-nuclear-security Version Stable (Golden Master)/webapp-remediation-2026-12"
git apply --check ../patch-v10.3.9.patch
git apply ../patch-v10.3.9.patch
npm test
```

## 8. Décisions à arbitrer avec l'équipe

1. **Identité cible et login serveur** : choisir Cloudflare Access (recommandé) ou un fournisseur d'identité interne. Le middleware vérifie déjà le JWT Access RS256 (`ACCESS_TEAM_DOMAIN`, `ACCESS_AUD`, `ACCESS_JWKS_URL`, `ACCESS_ADMIN_EMAILS` pour le rôle admin) ou une session HMAC (`SESSION_SECRET`). Si le login applicatif est retenu, brancher une route `POST /api/auth/login` sur l'IdP puis appeler `createSessionToken` + `setSessionCookie` (déjà exportés) ; ne pas réintroduire de mot de passe partagé. Tant que ce point n'est pas tranché, l'application redirige vers la page d'information et toutes les API protégées répondent 401.
2. **Rotation des secrets** : rotation du mot de passe partagé retiré et suppression du compte partagé retiré au profit de comptes nominatifs ; nouveau `CRON_SECRET` et nouveau `SESSION_SECRET` (aléatoires, ≥ 32 octets) ; révocation/régénération du jeton API Cloudflare et des clés présents dans le core dump ; rotation de toute clé privée EC ayant pu résider dans cet environnement.
3. **Réécriture de l'historique git** : exécuter `scripts/purge-history.sh` (git-filter-repo) après sauvegarde et coordination de l'équipe, puis pousser `main` et la branche de remédiation avec `--force-with-lease` et faire re-cloner tous les postes. Sans cela, `core`, la base de sauvegarde et les anciens secrets restent dans l'historique et sur le remote.
4. **Suppression du code mort** : décider du sort des 50 fichiers non référencés (dont 23 jamais mentionnés, 1 154,7 Ko) listés dans `docs/security/FRONTEND_DEAD_CODE_INVENTORY.md` (`app-v10.2.18.js`, `app/core/dashboard.js`, `multi-downtime-justification-v273.js`, `modules/auth-manager.js`, etc.), ainsi que du routeur legacy non monté `src/routes/comments.ts` et des définitions dupliquées commentées. Aucune suppression n'a été faite.
5. **Refactor de `index.tsx`** : le fichier fait désormais 6 996 lignes (template JSX inline, 87 routes). Découper template, routes et logique métier dans une mission dédiée, hors de ce lot.
6. **CSP et XSS** : retirer `'unsafe-eval'` (5 `eval()` dans `app.js` ~L16446-16514) et `'unsafe-inline'` (handlers inline, template) nécessite un refactor frontend et des nonces ; en attendant, la CSP bloque déjà les sources externes. Auditer les 70 `innerHTML` de `app.js` pour le XSS stocké.
7. **Couverture et gate CI** : réintégrer une étape de couverture bloquante seulement après avoir corrigé les fichiers legacy qui font échouer Babel et ajouté des tests backend/frontend ; les seuils historiques de 80 % ne sont pas atteints (0 % mesuré). La CI bloque déjà `tsc`, Jest unitaire et le déploiement.
8. **Migrations** : valider le plan de renumérotation des doublons `0012`/`0020` et l'état réel des migrations D1 avant tout déploiement ; décider si `ENABLE_LEGACY_D1_ROUTES` doit un jour être activé (par défaut non).
9. **Synchronisation D2 des commentaires** : l'architecture D3 (`comments_store`) n'est pas encore répercutée dans les synchronisations historiques D2 ; définir si D2 doit recevoir les commentaires depuis `comments_store`.

## 9. Commandes à exécuter par un humain (non exécutées)

Rotation et configuration des secrets (nécessite `wrangler login` et les droits du compte ; pour Pages, utiliser `pages secret put`) :

```bash
cd "/c/Users/blakh/OneDrive/Bureau/H-MED DEVELOPPEMENT/H-MED/H-MED-v9.7.7-nuclear-security Version Stable (Golden Master)/webapp-remediation-2026-12"
npx wrangler pages secret put CRON_SECRET --project-name ch09
npx wrangler pages secret put SESSION_SECRET --project-name ch09
# Même chose pour un Worker: npx wrangler secret put CRON_SECRET
# Variables non secrètes à définir dans le tableau de bord Pages ou wrangler.jsonc (env) :
#   ALLOWED_ORIGINS=https://<domaine>   ACCESS_TEAM_DOMAIN=<equipe>.cloudflareaccess.com
#   ACCESS_AUD=<audience Access>        ACCESS_ADMIN_EMAILS=alice@exemple.fr,bob@exemple.fr
#   ACCESS_DEFAULT_ROLE=operator        SELF_URL=https://<domaine>
#   RATE_LIMIT_MAX_REQUESTS=300         RATE_LIMIT_WINDOW_SECONDS=60
#   ENABLE_LEGACY_D1_ROUTES reste absent/false par défaut
```

Rotation du jeton API Cloudflare et du compte partagé : révoquer l'ancien jeton dans le tableau de bord Cloudflare, en créer un nouveau avec le minimum de droits, stocker via `npx wrangler pages secret put CLOUDFLARE_API_TOKEN --project-name ch09` (ou secret GitHub `CLOUDFLARE_API_TOKEN`), puis supprimer/désactiver le compte partagé retiré et créer les comptes nominatifs dans l'IdP. Ne pas réutiliser l'ancien mot de passe.

Purge de l'historique (après revue du script ; irréversible pour les hashes, sauvegarde bundle incluse) :

```bash
cd "/c/Users/blakh/OneDrive/Bureau/H-MED DEVELOPPEMENT/H-MED/H-MED-v9.7.7-nuclear-security Version Stable (Golden Master)/webapp-remediation-2026-12"
pip install git-filter-repo
bash scripts/purge-history.sh   # confirmation interactive: PURGE-HISTORY
# Puis, après vérification et coordination :
git remote add origin <URL_DU_DEPOT>
git push --force-with-lease origin main
git push --force-with-lease origin fix/security-remediation-2026-12
```

Déploiement après revue (aucun push ni déploiement n'a été fait) :

```bash
cd "/c/Users/blakh/OneDrive/Bureau/H-MED DEVELOPPEMENT/H-MED/H-MED-v9.7.7-nuclear-security Version Stable (Golden Master)/webapp-remediation-2026-12"
npm ci
npx tsc --noEmit
npm test
npx vite build
npx wrangler pages deploy dist --project-name ch09
```

## 10. Limites de la remédiation

- Aucune connexion aux D1/D2 réelles ni au remote : les routes ont été exercées contre un faux binding D1 espion (SQL et bindings enregistrés) et un worker Hono bundlé ; le comportement SQLite/D1 réel, les triggers et l'état exact des migrations (0028/0029 appliquées ou non) n'ont pas été vérifiés. Les corrections supposent le schéma cible D3 (`production_data` sans `operator_comment`, `comments_store` présente, `production_comments` supprimée).
- Aucun test E2E Playwright ni navigateur réel (téléchargements navigateurs ignorés), aucun serveur de développement/D1 local lancé ; le rendu réel de la CSP (violations éventuelles) et le comportement de `public/_headers` sur Cloudflare Pages n'ont pas été observés. Seul le build Vite a été vérifié.
- Le login serveur n'est pas implémenté : `/api/auth/login` répond 501 et la page de connexion est une information. Cloudflare Access n'a pas été testé contre un vrai JWKS (seuls la vérification cryptographique du code et les tests de rejet d'un en-tête invalide sont couverts).
- L'audit du core dump est une analyse de motifs, pas une expertise forensic exhaustive : les occurrences peuvent inclure du code ou des chaînes d'outillage (Wrangler/Miniflare) ; aucune valeur n'a été reproduite et aucune clé n'a été testée. Considérer tous les secrets de l'environnement comme exposés.
- L'historique n'a pas été réécrit. Les anciens secrets et artefacts restent dans les commits parents (et sur le remote d'origine) ; les commits de retrait `284bda1`, `e6e158f`, `ecabcca` montrent en partie les lignes supprimées dans leurs diffs, ce qui est inhérent à git sans réécriture. `HEAD` est propre (0 occurrence des secrets retirés dans les fichiers suivis).
- La couverture de tests reste à 0 % selon la configuration Jest (seuils 80 % non atteints, erreurs d'analyse Babel sur du code legacy non testé) ; l'étape de couverture a été retirée du gate CI, décision à revoir. Les tests existants antérieurs restent pour l'essentiel des mocks autonomes ; les nouveaux tests ciblent le backend et les middlewares, pas le frontend navigateur.
- Points d'audit non traités : refactor des monolithes (`index.tsx`, `app.js`, `dashboard.js`), dérive de version, `eval()`/`innerHTML` dans `app.js`, journalisation encore très verbeuse (`console.*`), synchronisation des commentaires D3 vers D2, renumérotation des migrations, correction du script `scripts/clean-ghost-row.ts` (exclu du périmètre TypeScript).
- Aucun push, aucune réécriture d'historique, aucune rotation de secret, aucune migration D1/D2, aucun déploiement n'a été exécuté. Le dossier d'origine n'a reçu aucune écriture (vérifié : branche `main`, HEAD `b7faa64`, 32 entrées modifiées avant et après).
