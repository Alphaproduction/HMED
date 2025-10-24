/**
 * 📊 GRAPHIQUE PRODUCTION DÉTACHÉ
 * Vue indépendante pour affichage sur écran secondaire
 * Synchronisation temps réel avec fenêtre principale via localStorage
 */

import { ProductionChart } from './modules/production-chart.js';

let chartInstance = null;
let syncInterval = null;

// Attendre que Chart.js soit chargé
function waitForChartJS() {
  return new Promise((resolve) => {
    if (typeof Chart !== 'undefined') {
      resolve();
    } else {
      const checkInterval = setInterval(() => {
        if (typeof Chart !== 'undefined') {
          clearInterval(checkInterval);
          resolve();
        }
      }, 100);
    }
  });
}

async function initDetachedChart() {
  await waitForChartJS();
  
  console.log('📊 Initialisation graphique détaché...');
  
  // Créer l'instance du graphique
  chartInstance = new ProductionChart('productionChartDetached');
  
  // Charger les données initiales depuis localStorage
  loadDataFromStorage();
  
  // Démarrer la synchronisation
  startSync();
  
  // Event listeners pour les checkboxes
  setupToggleListeners();
  
  console.log('✅ Graphique détaché initialisé');
}

function loadDataFromStorage() {
  try {
    const storedData = localStorage.getItem('productionChartData');
    if (storedData) {
      const data = JSON.parse(storedData);
      if (chartInstance && chartInstance.chart) {
        chartInstance.updateChart(data);
        console.log('✅ Données chargées depuis storage', data.length, 'points');
      }
    }
  } catch (error) {
    console.error('❌ Erreur chargement données:', error);
  }
}

function startSync() {
  // Synchroniser toutes les 500ms
  syncInterval = setInterval(() => {
    loadDataFromStorage();
    updateSyncStatus();
  }, 500);
  
  console.log('🔄 Synchronisation temps réel activée');
}

function updateSyncStatus() {
  const statusEl = document.getElementById('syncStatus');
  if (statusEl) {
    const lastUpdate = localStorage.getItem('productionChartLastUpdate');
    if (lastUpdate) {
      const diff = Date.now() - parseInt(lastUpdate);
      if (diff < 2000) {
        statusEl.textContent = 'Connecté';
        statusEl.parentElement.classList.remove('bg-red-500/20');
        statusEl.parentElement.classList.add('bg-white/10');
      } else {
        statusEl.textContent = 'Déconnecté';
        statusEl.parentElement.classList.remove('bg-white/10');
        statusEl.parentElement.classList.add('bg-red-500/20');
      }
    }
  }
}

function setupToggleListeners() {
  document.querySelectorAll('.chart-toggle-detached').forEach((checkbox) => {
    checkbox.addEventListener('change', (e) => {
      const datasetIndex = parseInt(e.target.dataset.dataset);
      const isVisible = e.target.checked;
      
      if (chartInstance && chartInstance.chart) {
        chartInstance.chart.setDatasetVisibility(datasetIndex, isVisible);
        chartInstance.chart.update();
      }
    });
  });
}

// Nettoyage à la fermeture
window.addEventListener('beforeunload', () => {
  if (syncInterval) {
    clearInterval(syncInterval);
  }
});

// Démarrage
initDetachedChart().catch(error => {
  console.error('❌ Erreur initialisation graphique détaché:', error);
});
