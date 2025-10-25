/**
 * 🔧 MULTI-DOWNTIME JUSTIFICATION MODULE ES6
 * Système de justification multiple d'arrêts
 * - Justifier un arrêt avec PLUSIEURS causes
 * - Attribuer une durée spécifique à chaque cause
 * - Workflow: Catégorie → Cause → Durée
 * - Validation et sauvegarde avec intégration dashboard
 */

const CONFIG = {
  VERSION: '2.0',
  NOTIFICATION_DURATION: 3000,  // ms - Durée affichage notification
  AI_BRAIN_DELAY: 500,          // ms - Délai avant affichage cerveau IA
  DEBUG: false
};

// État du système
const state = {
  currentDowntimeData: null,  // {downtime, severity, hour, team}
  justifications: []          // [{equipment, cause, duration, id}]
};

// ================================================================
// GESTION DES MODALES
// ================================================================

function showModal(modalId) {
  const modal = document.getElementById(modalId);
  if (modal) {
    modal.classList.remove('hidden');
    modal.classList.remove('pointer-events-none');
    if (CONFIG.DEBUG) console.log(`✅ Modal ${modalId} affiché`);
  }
}

function hideModal(modalId) {
  const modal = document.getElementById(modalId);
  if (modal) {
    modal.classList.add('hidden');
    modal.classList.add('pointer-events-none');
    if (CONFIG.DEBUG) console.log(`✅ Modal ${modalId} caché`);
  }
}

function closeAllModals() {
  const modals = [
    'multiDowntimeJustificationModal',
    'addCauseModal',
    'selectCauseModal',
    'durationInputModal'
  ];
  
  modals.forEach(modalId => hideModal(modalId));
}

// ================================================================
// WORKFLOW JUSTIFICATION
// ================================================================

function open(downtime, severity, hour, team) {
  console.log(`🔧 Ouverture justifications multiples pour ${hour} Équipe ${team} (${downtime}min)`);
  
  // Sauvegarder les données de l'arrêt (conversion explicite en nombre)
  state.currentDowntimeData = { 
    downtime: parseInt(downtime), 
    severity, 
    hour, 
    team: parseInt(team)
  };
  
  // Réinitialiser les justifications
  state.justifications = [];
  
  // Mettre à jour le titre
  const titleEl = document.getElementById('multiDowntimeModalTitle');
  if (titleEl) {
    titleEl.innerHTML = `
      <i class="fas fa-tools text-orange-500 mr-2"></i>
      Justifier arrêt de <span class="font-bold">${downtime} minutes</span> - ${hour} Équipe ${team}
    `;
  }
  
  // Afficher le temps total à justifier
  const totalEl = document.getElementById('multiDowntimeTotalDuration');
  if (totalEl) {
    totalEl.textContent = `${downtime} min`;
  }
  
  // Vider la liste actuelle
  updateJustificationsList();
  
  // Afficher le modal
  showModal('multiDowntimeJustificationModal');
}

function showAddCauseModal() {
  if (CONFIG.DEBUG) console.log('🔧 Affichage modal ajout cause');
  
  const categoriesContainer = document.getElementById('equipmentCategoriesGrid');
  
  if (!categoriesContainer) {
    console.error('❌ equipmentCategoriesGrid non trouvé');
    return;
  }
  
  // Récupérer les catégories depuis le dashboard
  const causes = window.dashboard?.getDowntimeCauses() || {};
  
  if (CONFIG.DEBUG) console.log('📊 Causes disponibles:', Object.keys(causes).length, 'catégories');
  
  // Remplir les catégories
  categoriesContainer.innerHTML = '';
  
  Object.keys(causes).forEach(key => {
    const category = causes[key];
    
    const btn = document.createElement('button');
    btn.className = 'category-btn bg-white hover:bg-blue-50 p-4 rounded-lg border-2 border-blue-200 hover:border-blue-400 transition-all flex flex-col items-center gap-2';
    btn.innerHTML = `
      <i class="${category.icon} text-2xl text-blue-600"></i>
      <span class="font-medium text-gray-800">${category.name}</span>
    `;
    btn.onclick = () => {
      if (CONFIG.DEBUG) console.log('🔸 Clic sur catégorie:', key, category.name);
      selectCategory(key, category);
    };
    categoriesContainer.appendChild(btn);
  });
  
  // Afficher le modal
  showModal('addCauseModal');
}

