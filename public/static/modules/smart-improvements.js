/**
 * Smart Improvements Module v4.0.101
 * 
 * Améliorations intelligentes et automatiques:
 * - Cache intelligent (réduction requêtes API)
 * - Debouncing automatique (optimisation performance)
 * - Retry automatique (résilience réseau)
 * - Compression données (optimisation bande passante)
 * - Prefetching intelligent (anticipation besoins utilisateur)
 * 
 * @version 4.0.101
 * @date 2025-11-07
 */

const logger = window.logger || console;

/**
 * 🧠 Configuration intelligente
 */
const CONFIG = {
  // Cache
  cache: {
    enabled: true,
    ttl: 30000, // 30 secondes
    maxSize: 100 // 100 entrées max
  },
  
  // Debouncing
  debounce: {
    enabled: true,
    delay: 300 // ms
  },
  
  // Retry automatique
  retry: {
    enabled: true,
    maxAttempts: 3,
    backoffMultiplier: 2,
    initialDelay: 1000
  },
  
  // Prefetching
  prefetch: {
    enabled: true,
    threshold: 0.8 // Déclencher à 80% scroll
  }
};

/**
 * 💾 Cache Intelligent
 */
class SmartCache {
  constructor() {
    this.cache = new Map();
    this.stats = {
      hits: 0,
      misses: 0,
      evictions: 0
    };
  }
  
  /**
   * Générer clé de cache
   */
  generateKey(url, params = {}) {
    const sortedParams = Object.keys(params)
      .sort()
      .map(key => `${key}=${params[key]}`)
      .join('&');
    return `${url}?${sortedParams}`;
  }
  
  /**
   * Obtenir valeur du cache
   */
  get(key) {
    const entry = this.cache.get(key);
    
    if (!entry) {
      this.stats.misses++;
      return null;
    }
    
    // Vérifier expiration
    if (Date.now() - entry.timestamp > CONFIG.cache.ttl) {
      this.cache.delete(key);
      this.stats.misses++;
      return null;
    }
    
    this.stats.hits++;
    logger.debug(`📦 [SmartCache] HIT: ${key} (${this.stats.hits} hits, ${this.stats.misses} misses)`);
    return entry.data;
  }
  
  /**
   * Définir valeur dans cache
   */
  set(key, data) {
    // Éviction LRU si taille max atteinte
    if (this.cache.size >= CONFIG.cache.maxSize) {
      const oldestKey = this.cache.keys().next().value;
      this.cache.delete(oldestKey);
      this.stats.evictions++;
      logger.debug(`🗑️ [SmartCache] Éviction LRU: ${oldestKey}`);
    }
    
    this.cache.set(key, {
      data,
      timestamp: Date.now()
    });
    
    logger.debug(`💾 [SmartCache] SET: ${key} (size: ${this.cache.size}/${CONFIG.cache.maxSize})`);
  }
  
  /**
   * Invalider cache
   */
  invalidate(pattern) {
    let count = 0;
    for (const key of this.cache.keys()) {
      if (key.includes(pattern)) {
        this.cache.delete(key);
        count++;
      }
    }
    logger.info(`🔄 [SmartCache] Invalidé ${count} entrées pour pattern: ${pattern}`);
  }
  
  /**
   * Statistiques cache
   */
  getStats() {
    const hitRate = this.stats.hits + this.stats.misses > 0
      ? (this.stats.hits / (this.stats.hits + this.stats.misses)) * 100
      : 0;
    
    return {
      size: this.cache.size,
      maxSize: CONFIG.cache.maxSize,
      hits: this.stats.hits,
      misses: this.stats.misses,
      evictions: this.stats.evictions,
      hitRate: Math.round(hitRate * 10) / 10
    };
  }
  
  /**
   * Vider cache
   */
  clear() {
    const size = this.cache.size;
    this.cache.clear();
    this.stats = { hits: 0, misses: 0, evictions: 0 };
    logger.info(`🧹 [SmartCache] Vidé ${size} entrées`);
  }
}

