/**
 * 💾 SYSTÈME DE SAUVEGARDE EN 4 COUCHES
 * 
 * Architecture de sauvegarde ultra-robuste avec redondance et traçabilité complète.
 * Chaque modification passe par 4 couches de protection avant d'atteindre la base de données.
 * 
 * @module FourLayerSaveSystem
 * @version 1.0.0
 * @date 2025-11-23
 * 
 * ARCHITECTURE:
 * ============
 * 
 * LAYER 1: 📝 CACHE LOCAL (LocalStorage)
 * ----------------------------------------
 * - Sauvegarde immédiate dans localStorage
 * - Récupération instantanée en cas de crash
 * - TTL: 24 heures
 * - Clé: `production_cache_${date}`
 * 
 * LAYER 2: 📋 QUEUE MÉMOIRE (In-Memory Queue)
 * --------------------------------------------
 * - Agrégation des modifications en batch
 * - Debouncing automatique (500ms)
 * - Optimisation des requêtes réseau
 * - Gestion des doublons (même row ID)
 * 
 * LAYER 3: 🗄️ BASE DE DONNÉES D1 (Primary Storage)
 * -------------------------------------------------
 * - Persistance dans Cloudflare D1
 * - Transactions ACID
 * - Indexes optimisés
 * - Endpoint: POST /api/production/ensure
 * 
 * LAYER 4: 💾 BACKUP SNAPSHOT (Recovery Point)
 * ----------------------------------------------
 * - Snapshot automatique toutes les 5 minutes
 * - Stockage dans IndexedDB
 * - Rollback en cas d'erreur catastrophique
 * - Limite: 10 snapshots max (FIFO)
 * 
 * LOGS:
 * =====
 * Chaque sauvegarde affiche:
 * ✅ [LAYER 1] LocalStorage → row_12345 saved (0ms)
 * ✅ [LAYER 2] Queue → Batched 3 changes (waiting for flush)
 * ✅ [LAYER 3] D1 Database → 3 rows inserted (245ms)
 * ✅ [LAYER 4] Snapshot → Backup created #42 (1523ms)
 */

const logger = window.logger || console;

/**
 * Gestionnaire du système de sauvegarde en 4 couches
 */
class FourLayerSaveSystem {
  constructor() {
    this.initLayers();
    this.setupEventListeners();
    
    logger.info('🚀 [4-LAYER SAVE] Système initialisé');
    this.logArchitecture();
  }
  
  /**
   * Initialise les 4 couches de sauvegarde
   */
  initLayers() {
    // LAYER 1: LocalStorage
    this.layer1 = {
      name: 'LocalStorage',
      icon: '📝',
      enabled: true,
      stats: { saves: 0, errors: 0, avgTime: 0 }
    };
    
    // LAYER 2: Queue
    this.layer2 = {
      name: 'Memory Queue',
      icon: '📋',
      enabled: true,
      queue: [],
      batchSize: 10,
      debounceMs: 500,
      timer: null,
      stats: { batches: 0, totalItems: 0, avgBatchSize: 0 }
    };
    
    // LAYER 3: D1 Database
    this.layer3 = {
      name: 'D1 Database',
      icon: '🗄️',
      enabled: true,
      endpoint: '/api/production/ensure',
      stats: { requests: 0, successes: 0, failures: 0, avgTime: 0 }
    };
    
    // LAYER 4: Backup Snapshot - 🔥 v9.8.7: 24 snapshots pour récupération
    this.layer4 = {
      name: 'Backup Snapshot',
      icon: '💾',
      enabled: true,
      dbName: 'ProductionBackups',
      storeName: 'snapshots',
      maxSnapshots: 24,              // 🔥 v9.8.7: Garder 24 snapshots (2 heures d'historique)
      intervalMs: 5 * 60 * 1000,     // 5 minutes
      timer: null,
      stats: { snapshots: 0, lastSnapshot: null, totalSize: 0 }
    };
    
    this.initIndexedDB();
    this.startSnapshotTimer();
  }
  
