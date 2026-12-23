# Playbook de rotation des secrets — H-MED

Document opérationnel préparé pendant la remédiation 2026-12. **Aucune valeur de secret n'est reproduite ici.** Aucune rotation n'a été exécutée.

## Principes

- **La rotation n'attend PAS la purge d'historique git.** Les secrets exposés doivent être remplacés immédiatement, même si `core`, les anciens commits et le remote contiennent encore les anciennes valeurs. La purge (`scripts/purge-history.sh`) est une mesure d'hygiène distincte, à planifier avec l'équipe.
- Considérer comme exposés tous les secrets présents dans l'environnement qui a produit le `core` (mémoire Wrangler/Node) : voir l'audit masqué dans `REMEDIATION_REPORT.md`.
- Ne jamais écrire une valeur de secret dans le dépôt, un ticket, un log, une capture d'écran ou un fichier de test. Utiliser un gestionnaire de mots de passe / coffre-fort d'équipe.
- Après rotation, l'ancienne valeur doit être révoquée, pas seulement remplacée.
- Ordre recommandé : (1) secrets exposés dans le core dump, (2) `CRON_SECRET`, (3) `SESSION_SECRET`, (4) mot de passe partagé.

## Inventaire et ordre de rotation

| Ordre | Secret / identifiant | Exposition identifiée | Impact si compromis | Rotation |
|---|---|---|---|---|
| 1 | Jeton API Cloudflare (`CLOUDFLARE_API_TOKEN`, `CF_API_TOKEN`, clés API, `CLOUDFLARE_ACCOUNT_ID` associé) | Core dump (variables et affectations détectées) | Accès à la gestion Cloudflare (Pages, Workers, D1, secrets) | Révoquer le jeton, en créer un nouveau à privilèges minimaux, mettre à jour les porteurs (GitHub Actions, Pages/Worker) |
| 1 | Clés privées (`EC PRIVATE KEY` détectée dans le core ; toute autre clé de l'environnement) | Core dump (bloc PEM complet) | Usurpation TLS/service, signature, accès aux systèmes liés | Identifier l'émetteur, révoquer, régénérer, redéployer |
| 1 | Jetons Bearer, cookies et sessions en mémoire | Core dump (en-têtes, cookies, jetons) | Réutilisation de sessions actives | Invalider les sessions (rotation `SESSION_SECRET`, révocation des sessions Access/IdP) et révoquer les jetons émis |
| 2 | `CRON_SECRET` | Ancienne constante dans le code et `wrangler.jsonc` ; forme présente dans le core | Déclenchement non autorisé de `/api/history/sync/auto` : synchronisation D1→D2 et purge D1 > 7 jours | `wrangler pages secret put CRON_SECRET` (ou `wrangler secret put`) puis mise à jour du planificateur |
| 3 | `SESSION_SECRET` | Secret de signature des cookies de session (`hmed_session`) ; à définir pour la première fois si absent | Falsification de session si divulgué | `wrangler pages secret put SESSION_SECRET` (ou `wrangler secret put`) |
| 4 | Mot de passe partagé retiré de `login.html` (et ancien compte partagé) | Ancienne page publique `public/static/login.html`, historique git ; identifiant aussi présent dans d'anciens scripts | Connexion avec un compte partagé unique | Rotation côté fournisseur d'identité puis suppression du compte partagé au profit de comptes nominatifs |

## 1. Jetons API Cloudflare, cookies et clés privées exposés dans le core dump (priorité 1)

### Impact
Le core dump contient des traces mémoire d'un processus d'outillage Cloudflare : un bloc PEM `EC PRIVATE KEY`, des valeurs de type jeton Bearer, des variables `CLOUDFLARE_API_TOKEN`/clés API et des cookies/sessions. Toute valeur active au moment de la capture doit être considérée comme compromise.

### Procédure de rotation
1. Se connecter au tableau de bord Cloudflare avec un compte administrateur (hors environnement compromis).
2. Révoquer l'ancien jeton API Cloudflare (Profil → API Tokens → Roll/Delete) et les clés API globales s'il en existe. Créer un nouveau jeton limité aux permissions strictement nécessaires (Cloudflare Pages:Edit, D1:Edit si utile) et aux comptes/zones requis.
3. Mettre à jour les porteurs du jeton : secret GitHub `CLOUDFLARE_API_TOKEN` (et `CLOUDFLARE_ACCOUNT_ID` si changé), secrets Pages/Worker via la commande ci-dessous. Ne jamais commiter la valeur.
4. Remplacer `CLOUDFLARE_API_TOKEN` dans le tableau de bord Pages (Settings → Environment variables) ou via :
   ```bash
   npx wrangler pages secret put CLOUDFLARE_API_TOKEN --project-name h-med
   ```
5. Identifier l'émetteur du bloc `EC PRIVATE KEY` (certificat TLS du domaine, clé de service, clé SSH de déploiement ou clé interne d'un outil). Révoquer/révoquer le certificat auprès de l'émetteur, générer une nouvelle paire de clés dans un HSM/coffre, redéployer le certificat ou le service consommateur. Ne jamais réutiliser l'ancienne clé.
6. Invalider les sessions et jetons présents en mémoire : rotation de `SESSION_SECRET` (section 3), révocation des sessions Cloudflare Access/IdP actives, rotation des jetons applicatifs concernés.

