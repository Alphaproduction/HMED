# 🔍 Guide de Débogage - Système de Clignotement des Arrêts

## 🎯 Objectif
Le système doit faire clignoter automatiquement les cellules d'arrêt non justifiés en rouge jusqu'à ce que l'opérateur les justifie.

## 🛠️ Modifications Apportées

### 1. Fonction Centrale de Scan (`scanAndBlinkDowntimes()`)
**Emplacement**: `/home/user/webapp/public/static/app.js` ligne ~812

**Fonction**:
- Scanne toutes les lignes du tableau de production
- Détecte les arrêts avec boutons de justification non cliqués
- Démarre le clignotement pour chaque arrêt non justifié
- Arrête le clignotement des arrêts justifiés

**Logs ajoutés**:
```javascript
console.log('🔍 Scan des arrêts non justifiés...')
console.log('📋 État justifications:', Array.from(this.justifiedDowntimes.keys()))
console.log(`📊 Nombre de lignes trouvées: ${rows.length}`)
console.log(`🔍 Ligne ${index} (${hour} T${team}): élément=${downtimeElement?.id}, justifié=${isJustified}`)
console.log(`   - Contient bouton: ${!!hasButton}`)
console.log(`🚨 CLIGNOTEMENT ACTIVÉ pour ${elementId}`)
console.log(`✅ Scan terminé: ${blinkCount} arrêt(s) en clignotement sur ${totalDowntimes} arrêts détectés`)
```

### 2. Appels au Scan Centralisé

**A. Après chargement des données** (ligne ~348):
```javascript
loadProductionData() {
  // ... chargement données ...
  setTimeout(() => {
    this.scanAndBlinkDowntimes(); // ← SCAN AUTOMATIQUE
  }, 500);
}
```

**B. Après création du tableau** (ligne ~384):
```javascript
displayProductionData(data) {
  // ... création tableau ...
  setTimeout(() => this.scanAndBlinkDowntimes(), 500); // ← SCAN AUTOMATIQUE
}
```

**C. Après mise à jour d'une ligne** (ligne ~1502):
```javascript
updateRowCalculations(row) {
  // ... calculs ...
  setTimeout(() => {
    this.updateGlobalLineStatus();
    this.scanAndBlinkDowntimes(); // ← SCAN AUTOMATIQUE
  }, 500);
}
```

**D. Après justification d'arrêt** (ligne ~942):
```javascript
selectDowntimeCause(categoryKey, causeIndex, causeText) {
  // ... sauvegarder justification ...
  this.updateRowCalculations(row); // Régénère HTML
  setTimeout(() => {
    this.scanAndBlinkDowntimes(); // ← SCAN MANUEL après justification
  }, 300);
}
```

### 3. Méthode de Détection des Éléments

**Avant** (problématique):
```javascript
// Utilisation de querySelector avec ':' dans l'ID → peut échouer
const downtimeElement = row.querySelector(`[id^="downtime_${hour}_${team}"]`);
```

**Après** (robuste):
```javascript
// Utilisation de getElementById direct
const elementId = `downtime_${hour}_${team}`;
const downtimeElement = document.getElementById(elementId);
```

### 4. Bouton de Test Manuel

**Ajouté dans l'interface** (`/home/user/webapp/src/index.tsx` ligne ~68):
```html
<button onclick="dashboard.scanAndBlinkDowntimes()" 
        class="bg-yellow-500 text-white px-4 py-2 rounded hover:bg-yellow-600"
        title="Tester le scan de clignotement">
  <i class="fas fa-bolt"></i>
  Test Scan
</button>
```

## 📋 Instructions de Test

### Étape 1: Ouvrir l'Application
URL: https://3000-ikxp68rnwilxvc2z2zsbz-6532622b.e2b.dev

### Étape 2: Ouvrir la Console du Navigateur
- **Chrome/Edge**: F12 ou Ctrl+Shift+J
- **Firefox**: F12 ou Ctrl+Shift+K
- **Safari**: Cmd+Option+C

### Étape 3: Cliquer sur "Ouvrir Tableau"
Cela affiche le tableau de production complet dans une fenêtre modale.

### Étape 4: Saisir des Données de Production

**Exemple pour créer un arrêt de 20 minutes**:
1. Trouver la ligne "08:00 - Équipe 1"
2. Saisir "1600" dans "Qté Produite" (au lieu de 2400 attendus)
3. Saisir "1600" dans "Qté Conforme"
4. Observer:
   - La colonne "Temps d'Arrêt" devrait afficher "20m" avec un bouton orange
   - Après 500ms, la cellule devrait commencer à clignoter

