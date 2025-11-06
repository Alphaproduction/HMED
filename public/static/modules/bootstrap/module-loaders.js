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

// Imports dynamiques des modules (ES6 modulaires)
import { initKPIPatches, activateKPIFixes } from '../kpi-patches.js';
import { initEmptyFieldsPatch, EmptyFieldsFixer } from '../empty-fields-patch.js';
import { initRealtimeSync, realtimeSyncAPI } from '../realtime-sync.js';
import { initAutoCopy, autoCopyAPI } from '../auto-copy.js';
import { initProductionChart, productionChartAPI } from '../production-chart.js';
import { initCosmeticChat, cosmeticChatAPI } from '../cosmetic-ai-chat.js';
import { initDoubleZeroPersistence, doubleZeroPersistenceAPI } from '../double-zero-persistence.js';
import { initCustomDowntimeCauses, customDowntimeCausesAPI } from '../custom-downtime-causes.js';
import { initHourlyReminderSettings, hourlyReminderSettingsAPI } from '../hourly-reminder-settings.js';
import { initHourlyReminder, hourlyReminderAPI } from '../hourly-reminder.js';
import { initPerformanceMonitor, performanceMonitorAPI } from '../performance-monitor.js';

/**
 * Configurer les chargeurs de modules événementiels
 */
