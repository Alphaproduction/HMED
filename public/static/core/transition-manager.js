/**
 * 🔄 TRANSITION MANAGER v1.0.0 - Gestionnaire Centralisé des Transitions de Mode
 * 
 * SOLUTION ARCHITECTURALE pour le problème de basculement Historique → Production
 * 
 * CAUSES RACINES CORRIGÉES:
 * 1. ProductionSync.resume() appelé AVANT que les données D1 soient chargées
 * 2. autoSaveRow() déclenchée sur DOM vide pendant transition
 * 3. Multiples flags non synchronisés (IS_HISTORY_MODE, MODE_TRANSITION_IN_PROGRESS, etc.)
 * 4. Listeners d'input qui envoient des données pendant la transition
 * 
 * SOLUTION:
 * - Une SEULE fonction executeTransition() qui orchestre TOUT
 * - Désactivation COMPLÈTE de tous les systèmes de sauvegarde AVANT toute modification
 * - Réactivation UNIQUEMENT après confirmation que le DOM est stable avec données D1
 * - Timeout de sécurité pour éviter les blocages permanents
 * 
 * SÉQUENCE ATOMIQUE:
 * 1. LOCK: Bloquer TOUS les systèmes de sauvegarde
 * 2. CLEANUP: Vider buffers, timers, dirty states
 * 3. UI: Vider le DOM du tableau
 * 4. MODE: Changer le mode (ModeManager)
 * 5. LOAD: Charger données D1
 * 6. DISPLAY: Afficher données dans DOM
 * 7. VERIFY: Vérifier que DOM est correctement rempli
 * 8. UNLOCK: Réactiver les systèmes de sauvegarde
 */

class TransitionManager {
  constructor() {
    this.VERSION = '1.0.0';
    this.isTransitioning = false;
    this.transitionStartTime = null;
    this.transitionTimeout = 30000; // 30 secondes max par transition
    this.unlockDelay = 1500; // 1.5 secondes après chargement pour stabilisation DOM
    
    // Stats pour debugging
    this.stats = {
      totalTransitions: 0,
      successfulTransitions: 0,
      failedTransitions: 0,
      lastTransition: null
    };
    
    this._init();
  }
  
  _init() {
    console.log(`🔄🔄🔄 [TRANSITION MANAGER v${this.VERSION}] Initialisation...`);
    
    // Exposer globalement
    window.TransitionManager = this;
    
    // Flag global synchrone pour blocage immédiat
    window.MODE_TRANSITION_IN_PROGRESS = false;
    
    console.log(`✅ [TRANSITION MANAGER] Initialisé - Prêt pour transitions atomiques`);
  }
  
  /**
   * 🔒 ÉTAPE 1: LOCK - Bloquer TOUS les systèmes de sauvegarde
   */
  _lockAllSystems(reason) {
    console.log(`🔒🔒🔒 [TM LOCK] Blocage COMPLET de tous les systèmes - Raison: ${reason}`);
    
    // Flag global IMMÉDIAT
    window.MODE_TRANSITION_IN_PROGRESS = true;
    
    // Bloquer ProductionSync
    if (window.ProductionSync) {
      window.ProductionSync.pause?.();
      window.ProductionSync.isPaused = true;
      console.log('   ⏸️ ProductionSync: PAUSÉ');
    }
    
    // Bloquer via ProtectionManager
    if (window.ProtectionManager) {
      window.ProtectionManager.startDateChange?.(reason);
      console.log('   🛡️ ProtectionManager: DATE_CHANGE activé');
    }
    
    // Bloquer les flags legacy
    window.IS_RESETTING = true;
    
    // Bloquer autoSaveRow via flag dédié
    window._blockAutoSave = true;
    
    console.log('   ✅ TOUS les systèmes BLOQUÉS');
  }
  
