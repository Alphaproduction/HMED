// ====================================================================
// CORRECTIFS KPI ET AFFICHEURS - CONNEXION EN TEMPS RÉEL
// Créé le 2025-10-08 pour corriger les problèmes de synchronisation
// 🚀 v2.3.5: Wrapped in DOMContentLoaded pour éviter erreurs de timing
// ====================================================================

logger.debug('🔧 Chargement des correctifs KPI (v2.3.5)...');

// 🚀 v2.3.5: Attendre que le DOM et app.js soient chargés
document.addEventListener('DOMContentLoaded', function() {
  logger.debug('📄 [kpi-fixes] DOM ready, initialisation...');

// OVERRIDE: Extension de la classe ProductionDashboard
if (typeof ProductionDashboard !== 'undefined') {
  
  // 🔥 CORRECTIF PRINCIPAL: Mise à jour complète des afficheurs
  // ⚠️ DÉSACTIVÉ - Utilisation des méthodes natives de app.js
  ProductionDashboard.prototype.updateAllDisplays = function() {
    logger.info('🔄 [kpi-fixes] updateAllDisplays appelé - REDIRECTION vers méthodes natives');
    console.log('🔄 [kpi-fixes] updateAllDisplays() DÉBUT');
    
    try {
      // 🎯 UTILISER LES MÉTHODES NATIVES qui utilisent this.theoreticalHourlyTarget
      const tableData = this.getTableData(); // Méthode native
      
      console.log(`📊 [kpi-fixes] getTableData() retourné ${tableData.length} lignes`);
      const totalProduced = tableData.reduce((sum, row) => sum + (parseInt(row.quantity_produced) || 0), 0);
      console.log(`📊 [kpi-fixes] Total produit dans tableData: ${totalProduced}`);
      
      logger.debug('📊 [kpi-fixes] Objectif horaire actuel:', this.theoreticalHourlyTarget);
      logger.debug('📊 [kpi-fixes] Données tableau:', tableData.length, 'lignes');
      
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
        logger.info('✅ [kpi-fixes] Statistiques du tableau mises à jour');
      }
      
      logger.info('✅ [kpi-fixes] Tous les afficheurs mis à jour via méthodes natives');
      
    } catch (error) {
      logger.error('❌ [kpi-fixes] Erreur mise à jour afficheurs:', error);
    }
  };
  
  // 🔥 NOUVELLE FONCTION: Lire données directement du DOM
  // ⚠️ DÉSACTIVÉ - Utiliser getTableData() natif qui utilise this.theoreticalHourlyTarget
  ProductionDashboard.prototype.getTableDataFromDOM_DISABLED = function() {
    const tableBody = document.getElementById('productionTableBody');
    if (!tableBody) {
      logger.warn('⚠️ Tableau non trouvé');
      return [];
    }
    
    const rows = tableBody.querySelectorAll('tr');
    const data = [];
    
    rows.forEach(row => {
      const hour = row.dataset.hour;
      const team = parseInt(row.dataset.team) || 1;
      
      if (!hour) return;
      
      // Lire les valeurs des inputs
      const prodInput = row.querySelector('[data-field="quantity_produced"]');
      const confInput = row.querySelector('[data-field="quantity_compliant"]');
      const commentInput = row.querySelector('[data-field="operator_comment"]');
      
      const produced = parseInt(prodInput?.value || 0);
      const compliant = parseInt(confInput?.value || 0);
      const comment = commentInput?.value || '';
      
      // Calculer les rebuts et le temps d'arrêt
      const rejects = Math.max(0, produced - compliant);
      const isBreak = this.isBreakTime(hour);
      // ✅ FIX: Utiliser l'objectif horaire dynamique au lieu de 40 codé en dur
      const theoreticalRate = this.theoreticalHourlyTarget / 60; // produits par minute DYNAMIQUE
      const productionMinutes = isBreak ? 30 : 60;
      const expectedProduction = productionMinutes * theoreticalRate;
      
      // ✅ FIX CRITIQUE: Ne calculer les arrêts QUE si production > 0
      // Les lignes vides (produced = 0) ne sont PAS des arrêts
      const downtime = produced > 0 
        ? Math.max(0, (expectedProduction - produced) / theoreticalRate)
        : 0;
      
      data.push({
        hour: hour,
        team_number: team,
        quantity_produced: produced,
        quantity_compliant: compliant,
        quantity_rejected: rejects,
        downtime_minutes: downtime,
        operator_comment: comment,
        is_break: isBreak,
        theoretical_target: expectedProduction
      });
    });
    
    return data;
  };
  
  // 🔥 NOUVELLE FONCTION: Calculer totaux depuis les données
  // ⚠️ DÉSACTIVÉ - Les calculs natifs utilisent this.theoreticalHourlyTarget
  ProductionDashboard.prototype.calculateTotalsFromData_DISABLED = function(data) {
    const totals = {
      totalProduced: 0,
      totalCompliant: 0,
      totalRejected: 0,
      totalDowntime: 0,
      conformityRate: 0,
      efficiency: 0,
      theoreticalTotal: 0
    };
    
    data.forEach(row => {
      totals.totalProduced += row.quantity_produced;
      totals.totalCompliant += row.quantity_compliant;
      totals.totalRejected += row.quantity_rejected;
      totals.totalDowntime += row.downtime_minutes;
      
      // ✅ FIX CRITIQUE: Compter théorique SEULEMENT pour lignes actives (production > 0)
      if (row.quantity_produced > 0) {
        totals.theoreticalTotal += row.theoretical_target;
      }
    });
    
    // Calculer les pourcentages
    if (totals.totalProduced > 0) {
      totals.conformityRate = (totals.totalCompliant / totals.totalProduced) * 100;
    }
    
    if (totals.theoreticalTotal > 0) {
      totals.efficiency = (totals.totalProduced / totals.theoreticalTotal) * 100;
    }
    
    return totals;
  };
  
  // 🔥 CORRECTIF: Mise à jour des afficheurs principaux (cartes bleues)
  // ⚠️ DÉSACTIVÉ - Utiliser updateMainDashboardCards natif
  ProductionDashboard.prototype.updateMainDisplays_DISABLED = function(totals) {
    // Afficheurs principaux avec animation
    this.updateElementWithAnimation('totalProduction', totals.totalProduced.toLocaleString());
    this.updateElementWithAnimation('conformityRate', totals.conformityRate.toFixed(1) + '%');
    this.updateElementWithAnimation('totalDowntime', Math.round(totals.totalDowntime) + ' min');
    this.updateElementWithAnimation('efficiency', totals.efficiency.toFixed(1) + '%');
    
    logger.info('✅ Afficheurs principaux mis à jour');
  };
  
  // 🔥 CORRECTIF: Mise à jour des stats du tableau (4 cases en bas)
  // ⚠️ DÉSACTIVÉ - Les stats du tableau sont gérées nativement
  ProductionDashboard.prototype.updateTableStats_DISABLED = function(totals) {
    // Statistiques du tableau (les 4 cases en bas du tableau)
    this.updateElementWithAnimation('tableStatProducts', totals.totalProduced.toLocaleString());
    this.updateElementWithAnimation('tableStatConformes', totals.totalCompliant.toLocaleString());
    this.updateElementWithAnimation('tableStatRebuts', totals.totalRejected.toLocaleString());
    this.updateElementWithAnimation('tableStatDowntime', Math.round(totals.totalDowntime));
    
    logger.info('✅ Statistiques du tableau mises à jour');
  };
  
  // 🔥 CORRECTIF: Mise à jour des afficheurs TRS/TRG
  // ⚠️ DÉSACTIVÉ - Cette fonction est remplacée par updateTRSGauges natif
  // qui utilise correctement this.theoreticalHourlyTarget
  ProductionDashboard.prototype.updateTRSDisplays_DISABLED = function(totals, data) {
    logger.warn('⚠️ [kpi-fixes] updateTRSDisplays_DISABLED appelé - ignorer');
  };
  
  // 🔥 FONCTION OPTIMISÉE: Mise à jour SEULEMENT si changement réel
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
    
    logger.info(`🔄 ${elementId}: "${currentValue}" → "${newValue}"`);
    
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
  
  // 🔥 CORRECTIF: Override de la fonction updateKPIs pour utiliser les nouvelles fonctions
  const originalUpdateKPIs = ProductionDashboard.prototype.updateKPIs;
  ProductionDashboard.prototype.updateKPIs = function(data) {
    // Appeler l'ancienne fonction d'abord (compatibilité)
    if (originalUpdateKPIs && typeof originalUpdateKPIs === 'function') {
      originalUpdateKPIs.call(this, data);
    }
    
    // Puis appliquer nos correctifs
    this.updateAllDisplays();
  };
  
  // 🔥 CORRECTIF: Override pour garantir la mise à jour en temps réel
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
  
  // 🔥 CORRECTIF: Démarrer mise à jour automatique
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
  
  // 🔥 CORRECTIF CRITIQUE: Persistence des temps d'arrêt 
  ProductionDashboard.prototype.fixDowntimePersistence = function() {
    logger.debug('🔧 Application du correctif de persistence des temps d\'arrêt...');
    
    // Sauvegarder les temps d'arrêt dans localStorage
    const saveDowntimesToLocal = () => {
      const tableData = this.getTableDataFromDOM();
      const downtimes = {};
      
      tableData.forEach(row => {
        if (row.downtime_minutes > 0) {
          const key = `${row.hour}_${row.team_number}_${this.currentDate}`;
          downtimes[key] = {
            downtime: row.downtime_minutes,
            produced: row.quantity_produced,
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
    
    // 🚫 DÉSACTIVÉ: Sauvegarder automatiquement pour éviter fluctuations
    logger.info('🚫 TIMER DÉSACTIVÉ: saveDowntimesToLocal périodique');
    // setInterval(saveDowntimesToLocal, 10000);
    
    // Sauvegarder avant fermeture
    window.addEventListener('beforeunload', saveDowntimesToLocal);
  };
  
  logger.info('✅ Extensions ProductionDashboard chargées');
  
} else {
  logger.warn('⚠️ ProductionDashboard non trouvé, correctifs en attente...');
}

// 🔥 AUTO-ACTIVATION: Lancer les correctifs dès que le dashboard est prêt
const activateKPIFixes = () => {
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
};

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

// 🔥 FONCTIONS GLOBALES: Gestion manuelle des mises à jour
window.forceUpdateDisplays = function() {
  if (window.dashboard && typeof window.dashboard.updateAllDisplays === 'function') {
    window.dashboard.updateAllDisplays();
    logger.info('🔄 Mise à jour forcée des afficheurs');
  } else {
    logger.error('❌ Dashboard non disponible');
  }
};

// 🔧 NOUVELLE: Réactiver les mises à jour automatiques (en cas de besoin)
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

// 🚫 NOUVELLE: Désactiver TOUS les timers automatiques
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

// 🔍 NOUVELLE: Afficher l'état actuel des timers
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

// 🕰️ NOUVELLE: Désactiver même l'horloge si nécessaire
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

logger.info('🔧 Correctifs KPI chargés - INDICATEURS STABLES');
logger.debug('📝 Commandes console disponibles (F12):');
logger.debug('  - forceUpdateDisplays()  : Mise à jour manuelle');
logger.debug('  - disableAutoUpdates()   : Arrêter timers automatiques');
logger.debug('  - disableAllUpdates()    : Arrêter TOUS les timers (même horloge)');
logger.debug('  - enableAutoUpdates(5)   : Réactiver auto (5s)');
logger.debug('  - showTimersStatus()     : Voir état des timers');
// 🚀 v2.3.5: Fin du DOMContentLoaded wrapper
}); // Fin document.addEventListener('DOMContentLoaded')