export function setupModuleLoaders() {
  logger.info('[ModuleLoaders] Configuration des chargeurs...');
  
  // ====================================================================
  // 1. KPI Patches (ES6 modulaire)
  // ====================================================================
  eventBus.on('bootstrap:modules:kpi:load', async ({ dashboard }) => {
    const start = Date.now();
    logger.debug('[ModuleLoaders] Chargement KPI Patches (ES6)...');
    
    try {
      // Initialiser les patches KPI (applique patches + active correctifs)
      initKPIPatches();
      const duration = Date.now() - start;
      
      // API pour accès externe
      const kpiAPI = {
        forceUpdate: () => window.forceUpdateDisplays?.(),
        disableAutoUpdates: () => window.disableAutoUpdates?.(),
        enableAutoUpdates: (interval) => window.enableAutoUpdates?.(interval),
        showTimersStatus: () => window.showTimersStatus?.()
      };
      
      eventBus.emitSync('bootstrap:module:loaded', {
        module: 'kpi',
        duration,
        result: true,
        api: kpiAPI
      });
      
      logger.success(`✅ [ModuleLoaders] KPI Patches ES6 appliqués (${duration}ms)`);
    } catch (error) {
      logger.error('[ModuleLoaders] Erreur KPI Patches:', error);
      eventBus.emitSync('bootstrap:module:error', {
        module: 'kpi',
        error
      });
    }
  });
  
  // ====================================================================
  // 2. Empty Fields Patch (ES6 modulaire)
  // ====================================================================
  eventBus.on('bootstrap:modules:emptyfields:load', async ({ dashboard }) => {
    const start = Date.now();
    logger.debug('[ModuleLoaders] Chargement Empty Fields Patch (ES6)...');
    
    try {
      // Initialiser le patch empty fields
      const fixer = initEmptyFieldsPatch();
      const duration = Date.now() - start;
      
      // API pour accès externe
      const emptyFieldsAPI = {
        fix: () => {
          if (window.emptyFieldsFixer) {
            window.emptyFieldsFixer.refreshTable();
            return document.querySelectorAll('input[type="number"]').length;
          }
          return 0;
        },
        getInstance: () => window.emptyFieldsFixer
      };
      
      eventBus.emitSync('bootstrap:module:loaded', {
        module: 'emptyfields',
        duration,
        result: true,
        api: emptyFieldsAPI
      });
      
      logger.success(`✅ [ModuleLoaders] Empty Fields Patch ES6 appliqué (${duration}ms)`);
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
  // 7. Double Zero Persistence (ES6 modulaire)
  // ====================================================================
  eventBus.on('bootstrap:modules:doublezeropersistence:load', async () => {
    const start = Date.now();
    logger.debug('[ModuleLoaders] Chargement Double Zero Persistence (ES6)...');
    
    try {
      const result = initDoubleZeroPersistence();
      const duration = Date.now() - start;
      
      eventBus.emitSync('bootstrap:module:loaded', {
        module: 'doublezeropersistence',
        duration,
        result: true,
        api: doubleZeroPersistenceAPI
      });
      
      logger.success(`✅ [ModuleLoaders] Double Zero Persistence ES6 initialisé (${duration}ms)`);
    } catch (error) {
      logger.error('[ModuleLoaders] Erreur Double Zero Persistence:', error);
      eventBus.emitSync('bootstrap:module:error', {
        module: 'doublezeropersistence',
        error
      });
    }
  });
  
  // ====================================================================
  // 8. Custom Downtime Causes (ES6 modulaire)
  // ====================================================================
  eventBus.on('bootstrap:modules:customdowntimecauses:load', async () => {
    const start = Date.now();
    logger.debug('[ModuleLoaders] Chargement Custom Downtime Causes (ES6)...');
    
    try {
      const result = initCustomDowntimeCauses();
      const duration = Date.now() - start;
      
      eventBus.emitSync('bootstrap:module:loaded', {
        module: 'customdowntimecauses',
        duration,
        result: true,
        api: customDowntimeCausesAPI
      });
      
      logger.success(`✅ [ModuleLoaders] Custom Downtime Causes ES6 initialisé (${duration}ms)`);
    } catch (error) {
      logger.error('[ModuleLoaders] Erreur Custom Downtime Causes:', error);
      eventBus.emitSync('bootstrap:module:error', {
        module: 'customdowntimecauses',
        error
      });
    }
  });
  
  // ====================================================================
  // 9. Hourly Reminder Settings (ES6 modulaire)
  // ====================================================================
  eventBus.on('bootstrap:modules:hourlysettings:load', async () => {
    const start = Date.now();
    logger.debug('[ModuleLoaders] Chargement Hourly Reminder Settings (ES6)...');
    
    try {
      const result = initHourlyReminderSettings();
      const duration = Date.now() - start;
      
      eventBus.emitSync('bootstrap:module:loaded', {
        module: 'hourlysettings',
        duration,
        result: true,
        api: hourlyReminderSettingsAPI
      });
      
      logger.success(`✅ [ModuleLoaders] Hourly Reminder Settings ES6 initialisé (${duration}ms)`);
    } catch (error) {
      logger.error('[ModuleLoaders] Erreur Hourly Reminder Settings:', error);
      eventBus.emitSync('bootstrap:module:error', {
        module: 'hourlysettings',
        error
      });
    }
  });
  
  // ====================================================================
  // 10. Hourly Reminder (ES6 modulaire)
  // ====================================================================
  eventBus.on('bootstrap:modules:hourlyreminder:load', async () => {
    const start = Date.now();
    logger.debug('[ModuleLoaders] Chargement Hourly Reminder (ES6)...');
    
    try {
      initHourlyReminder();
      const duration = Date.now() - start;
      
      eventBus.emitSync('bootstrap:module:loaded', {
        module: 'hourlyreminder',
        duration,
        result: true,
        api: hourlyReminderAPI
      });
      
      logger.success(`✅ [ModuleLoaders] Hourly Reminder ES6 initialisé (${duration}ms)`);
    } catch (error) {
      logger.error('[ModuleLoaders] Erreur Hourly Reminder:', error);
      eventBus.emitSync('bootstrap:module:error', {
        module: 'hourlyreminder',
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
  
  // ====================================================================
  // 11. Performance Monitor (ES6 modulaire)
  // ====================================================================
  eventBus.on('bootstrap:modules:performancemonitor:load', async () => {
    const start = Date.now();
    logger.debug('[ModuleLoaders] Chargement Performance Monitor (ES6)...');
    
    try {
      initPerformanceMonitor();
      const duration = Date.now() - start;
      
      eventBus.emitSync('bootstrap:module:loaded', {
        module: 'performancemonitor',
        duration,
        result: true,
        api: performanceMonitorAPI
      });
      
      logger.success(`✅ [ModuleLoaders] Performance Monitor ES6 initialisé (${duration}ms)`);
    } catch (error) {
      logger.error('[ModuleLoaders] Erreur Performance Monitor:', error);
      eventBus.emitSync('bootstrap:module:error', { module: 'performancemonitor', error });
    }
  });
  
  logger.success('✅ [ModuleLoaders] 11 chargeurs configurés');
}

/**
 * Obtenir la liste des APIs des modules chargés
 * Note: kpiAPI et emptyFieldsAPI sont maintenant créés dynamiquement
 * dans les event handlers lors du chargement des modules
 */
export function getModuleAPIs() {
  return {
    kpi: {
      forceUpdate: () => window.forceUpdateDisplays?.(),
      disableAutoUpdates: () => window.disableAutoUpdates?.(),
      enableAutoUpdates: (interval) => window.enableAutoUpdates?.(interval),
      showTimersStatus: () => window.showTimersStatus?.()
    },
    emptyFields: {
      fix: () => {
        if (window.emptyFieldsFixer) {
          window.emptyFieldsFixer.refreshTable();
          return document.querySelectorAll('input[type="number"]').length;
        }
        return 0;
      },
      getInstance: () => window.emptyFieldsFixer
    },
    realtimeSync: realtimeSyncAPI,
    autoCopy: autoCopyAPI,
    productionChart: productionChartAPI,
    cosmeticChat: cosmeticChatAPI,
    doubleZeroPersistence: doubleZeroPersistenceAPI,
    customDowntimeCauses: customDowntimeCausesAPI,
    hourlyReminderSettings: hourlyReminderSettingsAPI,
    hourlyReminder: hourlyReminderAPI,
    performanceMonitor: performanceMonitorAPI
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
