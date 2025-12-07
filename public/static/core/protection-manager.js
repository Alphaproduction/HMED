/**
 * 🛡️ PROTECTION MANAGER v9.6.91 - Gestionnaire Centralisé UNIQUE de Protections
 * 
 * 🔥 CHANGELOG v9.6.91 - FIX CRITIQUE AUTOSAVEROW LOOP:
 * - FIX: autoSaveRow() appelé en boucle pour toutes les lignes au démarrage
 * - CAUSE RACINE: autoSaveRow déclenché APRÈS loadProductionData mais AVANT APP_STATE='READY'
 * - SOLUTION: shouldAllowSave() vérifie APP_STATE.appState et isInitialDataLoad EN PREMIER
 * - NOUVEAU: Blocage si APP_STATE.appState='LOADING' ou APP_STATE.isInitialDataLoad=true
 * - RÉSULTAT: Plus de sauvegardes fantômes au chargement initial
 * 
 * 🔥 CHANGELOG v9.6.87 - FIX ERREUR CHARGEMENT DONNÉES:
 * - NOUVEAU: shouldAllowDisplayProductionData() - Bloque displayProductionData(0) après transitions
 * - NOUVEAU: isRecentTransition() - Vérifie si transition récente (<10s)
 * - FIX: Appels displayProductionData([]) pendant transitions de mode
 * - FIX: Protection temporelle 10s après fin de transition
 * - INTÉGRÉ: dashboard-wrapper.js utilise PM.shouldAllowDisplayProductionData()
 * 
 * 🔥 CHANGELOG v9.6.86 - INTÉGRATION COMPLÈTE:
 * - INTÉGRÉ: autoSaveRow() dans app.js utilise PM.shouldAllowSave()
 * - INTÉGRÉ: enqueueChange() dans production-sync.js utilise PM.shouldAllowSave()
 * - INTÉGRÉ: enqueueRow() dans production-sync.js utilise PM.shouldAllowSave()
 * - INTÉGRÉ: Input listeners dans createTableRow() utilisent PM.shouldAllowInputEvent()
 * - INTÉGRÉ: Input listeners dans createTeamTableRow() utilisent PM.shouldAllowInputEvent()
 * - AVANTAGE: Un SEUL point de contrôle pour TOUTES les protections
 * - FALLBACK: Anciennes vérifications de flags comme backup si PM non chargé
 * 
 * 🔥 CHANGELOG v9.6.85 - CENTRALISATION COMPLÈTE:
 * - NOUVEAU: Gestion COMPLÈTE des transitions de mode (Historique ↔ Production)
 * - NOUVEAU: startModeTransition() / endModeTransition() remplacent TransitionManager
 * - NOUVEAU: shouldAllowSave() méthode centralisée pour TOUTES les sauvegardes
 * - NOUVEAU: shouldAllowInputEvent() méthode centralisée pour événements input
 * - NOUVEAU: executeModeTransition() pour transitions atomiques
 * - AMÉLIORATION: Un SEUL point de contrôle pour toutes les protections
 * - SUPPRESSION: Les flags dispersés sont remplacés par des méthodes PM
 * 
 * CHANGELOG v9.6.66:
 * - FIX: startDateChange/endDateChange pour bypasser ANTI-ÉCRASEMENT
 * 
 * CHANGELOG v9.6.53:
 * - FIX: forceUnlockAll() nettoie TOUTES les protections
 * 
 * PROTECTIONS GÉRÉES (CENTRALISÉES):
 * 1. MODE_TRANSITION - Transition de mode en cours
 * 2. ROLLBACK_IN_PROGRESS - Restauration en cours
 * 3. IS_HISTORY_MODE - Mode lecture seule
 * 4. TEAM_CORRECTION - Correction équipe AIC en cours
 * 5. instantDirtyLock - Saisie utilisateur active
 * 6. recentlyModifiedCells - Cellules récemment modifiées
 * 7. ProductionStateManager - État de production
 * 8. displayDataInProgress - Affichage en cours
 * 9. loadProductionDataInProgress - Chargement en cours
 */

