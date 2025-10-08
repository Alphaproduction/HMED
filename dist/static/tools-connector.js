// ====================================================================
// CONNECTEUR D'OUTILS - SYNCHRONISATION PAGE D'ACCUEIL <-> TABLEAU
// Créé le 2025-10-08 pour connecter tous les outils en temps réel
// ====================================================================

console.log('🔗 Chargement du Connecteur d\'Outils...');

// CLASSE PRINCIPALE POUR LA CONNEXION DES OUTILS
class ToolsConnector {
  constructor() {
    this.updateInterval = 3000; // 3 secondes
    this.isRunning = false;
    this.connectionStatus = {
      dashboard: false,
      downtime: false,
      table: false,
      aic: false
    };
    
    console.log('✅ Connecteur d\'Outils initialisé');
    this.init();
  }

  // 🚀 INITIALISATION DU CONNECTEUR
  init() {
    this.checkComponents();
    this.startRealTimeSync();
    this.bindGlobalEvents();
    this.enhanceExistingTools();
  }

  // 🔍 VÉRIFICATION DES COMPOSANTS DISPONIBLES
  checkComponents() {
    // Vérifier le dashboard principal
    this.connectionStatus.dashboard = typeof window.dashboard !== 'undefined' || 
                                    typeof ProductionDashboard !== 'undefined';
    
    // Vérifier le gestionnaire de temps d'arrêt
    this.connectionStatus.downtime = typeof window.downtimeManager !== 'undefined' ||
                                   typeof DowntimeManager !== 'undefined';
    
    // Vérifier le tableau de production
    this.connectionStatus.table = document.getElementById('mainProductionTable') !== null;
    
    // Vérifier les corrections AIC
    this.connectionStatus.aic = document.getElementById('reportBtn') !== null;
    
    console.log('🔍 État des composants:', this.connectionStatus);
  }

  // ⏰ DÉMARRAGE DE LA SYNCHRONISATION TEMPS RÉEL
  startRealTimeSync() {
    if (this.isRunning) return;
    
    this.isRunning = true;
    this.syncTimer = setInterval(() => {
      this.syncAllTools();
    }, this.updateInterval);
    
    console.log(`🔄 Synchronisation temps réel démarrée (${this.updateInterval}ms)`);
  }

  // 🔄 SYNCHRONISATION GLOBALE DE TOUS LES OUTILS
  syncAllTools() {
    try {
      // 1. Récupérer les données du tableau
      const tableData = this.getTableData();
      
      // 2. Mettre à jour les indicateurs principaux
      this.updateMainIndicators(tableData);
      
      // 3. Synchroniser le gestionnaire de temps d'arrêt
      this.syncDowntimeManager(tableData);
      
      // 4. Mettre à jour les outils du panneau de contrôle
      this.updateControlPanelTools(tableData);
      
      // 5. Synchroniser les informations de traçabilité
      this.syncTraceabilityInfo();
      
    } catch (error) {
      console.error('❌ Erreur synchronisation:', error);
    }
  }

  // 📊 RÉCUPÉRATION DES DONNÉES DU TABLEAU
  getTableData() {
    const data = {
      totalProduction: 0,
      totalConformes: 0,
      totalRebuts: 0,
      totalDowntime: 0,
      activeLines: 0,
      efficiency: 0,
      conformityRate: 0,
      currentOF: '',
      currentLot: '',
      lastUpdate: new Date()
    };

    try {
      // Récupérer depuis les statistiques du tableau
      const statProducts = document.getElementById('tableStatProducts');
      const statConformes = document.getElementById('tableStatConformes');
      const statRebuts = document.getElementById('tableStatRebuts');
      const statDowntime = document.getElementById('tableStatDowntime');
      
      if (statProducts) data.totalProduction = parseInt(statProducts.textContent) || 0;
      if (statConformes) data.totalConformes = parseInt(statConformes.textContent) || 0;
      if (statRebuts) data.totalRebuts = parseInt(statRebuts.textContent) || 0;
      if (statDowntime) data.totalDowntime = parseInt(statDowntime.textContent) || 0;

      // Calculer l'efficacité et la conformité
      if (data.totalProduction > 0) {
        data.conformityRate = (data.totalConformes / data.totalProduction * 100).toFixed(1);
        data.efficiency = Math.max(0, Math.min(100, (data.totalProduction / 2400 * 100))).toFixed(1);
      }

      // Récupérer les informations de traçabilité
      const ofElement = document.getElementById('currentOF');
      const lotElement = document.getElementById('currentLot');
      if (ofElement) data.currentOF = ofElement.textContent || '-';
      if (lotElement) data.currentLot = lotElement.textContent || '-';

      // Compter les lignes actives
      const tableRows = document.querySelectorAll('#mainProductionTable tbody tr');
      tableRows.forEach(row => {
        const productionCell = row.querySelector('td:nth-child(3)');
        if (productionCell && parseInt(productionCell.textContent) > 0) {
          data.activeLines++;
        }
      });

    } catch (error) {
      console.error('❌ Erreur lecture tableau:', error);
    }

    return data;
  }