  /**
   * Affiche l'architecture du système
   */
  logArchitecture() {
    console.log('%c╔══════════════════════════════════════════════════════════╗', 'color: #4CAF50; font-weight: bold');
    console.log('%c║  💾 SYSTÈME DE SAUVEGARDE EN 4 COUCHES                  ║', 'color: #4CAF50; font-weight: bold');
    console.log('%c╠══════════════════════════════════════════════════════════╣', 'color: #4CAF50; font-weight: bold');
    console.log('%c║                                                          ║', 'color: #4CAF50');
    console.log('%c║  📝 LAYER 1: LocalStorage (Cache immédiat)             ║', 'color: #2196F3; font-weight: bold');
    console.log('%c║     └─ Sauvegarde: <1ms                                 ║', 'color: #2196F3');
    console.log('%c║     └─ Récupération: Instantanée                        ║', 'color: #2196F3');
    console.log('%c║                                                          ║', 'color: #4CAF50');
    console.log('%c║  📋 LAYER 2: Memory Queue (Batch processing)           ║', 'color: #FF9800; font-weight: bold');
    console.log('%c║     └─ Debouncing: 500ms                                ║', 'color: #FF9800');
    console.log('%c║     └─ Batch size: 1-10 items                           ║', 'color: #FF9800');
    console.log('%c║                                                          ║', 'color: #4CAF50');
    console.log('%c║  🗄️ LAYER 3: D1 Database (Persistance)                 ║', 'color: #9C27B0; font-weight: bold');
    console.log('%c║     └─ Endpoint: POST /api/production/ensure            ║', 'color: #9C27B0');
    console.log('%c║     └─ Temps moyen: 200-300ms                           ║', 'color: #9C27B0');
    console.log('%c║                                                          ║', 'color: #4CAF50');
    console.log('%c║  💾 LAYER 4: Backup Snapshot (Récupération)            ║', 'color: #F44336; font-weight: bold');
    console.log('%c║     └─ Fréquence: Toutes les 5 minutes                  ║', 'color: #F44336');
    console.log('%c║     └─ Stockage: IndexedDB (10 snapshots max)           ║', 'color: #F44336');
    console.log('%c║                                                          ║', 'color: #4CAF50');
    console.log('%c╚══════════════════════════════════════════════════════════╝', 'color: #4CAF50; font-weight: bold');
  }
  
  /**
   * LAYER 1: Sauvegarde dans LocalStorage
   */
  async saveToLayer1(rowData) {
    const startTime = performance.now();
    
    try {
      const date = rowData.production_date || window.getLocalDateString();
      const cacheKey = `production_cache_${date}`;
      
      // Récupérer cache existant
      let cache = {};
      try {
        const existing = localStorage.getItem(cacheKey);
        if (existing) {
          cache = JSON.parse(existing);
        }
      } catch (e) {
        logger.warn('⚠️ [LAYER 1] Cache corrompu, réinitialisation');
        cache = {};
      }
      
      // Mise à jour
      const rowId = `${rowData.hour}_${rowData.team_number}`;
      cache[rowId] = {
        ...rowData,
        _cached_at: Date.now()
      };
      
      // Sauvegarde
      localStorage.setItem(cacheKey, JSON.stringify(cache));
      
      const duration = Math.round(performance.now() - startTime);
      this.layer1.stats.saves++;
      this.layer1.stats.avgTime = Math.round(
        (this.layer1.stats.avgTime * (this.layer1.stats.saves - 1) + duration) / this.layer1.stats.saves
      );
      
      logger.info(`✅ [LAYER 1] ${this.layer1.icon} LocalStorage → row_${rowId} saved (${duration}ms)`);
      
      return { success: true, duration, rowId };
      
    } catch (error) {
      this.layer1.stats.errors++;
      logger.error(`❌ [LAYER 1] ${this.layer1.icon} Erreur LocalStorage:`, error);
      return { success: false, error: error.message };
    }
  }
  
