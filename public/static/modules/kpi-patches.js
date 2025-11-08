// ====================================================================
// 📦 MODULE ES6: KPI Patches
// Migration depuis kpi-fixes.js vers architecture modulaire
// ====================================================================
// FONCTIONNALITÉS:
// - Extension de ProductionDashboard.prototype
// - Correctifs pour mise à jour temps réel des KPIs
// - Gestion optimisée des afficheurs (cartes, stats, TRS)
// - Désactivation des timers automatiques pour éviter fluctuations
// - Fonctions console pour debug (forceUpdateDisplays, etc.)
// ====================================================================

import { logger } from '../logger.js';

/**
 * Applique les patches aux méthodes de ProductionDashboard
 */
export function applyKPIPatches() {
  if (typeof ProductionDashboard === 'undefined') {
    logger.warn('⚠️ ProductionDashboard non trouvé, patches en attente...');
    return false;
  }

  logger.info('🔧 Application des patches KPI sur ProductionDashboard...');

  // ====================================================================
  // PATCH 1: updateAllDisplays - Mise à jour complète des afficheurs
  // ====================================================================
  ProductionDashboard.prototype.updateAllDisplays = function() {
    logger.info('🔄 [kpi-patches] updateAllDisplays appelé - REDIRECTION vers méthodes natives');
    
    // 🔧 v4.0.86: DÉLAI pour laisser le DOM se mettre à jour AVANT de lire
    // PROBLÈME: getTableData() lisait le DOM trop tôt → Total produit: 0
    // SOLUTION: Attendre que le navigateur finisse de rendre le DOM
    requestAnimationFrame(() => {
      try {
        // 🎯 UTILISER LES MÉTHODES NATIVES qui utilisent this.theoreticalHourlyTarget
        const tableData = this.getTableData(); // Méthode native
        
        logger.debug(`📊 [kpi-patches] getTableData() retourné ${tableData.length} lignes`);
        logger.debug('📊 [kpi-patches] Objectif horaire actuel:', this.theoreticalHourlyTarget);
        
        // Calculer total pour debug
        const totalProduced = tableData.reduce((sum, row) => sum + (row.quantityProduced || 0), 0);
        logger.info(`📊 [kpi-patches] Total produit calculé: ${totalProduced}`);
        
        if (totalProduced === 0 && tableData.length > 0) {
          logger.warn('⚠️ [kpi-patches] ATTENTION: Total produit = 0 mais ${tableData.length} lignes présentes');
          logger.warn('⚠️ [kpi-patches] Probable lecture DOM trop tôt, réessayer dans 100ms...');
          
          // Réessayer après un délai supplémentaire
          setTimeout(() => {
            logger.info('🔄 [kpi-patches] Réessai updateAllDisplays après délai...');
            this.updateAllDisplays();
          }, 100);
          return;
        }
        
        // Appeler les méthodes natives qui utilisent this.theoreticalHourlyTarget
        this.updateKPIsFromTableData(tableData);
        this.updateMainDashboardCards(tableData);
        this.updateTRSGauges(tableData);
        
        // 🆕 CRITIQUE: Mettre à jour les statistiques du tableau (les 4 cases en bas)
        if (typeof updateMainTableStats === 'function') {
          // Convertir tableData au format attendu par updateMainTableStats
          const dataForStats = tableData.map(row => ({
            quantity_produced: row.quantityProduced,
            quantity_compliant: row.quantityCompliant,
            downtime_minutes: row.downtime
          }));
          updateMainTableStats(dataForStats);
          logger.info('✅ [kpi-patches] Statistiques du tableau mises à jour');
        }
        
        logger.info('✅ [kpi-patches] Tous les afficheurs mis à jour via méthodes natives');
        
      } catch (error) {
        logger.error('❌ [kpi-patches] Erreur mise à jour afficheurs:', error);
      }
    });
  };

  // ====================================================================
  // 🆕 v4.0.139: FONCTION SYNCHRONE pour calcul TRS (SANS requestAnimationFrame)
  // ====================================================================
  ProductionDashboard.prototype.updateAllDisplaysSync = function() {
    logger.info('🔄 [v4.0.139] updateAllDisplaysSync appelé - CALCUL SYNCHRONE (UN SEUL calcul TRS)');
    
    try {
      // 🎯 LECTURE SYNCHRONE DES DONNÉES DOM
      const tableData = this.getTableData();
      
      logger.debug(`📊 [v4.0.139] getTableData() retourné ${tableData.length} lignes`);
      
      // Calculer total pour validation
      const totalProduced = tableData.reduce((sum, row) => sum + (row.quantityProduced || 0), 0);
      logger.info(`📊 [v4.0.139] Total produit calculé: ${totalProduced}`);
      
      if (totalProduced === 0 && tableData.length > 0) {
        logger.warn('⚠️ [v4.0.139] ATTENTION: Total produit = 0 avec lignes présentes');
        return; // Ne pas calculer si pas de données
      }
      
      // 🎯 APPELER TOUTES LES MISES À JOUR DE MANIÈRE SYNCHRONE
      logger.info('📊 [v4.0.139] Calcul TRS avec justifications chargées...');
      this.updateKPIsFromTableData(tableData);
      logger.info('✅ [v4.0.139] updateKPIsFromTableData() terminé');
      
      this.updateMainDashboardCards(tableData);
      logger.info('✅ [v4.0.139] updateMainDashboardCards() terminé');
      
      this.updateTRSGauges(tableData);
      logger.info('✅ [v4.0.139] updateTRSGauges() terminé');
      
      // 🆕 Mettre à jour les statistiques du tableau avec VALIDATION
      if (typeof updateMainTableStats === 'function') {
        const dataForStats = tableData.map(row => ({
          quantity_produced: row.quantityProduced,
          quantity_compliant: row.quantityCompliant,
          downtime_minutes: row.downtime
        }));
        updateMainTableStats(dataForStats);
        logger.info('✅ [v4.0.139] Statistiques du tableau mises à jour');
      }
      
      logger.info('✅ [v4.0.139] UN SEUL calcul TRS effectué de manière synchrone');
      
    } catch (error) {
      logger.error('❌ [v4.0.139] Erreur mise à jour synchrone:', error);
    }
  };

  // ====================================================================
  // PATCH 2: updateElementWithAnimation - Mise à jour optimisée
  // ====================================================================
  ProductionDashboard.prototype.updateElementWithAnimation = function(elementId, value) {
    const element = document.getElementById(elementId);
    if (!element) {
      logger.warn(`⚠️ Élément ${elementId} non trouvé`);
      return;
    }
    
    const currentValue = element.textContent.trim();
    const newValue = value.toString().trim();
    
    // 🚫 NE RIEN FAIRE si la valeur est identique
    if (currentValue === newValue) {
      return; // Pas de changement, pas de mise à jour
    }
    
    logger.debug(`🔄 ${elementId}: "${currentValue}" → "${newValue}"`);
    
    // Animation de changement SEULEMENT si valeur différente
    element.style.transform = 'scale(1.05)';
    element.style.transition = 'transform 0.2s ease';
    element.style.color = '#10b981'; // Vert temporaire
    
    setTimeout(() => {
      element.textContent = newValue;
      element.style.transform = 'scale(1)';
      element.style.color = ''; // Retour couleur normale
    }, 100);
  };

  // ====================================================================
  // PATCH 3: updateKPIs - Override pour utiliser les nouvelles fonctions
  // ====================================================================
  const originalUpdateKPIs = ProductionDashboard.prototype.updateKPIs;
  ProductionDashboard.prototype.updateKPIs = function(data) {
    // Appeler l'ancienne fonction d'abord (compatibilité)
    if (originalUpdateKPIs && typeof originalUpdateKPIs === 'function') {
      originalUpdateKPIs.call(this, data);
    }
    
    // Puis appliquer nos correctifs
    this.updateAllDisplays();
  };

  // ====================================================================
  // PATCH 4: addRowEventListeners - Mise à jour temps réel optimisée
  // ====================================================================
  const originalAddRowEventListeners = ProductionDashboard.prototype.addRowEventListeners;
  ProductionDashboard.prototype.addRowEventListeners = function(row) {
    // Appeler la fonction originale
    if (originalAddRowEventListeners && typeof originalAddRowEventListeners === 'function') {
      originalAddRowEventListeners.call(this, row);
    }
    
    // Ajouter nos écouteurs pour mise à jour temps réel
    const inputs = row.querySelectorAll('input[data-field]');
    inputs.forEach(input => {
      // Écouteur pour mise à jour immédiate optimisée
      input.addEventListener('input', () => {
        // Temporisation plus longue pour éviter fluctuations
        clearTimeout(this.displayUpdateTimeout);
        this.displayUpdateTimeout = setTimeout(() => {
          this.updateAllDisplays();
        }, 1500); // 1.5 seconde au lieu de 0.5
      });
      
      // Écouteur pour mise à jour à la perte de focus (instantanée)
      input.addEventListener('blur', () => {
        clearTimeout(this.displayUpdateTimeout);
        setTimeout(() => {
          this.updateAllDisplays();
        }, 200); // Petite temporisation pour éviter conflit
      });
    });
  };

  // ====================================================================
  // PATCH 5: startRealTimeDisplayUpdates - Désactiver timers auto
  // ====================================================================
  ProductionDashboard.prototype.startRealTimeDisplayUpdates = function() {
    logger.info('⚡ Démarrage mise à jour OPTIMISÉE des afficheurs...');
    
    // Mise à jour immédiate
    this.updateAllDisplays();
    
    // 🚫 DÉSACTIVÉ: Mise à jour automatique constante
    if (this.displayUpdateInterval) {
      clearInterval(this.displayUpdateInterval);
      this.displayUpdateInterval = null;
    }
    
    // ✨ NOUVEAU: Mise à jour manuelle uniquement
    logger.info('✅ Mode mise à jour MANUELLE activé (plus de fluctuations)');
    logger.debug('📝 Les indicateurs se mettront à jour lors des saisies uniquement');
  };

  // ====================================================================
  // PATCH 6: fixDowntimePersistence - Persistence localStorage
  // ====================================================================
  ProductionDashboard.prototype.fixDowntimePersistence = function() {
    logger.debug('🔧 Application du correctif de persistence des temps d\'arrêt...');
    
    // Sauvegarder les temps d'arrêt dans localStorage
    const saveDowntimesToLocal = () => {
      const tableData = this.getTableData();
      const downtimes = {};
      
      tableData.forEach(row => {
        if (row.downtime > 0) {
          const key = `${row.hour}_${row.team_number}_${this.currentDate}`;
          downtimes[key] = {
            downtime: row.downtime,
            produced: row.quantityProduced,
            timestamp: Date.now()
          };
        }
      });
      
      localStorage.setItem('persistent_downtimes', JSON.stringify(downtimes));
      logger.info('💾 Temps d\'arrêt sauvegardés:', Object.keys(downtimes).length);
    };
    
    // Restaurer les temps d'arrêt depuis localStorage
    const restoreDowntimesFromLocal = () => {
      try {
        const saved = localStorage.getItem('persistent_downtimes');
        if (!saved) return;
        
        const downtimes = JSON.parse(saved);
        let restored = 0;
        
        Object.entries(downtimes).forEach(([key, data]) => {
          const [hour, team, date] = key.split('_');
          
          // Ne restaurer que pour la date courante
          if (date === this.currentDate) {
            const row = document.querySelector(`tr[data-hour="${hour}"][data-team="${team}"]`);
            if (row) {
              const prodInput = row.querySelector('[data-field="quantity_produced"]');
              if (prodInput && !prodInput.value) {
                prodInput.value = data.produced || 0;
                restored++;
              }
            }
          }
        });
        
        if (restored > 0) {
          logger.info(`✅ ${restored} valeurs restaurées depuis localStorage`);
          this.updateAllDisplays();
        }
      } catch (error) {
        logger.error('⚠️ Erreur restauration localStorage:', error);
      }
    };
    
    // Restaurer au chargement
    setTimeout(() => {
      restoreDowntimesFromLocal();
    }, 1000);
    
    // Sauvegarder avant fermeture
    window.addEventListener('beforeunload', saveDowntimesToLocal);
  };

  logger.info('✅ Patches KPI appliqués sur ProductionDashboard');
  return true;
}