  // 📈 MISE À JOUR DES INDICATEURS PRINCIPAUX
  updateMainIndicators(data) {
    // Mise à jour des 4 cartes principales
    const totalProductionEl = document.getElementById('totalProduction');
    const conformityRateEl = document.getElementById('conformityRate');
    const totalDowntimeEl = document.getElementById('totalDowntime');
    const efficiencyEl = document.getElementById('efficiency');

    if (totalProductionEl) {
      totalProductionEl.textContent = data.totalProduction;
      this.animateValue(totalProductionEl);
    }

    if (conformityRateEl) {
      conformityRateEl.textContent = `${data.conformityRate}%`;
      this.animateValue(conformityRateEl);
    }

    if (totalDowntimeEl) {
      totalDowntimeEl.textContent = `${data.totalDowntime} min`;
      this.animateValue(totalDowntimeEl);
    }

    if (efficiencyEl) {
      efficiencyEl.textContent = `${data.efficiency}%`;
      this.animateValue(efficiencyEl);
    }
  }

  // ⏰ SYNCHRONISATION DU GESTIONNAIRE DE TEMPS D'ARRÊT
  syncDowntimeManager(data) {
    if (window.downtimeManager) {
      // Mettre à jour la production courante
      window.downtimeManager.currentProduction = data.totalProduction;
      
      // Déclencher le recalcul automatique
      if (window.downtimeManager.autoCalculationEnabled) {
        window.downtimeManager.calculateDowntimeFromProduction();
      }
      
      // Mettre à jour l'affichage
      const currentProductionDisplay = document.getElementById('currentProductionDisplay');
      if (currentProductionDisplay) {
        currentProductionDisplay.textContent = data.totalProduction;
      }
    }
  }

  // 🎛️ MISE À JOUR DES OUTILS DU PANNEAU DE CONTRÔLE
  updateControlPanelTools(data) {
    // Mise à jour automatique des champs OF et Lot
    const fabricationOrderInput = document.getElementById('fabricationOrder');
    const batchNumberInput = document.getElementById('batchNumber');

    if (fabricationOrderInput && !fabricationOrderInput.value) {
      fabricationOrderInput.placeholder = `Actuel: ${data.currentOF}`;
    }

    if (batchNumberInput && !batchNumberInput.value) {
      batchNumberInput.placeholder = `Actuel: ${data.currentLot}`;
    }

    // Mise à jour des compteurs TRS/TRG
    this.updateTRSDisplay(data);
  }

  // 📊 MISE À JOUR DES COMPTEURS TRS/TRG
  updateTRSDisplay(data) {
    const trsValue = document.getElementById('trsValue');
    const trgValue = document.getElementById('trgValue');
    const availabilityValue = document.getElementById('availabilityValue');
    const performanceValue = document.getElementById('performanceValue');
    const qualityValue = document.getElementById('qualityValue');

    // Calculs TRS
    const availability = Math.max(0, 100 - (data.totalDowntime / 60 * 100));
    const performance = data.efficiency;
    const quality = data.conformityRate;
    const trs = (availability * performance * quality) / 10000;
    const trg = trs * 0.95; // Facteur de réduction pour TRG

    if (trsValue) trsValue.textContent = `${trs.toFixed(1)}%`;
    if (trgValue) trgValue.textContent = `${trg.toFixed(1)}%`;
    if (availabilityValue) availabilityValue.textContent = `${availability.toFixed(1)}%`;
    if (performanceValue) performanceValue.textContent = `${performance}%`;
    if (qualityValue) qualityValue.textContent = `${quality}%`;

    // Mise à jour des jauges visuelles
    this.updateGauges(trs, trg);
  }

