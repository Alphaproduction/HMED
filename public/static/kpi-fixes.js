// ====================================================================
// CORRECTIFS KPI ET AFFICHEURS - CONNEXION EN TEMPS RÉEL
// Créé le 2025-10-08 pour corriger les problèmes de synchronisation
// ====================================================================

console.log('🔧 Chargement des correctifs KPI...');

// OVERRIDE: Extension de la classe ProductionDashboard
if (typeof ProductionDashboard !== 'undefined') {
  
  // 🔥 CORRECTIF PRINCIPAL: Mise à jour complète des afficheurs
  ProductionDashboard.prototype.updateAllDisplays = function() {
    console.log('🔄 Mise à jour complète de tous les afficheurs...');
    
    try {
      // 1. Lire les données depuis le tableau actif
      const tableData = this.getTableDataFromDOM();
      
      // 2. Calculer les totaux
      const totals = this.calculateTotalsFromData(tableData);
      
      // 3. Mettre à jour TOUS les afficheurs
      this.updateMainDisplays(totals);
      this.updateTableStats(totals);
      this.updateTRSDisplays(totals, tableData);
      
      console.log('✅ Tous les afficheurs mis à jour:', totals);
      
    } catch (error) {
      console.error('❌ Erreur mise à jour afficheurs:', error);
    }
  };
  
  // 🔥 NOUVELLE FONCTION: Lire données directement du DOM
  ProductionDashboard.prototype.getTableDataFromDOM = function() {
    const tableBody = document.getElementById('productionTableBody');
    if (!tableBody) {
      console.warn('⚠️ Tableau non trouvé');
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
      const theoreticalRate = 40; // produits par minute
      const productionMinutes = isBreak ? 30 : 60;
      const expectedProduction = productionMinutes * theoreticalRate;
      const downtime = Math.max(0, (expectedProduction - produced) / theoreticalRate);
      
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
  ProductionDashboard.prototype.calculateTotalsFromData = function(data) {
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
      totals.theoreticalTotal += row.theoretical_target;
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
  ProductionDashboard.prototype.updateMainDisplays = function(totals) {
    // Afficheurs principaux avec animation
    this.updateElementWithAnimation('totalProduction', totals.totalProduced.toLocaleString());
    this.updateElementWithAnimation('conformityRate', totals.conformityRate.toFixed(1) + '%');
    this.updateElementWithAnimation('totalDowntime', Math.round(totals.totalDowntime) + ' min');
    this.updateElementWithAnimation('efficiency', totals.efficiency.toFixed(1) + '%');
    
    console.log('✅ Afficheurs principaux mis à jour');
  };
  
  // 🔥 CORRECTIF: Mise à jour des stats du tableau (4 cases en bas)
  ProductionDashboard.prototype.updateTableStats = function(totals) {
    // Statistiques du tableau (les 4 cases en bas du tableau)
    this.updateElementWithAnimation('tableStatProducts', totals.totalProduced.toLocaleString());
    this.updateElementWithAnimation('tableStatConformes', totals.totalCompliant.toLocaleString());
    this.updateElementWithAnimation('tableStatRebuts', totals.totalRejected.toLocaleString());
    this.updateElementWithAnimation('tableStatDowntime', Math.round(totals.totalDowntime));
    
    console.log('✅ Statistiques du tableau mises à jour');
  };
  
  // 🔥 CORRECTIF: Mise à jour des afficheurs TRS/TRG
  ProductionDashboard.prototype.updateTRSDisplays = function(totals, data) {
    const workingHours = data.length;
    
    // Calculer les métriques TRS
    const availability = workingHours > 0 ? ((workingHours * 60 - totals.totalDowntime) / (workingHours * 60) * 100) : 0;
    const performance = totals.efficiency;
    const quality = totals.conformityRate;
    
    const trs = Math.max(0, Math.min(100, (availability * performance * quality) / 10000));
    const trg = trs; // Simplification
    
    // Mettre à jour les valeurs
    this.updateElementWithAnimation('trsValue', trs.toFixed(1) + '%');
    this.updateElementWithAnimation('trgValue', trg.toFixed(1) + '%');
    this.updateElementWithAnimation('availabilityValue', availability.toFixed(1) + '%');
    this.updateElementWithAnimation('performanceValue', performance.toFixed(1) + '%');
    this.updateElementWithAnimation('qualityValue', quality.toFixed(1) + '%');
    
    // Animer les jauges
    if (typeof this.animateGauge === 'function') {
      this.animateGauge('trs', trs);
      this.animateGauge('trg', trg);
    }
    
    console.log('✅ TRS/TRG mis à jour:', { trs: trs.toFixed(1), trg: trg.toFixed(1) });
  };
  
  // 🔥 NOUVELLE FONCTION: Mise à jour avec animation
  ProductionDashboard.prototype.updateElementWithAnimation = function(elementId, value) {
    const element = document.getElementById(elementId);
    if (element && element.textContent !== value.toString()) {
      // Animation de pulsation
      element.style.transform = 'scale(1.05)';
      element.style.transition = 'transform 0.2s ease';
      element.style.color = '#10b981'; // Vert temporaire
      
      setTimeout(() => {
        element.textContent = value;
        element.style.transform = 'scale(1)';
        element.style.color = ''; // Retour couleur normale
      }, 100);
    }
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
      // Écouteur pour mise à jour immédiate
      input.addEventListener('input', () => {
        // Petite temporisation pour éviter trop d'appels
        clearTimeout(this.displayUpdateTimeout);
        this.displayUpdateTimeout = setTimeout(() => {
          this.updateAllDisplays();
        }, 500);
      });
      
      // Écouteur pour mise à jour à la perte de focus
      input.addEventListener('blur', () => {
        this.updateAllDisplays();
      });
    });
  };
  
  // 🔥 CORRECTIF: Démarrer mise à jour automatique
  ProductionDashboard.prototype.startRealTimeDisplayUpdates = function() {
    console.log('🚀 Démarrage mise à jour temps réel des afficheurs...');
    
    // Mise à jour immédiate
    this.updateAllDisplays();
    
    // Mise à jour périodique toutes les 3 secondes
    if (this.displayUpdateInterval) {
      clearInterval(this.displayUpdateInterval);
    }
    
    this.displayUpdateInterval = setInterval(() => {
      this.updateAllDisplays();
    }, 3000);
    
    console.log('✅ Mise à jour temps réel activée');
  };
  
  // 🔥 CORRECTIF CRITIQUE: Persistence des temps d'arrêt 
  ProductionDashboard.prototype.fixDowntimePersistence = function() {
    console.log('🔧 Application du correctif de persistence des temps d\'arrêt...');
    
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
      console.log('💾 Temps d\'arrêt sauvegardés:', Object.keys(downtimes).length);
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
          console.log(`✅ ${restored} valeurs restaurées depuis localStorage`);
          this.updateAllDisplays();
        }
      } catch (error) {
        console.warn('⚠️ Erreur restauration localStorage:', error);
      }
    };
    
    // Restaurer au chargement
    setTimeout(() => {
      restoreDowntimesFromLocal();
    }, 1000);
    
    // Sauvegarder automatiquement toutes les 10 secondes
    setInterval(saveDowntimesToLocal, 10000);
    
    // Sauvegarder avant fermeture
    window.addEventListener('beforeunload', saveDowntimesToLocal);
  };
  
  console.log('✅ Extensions ProductionDashboard chargées');
  
} else {
  console.warn('⚠️ ProductionDashboard non trouvé, correctifs en attente...');
}

