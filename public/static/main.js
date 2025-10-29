/**
 * Main Application Entry Point (ES6 Modules)
 * Point d'entrée principal avec architecture modulaire
 * 
 * ⚠️ MIGRATION PROGRESSIVE:
 * Ce fichier coexiste avec app.js (legacy) pour une transition en douceur.
 * Les modules sont chargés en complément du code existant.
 */

import { applyKpiPatches, kpiAPI } from './modules/kpi-patches.js';
import { applyEmptyFieldsPatch, emptyFieldsAPI } from './modules/empty-fields-patch.js';
import { utils } from './modules/utils.js';
import { initRealtimeSync, realtimeSyncAPI } from './modules/realtime-sync.js';
import { initAutoCopy, autoCopyAPI } from './modules/auto-copy.js';
import { initProductionChart, productionChartAPI } from './modules/production-chart.js';
// ❌ SUPPRIMÉ: import { initMultiDowntime, multiDowntimeAPI } from './modules/multi-downtime.js';
// ✅ Le système multi-justification est chargé via multi-downtime-justification.js (standalone)
// ❌ SUPPRIMÉ v2.6.7: AI Solutions automatiques (ai-solutions-database.js)
// ✅ CONSERVÉ v2.6.7: Chat IA Cosmétique (pour cerveau IA) et Rapport AIC
import { initCosmeticChat, cosmeticChatAPI } from './modules/cosmetic-ai-chat.js';
import { initAICReport, aicReportAPI } from './modules/aic-report.js';

logger.info('🚀 [Main Module v1.4.44] Initialisation de l\'application modulaire...');
logger.info('✅ [v1.4.44] multi-downtime.js MODULE SUPPRIMÉ - Utilise standalone uniquement');

// ==================================================================
// PHASE 1: Attendre que le code legacy soit chargé
// ==================================================================
function waitForLegacyApp() {
  return new Promise((resolve) => {
    const checkInterval = setInterval(() => {
      if (window.dashboard && window.ProductionDashboard) {
        clearInterval(checkInterval);
        resolve();
      }
    }, 100); // Check toutes les 100ms
    
    // Timeout de sécurité
    setTimeout(() => {
      clearInterval(checkInterval);
      if (!window.dashboard) {
        logger.warn('⚠️ [Main Module] Dashboard legacy non trouvé, initialisation autonome');
      }
      resolve();
    }, 5000);
  });
}

// ==================================================================
// PHASE 2: Appliquer les patches modulaires
// ==================================================================
async function initializeModules() {
  logger.debug('⏳ [Main Module] Attente du dashboard legacy...');
  await waitForLegacyApp();
  
  logger.info('✅ [Main Module] Dashboard legacy détecté');
  
  // Appliquer les correctifs modulaires
  const kpiPatch = applyKpiPatches(window.dashboard);
  const emptyFieldsPatch = applyEmptyFieldsPatch(window.dashboard);
  
  // Initialiser la synchronisation temps réel
  initRealtimeSync();
  
  // Initialiser le système d'auto-copie
  initAutoCopy();
  
  // Initialiser le graphique de production (async)
  initProductionChart().then(() => {
    logger.info('✅ [Main Module] Production Chart initialisé');
  }).catch(error => {
    logger.error('❌ [Main Module] Erreur init Production Chart:', error);
  });
  
  // ❌ SUPPRIMÉ: initMultiDowntime() - Le système est maintenant chargé via multi-downtime-justification.js
  // ✅ window.multiDowntimeJustifications est disponible globalement
  
  // ❌ SUPPRIMÉ v2.6.7: AI Solutions automatiques
  // ✅ CONSERVÉ v2.6.7: Chat IA Cosmétique (nécessaire pour cerveau IA) et Rapport AIC
  initCosmeticChat();
  initAICReport();
  
  logger.info('📦 [Main Module] Modules chargés:', {
    kpiPatch,
    emptyFieldsPatch,
    realtimeSync: true,
    autoCopy: true,
    productionChart: 'loading...',
    // multiDowntime: true, // ❌ SUPPRIMÉ - Chargé via standalone
    // aiSolutions: true, // ❌ SUPPRIMÉ v2.6.7
    cosmeticChat: true, // ✅ CONSERVÉ v2.6.7 (nécessaire pour cerveau IA)
    aicReport: true
  });
  
  // ==================================================================
  // PHASE 3: Exposer l'API modulaire globalement
  // ==================================================================
  window.modules = {
    kpi: kpiAPI,
    emptyFields: emptyFieldsAPI,
    realtimeSync: realtimeSyncAPI,
    autoCopy: autoCopyAPI,
    productionChart: productionChartAPI,
    // multiDowntime: multiDowntimeAPI, // ❌ SUPPRIMÉ - Utiliser window.multiDowntimeJustifications directement
    // aiSolutions: aiSolutionsAPI, // ❌ SUPPRIMÉ v2.6.7
    cosmeticChat: cosmeticChatAPI, // ✅ CONSERVÉ v2.6.7 (nécessaire pour cerveau IA)
    aicReport: aicReportAPI,
    utils: utils,
    version: '1.7.0'
  };
  
  logger.info('✅ [Main Module] API modulaire exposée: window.modules');
  
  // ==================================================================
  // PHASE 4: Event listeners modulaires
  // ==================================================================
  setupModularEventListeners();
  
  logger.debug('🎉 [Main Module] Initialisation complète !');
}

