# 🚀 Guide de Déploiement v1.4.25 - Correction Priority Alerts

## ✅ Statut Actuel

### Version
**v1.4.25** - Fix calcul temps d'arrêt dans Alertes Prioritaires

### Problème Résolu
❌ **AVANT** : "Notifications prioritaires N AFFICHE PAS les bon valeurs d arret" - Affichage 240min au lieu du temps d'arrêt réel

✅ **APRÈS** : Calcul dynamique basé sur l'objectif horaire configuré (1080/2400/autre)

### Changements Techniques
- **Fichier modifié** : `public/static/app.js` (fonction `updatePriorityAlerts()`)
- **Ligne 6544** : Remplacement taux hardcodé 40 unités/min par calcul dynamique
- **Nouvelle logique** :
  ```javascript
  const hourlyTarget = this.getCurrentHourlyTarget();
  const theoreticalRate = hourlyTarget / 60; // Conversion en unités/min
  ```
- **Logs debug** : Console affiche objectif horaire et taux/min pour chaque alerte

## 📦 Backups Disponibles

### Version Actuelle (v1.4.25)
**URL** : https://page.gensparksite.com/project_backups/tableau-production-v1.4.25-priority-alerts-fix.tar.gz  
**Taille** : ~35 MB  
**Contenu** :
- ✅ Fix Priority Alerts (calcul dynamique)
- ✅ Vidéo introduction réactivée (v1.4.24)
- ✅ Persistance justifications D1 100% (v1.4.23)
- ✅ Cache-busting dynamique
- ✅ Tous fixes précédents

### Version Précédente (v1.4.23)
**URL** : https://page.gensparksite.com/project_backups/tableau-production-v1.4.23-justifications-fix.tar.gz

## 🌐 URLs de Test

### Développement Sandbox
**URL** : https://3000-ikn7injn3r60nl3htchs1-cc2fbc16.sandbox.novita.ai  
**Statut** : ✅ Opérationnel  
**Version** : 1.4.25  
**Port** : 3000

### Production Cloudflare
**Projet** : `ch09`  
**URL Actuelle** : https://7e1e4a28.ch09.pages.dev  
**Dernière Version Déployée** : v1.4.23  
**⚠️ Nécessite** : Nouveau déploiement pour v1.4.25

## 📋 Checklist de Déploiement

### 1. Prérequis
- [ ] Clé API Cloudflare configurée
- [ ] Projet Cloudflare Pages `ch09` existant
- [ ] Database D1 `aic-760-production` configurée

### 2. Configuration Cloudflare API Key
```bash
# Étape 1: Configurer la clé API
# Aller dans Deploy tab → Configurer Cloudflare API Token
# Créer un token avec permissions:
# - Account.Cloudflare Pages (Edit)
# - Account.D1 (Edit)

# Étape 2: Vérifier l'authentification
npx wrangler whoami
```

### 3. Build et Déploiement
```bash
# Étape 1: Se placer dans le projet
cd /home/user/webapp

# Étape 2: Build du projet
npm run build

# Étape 3: Déployer sur Cloudflare Pages
npx wrangler pages deploy dist --project-name ch09

# Vous recevrez une URL de déploiement:
# Production: https://random-id.ch09.pages.dev
```

### 4. Configuration D1 (Si Premier Déploiement)
```bash
# Vérifier la liaison D1 dans le dashboard Cloudflare:
# 1. Aller sur https://dash.cloudflare.com
# 2. Pages → ch09 → Settings → Functions
# 3. Vérifier que la liaison "DB" pointe vers "aic-760-production"
# 4. Si manquante, ajouter manuellement:
#    - Variable binding name: DB
#    - D1 database: aic-760-production
```

### 5. Tests de Validation
```bash
# Test 1: Page d'accueil
curl https://ch09.pages.dev

# Test 2: API production
curl https://ch09.pages.dev/api/production/2025-10-25

# Test 3: API justifications
curl https://ch09.pages.dev/api/downtime-justifications/2025-10-25
```

### 6. Tests Fonctionnels

