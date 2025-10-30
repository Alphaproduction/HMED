/**
 * 📦 DASHBOARD MODULE - Point d'entrée
 * 
 * @version 1.0.0
 * @date 2025-10-30
 */

export { wrapDashboardWithEvents, exposeDashboardAPI } from './dashboard-wrapper.js';
export { setupDashboardEvents } from './dashboard-events.js';

// Fonction d'initialisation complète
export async function initDashboardModule(dashboardInstance) {
  const { wrapDashboardWithEvents, exposeDashboardAPI } = await import('./dashboard-wrapper.js');
  const { setupDashboardEvents } = await import('./dashboard-events.js');
  
  // 1. Setup event handlers
  setupDashboardEvents();
  
  // 2. Wrapper l'instance legacy
  const wrappedDashboard = wrapDashboardWithEvents(dashboardInstance);
  
  // 3. Exposer l'API
  const api = exposeDashboardAPI(wrappedDashboard);
  
  return {
    dashboard: wrappedDashboard,
    api
  };
}

export default initDashboardModule;
