/**
 * 🚀 EVENT BUS CENTRAL - Architecture Event-Driven
 * Système de communication découplé pour l'application
 * 
 * @version 1.0.0
 * @date 2025-10-30
 * 
 * AVANTAGES:
 * - Zéro couplage entre composants
 * - Facilite les tests unitaires
 * - Permet l'ajout de features sans modification du code existant
 * - Historique et debug des événements
 * - Support async/await
 */

export class EventBus {
  constructor(options = {}) {
    this.listeners = new Map(); // Map<eventName, Set<{handler, once, priority}>>
    this.eventHistory = []; // Historique des événements (debug)
    this.maxHistorySize = options.maxHistorySize || 100;
    this.debug = options.debug || false;
    
    if (this.debug) {
      console.log('🚀 [EventBus] Initialisé en mode debug');
    }
  }

  /**
   * S'abonner à un événement
   * @param {string} event - Nom de l'événement
   * @param {Function} handler - Gestionnaire à appeler
   * @param {Object} options - Options (priority, once)
   * @returns {Function} - Fonction pour se désabonner
   */
  on(event, handler, options = {}) {
    if (typeof handler !== 'function') {
      throw new Error(`[EventBus] Handler must be a function for event: ${event}`);
    }

    if (!this.listeners.has(event)) {
      this.listeners.set(event, new Set());
    }

    const listenerData = {
      handler,
      once: options.once || false,
      priority: options.priority || 0,
      id: Math.random().toString(36).substr(2, 9)
    };

    this.listeners.get(event).add(listenerData);

    if (this.debug) {
      console.log(`📝 [EventBus] Listener ajouté: ${event} (ID: ${listenerData.id}, Priority: ${listenerData.priority})`);
    }

    // Retourner fonction de désabonnement
    return () => this.off(event, listenerData.id);
  }

  /**
   * S'abonner à un événement une seule fois
   * @param {string} event - Nom de l'événement
   * @param {Function} handler - Gestionnaire à appeler
   * @param {Object} options - Options (priority)
   * @returns {Function} - Fonction pour se désabonner
   */
  once(event, handler, options = {}) {
    return this.on(event, handler, { ...options, once: true });
  }

  /**
   * Se désabonner d'un événement
   * @param {string} event - Nom de l'événement
   * @param {string} listenerId - ID du listener (optionnel, sinon supprime tous)
   */
  off(event, listenerId = null) {
    if (!this.listeners.has(event)) {
      return;
    }

    if (listenerId) {
      // Supprimer un listener spécifique
      const listeners = this.listeners.get(event);
      for (const listener of listeners) {
        if (listener.id === listenerId) {
          listeners.delete(listener);
          if (this.debug) {
            console.log(`🗑️ [EventBus] Listener supprimé: ${event} (ID: ${listenerId})`);
          }
          break;
        }
      }
    } else {
      // Supprimer tous les listeners
      this.listeners.delete(event);
      if (this.debug) {
        console.log(`🗑️ [EventBus] Tous les listeners supprimés: ${event}`);
      }
    }
  }

  /**
   * Émettre un événement
   * @param {string} event - Nom de l'événement
   * @param {*} data - Données à passer aux handlers
   * @returns {Promise<Array>} - Résultats des handlers
   */
  async emit(event, data = null) {
    const startTime = performance.now();
    
    if (this.debug) {
      console.log(`📤 [EventBus] Émission: ${event}`, data);
    }

    // Enregistrer dans l'historique
    this._addToHistory({
      event,
      data,
      timestamp: Date.now(),
      listenersCount: this.listeners.has(event) ? this.listeners.get(event).size : 0
    });

    if (!this.listeners.has(event)) {
      if (this.debug) {
        console.warn(`⚠️ [EventBus] Aucun listener pour: ${event}`);
      }
      return [];
    }

    const listeners = Array.from(this.listeners.get(event));
    
    // Trier par priorité (plus haute d'abord)
    listeners.sort((a, b) => b.priority - a.priority);

    const results = [];
    const toRemove = [];

    // Exécuter les handlers
    for (const listenerData of listeners) {
      try {
        const result = await listenerData.handler(data, event);
        results.push({ success: true, result, listenerId: listenerData.id });

        if (listenerData.once) {
          toRemove.push(listenerData);
        }
      } catch (error) {
        console.error(`❌ [EventBus] Erreur dans handler pour ${event}:`, error);
        results.push({ success: false, error, listenerId: listenerData.id });
      }
    }

    // Supprimer les listeners "once"
    if (toRemove.length > 0) {
      const eventListeners = this.listeners.get(event);
      toRemove.forEach(listener => eventListeners.delete(listener));
    }

    const duration = performance.now() - startTime;
    
    if (this.debug) {
      console.log(`✅ [EventBus] ${event} terminé (${duration.toFixed(2)}ms, ${results.length} handlers)`);
    }

    return results;
  }

