/**
 * 📋 REGISTRE DES ÉVÉNEMENTS - Documentation centralisée
 * Liste exhaustive de tous les événements de l'application
 * 
 * @version 1.0.0
 * @date 2025-10-30
 * 
 * CONVENTIONS DE NOMMAGE:
 * - Format: "namespace:action" ou "namespace:entity:action"
 * - Exemples: "dashboard:init", "production:data:loaded", "report:aic:generate"
 */

export const EVENTS = {
  // ==================================================================
  // APPLICATION LIFECYCLE
  // ==================================================================
  APP: {
    INIT: 'app:init',                     // Application initialisée
    READY: 'app:ready',                   // Toutes les dépendances chargées
    ERROR: 'app:error',                   // Erreur globale
    DESTROY: 'app:destroy'                // Nettoyage avant fermeture
  },

  // ==================================================================
  // DASHBOARD / PRODUCTION
  // ==================================================================
  DASHBOARD: {
    INIT: 'dashboard:init',               // Dashboard initialisé
    READY: 'dashboard:ready',             // Dashboard prêt
    DATE_CHANGED: 'dashboard:date:changed', // Date de production changée
    TEAM_CHANGED: 'dashboard:team:changed'  // Équipe filtrée changée
  },

  PRODUCTION: {
    DATA_LOADING: 'production:data:loading',         // Début chargement données
    DATA_LOADED: 'production:data:loaded',           // Données chargées
    DATA_ERROR: 'production:data:error',             // Erreur chargement
    DATA_UPDATED: 'production:data:updated',         // Données modifiées
    DATA_SAVED: 'production:data:saved',             // Données sauvegardées
    
    ROW_CREATED: 'production:row:created',           // Ligne créée
    ROW_UPDATED: 'production:row:updated',           // Ligne modifiée
    ROW_DELETED: 'production:row:deleted',           // Ligne supprimée
    
    FIELD_CHANGED: 'production:field:changed',       // Champ modifié
    FIELD_VALIDATED: 'production:field:validated',   // Champ validé
    FIELD_ERROR: 'production:field:error'            // Erreur validation champ
  },

  // ==================================================================
  // TABLE / UI
  // ==================================================================
  TABLE: {
    RENDERED: 'table:rendered',           // Tableau affiché
    UPDATED: 'table:updated',             // Tableau mis à jour
    FILTER_APPLIED: 'table:filter:applied', // Filtre appliqué
    SORT_APPLIED: 'table:sort:applied',   // Tri appliqué
    ROW_SELECTED: 'table:row:selected',   // Ligne sélectionnée
    CELL_FOCUSED: 'table:cell:focused'    // Cellule en focus
  },

  // ==================================================================
  // KPIs / METRICS
  // ==================================================================
  KPI: {
    CALCULATING: 'kpi:calculating',       // Calcul des KPIs en cours
    UPDATED: 'kpi:updated',               // KPIs mis à jour
    TRS_UPDATED: 'kpi:trs:updated',       // TRS mis à jour
    TRG_UPDATED: 'kpi:trg:updated',       // TRG mis à jour
    TRQ_UPDATED: 'kpi:trq:updated',       // TRQ mis à jour
    ERROR: 'kpi:error'                    // Erreur calcul KPI
  },

  // ==================================================================
  // GRAPHIQUES / CHARTS
  // ==================================================================
  CHART: {
    INIT: 'chart:init',                   // Graphique initialisé
    UPDATED: 'chart:updated',             // Graphique mis à jour
    DATASET_ADDED: 'chart:dataset:added', // Dataset ajouté
    DATASET_REMOVED: 'chart:dataset:removed', // Dataset supprimé
    VISIBILITY_CHANGED: 'chart:visibility:changed', // Visibilité changée
    ERROR: 'chart:error'                  // Erreur graphique
  },

  // ==================================================================
  // DOWNTIME / JUSTIFICATIONS
  // ==================================================================
  DOWNTIME: {
    DETECTED: 'downtime:detected',        // Arrêt détecté
    JUSTIFIED: 'downtime:justified',      // Arrêt justifié
    JUSTIFICATION_OPENED: 'downtime:justification:opened', // Modal ouvert
    JUSTIFICATION_CLOSED: 'downtime:justification:closed', // Modal fermé
    JUSTIFICATION_SAVED: 'downtime:justification:saved',   // Justification sauvegardée
    BLINKING_STARTED: 'downtime:blinking:started', // Clignotement démarré
    BLINKING_STOPPED: 'downtime:blinking:stopped'  // Clignotement arrêté
  },

  // ==================================================================
  // RAPPORTS / REPORTS
  // ==================================================================
  REPORT: {
    AIC_GENERATE_START: 'report:aic:generate:start',  // Début génération AIC
    AIC_GENERATE_SUCCESS: 'report:aic:generate:success', // AIC généré
    AIC_GENERATE_ERROR: 'report:aic:generate:error',  // Erreur génération
    
    PDF_EXPORT_START: 'report:pdf:export:start',      // Début export PDF
    PDF_EXPORT_SUCCESS: 'report:pdf:export:success',  // PDF exporté
    PDF_EXPORT_ERROR: 'report:pdf:export:error',      // Erreur export
    
    DATA_REQUESTED: 'report:data:requested'           // Données rapport demandées
  },

  // ==================================================================
  // AI / INTELLIGENCE ARTIFICIELLE
  // ==================================================================
  AI: {
    SOLUTION_REQUESTED: 'ai:solution:requested',      // Solution IA demandée
    SOLUTION_RECEIVED: 'ai:solution:received',        // Solution IA reçue
    CHAT_MESSAGE_SENT: 'ai:chat:message:sent',        // Message chat envoyé
    CHAT_MESSAGE_RECEIVED: 'ai:chat:message:received', // Réponse chat reçue
    BRAIN_ACTIVATED: 'ai:brain:activated',            // Cerveau IA activé
    ERROR: 'ai:error'                                 // Erreur IA
  },

  // ==================================================================
  // SYNCHRONISATION / SYNC
  // ==================================================================
  SYNC: {
    STARTED: 'sync:started',              // Sync démarrée
    PROGRESS: 'sync:progress',            // Progression sync
    COMPLETED: 'sync:completed',          // Sync terminée
    FAILED: 'sync:failed',                // Échec sync
    
    QUEUE_ADDED: 'sync:queue:added',      // Ajouté à la file
    QUEUE_PROCESSED: 'sync:queue:processed', // Traité depuis file
    QUEUE_ERROR: 'sync:queue:error'       // Erreur file
  },

  // ==================================================================
  // DATABASE / D1
  // ==================================================================
  DB: {
    CONNECTED: 'db:connected',            // Connexion établie
    DISCONNECTED: 'db:disconnected',      // Connexion perdue
    QUERY_START: 'db:query:start',        // Début requête
    QUERY_SUCCESS: 'db:query:success',    // Requête réussie
    QUERY_ERROR: 'db:query:error',        // Erreur requête
    MIGRATION_START: 'db:migration:start', // Migration démarrée
    MIGRATION_COMPLETE: 'db:migration:complete' // Migration terminée
  },

  // ==================================================================
  // UI / INTERFACE UTILISATEUR
  // ==================================================================
  UI: {
    MODAL_OPENED: 'ui:modal:opened',      // Modal ouvert
    MODAL_CLOSED: 'ui:modal:closed',      // Modal fermé
    TOAST_SHOWN: 'ui:toast:shown',        // Toast affiché
    LOADING_START: 'ui:loading:start',    // Début chargement
    LOADING_END: 'ui:loading:end',        // Fin chargement
    FULLSCREEN_ENTERED: 'ui:fullscreen:entered', // Plein écran activé
    FULLSCREEN_EXITED: 'ui:fullscreen:exited'    // Plein écran désactivé
  },

  // ==================================================================
  // NOTIFICATIONS / ALERTS
  // ==================================================================
  NOTIFICATION: {
    SHOW: 'notification:show',            // Afficher notification
    HIDE: 'notification:hide',            // Masquer notification
    HOURLY_REMINDER: 'notification:hourly:reminder', // Rappel horaire
    ALERT_PRIORITY: 'notification:alert:priority'    // Alerte prioritaire
  },

  // ==================================================================
  // USER / UTILISATEUR
  // ==================================================================
  USER: {
    AUTHENTICATED: 'user:authenticated',  // Utilisateur authentifié
    LOGOUT: 'user:logout',                // Déconnexion
    PREFERENCES_CHANGED: 'user:preferences:changed', // Préférences modifiées
    ACTION: 'user:action'                 // Action utilisateur générique
  }
};

