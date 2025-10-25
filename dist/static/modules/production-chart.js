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
              type: 'category', // ✅ v1.4.31: Force category type to prevent Chart.js from parsing labels as numeric/time values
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
    
    // ✅ CORRECTION CRITIQUE: Utiliser l'objectif horaire dynamique au lieu de CONFIG.THEORETICAL_RATE fixe
    const currentTarget = window.dashboard?.getCurrentHourlyTarget() || 2400;
    const theoreticalRate = currentTarget / 60; // Taux par minute DYNAMIQUE
    
    // v1.4.28: Support nouveau format HHh-HHh
    const isPauseHour = (hour === '10:00' || hour === '17:00' || hour === '10h-11h' || hour === '17h-18h');
    const productionMinutes = isPauseHour ? 30 : 60;
    const expectedProduction = productionMinutes * theoreticalRate;
    
    // Calculer le temps d'arrêt basé sur la production réelle
    const downtime = Math.max(0, (expectedProduction - produced) / theoreticalRate);
    
    console.log(`📊 [calculateDowntime] ${hour}: Produit=${produced}, Attendu=${expectedProduction.toFixed(0)}, Arrêt=${downtime.toFixed(1)}min (objectif=${currentTarget}/h)`);
    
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

    // ✅ CORRECTION CRITIQUE: Ajuster l'échelle de l'axe y1 (arrêts) en fonction de l'objectif
    // Pour que 60 minutes corresponde visuellement à l'objectif horaire sur l'axe y
    // Formule: max_y1 = 60 * (max_y / currentTarget)
    // Si objectif = 1000, max_y sera ~1200, donc max_y1 = 60 * 1.2 = 72
    // Cela fait que 60min est à la même hauteur visuelle que l'objectif
    const maxProduction = Math.max(...producedData, currentTarget) * 1.1; // +10% de marge
    const downtimeScale = (maxProduction / currentTarget) * 60;
    
    console.log(`📊 [Échelle dynamique] Objectif=${currentTarget}, MaxProd=${maxProduction.toFixed(0)}, ÉchelleArrêts=${downtimeScale.toFixed(1)}min`);

    // Mettre à jour l'échelle de l'axe y1 dynamiquement
    this.chart.options.scales.y1.max = Math.ceil(downtimeScale / 10) * 10; // Arrondir à 10 sup
    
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
          produced: this.chart.data.datasets[0].data[index] || 0,
          compliant: this.chart.data.datasets[1].data[index] || 0,
          objective: this.chart.data.datasets[2].data[index] || 0,
          downtime: this.chart.data.datasets[3].data[index] || 0,
          trs: this.chart.data.datasets[4].data[index] || 0,
          trg: this.chart.data.datasets[5].data[index] || 0
        }));
        
        localStorage.setItem('productionChartData', JSON.stringify(data));
        localStorage.setItem('productionChartLastUpdate', Date.now().toString());
        console.log('💾 Données sauvegardées dans localStorage:', data.length, 'points');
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
    // Ne pas supprimer le canvas du DOM si c'est le canvas fullscreen
    // car il est défini dans le HTML et doit persister
    if (this.canvas && this.canvas.id !== 'productionChartFullscreen') {
      this.canvas.remove();
    }
    this.canvas = null;
    console.log('🗑️ ProductionChart détruit (canvas conservé si fullscreen)');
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
  
  // Détruire toute instance existante avant de créer une nouvelle
  if (fullscreenChartInstance) {
    console.log('🧹 Nettoyage de l\'instance fullscreen existante...');
    fullscreenChartInstance.destroy();
    fullscreenChartInstance = null;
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
        console.log('🔍 Recherche du modal dans le DOM:', !!document.getElementById('chartFullscreenModal'));
        console.log('🔍 État du modal:', modal.classList.contains('hidden') ? 'caché' : 'visible');
        return;
      }
      
      console.log('✅ Canvas fullscreen trouvé, création instance...');
      
      // Créer l'instance avec le canvasId
      fullscreenChartInstance = new ProductionChart('productionChartFullscreen');
      
      // Attendre que l'instance soit prête
      setTimeout(() => {
        // Copier les données du graphique principal
        console.log('🔍 Vérification window.productionChart:', !!window.productionChart);
        console.log('🔍 Vérification chart principal:', !!(window.productionChart && window.productionChart.chart));
        console.log('🔍 Vérification fullscreenChartInstance:', !!fullscreenChartInstance);
        console.log('🔍 Vérification chart fullscreen:', !!(fullscreenChartInstance && fullscreenChartInstance.chart));
        
        if (window.productionChart && window.productionChart.chart && fullscreenChartInstance && fullscreenChartInstance.chart) {
          console.log('📊 Copie des données du graphique principal...');
          
          const mainChart = window.productionChart.chart;
          const fullscreenChart = fullscreenChartInstance.chart;
          
          console.log('📊 Données graphique principal - Labels:', mainChart.data.labels.length);
          console.log('📊 Données graphique principal - Datasets:', mainChart.data.datasets.map((d, i) => `${i}:${d.data.length}`));
          
          // Copier les labels (heures)
          fullscreenChart.data.labels = [...mainChart.data.labels];
          console.log('📊 Labels copiés:', fullscreenChart.data.labels);
          
          // Copier chaque dataset
          mainChart.data.datasets.forEach((dataset, index) => {
            if (fullscreenChart.data.datasets[index]) {
              fullscreenChart.data.datasets[index].data = [...dataset.data];
              console.log(`📊 Dataset ${index} (${dataset.label}) copié:`, dataset.data.length, 'points');
            }
          });
          
          // ✅ CORRECTION v1.4.11: Forcer le resize du graphique pour adaptation écran
          // Appliquer d'abord la correction Y1 dynamique
          const currentTarget = window.dashboard?.getCurrentHourlyTarget() || 2400;
          const producedData = fullscreenChart.data.datasets[0].data;
          const maxProduction = Math.max(...producedData, currentTarget) * 1.1;
          const downtimeScale = (maxProduction / currentTarget) * 60;
          fullscreenChart.options.scales.y1.max = Math.ceil(downtimeScale / 10) * 10;
          
          console.log(`📊 [Fullscreen - Échelle dynamique] Objectif=${currentTarget}, MaxProd=${maxProduction.toFixed(0)}, Y1Max=${fullscreenChart.options.scales.y1.max}`);
          
          // Forcer la mise à jour avec resize
          fullscreenChart.resize();
          fullscreenChart.update('active');
          
          // Second resize après un court délai pour garantir adaptation
          setTimeout(() => {
            if (fullscreenChart) {
              fullscreenChart.resize();
              console.log('✅ Graphique fullscreen resize forcé - dimensions finales');
            }
          }, 100);
          
          console.log('✅ Données copiées et graphique mis à jour:', fullscreenChart.data.labels.length, 'points');
          console.log('📊 Chart fullscreen datasets:', fullscreenChart.data.datasets.map(d => d.data.length));
        } else {
          console.error('❌ Impossible de copier les données - Une des instances est manquante');
          if (!window.productionChart) console.error('  → window.productionChart manquant');
          if (window.productionChart && !window.productionChart.chart) console.error('  → window.productionChart.chart manquant');
          if (!fullscreenChartInstance) console.error('  → fullscreenChartInstance manquant');
          if (fullscreenChartInstance && !fullscreenChartInstance.chart) console.error('  → fullscreenChartInstance.chart manquant');
        }
        
        // Event listeners pour les toggles fullscreen
        setupFullscreenToggles();
      }, 500);
      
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
  
  // Détruire l'instance AVANT de cacher le modal
  if (fullscreenChartInstance) {
    console.log('🧹 Destruction de l\'instance fullscreen...');
    fullscreenChartInstance.destroy();
    fullscreenChartInstance = null;
  }
  
  const modal = document.getElementById('chartFullscreenModal');
  if (modal) {
    modal.classList.add('hidden');
    console.log('✅ Modal fullscreen caché');
  }
}