/**
 * Active les correctifs KPI dès que dashboard est prêt
 */
export function activateKPIFixes() {
  if (window.dashboard && typeof window.dashboard.updateAllDisplays === 'function') {
    logger.info('🚀 Activation des correctifs KPI...');
    
    // Démarrer les mises à jour temps réel
    window.dashboard.startRealTimeDisplayUpdates();
    
    // Activer la persistence des temps d'arrêt
    window.dashboard.fixDowntimePersistence();
    
    // Mise à jour immédiate
    setTimeout(() => {
      window.dashboard.updateAllDisplays();
    }, 500);
    
    logger.info('✅ Correctifs KPI activés avec succès');
    return true;
  }
  return false;
}

/**
 * Initialise les patches et active les correctifs
 */
export function initKPIPatches() {
  logger.info('🚀 Initialisation KPI Patches...');
  
  // Appliquer les patches
  const patchesApplied = applyKPIPatches();
  
  if (!patchesApplied) {
    // Si ProductionDashboard n'existe pas encore, attendre
    let attempts = 0;
    const waitForDashboard = setInterval(() => {
      attempts++;
      if (applyKPIPatches() || attempts > 20) {
        clearInterval(waitForDashboard);
        if (attempts > 20) {
          logger.error('❌ Impossible d\'appliquer les patches KPI après 20 tentatives');
          return;
        }
        // Activer les correctifs après avoir appliqué les patches
        tryActivateKPIFixes();
      }
    }, 500);
  } else {
    // Activer les correctifs
    tryActivateKPIFixes();
  }
}

