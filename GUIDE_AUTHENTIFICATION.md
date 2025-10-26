# 🔐 GUIDE D'AUTHENTIFICATION H-MED INDUSTRIAL PRODUCTION

**Version**: 1.4.45  
**Date**: 25 Octobre 2025  
**Application**: H-MED Industrial Production - Système MES

---

## 🎯 VUE D'ENSEMBLE

Le système d'authentification protège l'accès à l'application H-MED Industrial Production. Tous les utilisateurs doivent se connecter avant d'accéder au tableau de bord.

---

## 🌐 ACCÈS À LA PAGE DE CONNEXION

### URLs
- **Page de Connexion**: https://3000-ikn7injn3r60nl3htchs1-cc2fbc16.sandbox.novita.ai/static/login.html
- **Application** (redirige vers login si non connecté): https://3000-ikn7injn3r60nl3htchs1-cc2fbc16.sandbox.novita.ai

---

## 🔑 IDENTIFIANTS PAR DÉFAUT

### Administrateur
- **Identifiant**: `admin`
- **Mot de passe**: `admin123`
- **Rôle**: Administrateur (accès complet)

### Opérateur
- **Identifiant**: `operateur`
- **Mot de passe**: `operateur123`
- **Rôle**: Opérateur de production

### Superviseur
- **Identifiant**: `superviseur`
- **Mot de passe**: `super123`
- **Rôle**: Superviseur d'équipe

### Démonstration
- **Identifiant**: `demo`
- **Mot de passe**: `demo`
- **Rôle**: Compte de démonstration

---

## 📋 FONCTIONNALITÉS

### ✅ Authentification Sécurisée
- Vérification des identifiants côté client (JavaScript)
- Session storage pour maintenir la connexion
- Protection de toutes les pages de l'application

### ✅ Interface Utilisateur
- **Logo H-MED** intégré dans la page de connexion
- **Design professionnel** avec gradient bleu/violet
- **Animations fluides** et feedback visuel
- **Responsive** : Fonctionne sur mobile, tablette et desktop

### ✅ Fonctions de Sécurité
- **Toggle mot de passe** : Afficher/masquer le mot de passe
- **Se souvenir de moi** : Mémoriser l'identifiant avec localStorage
- **Auto-déconnexion** : Après 30 minutes d'inactivité
- **Protection navigation** : Empêche l'accès après déconnexion via bouton retour

### ✅ Indicateur Utilisateur
- **Badge utilisateur** affiché dans le header après connexion
- Affiche le nom d'utilisateur et le rôle
- **Bouton de déconnexion** accessible à tout moment

---

## 🚀 COMMENT SE CONNECTER

### Étape 1 : Accéder à la Page de Connexion
1. Ouvrez votre navigateur
2. Allez sur l'URL de l'application
3. Vous serez automatiquement redirigé vers la page de connexion

### Étape 2 : Entrer les Identifiants
1. Saisissez votre **identifiant** (exemple: `admin`)
2. Saisissez votre **mot de passe** (exemple: `admin123`)
3. *(Optionnel)* Cochez "Se souvenir de moi" pour pré-remplir l'identifiant

### Étape 3 : Se Connecter
1. Cliquez sur le bouton **"Se connecter"**
2. Si les identifiants sont corrects :
   - Message de succès affiché
   - Redirection automatique vers le tableau de bord
3. Si les identifiants sont incorrects :
   - Message d'erreur rouge affiché
   - Champs surlignés en rouge

### Étape 4 : Utiliser l'Application
- Une fois connecté, vous avez accès à toutes les fonctionnalités
- Votre nom et rôle sont affichés en haut à droite
- L'application fonctionne normalement

---

## 🔓 COMMENT SE DÉCONNECTER

### Méthode 1 : Bouton dans le Header
1. Cliquez sur le **bouton de déconnexion** (🚪) en haut à droite
2. Confirmez la déconnexion
3. Vous serez redirigé vers la page de connexion

### Méthode 2 : Auto-déconnexion
- Après **30 minutes d'inactivité**, vous serez automatiquement déconnecté
- Une alerte vous préviendra avant la déconnexion

---

## ⚙️ CONFIGURATION AVANCÉE

### Modifier les Identifiants

Pour ajouter/modifier les identifiants, éditez le fichier `public/static/login.html` :

```javascript
const VALID_CREDENTIALS = [
    { username: 'admin', password: 'admin123', role: 'Administrateur' },
    { username: 'operateur', password: 'operateur123', role: 'Opérateur' },
    { username: 'superviseur', password: 'super123', role: 'Superviseur' },
    { username: 'demo', password: 'demo', role: 'Démonstration' },
    // Ajoutez vos propres identifiants ici
    { username: 'votre_user', password: 'votre_password', role: 'Votre_Rôle' }
];
```

### Modifier le Timeout d'Inactivité

Par défaut: **30 minutes**

Pour modifier, éditez `public/static/auth-check.js` :

```javascript
const INACTIVITY_TIMEOUT = 30 * 60 * 1000; // 30 minutes en millisecondes

// Exemples:
// 15 minutes: 15 * 60 * 1000
// 1 heure:    60 * 60 * 1000
// 2 heures:  120 * 60 * 1000
```

