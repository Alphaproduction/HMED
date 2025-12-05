/**
 * 🛡️ PROTECTION MANAGER v9.6.53 - Gestionnaire Intelligent de Protections
 * 
 * CHANGELOG v9.6.53:
 * - FIX CRITIQUE: Dirty rows résiduelles bloquaient l'affichage des données D1
 * - forceUnlockAll() nettoie maintenant TOUTES les protections en détail
 * - Meilleurs logs de diagnostic lors du nettoyage
 * 
 * PROBLÈME RÉSOLU:
 * - Trop de protections indépendantes qui se bloquent mutuellement
 * - Données D1 valides (462) non affichées car protections mal coordonnées
 * - Sessions obsolètes qui écrasent les données valides
 * 
 * SOLUTION:
 * - Gestionnaire CENTRALISÉ de toutes les protections
 * - Décision INTELLIGENTE basée sur le contexte (source, type, âge)
 * - Bypass automatique pour données D1 fraîches
 * - Logging détaillé pour debug
 * 
 * PROTECTIONS GÉRÉES:
 * 1. ROLLBACK_IN_PROGRESS - Restauration en cours
 * 2. IS_HISTORY_MODE - Mode lecture seule
 * 3. FORCE_HISTORY_MODE - Forcé en historique
 * 4. instantDirtyLock - Saisie utilisateur active
 * 5. recentlyModifiedCells - Cellules récemment modifiées
 * 6. ProductionStateManager - État de production
 * 7. displayDataInProgress - Affichage en cours
 * 8. loadProductionDataInProgress - Chargement en cours
 */

class ProtectionManager {
  constructor() {
    this.VERSION = '9.6.53';
    this.protections = new Map();
    this.bypassReasons = new Map();
    this.stats = {
      totalChecks: 0,
      blocked: 0,
      allowed: 0,
      bypassed: 0
    };
    
    // Durées de protection en ms
    this.PROTECTION_DURATIONS = {
      ROLLBACK: 60000,           // 60 secondes après rollback
      RECENT_MODIFY: 5000,       // 5 secondes après modification
      INSTANT_LOCK: 3000,        // 3 secondes de lock instant
      D1_TRUST_WINDOW: 10000,    // 10 secondes pour faire confiance à D1
      STALE_SESSION: 300000      // 5 minutes = session obsolète
    };
    
    this.init();
  }
  
  init() {
    console.log(`🛡️ [PROTECTION MANAGER v${this.VERSION}] Initialisé`);
    
    // Nettoyer les protections expirées toutes les 10 secondes
    setInterval(() => this.cleanExpiredProtections(), 10000);
  }
  