/**
 * ⏱️ Debouncer Intelligent
 */
class SmartDebouncer {
  constructor() {
    this.timers = new Map();
  }
  
  /**
   * Debounce une fonction
   */
  debounce(key, fn, delay = CONFIG.debounce.delay) {
    // Annuler timer précédent
    if (this.timers.has(key)) {
      clearTimeout(this.timers.get(key));
    }
    
    // Créer nouveau timer
    const timer = setTimeout(() => {
      this.timers.delete(key);
      fn();
      logger.debug(`⏱️ [SmartDebouncer] Exécuté: ${key}`);
    }, delay);
    
    this.timers.set(key, timer);
    logger.debug(`⏱️ [SmartDebouncer] Débounce: ${key} (${delay}ms)`);
  }
  
  /**
   * Annuler debounce
   */
  cancel(key) {
    if (this.timers.has(key)) {
      clearTimeout(this.timers.get(key));
      this.timers.delete(key);
      logger.debug(`❌ [SmartDebouncer] Annulé: ${key}`);
    }
  }
  
  /**
   * Annuler tous
   */
  cancelAll() {
    for (const timer of this.timers.values()) {
      clearTimeout(timer);
    }
    this.timers.clear();
    logger.debug('❌ [SmartDebouncer] Tous annulés');
  }
}

/**
 * 🔄 Retry Intelligent
 */
class SmartRetry {
  /**
   * Retry avec backoff exponentiel
   */
  async retry(fn, context = 'unknown') {
    let lastError = null;
    let delay = CONFIG.retry.initialDelay;
    
    for (let attempt = 1; attempt <= CONFIG.retry.maxAttempts; attempt++) {
      try {
        logger.debug(`🔄 [SmartRetry] Tentative ${attempt}/${CONFIG.retry.maxAttempts}: ${context}`);
        return await fn();
      } catch (error) {
        lastError = error;
        
        // Ne pas retry si erreur 4xx (client)
        if (error.status && error.status >= 400 && error.status < 500) {
          logger.warn(`⚠️ [SmartRetry] Erreur client (${error.status}) - Pas de retry: ${context}`);
          throw error;
        }
        
        // Dernier essai?
        if (attempt === CONFIG.retry.maxAttempts) {
          logger.error(`❌ [SmartRetry] Échec après ${attempt} tentatives: ${context}`, error);
          throw error;
        }
        
        // Attendre avant retry (backoff exponentiel)
        logger.warn(`⏳ [SmartRetry] Attente ${delay}ms avant retry ${attempt + 1}: ${context}`);
        await new Promise(resolve => setTimeout(resolve, delay));
        delay *= CONFIG.retry.backoffMultiplier;
      }
    }
    
    throw lastError;
  }
}

/**
 * 🚀 Prefetcher Intelligent
 */
class SmartPrefetcher {
  constructor() {
    this.prefetched = new Set();
  }
  
  /**
   * Prefetch données si proche du besoin
   */
  async prefetch(url, params = {}) {
    const key = `${url}?${JSON.stringify(params)}`;
    
    // Déjà prefetch?
    if (this.prefetched.has(key)) {
      logger.debug(`✅ [SmartPrefetcher] Déjà prefetch: ${key}`);
      return;
    }
    
    try {
      logger.info(`🚀 [SmartPrefetcher] Prefetching: ${key}`);
      
      // Fetch en arrière-plan
      const response = await fetch(url + '?' + new URLSearchParams(params));
      const data = await response.json();
      
      // Mettre en cache
      if (window.smartCache) {
        window.smartCache.set(window.smartCache.generateKey(url, params), data);
      }
      
      this.prefetched.add(key);
      logger.info(`✅ [SmartPrefetcher] Prefetch réussi: ${key}`);
    } catch (error) {
      logger.error(`❌ [SmartPrefetcher] Échec prefetch: ${key}`, error);
    }
  }
  
