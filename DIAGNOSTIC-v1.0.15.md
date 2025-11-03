# 🔍 DIAGNOSTIC v1.0.15 - Alertes Prioritaires

**Date:** 2025-11-03  
**Version:** 1.0.15  
**Status:** ✅ API CORRECTE / ❌ UI N'AFFICHE PAS

---

## ✅ SUCCÈS - Données API

### Test API `/api/production/2025-11-03`

**Résultat:** ✅ L'API retourne des données correctes

```json
{
  "success": true,
  "data": [
    {
      "hour": "05h-06h",
      "quantity_produced": "500",
      "downtime_minutes": 47.5
    },
    {
      "hour": "06h-07h",
      "quantity_produced": "00",  ← "00" PRÉSERVÉ
      "downtime_minutes": 60
    },
    ... (15 autres lignes)
  ]
}
```

### Alertes Attendues (downtime >= 5 min, team_number = 1)

✅ **8 alertes détectées:**

1. 05h-06h - Produit: 500 - Downtime: 47.5 min
2. 06h-07h - Produit: **00** - Downtime: 60 min ← **"00" FONCTIONNE**
3. 08h-09h - Produit: 0 - Downtime: 60 min
4. 09h-10h - Produit: 200 - Downtime: 55 min
5. 10h-11h - Produit: 200 - Downtime: 55 min
6. 11h-12h - Produit: 0 - Downtime: 60 min
7. 12h-13h - Produit: 0 - Downtime: 60 min
8. 15h-16h - Produit: 0 - Downtime: 60 min

---

## ❌ PROBLÈME - Interface Utilisateur

### Symptôme

L'utilisateur rapporte : **"ALERTES PRIORITAIRES N AFFICHE AUCUN ARRET"**

Malgré 8 alertes valides dans l'API, rien ne s'affiche dans la section "Alertes Prioritaires" du dashboard.

### Code v1.0.15 Actuel

**Fichier:** `/home/user/webapp/public/static/app.js`  
**Ligne:** 8388-8632  
**Fonction:** `updatePriorityAlerts(productionData = null)`

**Changement critique v1.0.15:**
```javascript
// Utilise row.downtime_minutes de l'API au lieu de calculer
let downtime = 0;
if (row.downtime_minutes !== undefined && row.downtime_minutes !== null) {
  downtime = row.downtime_minutes; // ✅ Source de vérité
} else {
  downtime = this.calculateDowntime(isDoubleZero ? 0 : produced, hour);
}

// Filtre par downtime >= 5
if (downtime < 5) {
  return; // Skip
}
```

---

## 🔍 HYPOTHÈSES - Pourquoi les alertes ne s'affichent pas ?

### Hypothèse 1: Données API pas au bon format

❌ **ÉLIMINÉE** - Les tests curl montrent que l'API retourne `{success: true, data: [...]}`

### Hypothèse 2: `updatePriorityAlerts()` pas appelé

⚠️ **POSSIBLE** - Le dashboard pourrait ne pas appeler la fonction correctement

**Appel actuel (ligne 2524 de app.js):**
```javascript
await this.updatePriorityAlerts(mergedData);
```

**Questions:**
- Est-ce que `mergedData` contient les bonnes données ?
- Est-ce que la fonction est bien appelée après le chargement de l'API ?

### Hypothèse 3: `displayPriorityAlerts()` ne s'exécute pas

⚠️ **POSSIBLE** - La fonction qui affiche le HTML pourrait échouer silencieusement

**Code actuel (ligne 8612):**
```javascript
this.displayPriorityAlerts(alerts);
```

### Hypothèse 4: Container DOM introuvable

⚠️ **POSSIBLE** - Le `.priority-alerts-container` pourrait ne pas exister au moment de l'exécution

**Code actuel (ligne 8624):**
```javascript
const alertsContainer = document.querySelector('.priority-alerts-container');
if (!alertsContainer) {
  console.warn('⚠️ [displayPriorityAlerts] Container introuvable');
  return;
}
```

### Hypothèse 5: Problème de mapping des colonnes

⚠️ **POSSIBLE** - L'API retourne `team_number` mais le frontend attend `shift`

**Dans les données API:**
```json
{
  "team_number": 1,
  "hour": "05h-06h"
}
```

**Dans le code frontend (ligne 8465):**
```javascript
const team = row.shift || row.team_number; // ← Fallback présent
```

### Hypothèse 6: Race condition - données chargées trop tard

⚠️ **POSSIBLE** - `updatePriorityAlerts()` s'exécute avant que les données ne soient disponibles

---

## 📋 PROCHAINES ÉTAPES

### Option 1: Ajouter des logs console extensifs (RECOMMANDÉ)

**Action:** Ajouter des `console.log()` à chaque étape critique dans `updatePriorityAlerts()` et `displayPriorityAlerts()`

**But:** Identifier exactement où le processus échoue

**Logs à ajouter:**
```javascript
console.log('🚀 [updatePriorityAlerts] DÉMARRAGE');
console.log('📊 Données reçues:', productionData);
console.log('✅ Alerte générée:', alert);
console.log('📊 Total alertes:', alerts.length);
console.log('🎨 [displayPriorityAlerts] Container:', alertsContainer);
console.log('✅ HTML inséré');
```

### Option 2: Test en conditions réelles (NÉCESSITE AUTHENTIFICATION)

**Action:** Ouvrir le dashboard dans un navigateur réel avec authentification

**URL:** https://3000-i82zcnpubhw0qzg6zfv51-82b888ba.sandbox.novita.ai  
**Login:** CH09production / ChArTrEs28000@+

**À vérifier:**
1. Ouvrir Console (F12)
2. Chercher les logs `[updatePriorityAlerts]`
3. Chercher les logs `[displayPriorityAlerts]`
4. Vérifier si `.priority-alerts-container` existe dans le DOM

### Option 3: Créer un test manuel simplifié

**Action:** Créer une page HTML qui simule l'affichage des alertes

**Fichier créé:** `/home/user/webapp/public/static/test-alerts.html`

---

## 🎯 RECOMMANDATION FINALE

**Je recommande d'activer les logs console (Option 1) car:**

1. ✅ Les données API sont correctes
2. ✅ Le code de filtrage v1.0.15 est correct
3. ❓ L'échec est quelque part entre l'appel de fonction et l'affichage DOM
4. 🔍 Les logs permettront de tracer exactement où ça casse

**Prochaine version: v1.0.16**
- Ajouter logs console extensifs
- Tester dans le navigateur
- Identifier le point d'échec exact
- Corriger en fonction des résultats

---

## 📊 RÉSUMÉ

| Élément | Status | Notes |
|---------|--------|-------|
| API `/api/production/:date` | ✅ | Retourne 17 lignes correctement |
| Colonne `quantity_produced` | ✅ | "00" préservé comme STRING |
| Colonne `downtime_minutes` | ✅ | Calculs corrects (60 min pour "00") |
| Alertes >= 5 min | ✅ | 8 alertes pour Équipe 1 |
| Code `updatePriorityAlerts()` | ✅ | Logic v1.0.15 correcte |
| Affichage UI | ❌ | Aucune alerte visible |
| Cause racine | ❓ | À identifier avec logs |

---

**Conclusion:** Les données backend sont PARFAITES. Le problème est dans le frontend (appel de fonction, DOM, ou timing).
