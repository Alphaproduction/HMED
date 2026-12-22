# Décision d'identité — authentification native H-MED

Statut : **décision prise le 2026-12-22** — abandon de Cloudflare Zero Trust/Access au profit d'une authentification native gratuite, sans carte bancaire ni dépendance externe.

## Décision retenue

L'application `https://h-med.pages.dev` utilise **uniquement l'authentification serveur native** :

- un mot de passe administrateur unique et fort ;
- son hash **PBKDF2-SHA256 salé** stocké exclusivement dans le secret Worker `ADMIN_PASSWORD_HASH` ;
- la session signée HMAC-SHA256 existante (`hmed_session`, cookie `HttpOnly; Secure; SameSite=Lax`) et les middlewares `requireAuth` / `requireRole` déjà présents.

Cloudflare Access et le fournisseur One-time PIN ne sont plus utilisés. L'activation de Zero Trust, même sur l'offre gratuite, exigeait une page de paiement et un moyen de règlement ; ce prérequis est incompatible avec la contrainte « zéro coût, zéro carte bancaire ». Le chemin de vérification RS256/`CF-Access-Jwt-Assertion` a été retiré du code : seule la session native fait autorité.

## Fonctionnement

### 1. Connexion administrateur — `POST /api/auth/login`

- Corps JSON attendu : `{ "password": "..." }` (schéma Zod strict, chaîne de 1 à 1024 caractères).
- **Vérification d'origine** : l'en-tête `Origin` doit correspondre à l'origine de `SELF_URL` si définie, sinon à l'origine de la requête ; sinon réponse `403` générique `Requête refusée`.
- **Mot de passe** : comparaison du mot de passe fourni avec `ADMIN_PASSWORD_HASH` via PBKDF2-SHA256 (100 000 itérations par défaut, sel de 16 octets aléatoires, clé dérivée de 32 octets, comparaison à temps constant des octets). Bornes défensives : 10 000 à 600 000 itérations ; format ou hash invalide → échec fermé.
- **Format du secret `ADMIN_PASSWORD_HASH`** : `pbkdf2-sha256$<iterations>$<sel_base64url>$<hash_base64url>`. Le secret est défini uniquement via `wrangler pages secret put ADMIN_PASSWORD_HASH --project-name h-med` (ou le dashboard Cloudflare) ; aucune valeur en clair dans le dépôt, les logs, les tests ou les réponses.
- **Rate limiting dédié par IP** : en-tête `CF-Connecting-IP` (repli `X-Forwarded-For`), limite par défaut **5 tentatives par 15 minutes** (`LOGIN_RATE_LIMIT_MAX_ATTEMPTS`, `LOGIN_RATE_LIMIT_WINDOW_SECONDS`), réponse `429` avec `Retry-After`. Implémentation en mémoire par isolate Workers : protection contre le brute-force sur un isolate, non distribuée entre isolates (limite documentée ; un stockage partagé KV/Durable Object serait nécessaire pour une garantie globale).
- **Messages génériques** : `401 Échec de la connexion` (mauvais mot de passe), `400 Requête invalide` (corps malformé), `403 Requête refusée` (origine), `429 Trop de tentatives, réessayez plus tard`, `503 Connexion indisponible` (secret absent/malformé ou émission de session impossible). Aucun détail de hash, de configuration ou de pile n'est renvoyé au client ; les logs serveur ne contiennent jamais le mot de passe, le hash ou le cookie.
- **Session émise en cas de succès** : jeton HMAC-SHA256 `hmed_session` avec `sub: "admin"`, `role: "admin"`, durée de vie 8 heures (`DEFAULT_SESSION_TTL_SECONDS = 28800`), cookie `HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=28800`. Réponse `200 : { "success": true, "user": { "sub": "admin", "role": "admin", "via": "session" } }`.

### 2. Page de connexion

`public/static/login.html` est remplacée par un formulaire simple :

- champ **« Mot de passe administrateur »** (`type="password"`, `autocomplete="off"`) ;
- bouton **« Se connecter »** ;
- appel asynchrone `fetch('/api/auth/login', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ password }) })` ;
- message d'erreur générique, champ vidé après tentative, redirection vers `/` en cas de succès ;
- **aucun stockage côté client** : ni `localStorage`, ni `sessionStorage`, ni cookie écrit en JavaScript. `public/static/auth-check.js` ne stocke plus de `returnUrl` en `sessionStorage` ; le cookie de session est géré uniquement par le navigateur via `Set-Cookie` serveur.

