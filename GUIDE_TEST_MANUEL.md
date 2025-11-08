# 🧪 GUIDE DE TEST MANUEL v4.0.119
## Tests Interface Utilisateur et Calculs TRS/TRG

**🔗 URL de test**: https://3000-ierprbfq6qeygjyoxqgpf-de59bda9.sandbox.novita.ai

---

## 🎯 OBJECTIF

Valider que:
1. ✅ Le tableau de production fonctionne correctement
2. ✅ Le modal de justification affiche 2 sections (planifié/non planifié)
3. ✅ La durée de pause est flexible (pas de limite 60 min)
4. ✅ Les calculs TRS/TRG sont corrects selon le type d'arrêt
5. ✅ Les courbes se synchronisent en temps réel

---

## 📋 PHASE 1: TEST TABLEAU DE PRODUCTION

### Étape 1.1: Ouvrir l'application
```
1. Ouvrir le navigateur
2. Aller sur: https://3000-ierprbfq6qeygjyoxqgpf-de59bda9.sandbox.novita.ai
3. Vérifier que le tableau se charge (logo HMED visible)
4. Vérifier la date actuelle (2025-11-08)
```

### Étape 1.2: Saisir des quantités
```
1. Trouver la ligne "09:00" Équipe 1
2. Cliquer dans colonne "Produit"
3. Saisir: 1800
4. Appuyer [Entrée]
5. Colonne "Conforme" → Saisir: 1750
6. Appuyer [Entrée]

✅ Vérifier:
- Saisie enregistrée (cellule devient verte)
- Temps d'arrêt calculé automatiquement (~15 min)
- Bouton "Justifier" apparaît (badge orange)
```

**Capture d'écran attendue**:
```
┌─────────┬─────────┬──────────┬──────────┬───────────────┬──────────┐
│ Heure   │ Équipe  │ Produit  │ Conforme │ Temps d'arrêt │ Actions  │
├─────────┼─────────┼──────────┼──────────┼───────────────┼──────────┤
│ 09:00   │ 1       │ [1800]✅ │ [1750]✅ │ 15 min ⚠️     │ [Justif] │
└─────────┴─────────┴──────────┴──────────┴───────────────┴──────────┘
```

---

## 🔍 PHASE 2: TEST MODAL JUSTIFICATION

### Étape 2.1: Ouvrir le modal
```
1. Cliquer sur bouton "Justifier" à 09:00
2. Vérifier que le modal s'ouvre
```

### Étape 2.2: Vérifier les 2 sections
```
✅ Vérifier la présence de:

🔴 SECTION ROUGE: "Arrêts Non Planifiés"
   - Badge: "Impact TRS ✓"
   - Couleur fond: Rouge clair (bg-red-50)
   - Barre gauche: Rouge foncé (border-red-600)
   - Catégories visibles:
     ⚠️ Presse Fût/Disque/Pompe
     ⚠️ Remplisseuse (Trémie)
     ⚠️ Convoyeur
     ⚠️ Cellofaneuse
     ... (14 catégories)

🟢 SECTION VERTE: "Arrêts Planifiés"
   - Badge: "Impact TRS ✗"
   - Couleur fond: Vert clair (bg-green-50)
   - Barre gauche: Vert foncé (border-green-600)
   - Catégories visibles:
     ✅ Début de Poste
     ✅ Fin de Poste
     ✅ Pause Opérateur
     ✅ Changement de Série/Format
     ✅ Nettoyage/Hygiène
     ... (8 catégories)
     ❌ PAS de "Pauses Réglementaires" (supprimée)
```

### Étape 2.3: Sélectionner une catégorie planifiée
```
1. Section verte → Cliquer sur "Pause Opérateur"
2. Modal "Causes" s'ouvre
3. Vérifier liste des causes:
   - ☕ Pause café
   - 🍽️ Pause repas
   - 🚻 Pause sanitaire
   - ...
```

