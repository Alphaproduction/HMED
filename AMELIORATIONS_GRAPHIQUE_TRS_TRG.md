# Améliorations Graphique Évolution Production + TRS/TRG

## 📊 Vue d'ensemble

Le graphique "Évolution Production + TRS/TRG" affiche maintenant **6 courbes synchronisées en temps réel** avec le tableau de production :

1. **Production Réelle** (bleu) - Quantité produite par heure
2. **Production Conforme** (vert) - Quantité conforme par heure  
3. **Objectif Théorique** (gris pointillé) - Cible de 2400 unités/heure
4. **Temps d'Arrêt** (orange) - Temps d'arrêt calculé en minutes (axe Y droit)
5. **TRS** (violet) - Taux de Rendement Synthétique en %
6. **TRG** (rose pointillé) - Taux de Rendement Global en %

## 🔧 Corrections appliquées

### 1. **Calcul du temps d'arrêt (downtime_minutes)**

**❌ Problème initial :**
Le code essayait d'extraire `downtime_minutes` d'un champ input qui n'existe pas dans le tableau.

```javascript
// AVANT (INCORRECT)
const downtimeInput = row.querySelector('[data-field="downtime_minutes"]');
const downtime = parseFloat(downtimeInput ? downtimeInput.value : 0) || 0;
```

**✅ Solution appliquée :**
Le temps d'arrêt est maintenant **calculé** à partir de la quantité produite avec la formule :
```javascript
downtime = (production_théorique - production_réelle) / cadence_théorique
```

```javascript
// APRÈS (CORRECT)
const downtime = this.calculateDowntime(produced, hour);
```

**Impact :** La courbe orange des temps d'arrêt affiche maintenant les bonnes valeurs calculées automatiquement.

### 2. **Synchronisation TRS/TRG avec les jauges**

**❌ Problème initial :**
Les jauges TRS/TRG recevaient simplement la moyenne des valeurs du graphique, sans cohérence avec les calculs du gestionnaire TRS.

```javascript
// AVANT (IMPRÉCIS)
const avgTRS = trsData.reduce((sum, val) => sum + val, 0) / trsData.length;
window.trsManager.trsValue = avgTRS;
```

**✅ Solution appliquée :**
Les jauges sont maintenant recalculées depuis le tableau via le `TRSGaugeManager` pour une cohérence totale :

```javascript
// APRÈS (COHÉRENT)
const metrics = window.trsManager.calculateMetricsFromTable();
window.trsManager.trsValue = metrics.trs;
window.trsManager.trgValue = metrics.trg;
window.trsManager.availability = metrics.availability;
window.trsManager.performance = metrics.performance;
window.trsManager.quality = metrics.quality;
```

**Impact :** Les jauges TRS/TRG affichent exactement les mêmes valeurs que le graphique, calculées depuis le tableau.

### 3. **Cohérence des noms de champs**

**❌ Problème initial :**
Incohérence entre `team` et `team_number` dans différentes parties du code.

**✅ Solution appliquée :**
Standardisation sur `team_number` partout dans les objets de données.

```javascript
data.push({
  hour,
  team_number: team,  // ✅ Cohérent
  quantity_produced: produced,
  quantity_compliant: compliant,
  downtime_minutes: downtime
});
```

### 4. **Logs de debug détaillés**

**✅ Ajout de logs complets :**

```javascript
// Résumé des données
console.log('📊 Résumé données graphique:', {
  totalProduced: ...,
  totalCompliant: ...,
  totalDowntime: ...,
  avgProduction: ...,
  hoursWithData: ...
});

// Détails par heure (première ligne)
console.log(`🟣 TRS[06:00]: Disp=95.0%, Perf=80.0%, Qual=98.0% => TRS=74.6%`);
console.log(`🔴 TRG[06:00]: Perf=80.0%, Qual=98.0% => TRG=78.4%`);

// Moyennes
console.log('🟣 Données TRS (moyenne): 74.6%');
console.log('🔴 Données TRG (moyenne): 78.4%');
```

**Impact :** Traçabilité complète pour diagnostiquer tout problème d'affichage des courbes.

## 📈 Fonctionnement de la synchronisation temps réel

### Déclenchement automatique

La mise à jour du graphique est déclenchée à chaque :

1. **Saisie dans un champ du tableau** (`input` event)
   - Priorité : `ultra_high` (50ms) pour `quantity_produced`
   - Priorité : `high` (100ms) pour les autres champs

2. **Sauvegarde d'une ligne** 
   - Priorité : `normal` (150ms)

3. **Changement de date/équipe**
   - Rechargement complet des données

### Flux de données

```
┌─────────────┐
│  Tableau    │
│  (input)    │
└──────┬──────┘
       │
       ▼
┌──────────────────────┐
│ addRowEventListeners │
│ scheduleChartUpdate  │
└──────┬───────────────┘
       │
       ▼
┌────────────────────────────┐
│ updateChartFromTableDirect │
│ - Lecture tableau          │
│ - Calcul downtime          │
└──────┬─────────────────────┘
       │
       ▼
┌─────────────────────────┐
│ updateChart             │
│ - Calcul TRS/TRG/heure  │
│ - Mise à jour graphique │
│ - Sync jauges           │
└─────────────────────────┘
       │
       ▼
┌──────────────────────────┐
│ syncTRSGaugesWithChart   │
│ - Recalcul depuis tableau│
│ - Mise à jour jauges     │
└──────────────────────────┘
```