function selectCategory(categoryKey, category) {
  // Fermer le modal des catégories
  hideModal('addCauseModal');
  
  // Ouvrir le modal des causes spécifiques
  showCausesModal(categoryKey, category);
}

function showCausesModal(categoryKey, category) {
  if (CONFIG.DEBUG) {
    console.log('🔧 Affichage modal causes pour', category?.name || 'UNDEFINED');
    console.log('📋 Nombre de causes:', category?.causes?.length || 0);
  }
  
  const titleEl = document.getElementById('selectCauseEquipmentName');
  const causesContainer = document.getElementById('causesList');
  
  if (!causesContainer) {
    console.error('❌ causesList non trouvé dans le DOM');
    return;
  }
  
  // Vérifier que category existe
  if (!category) {
    console.error('❌ category est undefined ou null');
    causesContainer.innerHTML = `
      <div class="p-4 text-center text-red-600">
        <i class="fas fa-exclamation-triangle text-2xl mb-2"></i>
        <p>Erreur: Catégorie non trouvée</p>
      </div>
    `;
    showModal('selectCauseModal');
    return;
  }
  
  // Mettre à jour le titre
  if (titleEl) {
    titleEl.textContent = category.name || 'Catégorie inconnue';
  }
  
  // Vérifier que causes existe et est un tableau
  if (!category.causes || !Array.isArray(category.causes)) {
    console.error('❌ category.causes invalide:', typeof category.causes);
    causesContainer.innerHTML = `
      <div class="p-4 text-center text-red-600">
        <i class="fas fa-exclamation-triangle text-2xl mb-2"></i>
        <p>Aucune cause disponible pour cette catégorie</p>
      </div>
    `;
    showModal('selectCauseModal');
    return;
  }
  
  if (category.causes.length === 0) {
    causesContainer.innerHTML = `
      <div class="p-4 text-center text-orange-600">
        <i class="fas fa-info-circle text-2xl mb-2"></i>
        <p>Aucune cause enregistrée pour cette catégorie</p>
      </div>
    `;
    showModal('selectCauseModal');
    return;
  }
  
  // Remplir les causes
  causesContainer.innerHTML = '';
  
  category.causes.forEach((cause, index) => {
    const causeDiv = document.createElement('div');
    causeDiv.className = 'cause-item bg-white hover:bg-green-50 p-3 rounded-lg border border-gray-200 hover:border-green-400 cursor-pointer transition-all';
    causeDiv.innerHTML = `
      <div class="flex items-center justify-between">
        <span class="text-gray-800">${cause}</span>
        <i class="fas fa-arrow-right text-green-600"></i>
      </div>
    `;
    causeDiv.onclick = (e) => {
      if (CONFIG.DEBUG) console.log('🔸 Clic sur cause:', cause);
      e.preventDefault();
      e.stopPropagation();
      showDurationInput(category.name, cause);
    };
    causesContainer.appendChild(causeDiv);
  });
  
  // Afficher le modal
  showModal('selectCauseModal');
}

function showDurationInput(equipment, cause) {
  if (CONFIG.DEBUG) console.log('🔧 Affichage input durée pour', equipment, cause);
  
  // Fermer le modal des causes
  hideModal('selectCauseModal');
  
  // Mettre à jour les labels
  const equipmentName = document.getElementById('durationEquipmentName');
  const causeName = document.getElementById('durationCauseName');
  const input = document.getElementById('durationInput');
  
  if (equipmentName) equipmentName.textContent = equipment;
  if (causeName) causeName.textContent = cause;
  if (input) input.value = '';
  
  // 🔧 FIX: Mettre à jour la durée restante dans le modal de saisie
  updateRemainingInDurationModal();
  
  // Afficher le modal
  showModal('durationInputModal');
  
  // Focus sur l'input
  if (input) {
    setTimeout(() => input.focus(), 100);
  }
}

