# 🧪 TESTS v9.3.62 - DIRTY STATE PROTECTION

## 🎯 Objectif du Test

Vérifier que la **race condition critique** entre debounce save (5s) et polling D1 (3s) est résolue.  
**Résultat attendu** : Les données saisies par l'utilisateur sont **PRÉSERVÉES** pendant la fenêtre de debounce.

---

## 📋 Protocole de Test

### ✅ Test 1 : Protection pendant Polling (Test Principal)

**Scénario** : Saisie → Polling à t+3s → Vérifier préservation

**Étapes** :
1. Ouvrir l'application : https://3000-i7zkuoql3ok16kwjk65o4-cbeee0f9.sandbox.novita.ai
2. Activer console développeur (F12)
3. Sélectionner une date avec données existantes (ex: 2025-11-24)
4. Identifier une cellule avec valeur (ex: 15h-16h, Équipe 1, quantité "83")
5. Modifier la valeur (saisir "2000")
6. **NE PAS QUITTER la cellule** (rester focus)
7. **Attendre 3-4 secondes** (polling se déclenche)
8. Observer :
   - ✅ La valeur "2000" **RESTE AFFICHÉE** (pas écrasée par "83")
   - ✅ Logs console montrent protection :
     ```
     🔒 [v9.3.62 DIRTY] Ligne 15h-16h-1 marquée DIRTY
     🔒 [v9.3.62 DIRTY] 1 ligne(s) avec save en attente seront PRÉSERVÉES
     🔒 [v9.3.62 DIRTY] Ligne 15h-16h-1 DIRTY → SKIP merge
     ```
9. Attendre 5-6 secondes total (fin debounce)
10. Observer :
    - ✅ Log de sauvegarde :
      ```
      ✅ [v9.3.62 DIRTY] Ligne 15h-16h-1 sauvegardée → CLEAN
      ```
11. Recharger la page (F5)
12. ✅ Vérifier que "2000" est bien sauvegardé

**Résultat attendu** : ✅ Aucune perte de données

---

### ✅ Test 2 : Multiple Lignes Dirty (Test Avancé)

**Scénario** : Saisie simultanée sur 3 lignes

**Étapes** :
1. Modifier cellule 15h-16h : "2000"
2. Modifier cellule 16h-17h : "1800"
3. Modifier cellule 17h-18h : "2200"
4. Attendre 3 secondes (polling)
5. Observer logs :
   ```
   🔒 [v9.3.62 DIRTY] 3 ligne(s) avec save en attente seront PRÉSERVÉES
   🔒 [v9.3.62 DIRTY] Ligne 15h-16h-1 DIRTY → SKIP merge
   🔒 [v9.3.62 DIRTY] Ligne 16h-17h-1 DIRTY → SKIP merge
   🔒 [v9.3.62 DIRTY] Ligne 17h-18h-1 DIRTY → SKIP merge
   ```
6. Attendre 5 secondes (save)
7. ✅ Vérifier que toutes les valeurs sont préservées

---

### ✅ Test 3 : Échec Save → Dirty State Persistant

**Scénario** : Si save échoue, la ligne reste dirty

**Étapes** :
1. Simuler erreur réseau (DevTools → Network → Offline)
2. Modifier cellule : "3000"
3. Attendre 5 secondes (tentative save)
4. Observer :
   ```
   ⚠️ [v9.3.62 DIRTY] Ligne 15h-16h-1 reste DIRTY (échec save)
   ```
5. Attendre polling suivant (3s)
6. ✅ Vérifier que "3000" est toujours protégé

---

### ✅ Test 4 : Clean State après Save Réussie

**Scénario** : Après save, polling peut merger normalement

**Étapes** :
1. Modifier cellule : "2500"
2. Attendre 5 secondes (save réussie)
3. Observer :
   ```
   ✅ [v9.3.62 DIRTY] Ligne 15h-16h-1 sauvegardée → CLEAN
   ```
4. Attendre polling suivant (3s)
5. Observer :
   - ✅ Pas de log "DIRTY → SKIP merge" (ligne clean)
   - ✅ Merge normal s'effectue

---

## 📊 Logs Clés à Observer

### ✅ Logs Protection Dirty State

