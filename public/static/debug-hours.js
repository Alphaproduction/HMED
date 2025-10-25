// Script de diagnostic pour le bug 349-364
console.log('🔍 DEBUG HOURS - Script chargé');

// Attendre que le DOM soit chargé
window.addEventListener('DOMContentLoaded', async () => {
  console.log('🔍 DOM chargé, début du diagnostic');
  
  // Attendre 2 secondes pour que le dashboard se charge
  await new Promise(resolve => setTimeout(resolve, 2000));
  
  // 1. Vérifier ce que l'API retourne
  const today = new Date().toISOString().split('T')[0];
  console.log('🔍 Chargement données pour:', today);
  
  try {
    const response = await fetch(`/api/production/${today}`);
    const data = await response.json();
    
    console.log('🔍 API Response:', data);
    console.log('🔍 Nombre de lignes:', data.data?.length || 0);
    
    if (data.data && data.data.length > 0) {
      console.log('🔍 Première ligne:', data.data[0]);
      console.log('🔍 Type de hour:', typeof data.data[0].hour);
      console.log('🔍 Valeur de hour:', data.data[0].hour);
      console.log('🔍 Valeur de id:', data.data[0].id);
    }
  } catch (err) {
    console.error('🔍 Erreur API:', err);
  }
  
  // 2. Vérifier ce qui est affiché dans le tableau
  const tbody = document.getElementById('productionTableBody');
  if (tbody) {
    const rows = tbody.querySelectorAll('tr');
    console.log('🔍 Nombre de lignes dans le tableau:', rows.length);
    
    if (rows.length > 0) {
      const firstRow = rows[0];
      const hourCell = firstRow.querySelector('.modern-hour-cell');
      const hourTime = firstRow.querySelector('.hour-time');
      
      console.log('🔍 Première ligne HTML:', firstRow.outerHTML.substring(0, 200));
      console.log('🔍 data-hour:', firstRow.dataset.hour);
      console.log('🔍 data-id:', firstRow.dataset.id);
      console.log('🔍 Contenu hour-time:', hourTime?.textContent);
      
      // Afficher toutes les heures visibles
      rows.forEach((row, index) => {
        const ht = row.querySelector('.hour-time');
        if (ht && index < 5) {
          console.log(`🔍 Ligne ${index}: hour-time="${ht.textContent}", data-hour="${row.dataset.hour}", data-id="${row.dataset.id}"`);
        }
      });
    }
  } else {
    console.error('🔍 Tableau introuvable !');
  }
  
  // 3. Vérifier generateAllHours
  if (window.dashboard && typeof window.dashboard.generateAllHours === 'function') {
    const allHours = window.dashboard.generateAllHours();
    console.log('🔍 generateAllHours() retourne:', allHours);
  }
});