/**
 * Tente d'activer les correctifs avec retry
 */
function tryActivateKPIFixes() {
  // Essayer d'activer immédiatement
  if (!activateKPIFixes()) {
    // Sinon, attendre que le dashboard soit prêt
    let attempts = 0;
    const waitForDashboard = setInterval(() => {
      attempts++;
      if (activateKPIFixes() || attempts > 20) {
        clearInterval(waitForDashboard);
        if (attempts > 20) {
          logger.error('❌ Impossible d\'activer les correctifs KPI après 20 tentatives');
        }
      }
    }, 500);
  }
}

// ====================================================================
// FONCTIONS GLOBALES POUR CONSOLE (DEBUG)
// ====================================================================

/**
 * Force la mise à jour de tous les afficheurs
 */
window.forceUpdateDisplays = function() {
  if (window.dashboard && typeof window.dashboard.updateAllDisplays === 'function') {
    window.dashboard.updateAllDisplays();
    logger.info('🔄 Mise à jour forcée des afficheurs');
  } else {
    logger.error('❌ Dashboard non disponible');
  }
};

/**
 * Réactive les mises à jour automatiques
 */
window.enableAutoUpdates = function(intervalSeconds = 5) {
  if (window.dashboard) {
    // Nettoyer ancien intervalle
    if (window.dashboard.displayUpdateInterval) {
      clearInterval(window.dashboard.displayUpdateInterval);
    }
    
    // Créer nouvel intervalle
    window.dashboard.displayUpdateInterval = setInterval(() => {
      window.dashboard.updateAllDisplays();
    }, intervalSeconds * 1000);
    
    logger.info(`✨ Mises à jour automatiques réactivées (${intervalSeconds}s)`);
  } else {
    logger.error('❌ Dashboard non disponible');
  }
};

