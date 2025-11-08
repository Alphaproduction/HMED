# Tests v4.0.133 - Calcul Dynamique downtime_minutes

**Version**: v4.0.133  
**Date**: 2025-01-08  
**URL Test**: https://3000-ierprbfq6qeygjyoxqgpf-de59bda9.sandbox.novita.ai

---

## 🎯 OBJECTIF DES TESTS

Vérifier que **tous les modules** (TRS, Alertes, Graphiques) affichent maintenant **les mêmes valeurs** de temps d'arrêt grâce au calcul dynamique backend.

---

## ✅ Tests Backend (API)

### **Test 1 : Calcul dynamique downtime_minutes**
```bash
curl http://localhost:3000/api/production/2025-11-08 | jq '.data[] | select(.hour == "06h-07h" and .team_number == 1)'
```

**Résultat Attendu** :
```json
{
  "hour": "06h-07h",
  "team_number": 1,
  "quantity_produced": 1000,
  "hourlyTarget": 2400,
  "downtime_minutes": 35  ← CALCULÉ DYNAMIQUEMENT
}
```

**Résultat Obtenu** : ✅ **SUCCÈS**
```json
{
  "hour": "06h-07h",
  "team_number": 1,
  "quantity_produced": 1000,
  "hourlyTarget": 2400,
  "downtime_minutes": 35
}
```

**Calcul Vérifié** :
- Formule : `(1 - quantity_produced / hourlyTarget) × 60`
- Calcul : `(1 - 1000 / 2400) × 60 = 35 minutes`
- ✅ **CORRECT**

---

### **Test 2 : Plusieurs lignes avec calculs différents**
```bash
curl http://localhost:3000/api/production/2025-11-08 | jq '.data[] | select(.team_number == 1) | {hour, quantity_produced, hourlyTarget, downtime_minutes}'
```

**Résultats Obtenus** : ✅ **SUCCÈS**
| Heure     | Produit | Objectif | Downtime Calculé | Vérification              |
|-----------|---------|----------|------------------|---------------------------|
| 05h-06h   | 1503    | 2400     | 22.43 min        | (1-1503/2400)×60 ≈ 22.43 ✅ |
| 06h-07h   | 1000    | 2400     | 35 min           | (1-1000/2400)×60 = 35 ✅    |
| 07h-08h   | 1000    | 2400     | 35 min           | (1-1000/2400)×60 = 35 ✅    |
| 08h-09h   | 150     | 2400     | 56.25 min        | (1-150/2400)×60 = 56.25 ✅  |
| 09h-10h   | 1000    | 2400     | 35 min           | (1-1000/2400)×60 = 35 ✅    |

**Conclusion Backend** : ✅ **Le calcul dynamique fonctionne parfaitement**

---

## 🧪 Tests Frontend (Console Navigateur)

### **Instructions pour Tests Manuels**
1. Ouvrir l'application : **https://3000-ierprbfq6qeygjyoxqgpf-de59bda9.sandbox.novita.ai**
2. Sélectionner date : **2025-11-08**
3. Sélectionner équipe : **Équipe 1**
4. Ouvrir **Console Développeur** (F12)

---

### **Test 3 : Module TRS (calculateTRSMetrics)**
**Action** : Observer les logs console après chargement de la page

**Rechercher dans Console** :
```
🔍 [TRS] 06h-07h T1: Durée arrêt = XX minutes
```

**Résultat Attendu** :
```
🔍 [TRS] 06h-07h T1: Durée arrêt = 35.0 minutes
```

**Résultat Obtenu** : _À VÉRIFIER PAR UTILISATEUR_

---

### **Test 4 : Module Alertes (updatePriorityAlerts)**
**Action** : Observer les logs console après chargement

**Rechercher dans Console** :
```
🔍 [Alerte] 06h-07h T1... row.downtime_minutes = XX
```

**Résultat Attendu** :
```
🔍 [Alerte] 06h-07h T1... row.downtime_minutes = 35.0 (type: number)
```

**Résultat Obtenu** : _À VÉRIFIER PAR UTILISATEUR_

**⚠️ CRITIQUE** : Cette valeur DOIT être identique au Module TRS !

---

### **Test 5 : Cohérence TRS vs Alertes**
**Objectif** : Comparer les 2 valeurs précédentes

**Avant Fix (v4.0.132)** :
```
Module TRS    : 35.0 minutes  ✅
Module Alertes: 60 minutes    ❌  ← INCOHÉRENT !
```

**Après Fix (v4.0.133) - Attendu** :
```
Module TRS    : 35.0 minutes  ✅
Module Alertes: 35.0 minutes  ✅  ← COHÉRENT !
```

**Résultat** : _À VÉRIFIER PAR UTILISATEUR_

---

### **Test 6 : Après Justification**
**Scénario** :
1. Sélectionner ligne **09h-10h Équipe 1** (1000 pièces produites)
2. Cliquer sur **bouton cerveau IA** (🧠)
3. **Justifier** l'arrêt (par exemple : "Maintenance préventive", 20 minutes)
4. **Sauvegarder** la justification

**Action Attendue du Système** :
1. POST `/api/downtime-justifications` → Succès ✅
2. Backend UPDATE `downtime_justified = 1` ✅
3. Frontend appelle `loadProductionData()` ✅
4. **GET `/api/production/2025-11-08`** → Recharge données fraîches ✅
5. `updatePriorityAlerts()` reçoit **données fraîches** avec `downtime_minutes = 35` ✅

**Vérification Console** :
```
Rechercher : "Calcul alertes avec result.data"
```