/**
 * Obtenir la description d'un événement
 * @param {string} eventName - Nom de l'événement
 * @returns {string} - Description
 */
export function getEventDescription(eventName) {
  // Chercher dans EVENTS
  for (const [namespace, events] of Object.entries(EVENTS)) {
    if (typeof events === 'object') {
      for (const [key, value] of Object.entries(events)) {
        if (value === eventName) {
          return `${namespace}.${key}`;
        }
      }
    }
  }
  return eventName;
}

/**
 * Valider si un événement existe
 * @param {string} eventName - Nom de l'événement
 * @returns {boolean} - Existe ou non
 */
export function isValidEvent(eventName) {
  for (const events of Object.values(EVENTS)) {
    if (typeof events === 'object' && Object.values(events).includes(eventName)) {
      return true;
    }
  }
  return false;
}

/**
 * Obtenir tous les événements d'un namespace
 * @param {string} namespace - Namespace (ex: 'DASHBOARD')
 * @returns {Array<string>} - Liste des événements
 */
export function getNamespaceEvents(namespace) {
  const namespaceUpper = namespace.toUpperCase();
  if (EVENTS[namespaceUpper]) {
    return Object.values(EVENTS[namespaceUpper]);
  }
  return [];
}

/**
 * Afficher tous les événements disponibles
 */
export function listAllEvents() {
  const allEvents = [];
  for (const [namespace, events] of Object.entries(EVENTS)) {
    if (typeof events === 'object') {
      for (const [key, value] of Object.entries(events)) {
        allEvents.push({
          namespace,
          key,
          event: value,
          description: `${namespace}.${key}`
        });
      }
    }
  }
  return allEvents;
}

// Exposer globalement pour debug
if (typeof window !== 'undefined') {
  window.EVENTS = EVENTS;
  window.listAllEvents = listAllEvents;
  // 🔇 v2.9.17: Logs désactivés pour console propre
  if (window.CONFIG?.DEBUG) {
    console.log('📋 [EventRegistry] Registre disponible: window.EVENTS');
    console.log('📋 [EventRegistry] Voir tous les événements: window.listAllEvents()');
  }
}

export default EVENTS;
