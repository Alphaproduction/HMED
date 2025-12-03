// ====================================================================
// CONNECTEUR MANUEL UNIQUEMENT - ZERO SYNCHRONISATION AUTOMATIQUE
// Créé le 2025-10-08 pour éliminer définitivement les oscillations
// ====================================================================

logger.debug('🔧 Chargement du Connecteur Manuel (ZERO auto-sync)...');

// CLASSE CONNECTEUR MANUEL UNIQUEMENT
class ManualToolsConnector {
  constructor() {
    this.isAutoSyncEnabled = false; // DÉSACTIVÉ COMPLÈTEMENT
    this.lastData = null;
    
    // Cache statique - ne change QUE sur action manuelle
    this.staticValues = {
      totalProduction: 0,
      conformityRate: '0.0%',
      efficiency: '0.0%',
      totalDowntime: '0 min',
      trs: '0.0%',
      trg: '0.0%'
    };
    
    logger.info('✅ Connecteur Manuel initialisé (AUCUNE synchronisation automatique)');
    this.init();
  }

  // 🚀 INITIALISATION MANUELLE UNIQUEMENT
  init() {
    this.bindManualEvents();
    this.enhanceControlPanel();
    this.loadSavedData();
    
    // IMPORTANT: Aucun setInterval, aucun timer automatique
    logger.debug('📍 Mode Manuel Pur: Aucune synchronisation automatique active');
  }

  // 🔗 LIAISON DES ÉVÉNEMENTS MANUELS UNIQUEMENT
  bindManualEvents() {
    // Bouton "Actualiser Données" - SEUL déclencheur de mise à jour
    const updateDataBtn = document.getElementById('updateDataBtn');
    if (updateDataBtn) {
      updateDataBtn.addEventListener('click', () => {
        this.manualSync();
        this.showNotification('🔄 Données actualisées manuellement');
      });
    }

    // Synchronisation OF/Lot avec debounce
    this.bindTraceabilityFields();

    // Sauvegarde des objectifs
    this.bindTargetFields();

    logger.debug('🔗 Événements manuels liés (pas de sync auto)');
  }

  // 🔄 SYNCHRONISATION MANUELLE UNIQUEMENT
  manualSync() {
    logger.info('🔄 Synchronisation MANUELLE déclenchée par utilisateur');
    
    try {
      // Récupérer les données du tableau
      const tableData = this.getTableData();
      
      // Mettre à jour SEULEMENT si changement vraiment significatif
      if (this.hasRealChange(tableData)) {
        this.updateStaticValues(tableData);
        this.lastData = tableData;
        logger.debug('📊 Mise à jour manuelle appliquée:', tableData);
      } else {
        logger.debug('📊 Aucun changement significatif détecté');
      }
      
      // 🔧 v4.0.76: SAUVEGARDER TOUTES LES LIGNES AVEC DONNÉES
      this.saveAllRowsWithData();
      
      // 🔧 v4.0.74: Forcer refresh historique après actualisation manuelle
      // 🔧 v4.0.75: forceRefresh=true pour bypass hash comparison
      if (window.dateNavigation && typeof window.dateNavigation.loadHistoryDays === 'function') {
        window.dateNavigation.loadHistoryDays(true);
      }
      
    } catch (error) {
      logger.error('❌ Erreur sync manuelle:', error);
    }
  }
  