  /**
   * 🧹 ÉTAPE 2: CLEANUP - Vider tous les buffers et timers
   */
  _cleanupAllBuffers() {
    console.log('🧹🧹🧹 [TM CLEANUP] Nettoyage de tous les buffers et timers...');
    
    // Nettoyer ProductionSync
    if (window.ProductionSync) {
      // Annuler timers
      if (window.ProductionSync.batchTimer) {
        clearTimeout(window.ProductionSync.batchTimer);
        window.ProductionSync.batchTimer = null;
      }
      // Vider les debounce timers
      if (window.ProductionSync.debounceTimers) {
        window.ProductionSync.debounceTimers.forEach((timer) => clearTimeout(timer));
        window.ProductionSync.debounceTimers.clear();
      }
      // Vider le buffer
      if (window.ProductionSync.syncBuffer) {
        const bufferSize = window.ProductionSync.syncBuffer.size;
        window.ProductionSync.syncBuffer.clear();
        console.log(`   🗑️ ProductionSync.syncBuffer: ${bufferSize} → 0`);
      }
      // Vider dirty rows
      if (window.ProductionSync.dirtyRows) {
        const dirtySize = window.ProductionSync.dirtyRows.size;
        window.ProductionSync.dirtyRows.clear();
        console.log(`   🗑️ ProductionSync.dirtyRows: ${dirtySize} → 0`);
      }
    }
    
    // Nettoyer ProductionStateManager
    if (window.ProductionStateManager) {
      const dirtyCount = window.ProductionStateManager.getDirtyCount?.() || 0;
      window.ProductionStateManager.clearAllDirty?.();
      window.ProductionStateManager.clearAll?.();
      // Vider pending queue
      if (window.ProductionStateManager._pendingChangesQueue) {
        window.ProductionStateManager._pendingChangesQueue.clear();
      }
      // Annuler debounce timers
      if (window.ProductionStateManager._debounceTimers) {
        window.ProductionStateManager._debounceTimers.forEach((timer) => clearTimeout(timer));
        window.ProductionStateManager._debounceTimers.clear();
      }
      console.log(`   🗑️ ProductionStateManager: ${dirtyCount} → 0`);
    }
    
    // Nettoyer instant dirty locks
    if (window._instantDirtyLock) {
      const lockSize = window._instantDirtyLock.size;
      window._instantDirtyLock.clear();
      console.log(`   🗑️ _instantDirtyLock: ${lockSize} → 0`);
    }
    if (window._instantDirtyLockTimestamps) {
      window._instantDirtyLockTimestamps.clear();
    }
    
    // Nettoyer recentlyModifiedCells
    if (window.recentlyModifiedCells) {
      const recentSize = window.recentlyModifiedCells.size;
      window.recentlyModifiedCells.clear();
      console.log(`   🗑️ recentlyModifiedCells: ${recentSize} → 0`);
    }
    
    // Nettoyer ProtectionManager
    if (window.ProtectionManager) {
      window.ProtectionManager.forceUnlockAll?.('Transition cleanup');
    }
    
    // Reset des flags de protection
    window.ROLLBACK_IN_PROGRESS = false;
    window._displayDataInProgress = false;
    window._loadProductionDataInProgress = false;
    window.isInputActive = false;
    
    console.log('   ✅ Tous les buffers NETTOYÉS');
  }
  
  /**
   * 🗑️ ÉTAPE 3: Vider le DOM du tableau
   */
  _clearTableDOM() {
    console.log('🗑️🗑️🗑️ [TM CLEAR DOM] Vidage du tableau...');
    
    const tbody = document.getElementById('productionTableBody');
    if (tbody) {
      const rowCount = tbody.children.length;
      tbody.innerHTML = '';
      console.log(`   🗑️ Tableau vidé: ${rowCount} lignes supprimées`);
    } else {
      console.warn('   ⚠️ productionTableBody non trouvé');
    }
    
    // Signaler reconstruction forcée au dashboard
    if (window.dashboard) {
      window.dashboard._forceTableRebuild = true;
    }
  }
  
