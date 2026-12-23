# H-MED Desktop — port loopback stable et origine des préférences

## 1. Pourquoi un port stable

Le renderer Electron charge l'interface depuis `http://127.0.0.1:<port>`. Chromium rattache `localStorage`, `IndexedDB` et les cookies à l'origine complète, **numéro de port inclus**. Un port qui change à chaque lancement ferait donc apparaître l'application comme un nouveau site et masquerait les préférences existantes.

La règle est donc :

1. au premier lancement, choisir un port et le persister ;
2. aux lancements suivants, relire et réutiliser exactement ce port ;
3. si ce port est occupé, **échouer clairement sans repli automatique** et sans réécrire la configuration.

Le jeton de sécurité est indépendant de cette règle : il est toujours neuf à chaque lancement (voir §6).

## 1.1 Chemins réels après la correction `webapp` → `hmed`

Depuis le correctif de packaging (commit `5f31a22`, `electron-builder.yml` → `extraMetadata: { name: hmed }`, `productName: H-MED` inchangé) :

| Élément | Chemin |
|---|---|
| Installeur Windows x64 | `release\H-MED-Setup-10.3.6-x64.exe` |
| Dossier d'installation par utilisateur | `%LOCALAPPDATA%\Programs\hmed` |
| Exécutable / raccourci H-MED | `%LOCALAPPDATA%\Programs\hmed\H-MED.exe` |
| `userData` Electron / secrets DPAPI | `%APPDATA%\hmed` (`secrets.enc`, Chromium, Network/Cookies) |
| Configuration du port stable | `%LOCALAPPDATA%\H-MED\config.json` (**inchangé**) |
| Bases SQLite production/historique | `%LOCALAPPDATA%\H-MED\data\production.db`, `history.db` (**inchangé**) |

Les versions antérieures du clone spike (`8ef2ebd`, `name` effectif `webapp`) utilisaient `%LOCALAPPDATA%\Programs\webapp` et `%APPDATA%\webapp\secrets.enc`. Le dossier `%APPDATA%\webapp` **n'est pas migré automatiquement** vers `%APPDATA%\hmed` : au premier lancement de la version `hmed`, l'assistant de création admin s'affiche à nouveau ; les données `production.db`/`history.db` et le `config.json` de `%LOCALAPPDATA%\H-MED` restent accessibles après connexion. Ne pas supprimer l'ancien `%APPDATA%\webapp` sans sauvegarde ; un pilote neuf doit être installé sur un poste vierge. Le port stable reste dans la plage 47820–47919 et conserve la même valeur persistée (47820 constaté au premier lancement du build installé).

## 2. Fichier de configuration

- Chemin par défaut Windows : `%LOCALAPPDATA%\H-MED\config.json`.
- Chemin injectable pour les tests ou un déploiement spécifique : option `configPath` de `resolveConfigPath` / `loadLocalConfig` / `ensureLocalConfig` / `migrateLocalPort`.
- Format strict, version 1 :

```json
{
  "version": 1,
  "port": 47821,
  "createdAt": "2026-01-02T03:04:05.000Z"
}
```

- `port` est un entier de `1` à `65535`. `0` n'est jamais écrit.
- `createdAt` est une date ISO 8601.
- Le fichier ne contient **aucun jeton, secret, mot de passe ni donnée métier**.
- Toute clé supplémentaire, version inconnue, JSON tronqué ou valeur hors bornes est refusé.

## 3. Comportement exact au premier lancement

1. `ensureLocalConfig()` appelle `loadLocalConfig()` : fichier absent → `null`.
2. Sélection du port :
   - mode par défaut : essai séquentiel des ports de `DEFAULT_PORT_RANGE` = `{ start: 47820, end: 47919 }` (100 ports), chacun testé par un `bind` TCP sur `127.0.0.1` puis fermeture immédiate ; le premier libre est retenu ;
   - plage configurable via `range: { start, end }` (ou `range: { start: 0, end: 0 }` pour le mode éphémère) ;
   - `port: 0` ou `range: { start: 0, end: 0 }` : l'OS attribue un port libre, qui est **le port effectivement persisté** (jamais `0`).
   - Si aucun port de la plage n'est libre : erreur `NO_FREE_PORT`, aucune configuration n'est créée.
3. Écriture atomique : contenu complet dans un fichier temporaire du même répertoire (droits `0600`), `fsync`, puis création sans écrasement (`link` atomique, repli `copyFile` avec `COPYFILE_EXCL`). Le temporaire est toujours supprimé.
4. En cas de création concurrente, le perdant relit la configuration valide du gagnant et retourne `created: false`.
5. Retour : `{ config: { version, port, createdAt }, filePath, created: true }`.

