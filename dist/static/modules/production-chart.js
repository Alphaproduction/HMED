/**
 * 📊 PRODUCTION CHART MODULE ES6
 * Graphique de production avec Chart.js
 * - Production réelle vs conforme vs objectif
 * - Temps d'arrêt par heure
 * - TRS/TRG calculés et affichés
 * - Synchronisation avec jauges dashboard
 */

const CONFIG = {
  VERSION: '2.0',
  UPDATE_DEBOUNCE: 200,      // ms - Délai avant mise à jour après input
  ANTI_OSCILLATION: 100,     // ms - Temps minimum entre updates
  CHART_RETRY_DELAY: 100,    // ms - Délai retry si Chart.js pas chargé
  SETUP_RETRY_DELAY: 1000,   // ms - Délai retry si container pas trouvé
  INITIAL_LOAD_DELAY: 500,   // ms - Délai chargement initial données
  MIN_CANVAS_HEIGHT: 400,    // px - Hauteur minimum canvas
  THEORETICAL_RATE: 40,      // unités/minute
  DEBUG: false
};

// ================================================================
// CLASSE PRINCIPALE: ProductionChart
// ================================================================

class ProductionChart {
  constructor(canvasId = 'productionChart') {
    this.canvasId = canvasId;
    this.chart = null;
    this.container = null;
    this.canvas = null;
    this.updateInProgress = false;
    this.lastUpdateTime = 0;
    this.updateTimeout = null;
    
    console.log(`🎨 ProductionChart: Initialisation (canvas: ${canvasId})...`);
    this.init();
  }

  init() {
    // Attendre que le DOM soit chargé
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', () => this.setup());
    } else {
      this.setup();
    }
  }

  setup() {
    console.log('🎨 ProductionChart: Setup...');
    
    // Trouver le conteneur du graphique
    this.findContainer();
    
    if (!this.container) {
      console.error('❌ Conteneur du graphique non trouvé');
      // Réessayer après délai
      setTimeout(() => this.setup(), CONFIG.SETUP_RETRY_DELAY);
      return;
    }

    // Créer le canvas
    this.createCanvas();
    
    // Initialiser le graphique avec des données vides
    this.createChart();
    
    // Écouter les événements du tableau
    this.setupTableListeners();
    
// Charger les données initiales (sauf en mode fullscreen/détaché)
    if (this.canvasId === 'productionChart') {
      setTimeout(() => this.loadDataFromTable(), CONFIG.INITIAL_LOAD_DELAY);
    } else {
      console.log('📊 Mode fullscreen/détaché : pas de chargement initial depuis tableau');
    }
    
    console.log('✅ ProductionChart: Prêt !');
  }

findContainer() {
    // Pour les modes fullscreen/détaché, le canvas existe déjà
    if (this.canvasId !== 'productionChart') {
      const canvas = document.getElementById(this.canvasId);
      if (canvas) {
        this.container = canvas.parentElement;
        console.log(`📦 Conteneur trouvé pour ${this.canvasId}`);
        return;
      }
    }
    
    // Chercher le conteneur du graphique dans plusieurs emplacements possibles
    const selectors = [
      '#chartContainer',
      '.chart-container',
      '[data-chart="production"]'
    ];

    for (const selector of selectors) {
      this.container = document.querySelector(selector);
      if (this.container) {
        console.log(`📦 Conteneur trouvé: ${selector}`);
        return;
      }
    }

    // Si aucun conteneur spécifique, créer un conteneur après le tableau
    const tableSection = document.getElementById('tableSection');
    if (tableSection) {
      // Chercher une section graphique existante
      let chartSection = tableSection.nextElementSibling;
      while (chartSection && !chartSection.classList.contains('chart-container')) {
        chartSection = chartSection.nextElementSibling;
      }

      if (chartSection) {
        this.container = chartSection.querySelector('.relative') || chartSection;
        console.log('📦 Conteneur trouvé après le tableau');
      }
    }
  }