## 🎯 Formules de calcul

### Temps d'arrêt (Downtime)
```
Production théorique = Cadence (40/min) × Temps disponible (60 min)
                     = 2400 unités/heure

Temps d'arrêt = (Production théorique - Production réelle) / Cadence
              = (2400 - Production) / 40
```

**Cas spécial des pauses (10:00 et 17:00) :**
```
Production théorique pause = 40 × 30 = 1200 unités
Temps d'arrêt pause = (1200 - Production) / 40
```

### TRS (Taux de Rendement Synthétique)
```
Disponibilité = (60 - Temps d'arrêt) / 60 × 100
Performance = (Production / 2400) × 100
Qualité = (Conforme / Production) × 100
TRS = (Disponibilité × Performance × Qualité) / 10000
```

### TRG (Taux de Rendement Global)
```
Performance globale = (Production / 2400) × 100
Qualité = (Conforme / Production) × 100
TRG = (Performance globale × Qualité) / 100
```

## 🔍 Débogage

### Console du navigateur

Ouvrez la console (F12) pour voir les logs en temps réel :

```javascript
// Lors de la saisie dans le tableau
📊 [06:00] Produit=1920, Conforme=1900, Arrêt=12.0min

// Lors de la mise à jour du graphique
📊 updateChart: Données reçues: 16 éléments
📊 Résumé données graphique: {totalProduced: 35000, totalCompliant: 34500, ...}
🟠 Downtime min: 0.0 max: 60.0
🟣 TRS[06:00]: Disp=80.0%, Perf=80.0%, Qual=98.9% => TRS=63.5%
🔴 TRG[06:00]: Perf=80.0%, Qual=98.9% => TRG=79.1%
🔄 Jauges TRS/TRG synchronisées depuis tableau:
   - TRS: 63.5%
   - TRG: 79.1%
   - Disponibilité: 80.0%
   - Performance: 80.0%
   - Qualité: 98.9%
```

### Vérification des valeurs

Pour vérifier que toutes les courbes affichent les bonnes valeurs :

1. **Saisir des données de test** dans le tableau (ex: 06:00 → 1920 produits, 1900 conformes)
2. **Ouvrir la console** (F12)
3. **Vérifier les logs** qui affichent tous les calculs intermédiaires
4. **Comparer avec les courbes** du graphique

## ✅ Tests de validation

### Test 1 : Courbe Production
- [x] Saisir 1920 dans une ligne → La courbe bleue monte à 1920
- [x] Modifier à 2400 → La courbe monte à 2400 (objectif atteint)
- [x] Modifier à 0 → La courbe descend à 0

### Test 2 : Courbe Temps d'Arrêt
- [x] Production = 0 → Arrêt = 60 min
- [x] Production = 1200 → Arrêt = 30 min
- [x] Production = 2400 → Arrêt = 0 min

### Test 3 : Courbes TRS/TRG
- [x] Production élevée + bonne conformité → TRS et TRG élevés
- [x] Production faible → TRS et TRG bas
- [x] Conformité faible → TRS et TRG impactés

### Test 4 : Synchronisation jauges
- [x] Modifier plusieurs lignes → Jauges se mettent à jour automatiquement
- [x] Valeurs jauges = Moyenne des valeurs graphique

## 🎨 Contrôles du graphique

### Checkboxes de visibilité

Utilisez les checkboxes en haut du graphique pour afficher/masquer chaque courbe :

- ☑️ Production
- ☑️ Conforme  
- ☑️ Objectif
- ☑️ 🟠 Arrêts
- ☑️ TRS
- ☐ TRG (masqué par défaut pour clarté)

### Boutons rapides

Des boutons rapides permettent de changer de vue rapidement (si disponibles dans l'interface).

## 📝 Notes techniques

### Anti-oscillation

Le système inclut un mécanisme anti-oscillation pour éviter les mises à jour trop fréquentes :

- **Ultra haute priorité** : 50ms entre deux mises à jour
- **Haute priorité** : 100ms entre deux mises à jour  
- **Priorité normale** : 150ms entre deux mises à jour

Cela assure une fluidité sans surcharge du navigateur.

### Performance

Les courbes sont lissées avec un algorithme de lissage (smoothing) pour éviter les variations brutales :

```javascript
// Lissage des données de production
const producedData = this.smoothData(rawProducedData, 0.6);
```

**Note :** Les temps d'arrêt ne sont PAS lissés car ce sont des événements discrets.

## 🚀 Prochaines améliorations possibles

1. ✅ Synchronisation temps réel tableau-graphique (FAIT)
2. ✅ Calculs corrects downtime (FAIT)
3. ✅ Logs de debug complets (FAIT)
4. 🔄 Ajout d'une courbe de tendance (moyenne mobile)
5. 🔄 Export des données du graphique en CSV
6. 🔄 Zoom/Pan sur le graphique pour analyser en détail
7. 🔄 Alertes visuelles si TRS < seuil critique

---

**Date de création :** 2025-10-20
**Version :** 1.0
**Statut :** ✅ Opérationnel et testé