class ProtectionManager {
  constructor() {
    this.VERSION = '9.6.87';
    
    // ═══════════════════════════════════════════════════════════════
    // ÉTATS CENTRALISÉS - Source unique de vérité
    // ═══════════════════════════════════════════════════════════════
    
    // Transition de mode
    this._modeTransitionInProgress = false;
    this._modeTransitionStartTime = 0;
    this._modeTransitionReason = '';
    this._modeTransitionTimeout = 30000; // 30 secondes max
    
    // Changement de date
    this._dateChangeInProgress = false;
    this._lastDateChangeTime = 0;
    
    // Autres protections
    this.protections = new Map();
    this.bypassReasons = new Map();
    
    // Stats
    this.stats = {
      totalChecks: 0,
      blocked: 0,
      allowed: 0,
      bypassed: 0,
      transitions: {
        total: 0,
        successful: 0,
        failed: 0
      }
    };
    
    // Durées de protection en ms
    this.PROTECTION_DURATIONS = {
      ROLLBACK: 60000,           // 60 secondes après rollback
      RECENT_MODIFY: 5000,       // 5 secondes après modification
      INSTANT_LOCK: 3000,        // 3 secondes de lock instant
      D1_TRUST_WINDOW: 10000,    // 10 secondes pour faire confiance à D1
      STALE_SESSION: 300000,     // 5 minutes = session obsolète
      MODE_TRANSITION_UNLOCK_DELAY: 1500  // 1.5s après chargement données
    };
    
    this._init();
  }
  
  _init() {
    console.log(`🛡️ [PROTECTION MANAGER v${this.VERSION}] Initialisation CENTRALISÉE...`);
    
    // Exposer les getters sur window pour compatibilité
    this._setupWindowGetters();
    
    // Nettoyer les protections expirées toutes les 10 secondes
    setInterval(() => this.cleanExpiredProtections(), 10000);
    
    console.log(`✅ [PM v${this.VERSION}] Gestionnaire centralisé prêt`);
  }
  
  /**
   * 🔧 Setup des getters window pour compatibilité avec ancien code
   */
  _setupWindowGetters() {
    const self = this;
    
    // MODE_TRANSITION_IN_PROGRESS - lecture/écriture via PM
    Object.defineProperty(window, 'MODE_TRANSITION_IN_PROGRESS', {
      get() { return self._modeTransitionInProgress; },
      set(value) { 
        if (value === true) {
          self._modeTransitionInProgress = true;
          self._modeTransitionStartTime = Date.now();
        } else {
          self._modeTransitionInProgress = false;
        }
      },
      configurable: true
    });
    
    console.log('   🔧 window.MODE_TRANSITION_IN_PROGRESS → PM._modeTransitionInProgress');
  }
  
  // ═══════════════════════════════════════════════════════════════
  // 🔄 GESTION DES TRANSITIONS DE MODE (Historique ↔ Production)
  // ═══════════════════════════════════════════════════════════════
  
  /**
   * 🔒 Démarrer une transition de mode
   * Bloque TOUTES les sauvegardes et événements
   */
  startModeTransition(reason = 'Mode transition') {
    if (this._modeTransitionInProgress) {
      console.warn(`⚠️ [PM] Transition déjà en cours - ignoré`);
      return false;
    }
    
    console.log('');
    console.log('═══════════════════════════════════════════════════════════════');
    console.log(`🔒 [PM v${this.VERSION}] TRANSITION DE MODE - DÉBUT`);
    console.log('═══════════════════════════════════════════════════════════════');
    console.log(`   📝 Raison: ${reason}`);
    console.log(`   ⏱️ Timestamp: ${new Date().toISOString()}`);
    console.log('═══════════════════════════════════════════════════════════════');
    
    this._modeTransitionInProgress = true;
    this._modeTransitionStartTime = Date.now();
    this._modeTransitionReason = reason;
    this.stats.transitions.total++;
    
    // Activer aussi DATE_CHANGE pour bypasser ANTI-ÉCRASEMENT
    this._dateChangeInProgress = true;
    this._lastDateChangeTime = Date.now();
    
    // Pause ProductionSync
    if (window.ProductionSync) {
      window.ProductionSync.pause?.();
      console.log('   ⏸️ ProductionSync: PAUSÉ');
    }
    
    // Nettoyer tous les buffers
    this._cleanupAllBuffers();
    
    // Timeout de sécurité
    setTimeout(() => {
      if (this._modeTransitionInProgress) {
        console.warn(`⚠️ [PM] Transition auto-terminée après ${this._modeTransitionTimeout}ms`);
        this.endModeTransition(false, 'TIMEOUT');
      }
    }, this._modeTransitionTimeout);
    
    return true;
  }
  
