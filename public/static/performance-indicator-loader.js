/**
 * Performance Indicator Loader
 * Expose globally after loading the module
 */

import('./modules/performance-indicator.js').then(module => {
  window.analyzePerformance = module.analyzePerformance;
  window.PERFORMANCE_LEVELS = module.PERFORMANCE_LEVELS;
  window.isPerformanceLow = module.isPerformanceLow; // ✅ Fix: Expose isPerformanceLow
  window.performanceIndicatorLoaded = true;
  logger.info('✅ [v2.3.0] Performance Indicator chargé et disponible globalement');
}).catch(err => {
  logger.error('❌ Erreur chargement performance-indicator:', err);
  window.performanceIndicatorLoaded = false;
});