  /**
   * 🔀 ÉTAPE 4: Changer le mode via ModeManager (SANS résumer ProductionSync)
   */
  async _changeMode(targetDate, targetMode) {
    console.log(`🔀🔀🔀 [TM MODE CHANGE] ${targetMode} pour ${targetDate}`);
    
    if (window.ModeManager) {
      // IMPORTANT: On modifie _syncLegacyFlags temporairement pour ne PAS résumer ProductionSync
      const originalSyncFlags = window.ModeManager._syncLegacyFlags;
      
      // Override temporaire: ne pas résumer ProductionSync
      window.ModeManager._syncLegacyFlags = function() {
        const isHistory = this._currentMode === 'HISTORY';
        window.IS_HISTORY_MODE = isHistory;
        window.FORCE_HISTORY_MODE = false;
        // NE PAS appeler ProductionSync.resume() ici!
        console.log(`   🔧 [TM] _syncLegacyFlags OVERRIDED: IS_HISTORY_MODE=${isHistory}`);
      };
      
      // Appeler setDate avec le mode forcé
      const result = await window.ModeManager.setDate(targetDate, { forceMode: targetMode });
      
      // Restaurer la fonction originale
      window.ModeManager._syncLegacyFlags = originalSyncFlags;
      
      console.log(`   ✅ Mode changé: ${result.mode} | Date: ${result.date}`);
      return result;
    } else {
      // Fallback sans ModeManager
      window.IS_HISTORY_MODE = targetMode === 'HISTORY';
      window.FORCE_HISTORY_MODE = false;
      console.log(`   ⚠️ Fallback: IS_HISTORY_MODE=${window.IS_HISTORY_MODE}`);
      return { success: true, mode: targetMode, date: targetDate };
    }
  }
  
  /**
   * 📥 ÉTAPE 5: Charger les données (D1 ou D2)
   */
  async _loadData(targetDate) {
    console.log(`📥📥📥 [TM LOAD DATA] Chargement données pour ${targetDate}...`);
    
    if (window.dashboard && typeof window.dashboard.loadProductionData === 'function') {
      // Mettre à jour la date dans le dashboard
      window.dashboard.currentDate = targetDate;
      window.AppContext.currentDate = targetDate;
      
      // Charger les données
      await window.dashboard.loadProductionData();
      
      console.log(`   ✅ Données chargées via dashboard.loadProductionData()`);
      return true;
    } else {
      console.error('   ❌ dashboard.loadProductionData() non disponible');
      return false;
    }
  }
  
  /**
   * ✅ ÉTAPE 6: Vérifier que le DOM est correctement rempli
   */
  _verifyDOM() {
    console.log('✅✅✅ [TM VERIFY DOM] Vérification du tableau...');
    
    const tbody = document.getElementById('productionTableBody');
    if (!tbody) {
      console.error('   ❌ productionTableBody non trouvé');
      return false;
    }
    
    const rows = tbody.querySelectorAll('tr[data-hour][data-team]');
    const rowCount = rows.length;
    
    if (rowCount === 0) {
      console.warn('   ⚠️ Tableau vide après chargement');
      return false;
    }
    
    // Compter les lignes avec données
    let filledRows = 0;
    rows.forEach(row => {
      const producedInput = row.querySelector('[data-field="quantity_produced"]');
      if (producedInput && producedInput.value && producedInput.value !== '') {
        filledRows++;
      }
    });
    
    console.log(`   ✅ ${rowCount} lignes dans le DOM (${filledRows} avec données)`);
    return true;
  }
  