  // 🎯 MISE À JOUR DES JAUGES VISUELLES
  updateGauges(trs, trg) {
    // Jauge TRS
    const trsProgress = document.querySelector('.trs-progress');
    if (trsProgress) {
      const circumference = 314; // 2 * PI * 50
      const offset = circumference - (trs / 100 * circumference);
      trsProgress.style.strokeDashoffset = offset;
    }

    // Jauge TRG
    const trgProgress = document.querySelector('.trg-progress');
    if (trgProgress) {
      const circumference = 314;
      const offset = circumference - (trg / 100 * circumference);
      trgProgress.style.strokeDashoffset = offset;
    }
  }

  // 🏷️ SYNCHRONISATION DES INFORMATIONS DE TRAÇABILITÉ
  syncTraceabilityInfo() {
    // Synchroniser OF et Lot entre les différents éléments
    const fabricationOrderInput = document.getElementById('fabricationOrder');
    const batchNumberInput = document.getElementById('batchNumber');
    const currentOFDisplay = document.getElementById('currentOF');
    const currentLotDisplay = document.getElementById('currentLot');

    if (fabricationOrderInput && fabricationOrderInput.value && currentOFDisplay) {
      currentOFDisplay.textContent = fabricationOrderInput.value;
    }

    if (batchNumberInput && batchNumberInput.value && currentLotDisplay) {
      currentLotDisplay.textContent = batchNumberInput.value;
    }
  }

  // 🔗 LIAISON DES ÉVÉNEMENTS GLOBAUX
  bindGlobalEvents() {
    // Synchronisation lors de la saisie OF/Lot
    const fabricationOrderInput = document.getElementById('fabricationOrder');
    const batchNumberInput = document.getElementById('batchNumber');

    if (fabricationOrderInput) {
      fabricationOrderInput.addEventListener('input', (e) => {
        const currentOFDisplay = document.getElementById('currentOF');
        if (currentOFDisplay) {
          currentOFDisplay.textContent = e.target.value || '-';
        }
      });
    }

    if (batchNumberInput) {
      batchNumberInput.addEventListener('input', (e) => {
        const currentLotDisplay = document.getElementById('currentLot');
        if (currentLotDisplay) {
          currentLotDisplay.textContent = e.target.value || '-';
        }
      });
    }

    // Améliorer le bouton "Actualiser Données"
    const updateDataBtn = document.getElementById('updateDataBtn');
    if (updateDataBtn) {
      updateDataBtn.addEventListener('click', () => {
        this.forceSync();
        this.showNotification('🔄 Données actualisées');
      });
    }

    // Améliorer le bouton "Sauver Objectifs"
    const saveTargetsBtn = document.getElementById('saveTargetsBtn');
    if (saveTargetsBtn) {
      saveTargetsBtn.addEventListener('click', () => {
        this.saveTargets();
        this.showNotification('💾 Objectifs sauvegardés');
      });
    }
  }

  // 🔄 SYNCHRONISATION FORCÉE
  forceSync() {
    console.log('🔄 Synchronisation forcée déclenchée');
    this.syncAllTools();
    
    // Déclencher aussi la mise à jour du gestionnaire de temps d'arrêt
    if (window.downtimeManager) {
      window.downtimeManager.syncWithProductionTable();
    }
  }

  // 💾 SAUVEGARDE DES OBJECTIFS
  saveTargets() {
    const targets = {
      hourlyTarget: document.getElementById('hourlyTarget')?.value || 2400,
      conformityTarget: document.getElementById('conformityTarget')?.value || 98,
      maxDowntime: document.getElementById('maxDowntime')?.value || 10,
      fabricationOrder: document.getElementById('fabricationOrder')?.value || '',
      batchNumber: document.getElementById('batchNumber')?.value || '',
      savedAt: new Date().toISOString()
    };

    localStorage.setItem('productionTargets', JSON.stringify(targets));
    console.log('💾 Objectifs sauvegardés:', targets);
  }

