/**
 * 🎨 SHARED CHART MANAGER v2.2.0
 * 
 * Module centralisé pour la configuration Chart.js
 * Élimine la duplication de logique graphique dans 3 fichiers
 * 
 * HISTORIQUE:
 * - Bugs v1.4.9, v1.4.10, v1.4.11 : Même bug (échelle Y1 fixe) corrigé 3 fois
 * - Duplication dans production-chart.js, aic-report.js, et graphique plein écran
 * 
 * USAGE:
 * import { createProductionChartConfig } from './modules/shared-chart-manager.js';
 * 
 * const chartConfig = createProductionChartConfig({
 *   maxDowntime: 60,
 *   showLegend: true
 * });
 * 
 * const chart = new Chart(ctx, chartConfig);
 */

// ========================================
// 📊 CONFIGURATION DES DATASETS
// ========================================

/**
 * Retourne la configuration des 6 datasets du graphique de production
 * @returns {Array} Configuration des datasets Chart.js
 */
export function getProductionDatasets() {
  return [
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
  ];
}

// ========================================
// ⚙️ CONFIGURATION DES ÉCHELLES
// ========================================

/**
 * Retourne la configuration des échelles (axes) du graphique
 * @param {Object} options - Options personnalisables
 * @param {number} options.maxDowntime - Maximum échelle Y1 (temps d'arrêt) [défaut: 60]
 * @returns {Object} Configuration des scales Chart.js
 */
export function getProductionScales(options = {}) {
  const { maxDowntime = 60 } = options;
  
  return {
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
      max: maxDowntime, // ✅ Configurable pour éviter les bugs v1.4.9-11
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
      type: 'category', // ✅ v1.4.31: Force category type (fix bug 349-364)
      grid: { color: 'rgba(156, 163, 175, 0.2)' },
      title: {
        display: true,
        text: 'Heure de Production',
        font: { size: 14, weight: 'bold' },
        color: '#374151'
      },
      ticks: {
        font: { 
          size: 12,
          weight: 'bold' // 🔥 v4.0.252: Afficher les quantités en gras
        },
        color: '#6B7280'
      }
    }
  };
}

// ========================================
// 🎨 CONFIGURATION DES PLUGINS
// ========================================

/**
 * Retourne la configuration des plugins Chart.js (légende, tooltip)
 * @param {Object} options - Options personnalisables
 * @param {string} options.legendPosition - Position de la légende [défaut: 'top']
 * @param {boolean} options.showLegend - Afficher la légende [défaut: true]
 * @returns {Object} Configuration des plugins Chart.js
 */
export function getProductionPlugins(options = {}) {
  const { 
    legendPosition = 'top',
    showLegend = true
  } = options;
  
  return {
    legend: {
      display: showLegend,
      position: legendPosition,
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
      displayColors: true,
      // 🚨 v10.3.2: Callbacks personnalisés pour afficher justifications d'arrêts
      callbacks: {
        afterBody: function(context) {
          // Récupérer l'index du point survolé
          const dataIndex = context[0].dataIndex;
          const chart = context[0].chart;
          
          // Récupérer les justifications depuis chart.data
          if (chart._justificationsData && chart._justificationsData[dataIndex]) {
            const justifications = chart._justificationsData[dataIndex];
            
            if (justifications && justifications.length > 0) {
              const lines = ['\n🚨 ARRÊTS JUSTIFIÉS:'];
              
              justifications.forEach(j => {
                const icon = j.type === 'planned' ? '✅' : '⚠️';
                const category = j.category || 'N/A';
                const reason = j.reason || 'N/A';
                const duration = j.duration_minutes || 0;
                
                lines.push(`${icon} ${category}`);
                lines.push(`   ${reason} (${duration} min)`);
              });
              
              return lines;
            }
          }
          
          return [];
        }
      }
    }
  };
}

// ========================================
// 🏗️ FONCTION PRINCIPALE
// ========================================

/**
 * Crée la configuration complète pour un graphique de production Chart.js
 * 
 * @param {Object} options - Options de configuration
 * @param {number} options.maxDowntime - Maximum échelle Y1 (temps d'arrêt) [défaut: 60]
 * @param {string} options.legendPosition - Position de la légende [défaut: 'top']
 * @param {boolean} options.showLegend - Afficher la légende [défaut: true]
 * @param {Array} options.initialLabels - Labels initiaux [défaut: []]
 * @param {Array} options.datasets - Datasets personnalisés (utilise getProductionDatasets() si null)
 * 
 * @returns {Object} Configuration Chart.js complète
 * 
 * @example
 * // Configuration par défaut
 * const config = createProductionChartConfig();
 * const chart = new Chart(ctx, config);
 * 
 * @example
 * // Configuration personnalisée
 * const config = createProductionChartConfig({
 *   maxDowntime: 90,
 *   showLegend: false
 * });
 */
