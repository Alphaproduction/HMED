# Test de Validation v9.3.56 - Justifications qui ne clignotent plus

## 🎯 Objectif

Valider que les alertes justifiées ne clignotent plus après l'ajout d'une justification.

## 🧪 Scénarios de Test

### Test 1: Ajout Justification Simple

**Pré-conditions**:
- Avoir au moins un arrêt non justifié (alerte ROUGE)
- Ouvrir DevTools Console pour voir les logs

**Steps**:
1. Identifier une alerte ROUGE dans "Alertes Prioritaires"
2. Cliquer sur l'arrêt dans le tableau
3. Ajouter une justification (ex: "Panne", "Moteur défectueux")
4. Cliquer "Enregistrer"
5. **Observer** : L'alerte devient VERTE immédiatement
6. **ATTENDRE 3 secondes** (timer de 2s + marge)
7. **VÉRIFIER** : L'alerte reste VERTE (ne redevient PAS rouge)

**Résultat Attendu**:
- ✅ Alerte VERTE immédiatement après ajout
- ✅ Alerte RESTE VERTE après 3 secondes
- ✅ Pas de clignotement
- ✅ Console montre : `🔒 [v9.3.56] JUSTIFICATIONS PRÉSERVÉES`

**Résultat Avant v9.3.56**:
- ✅ Alerte VERTE immédiatement
- ❌ Après 2s → Alerte redevient ROUGE
- ❌ Clignotement visible

---

### Test 2: Suppression Justification

**Steps**:
1. Avoir un arrêt justifié (alerte VERTE)
2. Cliquer sur l'arrêt
3. Supprimer la justification (icône poubelle)
4. **Observer** : L'alerte devient ROUGE immédiatement
5. **ATTENDRE 3 secondes**
6. **VÉRIFIER** : L'alerte reste ROUGE

**Résultat Attendu**:
- ✅ Alerte ROUGE immédiatement après suppression
- ✅ Alerte RESTE ROUGE après 3 secondes

---

### Test 3: Multiple Justifications

**Steps**:
1. Ajouter 2-3 justifications sur le même arrêt
2. **ATTENDRE 3 secondes** entre chaque ajout
3. **VÉRIFIER** : Alerte reste VERTE tout le temps

**Résultat Attendu**:
- ✅ Alerte VERTE dès la première justification
- ✅ Reste VERTE pour toutes les justifications suivantes
- ✅ Pas de clignotement

---

### Test 4: Recharge Page (F5)

**Steps**:
1. Ajouter une justification → Alerte VERTE
2. **F5** (refresh complet)
3. **VÉRIFIER** : Alerte toujours VERTE après reload

**Résultat Attendu**:
- ✅ Justification persiste en BDD (D1)
- ✅ Alerte VERTE après refresh
- ✅ Données cohérentes

---

## 📝 Logs Console à Surveiller

### Lors de l'ajout d'une justification:

```javascript
// Immédiat (T=0s):
🔍 [v9.3.55 BEFORE] 08:00 T1: { is_justified: 0, hasJustification: false, justifications_length: 0 }
🔍 [v9.3.55 AFTER] 08:00 T1: { is_justified: 1, hasJustification: true, justifications_length: 1 }
🔔 Événement appcontext-updated déclenché (trigger: justification-added)

// Après 2 secondes (reload D1):
🔀 [PAC v4.0.242] MERGE intelligent D1 + AppContext...
🔒 [v9.3.56] JUSTIFICATIONS PRÉSERVÉES (AppContext prioritaire): 1 justifs pour 08:00 T1
✅ [v9.3.56 FIX] AppContext.freshData écrit avec 42 lignes MERGÉES
🔔 [v9.3.56] Événement appcontext-updated déclenché (42 lignes MERGÉES)
```

**CRITIQUE** : Le log `🔒 [v9.3.56] JUSTIFICATIONS PRÉSERVÉES` doit apparaître pour confirmer que le merge fonctionne.

---

## 🐛 Debugging si Échec

### Si l'alerte clignote encore:

**1. Vérifier Version**:
```javascript
// Console:
console.log(window.AppContext.version);
// Doit afficher: "9.3.56-xxxxx"
```

**2. Vérifier Merge**:
```javascript
// Après ajout justification, attendre 3s puis:
const row = window.AppContext.freshData.find(r => r.hour === '08:00' && r.team_number === 1);
console.log('Justifications:', row.justifications);
console.log('is_justified:', row.is_justified);
```

**Résultat Attendu**:
- `justifications`: `[{category: "Panne", reason: "..."}]` (non vide)
- `is_justified`: `1` (ou `true`)

**Si `justifications: []`**:
- ❌ Le merge ne fonctionne pas
- Vérifier que v9.3.56 est bien déployé

**3. Vérifier Événements**:
```javascript
// Ajouter listener temporaire:
document.addEventListener('appcontext-updated', (e) => {
  console.log('🔔 EVENT:', e.detail.trigger, 'Count:', e.detail.count);
});
```

**Résultat Attendu**:
- Après ajout justif: `trigger: "justification-added"`
- Après 2s: `trigger: "d1-reload"` avec justifications préservées

---

## ✅ Critères de Succès

- [ ] Test 1 passé : Alerte reste verte après ajout
- [ ] Test 2 passé : Alerte reste rouge après suppression
- [ ] Test 3 passé : Multiple justifications sans clignotement
- [ ] Test 4 passé : Persistance après F5
- [ ] Console montre logs v9.3.56
- [ ] Aucun clignotement visible
- [ ] Aucune erreur console

## 📊 Résultats

**Date**: _________________  
**Testeur**: _________________  

| Test | Statut | Notes |
|------|--------|-------|
| Test 1: Ajout Simple | ⬜ PASS / ⬜ FAIL | |
| Test 2: Suppression | ⬜ PASS / ⬜ FAIL | |
| Test 3: Multiple | ⬜ PASS / ⬜ FAIL | |
| Test 4: F5 Reload | ⬜ PASS / ⬜ FAIL | |

**Conclusion**: ⬜ ACCEPTÉ / ⬜ REFUSÉ

**Commentaires**:
_________________________________________________________________
_________________________________________________________________
_________________________________________________________________

---

## 🔗 Références

- **Fix Documentation**: `/home/user/webapp/FIX-v9.3.56-JUSTIFICATIONS-FLASH.md`
- **README**: `/home/user/webapp/README.md` (v9.3.56 section)
- **Version**: 9.3.56
- **Date Deploy**: 2025-11-24
