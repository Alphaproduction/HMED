/**
 * 🔄 SYNCHRONISATION TEMPS RÉEL V2 - SYSTÈME SIMPLIFIÉ
 * 
 * STRATÉGIE:
 * - Appel périodique de window.dashboard.loadProductionData() toutes les 90 secondes
 * - Pas de fetch direct d'API
 * - Utilise la fonction existante du dashboard pour garantir la cohérence
 * 
 * OBJECTIF: Rafraîchir automatiquement les données sans conflits de saisie
 */

(function() {
  'use strict';

  logger.info('🔄 [SYNC-V2] Initialisation synchronisation automatique simplifiée...');

  // ========================================
  // CONFIGURATION
  // ========================================
  const CONFIG = {
    SYNC_INTERVAL: 90000,  // Synchronisation toutes les 90 secondes
    DEBUG: false           // Logs réduits en production
  };

  let syncTimer = null;
  let lastSyncTimestamp = null;

  // ========================================
  // FONCTION PRINCIPALE: SYNCHRONISATION
  // ========================================
  async function performSync() {
    try {
      // Vérifier que le dashboard est prêt
      if (!window.dashboard || typeof window.dashboard.loadProductionData !== 'function') {
        if (CONFIG.DEBUG) {
          logger.debug('⏳ [SYNC-V2] Dashboard pas encore prêt, attente...');
        }
        return;
      }

      // Vérifier qu'une date est sélectionnée
      const dateInput = document.getElementById('productionDate');
      if (!dateInput || !dateInput.value) {
        if (CONFIG.DEBUG) {
          logger.debug('⏸️ [SYNC-V2] Aucune date sélectionnée, skip sync');
        }
        return;
      }

      if (CONFIG.DEBUG) {
        logger.info(`🔄 [SYNC-V2] Synchronisation pour ${dateInput.value}...`);
      }

      // Appeler la fonction globale du dashboard
      await window.dashboard.loadProductionData();

      lastSyncTimestamp = Date.now();
      
      if (CONFIG.DEBUG) {
        logger.info('✅ [SYNC-V2] Synchronisation réussie');
      }

    } catch (error) {
      logger.error('❌ [SYNC-V2] Erreur synchronisation:', error);
    }
  }

  // ========================================
  // FONCTION: DÉMARRAGE AUTO-SYNC
  // ========================================
  function startAutoSync() {
    logger.info('🚀 [SYNC-V2] Démarrage synchronisation automatique (90s)');

    // Lancer la synchronisation toutes les 90 secondes
    syncTimer = setInterval(() => {
      performSync();
    }, CONFIG.SYNC_INTERVAL);

    // Première synchronisation après 5 secondes (laisser le dashboard charger)
    setTimeout(() => {
      performSync();
    }, 5000);
  }

  // ========================================
  // FONCTION: ARRÊT AUTO-SYNC
  // ========================================
  function stopAutoSync() {
    if (syncTimer) {
      clearInterval(syncTimer);
      syncTimer = null;
      logger.debug('⏹️ [SYNC-V2] Synchronisation automatique arrêtée');
    }
  }

  // ========================================
  // FONCTION: INITIALISATION
  // ========================================
  function init() {
    logger.info('🔄 [SYNC-V2] Initialisation système de synchronisation');

    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', () => {
        startAutoSync();
      });
    } else {
      startAutoSync();
    }

    // Exposer les fonctions globalement pour debug
    window.syncV2 = {
      start: startAutoSync,
      stop: stopAutoSync,
      syncNow: performSync,
      getLastSync: () => lastSyncTimestamp ? new Date(lastSyncTimestamp).toLocaleTimeString() : 'Jamais'
    };

    logger.info('✅ [SYNC-V2] Système initialisé - window.syncV2 disponible');
  }

  // Démarrer
  init();

})();