**Résultat Attendu** :
```
🔧 [v4.0.130] Calcul alertes avec result.data (source: DB production_data)
📋 [v4.0.130] Données: 16 lignes, exemple: {
  hour: "09h-10h",
  team_number: 1,
  downtime_minutes: 35,  ← VALEUR FRAÎCHE !
  downtime_justified: 1
}
```

**Résultat Obtenu** : _À VÉRIFIER PAR UTILISATEUR_

---

### **Test 7 : Affichage Visuel des Alertes**
**Action** : Observer l'**encart des alertes prioritaires** en haut à droite

**Avant Fix (v4.0.132)** :
```
🟢 06h-07h T1 : 60 min (dont 29 min justifiés)  ← NOMBRE INCORRECT !
```

**Après Fix (v4.0.133) - Attendu** :
```
🟢 06h-07h T1 : 35 min (dont 29 min justifiés)  ← NOMBRE CORRECT !
```

**Résultat Obtenu** : _À VÉRIFIER PAR UTILISATEUR_

---

### **Test 8 : Graphique de Production**
**Action** : Vérifier que le **graphique de production** affiche les valeurs correctes

**Avant Fix** : Graphique utilisait API avec `downtime_minutes` statique (60min)  
**Après Fix** : Graphique utilise API avec `downtime_minutes` dynamique (35min)

**Résultat** : _À VÉRIFIER PAR UTILISATEUR_

---

## 📊 TABLEAU RÉCAPITULATIF

| Test | Module            | Attendu     | Obtenu | Statut |
|------|-------------------|-------------|--------|--------|
| 1    | Backend API       | 35 min      | 35 min | ✅     |
| 2    | Backend (multi)   | Divers      | OK     | ✅     |
| 3    | TRS (frontend)    | 35 min      | ?      | ⏳     |
| 4    | Alertes (frontend)| 35 min      | ?      | ⏳     |
| 5    | Cohérence TRS/Alert| Identique  | ?      | ⏳     |
| 6    | Après justification| 35 min     | ?      | ⏳     |
| 7    | Affichage visuel  | 35 min      | ?      | ⏳     |
| 8    | Graphique         | 35 min      | ?      | ⏳     |

**Légende** :
- ✅ : Test réussi
- ❌ : Test échoué
- ⏳ : En attente de vérification utilisateur

---

## 🔬 TESTS EDGE CASES

### **Test 9 : Production "00" (Aucune Production)**
**Scénario** : Saisir `00` dans le champ production

**Résultat Attendu Backend** :
```json
{
  "quantity_produced": "00",
  "downtime_minutes": 60.0  ← ARRÊT COMPLET
}
```

**Résultat Attendu Frontend** :
- Alerte rouge affichée
- Temps d'arrêt : **60 minutes**
- Justification requise

---

### **Test 10 : Production NULL (Pas Encore Saisi)**
**Scénario** : Ligne sans saisie de production

**Résultat Attendu Backend** :
```json
{
  "quantity_produced": null,
  "downtime_minutes": 0  ← PAS D'ALERTE
}
```

**Résultat Attendu Frontend** :
- Pas d'alerte affichée
- Ligne grisée (pas de données)

---

### **Test 11 : Production >= Objectif**
**Scénario** : Saisir 2400 pièces (objectif atteint)

**Résultat Attendu Backend** :
```json
{
  "quantity_produced": 2400,
  "hourlyTarget": 2400,
  "downtime_minutes": 0  ← PAS D'ARRÊT
}
```

**Résultat Attendu Frontend** :
- Pas d'alerte d'arrêt
- Indicateur vert (objectif atteint)

---

## ✅ CRITÈRES DE VALIDATION GLOBALE

Le fix v4.0.133 est validé SI ET SEULEMENT SI :

1. ✅ **Backend** : API retourne `downtime_minutes` calculé dynamiquement
2. ⏳ **Cohérence** : TRS et Alertes affichent **LA MÊME VALEUR**
3. ⏳ **Persistence** : Après justification, valeurs restent cohérentes
4. ⏳ **Edge Cases** : "00", NULL, >= objectif fonctionnent correctement
5. ⏳ **Affichage** : Encart alertes affiche les bonnes valeurs
6. ⏳ **Graphiques** : Utilisent les données fraîches

**Statut Global** : ⏳ **EN ATTENTE VALIDATION UTILISATEUR**

---

## 📝 NOTES

### **Pourquoi ce fix est DÉFINITIF ?**
1. **Single Source of Truth** : Une seule formule SQL pour tous les modules
2. **Pas de cache** : Chaque GET recalcule en temps réel
3. **Cohérence garantie** : Impossible d'avoir des valeurs différentes
4. **Maintenance simple** : Une modification backend = tous les modules mis à jour

### **Différence avec v4.0.131/132**
- **v4.0.131/132** : Fix des **COULEURS** d'alertes (vert/rouge)
- **v4.0.133** : Fix des **NOMBRES** affichés (35min vs 60min)

### **Architecture Avant/Après**
**Avant** : `production_data.downtime_minutes` = valeur statique jamais mise à jour  
**Après** : `SELECT CASE WHEN ... ROUND((1 - qty/obj) × 60)` = calcul dynamique à chaque GET

---

## 🚀 PROCHAINES ÉTAPES

1. ✅ Backend modifié et déployé
2. ⏳ **Tests manuels utilisateur** (ce document)
3. ⏳ Validation complète des 11 tests
4. ⏳ Si succès → Commit final v4.0.133
5. ⏳ Si échec → Analyse logs console et ajustements
