/**
 * 📡 DASHBOARD EVENTS - Gestionnaires d'événements
 * Réactions aux événements dashboard/production
 * 
 * @version 1.0.0
 * @date 2025-10-30
 */

import { eventBus } from '../../core/event-bus.js';
import { EVENTS } from '../../core/event-registry.js';
import { appContext } from '../../core/app-context.js';

/**
 * Configurer tous les event handlers pour le dashboard
 */
export function setupDashboardEvents() {
  logger.info('📡 [DashboardEvents] Configuration des handlers...');

  // ==================================================================
  // ÉVÉNEMENTS: Changement de date
  // ==================================================================
  eventBus.on(EVENTS.DASHBOARD.DATE_CHANGED, async ({ oldDate, newDate }) => {
    logger.info(`📅 [DashboardEvents] Date changée: ${oldDate} → ${newDate}`);
    
    const dashboard = appContext.get('dashboard');
    if (dashboard) {
      // Sauvegarder dans localStorage
      localStorage.setItem('currentDate', newDate);
      
      // Recharger les données (si ce n'est pas déjà fait par le setter)
      // Note: Le wrapper émet déjà PRODUCTION.DATA_LOADING
    }
  });

  // ==================================================================
  // ÉVÉNEMENTS: Changement d'équipe
  // ==================================================================
  eventBus.on(EVENTS.DASHBOARD.TEAM_CHANGED, async ({ oldTeam, newTeam }) => {
    logger.info(`👥 [DashboardEvents] Équipe changée: ${oldTeam} → ${newTeam}`);
    
    const dashboard = appContext.get('dashboard');
    if (dashboard) {
      // Sauvegarder dans localStorage
      localStorage.setItem('currentTeam', newTeam);
      
      // Le rechargement est géré par l'event listener dans app.js
      // Mais on peut émettre un événement pour notifier les autres modules
      eventBus.emitSync('ui:filter:team:changed', { newTeam });
    }
  });

  // ==================================================================
  // ÉVÉNEMENTS: Données chargées
  // ==================================================================
  eventBus.on(EVENTS.PRODUCTION.DATA_LOADED, ({ date, team, rowCount }) => {
    logger.info(`✅ [DashboardEvents] Données chargées: ${rowCount} lignes (${date}, équipe ${team})`);
    
    // Notifier les modules dépendants
    eventBus.emitSync('production:ready:for:analysis', {
      date,
      team,
      rowCount
    });
  });

  // ==================================================================
  // ÉVÉNEMENTS: Erreur chargement données
  // ==================================================================
  eventBus.on(EVENTS.PRODUCTION.DATA_ERROR, ({ error, date, team }) => {
    logger.error(`❌ [DashboardEvents] Erreur chargement données:`, error);
    
    // Afficher notification utilisateur
    eventBus.emitSync(EVENTS.NOTIFICATION.SHOW, {
      type: 'error',
      message: `Impossible de charger les données pour ${date} (équipe ${team})`,
      duration: 5000
    });
  });

  // ==================================================================
  // ÉVÉNEMENTS: KPIs calculés
  // ==================================================================
  eventBus.on(EVENTS.KPI.UPDATED, ({ success }) => {
    logger.debug(`📊 [DashboardEvents] KPIs mis à jour: ${success ? 'OK' : 'ERREUR'}`);
    
    // Notifier UI pour refresh
    eventBus.emitSync('ui:kpis:refresh');
  });

  // ==================================================================
  // ÉVÉNEMENTS: Tableau rendu
  // ==================================================================
  eventBus.on(EVENTS.TABLE.RENDERED, ({ rowCount }) => {
    logger.debug(`📋 [DashboardEvents] Tableau rendu: ${rowCount} lignes`);
    
    // Déclencher scan des arrêts pour clignotement
    setTimeout(() => {
      const dashboard = appContext.get('dashboard');
      if (dashboard && typeof dashboard.scanAndBlinkDowntimes === 'function') {
        dashboard.scanAndBlinkDowntimes();
      }
    }, 500);
  });

  // ==================================================================
  // ÉVÉNEMENTS: Rapport AIC
  // ==================================================================
  eventBus.on(EVENTS.REPORT.AIC_GENERATE_START, () => {
    logger.info('📄 [DashboardEvents] Génération rapport AIC démarrée...');
    
    eventBus.emitSync(EVENTS.UI.LOADING_START, {
      message: 'Génération du rapport AIC en cours...'
    });
  });

  eventBus.on(EVENTS.REPORT.AIC_GENERATE_SUCCESS, () => {
    logger.info('✅ [DashboardEvents] Rapport AIC généré avec succès');
    
    eventBus.emitSync(EVENTS.UI.LOADING_END);
    eventBus.emitSync(EVENTS.NOTIFICATION.SHOW, {
      type: 'success',
      message: 'Rapport AIC généré avec succès',
      duration: 3000
    });
  });

  eventBus.on(EVENTS.REPORT.AIC_GENERATE_ERROR, ({ error }) => {
    logger.error('❌ [DashboardEvents] Erreur génération rapport AIC:', error);
    
    eventBus.emitSync(EVENTS.UI.LOADING_END);
    eventBus.emitSync(EVENTS.NOTIFICATION.SHOW, {
      type: 'error',
      message: 'Erreur lors de la génération du rapport AIC',
      duration: 5000
    });
  });

  // ==================================================================
  // ÉVÉNEMENTS: Graphique mis à jour
  // ==================================================================
  eventBus.on(EVENTS.CHART.UPDATED, ({ rowCount }) => {
    logger.debug(`📈 [DashboardEvents] Graphique mis à jour: ${rowCount} points`);
  });

  // ==================================================================
  // ÉVÉNEMENTS: Arrêt justifié
  // ==================================================================
  eventBus.on(EVENTS.DOWNTIME.JUSTIFIED, ({ hour, team, downtime }) => {
    logger.info(`✅ [DashboardEvents] Arrêt justifié: ${hour} équipe ${team} (${downtime}min)`);
    
    const dashboard = appContext.get('dashboard');
    if (dashboard) {
      // Arrêter le clignotement
      const elementId = `downtime_${hour}_${team}`;
      if (typeof dashboard.stopBlinking === 'function') {
        dashboard.stopBlinking(elementId);
      }
    }
  });

  // ==================================================================
  // CONSOLE: Commandes de debug
  // ==================================================================
  if (typeof window !== 'undefined') {
    window.dashboardEvents = {
      trigger: (eventName, data) => {
        logger.debug(`🔧 [Debug] Déclenchement manuel: ${eventName}`, data);
        eventBus.emit(eventName, data);
      },
      
      simulateDataLoad: () => {
        eventBus.emit(EVENTS.PRODUCTION.DATA_LOADING, {
          date: new Date().toISOString().split('T')[0],
          team: 'all'
        });
        
        setTimeout(() => {
          eventBus.emit(EVENTS.PRODUCTION.DATA_LOADED, {
            date: new Date().toISOString().split('T')[0],
            team: 'all',
            rowCount: 17
          });
        }, 1000);
      },
      
      simulateError: () => {
        eventBus.emit(EVENTS.PRODUCTION.DATA_ERROR, {
          error: new Error('Test error'),
          date: new Date().toISOString().split('T')[0],
          team: 'all'
        });
      }
    };
    
    logger.debug('🔧 [DashboardEvents] Commandes debug disponibles: window.dashboardEvents');
  }

  logger.info('✅ [DashboardEvents] Tous les handlers configurés');
}

export default setupDashboardEvents;