// ================================================================
// GESTION DES JUSTIFICATIONS
// ================================================================

function addJustification(equipment, cause, duration) {
  console.log(`➕ Ajout justification: ${equipment} - ${cause} (${duration}min)`);
  
  const id = Date.now().toString();
  state.justifications.push({ equipment, cause, duration, id });
  
  updateJustificationsList();
  updateRemainingTime();
  
  showNotification(`✅ Cause ajoutée: ${cause} (${duration}min)`, 'success');
}

function removeJustification(id) {
  if (CONFIG.DEBUG) console.log('🗑️ Suppression justification:', id);
  
  state.justifications = state.justifications.filter(j => j.id !== id);
  
  updateJustificationsList();
  updateRemainingTime();
  
  showNotification('🗑️ Cause supprimée', 'info');
}

function updateJustificationsList() {
  const container = document.getElementById('multiDowntimeJustificationsList');
  if (!container) return;
  
  if (state.justifications.length === 0) {
    container.innerHTML = `
      <div class="text-center py-4 text-gray-500">
        <i class="fas fa-info-circle text-2xl mb-2"></i>
        <p class="text-sm">Aucune cause ajoutée</p>
      </div>
    `;
    return;
  }
  
  container.innerHTML = state.justifications.map(j => `
    <div class="flex items-center justify-between bg-gray-50 p-3 rounded-lg">
      <div class="flex-1">
        <div class="font-medium text-gray-800">${j.equipment}</div>
        <div class="text-sm text-gray-600">${j.cause}</div>
      </div>
      <div class="flex items-center gap-3">
        <span class="font-bold text-blue-600">${j.duration} min</span>
        <button onclick="window.modules.multiDowntime.removeJustification('${j.id}')" 
                class="text-red-600 hover:text-red-700 hover:bg-red-50 p-2 rounded">
          <i class="fas fa-trash"></i>
        </button>
      </div>
    </div>
  `).join('');
}

function updateRemainingTime() {
  if (!state.currentDowntimeData) return;
  
  const totalJustified = state.justifications.reduce((sum, j) => sum + j.duration, 0);
  const remaining = state.currentDowntimeData.downtime - totalJustified;
  
  const remainingEl = document.getElementById('multiDowntimeRemainingDuration');
  if (remainingEl) {
    remainingEl.textContent = `${remaining} min`;
    
    // Changer la couleur selon le reste
    if (remaining < 0) {
      remainingEl.classList.remove('text-orange-600', 'text-gray-600');
      remainingEl.classList.add('text-red-600');
    } else if (remaining === 0) {
      remainingEl.classList.remove('text-orange-600', 'text-red-600');
      remainingEl.classList.add('text-gray-600');
    } else {
      remainingEl.classList.remove('text-red-600', 'text-gray-600');
      remainingEl.classList.add('text-orange-600');
    }
  }
  
  // Activer/désactiver le bouton valider
  const validateBtn = document.getElementById('validateMultiDowntimeBtn');
  if (validateBtn) {
    if (remaining === 0 && state.justifications.length > 0) {
      validateBtn.disabled = false;
      validateBtn.classList.remove('opacity-50', 'cursor-not-allowed');
    } else {
      validateBtn.disabled = true;
      validateBtn.classList.add('opacity-50', 'cursor-not-allowed');
    }
  }
}

/**
 * 🔧 FIX: Met à jour la durée restante dans le modal de saisie de durée
 * Cette fonction est appelée quand on ouvre le modal de saisie
 */
function updateRemainingInDurationModal() {
  if (!state.currentDowntimeData) return;
  
  const totalJustified = state.justifications.reduce((sum, j) => sum + j.duration, 0);
  const remaining = state.currentDowntimeData.downtime - totalJustified;
  
  const remainingEl = document.getElementById('remainingToJustify');
  if (remainingEl) {
    remainingEl.textContent = `${remaining} min`;
    
    // Changer la couleur selon le reste
    remainingEl.classList.remove('text-orange-600', 'text-gray-600', 'text-red-600', 'text-green-600');
    if (remaining < 0) {
      remainingEl.classList.add('text-red-600');
    } else if (remaining === 0) {
      remainingEl.classList.add('text-green-600');
    } else {
      remainingEl.classList.add('text-orange-600');
    }
  }
}

