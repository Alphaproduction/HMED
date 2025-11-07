# 🧪 Test Modale Justification - 11h-12h

## Problème Signalé

**Symptôme**: Erreur modale uniquement pour dernière heure équipe 1  
**Message**: "Erreur à l'ouverture de la modale. Veuillez réessayer"  
**Heure concernée**: 11h-12h (ID=7)

---

## Tests à Effectuer

### Test 1: Ouvrir Console Navigateur

1. Appuyer sur **F12** (ouvrir DevTools)
2. Onglet **Console**
3. Cliquer sur le bouton justification pour **11h-12h**
4. Noter l'erreur JavaScript complète

**Ce qu'on cherche**:
```javascript
Uncaught TypeError: ...
  at multi-downtime-justification.js:XXX
```

---

### Test 2: Vérifier Données Ligne

**ID=7 en base**:
```json
{
  "id": 7,
  "hour": "11h-12h",
  "team_number": 1,
  "quantity_produced": "1501",
  "downtime_minutes": 22.475,
  "downtime_justified": 1
}
```

**Questions**:
1. `downtime_justified` déjà à 1 - est-ce que ça pose problème?
2. Format horaire "11h-12h" - parsing correct?
3. Données complètes - aucun champ null/undefined?

---

### Test 3: Comparer avec Autre Heure

Essayer justification pour **10h-11h** (ID=6):
- ✅ Fonctionne? → Problème spécifique à 11h-12h
- ❌ Échoue aussi? → Problème général modale

---

## Hypothèses

### Hypothèse 1: Déjà Justifié
```
downtime_justified: 1  ← Déjà justifié
```
**Peut-être** la modale refuse de s'ouvrir car déjà justifié?

### Hypothèse 2: Format Horaire Spécial
```
"11h-12h"  ← Heure avant pause vendredi?
```
Logique spéciale pour dernier slot équipe?

### Hypothèse 3: Valeur downtime_minutes
```
22.475  ← Valeur décimale
```
Problème parsing/calcul dans modale?

---

## Actions Recommandées

### Action Immédiate
**Copiez l'erreur JavaScript complète** de la console navigateur (F12)

### Workaround Temporaire
Si vous avez besoin de justifier maintenant:
1. Ouvrir DevTools Console (F12)
2. Exécuter manuellement:
```javascript
await window.dashboard.saveDowntimeJustifiedToDB('11h-12h', 1, 1, 'Votre commentaire ici')
```

---

## Informations Nécessaires

Pour résoudre, j'ai besoin de:
1. ✅ **Message d'erreur JavaScript complet** (console navigateur)
2. ✅ **Stack trace** (ligne exacte du bug)
3. ✅ **Est-ce que ça marche pour 10h-11h?**
4. ✅ **Est-ce que ça marche si downtime_justified=0?**

**Merci de fournir ces infos!**