  // 🔧 v4.0.76: Sauvegarder TOUTES les lignes du tableau qui ont des données
  saveAllRowsWithData() {
    logger.info('💾 [v4.0.76] Sauvegarde de TOUTES les lignes avec données...');
    
    const tbody = document.getElementById('productionTableBody');
    if (!tbody) {
      logger.warn('⚠️ Tableau non trouvé');
      return;
    }

    const rows = tbody.querySelectorAll('tr[data-hour]');
    let savedCount = 0;
    let skippedCount = 0;
    
    rows.forEach(row => {
      const id = row.dataset.id;
      const hour = row.dataset.hour;
      const team = parseInt(row.dataset.team);
      
      const producedInput = row.querySelector('[data-field="quantity_produced"]');
      const compliantInput = row.querySelector('[data-field="quantity_compliant"]');
      
      if (id && hour && producedInput && compliantInput) {
        const produced = parseInt(producedInput.value) || 0;
        const compliant = parseInt(compliantInput.value) || 0;
        
        // Sauvegarder TOUTES les lignes, même celles avec 0+0
        if (window.dashboard && typeof window.dashboard.saveRowData === 'function') {
          window.dashboard.saveRowData(id, hour, team, false);
          savedCount++;
          logger.debug(`  ✅ Ligne ${hour} (ID=${id}): ${produced}/${compliant} → Sauvegarde`);
        } else {
          skippedCount++;
          logger.warn(`  ⚠️ Ligne ${hour} (ID=${id}): Dashboard non disponible`);
        }
      }
    });

    logger.info(`💾 [v4.0.76] Sauvegarde terminée: ${savedCount} lignes, ${skippedCount} ignorées`);
  }

  // 📊 RÉCUPÉRATION DES DONNÉES DU TABLEAU
  getTableData() {
    const data = {
      totalProduction: 0,
      totalConformes: 0,
      totalRebuts: 0,
      totalDowntime: 0,
      conformityRate: 0,
      efficiency: 0,
      timestamp: Date.now()
    };

    try {
      // Récupérer depuis les statistiques du tableau
      const statElements = {
        products: document.getElementById('tableStatProducts'),
        conformes: document.getElementById('tableStatConformes'),
        rebuts: document.getElementById('tableStatRebuts'),
        downtime: document.getElementById('tableStatDowntime')
      };
      
      if (Object.values(statElements).every(el => el)) {
        data.totalProduction = parseInt(statElements.products.textContent) || 0;
        data.totalConformes = parseInt(statElements.conformes.textContent) || 0;
        data.totalRebuts = parseInt(statElements.rebuts.textContent) || 0;
        data.totalDowntime = parseInt(statElements.downtime.textContent) || 0;

        // Calculs dérivés
        if (data.totalProduction > 0) {
          data.conformityRate = Math.round((data.totalConformes / data.totalProduction * 100) * 10) / 10;
          // ⬇️ CORRECTION BUG - Utiliser objectif horaire actuel
          const currentTarget = window.dashboard?.getCurrentHourlyTarget() || 2400;
          data.efficiency = Math.round(Math.min(100, (data.totalProduction / currentTarget * 100)) * 10) / 10;
          // ⬆️ FIN CORRECTION
        }
      }
      
    } catch (error) {
      logger.error('❌ Erreur lecture données:', error);
    }

    return data;
  }

  // 🔍 VÉRIFICATION DE CHANGEMENT RÉEL (SEUILS TRÈS ÉLEVÉS)
  hasRealChange(newData) {
    if (!this.lastData) return true;
    
    // Seuils ultra-élevés pour éviter TOUTE oscillation
    const threshold = {
      totalProduction: 100, // 100 unités minimum
      conformityRate: 5.0,  // 5% minimum
      efficiency: 10,       // 10% minimum
      totalDowntime: 20     // 20 minutes minimum
    };
    
    const changes = {
      production: Math.abs(newData.totalProduction - this.lastData.totalProduction) >= threshold.totalProduction,
      conformity: Math.abs(newData.conformityRate - this.lastData.conformityRate) >= threshold.conformityRate,
      efficiency: Math.abs(newData.efficiency - this.lastData.efficiency) >= threshold.efficiency,
      downtime: Math.abs(newData.totalDowntime - this.lastData.totalDowntime) >= threshold.totalDowntime
    };
    
    const hasChange = Object.values(changes).some(changed => changed);
    
    if (hasChange) {
      logger.debug('📊 CHANGEMENT RÉEL détecté:', changes);
    }
    
    return hasChange;
  }

