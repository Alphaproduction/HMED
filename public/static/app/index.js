/**
 * 🚀 APP ENTRY POINT v9.2.5
 * Point d'entrée modulaire de l'application
 * Phase 2.1-2.3 COMPLÉTÉE
 * 
 * ARCHITECTURE:
 * ✅ Utilitaires extraits (logger, date-helpers)
 * ✅ Dashboard core extrait (dashboard.js)
 * ✅ Modules déjà séparés (production-calculations, etc.)
 */

console.log('📦 [APP v9.2.5] Chargement modulaire...');

// Import des utilitaires
import { logger } from './utils/logger.js';
import * as DateHelpers from './utils/date-helpers.js';

// Import de la classe Dashboard
import { ProductionDashboard } from './core/dashboard.js';

// Exposer globalement pour compatibilité avec app.js ancien
window.logger = logger;
window.getLocalDateString = DateHelpers.getLocalDateString;
window.safeParseValue = DateHelpers.safeParseValue;
window.toNumber = DateHelpers.toNumber;

// Initialiser l'application
logger.info('🚀 [APP v9.2.5] Architecture modulaire Phase 2 complétée');
logger.info('📦 [Modules] Utilitaires + Dashboard core extraits');

// Charger le reste de app.js (configurations, event listeners, etc.)
// Note: app.js contient encore le code de setup mais Dashboard est maintenant modulaire
import('../app.js').then(() => {
  logger.info('✅ [APP] Configuration chargée');
  
  // Créer instance Dashboard
  if (!window.dashboard) {
    window.dashboard = new ProductionDashboard();
    window.Dashboard = ProductionDashboard;
  }
  
  // Émettre événement app prête
  window.dispatchEvent(new CustomEvent('app-ready', {
    detail: { version: AppConfig.version }
  }));
  
  logger.info('✅ [APP] Application prête');
}).catch(error => {
  logger.error('❌ [APP] Erreur chargement:', error);
});

// Configuration de l'application
export const AppConfig = {
  version: '9.2.5',
  phase: '2.3-completed',
  modules: {
    dashboard: true,
    productionSync: true,
    chartManager: true,
    logger: true,
    dateHelpers: true
  }
};

export { logger, DateHelpers, ProductionDashboard };
