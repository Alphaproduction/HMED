/**
 * fetch-with-retry.js - Wrapper fetch universel avec retry + timeout
 * 
 * 🎯 Objectif: Centraliser la logique retry/timeout pour TOUS les fetch()
 * 🛡️ Bénéfices:
 *   - Tolérance automatique erreurs 502 (Bad Gateway)
 *   - Timeout configurable (défaut 5s)
 *   - Retry automatique (défaut 2 tentatives)
 *   - Logging cohérent
 *   - Code DRY (Don't Repeat Yourself)
 * 
 * @version 4.0.71
 * @author HMED Production Dashboard Team
 */

/**
 * Options de configuration pour fetchWithRetry
 * @typedef {Object} FetchRetryOptions
 * @property {number} [maxRetries=2] - Nombre maximum de tentatives
 * @property {number} [timeout=5000] - Timeout en ms (défaut 5s)
 * @property {number} [retryDelay=1000] - Délai entre retries en ms (défaut 1s)
 * @property {boolean} [logErrors=true] - Logger les erreurs dans la console
 * @property {string} [context=''] - Contexte pour les logs (ex: 'CrossDeviceSync', 'PriorityAlerts')
 */

/**
 * Effectue un fetch avec retry automatique et timeout
 * 
 * @param {string} url - URL à fetcher
 * @param {RequestInit} [options={}] - Options fetch standard
 * @param {FetchRetryOptions} [retryOptions={}] - Options retry/timeout
 * @returns {Promise<Response>} - Promise resolving to Response
 * @throws {Error} - Si échec après tous les retries
 * 
 * @example
 * // Utilisation basique (GET avec defaults)
 * const response = await fetchWithRetry('/api/health');
 * const data = await response.json();
 * 
 * @example
 * // POST avec retry custom
 * const response = await fetchWithRetry('/api/production/sync/push', {
 *   method: 'POST',
 *   headers: { 'Content-Type': 'application/json' },
 *   body: JSON.stringify({ data: 'example' })
 * }, {
 *   maxRetries: 3,
 *   timeout: 10000,
 *   context: 'CrossDeviceSync'
 * });
 */
