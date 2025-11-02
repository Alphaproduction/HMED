/**
 * 🔄 SYNCHRONISATION TEMPS RÉEL - MODULE ES6
 * 
 * ⚠️ STATUT v2.3.8: DÉSACTIVÉ - Correction bug perte de données
 * 
 * PROBLÈME IDENTIFIÉ:
 * - Appel périodique de loadProductionData() toutes les 90s
 * - loadProductionData() efface le tableau (tbody.innerHTML = '')
 * - Recharge depuis DB → Perd les saisies utilisateur en cours
 * - Conflit avec QueueManager qui sauvegarde déjà toutes les 5s
 * 
 * SOLUTION ACTUELLE:
 * - Synchronisation automatique DÉSACTIVÉE (ligne 66-78)
 * - QueueManager s'occupe déjà de la sauvegarde
 * - Synchronisation manuelle disponible via window.syncV2.syncNow()
 * 
 * TODO FUTUR (si besoin):
 * - Implémenter synchronisation intelligente (compare DB vs DOM)
 * - Ne pas écraser les inputs avec valeurs en cours de modification
 * - Voir CHANGELOG_v1.4.6.md pour détails architecture recommandée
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
  // 🚨 AVERTISSEMENT v2.3.8: Cette fonction est dangereuse
  console.warn('⚠️ [SYNC] performSync() appelée manuellement - ATTENTION : Cette fonction efface les saisies en cours !');
  console.warn('   → Cette fonction appelle loadProductionData() qui fait tbody.innerHTML = \'\'');
  console.warn('   → Toutes les saisies non sauvegardées seront PERDUES');
  console.warn('   → Utilisation déconseillée - QueueManager s\'occupe déjà de la sync');
  
  // Demander confirmation si appelé manuellement
  if (!confirm('⚠️ ATTENTION: Cette synchronisation va recharger TOUTES les données depuis la base.\n\nToutes les modifications non sauvegardées seront PERDUES.\n\nContinuer ?')) {
    console.log('❌ [SYNC] Synchronisation annulée par l\'utilisateur');
    return;
  }
  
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
  // 🚨 DÉSACTIVÉ v2.3.8 - Correction bug perte de données
  // Ce script appelait loadProductionData() toutes les 90s, ce qui:
  // 1. Efface le tableau (tbody.innerHTML = '')
  // 2. Recharge depuis DB (valeurs = 0)
  // 3. Perd les saisies utilisateur en cours
  // 
  // SOLUTION: QueueManager (5s) s'occupe déjà de sauvegarder les données
  // La synchronisation automatique est redondante et cassée
  // 🔇 v2.9.17: Logs désactivés pour console propre
  if (window.CONFIG?.DEBUG) {
    console.log('⚠️ [SYNC] Synchronisation automatique DÉSACTIVÉE (correction bug perte de données)');
    console.log('   → QueueManager s\'occupe déjà de la sauvegarde (toutes les 5s)');
    console.log('   → Utilisez window.syncV2.syncNow() pour synchroniser manuellement si besoin');
  }

  // 🚫 COMMENTÉ - Ne pas réactiver sans implémenter synchronisation intelligente
  // syncTimer = setInterval(() => {
  //   performSync();
  // }, CONFIG.SYNC_INTERVAL);

  // 🚫 COMMENTÉ - Première sync désactivée aussi
  // setTimeout(() => {
  //   performSync();
  // }, 5000);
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
