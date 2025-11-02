# 🧪 TEST v4.0.85 - Impact PAUSE sur TRS/TRG

## 🎯 Objectif du Test

Vérifier que la déclaration d'une PAUSE met à jour automatiquement :
1. ✅ La colonne **Objectif** dans le tableau
2. ✅ Le calcul du **temps d'arrêt** (downtime)
3. ✅ Les indicateurs **TRS** et **TRG**

## 📋 Scénario de Test Complet

### Étape 1 : Configuration Initiale
- **Date** : Aujourd'hui (2025-11-02)
- **Équipe** : Équipe 1
- **Objectif horaire de base** : 2400 unités/heure
- **Heure de test** : 8h-9h

### Étape 2 : Production SANS Pause
```
Production saisie : 2400 unités
Objectif affiché : 2400 unités
Downtime calculé : 0 min
Performance : 100%
```

### Étape 3 : Production AVEC Pause (20 minutes)

#### Avant justification :
```
Production saisie : 1500 unités
Objectif affiché : 2400 unités (standard)
Downtime calculé : ~22.5 min
Performance : 62.5%
TRS : Pénalisé par le downtime
```

#### Action : Justifier avec PAUSE
1. Cliquer sur "Justifier" dans la cellule d'arrêt
2. Sélectionner catégorie **"Pause (Objectif 50%)"** ⏸️
3. Choisir cause : "Pause opérateur planifiée"
4. Entrer durée : **20 minutes**
5. Valider

#### Après justification (ATTENDU) :
```
Production saisie : 1500 unités (inchangé)
Objectif affiché : 1600 unités ✨ (2400 × 40/60)
Downtime calculé : ~2.5 min ✨ (au lieu de 22.5 min)
Performance : 93.75% ✨ (1500/1600)
TRS : Amélioré ✨ (arrêt planifié exclu)
TRG : Inclut l'arrêt planifié
```

## 📊 Comparaison Avant/Après

| Métrique | SANS Pause | AVEC Pause 20 min | Impact |
|----------|-----------|-------------------|--------|
| **Objectif** | 2400 | **1600** | -800 unités |
| **Downtime** | 22.5 min | **2.5 min** | -20 min |
| **Performance** | 62.5% | **93.75%** | +31.25% |
| **TRS** | ~63% | **~94%** | +31% |
| **Type arrêt** | Non planifié | **Planifié** | Exclu du TRS |

## 🔍 Points de Vérification

### ✅ Colonne Objectif
- [ ] L'objectif passe de **2400** à **1600** immédiatement après validation
- [ ] Le changement est visible **sans rafraîchir la page**
- [ ] Toutes les heures avec pause affichent leur objectif ajusté

### ✅ Calcul Downtime
- [ ] Le downtime est recalculé automatiquement
- [ ] Le calcul utilise **40 minutes** de temps de travail (60 - 20)
- [ ] Le downtime affiché correspond au calcul : `(1600 - 1500) / (2400/60) = 2.5 min`

### ✅ Indicateurs TRS/TRG
- [ ] Le TRS **augmente** (arrêt planifié exclu)
- [ ] Le TRG **inclut** l'arrêt planifié
- [ ] Les badges de performance passent au **vert** (>90%)

## 🧮 Calculs Détaillés

### Sans Pause (Arrêt Non Planifié)
```
Temps disponible : 60 min
Objectif : 2400 unités
Production : 1500 unités
Downtime : (2400 - 1500) / 40 = 22.5 min
Temps utile : 60 - 22.5 = 37.5 min

TRS = (Temps utile / Temps disponible) × (Prod réelle / Prod théo) × Qualité
    = (37.5 / 60) × (1500 / 2400) × 1.0
    = 0.625 × 0.625 × 1.0
    = 39.1%
```

### Avec Pause 20 min (Arrêt Planifié)
```
Temps disponible : 60 min
Temps ouverture : 60 - 20 = 40 min (pause exclue)
Objectif ajusté : 2400 × (40/60) = 1600 unités
Production : 1500 unités
Downtime : (1600 - 1500) / 40 = 2.5 min
Temps utile : 40 - 2.5 = 37.5 min

TRS = (Temps utile / Temps ouverture) × (Prod réelle / Prod théo) × Qualité
    = (37.5 / 40) × (1500 / 1600) × 1.0
    = 0.9375 × 0.9375 × 1.0
    = 87.9%

TRG = (Temps utile / Temps disponible) × (Prod réelle / Prod théo) × Qualité
    = (37.5 / 60) × (1500 / 1600) × 1.0
    = 0.625 × 0.9375 × 1.0
    = 58.6%
```

## 🚀 Instructions de Test

1. **Ouvrir** : https://3000-i82zcnpubhw0qzg6zfv51-2e77fc33.sandbox.novita.ai
2. **Rafraîchir** : `Ctrl + Shift + R` (vider cache)
3. **Saisir** : 1500 unités pour 8h-9h, Équipe 1
4. **Noter** : Objectif = 2400, Downtime = 22.5 min
5. **Justifier** : Catégorie "Pause (Objectif 50%)"
6. **Entrer** : 20 minutes
7. **Vérifier** :
   - Objectif change à **1600** (automatique)
   - Downtime change à **2.5 min** (automatique)
   - TRS améliore de ~39% à ~88%

## 📝 Logs Console Attendus

```
🔧 [v4.0.85] Recalcul complet de la ligne après justification...
✅ [v4.0.85] Ligne recalculée avec nouveaux objectifs (PAUSE détecté)
🔧 [v4.0.85] Mise à jour colonne Objectif après PAUSE...
🎯 [updateTableObjectivesColumn] DÉBUT - Objectif: 2400 unités/heure
✅ [updateTableObjectivesColumn] 8h-9h: 2400 → 1600
✅ [updateTableObjectivesColumn] FIN - 1 cellules mises à jour
✅ [v4.0.85] Colonne Objectif mise à jour (arrêts planifiés pour TRS/TRG)
```

## ✅ Critères de Succès

Le test est **RÉUSSI** si :
1. ✅ Objectif passe automatiquement de 2400 → 1600
2. ✅ Downtime recalculé automatiquement 22.5 → 2.5 min
3. ✅ TRS augmente significativement (~39% → ~88%)
4. ✅ TRG reste plus faible (~59%) car inclut arrêt planifié
5. ✅ Aucun rafraîchissement manuel nécessaire

