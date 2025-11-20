/**
 * 🔄 PRODUCTION SYNC v4.0.267
 * Système de synchronisation simplifié (remplace QueueManager + patches)
 * 
 * ARCHITECTURE:
 * - Lit depuis ProductionState (source unique)
 * - Payloads TOUJOURS complets
 * - Sauvegarde atomique (quantités + justifications ensemble)
 * - Pas de merge logic compliquée
 * 
 * ÉLIMINE:
 * - queueManager.js (base)
 * - atomic-data-manager.js (wrapper)
 * - queueManager-merge-patch.js (monkey patch)
 * - Toute logique de merge/fusion
 * 
 * @version 4.0.267
 * @date 2025-11-20
 */

console.log('%c🔄 PRODUCTION SYNC v4.0.267 CHARGÉ', 'background: #0a0; color: #fff; font-size: 18px; padding: 10px;');
console.log('✅ [v4.0.267] Système simplifié - Élimine 3 gestionnaires');

class ProductionSync {
  constructor() {
    // Référence au state container
    this.state = null;
    
    // File d'attente simple (array d'IDs)
    this.queue = [];
    
    // Statut sync
    this.isSyncing = false;
    this.syncInterval = 10000;  // 10 secondes
    this.syncIntervalId = null;
    
    // Retry configuration
    this.maxRetries = 3;
    this.retryDelay = 1000;  // 1 seconde
    
    // Événements
    this.listeners = new Map();
    
    // Stats
    this.stats = {
      totalSaves: 0,
      successfulSaves: 0,
      failedSaves: 0,
      lastSyncTime: null
    };
    
    console.log('✅ [ProductionSync] Sync manager initialisé');
  }
  
  /**
   * Initialise avec référence au ProductionState
   */
  initialize(productionState) {
    this.state = productionState;
    
    // S'abonner aux changements du state
    this.state.subscribe(({ action, payload }) => {
      if (action === 'UPDATE_QUANTITIES' || action === 'UPDATE_JUSTIFICATIONS') {
        // Ajouter à la queue
        this.enqueueRow(payload.rowId);
      }
    });
    
    console.log('✅ [ProductionSync] Initialisé avec ProductionState');
  }
  
  /**
   * Démarre la synchronisation automatique
   */
  start() {
    if (this.syncIntervalId) {
      console.warn('[ProductionSync] Déjà démarré');
      return;
    }
    
    console.log('[ProductionSync] Démarrage sync automatique...');
    
    // Premier sync immédiat
    this.syncQueue();
    
    // Puis intervalles réguliers
    this.syncIntervalId = setInterval(() => {
      this.syncQueue();
    }, this.syncInterval);
    
    console.log(`✅ [ProductionSync] Sync automatique actif (${this.syncInterval}ms)`);
  }
  
  /**
   * Arrête la synchronisation automatique
   */
  stop() {
    if (this.syncIntervalId) {
      clearInterval(this.syncIntervalId);
      this.syncIntervalId = null;
      console.log('[ProductionSync] Sync automatique arrêté');
    }
  }
  
  /**
   * Ajoute une ligne à la queue de sauvegarde
   */
  enqueueRow(rowId) {
    if (!this.queue.includes(rowId)) {
      this.queue.push(rowId);
      console.log(`📝 [ProductionSync] Ligne ajoutée à la queue: ${rowId} (${this.queue.length} en attente)`);
      
      this.emit('queue-add', { rowId, queueSize: this.queue.length });
    }
  }
  
  /**
   * Synchronise toute la queue
   */
  async syncQueue() {
    // Éviter sync simultanés
    if (this.isSyncing) {
      console.log('[ProductionSync] Sync déjà en cours, skip');
      return;
    }
    
    // Rien à synchroniser
    if (this.queue.length === 0) {
      return;
    }
    
    this.isSyncing = true;
    const queueSnapshot = [...this.queue];  // Clone pour éviter modifications pendant sync
    
    console.log(`🔄 [ProductionSync] Démarrage sync: ${queueSnapshot.length} ligne(s)`);
    this.emit('sync-start', { queueSize: queueSnapshot.length });
    
    let successCount = 0;
    let failCount = 0;
    
    // Traiter chaque ligne séquentiellement
    for (const rowId of queueSnapshot) {
      try {
        const success = await this.saveRow(rowId);
        
        if (success) {
          // Retirer de la queue
          const index = this.queue.indexOf(rowId);
          if (index > -1) {
            this.queue.splice(index, 1);
          }
          
          successCount++;
          this.stats.successfulSaves++;
          this.emit('save-success', { rowId });
        } else {
          failCount++;
          this.stats.failedSaves++;
          this.emit('save-error', { rowId, error: 'Save failed' });
        }
        
        // Délai entre requêtes (éviter rate limit)
        await this.delay(500);
        
      } catch (error) {
        console.error(`❌ [ProductionSync] Erreur sauvegarde ${rowId}:`, error);
        failCount++;
        this.stats.failedSaves++;
        this.emit('save-error', { rowId, error });
      }
    }
    
    this.stats.totalSaves += successCount + failCount;
    this.stats.lastSyncTime = Date.now();
    this.isSyncing = false;
    
    console.log(`✅ [ProductionSync] Sync terminé: ${successCount} OK, ${failCount} échecs, ${this.queue.length} restantes`);
    this.emit('sync-complete', { 
      successCount, 
      failCount, 
      remainingQueue: this.queue.length 
    });
  }
  