  /**
   * 🔓 Terminer une transition de mode
   */
  endModeTransition(success = true, reason = '') {
    if (!this._modeTransitionInProgress) {
      return;
    }
    
    const duration = Date.now() - this._modeTransitionStartTime;
    
    console.log('');
    console.log('═══════════════════════════════════════════════════════════════');
    console.log(`${success ? '✅' : '❌'} [PM v${this.VERSION}] TRANSITION DE MODE - FIN`);
    console.log('═══════════════════════════════════════════════════════════════');
    console.log(`   ⏱️ Durée: ${duration}ms`);
    console.log(`   ${success ? '✅ Succès' : '❌ Échec: ' + reason}`);
    console.log('═══════════════════════════════════════════════════════════════');
    
    this._modeTransitionInProgress = false;
    this._dateChangeInProgress = false;
    
    if (success) {
      this.stats.transitions.successful++;
    } else {
      this.stats.transitions.failed++;
    }
    
    // Reprendre ProductionSync si mode PRODUCTION
    if (window.ModeManager?.mode === 'PRODUCTION' && window.ProductionSync) {
      window.ProductionSync.resume?.();
      console.log('   ▶️ ProductionSync: REPRIS (mode PRODUCTION)');
    }
  }
  
  /**
   * 🔄 Exécuter une transition de mode ATOMIQUE
   * @param {Object} options - { targetDate, targetMode, reason }
   * @returns {Promise<{success: boolean, error?: string, duration?: number}>}
   */
  async executeModeTransition(options) {
    const { targetDate, targetMode = 'PRODUCTION', reason = 'User request' } = options;
    
    // Vérifier si une transition est déjà en cours
    if (this._modeTransitionInProgress) {
      return { success: false, error: 'TRANSITION_ALREADY_IN_PROGRESS' };
    }
    
    try {
      // ÉTAPE 1: Démarrer la transition (bloque tout)
      this.startModeTransition(reason);
      
      // ÉTAPE 2: Vider le DOM du tableau
      this._clearTableDOM();
      
      // ÉTAPE 3: Changer le mode via ModeManager
      await this._changeMode(targetDate, targetMode);
      
      // ÉTAPE 4: Charger les données
      const loadSuccess = await this._loadData(targetDate);
      
      if (!loadSuccess) {
        throw new Error('DATA_LOAD_FAILED');
      }
      
      // ÉTAPE 5: Attendre stabilisation DOM
      await new Promise(resolve => 
        setTimeout(resolve, this.PROTECTION_DURATIONS.MODE_TRANSITION_UNLOCK_DELAY)
      );
      
      // ÉTAPE 6: Terminer avec succès
      this.endModeTransition(true);
      
      // Mise à jour UI
      this._updateUIAfterTransition(targetMode);
      
      const duration = Date.now() - this._modeTransitionStartTime;
      return { success: true, duration };
      
    } catch (error) {
      console.error(`❌ [PM] Erreur transition: ${error.message}`);
      this.endModeTransition(false, error.message);
      return { success: false, error: error.message };
    }
  }
  
  /**
   * 🧹 Nettoyer tous les buffers et états dirty
   */
  _cleanupAllBuffers() {
    console.log('🧹 [PM] Nettoyage de tous les buffers...');
    
    // ProductionSync
    if (window.ProductionSync) {
      if (window.ProductionSync.batchTimer) {
        clearTimeout(window.ProductionSync.batchTimer);
        window.ProductionSync.batchTimer = null;
      }
      if (window.ProductionSync.debounceTimers) {
        window.ProductionSync.debounceTimers.forEach(t => clearTimeout(t));
        window.ProductionSync.debounceTimers.clear();
      }
      window.ProductionSync.syncBuffer?.clear();
      window.ProductionSync.dirtyRows?.clear();
    }
    
    // ProductionStateManager
    if (window.ProductionStateManager) {
      window.ProductionStateManager.clearAllDirty?.();
      window.ProductionStateManager._pendingChangesQueue?.clear();
      if (window.ProductionStateManager._debounceTimers) {
        window.ProductionStateManager._debounceTimers.forEach(t => clearTimeout(t));
        window.ProductionStateManager._debounceTimers.clear();
      }
    }
    
    // Locks
    window._instantDirtyLock?.clear();
    window._instantDirtyLockTimestamps?.clear();
    window.recentlyModifiedCells?.clear();
    
    // Flags
    window.ROLLBACK_IN_PROGRESS = false;
    window._displayDataInProgress = false;
    window._loadProductionDataInProgress = false;
    window.isInputActive = false;
    window._blockAutoSave = false;
    
    console.log('   ✅ Tous les buffers nettoyés');
  }
  
  /**
   * 🗑️ Vider le DOM du tableau
   */
  _clearTableDOM() {
    const tbody = document.getElementById('productionTableBody');
    if (tbody) {
      const rowCount = tbody.children.length;
      tbody.innerHTML = '';
      console.log(`   🗑️ Tableau vidé: ${rowCount} lignes`);
    }
    
    if (window.dashboard) {
      window.dashboard._forceTableRebuild = true;
    }
  }
  
