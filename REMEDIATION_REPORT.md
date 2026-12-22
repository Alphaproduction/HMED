# Rapport de remédiation — webapp H-MED (2026-12)

## 1. Résumé exécutif

La remédiation a été réalisée dans un clone neuf `webapp-remediation-2026-12`, créé depuis `main` (commit `b7faa64`) ; le dossier d'origine est resté strictement intact (32 entrées modifiées non commitées, aucun stash, aucun commit, aucune suppression). La branche `fix/security-remediation-2026-12` contient les lots A, B et C en commits atomiques, sans aucun push. Les six constats CRIT et les trois constats ÉLEVÉ de l'audit sont traités dans l'arbre, sauf ce qui exige un humain : rotation des secrets, réécriture de l'historique git et arbitrage de l'identité cible. Les injections SQL sont paramétrées ou rejetées, l'API est fermée par défaut derrière une authentification serveur (session HMAC ou JWT Cloudflare Access), les routes destructives exigent le rôle `admin`, les secrets en dur sont retirés de l'arbre, et les en-têtes/CORS/rate limiting/erreurs sont durcis. `npx tsc --noEmit` retourne 0 erreur, `npm test` passe 15 suites / 190 tests (119 avant, 69 nouveaux) et `npx vite build` produit un Worker de 416,86 Ko. Le login serveur reste volontairement non implémenté : l'application reste inutilisable pour les opérateurs tant que l'équipe n'a pas arbitré l'identité cible. Les secrets déjà exposés (historique git, core dump) doivent être rotés et l'historique purgé par un humain.

## 2. Ligne de base et vérifications

| Étape | Commande | Résultat |
|---|---|---|
| Clone | `git clone --no-hardlinks --branch main <ancien dossier> webapp-remediation-2026-12` | HEAD `b7faa645ed0a0dabd08abc83d2999487477d3102` identique à `main` d'origine ; arbre propre (0 entrée) ; 923,1 Mo |
| Installation | `npm ci --no-audit --no-fund` | exit 0, 560 paquets ; téléchargements navigateurs ignorés (`PUPPETEER_SKIP_DOWNLOAD`, `PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD`) |
| Ligne de base tests | `npm test -- --runInBand` | 6 suites, 119 tests passés, exit 0 |
| Ligne de base types | `npx tsc --noEmit` | TypeScript n'était pas déclaré : échec `npx` (tentative de téléchargement du paquet `tsc`). Ajout de `typescript@5.9.3` et `@cloudflare/workers-types@4.20260702.1` puis `tsconfig.json` limité à `src/**/*.{ts,tsx}` (le script hors application `scripts/clean-ghost-row.ts(25,17)` a une erreur de syntaxe préexistante `TS1005`) : 92 erreurs préexistantes dans `src/` |
| Final types | `npx tsc --noEmit --pretty false` | exit 0, 0 erreur |
| Final tests | `npm test -- --runInBand` | 15 suites, 190 tests passés, exit 0 |
| Final tests CI | `npm run test:unit -- --runInBand` | 13 suites, 180 tests passés, exit 0 |
| Final build | `npx vite build` | exit 0, 140 modules, `dist/_worker.js` 417,16 Ko (407 Ko), `_routes.json`, `_headers`, assets vendorisés et `login.html` présents |
| Couverture | `npm run test:coverage -- --runInBand` | 190 tests passent mais exit 1 : seuils globaux 80 % non atteints (0 % mesuré ; erreurs d'analyse Babel sur des fichiers legacy non testés). Dette préexistante, non bloquante en CI (voir C5) |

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
| V1 | `any`/casts introduits par les correctifs de typage | Traité : 26 jetons `any` remplacés par des types corrects, 0 restant | `cfda881` | `src/middleware/auth.ts`, `src/middleware/errors.ts`, `src/index.tsx`, `src/diagnostic.tsx`, `src/routes/*.ts`, `src/types/justification.ts` | `tests/unit/security-d1-session.test.js` (2 tests) ; `npx tsc --noEmit` 0 erreur |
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
- **B5 rate limiting** : `apiRateLimit()` sur `/api/*`, fenêtre fixe par IP (`CF-Connecting-IP`, repli `X-Forwarded-For`), **300 requêtes / 60 s par défaut**, configurable via `RATE_LIMIT_MAX_REQUESTS` et `RATE_LIMIT_WINDOW_SECONDS` ; `429` avec `Retry-After` ; préflight `OPTIONS` non compté ; nettoyage opportuniste au-delà de 5 000 IP. Le rate limiting est par isolate Cloudflare Workers ; la limite effective globale est N × 300 req/60 s où N est le nombre d'isolates actifs. Ce n'est pas une garantie globale ; un rate limit distribué nécessiterait KV ou Durable Object.

### Lot C — P2 qualité

- **C1 réconciliation D3** : voir tableau ci-dessous. Les routes legacy qui dépendent du schéma pré-D3 sont désactivées par défaut (410, `deprecated: true`) derrière `ENABLE_LEGACY_D1_ROUTES === 'true'`, en plus du rôle admin : `POST /api/init/comments-table`, `/api/migration/*` (3 routes), `POST /api/emergency/recover-data`, `POST /api/db-init`, `POST /api/db-migrate`.
- **C2 doublons** : les secondes définitions de `POST /api/db-init`, `POST /api/db-migrate` et `POST /api/production/repair/normalize-hour-formats` sont inatteignables (Hono retient la première) ; elles sont conservées en commentaires bloqués avec renvoi vers la définition active. Les tests prouvent que la première implémentation répond.
- **C3 code mort** : inventaire `docs/security/FRONTEND_DEAD_CODE_INVENTORY.md` : 89 fichiers JS analysés (hors vendor), 50 non référencés directement par le template (2 094,3 Ko), dont 23 jamais mentionnés ailleurs (1 154,7 Ko). Aucune suppression.
- **C4 `limit`** : `GET /api/production/all` exige un entier 1..1000 (défaut 100), sinon 400 avant toute requête SQL. Les redirections `/api/production/:date` (index et `productionRoutes`) ne matchent plus que les dates ISO `YYYY-MM-DD`, sinon `/api/production/all` était capturé comme une date et n'atteignait jamais le handler borné ; `session` est aussi initialisée dans `productionRoutes /:date`.
- **C5 CI** : `pr-checks.yml` exécute `npx tsc --noEmit` sans `continue-on-error` ni `|| echo` ; `build.yml` exécute `npm run test:unit` de façon bloquante, le déploiement n'a plus `continue-on-error` et cible `--project-name=h-med` (URL de résumé `https://h-med.pages.dev`). L'étape de couverture a été retirée du gate CI car les seuils historiques de 80 % sont inatteignables (0 % mesuré, erreurs Babel sur fichiers legacy) : sa réactivation est une décision humaine. Aucun workflow n'a été poussé.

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

## 7. Patch v10.3.9 — archivé et vérifié (non appliqué)

Le dossier d'origine contient un patch non commité dans `public/static/app.js` (marqué v10.3.9 : recalcul des jauges TRS/TRG après reset, déblocage de `_isInitializing` avant `updateTRSGauges`), soit 17 insertions / 6 suppressions ; les 31 autres fichiers modifiés ne diffèrent que par les fins de ligne. Ce patch n'a pas été réappliqué dans le nouveau dossier.

Le patch est le seul exemplaire du travail non commité de `app.js` en dehors du dossier d'origine ; il doit être conservé jusqu'à réapplication.

- **Emplacement durable (archivé et versionné) :** `C:\Users\blakh\OneDrive\Bureau\H-MED DEVELOPPEMENT\H-MED\H-MED-v9.7.7-nuclear-security Version Stable (Golden Master)\webapp-remediation-2026-12\docs\patches\patch-v10.3.9.patch` — commit `8105e22`. L'exemplaire extrait dans le dossier parent lors de la mission précédente y a été déplacé (contrôle SHA-256 identique avant suppression de la source) afin de ne pas laisser de copie éparse hors du dépôt ; le dossier `webapp` d'origine n'a pas été touché.
- **Contenu vérifié :** 2 573 octets, SHA-256 `73062F40AE237C9C3665A4DAD3D710B2197070EE34CDA0535F211F139F33F062`, 1 seul fichier `public/static/app.js`, 3 hunks, 17 lignes ajoutées / 6 supprimées, 5 marqueurs `v10.3.9`.
- **Applicabilité vérifiée :** `git apply --check docs/patches/patch-v10.3.9.patch` dans `webapp-remediation-2026-12` : exit 0. Le patch n'a **pas** été appliqué ; l'arbre du nouveau clone est propre et le dossier d'origine conserve ses 32 entrées modifiées non commitées.

Commande d'extraction historique (testée en V4 depuis Git Bash, lecture seule du dossier d'origine ; elle écrivait à côté du dossier d'origine avant déplacement vers l'archive) :

