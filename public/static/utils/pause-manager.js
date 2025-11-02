/**
 * pause-manager.js v4.0.84
 * Gestionnaire des heures de pause configurables
 * 
 * Permet aux opérateurs de :
 * - Visualiser les pauses actuelles
 * - Ajouter/supprimer des heures de pause
 * - Réinitialiser aux valeurs par défaut
 * - Sauvegarder dans localStorage
 * - Recalculer automatiquement les objectifs (pause = objectif / 2)
 */

class PauseManager {
  constructor() {
    this.storageKey = 'configured_pause_hours';
    this.defaultPauses = ['10:00', '17:00', '10h-11h', '17h-18h'];
    this.pauses = this.loadPauses();
    
    this.initializeUI();
    this.attachEventListeners();
    
    logger.info('✅ [PauseManager] Initialisé avec', this.pauses.length, 'pauses');
  }
  
  /**
   * Charge les pauses depuis localStorage
   */
  loadPauses() {
    try {
      const stored = localStorage.getItem(this.storageKey);
      if (stored) {
        const parsed = JSON.parse(stored);
        logger.debug('📥 [PauseManager] Pauses chargées:', parsed);
        return parsed;
      }
    } catch (e) {
      logger.error('❌ [PauseManager] Erreur chargement pauses:', e);
    }
    
    // Valeurs par défaut
    return [...this.defaultPauses];
  }
  
  /**
   * Sauvegarde les pauses dans localStorage
   */
  savePauses() {
    try {
      localStorage.setItem(this.storageKey, JSON.stringify(this.pauses));
      logger.info('💾 [PauseManager] Pauses sauvegardées:', this.pauses);
      return true;
    } catch (e) {
      logger.error('❌ [PauseManager] Erreur sauvegarde pauses:', e);
      return false;
    }
  }
  
  /**
   * Réinitialise aux pauses par défaut
   */
  resetToDefaults() {
    this.pauses = [...this.defaultPauses];
    this.savePauses();
    this.renderPausesList();
    logger.info('🔄 [PauseManager] Réinitialisé aux valeurs par défaut');
  }
  
  /**
   * Ajoute une nouvelle pause
   */
  addPause(hour) {
    hour = hour.trim();
    
    // Validation format
    if (!this.validateHourFormat(hour)) {
      this.showNotification('❌ Format d\'heure invalide', 'error');
      return false;
    }
    
    // Vérifier doublon
    if (this.pauses.includes(hour)) {
      this.showNotification('⚠️ Cette heure de pause existe déjà', 'warning');
      return false;
    }
    
    // Vérifier si c'est une heure fragmentée (travail)
    if (this.isFragmentedHour(hour)) {
      this.showNotification('⚠️ Cette heure est une période de travail fragmentée (vendredi)', 'warning');
      return false;
    }
    
    this.pauses.push(hour);
    this.renderPausesList();
    logger.info('✅ [PauseManager] Pause ajoutée:', hour);
    return true;
  }
  
  /**
   * Supprime une pause
   */
  removePause(hour) {
    const index = this.pauses.indexOf(hour);
    if (index > -1) {
      this.pauses.splice(index, 1);
      this.renderPausesList();
      logger.info('🗑️ [PauseManager] Pause supprimée:', hour);
      return true;
    }
    return false;
  }
  
  /**
   * Valide le format d'heure
   */
  validateHourFormat(hour) {
    // Format HH:00
    const formatShort = /^\d{1,2}:00$/;
    // Format HHh-HHh
    const formatRange = /^\d{1,2}h-\d{1,2}h$/;
    
    return formatShort.test(hour) || formatRange.test(hour);
  }
  
  /**
   * Vérifie si c'est une heure fragmentée (travail vendredi)
   */
  isFragmentedHour(hour) {
    const fragmentedHours = ['11h-11h45', '11h45-12h', '18h-18h30'];
    return fragmentedHours.includes(hour);
  }
  
  /**
   * Initialise l'interface utilisateur
   */
  initializeUI() {
    // La modale est déjà dans le HTML (index.tsx)
    this.modal = document.getElementById('managePausesModal');
    this.pausesList = document.getElementById('pausesList');
    
    if (!this.modal || !this.pausesList) {
      logger.error('❌ [PauseManager] Éléments UI non trouvés');
      return;
    }
    
    this.renderPausesList();
  }
  