  // 🎯 MISE À JOUR DES VALEURS STATIQUES
  updateStaticValues(data) {
    // Mise à jour directe sans animation ni oscillation
    this.updateElementDirect('totalProduction', data.totalProduction);
    this.updateElementDirect('conformityRate', `${data.conformityRate}%`);
    this.updateElementDirect('efficiency', `${data.efficiency}%`);
    this.updateElementDirect('totalDowntime', `${data.totalDowntime} min`);

    // Mise à jour des compteurs TRS/TRG
    this.updateTRSDirect(data);

    // Sauvegarder les nouvelles valeurs statiques
    this.staticValues = {
      totalProduction: data.totalProduction,
      conformityRate: `${data.conformityRate}%`,
      efficiency: `${data.efficiency}%`,
      totalDowntime: `${data.totalDowntime} min`
    };
  }

  // 📈 MISE À JOUR DIRECTE D'UN ÉLÉMENT (SANS ANIMATION)
  updateElementDirect(elementId, newValue) {
    const element = document.getElementById(elementId);
    if (element) {
      const newValueStr = newValue.toString();
      if (element.textContent !== newValueStr) {
        element.textContent = newValue;
        logger.debug(`📊 ${elementId}: mis à jour → ${newValue}`);
      }
    }
  }

  // 📊 MISE À JOUR DIRECTE DES COMPTEURS TRS/TRG
  // 🔥 v9.5.7 FIX: FORMULES UNIFIÉES
  updateTRSDirect(data) {
    // Calculs TRS/TRG avec formules unifiées
    // Note: Ici on simplifie car on n'a pas accès aux arrêts planifiés vs non-planifiés
    // TRS et TRG seront identiques (approximation acceptable pour connecteur manuel)
    const availability = Math.round(Math.max(0, 100 - (data.totalDowntime / 60 * 100)));
    const performance = Math.round(data.efficiency);
    const quality = Math.round(data.conformityRate);
    
    // 🔥 v9.5.7: FORMULE UNIFIÉE
    // TRS = Disponibilité × Performance × Qualité / 10000
    const trs = Math.round((availability * performance * quality) / 10000);
    // TRG = Disponibilité × Performance × Qualité / 10000 (même formule, même disponibilité ici)
    const trg = Math.round((availability * performance * quality) / 10000);

    // Mise à jour directe
    this.updateElementDirect('trsValue', `${trs}%`);
    this.updateElementDirect('trgValue', `${trg}%`);
    this.updateElementDirect('availabilityValue', `${availability}%`);
    this.updateElementDirect('performanceValue', `${performance}%`);
    this.updateElementDirect('qualityValue', `${quality}%`);

    // Sauvegarder dans cache statique
    this.staticValues.trs = `${trs}%`;
    this.staticValues.trg = `${trg}%`;
  }

  // 🏷️ LIAISON DES CHAMPS DE TRAÇABILITÉ
  bindTraceabilityFields() {
    const fields = [
      { input: 'fabricationOrder', display: 'currentOF' },
      { input: 'batchNumber', display: 'currentLot' }
    ];

    fields.forEach(({ input, display }) => {
      const inputEl = document.getElementById(input);
      const displayEl = document.getElementById(display);
      
      if (inputEl && displayEl) {
        // Debounce pour éviter mises à jour trop fréquentes
        let timer;
        inputEl.addEventListener('input', (e) => {
          clearTimeout(timer);
          timer = setTimeout(() => {
            const value = e.target.value || '-';
            displayEl.textContent = value;
            this.saveTraceabilityData();
          }, 1000); // 1 seconde de debounce
        });
      }
    });
  }

  // 🎯 LIAISON DES CHAMPS OBJECTIFS
  bindTargetFields() {
    const targetFields = ['hourlyTarget', 'conformityTarget', 'maxDowntime'];
    
    targetFields.forEach(fieldId => {
      const field = document.getElementById(fieldId);
      if (field) {
        field.addEventListener('change', () => {
          setTimeout(() => {
            this.saveTargets();
          }, 2000); // 2 secondes de délai
        });
      }
    });
  }

  // 🎨 AMÉLIORATION DU PANNEAU DE CONTRÔLE
  enhanceControlPanel() {
    // Date actuelle par défaut
    const productionDateInput = document.getElementById('productionDate');
    if (productionDateInput && !productionDateInput.value) {
      productionDateInput.value = new Date().toISOString().split('T')[0];
    }

    // Équipe automatique basée sur l'heure
    const teamFilter = document.getElementById('teamFilter');
    if (teamFilter && teamFilter.value === 'all') {
      const currentHour = new Date().getHours();
      if (currentHour >= 5 && currentHour < 13) {
        teamFilter.value = '1';
      } else if (currentHour >= 14 && currentHour < 21) {
        teamFilter.value = '2';
      }
    }
  }

