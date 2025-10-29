// ====================================================================
// CONNECTEUR D'OUTILS STABLE - SYNCHRONISATION ANTI-OSCILLATIONS
// Créé le 2025-10-08 pour connexion stable page d'accueil <-> tableau
// ====================================================================

logger.debug('🔗 Chargement du Connecteur d\'Outils Stable...');

// CLASSE PRINCIPALE POUR LA CONNEXION STABLE
class StableToolsConnector {
  constructor() {
    this.updateInterval = 10000; // 10 secondes - beaucoup plus lent
    this.debounceDelay = 2000; // 2 secondes de debounce
    this.isRunning = false;
    this.lastData = null;
    this.updateQueue = new Map();
    this.debounceTimers = new Map();
    this.stableCounter = 0; // Compteur de stabilité
    this.maxStableUpdates = 3; // Arrêter après 3 updates stables
    
    // Cache des valeurs pour éviter les mises à jour inutiles
    this.cachedValues = {
      totalProduction: null,
      conformityRate: null,
      efficiency: null,
      totalDowntime: null,
      trs: null,
      trg: null
    };
    
    logger.info('✅ Connecteur d\'Outils Stable initialisé');
    this.init();
  }

  // 🚀 INITIALISATION DU CONNECTEUR
  init() {
    this.startStableSync();
    this.bindStableEvents();
    this.enhanceControlPanel();
    this.loadSavedData();
  }

  // ⏰ DÉMARRAGE DE LA SYNCHRONISATION STABLE
  startStableSync() {
    if (this.isRunning) return;
    
    this.isRunning = true;
    
    // Synchronisation principale avec logique d'arrêt automatique
    this.syncTimer = setInterval(() => {
      // Si trop stable, mettre en pause automatiquement
      if (this.stableCounter >= this.maxStableUpdates) {
        this.pauseSync();
        return;
      }
      
      this.stableSync();
    }, this.updateInterval);
    
    logger.info(`🔄 Synchronisation ultra-stable démarrée (${this.updateInterval}ms avec seuils élevés)`);
  }

  // 🔄 SYNCHRONISATION STABLE PRINCIPALE
  stableSync() {
    try {
      // 1. Récupérer les données du tableau
      const tableData = this.getStableTableData();
      
      // 2. Vérifier si les données ont changé significativement
      if (!this.hasSignificantChange(tableData)) {
        return; // Pas de mise à jour nécessaire
      }
      
      // 3. Mettre à jour seulement ce qui a changé
      this.updateChangedElements(tableData);
      
      // 4. Sauvegarder les nouvelles données
      this.lastData = tableData;
      this.saveDataToCache();
      
      logger.info('🔄 Sync stable:', tableData);
      
    } catch (error) {
      logger.error('❌ Erreur sync stable:', error);
    }
  }

