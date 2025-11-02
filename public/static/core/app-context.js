/**
 * 🎯 APP CONTEXT - État Global Partagé
 * Remplace les expositions sur window.* par un contexte centralisé
 * 
 * @version 1.0.0
 * @date 2025-10-30
 * 
 * AVANTAGES:
 * - État centralisé et typé
 * - Pas de pollution de window
 * - Facilite les tests
 * - Observable (événements sur changements)
 */

import { eventBus } from './event-bus.js';
import { EVENTS } from './event-registry.js';

export class AppContext {
  constructor() {
    // ==================================================================
    // INSTANCES PRINCIPALES
    // ==================================================================
    this.dashboard = null;              // Instance ProductionDashboard
    this.productionChart = null;        // Instance graphique production
    this.chartVisibilityManager = null; // Gestionnaire visibilité graphiques
    this.trsManager = null;             // Gestionnaire TRS/TRG/TRQ
    this.multiDowntime = null;          // Système multi-justifications
    this.queueManager = null;           // Gestionnaire file d'attente
    this.syncV2 = null;                 // Synchronisation V2
    
    // ==================================================================
    // CONFIGURATION
    // ==================================================================
    this.config = {
      debug: false,
      apiEndpoint: '/api',
      cacheBuster: Date.now(),
      version: '3.0.6'
    };
    
    // ==================================================================
    // ÉTAT APPLICATION
    // ==================================================================
    this.state = {
      initialized: false,
      ready: false,
      currentDate: new Date().toISOString().split('T')[0],
      currentTeam: localStorage.getItem('currentTeam') || 'all',
      fabricationOrder: localStorage.getItem('fabricationOrder') || '',
      batchNumber: localStorage.getItem('batchNumber') || '',
      hourlyTarget: parseInt(localStorage.getItem('hourlyTarget')) || 0
    };
    
    // ==================================================================
    // DONNÉES PARTAGÉES
    // ==================================================================
    this.shared = {
      productionData: [],               // Données production actuelles
      justifiedDowntimes: new Map(),    // Map(hour_team -> justification)
      securityReports: new Map(),       // Rapports sécurité
      reworkData: new Map(),            // Données reprise
      tempSuggestions: {}               // Suggestions temporaires
    };
    
    // ==================================================================
    // API EXPOSÉE
    // ==================================================================
    this.api = {
      // Sera peuplé par les modules
    };
    
    // 🔇 v2.9.17: Log désactivé pour console propre
    if (window.CONFIG?.DEBUG) {
      console.log('🎯 [AppContext] Initialisé');
    }
  }

  /**
   * Enregistrer une instance
   * @param {string} name - Nom de l'instance
   * @param {*} instance - Instance à enregistrer
   */
  register(name, instance) {
    if (this[name] !== undefined) {
      this[name] = instance;
      // 🔇 v2.9.17: Log désactivé pour console propre
      if (window.CONFIG?.DEBUG) {
        console.log(`✅ [AppContext] Instance enregistrée: ${name}`);
      }
      
      // Émettre événement
      eventBus.emitSync('context:instance:registered', { name, instance });
      
      return true;
    } else {
      console.warn(`⚠️ [AppContext] Propriété inconnue: ${name}`);
      return false;
    }
  }

  /**
   * Obtenir une instance
   * @param {string} name - Nom de l'instance
   * @returns {*} - Instance ou null
   */
  get(name) {
    if (this[name] !== undefined) {
      return this[name];
    } else if (this.shared[name] !== undefined) {
      return this.shared[name];
    } else if (this.state[name] !== undefined) {
      return this.state[name];
    } else {
      console.warn(`⚠️ [AppContext] Propriété inconnue: ${name}`);
      return null;
    }
  }

  /**
   * Mettre à jour l'état
   * @param {string} key - Clé de l'état
   * @param {*} value - Nouvelle valeur
   */
  setState(key, value) {
    const oldValue = this.state[key];
    this.state[key] = value;
    
    console.log(`🔧 [AppContext] État mis à jour: ${key} =`, value);
    
    // Sauvegarder dans localStorage si pertinent
    if (['currentTeam', 'fabricationOrder', 'batchNumber', 'hourlyTarget'].includes(key)) {
      localStorage.setItem(key, value);
    }
    
    // Émettre événement
    eventBus.emitSync('context:state:changed', { key, value, oldValue });
  }