### Vérification post-rotation
- `npx wrangler whoami` et `npx wrangler pages deployment list --project-name h-med` réussissent avec le nouveau jeton ; l'ancien jeton retourne `Authentication error` / 401 sur l'API Cloudflare.
- Le certificat/service utilisant la nouvelle clé présente la nouvelle empreinte ; l'ancien certificat est listé comme révoqué.
- Les anciennes sessions/cookies ne sont plus acceptés (`/api/auth/me` retourne 401).

### Rollback
- Conserver l'ancien jeton dans un coffre scellé uniquement le temps du basculement ; en cas d'échec de déploiement uniquement, restaurer l'ancien secret dans le porteur concerné puis corriger. Après compromission confirmée, ne pas revenir à l'ancien jeton : émettre un nouveau jeton de secours.
- Pour une clé privée compromise, le rollback vers l'ancienne clé est interdit ; basculer vers une seconde clé saine pré-générée.

## 2. `CRON_SECRET`

### Impact
Protège `POST /api/history/sync/auto` (et `/api/production/history/sync/auto`) : sans secret correct, la route retourne 401. Une valeur compromise permettrait à un tiers de déclencher la synchronisation D1→D2 et la purge des données D1 de plus de 7 jours.

### Procédure de rotation
1. Générer une valeur aléatoire robuste (≥ 32 octets) dans un coffre-fort, par exemple `openssl rand -base64 48` (ne pas l'afficher dans un terminal partagé ni la coller dans un ticket).
2. Définir le secret côté Cloudflare Pages (projet `h-med`) — commande exacte, la valeur est demandée interactivement et n'apparaît pas dans l'historique :
   ```bash
   npx wrangler pages secret put CRON_SECRET --project-name h-med
   ```
   Pour un Worker classique : `npx wrangler secret put CRON_SECRET`.
3. Mettre à jour l'en-tête `X-Cron-Secret` du planificateur externe (planificateur local H-MED ou équivalent) avec la nouvelle valeur, sans changer l'URL ni la planification.
4. Vérifier qu'aucune ancienne valeur ne subsiste dans `wrangler.jsonc`, le code ou la documentation (déjà retirées dans la remédiation).

### Vérification post-rotation
- Un appel de synchronisation sans en-tête ou avec l'ancienne valeur retourne HTTP 401.
- Un appel avec la nouvelle valeur retourne HTTP 200 (`success: true`) ; vérifier les métadonnées de synchronisation D2 et l'absence de purge inattendue.
- Le test automatisé `tests/unit/security-cron-secret.test.js` couvre le comportement fail-closed et la comparaison à temps constant.

### Rollback
- En cas d'échec du planificateur après changement, remettre l'ancienne valeur dans le coffre puis `npx wrangler pages secret put CRON_SECRET --project-name h-med` et restaurer l'en-tête du planificateur. Si l'ancienne valeur est compromise, ne pas la restaurer : utiliser une nouvelle valeur et corriger le planificateur.

## 3. `SESSION_SECRET`

### Impact
Signe les cookies de session `hmed_session` (HMAC-SHA256, `HttpOnly; Secure; SameSite=Lax`, TTL 8 h). La rotation invalide toutes les sessions existantes et oblige chaque utilisateur à obtenir une nouvelle session via le mécanisme d'identité retenu (Cloudflare Access ou IdP). En mode Cloudflare Access, le JWT Access est vérifié indépendamment de `SESSION_SECRET` ; le secret reste requis pour le mode session HMAC et les endpoints de session.

### Procédure de rotation
1. Générer une valeur aléatoire robuste (≥ 32 octets) dans le coffre-fort.
2. Définir le secret :
   ```bash
   npx wrangler pages secret put SESSION_SECRET --project-name h-med
   ```
   Pour un Worker classique : `npx wrangler secret put SESSION_SECRET`.
3. Prévenir les utilisateurs : les sessions existantes seront invalidées (déconnexion de fait).
4. Si le login applicatif est utilisé, redémarrer/redéployer si nécessaire pour que le nouveau binding soit pris en compte, puis réémettre les sessions via le flux d'identité validé.

### Vérification post-rotation
- Un cookie `hmed_session` émis avant rotation retourne 401 sur `GET /api/auth/me` et les autres routes protégées.
- Un jeton émis après rotation avec `createSessionToken` (ou via le flux d'identité) est accepté ; `GET /api/auth/me` retourne 200 avec le rôle attendu.
- `/api/health` reste accessible sans session ; les routes destructives restent 403 pour un rôle non-admin.

### Rollback
- Un rollback de `SESSION_SECRET` vers l'ancienne valeur réactiverait les anciens cookies (à éviter si le secret est compromis). En cas de simple erreur opérationnelle, remettre l'ancienne valeur depuis le coffre et redéployer ; sinon générer une nouvelle valeur. Les tests `security-auth.test.js` couvrent signature altérée, expiration, mauvais secret et rôles.

## 4. Mot de passe partagé retiré de `login.html` et compte partagé

### Impact
L'ancien mot de passe partagé était lisible dans la page publique de connexion et dans l'historique git ; il permettait d'obtenir le rôle « Production H-MED » côté client. Le compte partagé doit être considéré comme compromis et ne doit plus être utilisé.

### Procédure de rotation
1. Dans le fournisseur d'identité cible (ou le fournisseur du compte partagé), révoquer le mot de passe et l'ensemble des sessions du compte partagé.
2. Supprimer ou désactiver définitivement le compte partagé (aucun mot de passe de remplacement partagé).
3. Créer des comptes nominatifs pour chaque opérateur/administrateur, avec rôles adaptés (opérateur vs admin). L'authentification doit être servie par le mécanisme retenu (voir `AUTH_DECISION.md`).
4. Vérifier que `public/static/login.html`, `test-alerts.js` et `test-api.sh` ne contiennent plus de valeur d'identifiant (déjà retirées ; les scripts lisent `HMED_TEST_USERNAME`/`HMED_TEST_PASSWORD` depuis l'environnement).

### Vérification post-rotation
- Toute tentative avec l'ancien mot de passe ou l'ancien compte échoue côté fournisseur d'identité.
- Les nouveaux comptes nominatifs s'authentifient et obtiennent le rôle attendu ; un compte opérateur ne peut pas appeler les routes admin (403).
- `git grep` sur `HEAD` ne trouve aucune occurrence de l'ancien mot de passe ni de l'ancien identifiant de compte.

### Rollback
- Après compromission, ne pas réactiver l'ancien compte partagé. En cas de difficulté de migration, créer un compte nominatif de secours à privilèges limités avec rotation immédiate, ou basculer temporairement sur une politique Cloudflare Access restrictive (liste nominative).

## 5. Séquencement recommandé et journal

| Étape | Action | Fait (date/heure) | Opérateur | Preuve de vérification |
|---|---|---|---|---|
| 1 | Révoquer/remplacer jeton API Cloudflare, clés privées, sessions/jetons exposés dans le core | | | |
| 2 | Faire tourner `CRON_SECRET` et mettre à jour le planificateur | | | |
| 3 | Faire tourner `SESSION_SECRET` (invalidation de toutes les sessions) | | | |
| 4 | Révoquer/supprimer le compte partagé et créer les comptes nominatifs | | | |
| 5 | (Séparé, planifié) Purge d'historique git — ne conditionne pas les étapes 1 à 4 | | | |

Rappel final : **la rotation n'attend pas la purge d'historique git**. La purge ne remplace jamais une rotation ; elle réduit seulement l'exposition résiduelle des anciennes valeurs.
