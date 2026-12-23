# Inventaire du stockage navigateur frontend (Lot C)

Date : 2026-12-23 — analyse statique en lecture seule.
Périmètre : `public/` (fichiers `.js` et `.html`), hors `public/static/vendor/`, hors fichiers `.BACKUP` / `.DISABLED`.
Méthode : comptage regex de `\blocalStorage\b`, `\bsessionStorage\b`, `\bindexedDB\b` (sensible à la casse) et extraction des clés littérales de `localStorage|sessionStorage.(getItem|setItem|removeItem)('clé')`.

## 1. Synthèse chiffrée

| API | Occurrences de code | Fichiers concernés |
|---|---:|---:|
| `localStorage` | **354** | 31 fichiers (toutes API confondues) |
| `sessionStorage` | **41** | (inclus dans les 31) |
| `indexedDB` | **20** (agrégat) ; 22 en détail par fichier (écart de comptage, voir §2) | 6 fichiers |

`public/static/app.js` : 56 `localStorage`, 3 `sessionStorage`, 2 `indexedDB` (69/16/17 en comptage insensible à la casse, qui inclut commentaires et graphies différentes).
Ces chiffres comptent des **occurrences dans le code**, pas des clés distinctes ni des entrées réellement présentes dans un navigateur.

## 2. Répartition par fichier (localStorage / sessionStorage / indexedDB)

| Fichier (`public/static/` sauf mention) | localStorage | sessionStorage | indexedDB |
|---|---:|---:|---:|
| `app-v10.2.18.js` (non référencé par le template) | 56 | 5 | 2 |
| `app.js` (chargé) | 56 | 3 | 2 |
| `app/core/dashboard.js` (non référencé par le template) | 55 | 2 | 0 |
| `modules/palettisation.js` | 36 | 0 | 0 |
| `data/cache-service.js` | 18 | 0 | 0 |
| `utils/DatabaseManager.js` | 12 | 10 | 5 |
| `modules/double-zero-persistence.js` | 11 | 0 | 0 |
| `components/SaveStatusIndicator.js` | 10 | 7 | 6 |
| `utils/SaveMonitor.js` | 10 | 0 | 0 |
| `modules/aic-report.js` | 9 | 0 | 0 |
| `utils/d1-session.js` | 8 | 0 | 0 |
| `modules/kpi-patches.js` | 7 | 0 | 0 |
| `modules/hourly-reminder-settings.js` | 7 | 0 | 0 |
| `modules/custom-downtime-causes.js` | 6 | 0 | 0 |
| `modules/performance-monitor.js` | 6 | 0 | 0 |
| `core/app-context.js` | 6 | 0 | 0 |
| `modules/detached-chart.js` | 5 | 0 | 0 |
| `modules/production-chart.js` | 5 | 0 | 0 |
| `modules/system-diagnostic.js` | 4 | 0 | 0 |
| `manual-tools-connector.js` | 4 | 0 | 0 |
| `modules/dashboard/dashboard-events.js` | 4 | 0 | 0 |
| `modules/hourly-reminder.js` | 3 | 0 | 0 |
| `core/production-sync.js` | 3 | 5 | 4 |
| `core/4-layer-save-system.js` | 3 | 0 | 1 |
| `reset-cache.html` (page de debug) | 2 | 6 | 0 |
| 6 autres fichiers (total 31 fichiers) | (complément) | (complément) | (complément) |
| **Total** | **354** | **41** | **20** (agrégat) |

Note : le détail par fichier des `indexedDB` listés ci-dessus totalise 22 occurrences (6+6+5+2+2+1) alors que l'agrégat du script donne 20 : écart de périmètre non résolu ; retenir l'ordre de grandeur « ~20 occurrences, 6 fichiers ».

## 3. Clés littérales relevées

Occurrences dans le code (pas des valeurs) — motif `(localStorage|sessionStorage).(getItem|setItem|removeItem)('clé')` :

| Occurrences | Clé |
|---:|---|
| 9 | `controlPanelVisible` |
| 8 | `currentTeam` |
| 7 | `batchNumber`, `fabricationOrder`, `hourlyTarget` |
| 6 | `unprocessedMessages`, `fullscreen_preauthorized` |
| 3 | `palettisationData`, `hourlyReminderConfig` |
| 2 | `audit_session_id`, `authenticated`, `productionChartData`, `saveMonitor_dailyStats`, `persistent_downtimes`, `operator_name`, `_health_check`, `manualTraceability`, `cache-cleared-v1029`, `autoFixSaveData`, `showFormatChangeInReport`, `showReworkInReport`, `teams`, `manualProductionTargets` |
| 1 | `v1029-reloaded`, `currentDate`, `productionChartLastUpdate` |

