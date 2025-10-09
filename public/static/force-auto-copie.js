// ====================================================================
// FORCE AUTO-COPIE - S'exécute en dernier et FORCE tout
// Version 2.0 - Inclut détection d'arrêts
// ====================================================================

(function() {
  console.log('🔥 FORCE AUTO-COPIE v2.0 - Activation forcée avec détection arrêts');
  
  function forceAutoSystem() {
    const tbody = document.getElementById('productionTableBody');
    if (!tbody) {
      console.log('⏳ Table pas prête, réessai dans 500ms...');
      setTimeout(forceAutoSystem, 500);
      return;
    }
    
    const rows = tbody.querySelectorAll('tr[data-hour]');
    if (rows.length === 0) {
      console.log('⏳ Aucune ligne, réessai dans 500ms...');
      setTimeout(forceAutoSystem, 500);
      return;
    }
    
    console.log(`🔥 FORÇAGE sur ${rows.length} lignes avec détection arrêts`);
    
    let successCount = 0;
    
    rows.forEach((row, index) => {
      const quantityInput = row.querySelector('[data-field="quantity_produced"]');
      const compliantInput = row.querySelector('[data-field="quantity_compliant"]');
      const rejectedInput = row.querySelector('[data-field="quantity_rejected"]');
      
      if (!quantityInput || !compliantInput) {
        console.warn(`⚠️ Ligne ${index}: inputs manquants`);
        return;
      }
      
      // Si rebuts n'est pas un input, le créer
      if (!rejectedInput || rejectedInput.tagName !== 'INPUT') {
        console.log(`🔧 Ligne ${index}: Conversion rebuts en input`);
        const cell = row.querySelector('td:nth-child(5)'); // 5ème colonne = rebuts
        if (cell) {
          const currentValue = cell.textContent.trim() || '0';
          cell.innerHTML = `<input type="number" 
                                   value="${currentValue}" 
                                   min="0" 
                                   class="rejected-input"
                                   data-field="quantity_rejected"
                                   style="width: 80px; padding: 4px; text-align: center;">`;
        }
      }
      
      // Récupérer à nouveau après modification
      const finalQuantity = row.querySelector('[data-field="quantity_produced"]');
      const finalCompliant = row.querySelector('[data-field="quantity_compliant"]');
      const finalRejected = row.querySelector('[data-field="quantity_rejected"]');
      
      if (!finalQuantity || !finalCompliant || !finalRejected) {
        console.warn(`⚠️ Ligne ${index}: inputs finaux manquants`);
        return;
      }
      
      // Supprimer TOUS les listeners existants en clonant
      const newQuantity = finalQuantity.cloneNode(true);
      const newCompliant = finalCompliant.cloneNode(true);
      const newRejected = finalRejected.cloneNode(true);
      
      finalQuantity.replaceWith(newQuantity);
      finalCompliant.replaceWith(newCompliant);
      finalRejected.replaceWith(newRejected);
      
      // Récupérer les nouveaux éléments
      const q = row.querySelector('[data-field="quantity_produced"]');
      const c = row.querySelector('[data-field="quantity_compliant"]');
      const r = row.querySelector('[data-field="quantity_rejected"]');
      
      // ✨ AUTO-COPIE: Qté Produite → Qté Conforme
      q.addEventListener('input', function() {
        c.value = q.value;
        
        // Auto-calcul rebuts
        const produced = parseInt(q.value) || 0;
        const compliant = parseInt(c.value) || 0;
        r.value = Math.max(0, produced - compliant);
        
        console.log(`✨ Ligne ${index}: ${produced} → ${compliant}, Rebuts: ${r.value}`);
        
        // 🚨 NOUVEAU: Mise à jour de la cellule heure (détection arrêt)
        if (window.dashboard && typeof window.dashboard.updateDynamicHourCell === 'function') {
          const hour = row.dataset.hour;
          if (hour) {
            window.dashboard.updateDynamicHourCell(row, hour);
            console.log(`🔔 Mise à jour cellule heure pour ${hour}`);
          }
        }
        
        // 🚨 NOUVEAU: Scanner les arrêts après saisie
        if (window.dashboard && typeof window.dashboard.scanAndBlinkDowntimes === 'function') {
          setTimeout(() => {
            window.dashboard.scanAndBlinkDowntimes();
            console.log(`🔍 Scan des arrêts déclenché`);
          }, 500);
        }
      });
      
      // ✨ AUTO-CALCUL: (Production - Conformes) → Rebuts
      c.addEventListener('input', function() {
        const produced = parseInt(q.value) || 0;
        const compliant = parseInt(c.value) || 0;
        r.value = Math.max(0, produced - compliant);
        
        console.log(`✨ Ligne ${index}: Rebuts = ${produced} - ${compliant} = ${r.value}`);
        
        // 🚨 NOUVEAU: Mise à jour de la cellule heure
        if (window.dashboard && typeof window.dashboard.updateDynamicHourCell === 'function') {
          const hour = row.dataset.hour;
          if (hour) {
            window.dashboard.updateDynamicHourCell(row, hour);
          }
        }
      });
      
      successCount++;
    });
    
    console.log(`✅ AUTO-COPIE FORCÉE sur ${successCount}/${rows.length} lignes`);
    console.log(`🔔 Détection d'arrêts activée (updateDynamicHourCell + scanAndBlinkDowntimes)`);
    console.log('🎯 TESTEZ MAINTENANT: Tapez une valeur dans Qté Produite');
    
    // 🚨 LANCER UN SCAN INITIAL DES ARRÊTS
    if (window.dashboard && typeof window.dashboard.scanAndBlinkDowntimes === 'function') {
      setTimeout(() => {
        console.log('🔍 Scan initial des arrêts...');
        window.dashboard.scanAndBlinkDowntimes();
      }, 1000);
    }
  }
  
  // Lancer après chargement DOM
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
      setTimeout(forceAutoSystem, 2000);
    });
  } else {
    setTimeout(forceAutoSystem, 2000);
  }
  
  // Re-forcer à chaque changement de date
  const dateInput = document.getElementById('productionDate');
  if (dateInput) {
    dateInput.addEventListener('change', () => {
      console.log('📅 Date changée, re-forçage dans 2s...');
      setTimeout(forceAutoSystem, 2000);
    });
  } else {
    // Si pas encore chargé, réessayer dans 500ms
    setTimeout(() => {
      const retryDateInput = document.getElementById('productionDate');
      if (retryDateInput) {
        retryDateInput.addEventListener('change', () => {
          console.log('📅 Date changée, re-forçage dans 2s...');
          setTimeout(forceAutoSystem, 2000);
        });
      }
    }, 500);
  }
  
})();