async function fetchWithRetry(url, options = {}, retryOptions = {}) {
  // 🔧 Options par défaut
  const {
    maxRetries = 2,
    timeout = 5000,
    retryDelay = 1000,
    logErrors = true,
    context = ''
  } = retryOptions;
  
  const contextPrefix = context ? `[${context}] ` : '';
  
  // 🔄 Boucle de retry
  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      // 🕐 Setup timeout avec AbortController
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), timeout);
      
      if (logErrors && attempt > 1) {
        console.log(`🔄 ${contextPrefix}Tentative ${attempt}/${maxRetries} pour ${url}`);
      }
      
      // 📡 Effectuer le fetch avec timeout
      const response = await fetch(url, {
        ...options,
        signal: controller.signal
      });
      
      clearTimeout(timeoutId);
      
      // ✅ Success avec code 2xx
      if (response.ok) {
        if (logErrors && attempt > 1) {
          console.log(`✅ ${contextPrefix}Requête réussie après ${attempt} tentatives`);
        }
        return response;
      }
      
      // 🔥 Gestion spéciale 502 Bad Gateway (erreur tunnel temporaire)
      if (response.status === 502) {
        console.warn(`⚠️ ${contextPrefix}Erreur 502 Bad Gateway (tentative ${attempt}/${maxRetries})`);
        
        if (attempt < maxRetries) {
          console.log(`🔄 ${contextPrefix}Retry dans ${retryDelay}ms...`);
          await new Promise(resolve => setTimeout(resolve, retryDelay));
          continue; // ✅ RETRY
        }
        
        // Échec après tous les retries
        throw new Error(`Bad Gateway (502) - Échec après ${maxRetries} tentatives`);
      }
      
      // 🔥 Autres erreurs HTTP (4xx, 5xx)
      // Pour 4xx (client errors): ne pas retry (erreur permanente)
      // Pour 5xx (sauf 502): retry possible (erreur serveur temporaire)
      if (response.status >= 400 && response.status < 500 && response.status !== 429) {
        // 4xx = erreur client (ne pas retry sauf 429 rate limit)
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }
      
      if (response.status >= 500) {
        console.warn(`⚠️ ${contextPrefix}Erreur serveur ${response.status} (tentative ${attempt}/${maxRetries})`);
        
        if (attempt < maxRetries) {
          console.log(`🔄 ${contextPrefix}Retry dans ${retryDelay}ms...`);
          await new Promise(resolve => setTimeout(resolve, retryDelay));
          continue; // ✅ RETRY
        }
        
        throw new Error(`Server Error (${response.status}) - Échec après ${maxRetries} tentatives`);
      }
      
      // Autres statuts inattendus
      throw new Error(`Unexpected status (${response.status}): ${response.statusText}`);
      
    } catch (error) {
      // 🔍 Distinguer erreurs réseau temporaires vs erreurs permanentes
      const isNetworkError = 
        error.name === 'AbortError' ||           // Timeout
        error.message.includes('Bad Gateway') || // 502 proxy
        error.message.includes('fetch') ||       // Network error
        error.message.includes('Failed to fetch'); // Chrome network error
      
      const isLastAttempt = attempt === maxRetries;
      
      if (logErrors) {
        console.error(`💥 ${contextPrefix}Fetch error (tentative ${attempt}/${maxRetries}):`, error.message);
      }
      
      // 🔄 Retry si erreur réseau temporaire ET pas dernière tentative
      if (isNetworkError && !isLastAttempt) {
        console.warn(`🔄 ${contextPrefix}Erreur réseau temporaire, retry dans ${retryDelay}ms...`);
        await new Promise(resolve => setTimeout(resolve, retryDelay));
        continue; // ✅ RETRY
      }
      
      // ❌ Échec définitif
      if (logErrors) {
        console.error(`❌ ${contextPrefix}Fetch failed après ${attempt} tentatives:`, error.message);
      }
      throw error;
    }
  }
  
  // Ne devrait jamais arriver ici, mais par sécurité
  throw new Error(`Fetch failed: max retries (${maxRetries}) exceeded`);
}

/**
 * Helper: fetchWithRetry + parsing JSON automatique
 * 
 * @param {string} url - URL à fetcher
 * @param {RequestInit} [options={}] - Options fetch standard
 * @param {FetchRetryOptions} [retryOptions={}] - Options retry/timeout
 * @returns {Promise<any>} - Promise resolving to parsed JSON
 * 
 * @example
 * const data = await fetchJSON('/api/health', {}, { context: 'HealthCheck' });
 * console.log(data.status); // 'ok'
 */
async function fetchJSON(url, options = {}, retryOptions = {}) {
  const response = await fetchWithRetry(url, options, retryOptions);
  return await response.json();
}

/**
 * Helper: fetchWithRetry + parsing texte automatique
 * 
 * @param {string} url - URL à fetcher
 * @param {RequestInit} [options={}] - Options fetch standard
 * @param {FetchRetryOptions} [retryOptions={}] - Options retry/timeout
 * @returns {Promise<string>} - Promise resolving to text
 */
async function fetchText(url, options = {}, retryOptions = {}) {
  const response = await fetchWithRetry(url, options, retryOptions);
  return await response.text();
}

// 🌐 Exposer sur window pour accès global
if (typeof window !== 'undefined') {
  window.fetchWithRetry = fetchWithRetry;
  window.fetchJSON = fetchJSON;
  window.fetchText = fetchText;
  
  console.log('✅ [FetchWithRetry v4.0.71] Module chargé et exposé sur window');
}

// 📦 Export pour modules ES6
if (typeof module !== 'undefined' && module.exports) {
  module.exports = { fetchWithRetry, fetchJSON, fetchText };
}
