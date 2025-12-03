/**
 * 🛡️ API Client avec gestion d'erreurs robuste
 * 
 * Fonctionnalités:
 * - ✅ Vérification automatique response.ok
 * - ✅ Retry automatique avec backoff exponentiel
 * - ✅ Timeout configurable (60s pour justifications)
 * - ✅ Messages d'erreur clairs et structurés
 * - ✅ Logging détaillé avec logger.js
 * - ✅ Support GET/POST/PUT/DELETE
 * 
 * @version 3.5.1 (v9.5.22) - Timeout augmenté pour justifications
 * @date 2025-12-01
 */

// 🔧 v3.5.1: Logger accessible via window.logger (chargé en mode synchrone)
const logger = window.logger;

/**
 * Classe d'erreur personnalisée pour les erreurs API
 */
export class ApiError extends Error {
  constructor(message, options = {}) {
    super(message);
    this.name = 'ApiError';
    this.status = options.status || null;
    this.statusText = options.statusText || '';
    this.isNetworkError = options.isNetworkError || false;
    this.isTimeout = options.isTimeout || false;
    this.response = options.response || null;
    this.url = options.url || '';
    this.method = options.method || 'GET';
    this.attempts = options.attempts || 1;
  }

  /**
   * Retourne un message utilisateur friendly
   */
  getUserMessage() {
    if (this.isTimeout) {
      return '⏱️ La requête a pris trop de temps. Vérifiez votre connexion. La sauvegarde sera réessayée automatiquement.';
    }
    
    if (this.isNetworkError) {
      return '🌐 Connexion réseau perdue. Veuillez réessayer.';
    }
    
    switch (this.status) {
      case 400:
        return '⚠️ Données invalides envoyées au serveur.';
      case 401:
        return '🔐 Session expirée. Veuillez vous reconnecter.';
      case 403:
        return '🚫 Accès refusé.';
      case 404:
        return '🔍 Ressource introuvable.';
      case 409:
        return '⚡ Conflit de données. Actualisez et réessayez.';
      case 429:
        return '⏸️ Trop de requêtes. Veuillez patienter.';
      case 500:
      case 502:
      case 503:
      case 504:
        return '🔧 Erreur serveur temporaire. Réessayez dans quelques instants.';
      default:
        return `❌ Erreur inattendue (${this.status}). Contactez le support.`;
    }
  }

  /**
   * Retourne true si l'erreur est retryable
   */
  isRetryable() {
    // Erreurs réseau et timeouts sont toujours retryables
    if (this.isNetworkError || this.isTimeout) {
      return true;
    }
    
    // Erreurs serveur 5xx sont retryables
    if (this.status >= 500 && this.status < 600) {
      return true;
    }
    
    // Rate limiting (429) est retryable
    if (this.status === 429) {
      return true;
    }
    
    // Erreurs client 4xx ne sont PAS retryables (sauf 429)
    return false;
  }
}

/**
 * Client API robuste avec retry et gestion d'erreurs
 */
export class ApiClient {
  constructor(options = {}) {
    this.maxRetries = options.maxRetries ?? 3; // 3 tentatives par défaut
    this.retryDelay = options.retryDelay ?? 1000; // 1s délai initial
    this.timeout = options.timeout ?? 60000; // 60s timeout (v9.5.22: augmenté de 30s pour justifications)
    this.logger = options.logger || logger;
    
    // Stratégie de backoff: exponentiel ou linéaire
    this.backoffStrategy = options.backoffStrategy || 'exponential'; // 'exponential' | 'linear'
    
    // Multiplicateur pour backoff exponentiel (1s → 2s → 4s)
    this.backoffMultiplier = options.backoffMultiplier ?? 2;
    
    // Jitter aléatoire pour éviter les thundering herd (0-500ms)
    this.enableJitter = options.enableJitter ?? true;
  }

  /**
   * Calcule le délai de retry avec backoff
   */
  calculateRetryDelay(attempt) {
    let delay;
    
    if (this.backoffStrategy === 'exponential') {
      // Backoff exponentiel: 1s → 2s → 4s → 8s
      delay = this.retryDelay * Math.pow(this.backoffMultiplier, attempt - 1);
    } else {
      // Backoff linéaire: 1s → 2s → 3s → 4s
      delay = this.retryDelay * attempt;
    }
    
    // Ajouter jitter aléatoire (0-500ms) pour éviter synchronisation
    if (this.enableJitter) {
      delay += Math.random() * 500;
    }
    
    return delay;
  }

