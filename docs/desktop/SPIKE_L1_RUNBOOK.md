# Runbook Spike L1 — Electron + Hono loopback + better-sqlite3 (H-MED Desktop)

**Objet** : rendre le spike L1 exécutable dès que les dépendances Electron sont installées, sur VM Windows non développeuse, sans réseau au runtime. **État actuel** : Electron/electron-builder/@electron/rebuild ne sont pas installés dans l'environnement de rédaction (seul le code et les tests Jest sans Electron ont tourné). Ce runbook est la procédure à exécuter dans une session ultérieure.

## 1. Prérequis et dépendances exactes

- Windows 10/11 x64 (VM propre pour la recette finale ; poste de dev pour le premier lancement), Node.js 22.x (v22.21.0 constaté), npm 10.x.
- `better-sqlite3` **en dépendance principale** (`dependencies`, pas `optionalDependencies`) ; version déjà installée/testée : 11.10.0.
- Dev dependencies : `electron` (version pinnée dans `package-lock.json`), `electron-builder`, `@electron/rebuild`, `@playwright/test` (déjà présent), `esbuild` (déjà présent), `@hono/node-server` (déjà présent comme dépendance transitive/dev).
- Commande d'installation : `npm install` (ou `npm ci` après validation du lock). Vérifier : `npx electron --version`, `node -e "console.log(require('better-sqlite3')(':memory:').prepare('select 1 as x').get())"`.
- **Rebuild natif** : `npx electron-rebuild -f -w better-sqlite3` (ou `npx electron-builder install-app-deps`) avant de lancer Electron ; vérifier que `better_sqlite3.node` se charge dans le processus Electron.
- **Ne pas embarquer** : secrets Cloudflare, hash admin, clé de signature, certificat, ou le dossier `node_modules` de développement dans l'installeur.

## 2. Scripts npm

| Script | Commande | Rôle |
|---|---|---|
| `desktop:build` | `node scripts/build-desktop.cjs` | Bundle esbuild `desktop/engine/hono-entry.ts` → `desktop-build/hono-app.cjs` (exclut electron/better-sqlite3) |
| `desktop:check` | `node scripts/desktop-check.cjs` | Vérifie fichiers requis, CSP sans unsafe-eval/DuckDuckGo, `app.js` sans eval, versions |
| `desktop:start` | `electron desktop/main.cjs` | Lance Electron (après `desktop:build` et rebuild natif) |
| `desktop:test:e2e` | `playwright test tests/e2e/desktop.spec.ts` | Scénarios S1–S9 Electron (nécessite Electron installé et `HMED_E2E_DESKTOP=1`) |
| `desktop:bench` | `node scripts/bench-local-engine.cjs --full` | Benchmark complet (GET 30 req/s 30 min, POST 30 req/s 30 min, rafale 50 req/s 2 min) pour le jeu `--rows` ; lancer 10k, 100k et 500k séparément |
| `desktop:soak` | `node scripts/soak-local-engine.cjs --hours 8` | Soak 8 h avec backup/export/2e instance |

## 3. Préparation du poste de spike

1. Cloner le dépôt, `git checkout bd820d5` puis appliquer les corrections de cette session (commit courant). `npm install`.
2. `npm run desktop:build` puis `npm run desktop:check` → doit afficher `desktop-check: OK`.
3. `npx electron-rebuild -f -w better-sqlite3` puis vérifier le chargement natif : `node -e "require('better-sqlite3')"`.
4. Définir un répertoire de données isolé pour le spike : `$env:HMED_DATA_DIR="$env:TEMP\hmed-spike-data"` et un répertoire de config : `$env:HMED_CONFIG_DIR="$env:TEMP\hmed-spike-config"` (en production : `%LOCALAPPDATA%\H-MED\data` et `%LOCALAPPDATA%\H-MED\config.json`).
5. Lancer `npm run desktop:start` ; au premier lancement, l'assistant de création du compte admin local doit s'afficher (mot de passe ≥12 caractères, confirmation) ; créer le compte, se connecter, saisir une production, fermer, relancer : session et données doivent être intactes.
6. Vérifier les logs : aucun jeton, cookie, mot de passe ou clé ; uniquement des codes d'erreur génériques.

