# 🧪 PROTOCOLE DE TEST v4.0.231 - VALIDATION ANTI-DATA-LOSS

**Version**: 4.0.231  
**Date**: 2025-11-18  
**Objectif**: Valider que toutes les garanties anti-data-loss sont actives et que le payload complet est envoyé à D1

---

## 📋 CONTEXTE

### Problème identifié dans `debug-persistance-issue.har`

**CAUSE RACINE #1 - Browser Cache (CORRIGÉE)**
- Navigateur chargeait `v4.0.228` (ancienne version)
- Code v4.0.231 présent sur serveur mais jamais chargé par navigateur
- **Solution**: Mise à jour `APP_VERSION` de `4.0.228` → `4.0.231` dans `src/index.tsx`

**CAUSE RACINE #2 - Payload Incomplet**
```json
// Payload AVANT filtrage (ligne 123-129 du HAR):
{
  "fabrication_order": "",
  "batch_number": "",
  "downtime_minutes": 0,
  "is_justified": 1,
  "production_date": "2025-11-18"
}
```

**MANQUENT**:
- ❌ `quantity_produced`
- ❌ `quantity_compliant`
- ❌ `operator_comment`

**RAISON**:
- `handleJustificationValidation()` existe dans v4.0.231
- MAIS le navigateur charge v4.0.228 qui ne contient pas cette fonction
- Résultat: Payload incomplet envoyé à D1

---

## 🎯 OBJECTIF DU TEST

Valider que **APRÈS Hard Refresh**:
1. ✅ Version v4.0.231 correctement chargée
2. ✅ `handleJustificationValidation()` présent dans `window.atomicDataManager`
3. ✅ Payload complet envoyé à D1 avec ALL champs critiques
4. ✅ Mise à jour optimiste synchronise AppContext AVANT D1
5. ✅ Données persistent après F5 (reload)

---

## 🚀 ÉTAPE 1: HARD REFRESH (CRITIQUE!)

**⚠️ SANS CETTE ÉTAPE, LES TESTS ÉCHOUERONT !**

### Windows / Linux:
```
Ctrl + Shift + R
OU
Ctrl + F5
```

### macOS:
```
Cmd + Shift + R
```

### Validation visuelle:
- Console devrait afficher `v4.0.231` dans les URLs des scripts
- Vérifier Network tab: `atomic-data-manager.js?v=4.0.231-[timestamp]`

---

## 🧪 ÉTAPE 2: TEST VERSION INTEGRITY

### Ouvrir Console Navigateur (F12)

### Charger le script de test:
```javascript
// Option A: Via script tag (si disponible)
const script = document.createElement('script');
script.src = '/static/test-version-integrity.js';
document.head.appendChild(script);

// Option B: Copier-coller directement le contenu depuis:
// http://localhost:3000/static/test-version-integrity.js
```

### Exécution automatique:
Le script s'exécute automatiquement au chargement et affiche un rapport détaillé.

### Résultat attendu:
```
═══════════════════════════════════════════════════════════════
🧪 TEST VERSION INTEGRITY v4.0.231
═══════════════════════════════════════════════════════════════

📋 TEST 1: Vérification version scripts chargés
─────────────────────────────────────────────────────────────
  ✅ atomic-data-manager.js: v=4.0.231 (CORRECT)
  ✅ app.js: v=4.0.231 (CORRECT)
  ✅ logger.js: v=4.0.231 (CORRECT)

📋 TEST 2: Vérification AtomicDataManager singleton
─────────────────────────────────────────────────────────────
  ✅ window.atomicDataManager: Présent

📋 TEST 3: Vérification handleJustificationValidation()
─────────────────────────────────────────────────────────────
  ✅ handleJustificationValidation(): Présent
  ✅ Signature contient: GSP + getFullRowState

📋 TEST 4: Vérification Mise à Jour Optimiste v4.0.231
─────────────────────────────────────────────────────────────
  ✅ Optimistic Update: Présent dans saveRowData()

...

═══════════════════════════════════════════════════════════════
📊 RÉSUMÉ VALIDATION
═══════════════════════════════════════════════════════════════

✅ Tests réussis   : 15
❌ Tests échoués   : 0
⚠️  Avertissements : 0

🎉 VALIDATION RÉUSSIE ! Toutes les garanties anti-data-loss sont présentes.

✨ VERSION v4.0.231 CORRECTEMENT CHARGÉE
   → Optimistic Updates actifs
   → handleJustificationValidation présent
   → Codec DÉCOUPLEUR-VALVE actif
```

### ❌ Si tests échouent:
1. Vérifier Network tab: version chargée
2. Refaire Hard Refresh (Ctrl+Shift+R)
3. Vider cache navigateur complètement
4. Relancer le test

---

## 🧪 ÉTAPE 3: TEST PAYLOAD INTEGRITY

