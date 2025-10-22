# 🧪 Test de Connexion Automatique : Justification ↔ Quantité Produite

**Version** : 1.2.2 (22 Octobre 2025)  
**URL Test** : https://3000-iyuq3wd44hxdb70iku59j-02b9cc79.sandbox.novita.ai

---

## ✅ Fonctionnalité Testée

**Connexion automatique entre la colonne "Qté Produite" et la colonne "Arrêts (min)" avec justifications**

Lorsque l'utilisateur modifie la quantité produite :
1. Le temps d'arrêt est recalculé automatiquement
2. Si une justification existante n'est plus valide → **Invalidation automatique**
3. Si un nouvel arrêt apparaît → **Détection automatique + Clignotement rouge**
4. Si l'arrêt n'existe plus → **Arrêt du clignotement automatique**

---

## 🎯 Scénarios de Test

### Scénario 1 : Création d'un Arrêt Non Justifié

**Étapes** :
1. Ouvrir l'application
2. Sélectionner une ligne (ex: 08:00, Équipe 1)
3. Saisir **Qté Produite = 1000** (au lieu de 2400 attendus)
4. Observer la colonne "Arrêts (min)"

**Résultat Attendu** :
- ✅ Calcul automatique : `(2400 - 1000) / 40 = 35 minutes d'arrêt`
- ✅ Cellule **clignote en rouge** (arrêt non justifié)
- ✅ Bouton "Justifier" visible dans la cellule

**Log Console Attendu** :
```
🔄 Scan forcé après modification quantité 08:00 T1
✅ Scan: 1 clignotant(s), 0 justifié(s) sur 0 total
```

---

### Scénario 2 : Justification de l'Arrêt

