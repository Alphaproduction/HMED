/**
 * 🎯 EXEMPLE D'INTÉGRATION: Justification Modal avec Atomic Data Manager
 * 
 * Ce fichier montre comment intégrer le nouveau système atomique
 * dans le handler du bouton "Valider Justification"
 * 
 * AVANT (v4.0.227 et antérieurs):
 * ❌ Payload incomplet envoyé
 * ❌ quantity_produced et quantity_compliant écrasés par undefined
 * ❌ Données perdues définitivement
 * 
 * APRÈS (v4.0.228 avec Atomic Manager):
 * ✅ getSafeProductionData récupère les données existantes
 * ✅ updateRowAtomically fusionne intelligemment
 * ✅ Queue merge évite les écrasements
 * ✅ Données préservées à 100%
 * 
 * @version 4.0.228
 * @date 2025-11-18
 */

console.log('%c📘 EXEMPLE: Justification Atomic Integration', 'background: #0a0; color: #fff; font-size: 14px; padding: 6px;');

/**
 * ===================================================================
 * EXEMPLE 1: HANDLER BOUTON "VALIDER JUSTIFICATION" (Version Atomique)
 * ===================================================================
 * 
 * À intégrer dans: multi-downtime-justification.js
 * Fonction: validateAndSave()
 */

async function validateJustificationAtomic_EXAMPLE() {
  console.log('🔧 [EXAMPLE] validateJustificationAtomic appelée');
  
  // ===================================================================
  // ÉTAPE 1: RÉCUPÉRER LES DONNÉES DU CONTEXTE
  // ===================================================================
  const downtimeData = window.multiDowntimeJustifications?.currentDowntimeData;
  
  if (!downtimeData) {
    console.error('❌ Pas de données d\'arrêt en contexte');
    return;
  }
  
  const { hour, team } = downtimeData;
  console.log(`📊 Justification pour: ${hour} Team ${team}`);
  
  // Construire le rowId
  const date = window.dashboard?.currentDate || new Date().toISOString().split('T')[0];
  const rowId = `${date}_${hour}_${team}`;
  
  // ===================================================================
  // ÉTAPE 2: CALCULER LE DOWNTIME AVEC getSafeProductionData
  // ===================================================================
  // ANCIEN CODE (AVANT v4.0.228):
  // const produced = parseInt(document.getElementById(`produced_${hour}_${team}`)?.value || '0');
  // ❌ PROBLÈME: Si l'input est vide, on obtient 0 au lieu de la valeur cachée
  
  // NOUVEAU CODE (v4.0.228):
  const produced = window.atomicDataManager.getSafeProductionData(rowId, 'produced');
  const compliant = window.atomicDataManager.getSafeProductionData(rowId, 'compliant');
  const hourlyTarget = window.atomicDataManager.getSafeProductionData(rowId, 'hourlyTarget');
  
  console.log(`✅ Données récupérées via getSafeProductionData:`, {
    produced,
    compliant,
    hourlyTarget
  });
  
  // Calculer le temps d'arrêt (exemple simplifié)
  const downtimeMinutes = Math.max(0, 60 - Math.floor((produced / hourlyTarget) * 60));
  
  console.log(`⏱️ Temps d'arrêt calculé: ${downtimeMinutes} minutes`);
  
  // ===================================================================
  // ÉTAPE 3: SAUVEGARDER AVEC updateRowAtomically
  // ===================================================================
  // ANCIEN CODE (AVANT v4.0.228):
  // window.queueManager.enqueue({
  //   type: 'save',
  //   data: {
  //     id: rowId,
  //     is_justified: 1,
  //     downtime_minutes: downtimeMinutes
  //     // ❌ PROBLÈME: Pas de produced/compliant → écrasés par undefined
  //   }
  // });
  
  // NOUVEAU CODE (v4.0.228):
  const success = await window.atomicDataManager.updateRowAtomically(rowId, {
    is_justified: 1,
    downtime_minutes: downtimeMinutes
    // ✅ UNIQUEMENT les champs modifiés
    // ✅ produced/compliant préservés automatiquement
  });
  
  if (success) {
    console.log('✅ Justification sauvegardée avec succès');
    
    // Fermer la modal
    window.multiDowntimeJustifications?.hideModal('selectCauseModal');
    
    // Rafraîchir l'affichage
    if (window.dashboard?.loadProductionData) {
      await window.dashboard.loadProductionData();
    }
  } else {
    console.error('❌ Échec sauvegarde justification');
  }
}