  /**
   * Émettre un événement de manière synchrone (non-bloquant)
   * @param {string} event - Nom de l'événement
   * @param {*} data - Données à passer aux handlers
   */
  emitSync(event, data = null) {
    // Fire and forget
    this.emit(event, data).catch(error => {
      console.error(`❌ [EventBus] Erreur émission async ${event}:`, error);
    });
  }

  /**
   * Attendre qu'un événement soit émis
   * @param {string} event - Nom de l'événement
   * @param {number} timeout - Timeout en ms (optionnel)
   * @returns {Promise<*>} - Données de l'événement
   */
  waitFor(event, timeout = null) {
    return new Promise((resolve, reject) => {
      const unsubscribe = this.once(event, (data) => {
        if (timeoutId) clearTimeout(timeoutId);
        resolve(data);
      });

      let timeoutId = null;
      if (timeout) {
        timeoutId = setTimeout(() => {
          unsubscribe();
          reject(new Error(`[EventBus] Timeout waiting for event: ${event}`));
        }, timeout);
      }
    });
  }

  /**
   * Obtenir le nombre de listeners pour un événement
   * @param {string} event - Nom de l'événement (optionnel)
   * @returns {number|Object} - Nombre ou objet avec tous les événements
   */
  listenerCount(event = null) {
    if (event) {
      return this.listeners.has(event) ? this.listeners.get(event).size : 0;
    }

    const counts = {};
    for (const [eventName, listeners] of this.listeners.entries()) {
      counts[eventName] = listeners.size;
    }
    return counts;
  }

  /**
   * Obtenir tous les événements enregistrés
   * @returns {Array<string>} - Liste des événements
   */
  getEvents() {
    return Array.from(this.listeners.keys());
  }

  /**
   * Effacer tous les listeners
   */
  clear() {
    this.listeners.clear();
    if (this.debug) {
      console.log('🗑️ [EventBus] Tous les listeners supprimés');
    }
  }

  /**
   * Obtenir l'historique des événements
   * @param {number} limit - Nombre d'événements à retourner
   * @returns {Array} - Historique
   */
  getHistory(limit = 50) {
    return this.eventHistory.slice(-limit);
  }

  /**
   * Effacer l'historique
   */
  clearHistory() {
    this.eventHistory = [];
    if (this.debug) {
      console.log('🗑️ [EventBus] Historique effacé');
    }
  }

  /**
   * Ajouter à l'historique
   * @private
   */
  _addToHistory(entry) {
    this.eventHistory.push(entry);
    
    // Limiter la taille de l'historique
    if (this.eventHistory.length > this.maxHistorySize) {
      this.eventHistory.shift();
    }
  }

  /**
   * Afficher les statistiques
   */
  getStats() {
    const stats = {
      totalEvents: this.listeners.size,
      totalListeners: 0,
      events: {},
      historySize: this.eventHistory.length
    };

    for (const [event, listeners] of this.listeners.entries()) {
      const count = listeners.size;
      stats.totalListeners += count;
      stats.events[event] = count;
    }

    return stats;
  }

  /**
   * Mode debug
   * @param {boolean} enabled - Activer/désactiver
   */
  setDebug(enabled) {
    this.debug = enabled;
    console.log(`🔧 [EventBus] Mode debug: ${enabled ? 'ON' : 'OFF'}`);
  }
}

// ==================================================================
// INSTANCE GLOBALE (Singleton)
// ==================================================================
export const eventBus = new EventBus({ debug: false });

// Exposer globalement pour debug console
if (typeof window !== 'undefined') {
  window.eventBus = eventBus;
  console.log('✅ [EventBus] Instance globale disponible: window.eventBus');
}

export default eventBus;