/**
 * Désactive TOUS les timers automatiques
 */
window.disableAutoUpdates = function() {
  if (window.dashboard) {
    // Désactiver tous les intervalles possibles
    const intervals = [
      'displayUpdateInterval',
      'kpiUpdateInterval', 
      'fullUpdateInterval',
      'realtimeChartTimeout',
      'chartUpdateTimeout',
      'globalStatusTimeout'
    ];
    
    let stopped = 0;
    intervals.forEach(intervalName => {
      if (window.dashboard[intervalName]) {
        clearInterval(window.dashboard[intervalName]);
        clearTimeout(window.dashboard[intervalName]);
        window.dashboard[intervalName] = null;
        stopped++;
      }
    });
    
    logger.info(`✅ ${stopped} timers automatiques arrêtés`);
    logger.info('🚫 Toutes les mises à jour automatiques désactivées');
  } else {
    logger.error('❌ Dashboard non disponible');
  }
};

/**
 * Affiche l'état actuel des timers
 */
window.showTimersStatus = function() {
  if (window.dashboard) {
    logger.debug('🔍 ÉTAT DES TIMERS:');
    const intervals = {
      'displayUpdateInterval': 'KPI Updates',
      'kpiUpdateInterval': 'Main KPI Updates', 
      'fullUpdateInterval': 'Full Dashboard Updates',
      'clockUpdateInterval': 'Clock Updates',
      'realtimeChartTimeout': 'Chart Updates',
      'chartUpdateTimeout': 'Chart Timeout',
      'globalStatusTimeout': 'Status Updates'
    };
    
    Object.entries(intervals).forEach(([key, desc]) => {
      const status = window.dashboard[key] ? '✅ ACTIF' : '❌ INACTIF';
      logger.debug(`  ${desc}: ${status}`);
    });
  } else {
    logger.error('❌ Dashboard non disponible');
  }
};

/**
 * Désactive même l'horloge si nécessaire
 */
window.disableAllUpdates = function() {
  window.disableAutoUpdates(); // Désactiver tous les timers
  
  // Désactiver aussi l'horloge
  if (window.dashboard && window.dashboard.clockUpdateInterval) {
    clearInterval(window.dashboard.clockUpdateInterval);
    window.dashboard.clockUpdateInterval = null;
    logger.info('🕰️ Horloge aussi désactivée');
  }
  
  logger.info('🚫 TOUS les timers désactivés (interface 100% statique)');
};

logger.info('📦 Module KPI Patches chargé');
logger.debug('📝 Commandes console disponibles (F12):');
logger.debug('  - forceUpdateDisplays()  : Mise à jour manuelle');
logger.debug('  - disableAutoUpdates()   : Arrêter timers automatiques');
logger.debug('  - disableAllUpdates()    : Arrêter TOUS les timers (même horloge)');
logger.debug('  - enableAutoUpdates(5)   : Réactiver auto (5s)');
logger.debug('  - showTimersStatus()     : Voir état des timers');
