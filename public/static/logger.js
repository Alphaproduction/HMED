/**
 * 🔍 Système de Logging Structuré v2.8.0
 * 
 * Niveaux de log : DEBUG < INFO < WARN < ERROR
 * 
 * Configuration par défaut :
 * - Développement : DEBUG (tous les logs)
 * - Production : INFO (filtre les logs de debug)
 * 
 * Usage :
 *   logger.debug('Message de debug détaillé', { data });
 *   logger.info('Information importante', value);
 *   logger.warn('Attention, situation non critique', context);
 *   logger.error('Erreur critique', error);
 * 
 * Configuration :
 *   logger.setLevel('WARN'); // Change le niveau minimum
 *   logger.setLevel('DEBUG'); // Active tous les logs
 */

(function(window) {
  'use strict';

  // Niveaux de log avec valeurs numériques pour comparaison
  const LogLevel = {
    DEBUG: 0,
    INFO: 1,
    WARN: 2,
    ERROR: 3,
    SILENT: 4  // Désactive tous les logs
  };

  // Émojis pour identification visuelle rapide
  const LogEmoji = {
    DEBUG: '🔍',
    INFO: 'ℹ️',
    WARN: '⚠️',
    ERROR: '❌'
  };

  // Couleurs console pour meilleure lisibilité
  const LogColor = {
    DEBUG: 'color: #6c757d; font-weight: normal',   // Gris
    INFO: 'color: #0d6efd; font-weight: bold',      // Bleu
    WARN: 'color: #ffc107; font-weight: bold',      // Orange
    ERROR: 'color: #dc3545; font-weight: bold'      // Rouge
  };

  class Logger {
    constructor() {
      // Détection automatique environnement
      // 🔥 v4.0.14: .pages.dev EST en production, pas en dev
      this.isProduction = window.location.hostname !== 'localhost' && 
                          !window.location.hostname.includes('127.0.0.1');
      
      // Niveau par défaut selon environnement
      // 🔥 v4.0.40: SILENT PARTOUT (production ET développement) pour console propre
      // Les modules utilisent console.log() direct (pas logger) donc SILENT ne suffit pas
      // Utilisateur peut activer avec loggerDebug() si besoin de debugger
      this.currentLevel = LogLevel.SILENT;
      
      // Timestamp de démarrage pour calcul durée
      this.startTime = Date.now();
      
      // Stats de logging
      this.stats = {
        debug: 0,
        info: 0,
        warn: 0,
        error: 0
      };

      // Message de démarrage (seulement si pas SILENT)
      if (this.currentLevel < LogLevel.SILENT) {
        const env = this.isProduction ? 'PRODUCTION' : 'DÉVELOPPEMENT';
        const level = this.getLevelName(this.currentLevel);
        console.log(
          `%c🚀 Logger v2.8.0 initialisé | Env: ${env} | Niveau: ${level}`,
          'color: #28a745; font-weight: bold; font-size: 12px'
        );
        // 🔥 v4.0.14: Message d'aide pour activer DEBUG si besoin
        if (this.currentLevel > LogLevel.DEBUG) {
          console.log(
            `%c💡 Pour activer les logs DEBUG: logger.setLevel('DEBUG')`,
            'color: #6c757d; font-style: italic; font-size: 11px'
          );
        }
      }
    }

    /**
     * Configure le niveau minimum de log
     * @param {string} level - 'DEBUG', 'INFO', 'WARN', 'ERROR', 'SILENT'
     */
    setLevel(level) {
      const levelUpper = level.toUpperCase();
      if (LogLevel[levelUpper] !== undefined) {
        const oldLevel = this.getLevelName(this.currentLevel);
        this.currentLevel = LogLevel[levelUpper];
        const newLevel = this.getLevelName(this.currentLevel);
        console.log(
          `%c⚙️ Niveau de log changé: ${oldLevel} → ${newLevel}`,
          'color: #17a2b8; font-weight: bold'
        );
      } else {
        console.error(`❌ Niveau invalide: ${level}. Niveaux valides: DEBUG, INFO, WARN, ERROR, SILENT`);
      }
    }

    /**
     * Obtient le niveau actuel
     * @returns {string}
     */
    getLevel() {
      return this.getLevelName(this.currentLevel);
    }

    /**
     * Convertit un niveau numérique en nom
     * @param {number} level
     * @returns {string}
     */
    getLevelName(level) {
      return Object.keys(LogLevel).find(key => LogLevel[key] === level) || 'UNKNOWN';
    }

    /**
     * Log un message si le niveau est suffisant
     * @param {number} level - Niveau du message
     * @param {string} levelName - Nom du niveau (DEBUG, INFO, etc.)
     * @param {...any} args - Arguments à logger
     */
    log(level, levelName, ...args) {
      // Filtrage selon niveau configuré
      if (level < this.currentLevel) {
        return;
      }

      // Mise à jour stats
      const levelLower = levelName.toLowerCase();
      if (this.stats[levelLower] !== undefined) {
        this.stats[levelLower]++;
      }

      // Formatage du timestamp
      const elapsed = Date.now() - this.startTime;
      const timestamp = this.formatElapsed(elapsed);

      // Construction du préfixe avec style
      const emoji = LogEmoji[levelName] || '📝';
      const color = LogColor[levelName] || 'color: #6c757d';
      const prefix = `%c${emoji} [${levelName}] ${timestamp}`;

      // Sélection de la méthode console appropriée
      const consoleMethod = levelName === 'ERROR' ? console.error :
                           levelName === 'WARN' ? console.warn :
                           console.log;

      // Log avec style
      if (args.length === 1 && typeof args[0] === 'string') {
        // Message simple
        consoleMethod(prefix, color, args[0]);
      } else {
        // Message avec données supplémentaires
        consoleMethod(prefix, color, ...args);
      }
    }

    /**
     * Formate le temps écoulé depuis le démarrage
     * @param {number} ms - Millisecondes
     * @returns {string}
     */
    formatElapsed(ms) {
      if (ms < 1000) {
        return `+${ms}ms`;
      } else if (ms < 60000) {
        return `+${(ms / 1000).toFixed(1)}s`;
      } else {
        const minutes = Math.floor(ms / 60000);
        const seconds = Math.floor((ms % 60000) / 1000);
        return `+${minutes}m${seconds}s`;
      }
    }

    /**
     * 🔍 DEBUG - Messages détaillés pour le développement
     * Filtré en production par défaut
     * @param {...any} args
     */
    debug(...args) {
      this.log(LogLevel.DEBUG, 'DEBUG', ...args);
    }

    /**
     * ℹ️ INFO - Informations importantes sur le fonctionnement
     * Visible en développement et production
     * @param {...any} args
     */
    info(...args) {
      this.log(LogLevel.INFO, 'INFO', ...args);
    }

    /**
     * ⚠️ WARN - Avertissements sur situations non critiques
     * Toujours visible
     * @param {...any} args
     */
    warn(...args) {
      this.log(LogLevel.WARN, 'WARN', ...args);
    }

    /**
     * ❌ ERROR - Erreurs critiques nécessitant attention
     * Toujours visible
     * @param {...any} args
     */
    error(...args) {
      this.log(LogLevel.ERROR, 'ERROR', ...args);
    }

    /**
     * ✅ SUCCESS - Messages de succès (alias pour INFO avec emoji)
     * @param {...any} args
     */
    success(...args) {
      // Format le premier argument avec un emoji de succès
      if (args.length > 0 && typeof args[0] === 'string') {
        args[0] = `✅ ${args[0]}`;
      }
      this.log(LogLevel.INFO, 'INFO', ...args);
    }

    /**
     * Affiche les statistiques de logging
     */
    showStats() {
      const total = this.stats.debug + this.stats.info + this.stats.warn + this.stats.error;
      const elapsed = Date.now() - this.startTime;
      
      console.log(
        `%c📊 Statistiques de Logging`,
        'color: #6f42c1; font-weight: bold; font-size: 14px'
      );
      console.table({
        'Niveau actuel': this.getLevel(),
        'Temps écoulé': this.formatElapsed(elapsed),
        'Total messages': total,
        '🔍 DEBUG': this.stats.debug,
        'ℹ️ INFO': this.stats.info,
        '⚠️ WARN': this.stats.warn,
        '❌ ERROR': this.stats.error
      });
    }

    /**
     * Réinitialise les statistiques
     */
    resetStats() {
      this.stats = { debug: 0, info: 0, warn: 0, error: 0 };
      this.startTime = Date.now();
      console.log('%c🔄 Statistiques réinitialisées', 'color: #17a2b8');
    }

    /**
     * Groupe de logs (pratique pour tracer des opérations)
     * @param {string} label - Titre du groupe
     * @param {Function} callback - Fonction contenant les logs
     */
    group(label, callback) {
      if (this.currentLevel === LogLevel.SILENT) return;
      
      console.group(`📦 ${label}`);
      try {
        callback();
      } finally {
        console.groupEnd();
      }
    }

    /**
     * Groupe de logs repliable
     * @param {string} label - Titre du groupe
     * @param {Function} callback - Fonction contenant les logs
     */
    groupCollapsed(label, callback) {
      if (this.currentLevel === LogLevel.SILENT) return;
      
      console.groupCollapsed(`📦 ${label}`);
      try {
        callback();
      } finally {
        console.groupEnd();
      }
    }

    /**
     * Mesure le temps d'exécution d'une fonction
     * @param {string} label - Label de la mesure
     * @param {Function} fn - Fonction à mesurer
     * @returns {*} Résultat de la fonction
     */
    async measure(label, fn) {
      const start = performance.now();
      this.debug(`⏱️ Début mesure: ${label}`);
      
      try {
        const result = await fn();
        const duration = performance.now() - start;
        
        if (duration > 100) {
          this.warn(`⏱️ ${label} (lent: ${duration.toFixed(2)}ms)`);
        } else {
          this.debug(`⏱️ ${label} (${duration.toFixed(2)}ms)`);
        }
        
        return result;
      } catch (error) {
        const duration = performance.now() - start;
        this.error(`⏱️ ${label} échoué après ${duration.toFixed(2)}ms`, error);
        throw error;
      }
    }
  }

  // Création instance globale
  const loggerInstance = new Logger();
  window.logger = loggerInstance;

  // Raccourcis pour contrôle rapide depuis la console
  window.loggerDebug = () => window.logger.setLevel('DEBUG');
  window.loggerInfo = () => window.logger.setLevel('INFO');
  window.loggerWarn = () => window.logger.setLevel('WARN');
  window.loggerError = () => window.logger.setLevel('ERROR');
  window.loggerSilent = () => window.logger.setLevel('SILENT');
  window.loggerStats = () => window.logger.showStats();
  window.loggerReset = () => window.logger.resetStats();

  // 🔥 v4.0.41: FILTRE INTELLIGENT console.log
  // Garder les logs d'interaction utilisateur, supprimer les logs techniques répétitifs
  const originalConsoleLog = console.log;
  const originalConsoleWarn = console.warn;
  const originalConsoleError = console.error;
  
  // Sauvegarder les originaux pour usage interne
  window.__originalConsole = {
    log: originalConsoleLog,
    warn: originalConsoleWarn,
    error: originalConsoleError
  };
  
  // 📋 Liste des patterns à GARDER (interactions utilisateur)
  const keepPatterns = [
    'clic', 'click', 'cliqué',
    'sélection', 'sélectionné', 'selected',
    'changement', 'change', 'changed',
    'ouverture', 'fermeture', 'opened', 'closed',
    'saisi', 'input',
    'validation', 'validé',
    'soumission', 'submitted',
    'téléchargement', 'download',
    'impression', 'print',
    'Utilisateur', 'User'
  ];
  
  // 📋 Liste des patterns à SUPPRIMER (logs techniques répétitifs)
  const suppressPatterns = [
    'Rafraîchissement', 'Refresh',
    'Mise à jour graphique', 'Chart update',
    'Chargement des données', 'Loading data',
    'jours chargés', 'days loaded',
    'Données du jour', 'Data for day',
    'Sauvegarde détectée', 'Save detected',
    'Intégration', 'Integration',
    'Système', 'System',
    'Monitoring',
    'Instance',
    'Module chargé', 'Module loaded',
    'disponible', 'available',
    'configuré', 'configured',
    'attaché', 'attached',
    'Listener',
    'Écoute',
    'Prêt', 'Ready'
  ];
  
  // Fonction pour vérifier si un log doit être affiché
  function shouldShowLog(args) {
    // Si mode DEBUG, tout afficher
    if (loggerInstance.currentLevel <= LogLevel.DEBUG) {
      return true;
    }
    
    // Convertir tous les arguments en string pour analyse
    const logText = args.map(arg => {
      if (typeof arg === 'string') return arg;
      if (typeof arg === 'object') return JSON.stringify(arg);
      return String(arg);
    }).join(' ').toLowerCase();
    
    // Vérifier si c'est un log technique à supprimer
    for (const pattern of suppressPatterns) {
      if (logText.includes(pattern.toLowerCase())) {
        return false; // Supprimer
      }
    }
    
    // Vérifier si c'est un log d'interaction à garder
    for (const pattern of keepPatterns) {
      if (logText.includes(pattern.toLowerCase())) {
        return true; // Garder
      }
    }
    
    // Par défaut, garder les logs qui ne matchent aucun pattern
    // (pour ne pas cacher des logs importants inconnus)
    return true;
  }
  
  // Remplacer console.log avec filtre intelligent
  console.log = function(...args) {
    if (shouldShowLog(args)) {
      originalConsoleLog.apply(console, args);
    }
  };
  
  // Remplacer console.warn (toujours afficher les warnings)
  console.warn = function(...args) {
    if (loggerInstance.currentLevel <= LogLevel.WARN) {
      originalConsoleWarn.apply(console, args);
    }
  };
  
  // console.error (toujours visible)
  console.error = function(...args) {
    if (loggerInstance.currentLevel <= LogLevel.ERROR) {
      originalConsoleError.apply(console, args);
    }
  };
  
  // Message d'aide (utiliser __originalConsole pour bypass le wrapper)
  if (!loggerInstance.isProduction) {
    window.__originalConsole.log(
      '%c💡 Console en mode SILENT - Commandes disponibles:',
      'color: #fd7e14; font-weight: bold',
      '\n  loggerDebug()  - Active tous les logs (y compris console.log)',
      '\n  loggerInfo()   - Niveau INFO',
      '\n  loggerWarn()   - Seulement WARN et ERROR',
      '\n  loggerError()  - Seulement ERROR',
      '\n  loggerSilent() - Désactive tous les logs',
      '\n  loggerStats()  - Affiche les statistiques',
      '\n  loggerReset()  - Réinitialise les stats'
    );
  }

  // 🔧 v3.3.1: Export ES6 pour compatibilité modules
  // Permet: import { logger } from './logger.js'
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { logger: loggerInstance };
  }

})(window);

// 🔧 v3.5.1 FIX DÉFINITIF: Export ES6 ajouté pour modules
// Logger disponible via window.logger (global) ET import ES6
// Compatible avec scripts legacy ET modules ES6

// Export ES6 pour modules (doit être en dehors de l'IIFE)
export const logger = window.logger;