// ==================================================================
// Event Listeners Modulaires
// ==================================================================
function setupModularEventListeners() {
  // Raccourci clavier pour forcer update KPIs (Ctrl+Shift+K)
  document.addEventListener('keydown', (e) => {
    if (e.ctrlKey && e.shiftKey && e.key === 'K') {
      e.preventDefault();
      logger.debug('⌨️ Raccourci: Forcer mise à jour KPIs');
      kpiAPI.forceUpdate();
      utils.showToast('KPIs mis à jour', 'success');
    }
  });
  
  // Raccourci clavier pour corriger cases vides (Ctrl+Shift+F)
  document.addEventListener('keydown', (e) => {
    if (e.ctrlKey && e.shiftKey && e.key === 'F') {
      e.preventDefault();
      logger.debug('⌨️ Raccourci: Corriger cases vides');
      const count = emptyFieldsAPI.fix();
      utils.showToast(`${count} cases corrigées`, 'success');
    }
  });
  
  logger.info('⌨️ [Main Module] Raccourcis clavier activés:');
  logger.debug('   - Ctrl+Shift+K: Forcer update KPIs');
  logger.debug('   - Ctrl+Shift+F: Corriger cases vides');
}

// ==================================================================
// Démarrage de l'application modulaire
// ==================================================================
utils.onDOMReady(() => {
  logger.info('📄 [Main Module] DOM ready, démarrage...');
  initializeModules().catch(error => {
    logger.error('❌ [Main Module] Erreur initialisation:', error);
  });
});

// ==================================================================
// API Console pour développeurs
// ==================================================================
window.appModules = {
  reload: () => window.location.reload(),
  version: () => logger.debug('Version: 1.4.2 - Modules ES6'),
  status: () => {
    logger.debug('📊 État des modules:');
    logger.error('- Dashboard:', window.dashboard ? '✅' : '❌');
    logger.error('- Modules API:', window.modules ? '✅' : '❌');
    logger.error('- KPI Patches:', window.modules?.kpi ? '✅' : '❌');
    logger.error('- Empty Fields:', window.modules?.emptyFields ? '✅' : '❌');
    logger.error('- Realtime Sync:', window.modules?.realtimeSync ? '✅' : '❌');
    logger.error('- Sync V2 Global:', window.syncV2 ? '✅' : '❌');
    logger.error('- Auto-Copy:', window.modules?.autoCopy ? '✅' : '❌');
    logger.error('- Auto-Copy Global:', window.forceAutoCopieSolution ? '✅' : '❌');
    logger.error('- Production Chart:', window.modules?.productionChart ? '✅' : '❌');
    logger.error('- Production Chart Instance:', window.productionChart ? '✅' : '❌');
    logger.error('- Multi Downtime (Module):', '❌ SUPPRIMÉ');
    logger.error('- Multi Downtime Global:', window.multiDowntimeJustifications ? '✅' : '❌');
    logger.error('- AI Solutions:', '❌ SUPPRIMÉ v2.6.7');
    logger.error('- AIC Report:', window.modules?.aicReport ? '✅' : '❌');
    logger.error('- AIC Report Global:', window.generateAICReport ? '✅' : '❌');
    logger.error('- Cosmetic Chat:', '❌ SUPPRIMÉ v2.6.7');
  }
};

logger.debug('💡 Console API disponible: window.appModules.status()');