  /**
   * Attend un délai avec Promise
   */
  sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  /**
   * Exécute une requête fetch avec timeout
   */
  async fetchWithTimeout(url, options, timeoutMs) {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), timeoutMs);
    
    try {
      const response = await fetch(url, {
        ...options,
        signal: controller.signal
      });
      clearTimeout(timeoutId);
      return response;
    } catch (error) {
      clearTimeout(timeoutId);
      
      // Distinguer timeout vs erreur réseau
      if (error.name === 'AbortError') {
        throw new ApiError(`Timeout après ${timeoutMs}ms`, {
          isTimeout: true,
          url,
          method: options.method || 'GET'
        });
      }
      
      throw new ApiError('Erreur réseau', {
        isNetworkError: true,
        url,
        method: options.method || 'GET'
      });
    }
  }

  /**
   * Requête principale avec retry automatique
   */
  async request(url, options = {}) {
    const method = options.method || 'GET';
    let lastError = null;
    
    for (let attempt = 1; attempt <= this.maxRetries; attempt++) {
      try {
        this.logger.debug(`🌐 [ApiClient] ${method} ${url} (tentative ${attempt}/${this.maxRetries})`);
        
        // Fetch avec timeout
        const response = await this.fetchWithTimeout(url, options, this.timeout);
        
        // ✅ Vérification response.ok (status 200-299)
        if (!response.ok) {
          const error = new ApiError(
            `HTTP ${response.status}: ${response.statusText}`,
            {
              status: response.status,
              statusText: response.statusText,
              response,
              url,
              method,
              attempts: attempt
            }
          );
          
          // Si l'erreur n'est pas retryable, throw immédiatement
          if (!error.isRetryable()) {
            this.logger.error(`❌ [ApiClient] Erreur non-retryable:`, error.getUserMessage());
            throw error;
          }
          
          // Sinon, continuer à la prochaine tentative
          lastError = error;
          this.logger.warn(`⚠️ [ApiClient] Erreur retryable (${error.status}), retry dans ${this.calculateRetryDelay(attempt)}ms`);
          
          if (attempt < this.maxRetries) {
            await this.sleep(this.calculateRetryDelay(attempt));
            continue;
          }
          
          throw error;
        }
        
        // ✅ Succès - Parser JSON
        let data;
        const contentType = response.headers.get('content-type');
        
        if (contentType && contentType.includes('application/json')) {
          try {
            data = await response.json();
          } catch (parseError) {
            throw new ApiError('Réponse JSON invalide', {
              status: response.status,
              response,
              url,
              method,
              attempts: attempt
            });
          }
        } else {
          // Non-JSON response (texte brut, HTML, etc.)
          data = await response.text();
        }
        
        this.logger.success(`✅ [ApiClient] ${method} ${url} réussi (tentative ${attempt})`);
        return data;
        
      } catch (error) {
        lastError = error;
        
        // Si ce n'est pas une ApiError, wrapper
        if (!(error instanceof ApiError)) {
          lastError = new ApiError(error.message, {
            isNetworkError: true,
            url,
            method,
            attempts: attempt
          });
        }
        
        // Si dernière tentative, throw
        if (attempt >= this.maxRetries) {
          this.logger.error(`❌ [ApiClient] Échec après ${this.maxRetries} tentatives:`, lastError.getUserMessage());
          throw lastError;
        }
        
        // Sinon, retry
        const delay = this.calculateRetryDelay(attempt);
        this.logger.warn(`⚠️ [ApiClient] Tentative ${attempt} échouée, retry dans ${delay}ms`);
        await this.sleep(delay);
      }
    }
    
    // Ne devrait jamais arriver ici, mais par sécurité
    throw lastError;
  }

  /**
   * GET request
   */
  async get(url, options = {}) {
    return this.request(url, {
      ...options,
      method: 'GET'
    });
  }

  /**
   * POST request
   */
  async post(url, body = null, options = {}) {
    const requestOptions = {
      ...options,
      method: 'POST'
    };
    
    // Ajouter Content-Type et body si fourni
    if (body !== null) {
      requestOptions.headers = {
        'Content-Type': 'application/json',
        ...options.headers
      };
      requestOptions.body = typeof body === 'string' ? body : JSON.stringify(body);
    }
    
    return this.request(url, requestOptions);
  }

  /**
   * PUT request
   */
  async put(url, body = null, options = {}) {
    const requestOptions = {
      ...options,
      method: 'PUT'
    };
    
    if (body !== null) {
      requestOptions.headers = {
        'Content-Type': 'application/json',
        ...options.headers
      };
      requestOptions.body = typeof body === 'string' ? body : JSON.stringify(body);
    }
    
    return this.request(url, requestOptions);
  }

  /**
   * DELETE request
   */
  async delete(url, options = {}) {
    return this.request(url, {
      ...options,
      method: 'DELETE'
    });
  }

  /**
   * PATCH request
   */
  async patch(url, body = null, options = {}) {
    const requestOptions = {
      ...options,
      method: 'PATCH'
    };
    
    if (body !== null) {
      requestOptions.headers = {
        'Content-Type': 'application/json',
        ...options.headers
      };
      requestOptions.body = typeof body === 'string' ? body : JSON.stringify(body);
    }
    
    return this.request(url, requestOptions);
  }
}

// Instance globale par défaut
export const apiClient = new ApiClient();

// Export pour window (compatibilité legacy)
if (typeof window !== 'undefined') {
  window.ApiClient = ApiClient;
  window.ApiError = ApiError;
  window.apiClient = apiClient;
}
