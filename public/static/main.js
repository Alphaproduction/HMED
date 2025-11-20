/**
 * Main Application Entry Point (ES6 Modules)
 * Point d'entrée principal avec architecture événementielle pure
 * 
 * @version v3.3.0 - Bootstrap Event-Driven (Phase 4)
 * @date 2025-10-30
 * 
 * CHANGELOG v3.3.0:
 * - ✅ Migration complète vers bootstrap événementiel
 * - ❌ Suppression de waitForDashboard() (remplacé par événements)
 * - ❌ Suppression de initializeModules() impératif
 * - 🎯 Tout le chargement via événements (0 polling)
 * - 🎯 Orchestration centralisée dans modules/bootstrap/
 * 
 * ARCHITECTURE:
 * 1. Import du module bootstrap
 * 2. Initialisation du bootstrap (configure événements)
 * 3. Bootstrap démarre automatiquement quand DOM ready
 * 4. Modules chargés via événements (pas d'appels directs)
 * 5. APP.READY émis quand tout est prêt
 */

// 🔥 v4.0.267: NOUVEAU SYSTÈME UNIFIÉ - Chargé en PREMIER
// Architecture complète (ProductionState + ProductionSync + Bootstrap)
import './core/bootstrap-v267.js';

// Core imports
import { eventBus } from './core/event-bus.js';
import { EVENTS } from './core/event-registry.js';
import { appContext } from './core/app-context.js';
// 🔧 v3.5.1: Logger accessible via window.logger (chargé en mode synchrone)
const logger = window.logger;

// Bootstrap événementiel (ANCIEN SYSTÈME - Coexiste avec v4.0.267)
import { initBootstrap, getBootstrapAPIs } from './modules/bootstrap/index.js';

// Utils (pour raccourcis clavier)
import { utils } from './modules/utils.js';

logger.info('🚀 [Main v3.3.0] Initialisation avec bootstrap événementiel pur...');
logger.info('✅ [v3.3.0] 100% Event-Driven - Zéro polling, zéro appels directs');

// ==================================================================
// INITIALISATION - Bootstrap Événementiel
// ==================================================================
logger.info('[Main v3.3.0] Démarrage du bootstrap...');
initBootstrap();

logger.success('✅ [Main v3.3.0] Bootstrap initialisé, attente des événements...');

// ==================================================================
// GESTIONNAIRES D'ÉVÉNEMENTS - Setup après bootstrap
// ==================================================================

/**
 * APP.READY → Application prête, configurer les extras
 */
eventBus.on(EVENTS.APP.READY, ({ totalTime, modules }) => {
  logger.success(`🎉 [Main v3.3.0] Application prête en ${totalTime}ms`);
  logger.info(`📦 [Main v3.3.0] ${modules.length} modules chargés:`, modules);
  
  // Configurer les raccourcis clavier
  setupKeyboardShortcuts();
  
  // Exposer l'API globale pour console
  exposeGlobalAPIs();
  
  logger.success('✅ [Main v3.3.0] Configuration terminée');
});

/**
 * APP.ERROR → Erreur globale
 */
eventBus.on(EVENTS.APP.ERROR, ({ context, error }) => {
  logger.error(`❌ [Main v3.3.0] Erreur ${context}:`, error);
  
  // Afficher notification à l'utilisateur
  eventBus.emitSync(EVENTS.NOTIFICATION.SHOW, {
    type: 'error',
    message: `Erreur: ${error.message || 'Erreur inconnue'}`,
    duration: 5000
  });
});

// ==================================================================
// RACCOURCIS CLAVIER - Configurés après APP.READY
// ==================================================================
function setupKeyboardShortcuts() {
  // Obtenir les APIs des modules
  const bootstrapAPIs = getBootstrapAPIs();
  const moduleAPIs = bootstrapAPIs.modules;
  
  // Raccourci clavier pour forcer update KPIs (Ctrl+Shift+K)
  document.addEventListener('keydown', (e) => {
    if (e.ctrlKey && e.shiftKey && e.key === 'K') {
      e.preventDefault();
      logger.debug('⌨️ Raccourci: Forcer mise à jour KPIs');
      moduleAPIs.kpi?.forceUpdate();
      utils.showToast('KPIs mis à jour', 'success');
    }
  });
  
  // Raccourci clavier pour corriger cases vides (Ctrl+Shift+F)
  document.addEventListener('keydown', (e) => {
    if (e.ctrlKey && e.shiftKey && e.key === 'F') {
      e.preventDefault();
      logger.debug('⌨️ Raccourci: Corriger cases vides');
      const count = moduleAPIs.emptyFields?.fix();
      utils.showToast(`${count} cases corrigées`, 'success');
    }
  });
  
  logger.info('⌨️ [Main v3.3.0] Raccourcis clavier activés:');
  logger.debug('   - Ctrl+Shift+K: Forcer update KPIs');
  logger.debug('   - Ctrl+Shift+F: Corriger cases vides');
}

