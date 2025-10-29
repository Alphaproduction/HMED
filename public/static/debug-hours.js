// Script de diagnostic pour le bug 349-364
logger.info('🔍 DEBUG HOURS - Script chargé');

// Attendre que le DOM soit chargé
window.addEventListener('DOMContentLoaded', async () => {
  logger.info('🔍 DOM chargé, début du diagnostic');
  
  // Attendre 2 secondes pour que le dashboard se charge
  await new Promise(resolve => setTimeout(resolve, 2000));
  
  // 1. Vérifier ce que l'API retourne
  const today = new Date().toISOString().split('T')[0];
  logger.debug('🔍 Chargement données pour:', today);
  
  try {
    const response = await fetch(`/api/production/${today}`);
    const data = await response.json();
    
    logger.debug('🔍 API Response:', data);
    logger.debug('🔍 Nombre de lignes:', data.data?.length || 0);
    
    if (data.data && data.data.length > 0) {
      logger.debug('🔍 Première ligne:', data.data[0]);
      logger.debug('🔍 Type de hour:', typeof data.data[0].hour);
      logger.debug('🔍 Valeur de hour:', data.data[0].hour);
      logger.debug('🔍 Valeur de id:', data.data[0].id);
    }
  } catch (err) {
    logger.error('🔍 Erreur API:', err);
  }
  
  // 2. Vérifier ce qui est affiché dans le tableau
  const tbody = document.getElementById('productionTableBody');
  if (tbody) {
    const rows = tbody.querySelectorAll('tr');
    logger.debug('🔍 Nombre de lignes dans le tableau:', rows.length);
    
    if (rows.length > 0) {
      const firstRow = rows[0];
      const hourCell = firstRow.querySelector('.modern-hour-cell');
      const hourTime = firstRow.querySelector('.hour-time');
      
      logger.debug('🔍 Première ligne HTML:', firstRow.outerHTML.substring(0, 200));
      logger.debug('🔍 data-hour:', firstRow.dataset.hour);
      logger.debug('🔍 data-id:', firstRow.dataset.id);
      logger.debug('🔍 Contenu hour-time:', hourTime?.textContent);
      
      // Afficher toutes les heures visibles
      rows.forEach((row, index) => {
        const ht = row.querySelector('.hour-time');
        if (ht && index < 5) {
          logger.debug(`🔍 Ligne ${index}: hour-time="${ht.textContent}", data-hour="${row.dataset.hour}", data-id="${row.dataset.id}"`);
        }
      });
    }
  } else {
    logger.debug('🔍 Tableau introuvable !');
  }
  
  // 3. Vérifier generateAllHours
  if (window.dashboard && typeof window.dashboard.generateAllHours === 'function') {
    const allHours = window.dashboard.generateAllHours();
    logger.debug('🔍 generateAllHours() retourne:', allHours);
  }
});