createCanvas() {
    if (!this.container) return;

    // Chercher d'abord si le canvas existe déjà (cas détaché/fullscreen)
    this.canvas = document.getElementById(this.canvasId);
    
    if (this.canvas) {
      console.log('✅ Canvas existant trouvé:', this.canvasId);
      return; // Canvas déjà présent, ne rien faire
    }

    // Mode normal : créer un nouveau canvas
    // Supprimer l'ancien canvas s'il existe
    const oldCanvas = this.container.querySelector('canvas');
    if (oldCanvas) {
      oldCanvas.remove();
    }

    // Créer le canvas
    this.canvas = document.createElement('canvas');
    this.canvas.id = this.canvasId;
    this.canvas.className = 'w-full h-full';
    this.canvas.style.minHeight = CONFIG.MIN_CANVAS_HEIGHT + 'px';
    this.container.appendChild(this.canvas);
    console.log('✅ Canvas créé:', this.canvasId);
  }
    
    // Assurer que le conteneur est visible et a une hauteur
    this.container.style.minHeight = CONFIG.MIN_CANVAS_HEIGHT + 'px';
    this.container.style.position = 'relative';
    
    this.container.appendChild(this.canvas);
    
    console.log('🎨 Canvas créé:', this.canvas.id);
  }

  createChart() {
    if (!this.canvas) {
      console.error('❌ Canvas non disponible');
      return;
    }

    // Détruire l'ancien graphique s'il existe
    if (this.chart) {
      this.chart.destroy();
      this.chart = null;
    }

    try {
      const ctx = this.canvas.getContext('2d');
      
      this.chart = new Chart(ctx, {
        type: 'line',
        data: {
          labels: [],
          datasets: [
            {
              label: 'Production Réelle',
              data: [],
              borderColor: 'rgb(59, 130, 246)',
              backgroundColor: 'rgba(59, 130, 246, 0.1)',
              tension: 0.3,
              borderWidth: 3,
              pointRadius: 4,
              pointHoverRadius: 6,
              yAxisID: 'y'
            },
            {
              label: 'Production Conforme',
              data: [],
              borderColor: 'rgb(34, 197, 94)',
              backgroundColor: 'rgba(34, 197, 94, 0.1)',
              tension: 0.3,
              borderWidth: 3,
              pointRadius: 4,
              pointHoverRadius: 6,
              yAxisID: 'y'
            },
            {
              label: 'Objectif Théorique',
              data: [],
              borderColor: 'rgb(156, 163, 175)',
              backgroundColor: 'transparent',
              borderDash: [5, 5],
              tension: 0,
              borderWidth: 2,
              pointRadius: 0,
              yAxisID: 'y'
            },
            {
              label: '🟠 Temps d\'Arrêt (min)',
              data: [],
              borderColor: 'rgb(249, 115, 22)',
              backgroundColor: 'rgba(249, 115, 22, 0.2)',
              tension: 0.4,
              borderWidth: 3,
              pointRadius: 5,
              pointHoverRadius: 8,
              pointBackgroundColor: 'rgb(249, 115, 22)',
              pointBorderColor: '#fff',
              pointBorderWidth: 2,
              yAxisID: 'y1',
              fill: true
            },
            {
              label: 'TRS (%)',
              data: [],
              borderColor: 'rgb(168, 85, 247)',
              backgroundColor: 'rgba(168, 85, 247, 0.1)',
              tension: 0.3,
              borderWidth: 2,
              pointRadius: 3,
              pointHoverRadius: 6,
              yAxisID: 'y2'
            },
            {
              label: 'TRG (%)',
              data: [],
              borderColor: 'rgb(236, 72, 153)',
              backgroundColor: 'rgba(236, 72, 153, 0.1)',
              tension: 0.3,
              borderWidth: 2,
              pointRadius: 3,
              pointHoverRadius: 6,
              borderDash: [3, 3],
              yAxisID: 'y2',
              hidden: true // Masqué par défaut
            }
          ]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          animation: {
            duration: 300,
            easing: 'easeInOutQuart'
          },
          interaction: {
            intersect: false,
            mode: 'index'
          },
          scales: {
            y: {
              type: 'linear',
              display: true,
              position: 'left',
              beginAtZero: true,
              title: {
                display: true,
                text: 'Production (unités)',
                font: { size: 14, weight: 'bold' },
                color: '#374151'
              },
              grid: { color: 'rgba(156, 163, 175, 0.2)' },
              ticks: {
                font: { size: 12 },
                color: '#6B7280'
              }
            },
            y1: {
              type: 'linear',
              display: true,
              position: 'right',
              beginAtZero: true,
              max: 60,
              title: {
                display: true,
                text: 'Temps Arrêt (min)',
                font: { size: 12, weight: 'bold' },
                color: 'rgb(249, 115, 22)'
              },
              grid: { drawOnChartArea: false },
              ticks: {
                font: { size: 11 },
                color: 'rgb(249, 115, 22)'
              }
            },
            y2: {
              type: 'linear',
              display: false, // Masqué pour éviter surcharge
              position: 'right',
              beginAtZero: true,
              max: 100
            },
            x: {
              grid: { color: 'rgba(156, 163, 175, 0.2)' },
              title: {
                display: true,
                text: 'Heure de Production',
                font: { size: 14, weight: 'bold' },
                color: '#374151'
              },
              ticks: {
                font: { size: 12 },
                color: '#6B7280'
              }
            }
          },
          plugins: {
            legend: {
              position: 'top',
              labels: {
                padding: 20,
                font: { size: 13, weight: '500' },
                usePointStyle: true,
                pointStyle: 'line'
              }
            },
            tooltip: {
              backgroundColor: 'rgba(17, 24, 39, 0.95)',
              titleColor: '#F9FAFB',
              bodyColor: '#F9FAFB',
              borderColor: 'rgba(156, 163, 175, 0.2)',
              borderWidth: 1,
              titleFont: { size: 14, weight: 'bold' },
              bodyFont: { size: 13 },
              padding: 12,
              cornerRadius: 8,
              displayColors: true
            }
          }
        }
      });

      console.log('✅ Graphique Chart.js créé avec succès');
      
      // Forcer un premier rendu
      this.chart.update('none');
      
    } catch (error) {
      console.error('❌ Erreur création graphique:', error);
    }
  }

  calculateDowntime(produced, hour) {
    // Cette fonction est appelée uniquement pour les heures AVEC saisie
    // Pour les heures SANS saisie, on retourne directement 0 dans loadDataFromTable()
    
    const isPauseHour = (hour === '10:00' || hour === '17:00');
    const productionMinutes = isPauseHour ? 30 : 60;
    const expectedProduction = productionMinutes * CONFIG.THEORETICAL_RATE;
    
    // Calculer le temps d'arrêt basé sur la production réelle
    const downtime = Math.max(0, (expectedProduction - produced) / CONFIG.THEORETICAL_RATE);
    
    return downtime;
  }

  loadDataFromTable() {
    if (CONFIG.DEBUG) console.log('📊 Chargement données depuis le tableau...');
    
    // Trouver le tbody du tableau
    const tbody = document.getElementById('productionTableBody');
    if (!tbody) {
      // Silencieux - tableau pas encore chargé au démarrage
      return;
    }

    const rows = tbody.querySelectorAll('tr[data-hour]');
    if (rows.length === 0) {
      // Silencieux au chargement initial - normal si le tableau est vide
      return;
    }

    const data = [];
    
    rows.forEach(row => {
      const hour = row.dataset.hour;
      const team = parseInt(row.dataset.team);
      
      const producedInput = row.querySelector('[data-field="quantity_produced"]');
      const compliantInput = row.querySelector('[data-field="quantity_compliant"]');
      
      if (hour && producedInput && compliantInput) {
        const produced = parseInt(producedInput.value) || 0;
        const compliant = parseInt(compliantInput.value) || 0;
        
        // ✅ LOGIQUE CRITIQUE: Afficher TOUTES les heures de l'équipe
        // Si pas de saisie (produced=0 ET compliant=0), afficher avec arrêt=0
        const downtime = (produced === 0 && compliant === 0) ? 0 : this.calculateDowntime(produced, hour);
        
        // Utiliser objectif horaire actuel
        const currentTarget = window.dashboard?.getCurrentHourlyTarget() || 2400;
        
        // Calcul TRS
        const availability = Math.max(0, (60 - downtime) / 60 * 100);
        const performance = produced > 0 ? (produced / currentTarget) * 100 : 0;
        const quality = produced > 0 ? (compliant / produced) * 100 : 100;
        const trs = (availability * performance * quality) / 10000;
        
        // Calcul TRG
        const globalPerformance = produced > 0 ? (produced / currentTarget) * 100 : 0;
        const trg = (globalPerformance * quality) / 100;
        
        data.push({
          hour,
          team,
          produced,
          compliant,
          downtime,  // 0 si pas de saisie, calculé sinon
          trs: Math.max(0, Math.min(100, trs)),
          trg: Math.max(0, Math.min(100, trg))
        });
      }
    });

    if (CONFIG.DEBUG) console.log(`📊 ${data.length} lignes extraites du tableau`);
    
    if (data.length > 0) {
      this.updateChartData(data);
    }
  }

  updateChartData(data) {
    if (!this.chart) {
      console.warn('⚠️ Graphique non initialisé');
      return;
    }

    // Anti-oscillation : limiter la fréquence de mise à jour
    const now = Date.now();
    if (now - this.lastUpdateTime < CONFIG.ANTI_OSCILLATION) {
      if (CONFIG.DEBUG) console.log('⏱️ Mise à jour graphique trop fréquente, ignorée');
      return;
    }
    this.lastUpdateTime = now;

    console.log(`📈 Mise à jour graphique avec ${data.length} points`);

    // Extraire les données
    const labels = data.map(d => d.hour);
    const producedData = data.map(d => d.produced);
    const compliantData = data.map(d => d.compliant);
    const currentTarget = window.dashboard?.getCurrentHourlyTarget() || 2400;
    const objectiveData = data.map(() => currentTarget);
    const downtimeData = data.map(d => d.downtime);
    const trsData = data.map(d => d.trs);
    const trgData = data.map(d => d.trg);

    // Mettre à jour les données du graphique
    this.chart.data.labels = labels;
    this.chart.data.datasets[0].data = producedData;
    this.chart.data.datasets[1].data = compliantData;
    this.chart.data.datasets[2].data = objectiveData;
    this.chart.data.datasets[3].data = downtimeData;
    this.chart.data.datasets[4].data = trsData;
    this.chart.data.datasets[5].data = trgData;

    // Mise à jour sans animation pour éviter les saccades
    this.chart.update('none');

    console.log('✅ Graphique mis à jour');
    if (CONFIG.DEBUG) {
      console.log('📊 Résumé:', {
        production_moyenne: (producedData.reduce((a, b) => a + b, 0) / data.length).toFixed(0),
        downtime_total: downtimeData.reduce((a, b) => a + b, 0).toFixed(0),
        trs_moyen: (trsData.reduce((a, b) => a + b, 0) / data.length).toFixed(1) + '%',
        trg_moyen: (trgData.reduce((a, b) => a + b, 0) / data.length).toFixed(1) + '%'
      });
    }

    // Synchroniser les jauges TRS/TRG
    this.syncGauges(trsData, trgData);
  }

  syncGauges(trsData, trgData) {
    if (!window.trsManager) return;

    try {
      // Recalculer depuis le tableau pour cohérence totale
      const metrics = window.trsManager.calculateMetricsFromTable();
      
      if (metrics) {
        window.trsManager.trsValue = metrics.trs;
        window.trsManager.trgValue = metrics.trg;
        window.trsManager.availability = metrics.availability;
        window.trsManager.performance = metrics.performance;
        window.trsManager.quality = metrics.quality;
        window.trsManager.updateGauges();
        
        if (CONFIG.DEBUG) console.log('🔄 Jauges TRS/TRG synchronisées');
      }
    } catch (error) {
      console.error('❌ Erreur sync jauges:', error);
    }
  }

