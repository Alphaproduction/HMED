/**
 * 🎯 BOOTSTRAP ORCHESTRATOR - Architecture Événementielle Pure
 * Orchestre l'initialisation complète de l'application via événements
 * 
 * @version 1.0.0 - v3.3.0
 * @date 2025-10-30
 * 
 * FLOW D'INITIALISATION:
 * 1. APP.INIT → Bootstrap commence
 * 2. DASHBOARD.INIT → Dashboard prêt
 * 3. MODULES.LOAD_START → Chargement modules
 * 4. MODULES.LOADED → Tous modules chargés
 * 5. APP.READY → Application prête
 */

import { eventBus } from '../../core/event-bus.js';
import { EVENTS } from '../../core/event-registry.js';
import { appContext } from '../../core/app-context.js';

// 🔧 v3.5.1: Logger accessible via window.logger (chargé en mode synchrone)
const logger = window.logger;

/**
 * État du bootstrap
 */
const bootstrapState = {
  started: false,
  dashboardReady: false,
  modulesLoaded: false,
  ready: false,
  startTime: null,
  loadTimes: {}
};

/**
 * Démarrer le processus de bootstrap
 */
export function startBootstrap() {
  if (bootstrapState.started) {
    logger.warn('[Bootstrap] Bootstrap déjà démarré');
    return;
  }
  
  bootstrapState.started = true;
  bootstrapState.startTime = Date.now();
  
  logger.info('🚀 [Bootstrap v3.3.0] Démarrage du bootstrap événementiel...');
  
  // Émettre APP.INIT pour signaler le début
  eventBus.emitSync(EVENTS.APP.INIT, {
    timestamp: bootstrapState.startTime,
    version: '3.3.0'
  });
}

/**
 * Enregistrer le temps de chargement d'un module
 */
function recordLoadTime(moduleName, duration) {
  bootstrapState.loadTimes[moduleName] = duration;
  logger.debug(`⏱️ [Bootstrap] ${moduleName}: ${duration}ms`);
}

/**
 * Obtenir les statistiques de bootstrap
 */
export function getBootstrapStats() {
  const totalTime = bootstrapState.ready 
    ? Date.now() - bootstrapState.startTime 
    : null;
  
  return {
    ...bootstrapState,
    totalTime,
    moduleCount: Object.keys(bootstrapState.loadTimes).length
  };
}

/**
 * Vérifier si le bootstrap est terminé
 */
export function isBootstrapReady() {
  return bootstrapState.ready;
}

/**
 * Réinitialiser l'état du bootstrap (pour tests)
 */
export function resetBootstrap() {
  bootstrapState.started = false;
  bootstrapState.dashboardReady = false;
  bootstrapState.modulesLoaded = false;
  bootstrapState.ready = false;
  bootstrapState.startTime = null;
  bootstrapState.loadTimes = {};
}

/**
 * Configurer les gestionnaires d'événements pour orchestrer le bootstrap
 */