### Étape 2.4: Saisir une durée flexible
```
1. Sélectionner cause: "Pause café"
2. Modal "Durée" s'ouvre
3. Champ durée affiché

✅ Tester durée courte:
   - Saisir: 15
   - Vérifier placeholder: "Ex: 15, 30, 45, 60..."
   - Cliquer "Confirmer"

✅ Tester durée longue:
   - Rouvrir justification
   - Changer durée: 90
   - Vérifier: Pas d'erreur "max 60"
   - Cliquer "Confirmer"

✅ Tester durée très longue:
   - Rouvrir justification
   - Changer durée: 120
   - Vérifier: Acceptée sans erreur
```

### Capture d'écran modal attendu
```
╔════════════════════════════════════════════════════════════════╗
║  Sélectionnez la catégorie d'équipement                        ║
║  🔴 Arrêts Non Planifiés (Impact TRS ✓) | 🟢 Planifiés (✗)    ║
╠════════════════════════════════════════════════════════════════╣
║                                                                 ║
║  ┌───────────────────────────────────────────────────────┐    ║
║  │ 🔴 ARRÊTS NON PLANIFIÉS                               │    ║
║  │ [Impact TRS ✓]                                        │    ║
║  ├───────────────────────────────────────────────────────┤    ║
║  │ [⚠️ Presse Fût] [⚠️ Remplisseuse] [⚠️ Convoyeur]      │    ║
║  │ [⚠️ Cellofaneuse] [⚠️ Matière 1ère] [⚠️ Étiqueteuse]  │    ║
║  └───────────────────────────────────────────────────────┘    ║
║                                                                 ║
║  ┌───────────────────────────────────────────────────────┐    ║
║  │ 🟢 ARRÊTS PLANIFIÉS                                   │    ║
║  │ [Impact TRS ✗]                                        │    ║
║  ├───────────────────────────────────────────────────────┤    ║
║  │ [✅ Pause Opérateur] [✅ Changement] [✅ Nettoyage]    │    ║
║  │ [✅ Maintenance] [✅ Début Poste] [✅ Fin Poste]       │    ║
║  └───────────────────────────────────────────────────────┘    ║
║                                                                 ║
║                           [Annuler]                             ║
╚════════════════════════════════════════════════════════════════╝
```

---

## 📊 PHASE 3: TEST CALCULS TRS/TRG

### Test 3.1: Pause courte 15 min (PLANIFIÉ)

**Données**:
```
Heure: 09:00
Produit: 1800 unités
Conforme: 1750 unités
Justification: Pause Opérateur → Pause café → 15 min
```

**Calculs attendus**:
```
Production attendue = 60 min × 40/min = 2400 unités
Production réelle = 1800 unités
Temps d'arrêt = (2400 - 1800) / 40 = 15 minutes

Type justification = PLANNED (arrêt planifié)

TRS (avant justification):
- Availability = (60 - 15) / 60 = 75%
- Performance = 1800 / 2400 = 75%
- Quality = 1750 / 1800 = 97.2%
- TRS = 0.75 × 0.75 × 0.972 = 54.7%

TRS (après justification PLANNED):
- Availability = (60 - 15) / 60 = 75% ⚠️ GARDE l'arrêt planifié
- TRS reste ~54.7% ✅ STABLE

TRG (après justification):
- Availability = 60 / 60 = 100% ✅ EXCLUT l'arrêt justifié
- TRG = 1.0 × 0.75 × 0.972 = 72.9% ✅ AUGMENTE

✅ Résultat attendu:
   TRS = ~55% (stable - pause normale)
   TRG = ~73% (augmente - pause justifiée)
   TRS < TRG ✅ Divergence visible
```

**Vérification visuelle**:
```
Tableau:
  09:00 | 1800 | 1750 | 15 min | ✅ Justifié (vert)

Courbe:
  - Point 09:00 TRS (bleu): ~55%
  - Point 09:00 TRG (vert): ~73%
  - TRG > TRS ✅
```

### Test 3.2: Pause longue 45 min (PLANIFIÉ)

**Données**:
```
Heure: 14:00
Produit: 600 unités
Conforme: 600 unités
Justification: Pause Opérateur → Pause repas prolongée → 45 min
```

