// ====================================================================
// FORCE AUTO-COPIE v4.1 - SOLUTION ULTRA ROBUSTE
// Utilise MutationObserver + Délégation + Réattachement auto
// 
// v4.1 CHANGEMENTS:
// - Supprimé production-metrics-bus.js (conflit de calculs)
// - Utilise directement window.dashboard.updateAllDisplays() de kpi-fixes.js
// - Calculs TRS/TRG corrects garantis par kpi-fixes.js
// ====================================================================

(function() {
  console.log('🔥 FORCE AUTO-COPIE v4.1 - Solution ultra robuste avec MutationObserver');
  
  // État global
  let isListenerAttached = false;
  let tbody = null;
  let observer = null;
  
  // ============================================
  // FONCTION PRINCIPALE: Attacher les listeners
  // ============================================
  function attachAutoListeners() {
    tbody = document.getElementById('productionTableBody');
    
    if (!tbody) {
      console.log('⏳ tbody pas encore disponible');
      return false;
    }
    
    const rows = tbody.querySelectorAll('tr[data-hour]');
    if (rows.length === 0) {
      console.log('⏳ Aucune ligne trouvée encore');
      return false;
    }
    
    // Supprimer ancien listener si existe
    if (tbody._v4AutoHandler) {
      tbody.removeEventListener('input', tbody._v4AutoHandler);
      console.log('🗑️ Ancien listener v4 supprimé');
    }
    
    console.log(`🔥 Attachement listener sur ${rows.length} lignes`);
    
    // ============================================
    // HANDLER PRINCIPAL avec délégation
    // ============================================
    tbody._v4AutoHandler = function(event) {
      const target = event.target;
      
      // Vérifier que c'est un input
      if (!target || target.tagName !== 'INPUT') {
        return;
      }
      
      const field = target.dataset.field;
      if (!field) return;
      
      const row = target.closest('tr[data-hour]');
      if (!row) return;
      
      const hour = row.dataset.hour;
      const team = row.dataset.team;
      
      // Récupérer les 3 inputs
      const quantityInput = row.querySelector('[data-field="quantity_produced"]');
      const compliantInput = row.querySelector('[data-field="quantity_compliant"]');
      const rejectedInput = row.querySelector('[data-field="quantity_rejected"]');
      
      if (!quantityInput || !compliantInput || !rejectedInput) {
        return;
      }
      
      // ============================================
      // TRAITEMENT SELON LE CHAMP MODIFIÉ
      // ============================================
      
      if (field === 'quantity_produced') {
        // Qté Produite modifiée
        const produced = parseInt(quantityInput.value) || 0;
        
        console.log(`✏️ Qté Produite: ${produced} (${hour} T${team})`);
        
        // AUTO-COPIE dans Conforme
        compliantInput.value = produced;
        console.log(`   ✅ Auto-copie → Conforme: ${produced}`);
        
        // AUTO-CALCUL Rebuts
        const compliant = parseInt(compliantInput.value) || 0;
        const rejects = Math.max(0, produced - compliant);
        rejectedInput.value = rejects;
        console.log(`   ✅ Auto-calcul → Rebuts: ${rejects}`);
        
        // 🆕 CRITIQUE: Valider si justification doit être invalidée
        if (window.dashboard && typeof window.dashboard.validateJustificationOnDowntimeChange === 'function') {
          window.dashboard.validateJustificationOnDowntimeChange(hour, parseInt(team), quantityInput);
          console.log(`   🔄 Validation justification déclenchée pour ${hour} T${team}`);
        }
        
        // MISE À JOUR CELLULE HEURE
        updateHourCell(row, hour);
        
        // SCAN ARRÊTS
        scanDowntimes();
        
        // MISE À JOUR OUTILS PAGE ACCUEIL
        updateHomeTools();
      }
      else if (field === 'quantity_compliant') {
        // Qté Conforme modifiée
        const produced = parseInt(quantityInput.value) || 0;
        const compliant = parseInt(compliantInput.value) || 0;
        
        console.log(`✏️ Qté Conforme: ${compliant} (${hour} T${team})`);
        
        // AUTO-CALCUL Rebuts
        const rejects = Math.max(0, produced - compliant);
        rejectedInput.value = rejects;
        console.log(`   ✅ Auto-calcul → Rebuts: ${rejects}`);
        
        // MISE À JOUR CELLULE HEURE
        updateHourCell(row, hour);
        
        // MISE À JOUR OUTILS PAGE ACCUEIL
        updateHomeTools();
      }
      else if (field === 'quantity_rejected') {
        // Rebuts modifiés manuellement
        console.log(`✏️ Rebuts modifiés manuellement (${hour} T${team})`);
        
        // MISE À JOUR OUTILS PAGE ACCUEIL
        updateHomeTools();
      }
    };
    
    // Attacher le listener
    tbody.addEventListener('input', tbody._v4AutoHandler);
    isListenerAttached = true;
    
    console.log('✅ Listener v4 attaché avec succès');
    
    // Convertir les rebuts en inputs si nécessaire
    convertRejectsToInputs(rows);
    
    // Scan initial des arrêts
    setTimeout(() => {
      scanDowntimes();
    }, 1000);
    
    return true;
  }
  
  // ============================================
  // FONCTION: Mise à jour cellule heure
  // ============================================
  function updateHourCell(row, hour) {
    try {
      if (window.dashboard && typeof window.dashboard.updateDynamicHourCell === 'function') {
        window.dashboard.updateDynamicHourCell(row, hour);
        console.log(`   🔔 Cellule heure mise à jour`);
      }
    } catch (e) {
      console.warn('⚠️ Erreur updateDynamicHourCell:', e.message);
    }
  }
  
  // ============================================
  // FONCTION: Scan des arrêts
  // ============================================
  function scanDowntimes() {
    // 🔥 DÉSACTIVÉ: Le scan est géré par app.js avec throttling
    // Ne pas appeler depuis ici pour éviter les appels excessifs
    return;
  }
  
  // ============================================
  // FONCTION: Mise à jour outils page accueil
  // ============================================
  function updateHomeTools() {
    try {
      // Appeler directement la fonction du dashboard (kpi-fixes.js)
      if (window.dashboard && typeof window.dashboard.updateAllDisplays === 'function') {
        window.dashboard.updateAllDisplays();
        console.log(`   📊 Dashboard mis à jour (TRS/TRG/KPIs)`);
      } else {
        console.warn('⚠️ Dashboard non disponible, mise à jour en attente...');
      }
    } catch (e) {
      console.warn('⚠️ Erreur updateHomeTools:', e.message);
    }
  }
  
  // ============================================
  // FONCTION: Convertir rebuts en inputs
  // ============================================
  function convertRejectsToInputs(rows) {
    let convertedCount = 0;
    
    rows.forEach((row) => {
      const rejectedCell = row.querySelector('td:nth-child(5)');
      if (!rejectedCell) return;
      
      const rejectedInput = rejectedCell.querySelector('[data-field="quantity_rejected"]');
      
      // Si pas un input, convertir
      if (!rejectedInput || rejectedInput.tagName !== 'INPUT') {
        const currentValue = rejectedCell.textContent.trim() || '0';
        const rowId = row.dataset.id || '';
        
        rejectedCell.innerHTML = `<input type="number" 
                                         value="${currentValue}" 
                                         min="0" 
                                         class="rejected-input w-20 text-center border border-gray-300 rounded px-2 py-1"
                                         data-field="quantity_rejected"
                                         data-id="${rowId}"
                                         placeholder="0">`;
        convertedCount++;
      }
    });
    
    if (convertedCount > 0) {
      console.log(`🔧 ${convertedCount} colonnes Rebuts converties en inputs`);
    }
  }
  
  // ============================================
  // MUTATION OBSERVER: Réattacher si tableau recréé
  // ============================================
  function setupMutationObserver() {
    // Observer les changements dans le container principal
    const appContainer = document.getElementById('app') || document.body;
    
    observer = new MutationObserver((mutations) => {
      // Vérifier si le tbody a été modifié ou recréé
      const currentTbody = document.getElementById('productionTableBody');
      
      if (currentTbody && currentTbody !== tbody) {
        console.log('🔄 Tableau recréé détecté, réattachement...');
        tbody = null;
        isListenerAttached = false;
        
        setTimeout(() => {
          if (attachAutoListeners()) {
            console.log('✅ Listeners réattachés après recréation');
          }
        }, 500);
      }
      else if (!isListenerAttached && currentTbody) {
        console.log('🔄 tbody disponible, tentative attachement...');
        setTimeout(() => {
          attachAutoListeners();
        }, 500);
      }
    });
    
    observer.observe(appContainer, {
      childList: true,
      subtree: true
    });
    
    console.log('👁️ MutationObserver activé');
  }
  
  // ============================================
  // FONCTION: Réinitialisation sur changement date
  // ============================================
  function setupDateListener() {
    const checkDateInput = () => {
      const dateInput = document.getElementById('productionDate');
      
      if (dateInput) {
        if (dateInput._v4DateHandler) {
          dateInput.removeEventListener('change', dateInput._v4DateHandler);
        }
        
        dateInput._v4DateHandler = function() {
          console.log('📅 Date changée, réinitialisation...');
          isListenerAttached = false;
          tbody = null;
          
          setTimeout(() => {
            if (attachAutoListeners()) {
              console.log('✅ Réinitialisé après changement date');
            }
          }, 2000);
        };
        
        dateInput.addEventListener('change', dateInput._v4DateHandler);
        console.log('📅 Listener date configuré');
      } else {
        setTimeout(checkDateInput, 500);
      }
    };
    
    checkDateInput();
  }
  
  // ============================================
  // FONCTION: Tentatives d'attachement répétées
  // ============================================
  function tryAttachRepeatedly() {
    let attempts = 0;
    const maxAttempts = 20;
    
    const tryAttach = () => {
      attempts++;
      
      if (attachAutoListeners()) {
        console.log(`✅ Attachement réussi après ${attempts} tentative(s)`);
        return;
      }
      
      if (attempts < maxAttempts) {
        setTimeout(tryAttach, 500);
      } else {
        console.warn('⚠️ Impossible d\'attacher après 20 tentatives');
      }
    };
    
    tryAttach();
  }
  
  // ============================================
  // API GLOBALE pour contrôle manuel
  // ============================================
  window.forceAutoCopieSolution = {
    version: '4.0',
    
    reinit: function() {
      console.log('🔄 Réinitialisation manuelle v4.0');
      isListenerAttached = false;
      tbody = null;
      
      if (attachAutoListeners()) {
        console.log('✅ Réinitialisé avec succès');
      } else {
        console.warn('⚠️ Échec réinitialisation, retry...');
        tryAttachRepeatedly();
      }
    },
    
    status: function() {
      console.log('📊 Status v4.0:', {
        version: '4.0',
        listenerAttached: isListenerAttached,
        tbodyExists: !!tbody,
        observerActive: !!observer,
        method: 'MutationObserver + Event Delegation'
      });
    },
    
    test: function() {
      console.log('🧪 Test v4.0');
      const tbody = document.getElementById('productionTableBody');
      if (!tbody) {
        console.error('❌ tbody non trouvé');
        return;
      }
      
      const rows = tbody.querySelectorAll('tr[data-hour]');
      console.log(`✅ ${rows.length} lignes trouvées`);
      
      const hasListener = !!tbody._v4AutoHandler;
      console.log(`Listener attaché: ${hasListener ? '✅' : '❌'}`);
    }
  };
  
  // ============================================
  // DÉMARRAGE DU SYSTÈME v4.0
  // ============================================
  function startSystem() {
    console.log('🚀 Démarrage système v4.0...');
    
    // 1. Setup MutationObserver
    setupMutationObserver();
    
    // 2. Setup Date Listener
    setupDateListener();
    
    // 3. Tentatives d'attachement
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', () => {
        setTimeout(tryAttachRepeatedly, 2000);
      });
    } else {
      setTimeout(tryAttachRepeatedly, 2000);
    }
    
    console.log('✅ Système v4.0 démarré');
    console.log('💡 API: window.forceAutoCopieSolution');
  }
  
  // Démarrer
  startSystem();
  
})();
