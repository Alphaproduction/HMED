# 🚀 Guide de Déploiement v2.6.0 - Système d'Alerte Horaire

## 📦 Informations de Version

**Version:** v2.6.0  
**Date:** 2025-10-27  
**Projet Cloudflare:** ch09  
**Database ID:** 44be7146-bc40-4e6e-81e9-e06064306641  

---

## ✨ Nouveautés v2.6.0

### 🔔 Système d'Alerte Horaire Intelligent

**Fonctionnalités principales:**
- ⏰ **Déclenchement automatique** à :55 minutes de chaque heure (ex: 10h55, 13h55, 20h55)
- 🧠 **Intelligence intégrée**: vérifie automatiquement si données déjà saisies
- 🎨 **Design moderne** avec gradient violet et animations CSS sophistiquées
- 🔊 **Son d'alerte** via Web Audio API (800Hz sine wave)
- 📱 **Vibration mobile** via Vibration API
- ⏭️ **Report flexible** avec snooze de 5 minutes
- 🎯 **Auto-dismiss** quand l'opérateur saisit les données

**Heures de production:**
- **Équipe 1:** 06h-13h
- **Équipe 2:** 13h-21h

**Actions disponibles:**
1. **Saisir Maintenant** - Ouvre le tableau de production et scroll automatiquement
2. **Reporter 5 min** - Snooze l'alerte pour 5 minutes
3. **Fermer** - Dismiss sans snooze

---

## 📋 Pré-requis Déploiement

### 1. Configuration Cloudflare API

**⚠️ CRITIQUE:** Avant tout déploiement, vous devez configurer votre clé API Cloudflare.

**Étapes:**
1. Allez dans l'onglet **Deploy** dans la barre latérale
2. Suivez les instructions pour créer un token Cloudflare API
3. Permissions requises:
   - `Account.Cloudflare Pages` - Edit
   - `Zone.Workers Routes` - Edit
4. Enregistrez votre clé API

### 2. Vérification du Build

```bash
cd /home/user/webapp
npm run build
```

**Résultat attendu:**
```
✓ 139 modules transformed.
dist/_worker.js  172.75 kB
✓ built in 1.99s
```

---

## 🚀 Procédure de Déploiement

### Étape 1: Setup Cloudflare Environment

```bash
# Dans GenSpark, exécutez:
setup_cloudflare_api_key
```

### Étape 2: Vérifier Authentication

```bash
cd /home/user/webapp
npx wrangler whoami
```

**Résultat attendu:**
```
You are logged in with an API Token, associated with the email '...@...'
```

### Étape 3: Déployer sur Cloudflare Pages

```bash
cd /home/user/webapp
npx wrangler pages deploy dist --project-name ch09
```

**Résultat attendu:**
```
✨ Success! Uploaded 1 files (X seconds)

✨ Deployment complete! Take a peek over at https://XXXXXXXX.ch09.pages.dev
```

### Étape 4: Vérification Post-Déploiement

#### Test 1: Page Principale
```bash
curl -I https://XXXXXXXX.ch09.pages.dev
```
**Attendu:** `HTTP/2 200`

#### Test 2: Script Hourly Reminder
```bash
curl -I https://XXXXXXXX.ch09.pages.dev/static/hourly-reminder.js
```
**Attendu:** `HTTP/2 200` + `Content-Type: application/javascript`

#### Test 3: API Production
```bash
curl https://XXXXXXXX.ch09.pages.dev/api/production/2025-10-27?team=1
```
**Attendu:** `{"success":true,"data":[...]}`

---

## 🧪 Tests Fonctionnels

### Test 1: Vérification Visuelle

1. Ouvrir https://XXXXXXXX.ch09.pages.dev
2. Attendre le chargement complet (vidéo intro)
3. Ouvrir la console navigateur (F12)
4. Chercher: `🔔 [HourlyReminder v2.6.0] Initialisation...`
5. Chercher: `✅ [HourlyReminder] Système démarré`

**✅ Succès si:** Les deux messages apparaissent sans erreurs

### Test 2: Déclenchement Manuel (Dev Testing)

Dans la console navigateur:

```javascript
// Forcer l'affichage de la modale
hourlyReminder.showReminder()

// Vérifier l'état
console.log('Modal visible:', hourlyReminder.modalVisible)
console.log('Config:', hourlyReminder.config)
```

**✅ Succès si:** La modale s'affiche avec design violet et animations

### Test 3: Intégration API

```javascript
// Dans console navigateur
await hourlyReminder.hasProductionData('2025-10-27', '10h-11h', 1)
```

**✅ Succès si:** Retourne `true` ou `false` sans erreur

### Test 4: Son et Vibration

```javascript
// Tester le son
hourlyReminder.playAlertSound()

// Tester vibration (mobile uniquement)
if ('vibrate' in navigator) {
  navigator.vibrate([200, 100, 200])
}
```

### Test 5: Actions Utilisateur

