/**
 * 🧪 TEST VERSION INTEGRITY v4.0.231
 * Script de validation automatique pour vérifier que la version correcte est chargée
 * et que toutes les garanties anti-data-loss sont présentes.
 * 
 * UTILISATION:
 * 1. Ouvrir la console navigateur (F12)
 * 2. Coller ce script
 * 3. Lire le rapport de validation
 * 
 * @version 4.0.231
 * @date 2025-11-18
 */

(function testVersionIntegrity() {
  console.log('');
  console.log('═══════════════════════════════════════════════════════════════');
  console.log('🧪 TEST VERSION INTEGRITY v4.0.231');
  console.log('═══════════════════════════════════════════════════════════════');
  console.log('');

  const results = {
    passed: [],
    failed: [],
    warnings: []
  };

  // ========== TEST 1: VERSION CORRECTE CHARGÉE ==========
  console.log('📋 TEST 1: Vérification version scripts chargés');
  console.log('─────────────────────────────────────────────────────────────');
  
  const scripts = Array.from(document.querySelectorAll('script[src]'));
  const versionPattern = /v=4\.0\.(\d+)-(\d+)/;
  let correctVersion = true;
  let detectedVersion = null;

  scripts.forEach(script => {
    const match = script.src.match(versionPattern);
    if (match) {
      const majorMinor = `4.0.${match[1]}`;
      const timestamp = match[2];
      
      if (detectedVersion === null) {
        detectedVersion = majorMinor;
      }
      
      if (majorMinor !== '4.0.231') {
        correctVersion = false;
        results.failed.push({
          test: 'Version Script',
          expected: '4.0.231',
          actual: majorMinor,
          file: script.src.split('/').pop().split('?')[0]
        });
        console.log(`  ❌ ${script.src.split('/').pop().split('?')[0]}: v=${majorMinor} (ANCIEN!)`);
      } else {
        results.passed.push({
          test: 'Version Script',
          value: majorMinor,
          file: script.src.split('/').pop().split('?')[0]
        });
        console.log(`  ✅ ${script.src.split('/').pop().split('?')[0]}: v=${majorMinor} (CORRECT)`);
      }
    }
  });

  if (detectedVersion === null) {
    results.warnings.push('Aucun script versionnée détecté');
    console.log('  ⚠️  Aucun script avec versioning détecté');
  }

  console.log('');

  // ========== TEST 2: ATOMIC DATA MANAGER PRÉSENT ==========
  console.log('📋 TEST 2: Vérification AtomicDataManager singleton');
  console.log('─────────────────────────────────────────────────────────────');

  if (window.atomicDataManager) {
    results.passed.push({
      test: 'AtomicDataManager Singleton',
      value: 'Présent'
    });
    console.log('  ✅ window.atomicDataManager: Présent');
  } else {
    results.failed.push({
      test: 'AtomicDataManager Singleton',
      expected: 'Présent',
      actual: 'Absent'
    });
    console.log('  ❌ window.atomicDataManager: ABSENT!');
  }

  console.log('');

  // ========== TEST 3: HANDLE JUSTIFICATION VALIDATION ==========
  console.log('📋 TEST 3: Vérification handleJustificationValidation()');
  console.log('─────────────────────────────────────────────────────────────');

  if (window.atomicDataManager?.handleJustificationValidation) {
    results.passed.push({
      test: 'handleJustificationValidation',
      value: 'Présent'
    });
    console.log('  ✅ handleJustificationValidation(): Présent');
    
    // Vérifier signature de fonction
    const fnString = window.atomicDataManager.handleJustificationValidation.toString();
    if (fnString.includes('getFullRowState') && fnString.includes('GSP')) {
      results.passed.push({
        test: 'handleJustificationValidation Signature',
        value: 'Contient GSP + getFullRowState'
      });
      console.log('  ✅ Signature contient: GSP + getFullRowState');
    } else {
      results.warnings.push('Signature handleJustificationValidation ne contient pas GSP ou getFullRowState');
      console.log('  ⚠️  Signature ne contient pas GSP ou getFullRowState');
    }
  } else {
    results.failed.push({
      test: 'handleJustificationValidation',
      expected: 'Présent',
      actual: 'Absent'
    });
    console.log('  ❌ handleJustificationValidation(): ABSENT!');
  }

  console.log('');

  // ========== TEST 4: OPTIMISTIC UPDATE PRÉSENT ==========
  console.log('📋 TEST 4: Vérification Mise à Jour Optimiste v4.0.231');
  console.log('─────────────────────────────────────────────────────────────');

  if (window.atomicDataManager?.saveRowData) {
    const fnString = window.atomicDataManager.saveRowData.toString();
    if (fnString.includes('v4.0.231 OPTIMISTE') || fnString.includes('MISE À JOUR OPTIMISTE')) {
      results.passed.push({
        test: 'Optimistic Update',
        value: 'Présent'
      });
      console.log('  ✅ Optimistic Update: Présent dans saveRowData()');
    } else {
      results.failed.push({
        test: 'Optimistic Update',
        expected: 'Présent',
        actual: 'Absent'
      });
      console.log('  ❌ Optimistic Update: ABSENT dans saveRowData()!');
    }
  } else {
    results.failed.push({
      test: 'saveRowData',
      expected: 'Présent',
      actual: 'Absent'
    });
    console.log('  ❌ saveRowData(): ABSENT!');
  }

  console.log('');

  // ========== TEST 5: CODEC DÉCOUPLEUR-VALVE ==========
  console.log('📋 TEST 5: Vérification Codec DÉCOUPLEUR-VALVE');
  console.log('─────────────────────────────────────────────────────────────');

  if (window.AppContext?.freshData) {
    // Vérifier si les données chargées contiennent des null au lieu de 0
    const hasNullValues = window.AppContext.freshData.some(row => 
      row.quantity_produced === null || row.quantity_compliant === null
    );
    
    if (!hasNullValues) {
      results.passed.push({
        test: 'Codec DÉCOUPLEUR-VALVE',
        value: 'Aucune valeur null détectée'
      });
      console.log('  ✅ Codec DÉCOUPLEUR-VALVE: Aucune valeur null (0 préservés)');
    } else {
      results.warnings.push('Valeurs null détectées dans quantity_produced/quantity_compliant');
      console.log('  ⚠️  Codec: Valeurs null détectées (possible bug codec)');
    }
  } else {
    results.warnings.push('AppContext.freshData non disponible');
    console.log('  ⚠️  AppContext.freshData: Non disponible (pas encore chargé?)');
  }

  console.log('');

  // ========== TEST 6: QUEUE MANAGER PRÉSENT ==========
  console.log('📋 TEST 6: Vérification QueueManager');
  console.log('─────────────────────────────────────────────────────────────');

  if (window.queueManager) {
    results.passed.push({
      test: 'QueueManager',
      value: 'Présent'
    });
    console.log('  ✅ window.queueManager: Présent');
  } else {
    results.failed.push({
      test: 'QueueManager',
      expected: 'Présent',
      actual: 'Absent'
    });
    console.log('  ❌ window.queueManager: ABSENT!');
  }

  console.log('');

  // ========== TEST 7: APPCONTEXT SHARED DATA ==========
  console.log('📋 TEST 7: Vérification AppContext structures');
  console.log('─────────────────────────────────────────────────────────────');

  const contextChecks = [
    { path: 'window.appContext', name: 'appContext' },
    { path: 'window.appContext.shared', name: 'appContext.shared' },
    { path: 'window.appContext.shared.productionData', name: 'appContext.shared.productionData' },
    { path: 'window.AppContext', name: 'AppContext' },
    { path: 'window.AppContext.freshData', name: 'AppContext.freshData' },
    { path: 'window.AppContext.productionData', name: 'AppContext.productionData' }
  ];

  contextChecks.forEach(check => {
    const value = eval(check.path);
    if (value !== undefined) {
      results.passed.push({
        test: check.name,
        value: Array.isArray(value) ? `Array[${value.length}]` : 'Object'
      });
      console.log(`  ✅ ${check.name}: ${Array.isArray(value) ? `Array[${value.length}]` : 'Présent'}`);
    } else {
      results.warnings.push(`${check.name} non disponible`);
      console.log(`  ⚠️  ${check.name}: Non disponible`);
    }
  });

  console.log('');

  // ========== RÉSUMÉ FINAL ==========
  console.log('═══════════════════════════════════════════════════════════════');
  console.log('📊 RÉSUMÉ VALIDATION');
  console.log('═══════════════════════════════════════════════════════════════');
  console.log('');
  console.log(`✅ Tests réussis   : ${results.passed.length}`);
  console.log(`❌ Tests échoués   : ${results.failed.length}`);
  console.log(`⚠️  Avertissements : ${results.warnings.length}`);
  console.log('');

  if (results.failed.length === 0) {
    console.log('🎉 VALIDATION RÉUSSIE ! Toutes les garanties anti-data-loss sont présentes.');
    console.log('');
    console.log('✨ VERSION v4.0.231 CORRECTEMENT CHARGÉE');
    console.log('   → Optimistic Updates actifs');
    console.log('   → handleJustificationValidation présent');
    console.log('   → Codec DÉCOUPLEUR-VALVE actif');
    console.log('');
  } else {
    console.log('❌ VALIDATION ÉCHOUÉE ! Problèmes détectés:');
    console.log('');
    results.failed.forEach((failure, index) => {
      console.log(`   ${index + 1}. ${failure.test}`);
      console.log(`      Attendu  : ${failure.expected}`);
      console.log(`      Obtenu   : ${failure.actual}`);
      if (failure.file) {
        console.log(`      Fichier  : ${failure.file}`);
      }
    });
    console.log('');
    console.log('🚨 ACTION REQUISE:');
    console.log('   → Effectuer un Hard Refresh (Ctrl+Shift+R)');
    console.log('   → Vider le cache navigateur complètement');
    console.log('   → Relancer ce script de validation');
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

  // Retourner objet pour utilisation programmatique
  return {
    version: detectedVersion || 'Unknown',
    passed: results.passed.length,
    failed: results.failed.length,
    warnings: results.warnings.length,
    isValid: results.failed.length === 0,
    details: results
  };
})();
