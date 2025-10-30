# 🚀 GUIDE TEST RAPIDE v3.1.0

**URL:** https://21748f79.ch09.pages.dev  
**Version:** 3.1.0 - Architecture Event-Driven  
**Date:** 2025-10-30

---

## ⚡ TESTS RAPIDES (5 minutes)

### 1️⃣ Ouvrir la Console (F12)

Appuyez sur **F12** pour ouvrir DevTools → Onglet **Console**

---

### 2️⃣ Vérifier les Modules Chargés

Copier-coller dans la console :

```javascript
console.log('EventBus:', window.eventBus ? '✅' : '❌');
console.log('AppContext:', window.appContext ? '✅' : '❌');
console.log('EVENTS:', window.EVENTS ? '✅' : '❌');
console.log('Dashboard:', window.dashboard ? '✅' : '❌');
```

**✅ ATTENDU** : Tous affichent `✅`

---

### 3️⃣ Voir les Statistiques

```javascript
window.eventBus.getStats()
```

**✅ ATTENDU** :
```javascript
{
  totalEvents: 15+,
  totalListeners: 20+,
  events: {
    'dashboard:init': 2,
    'production:data:loaded': 3,
    // ...
  }
}
```

---

### 4️⃣ Activer le Mode Debug

```javascript
window.eventBus.setDebug(true)
```

**✅ ATTENDU** : Message `🔧 [EventBus] Mode debug: ON`

---

### 5️⃣ Tester Changement d'Équipe

```javascript
// Écouter l'événement
window.eventBus.once('dashboard:team:changed', (data) => {
  console.log('✅ ÉVÉNEMENT REÇU:', data);
});

// Changer l'équipe via le sélecteur UI
// OU via API:
window.appContext.getAPI('dashboard').changeTeam('1');
```

**✅ ATTENDU** :
- Log : `📤 [EventBus] Émission: dashboard:team:changed`
- Log : `✅ ÉVÉNEMENT REÇU: {oldTeam: 'all', newTeam: '1'}`
- Le tableau se met à jour automatiquement

---

### 6️⃣ Voir l'Historique des Événements

```javascript
window.eventBus.getHistory(10)
```

**✅ ATTENDU** : Liste de 10 derniers événements avec timestamps

---

### 7️⃣ État Complet des Modules

```javascript
window.appModules.status()
```

**✅ ATTENDU** : Tous les modules affichent `✅`

---

## 🔴 SI PROBLÈME DÉTECTÉ

### EventBus non chargé (`❌`)

1. Recharger la page (F5)
2. Si persiste : Vérifier erreurs console (onglet Console)
3. Rollback : https://8c9ea883.ch09.pages.dev

### Dashboard non wrappé

Chercher dans console :
```
✅ [v3.1.0] Dashboard wrapper event-driven activé
```

Si absent : Rollback nécessaire

### Événements non émis

1. Vérifier debug activé : `window.eventBus.setDebug(true)`
2. Réessayer action
3. Vérifier logs `📤 [EventBus] Émission: ...`

---

## ✅ TESTS DE NON-RÉGRESSION

**Fonctionnalités à tester** :

1. ✅ **Saisie production** : Entrer quantités → Sauvegarder
2. ✅ **Changement date** : Changer date → Données chargées
3. ✅ **Changement équipe** : Filtrer équipe → Tableau mis à jour
4. ✅ **Justification arrêt** : Ouvrir modal → Justifier
5. ✅ **Génération rapport AIC** : Cliquer "Rapport" → PDF généré
6. ✅ **Graphiques** : Vérifier graphiques s'affichent

**Si tout fonctionne** : ✅ Migration réussie !  
**Si bug détecté** : ⚠️ Noter détails et rollback

---

## 📊 RAPPORT DE TEST

Après tests, notez :

```
✅ Modules chargés: OUI / NON
✅ Événements émis: OUI / NON
✅ Changement équipe: OK / KO
✅ Changement date: OK / KO
✅ Non-régression: OK / KO
✅ Performance: OK / KO

NOTES:
___________________________________
___________________________________
```

---

## 📖 DOCUMENTATION COMPLÈTE

Voir **TEST_EVENT_DRIVEN.md** pour tests approfondis (13 commandes)

---

**Prochaine étape** : Si tests OK → Continuer Phase 3 (AIC Report)  
**Si tests KO** : Rollback v3.0.6 et analyser erreurs
