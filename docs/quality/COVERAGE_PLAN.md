# Plan de couverture de tests — P1-COVERAGE-05

Document de planification (mission de clôture 2026-12). **Aucun test n'a été écrit et aucune configuration Jest n'a été modifiée dans cette mission.** Ce plan décrit la trajectoire pour rendre la couverture mesurable, pertinente et progressivement bloquante.

## 1. État actuel constaté

- **Couverture mesurée : 0 %** (0 / 10 413 lignes selon le rapport de couverture historique de l'audit ; le dernier `npm run test:coverage -- --runInBand` exécuté localement obtient 0 % avec 27 781 lignes dans le périmètre `collectCoverageFrom` actuel et se termine en exit 1 : seuils globaux 80 % non atteints + erreurs d'analyse Babel sur des fichiers legacy non testés).
- `npm test` (script `jest`) passe : 15 suites, 190 tests. Il **ne collecte pas** la couverture (`--coverage` absent, `collectCoverage` non activé dans `jest.config.cjs`).
- `npm run test:coverage` (`jest --coverage`) collecte mais échoue sur les seuils `branches/functions/lines/statements: 80` déclarés dans `jest.config.cjs`.
- `collectCoverageFrom` ne cible que `public/static/**/*.js` (hors `app.js` et `.min.js`) : **le backend TypeScript `src/` n'est pas instrumenté**. Les nouveaux tests de sécurité chargent le vrai code TS via esbuild (`tests/helpers/ts-loader.cjs`), hors transformation Jest, donc leur exécution n'alimente pas la couverture Jest.
- Les 6 suites de tests antérieures sont majoritairement des mocks autonomes ; les 9 suites de sécurité ajoutées par la remédiation exercent le vrai worker Hono avec un faux binding D1 (`tests/helpers/fake-d1.cjs`) mais ne sont pas comptées en couverture.

Conséquence : le chiffre « 0 % » ne signifie pas que rien n'est testé côté comportement, mais que la couverture n'est pas instrumentée sur le code réellement critique et que les seuils historiques ne sont appliqués par aucun gate CI.

## 2. Prérequis d'instrumentation (étape 0)

Avant de viser un pourcentage, rendre la mesure fiable :

1. Instrumenter `src/**/*.ts` et `src/**/*.tsx` : ajouter un transform Jest (par exemple `ts-jest` en ESM ou un transform esbuild communiquant la source map) ou collecter la couverture V8 sur le bundle exécuté par `tests/helpers/ts-loader.cjs`. Objectif : que les tests `security-*.test.js` alimentent réellement `coverage/lcov.info`.
2. Définir le périmètre de mesure : `src/**/*.ts{,x}` comme périmètre principal de sécurité/qualité ; les fichiers legacy `public/static/**/*.js` peuvent être suivis séparément (sans les mélanger avec le seuil backend tant que le refactor frontend P1-REFACTOR-03 n'est pas fait).
3. Exclure du calcul les fichiers non exécutables/générés : `public/static/vendor/**`, fichiers `.md`, backups, `src/routes/comments.ts` non monté, doublons commentés, `src/templates/**` placeholder.
4. Corriger les erreurs d'analyse Babel qui font échouer la collecte sur certains fichiers legacy (ou les exclure explicitement tant qu'ils ne sont pas repris dans P1-REFACTOR-03).
5. Ne pas activer le seuil global 80 % en CI avant les étapes 1–3 : il échouerait mécaniquement et masquerait les progrès. Le seuil par périmètre (voir ci-dessous) est le bon outil pendant la transition.

Effort indicatif étape 0 : **1 à 2 jours-homme**.

## 3. Cibles prioritaires (ordre imposé)

