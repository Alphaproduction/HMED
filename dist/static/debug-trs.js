/**
 * DEBUG TRS/TRG - Script de débogage pour identifier pourquoi les compteurs ne bougent pas
 * Version 1.0.0
 */

console.log('🔍 [DEBUG-TRS] Script de débogage chargé');

// Intercepter l'appel à updateTRSGauges
if (window.dashboard) {
  const originalUpdateTRSGauges = window.dashboard.updateTRSGauges.bind(window.dashboard);
  
  window.dashboard.updateTRSGauges = function(tableData) {
    console.log('🔍 [DEBUG-TRS] updateTRSGauges appelé !');
    console.log('📊 [DEBUG-TRS] Données reçues:', tableData);
    console.log('📊 [DEBUG-TRS] Nombre de lignes:', tableData ? tableData.length : 0);
    
    if (tableData && tableData.length > 0) {
      console.log('📊 [DEBUG-TRS] Première ligne:', tableData[0]);
      console.log('📊 [DEBUG-TRS] Objectif horaire:', window.dashboard.getCurrentHourlyTarget());
    }
    
    // Appeler la fonction originale
    const result = originalUpdateTRSGauges(tableData);
    
    console.log('✅ [DEBUG-TRS] updateTRSGauges terminé');
    
    return result;
  };
  
  console.log('✅ [DEBUG-TRS] Interception de updateTRSGauges configurée');
} else {
  console.error('❌ [DEBUG-TRS] window.dashboard non disponible !');
}

// Vérifier les éléments DOM
setTimeout(() => {
  const trsValue = document.getElementById('trsValue');
  const trgValue = document.getElementById('trgValue');
  const availabilityValue = document.getElementById('availabilityValue');
  const performanceValue = document.getElementById('performanceValue');
  const qualityValue = document.getElementById('qualityValue');
  
  console.log('🔍 [DEBUG-TRS] Éléments DOM:');
  console.log('  - trsValue:', trsValue ? trsValue.textContent : 'NOT FOUND');
  console.log('  - trgValue:', trgValue ? trgValue.textContent : 'NOT FOUND');
  console.log('  - availabilityValue:', availabilityValue ? availabilityValue.textContent : 'NOT FOUND');
  console.log('  - performanceValue:', performanceValue ? performanceValue.textContent : 'NOT FOUND');
  console.log('  - qualityValue:', qualityValue ? qualityValue.textContent : 'NOT FOUND');
  
  const trsGauge = document.querySelector('.trs-progress');
  const trgGauge = document.querySelector('.trg-progress');
  
  console.log('🔍 [DEBUG-TRS] Jauges SVG:');
  console.log('  - trs-progress:', trsGauge ? 'FOUND' : 'NOT FOUND');
  console.log('  - trg-progress:', trgGauge ? 'FOUND' : 'NOT FOUND');
  
  if (trsGauge) {
    console.log('  - trs stroke-dashoffset:', trsGauge.style.strokeDashoffset);
  }
  if (trgGauge) {
    console.log('  - trg stroke-dashoffset:', trgGauge.style.strokeDashoffset);
  }
}, 2000);

// Ajouter un bouton de test
setTimeout(() => {
  const testBtn = document.createElement('button');
  testBtn.textContent = '🔍 Test TRS/TRG';
  testBtn.className = 'bg-purple-500 hover:bg-purple-600 text-white px-3 py-2 rounded-lg text-sm flex items-center gap-2';
  testBtn.style.cssText = 'position: fixed; bottom: 20px; right: 20px; z-index: 9999;';
  testBtn.onclick = () => {
    console.log('🧪 [DEBUG-TRS] Test manuel déclenché');
    
    if (window.dashboard) {
      const tableData = window.dashboard.getTableData();
      console.log('📊 [DEBUG-TRS] Données tableau:', tableData);
      
      window.dashboard.updateAllDashboardTools();
      console.log('✅ [DEBUG-TRS] updateAllDashboardTools() appelé');
    }
  };
  
  document.body.appendChild(testBtn);
  console.log('✅ [DEBUG-TRS] Bouton de test ajouté en bas à droite');
}, 3000);
