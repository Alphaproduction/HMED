/**
 * 🔐 PRODUCTION STATE MANAGER v9.6.3
 * SINGLETON GLOBAL - OPTIMISTIC UI LOCK + TRUST API
 * 
 * 🚨 CRITICAL BUG FIXES:
 * - v9.5.5 FIX #1: INSTANT SYNC LOCK - dirtyRows.add() est SYNCHRONE, pas dans React state
 * - v9.5.5 FIX #2: OPTIMISTIC LOCKING - dirty reste jusqu'à confirmation serveur
 * - v9.5.5 FIX #3: SMART POLLING - polling pausé quand user est actif
 * 
 * 🚀 v9.6.3: TRUST API RESPONSE
 * - confirmSave() alias pour confirmAndClean()
 * - Aucun appel réseau après POST - on fait confiance au serveur
 * - Déverrouillage local immédiat après confirmation
 * 
 * STRATÉGIE: "OPTIMISTIC UI LOCK"
 * 1. L'input déclenche un lock INSTANTANÉ (synchrone, pas d'async)
 * 2. Le polling est BLOQUÉ pour les lignes dirty
 * 3. Le dirty state reste jusqu'à ce que le serveur confirme la bonne valeur
 * 
 * @version 9.6.3 - TRUST API RESPONSE
 * @date 2025-12-03
 */

// ============================================================================
// 🚨 INSTANT SYNC STORE - HORS DE TOUT FRAMEWORK/STATE MANAGEMENT
// ============================================================================
// Ce Set est la PREMIÈRE ligne de défense.
// Il est mis à jour de manière SYNCHRONE, avant toute propagation d'état React/Vue/etc.
// Le polling vérifie CE Set, pas un state qui peut avoir du lag.

window._instantDirtyLock = window._instantDirtyLock || new Set();

