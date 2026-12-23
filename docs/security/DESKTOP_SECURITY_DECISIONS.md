# Décisions de sécurité — H-MED Desktop V1

Date : 2026-12-23. Statut : décisions d'implémentation V1 (à ratifier par le sponsor/Qualité).

## 1. Périmètre réglementaire (V1 par défaut)

H-MED Desktop V1 est un outil de pilotage de production **non déclaré système réglementé** (BPF / Annexe 11 / 21 CFR Part 11) tant que Qualité et Direction n'ont pas qualifié formellement ce périmètre. Aucune revendication de conformité GMP, de signature électronique ou d'audit opposable n'est faite.

- Les triggers D2 (`migrations-d2/0004_nuclear_protection_triggers.sql`) empêchent `UPDATE`/`DELETE` via SQL, mais ne protègent pas contre un administrateur local, une restauration de sauvegarde ou une modification du fichier SQLite. **Ils ne constituent pas une preuve d'audit opposable sans identités nominatives, horodatage fiable et ancrage externe (WORM/serveur signé).**
- Si le client confirme un usage réglementé : appliquer l'option (b) avant tout pilote sur production réglementée — identités nominatives, rôles vérifiés côté moteur, journal append-only par acteur/heure/raison, politique de non-suppression, signatures électroniques, procédures de validation et archivage externe (lot séparé estimé +15–30 j).
- Option (c) refusée pour un usage réglementé : la conformité ne peut pas être repoussée après la mise en production d'un système déclaré réglementé.

## 2. Identités nominales (V1 ou lot séparé)

- V1 : compte administrateur local unique + rôles existants (`admin`/`operator`) ; les colonnes `operator_id`/`workstation` de l'audit D2 sont conservées pour la cible.
- Lot séparé (obligatoire si poste partagé ou multi-postes) : comptes applicatifs nominatifs (mot de passe individuel PBKDF2 salé, rôles, verrouillage automatique après inactivité, ré-authentification avant action admin), traçabilité par opérateur. Estimation +10–15 j.
- Poste Windows partagé : DPAPI/`safeStorage` chiffre pour le compte Windows et **n'isole pas** les opérateurs entre eux. Recommandation : comptes Windows nominatifs ; à défaut comptes applicatifs nominatifs, base sous `%PROGRAMDATA%` avec ACL, BitLocker obligatoire.

## 3. Chiffrement au repos

- SQLite/`better-sqlite3` n'est pas chiffré par défaut. V1 : **BitLocker (ou EFS) obligatoire** sur les postes ; base dans `%LOCALAPPDATA%\H-MED\data` (ou `%PROGRAMDATA%` si poste partagé), jamais dans OneDrive ni le dossier d'installation.
- SQLCipher : non retenu en V1 (coût de build natif et gestion de clé) ; à décider si une exigence de confidentialité au repos au-delà du disque chiffré est formulée.

## 4. Secrets locaux

- Aucun `SESSION_SECRET`, hash admin, `CRON_SECRET` ou clé Cloudflare n'est embarqué dans l'exécutable ou dans le dépôt. Les secrets Cloudflare existants sont considérés exposés et doivent être rotés selon `docs/security/SECRET_ROTATION_PLAYBOOK.md`.
- Au premier lancement desktop : génération locale de `SESSION_SECRET` (32 octets aléatoires) et provisionnement du hash admin (PBKDF2-SHA256 salé) ; stockage chiffré via Electron `safeStorage`/DPAPI dans `desktop/security/secrets.cjs`. Si `safeStorage` est indisponible, refus explicite (pas de repli en clair).
- Aucun log ne contient jeton, cookie, mot de passe ou clé.

## 5. IA et réseau

- IA hors ligne : **hors V1**, désactivée par défaut avec message explicite. Le handler `POST /api/ai-suggestions` répond localement, de façon déterministe, sans appel externe (`offline: true`, `suggestions: []`).
- `https://api.duckduckgo.com` est retiré du code frontend et de la CSP (`connect-src 'self'`). Le moteur réseau (`desktop/network/worker.cjs`) est un `utilityProcess` séparé, désactivé par défaut, sans écriture SQLite directe.
- Un LLM local éventuel est un changement de périmètre majeur (+20–40 j minimum, modèle plusieurs Go, RAM/VRAM à qualifier, licence) ; il ne fait pas partie de V1.

## 6. CSP / XSS : état résiduel V1

- Fait : `eval()` legacy retiré de `app.js` ; `'unsafe-eval'` retiré de `src/middleware/security.ts` et `public/_headers` ; hôte externe DuckDuckGo retiré.
- Résiduel assumé et budgété séparément : `'unsafe-inline'` reste nécessaire aux scripts/handlers inline du template et de `app.js` ; de nombreux `innerHTML` legacy subsistent. Un helper d'échappement `public/static/utils/html-escape.js` est fourni et les points critiques doivent être migrés vers `textContent`/DOM API (budget refactor séparé 22–35 j, hors V1). Le renderer Electron reste sandboxé, `contextIsolation: true`, `nodeIntegration: false` ; le preload expose une surface minimale.

## 7. Mode local loopback

- Mode local : `LOCAL_MODE='true'` dans l'environnement du moteur local ; `SELF_URL` Cloudflare est ignoré pour la vérification d'`Origin` (origine de la requête loopback utilisée) ; le cookie `hmed_session` reste `HttpOnly; SameSite=Lax` et perd le flag `Secure` uniquement sur HTTP loopback explicite (`LOCAL_MODE=true`). En mode web HTTPS, `Secure` est conservé.
- Le comportement réel du cookie sur `http://127.0.0.1:<port>` dans Chromium/Electron doit être vérifié par le spike E2E (Electron absent de l'environnement de cette session) ; tests de contrat Hono ajoutés.
- Jeton local 256 bits par lancement, comparaison à temps constant, `Host`/`Origin` contrôlés, aucun CORS, écoute `127.0.0.1` uniquement.

## 8. Données historiques

- Le backup legacy (`webapp/backups/local_backup.db`, 45 056 octets, 16 lignes `production_backup`, 1 justification, 1 snapshot) est un fixture de fumée incomplet, absent du nouveau clone. Les D1/D2 actuelles ne contiennent pas l'historique complet. Aucune donnée n'est inventée.
- Procédure : inventaire read-only D1/D2 (comptages, min/max dates, volumes, checksums SHA-256), exports gelés, staging, dry-run d'import, rapprochement compteurs/sommes/intégrité, sauvegarde avant bascule. Sans export fiable : pas de cutover, pilote sur base vierge uniquement.