/**
 * 🔀 MODE MANAGER - Gestionnaire Intelligent de Modes Production/Historique
 * @version 1.0.0
 * 
 * OBJECTIF: Source UNIQUE de vérité pour le basculement entre modes
 * 
 * MODES:
 * - PRODUCTION: Données live depuis D1, lecture/écriture autorisée
 * - HISTORY: Données archivées depuis D2, LECTURE SEULE
 * 
 * RÈGLES STRICTES:
 * 1. Date = aujourd'hui → TOUJOURS mode PRODUCTION (sauf demande explicite)
 * 2. Date dans le passé → TOUJOURS mode HISTORY
 * 3. Les modes sont STRICTEMENT INDÉPENDANTS
 * 4. Aucun flag global éparpillé - tout passe par ModeManager
 */

class ModeManager {
  constructor() {
    // 🔒 État interne privé - source unique de vérité
    this._currentMode = 'PRODUCTION'; // 'PRODUCTION' ou 'HISTORY'
    this._currentDate = null;
    this._isTransitioning = false;
    this._listeners = new Set();
    this._lastTransition = null;
    
    // 🔧 Configuration
    this.config = {
      transitionCooldown: 500,  // Délai minimum entre transitions (ms)
      debugMode: true,
      autoResumeOnToday: true   // Revenir automatiquement en production si date = aujourd'hui
    };
    
    this._init();
  }
  
  _init() {
    console.log('🔀 [ModeManager v1.0.0] Initialisation...');
    
    // Déterminer la date d'aujourd'hui
    this._today = this._getLocalDateString();
    this._currentDate = this._today;
    
    // Définir le mode initial
    this._currentMode = 'PRODUCTION';
    
    // Exposer globalement
    window.ModeManager = this;
    
    // Synchroniser les anciens flags pour compatibilité
    this._syncLegacyFlags();
    
    console.log(`✅ [ModeManager] Initialisé en mode ${this._currentMode} pour ${this._currentDate}`);
  }
  
  /**
   * 📅 Obtenir la date locale au format YYYY-MM-DD
   */
  _getLocalDateString() {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }
  
  /**
   * 🔄 Synchroniser les anciens flags globaux (compatibilité)
   * Ces flags seront progressivement dépréciés
   */
  _syncLegacyFlags() {
    const isHistory = this._currentMode === 'HISTORY';
    
    // Mettre à jour les anciens flags
    window.IS_HISTORY_MODE = isHistory;
    window.FORCE_HISTORY_MODE = false; // Plus jamais utilisé directement
    
    // Gérer ProductionSync
    if (isHistory) {
      window.ProductionSync?.pause?.();
    } else {
      window.ProductionSync?.resume?.();
    }
  }
  
  /**
   * 📊 Obtenir le mode actuel
   * @returns {'PRODUCTION'|'HISTORY'}
   */
  get mode() {
    return this._currentMode;
  }
  
  /**
   * 📅 Obtenir la date actuellement affichée
   * @returns {string} Format YYYY-MM-DD
   */
  get currentDate() {
    return this._currentDate;
  }
  
  /**
   * ✅ Vérifie si on est en mode production
   */
  get isProduction() {
    return this._currentMode === 'PRODUCTION';
  }
  
  /**
   * 📖 Vérifie si on est en mode historique
   */
  get isHistory() {
    return this._currentMode === 'HISTORY';
  }
  
  /**
   * 🔄 Vérifie si une transition est en cours
   */
  get isTransitioning() {
    return this._isTransitioning;
  }
  
  /**
   * 📅 Vérifie si la date actuelle est aujourd'hui
   */
  get isToday() {
    this._today = this._getLocalDateString(); // Rafraîchir
    return this._currentDate === this._today;
  }
  
  /**
   * 🔀 MÉTHODE PRINCIPALE: Changer de date et déterminer automatiquement le mode
   * @param {string} date - Date au format YYYY-MM-DD
   * @param {Object} options - Options de transition
   * @returns {Promise<{success: boolean, mode: string, date: string}>}
   */
  async setDate(date, options = {}) {
    const {
      forceMode = null,  // 'PRODUCTION' ou 'HISTORY' pour forcer un mode
      silent = false     // Ne pas déclencher les listeners
    } = options;
    
    // 🔒 Vérifier si une transition est déjà en cours
    if (this._isTransitioning) {
      console.warn('⚠️ [ModeManager] Transition déjà en cours, requête ignorée');
      return { success: false, reason: 'TRANSITION_IN_PROGRESS' };
    }
    
    // 🔒 Vérifier le cooldown
    const now = Date.now();
    if (this._lastTransition && (now - this._lastTransition) < this.config.transitionCooldown) {
      console.warn(`⚠️ [ModeManager] Cooldown actif (${this.config.transitionCooldown}ms)`);
      return { success: false, reason: 'COOLDOWN_ACTIVE' };
    }
    
    this._isTransitioning = true;
    this._lastTransition = now;
    
    try {
      // Rafraîchir la date d'aujourd'hui
      this._today = this._getLocalDateString();
      
      const previousMode = this._currentMode;
      const previousDate = this._currentDate;
      
      // 📅 Déterminer le nouveau mode
      let newMode;
      
      if (forceMode && ['PRODUCTION', 'HISTORY'].includes(forceMode)) {
        // Mode forcé explicitement
        newMode = forceMode;
        console.log(`🔧 [ModeManager] Mode FORCÉ: ${forceMode}`);
      } else if (date === this._today) {
        // Date = aujourd'hui → TOUJOURS production
        newMode = 'PRODUCTION';
      } else if (date < this._today) {
        // Date dans le passé → TOUJOURS historique
        newMode = 'HISTORY';
      } else {
        // Date dans le futur → Production (rare mais possible)
        newMode = 'PRODUCTION';
      }
      
      // 📊 Logger la transition
      if (this.config.debugMode) {
        console.log('');
        console.log('╔══════════════════════════════════════════════════════════════╗');
        console.log('║               🔀 MODE MANAGER - TRANSITION                   ║');
        console.log('╠══════════════════════════════════════════════════════════════╣');
        console.log(`║  📅 Date: ${previousDate} → ${date}`);
        console.log(`║  🔄 Mode: ${previousMode} → ${newMode}`);
        console.log(`║  📆 Aujourd'hui: ${this._today}`);
        console.log(`║  ⏰ Timestamp: ${new Date().toISOString()}`);
        console.log('╚══════════════════════════════════════════════════════════════╝');
        console.log('');
      }
      
      // ✅ Appliquer le changement
      this._currentDate = date;
      this._currentMode = newMode;
      
      // 🔄 Synchroniser les anciens flags
      this._syncLegacyFlags();
      
      // 🔔 Notifier les listeners
      if (!silent) {
        await this._notifyListeners({
          type: 'MODE_CHANGE',
          previousMode,
          newMode,
          previousDate,
          newDate: date,
          isToday: date === this._today,
          timestamp: now
        });
      }
      
      return {
        success: true,
        mode: newMode,
        date: date,
        isToday: date === this._today,
        modeChanged: previousMode !== newMode
      };
      
    } finally {
      this._isTransitioning = false;
    }
  }
  
