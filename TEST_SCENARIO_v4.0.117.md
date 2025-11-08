# 🧪 SCÉNARIO DE TEST v4.0.117 - Validation TRS/TRG

## 📅 Date
**2025-11-08**

## 🎯 Objectif
Valider que les calculs TRS/TRG différencient correctement les arrêts PLANIFIÉS vs NON PLANIFIÉS

---

## 🧪 TEST 1 : ARRÊT NON PLANIFIÉ (Remplisseuse - Trémie vide)

### **Contexte**
- **Heure** : 08h-09h
- **Équipe** : 1
- **Objectif production** : 50 pièces/heure
- **Production réelle** : 40 pièces (avant justification)
- **Pièces conformes** : 40 pièces
- **Arrêt** : 15 minutes

### **Actions à effectuer**
1. Ouvrir l'application : https://3000-ierprbfq6qeygjyoxqgpf-de59bda9.sandbox.novita.ai
2. Aller sur la date du jour
3. Ligne 08h-09h, Équipe 1 :
   - Saisir **40** pièces produites
   - Saisir **40** pièces conformes
   - Saisir **15 minutes** d'arrêt
4. Cliquer "Justifier arrêt" sur la cellule rouge clignotante
5. **Modal catégories** s'ouvre :
   - Vérifier présence **2 sections** (Rouge + Vert)
   - Section ROUGE : Badge "Impact TRS ✓"
   - Cliquer **"Remplisseuse (Trémie)"** (section ROUGE)
6. **Modal causes** s'ouvre :
   - Sélectionner **"Trémie vide - manque produit vrac"**
7. **Modal durée** s'ouvre :
   - Saisir **15 minutes**
   - Confirmer

### **Résultats attendus**

#### **Sauvegarde**
```javascript
downtimeData = {
  hour: '08h-09h',
  team: 1,
  downtime: 15,
  type: 'unplanned',      // ⭐ Arrêt NON PLANIFIÉ
  impactTRS: true,        // ⭐ Impact TRS
  impactTRG: true,        // ⭐ Impact TRG
  justifications: [{
    equipment: 'Remplisseuse (Trémie)',
    cause: 'Trémie vide - manque produit vrac',
    duration: 15
  }]
}
```

#### **Calcul TRS** (AVANT justification)
```
Temps disponible : 60 minutes
Temps net : 60 - 15 = 45 minutes (pénalité arrêt non justifié)
Production : 40 pièces
Objectif : 50 pièces/heure
Performance : (40/50) × 100 = 80%
Qualité : (40/40) × 100 = 100%
Disponibilité : (45/60) × 100 = 75%

TRS = 75% × 80% × 100% = 60%
```

#### **Calcul TRS** (APRÈS justification - type='unplanned')
```
Temps disponible : 60 minutes
Temps net : 60 - 0 = 60 minutes (arrêt NON PLANIFIÉ exclu du TRS ✅)
Production : 40 pièces
Performance : (40/50) × 100 = 80%
Qualité : (40/40) × 100 = 100%
Disponibilité : (60/60) × 100 = 100%

TRS = 100% × 80% × 100% = 80%
```

#### **Calcul TRG** (APRÈS justification)
```
Temps disponible : 60 minutes
Temps net : 60 - 0 = 60 minutes (arrêt justifié exclu du TRG ✅)
Production : 40 pièces
Performance : (40/50) × 100 = 80%

TRG = 100% × 80% × 100% = 80%
```

### **Validation visuelle**
✅ TRS passe de **60%** à **80%** (gain +20%)
✅ TRG = **80%** (identique à TRS car arrêt non planifié)
✅ Cellule arrêt ne clignote plus
✅ Courbe TRS/TRG mise à jour

---

## 🧪 TEST 2 : ARRÊT PLANIFIÉ (Changement de Série)

### **Contexte**
- **Heure** : 10h-11h
- **Équipe** : 1
- **Objectif production** : 50 pièces/heure
- **Production réelle** : 35 pièces (avant justification)
- **Pièces conformes** : 35 pièces
- **Arrêt** : 20 minutes (changement de lot)

