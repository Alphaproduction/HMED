/**
 * 🚀 BOOTSTRAP v4.0.267
 * Initialisation du nouveau système unifié
 * 
 * ARCHITECTURE:
 * 1. Charge ProductionState (state container)
 * 2. Charge ProductionSync (sync manager)
 * 3. Charge modules unifiés
 * 4. Désactive anciens systèmes (QueueManager, AtomicDataManager, patches)
 * 
 * MODE DE MIGRATION:
 * - Phase 1: Les 2 systèmes coexistent (nouveau + ancien)
 * - Phase 2: Redirection ancien → nouveau
 * - Phase 3: Suppression ancien code
 * 
 * @version 4.0.267
 * @date 2025-11-20
 */

console.log('%c🚀 BOOTSTRAP v4.0.267 - ARCHITECTURE UNIFIÉE', 'background: #f0f; color: #fff; font-size: 20px; padding: 12px; font-weight: bold;');
console.log('🔧 [v4.0.267] Refonte architecturale - Élimination causes racines');

// ================================================================
// CONFIGURATION
// ================================================================

const BOOTSTRAP_CONFIG = {
  // Mode de migration
  enableNewSystem: true,     // Activer nouveau système
  enableOldSystem: true,      // Garder ancien système (transition)
  redirectOldToNew: true,     // Rediriger appels anciens vers nouveau
  
  // Logs
  verboseLogs: true,          // Logs détaillés
  
  // Performance
  autoStartSync: true,        // Démarrer sync automatiquement
  syncInterval: 10000         // 10 secondes
};

// ================================================================
// ÉTAPE 1: CHARGER NOUVEAU SYSTÈME
// ================================================================

async function initializeNewSystem() {
  console.log('📦 [Bootstrap v4.0.267] ÉTAPE 1: Chargement nouveau système...');
  
  // 1.1: Charger ProductionState
  try {
    if (!window.ProductionState) {
      await import('./production-state.js');
      console.log('✅ [Bootstrap] ProductionState chargé');
    } else {
      console.log('✅ [Bootstrap] ProductionState déjà disponible');
    }
  } catch (error) {
    console.error('❌ [Bootstrap] Erreur chargement ProductionState:', error);
    return false;
  }
  
  // 1.2: Charger ProductionSync
  try {
    if (!window.ProductionSync) {
      await import('./production-sync.js');
      console.log('✅ [Bootstrap] ProductionSync chargé');
    } else {
      console.log('✅ [Bootstrap] ProductionSync déjà disponible');
    }
  } catch (error) {
    console.error('❌ [Bootstrap] Erreur chargement ProductionSync:', error);
    return false;
  }
  
  // 1.3: 🔥 v9.6.84: Charger TransitionManager (gestion transitions de mode)
  try {
    if (!window.TransitionManager) {
      await import('./transition-manager.js');
      console.log('✅ [Bootstrap] TransitionManager chargé');
    } else {
      console.log('✅ [Bootstrap] TransitionManager déjà disponible');
    }
  } catch (error) {
    console.error('❌ [Bootstrap] Erreur chargement TransitionManager:', error);
    // Non bloquant - le système peut fonctionner sans
  }
  
  // 1.4: Vérifier état
  if (!window.ProductionState || !window.ProductionSync) {
    console.error('❌ [Bootstrap] Système incomplet');
    return false;
  }
  
  console.log('✅ [Bootstrap v4.0.267] ÉTAPE 1: Nouveau système chargé');
  return true;
}

// ================================================================
// ÉTAPE 2: MIGRER DONNÉES EXISTANTES
// ================================================================

function migrateExistingData() {
  console.log('🔄 [Bootstrap v4.0.267] ÉTAPE 2: Migration données...');
  
  // Chercher données depuis ancien système
  let existingData = null;
  
  // Source 1: AppContext.freshData (nouveau système v4.0.264)
  if (window.AppContext?.freshData && Array.isArray(window.AppContext.freshData)) {
    existingData = window.AppContext.freshData;
    console.log(`✅ [Bootstrap] ${existingData.length} lignes depuis AppContext.freshData`);
  }
  // Source 2: appContext.shared.productionData (ancien système)
  else if (window.appContext?.shared?.productionData && Array.isArray(window.appContext.shared.productionData)) {
    existingData = window.appContext.shared.productionData;
    console.log(`✅ [Bootstrap] ${existingData.length} lignes depuis appContext.shared`);
  }
  // Source 3: Charger depuis API
  else {
    console.log('⚠️ [Bootstrap] Aucune donnée existante, attente loadProductionData()');
    return false;
  }
  
  // Initialiser ProductionState avec données existantes
  if (existingData && existingData.length > 0) {
    window.ProductionState.initializeFromAPI(existingData, {
      currentDate: window.dashboard?.currentDate || new Date().toISOString().split('T')[0],
      theoreticalHourlyTarget: window.dashboard?.theoreticalHourlyTarget || 2400
    });
    
    console.log(`✅ [Bootstrap v4.0.267] ÉTAPE 2: ${existingData.length} lignes migrées`);
    return true;
  }
  
  return false;
}