export function setupBootstrapOrchestration() {
  logger.info('[Bootstrap] Configuration de l\'orchestration...');
  
  // ====================================================================
  // 1. APP.INIT → Début du bootstrap
  // ====================================================================
  eventBus.on(EVENTS.APP.INIT, async ({ timestamp, version }) => {
    logger.info(`🎯 [Bootstrap] APP.INIT reçu (version ${version})`);
    logger.info('[Bootstrap] Attente de DASHBOARD.INIT...');
  }, { priority: 100 });
  
  // ====================================================================
  // 2. DASHBOARD.INIT → Dashboard prêt, charger les modules
  // ====================================================================
  eventBus.on(EVENTS.DASHBOARD.INIT, async (data) => {
    logger.info('✅ [Bootstrap] DASHBOARD.INIT reçu');
    bootstrapState.dashboardReady = true;
    
    // Émettre événement pour démarrer le chargement des modules
    eventBus.emitSync('bootstrap:modules:load:start', {
      dashboard: data.dashboard || window.dashboard,
      timestamp: Date.now()
    });
  }, { priority: 90 });
  
  // ====================================================================
  // 3. bootstrap:modules:load:start → Charger tous les modules
  // ====================================================================
  eventBus.on('bootstrap:modules:load:start', async ({ dashboard }) => {
    logger.info('📦 [Bootstrap] Chargement des modules...');
    
    const moduleLoadStart = Date.now();
    
    // Les modules seront chargés via leurs propres événements
    // On émet juste un signal pour déclencher le processus
    eventBus.emitSync('bootstrap:modules:kpi:load', { dashboard });
    eventBus.emitSync('bootstrap:modules:emptyfields:load', { dashboard });
    eventBus.emitSync('bootstrap:modules:realtimesync:load');
    eventBus.emitSync('bootstrap:modules:autocopy:load');
    eventBus.emitSync('bootstrap:modules:productionchart:load');
    eventBus.emitSync('bootstrap:modules:cosmeticchat:load');
    eventBus.emitSync('bootstrap:modules:doublezeropersistence:load');
    eventBus.emitSync('bootstrap:modules:customdowntimecauses:load');
    eventBus.emitSync('bootstrap:modules:hourlysettings:load');
    eventBus.emitSync('bootstrap:modules:hourlyreminder:load');
    eventBus.emitSync('bootstrap:modules:performancemonitor:load');
    
    recordLoadTime('modules-trigger', Date.now() - moduleLoadStart);
    
    logger.info('📦 [Bootstrap] Tous les événements de chargement émis');
  }, { priority: 80 });
  
  // ====================================================================
  // 4. Écouter la fin de chargement de chaque module
  // ====================================================================
  const modulesExpected = [
    'kpi',
    'emptyfields',
    'realtimesync',
    'doublezeropersistence',
    'customdowntimecauses',
    'hourlysettings',
    'hourlyreminder',
    'autocopy',
    'productionchart',
    'cosmeticchat',
    'performancemonitor'
  ];
  
  const modulesLoaded = new Set();
  
  eventBus.on('bootstrap:module:loaded', ({ module, duration }) => {
    modulesLoaded.add(module);
    recordLoadTime(module, duration);
    
    logger.info(`✅ [Bootstrap] Module ${module} chargé (${modulesLoaded.size}/${modulesExpected.length})`);
    
    // Vérifier si tous les modules sont chargés
    if (modulesLoaded.size === modulesExpected.length) {
      bootstrapState.modulesLoaded = true;
      
      logger.success('✅ [Bootstrap] Tous les modules chargés !');
      
      // Émettre événement de fin
      eventBus.emitSync('bootstrap:modules:loaded', {
        modules: Array.from(modulesLoaded),
        count: modulesLoaded.size,
        timestamp: Date.now()
      });
    }
  }, { priority: 70 });
  
  // ====================================================================
  // 5. bootstrap:modules:loaded → Finaliser le bootstrap
  // ====================================================================
  eventBus.on('bootstrap:modules:loaded', async ({ modules, count }) => {
    logger.info(`🎉 [Bootstrap] ${count} modules chargés, finalisation...`);
    
    // Exposer l'API globale
    exposeGlobalAPI();
    
    // Marquer comme prêt
    bootstrapState.ready = true;
    
    const totalTime = Date.now() - bootstrapState.startTime;
    
    // Émettre APP.READY
    eventBus.emitSync(EVENTS.APP.READY, {
      modules,
      totalTime,
      loadTimes: bootstrapState.loadTimes,
      timestamp: Date.now()
    });
    
    logger.success(`🎉 [Bootstrap] Application prête en ${totalTime}ms !`);
  }, { priority: 60 });
  
  // ====================================================================
  // 6. APP.READY → Bootstrap terminé
  // ====================================================================
  eventBus.on(EVENTS.APP.READY, ({ totalTime, modules }) => {
    logger.success('✅ [Bootstrap] APP.READY émis');
    logger.info(`📊 [Bootstrap] Stats:`, {
      totalTime: `${totalTime}ms`,
      modules: modules.length,
      dashboard: bootstrapState.dashboardReady ? '✅' : '❌',
      ready: bootstrapState.ready ? '✅' : '❌'
    });
    
    // Afficher notification à l'utilisateur
    eventBus.emitSync(EVENTS.NOTIFICATION.SHOW, {
      type: 'success',
      message: `Application prête en ${(totalTime / 1000).toFixed(2)}s`,
      duration: 3000
    });
  }, { priority: 50 });
  
  logger.success('✅ [Bootstrap] Orchestration configurée (6 étapes)');
}

/**
 * Exposer l'API globale pour debug
 */
function exposeGlobalAPI() {
  if (typeof window === 'undefined') return;
  
  window.bootstrapAPI = {
    getStats: getBootstrapStats,
    isReady: isBootstrapReady,
    reset: resetBootstrap,
    version: '1.0.0'
  };
  
  logger.info('🌍 [Bootstrap] API exposée: window.bootstrapAPI');
}

/**
 * API publique
 */
export const bootstrapOrchestratorAPI = {
  start: startBootstrap,
  setupOrchestration: setupBootstrapOrchestration,
  getStats: getBootstrapStats,
  isReady: isBootstrapReady,
  reset: resetBootstrap,
  version: '1.0.0'
};