  // 📊 RÉCUPÉRATION STABLE DES DONNÉES DU TABLEAU
  getStableTableData() {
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
      // Récupérer depuis les statistiques du tableau (source unique stable)
      const statElements = {
        products: document.getElementById('tableStatProducts'),
        conformes: document.getElementById('tableStatConformes'),
        rebuts: document.getElementById('tableStatRebuts'),
        downtime: document.getElementById('tableStatDowntime')
      };
      
      // Seulement si tous les éléments existent
      if (Object.values(statElements).every(el => el)) {
        data.totalProduction = parseInt(statElements.products.textContent) || 0;
        data.totalConformes = parseInt(statElements.conformes.textContent) || 0;
        data.totalRebuts = parseInt(statElements.rebuts.textContent) || 0;
        data.totalDowntime = parseInt(statElements.downtime.textContent) || 0;

        // Calculs dérivés stables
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

  // 🔍 VÉRIFICATION DES CHANGEMENTS SIGNIFICATIFS (SEUILS ÉLEVÉS)
  hasSignificantChange(newData) {
    if (!this.lastData) return true;
    
    // Seuils très élevés pour éviter toute oscillation
    const threshold = {
      totalProduction: 50, // Changement minimum de 50 unités
      conformityRate: 2.0, // Changement minimum de 2%
      efficiency: 5, // Changement minimum de 5%
      totalDowntime: 10 // Changement minimum de 10 minutes
    };
    
    // Vérifier chaque valeur critique
    const changes = {
      production: Math.abs(newData.totalProduction - this.lastData.totalProduction) >= threshold.totalProduction,
      conformity: Math.abs(newData.conformityRate - this.lastData.conformityRate) >= threshold.conformityRate,
      efficiency: Math.abs(newData.efficiency - this.lastData.efficiency) >= threshold.efficiency,
      downtime: Math.abs(newData.totalDowntime - this.lastData.totalDowntime) >= threshold.totalDowntime
    };
    
    const hasChange = Object.values(changes).some(changed => changed);
    
    if (hasChange) {
      logger.debug('📊 Changements SIGNIFICATIFS détectés:', changes);
      this.stableCounter = 0; // Reset compteur
    } else {
      this.stableCounter++;
      logger.debug(`📊 Données stables (${this.stableCounter}/${this.maxStableUpdates})`);
      
      // Si données stables pendant longtemps, ralentir encore plus
      if (this.stableCounter >= this.maxStableUpdates) {
        logger.debug('💤 Données très stables - synchronisation en pause');
        return false;
      }
    }
    
    return hasChange;
  }

  // 🎯 MISE À JOUR SEULEMENT DES ÉLÉMENTS CHANGÉS
  updateChangedElements(data) {
    // Mise à jour des 4 indicateurs principaux avec debounce
    this.debounceUpdate('totalProduction', () => {
      this.updateElementValue('totalProduction', data.totalProduction);
    });

    this.debounceUpdate('conformityRate', () => {
      this.updateElementValue('conformityRate', `${data.conformityRate}%`);
    });

    this.debounceUpdate('efficiency', () => {
      this.updateElementValue('efficiency', `${data.efficiency}%`);
    });

    this.debounceUpdate('totalDowntime', () => {
      this.updateElementValue('totalDowntime', `${data.totalDowntime} min`);
    });

    // Mise à jour des compteurs TRS/TRG
    this.updateTRSStable(data);
  }

  // ⏱️ MISE À JOUR AVEC DEBOUNCE POUR ÉVITER OSCILLATIONS
  debounceUpdate(key, updateFunction) {
    // Annuler le timer précédent s'il existe
    if (this.debounceTimers.has(key)) {
      clearTimeout(this.debounceTimers.get(key));
    }
    
    // Créer un nouveau timer
    const timer = setTimeout(() => {
      updateFunction();
      this.debounceTimers.delete(key);
    }, this.debounceDelay);
    
    this.debounceTimers.set(key, timer);
  }

  // 📈 MISE À JOUR STABLE D'UN ÉLÉMENT (AVEC VÉRIFICATION STRICTE)
  updateElementValue(elementId, newValue) {
    const element = document.getElementById(elementId);
    if (element) {
      const currentValue = element.textContent;
      const newValueStr = newValue.toString();
      
      // Vérification stricte - seulement si vraiment différent
      if (currentValue !== newValueStr) {
        // Vérifier si c'est un changement numérique significatif
        if (this.isSignificantNumericChange(currentValue, newValueStr, elementId)) {
          const oldValue = element.textContent;
          element.textContent = newValue;
          
          // Animation subtile UNE SEULE FOIS
          this.smoothAnimation(element);
          
          logger.debug(`📊 ${elementId}: ${oldValue} → ${newValue}`);
        }
      }
    }
  }
  
  // 🔢 VÉRIFICATION DE CHANGEMENT NUMÉRIQUE SIGNIFICATIF
  isSignificantNumericChange(oldValue, newValue, elementId) {
    // Extraire les nombres des chaînes
    const oldNum = parseFloat(oldValue.replace(/[^0-9.-]/g, '')) || 0;
    const newNum = parseFloat(newValue.replace(/[^0-9.-]/g, '')) || 0;
    
    // Seuils par type d'élément
    const thresholds = {
      'totalProduction': 50,
      'conformityRate': 2.0,
      'efficiency': 5.0,
      'totalDowntime': 10,
      'trsValue': 1.0,
      'trgValue': 1.0
    };
    
    const threshold = thresholds[elementId] || 1;
    const diff = Math.abs(newNum - oldNum);
    
    return diff >= threshold;
  }

  // 📊 MISE À JOUR STABLE DES COMPTEURS TRS/TRG (SEUILS ÉLEVÉS)
  updateTRSStable(data) {
    // Calculs TRS stables (arrondi à 1% près pour éviter fluctuations)
    const availability = Math.round(Math.max(0, 100 - (data.totalDowntime / 60 * 100)));
    const performance = Math.round(data.efficiency);
    const quality = Math.round(data.conformityRate);
    const trs = Math.round((availability * performance * quality) / 10000 * 10) / 10;
    const trg = Math.round(trs * 0.95);

    // Mise à jour seulement si changement significatif (>= 2%)
    if (!this.cachedValues.trs || Math.abs(trs - this.cachedValues.trs) >= 2) {
      this.updateElementValue('trsValue', `${trs.toFixed(1)}%`);
      this.cachedValues.trs = trs;
    }

    if (!this.cachedValues.trg || Math.abs(trg - this.cachedValues.trg) >= 2) {
      this.updateElementValue('trgValue', `${trg.toFixed(1)}%`);
      this.cachedValues.trg = trg;
    }

    // Composants TRS individuels
    // ✅ FIX: Ne plus mettre à jour ces valeurs ici car kpi-fixes.js le fait déjà correctement
    // Laissé en commentaire pour éviter conflits avec kpi-fixes.js
    // this.updateElementValue('availabilityValue', `${availability.toFixed(1)}%`);
    // this.updateElementValue('performanceValue', `${performance}%`);
    // this.updateElementValue('qualityValue', `${quality}%`);

    // Mise à jour des jauges avec throttling
    this.throttledGaugeUpdate(trs, trg);
  }

  // 🎛️ MISE À JOUR THROTTLÉE DES JAUGES (pour éviter animations trop fréquentes)
  throttledGaugeUpdate(trs, trg) {
    if (!this.lastGaugeUpdate || Date.now() - this.lastGaugeUpdate > 2000) {
      this.updateGaugesSmooth(trs, trg);
      this.lastGaugeUpdate = Date.now();
    }
  }

  // 🎯 MISE À JOUR FLUIDE DES JAUGES
  updateGaugesSmooth(trs, trg) {
    const circumference = 314; // 2 * PI * 50
    
    // Jauge TRS
    const trsProgress = document.querySelector('.trs-progress');
    if (trsProgress) {
      const offset = circumference - (trs / 100 * circumference);
      trsProgress.style.transition = 'stroke-dashoffset 1s ease-in-out';
      trsProgress.style.strokeDashoffset = offset;
    }

    // Jauge TRG
    const trgProgress = document.querySelector('.trg-progress');
    if (trgProgress) {
      const offset = circumference - (trg / 100 * circumference);
      trgProgress.style.transition = 'stroke-dashoffset 1s ease-in-out';
      trgProgress.style.strokeDashoffset = offset;
    }
  }

  // ✨ ANIMATION FLUIDE SANS OSCILLATION
  smoothAnimation(element) {
    // Animation subtile une seule fois
    element.style.transition = 'all 0.3s ease-in-out';
    element.style.transform = 'scale(1.02)';
    element.style.color = '#3b82f6'; // Bleu temporaire
    
    setTimeout(() => {
      element.style.transform = 'scale(1)';
      element.style.color = ''; // Retour couleur normale
    }, 300);
  }

  // 🔗 LIAISON DES ÉVÉNEMENTS STABLES
  bindStableEvents() {
    // Améliorer le bouton "Actualiser Données" avec throttling
    const updateDataBtn = document.getElementById('updateDataBtn');
    if (updateDataBtn) {
      let lastUpdate = 0;
      updateDataBtn.addEventListener('click', () => {
        const now = Date.now();
        if (now - lastUpdate > 5000) { // Minimum 5 secondes entre updates
          this.forceStableSync();
          this.showNotification('🔄 Données actualisées');
          lastUpdate = now;
        }
      });
    }

    // Synchronisation OF/Lot avec debounce
    this.bindTraceabilityFields();

    // Auto-sauvegarde des objectifs
    this.bindTargetFields();
  }

  // 🏷️ LIAISON STABLE DES CHAMPS DE TRAÇABILITÉ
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
            if (displayEl.textContent !== value) {
              displayEl.textContent = value;
              this.saveTraceabilityData();
            }
          }, 500); // 500ms de debounce
        });
      }
    });
  }

  // 🎯 LIAISON STABLE DES CHAMPS OBJECTIFS
  bindTargetFields() {
    const targetFields = ['hourlyTarget', 'conformityTarget', 'maxDowntime'];
    
    targetFields.forEach(fieldId => {
      const field = document.getElementById(fieldId);
      if (field) {
        let timer;
        field.addEventListener('change', () => {
          clearTimeout(timer);
          timer = setTimeout(() => {
            this.saveTargets();
          }, 1000); // 1 seconde de délai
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

  // 🔄 SYNCHRONISATION FORCÉE STABLE
  forceStableSync() {
    logger.info('🔄 Synchronisation forcée stable');
    
    // Réinitialiser complètement le système
    this.cachedValues = {
      totalProduction: null,
      conformityRate: null,
      efficiency: null,
      totalDowntime: null,
      trs: null,
      trg: null
    };
    
    this.lastData = null;
    this.stableCounter = 0;
    this.stableSync();
  }
  
  // 🛑 PAUSE TEMPORAIRE DE LA SYNCHRONISATION
  pauseSync() {
    logger.debug('⏸️ Synchronisation en pause');
    this.stop();
    
    // Redémarrer après 30 secondes
    setTimeout(() => {
      logger.debug('▶️ Reprise de la synchronisation');
      this.startStableSync();
    }, 30000);
  }

  // 💾 SAUVEGARDE DES OBJECTIFS
  saveTargets() {
    const targets = {
      hourlyTarget: window.dashboard?.getCurrentHourlyTarget() || 2400,
      conformityTarget: document.getElementById('conformityTarget')?.value || 98,
      maxDowntime: document.getElementById('maxDowntime')?.value || 10,
      savedAt: new Date().toISOString()
    };

    localStorage.setItem('stableProductionTargets', JSON.stringify(targets));
    logger.info('💾 Objectifs sauvegardés (stable)');
  }

  // 📥 CHARGEMENT DES OBJECTIFS
  loadTargets() {
    try {
      const saved = localStorage.getItem('stableProductionTargets');
      if (saved) {
        const targets = JSON.parse(saved);
        
        // Restaurer les valeurs seulement si les champs sont vides
        Object.entries(targets).forEach(([key, value]) => {
          if (key !== 'savedAt') {
            const field = document.getElementById(key);
            if (field && !field.value) {
              field.value = value;
            }
          }
        });
        
        logger.debug('📥 Objectifs restaurés (stable)');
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

    localStorage.setItem('stableTraceability', JSON.stringify(traceability));
  }

  // 📥 CHARGEMENT DES DONNÉES SAUVEGARDÉES
  loadSavedData() {
    setTimeout(() => {
      this.loadTargets();
      
      // Charger la traçabilité
      try {
        const saved = localStorage.getItem('stableTraceability');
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

  // 💾 SAUVEGARDE EN CACHE
  saveDataToCache() {
    if (this.lastData) {
      localStorage.setItem('stableCacheData', JSON.stringify({
        data: this.lastData,
        timestamp: Date.now()
      }));
    }
  }

  // 📢 NOTIFICATION UTILISATEUR SIMPLE
  showNotification(message) {
    logger.debug('📢', message);
  }

  // 🛑 ARRÊT PROPRE
  stop() {
    if (this.syncTimer) {
      clearInterval(this.syncTimer);
      this.isRunning = false;
      
      // Nettoyer tous les timers de debounce
      this.debounceTimers.forEach(timer => clearTimeout(timer));
      this.debounceTimers.clear();
      
      logger.debug('⏹️ Connecteur stable arrêté');
    }
  }

  // 📊 STATISTIQUES
  getStats() {
    return {
      isRunning: this.isRunning,
      updateInterval: this.updateInterval,
      debounceDelay: this.debounceDelay,
      cachedValues: this.cachedValues,
      lastSync: this.lastData?.timestamp || null,
      pendingUpdates: this.debounceTimers.size
    };
  }
}

// INITIALISATION AUTOMATIQUE RETARDÉE AVEC MODE LECTURE SEULE
document.addEventListener('DOMContentLoaded', function() {
  // Attendre que tous les composants soient chargés et stables
  setTimeout(() => {
    if (typeof window.stableConnector === 'undefined') {
      window.stableConnector = new StableToolsConnector();
      logger.info('🚀 Connecteur Stable initialisé automatiquement');
      
      // Après 60 secondes, passer en mode lecture seule si très stable
      setTimeout(() => {
        if (window.stableConnector.stableCounter >= 5) {
          logger.info('📖 Mode lecture seule activé - données très stables');
          window.stableConnector.stop();
        }
      }, 60000);
    }
  }, 4000); // 4 secondes pour laisser le temps à tout de se stabiliser
});

// Export global
window.StableToolsConnector = StableToolsConnector;

logger.info('📦 Module Connecteur Stable chargé');