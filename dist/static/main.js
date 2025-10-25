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
import { initAISolutions, aiSolutionsAPI } from './modules/ai-solutions.js';
import { initAICReport, aicReportAPI } from './modules/aic-report.js';
import { initCosmeticChat, cosmeticChatAPI } from './modules/cosmetic-ai-chat.js';

console.log('🚀 [Main Module v1.4.44] Initialisation de l\'application modulaire...');
console.log('✅ [v1.4.44] multi-downtime.js MODULE SUPPRIMÉ - Utilise standalone uniquement');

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
        console.warn('⚠️ [Main Module] Dashboard legacy non trouvé, initialisation autonome');
      }
      resolve();
    }, 5000);
  });
}

// ==================================================================
// PHASE 2: Appliquer les patches modulaires
// ==================================================================
async function initializeModules() {
  console.log('⏳ [Main Module] Attente du dashboard legacy...');
  await waitForLegacyApp();
  
  console.log('✅ [Main Module] Dashboard legacy détecté');
  
  // Appliquer les correctifs modulaires
  const kpiPatch = applyKpiPatches(window.dashboard);
  const emptyFieldsPatch = applyEmptyFieldsPatch(window.dashboard);
  
  // Initialiser la synchronisation temps réel
  initRealtimeSync();
  
  // Initialiser le système d'auto-copie
  initAutoCopy();
  
  // Initialiser le graphique de production (async)
  initProductionChart().then(() => {
    console.log('✅ [Main Module] Production Chart initialisé');
  }).catch(error => {
    console.error('❌ [Main Module] Erreur init Production Chart:', error);
  });
  
  // ❌ SUPPRIMÉ: initMultiDowntime() - Le système est maintenant chargé via multi-downtime-justification.js
  // ✅ window.multiDowntimeJustifications est disponible globalement
  
  // Initialiser la base de connaissances IA
  initAISolutions();
  
  // Initialiser le système de rapports AIC dynamiques
  initAICReport();
  
  // Initialiser le chat IA cosmétique (Mode 2)
  initCosmeticChat();
  
  console.log('📦 [Main Module] Modules chargés:', {
    kpiPatch,
    emptyFieldsPatch,
    realtimeSync: true,
    autoCopy: true,
    productionChart: 'loading...',
    // multiDowntime: true, // ❌ SUPPRIMÉ - Chargé via standalone
    aiSolutions: true,
    aicReport: true,
    cosmeticChat: true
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
    aiSolutions: aiSolutionsAPI,
    aicReport: aicReportAPI,
    cosmeticChat: cosmeticChatAPI,
    utils: utils,
    version: '1.7.0'
  };
  
  console.log('✅ [Main Module] API modulaire exposée: window.modules');
  
  // ==================================================================
  // PHASE 4: Event listeners modulaires
  // ==================================================================
  setupModularEventListeners();
  
  console.log('🎉 [Main Module] Initialisation complète !');
}

// ==================================================================
// Event Listeners Modulaires
// ==================================================================
function setupModularEventListeners() {
  // Raccourci clavier pour forcer update KPIs (Ctrl+Shift+K)
  document.addEventListener('keydown', (e) => {
    if (e.ctrlKey && e.shiftKey && e.key === 'K') {
      e.preventDefault();
      console.log('⌨️ Raccourci: Forcer mise à jour KPIs');
      kpiAPI.forceUpdate();
      utils.showToast('KPIs mis à jour', 'success');
    }
  });
  
  // Raccourci clavier pour corriger cases vides (Ctrl+Shift+F)
  document.addEventListener('keydown', (e) => {
    if (e.ctrlKey && e.shiftKey && e.key === 'F') {
      e.preventDefault();
      console.log('⌨️ Raccourci: Corriger cases vides');
      const count = emptyFieldsAPI.fix();
      utils.showToast(`${count} cases corrigées`, 'success');
    }
  });
  
  console.log('⌨️ [Main Module] Raccourcis clavier activés:');
  console.log('   - Ctrl+Shift+K: Forcer update KPIs');
  console.log('   - Ctrl+Shift+F: Corriger cases vides');
}

// ==================================================================
// Démarrage de l'application modulaire
// ==================================================================
utils.onDOMReady(() => {
  console.log('📄 [Main Module] DOM ready, démarrage...');
  initializeModules().catch(error => {
    console.error('❌ [Main Module] Erreur initialisation:', error);
  });
});

// ==================================================================
// API Console pour développeurs
// ==================================================================
window.appModules = {
  reload: () => window.location.reload(),
  version: () => console.log('Version: 1.4.2 - Modules ES6'),
  status: () => {
    console.log('📊 État des modules:');
    console.log('- Dashboard:', window.dashboard ? '✅' : '❌');
    console.log('- Modules API:', window.modules ? '✅' : '❌');
    console.log('- KPI Patches:', window.modules?.kpi ? '✅' : '❌');
    console.log('- Empty Fields:', window.modules?.emptyFields ? '✅' : '❌');
    console.log('- Realtime Sync:', window.modules?.realtimeSync ? '✅' : '❌');
    console.log('- Sync V2 Global:', window.syncV2 ? '✅' : '❌');
    console.log('- Auto-Copy:', window.modules?.autoCopy ? '✅' : '❌');
    console.log('- Auto-Copy Global:', window.forceAutoCopieSolution ? '✅' : '❌');
    console.log('- Production Chart:', window.modules?.productionChart ? '✅' : '❌');
    console.log('- Production Chart Instance:', window.productionChart ? '✅' : '❌');
    console.log('- Multi Downtime (Module):', '❌ SUPPRIMÉ');
    console.log('- Multi Downtime Global:', window.multiDowntimeJustifications ? '✅' : '❌');
    console.log('- AI Solutions:', window.modules?.aiSolutions ? '✅' : '❌');
    console.log('- AI Solutions Global:', window.aiSolutionsDatabase ? '✅' : '❌');
    console.log('- AIC Report:', window.modules?.aicReport ? '✅' : '❌');
    console.log('- AIC Report Global:', window.generateAICReport ? '✅' : '❌');
    console.log('- Cosmetic Chat:', window.modules?.cosmeticChat ? '✅' : '❌');
    console.log('- Cosmetic Chat Global:', window.cosmeticAIChat ? '✅' : '❌');
  }
};

console.log('💡 Console API disponible: window.appModules.status()');