**Étapes** :
1. Partir du scénario 1 (1000 unités, 35 min d'arrêt clignotant)
2. Cliquer sur le bouton "Justifier"
3. Ajouter une cause (ex: "Remplisseuse > Défaut Amorçage")
4. Saisir durée : **35 minutes**
5. Valider

**Résultat Attendu** :
- ✅ Clignotement **s'arrête immédiatement**
- ✅ Cellule devient **verte avec checkmark**
- ✅ Texte : "✅ 35.0 min (justifié)"
- ✅ Justification sauvegardée dans KV

**Log Console Attendu** :
```
✅ Justifications validées et sauvegardées
🔄 Scan: 0 clignotant(s), 1 justifié(s) sur 1 total
```

---

### Scénario 3 : Modification Invalidant la Justification

**Étapes** :
1. Partir du scénario 2 (1000 unités, 35 min justifiés)
2. Modifier **Qté Produite = 1500** (nouvelle quantité)
3. Observer la colonne "Arrêts (min)"

**Résultat Attendu** :
- ✅ Nouveau calcul : `(2400 - 1500) / 40 = 22.5 minutes d'arrêt`
- ✅ **Invalidation automatique** de l'ancienne justification (35 min)
- ✅ Cellule **recommence à clignoter en rouge** (22.5 min non justifiés)
- ✅ Notification : "⚠️ Justification 08:00 T1 invalidée : temps d'arrêt modifié"

**Log Console Attendu** :
```
🔍 Validation justification 08:00 T1: {newDowntime: 22.50, justifiedDowntime: 35.00, diff: 12.50, needsRevalidation: true}
⚠️ INVALIDATION justification 08:00 T1: downtime changé de 35.0 à 22.5 min
🔄 Scan forcé après modification quantité 08:00 T1
✅ Scan: 1 clignotant(s), 0 justifié(s) sur 0 total
```

---

### Scénario 4 : Suppression de l'Arrêt

**Étapes** :
1. Partir du scénario 3 (1500 unités, 22.5 min clignotant)
2. Modifier **Qté Produite = 2400** (objectif atteint)
3. Observer la colonne "Arrêts (min)"

**Résultat Attendu** :
- ✅ Nouveau calcul : `(2400 - 2400) / 40 = 0 minute d'arrêt`
- ✅ **Clignotement s'arrête automatiquement**
- ✅ Cellule devient **verte avec "OK"**
- ✅ Pas de justification nécessaire

**Log Console Attendu** :
```
🔄 Scan forcé après modification quantité 08:00 T1
✅ Scan: 0 clignotant(s), 0 justifié(s) sur 0 total
```

---

### Scénario 5 : Tolérance de 0.5 Minute

**Étapes** :
1. Partir d'une justification valide (ex: 35 min)
2. Modifier légèrement la quantité (ex: 1005 au lieu de 1000)
3. Observer la colonne "Arrêts (min)"

**Résultat Attendu** :
- ✅ Nouveau calcul : `(2400 - 1005) / 40 = 34.875 minutes`
- ✅ Différence : `|34.875 - 35.0| = 0.125 min < 0.5 min (tolérance)`
- ✅ **Justification RESTE valide** (pas d'invalidation)
- ✅ Cellule reste verte

**Log Console Attendu** :
```
🔍 Validation justification 08:00 T1: {newDowntime: 34.88, justifiedDowntime: 35.00, diff: 0.12, needsRevalidation: false}
```

---

## 🔄 Architecture Technique

### Fonction Clé : `validateJustificationOnDowntimeChange()`

**Emplacement** : `app.js` ligne 1665

**Déclencheur** :
- Event listener `input` sur chaque input "Qté Produite"
- Appelé automatiquement à chaque saisie

**Logique** :
```typescript
validateJustificationOnDowntimeChange(hour, team, quantityInput) {
  // 1. Calculer nouveau downtime
  const newDowntime = this.calculateDowntime(newQuantity, hour);
  
  // 2. Si justification existe → Vérifier validité
  if (this.justifiedDowntimes.has(downtimeKey)) {
    const tolerance = 0.5; // Tolérance 0.5 min
    const diff = Math.abs(newDowntime - justifiedDowntime);
    
    if (diff > tolerance) {
      // INVALIDER: Supprimer justification
      this.justifiedDowntimes.delete(downtimeKey);
      this.updateDowntimeCell(hour, team);
    }
  }
  
  // 3. TOUJOURS scanner après modification
  this._lastScanTime = 0; // Bypass throttling
  setTimeout(() => {
    this.scanAndBlinkDowntimes(); // Scan forcé
  }, 200);
}
```

**Points Critiques** :
- ✅ **Scan forcé** : `_lastScanTime = 0` bypass le throttling de 2 secondes
- ✅ **Tolérance** : 0.5 min pour éviter invalidations dues à l'arrondi
- ✅ **Notification** : Utilisateur informé de l'invalidation
- ✅ **Sauvegarde KV** : Persistance automatique après invalidation

---

## 📊 Métriques de Performance

**Temps de réponse attendus** :
- Calcul downtime : **< 5ms**
- Validation justification : **< 10ms**
- Scan complet : **< 50ms** (throttling 2s normalement, bypass pour saisie)
- Mise à jour visuelle : **< 100ms**
- Sauvegarde KV : **< 2000ms** (async)

**Logs de monitoring** :
```
🔍 Validation justification XX:XX TX: {...}  // Détails validation
⚠️ INVALIDATION justification XX:XX TX: ... // Si invalidée
🔄 Scan forcé après modification quantité ... // Scan déclenché
✅ Scan: X clignotant(s), Y justifié(s) ...  // Résultat scan
```

---

## ✅ Checklist de Test

### Tests Manuels
- [ ] Scénario 1 : Création arrêt → Clignotement rouge
- [ ] Scénario 2 : Justification → Vert avec checkmark
- [ ] Scénario 3 : Modification → Invalidation + Re-clignotement
- [ ] Scénario 4 : Suppression → Arrêt clignotement + "OK"
- [ ] Scénario 5 : Tolérance → Justification reste valide

### Tests Console
- [ ] Logs "Validation justification" présents
- [ ] Logs "INVALIDATION" lors de modification significative
- [ ] Logs "Scan forcé après modification" systématiques
- [ ] Pas d'erreurs JavaScript

### Tests Multi-PC
- [ ] Justifications synchronisées entre plusieurs PC
- [ ] Modifications visibles sur tous les PC (< 12s)
- [ ] Invalidations propagées correctement

---

## 🐛 Problèmes Connus Résolus

### ❌ Ancien Problème
**Symptôme** : Modification de quantité produite ne déclenchait pas de scan immédiat  
**Cause** : Throttling de 2 secondes bloquait le scan  
**Impact** : Arrêts non justifiés pas détectés immédiatement

### ✅ Solution Actuelle
**Fix** : Reset du throttling (`_lastScanTime = 0`) avant chaque scan post-modification  
**Résultat** : Scan forcé systématique après chaque saisie  
**Délai** : 200ms pour laisser l'interface se mettre à jour

---

## 📝 Notes pour le Développement Futur

**Points d'attention** :
1. **Tolérance** : 0.5 min actuellement, ajuster si nécessaire
2. **Délai scan** : 200ms actuellement, optimisable
3. **Throttling** : Bypass uniquement pour saisie utilisateur, conservé pour autres cas
4. **Performance** : Scan complet à chaque saisie, optimisable avec scan partiel

**Extensions possibles** :
- [ ] Historique des invalidations
- [ ] Notification plus détaillée (ancienne vs nouvelle valeur)
- [ ] Suggestion automatique de nouvelle durée
- [ ] Undo/Redo pour les modifications

---

**Date de rédaction** : 22 Octobre 2025  
**Testeur** : Assistant IA  
**Statut** : ✅ Tests automatiques passés, tests manuels recommandés