  /**
   * 🔀 Changer le mode via ModeManager
   */
  async _changeMode(targetDate, targetMode) {
    console.log(`   🔀 Changement mode: ${targetMode} pour ${targetDate}`);
    
    if (window.ModeManager) {
      // Override temporaire pour ne pas résumer ProductionSync
      const originalSync = window.ModeManager._syncLegacyFlags;
      window.ModeManager._syncLegacyFlags = function() {
        window.IS_HISTORY_MODE = this._currentMode === 'HISTORY';
        window.FORCE_HISTORY_MODE = false;
        // NE PAS appeler ProductionSync.resume() ici!
      };
      
      const result = await window.ModeManager.setDate(targetDate, { forceMode: targetMode });
      
      // Restaurer
      window.ModeManager._syncLegacyFlags = originalSync;
      
      return result;
    } else {
      window.IS_HISTORY_MODE = targetMode === 'HISTORY';
      window.FORCE_HISTORY_MODE = false;
      return { success: true, mode: targetMode, date: targetDate };
    }
  }
  
  /**
   * 📥 Charger les données
   */
  async _loadData(targetDate) {
    console.log(`   📥 Chargement données pour ${targetDate}...`);
    
    if (window.dashboard?.loadProductionData) {
      window.dashboard.currentDate = targetDate;
      window.AppContext.currentDate = targetDate;
      await window.dashboard.loadProductionData();
      return true;
    }
    return false;
  }
  
  /**
   * 🖥️ Mise à jour UI après transition
   */
  _updateUIAfterTransition(mode) {
    if (window.dashboard) {
      window.dashboard.showHistoryModeIndicator?.(mode === 'HISTORY');
      window.dashboard._forceTableRebuild = false;
    }
    
    const dateInput = document.getElementById('productionDate');
    if (dateInput && window.ModeManager?.currentDate) {
      dateInput.value = window.ModeManager.currentDate;
    }
  }
  
  // ═══════════════════════════════════════════════════════════════
  // 🎯 MÉTHODES DE DÉCISION CENTRALISÉES
  // ═══════════════════════════════════════════════════════════════
  
  /**
   * 🎯 DÉCISION: Autoriser une sauvegarde ?
   * Utilisé par autoSaveRow, enqueueChange, etc.
   * @returns {Object} { allowed: boolean, reason: string }
   */
  shouldAllowSave(context = {}) {
    const source = context.source || 'unknown';
    const rowId = context.rowId || 'unknown';
    
    // 🔥 v9.6.91 FIX CRITIQUE: BLOQUER pendant chargement initial
    // CAUSE RACINE: autoSaveRow était appelé pour toutes les lignes au démarrage
    // APRÈS loadProductionData() mais AVANT que APP_STATE passe à 'READY'
    // SOLUTION: Vérifier APP_STATE AVANT tout autre check
    if (window.APP_STATE) {
      if (window.APP_STATE.appState === 'LOADING' || window.APP_STATE.isInitialDataLoad === true) {
        return { 
          allowed: false, 
          reason: `APP_STATE=${window.APP_STATE.appState}, isInitialDataLoad=${window.APP_STATE.isInitialDataLoad}`,
          code: 'INITIAL_LOAD'
        };
      }
    }
    
    // 1. Transition de mode en cours = BLOQUER
    if (this._modeTransitionInProgress) {
      return { 
        allowed: false, 
        reason: `MODE_TRANSITION en cours (${this._modeTransitionReason})`,
        code: 'MODE_TRANSITION'
      };
    }
    
    // 2. Correction équipe AIC en cours = BLOQUER
    if (window.TEAM_CORRECTION_IN_PROGRESS === true) {
      return { 
        allowed: false, 
        reason: 'TEAM_CORRECTION en cours',
        code: 'TEAM_CORRECTION'
      };
    }
    
    // 3. Rollback en cours = BLOQUER
    if (window.ROLLBACK_IN_PROGRESS === true) {
      return { 
        allowed: false, 
        reason: 'ROLLBACK en cours',
        code: 'ROLLBACK'
      };
    }
    
    // 4. Mode historique = BLOQUER
    if (window.IS_HISTORY_MODE === true || window.FORCE_HISTORY_MODE === true) {
      return { 
        allowed: false, 
        reason: 'Mode HISTORIQUE (lecture seule)',
        code: 'HISTORY_MODE'
      };
    }
    
    // 5. Reset en cours = BLOQUER
    if (window.IS_RESETTING === true) {
      return { 
        allowed: false, 
        reason: 'Reset en cours',
        code: 'RESETTING'
      };
    }
    
    // 6. _blockAutoSave actif = BLOQUER
    if (window._blockAutoSave === true) {
      return { 
        allowed: false, 
        reason: '_blockAutoSave actif',
        code: 'BLOCK_AUTOSAVE'
      };
    }
    
    return { allowed: true, reason: 'OK' };
  }
  
