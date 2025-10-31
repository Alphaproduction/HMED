/**
 * 🚀 BOOTSTRAP MODULE - Point d'entrée
 * Bootstrap événementiel pur pour l'application
 * 
 * @version 1.0.0 - v3.3.0
 * @date 2025-10-30
 * 
 * UTILISATION:
 * import { initBootstrap } from './modules/bootstrap/index.js';
 * initBootstrap();
 */

// 🔧 v3.5.1: Logger accessible via window.logger
const logger = window.logger;
import { setupBootstrapOrchestration, startBootstrap, bootstrapOrchestratorAPI } from './bootstrap-orchestrator.js';
import { setupModuleLoaders, getModuleAPIs } from './module-loaders.js';
import { utils } from '../utils.js';

/**
 * Initialiser le bootstrap événementiel complet
 */
export function initBootstrap() {
  logger.info('🚀 [Bootstrap v3.3.0] Initialisation du bootstrap événementiel...');
  
  // 1. Configurer l'orchestration (gestionnaires d'événements)
  setupBootstrapOrchestration();
  
  // 2. Configurer les chargeurs de modules
  setupModuleLoaders();
  
  // 3. Attendre que le DOM soit prêt
  utils.onDOMReady(() => {
    logger.info('📄 [Bootstrap] DOM ready, démarrage bootstrap...');
    
    // 4. Démarrer le bootstrap (émet APP.INIT)
    startBootstrap();
    
    logger.info('✅ [Bootstrap] Bootstrap démarré, attente des événements...');
  });
  
  logger.success('✅ [Bootstrap] Initialisation complète');
}

/**
 * Obtenir les APIs des modules
 */
export function getBootstrapAPIs() {
  return {
    orchestrator: bootstrapOrchestratorAPI,
    modules: getModuleAPIs()
  };
}

/**
 * API publique
 */
export const bootstrapAPI = {
  init: initBootstrap,
  getAPIs: getBootstrapAPIs,
  version: '1.0.0'
};

// Exposer globalement pour debug
if (typeof window !== 'undefined') {
  window.bootstrapModuleAPI = bootstrapAPI;
  console.log('🚀 [Bootstrap] API disponible: window.bootstrapModuleAPI');
}

export default initBootstrap;