```bash
OLD="/c/Users/blakh/OneDrive/Bureau/H-MED DEVELOPPEMENT/H-MED/H-MED-v9.7.7-nuclear-security Version Stable (Golden Master)/webapp"
git -C "$OLD" diff -- public/static/app.js > "$(dirname "$OLD")/patch-v10.3.9.patch"
```

Réapplication après revue, dans le nouveau dossier (à faire seulement après validation humaine) :

```bash
cd "/c/Users/blakh/OneDrive/Bureau/H-MED DEVELOPPEMENT/H-MED/H-MED-v9.7.7-nuclear-security Version Stable (Golden Master)/webapp-remediation-2026-12"
git apply --check docs/patches/patch-v10.3.9.patch
git apply docs/patches/patch-v10.3.9.patch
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
npx wrangler pages secret put CRON_SECRET --project-name h-med
npx wrangler pages secret put SESSION_SECRET --project-name h-med
# Même chose pour un Worker: npx wrangler secret put CRON_SECRET
# Variables non secrètes à définir dans le tableau de bord Pages ou wrangler.jsonc (env) :
#   ALLOWED_ORIGINS=https://<domaine>   ACCESS_TEAM_DOMAIN=<equipe>.cloudflareaccess.com
#   ACCESS_AUD=<audience Access>        ACCESS_ADMIN_EMAILS=alice@exemple.fr,bob@exemple.fr
#   ACCESS_DEFAULT_ROLE=operator        SELF_URL=https://<domaine>
#   RATE_LIMIT_MAX_REQUESTS=300         RATE_LIMIT_WINDOW_SECONDS=60
#   ENABLE_LEGACY_D1_ROUTES reste absent/false par défaut
```

Rotation du jeton API Cloudflare et du compte partagé : révoquer l'ancien jeton dans le tableau de bord Cloudflare, en créer un nouveau avec le minimum de droits, stocker via `npx wrangler pages secret put CLOUDFLARE_API_TOKEN --project-name h-med` (ou secret GitHub `CLOUDFLARE_API_TOKEN`), puis supprimer/désactiver le compte partagé retiré et créer les comptes nominatifs dans l'IdP. Ne pas réutiliser l'ancien mot de passe.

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
npx wrangler pages deploy dist --project-name h-med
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

## 11. Vérifications post-remédiation (V1–V4)

| Vérification | Résultat | Commit(s) | Preuve |
|---|---|---|---|
| V1 — audit des corrections `tsc` | Traité : 26 jetons `any` ajoutés par les commits de remédiation identifiés puis remplacés par des types corrects ; 0 `@ts-ignore`, 0 `@ts-expect-error`, 0 `as unknown as`, 0 assertion non-null ajoutés ; aucun `any` ajouté net dans `HEAD` | audit `c151161`, `fc74e8e`, `14b6aa2` ; correction `cfda881` | `git show --unified=0` par commit + contrôle `git diff main -- src tests` : 0 ligne ajoutée contenant `any` ; `npx tsc --noEmit` : 0 erreur ; 2 nouveaux tests `tests/unit/security-d1-session.test.js` |
| V2 — CSP livrée | Confirmée identique dans `public/_headers` et `CSP_POLICY` (`src/middleware/security.ts`) ; `'unsafe-inline'` présent dans `script-src` et `style-src` ; `'unsafe-eval'` présent dans `script-src` ; 5 `eval()` toujours présents dans `app.js` ; ticket P1-EVAL-01 ouvert | `19d3aa3` (CSP), aucun correctif eval dans cette mission | CSP exacte ci-dessous ; `Select-String '\beval\(' public/static/app.js` : 5 occurrences aux lignes 16435, 16452, 16469, 16486, 16503 ; test `security-http-hardening.test.js` |
| V3 — précision rate limiting | Ajoutée explicitement dans la section B5 et rappelée ci-dessous ; limite par défaut 300 req/60 s par isolate, configurable via `RATE_LIMIT_MAX_REQUESTS` / `RATE_LIMIT_WINDOW_SECONDS` | `629d456` (implémentation), mise à jour de ce rapport | `src/middleware/rateLimit.ts`, `tests/unit/security-rate-limit.test.js` (2 tests) |
| V4 — extraction du patch v10.3.9 | Commande exécutée depuis Git Bash sur le dossier d'origine en lecture seule : exit 0 ; patch produit puis archivé dans `docs/patches/patch-v10.3.9.patch`, 2 573 octets, 1 fichier `public/static/app.js`, 3 hunks, 17 ajouts / 6 suppressions, 5 marqueurs v10.3.9 ; `git apply --check docs/patches/patch-v10.3.9.patch` sur la branche : exit 0 ; patch non appliqué ; dossier d'origine intact (32 entrées, `b7faa64`) | aucun commit de code (V4 = vérification) ; commande documentée section 7 | Voir section 7 et preuve ci-dessous |

