# 🧪 GUIDE DE TEST - Validation v4.0.94

**Objectif**: Valider la déduplication, normalisation vendredi et calcul TRS corrigé

---

## 🎯 SCÉNARIOS DE TEST

### ✅ Test 1: Déduplication Doublons (Haute Priorité)

**Prérequis**: Données avec doublons (DB + placeholders)

**Étapes**:
1. Ouvrir console navigateur (F12)
2. Charger page production pour date actuelle
3. Chercher dans console: `[v4.0.94 dedup]`

**Résultat attendu**:
```
🔍 [v4.0.94 dedup] DÉMARRAGE - 48 lignes entrantes
[v4.0.94 dedup] 24 groupes de lignes détectés
🔴 [v4.0.94 dedup] DOUBLON 2025-11-07|1|05h-06h: 2 lignes
  1. id=808, qty="1503", updated=2025-11-07 08:00
  2. id=null, qty="", updated=null
  ✅ GAGNANT: id=808, qty="1503"
✅ [v4.0.94 dedup] TERMINÉ - 24 lignes (24 doublons éliminés)
```

**Critères de succès**:
- ✅ Nombre de lignes finales = 50% des lignes entrantes
- ✅ Toutes les lignes gagnantes ont `id !== null`
- ✅ Aucun doublon dans tableau UI

---

### ✅ Test 2: Normalisation Vendredi (Moyenne Priorité)

**Prérequis**: Date = Vendredi (ex: 2025-11-14)

**Étapes**:
1. Sélectionner date vendredi dans datepicker
2. Vérifier console: `[v4.0.94 normalize]`
3. Inspecter tableau: Équipe 1 doit avoir `11h-11h45` (PAS `11h-12h`)

**Résultat attendu**:
```
[v4.0.94 normalize] VENDREDI - Mapping 11h-12h → 11h-11h45 pour 2025-11-14
```

**Critères de succès**:
- ✅ Équipe 1 vendredi: 7 créneaux (05h-06h jusqu'à 11h-11h45)
- ✅ Équipe 2 vendredi: 8 créneaux (11h45-12h jusqu'à 18h-18h30)
- ✅ Aucun créneau "11h-12h" pour Équipe 1 vendredi

---

### ✅ Test 3: Calcul TRS Vendredi (Haute Priorité)

**Prérequis**: Date vendredi avec données saisies

**Étapes**:
1. Saisir production pour tous créneaux vendredi
2. Observer KPI "TRS" dans dashboard
3. Vérifier console: `[v4.0.94 calculateTRSMetrics]`

**Résultat attendu**:
```
📊 [v4.0.94 calculateTRSMetrics] Créneaux: 7, Temps RÉEL: 405min, Downtime: 100min
```

**Formule vérification manuelle**:
```
Équipe 1 Vendredi:
- 6 créneaux normaux × 60min = 360min
- 1 créneau partiel (11h-11h45) = 45min
- TOTAL = 405min (PAS 420min ✅)

Disponibilité = (405 - 100) / 405 = 75.3%
```

**Critères de succès**:
- ✅ Temps RÉEL = 405min (vendredi Équipe 1)
- ✅ TRS ≈ 60% (au lieu de ~16% avec bug)
- ✅ Disponibilité cohérente (75-85% attendu)

---

### ✅ Test 4: Cache Anti-Spam (Basse Priorité)

**Prérequis**: Page chargée avec données

**Étapes**:
1. Modifier une cellule production
2. Attendre 1 seconde
3. Re-modifier la MÊME cellule avec même valeur
4. Vérifier console: `[v4.0.94 cache]`

**Résultat attendu**:
```
[v4.0.94 cache] Données identiques (cache 3s), SKIP
```

**Critères de succès**:
- ✅ Logs montrent `SKIP` pour données identiques
- ✅ Moins de recalculs visibles (performance améliorée)

---

## 🐛 TESTS DE RÉGRESSION

### Test R1: Jours Normaux (Lundi-Jeudi)

**Vérifier**: Aucune modification pour jours NON-vendredi

**Étapes**:
1. Sélectionner lundi (ex: 2025-11-10)
2. Vérifier tableau: 16 créneaux totaux (8 par équipe)
3. Vérifier TRS: calcul normal (16 × 60 = 960min)

**Critères de succès**:
- ✅ Aucun log `[v4.0.94 normalize]` pour lundi-jeudi
- ✅ Créneaux standards (05h-06h, 06h-07h, ..., 20h-21h)
- ✅ TRS calculé normalement

---

### Test R2: Formats Legacy

**Vérifier**: Conversion automatique formats anciens

**Étapes**:
1. Si données avec format `07:00` existent en DB
2. Vérifier console: `[v4.0.94 normalize] 07:00 → 07h-08h`

**Critères de succès**:
- ✅ Formats legacy automatiquement convertis
- ✅ Pas de doublons créés par conversion

---

## 📊 MÉTRIQUES DE VALIDATION

### Avant v4.0.94 (Baseline)
- **Lignes traitées**: 48 (24 doublons)
- **Downtime moyen**: 651min (gonflé)
- **TRS vendredi**: 15.8%
- **Alertes critiques**: 24 (12 vraies + 12 doublons)

### Après v4.0.94 (Cible)
- **Lignes traitées**: 24 (✅ -50%)
- **Downtime moyen**: 245min (✅ -62%)
- **TRS vendredi**: ~60% (✅ +280%)
- **Alertes critiques**: 12 (✅ -50%)

---

## 🔧 PROCÉDURE EN CAS D'ÉCHEC

### Si Test 1 échoue (Déduplication)
1. Vérifier logs: Chercher `[v4.0.94 dedup] DOUBLON`
2. Si aucun doublon détecté: Vérifier données API (`/api/production/DATE`)
3. Rollback possible: Commenter ligne 2670 dans `loadProductionData()`

### Si Test 2 échoue (Normalisation Vendredi)
1. Vérifier date: `new Date('2025-11-14').getDay()` doit retourner `5`
2. Vérifier logs: `[v4.0.94 normalize]`
3. Cas particulier: Si vendredi férié, désactiver temporairement

### Si Test 3 échoue (TRS Vendredi)
1. Vérifier console: `totalProductionMinutes` doit être 405min (pas 420min)
2. Comparer avec calcul manuel (voir formule Test 3)
3. Si écart >5%, signaler bug dans `production-calculations.js`

---

## ✅ CHECKLIST VALIDATION FINALE

- [ ] **Test 1**: Déduplication fonctionne (24 lignes → 12 lignes finales)
- [ ] **Test 2**: Normalisation vendredi (11h-11h45 visible)
- [ ] **Test 3**: TRS vendredi correct (~60% au lieu de ~16%)
- [ ] **Test 4**: Cache anti-spam actif (logs `SKIP` visibles)
- [ ] **Test R1**: Jours normaux inchangés (16 créneaux)
- [ ] **Test R2**: Formats legacy convertis automatiquement

**Validation**: ✅ Tous les tests passent → Déploiement production OK  
**Échec partiel**: ❌ 1+ test échoue → Investigation requise

---

## 📞 SUPPORT

**En cas de problème**:
1. Capturer console (F12 → Console → Save as...)
2. Noter:
   - Date testée
   - Équipe sélectionnée
   - Test échoué (numéro)
   - Logs complets `[v4.0.94]`
3. Créer issue avec captures

**Contact**: Équipe HMED Production  
**Documentation complète**: `CORRECTION_TRS_v4.0.94.md`