Entre le test de disponibilité et le `listen` effectif du moteur, une autre application pourrait prendre le port : ce cas rare aboutit alors au même comportement que le port occupé (§4), sans changement de port silencieux.

## 4. Redémarrages

- `loadLocalConfig()` lit le fichier et valide strictement sa forme.
- `ensureLocalConfig()` retourne `{ config, filePath, created: false }` : **aucun nouveau tirage de port, aucune réécriture du fichier, aucun fichier temporaire**.
- Le moteur démarre avec `startLocalServer({ port: config.port, ... })`. Le port demandé doit être respecté à l'identique ; le serveur n'écoute que sur `127.0.0.1`.
- L'origine `http://127.0.0.1:<port>` reste identique : les clés `localStorage`/`IndexedDB` existantes restent visibles.

## 5. Port occupé et configuration corrompue

### 5.1 Port occupé

`startLocalServer({ port, ... })` rejette avec :

```js
{
  code: 'PORT_IN_USE',
  errno: 'EADDRINUSE',
  port: 47821,
  cause: { code: 'EADDRINUSE', ... },
  message: 'Port loopback 47821 déjà utilisé (PORT_IN_USE)'
}
```

Comportement garanti :

- **aucun repli** vers `port + 1` ou vers un port éphémère ;
- **aucune réécriture** de `config.json` (contenu et date inchangés) ;
- aucune fenêtre applicative utilisable n'est ouverte sur une autre origine ;
- côté `utilityProcess`, le moteur répond `{ type: 'hmed:error', code: 'PORT_IN_USE' }` ; le processus principal doit afficher un message récupérable puis quitter (intégration `main.cjs` réalisée par le lead).

Les préférences déjà stockées par Chromium pour `http://127.0.0.1:<port>` ne sont ni supprimées ni modifiées. Après libération du port, un redémarrage retrouve l'application et ses préférences.

**Option A — recommandée : libérer le port**

Identifier le processus qui écoute (PowerShell) :

```powershell
Get-NetTCPConnection -LocalPort 47821 -State Listen | Select-Object LocalAddress,LocalPort,OwningProcess
Get-Process -Id <OwningProcess>
```

Fermer le programme conflictuel (autre instance H-MED, outil de développement, etc.) ou redémarrer le poste, puis relancer H-MED. Ne pas tuer un processus système sans vérifier son identité.

**Option B — migration explicite du port**

À réserver au cas où le port doit réellement changer (conflit permanent). Elle s'effectue application arrêtée, avec sauvegarde préalable du fichier :

```powershell
Copy-Item "$env:LOCALAPPDATA\H-MED\config.json" "$env:LOCALAPPDATA\H-MED\config.backup.json"
node -e "const { migrateLocalPort } = require('./desktop/engine/local-config.cjs'); migrateLocalPort({ port: 47850 }).then((r) => console.log(r.previousPort, '->', r.config.port));"
```

Sans `port` explicite, `migrateLocalPort()` choisit le premier port libre de la plage en excluant l'ancien port ; `port: 0` demande un port éphémère distinct. La migration :

- exige une configuration existante et valide ; une config corrompue ou absente est refusée sans écrasement ;
- conserve `createdAt` et remplace le fichier atomiquement (temporaire + `rename`) ;
- ne touche ni aux bases SQLite, ni aux secrets, ni au jeton.

**Conséquence importante :** changer de port change l'origine. Les données `localStorage`/`IndexedDB` de l'ancienne origine ne sont pas automatiquement copiées vers la nouvelle ; elles restent dans le profil Chromium de l'ancienne origine mais ne sont plus visibles par l'application. L'export/import des préférences renderer n'est pas inclus dans R1 : préférer l'option A si ces préférences doivent être conservées.

Supprimer ou éditer manuellement `config.json` n'est pas une procédure supportée : une suppression déclenche un nouveau premier lancement (nouveau port, préférences masquées) ; une édition invalide déclenche `LOCAL_CONFIG_CORRUPT`.

### 5.2 Configuration corrompue ou invalide

`loadLocalConfig()` et `ensureLocalConfig()` lèvent `LocalConfigError` avec `code: 'LOCAL_CONFIG_CORRUPT'` et `filePath`. Le fichier est laissé **octet pour octet intact**, aucun fichier temporaire n'est créé, le port n'est pas re-tiré. L'application doit s'arrêter avec un message explicite et demander de restaurer la sauvegarde ou de corriger le fichier ; elle ne doit jamais régénérer silencieusement une configuration.

