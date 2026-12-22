# Décision d'identité cible — document d'aide à la décision

Statut : **à arbitrer par l'équipe**. Ce document ne tranche pas et ne met en œuvre aucun login. Il compare deux options pour protéger l'application H-MED après la remédiation 2026-12.

## Contexte actuel

- `src/middleware/auth.ts` contient déjà `requireAuth`, `requireRole(...roles)`, la vérification de session HMAC-SHA256 (`hmed_session`, cookie `HttpOnly; Secure; SameSite=Lax`) et la vérification cryptographique RS256 d'un JWT Cloudflare Access (`CF-Access-Jwt-Assertion`, JWKS, audience, émetteur, expiration).
- Toutes les routes `/api/*` sont protégées sauf `/api/health`, `/api/auth/me`, `/api/auth/logout`, `/api/auth/login` (exemption de chemin) et `/api/history/sync/auto` (authentifié par `CRON_SECRET`).
- `POST /api/auth/login` retourne actuellement **HTTP 501 « Connexion serveur non configurée »** : aucun mot de passe, aucune identité et aucun fournisseur n'ont été inventés.
- `public/static/login.html` est une page d'information sans formulaire ; `auth-check.js` interroge `GET /api/auth/me` et redirige vers cette page si la session n'est pas valide.
- Variables d'environnement lues par le middleware : `SESSION_SECRET`, `ACCESS_TEAM_DOMAIN`, `ACCESS_AUD`, `ACCESS_JWKS_URL` (optionnel), `ACCESS_ADMIN_EMAILS`, `ACCESS_DEFAULT_ROLE`.

## Option A — Cloudflare Access (recommandée)

L'application reste derrière Cloudflare Pages ; une application Access protège le domaine et injecte l'en-tête `CF-Access-Jwt-Assertion` sur chaque requête authentifiée. Le middleware JWT déjà livré vérifie la signature RS256 contre les clés JWKS de l'équipe, l'audience, l'émetteur et l'expiration, puis attribue le rôle `admin` si l'email figure dans `ACCESS_ADMIN_EMAILS`, sinon `ACCESS_DEFAULT_ROLE` (par défaut `operator`).

### Prérequis
- Le domaine de l'application est servi par Cloudflare (Pages `h-med` ou domaine personnalisé) et l'équipe dispose d'un compte Cloudflare Zero Trust.
- Créer une application Access (Self-hosted) pour le domaine, une politique d'accès nominative (emails/groupes ou fédération IdP existante), récupérer l'`AUD` (Application Audience) et le domaine d'équipe (`<equipe>.cloudflareaccess.com`).
- Définir `ACCESS_TEAM_DOMAIN`, `ACCESS_AUD`, `ACCESS_ADMIN_EMAILS`, `ACCESS_DEFAULT_ROLE` et `SELF_URL` dans l'environnement Pages ; définir `SESSION_SECRET` et `CRON_SECRET` via `wrangler pages secret put`.
- Vérifier que le proxy Access ajoute bien l'en-tête au Worker et que `/api/health` reste joignable pour la supervision (politique Access dédiée ou Bypass contrôlé pour ce seul chemin).
- Optionnel : tests d'intégration supplémentaires avec un JWKS local et une paire RS256 de test ; le rejet d'un en-tête invalide est déjà couvert par `tests/unit/security-auth.test.js`.

### Effort estimé
- Configuration Access, politiques, variables et validation : **0,5 à 1 jour** d'exploitation/ingénierie, sans nouveau code applicatif.
- Tests complémentaires JWKS/RS256 bout en bout : **0,5 jour** optionnel.
- Formation/communication utilisateurs : faible (redirection transparente vers la page de connexion Access).

