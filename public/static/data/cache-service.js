/**
 * 💾 CACHE SERVICE - Gestion du cache localStorage
 * 
 * Service responsable de la gestion du cache local pour améliorer les performances
 * et permettre un fonctionnement offline partiel.
 * 
 * @module CacheService
 * @version 4.0.0
 * @date 2025-10-31
 * 
 * PRINCIPES:
 * - Cache avec expiration automatique (TTL)
 * - Compression des données (optionnel)
 * - Nettoyage automatique du cache expiré
 * - Limite de taille
 * 
 * ÉVÉNEMENTS ÉMIS:
 * - 'cache:set' - Valeur mise en cache
 * - 'cache:cleared' - Cache nettoyé
 * - 'cache:expired' - Entrée expirée supprimée
 */

import { eventBus } from '../core/event-bus.js';
import { EVENTS } from '../core/event-registry.js';

const logger = window.logger;

/**
 * Service de gestion du cache localStorage
 * @class CacheService
 */
export class CacheService {
  /**
   * Crée une instance du service de cache
   * @param {Object} options - Options de configuration
   * @param {string} options.prefix - Préfixe pour les clés (default: 'webapp_')
   * @param {number} options.defaultTTL - TTL par défaut en ms (default: 3600000 = 1h)
   * @param {boolean} options.autoCleanup - Nettoyage automatique (default: true)
   */
  constructor(options = {}) {
    this.prefix = options.prefix || 'webapp_';
    this.defaultTTL = options.defaultTTL || 3600000; // 1 heure par défaut
    this.autoCleanup = options.autoCleanup !== false;
    
    this.cleanupInterval = null;
    
    logger.info('💾 [CacheService] Initialisé', {
      prefix: this.prefix,
      defaultTTL: this.defaultTTL
    });
    
    if (this.autoCleanup) {
      this._startAutoCleanup();
    }
  }

  /**
   * Récupère une valeur du cache
   * @param {string} key - Clé
   * @param {*} defaultValue - Valeur par défaut si non trouvée
   * @returns {*} - Valeur ou defaultValue
   * 
   * @example
   * const data = cacheService.get('production_2025-10-31', []);
   */
  get(key, defaultValue = null) {
    // TODO: Extraire restoreFromLocalCache() depuis app.js
    const fullKey = this._getFullKey(key);
    
    try {
      const item = localStorage.getItem(fullKey);
      
      if (!item) {
        return defaultValue;
      }
      
      const cached = JSON.parse(item);
      
      // Vérifier l'expiration
      if (cached.expires && cached.expires < Date.now()) {
        logger.info(`💾 [CacheService] Cache expiré: ${key}`);
        this.delete(key);
        eventBus.emit(EVENTS.CACHE.EXPIRED, { key });
        return defaultValue;
      }
      
      logger.info(`💾 [CacheService] Cache hit: ${key}`);
      return cached.value;
      
    } catch (error) {
      logger.error(`❌ [CacheService] Erreur lecture cache ${key}:`, error);
      return defaultValue;
    }
  }

  /**
   * Met une valeur en cache
   * @param {string} key - Clé
   * @param {*} value - Valeur à cacher
   * @param {number} ttl - Time To Live en ms (optionnel)
   * @fires cache:set
   * 
   * @example
   * cacheService.set('user_preferences', { theme: 'dark' }, 86400000); // 24h
   */
  set(key, value, ttl = null) {
    // TODO: Extraire saveToLocalCache() depuis app.js
    const fullKey = this._getFullKey(key);
    const expires = ttl || this.defaultTTL;
    
    try {
      const cached = {
        value,
        expires: expires ? Date.now() + expires : null,
        created: Date.now()
      };
      
      localStorage.setItem(fullKey, JSON.stringify(cached));
      
      logger.info(`💾 [CacheService] Cache set: ${key} (TTL: ${expires}ms)`);
      
      eventBus.emit(EVENTS.CACHE.SET, {
        key,
        size: new Blob([JSON.stringify(cached)]).size
      });
      
    } catch (error) {
      logger.error(`❌ [CacheService] Erreur écriture cache ${key}:`, error);
      
      // Si quota dépassé, nettoyer le cache
      if (error.name === 'QuotaExceededError') {
        logger.warn('⚠️ [CacheService] Quota localStorage dépassé, nettoyage...');
        this.clear();
      }
    }
  }

  /**
   * Supprime une entrée du cache
   * @param {string} key - Clé à supprimer
   * @returns {boolean} - true si supprimée
   */
  delete(key) {
    const fullKey = this._getFullKey(key);
    
    try {
      localStorage.removeItem(fullKey);
      logger.info(`💾 [CacheService] Cache deleted: ${key}`);
      return true;
    } catch (error) {
      logger.error(`❌ [CacheService] Erreur suppression cache ${key}:`, error);
      return false;
    }
  }

  /**
   * Vérifie si une clé existe dans le cache
   * @param {string} key - Clé
   * @returns {boolean} - true si existe et non expirée
   */
  has(key) {
    const value = this.get(key, undefined);
    return value !== undefined;
  }

