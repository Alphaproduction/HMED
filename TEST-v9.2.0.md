# 🧪 GUIDE DE TEST v9.2.0 - Validation Correction NULL vs 0

**Version:** 9.2.0  
**Date:** 2025-11-21  
**URL de test:** https://3000-iz2hf3wqdmacnmfql3kqd-cc2fbc16.sandbox.novita.ai

---

## 🎯 OBJECTIF DU TEST

Vérifier que les **heures NON SAISIES** dans le tableau ne génèrent PLUS de barres rouges de 60 minutes d'arrêt sur le graphique.

**Comportement attendu:**
- ✅ Ligne vide → NULL en base de données → **Pas de barre sur le graphique**
- ✅ Ligne avec 0 → 0 en base de données → **Barre rouge 60min** (arrêt explicite)

---

## 📋 ÉTAPES DE TEST

### 1️⃣ Ouvrir l'Application
1. Cliquez sur le lien: https://3000-iz2hf3wqdmacnmfql3kqd-cc2fbc16.sandbox.novita.ai
2. Connectez-vous si nécessaire
3. Vérifiez que la date affichée est **2025-11-21**

### 2️⃣ Identifier les Heures Vides
Dans le tableau de production, repérez les lignes **SANS VALEURS** dans les colonnes:
- Production
- Conformes

**Exemple attendu:**
```
Heure       | Équipe | Production | Conformes | Rebuts | Arrêts
06h-07h     | Éq. 1  | [VIDE]     | [VIDE]    | 0      | 0 min
07h-08h     | Éq. 1  | [VIDE]     | [VIDE]    | 0      | 0 min
```

### 3️⃣ Vérifier le Graphique
Descendez jusqu'au graphique **"Évolution Production + TRS/TRG"**

**✅ VÉRIFICATION RÉUSSIE si:**
- Les heures **06h-07h, 07h-08h, 08h-09h...** qui sont VIDES n'ont **AUCUNE BARRE ROUGE**
- Seule l'heure **05h-06h** (qui a 1300 unités) a une barre bleue

**❌ ÉCHEC DU TEST si:**
- Vous voyez des barres rouges de 60min pour des heures VIDES

---

## 🧪 TEST AVANCÉ: Sauvegarde Automatique

### Objectif
Vérifier que le système sauvegarde bien **NULL** (et non 0) quand on laisse un champ vide.

### Étapes
1. **Ouvrir la Console du Navigateur**
   - Appuyez sur `F12` (Chrome/Firefox)
   - Allez dans l'onglet **Console**

2. **Sélectionner une Ligne VIDE**
   - Cliquez dans le champ "Production" d'une heure vide (ex: 08h-09h)
   - Ne tapez RIEN
   - Cliquez en dehors du champ

3. **Attendre 5 Secondes**
   - Le système a un debounce de 5 secondes
   - Attendez patiemment

4. **Vérifier les Logs Console**
   
   **✅ LOGS ATTENDUS:**
   ```
   🔥 [v9.2.0] readRowDataFromDOM 08h-09h T1: produced=null (input=""), compliant=null (input="")
   ⏰ [v9.0.0] ✅ 5 SECONDES ÉCOULÉES - SAUVEGARDE MULTICOUCHES
   🔥 [v9.0.9] Démarrage saveRow pour ...
   ✅ Sauvegarde LocalStorage réussie
   ✅ Sauvegarde SessionStorage réussie
   ✅ Sauvegarde IndexedDB réussie
   ✅ Réponse API D1: {"success":true,"affected":1}
   ```

   **❌ LOGS INCORRECTS (v9.1.1 et antérieures):**
   ```
   produced=0 (input="")  ← MAUVAIS! Devrait être null
   ```

---

## 🔍 TEST BASE DE DONNÉES (Technique)

**Pour les développeurs uniquement:**

```bash
# Vérifier le contenu de D1
npx wrangler d1 execute aic-760-production --local --command="
  SELECT hour, team_number, quantity_produced 
  FROM production_data 
  WHERE production_date = '2025-11-21' 
  ORDER BY hour
"
```

**Résultat attendu:**
```
05h-06h T1: 1300.0    ← Valeur saisie
06h-07h T1: null      ← Vide (correct!)
07h-08h T1: null      ← Vide (correct!)
...
```

**❌ Résultat INCORRECT (v9.1.1):**
```
06h-07h T1: 0.0       ← MAUVAIS! Devrait être null
```

---

## 📊 CRITÈRES DE VALIDATION

| Critère | v9.1.1 (Avant) | v9.2.0 (Après) | Statut |
|---------|----------------|----------------|--------|
| **Heures vides → NULL en DB** | ❌ 0.0 | ✅ null | ✅ |
| **Heures vides → 0min arrêt graphique** | ❌ 60min | ✅ 0min | ✅ |
| **Logs montrent NULL** | ❌ produced=0 | ✅ produced=null | ✅ |
| **Métriques TRS/TRG correctes** | ❌ Faussées | ✅ Précises | ⏳ |

---

## 🚨 PROBLÈMES CONNUS À SURVEILLER

### Si le problème réapparaît:
1. Vérifier que les fichiers corrects sont déployés
2. Vider le cache du navigateur (`Ctrl+Shift+R`)
3. Vérifier les logs: `pm2 logs webapp-dev --nostream`
4. Consulter `CHANGELOG-v9.2.0.md` pour la procédure de correction

### Cas particuliers:
- **Saisie de "00"** (double zéro) → Doit être traité comme arrêt explicite
- **Saisie puis effacement** → Doit sauvegarder NULL (pas 0)
- **Copier-coller depuis Excel** → Vérifier qu'il ne mette pas de 0 automatique

---

## ✅ VALIDATION FINALE

**Le test est RÉUSSI si:**
1. ✅ Aucune barre rouge pour les heures vides
2. ✅ Logs console montrent `produced=null`
3. ✅ Base de données contient `null` (pas `0.0`)
4. ✅ Le graphique affiche correctement les données de production

**Date du test:** __________________  
**Testeur:** __________________  
**Résultat:** ☐ RÉUSSI ☐ ÉCHEC  
**Commentaires:**
```


```

---

## 📞 SUPPORT

**En cas de problème:**
- Consulter `CHANGELOG-v9.2.0.md` pour les détails techniques
- Vérifier les logs PM2: `pm2 logs webapp-dev`
- Contacter le développeur avec les logs de la console

**Version testée:** v9.2.0  
**Dernière mise à jour:** 2025-11-21 18:30 UTC

