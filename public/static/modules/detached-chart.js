/**
 * Detached Chart Module
 * 
 * Graphique de production détaché pour affichage multi-écrans
 * - Vue indépendante sur écran secondaire
 * - Synchronisation temps réel via localStorage
 * - Gestion de la visibilité des datasets
 * - Reconnexion fenêtre principale
 * 
 * @version 2.0.0 (migration depuis chart-detached.js)
 * @date 2025-01-06
 */

import { ProductionChart } from './production-chart.js';

const logger = window.logger;

/**
 * Configuration
 */
const CONFIG = {
  syncInterval: 500, // ms
  storageKey: 'productionChartData',
  lastUpdateKey: 'productionChartLastUpdate',
  connectionTimeout: 2000, // ms
  chartCanvasId: 'productionChartDetached'
};

/**
 * État du graphique détaché
 */
const state = {
  chartInstance: null,
  syncInterval: null,
  isConnected: false,
  lastSyncTime: null
};

/**
 * Attendre que Chart.js soit chargé
 */
function waitForChartJS() {
  return new Promise((resolve) => {
    if (typeof Chart !== 'undefined') {
      resolve();
      return;
    }
    
    const checkInterval = setInterval(() => {
      if (typeof Chart !== 'undefined') {
        clearInterval(checkInterval);
        resolve();
      }
    }, 100);
    
    // Timeout après 10 secondes
    setTimeout(() => {
      clearInterval(checkInterval);
      reject(new Error('Chart.js loading timeout'));
    }, 10000);
  });
}

/**
 * Charger les données depuis localStorage
 */
function loadDataFromStorage() {
  try {
    const storedData = localStorage.getItem(CONFIG.storageKey);
    if (!storedData) {
      logger.warn('⚠️ [DetachedChart] Aucune donnée dans localStorage');
      return null;
    }
    
    const data = JSON.parse(storedData);
    
    if (state.chartInstance && state.chartInstance.chart) {
      state.chartInstance.updateChartData(data);
      state.lastSyncTime = Date.now();
      logger.debug(`✅ [DetachedChart] ${data.length} points synchronisés`);
    }
    
    return data;
  } catch (error) {
    logger.error('❌ [DetachedChart] Erreur chargement données:', error);
    return null;
  }
}

/**
 * Mettre à jour le statut de connexion
 */
function updateConnectionStatus() {
  const statusEl = document.getElementById('syncStatus');
  if (!statusEl) return;
  
  const lastUpdate = localStorage.getItem(CONFIG.lastUpdateKey);
  if (!lastUpdate) {
    setDisconnected(statusEl);
    return;
  }
  
  const timeSinceUpdate = Date.now() - parseInt(lastUpdate);
  
  if (timeSinceUpdate < CONFIG.connectionTimeout) {
    setConnected(statusEl);
  } else {
    setDisconnected(statusEl);
  }
}

/**
 * Marquer comme connecté
 */
function setConnected(statusEl) {
  if (state.isConnected) return;
  
  statusEl.textContent = 'Connecté';
  statusEl.parentElement.classList.remove('bg-red-500/20');
  statusEl.parentElement.classList.add('bg-white/10');
  state.isConnected = true;
  
  logger.info('🟢 [DetachedChart] Connexion établie');
}

/**
 * Marquer comme déconnecté
 */
function setDisconnected(statusEl) {
  if (!state.isConnected) return;
  
  statusEl.textContent = 'Déconnecté';
  statusEl.parentElement.classList.remove('bg-white/10');
  statusEl.parentElement.classList.add('bg-red-500/20');
  state.isConnected = false;
  
  logger.warn('🔴 [DetachedChart] Connexion perdue');
}

/**
 * Démarrer la synchronisation temps réel
 */
function startSync() {
  if (state.syncInterval) {
    clearInterval(state.syncInterval);
  }
  
  state.syncInterval = setInterval(() => {
    loadDataFromStorage();
    updateConnectionStatus();
  }, CONFIG.syncInterval);
  
  logger.info('🔄 [DetachedChart] Synchronisation temps réel activée');
}

/**
 * Arrêter la synchronisation
 */
