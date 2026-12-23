# Runbook Spike L1 — Electron + Hono loopback + better-sqlite3 (H-MED Desktop)

**Statut au 2026-12-23** : G1 **VERT** sur la source `main` (commit de code `5f31a22`, basé sur `b0f152c`) et sur le clone de spike `2bd2375`/`8ef2ebd`. Installateur Windows x64 **non signé** généré, installé et re-testé sur le poste de validation. **Pas « prête pilote » signé** tant que le certificat Authenticode et les tests VM vierge/SmartScreen D+1, D+7, D+14 n'ont pas été exécutés (voir §8).

Ce runbook remplace la version du 2026-12-23 11:38 qui décrivait `electron-rebuild` et les anciens compteurs 26/353.

## 1. Prérequis et dépendances exactes

- Windows 10/11 x64 ; Node.js 22.x (v22.21.0 constaté), npm 10.x ; Git.
- `better-sqlite3` **12.11.1** en dépendance principale (`dependencies`) : seule version npm disposant du prebuild officiel Electron ABI 140 pour Electron 39.8.10 (`better-sqlite3-v12.11.1-electron-v140-win32-x64.tar.gz`). La 11.10.0 d'origine n'a pas de prebuild ABI 140.
- Dev dependencies : `electron` 39.8.10 (pinnée dans `package-lock.json`), `electron-builder` 26.18.0, `@playwright/test`, `esbuild`, `@hono/node-server`.
- Commande d'installation : `npm install` (ou `npm ci` après validation du lock). Vérifier `node_modules` : `npx electron --version` → `v39.8.10`, `node -e "console.log(require('better-sqlite3/package.json').version)"` → `12.11.1`.
- **Pas de Visual Studio Build Tools ni de droits admin nécessaires** pour la procédure de référence (voie B). `electron-rebuild` échoue sans VS C++ ; ne pas l'utiliser.
- **Ne pas embarquer** : secrets Cloudflare, hash admin, mot de passe, clé de signature, certificat/PFX, ou le dossier `node_modules` de développement complet dans l'installeur.

## 2. Bascule du binaire natif Node ↔ Electron (voie B — référence)

Le fichier `node_modules\better-sqlite3\build\Release\better_sqlite3.node` ne peut pas servir simultanément à Node 22 (ABI 127) et à Electron 39 (ABI 140). Choisir explicitement l'ABI avant chaque type de test ; **ne jamais lancer `npm rebuild better-sqlite3` entre le packaging et les tests Electron**.

### 2.1 Pour Jest / benchmarks / soak (Node 22, ABI 127)

```powershell
npm rebuild better-sqlite3
node -e "const D=require('better-sqlite3'); const db=new D(':memory:'); console.log('node_native_OK', db.prepare('select 1 as x').get().x); db.close();"
```

### 2.2 Pour Electron réel / E2E / packaging (Electron 39.8.10, ABI 140) — voie B de référence

```powershell
Set-Location .\node_modules\better-sqlite3
npx prebuild-install --runtime=electron --target=39.8.10 --abi=140
Set-Location ..\..
```

Vérification dans le processus Electron (script temporaire, hors dépôt) :

```js
// native-check.cjs
const { app } = require('electron');
app.whenReady().then(() => {
  console.log('electron', process.versions.electron, 'node', process.versions.node, 'modules', process.versions.modules);
  try { const D = require('./node_modules/better-sqlite3'); const db = new D(':memory:'); console.log('electron_native_OK', db.prepare('select 1 as x').get().x); db.close(); }
  catch (e) { console.log('electron_native_FAIL', String(e.message).split('\n')[0]); process.exitCode = 3; }
  app.exit(process.exitCode || 0);
});
```

```powershell
# Retirer ELECTRON_RUN_AS_NODE hérité du harness AVANT tout lancement Electron/Playwright
Remove-Item Env:ELECTRON_RUN_AS_NODE -ErrorAction SilentlyContinue
& .\node_modules\electron\dist\electron.exe .\native-check.cjs
# Attendu : electron 39.8.10 node 22.22.1 modules 140 ; electron_native_OK 1
```

> `electron-rebuild -f -w better-sqlite3` n'est pas la procédure de référence sur ce poste : VS Build Tools C++ + Windows SDK sont absents et l'élévation UAC n'est pas requise pour le prebuild. En cas de retour à un poste avec VS Build Tools, la voie A reste possible mais ne doit pas écraser un prebuild ABI 140 validé sans re-vérifier `electron_native_OK`.