### Désactiver l'Authentification (Développement uniquement)

**⚠️ NE PAS FAIRE EN PRODUCTION !**

Pour désactiver temporairement l'authentification en développement, commentez la ligne dans `src/index.tsx` :

```tsx
{/* 🔐 AUTHENTICATION CHECK - Vérifie que l'utilisateur est connecté */}
{/* <script src={`/static/auth-check.js?${cacheBuster}`}></script> */}
```

---

## 🎨 PERSONNALISATION

### Logo
Le logo H-MED est situé ici : `public/static/hmed-logo-main.png`

Pour changer le logo :
1. Remplacez le fichier `hmed-logo-main.png`
2. Rebuild le projet : `npm run build`
3. Redémarrez : `pm2 restart tableau-production`

### Couleurs
Les couleurs du gradient sont définies dans `public/static/login.html` :

```css
background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
```

Modifiez les codes couleur pour personnaliser.

---

## 🔍 DÉBOGAGE

### Afficher les Identifiants dans la Console
Ouvrez la console du navigateur (F12), les identifiants de démo sont affichés :

```
🔑 Identifiants de démonstration disponibles:
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
👤 Administrateur  | Username: admin        | Password: admin123
👤 Opérateur       | Username: operateur    | Password: operateur123
👤 Superviseur     | Username: superviseur  | Password: super123
👤 Démonstration   | Username: demo         | Password: demo
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
```

### Vérifier l'État de l'Authentification
Dans la console (F12), tapez :

```javascript
// Vérifier si connecté
sessionStorage.getItem('authenticated')  // 'true' ou null

// Voir l'utilisateur connecté
sessionStorage.getItem('username')

// Voir le rôle
sessionStorage.getItem('role')
```

### Forcer la Déconnexion
Dans la console (F12), tapez :

```javascript
sessionStorage.clear();
window.location.reload();
```

---

## 🛡️ SÉCURITÉ

### Recommandations de Production

**⚠️ IMPORTANT AVANT LA MISE EN PRODUCTION :**

1. **Changez TOUS les mots de passe par défaut**
   - Ne gardez JAMAIS les mots de passe de démonstration
   
2. **Utilisez un système d'authentification backend**
   - L'authentification actuelle est côté client (JavaScript)
   - Pour une vraie sécurité, implémentez une authentification backend avec Cloudflare Workers + D1

3. **Ajoutez le HTTPS**
   - Cloudflare Pages fournit automatiquement HTTPS
   - Ne désactivez JAMAIS HTTPS en production

4. **Limitez les tentatives de connexion**
   - Ajoutez un système de blocage après X tentatives échouées

5. **Auditez les accès**
   - Enregistrez les connexions/déconnexions dans la base D1
   - Suivez l'activité des utilisateurs

### Exemple Backend Sécurisé (À Implémenter)

```typescript
// src/index.tsx - Route d'authentification sécurisée
app.post('/api/login', async (c) => {
  const { DB } = c.env;
  const { username, password } = await c.req.json();
  
  // Hash du mot de passe (à faire avec bcrypt ou crypto)
  const hashedPassword = await hashPassword(password);
  
  // Vérifier dans la base D1
  const user = await DB.prepare(`
    SELECT * FROM users 
    WHERE username = ? AND password_hash = ?
  `).bind(username, hashedPassword).first();
  
  if (user) {
    // Créer un token JWT
    const token = await createJWT(user);
    return c.json({ success: true, token, user });
  }
  
  return c.json({ success: false, error: 'Invalid credentials' }, 401);
});
```

---

## 📞 SUPPORT

### En cas de Problème

1. **Impossible de se connecter** :
   - Vérifiez que vous utilisez les bons identifiants
   - Regardez la console (F12) pour les erreurs
   - Essayez avec `demo` / `demo`

2. **Redirection infinie** :
   - Effacez le sessionStorage : `sessionStorage.clear()`
   - Videz le cache du navigateur (Ctrl+Shift+R)

3. **Page blanche après connexion** :
   - Ouvrez la console (F12) pour voir les erreurs
   - Vérifiez que `auth-check.js` est bien chargé

---

## 📋 CHANGELOG

### Version 1.4.45 (25 Octobre 2025)
- ✅ Ajout du système d'authentification
- ✅ Intégration du logo H-MED
- ✅ Changement de branding : "H-MED Industrial Production"
- ✅ Protection automatique de toutes les pages
- ✅ Indicateur utilisateur dans le header
- ✅ Auto-déconnexion après inactivité

---

## 🎉 RÉSUMÉ

**Le système d'authentification H-MED est maintenant actif !**

- ✅ Page de connexion professionnelle
- ✅ Logo H-MED intégré
- ✅ 4 comptes de démonstration prêts
- ✅ Protection de l'application
- ✅ Interface utilisateur intuitive
- ✅ Auto-déconnexion sécurisée

**Identifiants recommandés pour tester** : `demo` / `demo`

---

**Questions ou problèmes ?** Consultez la documentation ou ouvrez la console (F12) pour le débogage.
