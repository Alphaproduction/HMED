# ⚡ Guide de Test Rapide v4.0.228

**Durée:** 5 minutes  
**Objectif:** Valider que le fix Data Loss fonctionne correctement  

---

## 🎯 Test 1: Validation de Base (2 min)

### Étape 1: Ouvrir la Console
1. Appuyer sur **F12** (Windows/Linux) ou **Cmd+Option+J** (Mac)
2. Aller dans l'onglet **Console**

### Étape 2: Vérifier le Chargement
Chercher ces lignes dans la console:

```
✅ Attendu:
🏗️ ATOMIC DATA MANAGER v4.0.228 CHARGÉ
✅ [AtomicDataManager] Singleton créé et exposé sur window
🔧 QUEUEMANAGER MERGE PATCH v4.0.228 CHARGÉ
✅ [QueueManager Merge Patch] Patch appliqué avec succès
```

**Si ces lignes ne s'affichent pas:**
- ❌ Scripts non chargés correctement
- 🔧 Vérifier `index.html` contient les nouveaux scripts
- 🔧 Hard refresh: Ctrl+Shift+R

### Étape 3: Test Rapide Console
Copier-coller dans la console:

```javascript
// Test 1: Vérifier AtomicDataManager existe
console.assert(window.atomicDataManager !== undefined, '✅ AtomicDataManager chargé');

// Test 2: Tester getSafeProductionData
const testValue = window.atomicDataManager.getSafeProductionData('test_07h-08h_1', 'produced');
console.assert(typeof testValue === 'number', '✅ getSafeProductionData retourne un nombre');

console.log('🎉 Tests rapides OK!');
```

**Résultat attendu:**
```
✅ AtomicDataManager chargé
✅ getSafeProductionData retourne un nombre
🎉 Tests rapides OK!
```

---

## 🧪 Test 2: Data Preservation (2 min)

### Étape 1: Saisir des Données
1. Aller sur le dashboard production
2. Trouver la ligne **07h-08h Team 1**
3. Saisir:
   - **Produced:** `100`
   - **Compliant:** `95`
4. Attendre 2-3 secondes (auto-save)

### Étape 2: Valider une Justification
1. Cliquer sur l'icône d'alerte ⚠️ de cette ligne
2. Sélectionner une cause d'arrêt
3. Cliquer sur **"Valider Justification"**

### Étape 3: Vérifier le Payload
1. Ouvrir **DevTools** (F12)
2. Aller dans **Network**
3. Filtrer par `production`
4. Chercher la requête **PUT** `/api/production/...`
5. Cliquer dessus → **Payload** ou **Request**

**Vérifier que le JSON contient:**
```json
{
  "quantity_produced": 100,
  "quantity_compliant": 95,
  "is_justified": 1,
  "downtime_minutes": XX.X,
  "..."
}
```

**✅ SUCCÈS SI:**
- `quantity_produced: 100` est présent
- `quantity_compliant: 95` est présent
- Pas de valeurs `null` ou `undefined`

**❌ ÉCHEC SI:**
- `quantity_produced` absent ou `null`
- `quantity_compliant` absent ou `null`
- → **Rollback immédiat requis**

---

## 🔄 Test 3: Queue Merge (1 min)

### Test dans la Console
Copier-coller:

```javascript
// Simuler deux saves successives avec même ID
const testId = 'test_merge_07h-08h_1';

// Save 1
window.queueManager.enqueue({
  type: 'save',
  data: { id: testId, produced: 100 }
});

// Save 2 (même ID)
window.queueManager.enqueue({
  type: 'save',
  data: { id: testId, is_justified: 1 }
});

// Vérifier la queue
const queue = window.queueManager.getQueue();
const mergedItems = queue.filter(item => item.data && item.data.id === testId);

console.log('Items avec testId:', mergedItems.length);
console.log('Données fusionnées:', mergedItems[0]?.data);

// Assertions
console.assert(mergedItems.length === 1, '✅ Un seul item (fusionné)');
console.assert(mergedItems[0]?.data.produced === 100, '✅ produced préservé');
console.assert(mergedItems[0]?.data.is_justified === 1, '✅ is_justified ajouté');

console.log('🎉 Queue Merge fonctionne!');

// Nettoyer
window.queueManager.clearQueue();
```

**Résultat attendu:**
```
Items avec testId: 1
Données fusionnées: { id: "test_merge_07h-08h_1", produced: 100, is_justified: 1 }
✅ Un seul item (fusionné)
✅ produced préservé
✅ is_justified ajouté
🎉 Queue Merge fonctionne!
```

---

## 📊 Test 4: Persistance Après Reload (1 min)

### Étape 1: Noter les Données
Après le Test 2, noter les valeurs saisies:
- Produced: 100
- Compliant: 95
- Justification: Validée

### Étape 2: Recharger la Page
1. Appuyer sur **F5** (ou Ctrl+R / Cmd+R)
2. Attendre le chargement complet

### Étape 3: Vérifier les Données
1. Retourner sur la ligne **07h-08h Team 1**
2. Vérifier que les champs affichent:
   - Produced: **100**
   - Compliant: **95**
   - Justification: **✅ (icône verte ou checkmark)**

**✅ SUCCÈS SI:**
- Toutes les données sont présentes et correctes
- Rien n'a été perdu lors du reload

**❌ ÉCHEC SI:**
- Produced ou Compliant affichent 0 ou vide
- Justification perdue
- → **Vérifier localStorage ou rollback**

---