  /**
   * Attache les écouteurs d'événements
   */
  attachEventListeners() {
    // Bouton ouvrir modale
    const openBtn = document.getElementById('managePausesBtn');
    if (openBtn) {
      openBtn.addEventListener('click', () => this.openModal());
    }
    
    // Bouton fermer modale
    const closeBtn = document.getElementById('closePausesModalBtn');
    if (closeBtn) {
      closeBtn.addEventListener('click', () => this.closeModal());
    }
    
    // Bouton ajouter pause
    const addBtn = document.getElementById('addPauseBtn');
    if (addBtn) {
      addBtn.addEventListener('click', () => this.handleAddPause());
    }
    
    // Bouton réinitialiser
    const resetBtn = document.getElementById('resetDefaultPausesBtn');
    if (resetBtn) {
      resetBtn.addEventListener('click', () => {
        if (confirm('Voulez-vous vraiment réinitialiser aux pauses par défaut ?')) {
          this.resetToDefaults();
          this.showNotification('✅ Pauses réinitialisées', 'success');
        }
      });
    }
    
    // Bouton sauvegarder
    const saveBtn = document.getElementById('savePausesBtn');
    if (saveBtn) {
      saveBtn.addEventListener('click', () => this.handleSavePauses());
    }
    
    // Fermer si clic en dehors
    this.modal.addEventListener('click', (e) => {
      if (e.target === this.modal) {
        this.closeModal();
      }
    });
    
    // Touche Échap pour fermer
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && !this.modal.classList.contains('hidden')) {
        this.closeModal();
      }
    });
    
    logger.debug('✅ [PauseManager] Écouteurs attachés');
  }
  
  /**
   * Ouvre la modale
   */
  openModal() {
    if (this.modal) {
      this.modal.classList.remove('hidden');
      this.renderPausesList();
      logger.debug('👁️ [PauseManager] Modale ouverte');
    }
  }
  
  /**
   * Ferme la modale
   */
  closeModal() {
    if (this.modal) {
      this.modal.classList.add('hidden');
      logger.debug('👁️ [PauseManager] Modale fermée');
    }
  }
  
  /**
   * Gère l'ajout d'une pause
   */
  handleAddPause() {
    const input = document.getElementById('newPauseHour');
    if (!input) return;
    
    const hour = input.value.trim();
    if (!hour) {
      this.showNotification('⚠️ Veuillez saisir une heure', 'warning');
      return;
    }
    
    if (this.addPause(hour)) {
      input.value = '';
      this.showNotification('✅ Pause ajoutée avec succès', 'success');
    }
  }
  
  /**
   * Gère la sauvegarde des pauses
   */
  handleSavePauses() {
    if (this.savePauses()) {
      this.showNotification('✅ Configuration sauvegardée', 'success');
      
      // Recharger le tableau pour appliquer les changements
      if (window.productionDashboard) {
        logger.info('🔄 [PauseManager] Rechargement du tableau pour appliquer les pauses...');
        window.productionDashboard.loadMainTableData();
      }
      
      // Fermer la modale après sauvegarde
      setTimeout(() => this.closeModal(), 1000);
    } else {
      this.showNotification('❌ Erreur lors de la sauvegarde', 'error');
    }
  }
  
  /**
   * Affiche la liste des pauses
   */
  renderPausesList() {
    if (!this.pausesList) return;
    
    if (this.pauses.length === 0) {
      this.pausesList.innerHTML = `
        <div class="text-center text-gray-400 py-8">
          <i class="fas fa-coffee text-4xl mb-2"></i>
          <p class="text-sm">Aucune pause configurée</p>
        </div>
      `;
      return;
    }
    
    this.pausesList.innerHTML = this.pauses.map(hour => `
      <div class="flex items-center justify-between bg-amber-50 border border-amber-200 px-4 py-3 rounded-lg group hover:bg-amber-100 transition-all">
        <div class="flex items-center gap-3">
          <div class="bg-amber-500 p-2 rounded-lg">
            <i class="fas fa-coffee text-white text-sm"></i>
          </div>
          <div>
            <span class="font-semibold text-gray-800">${hour}</span>
            <p class="text-xs text-gray-500">Objectif: 50% de l'objectif horaire</p>
          </div>
        </div>
        <button 
          class="bg-red-500 hover:bg-red-600 text-white px-3 py-1 rounded-lg text-sm font-medium transition-all opacity-0 group-hover:opacity-100"
          onclick="window.pauseManager.removePause('${hour}')"
        >
          <i class="fas fa-trash mr-1"></i>
          Supprimer
        </button>
      </div>
    `).join('');
  }
  
  /**
   * Affiche une notification temporaire
   */
  showNotification(message, type = 'info') {
    // Utiliser le système de notification existant ou créer un simple toast
    const colors = {
      success: 'bg-green-500',
      error: 'bg-red-500',
      warning: 'bg-orange-500',
      info: 'bg-blue-500'
    };
    
    const toast = document.createElement('div');
    toast.className = `fixed top-4 right-4 ${colors[type]} text-white px-6 py-3 rounded-lg shadow-lg z-[100] transition-all`;
    toast.innerHTML = `
      <div class="flex items-center gap-2">
        <span>${message}</span>
      </div>
    `;
    
    document.body.appendChild(toast);
    
    // Animation d'entrée
    setTimeout(() => {
      toast.style.opacity = '1';
      toast.style.transform = 'translateY(0)';
    }, 10);
    
    // Suppression après 3 secondes
    setTimeout(() => {
      toast.style.opacity = '0';
      toast.style.transform = 'translateY(-20px)';
      setTimeout(() => toast.remove(), 300);
    }, 3000);
  }
  
  /**
   * Obtient les pauses actuelles
   */
  getPauses() {
    return [...this.pauses];
  }
  
  /**
   * Vérifie si une heure est une pause
   */
  isBreak(hour) {
    return this.pauses.includes(hour);
  }
}

// Initialisation globale
window.PauseManager = PauseManager;
logger.info('📦 [pause-manager.js] Module chargé');