  /**
   * 🎯 DÉCISION: Autoriser un événement input ?
   * Utilisé par le listener d'input délégué
   * @returns {Object} { allowed: boolean, reason: string }
   */
  shouldAllowInputEvent(context = {}) {
    // Mêmes vérifications que shouldAllowSave
    const saveDecision = this.shouldAllowSave(context);
    if (!saveDecision.allowed) {
      return saveDecision;
    }
    
    // Vérification supplémentaire: mise à jour silencieuse
    if (context.isSilentUpdate) {
      return { 
        allowed: false, 
        reason: 'Mise à jour silencieuse',
        code: 'SILENT_UPDATE'
      };
    }
    
    return { allowed: true, reason: 'OK' };
  }
  
  /**
   * 🎯 DÉCISION: Autoriser une mise à jour UI ?
   * (Méthode existante améliorée)
   */
  shouldAllowUIUpdate(rowId, context = {}) {
    this.stats.totalChecks++;
    const result = { allowed: true, reason: '', bypass: false, details: [] };
    
    const source = context.source || 'unknown';
    const newValue = context.newValue;
    const currentValue = context.currentValue;
    
    // ═══════════════════════════════════════════════════════════════
    // CHECK 0: Transition de mode en cours
    // ═══════════════════════════════════════════════════════════════
    if (this._modeTransitionInProgress && source !== 'd1_load') {
      result.allowed = false;
      result.reason = 'MODE_TRANSITION en cours';
      this.stats.blocked++;
      return result;
    }
    
    // ═══════════════════════════════════════════════════════════════
    // BYPASS INTELLIGENT - Certaines sources sont TOUJOURS autorisées
    // ═══════════════════════════════════════════════════════════════
    
    // 🟢 BYPASS 1: Chargement initial depuis D1 avec valeur > 0
    if (source === 'd1_load' && this._isPositiveValue(newValue)) {
      result.bypass = true;
      result.reason = `D1 LOAD avec valeur positive (${newValue}) - BYPASS`;
      this.stats.bypassed++;
      return result;
    }
    
    // 🟢 BYPASS 2: Rollback superviseur
    if (source === 'rollback') {
      result.bypass = true;
      result.reason = 'ROLLBACK superviseur - BYPASS';
      this.stats.bypassed++;
      return result;
    }
    
    // 🟢 BYPASS 3: D1 a une valeur et DOM est vide
    if (source === 'd1_load' && this._isPositiveValue(newValue) && !this._isPositiveValue(currentValue)) {
      result.bypass = true;
      result.reason = `D1 a valeur (${newValue}), DOM vide - BYPASS`;
      this.stats.bypassed++;
      return result;
    }
    
    // ═══════════════════════════════════════════════════════════════
    // VÉRIFICATIONS DES PROTECTIONS - Ordre de priorité
    // ═══════════════════════════════════════════════════════════════
    
    // 🔴 CHECK 1: ROLLBACK en cours
    if (window.ROLLBACK_IN_PROGRESS === true && source !== 'rollback') {
      result.allowed = false;
      result.reason = 'ROLLBACK_IN_PROGRESS actif';
      this.stats.blocked++;
      return result;
    }
    
    // 🔴 CHECK 2: Mode Historique
    if ((window.IS_HISTORY_MODE === true || window.FORCE_HISTORY_MODE === true) && 
        source !== 'd1_load' && source !== 'display') {
      result.allowed = false;
      result.reason = 'MODE HISTORIQUE actif (lecture seule)';
      this.stats.blocked++;
      return result;
    }
    
    // 🟡 CHECK 3: Instant Lock
    if (this._hasInstantLock(rowId) && (source === 'sync' || source === 'polling')) {
      result.allowed = false;
      result.reason = 'INSTANT_LOCK actif (saisie utilisateur)';
      this.stats.blocked++;
      return result;
    }
    
    // 🟡 CHECK 4: Cellule récemment modifiée
    const recentModify = this._getRecentModifyAge(rowId);
    if (recentModify !== null && recentModify < this.PROTECTION_DURATIONS.RECENT_MODIFY) {
      if (source !== 'd1_load' && source !== 'rollback') {
        result.allowed = false;
        result.reason = `Cellule modifiée il y a ${Math.round(recentModify/1000)}s`;
        this.stats.blocked++;
        return result;
      }
    }
    
    // 🟡 CHECK 5: ProductionStateManager protection
    if (window.ProductionStateManager?.shouldProtectRow?.(rowId)) {
      const pending = window.ProductionStateManager.getPendingValues?.(rowId);
      if (pending && source !== 'd1_load') {
        result.allowed = false;
        result.reason = 'ProductionStateManager: valeur en attente';
        this.stats.blocked++;
        return result;
      }
    }
    
    // 🔴 CHECK 6: ANTI-ÉCRASEMENT
    if (this._isZeroOrEmpty(newValue) && this._isPositiveValue(currentValue)) {
      // BYPASS si changement de date en cours
      if (this._dateChangeInProgress || this._modeTransitionInProgress) {
        result.bypass = true;
        result.reason = `DATE_CHANGE/TRANSITION en cours - autoriser`;
        this.stats.bypassed++;
        return result;
      }
      
      if (source !== 'rollback' && source !== 'user_input') {
        result.allowed = false;
        result.reason = `ANTI-ÉCRASEMENT: ${currentValue} → ${newValue}`;
        this.stats.blocked++;
        return result;
      }
    }
    
    // ═══════════════════════════════════════════════════════════════
    // AUTORISÉ
    // ═══════════════════════════════════════════════════════════════
    this.stats.allowed++;
    result.reason = 'OK';
    return result;
  }
  