  // 💾 SAUVEGARDE DES OBJECTIFS
  saveTargets() {
    const targets = {
      hourlyTarget: window.dashboard?.getCurrentHourlyTarget() || 2400,
      conformityTarget: document.getElementById('conformityTarget')?.value || 98,
      maxDowntime: document.getElementById('maxDowntime')?.value || 10,
      savedAt: new Date().toISOString()
    };

    localStorage.setItem('manualProductionTargets', JSON.stringify(targets));
    logger.info('💾 Objectifs sauvegardés (manuel)');
  }

  // 📥 CHARGEMENT DES OBJECTIFS
  loadTargets() {
    try {
      const saved = localStorage.getItem('manualProductionTargets');
      if (saved) {
        const targets = JSON.parse(saved);
        
        Object.entries(targets).forEach(([key, value]) => {
          if (key !== 'savedAt') {
            const field = document.getElementById(key);
            if (field && !field.value) {
              field.value = value;
            }
          }
        });
        
        logger.debug('📥 Objectifs restaurés (manuel)');
      }
    } catch (error) {
      logger.error('❌ Erreur chargement objectifs:', error);
    }
  }

  // 💾 SAUVEGARDE DES DONNÉES DE TRAÇABILITÉ
  saveTraceabilityData() {
    const traceability = {
      fabricationOrder: document.getElementById('fabricationOrder')?.value || '',
      batchNumber: document.getElementById('batchNumber')?.value || '',
      savedAt: new Date().toISOString()
    };

    localStorage.setItem('manualTraceability', JSON.stringify(traceability));
  }

  // 📥 CHARGEMENT DES DONNÉES SAUVEGARDÉES
  loadSavedData() {
    setTimeout(() => {
      this.loadTargets();
      
      // Charger la traçabilité
      try {
        const saved = localStorage.getItem('manualTraceability');
        if (saved) {
          const data = JSON.parse(saved);
          
          const ofField = document.getElementById('fabricationOrder');
          const lotField = document.getElementById('batchNumber');
          
          if (ofField && !ofField.value && data.fabricationOrder) {
            ofField.value = data.fabricationOrder;
          }
          
          if (lotField && !lotField.value && data.batchNumber) {
            lotField.value = data.batchNumber;
          }
        }
      } catch (error) {
        logger.error('❌ Erreur chargement traçabilité:', error);
      }
    }, 1000);
  }

  // 📢 NOTIFICATION UTILISATEUR
  showNotification(message) {
    logger.debug('📢', message);
    
    // Créer une notification visuelle temporaire
    const notification = document.createElement('div');
    notification.className = 'fixed top-4 right-4 bg-blue-500 text-white px-4 py-2 rounded-lg shadow-lg z-50';
    notification.textContent = message;
    
    document.body.appendChild(notification);
    
    setTimeout(() => {
      notification.remove();
    }, 2000);
  }

  // 📊 STATISTIQUES
  getStats() {
    return {
      mode: 'MANUEL UNIQUEMENT',
      isAutoSyncEnabled: this.isAutoSyncEnabled,
      staticValues: this.staticValues,
      lastSync: this.lastData?.timestamp || null
    };
  }
}

// INITIALISATION MANUELLE
document.addEventListener('DOMContentLoaded', function() {
  setTimeout(() => {
    if (typeof window.manualConnector === 'undefined') {
      window.manualConnector = new ManualToolsConnector();
      logger.info('🚀 Connecteur Manuel initialisé (ZERO oscillation garantie)');
      
      // Message d'information
      logger.debug('📍 MODE MANUEL: Cliquez sur "Actualiser Données" pour synchroniser');
    }
  }, 2000);
});

// Export global
window.ManualToolsConnector = ManualToolsConnector;

logger.info('📦 Module Connecteur Manuel chargé (Anti-oscillation total)');