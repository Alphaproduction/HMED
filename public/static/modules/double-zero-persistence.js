// ====================================================================
// 📦 MODULE ES6: Double Zero & Persistence
// Migration depuis fixes/double-zero-and-persistence.js
// ====================================================================
// FONCTIONNALITÉS:
// - Préserver valeurs "00" (délégué à empty-fields-patch.js)
// - Persistance localStorage pour justifications downtime
// - Nettoyage automatique données > 30 jours
// ====================================================================
// NOTE: Ce module est principalement un wrapper/orchestrateur
// La logique "00" est déjà dans empty-fields-patch.js et app.js
// ====================================================================

import { logger } from '../logger.js';

const STORAGE_KEY_PREFIX = 'downtime_justifications_';

/**
 * Générer une clé de stockage unique
 */
function getStorageKey(date, team, hour) {
  return `${STORAGE_KEY_PREFIX}${date}_team${team}_h${hour}`;
}

/**
 * Sauvegarder les justifications dans localStorage
 */
export function saveJustificationsToLocalStorage(date, team, hour, justifications) {
  try {
    const key = getStorageKey(date, team, hour);
    const data = {
      date,
      team,
      hour,
      justifications,
      timestamp: new Date().toISOString()
    };
    
    localStorage.setItem(key, JSON.stringify(data));
    logger.info(`✅ [PERSISTENCE] Justifications sauvegardées: ${key}`, justifications);
    
    return true;
  } catch (error) {
    logger.error('❌ [PERSISTENCE] Erreur sauvegarde justifications:', error);
    return false;
  }
}

/**
 * Charger les justifications depuis localStorage
 */
export function loadJustificationsFromLocalStorage(date, team, hour) {
  try {
    const key = getStorageKey(date, team, hour);
    const dataStr = localStorage.getItem(key);
    
    if (!dataStr) {
      logger.debug(`ℹ️ [PERSISTENCE] Aucune justification trouvée pour ${key}`);
      return null;
    }
    
    const data = JSON.parse(dataStr);
    logger.info(`✅ [PERSISTENCE] Justifications chargées: ${key}`, data.justifications);
    
    return data.justifications;
  } catch (error) {
    logger.error('❌ [PERSISTENCE] Erreur chargement justifications:', error);
    return null;
  }
}

/**
 * Nettoyer les anciennes justifications (> 30 jours)
 */
export function cleanOldJustifications() {
  try {
    const now = new Date();
    const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
    let cleanedCount = 0;

    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      
      if (key && key.startsWith(STORAGE_KEY_PREFIX)) {
        const dataStr = localStorage.getItem(key);
        
        try {
          const data = JSON.parse(dataStr);
          const dataDate = new Date(data.timestamp);
          
          if (dataDate < thirtyDaysAgo) {
            localStorage.removeItem(key);
            cleanedCount++;
          }
        } catch (e) {
          // Données corrompues, supprimer
          localStorage.removeItem(key);
          cleanedCount++;
        }
      }
    }

    if (cleanedCount > 0) {
      logger.info(`🧹 [PERSISTENCE] ${cleanedCount} anciennes justifications nettoyées`);
    }
    
    return cleanedCount;
  } catch (error) {
    logger.error('❌ [PERSISTENCE] Erreur nettoyage:', error);
    return 0;
  }
}

/**
 * Intercepter les sauvegardes de justifications
 */
function interceptJustificationSaves() {
  // Écouter les événements personnalisés de sauvegarde
  window.addEventListener('downtimeJustificationSaved', function(e) {
    const { date, team, hour, justifications } = e.detail;
    
    if (date && team !== undefined && hour !== undefined && justifications) {
      saveJustificationsToLocalStorage(date, team, hour, justifications);
    }
  });

  logger.info('✅ [PERSISTENCE] Interception des sauvegardes configurée');
}

/**
 * Restaurer les justifications après actualisation
 */
function restoreJustificationsOnLoad() {
  // Attendre que la page soit chargée
  const restore = () => {
    // Récupérer la date et équipe actuelles
    const dateInput = document.querySelector('input[type="date"]');
    const teamSelect = document.querySelector('select[id*="team"], input[name="team"]');
    
    if (!dateInput || !teamSelect) {
      logger.warn('⚠️ [PERSISTENCE] Champs date/équipe non trouvés');
      return;
    }

    const currentDate = dateInput.value;
    const currentTeam = teamSelect.value;
    
    if (!currentDate || !currentTeam) {
      logger.debug('ℹ️ [PERSISTENCE] Date ou équipe non définie');
      return;
    }

    // Charger les justifications pour chaque heure (0-23)
    let restoredCount = 0;
    for (let hour = 0; hour < 24; hour++) {
      const justifications = loadJustificationsFromLocalStorage(currentDate, currentTeam, hour);
      
      if (justifications && justifications.length > 0) {
        // Émettre un événement pour que le module de justification puisse les afficher
        window.dispatchEvent(new CustomEvent('restoreJustifications', {
          detail: { date: currentDate, team: currentTeam, hour, justifications }
        }));
        restoredCount++;
      }
    }
    
    if (restoredCount > 0) {
      logger.info(`✅ [PERSISTENCE] ${restoredCount} justifications restaurées`);
    }
  };
  
  // Attendre que le DOM soit prêt
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', restore);
  } else {
    // DOM déjà prêt, attendre un peu que les inputs soient rendus
    setTimeout(restore, 1000);
  }

  logger.info('✅ [PERSISTENCE] Restauration des justifications configurée');
}

/**
 * Initialiser le module
 */
export function initDoubleZeroPersistence() {
  logger.info('🚀 [DoubleZeroPersistence] Initialisation...');
  
  // Note: La logique "00" est déjà dans empty-fields-patch.js
  // et window.safeParseValue() dans app.js
  // Ce module se concentre UNIQUEMENT sur la persistance
  
  interceptJustificationSaves();
  restoreJustificationsOnLoad();
  cleanOldJustifications();
  
  // Exposer l'API publique
  window.DowntimePersistence = {
    save: saveJustificationsToLocalStorage,
    load: loadJustificationsFromLocalStorage,
    clean: cleanOldJustifications
  };
  
  logger.info('✅ [DoubleZeroPersistence] Initialisé avec succès');
  logger.info('   - Persistance localStorage active');
  logger.info('   - Nettoyage automatique configuré');
  logger.info('   - window.DowntimePersistence disponible');
  
  return {
    save: saveJustificationsToLocalStorage,
    load: loadJustificationsFromLocalStorage,
    clean: cleanOldJustifications
  };
}

/**
 * API publique
 */
export const doubleZeroPersistenceAPI = {
  init: initDoubleZeroPersistence,
  save: saveJustificationsToLocalStorage,
  load: loadJustificationsFromLocalStorage,
  clean: cleanOldJustifications,
  version: '1.0.0'
};

logger.info('📦 Module Double Zero Persistence chargé');