// ================================================================
// ÉTAPE 3: REDIRIGER ANCIEN SYSTÈME VERS NOUVEAU
// ================================================================

function setupRedirections() {
  if (!BOOTSTRAP_CONFIG.redirectOldToNew) {
    console.log('⏭️ [Bootstrap] Redirections désactivées');
    return;
  }
  
  console.log('🔀 [Bootstrap v4.0.267] ÉTAPE 3: Redirections ancien → nouveau...');
  
  // ========================================
  // REDIRECTION 1: AppContext.freshData
  // ========================================
  
  // 🔧 FIX v4.0.267: NE PAS créer de redirection read-only
  // Problème: loadProductionData() a besoin d'écrire dans AppContext.freshData
  // Solution: Laisser AppContext.freshData writable, ProductionState est maintenant la source
  
  // Intercepter les lectures de AppContext.freshData
  if (!window.AppContext) {
    window.AppContext = {};
  }
  
  // ⚠️ DÉSACTIVÉ: Cette redirection empêche loadProductionData() d'écrire
  /*
  Object.defineProperty(window.AppContext, 'freshData', {
    get: function() {
      // Retourner données depuis ProductionState
      return window.ProductionState.getAllRows().map(row => ({
        id: row.id,
        hour: row.hour,
        team: row.team,
        team_number: row.team,
        quantityProduced: row.quantityProduced,
        quantityCompliant: row.quantityCompliant,
        downtime: row.downtime.calculated,
        impactTRS: row.downtime.impactTRS,
        justifications: row.downtime.justifications,
        hasJustification: row.downtime.justifications.length > 0,
        operatorComment: row.operatorComment
      }));
    },
    configurable: true
  });
  */
  
  console.log('✅ [Bootstrap] AppContext.freshData reste writable (ProductionState est la source)');
  
  // ========================================
  // REDIRECTION 2: QueueManager.enqueue()
  // ========================================
  
  if (window.queueManager && window.queueManager.enqueue) {
    const originalEnqueue = window.queueManager.enqueue.bind(window.queueManager);
    
    window.queueManager.enqueue = function(operation) {
      console.log('🔀 [Redirect] queueManager.enqueue() → ProductionSync.enqueueRow()');
      
      // Extraire rowId depuis operation.data
      const rowId = operation.data?.id;
      
      if (rowId && window.ProductionSync) {
        // Nouveau système
        window.ProductionSync.enqueueRow(rowId);
      } else {
        // Fallback ancien système
        console.warn('[Redirect] Fallback ancien queueManager.enqueue()');
        return originalEnqueue(operation);
      }
    };
    
    console.log('✅ [Bootstrap] queueManager.enqueue() → ProductionSync.enqueueRow()');
  }
  
  // ========================================
  // REDIRECTION 3: AtomicDataManager
  // ========================================
  
  if (window.AtomicDataManager) {
    console.log('✅ [Bootstrap] AtomicDataManager détecté (sera remplacé)');
  }
  
  console.log('✅ [Bootstrap v4.0.267] ÉTAPE 3: Redirections configurées');
}

// ================================================================
// ÉTAPE 4: DÉMARRER SYNC AUTOMATIQUE
// ================================================================

function startAutoSync() {
  if (!BOOTSTRAP_CONFIG.autoStartSync) {
    console.log('⏭️ [Bootstrap] Auto-sync désactivé');
    return;
  }
  
  console.log('⏱️ [Bootstrap v4.0.267] ÉTAPE 4: Démarrage sync automatique...');
  
  // Attendre que APP_STATE soit prêt
  const checkReady = () => {
    if (window.APP_STATE?.isReady) {
      window.ProductionSync.start();
      console.log('✅ [Bootstrap v4.0.267] ÉTAPE 4: Sync automatique démarré');
    } else {
      console.log('⏳ [Bootstrap] Attente APP_STATE.isReady...');
      setTimeout(checkReady, 500);
    }
  };
  
  checkReady();
}

