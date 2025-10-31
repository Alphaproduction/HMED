/**
 * 📦 MODULE LOADERS - Chargement événementiel des modules
 * Chaque module est chargé via des événements au lieu d'appels directs
 * 
 * @version 1.0.0 - v3.3.0
 * @date 2025-10-30
 */

import { eventBus } from '../../core/event-bus.js';
// 🔧 v3.5.1: Logger accessible via window.logger
const logger = window.logger;

// Imports dynamiques des modules
import { applyKpiPatches, kpiAPI } from '../kpi-patches.js';
import { applyEmptyFieldsPatch, emptyFieldsAPI } from '../empty-fields-patch.js';
import { initRealtimeSync, realtimeSyncAPI } from '../realtime-sync.js';
import { initAutoCopy, autoCopyAPI } from '../auto-copy.js';
import { initProductionChart, productionChartAPI } from '../production-chart.js';
import { initCosmeticChat, cosmeticChatAPI } from '../cosmetic-ai-chat.js';

/**
 * Configurer les chargeurs de modules événementiels
 */
export function setupModuleLoaders() {
  logger.info('[ModuleLoaders] Configuration des chargeurs...');
  
  // ====================================================================
  // 1. KPI Patches
  // ====================================================================
  eventBus.on('bootstrap:modules:kpi:load', async ({ dashboard }) => {
    const start = Date.now();
    logger.debug('[ModuleLoaders] Chargement KPI Patches...');
    
    try {
      const result = applyKpiPatches(dashboard);
      const duration = Date.now() - start;
      
      eventBus.emitSync('bootstrap:module:loaded', {
        module: 'kpi',
        duration,
        result,
        api: kpiAPI
      });
      
      logger.success(`✅ [ModuleLoaders] KPI Patches appliqués (${duration}ms)`);
    } catch (error) {
      logger.error('[ModuleLoaders] Erreur KPI Patches:', error);
      eventBus.emitSync('bootstrap:module:error', {
        module: 'kpi',
        error
      });
    }
  });
  
  // ====================================================================
  // 2. Empty Fields Patch
  // ====================================================================
  eventBus.on('bootstrap:modules:emptyfields:load', async ({ dashboard }) => {
    const start = Date.now();
    logger.debug('[ModuleLoaders] Chargement Empty Fields Patch...');
    
    try {
      const result = applyEmptyFieldsPatch(dashboard);
      const duration = Date.now() - start;
      
      eventBus.emitSync('bootstrap:module:loaded', {
        module: 'emptyfields',
        duration,
        result,
        api: emptyFieldsAPI
      });
      
      logger.success(`✅ [ModuleLoaders] Empty Fields Patch appliqué (${duration}ms)`);
    } catch (error) {
      logger.error('[ModuleLoaders] Erreur Empty Fields:', error);
      eventBus.emitSync('bootstrap:module:error', {
        module: 'emptyfields',
        error
      });
    }
  });
  
  // ====================================================================
  // 3. Realtime Sync
  // ====================================================================
  eventBus.on('bootstrap:modules:realtimesync:load', async () => {
    const start = Date.now();
    logger.debug('[ModuleLoaders] Chargement Realtime Sync...');
    
    try {
      initRealtimeSync();
      const duration = Date.now() - start;
      
      eventBus.emitSync('bootstrap:module:loaded', {
        module: 'realtimesync',
        duration,
        api: realtimeSyncAPI
      });
      
      logger.success(`✅ [ModuleLoaders] Realtime Sync initialisé (${duration}ms)`);
    } catch (error) {
      logger.error('[ModuleLoaders] Erreur Realtime Sync:', error);
      eventBus.emitSync('bootstrap:module:error', {
        module: 'realtimesync',
        error
      });
    }
  });
  
  // ====================================================================
  // 4. Auto Copy
  // ====================================================================
  eventBus.on('bootstrap:modules:autocopy:load', async () => {
    const start = Date.now();
    logger.debug('[ModuleLoaders] Chargement Auto Copy...');
    
    try {
      initAutoCopy();
      const duration = Date.now() - start;
      
      eventBus.emitSync('bootstrap:module:loaded', {
        module: 'autocopy',
        duration,
        api: autoCopyAPI
      });
      
      logger.success(`✅ [ModuleLoaders] Auto Copy initialisé (${duration}ms)`);
    } catch (error) {
      logger.error('[ModuleLoaders] Erreur Auto Copy:', error);
      eventBus.emitSync('bootstrap:module:error', {
        module: 'autocopy',
        error
      });
    }
  });
  
  // ====================================================================
  // 5. Production Chart
  // ====================================================================
  eventBus.on('bootstrap:modules:productionchart:load', async () => {
    const start = Date.now();
    logger.debug('[ModuleLoaders] Chargement Production Chart...');
    
    try {
      await initProductionChart();
      const duration = Date.now() - start;
      
      eventBus.emitSync('bootstrap:module:loaded', {
        module: 'productionchart',
        duration,
        api: productionChartAPI
      });
      
      logger.success(`✅ [ModuleLoaders] Production Chart initialisé (${duration}ms)`);
    } catch (error) {
      logger.error('[ModuleLoaders] Erreur Production Chart:', error);
      eventBus.emitSync('bootstrap:module:error', {
        module: 'productionchart',
        error
      });
    }
  });
  
  // ====================================================================
  // 6. Cosmetic Chat
  // ====================================================================
  eventBus.on('bootstrap:modules:cosmeticchat:load', async () => {
    const start = Date.now();
    logger.debug('[ModuleLoaders] Chargement Cosmetic Chat...');
    
    try {
      initCosmeticChat();
      const duration = Date.now() - start;
      
      eventBus.emitSync('bootstrap:module:loaded', {
        module: 'cosmeticchat',
        duration,
        api: cosmeticChatAPI
      });
      
      logger.success(`✅ [ModuleLoaders] Cosmetic Chat initialisé (${duration}ms)`);
    } catch (error) {
      logger.error('[ModuleLoaders] Erreur Cosmetic Chat:', error);
      eventBus.emitSync('bootstrap:module:error', {
        module: 'cosmeticchat',
        error
      });
    }
  });
  
  // ====================================================================
  // Gestionnaire d'erreurs global
  // ====================================================================
  eventBus.on('bootstrap:module:error', ({ module, error }) => {
    logger.error(`❌ [ModuleLoaders] Échec chargement ${module}:`, error);
    
    // Émettre erreur globale
    eventBus.emitSync('app:error', {
      context: 'module-loading',
      module,
      error
    });
  });
  
  logger.success('✅ [ModuleLoaders] 6 chargeurs configurés');
}

/**
 * Obtenir la liste des APIs des modules chargés
 */
export function getModuleAPIs() {
  return {
    kpi: kpiAPI,
    emptyFields: emptyFieldsAPI,
    realtimeSync: realtimeSyncAPI,
    autoCopy: autoCopyAPI,
    productionChart: productionChartAPI,
    cosmeticChat: cosmeticChatAPI
  };
}

/**
 * API publique
 */
export const moduleLoadersAPI = {
  setup: setupModuleLoaders,
  getAPIs: getModuleAPIs,
  version: '1.0.0'
};
