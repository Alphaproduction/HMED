# 🧪 Guide de Test Rapide v4.0.242

**Pour :** Utilisateurs finaux / Opérateurs production  
**Version :** v4.0.242 (PAC - Protocole Anti-Collision)  
**Date :** 2025-11-19  
**URL :** https://84163748.ch09.pages.dev

---

## 🎯 TEST CRITIQUE : Justification Sans Perte de Données

**Ce bug était présent dans TOUTES les versions avant v4.0.242 :**
- Vous saisissiez "1200" dans les quantités
- Vous justifiez un arrêt
- **BUG** : Les valeurs passaient à vide/zéro/null

**v4.0.242 corrige définitivement ce problème avec PAC (Protocole Anti-Collision).**

---

## 📝 TEST EN 5 MINUTES

### Étape 1 : Saisir des Quantités (30 secondes)

1. Ouvrir : https://84163748.ch09.pages.dev
2. Sélectionner **date du jour** et **Équipe 1**
3. Dans la ligne **12h-13h**, saisir :
   - **Quantité Produite :** `1200`
   - **Quantité Conforme :** `1200`
4. **Attendre 3 secondes** (auto-save automatique)
5. Vérifier que les valeurs sont toujours affichées : `1200`

**✅ ATTENDU :** Valeurs `1200` visibles dans les champs

---

### Étape 2 : Justifier un Arrêt (1 minute)

6. **SANS RAFRAÎCHIR LA PAGE**, cliquer sur le bouton **"Justifier"** de la ligne 12h-13h
7. Dans le modal qui s'ouvre :
   - **Motif d'arrêt :** Sélectionner "Changement de format"
   - **Impact TRS :** Saisir `30` (30 minutes)
   - **Commentaire :** (optionnel) "Test v4.0.242"
8. Cliquer **"Valider"**
9. Le modal se ferme

**✅ ATTENDU :** Les valeurs `1200` sont TOUJOURS affichées (pas vides, pas null)

---

### Étape 3 : Vérifier la Persistance (30 secondes)

10. **Rafraîchir la page complète** (F5 ou Ctrl+R)
11. Vérifier ligne 12h-13h :
    - **Quantité Produite :** Doit afficher `1200`
    - **Quantité Conforme :** Doit afficher `1200`
    - **Icône justification :** Doit être présent (badge avec icône historique)

**✅ ATTENDU :** Toutes les données sont persistées correctement

---

### Étape 4 : Tester Justifications Multiples (2 minutes)

12. Préparer 2 autres lignes avec quantités :
    - **13h-14h :** `1300` / `1300`
    - **14h-15h :** `1400` / `1400`
13. Attendre 3 secondes (auto-save)
14. **Sans rafraîchir**, justifier les 2 lignes une par une :
    - Motif : "Changement de format"
    - Impact : `20` minutes chacune
15. Vérifier que les valeurs `1300` et `1400` sont toujours affichées

**✅ ATTENDU :** Aucune perte de données sur les 3 lignes justifiées

---

### Étape 5 : Test Final - Modification Après Justification (1 minute)

16. Modifier la ligne **12h-13h** (déjà justifiée) :
    - Changer **Quantité Produite :** `1250` (au lieu de 1200)
    - Changer **Quantité Conforme :** `1250`
17. Attendre 3 secondes (auto-save)
18. Rafraîchir la page (F5)
19. Vérifier ligne 12h-13h :
    - Valeurs : `1250` / `1250`
    - Justification : Toujours présente

**✅ ATTENDU :** Modification réussie, justification conservée

---

## 🎉 RÉSULTAT FINAL

Si TOUS les tests passent (✅) :

**🔥 v4.0.242 FONCTIONNE PARFAITEMENT !**

Le Protocole Anti-Collision (PAC) protège vos données en 3 couches :
1. **Blocage préventif** : Empêche écrasement pendant saisie
2. **Fusion intelligente** : Préserve données existantes
3. **Priorité DOM** : Lit toujours les valeurs les plus récentes

---

## ⚠️ SI UN TEST ÉCHOUE

### Symptôme : Valeurs Disparaissent Après Justification

**Action Immédiate :**

1. **Ouvrir Console Navigateur** (F12 sur Chrome/Firefox)
2. **Chercher dans les logs :**
   ```
   🔥🔥🔥 APP.JS v4.0.242 CHARGÉ - PAC ACTIF!
   ```
   - **Présent** → Version correcte chargée
   - **Absent** → Cache navigateur, voir solution ci-dessous

3. **Forcer Refresh Cache :**
   - **Windows :** Ctrl + Shift + R
   - **Mac :** Cmd + Shift + R
   - **Alternative :** Ouvrir en mode navigation privée