/**
 * 🪟 NOUVELLE FONCTION: Ouvre le graphique dans une fenêtre détachée
 * 
 * Architecture:
 * 1. Vérifie que les données du graphique principal existent
 * 2. Clone le graphique principal dans une nouvelle fenêtre popup
 * 3. Synchronise les données en temps réel via BroadcastChannel
 * 4. Gère la fermeture propre de la fenêtre
 */
let detachedWindow = null;
let detachedChannel = null;

function openDetached() {
  console.log('🪟 [DÉTACHEMENT] Initialisation...');
  
  // Vérifier que le graphique principal existe
  if (!window.productionChart || !window.productionChart.chart) {
    console.error('❌ [DÉTACHEMENT] Graphique principal non disponible');
    alert('⚠️ Le graphique principal n\'est pas encore chargé. Veuillez patienter.');
    return;
  }
  
  // Fermer la fenêtre existante si elle est ouverte
  if (detachedWindow && !detachedWindow.closed) {
    console.log('🔄 [DÉTACHEMENT] Fermeture de la fenêtre existante');
    detachedWindow.close();
  }
  
  // Configuration de la fenêtre popup - Maximiser l'espace disponible
  const width = Math.min(screen.availWidth - 100, 1600);
  const height = Math.min(screen.availHeight - 100, 1000);
  const left = Math.max(0, (screen.width - width) / 2);
  const top = Math.max(0, (screen.height - height) / 2);
  
  const features = [
    `width=${width}`,
    `height=${height}`,
    `left=${left}`,
    `top=${top}`,
    'resizable=yes',
    'scrollbars=no',
    'menubar=no',
    'toolbar=no',
    'location=no',
    'status=yes'
  ].join(',');
  
  console.log('🚀 [DÉTACHEMENT] Ouverture de la fenêtre popup...');
  
  // Ouvrir la popup
  detachedWindow = window.open('', 'GraphiqueDetache', features);
  
  if (!detachedWindow) {
    console.error('❌ [DÉTACHEMENT] Popup bloquée par le navigateur');
    alert('⚠️ Les popups sont bloquées.\n\nVeuillez autoriser les fenêtres popup pour ce site dans les paramètres de votre navigateur.');
    return;
  }
  
  // Construire le contenu HTML de la fenêtre détachée
  buildDetachedWindow(detachedWindow);
  
  // Initialiser le canal de communication
  setupBroadcastChannel();
  
  // Envoyer les données initiales
  sendInitialData();
  
  console.log('✅ [DÉTACHEMENT] Fenêtre détachée créée avec succès');
}