export function createProductionChartConfig(options = {}) {
  const {
    maxDowntime = 60,
    legendPosition = 'top',
    showLegend = true,
    initialLabels = [],
    datasets = null
  } = options;
  
  return {
    type: 'line',
    data: {
      labels: initialLabels,
      datasets: datasets || getProductionDatasets()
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
      scales: getProductionScales({ maxDowntime }),
      plugins: getProductionPlugins({ legendPosition, showLegend })
    }
  };
}

// ========================================
// 🔄 FONCTIONS UTILITAIRES
// ========================================

/**
 * Clone les datasets d'un graphique existant (pour rapport AIC)
 * @param {Chart} sourceChart - Graphique source Chart.js
 * @returns {Array} Datasets clonés
 */
export function cloneChartDatasets(sourceChart) {
  if (!sourceChart || !sourceChart.data || !sourceChart.data.datasets) {
    console.error('❌ cloneChartDatasets: graphique source invalide');
    return getProductionDatasets();
  }
  
  return sourceChart.data.datasets.map(dataset => ({
    label: dataset.label,
    data: [...dataset.data],
    borderColor: dataset.borderColor,
    backgroundColor: dataset.backgroundColor,
    tension: dataset.tension,
    borderWidth: dataset.borderWidth,
    borderDash: dataset.borderDash,
    yAxisID: dataset.yAxisID,
    fill: dataset.fill,
    hidden: dataset.hidden,
    pointRadius: dataset.pointRadius,
    pointHoverRadius: dataset.pointHoverRadius,
    pointBackgroundColor: dataset.pointBackgroundColor,
    pointBorderColor: dataset.pointBorderColor,
    pointBorderWidth: dataset.pointBorderWidth
  }));
}

/**
 * Clone les labels d'un graphique existant
 * @param {Chart} sourceChart - Graphique source Chart.js
 * @returns {Array} Labels clonés
 */
export function cloneChartLabels(sourceChart) {
  if (!sourceChart || !sourceChart.data || !sourceChart.data.labels) {
    console.error('❌ cloneChartLabels: graphique source invalide');
    return [];
  }
  
  return [...sourceChart.data.labels];
}

/**
 * Copie l'échelle Y1 max d'un graphique source (pour maintenir cohérence)
 * @param {Chart} sourceChart - Graphique source Chart.js
 * @param {number} defaultMax - Valeur par défaut si échelle non trouvée [défaut: 60]
 * @returns {number} Valeur max de Y1
 */
export function getY1MaxFromChart(sourceChart, defaultMax = 60) {
  if (!sourceChart || !sourceChart.options || !sourceChart.options.scales || !sourceChart.options.scales.y1) {
    console.warn('⚠️ getY1MaxFromChart: échelle Y1 non trouvée, utilisation défaut', defaultMax);
    return defaultMax;
  }
  
  return sourceChart.options.scales.y1.max || defaultMax;
}

/**
 * Crée une configuration Chart.js en copiant un graphique existant
 * Utilisé pour le rapport AIC et le graphique plein écran
 * 
 * @param {Chart} sourceChart - Graphique source Chart.js
 * @param {Object} options - Options additionnelles
 * @returns {Object} Configuration Chart.js complète
 */
export function createChartConfigFromSource(sourceChart, options = {}) {
  const maxDowntime = getY1MaxFromChart(sourceChart, options.maxDowntime || 60);
  const labels = cloneChartLabels(sourceChart);
  const datasets = cloneChartDatasets(sourceChart);
  
  return createProductionChartConfig({
    ...options,
    maxDowntime,
    initialLabels: labels,
    datasets
  });
}

// ========================================
// 📝 EXPORTS & LOGGING
// ========================================

console.log('✅ [shared-chart-manager.js v2.2.0] Module chargé');
console.log('📦 Fonctions disponibles :');
console.log('   - createProductionChartConfig(options)');
console.log('   - getProductionDatasets()');
console.log('   - getProductionScales(options)');
console.log('   - getProductionPlugins(options)');
console.log('   - cloneChartDatasets(sourceChart)');
console.log('   - cloneChartLabels(sourceChart)');
console.log('   - getY1MaxFromChart(sourceChart, defaultMax)');
console.log('   - createChartConfigFromSource(sourceChart, options)');