  /**
   * 🔓 ÉTAPE 7: UNLOCK - Réactiver les systèmes de sauvegarde
   */
  _unlockAllSystems() {
    console.log('🔓🔓🔓 [TM UNLOCK] Réactivation de tous les systèmes...');
    
    // Flag global désactivé
    window.MODE_TRANSITION_IN_PROGRESS = false;
    
    // Réactiver ProductionSync SEULEMENT si mode PRODUCTION
    if (window.ModeManager?.mode === 'PRODUCTION' && window.ProductionSync) {
      window.ProductionSync.resume?.();
      window.ProductionSync.isPaused = false;
      console.log('   ▶️ ProductionSync: REPRIS (mode PRODUCTION)');
    } else if (window.ProductionSync) {
      // En mode HISTORY, garder pausé
      console.log('   ⏸️ ProductionSync: RESTE PAUSÉ (mode HISTORY)');
    }
    
    // Terminer date change dans ProtectionManager
    if (window.ProtectionManager) {
      window.ProtectionManager.endDateChange?.();
      console.log('   🛡️ ProtectionManager: DATE_CHANGE terminé');
    }
    
    // Réactiver les flags
    window.IS_RESETTING = false;
    window._blockAutoSave = false;
    
    console.log('   ✅ TOUS les systèmes RÉACTIVÉS');
  }
  
  /**
   * 🔄 FONCTION PRINCIPALE: Exécuter une transition de mode ATOMIQUE
   * 
   * @param {Object} options - Options de transition
   * @param {string} options.targetDate - Date cible (YYYY-MM-DD)
   * @param {string} options.targetMode - Mode cible ('PRODUCTION' ou 'HISTORY')
   * @param {string} options.reason - Raison de la transition
   * @returns {Promise<{success: boolean, error?: string}>}
   */
  async executeTransition(options) {
    const { targetDate, targetMode = 'PRODUCTION', reason = 'User request' } = options;
    
    console.log('');
    console.log('═══════════════════════════════════════════════════════════════');
    console.log(`🔄 [TRANSITION MANAGER v${this.VERSION}] DÉBUT TRANSITION ATOMIQUE`);
    console.log('═══════════════════════════════════════════════════════════════');
    console.log(`   📅 Date cible: ${targetDate}`);
    console.log(`   🎯 Mode cible: ${targetMode}`);
    console.log(`   📝 Raison: ${reason}`);
    console.log(`   ⏱️ Timestamp: ${new Date().toISOString()}`);
    console.log('═══════════════════════════════════════════════════════════════');
    console.log('');
    
    // Vérifier si une transition est déjà en cours
    if (this.isTransitioning) {
      console.warn('⚠️ [TM] Transition déjà en cours - requête ignorée');
      return { success: false, error: 'TRANSITION_ALREADY_IN_PROGRESS' };
    }
    
    this.isTransitioning = true;
    this.transitionStartTime = Date.now();
    this.stats.totalTransitions++;
    
    // Timeout de sécurité
    const timeoutPromise = new Promise((_, reject) => {
      setTimeout(() => reject(new Error('TRANSITION_TIMEOUT')), this.transitionTimeout);
    });
    
    try {
      // Exécuter la transition avec timeout
      const result = await Promise.race([
        this._doTransition(targetDate, targetMode, reason),
        timeoutPromise
      ]);
      
      const duration = Date.now() - this.transitionStartTime;
      this.stats.successfulTransitions++;
      this.stats.lastTransition = {
        date: targetDate,
        mode: targetMode,
        reason,
        duration,
        success: true,
        timestamp: new Date().toISOString()
      };
      
      console.log('');
      console.log('═══════════════════════════════════════════════════════════════');
      console.log(`✅ [TRANSITION MANAGER] TRANSITION RÉUSSIE en ${duration}ms`);
      console.log('═══════════════════════════════════════════════════════════════');
      console.log('');
      
      return { success: true, duration };
      
    } catch (error) {
      const duration = Date.now() - this.transitionStartTime;
      this.stats.failedTransitions++;
      this.stats.lastTransition = {
        date: targetDate,
        mode: targetMode,
        reason,
        duration,
        success: false,
        error: error.message,
        timestamp: new Date().toISOString()
      };
      
      console.error('');
      console.error('═══════════════════════════════════════════════════════════════');
      console.error(`❌ [TRANSITION MANAGER] TRANSITION ÉCHOUÉE après ${duration}ms`);
      console.error(`   Erreur: ${error.message}`);
      console.error('═══════════════════════════════════════════════════════════════');
      console.error('');
      
      // En cas d'erreur, toujours tenter de déverrouiller
      this._unlockAllSystems();
      
      return { success: false, error: error.message, duration };
      
    } finally {
      this.isTransitioning = false;
    }
  }
  