/**
 * 🏗️ Construit le contenu HTML de la fenêtre détachée
 * Design identique au mode plein écran
 */
function buildDetachedWindow(popup) {
  const mainChart = window.productionChart.chart;
  const chartData = {
    labels: mainChart.data.labels,
    datasets: mainChart.data.datasets.map(ds => ({
      label: ds.label,
      data: ds.data,
      borderColor: ds.borderColor,
      backgroundColor: ds.backgroundColor,
      tension: ds.tension,
      borderWidth: ds.borderWidth,
      pointRadius: ds.pointRadius,
      pointHoverRadius: ds.pointHoverRadius,
      borderDash: ds.borderDash,
      yAxisID: ds.yAxisID,
      hidden: ds.hidden || false
    }))
  };
  
  popup.document.write(`
    <!DOCTYPE html>
    <html lang="fr">
    <head>
      <meta charset="UTF-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      <title>📊 Graphique Production - Vue Détachée</title>
      <script src="https://cdn.jsdelivr.net/npm/chart.js"></script>
      <link href="https://cdn.jsdelivr.net/npm/@fortawesome/fontawesome-free@6.4.0/css/all.min.css" rel="stylesheet">
      <style>
        * { margin: 0; padding: 0; box-sizing: border-box; }
        body {
          font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
          background: #1f2937;
          overflow: hidden;
          display: flex;
          flex-direction: column;
          height: 100vh;
        }
        
        /* Header - Style identique au plein écran */
        .header {
          background: linear-gradient(to right, #2563eb, #4f46e5);
          padding: 16px 24px;
          color: white;
          display: flex;
          justify-content: space-between;
          align-items: center;
        }
        .header-left {
          display: flex;
          align-items: center;
          gap: 16px;
        }
        .header-left i {
          font-size: 32px;
        }
        .header-title h1 {
          font-size: 24px;
          font-weight: 700;
        }
        .header-title p {
          font-size: 14px;
          color: #bfdbfe;
          margin-top: 2px;
        }
        .header-right {
          display: flex;
          align-items: center;
          gap: 12px;
        }
        .sync-status {
          display: flex;
          align-items: center;
          gap: 8px;
          background: rgba(255, 255, 255, 0.1);
          padding: 6px 12px;
          border-radius: 6px;
        }
        .sync-dot {
          width: 8px;
          height: 8px;
          background: #6ee7b7;
          border-radius: 50%;
          animation: pulse 2s infinite;
        }
        @keyframes pulse {
          0%, 100% { opacity: 1; transform: scale(1); }
          50% { opacity: 0.6; transform: scale(0.95); }
        }
        .close-btn {
          background: rgba(255, 255, 255, 0.2);
          border: none;
          color: white;
          padding: 8px 16px;
          border-radius: 8px;
          cursor: pointer;
          transition: background 0.2s;
          font-size: 14px;
        }
        .close-btn:hover {
          background: rgba(255, 255, 255, 0.3);
        }
        
        /* Controls - Style identique au plein écran */
        .controls {
          background: #374151;
          padding: 12px 24px;
          display: flex;
          justify-content: space-between;
          align-items: center;
        }
        .controls-left {
          display: grid;
          grid-template-columns: repeat(6, 1fr);
          gap: 12px;
          font-size: 12px;
          color: white;
        }
        .control-item {
          display: flex;
          align-items: center;
          gap: 8px;
          cursor: pointer;
          padding: 6px 8px;
          border-radius: 6px;
          transition: background 0.2s;
        }
        .control-item:hover {
          background: rgba(255, 255, 255, 0.1);
        }
        .control-item input[type="checkbox"] {
          cursor: pointer;
        }
        .legend-bar {
          width: 12px;
          height: 2px;
          border-radius: 1px;
        }
        
        /* Chart Container - Optimisé pour plein écran */
        .chart-container {
          flex: 1;
          padding: 20px;
          background: #1f2937;
          overflow: hidden;
          display: flex;
          flex-direction: column;
        }
        .chart-wrapper {
          flex: 1;
          position: relative;
          min-height: 0;
          display: flex;
          flex-direction: column;
        }
        #detachedChart {
          width: 100% !important;
          height: 100% !important;
          max-height: 100%;
        }
        
        /* KPI Cards */
        .kpi-cards-container {
          display: grid;
          grid-template-columns: repeat(4, 1fr);
          gap: 16px;
          padding: 20px;
          background: #1f2937;
        }
        .kpi-card {
          padding: 20px;
          border-radius: 16px;
          box-shadow: 0 10px 15px -3px rgba(0, 0, 0, 0.3);
          transition: all 0.3s ease;
          color: white;
        }
        .kpi-card:hover {
          transform: scale(1.05);
          box-shadow: 0 20px 25px -5px rgba(0, 0, 0, 0.5);
        }
        .kpi-card-blue {
          background: linear-gradient(to bottom right, #3b82f6, #2563eb);
        }
        .kpi-card-green {
          background: linear-gradient(to bottom right, #10b981, #059669);
        }
        .kpi-card-orange {
          background: linear-gradient(to bottom right, #f97316, #dc2626);
        }
        .kpi-card-purple {
          background: linear-gradient(to bottom right, #a855f7, #7c3aed);
        }
        .kpi-card-content {
          display: flex;
          align-items: center;
          justify-content: space-between;
        }
        .kpi-card-label {
          color: rgba(255, 255, 255, 0.9);
          font-size: 12px;
          font-weight: 500;
          text-transform: uppercase;
          letter-spacing: 0.5px;
          margin-bottom: 8px;
        }
        .kpi-card-value {
          font-size: 28px;
          font-weight: bold;
          margin: 8px 0;
        }
        .kpi-card-footer {
          display: flex;
          align-items: center;
          gap: 4px;
          color: rgba(255, 255, 255, 0.8);
          font-size: 11px;
          margin-top: 8px;
        }
        .kpi-card-icon {
          background: rgba(255, 255, 255, 0.2);
          padding: 16px;
          border-radius: 12px;
          backdrop-filter: blur(10px);
        }
        .kpi-card-icon i {
          font-size: 24px;
        }
        
        /* Responsive pour KPI Cards */
        @media (max-width: 1200px) {
          .kpi-cards-container {
            grid-template-columns: repeat(2, 1fr);
          }
        }
        @media (max-width: 768px) {
          .kpi-cards-container {
            grid-template-columns: 1fr;
          }
        }
      </style>
    </head>
    <body>
      <!-- Header -->
      <div class="header">
        <div class="header-left">
          <i class="fas fa-chart-line"></i>
          <div class="header-title">
            <h1>Évolution Production + TRS/TRG</h1>
            <p>Vue détachée - Synchronisation temps réel</p>
          </div>
        </div>
        <div class="header-right">
          <div class="sync-status">
            <div class="sync-dot"></div>
            <span style="font-size: 12px;">Synchronisé</span>
          </div>
          <button class="close-btn" onclick="toggleFullscreen()" style="margin-right: 8px;">
            <i class="fas fa-expand"></i> Plein écran
          </button>
          <button class="close-btn" onclick="window.close()">
            <i class="fas fa-times"></i> Fermer
          </button>
        </div>
      </div>
      
      <!-- Controls -->
      <div class="controls">
        <div class="controls-left" id="controls"></div>
      </div>
      
      <!-- KPI Cards -->
      <div class="kpi-cards-container">
        <div class="kpi-card kpi-card-blue">
          <div class="kpi-card-content">
            <div>
              <p class="kpi-card-label">Production Totale</p>
              <p class="kpi-card-value" id="detachedTotalProduction">0</p>
              <div class="kpi-card-footer">
                <i class="fas fa-trending-up"></i>
                <span>unités</span>
              </div>
            </div>
            <div class="kpi-card-icon">
              <i class="fas fa-boxes"></i>
            </div>
          </div>
        </div>
        
        <div class="kpi-card kpi-card-green">
          <div class="kpi-card-content">
            <div>
              <p class="kpi-card-label">Conformité</p>
              <p class="kpi-card-value" id="detachedConformityRate">0.0%</p>
              <div class="kpi-card-footer">
                <i class="fas fa-check-circle"></i>
                <span>qualité</span>
              </div>
            </div>
            <div class="kpi-card-icon">
              <i class="fas fa-shield-alt"></i>
            </div>
          </div>
        </div>
        
        <div class="kpi-card kpi-card-orange">
          <div class="kpi-card-content">
            <div>
              <p class="kpi-card-label">Temps d'Arrêt Total</p>
              <p class="kpi-card-value" id="detachedTotalDowntime">0</p>
              <div class="kpi-card-footer">
                <i class="fas fa-pause-circle"></i>
                <span>minutes d'arrêt</span>
              </div>
            </div>
            <div class="kpi-card-icon">
              <i class="fas fa-clock"></i>
            </div>
          </div>
        </div>
        
        <div class="kpi-card kpi-card-purple">
          <div class="kpi-card-content">
            <div>
              <p class="kpi-card-label">Efficacité</p>
              <p class="kpi-card-value" id="detachedEfficiency">0.0%</p>
              <div class="kpi-card-footer">
                <i class="fas fa-rocket"></i>
                <span>performance</span>
              </div>
            </div>
            <div class="kpi-card-icon">
              <i class="fas fa-tachometer-alt"></i>
            </div>
          </div>
        </div>
      </div>
      
      <!-- Chart -->
      <div class="chart-container">
        <div class="chart-wrapper">
          <canvas id="detachedChart"></canvas>
        </div>
      </div>
      
      <script>
        let chart = null;
        let channel = null;
        
        // Initialiser le canal de communication
        function initChannel() {
          channel = new BroadcastChannel('production_chart_sync');
          channel.onmessage = (event) => {
            if (event.data.type === 'UPDATE_CHART' && chart) {
              updateChartData(event.data.chartData);
            }
          };
          console.log('✅ [DÉTACHÉ] Canal de communication initialisé');
        }
        
        // Créer le graphique avec CONFIGURATION IDENTIQUE au graphique principal
        function initChart(chartData) {
          const ctx = document.getElementById('detachedChart').getContext('2d');
          chart = new Chart(ctx, {
            type: 'line',
            data: chartData,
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
                  display: false,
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
          
          // Créer les contrôles
          createControls(chartData);
          
          console.log('✅ [DÉTACHÉ] Graphique créé avec', chartData.labels.length, 'points');
          updateKPIs(chartData);
        }
        
        // Créer les contrôles de visibilité
        function createControls(chartData) {
          const controlsContainer = document.getElementById('controls');
          chartData.datasets.forEach((dataset, index) => {
            const item = document.createElement('label');
            item.className = 'control-item';
            item.innerHTML = \`
              <input type="checkbox" \${dataset.hidden ? '' : 'checked'} onchange="toggleDataset(\${index}, this.checked)">
              <div class="legend-bar" style="background: \${dataset.borderColor}"></div>
              <span>\${dataset.label}</span>
            \`;
            controlsContainer.appendChild(item);
          });
        }
        
        // Basculer la visibilité d'un dataset
        function toggleDataset(index, visible) {
          if (chart) {
            chart.setDatasetVisibility(index, visible);
            chart.update();
          }
        }
        
        // Mettre à jour les données du graphique
        function updateChartData(newData) {
          if (!chart) return;
          
          chart.data.labels = newData.labels;
          newData.datasets.forEach((dataset, index) => {
            if (chart.data.datasets[index]) {
              chart.data.datasets[index].data = dataset.data;
            }
          });
          
          chart.update('none');
          updateKPIs(newData);
        }
        
        // Mettre à jour les KPIs
        function updateKPIs(chartData) {
          if (!chartData || !chartData.datasets || chartData.datasets.length === 0) return;
          
          // Dataset 0: Production Totale (bleu)
          // Dataset 1: Conforme (vert)
          // Dataset 3: Arrêts (orange)
          // Dataset 4: TRS (violet) - utilisé pour l'efficacité
          
          const productionData = chartData.datasets[0]?.data || [];
          const conformeData = chartData.datasets[1]?.data || [];
          const arretsData = chartData.datasets[3]?.data || [];
          const trsData = chartData.datasets[4]?.data || [];
          
          // Production Totale - dernier point du graphique
          const totalProduction = productionData.length > 0 
            ? productionData[productionData.length - 1] || 0 
            : 0;
          document.getElementById('detachedTotalProduction').textContent = Math.round(totalProduction);
          
          // Conformité - calculer le pourcentage (conforme / production * 100)
          const totalConforme = conformeData.length > 0 
            ? conformeData[conformeData.length - 1] || 0 
            : 0;
          const conformityRate = totalProduction > 0 
            ? (totalConforme / totalProduction * 100) 
            : 0;
          document.getElementById('detachedConformityRate').textContent = conformityRate.toFixed(1) + '%';
          
          // Temps d'Arrêt Total - somme de toutes les valeurs d'arrêt
          const totalDowntime = arretsData.reduce((sum, val) => sum + (val || 0), 0);
          document.getElementById('detachedTotalDowntime').textContent = Math.round(totalDowntime);
          
          // Efficacité - dernier point TRS
          const efficiency = trsData.length > 0 
            ? trsData[trsData.length - 1] || 0 
            : 0;
          document.getElementById('detachedEfficiency').textContent = efficiency.toFixed(1) + '%';
        }
        
        // Basculer le mode plein écran de la fenêtre
        function toggleFullscreen() {
          if (!document.fullscreenElement) {
            document.documentElement.requestFullscreen().then(() => {
              console.log('✅ Mode plein écran activé');
              // Redimensionner le graphique après un court délai
              setTimeout(() => {
                if (chart) {
                  chart.resize();
                }
              }, 300);
            }).catch(err => {
              console.error('❌ Erreur plein écran:', err);
            });
          } else {
            document.exitFullscreen();
          }
        }
        
        // Écouter les changements de plein écran
        document.addEventListener('fullscreenchange', () => {
          if (chart) {
            setTimeout(() => {
              chart.resize();
            }, 300);
          }
        });
        
        // Redimensionner le graphique lors du resize de la fenêtre
        window.addEventListener('resize', () => {
          if (chart) {
            chart.resize();
          }
        });
        
        // Attendre que Chart.js soit chargé
        function waitForChartJS() {
          if (typeof Chart !== 'undefined') {
            const chartData = ${JSON.stringify(chartData)};
            initChannel();
            initChart(chartData);
          } else {
            setTimeout(waitForChartJS, 100);
          }
        }
        
        // Nettoyer à la fermeture
        window.onbeforeunload = () => {
          if (channel) channel.close();
          if (chart) chart.destroy();
        };
        
        // Démarrer
        waitForChartJS();
      </script>
    </body>
    </html>
  `);
  
  popup.document.close();
}