setupTableListeners() {
    // En mode fullscreen/détaché, ne pas écouter le tableau (pas de tableau présent)
    if (this.canvasId !== 'productionChart') {
      console.log('👂 Mode fullscreen/détaché : pas d\'écoute tableau');
      return;
    }
    
    console.log('👂 Configuration écoute événements tableau...');
    
    // Écouter les changements sur tous les inputs du tableau
    document.addEventListener('input', (e) => {
      const target = e.target;
      
      // Vérifier si c'est un input du tableau de production
      if (target.matches('[data-field="quantity_produced"], [data-field="quantity_compliant"]')) {
        if (CONFIG.DEBUG) console.log('📝 Modification détectée dans le tableau');
        
        // Attendre un court délai avant mise à jour (debounce)
        clearTimeout(this.updateTimeout);
        this.updateTimeout = setTimeout(() => {
          this.loadDataFromTable();
        }, CONFIG.UPDATE_DEBOUNCE);
      }
    });

    // Écouter le bouton "Actualiser Données"
    const updateBtn = document.getElementById('updateDataBtn');
    if (updateBtn) {
      updateBtn.addEventListener('click', () => {
        console.log('🔄 Actualisation manuelle demandée');
        this.loadDataFromTable();
      });
    }

    console.log('✅ Écoute événements configurée');
  }

  /**
   * Met à jour UNIQUEMENT le dataset 'Objectif' (index 2) du graphique.
   */
  updateObjectiveDataset(newObjectiveValue) {
    if (!this.chart) {
      console.warn("📈 [Chart] Instance Chart.js non prête.");
      return;
    }

    const objectiveDatasetIndex = 2;

    if (this.chart.data && this.chart.data.datasets && this.chart.data.datasets[objectiveDatasetIndex]) {
      try {
        const numericValue = parseFloat(newObjectiveValue) || 2400;
        const newObjectiveData = Array(this.chart.data.labels.length).fill(numericValue);
        
        this.chart.data.datasets[objectiveDatasetIndex].data = newObjectiveData;
        this.chart.update('none');
        
        console.log(`✅ [Chart] Dataset Objectif mis à jour : ${numericValue}`);
      } catch (error) {
        console.error('📈 [Chart] Erreur MAJ dataset Objectif :', error);
      }
    } else {
      console.warn(`📈 [Chart] Dataset Objectif (index ${objectiveDatasetIndex}) non trouvé.`);
    }
  }

