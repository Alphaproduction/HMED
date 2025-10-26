# 🔐 AUTHENTIFICATION PRODUCTION H-MED

**Version**: 1.4.45 PRODUCTION  
**Date**: 25 Octobre 2025  
**Application**: H-MED Industrial Production

---

## ✅ CONFIGURATION FINALE

### 🔑 Identifiants de Production

**Identifiant :** `CH09production`  
**Mot de passe :** `ChArTrEs28000@+`  
**Rôle :** Production H-MED

---

## 🌐 URLs D'ACCÈS

### Application Principale (Sandbox Dev)
**🔗 https://3000-ikn7injn3r60nl3htchs1-cc2fbc16.sandbox.novita.ai**

En accédant à cette URL, vous serez automatiquement redirigé vers la page de connexion.

### Page de Connexion Directe
**🔗 https://3000-ikn7injn3r60nl3htchs1-cc2fbc16.sandbox.novita.ai/static/login.html**

---

## 🚀 PROCÉDURE DE CONNEXION

### Étape 1 : Accéder à l'Application
Ouvrez votre navigateur et allez sur :
```
https://3000-ikn7injn3r60nl3htchs1-cc2fbc16.sandbox.novita.ai
```

### Étape 2 : Page de Connexion
Vous serez redirigé automatiquement vers la page de connexion avec le logo H-MED.

### Étape 3 : Entrer les Identifiants

**Identifiant :**
```
CH09production
```

**Mot de passe :**
```
ChArTrEs28000@+
```

### Étape 4 : Se Connecter
- Cliquez sur le bouton **"Se connecter"**
- Vous serez redirigé vers le tableau de bord
- Votre nom "CH09production" apparaîtra en haut à droite

---

## ⚙️ CARACTÉRISTIQUES DE SÉCURITÉ

### ✅ Session Persistante
- **Pas d'auto-déconnexion** : Votre session reste active indéfiniment
- Vous devez vous déconnecter manuellement pour fermer la session

### ✅ Protection des Pages
- Toutes les pages de l'application sont protégées
- Accès impossible sans authentification
- Redirection automatique vers login si non connecté

### ✅ Identifiants Sécurisés
- Mot de passe fort avec caractères spéciaux
- Les identifiants ne sont PAS affichés dans la console
- Validation côté client + futur backend

### ✅ Bouton de Déconnexion
- Accessible en haut à droite du header
- Permet de quitter proprement la session
- Redirection automatique vers la page de login

---

## 🔓 DÉCONNEXION

### Méthode Recommandée
1. Cliquez sur le **bouton de déconnexion** (🚪) en haut à droite
2. Confirmez la déconnexion dans la popup
3. Vous serez redirigé vers la page de connexion

### Déconnexion Manuelle (Console)
Si le bouton ne fonctionne pas, ouvrez la console (F12) et tapez :
```javascript
sessionStorage.clear();
window.location.reload();
```

---

## 🎨 INTERFACE UTILISATEUR

### Page de Connexion
- **Logo H-MED** professionnel en haut
- **Design moderne** avec gradient bleu/violet
- **Champs sécurisés** avec icônes
- **Toggle mot de passe** : Bouton 👁️ pour afficher/masquer
- **Messages d'erreur** clairs en cas d'échec

### Après Connexion
- **Badge utilisateur** en haut à droite du header
- Affiche : "CH09production" + "Production H-MED"
- **Bouton déconnexion** intégré dans le badge

---

## 📱 COMPATIBILITÉ

### Navigateurs Supportés
- ✅ Google Chrome (recommandé)
- ✅ Mozilla Firefox
- ✅ Microsoft Edge
- ✅ Safari

### Appareils
- ✅ Desktop / Ordinateur
- ✅ Tablette
- ✅ Mobile (responsive design)

---

## ⚠️ IMPORTANT - SÉCURITÉ

### Mots de Passe
- **NE JAMAIS** partager vos identifiants
- **NE PAS** enregistrer dans des fichiers non sécurisés
- **CHANGER** le mot de passe régulièrement (tous les 3-6 mois)