// ==================================================================
// API CONSOLE - Pour développeurs
// ==================================================================
function exposeGlobalAPIs() {
  const bootstrapAPIs = getBootstrapAPIs();
  const moduleAPIs = bootstrapAPIs.modules;
  
  // Exposer les APIs des modules
  window.modules = {
    ...moduleAPIs,
    utils: utils,
    version: '3.3.0'
  };
  
  // API Console pour développeurs
  window.appModules = {
    reload: () => window.location.reload(),
    version: () => logger.info('Version: 3.3.0 - Bootstrap Event-Driven (Phase 4)'),
    
    status: () => {
      logger.info('📊 État des modules:');
      console.log('- Dashboard:', window.dashboard ? '✅' : '❌');
      console.log('- AppContext:', window.appContext ? '✅' : '❌');
      console.log('- EventBus:', window.eventBus ? '✅' : '❌');
      console.log('- EventBus Listeners:', window.eventBus?.listenerCount());
      console.log('- Bootstrap Ready:', window.bootstrapAPI?.isReady() ? '✅' : '❌');
      console.log('- Modules API:', window.modules ? '✅' : '❌');
      console.log('- KPI Patches:', window.modules?.kpi ? '✅' : '❌');
      console.log('- Empty Fields:', window.modules?.emptyFields ? '✅' : '❌');
      console.log('- Realtime Sync:', window.modules?.realtimeSync ? '✅' : '❌');
      console.log('- Auto-Copy:', window.modules?.autoCopy ? '✅' : '❌');
      console.log('- Production Chart:', window.modules?.productionChart ? '✅' : '❌');
      console.log('- Cosmetic Chat:', window.modules?.cosmeticChat ? '✅' : '❌');
      console.log('- Multi Downtime Global:', window.multiDowntimeJustifications ? '✅' : '❌');
      console.log('- AIC Report (Event-Driven):', window.aicReportAPI ? '✅' : '❌');
      console.log('- Dashboard API:', window.appContext?.getAPI('dashboard') ? '✅' : '❌');
    },
    
    // ✅ Bootstrap stats
    bootstrap: {
      stats: () => window.bootstrapAPI?.getStats(),
      isReady: () => window.bootstrapAPI?.isReady()
    },
    
    // ✅ Event-Driven helpers
    events: {
      list: () => window.listAllEvents(),
      history: (limit = 20) => window.eventBus?.getHistory(limit),
      stats: () => window.eventBus?.getStats(),
      debug: (enabled = true) => window.eventBus?.setDebug(enabled)
    },
    
    // ✅ AppContext helpers
    context: {
      stats: () => window.appContext?.getStats(),
      state: () => window.appContext?.getState(),
      api: (moduleName) => window.appContext?.getAPI(moduleName)
    }
  };
  
  logger.info('🌍 [Main v3.3.0] API exposée: window.appModules');
  logger.debug('💡 Console API disponible: window.appModules.status()');
  logger.debug('🎯 Bootstrap Stats: window.appModules.bootstrap.stats()');
  logger.debug('📊 Event Stats: window.appModules.events.stats()');
}

// ==================================================================
// LOGS DE DÉMARRAGE
// ==================================================================
logger.info('📋 [Main v3.3.0] Architecture Event-Driven Pure:');
logger.info('   ✅ Bootstrap: Orchestration complète via événements');
logger.info('   ✅ Modules: Chargement asynchrone via événements');
logger.info('   ✅ Keyboard: Raccourcis configurés après APP.READY');
logger.info('   ✅ APIs: Exposées globalement pour debug');
logger.info('');
logger.info('🎯 [Main v3.3.0] Flow:');
logger.info('   1. APP.INIT → Bootstrap démarre');
logger.info('   2. DASHBOARD.INIT → Dashboard prêt');
logger.info('   3. Modules chargés via événements');
logger.info('   4. APP.READY → Application prête');
logger.info('');
logger.success('✅ [Main v3.3.0] Fichier main.js chargé, attente APP.READY...');
