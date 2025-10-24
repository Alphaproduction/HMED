/**
 * 🔄 SYNCHRONISATION TEMPS RÉEL - MODULE ES6
 * 
 * STRATÉGIE:
 * - Appel périodique de window.dashboard.loadProductionData() toutes les 90 secondes
 * - Pas de fetch direct d'API
 * - Utilise la fonction existante du dashboard pour garantir la cohérence
 * 
 * OBJECTIF: Rafraîchir automatiquement les données sans conflits de saisie
 */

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
        console.log('⏳ [SYNC] Dashboard pas encore prêt, attente...');
      }
      return;
    }

    // Vérifier qu'une date est sélectionnée
    const dateInput = document.getElementById('productionDate');
    if (!dateInput || !dateInput.value) {
      if (CONFIG.DEBUG) {
        console.log('⏸️ [SYNC] Aucune date sélectionnée, skip sync');
      }
      return;
    }

    if (CONFIG.DEBUG) {
      console.log(`🔄 [SYNC] Synchronisation pour ${dateInput.value}...`);
    }

    // Appeler la fonction globale du dashboard
    await window.dashboard.loadProductionData();

    lastSyncTimestamp = Date.now();
    
    if (CONFIG.DEBUG) {
      console.log('✅ [SYNC] Synchronisation réussie');
    }

  } catch (error) {
    console.error('❌ [SYNC] Erreur synchronisation:', error);
  }
}

// ========================================
// FONCTION: DÉMARRAGE AUTO-SYNC
// ========================================
function startAutoSync() {
  console.log('🚀 [SYNC] Démarrage synchronisation automatique (90s)');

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
    console.log('⏹️ [SYNC] Synchronisation automatique arrêtée');
  }
}

// ========================================
// FONCTION: OBTENIR STATUT
// ========================================
function getLastSyncTime() {
  return lastSyncTimestamp ? new Date(lastSyncTimestamp).toLocaleTimeString() : 'Jamais';
}

// ========================================
// FONCTION: INITIALISATION
// ========================================
export function initRealtimeSync() {
  console.log('🔄 [SYNC] Initialisation système de synchronisation');

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
      startAutoSync();
    });
  } else {
    startAutoSync();
  }

  // Exposer les fonctions globalement pour debug et compatibilité
  window.syncV2 = {
    start: startAutoSync,
    stop: stopAutoSync,
    syncNow: performSync,
    getLastSync: getLastSyncTime
  };

  console.log('✅ [SYNC] Système initialisé - window.syncV2 disponible');
}

// ========================================
// EXPORTS
// ========================================
export const realtimeSyncAPI = {
  init: initRealtimeSync,
  start: startAutoSync,
  stop: stopAutoSync,
  syncNow: performSync,
  getLastSync: getLastSyncTime,
  config: CONFIG
};
