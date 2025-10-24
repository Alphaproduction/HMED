# 📋 GUIDE DE TEST - RAPPORT AIC TOP 3 AVEC JUSTIFICATIONS

## ✅ Version: 20251024-TOP3

## 🎯 Ce qui a été modifié

### 1. **Collecte des données** (app.js ligne 4843-4854)
- Les justifications d'arrêts sont maintenant incluses dans les données collectées
- Chaque arrêt récupère ses justifications depuis `this.justifiedDowntimes`

### 2. **Affichage dans le rapport** (app.js lignes 5413-5503)
- Changement du titre : "Top 5 Arrêts Détaillés" → "Top 3 Arrêts les Plus Impactants"
- Limitation à 3 arrêts maximum (au lieu de 5)
- Nouvelle section "Justifications de l'arrêt" pour chaque arrêt
- Design amélioré avec icônes et couleurs

### 3. **Cache buster mis à jour**
- Tous les scripts utilisent maintenant `v=20251024-TOP3`
- Force le rechargement des fichiers JavaScript

## 🧪 PROCÉDURE DE TEST

### Étape 1 : Ouvrir l'application
1. Accédez à : https://3000-ikn7injn3r60nl3htchs1-cc2fbc16.sandbox.novita.ai
2. **IMPORTANT** : Videz le cache du navigateur
   - Chrome/Edge : `Ctrl+Shift+R` ou `Cmd+Shift+R` (Mac)
   - Firefox : `Ctrl+Shift+Delete` puis cochez "Cache"
3. Ouvrez la console du navigateur (F12)

### Étape 2 : Vérifier que la nouvelle version est chargée
Dans la console, vous devriez voir :
```
📄 ✅ VERSION TOP3-JUSTIFICATIONS - Génération du rapport AIC...
🔥 Si vous voyez ce message, la nouvelle version avec TOP 3 est chargée !
```

### Étape 3 : Créer des données de test

#### 3.1 Sélectionner la date d'aujourd'hui
- Date : 2025-10-24 (ou date du jour)
- Équipe : "Toutes les équipes"

#### 3.2 Cliquer sur "Actualiser Données"
- Le tableau doit se charger avec les heures de production

#### 3.3 Saisir des arrêts significatifs (>5 minutes)

**Exemple d'arrêt critique (>30 min) :**
- Heure : 08:00-09:00
- Équipe : 1
- Quantité produite : **500** (au lieu de 2400)
- Quantité conforme : **480**
- Commentaire : "Panne machine principale"
- Temps d'arrêt calculé automatiquement : **~47 minutes**

**Exemple d'arrêt élevé (15-30 min) :**
- Heure : 10:00-11:00
- Équipe : 1
- Quantité produite : **1600**
- Quantité conforme : **1550**
- Commentaire : "Réglage nécessaire"
- Temps d'arrêt calculé : **~20 minutes**

**Exemple d'arrêt modéré (5-15 min) :**
- Heure : 14:00-15:00
- Équipe : 2
- Quantité produite : **2100**
- Quantité conforme : **2050**
- Commentaire : "Changement de lot"
- Temps d'arrêt calculé : **~8 minutes**

### Étape 4 : Justifier les arrêts

#### 4.1 Pour l'arrêt de 08:00-09:00 (Équipe 1)
1. Cliquez sur le bouton vert **"Justifier l'arrêt"** pour cette ligne
2. Dans la modale de justification, ajoutez :

**Justification 1 :**
- Cause : "Panne électrique"
- Équipement : "Moteur principal"
- Durée : **30** minutes
- Actions correctives : "Intervention électricien"

**Justification 2 :**
- Cause : "Réglage après réparation"
- Équipement : "Système de contrôle"
- Durée : **15** minutes
- Actions correctives : "Calibration système"

3. Cliquez sur "Sauvegarder les justifications"
4. Vérifiez que le bouton devient vert avec "✓ Justifié"

#### 4.2 Pour l'arrêt de 10:00-11:00 (Équipe 1)
1. Cliquez sur **"Justifier l'arrêt"**
2. Ajoutez une justification :

**Justification 1 :**
- Cause : "Réglage machine"
- Équipement : "Tapis roulant"
- Durée : **20** minutes
- Actions correctives : "Ajustement vitesse"

3. Sauvegardez

#### 4.3 Pour l'arrêt de 14:00-15:00 (Équipe 2)
1. Cliquez sur **"Justifier l'arrêt"**
2. Ajoutez une justification :

**Justification 1 :**
- Cause : "Changement de lot"
- Équipement : "Système de production"
- Durée : **8** minutes
- Actions correctives : "Nettoyage ligne"

3. Sauvegardez

### Étape 5 : Générer le rapport AIC

1. Cliquez sur le bouton **"📊 Rapport AIC"** dans le panneau de contrôle
2. La modale du rapport s'ouvre
3. Dans la console, vérifiez les logs :
```
✅ Données AIC collectées: X heures, 3 arrêts, X problèmes qualité
🔍 Top 3 arrêts détectés: [...]
🎨 Génération section Top 3 - Nombre d'arrêts: 3
```

### Étape 6 : Vérifier le rapport

