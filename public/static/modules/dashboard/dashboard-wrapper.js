/**
 * 🎯 DASHBOARD WRAPPER - Pont Event-Driven
 * Wrapper autour de ProductionDashboard legacy pour migration progressive
 * 
 * @version 1.0.0
 * @date 2025-10-30
 * 
 * STRATÉGIE:
 * - Intercepter les méthodes critiques
 * - Émettre événements avant/après
 * - Compatibilité 100% avec code existant
 * - Migration progressive sans big-bang
 */

import { eventBus } from '../../core/event-bus.js';
import { EVENTS } from '../../core/event-registry.js';
import { appContext } from '../../core/app-context.js';

/**
 * Créer un wrapper event-driven autour du Dashboard legacy
 * @param {ProductionDashboard} dashboardInstance - Instance legacy
 * @returns {ProductionDashboard} - Instance wrappée
 */
export function wrapDashboardWithEvents(dashboardInstance) {
  if (!dashboardInstance) {
    throw new Error('[DashboardWrapper] Instance dashboard requise');
  }

  logger.info('🔄 [DashboardWrapper] Application du wrapper event-driven...');

  // Enregistrer dans le contexte
  appContext.register('dashboard', dashboardInstance);

  // ====================================================================
  // WRAPPER: loadProductionData()
  // ====================================================================
  const originalLoadProductionData = dashboardInstance.loadProductionData;
  dashboardInstance.loadProductionData = async function(...args) {
    // Émettre début chargement
    eventBus.emitSync(EVENTS.PRODUCTION.DATA_LOADING, {
      date: this.currentDate,
      team: this.currentTeam
    });

    try {
      // Appel original
      const result = await originalLoadProductionData.apply(this, args);

      // Émettre succès
      eventBus.emitSync(EVENTS.PRODUCTION.DATA_LOADED, {
        date: this.currentDate,
        team: this.currentTeam,
        rowCount: result?.length || 0
      });

      return result;
    } catch (error) {
      // Émettre erreur
      eventBus.emitSync(EVENTS.PRODUCTION.DATA_ERROR, {
        error,
        date: this.currentDate,
        team: this.currentTeam
      });
      throw error;
    }
  };

  // ====================================================================
  // WRAPPER: displayProductionData()
  // 🔥 v9.6.87: FIX CRITIQUE - Protection via ProtectionManager
  // 🔥 v9.6.38: Async/await + protection anti-récursion
  // PROBLÈME: displayProductionData rappelé avec 0 lignes PENDANT exécution
  // CAUSE: wrapper sync avec fonction async + pas de mutex
  // ====================================================================
  const originalDisplayProductionData = dashboardInstance.displayProductionData;
  let _displayInProgress = false;  // 🔒 Mutex anti-récursion
  let _lastDisplayDataLength = -1; // 🔍 Traçage dernier appel
  
  dashboardInstance.displayProductionData = async function(data) {
    const dataLength = data?.length || 0;
    
    // 🔥 v9.6.87: PROTECTION CENTRALISÉE via ProtectionManager
    if (window.ProtectionManager?.shouldAllowDisplayProductionData) {
      const pmDecision = window.ProtectionManager.shouldAllowDisplayProductionData(dataLength, {
        source: 'wrapper',
        lastValidLength: _lastDisplayDataLength > 0 ? _lastDisplayDataLength : 0
      });
      
      if (!pmDecision.allowed) {
        console.warn(`🚫 [PM v9.6.87] displayProductionData(${dataLength}) BLOQUÉ: ${pmDecision.reason}`);
        return; // BLOQUÉ par ProtectionManager
      }
    }
    
    // 🔒 v9.6.38: Protection anti-récursion CRITIQUE (BACKUP si PM non disponible)
    // Si un appel est déjà en cours, ignorer les appels avec data vide
    if (_displayInProgress) {
      if (!data || dataLength === 0) {
        console.warn(`🚫 [v9.6.38 MUTEX] displayProductionData(${dataLength}) BLOQUÉ - appel en cours avec ${_lastDisplayDataLength} lignes`);
        return; // IGNORER appel récursif avec données vides
      }
      // Si données non vides, autoriser (mise à jour légitime)
      console.log(`⚠️ [v9.6.38] displayProductionData(${dataLength}) pendant exécution - autorisé car données valides`);
    }
    
    // 🔒 Verrouiller le mutex
    _displayInProgress = true;
    window._displayDataInProgress = true; // 🔥 v9.6.87: Sync avec window pour PM
    if (dataLength > 0) {
      _lastDisplayDataLength = dataLength;
    }
    
    console.log(`🔄 [v9.6.38 WRAPPER] displayProductionData DÉBUT - ${dataLength} lignes`);
    
    // Émettre avant render
    eventBus.emitSync(EVENTS.TABLE.UPDATED, {
      rowCount: dataLength,
      team: this.currentTeam
    });

    try {
      // 🔧 v9.6.38: AWAIT sur fonction async originale
      const result = await originalDisplayProductionData.call(this, data);

      // Sauvegarder dans contexte SEULEMENT si données valides
      if (data && dataLength > 0) {
        appContext.setShared('productionData', data);
      } else {
        console.warn(`⚠️ [v9.6.38] setShared SKIP - data vide (${dataLength})`);
      }

      // Émettre après render
      eventBus.emitSync(EVENTS.TABLE.RENDERED, {
        rowCount: dataLength
      });

      console.log(`✅ [v9.6.38 WRAPPER] displayProductionData FIN - ${dataLength} lignes`);
      return result;
    } catch (error) {
      logger.error('[DashboardWrapper] Erreur displayProductionData:', error);
      throw error;
    } finally {
      // 🔓 Déverrouiller le mutex
      _displayInProgress = false;
      window._displayDataInProgress = false; // 🔥 v9.6.87: Sync avec window
    }
  };

  // ====================================================================
  // WRAPPER: updateKPIsFromTableData()
  // ====================================================================
  if (typeof dashboardInstance.updateKPIsFromTableData === 'function') {
    const originalUpdateKPIs = dashboardInstance.updateKPIsFromTableData;
    dashboardInstance.updateKPIsFromTableData = function(data) {
      // Émettre début calcul
      eventBus.emitSync(EVENTS.KPI.CALCULATING, {
        rowCount: data?.length || 0
      });

      try {
        // Appel original
        const result = originalUpdateKPIs.call(this, data);

        // Émettre fin calcul
        eventBus.emitSync(EVENTS.KPI.UPDATED, {
          success: true
        });

        return result;
      } catch (error) {
        eventBus.emitSync(EVENTS.KPI.ERROR, { error });
        throw error;
      }
    };
  }

  // ====================================================================
  // WRAPPER: generateAICReport()
  // ====================================================================
  if (typeof dashboardInstance.generateAICReport === 'function') {
    const originalGenerateAICReport = dashboardInstance.generateAICReport;
    dashboardInstance.generateAICReport = async function(...args) {
      // Émettre début génération
      eventBus.emit(EVENTS.REPORT.AIC_GENERATE_START, {
        date: this.currentDate,
        team: this.currentTeam
      });

      try {
        // Appel original
        const result = await originalGenerateAICReport.apply(this, args);

        // Émettre succès
        eventBus.emit(EVENTS.REPORT.AIC_GENERATE_SUCCESS, {
          success: true
        });

        return result;
      } catch (error) {
        // Émettre erreur
        eventBus.emit(EVENTS.REPORT.AIC_GENERATE_ERROR, {
          error
        });
        throw error;
      }
    };
  }

  // ====================================================================
  // WRAPPER: updateChart()
  // ====================================================================
  if (typeof dashboardInstance.updateChart === 'function') {
    const originalUpdateChart = dashboardInstance.updateChart;
    dashboardInstance.updateChart = function(data) {
      eventBus.emitSync(EVENTS.CHART.UPDATED, {
        rowCount: data?.length || 0
      });

      return originalUpdateChart.call(this, data);
    };
  }

  // ====================================================================
  // INTERCEPTER: Changements d'état critiques
  // ====================================================================
  
  // Proxy pour currentTeam
  let _currentTeam = dashboardInstance.currentTeam;
  Object.defineProperty(dashboardInstance, 'currentTeam', {
    get() {
      return _currentTeam;
    },
    set(value) {
      const oldValue = _currentTeam;
      _currentTeam = value;
      
      if (oldValue !== value) {
        logger.info(`👥 [DashboardWrapper] Équipe changée: ${oldValue} → ${value}`);
        appContext.setState('currentTeam', value);
        eventBus.emitSync(EVENTS.DASHBOARD.TEAM_CHANGED, {
          oldTeam: oldValue,
          newTeam: value
        });
      }
    }
  });

  // Proxy pour currentDate
  let _currentDate = dashboardInstance.currentDate;
  Object.defineProperty(dashboardInstance, 'currentDate', {
    get() {
      return _currentDate;
    },
    set(value) {
      const oldValue = _currentDate;
      _currentDate = value;
      
      if (oldValue !== value) {
        logger.info(`📅 [DashboardWrapper] Date changée: ${oldValue} → ${value}`);
        appContext.setState('currentDate', value);
        eventBus.emitSync(EVENTS.DASHBOARD.DATE_CHANGED, {
          oldDate: oldValue,
          newDate: value
        });
      }
    }
  });

  // ====================================================================
  // ÉMETTRE: Dashboard initialisé
  // ====================================================================
  eventBus.emitSync(EVENTS.DASHBOARD.INIT, {
    dashboard: dashboardInstance, // 🔧 v3.3.1: Passer l'instance dashboard
    date: dashboardInstance.currentDate,
    team: dashboardInstance.currentTeam
  });

  logger.info('✅ [DashboardWrapper] Wrapper appliqué avec succès');
  logger.info('📊 [DashboardWrapper] Événements interceptés:', [
    'loadProductionData',
    'displayProductionData',
    'updateKPIsFromTableData',
    'generateAICReport',
    'updateChart',
    'currentTeam (setter)',
    'currentDate (setter)'
  ]);

  return dashboardInstance;
}

/**
 * Exposer les méthodes du dashboard via API modulaire
 * @param {ProductionDashboard} dashboard - Instance dashboard
 */
export function exposeDashboardAPI(dashboard) {
  const api = {
    // Données
    getCurrentDate: () => dashboard.currentDate,
    getCurrentTeam: () => dashboard.currentTeam,
    getProductionData: () => appContext.getShared('productionData'),
    
    // Actions
    loadData: () => dashboard.loadProductionData(),
    changeDate: (newDate) => {
      dashboard.currentDate = newDate; // Déclenchera l'événement
    },
    changeTeam: (newTeam) => {
      dashboard.currentTeam = newTeam; // Déclenchera l'événement
    },
    
    // Rapports
    generateAICReport: () => dashboard.generateAICReport(),
    
    // KPIs
    updateKPIs: () => dashboard.updateKPIsFromTableData?.(
      dashboard.getProductionDataForReport?.() || []
    ),
    
    // Instance
    getInstance: () => dashboard
  };

  appContext.registerAPI('dashboard', api);
  logger.info('✅ [DashboardWrapper] API dashboard enregistrée');

  return api;
}

export default wrapDashboardWithEvents;