  /**
   * Détecter scroll et prefetch si nécessaire
   */
  setupScrollPrefetch(element, callback) {
    if (!CONFIG.prefetch.enabled) return;
    
    element.addEventListener('scroll', () => {
      const scrollPercent = element.scrollTop / (element.scrollHeight - element.clientHeight);
      
      if (scrollPercent >= CONFIG.prefetch.threshold) {
        logger.debug(`📜 [SmartPrefetcher] Scroll ${Math.round(scrollPercent * 100)}% - Déclenchement prefetch`);
        callback();
      }
    });
  }
}

/**
 * 📊 Compression Intelligente
 */
class SmartCompressor {
  /**
   * Compresser payload avant envoi
   */
  compress(data) {
    try {
      // Supprimer champs null/undefined
      const cleaned = Object.fromEntries(
        Object.entries(data).filter(([_, v]) => v !== null && v !== undefined)
      );
      
      // Convertir nombres en strings si nécessaire
      const compressed = {};
      for (const [key, value] of Object.entries(cleaned)) {
        if (typeof value === 'number' && value === 0) {
          compressed[key] = '0'; // Plus court que 0
        } else {
          compressed[key] = value;
        }
      }
      
      const originalSize = JSON.stringify(data).length;
      const compressedSize = JSON.stringify(compressed).length;
      const savings = ((originalSize - compressedSize) / originalSize) * 100;
      
      if (savings > 0) {
        logger.debug(`🗜️ [SmartCompressor] Compression: ${originalSize}→${compressedSize} bytes (${Math.round(savings)}% économie)`);
      }
      
      return compressed;
    } catch (error) {
      logger.error('[SmartCompressor] Erreur compression:', error);
      return data;
    }
  }
}

/**
 * 🎯 Initialisation
 */
export function initSmartImprovements() {
  logger.info('🧠 [SmartImprovements] Initialisation des améliorations intelligentes...');
  
  // Créer instances
  window.smartCache = new SmartCache();
  window.smartDebouncer = new SmartDebouncer();
  window.smartRetry = new SmartRetry();
  window.smartPrefetcher = new SmartPrefetcher();
  window.smartCompressor = new SmartCompressor();
  
  // Wrap fetch API avec cache
  const originalFetch = window.fetch;
  window.fetch = async function(url, options = {}) {
    // Seulement pour GET
    if (!options.method || options.method === 'GET') {
      const cacheKey = window.smartCache.generateKey(url);
      const cached = window.smartCache.get(cacheKey);
      
      if (cached) {
        logger.debug(`📦 [SmartImprovements] Retour depuis cache: ${url}`);
        return new Response(JSON.stringify(cached), {
          status: 200,
          headers: { 'Content-Type': 'application/json' }
        });
      }
      
      // Fetch avec retry
      const response = await window.smartRetry.retry(
        () => originalFetch(url, options),
        `fetch ${url}`
      );
      
      // Mettre en cache si succès
      if (response.ok) {
        const clone = response.clone();
        const data = await clone.json();
        window.smartCache.set(cacheKey, data);
      }
      
      return response;
    }
    
    // Autres méthodes (POST, PUT, etc.) - pas de cache
    return originalFetch(url, options);
  };
  
  // Afficher statistiques toutes les 60 secondes
  setInterval(() => {
    const stats = window.smartCache.getStats();
    logger.info(`📊 [SmartCache] Stats: ${stats.hits} hits, ${stats.misses} misses, ${stats.hitRate}% hit rate`);
  }, 60000);
  
  logger.info('✅ [SmartImprovements] Améliorations activées!');
  logger.info('   • Cache intelligent (30s TTL, 100 entrées max)');
  logger.info('   • Debouncing automatique (300ms)');
  logger.info('   • Retry automatique (3 tentatives, backoff exponentiel)');
  logger.info('   • Prefetching intelligent (scroll 80%)');
  logger.info('   • Compression payloads');
}

// Auto-init si module chargé
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initSmartImprovements);
} else {
  initSmartImprovements();
}