### Charger le script de test:
```javascript
const script = document.createElement('script');
script.src = '/static/test-payload-integrity.js';
document.head.appendChild(script);
```

### Identifier une ligne de production:
1. Ouvrir Tableau de production
2. Identifier une ligne (ex: 15h-16h, Team 2)
3. Inspecter élément → Noter `data-id` (ex: `21`)

### Exécuter le test:
```javascript
// Syntaxe:
testPayloadIntegrity(rowId, justificationDetails, cadenceHoraire)

// Exemple:
testPayloadIntegrity(21, { downtime_minutes: 15, is_justified: 1 }, 2400)
```

### Résultat attendu:
```
═══════════════════════════════════════════════════════════════
🧪 TEST PAYLOAD INTEGRITY v4.0.231
═══════════════════════════════════════════════════════════════

📋 ÉTAPE 1: Vérifications préalables
─────────────────────────────────────────────────────────────
  ✅ window.atomicDataManager: Présent
  ✅ handleJustificationValidation(): Présent
  ✅ AppContext.freshData: Array[16]

📋 ÉTAPE 2: Lecture état initial de la ligne
─────────────────────────────────────────────────────────────
  ✅ Ligne trouvée dans AppContext.freshData:
     quantity_produced  : 100
     quantity_compliant : 98
     fabrication_order  : "OF-2024-001"
     batch_number       : "BATCH-001"
     operator_comment   : ""

📋 ÉTAPE 3: Interception du payload envoyé à QueueManager
─────────────────────────────────────────────────────────────
  🔧 Monkey-patch installé sur queueManager.enqueue

📋 ÉTAPE 4: Exécution handleJustificationValidation()
─────────────────────────────────────────────────────────────
  ✅ handleJustificationValidation: Exécution réussie

📋 ÉTAPE 5: Validation du payload capturé
─────────────────────────────────────────────────────────────
  🎯 Payload intercepté AVANT envoi à D1:
     {
       "id": 21,
       "quantity_produced": 100,
       "quantity_compliant": 98,
       "fabrication_order": "OF-2024-001",
       "batch_number": "BATCH-001",
       "operator_comment": "",
       "downtime_minutes": 15,
       "is_justified": 1,
       "production_date": "2025-11-18"
     }

  📊 Vérification champs critiques:
     ✅ id                   : 21
     ✅ quantity_produced    : 100
     ✅ quantity_compliant   : 98
     ✅ fabrication_order    : "OF-2024-001"
     ✅ batch_number         : "BATCH-001"
     ✅ operator_comment     : ""
     ✅ downtime_minutes     : 15
     ✅ is_justified         : 1
     ✅ production_date      : "2025-11-18"

📋 ÉTAPE 6: Vérification état après Mise à Jour Optimiste
─────────────────────────────────────────────────────────────
  ✅ Ligne trouvée dans AppContext.freshData (post-optimiste):
     quantity_produced  : 100
     quantity_compliant : 98
  ✅ quantity_produced: Synchronisé avec payload
  ✅ quantity_compliant: Synchronisé avec payload

═══════════════════════════════════════════════════════════════
📊 RÉSUMÉ VALIDATION PAYLOAD
═══════════════════════════════════════════════════════════════

✅ Tests réussis   : 18
❌ Tests échoués   : 0
⚠️  Avertissements : 0

🎉 VALIDATION RÉUSSIE !

✨ PAYLOAD COMPLET ENVOYÉ À D1:
   → Tous les champs critiques présents
   → quantity_produced et quantity_compliant inclus
   → Mise à jour optimiste synchronisée

🔒 GARANTIE ANTI-DATA-LOSS ACTIVE
```

---

## 🔬 ÉTAPE 4: TEST END-TO-END (Fonctionnel)

### Scénario complet:
1. **Saisie initiale**
   - Ouvrir ligne 15h-16h Team 2
   - Saisir: 100 pièces produites, 98 conformes
   - OF: "OF-2024-001", Lot: "BATCH-001"
   - Attendre 1-2 secondes (auto-save)

2. **Vérification console (Post-Save)**
   ```
   Console devrait afficher:
   ✅ [GSP] Opération ajoutée à la queue
   ✅ [v4.0.231 OPTIMISTE] appContext.shared mis à jour AVANT D1
   ✅ [v4.0.231 OPTIMISTE] AppContext.freshData mis à jour AVANT D1
   🔄 [v4.0.231] Rafraîchissement UI déclenché avec état optimiste
   ```

3. **Reload page (F5)**
   - Vérifier que 100 et 98 sont toujours présents
   - Console devrait afficher:
   ```
   🔀 [FUSION v4.0.230] 15h-16h_2: Rapatriement QTE prod=100, conf=98 depuis D1
   ```