1. **Test "Saisir Maintenant":**
   - Cliquer sur le bouton bleu
   - Vérifier: scroll vers tableau production
   - Vérifier: modale se ferme

2. **Test "Reporter 5 min":**
   - Cliquer sur le bouton vert
   - Vérifier: toast "Rappel reporté de 5 minutes"
   - Vérifier: modale se ferme
   - Vérifier: `hourlyReminder.snoozedUntil` est défini

3. **Test "Fermer":**
   - Cliquer sur le bouton gris
   - Vérifier: modale se ferme sans snooze

---

## 📊 Monitoring Production

### Console Logs à Surveiller

```javascript
// Initialisation
🔔 [HourlyReminder v2.6.0] Initialisation...
✅ [HourlyReminder] Modale HTML créée
✅ [HourlyReminder] Système démarré
✅ [HourlyReminder] Écouteur d'événements activé

// Vérification horaire
🔍 [HourlyReminder] Vérification horaire: 10h55 (Équipe 1)
🔍 [HourlyReminder] Données non saisies - Affichage alerte

// Interaction utilisateur
📝 [HourlyReminder] Action: Saisir données
⏰ [HourlyReminder] Snooze activé jusqu'à 11h00
❌ [HourlyReminder] Fermeture manuelle

// Événements
✅ [HourlyReminder] Données saisies détectées
```

### Métriques de Performance

**Critères de succès:**
- ✅ Déclenchement à :55 minutes ± 30 secondes
- ✅ Vérification API < 500ms
- ✅ Affichage modale < 300ms
- ✅ Aucune erreur JavaScript
- ✅ Compatibilité mobile (iOS/Android)

---

## 🔧 Configuration Avancée

### Personnaliser les Heures de Production

Dans `/home/user/webapp/public/static/hourly-reminder.js`:

```javascript
productionHours: {
  team1: { start: 6, end: 13 },   // Modifier ici
  team2: { start: 13, end: 21 }   // Modifier ici
}
```

### Changer la Minute de Déclenchement

```javascript
triggerMinute: 55  // Changer à 50, 55, 58, etc.
```

### Ajuster le Snooze

```javascript
snoozeMinutes: 5  // Changer à 3, 5, 10, etc.
```

### Désactiver le Son

```javascript
soundEnabled: false
```

---

## 🐛 Troubleshooting

### Problème: Alerte ne se déclenche pas

**Causes possibles:**
1. Heure actuelle hors plage production (6h-13h ou 13h-21h)
2. Minute actuelle ≠ :55
3. Données déjà saisies pour cette heure
4. Script non chargé

**Solutions:**
```javascript
// Vérifier chargement
console.log('hourlyReminder:', typeof hourlyReminder)

// Vérifier interval
console.log('Check interval:', hourlyReminder.checkInterval)

// Forcer déclenchement
hourlyReminder.showReminder()
```

### Problème: API retourne erreur

**Diagnostic:**
```bash
# Vérifier endpoint API
curl https://ch09.pages.dev/api/production/2025-10-27?team=1

# Vérifier structure database
curl https://ch09.pages.dev/api/db-status
```

### Problème: Modal ne s'affiche pas

**Diagnostic:**
```javascript
// Vérifier DOM
document.getElementById('hourly-reminder-modal')

// Vérifier CSS
const modal = document.getElementById('hourly-reminder-modal')
console.log(getComputedStyle(modal).display)

// Force display
hourlyReminder.modalVisible = false
hourlyReminder.showReminder()
```

---

## 📝 Checklist Post-Déploiement

- [ ] Build réussi sans erreurs
- [ ] Déploiement Cloudflare Pages réussi
- [ ] Page principale accessible (200 OK)
- [ ] Script hourly-reminder.js chargé
- [ ] Console logs: "HourlyReminder v2.6.0 Initialisation"
- [ ] Modale affichée manuellement (test)
- [ ] Son d'alerte fonctionne
- [ ] Actions utilisateur fonctionnelles
- [ ] API production répond correctement
- [ ] Aucune erreur JavaScript
- [ ] Test sur mobile (optionnel)

---

## 📞 Support

**En cas de problème:**
1. Consulter la console navigateur (F12 → Console)
2. Vérifier les logs API: `/api/db-status`
3. Consulter `DEPLOYMENT_INFO.md` pour historique
4. Tester en local avec `pm2 start`

---

## 🎉 Version Info

**Fichiers ajoutés:**
- `public/static/hourly-reminder.js` (19,159 caractères)

**Fichiers modifiés:**
- `src/index.tsx` (ligne 1309: script tag)
- `README.md` (badge version 2.6.0)

**Commit Git:**
```
v2.6.0: Ajout système d'alerte horaire intelligent pour saisie production
Hash: 6f512d1
```

**URLs de Déploiement:**
- Production: https://ch09.pages.dev
- Dernière version: https://XXXXXXXX.ch09.pages.dev (à compléter après déploiement)

---

**Date de création:** 2025-10-27  
**Auteur:** GenSpark AI Assistant  
**Status:** ✅ Ready for Deployment
