/**
 * 📊 AIC REPORT EVENTS - Gestionnaires d'événements
 * Réactions aux événements de génération de rapports AIC
 * 
 * @version 1.0.0 - v3.2.0
 * @date 2025-10-30
 */

import { eventBus } from '../../core/event-bus.js';
import { EVENTS } from '../../core/event-registry.js';
// 🔧 v3.5.1: Logger accessible via window.logger
const logger = window.logger;

/**
 * Configurer les gestionnaires d'événements pour les rapports AIC
 */
export function setupAICReportEvents() {
  logger.info('[AICReportEvents] Configuration des gestionnaires d\'événements...');
  
  // ====================================================================
  // 1. ÉVÉNEMENT: REPORT.AIC_GENERATE_START
  // ====================================================================
  eventBus.on(EVENTS.REPORT.AIC_GENERATE_START, async ({ date, team, timestamp }) => {
    logger.info(`📊 [v3.2.0] Début génération rapport AIC: ${date} (Équipe ${team})`);
    
    // Afficher loading UI
    eventBus.emitSync(EVENTS.UI.LOADING_START, {
      message: 'Génération du rapport AIC...',
      context: 'aic-report'
    });
  }, { priority: 10 });
  
  // ====================================================================
  // 2. ÉVÉNEMENT: REPORT.AIC_GENERATE_SUCCESS
  // ====================================================================
  eventBus.on(EVENTS.REPORT.AIC_GENERATE_SUCCESS, async ({ date, team, timestamp }) => {
    logger.success(`✅ [v3.2.0] Rapport AIC généré: ${date} (Équipe ${team})`);
    
    // Masquer loading UI
    eventBus.emitSync(EVENTS.UI.LOADING_END, {
      context: 'aic-report'
    });
    
    // Afficher notification succès
    eventBus.emitSync(EVENTS.NOTIFICATION.SHOW, {
      type: 'success',
      message: 'Rapport AIC généré avec succès',
      duration: 3000
    });
    
    // Analytics (si disponible)
    eventBus.emitSync('analytics:track', {
      event: 'report_generated',
      properties: {
        type: 'aic',
        date,
        team,
        timestamp
      }
    });
  }, { priority: 10 });
  
  // ====================================================================
  // 3. ÉVÉNEMENT: REPORT.AIC_GENERATE_ERROR
  // ====================================================================
  eventBus.on(EVENTS.REPORT.AIC_GENERATE_ERROR, async ({ error, date, team }) => {
    logger.error(`❌ [v3.2.0] Erreur génération rapport AIC: ${error.message}`);
    
    // Masquer loading UI
    eventBus.emitSync(EVENTS.UI.LOADING_END, {
      context: 'aic-report'
    });
    
    // Afficher notification erreur
    eventBus.emitSync(EVENTS.NOTIFICATION.SHOW, {
      type: 'error',
      message: 'Impossible de générer le rapport AIC',
      duration: 5000
    });
    
    // Log erreur globale
    eventBus.emitSync(EVENTS.APP.ERROR, {
      error,
      context: 'aic-report-generation',
      date,
      team
    });
  }, { priority: 10 });
  
  // ====================================================================
  // 4. ÉVÉNEMENT: REPORT.PDF_EXPORT_START
  // ====================================================================
  eventBus.on(EVENTS.REPORT.PDF_EXPORT_START, async ({ date, timestamp }) => {
    logger.info(`🖨️ [v3.2.0] Début export PDF: ${date}`);
    
    eventBus.emitSync(EVENTS.UI.LOADING_START, {
      message: 'Export PDF en cours...',
      context: 'pdf-export'
    });
  }, { priority: 10 });
  
  // ====================================================================
  // 5. ÉVÉNEMENT: REPORT.PDF_EXPORT_SUCCESS
  // ====================================================================
  eventBus.on(EVENTS.REPORT.PDF_EXPORT_SUCCESS, async ({ date, timestamp }) => {
    logger.success(`✅ [v3.2.0] Export PDF réussi: ${date}`);
    
    eventBus.emitSync(EVENTS.UI.LOADING_END, {
      context: 'pdf-export'
    });
    
    eventBus.emitSync(EVENTS.NOTIFICATION.SHOW, {
      type: 'success',
      message: 'PDF exporté avec succès',
      duration: 3000
    });
    
    // Analytics
    eventBus.emitSync('analytics:track', {
      event: 'pdf_exported',
      properties: {
        type: 'aic',
        date,
        timestamp
      }
    });
  }, { priority: 10 });
  
  // ====================================================================
  // 6. ÉVÉNEMENT: REPORT.PDF_EXPORT_ERROR
  // ====================================================================
  eventBus.on(EVENTS.REPORT.PDF_EXPORT_ERROR, async ({ error, date }) => {
    logger.error(`❌ [v3.2.0] Erreur export PDF: ${error.message}`);
    
    eventBus.emitSync(EVENTS.UI.LOADING_END, {
      context: 'pdf-export'
    });
    
    eventBus.emitSync(EVENTS.NOTIFICATION.SHOW, {
      type: 'error',
      message: 'Impossible d\'exporter le PDF',
      duration: 5000
    });
  }, { priority: 10 });
  
  // ====================================================================
  // 7. ÉVÉNEMENT: REPORT.DATA_REQUESTED
  // ====================================================================
  eventBus.on(EVENTS.REPORT.DATA_REQUESTED, async ({ date, team }) => {
    logger.info(`📊 [v3.2.0] Données rapport demandées: ${date} (Équipe ${team})`);
  }, { priority: 5 });
  
  // ====================================================================
  // 8. ÉVÉNEMENT: KPI.UPDATED (dans contexte rapport)
  // ====================================================================
  eventBus.on(EVENTS.KPI.UPDATED, async ({ kpis, context, timestamp }) => {
    if (context === 'aic-report') {
      logger.info(`📊 [v3.2.0] KPIs rapport AIC mis à jour:`, {
        TRS: `${kpis.trs}%`,
        TRG: `${kpis.trg}%`,
        TRQ: `${kpis.trq}%`
      });
    }
  }, { priority: 5 });
  
  logger.success('✅ [AICReportEvents] 8 gestionnaires d\'événements configurés');
}

/**
 * Nettoyer les gestionnaires d'événements
 */
export function cleanupAICReportEvents() {
  logger.info('[AICReportEvents] Nettoyage des gestionnaires...');
  
  // Les listeners seront automatiquement nettoyés par l'EventBus
  // si nécessaire via eventBus.removeAllListeners()
  
  logger.success('✅ [AICReportEvents] Nettoyage terminé');
}

/**
 * API publique
 */
export const aicReportEventsAPI = {
  setup: setupAICReportEvents,
  cleanup: cleanupAICReportEvents,
  version: '1.0.0'
};
