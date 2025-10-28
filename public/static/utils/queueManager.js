/**
 * QueueManager - Gestion de la file d'attente localStorage
 * Gère la persistance des changements de production en mode offline-first
 * 
 * Architecture:
 * - UI Layer: onChange → enqueue() → localStorage (1-2ms, non-bloquant)
 * - Sync Layer: setInterval(5s) → processQueue() → API (async, n'affecte jamais l'UI)
 * 
 * 🚨 v2.3.11: Intégration D1 Sessions API pour cohérence forte
 * - Utilise window.d1Session.fetch() au lieu de fetch() natif
 * - Bookmarks automatiquement gérés pour read-after-write garanti
 */
class QueueManager {
  constructor() {
    this.QUEUE_KEY = 'hmed_production_queue';
    this.SYNC_INTERVAL = 5000; // 5 secondes
    this.MAX_RETRIES = 3;
    this.isProcessing = false;
    this.syncIntervalId = null;
    
    // 🚀 v2.6.36.6: Système d'événements pour architecture réactive
    this.eventListeners = {};
  }
  
  /**
   * 🚀 v2.6.36.6: Ajoute un listener pour un événement
   * @param {string} eventName - Nom de l'événement ('save-success', 'ensure-success', etc.)
   * @param {Function} callback - Fonction à appeler
   */
  on(eventName, callback) {
    if (!this.eventListeners[eventName]) {
      this.eventListeners[eventName] = [];
    }
    this.eventListeners[eventName].push(callback);
  }
  
  /**
   * 🚀 v2.6.36.6: Émet un événement
   * @param {string} eventName - Nom de l'événement
   * @param {*} data - Données à passer au callback
   */
  emitEvent(eventName, data) {
    const listeners = this.eventListeners[eventName] || [];
    listeners.forEach(callback => {
      try {
        callback(data);
      } catch (error) {
        console.error('[QueueManager] Error in event listener:', eventName, error);
      }
    });
  }

  /**
   * Démarre le synchroniseur en arrière-plan
   */
  async startBackgroundSync() {
    if (this.syncIntervalId) {
      console.warn('[QueueManager] Background sync already running');
      return;
    }

    // 🚨 v2.3.15: Attendre que d1Session soit complètement initialisé (évite race condition)
    console.log('[QueueManager] En attente de D1 Session...');
    await window.d1SessionReady;
    console.log('[QueueManager] D1 Session prête. Démarrage de la synchronisation...');

    console.log('[QueueManager] Starting background sync (interval: ' + this.SYNC_INTERVAL + 'ms)');
    this.syncIntervalId = setInterval(() => {
      this.processQueue();
    }, this.SYNC_INTERVAL);

    // Traitement immédiat au démarrage
    this.processQueue();
  }

  /**
   * Arrête le synchroniseur
   */
  stopBackgroundSync() {
    if (this.syncIntervalId) {
      clearInterval(this.syncIntervalId);
      this.syncIntervalId = null;
      console.log('[QueueManager] Background sync stopped');
    }
  }

  /**
   * Ajoute une opération à la file d'attente
   * @param {Object} operation - L'opération à mettre en file
   * @param {string} operation.type - Type d'opération ('save', 'ensure', 'delete')
   * @param {Object} operation.data - Données de l'opération
   * @returns {string} - ID de l'opération
   */
  enqueue(operation) {
    const queue = this.getQueue();
    
    // Ajout d'un timestamp et d'un ID unique
    const item = {
      id: this.generateId(),
      timestamp: Date.now(),
      retries: 0,
      ...operation
    };

    queue.push(item);
    this.saveQueue(queue);

    console.log('[QueueManager] Enqueued operation:', item.type, 'ID:', item.id);
    return item.id;
  }

  /**
   * Récupère la file d'attente depuis localStorage
   * @returns {Array} - La file d'attente
   */
  getQueue() {
    try {
      const queueStr = localStorage.getItem(this.QUEUE_KEY);
      return queueStr ? JSON.parse(queueStr) : [];
    } catch (error) {
      console.error('[QueueManager] Error reading queue:', error);
      return [];
    }
  }

