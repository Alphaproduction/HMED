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
  logger.debug('🔥 FORCE AUTO-COPIE v4.1 - Solution ultra robuste avec MutationObserver');
  
  // État global
  let isListenerAttached = false;
  let tbody = null;
  let observer = null;
  let lastRowCount = 0; // 🔥 v4.0.7: Tracker le nombre de lignes pour éviter réattachements inutiles
  
  // ============================================
  // FONCTION PRINCIPALE: Attacher les listeners
  // ============================================
  function attachAutoListeners() {
    tbody = document.getElementById('productionTableBody');
    
    if (!tbody) {
      logger.debug('⏳ tbody pas encore disponible');
      return false;
    }
    
    const rows = tbody.querySelectorAll('tr[data-hour]');
    if (rows.length === 0) {
      logger.debug('⏳ Aucune ligne trouvée encore');
      return false;
    }
    
    // 🔥 v4.0.7: Si listener déjà attaché et nombre de lignes inchangé, skip
    if (isListenerAttached && lastRowCount === rows.length && tbody._v4AutoHandler) {
      logger.debug(`⏭️ [v4.0.7] Listener déjà attaché sur ${rows.length} lignes, skip réattachement`);
      return true;
    }
    
    // Supprimer ancien listener si existe
    if (tbody._v4AutoHandler) {
      tbody.removeEventListener('input', tbody._v4AutoHandler);
      logger.debug('🗑️ Ancien listener v4 supprimé');
    }
    
    logger.debug(`🔥 Attachement listener sur ${rows.length} lignes`);
    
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
        
        logger.debug(`✏️ Qté Produite: ${produced} (${hour} T${team})`);
        
        // AUTO-COPIE dans Conforme
        compliantInput.value = produced;
        logger.info(`   ✅ Auto-copie → Conforme: ${produced}`);
        
        // AUTO-CALCUL Rebuts
        const compliant = parseInt(compliantInput.value) || 0;
        const rejects = Math.max(0, produced - compliant);
        rejectedInput.value = rejects;
        logger.info(`   ✅ Auto-calcul → Rebuts: ${rejects}`);
        
        // 🆕 CRITIQUE: Valider si justification doit être invalidée
        if (window.dashboard && typeof window.dashboard.validateJustificationOnDowntimeChange === 'function') {
          window.dashboard.validateJustificationOnDowntimeChange(hour, parseInt(team), quantityInput);
          logger.info(`   🔄 Validation justification déclenchée pour ${hour} T${team}`);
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
        
        logger.debug(`✏️ Qté Conforme: ${compliant} (${hour} T${team})`);
        
        // AUTO-CALCUL Rebuts
        const rejects = Math.max(0, produced - compliant);
        rejectedInput.value = rejects;
        logger.info(`   ✅ Auto-calcul → Rebuts: ${rejects}`);
        
        // MISE À JOUR CELLULE HEURE
        updateHourCell(row, hour);
        
        // MISE À JOUR OUTILS PAGE ACCUEIL
        updateHomeTools();
      }
      else if (field === 'quantity_rejected') {
        // Rebuts modifiés manuellement
        logger.debug(`✏️ Rebuts modifiés manuellement (${hour} T${team})`);
        
        // MISE À JOUR OUTILS PAGE ACCUEIL
        updateHomeTools();
      }
    };
    
    // Attacher le listener
    tbody.addEventListener('input', tbody._v4AutoHandler);
    isListenerAttached = true;
    lastRowCount = rows.length; // 🔥 v4.0.7: Sauvegarder le nombre de lignes
    
    logger.info('✅ Listener v4 attaché avec succès');
    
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
        logger.debug(`   🔔 Cellule heure mise à jour`);
      }
    } catch (e) {
      logger.error('⚠️ Erreur updateDynamicHourCell:', e.message);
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
    // 🔧 v4.1.1: DÉSACTIVÉ - Ne pas synchroniser à chaque frappe
    // La synchronisation sera déclenchée uniquement lors de:
    // - Sauvegarde explicite (bouton save)
    // - Validation de justification
    // - Changement de date
    // Ne pas polluer les logs ni surcharger le système
    return;
    
    /* ANCIEN CODE - SYNCHRONISATION EXCESSIVE
    try {
      // Appeler directement la fonction du dashboard (kpi-fixes.js)
      if (window.dashboard && typeof window.dashboard.updateAllDisplays === 'function') {
        window.dashboard.updateAllDisplays();
        logger.debug(`   📊 Dashboard mis à jour (TRS/TRG/KPIs)`);
      } else {
        logger.warn('⚠️ Dashboard non disponible, mise à jour en attente...');
      }
    } catch (e) {
      logger.error('⚠️ Erreur updateHomeTools:', e.message);
    }
    */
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
      logger.debug(`🔧 ${convertedCount} colonnes Rebuts converties en inputs`);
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
        logger.info('🔄 Tableau recréé détecté, réattachement...');
        tbody = null;
        isListenerAttached = false;
        
        setTimeout(() => {
          if (attachAutoListeners()) {
            logger.info('✅ Listeners réattachés après recréation');
          }
        }, 500);
      }
      else if (!isListenerAttached && currentTbody) {
        logger.info('🔄 tbody disponible, tentative attachement...');
        setTimeout(() => {
          attachAutoListeners();
        }, 500);
      }
    });
    
    observer.observe(appContainer, {
      childList: true,
      subtree: true
    });
    
    logger.info('👁️ MutationObserver activé');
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
          logger.debug('📅 Date changée, réinitialisation...');
          isListenerAttached = false;
          tbody = null;
          
          setTimeout(() => {
            if (attachAutoListeners()) {
              logger.info('✅ Réinitialisé après changement date');
            }
          }, 2000);
        };
        
        dateInput.addEventListener('change', dateInput._v4DateHandler);
        logger.debug('📅 Listener date configuré');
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
        logger.info(`✅ Attachement réussi après ${attempts} tentative(s)`);
        return;
      }
      
      if (attempts < maxAttempts) {
        setTimeout(tryAttach, 500);
      } else {
        logger.error('⚠️ Impossible d\'attacher après 20 tentatives');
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
      logger.info('🔄 Réinitialisation manuelle v4.0');
      isListenerAttached = false;
      tbody = null;
      
      if (attachAutoListeners()) {
        logger.info('✅ Réinitialisé avec succès');
      } else {
        logger.warn('⚠️ Échec réinitialisation, retry...');
        tryAttachRepeatedly();
      }
    },
    
    status: function() {
      logger.debug('📊 Status v4.0:', {
        version: '4.0',
        listenerAttached: isListenerAttached,
        tbodyExists: !!tbody,
        observerActive: !!observer,
        method: 'MutationObserver + Event Delegation'
      });
    },
    
    test: function() {
      logger.debug('🧪 Test v4.0');
      const tbody = document.getElementById('productionTableBody');
      if (!tbody) {
        logger.error('❌ tbody non trouvé');
        return;
      }
      
      const rows = tbody.querySelectorAll('tr[data-hour]');
      logger.info(`✅ ${rows.length} lignes trouvées`);
      
      const hasListener = !!tbody._v4AutoHandler;
      logger.error(`Listener attaché: ${hasListener ? '✅' : '❌'}`);
    }
  };
  
  // ============================================
  // DÉMARRAGE DU SYSTÈME v4.0
  // ============================================
  function startSystem() {
    logger.info('🚀 Démarrage système v4.0...');
    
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
    
    logger.info('✅ Système v4.0 démarré');
    logger.debug('💡 API: window.forceAutoCopieSolution');
  }
  
  // Démarrer
  startSystem();
  
})();