## 4. Scénarios S1–S9 (Playwright `_electron.launch`)

Fichier : `tests/e2e/desktop.spec.ts` (exécuté par `desktop:test:e2e`, ignoré si `HMED_E2E_DESKTOP != 1` ou Electron absent). Chaque test doit être vert sur VM Windows non développeuse, sans réseau, avant G1.

| Test | Scénario | Attendu / critère |
|---|---|---|
| **S1** | Lancer une 1re instance Electron, puis une 2e avec le même `userData`/verrou | Le 2e processus sort immédiatement (code non nul) avant d'ouvrir port/SQLite ; 1 seule fenêtre ; la 1re reprend le focus ; un seul écrivain SQLite |
| **S2** | Depuis un processus externe (Node/PowerShell), appeler sans jeton `GET /`, `/api/health`, `/api/production-fusion/2025-12-01`, `POST /api/production` | **401** partout, aucune donnée retournée, aucune écriture SQLite (compteur avant/après identique) |
| **S3** | Appeler avec un mauvais jeton puis avec le jeton d'un lancement précédent (relancer l'app) | **401** ; jeton par lancement, aucune réutilisation |
| **S4** | Obtenir un cookie `hmed_session` valide (via l'UI/preload ou login de test) puis appeler loopback sans jeton | **401** ; posséder une session ne contourne pas la garde loopback |
| **S5** | Pendant l'exécution : `Get-NetTCPConnection -State Listen -LocalAddress 127.0.0.1` et `netstat -ano \| findstr :<port>` ; lister les sockets du PID Electron/utilityProcess ; après arrêt, relancer les mêmes commandes | Une seule socket d'écoute du moteur sur `127.0.0.1:<port>` ; **aucune** socket du moteur sur `0.0.0.0`/`::` ; zéro socket moteur après arrêt. **Documenter** les sockets Chromium/Electron hors moteur (ex. DevTools en dev, cache réseau, mDNS) : elles ne doivent pas écouter sur l'API locale ; en production, `devTools:false`, navigation externe bloquée |
| **S6** | Requêtes forgées : `Host` différent de `127.0.0.1:<port>`, `Origin` étranger, `Sec-Fetch-Site: cross-site`, `OPTIONS` | **403** pour Host/Origin/Sec-Fetch-Site sur mutations ; aucun en-tête `Access-Control-Allow-Origin` (aucun CORS) |
| **S7** | Dans le renderer : `typeof require`, `typeof process`, `typeof module`, accès à `window.hmedDesktop`, tentative de lecture du jeton via `window`, `document`, DevTools, `localStorage` | `require`/`process`/`module` indisponibles ; preload minimal sans jeton ; le jeton n'apparaît ni dans `window`, ni dans le DOM, ni dans `localStorage`/`sessionStorage`, ni dans les URL/logs ; l'injection est faite par le main via `session.webRequest` |
| **S8** | `GET /static/../config.json`, `/..%2f..%2fpackage.json`, `/static/%2e%2e/...` ; revue logs/URL/fichiers après parcours | Traversée refusée (400/403/404, jamais 200 hors racine) ; aucun jeton/mot de passe/cookie/secret dans les logs, URL, historique, fichiers de config en clair |
| **S9** | **3 cycles** : saisir une production (compteur de lignes + valeur), tuer brutalement le processus moteur/Electron (3 fois), relancer, vérifier `SELECT COUNT(*)`, somme des quantités, absence de double écriture, `PRAGMA integrity_check` | Après chaque cycle : 1 seule ligne par cellule (pas de doublon), compteurs identiques avant/après, `integrity_check = ok`, session/données intactes ; crash récupéré avec message clair/redémarrage supervisé |

**Critère G1** : S1–S9 verts, 26 suites/353 tests Jest verts (dont 17/212 existants), `better-sqlite3` chargé dans Electron, 2e instance refusée, loopback sans jeton 401. **Un seul test rouge = No-Go lot L2.**

## 5. Mesures et benchmarks (`desktop:bench` / `desktop:soak`)

- Jeux : **10 000 / 100 000 / 500 000 lignes** dans `production_data` (dates/équipes réparties, valeurs synthétiques, jamais de données réelles).
- **GET** : 30 req/s pendant 30 min → p95 ≤100 ms, 0 échec. **POST** : 30 req/s → p95 ≤150 ms. **Rafale** : 50 req/s pendant 2 min → GET p95 ≤250 ms, p99 ≤500 ms, 0 réponse 5xx.
- **Event-loop lag** : `perf_hooks.monitorEventLoopDelay({ resolution: 10 })` — main p95 ≤20 ms, max ≤100 ms ; moteur local p95 ≤50 ms.
- **Surtaxe jeton** : A/B boucle directe (sans en-tête) vs boucle via serveur local avec jeton/injection → Δp95 ≤5 ms.
- **Mémoire** : RSS main ≤150 Mo, moteur local ≤300 Mo (`process.memoryUsage().rss`, `app.getAppMetrics()`).
- **A/B proxy main** : comparer un proxy HTTP dans le main vs injection `session.webRequest` directe ; le main ne doit traiter aucun corps métier ; si le proxy main ajoute >5 ms p95 ou lag >20 ms, conserver l'injection directe et documenter.
- **Soak 8 h** : sauvegardes/exports périodiques + demandes de 2e instance → 1 seul écrivain, aucune fuite de connexion, RSS stable, 0 erreur 5xx.

## 6. Recette hors ligne et VM non développeuse

1. Snapshot VM Windows 10 LTSC/11 propre, utilisateur standard, aucun outil de développement, aucun ancien H-MED, Defender actif, AppLocker/WDAC si applicable.
2. Couper la carte réseau (ou passer en mode avion) **avant** installation/lancement.
3. Installer l'installeur signé NSIS x64 par utilisateur ; première exécution : assistant admin → login → saisie production → redémarrage → données/session intactes.
4. Vérifier `signtool verify /pa /v` sur exe/installateur/modules natifs et `Get-AuthenticodeSignature` = `Valid` ; horodatage valide.
5. Tester SmartScreen à D+1, D+7, D+14 après premier build signé pré-série (télécharger via URL HTTPS interne pour conserver Mark-of-the-Web) ; noter le comportement ; ne pas désactiver Defender.
6. Tester la mise à jour signée, le rollback installateur précédent et la restauration de sauvegarde vérifiée.
7. Renseigner le tableau de résultats G1 (S1–S9, benchmarks, soak) et le joindre au compte rendu de gate.

## 7. Commandes exactes utiles (PowerShell)

```powershell
npm install
npm run desktop:build
npm run desktop:check
npx electron-rebuild -f -w better-sqlite3
$env:HMED_E2E_DESKTOP="1"; npm run desktop:test:e2e
node scripts/bench-local-engine.cjs --full --rows 10000 --proxy-ab --out artifacts/bench-10k.json
node scripts/bench-local-engine.cjs --full --rows 100000 --proxy-ab --out artifacts/bench-100k.json
node scripts/bench-local-engine.cjs --full --rows 500000 --proxy-ab --out artifacts/bench-500k.json
npm run desktop:soak -- --hours 8
# Vérification socket du moteur (remplacer <port> et <pid>)
Get-NetTCPConnection -State Listen -LocalAddress 127.0.0.1 | Format-Table LocalAddress,LocalPort,OwningProcess
netstat -ano | findstr :<port>
Get-NetTCPConnection -OwningProcess <pid> | Format-Table LocalAddress,LocalPort,State
```

## 8. Ce qui reste à exécuter après installation d'Electron

- Premier lancement réel, assistant admin, DPAPI/`safeStorage`, cookie `Secure` loopback dans Chromium, `utilityProcess` et native rebuild.
- S1–S9 Playwright, benchmarks 10k/100k/500k, A/B proxy, soak 8 h.
- Signature Authenticode, SmartScreen VM non développeuse, packaging NSIS x64, test de mise à jour/rollback.
- Ces éléments ne peuvent pas être déclarés verts dans la session de rédaction (Electron, certificat et VM absents).