  /**
   * 🎯 DÉCISION PRINCIPALE: Autoriser ou bloquer une mise à jour UI
   * 
   * @param {string} rowId - ID de la ligne (ex: "06h-07h-1" ou "123")
   * @param {Object} context - Contexte de la demande
   * @param {string} context.source - Source de la demande ('d1_load', 'user_input', 'sync', 'rollback')
   * @param {any} context.newValue - Nouvelle valeur proposée
   * @param {any} context.currentValue - Valeur actuelle dans le DOM
   * @param {number} context.timestamp - Timestamp de la donnée (optionnel)
   * @returns {Object} { allowed: boolean, reason: string, bypass: boolean }
   */
  shouldAllowUIUpdate(rowId, context = {}) {
    this.stats.totalChecks++;
    const result = { allowed: true, reason: '', bypass: false, details: [] };
    
    const source = context.source || 'unknown';
    const newValue = context.newValue;
    const currentValue = context.currentValue;
    
    console.log(`🔍 [PM v${this.VERSION}] Check: ${rowId} | source=${source} | new=${newValue} | current=${currentValue}`);
    
    // ═══════════════════════════════════════════════════════════════
    // BYPASS INTELLIGENT - Certaines sources sont TOUJOURS autorisées
    // ═══════════════════════════════════════════════════════════════
    
    // 🟢 BYPASS 1: Chargement initial depuis D1 avec valeur > 0
    if (source === 'd1_load' && this._isPositiveValue(newValue)) {
      result.bypass = true;
      result.reason = `D1 LOAD avec valeur positive (${newValue}) - BYPASS toutes protections`;
      this.stats.bypassed++;
      console.log(`✅ [PM BYPASS] ${rowId}: ${result.reason}`);
      return result;
    }
    
    // 🟢 BYPASS 2: Rollback superviseur
    if (source === 'rollback') {
      result.bypass = true;
      result.reason = 'ROLLBACK superviseur - BYPASS toutes protections';
      this.stats.bypassed++;
      console.log(`✅ [PM BYPASS] ${rowId}: ${result.reason}`);
      return result;
    }
    
    // 🟢 BYPASS 3: D1 a une valeur et DOM est vide
    if (source === 'd1_load' && this._isPositiveValue(newValue) && !this._isPositiveValue(currentValue)) {
      result.bypass = true;
      result.reason = `D1 a valeur (${newValue}), DOM vide - BYPASS pour afficher`;
      this.stats.bypassed++;
      console.log(`✅ [PM BYPASS] ${rowId}: ${result.reason}`);
      return result;
    }
    
    // ═══════════════════════════════════════════════════════════════
    // VÉRIFICATIONS DES PROTECTIONS - Ordre de priorité
    // ═══════════════════════════════════════════════════════════════
    
    // 🔴 CHECK 1: ROLLBACK en cours (priorité maximale)
    if (window.ROLLBACK_IN_PROGRESS === true) {
      // Sauf si c'est le rollback lui-même qui met à jour
      if (source !== 'rollback') {
        result.allowed = false;
        result.reason = 'ROLLBACK_IN_PROGRESS actif';
        result.details.push('Restauration en cours - attendre');
        this.stats.blocked++;
        console.log(`🚫 [PM BLOCK] ${rowId}: ${result.reason}`);
        return result;
      }
    }
    
    // 🔴 CHECK 2: Mode Historique (lecture seule)
    if (window.IS_HISTORY_MODE === true || window.FORCE_HISTORY_MODE === true) {
      // Autoriser si c'est juste de l'affichage depuis D1
      if (source !== 'd1_load' && source !== 'display') {
        result.allowed = false;
        result.reason = 'MODE HISTORIQUE actif (lecture seule)';
        result.details.push('Basculer vers mode production pour modifier');
        this.stats.blocked++;
        console.log(`🚫 [PM BLOCK] ${rowId}: ${result.reason}`);
        return result;
      }
    }
    
    // 🟡 CHECK 3: Instant Lock (saisie utilisateur en cours)
    if (this._hasInstantLock(rowId)) {
      // Bloquer seulement les syncs, pas les loads D1
      if (source === 'sync' || source === 'polling') {
        result.allowed = false;
        result.reason = 'INSTANT_LOCK actif (saisie utilisateur)';
        result.details.push('Utilisateur en train de saisir');
        this.stats.blocked++;
        console.log(`🚫 [PM BLOCK] ${rowId}: ${result.reason}`);
        return result;
      }
    }
    
    // 🟡 CHECK 4: Cellule récemment modifiée
    const recentModify = this._getRecentModifyAge(rowId);
    if (recentModify !== null && recentModify < this.PROTECTION_DURATIONS.RECENT_MODIFY) {
      // Bloquer les updates automatiques, pas les loads D1
      if (source !== 'd1_load' && source !== 'rollback') {
        result.allowed = false;
        result.reason = `Cellule modifiée il y a ${Math.round(recentModify/1000)}s`;
        result.details.push('Attendre confirmation serveur');
        this.stats.blocked++;
        console.log(`🚫 [PM BLOCK] ${rowId}: ${result.reason}`);
        return result;
      }
    }
    
    // 🟡 CHECK 5: ProductionStateManager protection
    if (window.ProductionStateManager?.shouldProtectRow?.(rowId)) {
      // Vérifier si c'est une protection légitime
      const pending = window.ProductionStateManager.getPendingValues?.(rowId);
      if (pending && source !== 'd1_load') {
        result.allowed = false;
        result.reason = 'ProductionStateManager: valeur en attente de sync';
        result.details.push(`Pending: produced=${pending.produced}`);
        this.stats.blocked++;
        console.log(`🚫 [PM BLOCK] ${rowId}: ${result.reason}`);
        return result;
      }
    }
    
    // 🔴 CHECK 6: ANTI-ÉCRASEMENT - Bloquer UPDATE 0 sur valeur existante > 0
    if (this._isZeroOrEmpty(newValue) && this._isPositiveValue(currentValue)) {
      // C'est une tentative d'écrasement par session obsolète!
      if (source !== 'rollback' && source !== 'user_input') {
        result.allowed = false;
        result.reason = `ANTI-ÉCRASEMENT: tentative d'écraser ${currentValue} avec ${newValue}`;
        result.details.push('Session obsolète détectée');
        this.stats.blocked++;
        console.log(`🚫 [PM BLOCK CRITICAL] ${rowId}: ${result.reason}`);
        return result;
      }
    }
    
    // ═══════════════════════════════════════════════════════════════
    // TOUTES LES VÉRIFICATIONS PASSÉES - AUTORISER
    // ═══════════════════════════════════════════════════════════════
    this.stats.allowed++;
    result.reason = 'Toutes vérifications OK';
    console.log(`✅ [PM ALLOW] ${rowId}: ${result.reason}`);
    return result;
  }
  