  /**
   * Nettoie tout le cache (ou avec pattern)
   * @param {string} pattern - Pattern optionnel (ex: 'production_*')
   * @fires cache:cleared
   * 
   * @example
   * cacheService.clear('production_*'); // Nettoie uniquement les clés production
   */
  clear(pattern = null) {
    // TODO: Extraire cleanLocalCache() depuis app.js
    try {
      const keys = this._getKeys(pattern);
      
      keys.forEach(key => {
        localStorage.removeItem(key);
      });
      
      logger.info(`💾 [CacheService] Cache cleared: ${keys.length} entrées`);
      
      eventBus.emit(EVENTS.CACHE.CLEARED, {
        count: keys.length,
        pattern
      });
      
    } catch (error) {
      logger.error('❌ [CacheService] Erreur nettoyage cache:', error);
    }
  }

  /**
   * Nettoie les entrées expirées
   * @returns {number} - Nombre d'entrées supprimées
   */
  cleanup() {
    const keys = this._getKeys();
    let cleanedCount = 0;
    
    keys.forEach(key => {
      try {
        const item = localStorage.getItem(key);
        if (!item) return;
        
        const cached = JSON.parse(item);
        
        if (cached.expires && cached.expires < Date.now()) {
          localStorage.removeItem(key);
          cleanedCount++;
        }
      } catch (error) {
        // Entrée corrompue, supprimer
        localStorage.removeItem(key);
        cleanedCount++;
      }
    });
    
    if (cleanedCount > 0) {
      logger.info(`💾 [CacheService] Cleanup: ${cleanedCount} entrées supprimées`);
    }
    
    return cleanedCount;
  }

  /**
   * Obtient des statistiques sur le cache
   * @returns {Object} - Statistiques
   * 
   * @example
   * const stats = cacheService.getStats();
   * console.log(stats.totalEntries); // Nombre d'entrées
   * console.log(stats.totalSize); // Taille totale en bytes
   */
  getStats() {
    const keys = this._getKeys();
    let totalSize = 0;
    let expiredCount = 0;
    
    keys.forEach(key => {
      try {
        const item = localStorage.getItem(key);
        if (!item) return;
        
        totalSize += new Blob([item]).size;
        
        const cached = JSON.parse(item);
        if (cached.expires && cached.expires < Date.now()) {
          expiredCount++;
        }
      } catch (error) {
        // Ignorer les erreurs
      }
    });
    
    return {
      totalEntries: keys.length,
      expiredEntries: expiredCount,
      totalSize,
      totalSizeKB: (totalSize / 1024).toFixed(2),
      usagePercent: this._getUsagePercent()
    };
  }

  /**
   * Obtient toutes les clés avec le préfixe
   * @private
   * @param {string} pattern - Pattern optionnel
   * @returns {Array<string>} - Liste des clés
   */
  _getKeys(pattern = null) {
    const keys = [];
    
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      
      if (key && key.startsWith(this.prefix)) {
        if (!pattern || this._matchPattern(key, pattern)) {
          keys.push(key);
        }
      }
    }
    
    return keys;
  }

  /**
   * Obtient la clé complète avec préfixe
   * @private
   * @param {string} key - Clé simple
   * @returns {string} - Clé avec préfixe
   */
  _getFullKey(key) {
    return `${this.prefix}${key}`;
  }

  /**
   * Vérifie si une clé correspond au pattern
   * @private
   * @param {string} key - Clé
   * @param {string} pattern - Pattern (ex: 'production_*')
   * @returns {boolean} - true si correspond
   */
  _matchPattern(key, pattern) {
    const regex = new RegExp('^' + pattern.replace(/\*/g, '.*') + '$');
    return regex.test(key);
  }

  /**
   * Obtient le pourcentage d'utilisation du localStorage
   * @private
   * @returns {number} - Pourcentage (0-100)
   */
  _getUsagePercent() {
    try {
      let totalSize = 0;
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        const item = localStorage.getItem(key);
        if (item) {
          totalSize += new Blob([key + item]).size;
        }
      }
      
      // localStorage limite typiquement à 5-10 MB
      const maxSize = 5 * 1024 * 1024; // 5 MB
      return (totalSize / maxSize * 100).toFixed(2);
      
    } catch (error) {
      return 0;
    }
  }

  /**
   * Démarre le nettoyage automatique
   * @private
   */
  _startAutoCleanup() {
    // Nettoyage toutes les 5 minutes
    this.cleanupInterval = setInterval(() => {
      this.cleanup();
    }, 5 * 60 * 1000);
    
    logger.info('💾 [CacheService] Auto-cleanup activé');
  }

  /**
   * Arrête le nettoyage automatique
   * @private
   */
  _stopAutoCleanup() {
    if (this.cleanupInterval) {
      clearInterval(this.cleanupInterval);
      this.cleanupInterval = null;
    }
  }

  /**
   * Nettoie le service
   */
  destroy() {
    this._stopAutoCleanup();
    logger.info('💾 [CacheService] Service nettoyé');
  }
}

// ==================================================================
// INSTANCE GLOBALE (Singleton)
// ==================================================================
export const cacheService = new CacheService();

// Exposer globalement pour debug
if (typeof window !== 'undefined') {
  window.cacheService = cacheService;
  logger.info('✅ [CacheService] Instance globale disponible: window.cacheService');
}

export default cacheService;