### 3. Rôles et routes protégées

- La session administrateur porte le rôle `admin` ; les opérateurs futurs garderont le rôle `operator` et les sessions HMAC existantes restent valides.
- `requireAuth` s'applique à toutes les routes `/api/*` hors exemptions (`/api/health`, `/api/auth/me`, `/api/auth/login`, `/api/auth/logout`, synchronisation cron par `CRON_SECRET`).
- `requireRole('admin')` protège les routes destructives, de migration, de debug et de sauvegarde : sans session → `401` ; session `operator` → `403` ; session `admin` → accès autorisé. Les routes destructives restent donc inaccessibles sans session administrateur valide.
- `/api/auth/logout` répond `200`, supprime le cookie (`Max-Age=0`, mêmes attributs `HttpOnly; Secure; SameSite=Lax`) ; `/api/auth/me` redevient `401` sans cookie. La session étant un jeton HMAC sans état serveur, un jeton volé resterait valide jusqu'à expiration s'il était rejoué hors navigateur ; la rotation de `SESSION_SECRET` invalide toutes les sessions.

## Variables et exploitation

| Variable / secret | Rôle | Statut |
|---|---|---|
| `ADMIN_PASSWORD_HASH` | Hash PBKDF2-SHA256 salé du mot de passe administrateur | Secret Worker à définir via `wrangler pages secret put ADMIN_PASSWORD_HASH --project-name h-med` ; ne jamais commiter |
| `SESSION_SECRET` | Clé HMAC-SHA256 des cookies `hmed_session` | Secret Worker existant (déjà roté) |
| `SELF_URL` | Origine publique attendue pour la vérification `Origin` (optionnelle, repli sur l'origine de la requête) | Variable Pages, ex. `https://h-med.pages.dev` |
| `LOGIN_RATE_LIMIT_MAX_ATTEMPTS` | Nombre maximal de tentatives par IP (défaut 5) | Variable Pages optionnelle |
| `LOGIN_RATE_LIMIT_WINDOW_SECONDS` | Fenêtre de rate limiting en secondes (défaut 900) | Variable Pages optionnelle |
| `ACCESS_*` | Ancienne vérification Cloudflare Access | **Retirées du code** ; inutiles avec la solution native |

Provisionnement du hash (hors ligne, jamais dans un log) : appeler `createAdminPasswordHash(motDePasseFort)` depuis `src/middleware/auth.ts` avec les paramètres par défaut, puis fournir le hash au secret `ADMIN_PASSWORD_HASH`. Ne pas conserver le mot de passe en clair dans le dépôt, un fichier ou un message.

## Vérifications et tests

- Nouvelle suite `tests/unit/security-admin-login.test.js` : 12 tests — hash PBKDF2 salé et vérification, succès avec session admin et accès `/api/auth/me`, route destructive admin autorisée / anonyme 401, mauvais mot de passe 401 générique sans cookie, origine absente ou étrangère 403, corps invalide 400, secret absent/malformé 503, logout + cookie `Max-Age=0` + `/api/auth/me` 401, brute force 429 + `Retry-After` puis autre IP autorisée, page de connexion et absence de stockage client.
- Suite existante `tests/unit/security-auth.test.js` mise à jour : l'en-tête `CF-Access-Jwt-Assertion` est ignoré et seule la session native authentifie.
- `npx tsc --noEmit` : 0 erreur.
- `npm test -- --runInBand` : **16 suites, 202 tests passés**.
- `npx vite build` : exit 0.

## Limites et évolutions

- Un seul compte administrateur (mot de passe unique) ; l'ajout d'opérateurs nominatifs multiples nécessiterait une table d'utilisateurs et des mots de passe individuels (option gratuite ultérieure).
- Rate limiting en mémoire par isolate, non distribué ; un rate limit global nécessiterait KV/Durable Object ou Cloudflare Rate Limiting.
- Le cookie de session est sans état : le logout efface le cookie côté navigateur mais ne révoque pas un jeton déjà volé avant son expiration ; utiliser une durée de vie courte et la rotation de `SESSION_SECRET` en cas d'incident.
- Aucun coût, aucune carte bancaire, aucun fournisseur d'identité externe, aucun identifiant stocké côté client.