Scrollez jusqu'à la section **"4. CAUSES DES ARRÊTS LES PLUS IMPORTANTS"**

Vous devriez voir :

#### 📌 En-tête
```
🔴 🟠 🟡 Cartes résumant le nombre d'arrêts par sévérité
```

#### 📌 Titre de la section
```
🚨 Top 3 Arrêts les Plus Impactants
```

#### 📌 Carte Arrêt #1 (Critique)
```
┌─────────────────────────────────────────────────────────────┐
│ 🔴 1  08:00-09:00 - Équipe 1    [🔴 CRITIQUE]           47 min│
│                                                                │
│ 💬 Commentaire opérateur: Panne machine principale            │
│                                                                │
│ 📋 Justifications de l'arrêt:                                 │
│   ① 🛠️ Cause: Panne électrique                               │
│      ⚙️ Équipement: Moteur principal                          │
│      ⏱️ Durée: 30 min                                         │
│                                                                │
│   ② 🛠️ Cause: Réglage après réparation                       │
│      ⚙️ Équipement: Système de contrôle                       │
│      ⏱️ Durée: 15 min                                         │
│                                                                │
│ Performance: poor  │  Conformité: 96.0%                       │
└─────────────────────────────────────────────────────────────┘
```

#### 📌 Carte Arrêt #2 (Élevé)
```
┌─────────────────────────────────────────────────────────────┐
│ 🟠 2  10:00-11:00 - Équipe 1    [🟠 ÉLEVÉ]              20 min│
│                                                                │
│ 💬 Commentaire opérateur: Réglage nécessaire                  │
│                                                                │
│ 📋 Justifications de l'arrêt:                                 │
│   ① 🛠️ Cause: Réglage machine                                │
│      ⚙️ Équipement: Tapis roulant                             │
│      ⏱️ Durée: 20 min                                         │
│                                                                │
│ Performance: good  │  Conformité: 96.9%                       │
└─────────────────────────────────────────────────────────────┘
```

#### 📌 Carte Arrêt #3 (Modéré)
```
┌─────────────────────────────────────────────────────────────┐
│ 🟡 3  14:00-15:00 - Équipe 2    [🟡 MODÉRÉ]              8 min│
│                                                                │
│ 💬 Commentaire opérateur: Changement de lot                   │
│                                                                │
│ 📋 Justifications de l'arrêt:                                 │
│   ① 🛠️ Cause: Changement de lot                              │
│      ⚙️ Équipement: Système de production                     │
│      ⏱️ Durée: 8 min                                          │
│                                                                │
│ Performance: excellent  │  Conformité: 97.6%                  │
└─────────────────────────────────────────────────────────────┘
```

## ⚠️ SI LE TOP 3 N'APPARAÎT PAS

### Vérification 1 : Console du navigateur
Ouvrez la console (F12) et cherchez :
```
📄 ✅ VERSION TOP3-JUSTIFICATIONS - Génération du rapport AIC...
✅ Données AIC collectées: X heures, X arrêts
🔍 Top 3 arrêts détectés: [...]
🎨 Génération section Top 3 - Nombre d'arrêts: X
```

### Vérification 2 : Arrêts significatifs
Le rapport n'affiche QUE les arrêts de **plus de 5 minutes** et **hors pauses**.

Vérifiez que vos données respectent :
- Quantité produite < 2400 (objectif horaire)
- Temps d'arrêt calculé > 5 minutes
- L'heure n'est pas une pause (10h, 12h, 15h)

### Vérification 3 : Cache navigateur
Si vous voyez toujours l'ancien rapport :
1. Videz complètement le cache : `Ctrl+Shift+Delete`
2. Cochez "Images et fichiers en cache"
3. Cliquez sur "Effacer les données"
4. Rechargez la page avec `Ctrl+Shift+R`

### Vérification 4 : Onglet privé
Testez dans un onglet de navigation privée :
- Chrome : `Ctrl+Shift+N`
- Firefox : `Ctrl+Shift+P`

## 📸 Capture d'écran

Pour partager un problème, faites une capture d'écran montrant :
1. La section "Top 3 Arrêts les Plus Impactants" (ou son absence)
2. La console du navigateur avec les logs
3. Le tableau de production avec les arrêts saisis

## 🆘 Dépannage

### Problème : "Aucun arrêt significatif détecté"
**Cause** : Aucun arrêt > 5 minutes dans les données

**Solution** : Saisissez des quantités plus faibles (ex: 500 au lieu de 2400)

### Problème : Les justifications n'apparaissent pas
**Cause** : Arrêts non justifiés

**Solution** : Cliquez sur le bouton vert "Justifier l'arrêt" et saisissez les causes

### Problème : Ancienne version toujours affichée
**Cause** : Cache navigateur persistant

**Solution** :
1. Ouvrez les outils développeur (F12)
2. Onglet "Network"
3. Cochez "Disable cache"
4. Rechargez la page

## 📞 Support

Si le problème persiste après ces vérifications :
1. Copiez les logs de la console
2. Faites une capture d'écran du rapport
3. Partagez ces informations

---

**Version du guide** : 2025-10-24
**URL de l'application** : https://3000-ikn7injn3r60nl3htchs1-cc2fbc16.sandbox.novita.ai