#### Test Priority Alerts
1. Ouvrir l'application en production
2. Saisir des données avec arrêts (ex: produit 1000 au lieu de 2400)
3. Vérifier section "Alertes Prioritaires"
4. **Vérification** :
   - Temps d'arrêt calculé correctement (pas 240min systématique)
   - Console affiche logs : `[v1.4.25 updatePriorityAlerts] Objectif: 2400/h (40.0/min)`
   - Valeur cohérente avec objectif horaire configuré

#### Test Vidéo Introduction
1. Ouvrir l'application (nouvel onglet navigation privée)
2. **Vérification** : Vidéo intro joue automatiquement
3. Si autoplay bloqué : Bouton "▶️ Lancer la Vidéo" visible
4. Après vidéo : Application démarre normalement

#### Test Persistance Justifications
1. Créer justification d'arrêt (ex: 08:00 Équipe 1)
2. Rafraîchir page (F5)
3. **Vérification** : Cellule reste verte "✓ Justifié"
4. Console affiche : `✅ [v1.4.22] Justification persistée en DB`

## 🔧 Troubleshooting

### Problème 1: Déploiement échoue
**Symptôme** : `wrangler pages deploy` retourne erreur  
**Solution** :
```bash
# Vérifier authentification
npx wrangler whoami

# Si échec, reconfigurer API token dans Deploy tab
# Puis retry
npm run build
npx wrangler pages deploy dist --project-name ch09
```

### Problème 2: D1 Database non accessible
**Symptôme** : API retourne erreurs 500/503  
**Solution** :
1. Aller dans Cloudflare Dashboard
2. Pages → ch09 → Settings → Functions → Bindings
3. Ajouter binding D1 :
   - Name: `DB`
   - Database: `aic-760-production`
4. Redéployer l'application

### Problème 3: Cache navigateur affiche ancienne version
**Symptôme** : Changements non visibles après déploiement  
**Solution** :
1. **Hard Refresh** : Ctrl+Shift+R (Windows) / Cmd+Shift+R (Mac)
2. **Ou Navigation Privée** : Ouvrir nouvel onglet incognito
3. **Vérifier version** : Console doit afficher logs v1.4.25

### Problème 4: Priority Alerts affiche toujours valeurs incorrectes
**Symptôme** : Temps d'arrêt = 240min même après fix  
**Solution** :
1. Vérifier console navigateur : logs `[v1.4.25 updatePriorityAlerts]` présents ?
2. Si absents → Cache navigateur → Hard Refresh (Ctrl+Shift+R)
3. Si présents → Vérifier objectif horaire configuré dans panneau de contrôle
4. Calcul attendu : `downtime = (objectif - produit) / (objectif/60)`

## 📊 Indicateurs de Succès

### ✅ Déploiement Réussi
- [ ] Build terminé sans erreurs
- [ ] Wrangler deploy retourne URL de production
- [ ] Page d'accueil accessible
- [ ] API `/api/production/` retourne données
- [ ] Console navigateur affiche logs v1.4.25

### ✅ Fonctionnalités Opérationnelles
- [ ] Priority Alerts calcule temps d'arrêt correctement
- [ ] Vidéo introduction joue au démarrage
- [ ] Justifications persistées après F5
- [ ] TRS/TRG mis à jour en temps réel
- [ ] Graphiques affichent données correctes

## 📞 Support

### En cas de problème
1. **Logs Cloudflare** : Dashboard → Pages → ch09 → View logs
2. **Logs Console Navigateur** : F12 → Console
3. **Logs PM2 Sandbox** : `pm2 logs tableau-production --nostream`

### Ressources
- **README** : `/home/user/webapp/README.md`
- **Architecture** : `/home/user/webapp/ARCHITECTURE_ES6.md`
- **Guide IA** : `/home/user/webapp/CHAT-IA-GUIDE.md`

## 🎯 Prochaines Étapes

Après déploiement réussi v1.4.25 :
1. ✅ Tester Priority Alerts avec différents objectifs horaires
2. ✅ Valider persistance justifications sur plusieurs jours
3. ✅ Vérifier synchronisation multi-PC
4. 📝 Former utilisateurs sur nouvelles fonctionnalités
5. 📊 Monitorer métriques production (TRS/TRG)

---

**Date** : 25 Octobre 2025  
**Version** : 1.4.25  
**Statut** : ✅ Prêt pour déploiement production  
**Backup** : ✅ Sauvegardé (35 MB)
