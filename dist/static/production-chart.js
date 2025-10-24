// ================================================================
// GRAPHIQUE PRODUCTION + TRS/TRG - VERSION RECONSTRUITE RADICAL
// ================================================================
// Ce fichier gère UNIQUEMENT le graphique de production
// Séparé du fichier principal pour éviter tout conflit

class ProductionChart {
  constructor() {
    this.chart = null;
    this.container = null;
    this.canvas = null;
    this.updateInProgress = false;
    this.lastUpdateTime = 0;
    
    console.log('🎨 ProductionChart: Initialisation...');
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
      // Réessayer après 1 seconde
      setTimeout(() => this.setup(), 1000);
      return;
    }

    // Créer le canvas
    this.createCanvas();
    
    // Initialiser le graphique avec des données vides
    this.createChart();
    
    // Écouter les événements du tableau
    this.setupTableListeners();
    
    // Charger les données initiales
    setTimeout(() => this.loadDataFromTable(), 500);
    
    console.log('✅ ProductionChart: Prêt !');
  }

  findContainer() {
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

    // Supprimer l'ancien canvas s'il existe
    const oldCanvas = this.container.querySelector('canvas');
    if (oldCanvas) {
      oldCanvas.remove();
    }

    // Créer un nouveau canvas
    this.canvas = document.createElement('canvas');
    this.canvas.id = 'productionChart';
    this.canvas.className = 'w-full h-full';
    this.canvas.style.minHeight = '400px';
    
    // Assurer que le conteneur est visible et a une hauteur
    this.container.style.minHeight = '400px';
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
    // ✅ CORRECTION BUG: Si aucune saisie (produced = 0), retourner 0 arrêt
    // Ne pas considérer ça comme un arrêt de 60min
    if (produced === 0 || produced === null || produced === undefined) {
      return 0;
    }
    
    const theoreticalRate = 40; // produits/minute
    const isPauseHour = (hour === '10:00' || hour === '17:00');
    const productionMinutes = isPauseHour ? 30 : 60;
    const expectedProduction = productionMinutes * theoreticalRate;
    
    // Calculer le temps d'arrêt basé sur la production réelle
    const downtime = Math.max(0, (expectedProduction - produced) / theoreticalRate);
    
    // Si le temps d'arrêt calculé est >= 60min, c'est probablement une heure non saisie
    // On retourne 0 pour ne pas fausser le graphique
    if (downtime >= 60) {
      return 0;
    }
    
    return downtime;
  }

  loadDataFromTable() {
    console.log('📊 Chargement données depuis le tableau...');
    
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
        
        // ✅ CORRECTION BUG: Ne pas ajouter les lignes sans saisie au graphique
        // Cela évite d'afficher des arrêts de 60min pour les heures non saisies
        if (produced === 0 && compliant === 0) {
          // Ignorer cette ligne - aucune saisie effectuée
          return;
        }
        
        const downtime = this.calculateDowntime(produced, hour);
        
        // ⬇️ CORRECTION BUG - Utiliser objectif horaire actuel
        const currentTarget = window.dashboard?.getCurrentHourlyTarget() || 2400;
        // ⬆️ FIN CORRECTION
        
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
          downtime,
          trs: Math.max(0, Math.min(100, trs)),
          trg: Math.max(0, Math.min(100, trg))
        });
      }
    });

    console.log(`📊 ${data.length} lignes extraites du tableau`);
    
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
    if (now - this.lastUpdateTime < 100) {
      console.log('⏱️ Mise à jour graphique trop fréquente, ignorée');
      return;
    }
    this.lastUpdateTime = now;

    console.log(`📈 Mise à jour graphique avec ${data.length} points`);

    // Extraire les données
    const labels = data.map(d => d.hour);
    const producedData = data.map(d => d.produced);
    const compliantData = data.map(d => d.compliant);
    // ⬇️ CORRECTION BUG - Utiliser objectif horaire actuel
    const currentTarget = window.dashboard?.getCurrentHourlyTarget() || 2400;
    const objectiveData = data.map(() => currentTarget);
    // ⬆️ FIN CORRECTION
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
    console.log('📊 Résumé:', {
      production_moyenne: (producedData.reduce((a, b) => a + b, 0) / data.length).toFixed(0),
      downtime_total: downtimeData.reduce((a, b) => a + b, 0).toFixed(0),
      trs_moyen: (trsData.reduce((a, b) => a + b, 0) / data.length).toFixed(1) + '%',
      trg_moyen: (trgData.reduce((a, b) => a + b, 0) / data.length).toFixed(1) + '%'
    });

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
        
        console.log('🔄 Jauges TRS/TRG synchronisées');
      }
    } catch (error) {
      console.error('❌ Erreur sync jauges:', error);
    }
  }

  setupTableListeners() {
    console.log('👂 Configuration écoute événements tableau...');
    
    // Écouter les changements sur tous les inputs du tableau
    document.addEventListener('input', (e) => {
      const target = e.target;
      
      // Vérifier si c'est un input du tableau de production
      if (target.matches('[data-field="quantity_produced"], [data-field="quantity_compliant"]')) {
        console.log('📝 Modification détectée dans le tableau');
        
        // Attendre un court délai avant mise à jour (debounce)
        clearTimeout(this.updateTimeout);
        this.updateTimeout = setTimeout(() => {
          this.loadDataFromTable();
        }, 200);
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
// INITIALISATION AUTOMATIQUE
// ================================================================

// Attendre que Chart.js soit chargé
function initProductionChart() {
  if (typeof Chart === 'undefined') {
    console.log('⏳ Attente chargement Chart.js...');
    setTimeout(initProductionChart, 100);
    return;
  }

  console.log('🚀 Initialisation ProductionChart...');
  window.productionChart = new ProductionChart();
}

// Lancer l'initialisation
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initProductionChart);
} else {
  initProductionChart();
}

// Exporter pour accès global
window.ProductionChart = ProductionChart;

// ================================================================
// 🆕 FONCTION GLOBALE: MISE À JOUR OBJECTIF DU GRAPHIQUE
// ================================================================

/**
 * Met à jour UNIQUEMENT le dataset 'Objectif' (index 2) du graphique.
 * @param {number|string} newObjectiveValue La nouvelle valeur de l'objectif horaire.
 */
function updateChartObjectiveDataset(newObjectiveValue) {
  console.log(`📈 [Chart] Tentative MAJ Objectif Graphique -> ${newObjectiveValue}`);

  // Vérifier si l'instance globale du graphique est prête
  if (!window.productionChart) {
    console.warn("📈 [Chart] Instance ProductionChart (window.productionChart) non prête.");
    return; 
  }

  // Accéder à l'instance Chart.js via window.productionChart.chart
  const chartInstance = window.productionChart.chart;
  
  if (!chartInstance) {
    console.warn("📈 [Chart] Instance Chart.js (window.productionChart.chart) non prête.");
    return;
  }

  const objectiveDatasetIndex = 2; // L'index du dataset 'Objectif Théorique'

  if (chartInstance.data && chartInstance.data.datasets && chartInstance.data.datasets[objectiveDatasetIndex]) {
    try {
      const numericValue = parseFloat(newObjectiveValue) || 2400;

      // Créer le nouveau tableau de données (ligne droite)
      const newObjectiveData = Array(chartInstance.data.labels.length).fill(numericValue);

      // Mettre à jour les données
      chartInstance.data.datasets[objectiveDatasetIndex].data = newObjectiveData;

      // Redessiner sans animation
      chartInstance.update('none'); 

      console.log(`✅ [Chart] Dataset Objectif mis à jour : ${numericValue}`);
    } catch (error) {
      console.error('📈 [Chart] Erreur MAJ dataset Objectif :', error);
    }
  } else {
    console.warn(`📈 [Chart] Dataset Objectif (index ${objectiveDatasetIndex}) non trouvé.`);
  }
}

// Rendre la fonction accessible globalement
window.updateChartObjectiveDataset = updateChartObjectiveDataset;

console.log('✅ Module production-chart.js chargé (avec updateChartObjectiveDataset).');