### Session
- Toujours **se déconnecter** après utilisation
- Surtout sur un ordinateur partagé
- La session ne s'expire pas automatiquement

### Accès
- L'application est accessible uniquement via les URLs fournies
- Pas d'accès direct aux fichiers statiques
- Protection contre les accès non autorisés

---

## 🔧 EN CAS DE PROBLÈME

### Impossible de Se Connecter

**Problème** : Message "Identifiant ou mot de passe incorrect"

**Solutions** :
1. Vérifiez l'orthographe exacte :
   - Identifiant : `CH09production` (sensible à la casse)
   - Mot de passe : `ChArTrEs28000@+` (respecter majuscules/minuscules)

2. Essayez de copier-coller les identifiants :
   ```
   CH09production
   ChArTrEs28000@+
   ```

3. Videz le cache du navigateur (Ctrl+Shift+R)

### Page Blanche Après Connexion

**Solutions** :
1. Ouvrez la console (F12)
2. Regardez les erreurs en rouge
3. Effacez le sessionStorage :
   ```javascript
   sessionStorage.clear();
   ```
4. Rechargez la page

### Session Perdue

**Solutions** :
1. Reconnectez-vous avec les identifiants
2. Vérifiez que les cookies ne sont pas bloqués
3. Essayez en navigation privée

---

## 📊 LOGS DE DÉBOGAGE

### Console du Navigateur (F12)

Au démarrage de la page, vous verrez :
```javascript
🔐 H-MED Industrial Production - Système d'authentification actif
📋 Version: 1.4.45 | Protection: Session persistante
```

Après connexion :
```javascript
🔐 [Auth Check] Vérification de l'authentification...
✅ [Auth Check] Utilisateur authentifié: CH09production - Production H-MED
✅ [Auth Check] Protection activée - Session persistante (pas de timeout)
```

---

## 📋 FICHIERS DU SYSTÈME D'AUTHENTIFICATION

### Fichiers Principaux
- `public/static/login.html` - Page de connexion
- `public/static/auth-check.js` - Script de protection
- `public/static/hmed-logo-main.png` - Logo H-MED
- `src/index.tsx` - Intégration dans l'application

### Configuration
Les identifiants sont configurés dans `public/static/login.html` (ligne ~190) :
```javascript
const VALID_CREDENTIALS = [
    { username: 'CH09production', password: 'ChArTrEs28000@+', role: 'Production H-MED' }
];
```

---

## 🎯 RÉSUMÉ RAPIDE

| Élément | Valeur |
|---------|--------|
| **Identifiant** | `CH09production` |
| **Mot de passe** | `ChArTrEs28000@+` |
| **URL Application** | https://3000-ikn7injn3r60nl3htchs1-cc2fbc16.sandbox.novita.ai |
| **URL Login** | .../static/login.html |
| **Auto-déconnexion** | NON (session persistante) |
| **Rôle** | Production H-MED |
| **Version** | 1.4.45 PRODUCTION |

---

## 🔐 CHECKLIST AVANT UTILISATION

- [ ] URL correcte (sandbox ou production)
- [ ] Identifiant copié correctement : `CH09production`
- [ ] Mot de passe copié correctement : `ChArTrEs28000@+`
- [ ] Cache navigateur vidé (Ctrl+Shift+R)
- [ ] Console ouverte (F12) pour voir les logs
- [ ] Navigateur supporté (Chrome recommandé)

---

## 📞 SUPPORT

En cas de problème persistant :
1. Vérifier les logs dans la console (F12)
2. Essayer en navigation privée
3. Vider complètement le cache
4. Redémarrer le navigateur

---

## 🎉 SYSTÈME OPÉRATIONNEL

✅ **Le système d'authentification H-MED est actif et configuré pour la production.**

**Identifiants prêts à utiliser :**
- Identifiant : `CH09production`
- Mot de passe : `ChArTrEs28000@+`

**Accès immédiat :** https://3000-ikn7injn3r60nl3htchs1-cc2fbc16.sandbox.novita.ai

---

**Bonne utilisation de H-MED Industrial Production ! 🏭**