## 3. Scripts npm

| Script | Commande | Rôle |
|---|---|---|
| `desktop:build` | `node scripts/build-desktop.cjs` | Bundle esbuild `desktop/engine/hono-entry.ts` → `desktop-build/hono-app.cjs` (exclut electron/better-sqlite3) |
| `desktop:check` | `node scripts/desktop-check.cjs` | Vérifie fichiers requis, CSP/eval, versions, configuration `electron-builder.yml` (productName H-MED, extraMetadata.name hmed, npmRebuild false, asarUnpack better-sqlite3, NSIS x64, icône) et absence de chemin `webapp` codé en dur |
| `desktop:start` | `electron desktop/main.cjs` | Lance Electron en développement (après `desktop:build` et prebuild Electron ABI 140) |
| `desktop:test:e2e` | `playwright test tests/e2e/desktop.spec.ts` | Scénarios S1–S9 Electron (nécessite Electron installé et `HMED_E2E_DESKTOP=1` ; `PLAYWRIGHT_HTML_OPEN=never` pour ne pas bloquer sur le serveur de rapport) |
| `desktop:package` | `electron-builder --win nsis --x64` | Construit l'installateur NSIS x64 par utilisateur dans `release/` |
| `desktop:bench` | `node scripts/bench-local-engine.cjs --full` | Benchmark complet (GET 30 req/s 30 min, POST 30 req/s 30 min, rafale 50 req/s 2 min) pour le jeu `--rows` ; lancer 10k, 100k et 500k séparément |
| `desktop:soak` | `node scripts/soak-local-engine.cjs --hours 8` | Soak 8 h : vérifie durée effective, sauvegardes/exports périodiques, refus d'une 2e instance du harnais, sérialisation de deux écrivains SQLite, RSS, 0 erreur HTTP et `integrity_check` (surrogate Node : voir §9) |

## 4. Préparation du poste et tests de référence

1. `git checkout main` puis `npm install` ; vérifier le commit (`5f31a22` ou ultérieur contenant les correctifs L1).
2. Pour Jest : suivre §2.1, puis `npx jest --runInBand --silent` → attendu **29 suites / 390 tests**, exit 0. Les tests utilisent des répertoires temporaires ; aucun secret réel n'est requis.
3. Pour Electron : suivre §2.2, puis `npm run desktop:build` → `desktop-build/hono-app.cjs` (1 037 789 octets).
4. `npm run desktop:check` → `desktop-check: OK — 16 fichiers requis, CSP/eval/version conformes.`
5. Retirer `ELECTRON_RUN_AS_NODE` puis lancer S1–S9 :

```powershell
Remove-Item Env:ELECTRON_RUN_AS_NODE -ErrorAction SilentlyContinue
$env:HMED_E2E_DESKTOP = "1"
$env:PLAYWRIGHT_HTML_OPEN = "never"
npm run desktop:test:e2e
```

Attendu : **9 passed** (S1–S9) ; durée observée ~1,3–1,5 min. Les tests E2E isolent `HMED_DATA_DIR`, `HMED_CONFIG_DIR` et `HMED_SECRETS_PATH` dans un dossier temporaire par scénario ; aucune donnée utilisateur n'est touchée.

### 4.1 Notes d'environnement harness

- **`ELECTRON_RUN_AS_NODE`** : le harness peut injecter `=1` dans chaque PowerShell ; dans ce mode Electron démarre comme un simple Node et Playwright `_electron.launch` / `electron.exe desktop/main.cjs` échoue. Faire `Remove-Item Env:ELECTRON_RUN_AS_NODE -ErrorAction SilentlyContinue` (ou `$env:ELECTRON_RUN_AS_NODE=$null`) avant tout lancement Electron réel.
- **`PLAYWRIGHT_HTML_OPEN=never`** : le reporter HTML par défaut peut servir `http://localhost:9323` et garder le processus bloqué ; cette variable désactive l'ouverture et permet à `npm run desktop:test:e2e` de rendre la main. Ne pas modifier les assertions pour autant.
- Le clone de spike contenait des fichiers de debug non suivis (`debug-mini-main.cjs`, `playwright-report/`, `test-results/`) : ne pas les committer ; le dépôt source n'en contient pas.

## 5. Scénarios S1–S9 (Playwright `_electron.launch`)

Fichier : `tests/e2e/desktop.spec.ts` (ignoré si `HMED_E2E_DESKTOP != 1` ou si Electron/bundle est absent). Chaque test est vert sur Windows x64 avec Electron 39.8.10.

