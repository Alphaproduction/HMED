# 🔔 Guide Utilisateur - Système d'Alerte Horaire

## 📱 Qu'est-ce que l'Alerte Horaire ?

Le système d'alerte horaire est un **assistant intelligent** qui vous rappelle automatiquement de saisir les quantités produites à la fin de chaque heure de production.

### ✨ Avantages

- ✅ **Aucun oubli** - Rappel automatique chaque heure
- ✅ **Intelligent** - N'alerte que si vous n'avez pas encore saisi les données
- ✅ **Flexible** - Vous pouvez reporter l'alerte si vous êtes occupé
- ✅ **Discret** - Se ferme automatiquement quand vous saisissez les données

---

## ⏰ Quand l'Alerte Se Déclenche

### Heures de Production

**Équipe 1:** 06h00 - 13h00  
**Équipe 2:** 13h00 - 21h00

### Moment du Rappel

L'alerte apparaît **5 minutes avant la fin de l'heure**, à **:55 minutes**.

**Exemples:**
- 06h55 (première heure équipe 1)
- 10h55
- 12h55 (dernière heure équipe 1)
- 13h55 (première heure équipe 2)
- 20h55 (dernière heure équipe 2)

---

## 🎨 À Quoi Ressemble l'Alerte

### Design Moderne

L'alerte s'affiche au centre de l'écran avec:
- 🎨 **Fond violet dégradé** élégant
- ⏰ **Icône horloge animée** qui pulse
- 📊 **Informations contextuelles** (date, heure, équipe)
- 📈 **Statistiques** (objectif, temps restant)

### Informations Affichées

```
┌─────────────────────────────────┐
│    ⏰ Fin d'Heure Approche !   │
│                                 │
│  Il est temps de saisir les     │
│  quantités produites pour       │
│  garantir la traçabilité        │
│                                 │
│  📅 27/10/2025                  │
│  🕐 10h-11h                     │
│  👥 Équipe 1                    │
│                                 │
│  Objectif: 2400 | Temps: 5 min  │
│                                 │
│  [Saisir Maintenant]            │
│  [Reporter 5 min]               │
│  [Fermer]                       │
└─────────────────────────────────┘
```

---

## 🎯 Actions Disponibles

### 1️⃣ Saisir Maintenant (Bouton Bleu)

**Quand l'utiliser:**
- ✅ Vous êtes prêt à saisir les données immédiatement
- ✅ Vous avez les informations sous les yeux

**Ce qui se passe:**
1. La modale se ferme
2. Le tableau de production s'affiche
3. Défilement automatique vers la ligne correspondante
4. Vous pouvez saisir: quantité produite, conforme, rebut, etc.

### 2️⃣ Reporter 5 min (Bouton Vert)

**Quand l'utiliser:**
- ⏰ Vous êtes occupé sur une tâche urgente
- 🔧 Vous êtes en train de régler une machine
- 📞 Vous êtes en communication

**Ce qui se passe:**
1. La modale se ferme
2. L'alerte reviendra dans **5 minutes**
3. Message affiché: "Rappel reporté de 5 minutes"

**💡 Astuce:** Vous pouvez reporter plusieurs fois si nécessaire

### 3️⃣ Fermer (Bouton Gris)

