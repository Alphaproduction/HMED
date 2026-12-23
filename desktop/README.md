# H-MED Desktop — socle Electron local/offline-first

Architecture validée : **Electron + Hono existant sur `127.0.0.1` (port stable persistant par installation, jeton 256 bits par lancement) + adaptateur D1-compatible `better-sqlite3` + outbox/arbitre central (cible) + deux SQLite séparés + moteur local `utilityProcess` + moteur réseau `utilityProcess` séparé et désactivé par défaut + NSIS x64 + signature Authenticode**.

## Fichiers

| Fichier | Rôle |
|---|---|
| `main.cjs` | Processus principal : instance unique, fenêtre, preload, permissions/navigation verrouillées, `safeStorage`, jeton 256 bits en mémoire, injection d'en-tête via `session.webRequest`, lancement des `utilityProcess` local/réseau |
| `preload.cjs` | Pont minimal `contextBridge` (`window.hmedDesktop`), aucun jeton, aucun accès Node/SQL |
| `engine/local-server.cjs` | Serveur HTTP `127.0.0.1` (port stable fourni par `local-config.cjs`, `PORT_IN_USE` explicite sans repli), garde avant toutes routes, statiques anti-traversée, chargement du bundle Hono, ouverture `production.db`/`history.db`, migrations baseline |
| `engine/scheduler.cjs` | Planificateur local (intervalle/quotidien, sans chevauchement, arrêt propre) en remplacement de `planificateur local H-MED` |
| `engine/hono-entry.ts` | Entrée esbuild du backend Hono existant (`src/index.tsx`) + helper de provisioning mot de passe |
| `network/worker.cjs` | `utilityProcess` réseau optionnel, sortant uniquement, désactivé sauf `HMED_DESKTOP_NETWORK=1` |
| `network/connectivity.cjs` | Machine `offline/connecting/online/degraded`, sonde HTTP(S) réelle avec timeout, backoff + jitter |
| `security/local-guard.cjs` | Jeton 256 bits, comparaison temps constant, contrôle `Host`/`Origin`/`Sec-Fetch-Site`, aucun CORS |
| `security/secrets.cjs` | Génération/provisionnement au premier lancement et stockage chiffré via `safeStorage`/DPAPI injecté ; échec fermé si indisponible |
| `sync/outbox.cjs` | Outbox transactionnelle (schéma, ajout idempotent, claim/lease, retry/backoff, ack, transaction métier+événement) ; cible multi-postes, runtime non activé en V1 mono-poste |
| `storage/d1-compat.cjs` | Adaptateur `D1Database`/`D1DatabaseSession` au-dessus de better-sqlite3 (`prepare/bind/first/all/run/raw/batch/exec/withSession/getBookmark/meta`) |
| `storage/databases.cjs` | Deux bases WAL/FK/FULL/busy_timeout, chemins `%LOCALAPPDATA%\H-MED\data` (jamais OneDrive) |
| `storage/migrations.cjs` | Runner `schema_migrations` avec checksums et rollback |
| `storage/import-export.cjs` | Export/import JSON portable `hmed-export-v1` dry-run/transactionnel/idempotent |
| `storage/backup.cjs` | Backup SQLite à chaud vérifié (SHA-256, `integrity_check`, `foreign_key_check`) + restauration atomique |
| `migrations/production/0001_baseline.sql`, `migrations/history/0001_baseline.sql` | Baselines canoniques séparées ; voir `migrations/README.md` |

## Construction et lancement

```powershell
npm install                # installe aussi electron/electron-builder/@electron/rebuild (devDependencies)
npm run desktop:build      # esbuild -> desktop-build/hono-app.cjs
npm run desktop:check      # vérification statique (CSP, eval, versions, fichiers requis)
npm run desktop:package    # electron-builder NSIS x64 (nécessite certificat Authenticode pour release)
```

Pré-requis non installés dans l'environnement de cette session : `electron`, `electron-builder`, `@electron/rebuild`, certificat de signature, Windows VM non développeuse. Le code Electron (main/preload/utilityProcess) n'a donc pas été lancé en conditions réelles ici ; les modules purs sont couverts par Jest.

## Sécurité et limites V1

- `contextIsolation: true`, `nodeIntegration: false`, `sandbox: true`, `webSecurity: true`, permissions refusées, navigation externe/popups bloqués.
- Jeton 256 bits généré par le main, transmis au moteur par `postMessage`, jamais dans argv/env/disque/logs ; injection via `webRequest` sur l'origine loopback exacte.
- `LOCAL_MODE=true` : `SELF_URL` Cloudflare ignoré pour `Origin`, cookie `hmed_session` sans `Secure` sur HTTP loopback uniquement (à confirmer par test Electron réel ; contrat Hono testé).
- Aucun secret Cloudflare dans l'exe. Provisionnement premier lancement : `secrets.cjs` exige un callback `createAdminHash` ; l'écran/assistant de création du compte admin local reste à brancher (voir rapport de remédiation).
- Le bundle `desktop-build/` est généré, ne pas le committer.