  /**
   * Sauvegarde la file d'attente dans localStorage
   * @param {Array} queue - La file d'attente à sauvegarder
   */
  saveQueue(queue) {
    try {
      localStorage.setItem(this.QUEUE_KEY, JSON.stringify(queue));
    } catch (error) {
      console.error('[QueueManager] Error saving queue:', error);
    }
  }

  /**
   * Traite la file d'attente (envoi au serveur)
   */
  async processQueue() {
    // Évite les traitements simultanés
    if (this.isProcessing) {
      return;
    }

    const queue = this.getQueue();
    if (queue.length === 0) {
      return; // Rien à traiter
    }

    console.log('[QueueManager] Processing ' + queue.length + ' operation(s)');
    this.isProcessing = true;

    try {
      const remainingQueue = [];

      for (const item of queue) {
        try {
          const success = await this.processItem(item);
          
          if (!success) {
            // Échec : incrémenter les tentatives
            item.retries = (item.retries || 0) + 1;

            if (item.retries < this.MAX_RETRIES) {
              // Garder dans la file pour réessayer
              remainingQueue.push(item);
              console.warn('[QueueManager] Operation failed, will retry (' + item.retries + '/' + this.MAX_RETRIES + '):', item.type);
            } else {
              // Trop de tentatives : abandonner et logger
              console.error('[QueueManager] Operation failed after ' + this.MAX_RETRIES + ' retries, discarding:', item.type, item.id);
              this.logFailedOperation(item);
            }
          } else {
            console.log('[QueueManager] Operation processed successfully:', item.type, item.id);
          }
          // Si success = true, l'opération est retirée de la file
        } catch (error) {
          console.error('[QueueManager] Error processing item:', error, item);
          
          // En cas d'erreur inattendue, garder dans la file
          item.retries = (item.retries || 0) + 1;
          if (item.retries < this.MAX_RETRIES) {
            remainingQueue.push(item);
          }
        }
      }

      // Mise à jour de la file avec les opérations non traitées
      this.saveQueue(remainingQueue);

      if (remainingQueue.length > 0) {
        console.log('[QueueManager] ' + remainingQueue.length + ' operation(s) remaining in queue');
      } else {
        console.log('[QueueManager] Queue processed successfully - all operations completed');
      }
    } finally {
      this.isProcessing = false;
    }
  }

  /**
   * 🚀 v2.3.9: Force le traitement immédiat de toute la file d'attente
   * Utilisé pour éviter les race conditions (ex: changement d'équipe)
   * @returns {Promise<void>} - Promesse résolue quand toutes les opérations sont traitées
   */
  async flush() {
    console.log('[QueueManager] 🔄 Flush: Traitement immédiat de la file d\'attente...');
    
    // Traiter la queue immédiatement (même si déjà en cours)
    await this.processQueue();
    
    // Vérifier qu'il ne reste rien
    const remainingQueue = this.getQueue();
    if (remainingQueue.length > 0) {
      console.warn('[QueueManager] ⚠️ Flush: ' + remainingQueue.length + ' opération(s) échouée(s)');
      console.warn('[QueueManager] Certaines opérations ont échoué et seront réessayées plus tard');
    } else {
      console.log('[QueueManager] ✅ Flush: Toutes les opérations traitées avec succès');
    }
  }

  /**
   * Traite une opération individuelle
   * @param {Object} item - L'opération à traiter
   * @returns {boolean} - true si succès, false si échec
   */
  async processItem(item) {
    switch (item.type) {
      case 'ensure':
        return await this.processEnsure(item);
      case 'save':
        return await this.processSave(item);
      case 'delete':
        return await this.processDelete(item);
      default:
        console.error('[QueueManager] Unknown operation type:', item.type);
        return false;
    }
  }