  /**
   * 📖 Basculer vers le mode HISTORIQUE pour une date
   * @param {string} date - Date au format YYYY-MM-DD
   */
  async switchToHistory(date) {
    console.log(`📖 [ModeManager] Demande de basculement vers HISTORIQUE: ${date}`);
    return this.setDate(date, { forceMode: 'HISTORY' });
  }
  
  /**
   * ✏️ Basculer vers le mode PRODUCTION (aujourd'hui)
   */
  async switchToProduction() {
    this._today = this._getLocalDateString();
    console.log(`✏️ [ModeManager] Demande de basculement vers PRODUCTION: ${this._today}`);
    return this.setDate(this._today, { forceMode: 'PRODUCTION' });
  }
  
  /**
   * 🔙 Retour à aujourd'hui en mode production
   */
  async returnToToday() {
    console.log('🔙 [ModeManager] Retour à aujourd\'hui demandé');
    return this.switchToProduction();
  }
  
  /**
   * 📡 Obtenir l'endpoint API approprié pour le mode actuel
   * @param {string} team - Équipe (optionnel)
   * @returns {Object} {endpoint, source, readonly}
   */
  getApiEndpoint(team = 'all') {
    if (this._currentMode === 'HISTORY') {
      return {
        endpoint: `/api/history/${this._currentDate}?team=${team}`,
        source: 'D2',
        readonly: true,
        mode: 'HISTORY'
      };
    } else {
      return {
        endpoint: `/api/production/${this._currentDate}?team=${team}`,
        source: 'D1',
        readonly: false,
        mode: 'PRODUCTION'
      };
    }
  }
  
  /**
   * 🔔 Ajouter un listener pour les changements de mode
   * @param {Function} callback - Fonction appelée lors des changements
   * @returns {Function} Fonction pour supprimer le listener
   */
  addListener(callback) {
    this._listeners.add(callback);
    return () => this._listeners.delete(callback);
  }
  
  /**
   * 🔔 Notifier tous les listeners
   */
  async _notifyListeners(event) {
    for (const listener of this._listeners) {
      try {
        await listener(event);
      } catch (error) {
        console.error('❌ [ModeManager] Erreur listener:', error);
      }
    }
    
    // Émettre aussi un événement DOM
    window.dispatchEvent(new CustomEvent('mode-change', { detail: event }));
  }
  
  /**
   * 🛡️ Vérifie si l'écriture est autorisée
   */
  canWrite() {
    return this._currentMode === 'PRODUCTION';
  }
  
  /**
   * 🛡️ Bloque l'écriture si en mode historique
   * @throws {Error} Si en mode historique
   */
  assertWritable() {
    if (!this.canWrite()) {
      throw new Error('❌ Écriture interdite en mode HISTORIQUE (lecture seule)');
    }
  }
  
  /**
   * 📊 Obtenir un résumé de l'état actuel
   */
  getStatus() {
    return {
      mode: this._currentMode,
      date: this._currentDate,
      today: this._today,
      isToday: this._currentDate === this._today,
      isProduction: this._currentMode === 'PRODUCTION',
      isHistory: this._currentMode === 'HISTORY',
      canWrite: this.canWrite(),
      isTransitioning: this._isTransitioning,
      lastTransition: this._lastTransition,
      legacyFlags: {
        IS_HISTORY_MODE: window.IS_HISTORY_MODE,
        FORCE_HISTORY_MODE: window.FORCE_HISTORY_MODE
      }
    };
  }
  
  /**
   * 🔧 Forcer une resynchronisation des flags legacy
   */
  resync() {
    this._syncLegacyFlags();
    console.log('🔄 [ModeManager] Flags legacy resynchronisés');
    return this.getStatus();
  }
}

// 🚀 Auto-initialisation
if (typeof window !== 'undefined') {
  // Attendre que le DOM soit prêt
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
      new ModeManager();
    });
  } else {
    new ModeManager();
  }
}

// Export pour modules
if (typeof module !== 'undefined' && module.exports) {
  module.exports = ModeManager;
}