/**
   * 🖥️ Sauvegarde les données dans localStorage pour synchronisation
   */
  saveDataToStorage() {
    try {
      if (this.chart && this.chart.data) {
        const data = this.chart.data.labels.map((label, index) => ({
          hour: label,
          production: this.chart.data.datasets[0].data[index],
          compliant: this.chart.data.datasets[1].data[index],
          objective: this.chart.data.datasets[2].data[index],
          downtime: this.chart.data.datasets[3].data[index],
          trs: this.chart.data.datasets[4].data[index],
          trg: this.chart.data.datasets[5].data[index]
        }));
        
        localStorage.setItem('productionChartData', JSON.stringify(data));
        localStorage.setItem('productionChartLastUpdate', Date.now().toString());
      }
    } catch (error) {
      console.error('❌ Erreur sauvegarde données:', error);
    }
  }

  destroy() {
    if (this.chart) {
      this.chart.destroy();
      this.chart = null;
    }
    if (this.canvas) {
      this.canvas.remove();
      this.canvas = null;
    }
    console.log('🗑️ ProductionChart détruit');
  }
}

// ================================================================
// FONCTIONS GLOBALES : PLEIN ÉCRAN ET DÉTACHEMENT
// ================================================================

let fullscreenChartInstance = null;

/**
 * 🖥️ Ouvre le graphique en mode plein écran
 */