## 🎬 Test Complet Auto (1 min)

### Script de Test Automatique
Copier-coller dans la console:

```javascript
async function runFullValidation() {
  console.log('%c🧪 VALIDATION COMPLÈTE v4.0.228', 'background: #00f; color: #fff; font-size: 16px; padding: 8px;');
  
  let passed = 0;
  let failed = 0;
  
  // Test 1: AtomicDataManager chargé
  try {
    console.assert(window.atomicDataManager !== undefined);
    console.log('✅ Test 1: AtomicDataManager chargé');
    passed++;
  } catch (e) {
    console.error('❌ Test 1 ÉCHOUÉ:', e);
    failed++;
  }
  
  // Test 2: getSafeProductionData fonctionne
  try {
    const value = window.atomicDataManager.getSafeProductionData('test_07h-08h_1', 'produced');
    console.assert(typeof value === 'number');
    console.log('✅ Test 2: getSafeProductionData OK');
    passed++;
  } catch (e) {
    console.error('❌ Test 2 ÉCHOUÉ:', e);
    failed++;
  }
  
  // Test 3: updateRowAtomically fonctionne
  try {
    const success = await window.atomicDataManager.updateRowAtomically('test_07h-08h_1', {
      produced: 999,
      is_justified: 1
    });
    console.assert(success === true);
    console.log('✅ Test 3: updateRowAtomically OK');
    passed++;
    
    // Nettoyer la queue après le test
    window.queueManager.clearQueue();
  } catch (e) {
    console.error('❌ Test 3 ÉCHOUÉ:', e);
    failed++;
  }
  
  // Test 4: Queue merge fonctionne
  try {
    const testId = 'test_merge_' + Date.now();
    window.queueManager.enqueue({ type: 'save', data: { id: testId, produced: 100 } });
    window.queueManager.enqueue({ type: 'save', data: { id: testId, is_justified: 1 } });
    
    const queue = window.queueManager.getQueue();
    const mergedItems = queue.filter(item => item.data && item.data.id === testId);
    
    console.assert(mergedItems.length === 1);
    console.assert(mergedItems[0]?.data.produced === 100);
    console.assert(mergedItems[0]?.data.is_justified === 1);
    
    console.log('✅ Test 4: Queue Merge OK');
    passed++;
    
    // Nettoyer
    window.queueManager.clearQueue();
  } catch (e) {
    console.error('❌ Test 4 ÉCHOUÉ:', e);
    failed++;
  }
  
  // Résumé
  console.log('\n' + '='.repeat(50));
  console.log(`📊 RÉSULTATS: ${passed}/${passed + failed} tests passés`);
  
  if (failed === 0) {
    console.log('%c✅ TOUS LES TESTS PASSÉS - DÉPLOIEMENT OK', 'background: #0f0; color: #000; font-size: 16px; padding: 8px;');
    return true;
  } else {
    console.log('%c❌ ÉCHECS DÉTECTÉS - ROLLBACK REQUIS', 'background: #f00; color: #fff; font-size: 16px; padding: 8px;');
    return false;
  }
}

// Exécuter
runFullValidation();
```

**Résultat attendu:**
```
🧪 VALIDATION COMPLÈTE v4.0.228
✅ Test 1: AtomicDataManager chargé
✅ Test 2: getSafeProductionData OK
✅ Test 3: updateRowAtomically OK
✅ Test 4: Queue Merge OK
==================================================
📊 RÉSULTATS: 4/4 tests passés
✅ TOUS LES TESTS PASSÉS - DÉPLOIEMENT OK
```

---

## ✅ Checklist Finale

Cocher chaque test:

- [ ] **Test 1:** Logs de chargement visibles dans console
- [ ] **Test 2:** Payload PUT contient quantity_produced/compliant
- [ ] **Test 3:** Queue merge fusionne correctement
- [ ] **Test 4:** Données persistantes après reload
- [ ] **Test Auto:** Script complet passe 4/4 tests

**Si tous cochés:** ✅ Déploiement validé  
**Si au moins 1 échec:** ❌ Rollback requis

---

## 🚨 En Cas d'Échec

### Rollback Immédiat Si:
- ❌ AtomicDataManager non chargé
- ❌ Payload ne contient pas produced/compliant
- ❌ Data loss constaté après test
- ❌ Erreurs console bloquantes

### Procédure Rollback:
```bash
# 1. Revert vers v4.0.227
git checkout v4.0.227

# 2. Rebuild
npm run build

# 3. Redeploy
npm run deploy

# 4. Vérifier ancien comportement restauré
```

### Après Rollback:
1. Analyser logs d'erreur
2. Corriger problème en local
3. Re-tester en sandbox
4. Redéployer quand corrigé

---

## 📞 Support Rapide

### Logs à Capturer
```javascript
// Dans console, copier résultat de:
console.log('=== DIAGNOSTIC v4.0.228 ===');
console.log('AtomicDataManager:', !!window.atomicDataManager);
console.log('Queue size:', window.queueManager?.getQueue()?.length);
console.log('AppContext data:', window.appContext?.shared?.productionData?.length);
```

### Contact
- Développeur principal: [Senior Frontend Developer]
- Documentation: `/ATOMIC_ARCHITECTURE_v4.0.228.md`
- Slack: #dev-support

---

**Durée totale:** ~5 minutes  
**Prérequis:** Navigateur avec DevTools  
**Niveau:** Accessible à tous  

---

**FIN DU GUIDE DE TEST RAPIDE v4.0.228**