  /**
   * 🔄 Décision pour charger des données depuis D1
   */
  shouldAllowD1Load(context = {}) {
    const result = { allowed: true, reason: '' };
    
    // ROLLBACK en cours = bloquer le reload
    if (window.ROLLBACK_IN_PROGRESS === true) {
      result.allowed = false;
      result.reason = 'ROLLBACK en cours - reload D1 bloqué';
      return result;
    }
    
    // Mutex déjà en cours
    if (window._loadProductionDataInProgress === true) {
      result.allowed = false;
      result.reason = 'Chargement déjà en cours';
      return result;
    }
    
    result.reason = 'D1 load autorisé';
    return result;
  }
  
  /**
   * 🔄 Décision pour afficher des données
   */
  shouldAllowDisplay(data, context = {}) {
    const result = { allowed: true, reason: '' };
    
    // Pas de données
    if (!data || data.length === 0) {
      // Autoriser seulement si c'est vraiment une date sans données
      if (context.forceEmpty !== true) {
        result.allowed = false;
        result.reason = 'Données vides - affichage bloqué';
        return result;
      }
    }
    
    // Mutex display en cours
    if (window._displayDataInProgress === true) {
      result.allowed = false;
      result.reason = 'Affichage déjà en cours';
      return result;
    }
    
    result.reason = 'Affichage autorisé';
    return result;
  }
  
  /**
   * 📊 Obtenir le statut de toutes les protections pour une ligne
   */
  getProtectionStatus(rowId) {
    return {
      rowId,
      timestamp: Date.now(),
      protections: {
        ROLLBACK_IN_PROGRESS: window.ROLLBACK_IN_PROGRESS === true,
        IS_HISTORY_MODE: window.IS_HISTORY_MODE === true,
        FORCE_HISTORY_MODE: window.FORCE_HISTORY_MODE === true,
        hasInstantLock: this._hasInstantLock(rowId),
        recentModifyAge: this._getRecentModifyAge(rowId),
        productionStateProtected: window.ProductionStateManager?.shouldProtectRow?.(rowId) || false,
        dirtyInSync: window.ProductionSync?.getDirtyRows?.()?.has(rowId) || false
      },
      stats: { ...this.stats }
    };
  }
  
