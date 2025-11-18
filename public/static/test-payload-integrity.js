/**
 * 🧪 TEST PAYLOAD INTEGRITY v4.0.231
 * Script de test end-to-end pour valider que le payload envoyé à D1
 * contient TOUS les champs critiques (quantity_produced, quantity_compliant, etc.)
 * 
 * UTILISATION:
 * 1. Ouvrir la console navigateur (F12)
 * 2. Identifier une ligne de production (ex: ID=21, 15h-16h, Team 2)
 * 3. Exécuter: testPayloadIntegrity(21, { downtime_minutes: 15, is_justified: 1 }, 2400)
 * 4. Vérifier que le payload contient quantity_produced et quantity_compliant
 * 
 * @version 4.0.231
 * @date 2025-11-18
 */

window.testPayloadIntegrity = async function(rowId, justificationDetails, cadenceHoraire) {
  console.log('');
  console.log('═══════════════════════════════════════════════════════════════');
  console.log('🧪 TEST PAYLOAD INTEGRITY v4.0.231');
  console.log('═══════════════════════════════════════════════════════════════');
  console.log('');
  console.log(`📋 Paramètres du test:`);
  console.log(`   Row ID            : ${rowId}`);
  console.log(`   Justification     : ${JSON.stringify(justificationDetails, null, 2)}`);
  console.log(`   Cadence Horaire   : ${cadenceHoraire}`);
  console.log('');

  const results = {
    passed: [],
    failed: [],
    warnings: []
  };

  // ========== ÉTAPE 1: VÉRIFICATIONS PRÉALABLES ==========
  console.log('📋 ÉTAPE 1: Vérifications préalables');
  console.log('─────────────────────────────────────────────────────────────');

  // Vérifier AtomicDataManager
  if (!window.atomicDataManager) {
    results.failed.push({
      test: 'AtomicDataManager',
      expected: 'Présent',
      actual: 'Absent'
    });
    console.log('  ❌ window.atomicDataManager: ABSENT!');
    console.log('');
    console.log('🚨 ERREUR CRITIQUE: AtomicDataManager non chargé!');
    console.log('   → Effectuer un Hard Refresh (Ctrl+Shift+R)');
    return { isValid: false, details: results };
  }
  results.passed.push({ test: 'AtomicDataManager', value: 'Présent' });
  console.log('  ✅ window.atomicDataManager: Présent');

  // Vérifier handleJustificationValidation
  if (!window.atomicDataManager.handleJustificationValidation) {
    results.failed.push({
      test: 'handleJustificationValidation',
      expected: 'Présent',
      actual: 'Absent'
    });
    console.log('  ❌ handleJustificationValidation(): ABSENT!');
    console.log('');
    console.log('🚨 ERREUR CRITIQUE: handleJustificationValidation non trouvé!');
    console.log('   → Version v4.0.228 ou antérieure chargée');
    console.log('   → Effectuer un Hard Refresh (Ctrl+Shift+R)');
    return { isValid: false, details: results };
  }
  results.passed.push({ test: 'handleJustificationValidation', value: 'Présent' });
  console.log('  ✅ handleJustificationValidation(): Présent');

  // Vérifier AppContext
  if (!window.AppContext?.freshData) {
    results.warnings.push('AppContext.freshData non disponible');
    console.log('  ⚠️  AppContext.freshData: Non disponible');
  } else {
    results.passed.push({ test: 'AppContext.freshData', value: `Array[${window.AppContext.freshData.length}]` });
    console.log(`  ✅ AppContext.freshData: Array[${window.AppContext.freshData.length}]`);
  }

  console.log('');

  // ========== ÉTAPE 2: LECTURE ÉTAT INITIAL ==========
  console.log('📋 ÉTAPE 2: Lecture état initial de la ligne');
  console.log('─────────────────────────────────────────────────────────────');

  const initialRow = window.AppContext?.freshData?.find(r => r.id == rowId);
  if (initialRow) {
    console.log('  ✅ Ligne trouvée dans AppContext.freshData:');
    console.log(`     quantity_produced  : ${initialRow.quantity_produced ?? initialRow.quantityProduced ?? 'undefined'}`);
    console.log(`     quantity_compliant : ${initialRow.quantity_compliant ?? initialRow.quantityCompliant ?? 'undefined'}`);
    console.log(`     fabrication_order  : "${initialRow.fabrication_order ?? initialRow.fabricationOrder ?? ''}"`);
    console.log(`     batch_number       : "${initialRow.batch_number ?? initialRow.batchNumber ?? ''}"`);
    console.log(`     operator_comment   : "${initialRow.operator_comment ?? initialRow.operatorComment ?? ''}"`);
    results.passed.push({ test: 'État initial', value: 'Ligne trouvée' });
  } else {
    results.warnings.push(`Ligne ID=${rowId} non trouvée dans AppContext.freshData`);
    console.log(`  ⚠️  Ligne ID=${rowId} non trouvée dans AppContext.freshData`);
  }

  console.log('');

  // ========== ÉTAPE 3: INTERCEPTER PAYLOAD ==========
  console.log('📋 ÉTAPE 3: Interception du payload envoyé à QueueManager');
  console.log('─────────────────────────────────────────────────────────────');

  // Monkey-patch queueManager.enqueue pour intercepter le payload
  let capturedPayload = null;
  const originalEnqueue = window.queueManager.enqueue.bind(window.queueManager);
  
  window.queueManager.enqueue = function(rowId, payload, options) {
    console.log('  🎯 Payload intercepté AVANT envoi à D1:');
    console.log('     ', JSON.stringify(payload, null, 6));
    capturedPayload = { ...payload };
    
    // Restaurer la fonction originale
    window.queueManager.enqueue = originalEnqueue;
    
    // Appeler la fonction originale
    return originalEnqueue(rowId, payload, options);
  };

  console.log('  🔧 Monkey-patch installé sur queueManager.enqueue');
  console.log('');

  // ========== ÉTAPE 4: EXÉCUTION HANDLEJUSTIFICATIONVALIDATION ==========
  console.log('📋 ÉTAPE 4: Exécution handleJustificationValidation()');
  console.log('─────────────────────────────────────────────────────────────');

  try {
    const success = await window.atomicDataManager.handleJustificationValidation(
      rowId,
      justificationDetails,
      cadenceHoraire
    );

    if (success) {
      results.passed.push({ test: 'handleJustificationValidation Execution', value: 'Success' });
      console.log('  ✅ handleJustificationValidation: Exécution réussie');
    } else {
      results.failed.push({
        test: 'handleJustificationValidation Execution',
        expected: 'Success',
        actual: 'Failed'
      });
      console.log('  ❌ handleJustificationValidation: Exécution échouée');
    }
  } catch (error) {
    results.failed.push({
      test: 'handleJustificationValidation Execution',
      expected: 'Success',
      actual: `Error: ${error.message}`
    });
    console.log('  ❌ handleJustificationValidation: Exception levée');
    console.log('     ', error.message);
  }

  console.log('');

  // ========== ÉTAPE 5: VALIDATION PAYLOAD ==========
  console.log('📋 ÉTAPE 5: Validation du payload capturé');
  console.log('─────────────────────────────────────────────────────────────');

  if (!capturedPayload) {
    results.failed.push({
      test: 'Payload Capture',
      expected: 'Payload capturé',
      actual: 'Aucun payload intercepté'
    });
    console.log('  ❌ AUCUN PAYLOAD INTERCEPTÉ !');
    console.log('     → queueManager.enqueue() jamais appelé');
    console.log('');
    return { isValid: false, details: results };
  }

  // Vérifier champs critiques
  const criticalFields = [
    'id',
    'quantity_produced',
    'quantity_compliant',
    'fabrication_order',
    'batch_number',
    'operator_comment',
    'downtime_minutes',
    'is_justified',
    'production_date'
  ];

  console.log('  📊 Vérification champs critiques:');
  criticalFields.forEach(field => {
    const value = capturedPayload[field];
    const hasValue = value !== undefined && value !== null;
    
    if (hasValue) {
      results.passed.push({ test: `Payload.${field}`, value: JSON.stringify(value) });
      console.log(`     ✅ ${field.padEnd(20)}: ${JSON.stringify(value)}`);
    } else {
      results.failed.push({
        test: `Payload.${field}`,
        expected: 'Valeur définie',
        actual: value === undefined ? 'undefined' : 'null'
      });
      console.log(`     ❌ ${field.padEnd(20)}: ${value === undefined ? 'undefined' : 'null'} (MANQUANT!)`);
    }
  });

  console.log('');

  // ========== ÉTAPE 6: VÉRIFICATION ÉTAT POST-OPTIMISTE ==========
  console.log('📋 ÉTAPE 6: Vérification état après Mise à Jour Optimiste');
  console.log('─────────────────────────────────────────────────────────────');

  const postRow = window.AppContext?.freshData?.find(r => r.id == rowId);
  if (postRow) {
    console.log('  ✅ Ligne trouvée dans AppContext.freshData (post-optimiste):');
    console.log(`     quantity_produced  : ${postRow.quantity_produced ?? postRow.quantityProduced ?? 'undefined'}`);
    console.log(`     quantity_compliant : ${postRow.quantity_compliant ?? postRow.quantityCompliant ?? 'undefined'}`);
    
    // Comparer avec payload
    if (capturedPayload.quantity_produced !== undefined && 
        (postRow.quantity_produced == capturedPayload.quantity_produced || 
         postRow.quantityProduced == capturedPayload.quantity_produced)) {
      results.passed.push({ test: 'Optimistic Update quantity_produced', value: 'Synchronisé' });
      console.log('  ✅ quantity_produced: Synchronisé avec payload');
    } else {
      results.warnings.push('quantity_produced non synchronisé après optimistic update');
      console.log('  ⚠️  quantity_produced: NON synchronisé avec payload');
    }

    if (capturedPayload.quantity_compliant !== undefined && 
        (postRow.quantity_compliant == capturedPayload.quantity_compliant || 
         postRow.quantityCompliant == capturedPayload.quantity_compliant)) {
      results.passed.push({ test: 'Optimistic Update quantity_compliant', value: 'Synchronisé' });
      console.log('  ✅ quantity_compliant: Synchronisé avec payload');
    } else {
      results.warnings.push('quantity_compliant non synchronisé après optimistic update');
      console.log('  ⚠️  quantity_compliant: NON synchronisé avec payload');
    }
  } else {
    results.warnings.push('Ligne non trouvée après optimistic update');
    console.log('  ⚠️  Ligne non trouvée dans AppContext.freshData (post-optimiste)');
  }

  console.log('');

  // ========== RÉSUMÉ FINAL ==========
  console.log('═══════════════════════════════════════════════════════════════');
  console.log('📊 RÉSUMÉ VALIDATION PAYLOAD');
  console.log('═══════════════════════════════════════════════════════════════');
  console.log('');
  console.log(`✅ Tests réussis   : ${results.passed.length}`);
  console.log(`❌ Tests échoués   : ${results.failed.length}`);
  console.log(`⚠️  Avertissements : ${results.warnings.length}`);
  console.log('');

  if (results.failed.length === 0) {
    console.log('🎉 VALIDATION RÉUSSIE !');
    console.log('');
    console.log('✨ PAYLOAD COMPLET ENVOYÉ À D1:');
    console.log('   → Tous les champs critiques présents');
    console.log('   → quantity_produced et quantity_compliant inclus');
    console.log('   → Mise à jour optimiste synchronisée');
    console.log('');
    console.log('🔒 GARANTIE ANTI-DATA-LOSS ACTIVE');
  } else {
    console.log('❌ VALIDATION ÉCHOUÉE ! Problèmes détectés:');
    console.log('');
    results.failed.forEach((failure, index) => {
      console.log(`   ${index + 1}. ${failure.test}`);
      console.log(`      Attendu  : ${failure.expected}`);
      console.log(`      Obtenu   : ${failure.actual}`);
    });
    console.log('');
    console.log('🚨 ACTION REQUISE:');
    console.log('   → Vérifier que v4.0.231 est chargé (Hard Refresh)');
    console.log('   → Vérifier AppContext.freshData contient les données');
    console.log('   → Relancer ce script de test');
  }

  if (results.warnings.length > 0) {
    console.log('');
    console.log('⚠️  AVERTISSEMENTS:');
    results.warnings.forEach((warning, index) => {
      console.log(`   ${index + 1}. ${warning}`);
    });
  }

  console.log('');
  console.log('═══════════════════════════════════════════════════════════════');
  console.log('');

  return {
    isValid: results.failed.length === 0,
    passed: results.passed.length,
    failed: results.failed.length,
    warnings: results.warnings.length,
    capturedPayload,
    details: results
  };
};

// Afficher instructions
console.log('');
console.log('═══════════════════════════════════════════════════════════════');
console.log('🧪 TEST PAYLOAD INTEGRITY v4.0.231 - CHARGÉ');
console.log('═══════════════════════════════════════════════════════════════');
console.log('');
console.log('📋 UTILISATION:');
console.log('   testPayloadIntegrity(rowId, justificationDetails, cadenceHoraire)');
console.log('');
console.log('📝 EXEMPLE:');
console.log('   testPayloadIntegrity(21, { downtime_minutes: 15, is_justified: 1 }, 2400)');
console.log('');
console.log('💡 ASTUCE:');
console.log('   - rowId: Voir data-id sur la ligne du tableau');
console.log('   - cadenceHoraire: 2400 par défaut (40 pcs/min)');
console.log('');
console.log('═══════════════════════════════════════════════════════════════');
console.log('');
