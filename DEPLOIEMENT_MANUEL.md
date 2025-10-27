# 🚀 Guide de Déploiement Manuel - Cloudflare Pages (ch09)

## ⚠️ Problème Rencontré

Le token API fourni (`YdJeeTo-6UP14GO×yQ1eUp8uRg0VShQAaSl8PJm`) est **invalide** ou **incomplet**.

**Erreur Cloudflare** : `Invalid format for Authorization header [code: 6111]`

---

## ✅ Solution : Déploiement Manuel

### Option 1 : Déploiement via Dashboard Cloudflare (RECOMMANDÉ)

1. **Accédez au Dashboard Cloudflare** : https://dash.cloudflare.com/
2. **Allez dans Workers & Pages** → **ch09**
3. **Cliquez sur "Upload assets"** ou **"Create deployment"**
4. **Uploadez le dossier `dist`** complet :
   ```
   dist/
   ├── _worker.js
   ├── _routes.json
   ├── favicon.ico
   └── static/
   ```
5. **Cliquez sur Deploy**

### Option 2 : Obtenir un Vrai Token API

#### 📋 Comment obtenir un token API Cloudflare valide :

1. **Connectez-vous** : https://dash.cloudflare.com/
2. **Profil** (en haut à droite) → **API Tokens**
3. **Cliquez sur "Create Token"**
4. **Choisissez le template** : "Edit Cloudflare Workers"
5. **Ou créez un custom token avec** :
   - **Permissions** : 
     - `Account` → `Cloudflare Pages` → `Edit`
     - `User` → `User Details` → `Read`
   - **Account Resources** : Votre compte
6. **Copiez le token** (format : `xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx`)
7. **Utilisez ce token** avec la commande ci-dessous

#### 🔧 Commande de déploiement avec le vrai token :

```bash
cd /home/user/webapp

# Remplacez YOUR_REAL_TOKEN par votre vrai token API
export CLOUDFLARE_API_TOKEN='YOUR_REAL_TOKEN'

# Déployer
npx wrangler pages deploy dist --project-name ch09
```

---

## 📦 Build Actuel (v2.5.10)

✅ **Build réussi** : `dist/` est prêt pour le déploiement

**Contenu** :
- `_worker.js` (170.79 KB) - Application Hono compilée
- `_routes.json` - Configuration des routes
- `favicon.ico` - Icône du site
- `static/` - Tous les fichiers statiques (JS, CSS, images)

**Corrections incluses** :
- ✅ v2.5.9 : Fix persistance justifications arrêts
- ✅ v2.5.10 : Middleware UTF-8 pour fichiers statiques

---

## 🔍 Vérification du Token

Un token API Cloudflare valide ressemble à :
```
# INVALIDE (trop court, mauvais format)
YdJeeTo-6UP14GOXyQ1eUp8uRg0VShQAaSl8PJm

# VALIDE (exemple)
a1b2c3d4e5f6g7h8i9j0k1l2m3n4o5p6q7r8s9t0
```

Pour vérifier votre token :
```bash
export CLOUDFLARE_API_TOKEN='YOUR_TOKEN'
npx wrangler whoami
```

**Résultat attendu** :
```
 ⛅️ wrangler 4.42.0
Getting User settings...
👋 You are logged in with an API Token, associated with the email 'votre-email@example.com'.
┌──────────────────────┬──────────────────────────────────┐
│ Account Name         │ Account ID                        │
├──────────────────────┼──────────────────────────────────┤
│ Votre Compte         │ abc123...                         │
└──────────────────────┴──────────────────────────────────┘
```

---

## 🎯 Résumé des Étapes

### Méthode Rapide (Dashboard) :
1. ✅ Build déjà fait : `npm run build` → `dist/`
2. ⏭️ Allez sur https://dash.cloudflare.com/
3. ⏭️ Workers & Pages → **ch09** → Upload `dist/`
4. ✅ Deploy

### Méthode CLI (si vous avez le vrai token) :
1. ✅ Build déjà fait
2. ⏭️ Obtenez votre vrai token API depuis Cloudflare Dashboard
3. ⏭️ `export CLOUDFLARE_API_TOKEN='VOTRE_VRAI_TOKEN'`
4. ⏭️ `npx wrangler pages deploy dist --project-name ch09`
5. ✅ Deploy

---

## 📞 Besoin d'Aide ?

Si vous ne trouvez pas votre token API ou avez des questions :
- Vérifiez le Dashboard Cloudflare : https://dash.cloudflare.com/
- Documentation tokens : https://developers.cloudflare.com/fundamentals/api/get-started/create-token/