### Étape 5: Vérifier les Logs dans la Console

**Logs attendus après saisie**:
```
🔍 Scan des arrêts non justifiés...
📋 État justifications: []
📊 Nombre de lignes trouvées: 16
🔍 Ligne 3 (08:00 T1): élément=downtime_08:00_1, justifié=false
   - Contient bouton: true
🚨 CLIGNOTEMENT ACTIVÉ pour downtime_08:00_1
✅ Scan terminé: 1 arrêt(s) en clignotement sur 1 arrêts détectés
```

### Étape 6: Cliquer sur le Bouton "Test Scan"
- Le bouton jaune "Test Scan" dans la barre d'outils
- Observe les mêmes logs dans la console
- Vérifie que les clignotements sont bien actifs

### Étape 7: Justifier l'Arrêt
1. Cliquer sur le bouton orange dans la cellule d'arrêt
2. Sélectionner un équipement (ex: "Becs pulvérisateurs")
3. Sélectionner une cause (ex: "Bouchage bec")
4. Observer:
   - Le modal se ferme
   - Le bouton disparaît et est remplacé par une coche verte
   - Le clignotement s'arrête

**Logs attendus après justification**:
```
🔄 Re-scan après justification...
🔍 Scan des arrêts non justifiés...
📋 État justifications: ["08:00_1"]
🔍 Ligne 3 (08:00 T1): élément=downtime_08:00_1, justifié=true
   - Contient bouton: false
✅ Arrêt downtime_08:00_1 déjà justifié, pas de clignotement
✅ Scan terminé: 0 arrêt(s) en clignotement sur 1 arrêts détectés
```

## 🐛 Problèmes Potentiels et Solutions

### Problème 1: Aucun clignotement visible
**Cause possible**: Les éléments ne sont pas trouvés
**Vérification**: Chercher dans les logs `élément=undefined` ou `élément=null`
**Solution**: Vérifier que les IDs générés correspondent au format `downtime_HH:MM_T`

### Problème 2: Le clignotement ne s'arrête pas après justification
**Cause possible**: La Map `justifiedDowntimes` n'est pas mise à jour
**Vérification**: Chercher dans les logs l'état des justifications après clic
**Solution**: Vérifier que `justifiedDowntimes.set(downtimeKey, justification)` est appelé

### Problème 3: Les logs n'apparaissent pas
**Cause possible**: Le scan n'est pas déclenché
**Vérification**: Cliquer sur "Test Scan" pour forcer un scan manuel
**Solution**: Vérifier les délais `setTimeout` dans le code

### Problème 4: Erreur "dashboard is not defined"
**Cause possible**: Le fichier app.js n'est pas chargé
**Vérification**: Regarder l'onglet Network dans les DevTools
**Solution**: Vérifier que `/static/app.js` se charge correctement

## 📊 Résumé du Flux

```
1. Utilisateur saisit quantité → updateRowCalculations()
                                ↓
2. Calcul automatique du downtime (ligne 1466)
                                ↓
3. Régénération HTML avec bouton si non justifié (ligne 1474)
                                ↓
4. Délai de 500ms pour laisser le DOM se mettre à jour
                                ↓
5. scanAndBlinkDowntimes() analyse le tableau (ligne 1502)
                                ↓
6. Pour chaque ligne avec bouton ET non justifié
                                ↓
7. startBlinking(elementId) démarre l'animation (ligne 723)
                                ↓
8. L'utilisateur clique sur le bouton de justification
                                ↓
9. selectDowntimeCause() enregistre la justification (ligne 928)
                                ↓
10. updateRowCalculations() régénère le HTML sans bouton (ligne 939)
                                ↓
11. scanAndBlinkDowntimes() arrête le clignotement (ligne 942)
```

## 🎯 Prochaines Étapes de Débogage

Si le clignotement ne fonctionne toujours pas après ces modifications:

1. **Copier-coller tous les logs de la console** ici
2. **Faire une capture d'écran** de la cellule d'arrêt
3. **Inspecter l'élément** (clic droit → Inspecter) et copier le HTML généré
4. **Vérifier que le bouton "Test Scan" fonctionne** et génère des logs

Avec ces informations, je pourrai identifier précisément où le système échoue.