4. **Justification**
   - Cliquer "Justifier arrêts"
   - Ajouter arrêt 15min (panne machine)
   - Valider

5. **Vérification console (Post-Justification)**
   ```
   Console devrait afficher:
   🚀 [v4.0.228 ATOMIC] Utilisation handleJustificationValidation...
   🔍 [DÉCOUPLAGE handleJustificationValidation] ID=21
   🔍 [DÉCOUPLAGE getFullRowState] Recherche depuis AppContext.freshData...
   ✅ [DÉCOUPLAGE getFullRowState] Ligne complète trouvée avec quantity_produced=100
   📦 [DÉCOUPLAGE VALVE v4.0.230] Payload ENRICHI avec ALL champs critiques
   ✅ [v4.0.231 OPTIMISTE] appContext.shared mis à jour AVANT D1
   ✅ [GSP] Opération ajoutée à la queue
   ```

6. **Reload final (F5)**
   - Vérifier que TOUTES les données persistent:
     - Quantités: 100 / 98
     - OF: "OF-2024-001"
     - Lot: "BATCH-001"
     - Arrêts justifiés: 15min
   - Console devrait afficher rapatriement D1

### ✅ Critères de succès:
- [ ] Aucun log `quantity_produced: undefined`
- [ ] Aucun log `quantity_compliant: undefined`
- [ ] Logs `[v4.0.231 OPTIMISTE]` présents
- [ ] Logs `[DÉCOUPLAGE handleJustificationValidation]` présents
- [ ] Données persistent après CHAQUE F5
- [ ] Payload complet visible dans console

---

## 📊 CHECKLIST FINALE

### ✅ Validation Technique:
- [ ] Hard Refresh effectué (Ctrl+Shift+R)
- [ ] Test Version Integrity: 0 échecs
- [ ] Test Payload Integrity: 0 échecs
- [ ] Version v4.0.231 chargée (Network tab)
- [ ] `handleJustificationValidation()` présent
- [ ] Optimistic Updates actifs

### ✅ Validation Fonctionnelle:
- [ ] Saisie quantités → Auto-save → F5 → Données présentes
- [ ] Justification → Console logs corrects → F5 → Données présentes
- [ ] Payload complet dans console (9 champs critiques)
- [ ] Aucun `undefined` dans payload
- [ ] AppContext synchronisé immédiatement

### ✅ Validation D1:
- [ ] Console affiche rapatriement D1 au chargement
- [ ] Valeurs 0 préservées (pas converties en null)
- [ ] Champs string garantis (pas null/undefined)

---

## 🚨 TROUBLESHOOTING

### Problème: Version v4.0.228 toujours chargée
**Solution**:
1. Hard Refresh (Ctrl+Shift+R) ✖️ 3 fois
2. Vider cache navigateur:
   - Chrome: Ctrl+Shift+Delete → Tout effacer
   - Firefox: Ctrl+Shift+Delete → Tout effacer
3. Mode Incognito / Navigation privée
4. Redémarrer navigateur complètement

### Problème: `atomicDataManager` undefined
**Cause**: Script `atomic-data-manager.js` non chargé
**Solution**:
1. Vérifier Network tab: `atomic-data-manager.js?v=4.0.231-...` status 200
2. Vérifier HTML source: `<script src="/static/utils/atomic-data-manager.js?v=...">`
3. Redémarrer serveur Wrangler si nécessaire

### Problème: Payload toujours incomplet
**Cause**: `handleJustificationValidation()` non appelé
**Solution**:
1. Vérifier console: présence logs `[DÉCOUPLAGE handleJustificationValidation]`
2. Si absent: vérifier `multi-downtime-justification.js` version chargée
3. Comparer code source avec version attendue (v4.0.228+)

### Problème: Race condition persiste
**Cause**: Optimistic Updates non actifs
**Solution**:
1. Vérifier console: présence logs `[v4.0.231 OPTIMISTE]`
2. Vérifier `atomic-data-manager.js` contient code optimistic update (lignes 311-345)
3. Hard Refresh + Clear Cache

---

## 📚 RESSOURCES

### Scripts de test:
- Version Integrity: `/static/test-version-integrity.js`
- Payload Integrity: `/static/test-payload-integrity.js`

### Fichiers modifiés v4.0.231:
- `src/index.tsx` (ligne 997): `APP_VERSION = '4.0.231'`
- `public/static/utils/atomic-data-manager.js` (lignes 311-345): Optimistic Updates

### Commits:
- **fb7ad9b**: fix(v4.0.231): Force Cache-Busting - APP_VERSION mis à jour

---

## ✅ VALIDATION FINALE

**Date du test**: _________________  
**Testeur**: _________________  
**Résultat**: ☐ SUCCÈS   ☐ ÉCHEC

**Notes**:
```
[Espace pour notes de test]
```

**Signature**: _________________