  /**
   * LAYER 2: Ajout à la queue avec debouncing
   */
  async saveToLayer2(rowData) {
    try {
      const rowId = `${rowData.hour}_${rowData.team_number}`;
      
      // Supprimer ancien doublon si existe
      const existingIndex = this.layer2.queue.findIndex(
        item => item.hour === rowData.hour && item.team_number === rowData.team_number
      );
      
      if (existingIndex !== -1) {
        this.layer2.queue.splice(existingIndex, 1);
        logger.debug(`🔄 [LAYER 2] Doublon remplacé: ${rowId}`);
      }
      
      // Ajouter à la queue
      this.layer2.queue.push({
        ...rowData,
        _queued_at: Date.now()
      });
      
      const queueSize = this.layer2.queue.length;
      
      logger.info(`✅ [LAYER 2] ${this.layer2.icon} Queue → row_${rowId} added (${queueSize} in queue)`);
      
      // Réinitialiser timer debounce
      if (this.layer2.timer) {
        clearTimeout(this.layer2.timer);
      }
      
      // Flush automatique si batch complet
      if (queueSize >= this.layer2.batchSize) {
        logger.info(`🚀 [LAYER 2] Batch complet (${queueSize}/${this.layer2.batchSize}) → Flush immédiat`);
        await this.flushLayer2();
      } else {
        // Sinon, attendre debounce
        this.layer2.timer = setTimeout(() => {
          this.flushLayer2();
        }, this.layer2.debounceMs);
        
        logger.debug(`⏱️ [LAYER 2] Debounce activé (${this.layer2.debounceMs}ms)`);
      }
      
      return { success: true, queueSize };
      
    } catch (error) {
      logger.error(`❌ [LAYER 2] ${this.layer2.icon} Erreur Queue:`, error);
      return { success: false, error: error.message };
    }
  }
  
  /**
   * Flush de la queue Layer 2 vers Layer 3
   */
  async flushLayer2() {
    if (this.layer2.queue.length === 0) {
      logger.debug('⏭️ [LAYER 2] Queue vide, skip flush');
      return { success: true, itemsFlushed: 0 };
    }
    
    const batchSize = this.layer2.queue.length;
    const batch = [...this.layer2.queue];
    this.layer2.queue = []; // Vider la queue
    
    logger.info(`🔄 [LAYER 2] Flush batch → ${batchSize} items vers LAYER 3`);
    
    // Envoyer vers Layer 3
    const result = await this.saveToLayer3(batch);
    
    // Stats
    this.layer2.stats.batches++;
    this.layer2.stats.totalItems += batchSize;
    this.layer2.stats.avgBatchSize = Math.round(
      this.layer2.stats.totalItems / this.layer2.stats.batches
    );
    
    return result;
  }
  