| Test | Scénario | Attendu / critère |
|---|---|---|
| **S1** | 1re instance Electron + 2e lancement de `H-MED.exe` avec le même `userData`/verrou | Le 2e processus sort immédiatement (`timedOut:false`, code 0 constaté avec Electron 39) sans ouvrir de fenêtre ; **1 seule fenêtre** ; un seul écrivain SQLite |
| **S2** | Depuis un processus externe, appeler sans jeton `GET /`, `/api/health`, `/api/production-fusion/2025-12-01`, `POST /api/production` | **401** partout ; aucune donnée retournée ; aucune écriture SQLite (valeur `999` absente) |
| **S3** | Mauvais jeton / jeton non courant / jeton vide | **401** ; jeton neuf à chaque lancement, aucune réutilisation |
| **S4** | Cookie `hmed_session` valide obtenu par login renderer, puis appel loopback **sans** jeton | **401** ; posséder une session ne contourne pas la garde loopback |
| **S5** | `Get-NetTCPConnection` / `netstat -ano \| findstr :<port>` pendant et après arrêt | Une seule socket d'écoute du moteur sur `127.0.0.1:<port>` dans 47820–47919 ; aucune sur `0.0.0.0`/`::` pour l'API ; zéro socket moteur après arrêt ; documenter les sockets Chromium hors moteur |
| **S6** | `Host` forgé, `Origin` étranger, `Sec-Fetch-Site: cross-site`, `OPTIONS` | **403** ; aucun `Access-Control-Allow-Origin` |
| **S7** | Renderer : `require`/`process`/`module`, pont `window.hmedDesktop`, stockage, DOM, URL | Indisponibles ou minimaux ; jeton absent du renderer, du DOM, du stockage et des URL ; injecté par `session.webRequest` |
| **S8** | Traversées `../`, `%2e%2e`, `..%2f`, logs/URL/fichiers après parcours | 400/401/403/404, jamais 200 hors racine ; `secrets.enc` chiffré sans clair ; aucun jeton/cookie/mot de passe dans URL, logs, config |
| **S9** | **3 cycles** : production, arrêt brutal de **tout l'arbre Electron** (`taskkill /PID <pid> /T /F`), relance, vérification `PRAGMA integrity_check`, compteur et valeur `111` | `integrity_check = ok` ; `production_data.count = 1` stable ; pas de double écriture ; session/données intactes |

**Critère G1** : S1–S9 verts (9/9), **29 suites / 390 tests Jest** verts, `better-sqlite3` chargé dans Electron (ABI 140), 2e instance refusée, loopback sans jeton 401. Un seul test rouge = No-Go lot L2.

## 6. Packaging NSIS x64 (référence)

Configuration dans `electron-builder.yml` (versionnée) :

- `appId: com.hmed.desktop`, `productName: H-MED`, version lue depuis `package.json` = **10.3.6** ;
- `extraMetadata: { name: hmed }` : nom de paquet effectif dans l'application packagée → dossier d'installation `%LOCALAPPDATA%\Programs\hmed` et `userData` `%APPDATA%\hmed` (le `name` de `package.json` reste `webapp` pour ne pas casser les scripts/lock ; le nom affiché/exe/raccourcis reste **H-MED**) ;
- cible `nsis` x64, `oneClick:true`, `perMachine:false`, `allowElevation:false` (installation par utilisateur, sans UAC) ; raccourcis Bureau + Menu Démarrer ; `deleteAppDataOnUninstall:false` ;
- `files`: `package.json`, `desktop/**`, `desktop-build/**`, `dist/**` ; `asar:true` ; `asarUnpack: node_modules/better-sqlite3/**` (le `.node` reste hors asar) ;
- `npmRebuild:false`, `nodeGypRebuild:false`, `buildDependenciesFromSource:false` : **obligatoire** pour conserver le prebuild Electron ABI 140 et ne pas tenter un rebuild C++ sans VS ; ne jamais lancer `npm rebuild better-sqlite3` entre le packaging et les tests Electron ;
- icône `build/icon.ico` (256×256, dé-ignorée dans `.gitignore` par `build/*` + `!build/icon.ico`) ; `artifactName: H-MED-Setup-${version}-x64.${ext}`.

Commandes :

```powershell
Remove-Item Env:ELECTRON_RUN_AS_NODE -ErrorAction SilentlyContinue
# Vérifier que better_sqlite3.node est bien l'ABI Electron 140 (cf. §2.2)
npm run desktop:build
npm run desktop:package
```