Autres codes : `LOCAL_CONFIG_INVALID` (arguments/plage/port invalides), `LOCAL_CONFIG_READ_FAILED`, `LOCAL_CONFIG_WRITE_FAILED`, `LOCAL_CONFIG_NOT_FOUND` (migration sans config), `NO_FREE_PORT`.

## 6. Jeton local : toujours renouvelé à chaque lancement

La persistance du port ne rend **jamais** le jeton persistant :

- `desktop/main.cjs` génère `crypto.randomBytes(32).toString('base64url')` (256 bits) à chaque lancement ;
- le jeton reste en mémoire du processus principal, est transmis au `utilityProcess` moteur par message (jamais argv, environnement, fichier ou journal), puis injecté dans les requêtes loopback par `webRequest.onBeforeSendHeaders` ;
- une instance précédente ou un autre processus local ne connaît pas le nouveau jeton : toute requête sans le bon en-tête `X-Hmed-Local-Token` reçoit `401` ;
- `config.json` ne contient que `version`, `port`, `createdAt`.

## 7. Interface pour l'intégration `main.cjs`

Module `desktop/engine/local-config.cjs` (CommonJS) :

| Export | Rôle |
|---|---|
| `CONFIG_VERSION`, `DEFAULT_PORT_RANGE`, `LOCAL_CONFIG_ERROR_CODES` | Constantes (`1`, `{ start: 47820, end: 47919 }`, codes d'erreur) |
| `LocalConfigError` | Erreur typée avec `code`, `filePath`, `cause` éventuelle |
| `resolveConfigPath(options)` | Chemin résolu ; `options.configPath` injectable, sinon `%LOCALAPPDATA%\H-MED\config.json` |
| `validateLocalConfig(value)` | Validation stricte, retourne un objet gelé |
| `loadLocalConfig(options)` | Relit ; `null` si absent ; lève `LOCAL_CONFIG_CORRUPT` si invalide |
| `ensureLocalConfig(options)` | Relit ou crée atomiquement ; retourne `{ config, filePath, created }` |
| `findFreePort(options)` | Trouve un port libre (plage, éphémère, `probePort`/`allocatePort` injectables) |
| `probeLoopbackPort(port, host)` | Teste un port sur `127.0.0.1` |
| `migrateLocalPort(options)` | Migration explicite et atomique ; conserve `createdAt` |

Module `desktop/engine/local-server.cjs` :

- `startLocalServer({ token, port, ... })` : `port` absent → `0` (compatibilité tests existants) ; `port` explicite → échec `PORT_IN_USE` si occupé ; `port` invalide → `INVALID_PORT` ; le serveur retourné expose `port`, `origin`, `address: { host: '127.0.0.1', port }`, `close()`.
- En tant qu'`utilityProcess`, le moteur accepte `port` dans le message `hmed:init` et renvoie `hmed:ready` avec le port effectif ou `hmed:error` avec le code (`PORT_IN_USE`, `INVALID_PORT`, …).

Séquence attendue côté processus principal (à intégrer par le lead, `main.cjs` non modifié par R1) :

```js
const { ensureLocalConfig } = require('./engine/local-config.cjs');
const { config } = await ensureLocalConfig({ env: process.env });
// envoyer config.port dans le message hmed:init du utilityProcess
// au démarrage, n'ouvrir la fenêtre qu'après hmed:ready
// si hmed:error PORT_IN_USE : message récupérable + quit, sans retry automatique
```

## 8. Limites connues

- Le câblage `ensureLocalConfig` → `hmed:init.port` → dialogue d'erreur `PORT_IN_USE` est réalisé dans `desktop/main.cjs` (validé par S1–S9 et par l'application installée : port 47820 persisté dans `%LOCALAPPDATA%\H-MED\config.json`). Ce runbook ne remplace pas les tests de migration de port manuelle.
- Changement de `userData` lors du renommage `webapp` → `hmed` : les secrets DPAPI de l'ancien profil `%APPDATA%\webapp` ne sont pas relus ; l'admin doit être recréé au premier lancement de la nouvelle version. Les données métier sous `%LOCALAPPDATA%\H-MED` et le port stable sont conservés.
- Aucun transfert automatique des préférences `localStorage`/`IndexedDB` lors d'une migration de port.
- La configuration est propre à une installation/utilisateur Windows ; elle n'est pas synchronisée entre postes.
- Le test de disponibilité puis le `listen` ne sont pas une réservation atomique : une prise de port entre les deux est traitée comme `PORT_IN_USE`, sans perte de configuration.
- Le fichier de configuration n'est pas chiffré (il ne contient pas de secret) ; les droits dépendent du compte Windows.