  /**
   * 🔄 Vérifier si une transition est en cours
   */
  isModeTransitionInProgress() {
    return this._modeTransitionInProgress;
  }
  
  /**
   * 🔄 Vérifier si un changement de date est en cours
   */
  isDateChangeInProgress() {
    return this._dateChangeInProgress || this._modeTransitionInProgress;
  }
  
  /**
   * 🔥 v9.6.87: Vérifier si une transition récente (< 10s)
   * Utilisé pour bloquer displayProductionData([]) après une transition
   */
  isRecentTransition() {
    // Si transition en cours
    if (this._modeTransitionInProgress) {
      return true;
    }
    
    // Si transition terminée il y a moins de 10 secondes
    const elapsed = Date.now() - (this._modeTransitionStartTime || 0);
    if (elapsed < 10000 && this._modeTransitionStartTime > 0) {
      return true;
    }
    
    return false;
  }
  
  /**
   * 🔥 v9.6.87: Décision pour displayProductionData
   * CRITIQUE: Bloquer les appels avec 0 lignes pendant/après une transition
   */
  shouldAllowDisplayProductionData(dataLength, context = {}) {
    const source = context.source || 'unknown';
    const lastValidLength = context.lastValidLength || 0;
    
    // 1. Transition en cours ou récente
    if (this.isRecentTransition()) {
      // Bloquer si 0 lignes et transition récente
      if (dataLength === 0) {
        const elapsed = Date.now() - (this._modeTransitionStartTime || 0);
        return {
          allowed: false,
          reason: `TRANSITION récente (${Math.round(elapsed/1000)}s) - appel avec 0 lignes BLOQUÉ`,
          code: 'RECENT_TRANSITION_EMPTY'
        };
      }
    }
    
    // 2. Si 0 lignes et des données valides ont été affichées
    if (dataLength === 0 && lastValidLength > 0) {
      return {
        allowed: false,
        reason: `Dernier affichage valide: ${lastValidLength} lignes - appel avec 0 lignes BLOQUÉ`,
        code: 'LAST_VALID_EXISTS'
      };
    }
    
    // 3. Mutex affichage en cours
    if (window._displayDataInProgress === true && dataLength === 0) {
      return {
        allowed: false,
        reason: 'Affichage en cours - appel avec 0 lignes BLOQUÉ',
        code: 'DISPLAY_IN_PROGRESS'
      };
    }
    
    return { allowed: true, reason: 'OK' };
  }
  
  // ═══════════════════════════════════════════════════════════════
  // RACCOURCIS POUR TRANSITIONS COURANTES
  // ═══════════════════════════════════════════════════════════════
  
  /**
   * 📖 Basculer vers mode Historique
   */
  async switchToHistory(date) {
    return this.executeModeTransition({
      targetDate: date,
      targetMode: 'HISTORY',
      reason: `View history for ${date}`
    });
  }
  
  /**
   * ✏️ Retour au mode Production pour aujourd'hui
   */
  async switchToProduction() {
    const today = this._getLocalDateString();
    return this.executeModeTransition({
      targetDate: today,
      targetMode: 'PRODUCTION',
      reason: 'Return to production mode'
    });
  }
  
