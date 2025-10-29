/**
 * DEBUG TRS/TRG - Script de débogage pour identifier pourquoi les compteurs ne bougent pas
 * Version 1.0.0
 */

logger.info('🔍 [DEBUG-TRS] Script de débogage chargé');

// Intercepter l'appel à updateTRSGauges
if (window.dashboard) {
  const originalUpdateTRSGauges = window.dashboard.updateTRSGauges.bind(window.dashboard);
  
  window.dashboard.updateTRSGauges = function(tableData) {
    logger.debug('🔍 [DEBUG-TRS] updateTRSGauges appelé !');
    logger.debug('📊 [DEBUG-TRS] Données reçues:', tableData);
    logger.debug('📊 [DEBUG-TRS] Nombre de lignes:', tableData ? tableData.length : 0);
    
    if (tableData && tableData.length > 0) {
      logger.debug('📊 [DEBUG-TRS] Première ligne:', tableData[0]);
      logger.debug('📊 [DEBUG-TRS] Objectif horaire:', window.dashboard.getCurrentHourlyTarget());
    }
    
    // Appeler la fonction originale
    const result = originalUpdateTRSGauges(tableData);
    
    logger.info('✅ [DEBUG-TRS] updateTRSGauges terminé');
    
    return result;
  };
  
  logger.info('✅ [DEBUG-TRS] Interception de updateTRSGauges configurée');
} else {
  logger.error('❌ [DEBUG-TRS] window.dashboard non disponible !');
}

// Vérifier les éléments DOM
setTimeout(() => {
  const trsValue = document.getElementById('trsValue');
  const trgValue = document.getElementById('trgValue');
  const availabilityValue = document.getElementById('availabilityValue');
  const performanceValue = document.getElementById('performanceValue');
  const qualityValue = document.getElementById('qualityValue');
  
  logger.debug('🔍 [DEBUG-TRS] Éléments DOM:');
  logger.error('  - trsValue:', trsValue ? trsValue.textContent : 'NOT FOUND');
  logger.error('  - trgValue:', trgValue ? trgValue.textContent : 'NOT FOUND');
  logger.error('  - availabilityValue:', availabilityValue ? availabilityValue.textContent : 'NOT FOUND');
  logger.error('  - performanceValue:', performanceValue ? performanceValue.textContent : 'NOT FOUND');
  logger.error('  - qualityValue:', qualityValue ? qualityValue.textContent : 'NOT FOUND');
  
  const trsGauge = document.querySelector('.trs-progress');
  const trgGauge = document.querySelector('.trg-progress');
  
  logger.debug('🔍 [DEBUG-TRS] Jauges SVG:');
  logger.error('  - trs-progress:', trsGauge ? 'FOUND' : 'NOT FOUND');
  logger.error('  - trg-progress:', trgGauge ? 'FOUND' : 'NOT FOUND');
  
  if (trsGauge) {
    logger.debug('  - trs stroke-dashoffset:', trsGauge.style.strokeDashoffset);
  }
  if (trgGauge) {
    logger.debug('  - trg stroke-dashoffset:', trgGauge.style.strokeDashoffset);
  }
}, 2000);

// Ajouter un bouton de test
setTimeout(() => {
  const testBtn = document.createElement('button');
  testBtn.textContent = '🔍 Test TRS/TRG';
  testBtn.className = 'bg-purple-500 hover:bg-purple-600 text-white px-3 py-2 rounded-lg text-sm flex items-center gap-2';
  testBtn.style.cssText = 'position: fixed; bottom: 20px; right: 20px; z-index: 9999;';
  testBtn.onclick = () => {
    logger.debug('🧪 [DEBUG-TRS] Test manuel déclenché');
    
    if (window.dashboard) {
      const tableData = window.dashboard.getTableData();
      logger.debug('📊 [DEBUG-TRS] Données tableau:', tableData);
      
      window.dashboard.updateAllDashboardTools();
      logger.info('✅ [DEBUG-TRS] updateAllDashboardTools() appelé');
    }
  };
  
  document.body.appendChild(testBtn);
  logger.info('✅ [DEBUG-TRS] Bouton de test ajouté en bas à droite');
}, 3000);