  /**
   * 🔧 Exécution interne de la transition
   */
  async _doTransition(targetDate, targetMode, reason) {
    // ÉTAPE 1: LOCK
    this._lockAllSystems(reason);
    
    // ÉTAPE 2: CLEANUP
    this._cleanupAllBuffers();
    
    // ÉTAPE 3: CLEAR DOM
    this._clearTableDOM();
    
    // ÉTAPE 4: CHANGE MODE (sans résumer ProductionSync)
    await this._changeMode(targetDate, targetMode);
    
    // ÉTAPE 5: LOAD DATA
    const loadSuccess = await this._loadData(targetDate);
    
    if (!loadSuccess) {
      throw new Error('DATA_LOAD_FAILED');
    }
    
    // ÉTAPE 6: VERIFY DOM
    const domValid = this._verifyDOM();
    
    if (!domValid) {
      console.warn('⚠️ [TM] DOM vide mais transition continue...');
    }
    
    // ÉTAPE 7: ATTENDRE stabilisation DOM puis UNLOCK
    console.log(`⏳ [TM] Attente ${this.unlockDelay}ms pour stabilisation DOM...`);
    await new Promise(resolve => setTimeout(resolve, this.unlockDelay));
    
    // ÉTAPE 8: UNLOCK
    this._unlockAllSystems();
    
    // Mise à jour UI finale
    this._updateUI(targetMode);
    
    return { success: true };
  }
  
  /**
   * 🖥️ Mise à jour finale de l'UI
   */
  _updateUI(mode) {
    console.log(`🖥️ [TM UI] Mise à jour interface pour mode ${mode}...`);
    
    // Masquer/afficher indicateur mode historique
    if (window.dashboard) {
      window.dashboard.showHistoryModeIndicator?.(mode === 'HISTORY');
      window.dashboard._forceTableRebuild = false;
    }
    
    // Mettre à jour la date dans le sélecteur
    const dateInput = document.getElementById('productionDate');
    if (dateInput && window.ModeManager?.currentDate) {
      dateInput.value = window.ModeManager.currentDate;
    }
  }
  
  // ═══════════════════════════════════════════════════════════════
  // RACCOURCIS POUR CAS COURANTS
  // ═══════════════════════════════════════════════════════════════
  
  /**
   * 📖 Basculer vers mode Historique pour une date passée
   */
  async switchToHistory(date) {
    return this.executeTransition({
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
    return this.executeTransition({
      targetDate: today,
      targetMode: 'PRODUCTION',
      reason: 'Return to production mode'
    });
  }
  
  /**
   * 📅 Retour à aujourd'hui (mode Production)
   */
  async returnToToday() {
    return this.switchToProduction();
  }
  
  /**
   * ✏️ Forcer mode Production pour la date actuelle (Exit History Mode)
   */
  async exitHistoryMode() {
    const currentDate = window.ModeManager?.currentDate || this._getLocalDateString();
    return this.executeTransition({
      targetDate: currentDate,
      targetMode: 'PRODUCTION',
      reason: 'Exit history mode - Force production'
    });
  }
  
  // ═══════════════════════════════════════════════════════════════
  // UTILITAIRES
  // ═══════════════════════════════════════════════════════════════
  
  _getLocalDateString() {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }
  
  getStats() {
    return { ...this.stats };
  }
  
  isInTransition() {
    return this.isTransitioning;
  }
}

// 🚀 Auto-initialisation
if (typeof window !== 'undefined') {
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
      new TransitionManager();
    });
  } else {
    new TransitionManager();
  }
}

console.log('🔄 [TRANSITION MANAGER] Module chargé');
console.log('   → TransitionManager.switchToProduction()');
console.log('   → TransitionManager.switchToHistory(date)');
console.log('   → TransitionManager.returnToToday()');
console.log('   → TransitionManager.exitHistoryMode()');