function openFullscreen() {
  console.log('🖥️ Ouverture mode plein écran...');
  
  const modal = document.getElementById('chartFullscreenModal');
  if (!modal) {
    console.error('❌ Modal fullscreen non trouvé');
    return;
  }
  
  // Afficher le modal
  modal.classList.remove('hidden');
  
  // Attendre que le modal soit visible et le DOM mis à jour
  setTimeout(async () => {
    try {
      await waitForChartJS();
      
      const canvas = document.getElementById('productionChartFullscreen');
      if (!canvas) {
        console.error('❌ Canvas fullscreen non trouvé');
        return;
      }
      
      console.log('✅ Canvas fullscreen trouvé, création instance...');
      
      // Créer l'instance avec le canvasId
      fullscreenChartInstance = new ProductionChart('productionChartFullscreen');
      
      // Attendre que l'instance soit prête
      setTimeout(() => {
        // Copier les données du graphique principal
        if (window.productionChart && window.productionChart.chart && fullscreenChartInstance && fullscreenChartInstance.chart) {
          console.log('📊 Copie des données du graphique principal...');
          
          const mainChart = window.productionChart.chart;
          const fullscreenChart = fullscreenChartInstance.chart;
          
          // Copier les labels (heures)
          fullscreenChart.data.labels = [...mainChart.data.labels];
          
          // Copier chaque dataset
          mainChart.data.datasets.forEach((dataset, index) => {
            if (fullscreenChart.data.datasets[index]) {
              fullscreenChart.data.datasets[index].data = [...dataset.data];
            }
          });
          
          // Mettre à jour le graphique
          fullscreenChart.update('none'); // 'none' = pas d'animation
          
          console.log('✅ Données copiées:', fullscreenChart.data.labels.length, 'points');
        }
        
        // Event listeners pour les toggles fullscreen
        setupFullscreenToggles();
      }, 300);
      
    } catch (error) {
      console.error('❌ Erreur création graphique fullscreen:', error);
    }
  }, 150);
}

/**
 * 🖥️ Ferme le mode plein écran
 */
function closeFullscreen() {
  console.log('🖥️ Fermeture mode plein écran...');
  
  const modal = document.getElementById('chartFullscreenModal');
  if (modal) {
    modal.classList.add('hidden');
  }
  
  // Détruire l'instance
  if (fullscreenChartInstance) {
    fullscreenChartInstance.destroy();
    fullscreenChartInstance = null;
  }
}