**Quand l'utiliser:**
- ✅ Vous avez déjà saisi les données (mais le système ne l'a pas encore détecté)
- ⛔ Arrêt de production en cours (pas de données à saisir)

**Ce qui se passe:**
1. La modale se ferme
2. L'alerte ne reviendra pas avant la prochaine heure

---

## 🧠 Intelligence Intégrée

### Le Système Vérifie Automatiquement

**Avant d'afficher l'alerte, le système vérifie:**
- ✅ Est-ce une heure de production ? (6h-13h ou 13h-21h)
- ✅ Les données ont-elles déjà été saisies ?
- ✅ Y a-t-il un snooze actif ?

**Si les données sont déjà saisies → Pas d'alerte !** 🎉

### Détection Automatique de Saisie

**Scénario:**
1. L'alerte s'affiche à 10h55
2. Vous cliquez sur "Reporter 5 min"
3. À 10h58, vous saisissez les données via le tableau
4. **L'alerte ne reviendra pas** car le système détecte la saisie ✅

---

## 🔊 Son et Vibrations

### Son d'Alerte

Lors de l'affichage de l'alerte:
- 🔊 **Son court** (0.5 seconde, 800Hz)
- 🔇 Peut être désactivé dans les paramètres navigateur

### Vibration Mobile

Sur smartphone/tablette:
- 📱 **Vibration pattern** : court - pause - court
- 🤚 Aide à attirer l'attention même si le téléphone est sur le bureau

---

## 📱 Utilisation Mobile

### Compatibilité

- ✅ **iOS Safari** (iPhone, iPad)
- ✅ **Android Chrome** (Samsung, Huawei, etc.)
- ✅ **Tablettes** (iPad, Samsung Tab)

### Conseils Mobile

1. **Gardez le navigateur ouvert** en arrière-plan
2. **Évitez le mode économie d'énergie** extrême
3. **Autorisez les notifications** si demandées

---

## 🎓 Exemples d'Utilisation

### Exemple 1: Utilisation Normale

**Contexte:** Équipe 1, 10h55

```
1. L'alerte s'affiche → "10h-11h"
2. Vous cliquez "Saisir Maintenant"
3. Tableau s'affiche, vous saisissez:
   - Quantité produite: 2350
   - Quantité conforme: 2340
   - Rebuts: 10
4. Vous cliquez "Sauvegarder"
5. ✅ Données enregistrées
```

### Exemple 2: Arrêt Machine en Cours

**Contexte:** Équipe 2, 15h55, machine en panne

```
1. L'alerte s'affiche → "15h-16h"
2. La machine est arrêtée depuis 15h30
3. Vous cliquez "Saisir Maintenant"
4. Vous saisissez:
   - Quantité produite: 0
   - Arrêt: 30 minutes
   - Justification: "Panne machine"
5. ✅ Traçabilité assurée
```

### Exemple 3: Opérateur Occupé

**Contexte:** Équipe 1, 09h55, réglage qualité

```
1. L'alerte s'affiche → "09h-10h"
2. Vous êtes en train de vérifier la qualité
3. Vous cliquez "Reporter 5 min"
4. À 10h00, vous avez terminé
5. L'alerte revient à 10h00
6. Vous cliquez "Saisir Maintenant"
7. ✅ Saisie effectuée sans interrompre votre travail
```

---

## ❓ Questions Fréquentes

### Q1: Et si je ne suis pas devant l'écran ?

**R:** L'alerte reste affichée jusqu'à ce que vous agissiez. Le son et la vibration aident à attirer votre attention.

### Q2: Combien de fois puis-je reporter ?

**R:** Autant de fois que nécessaire. Chaque report ajoute 5 minutes.

### Q3: L'alerte fonctionne-t-elle hors heures de production ?

**R:** Non, l'alerte ne se déclenche que pendant les heures de production (6h-13h et 13h-21h).

### Q4: Puis-je désactiver le son ?

**R:** Oui, dans les paramètres de votre navigateur (Section "Autorisations" → "Son").

### Q5: Que se passe-t-il si j'ai déjà saisi les données ?

**R:** L'alerte ne s'affichera pas. Le système vérifie automatiquement avant d'alerter.

### Q6: Et si je ferme le navigateur ?

**R:** Le système se réinitialise. Quand vous rouvrez, l'alerte reprendra normalement.

### Q7: L'alerte fonctionne-t-elle sur plusieurs onglets ?

**R:** Oui, mais chaque onglet aura sa propre alerte. Il est recommandé de n'ouvrir qu'un seul onglet.

---

## 💡 Conseils d'Utilisation

### ✅ Bonnes Pratiques

1. **Gardez le tableau ouvert** pendant les heures de production
2. **Saisissez rapidement** quand l'alerte apparaît
3. **Utilisez "Reporter"** si vous êtes vraiment occupé
4. **Ne fermez pas** l'alerte sans raison (traçabilité importante)

### ⚠️ À Éviter

1. ❌ Fermer systématiquement sans saisir
2. ❌ Reporter indéfiniment (risque d'oubli)
3. ❌ Ouvrir trop d'onglets
4. ❌ Désactiver le son ET les vibrations (risque de manquer l'alerte)

---

## 🔧 Paramètres Système

### Configuration Actuelle

- **Déclenchement:** :55 minutes de chaque heure
- **Vérification:** Toutes les 30 secondes
- **Snooze:** 5 minutes
- **Heures Équipe 1:** 06h-13h
- **Heures Équipe 2:** 13h-21h
- **Son:** Activé par défaut
- **Vibration:** Activée si disponible (mobile)

---

## 📞 Support

**En cas de problème avec l'alerte:**

1. **Vérifier Console Navigateur** (F12 → Console)
   - Chercher: "HourlyReminder"
   - Erreurs en rouge ?

2. **Test Manuel**
   - Ouvrir console (F12)
   - Taper: `hourlyReminder.showReminder()`
   - La modale doit s'afficher

3. **Rafraîchir la Page** (F5)
   - Le système se réinitialisera

4. **Vider le Cache** (Ctrl+Shift+R ou Cmd+Shift+R)
   - Force le rechargement des scripts

---

## 🎉 Résumé

Le système d'alerte horaire est votre **assistant personnel** pour:
- ✅ Ne jamais oublier de saisir les données
- ✅ Maintenir une traçabilité parfaite
- ✅ Travailler sans stress
- ✅ Améliorer la qualité des données de production

**Simple, intelligent, et toujours à votre service !** 🚀

---

**Version:** 2.6.0  
**Date:** 2025-10-27  
**Type:** Guide Utilisateur Final