function stopSync() {
  if (state.syncInterval) {
    clearInterval(state.syncInterval);
    state.syncInterval = null;
    logger.info('⏸️ [DetachedChart] Synchronisation arrêtée');
  }
}

/**
 * Configurer les écouteurs des checkboxes de visibilité
 */
function setupToggleListeners() {
  document.querySelectorAll('.chart-toggle-detached').forEach((checkbox) => {
    checkbox.addEventListener('change', (e) => {
      const datasetIndex = parseInt(e.target.dataset.dataset);
      const isVisible = e.target.checked;
      
      if (state.chartInstance && state.chartInstance.chart) {
        state.chartInstance.chart.setDatasetVisibility(datasetIndex, isVisible);
        state.chartInstance.chart.update();
        
        logger.debug(`📊 [DetachedChart] Dataset ${datasetIndex}: ${isVisible ? 'visible' : 'masqué'}`);
      }
    });
  });
  
  logger.debug('✅ [DetachedChart] Écouteurs de visibilité configurés');
}

/**
 * Configurer le bouton de rattachement
 */
function setupReattachButton() {
  const reattachBtn = document.getElementById('reattachBtn');
  if (!reattachBtn) {
    logger.warn('⚠️ [DetachedChart] Bouton reattachBtn non trouvé');
    return;
  }
  
  reattachBtn.addEventListener('click', () => {
    // Ramener le focus sur la fenêtre principale
    if (window.opener && !window.opener.closed) {
      window.opener.focus();
      logger.info('✅ [DetachedChart] Focus retourné à la fenêtre principale');
    } else {
      logger.warn('⚠️ [DetachedChart] Fenêtre principale non accessible');
      alert('⚠️ La fenêtre principale n\'est plus disponible');
    }
  });
  
  logger.info('✅ [DetachedChart] Bouton Rattacher configuré');
}

/**
 * Nettoyer les ressources avant fermeture
 */
function cleanup() {
  logger.info('🧹 [DetachedChart] Nettoyage ressources...');
  stopSync();
  
  if (state.chartInstance) {
    state.chartInstance = null;
  }
}

/**
 * Initialiser le graphique détaché
 */
export async function initDetachedChart() {
  logger.info('🚀 [DetachedChart] Initialisation...');
  
  try {
    // Attendre Chart.js
    await waitForChartJS();
    logger.debug('📊 [DetachedChart] Chart.js chargé');
    
    // Créer l'instance du graphique
    state.chartInstance = new ProductionChart(CONFIG.chartCanvasId);
    logger.debug('📊 [DetachedChart] Instance créée');
    
    // Attendre l'initialisation complète
    await new Promise(resolve => setTimeout(resolve, 500));
    
    // Charger les données initiales
    loadDataFromStorage();
    
    // Démarrer la synchronisation
    startSync();
    
    // Configurer les écouteurs
    setupToggleListeners();
    setupReattachButton();
    
    // Cleanup à la fermeture
    window.addEventListener('beforeunload', cleanup);
    
    logger.success('✅ [DetachedChart] Initialisé et synchronisé');
    
    return true;
  } catch (error) {
    logger.error('❌ [DetachedChart] Erreur initialisation:', error);
    return false;
  }
}

/**
 * Obtenir l'état actuel
 */
export function getDetachedChartState() {
  return {
    isConnected: state.isConnected,
    lastSyncTime: state.lastSyncTime,
    chartInstance: state.chartInstance,
    syncInterval: !!state.syncInterval
  };
}

/**
 * Forcer une synchronisation
 */
export function forceSyncDetached() {
  logger.info('🔄 [DetachedChart] Synchronisation forcée');
  loadDataFromStorage();
  updateConnectionStatus();
}

/**
 * API publique
 */
export const detachedChartAPI = {
  init: initDetachedChart,
  getState: getDetachedChartState,
  forceSync: forceSyncDetached,
  startSync,
  stopSync,
  cleanup,
  version: '2.0.0'
};

// Auto-init si window existe
if (typeof window !== 'undefined') {
  window.detachedChartAPI = detachedChartAPI;
}