  /**
   * 🧹 Nettoyer les protections expirées
   */
  cleanExpiredProtections() {
    const now = Date.now();
    let cleaned = 0;
    
    // Nettoyer recentlyModifiedCells
    if (window.recentlyModifiedCells) {
      for (const [key, timestamp] of window.recentlyModifiedCells.entries()) {
        if (now - timestamp > this.PROTECTION_DURATIONS.RECENT_MODIFY) {
          window.recentlyModifiedCells.delete(key);
          cleaned++;
        }
      }
    }
    
    // Nettoyer instantDirtyLock si trop vieux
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
      console.log(`🧹 [PM] Nettoyé ${cleaned} protection(s) expirée(s)`);
    }
  }
  
  /**
   * 🔓 Forcer le déblocage de toutes les protections pour une ligne
   */
  forceUnlock(rowId, reason = 'Manual unlock') {
    console.log(`🔓 [PM FORCE UNLOCK] ${rowId}: ${reason}`);
    
    // Retirer de tous les stores de protection
    window._instantDirtyLock?.delete(rowId);
    window.recentlyModifiedCells?.delete(rowId);
    window.recentlyModifiedCells?.delete(rowId.replace('-', '_'));
    
    if (window.ProductionStateManager) {
      window.ProductionStateManager.confirmAndClean?.(rowId);
    }
    
    if (window.ProductionSync?.dirtyRows) {
      window.ProductionSync.dirtyRows.delete(rowId);
    }
  }
  
  /**
   * 🔓 Débloquer TOUT pour permettre un rechargement complet
   * v9.6.53: Nettoyage complet de TOUTES les protections pour garantir l'affichage D1
   */
  forceUnlockAll(reason = 'Force reload') {
    console.log(`🔓🔓🔓 [PM v9.6.53 FORCE UNLOCK ALL] ${reason}`);
    
    // 1. Instant locks
    if (window._instantDirtyLock) {
      const count1 = window._instantDirtyLock.size;
      window._instantDirtyLock.clear();
      console.log(`   🧹 instantDirtyLock: ${count1} → 0`);
    }
    if (window._instantDirtyLockTimestamps) {
      window._instantDirtyLockTimestamps.clear();
    }
    
    // 2. Recently modified cells
    if (window.recentlyModifiedCells) {
      const count2 = window.recentlyModifiedCells.size;
      window.recentlyModifiedCells.clear();
      console.log(`   🧹 recentlyModifiedCells: ${count2} → 0`);
    }
    
    // 3. ProductionStateManager
    if (window.ProductionStateManager) {
      const count3 = window.ProductionStateManager.getDirtyCount?.() || 0;
      window.ProductionStateManager.clearAll?.();
      window.ProductionStateManager.clearAllDirty?.();
      console.log(`   🧹 ProductionStateManager: ${count3} → 0`);
    }
    
    // 4. ProductionSync - NETTOYAGE COMPLET
    if (window.ProductionSync) {
      const count4 = window.ProductionSync.getDirtyRows?.()?.size || 0;
      
      // Nettoyer dirtyRows (via méthode ou directement)
      if (window.ProductionSync.clearDirtyRows) {
        window.ProductionSync.clearDirtyRows();
      } else if (window.ProductionSync.dirtyRows) {
        window.ProductionSync.dirtyRows.clear();
      }
      
      // Nettoyer syncBuffer
      if (window.ProductionSync.syncBuffer) {
        window.ProductionSync.syncBuffer.clear();
      }
      
      console.log(`   🧹 ProductionSync.dirtyRows: ${count4} → 0`);
    }
    
    // 5. Flags globaux
    window.ROLLBACK_IN_PROGRESS = false;
    window._displayDataInProgress = false;
    window._loadProductionDataInProgress = false;
    window.isInputActive = false;
    
    console.log(`   ✅ Toutes protections désactivées pour: ${reason}`);
  }
  
  // ═══════════════════════════════════════════════════════════════
  // HELPERS PRIVÉS
  // ═══════════════════════════════════════════════════════════════
  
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
    
    // Vérifier tous les formats possibles
    const formats = [
      rowId,
      rowId.replace('-', '_'),
      rowId.replace('_', '-')
    ];
    
    return formats.some(fmt => window._instantDirtyLock.has(fmt));
  }
  
  _getRecentModifyAge(rowId) {
    if (!window.recentlyModifiedCells) return null;
    
    // Vérifier tous les formats possibles
    const formats = [
      rowId,
      rowId.replace('-', '_'),
      rowId.replace('_', '-')
    ];
    
    for (const fmt of formats) {
      const timestamp = window.recentlyModifiedCells.get(fmt);
      if (timestamp) {
        return Date.now() - timestamp;
      }
    }
    
    return null;
  }
  
  /**
   * 📊 Afficher les statistiques
   */
  printStats() {
    console.log('📊 [PROTECTION MANAGER] Statistiques:');
    console.log(`   Total checks: ${this.stats.totalChecks}`);
    console.log(`   Allowed: ${this.stats.allowed} (${((this.stats.allowed/this.stats.totalChecks)*100).toFixed(1)}%)`);
    console.log(`   Blocked: ${this.stats.blocked} (${((this.stats.blocked/this.stats.totalChecks)*100).toFixed(1)}%)`);
    console.log(`   Bypassed: ${this.stats.bypassed} (${((this.stats.bypassed/this.stats.totalChecks)*100).toFixed(1)}%)`);
  }
}

// Créer instance globale
window.ProtectionManager = new ProtectionManager();

// Exporter pour debug
window.PM = window.ProtectionManager;

console.log('🛡️ [PROTECTION MANAGER] Module chargé - window.ProtectionManager disponible');
console.log('   → PM.shouldAllowUIUpdate(rowId, {source, newValue, currentValue})');
console.log('   → PM.forceUnlockAll() pour débloquer tout');
console.log('   → PM.printStats() pour statistiques');