### Impact sur `/api/auth/login` (actuellement 501)
- Aucun flux de login applicatif n'est nécessaire : l'authentification et la session sont gérées par Access. La route peut rester 501 (aucun client ne doit l'appeler) ou être remplacée ultérieurement par une redirection vers la page de connexion Access ; ce n'est pas requis pour fonctionner.
- `/api/auth/me` et `/api/auth/logout` restent utiles côté frontend ; la déconnexion Access peut être complétée par un lien vers `/<equipe>.cloudflareaccess.com/cdn-cgi/access/logout`.

### Impact sur les tests
- Les tests existants (`security-auth.test.js`, `security-http-hardening.test.js`, etc.) restent valides : le middleware est déjà exercé en mode session et rejette un en-tête Access invalide.
- Ajouter idéalement un test d'intégration RS256 avec JWKS mocké (clé publique de test) et des cas audience/émetteur/expiration ; aucun test de mot de passe n'est nécessaire.
- Les tests E2E devront être exécutés derrière un contexte Access ou avec un en-tête de test signé.

## Option B — IdP interne (OIDC/SAML)

L'équipe héberge ou contracte un fournisseur d'identité (Keycloak, Entra ID, Okta, Auth0, etc.) et l'application devient une application cliente OIDC ou SAML. Le backend doit implémenter le flux de connexion, la validation des assertions, la création de session HMAC et la déconnexion.

### Prérequis
- Un fournisseur d'identité disponible, avec un tenant et des comptes nominatifs créés (aucun compte partagé).
- Enregistrement d'un client OIDC (client ID/secret ou PKCE) ou d'une application SAML (entity ID, ACS URL, certificat de signature), URLs de redirection/callback, politique de rôles (admin/opérateur).
- développements : route `GET/POST /api/auth/login` (redirection vers l'IdP ou initiation), route de callback, validation des jetons/assertions (signature, issuer, audience, nonce/state, expiration), mapping des rôles, émission de session via `createSessionToken` + `setSessionCookie`, logout RP-initiated, gestion des erreurs et redirections.
- Secrets supplémentaires : client secret OIDC ou certificats SAML, stockés via `wrangler pages secret put` (jamais dans le dépôt).

### Effort estimé
- Intégration OIDC : **3 à 5 jours** de développement + **1 à 2 jours** de tests/revue sécurité. SAML est généralement plus coûteux (**5 à 8 jours**) du fait de la gestion XML/certificats.
- Configuration IdP et création des comptes : **1 à 2 jours** côté équipe infrastructure.
- Maintenance : rotation des secrets/certificats IdP et veille sur les bibliothèques.

### Impact sur `/api/auth/login` (actuellement 501)
- La route devient le point d'entrée réel du login : redirection vers l'IdP, callback, création du cookie `hmed_session`, puis redirection vers `/`.
- `public/static/login.html` devra déclencher ce flux (bouton/lien vers `/api/auth/login`) au lieu d'afficher seulement la page d'information.

### Impact sur les tests
- Tests unitaires et d'intégration à ajouter : initiation de flux, validation state/nonce, vérification de signature OIDC/SAML, rôles, expiration, logout ; mocks IdP/JWKS nécessaires.
- Les tests de session HMAC existants restent valables pour la session applicative.

## Comparaison synthétique

| Critère | Option A — Cloudflare Access | Option B — IdP interne OIDC/SAML |
|---|---|---|
| Code à écrire | Quasi nul (middleware JWT déjà livré) | Flux login/callback/logout complet |
| Contrôle de l'identité | Bon, via politiques Access et IdP fédéré éventuel | Maximal, IdP choisi et maîtrisé |
| Effort initial | 0,5 à 1 jour (+0,5 test optionnel) | 4 à 10 jours selon OIDC/SAML |
| Coût opérationnel | Faible (service Cloudflare déjà utilisé) | Plus élevé (hébergement/contrat IdP, certificats, maintenance) |
| Délai de mise en production | Rapide | Plus long |
| Impact `/api/auth/login` | Reste 501 ou redirection Access optionnelle | Devient un flux applicatif complet |
| Impact tests | Faible ; ajout JWKS RS256 recommandé | Élevé : nombreux tests de flux et mocks IdP |
| Dépendance externe | Cloudflare Zero Trust (déjà présent) | Fournisseur IdP + Cloudflare |
| Risque principal | Configuration Access à valider (en-tête, audience, health check) | Surface d'attaque et complexité du flux applicatif |

## Recommandation à discuter

L'option A (Cloudflare Access) est recommandée pour minimiser le code, le délai et le risque de régression, le middleware JWT étant déjà présent et testé sur ses cas de rejet. L'option B reste pertinente si l'organisation impose un IdP interne, si elle veut une expérience de connexion intégrée entièrement maîtrisée ou si Cloudflare Access n'est pas contractuellement acceptable.

## Questions à trancher en réunion

1. Cloudflare Zero Trust est-il disponible et acceptable pour héberger l'authentification de l'application `h-med` ?
2. Qui administre les comptes nominatifs et la liste des administrateurs (`ACCESS_ADMIN_EMAILS`) ?
3. Quel IdP existe déjà dans l'organisation (fédération possible avec Access ou cible OIDC/SAML interne) ?
4. Faut-il conserver `/api/auth/login` (501 ou redirection) ou le retirer lors d'une PR ultérieure ?
5. Quel est le délai cible de remise en service pour les opérateurs, sachant que l'application est fermée aux API tant que l'identité n'est pas configurée ?
6. Pour l'option B, quel fournisseur, quel protocole (OIDC privilégié), quel niveau de test E2E et quelle politique de rotation des secrets IdP ?

**Décision : non prise dans le cadre de cette mission ; elle reste humaine.** Une fois l'option retenue, mettre à jour ce document avec la décision, la date, le responsable et les variables/commandes appliquées (sans aucune valeur de secret).