/**
 * 🪟 Ouvre le graphique dans une fenêtre détachée
 */
function openDetached() {
  console.log('🪟 Ouverture fenêtre détachée...');
  
  // Sauvegarder les données actuelles dans localStorage
  if (window.productionChart) {
    window.productionChart.saveDataToStorage();
  }
  
  // Ouvrir la fenêtre popup
  const width = 1200;
  const height = 800;
  const left = (screen.width - width) / 2;
  const top = (screen.height - height) / 2;
  
  const features = `width=${width},height=${height},left=${left},top=${top},resizable=yes,scrollbars=no`;
  const popup = window.open('/chart-detached', 'ChartDetached', features);
  
  if (popup) {
    console.log('✅ Fenêtre détachée ouverte');
  } else {
    console.error('❌ Impossible d\'ouvrir la fenêtre (popup bloqué?)');
    alert('⚠️ Les popups sont bloqués. Autorisez les fenêtres popup pour cette fonctionnalité.');
  }
}

/**
 * 🎛️ Configure les event listeners pour les toggles fullscreen
 */
function setupFullscreenToggles() {
  document.querySelectorAll('.chart-toggle-fullscreen').forEach((checkbox) => {
    checkbox.addEventListener('change', (e) => {
      const datasetIndex = parseInt(e.target.dataset.dataset);
      const isVisible = e.target.checked;
      
      if (fullscreenChartInstance && fullscreenChartInstance.chart) {
        fullscreenChartInstance.chart.setDatasetVisibility(datasetIndex, isVisible);
        fullscreenChartInstance.chart.update();
      }
    });
  });
}

// ================================================================
// FONCTION D'INITIALISATION
// ================================================================

function waitForChartJS() {
  return new Promise((resolve) => {
    if (typeof Chart !== 'undefined') {
      resolve();
      return;
    }

    console.log('⏳ Attente chargement Chart.js...');
    const checkInterval = setInterval(() => {
      if (typeof Chart !== 'undefined') {
        clearInterval(checkInterval);
        resolve();
      }
    }, CONFIG.CHART_RETRY_DELAY);
  });
}

export async function initProductionChart() {
  console.log('🚀 Initialisation ProductionChart Module ES6...');
  
  // Attendre que Chart.js soit chargé
  await waitForChartJS();
  
  console.log('✅ Chart.js détecté, création instance ProductionChart');
  const chartInstance = new ProductionChart();
  
  // Exposer globalement pour backward compatibility
  window.productionChart = chartInstance;
  window.ProductionChart = ProductionChart;
  
// Fonction globale pour mise à jour objectif (backward compatibility)
  window.updateChartObjectiveDataset = function(newObjectiveValue) {
    console.log(`📈 [Chart] Tentative MAJ Objectif Graphique -> ${newObjectiveValue}`);
    
    if (window.productionChart && window.productionChart.updateObjectiveDataset) {
      window.productionChart.updateObjectiveDataset(newObjectiveValue);
    } else {
      console.warn("📈 [Chart] Instance ProductionChart non prête.");
    }
  };
  
  // Event listeners pour les boutons plein écran et détachement
  const expandBtn = document.getElementById('expandChartBtn');
  if (expandBtn) {
    expandBtn.addEventListener('click', openFullscreen);
    console.log('✅ Bouton plein écran configuré');
  }
  
  const detachBtn = document.getElementById('detachChartBtn');
  if (detachBtn) {
    detachBtn.addEventListener('click', openDetached);
    console.log('✅ Bouton détacher configuré');
  }
  
  const closeFullscreenBtn = document.getElementById('closeFullscreenBtn');
  if (closeFullscreenBtn) {
    closeFullscreenBtn.addEventListener('click', closeFullscreen);
    console.log('✅ Bouton fermer fullscreen configuré');
  }
  
  // Sauvegarder automatiquement les données toutes les 2 secondes
  setInterval(() => {
    if (window.productionChart) {
      window.productionChart.saveDataToStorage();
    }
  }, 2000);
  
  console.log('✅ ProductionChart Module initialisé');
  
  return chartInstance;
}

// ================================================================
// EXPORT API
// ================================================================

export const productionChartAPI = {
  init: initProductionChart,
  ProductionChart: ProductionChart,
  openFullscreen: openFullscreen,
  closeFullscreen: closeFullscreen,
  openDetached: openDetached,
  config: CONFIG
};
