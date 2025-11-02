# 🔧 v4.0.85 - Calcul Dynamique des Objectifs avec PAUSE

## 📊 Principe

L'objectif horaire est maintenant **calculé proportionnellement** aux minutes de pause déclarées par l'opérateur.

### Formule

```
Objectif Ajusté = Objectif Horaire Base × (Minutes Travail / 60)
Minutes Travail = 60 - Minutes Pause
```

## 📐 Exemples de Calcul

### Objectif de Base : 2400 unités/heure

| Minutes Pause | Minutes Travail | Calcul                | Objectif Ajusté |
|---------------|-----------------|------------------------|-----------------|
| **0 min**     | 60 min          | 2400 × (60/60)         | **2400**        |
| **10 min**    | 50 min          | 2400 × (50/60)         | **2000**        |
| **15 min**    | 45 min          | 2400 × (45/60)         | **1800**        |
| **20 min**    | 40 min          | 2400 × (40/60)         | **1600**        |
| **30 min**    | 30 min          | 2400 × (30/60)         | **1200**        |
| **45 min**    | 15 min          | 2400 × (15/60)         | **600**         |
| **60 min**    | 0 min           | 2400 × (0/60)          | **0**           |

## 🎯 Scénarios d'Utilisation

### Scénario 1 : Pause Courte (15 minutes)
- **Heure** : 9h-10h
- **Pause déclarée** : 15 minutes
- **Objectif de base** : 2400 unités
- **Calcul** : 2400 × (45/60) = **1800 unités**
- **Production attendue** : 1800 unités en 45 minutes

### Scénario 2 : Pause Standard (30 minutes)
- **Heure** : 10h-11h
- **Pause déclarée** : 30 minutes
- **Objectif de base** : 2400 unités
- **Calcul** : 2400 × (30/60) = **1200 unités**
- **Production attendue** : 1200 unités en 30 minutes

### Scénario 3 : Pause Longue (45 minutes)
- **Heure** : 17h-18h
- **Pause déclarée** : 45 minutes
- **Objectif de base** : 2400 unités
- **Calcul** : 2400 × (15/60) = **600 unités**
- **Production attendue** : 600 unités en 15 minutes

### Scénario 4 : Plusieurs Pauses dans une Heure
- **Heure** : 14h-15h
- **Pause 1** : 10 minutes (Pause opérateur)
- **Pause 2** : 5 minutes (Pause technique)
- **Total pause** : 15 minutes
- **Objectif de base** : 2400 unités
- **Calcul** : 2400 × (45/60) = **1800 unités**

## 🔄 Flux Opérationnel

1. **Détection d'arrêt** → Système détecte un arrêt
2. **Justification** → Opérateur sélectionne "Pause (Objectif 50%)"
3. **Saisie durée** → Opérateur entre **X minutes** de pause
4. **Calcul automatique** :
   - Minutes travail = 60 - X
   - Objectif = 2400 × (Minutes travail / 60)
5. **Affichage** → Le tableau affiche le nouvel objectif
6. **Calcul downtime** → Temps d'arrêt recalculé selon le nouvel objectif

## ✅ Avantages

1. **Précision** : Objectif exact selon les minutes réelles de pause
2. **Flexibilité** : Chaque heure peut avoir une durée de pause différente
3. **Transparence** : L'opérateur voit immédiatement l'impact de la pause
4. **Équité** : Calcul proportionnel juste pour tous les opérateurs

## 🧪 Test Recommandé

1. Saisir production = **1500 unités** pour 8h-9h
2. Justifier avec catégorie **"Pause (Objectif 50%)"**
3. Déclarer **20 minutes** de pause
4. **Vérifier** :
   - Objectif affiché = **1600 unités** (2400 × 40/60)
   - Downtime = **2.5 min** (au lieu de 22.5 min sans pause)