Sorties : `release\H-MED-Setup-10.3.6-x64.exe`, `.blockmap`, `release\win-unpacked\H-MED.exe`. Vérifier :

```powershell
$setup = ".\release\H-MED-Setup-10.3.6-x64.exe"
(Get-Item $setup).Length
(Get-FileHash $setup -Algorithm SHA256).Hash
(Get-AuthenticodeSignature $setup).Status   # NotSigned sans certificat
```

Installation silencieuse par utilisateur : `Start-Process $setup -ArgumentList '/S' -Wait`. Vérifier `%LOCALAPPDATA%\Programs\hmed\H-MED.exe`, raccourcis Bureau/Menu Démarrer, entrée HKCU « Applications installées » (`H-MED 10.3.6`).

**Note de migration `webapp` → `hmed`** : les versions antérieures (clone spike `8ef2ebd`) utilisaient `Programs\webapp`, `%APPDATA%\webapp\secrets.enc` et `Programs\webapp\Uninstall H-MED.exe`. La nouvelle version utilise `Programs\hmed` et `%APPDATA%\hmed\secrets.enc`. Les données métier restent dans `%LOCALAPPDATA%\H-MED\data` et `config.json` (inchangés). Le dossier `%APPDATA%\webapp` n'est **pas** migré automatiquement : au premier lancement de la nouvelle version, l'assistant redemande la création du mot de passe admin (les données production/historique existantes restent visibles après connexion). Pour un pilote propre, installer la nouvelle version sur un poste vierge ; ne pas supprimer l'ancien `%APPDATA%\webapp` sans sauvegarde.

## 7. Vérification de l'application installée (hors clone)

Lancer l'exécutable installé (`%LOCALAPPDATA%\Programs\hmed\H-MED.exe`) et non `electron.exe` du clone. Contrôles effectués le 2026-12-23 sur le poste :

1. premier lancement → fenêtre `desktop/setup.html` « H-MED — Première configuration » ; création admin → fenêtre `http://127.0.0.1:47820/static/login` ;
2. login → 200 ; `POST /api/production` → 200 ; fusion du jour → 200 avec la valeur saisie ;
3. `GET /api/health` sur `127.0.0.1:47820` sans jeton → **401** ;
4. `config.json` sous `%LOCALAPPDATA%\H-MED\config.json` → `version:1`, port stable **47820** dans 47820–47919 ;
5. 2e lancement de `H-MED.exe` → sortie immédiate, une seule fenêtre ;
6. fermeture/relance → pas d'assistant setup, session `/api/auth/me` toujours 200 (`via:session`) et données `111` intactes ; `config.json` inchangé ;
7. remise en état premier lancement : supprimer **uniquement** les dossiers de test créés (`%APPDATA%\hmed` et répertoires `HMED_DATA_DIR`/`HMED_CONFIG_DIR` isolés le cas échéant) ; ne jamais supprimer les données utilisateur préexistantes `%LOCALAPPDATA%\H-MED`.

## 8. Signature Authenticode P0-7 et tests VM vierge

### 8.1 État au 2026-12-23 (poste de validation)

- `Get-ChildItem Cert:\CurrentUser\My` : certificats Adobe/Edge/utilisateur, **aucun certificat Code Signing** (`1.3.6.1.5.5.7.3.3`) avec clé privée exploitable pour H-MED.
- `Get-ChildItem Cert:\LocalMachine\My` : seul `CN=localhost` (certificat de développement), **aucun code signing**.
- `signtool.exe` absent du PATH (pas de Windows SDK installé).
- Conséquence : installateur `H-MED-Setup-10.3.6-x64.exe` et `H-MED.exe` **non signés** (`Get-AuthenticodeSignature` = `NotSigned`). **Ne pas déclarer « prête pilote »** : SmartScreen affichera « Éditeur inconnu ». Un pilote non signé n'est possible qu'avec accord écrit explicite du Sponsor.

### 8.2 Procédure d'obtention / signature (P0-7)