4. **Re-tester** : Recommencer Étape 1 à 5

5. **Si problème persiste :**
   - Prendre screenshot console (F12)
   - Noter heure exacte du problème
   - Noter ligne/équipe/date testée
   - Contacter support technique

---

### Symptôme : Auto-Save Très Lent (>5 secondes)

**Vérifications :**

1. **Tester connexion réseau :**
   ```
   Ouvrir : https://84163748.ch09.pages.dev/api/health
   Résultat attendu : {"status": "ok", "database": "online"}
   ```

2. **Si health check OK mais auto-save lent :**
   - Vérifier que vous n'avez pas des dizaines de lignes avec justifications
   - Possibilité : Trop de données à calculer simultanément
   - Contacter support pour optimisation

---

### Symptôme : Erreur "500" ou "Database Error"

**Action :**

1. **Vérifier status Cloudflare :**
   - Ouvrir : https://www.cloudflarestatus.com
   - Vérifier si incident en cours

2. **Attendre 2 minutes** et re-tester

3. **Si persiste :**
   - Screenshot de l'erreur
   - Noter heure exacte
   - Contacter support immédiatement

---

## 🔍 LOGS À VÉRIFIER (Pour Debugging)

Si vous voulez vérifier que PAC est actif :

1. **Ouvrir Console** (F12)
2. **Au chargement de la page**, vous devez voir :

```javascript
🔥🔥🔥 APP.JS v4.0.242 CHARGÉ - PAC ACTIF!
📍 Timestamp: 1700000000000
🛡️ PAC COUCHE 1: Flag isInputActive + Merge intelligent loadProductionData
🛡️ PAC COUCHE 2: Suppression loadProductionData des saves/justifications
🛡️ PAC COUCHE 3: atomic-data-manager lit DOM avant AppContext
```

3. **Pendant que vous saisissez des valeurs** :

```javascript
🔥 [PAC v4.0.242] isInputActive activé
💾 [v4.0.242] Auto-save ligne ID=XX avec produced=1200, compliant=1200
✅ [PAC v4.0.242] Ligne sauvegardée avec succès
🔓 [PAC v4.0.242] isInputActive désactivé après 500ms
```

4. **Pendant justification** :

```javascript
🔥 [PAC v4.0.242] Quantités lues depuis DOM (rowId=XX):
   quantity_produced: 1200
   quantity_compliant: 1200

🔥🔥🔥 [v4.0.242] VALEURS TRANSFORMÉES:
   → produced: 1200
   → compliant: 1200
```

**Si vous voyez ces logs → PAC fonctionne correctement ! ✅**

---

## 📞 SUPPORT

### Informations à Fournir en Cas de Problème

1. **Environnement :**
   - Navigateur : Chrome / Firefox / Safari / Edge
   - Version navigateur : (ex: Chrome 119)
   - Système : Windows / Mac / Linux

2. **Reproduction du problème :**
   - Date/Heure exacte
   - Équipe testée
   - Ligne horaire testée
   - Valeurs saisies
   - Étape où le problème survient

3. **Logs Console :**
   - Screenshot console (F12)
   - Copier tous les logs PAC visibles

4. **Version Déployée :**
   - Ouvrir : https://84163748.ch09.pages.dev/static/app.js
   - Copier les 5 premières lignes (doivent montrer v4.0.242)

---

## ✅ CHECKLIST TEST RAPIDE

Utilisez cette checklist pour valider v4.0.242 :

- [ ] **Test 1 :** Saisie quantités → Auto-save OK
- [ ] **Test 2 :** Justification → Quantités préservées ✅
- [ ] **Test 3 :** Refresh page → Données persistées
- [ ] **Test 4 :** Justifications multiples → Toutes préservées
- [ ] **Test 5 :** Modification post-justification → OK
- [ ] **Logs Console :** PAC actif visible
- [ ] **Health Check :** https://84163748.ch09.pages.dev/api/health → OK

**Si tous les tests passent : 🎉 v4.0.242 VALIDÉ !**

---

## 🚀 AMÉLIORATIONS v4.0.242

**Avant v4.0.242 (Bug Critique) :**
```
User saisit 1200 → Justifie arrêt → Valeurs = null ❌
```

**Après v4.0.242 (PAC) :**
```
User saisit 1200 → Justifie arrêt → Valeurs = 1200 ✅
```

**Protection Garantie :**
- ✅ Aucune perte de données pendant justification
- ✅ Aucune perte pendant auto-save simultané
- ✅ Aucune perte pendant rafraîchissement page
- ✅ Aucune perte pendant justifications multiples

---

**Guide créé le :** 2025-11-19  
**Version :** 1.0  
**Durée test complète :** ~5 minutes  
**Statut :** ✅ Prêt pour validation utilisateur