// ================================================================
// ÉTAPE 5: SETUP ÉVÉNEMENTS
// ================================================================

function setupEventListeners() {
  console.log('👂 [Bootstrap v4.0.267] ÉTAPE 5: Configuration événements...');
  
  // Écouter changements ProductionState pour mettre à jour UI
  window.ProductionState.subscribe(({ action, payload }) => {
    if (BOOTSTRAP_CONFIG.verboseLogs) {
      console.log(`📢 [ProductionState Event] ${action}:`, payload);
    }
    
    // Déclencher événements dashboard
    if (action === 'MARK_SAVED') {
      // Émettre save-success pour compatibilité
      if (window.queueManager) {
        window.queueManager.emitEvent('save-success', { id: payload.rowId });
      }
      
      // Mettre à jour indicateurs UI
      if (window.dashboard) {
        window.dashboard.updatePriorityAlerts?.(window.AppContext.freshData);
      }
    }
  });
  
  // Écouter événements ProductionSync
  window.ProductionSync.on('save-success', async ({ rowId }) => {
    console.log(`✅ [ProductionSync] Sauvegardé: ${rowId}`);
    
    // 🔥 v9.3.17: Mettre à jour graphique depuis D1 (pas AppContext)
    if (window.productionChart && typeof window.productionChart.loadDataFromD1 === 'function') {
      await window.productionChart.loadDataFromD1();
    }
  });
  
  window.ProductionSync.on('sync-complete', ({ successCount, failCount }) => {
    console.log(`✅ [ProductionSync] Sync terminé: ${successCount} OK, ${failCount} échecs`);
    
    // Notification utilisateur
    if (successCount > 0 && window.showToast) {
      window.showToast(`✅ ${successCount} ligne(s) sauvegardée(s)`, 'success');
    }
  });
  
  console.log('✅ [Bootstrap v4.0.267] ÉTAPE 5: Événements configurés');
}

// ================================================================
// ORCHESTRATION PRINCIPALE
// ================================================================

async function bootstrap() {
  console.log('');
  console.log('═══════════════════════════════════════════════════════');
  console.log('🚀 BOOTSTRAP v4.0.267 - DÉMARRAGE');
  console.log('═══════════════════════════════════════════════════════');
  console.log('');
  
  try {
    // Étape 1: Charger nouveau système
    const systemLoaded = await initializeNewSystem();
    if (!systemLoaded) {
      throw new Error('Échec chargement nouveau système');
    }
    
    // Étape 2: Migrer données existantes
    const dataMigrated = migrateExistingData();
    if (!dataMigrated) {
      console.warn('⚠️ [Bootstrap] Migration données échouée, attente chargement API');
    }
    
    // Étape 3: Configurer redirections
    setupRedirections();
    
    // Étape 4: Démarrer sync automatique
    startAutoSync();
    
    // Étape 5: Setup événements
    setupEventListeners();
    
    console.log('');
    console.log('═══════════════════════════════════════════════════════');
    console.log('✅ BOOTSTRAP v4.0.267 - TERMINÉ AVEC SUCCÈS');
    console.log('═══════════════════════════════════════════════════════');
    console.log('');
    console.log('📊 État nouveau système:');
    console.log(`   - ProductionState: ${window.ProductionState.getAllRows().length} lignes`);
    console.log(`   - ProductionSync: ${window.ProductionSync.queue.length} en attente`);
    console.log(`   - Redirections: ${BOOTSTRAP_CONFIG.redirectOldToNew ? 'ACTIVÉES' : 'DÉSACTIVÉES'}`);
    console.log('');
    
    // Marquer bootstrap comme terminé
    window.BOOTSTRAP_V267_READY = true;
    
    // Émettre événement global
    window.dispatchEvent(new CustomEvent('bootstrap-v267-ready', {
      detail: {
        timestamp: Date.now(),
        config: BOOTSTRAP_CONFIG
      }
    }));
    
  } catch (error) {
    console.error('');
    console.error('═══════════════════════════════════════════════════════');
    console.error('❌ BOOTSTRAP v4.0.267 - ÉCHEC');
    console.error('═══════════════════════════════════════════════════════');
    console.error('Erreur:', error);
    console.error('');
  }
}

// ================================================================
// AUTO-DÉMARRAGE
// ================================================================

// Attendre que DOM soit chargé
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', bootstrap);
} else {
  // DOM déjà chargé, démarrer immédiatement
  bootstrap();
}

// Export pour modules ES6
export { bootstrap, BOOTSTRAP_CONFIG };