// ================================================================
// VALIDATION ET SAUVEGARDE
// ================================================================

function validateAndSave() {
  console.log('✅ Validation des justifications...');
  
  if (!state.currentDowntimeData) {
    console.error('❌ Aucune donnée d\'arrêt en cours');
    return;
  }
  
  const totalJustified = state.justifications.reduce((sum, j) => sum + j.duration, 0);
  
  if (totalJustified !== state.currentDowntimeData.downtime) {
    const diff = Math.abs(totalJustified - state.currentDowntimeData.downtime);
    showNotification(`❌ Durée incorrecte (${diff}min de différence)`, 'error');
    return;
  }
  
  if (state.justifications.length === 0) {
    showNotification('❌ Aucune cause ajoutée', 'error');
    return;
  }
  
  // Sauvegarder dans le système
  saveToSystem();
  
  // Fermer tous les modals
  closeAllModals();
  
  // Réinitialiser
  state.justifications = [];
  state.currentDowntimeData = null;
  
  showNotification('✅ Justifications enregistrées avec succès !', 'success');
}

function saveToSystem() {
  const key = `downtime_${state.currentDowntimeData.hour}_${state.currentDowntimeData.team}`;
  const downtimeKey = `${state.currentDowntimeData.hour}_${state.currentDowntimeData.team}`;
  
  // Créer structure de données compatible
  const downtimeData = {
    hour: state.currentDowntimeData.hour,
    team: state.currentDowntimeData.team,
    downtime: state.currentDowntimeData.downtime,
    severity: state.currentDowntimeData.severity,
    justifications: state.justifications.map(j => ({
      equipment: j.equipment,
      cause: j.cause,
      duration: j.duration
    })),
    timestamp: new Date().toISOString()
  };
  
  // Sauvegarder dans window.downtimeJustifications
  if (!window.downtimeJustifications) {
    window.downtimeJustifications = new Map();
  }
  window.downtimeJustifications.set(key, downtimeData);
  
  console.log('💾 Données sauvegardées:', downtimeData);
  
  // Marquer l'arrêt comme justifié dans le dashboard
  if (window.dashboard && window.dashboard.justifiedDowntimes) {
    window.dashboard.justifiedDowntimes.set(downtimeKey, downtimeData);
    console.log('✅ Arrêt marqué comme justifié:', downtimeKey);
    
    // ✅ v1.4.22: CRITIQUE - Capturer les données AVANT setTimeout pour éviter null
    if (typeof window.dashboard.saveJustificationToDatabase === 'function') {
      // Capturer les valeurs maintenant avant que state change
      const capturedHour = state.currentDowntimeData.hour;
      const capturedTeam = state.currentDowntimeData.team;
      const capturedDate = window.dashboard.currentDate;
      
      console.log('🔍 [v1.4.22] Données capturées:', { hour: capturedHour, team: capturedTeam, date: capturedDate });
      
      // Attendre un instant pour que la Map soit mise à jour
      setTimeout(() => {
        window.dashboard.saveJustificationToDatabase({
          date: capturedDate,
          hour: capturedHour,
          team: capturedTeam
        }).then(() => {
          console.log('✅ [v1.4.22] Justification persistée en DB');
        }).catch(err => {
          console.error('❌ [v1.4.22] Erreur persistance DB:', err);
        });
      }, 100); // Délai de 100ms pour s'assurer que la Map est à jour
    }
    
    if (CONFIG.DEBUG) {
      console.log('🔍 Vérification:');
      console.log('  - Map.has():', window.dashboard.justifiedDowntimes.has(downtimeKey));
      console.log('  - Map.size:', window.dashboard.justifiedDowntimes.size);
    }
    
    // Mise à jour visuelle immédiate de la cellule d'arrêt
    if (typeof window.dashboard.updateDowntimeCell === 'function') {
      try {
        window.dashboard.updateDowntimeCell(
          state.currentDowntimeData.hour,
          state.currentDowntimeData.team
        );
        console.log('✅ Cellule d\'arrêt mise à jour visuellement');
      } catch (err) {
        console.error('❌ Erreur updateDowntimeCell:', err);
      }
    }
    
    // Arrêter le clignotement immédiatement
    const elementId = `downtime_${state.currentDowntimeData.hour}_${state.currentDowntimeData.team}`;
    if (typeof window.dashboard.stopBlinking === 'function') {
      try {
        window.dashboard.stopBlinking(elementId);
        console.log('✅ Clignotement arrêté pour:', elementId);
      } catch (err) {
        console.error('❌ Erreur stopBlinking:', err);
      }
    }
    
    // Scanner pour mettre à jour tous les autres clignotements
    if (typeof window.dashboard.scanAndBlinkDowntimes === 'function') {
      try {
        window.dashboard.scanAndBlinkDowntimes();
        console.log('✅ Tableau re-scanné et clignotements mis à jour');
      } catch (err) {
        console.error('❌ Erreur scanAndBlinkDowntimes:', err);
      }
    }
  }
  
  // Mise à jour du bouton "JUSTIFIER" dans les alertes prioritaires
  try {
    const alertKey = `${state.currentDowntimeData.hour}_${state.currentDowntimeData.team}`;
    const alertElement = document.querySelector(`#priorityAlertsContainer [data-key="${alertKey}"]`);
    
    if (alertElement) {
      const justifyButton = alertElement.querySelector('.justify-alert-button');
      if (justifyButton) {
        justifyButton.innerHTML = '<i class="fas fa-check-circle"></i> Justifié';
        justifyButton.disabled = true;
        justifyButton.classList.remove('bg-blue-500', 'hover:bg-blue-600');
        justifyButton.classList.add('bg-green-500', 'opacity-75', 'cursor-not-allowed');
        console.log(`✅ Bouton Justifier pour ${alertKey} mis à jour.`);
      }
    }
  } catch (error) {
    console.error("Erreur lors de la mise à jour du bouton d'alerte:", error);
  }
  
  // Afficher le cerveau IA pulsant dans la colonne Actions
  if (window.dashboard && typeof window.dashboard.showAIBrainIcon === 'function') {
    setTimeout(() => {
      window.dashboard.showAIBrainIcon(downtimeData);
    }, CONFIG.AI_BRAIN_DELAY);
  }
  
  // Déclencher sauvegarde KV
  if (window.kvSync && typeof window.kvSync.triggerAutoSave === 'function') {
    window.kvSync.triggerAutoSave();
  }
}