### **Actions à effectuer**
1. Ligne 10h-11h, Équipe 1 :
   - Saisir **35** pièces produites
   - Saisir **35** pièces conformes
   - Saisir **20 minutes** d'arrêt
2. Cliquer "Justifier arrêt"
3. **Modal catégories** s'ouvre :
   - Section VERTE : Badge "Impact TRS ✗"
   - Cliquer **"Changement de Série/Format"** (section VERTE)
4. **Modal causes** s'ouvre :
   - Sélectionner **"Changement format tubes (30ml → 50ml → 100ml)"**
5. **Modal durée** s'ouvre :
   - Saisir **20 minutes**
   - Confirmer

### **Résultats attendus**

#### **Sauvegarde**
```javascript
downtimeData = {
  hour: '10h-11h',
  team: 1,
  downtime: 20,
  type: 'planned',        // ⭐ Arrêt PLANIFIÉ
  impactTRS: false,       // ⭐ PAS d'impact TRS (opération normale)
  impactTRG: true,        // ⭐ Impact TRG
  justifications: [{
    equipment: 'Changement de Série/Format',
    cause: 'Changement format tubes (30ml → 50ml → 100ml)',
    duration: 20
  }]
}
```

#### **Calcul TRS** (AVANT justification)
```
Temps disponible : 60 minutes
Temps net : 60 - 20 = 40 minutes
Production : 35 pièces
Performance : (35/50) × 100 = 70%
Qualité : (35/35) × 100 = 100%
Disponibilité : (40/60) × 100 = 66.67%

TRS = 66.67% × 70% × 100% = 46.67%
```

#### **Calcul TRS** (APRÈS justification - type='planned')
```
Temps disponible : 60 minutes
Temps net : 60 - 20 = 40 minutes (arrêt PLANIFIÉ reste dans TRS ✅)
Production : 35 pièces
Performance : (35/50) × 100 = 70%
Qualité : (35/35) × 100 = 100%
Disponibilité : (40/60) × 100 = 66.67%

TRS = 66.67% × 70% × 100% = 46.67% (STABLE ✅)
```

#### **Calcul TRG** (APRÈS justification)
```
Temps disponible : 60 minutes
Temps net : 60 - 0 = 60 minutes (arrêt justifié exclu du TRG ✅)
Production : 35 pièces
Performance : (35/50) × 100 = 70%

TRG = 100% × 70% × 100% = 70%
```

### **Validation visuelle**
✅ TRS reste **46.67%** (stable, arrêt planifié = opération normale)
✅ TRG passe à **70%** (supérieur au TRS)
✅ **TRS < TRG** prouve que c'est un arrêt planifié ✅
✅ Cellule arrêt ne clignote plus
✅ Courbe TRS/TRG diverge (TRG > TRS)

---

## 🧪 TEST 3 : ARRÊT PLANIFIÉ (Maintenance Préventive)

### **Contexte**
- **Heure** : 14h-15h
- **Équipe** : 2
- **Objectif production** : 50 pièces/heure
- **Production réelle** : 25 pièces (avant justification)
- **Pièces conformes** : 25 pièces
- **Arrêt** : 30 minutes (maintenance programmée)

### **Actions à effectuer**
1. Ligne 14h-15h, Équipe 2 :
   - Saisir **25** pièces produites
   - Saisir **25** pièces conformes
   - Saisir **30 minutes** d'arrêt
2. Cliquer "Justifier arrêt"
3. **Modal catégories** s'ouvre :
   - Cliquer **"Maintenance Préventive"** (section VERTE)
4. **Modal causes** s'ouvre :
   - Sélectionner **"Maintenance programmée hebdomadaire"**
5. **Modal durée** s'ouvre :
   - Saisir **30 minutes**
   - Confirmer

### **Résultats attendus**

#### **Sauvegarde**
```javascript
downtimeData = {
  hour: '14h-15h',
  team: 2,
  downtime: 30,
  type: 'planned',        // ⭐ Arrêt PLANIFIÉ
  impactTRS: false,       // ⭐ PAS d'impact TRS
  impactTRG: true,        // ⭐ Impact TRG
  justifications: [{
    equipment: 'Maintenance Préventive',
    cause: 'Maintenance programmée hebdomadaire',
    duration: 30
  }]
}
```

