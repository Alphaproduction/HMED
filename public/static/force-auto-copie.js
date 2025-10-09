// ====================================================================
// FORCE AUTO-COPIE v3.0 - SOLUTION ROBUSTE
// Utilise la délégation d'événements - PAS de clonage
// ====================================================================

(function() {
  console.log('🔥 FORCE AUTO-COPIE v3.0 - Solution robuste avec délégation événements');
  
  // Flag pour éviter les doubles initialisations
  let isInitialized = false;
  
  // Fonction principale robuste
  function initAutoSystem() {
    if (isInitialized) {
      console.log('⚠️ Système déjà initialisé, on réinitialise...');
      isInitialized = false;
    }
    
    const tbody = document.getElementById('productionTableBody');
    if (!tbody) {
      console.log('⏳ Table pas prête, réessai dans 500ms...');
      setTimeout(initAutoSystem, 500);
      return;
    }
    
    const rows = tbody.querySelectorAll('tr[data-hour]');
    if (rows.length === 0) {
      console.log('⏳ Aucune ligne trouvée, réessai dans 500ms...');
      setTimeout(initAutoSystem, 500);
      return;
    }
    
    console.log(`🔥 Initialisation sur ${rows.length} lignes avec délégation événements`);
    
    // ============================================
    // STRATÉGIE ROBUSTE: Délégation d'événements
    // Attacher UN seul listener sur le tbody
    // Au lieu d'attacher des listeners sur chaque input
    // ============================================
    
    // Supprimer ancien listener si existe
    if (tbody._autoSystemHandler) {
      tbody.removeEventListener('input', tbody._autoSystemHandler);
      console.log('🗑️ Ancien listener supprimé');
    }
    
    // Créer le handler de délégation
    tbody._autoSystemHandler = function(event) {
      const target = event.target;
      
      // Vérifier que c'est un input avec data-field
      if (!target || !target.dataset || !target.dataset.field) {
        return;
      }
      
      const field = target.dataset.field;
      const row = target.closest('tr[data-hour]');
      
      if (!row) {
        console.warn('⚠️ Ligne parent non trouvée');
        return;
      }
      
      const hour = row.dataset.hour;
      const team = row.dataset.team;
      
      // Récupérer tous les inputs de la ligne
      const quantityInput = row.querySelector('[data-field="quantity_produced"]');
      const compliantInput = row.querySelector('[data-field="quantity_compliant"]');
      const rejectedInput = row.querySelector('[data-field="quantity_rejected"]');
      
      if (!quantityInput || !compliantInput || !rejectedInput) {
        console.warn(`⚠️ Inputs manquants pour ${hour}`);
        return;
      }
      
      // ============================================
      // RÈGLE 1: Si Qté Produite change
      // ============================================
      if (field === 'quantity_produced') {
        const produced = parseInt(quantityInput.value) || 0;
        
        console.log(`📝 Qté Produite modifiée: ${produced} (${hour} T${team})`);
        
        // ✅ AUTO-COPIE: Copier dans Qté Conforme
        compliantInput.value = produced;
        console.log(`   ↪️ Auto-copie: Conforme = ${produced}`);
        
        // ✅ AUTO-CALCUL: Recalculer les rebuts
        const compliant = parseInt(compliantInput.value) || 0;
        const rejects = Math.max(0, produced - compliant);
        rejectedInput.value = rejects;
        console.log(`   ↪️ Auto-calcul: Rebuts = ${rejects}`);
        
        // ✅ DÉTECTION ARRÊT: Mise à jour cellule heure
        if (window.dashboard && typeof window.dashboard.updateDynamicHourCell === 'function') {
          window.dashboard.updateDynamicHourCell(row, hour);
          console.log(`   🔔 Cellule heure mise à jour`);
        }
        
        // ✅ SCAN ARRÊTS: Scanner après 500ms
        if (window.dashboard && typeof window.dashboard.scanAndBlinkDowntimes === 'function') {
          setTimeout(() => {
            window.dashboard.scanAndBlinkDowntimes();
            console.log(`   🔍 Scan arrêts effectué`);
          }, 500);
        }
      }
      
      // ============================================
      // RÈGLE 2: Si Qté Conforme change
      // ============================================
      else if (field === 'quantity_compliant') {
        const produced = parseInt(quantityInput.value) || 0;
        const compliant = parseInt(compliantInput.value) || 0;
        
        console.log(`📝 Qté Conforme modifiée: ${compliant} (${hour} T${team})`);
        
        // ✅ AUTO-CALCUL: Recalculer les rebuts
        const rejects = Math.max(0, produced - compliant);
        rejectedInput.value = rejects;
        console.log(`   ↪️ Auto-calcul: Rebuts = ${rejects}`);
        
        // ✅ DÉTECTION ARRÊT: Mise à jour cellule heure
        if (window.dashboard && typeof window.dashboard.updateDynamicHourCell === 'function') {
          window.dashboard.updateDynamicHourCell(row, hour);
          console.log(`   🔔 Cellule heure mise à jour`);
        }
      }
      
      // ============================================
      // RÈGLE 3: Si Rebuts change manuellement
      // ============================================
      else if (field === 'quantity_rejected') {
        const rejects = parseInt(rejectedInput.value) || 0;
        console.log(`📝 Rebuts modifiés manuellement: ${rejects} (${hour} T${team})`);
        
        // Si l'utilisateur modifie les rebuts manuellement,
        // on peut recalculer les conformes si nécessaire
        // (optionnel - peut être désactivé)
      }
    };
    
    // Attacher le listener avec délégation
    tbody.addEventListener('input', tbody._autoSystemHandler);
    console.log('✅ Listener de délégation attaché sur tbody');
    
    // Vérifier que les colonnes rebuts sont des inputs
    let convertedCount = 0;
    rows.forEach((row, index) => {
      const rejectedCell = row.querySelector('td:nth-child(5)');
      if (rejectedCell) {
        const rejectedInput = rejectedCell.querySelector('[data-field="quantity_rejected"]');
        
        // Si pas un input, convertir
        if (!rejectedInput || rejectedInput.tagName !== 'INPUT') {
          const currentValue = rejectedCell.textContent.trim() || '0';
          rejectedCell.innerHTML = `<input type="number" 
                                           value="${currentValue}" 
                                           min="0" 
                                           class="rejected-input"
                                           data-field="quantity_rejected"
                                           data-id=""
                                           style="width: 80px; padding: 4px; text-align: center; border: 1px solid #ddd; border-radius: 4px;">`;
          convertedCount++;
        }
      }
    });
    
    if (convertedCount > 0) {
      console.log(`🔧 ${convertedCount} colonnes Rebuts converties en inputs`);
    }
    
    isInitialized = true;
    console.log(`✅ Système initialisé sur ${rows.length} lignes`);
    console.log('🎯 TESTEZ: Tapez une valeur dans Qté Produite');
    
    // Scan initial des arrêts
    if (window.dashboard && typeof window.dashboard.scanAndBlinkDowntimes === 'function') {
      setTimeout(() => {
        console.log('🔍 Scan initial des arrêts...');
        window.dashboard.scanAndBlinkDowntimes();
      }, 1000);
    }
  }
  
  // ============================================
  // Démarrage du système
  // ============================================
  
  // Attendre que le DOM soit chargé
  function startSystem() {
    if (document.readyState === 'loading') {
      console.log('⏳ DOM en chargement, attente...');
      document.addEventListener('DOMContentLoaded', () => {
        setTimeout(initAutoSystem, 2000);
      });
    } else {
      console.log('✅ DOM déjà chargé, démarrage immédiat');
      setTimeout(initAutoSystem, 2000);
    }
  }
  
  // ============================================
  // Réinitialisation sur changement de date
  // ============================================
  
  function setupDateListener() {
    const dateInput = document.getElementById('productionDate');
    
    if (dateInput) {
      // Supprimer ancien listener si existe
      if (dateInput._dateChangeHandler) {
        dateInput.removeEventListener('change', dateInput._dateChangeHandler);
      }
      
      dateInput._dateChangeHandler = function() {
        console.log('📅 Date changée, réinitialisation dans 2s...');
        isInitialized = false;
        setTimeout(initAutoSystem, 2000);
      };
      
      dateInput.addEventListener('change', dateInput._dateChangeHandler);
      console.log('📅 Listener date configuré');
    } else {
      // Réessayer dans 500ms
      setTimeout(setupDateListener, 500);
    }
  }
  
  // ============================================
  // API Globale pour réinitialisation manuelle
  // ============================================
  
  window.forceAutoCopieSolution = {
    version: '3.0',
    reinit: function() {
      console.log('🔄 Réinitialisation manuelle demandée');
      isInitialized = false;
      initAutoSystem();
    },
    status: function() {
      console.log('📊 Status:', {
        initialized: isInitialized,
        version: '3.0',
        method: 'Event Delegation'
      });
    }
  };
  
  // Démarrer le système
  startSystem();
  setupDateListener();
  
  console.log('✅ Force Auto-Copie v3.0 chargé - API: window.forceAutoCopieSolution');
  
})();