  /**
   * Traite une opération "ensure" (création d'entrée)
   * @param {Object} item - L'opération
   * @returns {boolean} - true si succès
   */
  async processEnsure(item) {
    try {
      const response = await fetch('/api/production/ensure', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(item.data)
      });

      if (!response.ok) {
        console.error('[QueueManager] Ensure failed:', response.status, response.statusText);
        return false;
      }

      const result = await response.json();
      console.log('[QueueManager] Ensure success:', item.data.hour, item.data.team);
      return true;
    } catch (error) {
      console.error('[QueueManager] Ensure error:', error);
      return false;
    }
  }

  /**
   * Traite une opération "save" (mise à jour de données)
   * @param {Object} item - L'opération
   * @returns {boolean} - true si succès
   */
  async processSave(item) {
    try {
      const { id, produced, compliant, comment } = item.data;

      // 🚨 v2.3.11: Utiliser d1Session.fetch() pour gérer les bookmarks automatiquement
      // Garantit que les lectures suivantes verront cette écriture (read-after-write)
      const d1Fetch = window.d1Session?.fetch || fetch;
      
      const response = await d1Fetch('/api/production/' + id, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ produced, compliant, comment })
      });

      if (!response.ok) {
        console.error('[QueueManager] Save failed:', response.status, response.statusText);
        return false;
      }

      console.log('[QueueManager] Save success: ID=' + id);
      
      // 🚀 v2.6.36.6: Émettre événement pour mise à jour UI
      // Architecture correcte: QueueManager déclenche les calculs UI APRÈS sauvegarde
      this.emitEvent('save-success', { id, item });
      
      return true;
    } catch (error) {
      console.error('[QueueManager] Save error:', error);
      return false;
    }
  }

  /**
   * Traite une opération "delete" (suppression)
   * @param {Object} item - L'opération
   * @returns {boolean} - true si succès
   */
  async processDelete(item) {
    try {
      const response = await fetch('/api/production/' + item.data.id, {
        method: 'DELETE'
      });

      if (!response.ok) {
        console.error('[QueueManager] Delete failed:', response.status, response.statusText);
        return false;
      }

      console.log('[QueueManager] Delete success: ID=' + item.data.id);
      return true;
    } catch (error) {
      console.error('[QueueManager] Delete error:', error);
      return false;
    }
  }

  /**
   * Génère un ID unique pour une opération
   * @returns {string} - ID unique
   */
  generateId() {
    return Date.now() + '-' + Math.random().toString(36).substring(2, 9);
  }

  /**
   * Log une opération échouée pour investigation
   * @param {Object} item - L'opération échouée
   */
  logFailedOperation(item) {
    try {
      const failedOps = JSON.parse(localStorage.getItem('hmed_failed_operations') || '[]');
      failedOps.push({
        ...item,
        failedAt: Date.now()
      });
      
      // Garder seulement les 50 dernières opérations échouées
      if (failedOps.length > 50) {
        failedOps.shift();
      }
      
      localStorage.setItem('hmed_failed_operations', JSON.stringify(failedOps));
    } catch (error) {
      console.error('[QueueManager] Error logging failed operation:', error);
    }
  }

  /**
   * Récupère les statistiques de la file
   * @returns {Object} - Statistiques
   */
  getStats() {
    const queue = this.getQueue();
    let failedCount = 0;
    
    try {
      const failedOps = JSON.parse(localStorage.getItem('hmed_failed_operations') || '[]');
      failedCount = failedOps.length;
    } catch (error) {
      // Ignore errors
    }

    return {
      pending: queue.length,
      failed: failedCount,
      isProcessing: this.isProcessing,
      syncActive: !!this.syncIntervalId
    };
  }

  /**
   * Vide complètement la file d'attente (pour debug)
   */
  clearQueue() {
    localStorage.removeItem(this.QUEUE_KEY);
    console.log('[QueueManager] Queue cleared');
  }

  /**
   * Affiche les statistiques dans la console
   */
  logStats() {
    const stats = this.getStats();
    console.log('[QueueManager] Stats:', stats);
  }
}

// Export singleton
window.queueManager = new QueueManager();
console.log('[QueueManager] Initialized');