(function() {
  'use strict';

  // Éviter double initialisation
  if (window.ProductionStateManager && window.ProductionStateManager._version === '9.6.3') {
    console.log('⚠️ [v9.6.3] ProductionStateManager déjà initialisé');
    return;
  }

  console.log('%c🔐 PRODUCTION STATE MANAGER v9.6.3 - TRUST API RESPONSE', 
    'background: #059669; color: #fff; font-size: 18px; padding: 10px; font-weight: bold;');
  console.log('🚀 [v9.6.3] TRUST API: Aucun GET après POST - confiance au serveur');
  console.log('🚀 [v9.6.3] confirmSave(): Déverrouillage local immédiat');

  // ============================================================================
  // 🔐 LE SINGLETON
  // ============================================================================

  const ProductionStateManager = {
    
    _version: '9.6.3',
    
    // ========================================================================
    // 📦 STATE PERSISTANT (JAMAIS RÉINITIALISÉ)
    // ========================================================================
    
    /**
     * 🔒 DIRTY ROWS - Lignes avec modifications en attente
     * Map<rowId, {timestamp, expectedValues}>
     */
    dirtyRows: new Map(),
    
    /**
     * 🔑 PENDING CHANGES QUEUE - VÉRITÉ LOCALE
     * Map<rowId, {produced, compliant, comment, timestamp}>
     */
    pendingChangesQueue: new Map(),
    
    /**
     * 📤 EXPECTED VALUES - Pour Optimistic Locking
     * Map<rowId, {produced, compliant}> - Valeurs envoyées au serveur, en attente de confirmation
     */
    expectedValues: new Map(),
    
    /**
     * ⏱️ DEBOUNCE TIMERS
     */
    debounceTimers: new Map(),
    
    /**
     * 🕐 DERNIÈRE ACTIVITÉ UTILISATEUR
     */
    lastUserActivity: 0,
    
    /**
     * 🔧 CONFIGURATION
     */
    config: {
      debounceDelay: 2000,
      pollingInterval: 10000,
      userActivityTimeout: 5000, // Considérer user actif pendant 5s après dernier input
      maxRetries: 3,
      retryDelay: 1000
    },
    
    /**
     * 📊 STATISTIQUES
     */
    stats: {
      totalDirtyMarks: 0,
      totalSaves: 0,
      successfulSaves: 0,
      pollingBlocked: 0,
      staleReadsBlocked: 0,
      instantLocks: 0
    },
    
    // ========================================================================
    // 🚨 INSTANT SYNC LOCK (FIX #1) - AVANT TOUT AUTRE CODE
    // ========================================================================
    
    /**
     * 🚨 VERROUILLAGE INSTANTANÉ SYNCHRONE
     * Cette méthode DOIT être appelée IMMÉDIATEMENT à l'événement input
     * AVANT tout setState, AVANT tout async, AVANT tout autre code
     * @param {string|number} rowId - ID de la ligne
     */
    instantLock(rowId) {
      const key = String(rowId);
      
      // OPÉRATION SYNCHRONE PURE - Pas de Promise, pas de callback
      window._instantDirtyLock.add(key);
      
      this.lastUserActivity = Date.now();
      this.stats.instantLocks++;
      
      console.log(`🚨 [v9.5.5 INSTANT LOCK] ${key} VERROUILLÉ (sync) - Total locks: ${window._instantDirtyLock.size}`);
    },
    
    /**
     * 🔍 Vérifier si une ligne est verrouillée (INSTANT CHECK)
     * @param {string|number} rowId
     * @returns {boolean}
     */
    isInstantLocked(rowId) {
      return window._instantDirtyLock.has(String(rowId));
    },
    
    /**
     * 🔍 Vérifier si N'IMPORTE QUELLE ligne est verrouillée
     * @returns {boolean}
     */
    hasAnyInstantLock() {
      return window._instantDirtyLock.size > 0;
    },
    
    // ========================================================================
    // 🔒 DIRTY STATE MANAGEMENT (COMPLET)
    // ========================================================================
    
    /**
     * 🔒 Marquer une ligne comme DIRTY (avec valeurs complètes)
     * @param {string|number} rowId
     * @param {Object} values - {produced, compliant, comment}
     */
    markDirty(rowId, values) {
      const key = String(rowId);
      const timestamp = Date.now();
      
      // 1. INSTANT LOCK (si pas déjà fait)
      window._instantDirtyLock.add(key);
      
      // 2. Stocker dans dirtyRows avec timestamp
      this.dirtyRows.set(key, {
        timestamp: timestamp,
        values: values
      });
      
      // 3. Stocker dans pendingChangesQueue
      this.pendingChangesQueue.set(key, {
        produced: values.produced,
        compliant: values.compliant,
        comment: values.comment || '',
        timestamp: timestamp
      });
      
      this.lastUserActivity = timestamp;
      this.stats.totalDirtyMarks++;
      
      console.log(`🔒 [v9.5.5 DIRTY] Ligne ${key} marquée DIRTY`);
      console.log(`   📦 Values:`, values);
      console.log(`   📊 Total dirty: ${this.dirtyRows.size}, Instant locks: ${window._instantDirtyLock.size}`);
    },
    
    /**
     * 🔍 Vérifier si une ligne est dirty (vérifie TOUS les stores)
     * @param {string|number} rowId
     * @returns {boolean}
     */
    isRowDirty(rowId) {
      const key = String(rowId);
      // Vérifier les DEUX stores pour être sûr
      return window._instantDirtyLock.has(key) || this.dirtyRows.has(key);
    },
    
    /**
     * 🔍 Obtenir toutes les lignes dirty
     * @returns {Set<string>}
     */
    getDirtyRows() {
      // Fusionner instant locks et dirty rows
      const all = new Set([
        ...window._instantDirtyLock,
        ...this.dirtyRows.keys()
      ]);
      return all;
    },
    
    /**
     * 🔍 Obtenir le nombre de lignes dirty
     * @returns {number}
     */
    getDirtyCount() {
      return this.getDirtyRows().size;
    },
    
    // ========================================================================
    // 🛡️ OPTIMISTIC LOCKING (FIX #2) - NE PAS CLEANER PRÉMATURÉMENT
    // ========================================================================
    
    /**
     * 📤 Enregistrer les valeurs envoyées au serveur (pour comparaison ultérieure)
     * @param {string|number} rowId
     * @param {Object} values - {produced, compliant}
     */
    registerSentValues(rowId, values) {
      const key = String(rowId);
      this.expectedValues.set(key, {
        produced: values.produced,
        compliant: values.compliant,
        sentAt: Date.now()
      });
      console.log(`📤 [v9.5.5 OPTIMISTIC] Valeurs envoyées enregistrées pour ${key}:`, values);
    },
    
    /**
     * 🔍 Vérifier si les données du serveur matchent les valeurs attendues
     * @param {string|number} rowId
     * @param {Object} serverData - {quantity_produced, quantity_compliant}
     * @returns {boolean} - true si match (OK pour afficher), false si stale
     */
    validateServerData(rowId, serverData) {
      const key = String(rowId);
      
      // Si pas de valeurs attendues, pas de validation nécessaire
      const expected = this.expectedValues.get(key);
      if (!expected) {
        return true;
      }
      
      const serverProduced = serverData.quantity_produced;
      const serverCompliant = serverData.quantity_compliant;
      
      // Fonction de comparaison tolérante aux types
      const valuesMatch = (a, b) => {
        if ((a === null || a === undefined) && (b === null || b === undefined)) return true;
        if (a === null || a === undefined || b === null || b === undefined) return false;
        return Number(a) === Number(b);
      };
      
      const producedMatch = valuesMatch(serverProduced, expected.produced);
      const compliantMatch = valuesMatch(serverCompliant, expected.compliant);
      
      if (producedMatch && compliantMatch) {
        console.log(`✅ [v9.5.5 OPTIMISTIC] ${key}: Serveur CONFIRME les bonnes valeurs!`);
        console.log(`   📊 Server: prod=${serverProduced}, compl=${serverCompliant}`);
        console.log(`   📦 Expected: prod=${expected.produced}, compl=${expected.compliant}`);
        
        // MAINTENANT on peut nettoyer le dirty state
        this.confirmAndClean(key);
        return true;
      } else {
        console.warn(`🛑 [v9.5.5 STALE READ] ${key}: Serveur retourne données STALE!`);
        console.warn(`   📊 Server: prod=${serverProduced}, compl=${serverCompliant}`);
        console.warn(`   📦 Expected: prod=${expected.produced}, compl=${expected.compliant}`);
        console.warn(`   🛡️ UI PROTÉGÉE - Valeur locale préservée`);
        
        this.stats.staleReadsBlocked++;
        return false;
      }
    },
    
    /**
     * ✅ Confirmer et nettoyer le dirty state (appelé UNIQUEMENT après validation serveur)
     * @param {string|number} rowId
     */
    confirmAndClean(rowId) {
      const key = String(rowId);
      
      // Nettoyer TOUS les stores
      window._instantDirtyLock.delete(key);
      this.dirtyRows.delete(key);
      this.pendingChangesQueue.delete(key);
      this.expectedValues.delete(key);
      
      // Annuler le timer de debounce si présent
      if (this.debounceTimers.has(key)) {
        clearTimeout(this.debounceTimers.get(key));
        this.debounceTimers.delete(key);
      }
      
      console.log(`✅ [v9.5.5 CLEAN] Ligne ${key} nettoyée après confirmation serveur`);
      console.log(`   📊 Remaining: dirty=${this.dirtyRows.size}, locks=${window._instantDirtyLock.size}`);
    },
    
    /**
     * 🚀 v9.6.3: ALIAS pour confirmSave (utilisé par ProductionSync)
     * Équivalent à confirmAndClean - ne fait AUCUN appel réseau
     * @param {string|number} rowId
     */
    confirmSave(rowId) {
      // Déléguer à confirmAndClean (même logique)
      this.confirmAndClean(rowId);
      this.stats.successfulSaves++;
    },
    
    /**
     * 🧹 v9.6.27: Clear TOUS les dirty states
     * Utilisé lors du basculement vers mode historique pour éviter le blocage de loadProductionData
     * Les dirty rows concernent la production (D1), pas l'historique (D2)
     */
    clearAllDirty() {
      const dirtyCount = this.dirtyRows.size;
      const lockCount = window._instantDirtyLock?.size || 0;
      const pendingCount = this.pendingChangesQueue.size;
      
      // Clearer tous les stores
      this.dirtyRows.clear();
      window._instantDirtyLock?.clear();
      this.pendingChangesQueue.clear();
      this.expectedValues.clear();
      
      // Annuler tous les timers de debounce
      for (const [key, timer] of this.debounceTimers) {
        clearTimeout(timer);
      }
      this.debounceTimers.clear();
      
      console.log(`🧹 [v9.6.27 CLEAR ALL] Dirty state réinitialisé:`);
      console.log(`   📊 dirtyRows: ${dirtyCount} → 0`);
      console.log(`   📊 instantLocks: ${lockCount} → 0`);
      console.log(`   📊 pendingChanges: ${pendingCount} → 0`);
    },
    
    // ========================================================================
    // 🛑 SMART POLLING (FIX #3) - PAUSE SI USER ACTIF
    // ========================================================================
    
    /**
     * 🛑 Vérifier si le polling doit être bloqué
     * @returns {boolean}
     */
    shouldBlockPolling() {
      const now = Date.now();
      const timeSinceActivity = now - this.lastUserActivity;
      
      // Raison 1: Il y a des lignes dirty
      if (this.getDirtyCount() > 0) {
        this.stats.pollingBlocked++;
        console.log(`🛑 [v9.5.5 BLOCK] Polling BLOQUÉ - ${this.getDirtyCount()} dirty rows`);
        return true;
      }
      
      // Raison 2: User récemment actif (dans les 5 dernières secondes)
      if (timeSinceActivity < this.config.userActivityTimeout) {
        console.log(`🛑 [v9.5.5 BLOCK] Polling BLOQUÉ - User actif il y a ${timeSinceActivity}ms`);
        return true;
      }
      
      return false;
    },
    
    /**
     * 🔍 Vérifier si une ligne spécifique doit être protégée du polling
     * @param {string|number} rowId
     * @returns {boolean}
     */
    shouldProtectRow(rowId) {
      const key = String(rowId);
      
      // Vérifier TOUS les formats possibles
      const formats = [
        key,
        key.replace('-', '_'),
        key.replace('_', '-')
      ];
      
      for (const format of formats) {
        if (window._instantDirtyLock.has(format) || 
            this.dirtyRows.has(format) || 
            this.expectedValues.has(format)) {
          return true;
        }
      }
      
      return false;
    },
    
    // ========================================================================
    // 📦 PENDING CHANGES QUEUE (LOCAL TRUTH)
    // ========================================================================
    
    /**
     * 📦 Obtenir les valeurs à sauvegarder depuis la Queue
     * @param {string|number} rowId
     * @returns {Object|null}
     */
    getPendingValues(rowId) {
      const key = String(rowId);
      return this.pendingChangesQueue.get(key) || null;
    },
    
    /**
     * 📦 Mettre à jour une valeur dans la Queue
     * @param {string|number} rowId
     * @param {string} field - 'produced' | 'compliant' | 'comment'
     * @param {any} value
     */
    updatePendingValue(rowId, field, value) {
      const key = String(rowId);
      
      let entry = this.pendingChangesQueue.get(key) || {
        produced: null,
        compliant: null,
        comment: '',
        timestamp: Date.now()
      };
      
      if (field === 'produced') {
        entry.produced = (value === '' || value === null) ? null : parseInt(value, 10);
      } else if (field === 'compliant') {
        entry.compliant = (value === '' || value === null) ? null : parseInt(value, 10);
      } else if (field === 'comment') {
        entry.comment = value || '';
      }
      
      entry.timestamp = Date.now();
      this.pendingChangesQueue.set(key, entry);
      
      console.log(`📝 [v9.5.5 QUEUE] ${key}.${field} = ${value}`);
    },
    
    // ========================================================================
    // ⏱️ DEBOUNCE MANAGEMENT
    // ========================================================================
    
    /**
     * ⏱️ Programmer une sauvegarde avec debounce
     * @param {string|number} rowId
     * @param {Function} saveCallback
     */
    scheduleDebounce(rowId, saveCallback) {
      const key = String(rowId);
      
      // Annuler timer précédent
      if (this.debounceTimers.has(key)) {
        clearTimeout(this.debounceTimers.get(key));
      }
      
      const timerId = setTimeout(() => {
        console.log(`⏰ [v9.5.5] Debounce expiré pour ${key} - SAUVEGARDE`);
        
        const values = this.getPendingValues(key);
        if (values) {
          // 📤 Enregistrer les valeurs pour Optimistic Locking
          this.registerSentValues(key, {
            produced: values.produced,
            compliant: values.compliant
          });
          
          // Appeler le callback
          saveCallback(key, values);
          
          this.stats.totalSaves++;
        }
        
        this.debounceTimers.delete(key);
      }, this.config.debounceDelay);
      
      this.debounceTimers.set(key, timerId);
      console.log(`⏰ [v9.5.5] Debounce ${this.config.debounceDelay}ms programmé pour ${key}`);
    },
    
    // ========================================================================
    // 📊 DEBUG & STATS
    // ========================================================================
    
    debugState() {
      console.log('═══════════════════════════════════════════════════════');
      console.log('📊 [v9.5.5] PRODUCTION STATE MANAGER - DEBUG STATE');
      console.log('═══════════════════════════════════════════════════════');
      console.log(`🚨 Instant Locks (${window._instantDirtyLock.size}):`, [...window._instantDirtyLock]);
      console.log(`🔒 Dirty Rows (${this.dirtyRows.size}):`, [...this.dirtyRows.keys()]);
      console.log(`📦 Pending Queue (${this.pendingChangesQueue.size}):`, [...this.pendingChangesQueue.keys()]);
      console.log(`📤 Expected Values (${this.expectedValues.size}):`, [...this.expectedValues.keys()]);
      console.log(`📊 Stats:`, this.stats);
      console.log(`🕐 Last Activity: ${Date.now() - this.lastUserActivity}ms ago`);
      console.log('═══════════════════════════════════════════════════════');
    },
    
    /**
     * 🔄 Reset complet (pour tests)
     */
    reset() {
      window._instantDirtyLock.clear();
      this.dirtyRows.clear();
      this.pendingChangesQueue.clear();
      this.expectedValues.clear();
      for (const timerId of this.debounceTimers.values()) {
        clearTimeout(timerId);
      }
      this.debounceTimers.clear();
      console.log('🔄 [v9.5.5] RESET COMPLET');
    }
  };

  // ============================================================================
  // 🌐 EXPOSER GLOBALEMENT
  // ============================================================================
  
  window.ProductionStateManager = ProductionStateManager;
  
  console.log('✅ [v9.5.5] ProductionStateManager exposé sur window.ProductionStateManager');
  console.log('🚨 [v9.5.5] NOUVEAU: window._instantDirtyLock pour verrouillage synchrone');

})();
