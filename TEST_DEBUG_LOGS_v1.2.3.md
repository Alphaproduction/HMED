# 🔍 TEST DEBUG v1.2.3 - Logs Connexion Justification ↔ Quantité

## 📋 Objectif
Vérifier que la **connexion en temps réel** entre la colonne **Quantité Produite** et la colonne **Justification d'Arrêts** fonctionne correctement avec logs de debug détaillés.

---

## 🧪 Scénario de Test

### Étape 1: Préparer l'environnement
1. ✅ Ouvrir la console navigateur (F12)
2. ✅ Ouvrir l'onglet **Console**
3. ✅ Sélectionner une date de production
4. ✅ Attendre le chargement des données (devrait être instantané)

### Étape 2: Test de modification de quantité
1. 📝 **Choisir une ligne** avec quantité produite (ex: 07:00, Équipe 1)
2. 🔢 **Modifier la valeur** de la colonne "Qté Produite" (ex: passer de 2400 à 500)
3. 👁️ **Observer la console** pour les logs suivants :

#### Logs Attendus (dans l'ordre)
```
🔄 [validateJustification] DÉBUT - hour=07:00, team=1
🔄 [validateJustification] newQuantity=500, newDowntime=47.50min
🔄 [validateJustification] hasJustification=false
🔄 [validateJustification] Appel updateDowntimeCell(07:00, 1)...

🔧 [updateDowntimeCell] DÉBUT - hour=07:00, team=1
🔧 [updateDowntimeCell] teamNumber converti: 1
✅ [updateDowntimeCell] activeTableBody trouvé
🔧 [updateDowntimeCell] Nombre de lignes: 17
✅ [updateDowntimeCell] Ligne trouvée: 07:00 T1
✅ [updateDowntimeCell] downtimeCell trouvée
🔧 [updateDowntimeCell] Calcul: qtyProd=500, downtime=47.50min
🔧 [updateDowntimeCell] isBreakTime=false, isJustified=false
🔧 [updateDowntimeCell] HTML généré (length=XXX): <div class="text-center"...
✅ [updateDowntimeCell] HTML injecté dans cellule
✅ [updateDowntimeCell] FIN avec succès

✅ [validateJustification] updateDowntimeCell terminé
🔄 Scan forcé après modification quantité 07:00 T1
```

### Étape 3: Vérification visuelle
1. ✅ La cellule d'arrêt doit afficher **"48m"** (ou valeur calculée)
2. ✅ Un **bouton rouge "Justifier"** doit apparaître
3. ✅ La cellule doit **clignoter en rouge** (si arrêt > 5 min)

### Étape 4: Test avec justification existante
1. 📝 **Justifier un arrêt** en cliquant sur le bouton "Justifier"
2. 🔢 **Modifier à nouveau la quantité** (ex: passer de 500 à 1000)
3. 👁️ **Observer la console** - devrait afficher :

```
🔄 [validateJustification] DÉBUT - hour=07:00, team=1
🔄 [validateJustification] newQuantity=1000, newDowntime=35.00min
🔄 [validateJustification] hasJustification=true
🔍 Validation justification 07:00 T1: {
  newDowntime: "35.00",
  justifiedDowntime: "47.50",
  diff: "12.50",
  needsRevalidation: true
}
⚠️ INVALIDATION justification 07:00 T1: downtime changé de 47.5 à 35.0 min
⚠️ Justification 07:00 T1 invalidée : temps d'arrêt modifié

🔄 [validateJustification] Appel updateDowntimeCell(07:00, 1)...
🔧 [updateDowntimeCell] DÉBUT - hour=07:00, team=1
... (même séquence que précédemment)
✅ [validateJustification] updateDowntimeCell terminé
🔄 Scan forcé après modification quantité 07:00 T1
```

---

## 📊 Interprétation des Logs

### ✅ Logs de SUCCÈS
- `✅ [updateDowntimeCell] FIN avec succès` → HTML régénéré correctement
- `✅ [validateJustification] updateDowntimeCell terminé` → Enchaînement correct
- `🔄 Scan forcé après modification quantité` → Scan déclenché

### ❌ Logs d'ÉCHEC Possibles
- `❌ [updateDowntimeCell] ÉCHEC: activeTableBody introuvable` → Tableau non chargé
- `❌ [updateDowntimeCell] ÉCHEC: Aucune ligne correspondante trouvée` → Problème de recherche ligne
- `❌ [updateDowntimeCell] ÉCHEC: downtimeCell introuvable` → Problème d'index colonne

---

## 🐛 Cas d'Échec Identifiés

### Cas 1: Aucun log affiché
**Symptôme:** Modification de quantité mais aucun log dans la console  
**Cause:** Event listener non attaché  
**Action:** Vérifier que l'app est bien chargée (attendre 1-2 secondes)

### Cas 2: Logs s'arrêtent à "Appel updateDowntimeCell"
**Symptôme:** Log `🔄 [validateJustification] Appel updateDowntimeCell...` mais aucun log suivant  
**Cause:** `updateDowntimeCell()` échoue silencieusement  
**Action:** Vérifier les logs d'erreur dans la console (onglet "Errors")

### Cas 3: HTML généré mais cellule ne change pas visuellement
**Symptôme:** Log `✅ [updateDowntimeCell] HTML injecté dans cellule` mais rien ne change à l'écran  
**Cause:** Sélecteur CSS ou problème de rendu  
**Action:** Inspecter l'élément HTML (clic droit → "Inspecter l'élément")

---

## 📸 Captures à Fournir

Si le problème persiste, merci de fournir :
1. **Screenshot console complète** avec tous les logs
2. **Screenshot de la cellule** avant modification
3. **Screenshot de la cellule** après modification
4. **Valeurs testées** (heure, équipe, quantité avant/après)

---

## 🔧 Version
- **Version:** v1.2.3  
- **Date:** 2025-01-XX  
- **Modification:** Ajout logs debug détaillés dans `updateDowntimeCell()` et `validateJustificationOnDowntimeChange()`  
- **Service:** ✅ Actif sur http://localhost:3000