| Ordre | Périmètre | Fichiers / routes | Comportements à couvrir en priorité |
|---|---|---|---|
| 1 | Middleware d'authentification | `src/middleware/auth.ts` : `requireAuth`, `requireRole(...roles)`, `getAuthUser`, `createSessionToken`, `verifySessionToken`, `timingSafeEqualString` | 401 sans session, 403 rôle insuffisant, 200 admin, signature altérée, expiration, mauvais secret, cookie `HttpOnly; Secure; SameSite=Lax`, JWT Access invalide/non configuré, exemptions `/api/health`, `/api/auth/*`, cron |
| 2 | Routes d'injection SQL corrigées | `POST /api/emergency/cleanup-double-zero` (`src/index.tsx`), `POST /api/history/audit/rollback` (`src/routes/history.ts`) | payloads `x' OR '1'='1`, `'; DROP TABLE …`, liaison par placeholders `?` (bindings), rejet 400 avant SQL pour champ hors whitelist, rôles admin, colonnes D3 |
| 3 | Routes destructives / écriture | `POST /api/production/reset/:date`, `POST /api/production/sync/push` (`src/routes/production.ts`, `src/index.tsx`) | batch atomique reset + suppression `downtime_justifications` et `comments_store`, absence d'écriture sur colonnes supprimées 0029, 401/403, validation des payloads, last-write-wins de sync/push, 503/500 génériques |
| 4 | Routes de migration / initialisation | `/api/migration/*` (`src/routes/migrationRoutes.ts`), `/api/db-init`, `/api/db-migrate` (`src/index.tsx`), `/api/init/comments-table` | 410 par défaut derrière `ENABLE_LEGACY_D1_ROUTES`, activation explicite admin, appels DDL seulement avec flag, gestion d'erreurs `getErrorMessage`, absence de régression second doublon |
| 5 | Lecture D3 | `src/routes/productionFusionRoutes.ts` : `GET /api/production-fusion/:date` et `/all` | fusion `production_data` + `comments_store`, `justifications` JSON, `count`, données absentes, erreur D1 générique 500, cohérence des alias `is_justified`/`impact_*` après migration 0029 |

Les tests existants `tests/unit/security-auth.test.js`, `security-sql-injection.test.js`, `security-cron-secret.test.js`, `security-error-handling.test.js`, `security-http-hardening.test.js`, `security-rate-limit.test.js`, `security-d1-session.test.js`, `schema-reconciliation.test.js` et `duplicate-routes.test.js` constituent déjà une base comportementale pour les cibles 1, 2 et 4 ; ils devront être branchés sur l'instrumentation puis complétés (cas limites D1/D2, erreurs de bind, concurrence).

## 4. Trajectoire de seuils, horizons et efforts

Hypothèses : 1 développeur à mi-temps sur le chantier ; « seuil par étape » = seuil global appliqué au périmètre instrumenté `src/**` (les seuils par périmètre prioritaire sont plus élevés que la moyenne). Les seuils restent exprimés en lignes, branches, fonctions et instructions.

| Étape | Horizon indicatif | Cibles couvertes | Seuil global réaliste (`src/**`) | Seuil du périmètre prioritaire | Effort estimé | Critères de sortie |
|---|---|---|---:|---:|---:|---|
| 0 — Instrumentation | Sprint 0 (1–2 semaines) | Aucun nouveau test fonctionnel obligatoire ; mesure fiable | Mesure seule (aucun gate) | Mesure seule | 1–2 j | `npm run test:coverage` instrumente `src/**` et alimente `lcov.info` ; les 190 tests existants restent verts |
| 1 — Sécurité critique | Sprint 1 (2–3 semaines) | Cibles 1 + 2 (auth, SQLi) | **10 %** | **≥ 80 %** lignes/branches sur `src/middleware/auth.ts` et les deux handlers SQLi | 3–5 j | Seuil 10 % global bloquant ; tests 401/403/200, injections liées, rollback rejeté |
| 2 — Écritures & opérations | Sprint 2 (2–3 semaines) | Cibles 3 + 4 (reset, sync/push, migration/db-init/db-migrate) | **25 %** | **≥ 70 %** sur les handlers ciblés | 4–6 j | Seuil 25 % global ; tests batch reset, sync/push, flag legacy 410/activation |
| 3 — Lecture D3 & CRUD | Sprint 3–4 (3–4 semaines) | Cible 5 + lectures/écritures production, comments_store, justifications | **50 %** | **≥ 70 %** sur `productionFusionRoutes.ts` et `commentsStoreRoutes.ts` | 5–8 j | Seuil 50 % global ; cas D1/D2 absents, JSON, rôles, erreurs génériques |
| 4 — Consolidation 80 % | 1 à 2 mois (2 sprints) | Ensemble `src/**` + modules frontend critiques hors `app.js` | **80 %** (branches, fonctions, lignes, statements) | **≥ 80 %** sur tous les périmètres critiques | 8–12 j | Seuil 80 % rétabli dans `jest.config.cjs`, étape `test:coverage` bloquante en CI, rapport publié |

Effort total indicatif : **21 à 33 jours-homme** étalés sur environ 3 à 4 mois ; le chantier est long (ticket P1-COVERAGE-05) et ne doit pas bloquer les correctifs de sécurité immédiats.

## 5. Méthode recommandée

- **Tests d'intégration Hono** : privilégier `app.request()` (ou l'équivalent `worker.fetch(request, env, executionCtx)` utilisé par les tests actuels) contre les vraies routes Hono, sans tester les fonctions privées ni les détails d'implémentation. Exporter l'application Hono ou un adaptateur de test si nécessaire.
- **Mocks D1/D2** : utiliser un faux binding en mémoire qui enregistre les requêtes SQL préparées et les bindings (comme `tests/helpers/fake-d1.cjs`), retourne des résultats programmés (`first`, `all`, `run`, `batch`) et simule les pannes (throw). Aucun accès à une D1/D2 réelle en test unitaire/intégration.
- **Assertions comportementales** : code HTTP, enveloppe JSON (`success`, `error` générique), en-têtes (CSP, CORS, `Set-Cookie`, `Retry-After`, `x-d1-bookmark`), SQL préparé et bindings (vérifier qu'aucune entrée n'est concaténée), nombre d'appels D1, absence d'appels D1 avant rejet.
- **Cas limites systématiques** : non authentifié 401, rôle insuffisant 403, admin 200, corps invalide 400, base indisponible 503, erreur D1 générique 500 sans fuite de détail, payloads d'injection, chaînes vides/nulles, limites `limit` 0/1/1000/1001, expiration de session, en-tête Access invalide.
- **Pas de tests unitaires de fonctions privées** : les helpers internes ne sont testés qu'à travers les routes/middlewares publics ; les fonctions purement cryptographiques exportées (`timingSafeEqualString`, `createSessionToken`, `verifySessionToken`) peuvent être couvertes directement car elles font partie de l'API du module de sécurité.
- **Déterminisme et isolation** : chaque test crée ses propres faux D1/D2 et son propre `env` ; pas d'état partagé entre tests ; éviter les attentes de temps réelles (le middleware de rate limiting accepte des paramètres d'environnement).
- **CI** : une fois les étapes 1–3 atteintes, exécuter `npm run test:coverage` en job bloquant, publier le résumé et empêcher toute baisse du seuil atteint (ratchet). En attendant, `npm test` reste bloquant et la couverture est un rapport informatif.

## 6. Risques et dépendances

- Dépend de l'instrumentation `src/**` (étape 0) : sans elle, les tests de sécurité existants restent invisibles dans le pourcentage.
- Dépend de la décision produit sur P1-TYPES-02 et P1-REFACTOR-03 : refactorer `index.tsx` avant d'écrire trop de tests couplés au monolithe peut être contre-productif ; cibler d'abord les modules (`middleware/`, `routes/`) déjà séparés.
- Les erreurs Babel sur les fichiers frontend legacy peuvent bloquer `jest --coverage` ; les traiter ou les exclure explicitement du périmètre pour ne pas bloquer le backend.
- Les seuils sont des cibles de gestion ; ils ne remplacent pas la revue des tests (un test sans assertion ne prouve rien).