#### **Calcul TRS** (APRÈS justification - type='planned')
```
Temps disponible : 60 minutes
Temps net : 60 - 30 = 30 minutes (arrêt PLANIFIÉ reste dans TRS ✅)
Production : 25 pièces
Performance : (25/50) × 100 = 50%
Qualité : (25/25) × 100 = 100%
Disponibilité : (30/60) × 100 = 50%

TRS = 50% × 50% × 100% = 25% (STABLE ✅)
```

#### **Calcul TRG** (APRÈS justification)
```
Temps disponible : 60 minutes
Temps net : 60 - 0 = 60 minutes (arrêt justifié exclu du TRG ✅)
Production : 25 pièces
Performance : (25/50) × 100 = 50%

TRG = 100% × 50% × 100% = 50%
```

### **Validation visuelle**
✅ TRS reste **25%** (stable, maintenance = opération normale)
✅ TRG passe à **50%** (le double du TRS)
✅ **TRS << TRG** (écart important) prouve maintenance lourde ✅
✅ Cellule arrêt ne clignote plus
✅ Courbe TRS/TRG diverge fortement (TRG >> TRS)

---

## 📊 TABLEAU RÉCAPITULATIF DES RÉSULTATS

| Test | Type | Arrêt | TRS AVANT | TRS APRÈS | TRG APRÈS | TRS=TRG? | Interprétation |
|------|------|-------|-----------|-----------|-----------|----------|----------------|
| 1 | NON PLANIFIÉ | 15 min | 60% | **80%** ⬆️ | **80%** | ✅ OUI | Arrêt non planifié exclu du TRS |
| 2 | PLANIFIÉ | 20 min | 46.67% | **46.67%** ➡️ | **70%** ⬆️ | ❌ NON | Opération normale, TRS stable |
| 3 | PLANIFIÉ | 30 min | 25% | **25%** ➡️ | **50%** ⬆️ | ❌ NON | Maintenance normale, TRS stable |

### **Légende**
- ⬆️ **Augmente** : Valeur améliore après justification
- ➡️ **Stable** : Valeur reste identique (arrêt planifié)
- ✅ **TRS = TRG** : Arrêt non planifié (perte réelle)
- ❌ **TRS < TRG** : Arrêt planifié (opération normale)

---

## ✅ CRITÈRES DE VALIDATION

### **Pour chaque test, vérifier :**

1. **Modal catégories**
   - [ ] 2 sections colorées visibles (ROUGE + VERT)
   - [ ] Section ROUGE : Badge "Impact TRS ✓"
   - [ ] Section VERTE : Badge "Impact TRS ✗"
   - [ ] Catégories affichées correctement

2. **Modal causes**
   - [ ] Causes spécifiques à la catégorie sélectionnée
   - [ ] Liste complète des causes

3. **Modal durée**
   - [ ] Durée saisie correctement
   - [ ] Sauvegarde sans erreur

4. **Calculs TRS**
   - [ ] **Test 1** : TRS augmente (arrêt non planifié exclu)
   - [ ] **Test 2** : TRS stable (arrêt planifié conservé)
   - [ ] **Test 3** : TRS stable (maintenance conservée)

5. **Calculs TRG**
   - [ ] **Tous tests** : TRG augmente (arrêts justifiés exclus)

6. **Courbes graphiques**
   - [ ] TRS affiché correctement
   - [ ] TRG affiché correctement
   - [ ] Divergence visible pour arrêts planifiés (TRG > TRS)
   - [ ] Convergence visible pour arrêts non planifiés (TRS = TRG)

7. **Interface**
   - [ ] Cellules arrêt ne clignotent plus après justification
   - [ ] Toast de confirmation affiché
   - [ ] Données persistées après rafraîchissement

---

## 🎯 RÉSULTAT ATTENDU FINAL

### **Graphique TRS/TRG attendu**

