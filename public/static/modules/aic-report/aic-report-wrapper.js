/**
 * 📊 AIC REPORT WRAPPER - Architecture Événementielle
 * Wraps legacy aic-report.js methods with event emissions
 * 
 * @version 1.0.0 - v3.2.0
 * @date 2025-10-30
 * 
 * OBJECTIF:
 * - Éliminer le monkey-patching de ProductionDashboard.prototype
 * - Émettre des événements lors de la génération de rapports
 * - Maintenir 100% de rétrocompatibilité
 */

import { eventBus } from '../../core/event-bus.js';
import { EVENTS } from '../../core/event-registry.js';
import { appContext } from '../../core/app-context.js';
// 🔧 v3.5.1: Logger accessible via window.logger
const logger = window.logger;

/**
 * Wrapper pour les méthodes de rapport AIC
 * Intercepte les appels et émet des événements
 * 
 * @param {ProductionDashboard} dashboardInstance - Instance du dashboard
 * @returns {ProductionDashboard} - Instance avec méthodes wrappées
 */
export function wrapAICReportMethods(dashboardInstance) {
  logger.info('[AICReportWrapper] Wrapping AIC report methods...');
  
  // ====================================================================
  // 1. WRAPPER: generateAICReport()
  // ====================================================================
  const originalGenerateAICReport = dashboardInstance.generateAICReport;
  dashboardInstance.generateAICReport = async function(...args) {
    logger.info('📊 [v3.2.0] Génération rapport AIC...');
    
    // Émettre événement START
    eventBus.emitSync(EVENTS.REPORT.AIC_GENERATE_START, {
      date: this.currentDate,
      team: this.currentTeam,
      timestamp: Date.now()
    });
    
    try {
      // Appeler méthode originale
      const result = await originalGenerateAICReport.apply(this, args);
      
      // Émettre événement SUCCESS
      eventBus.emitSync(EVENTS.REPORT.AIC_GENERATE_SUCCESS, {
        date: this.currentDate,
        team: this.currentTeam,
        timestamp: Date.now()
      });
      
      logger.success('✅ [v3.2.0] Rapport AIC généré avec succès');
      return result;
      
    } catch (error) {
      // Émettre événement ERROR
      eventBus.emitSync(EVENTS.REPORT.AIC_GENERATE_ERROR, {
        error,
        date: this.currentDate,
        team: this.currentTeam
      });
      
      logger.error('❌ [v3.2.0] Erreur génération rapport AIC:', error);
      throw error;
    }
  };
  
  // ====================================================================
  // 2. WRAPPER: downloadReportPDF()
  // ====================================================================
  const originalDownloadReportPDF = dashboardInstance.downloadReportPDF;
  dashboardInstance.downloadReportPDF = async function(...args) {
    logger.info('🖨️ [v3.2.0] Export PDF...');
    
    // Émettre événement START
    eventBus.emitSync(EVENTS.REPORT.PDF_EXPORT_START, {
      date: this.currentDate,
      timestamp: Date.now()
    });
    
    try {
      // Appeler méthode originale
      const result = await originalDownloadReportPDF.apply(this, args);
      
      // Émettre événement SUCCESS
      eventBus.emitSync(EVENTS.REPORT.PDF_EXPORT_SUCCESS, {
        date: this.currentDate,
        timestamp: Date.now()
      });
      
      logger.success('✅ [v3.2.0] Export PDF réussi');
      return result;
      
    } catch (error) {
      // Émettre événement ERROR
      eventBus.emitSync(EVENTS.REPORT.PDF_EXPORT_ERROR, {
        error,
        date: this.currentDate
      });
      
      logger.error('❌ [v3.2.0] Erreur export PDF:', error);
      throw error;
    }
  };
  
  // ====================================================================
  // 3. WRAPPER: getProductionDataForReport()
  // ====================================================================
  const originalGetProductionDataForReport = dashboardInstance.getProductionDataForReport;
  dashboardInstance.getProductionDataForReport = function(...args) {
    logger.info('📊 [v3.2.0] Récupération données production pour rapport...');
    
    // Émettre événement DATA_REQUESTED
    eventBus.emitSync(EVENTS.REPORT.DATA_REQUESTED, {
      date: this.currentDate,
      team: this.currentTeam
    });
    
    // Appeler méthode originale
    const result = originalGetProductionDataForReport.apply(this, args);
    
    logger.info(`✅ [v3.2.0] ${result.length} lignes de production récupérées`);
    return result;
  };
  
  // ====================================================================
  // 4. WRAPPER: calculateReportKPIs()
  // ====================================================================
  const originalCalculateReportKPIs = dashboardInstance.calculateReportKPIs;
  dashboardInstance.calculateReportKPIs = function(productionData) {
    logger.info('📊 [v3.2.0] Calcul KPIs rapport...');
    
    // Appeler méthode originale
    const kpis = originalCalculateReportKPIs.call(this, productionData);
    
    // Émettre événement KPI_UPDATED avec les KPIs calculés
    eventBus.emitSync(EVENTS.KPI.UPDATED, {
      kpis,
      context: 'aic-report',
      timestamp: Date.now()
    });
    
    logger.info('✅ [v3.2.0] KPIs calculés:', {
      trs: kpis.trs,
      trg: kpis.trg,
      trq: kpis.trq
    });
    
    return kpis;
  };
  
  // ====================================================================
  // 5. WRAPPER: generateReportChart()
  // ====================================================================
  const originalGenerateReportChart = dashboardInstance.generateReportChart;
  dashboardInstance.generateReportChart = async function(...args) {
    logger.info('📈 [v3.2.0] Génération graphique rapport...');
    
    try {
      // Appeler méthode originale
      const result = await originalGenerateReportChart.apply(this, args);
      
      // Émettre événement CHART_UPDATED
      eventBus.emitSync(EVENTS.CHART.UPDATED, {
        chartId: 'reportProductionChart',
        context: 'aic-report',
        timestamp: Date.now()
      });
      
      logger.success('✅ [v3.2.0] Graphique rapport créé');
      return result;
      
    } catch (error) {
      logger.error('❌ [v3.2.0] Erreur génération graphique:', error);
      throw error;
    }
  };
  
  logger.success('✅ [AICReportWrapper] 5 méthodes AIC wrappées avec événements');
  return dashboardInstance;
}

/**
 * Vérifier si toutes les méthodes AIC existent
 * @param {ProductionDashboard} dashboardInstance
 * @returns {boolean}
 */
export function verifyAICReportMethods(dashboardInstance) {
  const requiredMethods = [
    'generateAICReport',
    'downloadReportPDF',
    'getProductionDataForReport',
    'calculateReportKPIs',
    'generateReportChart',
    'generateReportContent',
    'emailReport',
    'printReport'
  ];
  
  const missing = [];
  requiredMethods.forEach(method => {
    if (typeof dashboardInstance[method] !== 'function') {
      missing.push(method);
    }
  });
  
  if (missing.length > 0) {
    logger.error('❌ Méthodes AIC manquantes:', missing);
    return false;
  }
  
  logger.success(`✅ Toutes les ${requiredMethods.length} méthodes AIC présentes`);
  return true;
}

/**
 * API publique
 */
export const aicReportWrapperAPI = {
  wrap: wrapAICReportMethods,
  verify: verifyAICReportMethods,
  version: '1.0.0'
};
