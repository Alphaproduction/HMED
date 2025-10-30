/**
 * 🔧 SYSTÈME DE JUSTIFICATION MULTIPLE D'ARRÊTS - RECONSTRUCTION COMPLÈTE
 * 
 * VERSION: v3.0.0 - Reconstruction from scratch
 * DATE: 2025-10-30
 * 
 * ARCHITECTURE SIMPLIFIÉE:
 * - Pas de dépendances externes (logger optionnel)
 * - Initialisation garantie via DOMContentLoaded
 * - Code ultra-robuste avec fallbacks partout
 */

// 🚀 INITIALISATION GARANTIE - Attend que le DOM soit prêt
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initMultiDowntimeSystem);
} else {
  initMultiDowntimeSystem();
}

function initMultiDowntimeSystem() {
  console.log('🔧 [MULTI-DOWNTIME v3.0.0] Initialisation du système...');
  
  // Logger optionnel (ne bloque jamais l'exécution)
  const logger = window.logger || {
    info: (...args) => console.log('[INFO]', ...args),
    debug: (...args) => console.log('[DEBUG]', ...args),
    warn: (...args) => console.warn('[WARN]', ...args),
    error: (...args) => console.error('[ERROR]', ...args)
  };

  // ====================================================================
  // ÉTAT GLOBAL
  // ====================================================================
  const state = {
    currentDowntimeData: null,  // {downtime, severity, hour, team}
    justifications: []          // [{equipment, cause, duration, id}]
  };

  // ====================================================================
  // UTILITAIRES DOM
  // ====================================================================
  function showModal(modalId) {
    const modal = document.getElementById(modalId);
    if (modal) {
      modal.classList.remove('hidden');
      modal.classList.remove('pointer-events-none');
      modal.style.display = 'flex';
      logger.debug(`✅ Modal ${modalId} affiché`);
    } else {
      logger.error(`❌ Modal ${modalId} introuvable`);
    }
  }

  function hideModal(modalId) {
    const modal = document.getElementById(modalId);
    if (modal) {
      modal.classList.add('hidden');
      modal.classList.add('pointer-events-none');
      modal.style.display = 'none';
      logger.debug(`✅ Modal ${modalId} masqué`);
    }
  }

  // ====================================================================
  // GESTION DES JUSTIFICATIONS
  // ====================================================================
  function addJustification() {
    const equipmentSelect = document.getElementById('multi-equipment-select');
    const causeSelect = document.getElementById('multi-cause-select');
    const durationInput = document.getElementById('multi-duration-input');

    if (!equipmentSelect || !causeSelect || !durationInput) {
      logger.error('❌ Éléments du formulaire introuvables');
      return;
    }

    const equipment = equipmentSelect.value;
    const cause = causeSelect.value;
    const duration = parseInt(durationInput.value) || 0;

    if (!equipment || !cause || duration <= 0) {
      alert('❌ Veuillez remplir tous les champs correctement');
      return;
    }

    const justification = {
      id: Date.now(),
      equipment: equipment,
      cause: cause,
      duration: duration
    };

    state.justifications.push(justification);
    logger.info('✅ Justification ajoutée:', justification);

    // Réinitialiser le formulaire
    equipmentSelect.value = '';
    causeSelect.value = '';
    durationInput.value = '';

    // Mettre à jour l'affichage
    updateJustificationsList();
    updateTotalDuration();
  }

  function removeJustification(id) {
    const index = state.justifications.findIndex(j => j.id === id);
    if (index !== -1) {
      state.justifications.splice(index, 1);
      logger.info('✅ Justification supprimée:', id);
      updateJustificationsList();
      updateTotalDuration();
    }
  }

  function updateJustificationsList() {
    const listContainer = document.getElementById('multi-justifications-list');
    if (!listContainer) return;

    if (state.justifications.length === 0) {
      listContainer.innerHTML = '<p class="text-gray-500 text-center py-4">Aucune justification ajoutée</p>';
      return;
    }

    listContainer.innerHTML = state.justifications.map(j => `
      <div class="flex items-center justify-between p-3 bg-gray-50 rounded border">
        <div class="flex-1">
          <div class="font-semibold text-sm">${j.equipment}</div>
          <div class="text-xs text-gray-600">${j.cause}</div>
        </div>
        <div class="flex items-center gap-3">
          <span class="font-bold text-blue-600">${j.duration} min</span>
          <button onclick="window.multiDowntimeJustifications.remove(${j.id})" 
                  class="text-red-500 hover:text-red-700">
            <i class="fas fa-times"></i>
          </button>
        </div>
      </div>
    `).join('');
  }

  function updateTotalDuration() {
    const totalDurationEl = document.getElementById('multi-total-duration');
    const maxDurationEl = document.getElementById('multi-max-duration');
    
    if (!totalDurationEl || !maxDurationEl) return;

    const total = state.justifications.reduce((sum, j) => sum + j.duration, 0);
    const max = state.currentDowntimeData ? state.currentDowntimeData.downtime : 0;

    totalDurationEl.textContent = total;
    maxDurationEl.textContent = max;

    // Colorier en rouge si dépassement
    if (total > max) {
      totalDurationEl.classList.add('text-red-600');
      totalDurationEl.classList.remove('text-green-600');
    } else {
      totalDurationEl.classList.add('text-green-600');
      totalDurationEl.classList.remove('text-red-600');
    }
  }

  // ====================================================================
  // SAUVEGARDE EN BASE DE DONNÉES
  // ====================================================================
  async function saveJustifications() {
    if (state.justifications.length === 0) {
      alert('❌ Veuillez ajouter au moins une justification');
      return;
    }

    const total = state.justifications.reduce((sum, j) => sum + j.duration, 0);
    const max = state.currentDowntimeData ? state.currentDowntimeData.downtime : 0;

    if (total > max) {
      const confirm = window.confirm(`⚠️ La durée totale (${total} min) dépasse l'arrêt (${max} min). Continuer ?`);
      if (!confirm) return;
    }

    const saveButton = document.getElementById('multi-save-button');
    if (saveButton) {
      saveButton.disabled = true;
      saveButton.textContent = 'Sauvegarde...';
    }

    try {
      const productionDate = document.getElementById('productionDate')?.value || new Date().toISOString().split('T')[0];

      // Sauvegarder chaque justification
      for (const justif of state.justifications) {
        const payload = {
          production_date: productionDate,
          hour_range: state.currentDowntimeData?.hour || '',
          team: state.currentDowntimeData?.team || 1,
          equipment: justif.equipment,
          category: justif.equipment, // Compatibilité
          cause: justif.cause,
          reason: justif.cause, // Compatibilité
          duration: justif.duration,
          priority: state.currentDowntimeData?.severity || 'normal'
        };

        logger.info('📤 Sauvegarde justification:', payload);

        const response = await fetch('/api/justifications', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        });

        if (!response.ok) {
          throw new Error(`Erreur HTTP ${response.status}`);
        }

        const result = await response.json();
        logger.info('✅ Justification sauvegardée:', result);
      }

      alert(`✅ ${state.justifications.length} justification(s) sauvegardée(s) avec succès !`);
      
      // Fermer le modal et réinitialiser
      closeModal();
      
      // Recharger les données de production
      if (window.app && typeof window.app.loadProductionData === 'function') {
        window.app.loadProductionData();
      }

    } catch (error) {
      logger.error('❌ Erreur sauvegarde:', error);
      alert(`❌ Erreur lors de la sauvegarde: ${error.message}`);
    } finally {
      if (saveButton) {
        saveButton.disabled = false;
        saveButton.textContent = 'Sauvegarder';
      }
    }
  }

  // ====================================================================
  // OUVERTURE DU MODAL
  // ====================================================================
  function openModal(downtime, severity, hour, team) {
    logger.info('🔓 Ouverture modal justifications:', { downtime, severity, hour, team });

    // Stocker les données
    state.currentDowntimeData = { downtime, severity, hour, team };
    state.justifications = [];

    // Mettre à jour l'affichage
    const titleEl = document.getElementById('multi-downtime-title');
    if (titleEl) {
      titleEl.textContent = `Justifier l'arrêt: ${hour} - Équipe ${team} (${downtime} min)`;
    }

    updateJustificationsList();
    updateTotalDuration();

    // Afficher le modal
    showModal('multiDowntimeModal');
  }

  // ====================================================================
  // FERMETURE DU MODAL
  // ====================================================================
  function closeModal() {
    hideModal('multiDowntimeModal');
    state.currentDowntimeData = null;
    state.justifications = [];
    logger.info('🔒 Modal fermé');
  }

  // ====================================================================
  // INITIALISATION DES EVENT LISTENERS
  // ====================================================================
  function initEventListeners() {
    // Bouton Ajouter
    const addButton = document.getElementById('multi-add-button');
    if (addButton) {
      addButton.addEventListener('click', addJustification);
      logger.debug('✅ Event listener: Bouton Ajouter');
    }

    // Bouton Sauvegarder
    const saveButton = document.getElementById('multi-save-button');
    if (saveButton) {
      saveButton.addEventListener('click', saveJustifications);
      logger.debug('✅ Event listener: Bouton Sauvegarder');
    }

    // Bouton Fermer
    const closeButton = document.getElementById('multi-close-button');
    if (closeButton) {
      closeButton.addEventListener('click', closeModal);
      logger.debug('✅ Event listener: Bouton Fermer');
    }

    // Clic sur le fond (backdrop)
    const modal = document.getElementById('multiDowntimeModal');
    if (modal) {
      modal.addEventListener('click', (e) => {
        if (e.target === modal) {
          closeModal();
        }
      });
      logger.debug('✅ Event listener: Backdrop');
    }
  }

  // ====================================================================
  // EXPOSITION DE L'API GLOBALE
  // ====================================================================
  window.multiDowntimeJustifications = {
    open: openModal,
    close: closeModal,
    add: addJustification,
    remove: removeJustification,
    save: saveJustifications,
    getState: () => state
  };

  // Initialiser les event listeners
  initEventListeners();

  logger.info('✅ [MULTI-DOWNTIME v3.0.0] Système initialisé avec succès');
  logger.info('✅ API disponible:', Object.keys(window.multiDowntimeJustifications));
  console.log('%c✅ MULTI-DOWNTIME v3.0.0 READY', 'color: green; font-weight: bold; font-size: 14px');
}