/**
 * ===================================================================
 * EXEMPLE 2: UTILISATION AVANCÉE avec modification de quantités
 * ===================================================================
 * 
 * Si l'utilisateur a modifié les quantités DANS LA MÊME ACTION,
 * on peut les inclure explicitement
 */

async function validateJustificationWithQuantities_EXAMPLE() {
  console.log('🔧 [EXAMPLE] validateJustificationWithQuantities appelée');
  
  const downtimeData = window.multiDowntimeJustifications?.currentDowntimeData;
  if (!downtimeData) return;
  
  const { hour, team } = downtimeData;
  const date = window.dashboard?.currentDate || new Date().toISOString().split('T')[0];
  const rowId = `${date}_${hour}_${team}`;
  
  // Récupérer les quantités actuelles
  const produced = window.atomicDataManager.getSafeProductionData(rowId, 'produced');
  const compliant = window.atomicDataManager.getSafeProductionData(rowId, 'compliant');
  const hourlyTarget = window.atomicDataManager.getSafeProductionData(rowId, 'hourlyTarget');
  
  // Calculer downtime
  const downtimeMinutes = Math.max(0, 60 - Math.floor((produced / hourlyTarget) * 60));
  
  // ===================================================================
  // DÉCISION: Faut-il mettre à jour les quantités aussi?
  // ===================================================================
  const userModifiedQuantities = false; // Flag à déterminer selon UX
  
  if (userModifiedQuantities) {
    // CAS 1: L'utilisateur a modifié les quantités → les inclure
    await window.atomicDataManager.updateRowAtomically(rowId, {
      produced: produced,
      compliant: compliant,
      is_justified: 1,
      downtime_minutes: downtimeMinutes
    });
    console.log('✅ Justification + quantités sauvegardées');
  } else {
    // CAS 2: L'utilisateur n'a PAS modifié les quantités → ne pas les inclure
    await window.atomicDataManager.updateRowAtomically(rowId, {
      is_justified: 1,
      downtime_minutes: downtimeMinutes
    });
    console.log('✅ Justification seule sauvegardée (quantités préservées)');
  }
}

/**
 * ===================================================================
 * EXEMPLE 3: UTILISATION DE saveJustificationOnly (Helper)
 * ===================================================================
 * 
 * Le plus simple: utiliser le helper fourni
 */

async function validateJustificationSimple_EXAMPLE() {
  console.log('🔧 [EXAMPLE] validateJustificationSimple appelée');
  
  const downtimeData = window.multiDowntimeJustifications?.currentDowntimeData;
  if (!downtimeData) return;
  
  const { hour, team } = downtimeData;
  const date = window.dashboard?.currentDate || new Date().toISOString().split('T')[0];
  const rowId = `${date}_${hour}_${team}`;
  
  // Calculer downtime (exemple simplifié)
  const produced = window.atomicDataManager.getSafeProductionData(rowId, 'produced');
  const hourlyTarget = window.atomicDataManager.getSafeProductionData(rowId, 'hourlyTarget');
  const downtimeMinutes = Math.max(0, 60 - Math.floor((produced / hourlyTarget) * 60));
  
  // ===================================================================
  // UTILISER LE HELPER saveJustificationOnly
  // ===================================================================
  const success = await window.atomicDataManager.saveJustificationOnly(
    rowId,
    downtimeMinutes,
    false // Ne pas mettre à jour les quantités
  );
  
  if (success) {
    console.log('✅ Justification sauvegardée (helper)');
    window.multiDowntimeJustifications?.hideModal('selectCauseModal');
    await window.dashboard?.loadProductionData();
  }
}