// ================================================================
// UI HELPERS
// ================================================================

function showNotification(message, type = 'info') {
  let notification = document.getElementById('multi-downtime-notification');
  
  if (!notification) {
    notification = document.createElement('div');
    notification.id = 'multi-downtime-notification';
    notification.style.cssText = `
      position: fixed;
      top: 20px;
      right: 20px;
      padding: 12px 20px;
      border-radius: 8px;
      font-size: 14px;
      font-weight: 500;
      box-shadow: 0 4px 12px rgba(0,0,0,0.15);
      z-index: 10001;
      transition: opacity 0.3s ease;
    `;
    document.body.appendChild(notification);
  }
  
  if (type === 'success') {
    notification.style.backgroundColor = '#10b981';
    notification.style.color = 'white';
  } else if (type === 'error') {
    notification.style.backgroundColor = '#ef4444';
    notification.style.color = 'white';
  } else {
    notification.style.backgroundColor = '#3b82f6';
    notification.style.color = 'white';
  }
  
  notification.textContent = message;
  notification.style.opacity = '1';
  
  setTimeout(() => {
    notification.style.opacity = '0';
  }, CONFIG.NOTIFICATION_DURATION);
}

// ================================================================
// EVENT LISTENERS
// ================================================================

function setupEventListeners() {
  console.log('🔧 Configuration des event listeners...');
  
  // Bouton "Ajouter une cause"
  const addCauseBtn = document.getElementById('addDowntimeCauseBtn');
  if (addCauseBtn) {
    addCauseBtn.addEventListener('click', () => {
      if (CONFIG.DEBUG) console.log('🔘 Clic sur Ajouter une cause');
      showAddCauseModal();
    });
  }
  
  // Bouton "Valider les justifications"
  const validateBtn = document.getElementById('validateMultiDowntimeBtn');
  if (validateBtn) {
    validateBtn.addEventListener('click', (e) => {
      console.log('🔘 Clic sur Valider les justifications');
      e.preventDefault();
      e.stopPropagation();
      validateAndSave();
    });
  }
  
  // Boutons de fermeture des modales
  const closeAddCauseBtn = document.getElementById('closeAddCauseModalBtn');
  if (closeAddCauseBtn) {
    closeAddCauseBtn.addEventListener('click', () => {
      hideModal('addCauseModal');
    });
  }
  
  const closeSelectCauseBtn = document.getElementById('closeSelectCauseModalBtn');
  if (closeSelectCauseBtn) {
    closeSelectCauseBtn.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      hideModal('selectCauseModal');
    });
  }
  
  // Fermer le modal en cliquant sur le fond noir
  const selectCauseModal = document.getElementById('selectCauseModal');
  if (selectCauseModal) {
    selectCauseModal.addEventListener('click', (e) => {
      if (e.target === selectCauseModal) {
        hideModal('selectCauseModal');
      }
    });
  }
  
  const cancelDurationBtn = document.getElementById('cancelDurationBtn');
  if (cancelDurationBtn) {
    cancelDurationBtn.addEventListener('click', () => {
      hideModal('durationInputModal');
    });
  }
  
  const backToEquipmentBtn = document.getElementById('backToEquipmentBtn');
  if (backToEquipmentBtn) {
    backToEquipmentBtn.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      hideModal('selectCauseModal');
      showAddCauseModal();
    });
  }
  
  const confirmDurationBtn = document.getElementById('confirmDurationBtn');
  if (confirmDurationBtn) {
    confirmDurationBtn.addEventListener('click', () => {
      const input = document.getElementById('durationInput');
      const equipment = document.getElementById('durationEquipmentName').textContent;
      const cause = document.getElementById('durationCauseName').textContent;
      const duration = parseInt(input.value) || 0;
      
      if (duration > 0) {
        addJustification(equipment, cause, duration);
        hideModal('durationInputModal');
      } else {
        alert('⚠️ Veuillez saisir une durée valide (> 0 minutes)');
      }
    });
  }
  
  // Bouton fermer modale principale
  const closeMainBtn = document.getElementById('closeMultiDowntimeBtn');
  if (closeMainBtn) {
    closeMainBtn.addEventListener('click', () => {
      hideModal('multiDowntimeJustificationModal');
      // Réinitialiser les données
      state.justifications = [];
      state.currentDowntimeData = null;
    });
  }
  
  console.log('✅ Tous les event listeners configurés');
}

// ================================================================
// FONCTION D'INITIALISATION
// ================================================================

export function initMultiDowntime() {
  console.log('🔧 Initialisation système justifications multiples ES6...');
  
  // Attendre que le DOM soit prêt
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
      setupEventListeners();
    });
  } else {
    setupEventListeners();
  }
  
  // Exposer API globalement pour backward compatibility
  window.multiDowntimeJustifications = {
    open,
    showModal,
    hideModal,
    closeAllModals,
    currentDowntimeData: state.currentDowntimeData,
    justifications: state.justifications
  };
  
  console.log('✅ Module justifications multiples initialisé');
}

// ================================================================
// EXPORT API
// ================================================================

export const multiDowntimeAPI = {
  init: initMultiDowntime,
  open,
  showModal,
  hideModal,
  closeAllModals,
  addJustification,
  removeJustification,
  validateAndSave,
  config: CONFIG
};