  /**
   * Sauvegarde une ligne (avec retry automatique)
   */
  async saveRow(rowId, retryCount = 0) {
    const row = this.state.getRow(rowId);
    
    if (!row) {
      console.error(`❌ [ProductionSync] Ligne introuvable: ${rowId}`);
      return false;
    }
    
    // Marquer comme en cours de sauvegarde
    this.state.markRowAsSaving(rowId);
    
    try {
      // Construire payload COMPLET depuis ProductionRow
      const payload = row.toAPIPayload();
      
      console.log(`💾 [ProductionSync] Sauvegarde ${rowId}:`, {
        produced: payload.quantity_produced,
        compliant: payload.quantity_compliant,
        downtime: payload.downtime_minutes,
        justifications: payload.justifications.length
      });
      
      // Appel API
      const response = await this.apiSave(payload);
      
      if (response.ok) {
        // Marquer comme sauvegardé
        this.state.markRowAsSaved(rowId);
        
        console.log(`✅ [ProductionSync] Sauvegardé: ${rowId}`);
        return true;
      } else {
        throw new Error(`API error: ${response.status}`);
      }
      
    } catch (error) {
      console.error(`❌ [ProductionSync] Erreur sauvegarde ${rowId}:`, error);
      
      // Retry automatique
      if (retryCount < this.maxRetries) {
        console.log(`🔄 [ProductionSync] Retry ${retryCount + 1}/${this.maxRetries} pour ${rowId}`);
        await this.delay(this.retryDelay);
        return this.saveRow(rowId, retryCount + 1);
      }
      
      return false;
    }
  }
  
  /**
   * Appel API de sauvegarde
   */
  async apiSave(payload) {
    // Utiliser D1 Session si disponible (bookmarks automatiques)
    const fetchFn = window.d1Session?.fetch || fetch;
    
    return fetchFn('/api/production', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(payload)
    });
  }
  
  /**
   * Délai helper
   */
  delay(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
  
  /**
   * Système d'événements
   */
  on(eventName, callback) {
    if (!this.listeners.has(eventName)) {
      this.listeners.set(eventName, []);
    }
    this.listeners.get(eventName).push(callback);
  }
  
  emit(eventName, data) {
    const callbacks = this.listeners.get(eventName) || [];
    callbacks.forEach(cb => {
      try {
        cb(data);
      } catch (error) {
        console.error(`[ProductionSync] Erreur listener ${eventName}:`, error);
      }
    });
  }
  
  /**
   * Obtient les statistiques
   */
  getStats() {
    return {
      ...this.stats,
      queueSize: this.queue.length,
      isSyncing: this.isSyncing
    };
  }
  
  /**
   * Force la sauvegarde immédiate de toute la queue
   */
  async forceSyncAll() {
    console.log('[ProductionSync] Force sync demandé');
    await this.syncQueue();
  }
  
  /**
   * Vide la queue (debugging)
   */
  clearQueue() {
    const size = this.queue.length;
    this.queue = [];
    console.log(`🧹 [ProductionSync] Queue vidée: ${size} entrées supprimées`);
    this.emit('queue-clear', { size });
  }
}

// ================================================================
// INSTANCE GLOBALE (Singleton)
// ================================================================

if (!window.ProductionSync) {
  window.ProductionSync = new ProductionSync();
  console.log('✅ [v4.0.267] ProductionSync exposé sur window');
  
  // Auto-initialiser avec ProductionState si disponible
  if (window.ProductionState) {
    window.ProductionSync.initialize(window.ProductionState);
  } else {
    // Attendre ProductionState
    const checkInterval = setInterval(() => {
      if (window.ProductionState) {
        clearInterval(checkInterval);
        window.ProductionSync.initialize(window.ProductionState);
        console.log('✅ [ProductionSync] Auto-initialisé avec ProductionState');
      }
    }, 100);
  }
} else {
  console.warn('⚠️ [ProductionSync] Instance déjà existante');
}

// Export pour modules ES6
export default ProductionSync;