  // 📥 CHARGEMENT DES OBJECTIFS
  loadTargets() {
    try {
      const saved = localStorage.getItem('productionTargets');
      if (saved) {
        const targets = JSON.parse(saved);
        
        // Restaurer les valeurs
        if (targets.hourlyTarget) {
          const hourlyTargetEl = document.getElementById('hourlyTarget');
          if (hourlyTargetEl) hourlyTargetEl.value = targets.hourlyTarget;
        }

        if (targets.conformityTarget) {
          const conformityTargetEl = document.getElementById('conformityTarget');
          if (conformityTargetEl) conformityTargetEl.value = targets.conformityTarget;
        }

        if (targets.maxDowntime) {
          const maxDowntimeEl = document.getElementById('maxDowntime');
          if (maxDowntimeEl) maxDowntimeEl.value = targets.maxDowntime;
        }

        if (targets.fabricationOrder) {
          const fabricationOrderEl = document.getElementById('fabricationOrder');
          if (fabricationOrderEl) fabricationOrderEl.value = targets.fabricationOrder;
        }

        if (targets.batchNumber) {
          const batchNumberEl = document.getElementById('batchNumber');
          if (batchNumberEl) batchNumberEl.value = targets.batchNumber;
        }

        console.log('📥 Objectifs restaurés');
      }
    } catch (error) {
      console.error('❌ Erreur chargement objectifs:', error);
    }
  }

  // 🎨 AMÉLIORATION DES OUTILS EXISTANTS
  enhanceExistingTools() {
    // Améliorer la date de production avec la date actuelle
    const productionDateInput = document.getElementById('productionDate');
    if (productionDateInput && !productionDateInput.value) {
      productionDateInput.value = new Date().toISOString().split('T')[0];
    }

    // Améliorer l'équipe active avec détection automatique
    const teamFilter = document.getElementById('teamFilter');
    if (teamFilter && !teamFilter.value) {
      const currentHour = new Date().getHours();
      if (currentHour >= 5 && currentHour < 13) {
        teamFilter.value = '1';
      } else if (currentHour >= 14 && currentHour < 21) {
        teamFilter.value = '2';
      }
    }

    // Charger les objectifs sauvegardés
    setTimeout(() => {
      this.loadTargets();
    }, 500);
  }

  // ✨ ANIMATION DES VALEURS
  animateValue(element) {
    element.classList.add('animate-pulse');
    setTimeout(() => {
      element.classList.remove('animate-pulse');
    }, 200);
  }

  // 📢 NOTIFICATION UTILISATEUR
  showNotification(message) {
    console.log('📢', message);
    
    // Créer une notification visuelle temporaire
    const notification = document.createElement('div');
    notification.className = 'fixed top-4 right-4 bg-green-500 text-white px-4 py-2 rounded-lg shadow-lg z-50';
    notification.textContent = message;
    
    document.body.appendChild(notification);
    
    setTimeout(() => {
      notification.remove();
    }, 3000);
  }

  // 🛑 ARRÊT DE LA SYNCHRONISATION
  stop() {
    if (this.syncTimer) {
      clearInterval(this.syncTimer);
      this.isRunning = false;
      console.log('⏹️ Synchronisation arrêtée');
    }
  }

  // 📊 STATISTIQUES DE CONNEXION
  getStats() {
    return {
      isRunning: this.isRunning,
      updateInterval: this.updateInterval,
      connectionStatus: this.connectionStatus,
      lastSync: this.lastSyncTime || null
    };
  }
}

// INITIALISATION AUTOMATIQUE
document.addEventListener('DOMContentLoaded', function() {
  // Attendre que tous les composants soient chargés
  setTimeout(() => {
    if (typeof window.toolsConnector === 'undefined') {
      window.toolsConnector = new ToolsConnector();
      console.log('🚀 Connecteur d\'Outils initialisé automatiquement');
    }
  }, 3000); // Attendre 3 secondes pour que tout soit chargé
});

// Export global
window.ToolsConnector = ToolsConnector;

console.log('📦 Module Connecteur d\'Outils chargé');