```
100% ┤
     │
 80% ┤●─────●  ← TRS Test 1 (arrêt non planifié, TRS=TRG=80%)
     │      │
 70% ┤      ├──●  ← TRG Test 2 (arrêt planifié, TRG=70%)
     │      │
 50% ┤      │  ├──●  ← TRG Test 3 (maintenance, TRG=50%)
     │      │  │
 46% ┤      ●──┤  ← TRS Test 2 (arrêt planifié, TRS=46.67%)
     │         │
 25% ┤         ●  ← TRS Test 3 (maintenance, TRS=25%)
     │
  0% ┼────────────────────
     08h  10h  14h
```

**Observation clé** : 
- ✅ **Test 1** : TRS = TRG (ligne unique, arrêt non planifié)
- ✅ **Test 2** : TRS < TRG (divergence, arrêt planifié)
- ✅ **Test 3** : TRS << TRG (forte divergence, maintenance lourde)

---

## 🚀 COMMANDES DE TEST

### **Vérifier logs console navigateur**
```javascript
// Ouvrir console (F12)
// Chercher logs v4.0.117
[v4.0.117 RECTIFIÉ] Type stocké: 'unplanned'
[v4.0.117 RECTIFIÉ] Type stocké: 'planned'

// Vérifier justifications Map
console.log(window.dashboard.justifiedDowntimes);
// Doit afficher : Map avec clés '08h-09h_1', '10h-11h_1', '14h-15h_2'

// Vérifier type de chaque justification
window.dashboard.justifiedDowntimes.forEach((val, key) => {
  console.log(key, ':', val.type, 'impactTRS:', val.impactTRS);
});
// Résultat attendu :
// 08h-09h_1 : unplanned impactTRS: true
// 10h-11h_1 : planned impactTRS: false
// 14h-15h_2 : planned impactTRS: false
```

### **Vérifier base de données D1**
```bash
# Si accès backend
npx wrangler d1 execute webapp-production --local --command="
  SELECT hour, team_number, type, impactTRS, impactTRG 
  FROM downtime_justifications 
  WHERE date = '2025-11-08'
"
```

---

## 📝 RAPPORT DE TEST À REMPLIR

```
Date test : _____________
Testeur : _____________
URL : https://3000-ierprbfq6qeygjyoxqgpf-de59bda9.sandbox.novita.ai

TEST 1 (NON PLANIFIÉ - Remplisseuse)
[ ] Modal 2 sections OK
[ ] Type 'unplanned' stocké
[ ] TRS passe de 60% à 80%
[ ] TRG = 80%
[ ] TRS = TRG ✅

TEST 2 (PLANIFIÉ - Changement)
[ ] Modal 2 sections OK
[ ] Type 'planned' stocké
[ ] TRS stable à 46.67%
[ ] TRG = 70%
[ ] TRS < TRG ✅

TEST 3 (PLANIFIÉ - Maintenance)
[ ] Modal 2 sections OK
[ ] Type 'planned' stocké
[ ] TRS stable à 25%
[ ] TRG = 50%
[ ] TRS << TRG ✅

GRAPHIQUES
[ ] Courbe TRS correcte
[ ] Courbe TRG correcte
[ ] Divergence visible (planifiés)
[ ] Convergence visible (non planifiés)

CONCLUSION : [ ] ✅ VALIDÉ    [ ] ❌ ÉCHEC

Commentaires : ___________________________________________
```

---

## 🎉 CRITÈRES DE SUCCÈS GLOBAL

✅ **SUCCÈS** si :
1. Les 3 tests donnent les résultats attendus
2. TRS/TRG différencient correctement planifié vs non planifié
3. Les courbes graphiques reflètent les calculs
4. Interface utilisateur fonctionne sans erreur
5. Données persistées correctement

❌ **ÉCHEC** si :
1. TRS augmente pour arrêt planifié (erreur logique)
2. TRS = TRG pour arrêt planifié (pas de différenciation)
3. Type stocké incorrectement
4. Courbes ne reflètent pas les calculs
5. Erreurs JavaScript console

---

**FIN DU SCÉNARIO DE TEST**