  /**
   * Obtenir l'état
   * @param {string} key - Clé de l'état (optionnel)
   * @returns {*} - Valeur ou tout l'état
   */
  getState(key = null) {
    if (key) {
      return this.state[key];
    }
    return { ...this.state };
  }

  /**
   * Mettre à jour une donnée partagée
   * @param {string} key - Clé
   * @param {*} value - Valeur
   */
  setShared(key, value) {
    this.shared[key] = value;
    console.log(`📦 [AppContext] Donnée partagée mise à jour: ${key}`);
    
    // Émettre événement
    eventBus.emitSync('context:shared:changed', { key, value });
  }

  /**
   * Obtenir une donnée partagée
   * @param {string} key - Clé
   * @returns {*} - Valeur
   */
  getShared(key) {
    return this.shared[key];
  }

  /**
   * Enregistrer une API de module
   * @param {string} moduleName - Nom du module
   * @param {Object} moduleAPI - API du module
   */
  registerAPI(moduleName, moduleAPI) {
    this.api[moduleName] = moduleAPI;
    console.log(`✅ [AppContext] API enregistrée: ${moduleName}`);
    
    // Émettre événement
    eventBus.emitSync('context:api:registered', { moduleName, moduleAPI });
  }

  /**
   * Obtenir l'API d'un module
   * @param {string} moduleName - Nom du module
   * @returns {Object} - API du module
   */
  getAPI(moduleName) {
    return this.api[moduleName];
  }

  /**
   * Marquer l'application comme initialisée
   */
  markInitialized() {
    this.state.initialized = true;
    console.log('✅ [AppContext] Application initialisée');
    eventBus.emit(EVENTS.APP.INIT, this);
  }

  /**
   * Marquer l'application comme prête
   */
  markReady() {
    this.state.ready = true;
    console.log('🎉 [AppContext] Application prête');
    eventBus.emit(EVENTS.APP.READY, this);
  }

  /**
   * Obtenir les statistiques
   */
  getStats() {
    return {
      initialized: this.state.initialized,
      ready: this.state.ready,
      registeredInstances: Object.keys(this).filter(k => 
        this[k] && !['config', 'state', 'shared', 'api'].includes(k)
      ),
      registeredAPIs: Object.keys(this.api),
      sharedDataKeys: Object.keys(this.shared),
      stateKeys: Object.keys(this.state)
    };
  }

  /**
   * Réinitialiser le contexte
   */
  reset() {
    console.warn('🔄 [AppContext] Réinitialisation...');
    
    // Réinitialiser les instances
    this.dashboard = null;
    this.productionChart = null;
    this.chartVisibilityManager = null;
    this.trsManager = null;
    this.multiDowntime = null;
    this.queueManager = null;
    this.syncV2 = null;
    
    // Réinitialiser l'état
    this.state.initialized = false;
    this.state.ready = false;
    
    // Vider les données partagées (mais conserver les Maps)
    this.shared.productionData = [];
    this.shared.justifiedDowntimes.clear();
    this.shared.securityReports.clear();
    this.shared.reworkData.clear();
    this.shared.tempSuggestions = {};
    
    // Vider les APIs
    this.api = {};
    
    eventBus.emitSync('context:reset');
    console.log('✅ [AppContext] Réinitialisé');
  }
}

// ==================================================================
// INSTANCE GLOBALE (Singleton)
// ==================================================================
export const appContext = new AppContext();

// Exposer globalement pour compatibilité et debug
if (typeof window !== 'undefined') {
  window.appContext = appContext;
  
  // Alias pour compatibilité temporaire avec code legacy
  Object.defineProperty(window, 'dashboard', {
    get() {
      return appContext.dashboard;
    },
    set(value) {
      appContext.register('dashboard', value);
    }
  });
  
  // 🔇 v2.9.17: Logs désactivés pour console propre
  if (window.CONFIG?.DEBUG) {
    console.log('✅ [AppContext] Instance globale disponible: window.appContext');
    console.log('✅ [AppContext] Alias legacy: window.dashboard → window.appContext.dashboard');
  }
}

export default appContext;
