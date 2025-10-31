/**
 * 📊 AIC REPORT MODULE - Point d'entrée
 * Module événementiel pour les rapports AIC
 * 
 * @version 1.0.0 - v3.2.0
 * @date 2025-10-30
 * 
 * ARCHITECTURE:
 * - Wrapper événementiel (émet des événements lors de génération de rapports)
 * - Gestionnaires d'événements (réagit aux événements)
 * - 100% rétrocompatible avec le code legacy
 * 
 * UTILISATION:
 * import { initAICReportModule } from './modules/aic-report/index.js';
 * const { dashboard, api } = await initAICReportModule(dashboardInstance);
 */

// 🔧 v3.5.1: Logger accessible via window.logger
const logger = window.logger;
import { wrapAICReportMethods, verifyAICReportMethods } from './aic-report-wrapper.js';
import { setupAICReportEvents } from './aic-report-events.js';
import { initAICReport } from '../aic-report.js';

/**
 * Initialiser le module AIC Report avec architecture événementielle
 * 
 * @param {ProductionDashboard} dashboardInstance - Instance du dashboard
 * @returns {Promise<Object>} - { dashboard, api }
 */
export async function initAICReportModule(dashboardInstance) {
  logger.info('📊 [v3.2.0] Initialisation module AIC Report...');
  
  try {
    // ====================================================================
    // ÉTAPE 1: Initialiser le module legacy (attache les méthodes prototype)
    // ====================================================================
    logger.info('📎 [v3.2.0] Initialisation module legacy AIC Report...');
    initAICReport();
    
    // Vérifier que toutes les méthodes sont attachées
    const allMethodsPresent = verifyAICReportMethods(dashboardInstance);
    
    if (!allMethodsPresent) {
      throw new Error('❌ Méthodes AIC Report manquantes après initialisation');
    }
    
    logger.success('✅ [v3.2.0] Module legacy AIC Report initialisé');
    
    // ====================================================================
    // ÉTAPE 2: Wrapper les méthodes avec événements
    // ====================================================================
    logger.info('🎁 [v3.2.0] Wrapping méthodes AIC Report avec événements...');
    const wrappedDashboard = wrapAICReportMethods(dashboardInstance);
    logger.success('✅ [v3.2.0] Méthodes AIC Report wrappées');
    
    // ====================================================================
    // ÉTAPE 3: Configurer les gestionnaires d'événements
    // ====================================================================
    logger.info('📡 [v3.2.0] Configuration gestionnaires d\'événements AIC...');
    setupAICReportEvents();
    logger.success('✅ [v3.2.0] Gestionnaires d\'événements configurés');
    
    // ====================================================================
    // ÉTAPE 4: Créer l'API publique
    // ====================================================================
    const aicReportAPI = {
      // Méthodes wrapper
      generateReport: () => wrappedDashboard.generateAICReport(),
      downloadPDF: () => wrappedDashboard.downloadReportPDF(),
      emailReport: () => wrappedDashboard.emailReport(),
      printReport: () => wrappedDashboard.printReport(),
      
      // Méthodes utilitaires
      getProductionData: () => wrappedDashboard.getProductionDataForReport(),
      calculateKPIs: (data) => wrappedDashboard.calculateReportKPIs(data),
      
      // Métadonnées
      version: '1.0.0',
      mode: 'event-driven'
    };
    
    // ====================================================================
    // ÉTAPE 5: Exposer globalement pour backward compatibility
    // ====================================================================
    if (typeof window !== 'undefined') {
      window.aicReportAPI = aicReportAPI;
      logger.info('🌍 [v3.2.0] API AIC Report exposée: window.aicReportAPI');
    }
    
    logger.success('✅ [v3.2.0] Module AIC Report initialisé avec succès');
    logger.info('📊 [v3.2.0] Mode: Event-Driven (wrapper + listeners)');
    
    return {
      dashboard: wrappedDashboard,
      api: aicReportAPI
    };
    
  } catch (error) {
    logger.error('❌ [v3.2.0] Erreur initialisation module AIC Report:', error);
    throw error;
  }
}

/**
 * API publique du module
 */
export const aicReportModuleAPI = {
  init: initAICReportModule,
  version: '1.0.0'
};

// Exposer globalement pour debug
if (typeof window !== 'undefined') {
  window.aicReportModuleAPI = aicReportModuleAPI;
  console.log('📊 [AICReportModule] API disponible: window.aicReportModuleAPI');
}

export default initAICReportModule;
