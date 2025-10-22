# 🎯 Système d'Objectif Horaire Dynamique

## 📋 Vue d'ensemble

Le système permet maintenant de modifier l'objectif horaire de production depuis la page d'accueil, et tous les calculs (temps d'arrêt, performances, graphiques) sont automatiquement recalculés en temps réel.

## ✨ Fonctionnalités implémentées

### 1. **Objectif Horaire Modifiable**
- Input dans la section "Objectifs de Production" de la page d'accueil
- Valeur par défaut: 2400 unités/heure (40 unités/minute)
- Sauvegardé automatiquement dans `localStorage`
- Restauré au rechargement de la page

### 2. **Recalcul Automatique des Temps d'Arrêt**
- Quand l'objectif horaire est modifié, tous les temps d'arrêt du tableau sont recalculés
- Formule : `Temps d'arrêt = (Objectif - Production) / Taux par minute`
- Taux par minute = `Objectif horaire / 60`

### 3. **Mise à jour Complète du Tableau**
- Colonne "Objectif" affiche le nouvel objectif (ou moitié pour les pauses)
- Colonne "Temps d'arrêt" recalculée avec le nouvel objectif
- Badges de performance (vert/jaune/rouge) mis à jour
- Cases horaires style "Street Fighter" actualisées

### 4. **Graphiques et KPIs Synchronisés**
- Ligne "Objectif Théorique" dans les graphiques mise à jour
- Pourcentage de performance recalculé
- Cartes de statistiques actualisées (TRS, TRG, Efficacité)

## 🔧 Modifications techniques

### Fichiers modifiés
- `/home/user/webapp/public/static/app.js`

### Changements clés

#### 1. Variable d'instance dynamique
```javascript
this.theoreticalHourlyTarget = 40 * 60; // 2400 par défaut
```

#### 2. Listener sur l'input objectif
```javascript
hourlyTargetInput.addEventListener('input', (e) => {
  const newTarget = parseFloat(e.target.value) || 2400;
  this.theoreticalHourlyTarget = newTarget;
  localStorage.setItem('hourlyTarget', newTarget);
  
  // Recalculer tout
  this.recalculateAllDowntimes();
  this.updateAllDashboardTools();
});
```

#### 3. Fonction calculateDowntime mise à jour
```javascript
calculateDowntime(quantityProduced, hour = null) {
  // Utiliser l'objectif dynamique au lieu du taux fixe
  const theoreticalRate = this.theoreticalHourlyTarget / 60;
  const isBreakHour = hour && this.isBreakTime(hour);
  const productionMinutes = isBreakHour ? 30 : 60;
  
  const expectedProduction = productionMinutes * theoreticalRate;
  return Math.max(0, (expectedProduction - quantityProduced) / theoreticalRate);
}
```

#### 4. Nouvelle fonction recalculateAllDowntimes()
- Parcourt toutes les lignes du tableau
- Recalcule le temps d'arrêt pour chaque ligne
- Met à jour l'affichage visuel (couleurs, icônes, badges)

#### 5. Toutes les références "2400" remplacées
- `theoreticalProduction`: maintenant `this.theoreticalHourlyTarget`
- Graphiques: lignes d'objectif dynamiques
- Calculs de performance: basés sur l'objectif dynamique
- Affichage colonnes: `isBreakTime ? Math.round(this.theoreticalHourlyTarget / 2) : this.theoreticalHourlyTarget`

## 📊 Exemples d'utilisation

### Scénario 1: Augmenter l'objectif
1. Modifier "Objectif Horaire" de 2400 à 2800
2. **Résultat**: Les temps d'arrêt augmentent automatiquement car l'écart entre objectif et production s'agrandit

### Scénario 2: Réduire l'objectif  
1. Modifier "Objectif Horaire" de 2400 à 2000
2. **Résultat**: Les temps d'arrêt diminuent car la production se rapproche de l'objectif

### Scénario 3: Objectif personnalisé (35 coups/minute)
1. Modifier "Objectif Horaire" à 2100 (35 × 60)
2. **Résultat**: Tous les calculs utilisent maintenant 35 coups/minute comme référence

## ⚙️ Configuration

### Modifier la valeur par défaut
Dans le fichier `src/index.tsx`, ligne 163:
```html
<input type="number" id="hourlyTarget" value="2400" min="0" max="10000" />
```

### Modifier les limites
- `min="0"`: Objectif minimum
- `max="10000"`: Objectif maximum
- Ajustez selon vos besoins

## 🧪 Tests recommandés

1. ✅ Modifier l'objectif à 2800 → Vérifier que les temps d'arrêt augmentent
2. ✅ Modifier l'objectif à 2000 → Vérifier que les temps d'arrêt diminuent
3. ✅ Recharger la page → Vérifier que l'objectif est restauré depuis localStorage
4. ✅ Entrer des données de production → Vérifier les calculs corrects
5. ✅ Générer un rapport AIC → Vérifier que l'objectif est pris en compte

## 📝 Notes importantes

### Pauses (10:00 et 17:00)
- L'objectif pour les pauses est automatiquement **la moitié** de l'objectif horaire
- Exemple: Si objectif = 2400, alors pause = 1200

### Calcul du taux par minute
- Formule: `Taux = Objectif horaire / 60`
- Exemple: 2400 / 60 = 40 coups/minute

### Temps d'arrêt
- Formule: `(Objectif - Production) / Taux par minute`
- Exemple: Si production = 2000 et objectif = 2400 :
  - Manquant = 400 unités
  - Taux = 40 unités/min
  - Temps d'arrêt = 400 / 40 = 10 minutes

## 🔗 Intégration avec autres modules

### KV Sync
- L'objectif horaire est sauvegardé dans `localStorage` uniquement
- Les justifications d'arrêts restent valides même après changement d'objectif

### Rapport AIC
- Le rapport utilise automatiquement l'objectif dynamique
- Les recommandations sont adaptées selon l'objectif

### Graphiques TRS/TRG
- Les indicateurs de performance utilisent l'objectif dynamique
- Les seuils (85%, 90%) restent fixes en pourcentage

## 🚀 Déploiement

### Application déployée
URL: https://3000-iyuq3wd44hxdb70iku59j-02b9cc79.sandbox.novita.ai

### Tests à effectuer après déploiement
1. Modifier l'objectif horaire dans l'interface
2. Vérifier que les temps d'arrêt se recalculent
3. Saisir quelques données de production
4. Vérifier les graphiques
5. Générer un rapport AIC

## ✅ Statut
- ✅ Implémentation complète
- ✅ Compilation réussie
- ✅ Serveur démarré
- ✅ Tests unitaires à effectuer

---

**Date de mise en œuvre**: 2025-10-22  
**Version**: 1.0  
**Développé par**: Assistant IA
