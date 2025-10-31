/**
 * 🔄 AUTO-COPIE MODULE ES6 v4.2
 * Gestion automatique des quantités production
 * - Auto-copie: quantity_produced → quantity_compliant
 * - Auto-calcul: quantity_rejected = produced - compliant
 * - Validation des justifications d'arrêts
 * - MutationObserver pour détection changements DOM
 */

const CONFIG = {
  VERSION: '4.2',
  MAX_ATTACH_ATTEMPTS: 20,
  RETRY_DELAY: 500,
  INIT_DELAY: 2000,
  DATE_CHANGE_DELAY: 2000,
  DOWNTIME_SCAN_DELAY: 1000,
  DEBUG: false
};

// État du module
const state = {
  isListenerAttached: false,
  tbody: null,
  observer: null,
  lastRowCount: 0 // 🔥 v4.0.7: Tracker le nombre de lignes pour éviter réattachements inutiles
};

// ============================================
// FONCTION PRINCIPALE: Attacher les listeners
// ============================================
function attachAutoListeners() {
  state.tbody = document.getElementById('productionTableBody');
  
  if (!state.tbody) {
    if (CONFIG.DEBUG) console.log('⏳ tbody pas encore disponible');
    return false;
  }
  
  const rows = state.tbody.querySelectorAll('tr[data-hour]');
  if (rows.length === 0) {
    if (CONFIG.DEBUG) console.log('⏳ Aucune ligne trouvée encore');
    return false;
  }
  
  // 🔥 v4.0.7: Si listener déjà attaché et nombre de lignes inchangé, skip
  if (state.isListenerAttached && state.lastRowCount === rows.length && state.tbody._v4AutoHandler) {
    if (CONFIG.DEBUG) console.log(`⏭️ [v4.0.7] Listener déjà attaché sur ${rows.length} lignes, skip réattachement`);
    return true;
  }
  
  // Supprimer ancien listener si existe
  if (state.tbody._v4AutoHandler) {
    state.tbody.removeEventListener('input', state.tbody._v4AutoHandler);
    console.log('🗑️ Ancien listener v4 supprimé');
  }
  
  console.log(`🔥 Attachement listener sur ${rows.length} lignes`);
  
  // ============================================
  // HANDLER PRINCIPAL avec délégation
  // ============================================
  state.tbody._v4AutoHandler = function(event) {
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
      
      // SCAN ARRÊTS (désactivé - géré par app.js avec throttling)
      // scanDowntimes();
      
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
  state.tbody.addEventListener('input', state.tbody._v4AutoHandler);
  state.isListenerAttached = true;
  state.lastRowCount = rows.length; // 🔥 v4.0.7: Sauvegarder le nombre de lignes
  
  console.log('✅ Listener v4 attaché avec succès');
  
  // Convertir les rebuts en inputs si nécessaire
  convertRejectsToInputs(rows);
  
  // Scan initial des arrêts
  setTimeout(() => {
    // scanDowntimes(); // Désactivé - géré par app.js
  }, CONFIG.DOWNTIME_SCAN_DELAY);
  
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
// FONCTION: Mise à jour outils page accueil
// ============================================
function updateHomeTools() {
  try {
    // Appeler directement la fonction du dashboard (kpi-fixes.js)
    if (window.dashboard && typeof window.dashboard.updateAllDisplays === 'function') {
      window.dashboard.updateAllDisplays();
      console.log(`   📊 Dashboard mis à jour (TRS/TRG/KPIs)`);
    } else {
      if (CONFIG.DEBUG) console.warn('⚠️ Dashboard non disponible, mise à jour en attente...');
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
  
  state.observer = new MutationObserver((mutations) => {
    // Vérifier si le tbody a été modifié ou recréé
    const currentTbody = document.getElementById('productionTableBody');
    
    if (currentTbody && currentTbody !== state.tbody) {
      if (CONFIG.DEBUG) console.log('🔄 Tableau recréé détecté, réattachement...');
      state.tbody = null;
      state.isListenerAttached = false;
      
      setTimeout(() => {
        if (attachAutoListeners()) {
          if (CONFIG.DEBUG) console.log('✅ Listeners réattachés après recréation');
        }
      }, CONFIG.RETRY_DELAY);
    }
    else if (!state.isListenerAttached && currentTbody) {
      if (CONFIG.DEBUG) console.log('🔄 tbody disponible, tentative attachement...');
      setTimeout(() => {
        attachAutoListeners();
      }, CONFIG.RETRY_DELAY);
    }
  });
  
  state.observer.observe(appContainer, {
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
        state.isListenerAttached = false;
        state.tbody = null;
        
        setTimeout(() => {
          if (attachAutoListeners()) {
            console.log('✅ Réinitialisé après changement date');
          }
        }, CONFIG.DATE_CHANGE_DELAY);
      };
      
      dateInput.addEventListener('change', dateInput._v4DateHandler);
      console.log('📅 Listener date configuré');
    } else {
      setTimeout(checkDateInput, CONFIG.RETRY_DELAY);
    }
  };
  
  checkDateInput();
}

// ============================================
// FONCTION: Tentatives d'attachement répétées
// ============================================
function tryAttachRepeatedly() {
  let attempts = 0;
  
  const tryAttach = () => {
    attempts++;
    
    if (attachAutoListeners()) {
      console.log(`✅ Attachement réussi après ${attempts} tentative(s)`);
      return;
    }
    
    if (attempts < CONFIG.MAX_ATTACH_ATTEMPTS) {
      setTimeout(tryAttach, CONFIG.RETRY_DELAY);
    } else {
      console.warn(`⚠️ Impossible d'attacher après ${CONFIG.MAX_ATTACH_ATTEMPTS} tentatives`);
    }
  };
  
  tryAttach();
}

// ============================================
// FONCTION: Réinitialisation manuelle
// ============================================
function reinit() {
  console.log('🔄 Réinitialisation manuelle v4.2');
  state.isListenerAttached = false;
  state.tbody = null;
  
  if (attachAutoListeners()) {
    console.log('✅ Réinitialisé avec succès');
  } else {
    console.warn('⚠️ Échec réinitialisation, retry...');
    tryAttachRepeatedly();
  }
}

// ============================================
// FONCTION: Status du module
// ============================================
function getStatus() {
  const status = {
    version: CONFIG.VERSION,
    listenerAttached: state.isListenerAttached,
    tbodyExists: !!state.tbody,
    observerActive: !!state.observer,
    method: 'MutationObserver + Event Delegation'
  };
  
  console.log('📊 Status Auto-Copy Module:', status);
  return status;
}

// ============================================
// FONCTION: Test du module
// ============================================
function test() {
  console.log('🧪 Test Auto-Copy Module v4.2');
  const tbody = document.getElementById('productionTableBody');
  if (!tbody) {
    console.error('❌ tbody non trouvé');
    return false;
  }
  
  const rows = tbody.querySelectorAll('tr[data-hour]');
  console.log(`✅ ${rows.length} lignes trouvées`);
  
  const hasListener = !!tbody._v4AutoHandler;
  console.log(`Listener attaché: ${hasListener ? '✅' : '❌'}`);
  
  return hasListener && rows.length > 0;
}

// ============================================
// FONCTION D'INITIALISATION PRINCIPALE
// ============================================
export function initAutoCopy() {
  console.log('🔥 AUTO-COPIE v4.2 - Module ES6 initialisé');
  
  // 1. Setup MutationObserver
  setupMutationObserver();
  
  // 2. Setup Date Listener
  setupDateListener();
  
  // 3. Tentatives d'attachement
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
      setTimeout(tryAttachRepeatedly, CONFIG.INIT_DELAY);
    });
  } else {
    setTimeout(tryAttachRepeatedly, CONFIG.INIT_DELAY);
  }
  
  // Expose API globale pour backward compatibility
  window.forceAutoCopieSolution = {
    version: CONFIG.VERSION,
    reinit,
    status: getStatus,
    test
  };
  
  console.log('✅ Auto-Copy Module démarré - API: window.forceAutoCopieSolution');
}

// ============================================
// EXPORT API
// ============================================
export const autoCopyAPI = {
  init: initAutoCopy,
  reinit,
  getStatus,
  test,
  config: CONFIG
};