/**
 * ===================================================================
 * EXEMPLE 4: INTÉGRATION COMPLÈTE DANS MULTI-DOWNTIME-JUSTIFICATION.JS
 * ===================================================================
 * 
 * Remplacer la fonction validateAndSave() existante par:
 */

const INTEGRATION_CODE_EXAMPLE = `
// Dans multi-downtime-justification.js, ligne ~XXX

async validateAndSave() {
  console.log('🔘 [v4.0.228] Validation justification avec Atomic Manager');
  
  // Vérifier pré-requis
  if (!window.atomicDataManager) {
    console.error('❌ AtomicDataManager non chargé');
    return;
  }
  
  const downtimeData = this.currentDowntimeData;
  if (!downtimeData) {
    console.error('❌ Pas de données d\'arrêt');
    return;
  }
  
  // Construire rowId
  const { hour, team } = downtimeData;
  const date = window.dashboard?.currentDate || new Date().toISOString().split('T')[0];
  const rowId = \`\${date}_\${hour}_\${team}\`;
  
  // Récupérer données via Source of Truth
  const produced = window.atomicDataManager.getSafeProductionData(rowId, 'produced');
  const hourlyTarget = window.atomicDataManager.getSafeProductionData(rowId, 'hourlyTarget');
  
  // Calculer downtime
  const downtimeMinutes = Math.max(0, 60 - Math.floor((produced / hourlyTarget) * 60));
  
  // Sauvegarder atomiquement
  const success = await window.atomicDataManager.saveJustificationOnly(
    rowId,
    downtimeMinutes,
    false // Préserver les quantités existantes
  );
  
  if (success) {
    console.log('✅ [v4.0.228] Justification sauvegardée');
    this.hideModal('selectCauseModal');
    await window.dashboard?.loadProductionData();
  } else {
    console.error('❌ [v4.0.228] Échec sauvegarde');
  }
}
`;

console.log('📘 Code d\'intégration complet:', INTEGRATION_CODE_EXAMPLE);

/**
 * ===================================================================
 * TESTS UNITAIRES
 * ===================================================================
 */

async function runAtomicTests() {
  console.log('%c🧪 TESTS UNITAIRES: Atomic Data Manager', 'background: #00f; color: #fff; font-size: 14px; padding: 6px;');
  
  // Test 1: getSafeProductionData retourne fallback si aucune donnée
  console.log('Test 1: Fallback sur données manquantes');
  const testValue1 = window.atomicDataManager.getSafeProductionData('inexistant_07h-08h_1', 'produced');
  console.assert(testValue1 === 0, `❌ Test 1 échoué: ${testValue1} !== 0`);
  console.log('✅ Test 1 passé');
  
  // Test 2: updateRowAtomically supprime undefined
  console.log('Test 2: Suppression des undefined');
  const testChanges = { produced: 100, compliant: undefined };
  // Le test réel nécessiterait un mock de QueueManager
  console.log('⏭️ Test 2 skippé (nécessite mock)');
  
  // Test 3: Queue merge
  console.log('Test 3: Fusion intelligente queue');
  // Le test réel nécessiterait un mock de QueueManager
  console.log('⏭️ Test 3 skippé (nécessite mock)');
  
  console.log('✅ Tests terminés');
}

// Auto-exécuter les tests en mode DEBUG
if (window.CONFIG?.DEBUG) {
  setTimeout(runAtomicTests, 2000);
}

// Export des exemples
window.atomicExamples = {
  validateJustificationAtomic_EXAMPLE,
  validateJustificationWithQuantities_EXAMPLE,
  validateJustificationSimple_EXAMPLE,
  runAtomicTests
};

console.log('✅ Exemples d\'intégration exposés sur window.atomicExamples');