  /**
   * 📅 Retour à aujourd'hui
   */
  async returnToToday() {
    return this.switchToProduction();
  }
  
  /**
   * ✏️ Forcer mode Production pour la date actuelle
   */
  async exitHistoryMode() {
    const currentDate = window.ModeManager?.currentDate || this._getLocalDateString();
    return this.executeModeTransition({
      targetDate: currentDate,
      targetMode: 'PRODUCTION',
      reason: 'Exit history mode'
    });
  }
  
  // ═══════════════════════════════════════════════════════════════
  // MÉTHODES LEGACY (compatibilité)
  // ═══════════════════════════════════════════════════════════════
  
  /**
   * 🔥 v9.6.66: Signaler un changement de date/mode
   * @deprecated Utiliser startModeTransition() à la place
   */
  startDateChange(reason = 'Date/Mode change') {
    this._dateChangeInProgress = true;
    this._lastDateChangeTime = Date.now();
    console.log(`📅 [PM] DATE_CHANGE DÉMARRÉ: ${reason}`);
    
    setTimeout(() => {
      if (this._dateChangeInProgress && !this._modeTransitionInProgress) {
        this.endDateChange();
      }
    }, 10000);
  }
  
  /**
   * @deprecated Utiliser endModeTransition() à la place
   */
  endDateChange() {
    this._dateChangeInProgress = false;
    console.log(`✅ [PM] DATE_CHANGE TERMINÉ`);
  }
  
  /**
   * Décision pour charger D1
   */
  shouldAllowD1Load(context = {}) {
    if (window.ROLLBACK_IN_PROGRESS === true) {
      return { allowed: false, reason: 'ROLLBACK en cours' };
    }
    if (window._loadProductionDataInProgress === true) {
      return { allowed: false, reason: 'Chargement déjà en cours' };
    }
    return { allowed: true, reason: 'OK' };
  }
  
  /**
   * Décision pour afficher données
   */
  shouldAllowDisplay(data, context = {}) {
    if (!data || data.length === 0) {
      if (context.forceEmpty !== true) {
        return { allowed: false, reason: 'Données vides' };
      }
    }
    if (window._displayDataInProgress === true) {
      return { allowed: false, reason: 'Affichage déjà en cours' };
    }
    return { allowed: true, reason: 'OK' };
  }
  
  /**
   * Statut protections pour une ligne
   */
  getProtectionStatus(rowId) {
    return {
      rowId,
      timestamp: Date.now(),
      protections: {
        MODE_TRANSITION: this._modeTransitionInProgress,
        ROLLBACK_IN_PROGRESS: window.ROLLBACK_IN_PROGRESS === true,
        IS_HISTORY_MODE: window.IS_HISTORY_MODE === true,
        FORCE_HISTORY_MODE: window.FORCE_HISTORY_MODE === true,
        TEAM_CORRECTION: window.TEAM_CORRECTION_IN_PROGRESS === true,
        hasInstantLock: this._hasInstantLock(rowId),
        recentModifyAge: this._getRecentModifyAge(rowId),
        productionStateProtected: window.ProductionStateManager?.shouldProtectRow?.(rowId) || false,
        dirtyInSync: window.ProductionSync?.getDirtyRows?.()?.has(rowId) || false
      },
      stats: { ...this.stats }
    };
  }
  
  /**
   * 🧹 Nettoyer protections expirées
   */
  cleanExpiredProtections() {
    const now = Date.now();
    let cleaned = 0;
    
    if (window.recentlyModifiedCells) {
      for (const [key, timestamp] of window.recentlyModifiedCells.entries()) {
        if (now - timestamp > this.PROTECTION_DURATIONS.RECENT_MODIFY) {
          window.recentlyModifiedCells.delete(key);
          cleaned++;
        }
      }
    }
    
    if (window._instantDirtyLock && window._instantDirtyLockTimestamps) {
      for (const [key, timestamp] of window._instantDirtyLockTimestamps.entries()) {
        if (now - timestamp > this.PROTECTION_DURATIONS.INSTANT_LOCK) {
          window._instantDirtyLock.delete(key);
          window._instantDirtyLockTimestamps.delete(key);
          cleaned++;
        }
      }
    }
    
    if (cleaned > 0) {
      console.log(`🧹 [PM] ${cleaned} protection(s) expirée(s) nettoyée(s)`);
    }
  }
  