// 🔥 AUTO-ACTIVATION: Lancer les correctifs dès que le dashboard est prêt
const activateKPIFixes = () => {
  if (window.dashboard && typeof window.dashboard.updateAllDisplays === 'function') {
    console.log('🚀 Activation des correctifs KPI...');
    
    // Démarrer les mises à jour temps réel
    window.dashboard.startRealTimeDisplayUpdates();
    
    // Activer la persistence des temps d'arrêt
    window.dashboard.fixDowntimePersistence();
    
    // Mise à jour immédiate
    setTimeout(() => {
      window.dashboard.updateAllDisplays();
    }, 500);
    
    console.log('✅ Correctifs KPI activés avec succès');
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
        console.error('❌ Impossible d\'activer les correctifs KPI après 20 tentatives');
      }
    }
  }, 500);
}

// 🔥 FONCTION GLOBALE: Forcer mise à jour (pour debug)
window.forceUpdateDisplays = function() {
  if (window.dashboard && typeof window.dashboard.updateAllDisplays === 'function') {
    window.dashboard.updateAllDisplays();
    console.log('🔄 Mise à jour forcée des afficheurs');
  } else {
    console.error('❌ Dashboard non disponible');
  }
};

console.log('🔧 Correctifs KPI chargés - Utilisez forceUpdateDisplays() pour debug');