**Calculs attendus**:
```
Temps d'arrêt = (2400 - 600) / 40 = 45 minutes
Type = PLANNED

TRS (après justification):
- Availability = (60 - 45) / 60 = 25% ⚠️ GARDE l'arrêt
- TRS = 0.25 × 0.25 × 1.0 = 6.25% ✅ STABLE (bas mais normal)

TRG (après justification):
- Availability = 100% ✅ EXCLUT l'arrêt
- TRG = 1.0 × 0.25 × 1.0 = 25% ✅ AUGMENTE

✅ Résultat attendu:
   TRS = ~6% (stable - pause longue)
   TRG = ~25% (augmente)
   TRS << TRG ✅ Grande divergence
```

### Test 3.3: Arrêt non planifié (PANNE)

**Données**:
```
Heure: 16:00
Produit: 1200 unités
Conforme: 1200 unités
Justification: Remplisseuse (Trémie) → Bourrage trémie → 30 min
```

**Calculs attendus**:
```
Temps d'arrêt = 30 minutes
Type = UNPLANNED (arrêt non planifié)

TRS (avant justification):
- TRS = ~25% ❌ BAS (panne)

TRS (après justification UNPLANNED):
- Availability = 60 / 60 = 100% ✅ EXCLUT l'arrêt non planifié
- TRS = 1.0 × 0.5 × 1.0 = 50% ✅ AUGMENTE

TRG (après justification):
- TRG = 50% ✅ MÊME que TRS

✅ Résultat attendu:
   TRS augmente : 25% → 50% (+25%)
   TRG = TRS = 50% ✅ PAS de divergence
```

---

## 🔍 PHASE 4: VÉRIFICATION CONSOLE

### Ouvrir la console (F12)

**Commande 1**: Lister les justifications
```javascript
window.dashboard.justifiedDowntimes.forEach((v, k) => {
  console.log(`${k} → Type: ${v.type} | Durée: ${v.downtime}min | TRS impact: ${v.impactTRS}`);
});
```

**Output attendu**:
```
09:00_1 → Type: planned | Durée: 15min | TRS impact: false ✅
14:00_1 → Type: planned | Durée: 45min | TRS impact: false ✅
16:00_1 → Type: unplanned | Durée: 30min | TRS impact: true ✅
```

**Commande 2**: Vérifier le type de catégorie
```javascript
window.getCategoryType('pause_operateur')
window.getCategoryType('remplisseuse')
```

**Output attendu**:
```
{type: "planned", impactTRS: false, impactTRG: true} ✅
{type: "unplanned", impactTRS: true, impactTRG: true} ✅
```

---

## 📈 PHASE 5: TEST COURBES TEMPS RÉEL

### Étape 5.1: Ouvrir le graphique
```
1. Cliquer sur bouton "📊 Graphique" (haut de page)
2. Graphique "Évolution Production + TRS/TRG" s'affiche
```

### Étape 5.2: Vérifier synchronisation
```
1. Revenir au tableau
2. Saisir nouvelle quantité (ex: 10:00 → 2000)
3. Attendre 5 secondes (auto-refresh)
4. Vérifier que le point 10:00 apparaît sur la courbe

✅ Vérifier:
- Courbe Production (barres) mise à jour
- Courbe TRS (ligne bleue) mise à jour
- Courbe TRG (ligne verte) mise à jour
```

### Étape 5.3: Vérifier divergence TRS/TRG
```
1. Justifier un arrêt planifié (ex: 11:00 → Pause 30 min)
2. Attendre 5 secondes
3. Vérifier sur la courbe:
   - TRS (bleu) = ~50% (stable)
   - TRG (vert) = ~100% (augmente)
   - TRG > TRS ✅ Divergence visible

4. Justifier un arrêt non planifié (ex: 15:00 → Panne 20 min)
5. Vérifier sur la courbe:
   - TRS (bleu) augmente (~60% → ~80%)
   - TRG (vert) augmente également (~60% → ~80%)
   - TRS = TRG ✅ Pas de divergence
```