### V1 — Détail par commit audité

Commits ayant corrigé les 92 erreurs préexistantes ou introduit des typages pendant les lots précédents : `45b1365` (outillage TypeScript/tsconfig, aucun cast), `14b6aa2` (correction principale des 92 erreurs), `fc74e8e` (1 `any` introduit lors du routage C4), `c151161` (5 `as any` introduits avec l'authentification). Le volume étant limité, toutes les occurrences ont été remplacées proprement dans `cfda881` ; aucun ticket P1 n'est nécessaire pour ces 26 occurrences.

| Commit | Rôle | `@ts-ignore` ajoutés | `@ts-expect-error` ajoutés | `as any` ajoutés | `as unknown as` ajoutés | Total jetons `any` ajoutés | Justification / traitement |
|---|---|---:|---:|---:|---:|---:|---|
| `c151161` | Authentification serveur, rôles admin | 0 | 0 | 5 | 0 | 5 | Accès session D1 et contexte Hono ; remplacés dans `cfda881` par le typage natif `D1Database`/`D1DatabaseSession` et `getAuthUser<E>` générique. 0 restant dans HEAD. |
| `fc74e8e` | Borne `limit` + routes dates ISO | 0 | 0 | 0 | 0 | 1 (`let session: any`) | Remplacé dans `cfda881` par `D1Database \| D1DatabaseSession` et appels `withSession` typés. 0 restant dans HEAD. |
| `14b6aa2` | Correction des 92 erreurs `tsc` | 0 | 0 | 7 | 0 | 20 | `ContentfulStatusCode` pour le statut HTTP fusion, `first<T>()` pour les compteurs D1 (stats, migration), `JustificationInput`, `PreservationSnapshot`, `PreservationCountsRow`, `Record<string, number>`/`unknown` pour le diagnostic, `catch` inconnu + `getErrorMessage`, `ExistingJustificationRow`. 0 restant dans HEAD. |
| **Total** | | **0** | **0** | **12** | **0** | **26** | **Après `cfda881`, diff net `main...HEAD` sur `src/` et `tests/` : 0 ligne ajoutée contenant `any`, 0 `@ts-ignore`, 0 `@ts-expect-error`, 0 `as unknown as`.** |

Contrôle des assertions non-null (`!`) : aucune occurrence ajoutée détectée sur les lignes ajoutées des commits audités (`src/` et `tests/`). Les `any` historiques préexistants dans du code non modifié (par exemple `production.ts`, `history.ts`, `comments.ts`) ne proviennent pas de ces commits ; ils restent une dette de typage distincte (ticket P1-TYPES-02).

### V2 — CSP exacte livrée

Directive exacte dans `public/_headers` (identique à `CSP_POLICY` dans `src/middleware/security.ts`, jointe par `; `) :

```text
default-src 'self'; base-uri 'self'; object-src 'none'; frame-ancestors 'none'; form-action 'self'; script-src 'self' 'unsafe-inline' 'unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; connect-src 'self' https://api.duckduckgo.com; media-src 'self' blob:; worker-src 'self' blob:
```

- `'unsafe-inline'` : **présent** dans `script-src` et `style-src`.
- `'unsafe-eval'` : **présent** dans `script-src`.
- Aucun hôte CDN n'est autorisé dans `script-src`, `style-src`, `font-src` ou `default-src` ; seule `connect-src` autorise l'API externe `https://api.duckduckgo.com` utilisée par `cosmetic-ai-chat.js`.

Raisons de `'unsafe-inline'` (non supprimé dans cette mission, risque de régression élevé) :
- 3 blocs `<script>` inline dans le template `src/index.tsx` (lignes 949, 1449, 5650) ;
- 6 attributs de gestionnaires inline (`onclick`, `onchange`, `oninput`, `onkeydown`, `onsubmit`, etc.) dans le template ;
- 26 attributs `onclick` générés dans des chaînes HTML par `public/static/app.js` (et d'autres handlers dans des modules frontend legacy) ;
- estimé à **3 à 5 jours-homme** (externalisation des scripts inline avec nonce/hash, remplacement des handlers par `addEventListener`/délégation, campagne de non-régression navigateur), hors périmètre de cette finition.

`'unsafe-eval'` reste nécessaire à cause de **5 appels `eval()` toujours présents** dans `public/static/app.js` (lignes 16435, 16452, 16469, 16486, 16503) :
- `eval(\`window.dashboard.generateAISuggestion(${params})\`)` ;
- `eval(\`window.dashboard.showSuggestionModal(${params})\`)` ;
- `eval(\`window.dashboard.openChatDiagnostic(${params})\`)` ;
- `eval(\`window.dashboard.saveRow(${params})\`)` ;
- `eval(\`window.dashboard.editRow(${params})\`)`.

Ticket P1-EVAL-01 ouvert (voir section 12) : remplacer ces `eval()` par des listeners avec paramètres typés/depuis `data-*`, puis retirer `'unsafe-eval'`. Non corrigé ici conformément au périmètre.

### V3 — Formulation exacte du rate limiting

« Le rate limiting est par isolate Cloudflare Workers ; la limite effective globale est N × 300 req/60 s où N est le nombre d'isolates actifs. Ce n'est pas une garantie globale ; un rate limit distribué nécessiterait KV ou Durable Object. »

Cette phrase est intégrée à la section B5 ; pour une protection distribuée, utiliser Cloudflare Rate Limiting/WAF ou un stockage partagé.

### V4 — Preuve d'extraction et d'applicabilité du patch

- Commande exécutée via Git Bash, sans écriture dans le dossier `webapp` d'origine : le patch est créé à côté (`docs/patches/patch-v10.3.9.patch`), pas dans le dossier d'origine.
- Patch : 2 573 octets, un seul fichier `public/static/app.js`, 3 hunks, 17 lignes ajoutées / 6 supprimées, 5 occurrences `v10.3.9` (recalcul des jauges TRS/TRG, déblocage de `_isInitializing`, mise à jour des jauges).
- `git apply --check docs/patches/patch-v10.3.9.patch` dans `webapp-remediation-2026-12` : exit 0. Le patch n'a **pas** été appliqué ; l'arbre du nouveau clone reste propre et le dossier d'origine conserve ses 32 entrées modifiées non commitées.
- La commande d'extraction de la section 7 est donc validée telle quelle (environnement Git Bash). Sous PowerShell, utiliser un script `.sh` ou `git -C "<chemin>" diff -- public/static/app.js | Set-Content -Encoding utf8 ..\patch-v10.3.9.patch`.

## 12. Tickets P1 ouverts

| Ticket | Priorité | Sujet | Fichiers / preuve | Effort estimé | Critère d'acceptation |
|---|---|---|---|---|---|
| P1-EVAL-01 | P1 | **Remplacer les 5 `eval()` par des listeners** dans `app.js` | `public/static/app.js` lignes 16435-16503 ; `'unsafe-eval'` dans `src/middleware/security.ts` et `public/_headers` | 0,5 à 1 jour | Plus aucun `eval(`/`new Function` dans `app.js` ; paramètres via `data-*` ou closures ; `'unsafe-eval'` retiré de la CSP ; tests de non-régression des boutons IA/détail/chat/save/edit |
| P1-CSP-02 | P1 | Retirer `'unsafe-inline'` de la CSP | 3 scripts inline du template (L949, L1449, L5650), 6 handlers inline template, 26 `onclick` générés dans `app.js` + modules legacy | 3 à 5 jours | Scripts inline externalisés avec nonce/hash, handlers migrés vers `addEventListener`, `'unsafe-inline'` retiré de `script-src` (et à terme `style-src`), campagne E2E navigateur |
| P1-TYPES-02 | P1 | Réduire la dette `any`/types historiques préexistants | `src/routes/production.ts`, `src/routes/history.ts`, `src/routes/comments.ts`, `src/index.tsx` (hors ajouts de la remédiation, déjà nettoyés) | 2 à 4 jours | Remplacer progressivement les `any` historiques par des interfaces D1 ; aucun nouveau `@ts-ignore`/`as any` ; `tsc --noEmit` 0 erreur |
| P1-REFACTOR-03 | P1 | Découper `src/index.tsx` (6 996 lignes, 87 routes) et les monolithes frontend | `src/index.tsx`, `public/static/app.js` (19 678 lignes), `public/static/app/core/dashboard.js` | Mission dédiée (plusieurs jours) | Template, routes et logique séparés ; aucune régression fonctionnelle ; tests de caractérisation |
| P1-DEADCODE-04 | P1 | Décider et exécuter la suppression du code mort | `docs/security/FRONTEND_DEAD_CODE_INVENTORY.md` : 50 fichiers non référencés (2 094,3 Ko), dont 23 jamais mentionnés (1 154,7 Ko) ; `src/routes/comments.ts` non monté | 1 à 2 jours après décision | Validation humaine fichier par fichier ; aucun fichier supprimé sans revue des références ; build et tests verts |
| P1-COVERAGE-05 | P1 | Rendre la couverture mesurable et réactiver un gate | `npm run test:coverage` : exit 1, 0 % mesuré, erreurs Babel sur fichiers legacy non testés ; seuils 80 % dans `jest.config.cjs` | 5 à 10 jours | Corriger l'analyse Babel des fichiers collectés, ajouter tests backend/frontend, seuils atteints et étape CI bloquante |
| P1-D2-06 | P1 | Synchroniser les commentaires D3 (`comments_store`) vers D2 | `src/routes/history.ts`, handler planifié `src/index.tsx` : D1 n'a plus `operator_comment` après migration 0029, D2 conserve l'ancienne colonne | 1 à 2 jours | Décision de modèle D2 et alimentation des commentaires depuis `comments_store` ou retrait documenté de la colonne D2 |
| P1-LEGACY-07 | P1 | Statuer sur les routes D1 legacy désactivées par défaut | `ENABLE_LEGACY_D1_ROUTES` (410 par défaut) : `/api/migration/*`, `/api/init/comments-table`, `/api/emergency/recover-data`, `/api/db-init`, `/api/db-migrate` | 0,5 à 1 jour | Confirmation que la migration D3 est achevée en production puis suppression ou maintien documenté du flag |
| P1-MIGR-08 | P1 | Renuméroter / nettoyer les migrations en double | `migrations/0012_*` (×2), `migrations/0020_*` (×2), `0002*.disabled`, `0003*.disabled` | 0,5 à 1 jour | État réel des migrations D1 vérifié ; plan de renumérotation validé ; aucune migration déjà appliquée renommée |
| P1-LOGS-09 | P1 | Réduire la journalisation verbeuse et les données sensibles dans les logs | `console.*` encore nombreux dans `index.tsx`, `production.ts`, `history.ts`, `app.js` | 1 à 2 jours | Politique de logs (niveaux, redaction) ; pas de commentaires opérateurs/bindings sensibles en clair |
| P1-VERSION-10 | P1 | Unifier la version applicative | `package.json` 9.2.1, `APP_VERSION` 10.3.3 dans `src/index.tsx`, README v10.3.x | 0,5 jour | Une seule source de version (package.json/build) reprise par le frontend et le README |
| P1-VALIDATION-11 | P1 | **Ajouter une validation runtime (Zod + `zValidator`) pour `JustificationInput`** | `src/index.tsx` (POST `/api/downtime-justifications`, ~L4747-4753 : `Array.isArray` puis annotation `JustificationInput[]` sans validation de forme) ; `src/routes/justification.ts` (~L71-77 même schéma) ; audit initial : validation hétérogène (`zValidator` sur quelques routes, rien sur `commentsStoreRoutes`, `palettisation`, `improvements`, `reset-cell`) | 2 à 3 jours | Schéma Zod + `zValidator` sur toutes les routes concernées ; rejet 400 sur payload malformé (justifications non tableau, champs manquants, types invalides, `impactTRS`/`impactTRG` non booléens) avec tests de rejet ; aucune régression des 190 tests existants |

**P1-VALIDATION-11 — description et impact :** le type TypeScript `JustificationInput` (`src/types/justification.ts`) n'est pas doublé d'un schéma Zod (ou équivalent) validé à l'exécution sur les routes qui reçoivent des justifications : `POST /api/downtime-justifications` dans `src/index.tsx` et `POST /` dans `src/routes/justification.ts` vérifient seulement `Array.isArray(data.justifications)` puis annotent le tableau en `JustificationInput[]`. Une requête malformée (élément non objet, types incorrects, champs inattendus) peut donc passer le typage TypeScript — qui disparaît à l'exécution — et casser la logique de fusion/insertion ou produire des données invalides ; cela rejoint le constat initial d'une validation hétérogène (`zValidator` sur quelques routes, rien sur `commentsStoreRoutes`, `palettisation`, `improvements`, `reset-cell`). Correctif attendu : schéma Zod + `zValidator` sur les routes concernées et test de rejet sur payload malformé ; effort estimé : 2 à 3 jours. Non corrigé dans cette mission.

### Points de vigilance résiduels

- **Point de vigilance — assertion `ContentfulStatusCode`** — localisation : `src/index.tsx:231` (`const fusionStatus = fusionResponse.status as ContentfulStatusCode`), type importé ligne 2 depuis `hono/utils/http-status` ; origine : `as any` introduit par `14b6aa2`, remplacé par cette assertion dans `cfda881` (remplacement n° 8 du tableau V1). Risque : un code HTTP dynamique passé par assertion peut masquer un code invalide ou non porteur de contenu (ex. 204/304, valeur hors plage) et faire échouer `c.json` ou propager un statut incorrect. Correctif attendu : typer le code retourné (union littérale des statuts JSON réellement produits par la route fusion) ou valider à l'exécution avant l'assertion (garde sur les statuts contentful avec repli 502) ; priorité faible, à traiter avec `P1-TYPES-02`. Non corrigé dans cette mission.

## 13. Actions humaines restantes

| Action | Référence | Commande / geste |
|---|---|---|
| Rotation des secrets exposés (core dump d'abord, puis `CRON_SECRET`, `SESSION_SECRET`, mot de passe partagé) | `docs/security/SECRET_ROTATION_PLAYBOOK.md` | `npx wrangler pages secret put CRON_SECRET --project-name h-med` ; `npx wrangler pages secret put SESSION_SECRET --project-name h-med` ; révocation jeton API Cloudflare et clés privées ; aucun secret n'attend la purge git |
| Décision identité cible (Option A Cloudflare Access recommandée vs Option B IdP interne OIDC/SAML) | `docs/security/AUTH_DECISION.md` | Réunion d'arbitrage ; `/api/auth/login` reste 501 tant que la décision et le branchement ne sont pas faits |
| Purge d'historique git | `scripts/purge-history.sh` (testé `bash -n` exit 0, mode 100755) | Procédure en 4 étapes ci-dessous ; non exécutée |
| Revue et réapplication éventuelle du patch v10.3.9 | `docs/patches/patch-v10.3.9.patch` extrait et vérifié applicable | `git apply --check docs/patches/patch-v10.3.9.patch` puis `git apply docs/patches/patch-v10.3.9.patch` après revue ; non appliqué dans cette mission |
| Validation de l'état réel des migrations D1 et déploiement | `REMEDIATION_REPORT.md` section 9 | `npm ci`, `npx tsc --noEmit`, `npm test`, `npx vite build`, `npx wrangler pages deploy dist --project-name h-med` après configuration des secrets/variables |

Procédure de purge d'historique en 4 étapes (à exécuter par un humain, non exécutée) :

1. **Sauvegarde** : se placer dans le clone de travail propre ; le script crée un bundle complet `../webapp-backup-before-filter-repo-<horodatage>.bundle` avant toute modification. Vérifier avec `git bundle verify <bundle>` et conserver ce bundle (il contient encore les secrets) dans un emplacement sécurisé.
2. **Exécution** : `bash scripts/purge-history.sh` (nécessite `git-filter-repo` ; confirmation interactive `PURGE-HISTORY`). Le script réécrit localement l'historique et retire `origin` ; aucun push n'est fait.
3. **Vérification** : `git log --all -- core` doit être vide, ainsi que `git log --all -- backups coverage '*.har' 'logs-*.txt'` ; vérifier que les fichiers de travail et les tests (`npm test`, `npx tsc --noEmit`) sont intacts ; vérifier que les anciens hashes ont changé.
4. **Force-push coordonné** : prévenir l'équipe, ajouter le remote `git remote add origin <URL_DU_DEPOT>`, puis `git push --force-with-lease origin main` et `git push --force-with-lease origin fix/security-remediation-2026-12` ; tous les postes doivent re-cloner le dépôt. Supprimer le bundle de sauvegarde une fois la migration validée.

## 14. État de la branche

- **Branche :** `fix/security-remediation-2026-12` ; **HEAD final :** commit qui ajoute cette dernière mise à jour du rapport (parent `3bbf8bf`) ; **28 commits** depuis `main` (`b7faa64`, inchangée) ; `origin/main` inchangée ; aucun push. Arbre de travail propre ; dossier d'origine inchangé (`main`, `b7faa64`, 32 entrées modifiées non commitées).
- **Tests et types :** `npx tsc --noEmit` : 0 erreur ; `npm test -- --runInBand` : 15 suites, 190 tests passés (exit 0) ; `npm run test:unit` : 14 suites, 182 tests passés ; `npm run test:coverage` : exit 1 attendu (0 % mesuré, seuils 80 % non atteints — voir section 16 et `docs/quality/COVERAGE_PLAN.md`).
- **Build :** `npx vite build` : exit 0, `dist/_worker.js` 417,16 Ko (407 Ko), assets vendorisés et `_headers` présents dans `dist/`.
- **Voir aussi :** section 18 « Clôture de la mission » et section 19 « Runbook de fusion et de déploiement ».

## 15. V1 — Détail des remplacements de types

Source : commit `cfda881` (`refactor(types): replace added any casts with typed D1 and domain models`). Les lignes indiquées sont celles de `HEAD` (identiques dans `cfda881` pour ces lignes). Les 26 premiers jetons correspondent aux 26 `any` introduits par les commits de remédiation (`c151161`, `fc74e8e`, `14b6aa2`). `cfda881` a aussi retiré 2 `as any` préexistants dans le même bloc de `production.ts` (lignes 27–28 du tableau complémentaire), non comptés dans les 26.

| # | Fichier : ligne | Ancien `any` | Nouveau type / mécanisme | Justification (une phrase) |
|---:|---|---|---|---|
| 1 | `src/diagnostic.tsx:14` | `tables: Record<string, any>` | `Record<string, number>` | Les tables de diagnostic ne stockent que des compteurs numériques (`COUNT(*)`), le type large `any` masquait cette contrainte. |
| 2 | `src/diagnostic.tsx:15` | `stats: Record<string, any>` | `Record<string, unknown>` | Les statistiques sont hétérogènes (dates, nombres, tableaux) et seulement sérialisées ; `unknown` empêche toute lecture implicite non vérifiée. |
| 3 | `src/index.tsx:108` | `(DB as any).withSession` (test `typeof`) | `D1Database.withSession` natif (union `D1DatabaseSession \| D1Database \| undefined`) | `@cloudflare/workers-types` déclare déjà `withSession` et `D1DatabaseSession` ; le cast masquait ce typage officiel. |
| 4 | `src/index.tsx:109` | `(DB as any).withSession(bookmark)` | `DB.withSession(bookmark)` retournant `D1DatabaseSession` | L’appel retourne une session D1 typée ; l’union avec `D1Database` couvre le repli sans `withSession`. |
| 5 | `src/index.tsx:121` | `(session as any).getBookmark` dans `typeof` | `'getBookmark' in session && typeof session.getBookmark === 'function'` (narrowing d’union) | Le test de présence discrimine `D1DatabaseSession` de `D1Database` sans cast ni accès propriété non typé. |
| 6 | `src/index.tsx:122` | `(session as any).getBookmark()` | `session.getBookmark()` typé `D1SessionBookmark \| null`, avec garde `if (returnedBookmark)` | La méthode retourne un bookmark ou `null` ; la garde évite d’écrire `null` dans l’en-tête HTTP. |
| 7 | `src/index.tsx:179` | `getAuthUser(c as any)` | `getAuthUser<E extends { Bindings: AuthBindings; Variables?: AuthVariables }>(c: Context<E>)` | Le contexte Hono de l’application étend `AuthBindings` et `AuthVariables` ; rendre la fonction générique supprime le cast. |
| 8 | `src/index.tsx:231` | `fusionResponse.status as any` | `ContentfulStatusCode` (`hono/utils/http-status`) | `c.json` n’accepte que les statuts HTTP porteurs de contenu ; la route fusion retourne toujours du JSON. |
| 9 | `src/index.tsx:362` | `} catch (e: any) {` (ensurePalettisationTables) | `catch (e)` inconnu, `e` journalisé tel quel | La variable de catch est `unknown` par défaut en mode strict ; aucun accès `.message` n’est fait ici. |
| 10 | `src/index.tsx:3837` | `} catch (e: any) {` (ALTER rework_quantity) | `catch (e)` inconnu + `getErrorMessage(e)` | Le message est extrait par un helper sûr sur `unknown`, sans présumer la forme de l’erreur. |
| 11 | `src/index.tsx:3870` | `} catch (e: any) {` (table downtime_column_state) | `catch (e)` inconnu + `getErrorMessage(e)` | Même traitement : le détail provient de `getErrorMessage` sans `any` implicite. |
| 12 | `src/index.tsx:3879` | `} catch (e: any) {` (index production) | `catch (e)` inconnu + `getErrorMessage(e)` | Même traitement pour la création des index. |
| 13 | `src/index.tsx:4076` | `} catch (e: any) {` (doublon db-migrate commenté) | `catch (e)` inconnu + `getErrorMessage(e)` | Le second handler est dans un bloc commenté (doublon mort C2) ; le nettoyage garde le commentaire cohérent avec le code actif. |
| 14 | `src/index.tsx:4769` | `justifications.map((j: any) =>` | `j: JustificationInput` (tableau typé `JustificationInput[]`) | Les éléments de `data.justifications` sont typés par le modèle d’entrée partagé, supprimant l’annotation `any` au callback. |
| 15 | `src/index.tsx:4803` | `justifications.every((j: any) =>` | `j: JustificationInput` | Même tableau typé ; `impactTRS` est déclaré `boolean \| number`. |
| 16 | `src/index.tsx:4805` | `justifications.some((j: any) =>` | `j: JustificationInput` | Même tableau typé ; `impactTRG` est déclaré `boolean \| number`. |
| 17 | `src/index.tsx:6303` | `const snapshot: any = {` | `PreservationSnapshot` (tableaux `Record<string, unknown>[]`) | Le snapshot ne contient que des champs connus et des lignes D1 génériques sérialisées en JSON. |
| 18 | `src/index.tsx:6382` | `env.DB.prepare(countQuery).first() as any` | `.first<PreservationCountsRow>()` | Les alias SQL (`unique_days`, `total_lines`, `oldest_date`, `newest_date`, `total_production`) sont décrits par une interface et les accès deviennent optionnels/sûrs. |
| 19 | `src/index.tsx:6385` | `env.DB.prepare(justCountQuery).first() as any` | `.first<{ total: number }>()` | La requête `SELECT COUNT(*) as total` retourne un unique compteur numérique. |
| 20 | `src/routes/aic.ts:52` | `} catch (tableError: any) {` | `catch (tableError)` inconnu + `getErrorMessage(tableError)` | Le message d’erreur est extrait par helper sur `unknown`, sans accès direct non typé. |
| 21 | `src/routes/justification.ts:93` | `justifications.forEach((j: any) =>` | `j: JustificationInput` (et `Map<string, JustificationInput>`) | Les nouvelles justifications suivent le même modèle d’entrée ; la Map est typée explicitement. |
| 22 | `src/routes/migrationRoutes.ts:123` | `` `).first() as any `` | `.first<{ count: number }>()` | `SELECT COUNT(*) as count` sur l’ancienne table retourne un compteur numérique. |
| 23 | `src/routes/migrationRoutes.ts:131` | `` `).first() as any `` | `.first<{ count: number }>()` | `SELECT COUNT(*) as count` sur `comments_store` retourne un compteur numérique. |
| 24 | `src/routes/migrationRoutes.ts:167` | `` `).first() as any `` | `.first<{ count: number }>()` | Comptage des commentaires de l’ancienne table dans `/old-table`. |
| 25 | `src/routes/migrationRoutes.ts:174` | `` `).first() as any `` | `.first<{ count: number }>()` | Comptage des commentaires de `comments_store` dans `/old-table`. |
| 26 | `src/routes/production.ts:782` | `let session: any = c.env.DB` | `let session: D1Database \| D1DatabaseSession = c.env.DB` | La session vaut soit le binding DB, soit une session D1 issue de `withSession` ; les deux exposent `prepare`/`batch`. |

**Nettoyages complémentaires dans le même commit (hors décompte des 26 jetons introduits) :**

| # | Fichier : ligne | Ancien `any` | Nouveau type / mécanisme | Justification |
|---:|---|---|---|---|
| 27 | `src/routes/production.ts:789` | `(c.env.DB as any).withSession` | `c.env.DB.withSession` | `D1Database.withSession` est typé nativement ; le cast préexistant devenait inutile. |
| 28 | `src/routes/production.ts:790` | `(c.env.DB as any).withSession(bookmark)` | `c.env.DB.withSession(bookmark)` | Retour `D1DatabaseSession` assignable à l’union typée de `session`. |

**Contrôle de cohérence des nouveaux types :** aucun remplacement n’est un `any` déguisé (`Record<string, unknown>` n’autorise aucune opération sans narrowing ; `unknown` dans les catch impose `getErrorMessage`) et aucun n’a forcé de cast ailleurs (`npx tsc --noEmit` : 0 erreur ; 190 tests passent). Deux points de vigilance sont signalés sans correction : (a) `fusionResponse.status as ContentfulStatusCode` reste une assertion de type sur le statut d’une réponse interne — sûre pour la route JSON actuelle, à revoir si la route amont pouvait un jour retourner 204/304 ; (b) `const justifications: JustificationInput[] = data.justifications` est une annotation de type, pas une validation runtime (la route vérifie seulement `Array.isArray`) — une validation Zod serait souhaitable dans le cadre de P1-TYPES-02, sans que cela rende le typage fragile aujourd’hui.

## 16. Couverture Jest — état réel

- **`coverageThreshold` (inchangé, toujours à 80 %) :** dans `jest.config.cjs`, `global: { branches: 80, functions: 80, lines: 80, statements: 80 }`.
- **Scripts (`package.json`) :** `"test": "jest"` — **aucun `--coverage`** ; `"test:unit": "jest tests/unit"` — aucun `--coverage` ; `"test:coverage": "jest --coverage"` — collecte explicite.
- **Configuration Jest :** aucune clé `collectCoverage` n’est définie dans `jest.config.cjs` ; la valeur par défaut de Jest est `false`. La collecte n’a lieu qu’avec `--coverage` (ou `collectCoverage: true`).
- **Pourquoi `npm test` passe :** la couverture n’est pas collectée par `npm test`, donc Jest n’évalue pas `coverageThreshold` ; les 15 suites / 190 tests passent (exit 0). Le seuil n’est pas « atteint », il n’est simplement pas appliqué dans ce mode.
- **Pourquoi `npm run test:coverage` échoue :** avec `--coverage`, Jest collecte et applique les seuils ; le 2026-12-22 il rapporte `All files | 0 | 0 | 0 | 0`, `Test Suites: 15 passed`, `Tests: 190 passed`, puis exit 1 avec les quatre messages `Jest: "global" coverage threshold for statements/branches/lines/functions (80%) not met: 0%`. `collectCoverageFrom` ne cible que `public/static/**/*.js` (hors `app.js`/`.min.js`) et n’instrumente pas `src/**` ; des fichiers legacy font par ailleurs échouer l’analyse Babel.
- **Décision recommandée (sans modification de `jest.config.cjs` dans cette mission) :** conserver le seuil à 80 % comme cible de qualité, ne pas le retirer, mais documenter qu’il n’est appliqué aujourd’hui que par `npm run test:coverage`, qui échoue et n’est pas dans le gate CI. Le plan `docs/quality/COVERAGE_PLAN.md` (C2) prévoit l’instrumentation de `src/**` puis des seuils progressifs 10 % → 25 % → 50 % → 80 % avant de réactiver un gate bloquant. Aucune modification de configuration n’a été faite ici.

## 17. Priorisation des tickets P1

Ordre recommandé (ce qui bloque la mise en production ou réduit immédiatement la surface d’attaque d’abord, puis la dette de sécurité/qualité, enfin les chantiers de refactor lourds) :

| Rang | Ticket(s) | Justification en une phrase |
|---:|---|---|
| 1 | `P1-EVAL-01` + `P1-CSP-02` | À traiter ensemble (3–5 jours) : remplacer les 5 `eval()` de `app.js` permet de retirer `'unsafe-eval'`, et la migration des handlers inline accompagnant la suppression de `'unsafe-inline'` réduit directement la surface XSS. |
| 2 | `P1-TYPES-02` | La dette `any` historique résiduelle n’est pas un blocage de production mais fragilise les routes critiques et gagne à être résorbée avant d’écrire davantage de tests. |
| 2 (suite) | `P1-VALIDATION-11` | Validation runtime absente sur `JustificationInput` : à traiter juste après ou avec `P1-TYPES-02` pour que les types ne donnent pas une fausse assurance sur les entrées client. |
| 3 | `P1-MIGR-08` | Vérifier l’état réel des migrations 0028/0029 sur la D1 de production et les doublons 0012/0020 conditionne un déploiement sûr et doit être tranché avant toute mise en production. |
| 4 | `P1-COVERAGE-05` | Chantier long (5–10 jours, plan `docs/quality/COVERAGE_PLAN.md` livré) qui sécurise durablement les précédents mais ne doit pas retarder les correctifs de sécurité immédiats. |
| 5 | `P1-DEADCODE-04` | Décision produit sur 50 fichiers non référencés (2 094 Ko) : bénéfice de maintenabilité réel mais sans urgence de sécurité, à arbitrer avec l’équipe. |
| 6 | `P1-REFACTOR-03` | Refactor de `index.tsx` (6 996 lignes) et des monolithes frontend, plusieurs semaines : structurant mais risqué à mener avant stabilisation des tests et des tickets précédents. |
| 7 | `P1-D2-06` | La synchronisation des commentaires D3 vers D2 est un écart fonctionnel historique à définir avec l’équipe, sans impact sur la sécurité immédiate. |
| 7 (suite) | `P1-LEGACY-07` | Les routes D1 legacy sont déjà neutralisées par défaut derrière `ENABLE_LEGACY_D1_ROUTES` et protégées admin : leur sort final peut être décidé après validation de la migration D3. |
| 7 (suite) | `P1-LOGS-09` | La réduction des logs verbeux et la redaction des données sont importantes pour la conformité mais n’empêchent pas le fonctionnement actuel. |
| 7 (suite) | `P1-VERSION-10` | La dérive de version est cosmétique et peu risquée ; elle peut être traitée lors d’une passe de release avec l’équipe. |

Justification de l’ordre : les tickets 1–3 bloquent ou conditionnent la mise en production et la sécurité immédiate ; les tickets 4–5 améliorent la sécurité et la maintenabilité à moyen terme ; les tickets 6–7 relèvent de la dette de qualité et de l’architecture, à planifier selon la capacité de l’équipe. Aucun ticket n’est fermé ni supprimé dans cette mission.

## 18. Clôture de la mission

- **Branche :** `fix/security-remediation-2026-12` ; **HEAD final :** commit qui ajoute cette dernière mise à jour (parent `3bbf8bf`) ; **28 commits** depuis `main` (`b7faa64`, inchangée) : 26 commits de remédiation jusqu'à `dd9dd0a`, puis `3bbf8bf` (runbook de fusion/déploiement) et le commit de cette mise à jour ; `origin/main` inchangée ; aucun push. Arbre de travail propre ; dossier d'origine inchangé (`main`, `b7faa64`, 32 entrées modifiées non commitées).
- **Tests :** `npx tsc --noEmit` : 0 erreur ; `npm test -- --runInBand` : 15 suites, 190 tests passés, exit 0 ; `npm run test:unit -- --runInBand` : 14 suites, 182 tests passés ; `npm run test:coverage` : exit 1 attendu (0 %, seuils 80 % non atteints — ticket P1-COVERAGE-05, plan `docs/quality/COVERAGE_PLAN.md`).
- **Build :** `npx vite build` : exit 0, `dist/_worker.js` 417,16 Ko (407 Ko), assets vendorisés et `_headers` présents.
- **Documents produits / mis à jour :** `REMEDIATION_REPORT.md` ; `docs/operations/MERGE_AND_DEPLOY_RUNBOOK.md` ; `docs/quality/COVERAGE_PLAN.md` ; `docs/security/SECRET_ROTATION_PLAYBOOK.md` ; `docs/security/AUTH_DECISION.md` ; `docs/security/FRONTEND_DEAD_CODE_INVENTORY.md` ; `docs/patches/patch-v10.3.9.patch` ; `scripts/purge-history.sh` (en-tête et `bash -n` validé) ; `public/static/vendor/README.md` ; code et tests de sécurité des lots A/B/C déjà commités précédemment.
- **Actions humaines restantes, dans l'ordre du runbook `docs/operations/MERGE_AND_DEPLOY_RUNBOOK.md` (aucune exécutée) :**
  1. **Prérequis (étape 1)** : rotation des secrets selon `docs/security/SECRET_ROTATION_PLAYBOOK.md` (core dump → `CRON_SECRET` → `SESSION_SECRET` → mot de passe partagé, sans attendre la purge git) ; décision d'identité et configuration appliquée selon `docs/security/AUTH_DECISION.md` (Cloudflare Access ou IdP interne) ; revue de code de la branche (26 commits, focus `cfda881`) ; vérification des migrations D1/D2.
  2. **Revue finale (étape 2)** : `git log --oneline main..HEAD`, `git diff --stat main...HEAD`, `npx tsc --noEmit`, `npm test -- --runInBand`, `npx vite build`.
  3. **Fusion (étape 3)** : merge commit `--no-ff` recommandé pour préserver les hashes ; vérification post-fusion.
  4. **Patch v10.3.9 (étape 4)** : branche `feat/v10.3.9-trs-gauges`, `git apply docs/patches/patch-v10.3.9.patch`, vérifications (3 hunks, 17 ajouts / 6 suppressions, 5 marqueurs v10.3.9), tests + build, retrait recommandé de l'archive dans un commit séparé après validation.
  5. **Purge d'historique (étape 5, optionnelle et indépendante du déploiement)** : sauvegarde bundle → `bash scripts/purge-history.sh` → vérification `git log --all -- core` vide → force-push coordonné ; non exécutée.
  6. **Déploiement (étape 6)** : vérifier `wrangler.jsonc` (`h-med`), `npx wrangler pages deploy dist --project-name h-med`, contrôles `/api/health`, en-têtes de sécurité, `/api/auth/login` 501 (ou redirection Access), routes destructives/debug 401/403 sans session ; rollback via déploiement Cloudflare Pages précédent.
  7. **Post-déploiement (étape 7)** : surveillance des logs 24 h, vérification que les routes debug sont admin-only et que les erreurs ne fuient plus de `error.message`.

## 19. Runbook de fusion et de déploiement

Le runbook opérationnel complet est [docs/operations/MERGE_AND_DEPLOY_RUNBOOK.md](docs/operations/MERGE_AND_DEPLOY_RUNBOOK.md) (créé par le commit `3bbf8bf`). Il couvre les 7 étapes séquentielles — prérequis avant fusion, revue finale de la branche, fusion (merge commit `--no-ff` recommandé), application du patch v10.3.9 sur `feat/v10.3.9-trs-gauges`, purge d'historique optionnelle et indépendante, déploiement Cloudflare Pages `h-med` avec contrôles de sécurité et rollback, puis surveillance post-déploiement 24 h — avec pour chaque étape prérequis, commandes exactes, vérification et rollback. Aucune commande du runbook n'a été exécutée dans cette mission.