1. **Décision et dépôt** : identité légale porteuse, choix OV/EV, budget et mode de clé (HSM/token/cloud) — décision J0, **dossier déposé à J0+2 (13 janvier 2027)** ; validation certificateur 5–25 jours ouvrés ; cible 26 janvier 2027, limite 18 février 2027 (cf. `P0_DECISION_REGISTER.md` P0-7 et `CONTINGENCY_AND_CERTIFICATE_PLAN.md`).
2. **Autorités et budget indicatif** (public 2026-12-23, USD HT/an, hors onboarding/token) : DigiCert OV ~696 $, EV ~972 $ ; Sectigo OV ~715 $, EV ~829 $ ; GlobalSign OV à partir de ~529 $, EV ~669 $ ; Azure Artifact Signing (ex-Trusted Signing) Basic ~120 $/an seulement si l'entité est éligible (organisation US/Canada, ≥3 ans d'historique vérifiable au portail). Enveloppe indicative **~530 à ~970 $ HT/an** ; privilégier HSM/token ou signature cloud, MFA, jamais de PFX dans Git.
3. **Outils** : installer le Windows SDK (`signtool.exe`) sur le poste de signature ; avec electron-builder, configurer `CSC_LINK`/`CSC_KEY_PASSWORD` via variables d'environnement ou le magasin de secrets du poste (ne jamais les écrire dans un fichier suivi ni les journaliser). Pour une signature manuelle / token :
   ```powershell
   signtool sign /fd SHA256 /tr http://timestamp.digicert.com /td SHA256 /f <pfx> /p <mot-de-passe-non-journalise> <fichier>
   # ou avec un token/HSM : /sha1 <empreinte> /tr <url-RFC3161> /td SHA256
   ```
   Signer : installateur `.exe`, désinstalleur, `H-MED.exe`, puis les binaires natifs (`better_sqlite3.node`, DLL) si requis par la politique de sécurité ; ordre conseillé : binaires natifs → `H-MED.exe` → `electron-builder` (signature automatique via variables d'environnement) ou signature de l'installateur final. Horodatage RFC 3161 obligatoire (`/td SHA256`).
4. **Vérification** :
   ```powershell
   signtool verify /pa /v .\release\H-MED-Setup-10.3.6-x64.exe
   signtool verify /pa /v .\release\win-unpacked\H-MED.exe
   (Get-AuthenticodeSignature .\release\H-MED-Setup-10.3.6-x64.exe).Status  # attendu : Valid
   ```
   Ne jamais journaliser le mot de passe PFX/token.

### 8.3 Recette VM vierge et SmartScreen D+1/D+7/D+14

1. Snapshot VM Windows 10 LTSC/11 propre, utilisateur standard, aucun outil de développement, aucun ancien H-MED, Defender actif, AppLocker/WDAC si applicable ; **couper le réseau avant installation/lancement** (sauf téléchargement de l'installeur via HTTPS interne pour conserver Mark-of-the-Web).
2. Installer l'installeur **signé** NSIS x64 par utilisateur ; exécuter le parcours §7 (setup admin, login, production, redémarrage, session/données intactes, port stable, 2e instance, 401 sans jeton).
3. `signtool verify /pa /v` sur installeur/exe/modules + `Get-AuthenticodeSignature` = `Valid` ; vérifier l'horodatage RFC 3161.
4. Tester SmartScreen à **D+1, D+7, D+14** après le premier build signé pré-série (télécharger via URL HTTPS interne pour conserver Mark-of-the-Web) ; noter le comportement ; ne pas désactiver Defender ; un avertissement persistant à D+14 exige un arbitrage écrit du Sponsor.
5. Tester la mise à jour signée, le rollback installateur précédent et la restauration de sauvegarde vérifiée.
6. Joindre les résultats (captures/empreintes/versions) au compte rendu de gate ; **sans signature + VM vierge, verdict limité à « prête pilote sous réserve d'accord écrit sponsor pour pilote non signé »**.

## 9. Mesures et benchmarks (`desktop:bench` / `desktop:soak`)

- Jeux : **10 000 / 100 000 / 500 000 lignes** dans `production_data` (dates/équipes réparties, valeurs synthétiques, jamais de données réelles).
- **GET** : 30 req/s pendant 30 min → p95 ≤100 ms, 0 échec. **POST** : 30 req/s → p95 ≤150 ms. **Rafale** : 50 req/s pendant 2 min → GET p95 ≤250 ms, p99 ≤500 ms, 0 réponse 5xx.
- **Event-loop lag** : `perf_hooks.monitorEventLoopDelay({ resolution: 10 })` — main p95 ≤20 ms, max ≤100 ms ; moteur local p95 ≤50 ms.
- **Surtaxe jeton** : A/B boucle directe vs boucle via serveur local avec jeton/injection → Δp95 ≤5 ms.
- **Mémoire** : RSS main ≤150 Mo, moteur local ≤300 Mo (`process.memoryUsage().rss`, `app.getAppMetrics()`).
- **Soak 8 h** (`scripts/soak-local-engine.cjs`, surrogate Node, pas Electron) : boucle jusqu'à la durée effective demandée (plus de borne 1 440 cycles ; `--cycles` optionnel), débits volontairement sous le limiteur anti-abus par défaut (2 req/s GET, 1 req/s POST, 3 req/s rafale ; 5 s/5 s/2 s), sauvegardes à chaud + exports JSON vérifiés périodiquement (par défaut toutes les 900 s, compteurs par table comparés à la base vivante), refus d'une 2e instance du harnais (verrou exclusif `artifacts/soak/soak.lock`, sonde enfant), test de sérialisation de deux écrivains SQLite (processus enfant + transaction `BEGIN IMMEDIATE` parent), `integrity_check` + clés étrangères en début, périodiquement et en fin, échantillonnage RSS (critère : max ≤300 Mo et croissance moyenne première/dernière fenêtre ≤50 Mo), compteurs 4xx/5xx séparés (critères 0 4xx et 0 5xx). Sortie : `artifacts/soak/soak-report.json` avec `pass` et `criteria` booléens par critère (`duration_ok`, `backups_exports_ok`, `second_instance_refused`, `single_writer_ok`, `rss_stable`, `zero_5xx`, `zero_4xx`, `integrity_ok`), plus `cycle-*.json`, `backups/`, `exports/`. **Limites explicites** : le verrou de 2e instance est celui du harnais, pas `requestSingleInstanceLock` Electron (couvert par S1/E2E) ; RSS/event-loop sont ceux du processus Node surrogate, pas du main/utilityProcess Electron ; le soak ne remplace pas le test Electron réel.
- État 2026-12-24 : benchmark `--full` 10k exécuté → **FAIL** (`pass:false` ; 45 000 GET + 45 000 POST + 5 400 rafale en HTTP 429 à cause du limiteur 300 req/min vs 30 req/s et 50 req/s) ; 100k/500k et soak 8 h à exécuter/décider après arbitrage sur le limiteur. Voir le rapport de session pour les valeurs exactes.

## 10. Commandes exactes utiles (PowerShell)

```powershell
npm install
# Binaire Node pour Jest/bench
npm rebuild better-sqlite3
npx jest --runInBand --silent
# Binaire Electron ABI 140 pour E2E/packaging
Push-Location .\node_modules\better-sqlite3; npx prebuild-install --runtime=electron --target=39.8.10 --abi=140; Pop-Location
Remove-Item Env:ELECTRON_RUN_AS_NODE -ErrorAction SilentlyContinue
npm run desktop:build
npm run desktop:check
$env:HMED_E2E_DESKTOP="1"; $env:PLAYWRIGHT_HTML_OPEN="never"; npm run desktop:test:e2e
npm run desktop:package
node scripts/bench-local-engine.cjs --full --rows 10000 --proxy-ab --out artifacts/bench-10k.json
node scripts/bench-local-engine.cjs --full --rows 100000 --proxy-ab --out artifacts/bench-100k.json
node scripts/bench-local-engine.cjs --full --rows 500000 --proxy-ab --out artifacts/bench-500k.json
npm run desktop:soak -- --hours 8
# Vérification socket du moteur (remplacer <port> et <pid>)
Get-NetTCPConnection -State Listen -LocalAddress 127.0.0.1 | Format-Table LocalAddress,LocalPort,OwningProcess
netstat -ano | findstr :<port>
Get-NetTCPConnection -OwningProcess <pid> | Format-Table LocalAddress,LocalPort,State
```

## 11. Ce qui reste à exécuter avant un pilote signé

- **Signature Authenticode** de l'installateur, de l'exe et des modules natifs (P0-7) : **NON EXÉCUTÉE** faute de certificat ; procédure §8.
- **VM Windows vierge non développeuse** et **SmartScreen D+1/D+7/D+14** : **NON EXÉCUTÉS**.
- Benchmarks `--full` 10k/100k/500k, A/B proxy complet et soak 8 h : **NON EXÉCUTÉS** (profils courts seulement).
- D1/D2 réelles, inventaire/exports/import historique et décisions P0 restantes : hors de cette session ; cf. `P0_DECISION_REGISTER.md`.
- Test de mise à jour signée / rollback installateur / restauration : à faire après obtention du certificat.