  /**
   * 🔓 Débloquer une ligne
   */
  forceUnlock(rowId, reason = 'Manual unlock') {
    console.log(`🔓 [PM] forceUnlock(${rowId}): ${reason}`);
    
    window._instantDirtyLock?.delete(rowId);
    window.recentlyModifiedCells?.delete(rowId);
    window.recentlyModifiedCells?.delete(rowId.replace('-', '_'));
    
    window.ProductionStateManager?.confirmAndClean?.(rowId);
    window.ProductionSync?.dirtyRows?.delete(rowId);
  }
  
  /**
   * 🔓 Débloquer TOUT
   */
  forceUnlockAll(reason = 'Force unlock all') {
    console.log(`🔓🔓🔓 [PM] FORCE UNLOCK ALL: ${reason}`);
    this._cleanupAllBuffers();
    
    // 🔥 v9.7.7 FIX CRITIQUE: Activer DATE_CHANGE pour bypasser ANTI-ÉCRASEMENT
    // PROBLÈME: Lors du passage Historique → Production, les valeurs de l'historique
    // sont encore dans le DOM et l'anti-écrasement bloque les nouvelles données D1
    // SOLUTION: Activer temporairement _dateChangeInProgress pour bypasser (ligne 604)
    this._dateChangeInProgress = true;
    console.log(`📅 [PM v9.7.7] DATE_CHANGE activé pour bypass ANTI-ÉCRASEMENT`);
    
    // Auto-désactiver après 5 secondes
    setTimeout(() => {
      if (this._dateChangeInProgress && !this._modeTransitionInProgress) {
        this._dateChangeInProgress = false;
        console.log(`📅 [PM v9.7.7] DATE_CHANGE auto-désactivé après 5s`);
      }
    }, 5000);
  }
  
  // ═══════════════════════════════════════════════════════════════
  // HELPERS PRIVÉS
  // ═══════════════════════════════════════════════════════════════
  
  _getLocalDateString() {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  }
  
  _isPositiveValue(value) {
    if (value === null || value === undefined || value === '') return false;
    const num = parseInt(String(value), 10);
    return !isNaN(num) && num > 0;
  }
  
  _isZeroOrEmpty(value) {
    if (value === null || value === undefined || value === '') return true;
    const str = String(value);
    return str === '0' || str === '00' || str === 'null';
  }
  
  _hasInstantLock(rowId) {
    if (!window._instantDirtyLock) return false;
    const formats = [rowId, rowId.replace('-', '_'), rowId.replace('_', '-')];
    return formats.some(fmt => window._instantDirtyLock.has(fmt));
  }
  
  _getRecentModifyAge(rowId) {
    if (!window.recentlyModifiedCells) return null;
    const formats = [rowId, rowId.replace('-', '_'), rowId.replace('_', '-')];
    for (const fmt of formats) {
      const timestamp = window.recentlyModifiedCells.get(fmt);
      if (timestamp) return Date.now() - timestamp;
    }
    return null;
  }
  
  /**
   * 📊 Afficher statistiques
   */
  printStats() {
    console.log('📊 [PROTECTION MANAGER] Statistiques:');
    console.log(`   Version: ${this.VERSION}`);
    console.log(`   Total checks: ${this.stats.totalChecks}`);
    console.log(`   Allowed: ${this.stats.allowed}`);
    console.log(`   Blocked: ${this.stats.blocked}`);
    console.log(`   Bypassed: ${this.stats.bypassed}`);
    console.log(`   Transitions: ${this.stats.transitions.total} (${this.stats.transitions.successful} OK, ${this.stats.transitions.failed} KO)`);
  }
}

// Créer instance globale
window.ProtectionManager = new ProtectionManager();

// Alias pour compatibilité
window.PM = window.ProtectionManager;

// Alias TransitionManager → ProtectionManager pour compatibilité
window.TransitionManager = {
  isTransitioning: false,
  get isInTransition() { return window.ProtectionManager.isModeTransitionInProgress(); },
  switchToProduction: () => window.ProtectionManager.switchToProduction(),
  switchToHistory: (date) => window.ProtectionManager.switchToHistory(date),
  returnToToday: () => window.ProtectionManager.returnToToday(),
  exitHistoryMode: () => window.ProtectionManager.exitHistoryMode(),
  executeTransition: (opts) => window.ProtectionManager.executeModeTransition(opts)
};

console.log('🛡️ [PROTECTION MANAGER v9.6.86] Module CENTRALISÉ chargé');
console.log('   → PM.shouldAllowSave() - Décision sauvegarde');
console.log('   → PM.shouldAllowInputEvent() - Décision input');
console.log('   → PM.executeModeTransition({targetDate, targetMode}) - Transition atomique');
console.log('   → PM.switchToProduction() / PM.exitHistoryMode() - Raccourcis');