---

## ✅ CHECKLIST FINALE

### Tableau de Production
- [ ] Saisie quantités fonctionne
- [ ] Calcul temps d'arrêt automatique
- [ ] Bouton "Justifier" apparaît
- [ ] Badge justifié (vert) s'affiche après justification

### Modal Justification
- [ ] 2 sections visibles (rouge + verte)
- [ ] Section rouge: 14 catégories non planifiées
- [ ] Section verte: 8 catégories planifiées
- [ ] Pas de "Pauses Réglementaires"
- [ ] Sélection catégorie → modal causes
- [ ] Sélection cause → modal durée

### Durée Flexible
- [ ] Durée 15 min acceptée
- [ ] Durée 30 min acceptée
- [ ] Durée 45 min acceptée
- [ ] Durée 90 min acceptée (> 60)
- [ ] Durée 120 min acceptée
- [ ] Placeholder "Ex: 15, 30, 45, 60..."

### Calculs TRS/TRG
- [ ] Pause planifiée 15 min → TRS stable, TRG augmente
- [ ] Pause planifiée 45 min → TRS stable, TRG augmente
- [ ] Panne non planifiée → TRS augmente, TRS=TRG
- [ ] Divergence TRS < TRG visible (arrêts planifiés)
- [ ] Pas de divergence (arrêts non planifiés)

### Console
- [ ] `window.dashboard.justifiedDowntimes` lisible
- [ ] Type 'planned' pour pauses
- [ ] Type 'unplanned' pour pannes
- [ ] `impactTRS: false` pour planifiés
- [ ] `impactTRS: true` pour non planifiés

### Courbes
- [ ] Courbe Production s'affiche
- [ ] Courbe TRS (bleue) s'affiche
- [ ] Courbe TRG (verte) s'affiche
- [ ] Rafraîchissement toutes les 5 secondes
- [ ] Synchronisation avec tableau
- [ ] Divergence TRS/TRG visible

---

## 🎯 CRITÈRES DE SUCCÈS GLOBAL

### ✅ Tests RÉUSSIS si:
1. ✅ Toutes les cases cochées dans checklist
2. ✅ Modal affiche 2 sections colorées correctement
3. ✅ Durée flexible > 60 min acceptée sans erreur
4. ✅ TRS stable pour arrêts PLANIFIÉS
5. ✅ TRS augmente pour arrêts NON PLANIFIÉS
6. ✅ TRG augmente pour TOUS les arrêts justifiés
7. ✅ Divergence TRS < TRG visible sur courbes (planifiés)
8. ✅ Pas de divergence TRS = TRG (non planifiés)

### ❌ Tests ÉCHOUÉS si:
- ❌ Modal ne s'ouvre pas
- ❌ Une seule section visible (au lieu de 2)
- ❌ Durée > 60 min refusée
- ❌ TRS augmente pour arrêts PLANIFIÉS (erreur calcul)
- ❌ TRS stable pour arrêts NON PLANIFIÉS (erreur calcul)
- ❌ TRG ne augmente pas après justification
- ❌ Courbes ne se synchronisent pas

---

## 📝 RAPPORT DE TEST

**À remplir après les tests**:

| Phase | Statut | Commentaires |
|-------|--------|--------------|
| 1. Tableau Production | ☐ PASS ☐ FAIL | |
| 2. Modal Justification | ☐ PASS ☐ FAIL | |
| 3. Calculs TRS/TRG | ☐ PASS ☐ FAIL | |
| 4. Console | ☐ PASS ☐ FAIL | |
| 5. Courbes Temps Réel | ☐ PASS ☐ FAIL | |

**Problèmes détectés**:
```
1. 
2. 
3. 
```

**Screenshots**:
- [ ] Modal 2 sections
- [ ] Input durée flexible
- [ ] Tableau avec justifications
- [ ] Courbes TRS/TRG divergentes

---

**🚀 BON TEST !**

Si tous les tests passent, le système est prêt pour le déploiement en production Cloudflare Pages.