/**
 * 📡 Initialise le canal de communication BroadcastChannel
 */
function setupBroadcastChannel() {
  if (detachedChannel) {
    detachedChannel.close();
  }
  
  detachedChannel = new BroadcastChannel('production_chart_sync');
  console.log('✅ [DÉTACHEMENT] Canal BroadcastChannel initialisé');
  
  // Synchroniser automatiquement toutes les 2 secondes
  setInterval(() => {
    if (detachedWindow && !detachedWindow.closed) {
      sendChartUpdate();
    } else {
      // Nettoyer si la fenêtre est fermée
      if (detachedChannel) {
        detachedChannel.close();
        detachedChannel = null;
        console.log('🧹 [DÉTACHEMENT] Canal fermé (fenêtre détachée fermée)');
      }
    }
  }, 2000);
}

/**
 * 📤 Envoie les données initiales à la fenêtre détachée
 */
function sendInitialData() {
  setTimeout(() => {
    sendChartUpdate();
  }, 500);
}

/**
 * 🔄 Envoie une mise à jour du graphique
 */
function sendChartUpdate() {
  if (!window.productionChart || !window.productionChart.chart) return;
  if (!detachedChannel) return;
  
  const mainChart = window.productionChart.chart;
  const chartData = {
    labels: mainChart.data.labels,
    datasets: mainChart.data.datasets.map(ds => ({
      label: ds.label,
      data: ds.data
    }))
  };
  
  detachedChannel.postMessage({
    type: 'UPDATE_CHART',
    chartData: chartData,
    timestamp: Date.now()
  });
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
  // Attendre que les boutons existent dans le DOM
  const setupButtons = () => {
    const expandBtn = document.getElementById('expandChartBtn');
    const detachBtn = document.getElementById('detachChartBtn');
    const closeFullscreenBtn = document.getElementById('closeFullscreenBtn');
    
    if (expandBtn && detachBtn) {
      expandBtn.addEventListener('click', openFullscreen);
      detachBtn.addEventListener('click', openDetached);
      
      if (closeFullscreenBtn) {
        closeFullscreenBtn.addEventListener('click', closeFullscreen);
      }
      
      console.log('✅ Boutons graphique configurés (Plein écran + Détacher)');
      return true;
    }
    return false;
  };
  
  // Essayer d'attacher immédiatement
  if (!setupButtons()) {
    // Si les boutons n'existent pas encore, attendre
    console.log('⏳ Attente des boutons graphique...');
    const checkInterval = setInterval(() => {
      if (setupButtons()) {
        clearInterval(checkInterval);
      }
    }, 100);
    
    // Timeout de sécurité après 5 secondes
    setTimeout(() => {
      clearInterval(checkInterval);
      console.warn('⚠️ Timeout : Boutons graphique non trouvés après 5s');
    }, 5000);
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
