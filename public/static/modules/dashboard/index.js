/**
 * 📦 DASHBOARD MODULE - Point d'entrée
 * 
 * @version 1.1.0 - v3.2.0
 * @date 2025-10-30
 * 
 * CHANGELOG v1.1.0:
 * - Intégration du module AIC Report événementiel
 * - Initialisation automatique après wrapping du dashboard
 */

// 🔧 v3.5.1: Logger accessible via window.logger (chargé en mode synchrone)
const logger = window.logger;

export { wrapDashboardWithEvents, exposeDashboardAPI } from './dashboard-wrapper.js';
export { setupDashboardEvents } from './dashboard-events.js';

// Fonction d'initialisation complète
export async function initDashboardModule(dashboardInstance) {
  logger.info('[DashboardModule v1.1.0] Initialisation...');
  
  const { wrapDashboardWithEvents, exposeDashboardAPI } = await import('./dashboard-wrapper.js');
  const { setupDashboardEvents } = await import('./dashboard-events.js');
  
  // 1. Setup event handlers
  setupDashboardEvents();
  
  // 2. Wrapper l'instance legacy
  const wrappedDashboard = wrapDashboardWithEvents(dashboardInstance);
  
  // 3. Exposer l'API
  const api = exposeDashboardAPI(wrappedDashboard);
  
  // ====================================================================
  // 🆕 v1.1.0: Initialiser le module AIC Report
  // ====================================================================
  logger.info('[DashboardModule v1.1.0] Initialisation module AIC Report...');
  
  try {
    const { initAICReportModule } = await import('../aic-report/index.js');
    const { dashboard: dashboardWithAIC, api: aicAPI } = await initAICReportModule(wrappedDashboard);
    
    // Combiner les APIs
    const combinedAPI = {
      ...api,
      aicReport: aicAPI
    };
    
    logger.success('[DashboardModule v1.1.0] Module AIC Report intégré');
    
    return {
      dashboard: dashboardWithAIC,
      api: combinedAPI
    };
    
  } catch (error) {
    logger.error('[DashboardModule v1.1.0] Erreur initialisation AIC Report:', error);
    
    // Fallback: retourner sans AIC Report
    logger.warn('[DashboardModule v1.1.0] Fallback: Dashboard sans AIC Report');
    return {
      dashboard: wrappedDashboard,
      api
    };
  }
}

export default initDashboardModule;