Clés **non littérales** : variables `cacheKey`, `key`, `fullKey` (caches JSON, nettoyage par date dans `app.js` l. 2949-2978, `data/cache-service.js` l. 71/118, `core/app-context.js` l. 132) — préfixes exacts non résolus dans cette analyse.

IndexedDB (noms relevés dans le code) :
- `ProductionBackups` : `core/4-layer-save-system.js` l. 103 (`dbName`) et l. 405 (`indexedDB.open`), `components/SaveStatusIndicator.js` l. 2059 et 2968 ; store `snapshots` (`keyPath: 'id'`, `autoIncrement: true`) l. 2109.
- `ProductionDB` : `core/production-sync.js` l. 1636, store `production` (`keyPath: 'id'`) l. 1641.
- `__db_test__` : `utils/DatabaseManager.js` l. 413, store de test `test` l. 430.

## 4. Classification : données métier critiques vs préférences / caches

**Copies/brouillons de données métier (critiques pour la continuité, mais non source de vérité — la source est D1/D2)**
- `palettisationData` (palettisation), `persistent_downtimes` (arrêts persistés), `productionChartData` + `productionChartLastUpdate` (graphique), `saveMonitor_dailyStats` (statistiques de sauvegarde), `manualProductionTargets`, `manualTraceability`, `autoFixSaveData`, `unprocessedMessages`, `batchNumber`, `fabricationOrder`, `hourlyTarget`, `teams`, `hourlyReminderConfig`.
- Snapshots complets de production/justifications : IndexedDB `ProductionBackups` (store `snapshots`) et `ProductionDB` (store `production`) — cf. `core/4-layer-save-system.js`, `components/SaveStatusIndicator.js`, `core/production-sync.js` (architecture « 4 couches » : LocalStorage + SessionStorage + IndexedDB + D1).
- `double-zero-persistence.js` (11 réf. `localStorage`) : persistance locale des valeurs « 00 » et justifications.

**Préférences d'interface / état d'affichage**
- `controlPanelVisible`, `currentTeam`, `currentDate`, `showFormatChangeInReport`, `showReworkInReport`, `fullscreen_preauthorized`.

**Identité / traçabilité**
- `audit_session_id` (identifiant de session d'audit), `operator_name` (nom d'opérateur saisi localement), `authenticated` (drapeau hérité, `sessionStorage` ; l'authentification n'en dépend plus dans `app.js` — session serveur par cookie `hmed_session` HttpOnly).
- **Aucun mot de passe, jeton ou identifiant d'authentification n'est stocké** par `app.js` ni `modules/cosmetic-ai-chat.js` (vérifié par `tests/unit/frontend-hardening.test.js`).

**Debug / caches techniques**
- `_health_check`, `cache-cleared-v1029`, `v1029-reloaded`, caches JSON nettoyés par date (`app.js` l. 2949-2978).

## 5. Stratégie d'isolation et de migration (proposition, non implémentée)

1. **Source de vérité** : ne jamais faire de `localStorage`/`sessionStorage` la source de vérité ; en cible desktop offline, la source est SQLite locale (ex. `better-sqlite3`) derrière l'API locale ; le stockage navigateur reste cache/brouillon.
2. **Séparer les domaines** : (a) préférences UI ; (b) brouillons métier avec TTL et purge après acquittement serveur ; (c) snapshots IndexedDB exportables/importables en JSON ; (d) aucun secret (cookie HttpOnly ou coffre OS en desktop).
3. **Namespacer et versionner** : préfixe unique par domaine et version (ex. `hmed.v1.<domaine>.<clé>`) ; éviter les clés globales (`teams`, `currentTeam`, `authenticated`).
4. **Migration** : lire les anciennes clés listées au §3, écrire les nouvelles, conserver une double lecture puis supprimer après validation ; purge des JSON corrompus (déjà faite dans `app.js` l. 2978) ; recenser les clés dynamiques avant bascule.
5. **Origine stable** : en WebView/Electron, fixer le port local (origine `http://127.0.0.1:<port>` constante) pour ne pas perdre le stockage entre versions ; sinon déplacer les données vers SQLite via IPC.

## 6. Limites

- Comptages = occurrences de code, pas de clés distinctes ni de volumétrie réelle (aucune inspection d'un navigateur ou d'un profil utilisateur).
- Les clés calculées (`cacheKey`, `key`, `fullKey`) et les valeurs stockées n'ont pas été analysées.
- L'écart 20/22 sur `indexedDB` n'est pas résolu.
- Aucune donnée réelle D1/D2 ni sauvegarde locale n'a été consultée dans ce lot.
