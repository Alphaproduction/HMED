/**
 * 📝 LOGGER
 * Système de logs configurablepar environnement
 * Extrait de app.js (v9.2.5 Phase 2.1)
 */

// Configuration
const LOG_CONFIG = {
  // Environnement (auto-détecté)
  isProduction: window.location.hostname.includes('pages.dev') || 
                window.location.hostname.includes('workers.dev'),
  
  // Niveaux de logs par environnement
  enableDebugLogs: false,   // Debug logs (OFF en prod)
  enableVerboseLogs: false, // Verbose logs (OFF en prod)
  enableInfoLogs: true,     // Info logs (toujours ON)
  
  // Debouncing (ms)
  kpiRecalcDebounce: 300,
  chartUpdateDebounce: 500,
};

/**
 * Logger avec niveaux de verbosité
 */
export const logger = {
  /**
   * Log debug (développement uniquement)
   */
  debug(...args) {
    if (LOG_CONFIG.enableDebugLogs) {
      console.log('[DEBUG]', ...args);
    }
  },
  
  /**
   * Log verbose (traces détaillées)
   */
  verbose(...args) {
    if (LOG_CONFIG.enableVerboseLogs) {
      console.log('[VERBOSE]', ...args);
    }
  },
  
  /**
   * Log info (toujours actif)
   */
  info(...args) {
    if (LOG_CONFIG.enableInfoLogs) {
      console.log('[INFO]', ...args);
    }
  },
  
  /**
   * Log warning (toujours actif)
   */
  warn(...args) {
    console.warn('[WARN]', ...args);
  },
  
  /**
   * Log error (toujours actif)
   */
  error(...args) {
    console.error('[ERROR]', ...args);
  },
  
  /**
   * Obtenir la configuration
   */
  getConfig() {
    return { ...LOG_CONFIG };
  },
  
  /**
   * Mettre à jour la configuration
   */
  setConfig(updates) {
    Object.assign(LOG_CONFIG, updates);
  }
};

// Exposer globalement pour compatibilité
if (typeof window !== 'undefined') {
  window.logger = logger;
  window.LOG_CONFIG = LOG_CONFIG;
}

export default logger;