  /**
   * LAYER 3: Sauvegarde dans D1 Database
   */
  async saveToLayer3(batchData) {
    const startTime = performance.now();
    const itemCount = Array.isArray(batchData) ? batchData.length : 1;
    const items = Array.isArray(batchData) ? batchData : [batchData];
    
    try {
      logger.info(`📡 [LAYER 3] ${this.layer3.icon} D1 Database → Envoi ${itemCount} items...`);
      
      // Appel API
      const response = await fetch(this.layer3.endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          date: items[0].production_date,
          items: items
        })
      });
      
      const duration = Math.round(performance.now() - startTime);
      
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }
      
      const result = await response.json();
      
      // Stats
      this.layer3.stats.requests++;
      this.layer3.stats.successes++;
      this.layer3.stats.avgTime = Math.round(
        (this.layer3.stats.avgTime * (this.layer3.stats.successes - 1) + duration) / this.layer3.stats.successes
      );
      
      logger.info(`✅ [LAYER 3] ${this.layer3.icon} D1 Database → ${itemCount} rows saved (${duration}ms)`);
      
      // Émettre événement save-success pour chaque item
      if (window.queueManager) {
        items.forEach((item, index) => {
          window.queueManager.emit('save-success', {
            id: `${item.hour}_${item.team_number}`,
            item: item
          });
        });
      }
      
      return { success: true, duration, itemCount, result };
      
    } catch (error) {
      this.layer3.stats.requests++;
      this.layer3.stats.failures++;
      
      logger.error(`❌ [LAYER 3] ${this.layer3.icon} Erreur D1 Database:`, error);
      
      // Remettre dans la queue en cas d'erreur
      this.layer2.queue.unshift(...items);
      logger.warn(`↩️ [LAYER 3] ${itemCount} items remis en queue pour retry`);
      
      return { success: false, error: error.message };
    }
  }
  
  /**
   * LAYER 4: Création d'un snapshot de backup
   */
  async saveToLayer4() {
    const startTime = performance.now();
    
    try {
      logger.info(`📸 [LAYER 4] ${this.layer4.icon} Snapshot → Création backup...`);
      
      // Récupérer toutes les données depuis D1
      const date = window.getLocalDateString();
      
      // 🔖 v9.4.9: Envoyer bookmark D1 pour read-after-write consistency
      const bookmark = window.productionSync?.getD1Bookmark?.() || null;
      const headers = bookmark ? { 'x-d1-bookmark': bookmark } : {};
      
      const response = await fetch(`/api/production/${date}`, { headers });
      
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }
      
      const data = await response.json();
      
      if (!data.success || !data.data) {
        throw new Error('Données invalides');
      }
      
      // Créer snapshot
      const snapshot = {
        id: Date.now(),
        timestamp: new Date().toISOString(),
        date: date,
        data: data.data,
        rowCount: data.data.length,
        size: JSON.stringify(data.data).length
      };
      
      // Sauvegarder dans IndexedDB
      await this.saveSnapshotToIndexedDB(snapshot);
      
      // Nettoyer vieux snapshots (garder seulement les 10 derniers)
      await this.cleanOldSnapshots();
      
      const duration = Math.round(performance.now() - startTime);
      
      // Stats
      this.layer4.stats.snapshots++;
      this.layer4.stats.lastSnapshot = snapshot.timestamp;
      this.layer4.stats.totalSize += snapshot.size;
      
      logger.info(
        `✅ [LAYER 4] ${this.layer4.icon} Snapshot #${snapshot.id} créé ` +
        `(${snapshot.rowCount} rows, ${Math.round(snapshot.size / 1024)}KB, ${duration}ms)`
      );
      
      return { success: true, snapshot, duration };
      
    } catch (error) {
      logger.error(`❌ [LAYER 4] ${this.layer4.icon} Erreur Snapshot:`, error);
      return { success: false, error: error.message };
    }
  }
  
  /**
   * Initialise IndexedDB pour Layer 4
   */
  async initIndexedDB() {
    return new Promise((resolve, reject) => {
      const request = indexedDB.open(this.layer4.dbName, 1);
      
      request.onerror = () => {
        logger.error('❌ [LAYER 4] Erreur ouverture IndexedDB');
        reject(request.error);
      };
      
      request.onsuccess = () => {
        this.layer4.db = request.result;
        logger.info('✅ [LAYER 4] IndexedDB initialisé');
        resolve();
      };
      
      request.onupgradeneeded = (event) => {
        const db = event.target.result;
        if (!db.objectStoreNames.contains(this.layer4.storeName)) {
          const store = db.createObjectStore(this.layer4.storeName, { keyPath: 'id' });
          store.createIndex('timestamp', 'timestamp', { unique: false });
          store.createIndex('date', 'date', { unique: false });
        }
      };
    });
  }
  
  /**
   * Sauvegarde un snapshot dans IndexedDB
   */
  async saveSnapshotToIndexedDB(snapshot) {
    return new Promise((resolve, reject) => {
      const transaction = this.layer4.db.transaction([this.layer4.storeName], 'readwrite');
      const store = transaction.objectStore(this.layer4.storeName);
      const request = store.put(snapshot);
      
      request.onsuccess = () => resolve();
      request.onerror = () => reject(request.error);
    });
  }
  
  /**
   * Nettoie les vieux snapshots (garde seulement les 10 derniers)
   */
  async cleanOldSnapshots() {
    return new Promise((resolve, reject) => {
      const transaction = this.layer4.db.transaction([this.layer4.storeName], 'readwrite');
      const store = transaction.objectStore(this.layer4.storeName);
      const index = store.index('timestamp');
      const request = index.openCursor(null, 'prev'); // Ordre décroissant
      
      let count = 0;
      const toDelete = [];
      
      request.onsuccess = (event) => {
        const cursor = event.target.result;
        if (cursor) {
          count++;
          if (count > this.layer4.maxSnapshots) {
            toDelete.push(cursor.primaryKey);
          }
          cursor.continue();
        } else {
          // Supprimer les vieux
          toDelete.forEach(id => {
            store.delete(id);
          });
          
          if (toDelete.length > 0) {
            logger.info(`🗑️ [LAYER 4] ${toDelete.length} vieux snapshots supprimés`);
          }
          
          resolve();
        }
      };
      
      request.onerror = () => reject(request.error);
    });
  }
  
  /**
   * Démarre le timer de snapshot automatique
   */
  startSnapshotTimer() {
    // Premier snapshot immédiat (décalé de 10 secondes)
    setTimeout(() => {
      this.saveToLayer4();
    }, 10000);
    
    // Puis snapshot toutes les 5 minutes
    this.layer4.timer = setInterval(() => {
      this.saveToLayer4();
    }, this.layer4.intervalMs);
    
    logger.info(`⏰ [LAYER 4] Timer snapshot démarré (intervalle: ${this.layer4.intervalMs / 1000}s)`);
  }
  
  /**
   * Sauvegarde complète à travers les 4 couches
   */
  async save(rowData) {
    logger.info(`💾 [4-LAYER] Sauvegarde complète démarrée pour ${rowData.hour}_${rowData.team_number}`);
    
    const results = {
      layer1: null,
      layer2: null,
      layer3: null,
      success: false
    };
    
    // LAYER 1: LocalStorage (immédiat)
    results.layer1 = await this.saveToLayer1(rowData);
    
    // LAYER 2: Queue (batch)
    results.layer2 = await this.saveToLayer2(rowData);
    
    // LAYER 3: Sera appelé par flush de Layer 2
    
    results.success = results.layer1.success && results.layer2.success;
    
    if (results.success) {
      logger.info(`✅ [4-LAYER] Sauvegarde complète réussie`);
    } else {
      logger.error(`❌ [4-LAYER] Sauvegarde partielle échouée`);
    }
    
    return results;
  }
  
  /**
   * Récupération d'urgence depuis Layer 4
   */
  async recoverFromLayer4(snapshotId = null) {
    logger.warn(`🚨 [4-LAYER] RÉCUPÉRATION D'URGENCE depuis Layer 4...`);
    
    try {
      const transaction = this.layer4.db.transaction([this.layer4.storeName], 'readonly');
      const store = transaction.objectStore(this.layer4.storeName);
      
      let snapshot;
      
      if (snapshotId) {
        // Récupérer snapshot spécifique
        snapshot = await new Promise((resolve, reject) => {
          const request = store.get(snapshotId);
          request.onsuccess = () => resolve(request.result);
          request.onerror = () => reject(request.error);
        });
      } else {
        // Récupérer le dernier snapshot
        snapshot = await new Promise((resolve, reject) => {
          const index = store.index('timestamp');
          const request = index.openCursor(null, 'prev');
          request.onsuccess = (event) => {
            const cursor = event.target.result;
            resolve(cursor ? cursor.value : null);
          };
          request.onerror = () => reject(request.error);
        });
      }
      
      if (!snapshot) {
        throw new Error('Aucun snapshot disponible');
      }
      
      logger.info(
        `✅ [4-LAYER] Snapshot #${snapshot.id} récupéré ` +
        `(${snapshot.rowCount} rows, ${new Date(snapshot.timestamp).toLocaleString()})`
      );
      
      // Restaurer les données
      if (window.AppContext) {
        window.AppContext.freshData = snapshot.data;
        
        // 🔥 v9.5.12: Déclencher événement pour synchroniser les alertes
        document.dispatchEvent(new CustomEvent('appcontext-updated', {
          detail: { 
            freshData: snapshot.data, 
            count: snapshot.data?.length || 0,
            source: '4-layer-snapshot-restore',
            version: 'v9.5.12'
          }
        }));
        logger.info(`🚨 [v9.5.12] Événement appcontext-updated déclenché après restauration snapshot`);
      }
      
      return { success: true, snapshot };
      
    } catch (error) {
      logger.error(`❌ [4-LAYER] Échec récupération:`, error);
      return { success: false, error: error.message };
    }
  }
  
  /**
   * Affiche les statistiques des 4 couches
   */
  showStats() {
    console.log('%c╔══════════════════════════════════════════════════════════╗', 'color: #4CAF50; font-weight: bold');
    console.log('%c║  📊 STATISTIQUES SYSTÈME 4 COUCHES                      ║', 'color: #4CAF50; font-weight: bold');
    console.log('%c╠══════════════════════════════════════════════════════════╣', 'color: #4CAF50; font-weight: bold');
    console.log('%c║                                                          ║', 'color: #4CAF50');
    console.log(`%c║  📝 LAYER 1: ${this.layer1.stats.saves} sauvegardes (avg: ${this.layer1.stats.avgTime}ms)      ║`, 'color: #2196F3');
    console.log(`%c║     Erreurs: ${this.layer1.stats.errors}                                         ║`, 'color: #2196F3');
    console.log('%c║                                                          ║', 'color: #4CAF50');
    console.log(`%c║  📋 LAYER 2: ${this.layer2.stats.batches} batches (avg: ${this.layer2.stats.avgBatchSize} items/batch)    ║`, 'color: #FF9800');
    console.log(`%c║     Total items: ${this.layer2.stats.totalItems}                                   ║`, 'color: #FF9800');
    console.log('%c║                                                          ║', 'color: #4CAF50');
    console.log(`%c║  🗄️ LAYER 3: ${this.layer3.stats.requests} requêtes (${this.layer3.stats.successes} OK, ${this.layer3.stats.failures} KO)         ║`, 'color: #9C27B0');
    console.log(`%c║     Temps moyen: ${this.layer3.stats.avgTime}ms                                ║`, 'color: #9C27B0');
    console.log('%c║                                                          ║', 'color: #4CAF50');
    console.log(`%c║  💾 LAYER 4: ${this.layer4.stats.snapshots} snapshots (${Math.round(this.layer4.stats.totalSize / 1024)}KB total)       ║`, 'color: #F44336');
    console.log(`%c║     Dernier: ${this.layer4.stats.lastSnapshot ? new Date(this.layer4.stats.lastSnapshot).toLocaleTimeString() : 'N/A'}                               ║`, 'color: #F44336');
    console.log('%c║                                                          ║', 'color: #4CAF50');
    console.log('%c╚══════════════════════════════════════════════════════════╝', 'color: #4CAF50; font-weight: bold');
  }
  
  /**
   * Configure les event listeners
   */
  setupEventListeners() {
    // Écouter les modifications de cellules
    if (window.queueManager) {
      // Intercepter les sauvegardes
      const originalAddToQueue = window.queueManager.addToQueue;
      if (originalAddToQueue) {
        window.queueManager.addToQueue = (item) => {
          // Sauvegarder via 4-layer system
          this.save(item);
          // Appeler la méthode originale (pour compatibilité)
          return originalAddToQueue.call(window.queueManager, item);
        };
      }
    }
    
    // Commandes console
    window.fourLayerSave = this;
    window.showSaveStats = () => this.showStats();
    window.recoverFromBackup = (id) => this.recoverFromLayer4(id);
    
    logger.info('✅ [4-LAYER] Event listeners configurés');
    logger.info('💡 Commandes console: showSaveStats(), recoverFromBackup(id)');
  }
}

// Export global
window.FourLayerSaveSystem = FourLayerSaveSystem;

// Auto-initialisation
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', () => {
    window.fourLayerSaveSystem = new FourLayerSaveSystem();
  });
} else {
  window.fourLayerSaveSystem = new FourLayerSaveSystem();
}

logger.info('📦 [4-LAYER] Module chargé');