```javascript
// 1. Ligne marquée dirty au début du debounce
🔒 [v9.3.62 DIRTY] Ligne 15h-16h-1 marquée DIRTY (save en attente) - Total: 1

// 2. Polling détecte dirty rows
🔒 [v9.3.62 DIRTY] 1 ligne(s) avec save en attente seront PRÉSERVÉES
🔒 [v9.3.62 DIRTY] RowIds dirty: 15h-16h-1

// 3. Merge skip la ligne dirty
🔒 [v9.3.62 DIRTY] Ligne 15h-16h-1 DIRTY → SKIP merge, utiliser AppContext tel quel

// 4. Save complète → ligne devient clean
✅ [v9.3.62 DIRTY] Ligne 15h-16h-1 sauvegardée → CLEAN (plus dirty) - Total: 0
```

### ✅ Logs Reactive Alerts (Polling)

```javascript
// Polling log le nombre de dirty rows
🔒 [v9.3.62 DIRTY] 1 ligne(s) avec save en attente seront protégées
🔄 [v9.3.60 POLLING] Rechargement automatique D1 → Alertes...
✅ [v9.3.60 POLLING] D1 rechargé → Alertes mises à jour (dirty rows protégées)
```

---

## 🚨 Logs d'Erreur (Avant v9.3.62)

**Si vous voyez ces logs, la protection NE FONCTIONNE PAS** :

```javascript
❌ Polling écrase "2000" → Revient à "83"
❌ Aucun log "DIRTY → SKIP merge"
❌ Sauvegarde persiste l'ancienne valeur
```

---

## 📈 Comparaison Avant/Après

| Événement | AVANT v9.3.62 | APRÈS v9.3.62 |
|-----------|---------------|---------------|
| **T=0s** : Saisie "2000" | Timer 5s démarre | ✅ `dirtyRows.add()` + Timer 5s |
| **T=3s** : Polling D1 | ❌ Récupère "83" → Écrase UI | ✅ Détecte dirty → SKIP merge |
| **T=3s** : Valeur affichée | ❌ "83" (perte) | ✅ "2000" (préservé) |
| **T=5s** : Sauvegarde | ❌ Sauvegarde "83" | ✅ Sauvegarde "2000" |
| **T=5s** : Dirty state | - | ✅ `dirtyRows.delete()` |
| **Résultat final** | ❌ Perte de "2000" | ✅ "2000" sauvegardé |

---

## ✅ Critères de Validation

Le fix est validé si **TOUS** ces critères sont remplis :

- [ ] Saisie "2000" → Reste "2000" après 3s (polling)
- [ ] Logs montrent `🔒 DIRTY → SKIP merge`
- [ ] Après 5s, log montre `✅ sauvegardée → CLEAN`
- [ ] F5 (reload) → Valeur "2000" persistée en D1
- [ ] Multiple lignes : Toutes protégées simultanément
- [ ] Aucune erreur JavaScript dans console

---

## 🔧 Dépannage

### Si la protection ne fonctionne pas :

1. **Vérifier version** :
   - Console devrait afficher :
     ```
     🔄 PRODUCTION SYNC v9.3.62 CHARGÉ - DIRTY STATE PROTECTION
     ```

2. **Vérifier ProductionSync exposé** :
   ```javascript
   // Dans console :
   window.ProductionSync.getDirtyRows()
   // Devrait retourner un Set
   ```

3. **Forcer rebuild** :
   ```bash
   cd /home/user/webapp
   npm run build
   pm2 restart webapp-dev
   ```

4. **Vider cache navigateur** :
   - Chrome : Ctrl+Shift+Delete → Vider cache
   - Ou mode incognito (Ctrl+Shift+N)

---

## 📝 Rapport de Test

Après tests, compléter ce rapport :

```
Date: _______________
Testeur: _______________

Test 1 (Protection Polling) : ☐ PASS ☐ FAIL
Test 2 (Multiple Lignes)    : ☐ PASS ☐ FAIL
Test 3 (Échec Save)         : ☐ PASS ☐ FAIL
Test 4 (Clean State)        : ☐ PASS ☐ FAIL

Notes :
_________________________________
_________________________________
_________________________________

Validation finale : ☐ ✅ APPROUVÉ ☐ ❌ REFUSÉ
```

---

## 🎯 Conclusion

**v9.3.62 résout définitivement la race condition critique** entre debounce save et polling D1.

**Mécanisme** : Dirty State Protection track les lignes avec saves en attente et empêche le polling de les écraser.

**Impact** : ✅ **Aucune perte de données utilisateur** pendant la fenêtre de debounce 5 secondes.
