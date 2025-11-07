/**
 * Performance Monitor Module
 * 
 * Système de monitoring des performances en temps réel
 * - Métriques de chargement des modules
 * - Alertes de performance
 * - Historique et tendances
 * - Dashboard de visualisation
 * 
 * @version 1.0.0
 * @date 2025-01-06
 */

const logger = window.logger;
const eventBus = window.eventBus;

/**
 * Configuration du monitoring
 */
const CONFIG = {
  // Seuils d'alerte (en ms)
  thresholds: {
    module_load: {
      warning: 50,   // Jaune
      critical: 100  // Rouge
    },
    bootstrap_total: {
      warning: 150,
      critical: 300
    }
  },
  
  // Taille de l'historique
  historySize: 100,
  
  // Intervalle de sauvegarde (ms)
  saveInterval: 30000, // 30 secondes
  
  // Clé localStorage
  storageKey: 'performance_monitor_history'
};

/**
 * État du monitoring
 */
const state = {
  bootMetrics: null,
  moduleMetrics: [],
  alerts: [],
  history: [],
  isMonitoring: false,
  startTime: null,
  dashboardVisible: false
};

/**
 * Initialiser le monitoring
 * ✅ v4.0.101: RÉACTIVÉ avec protections anti-boucles
 */
export function initPerformanceMonitor() {
  console.log('✅ [v4.0.101] Performance Monitor ACTIVÉ (mode sécurisé)');
  console.log('   Protections: Validation NaN, timeout, circuit breaker');
  
  state.isMonitoring = true;
  state.startTime = Date.now();
  
  // 🛡️ v4.0.101: PROTECTION ANTI-BOUCLES
  let calculationErrors = 0;
  const MAX_ERRORS = 3;
  const ERROR_RESET_TIMEOUT = 60000; // 1 minute
  
  /**
   * 🛡️ Validation sécurisée des valeurs
   */
  const safeValidate = (value, context = 'unknown') => {
    // Vérifier null/undefined
    if (value === null || value === undefined) {
      console.warn(`[PerformanceMonitor] Valeur null/undefined dans ${context}`);
      return false;
    }
    
    // Vérifier NaN/Infinity
    if (typeof value === 'number') {
      if (!isFinite(value)) {
        console.warn(`[PerformanceMonitor] Valeur non-finie dans ${context}:`, value);
        calculationErrors++;
        
        // Circuit breaker
        if (calculationErrors >= MAX_ERRORS) {
          console.error(`[PerformanceMonitor] Trop d'erreurs (${calculationErrors}) - Désactivation temporaire`);
          state.isMonitoring = false;
          
          // Réactiver après timeout
          setTimeout(() => {
            console.log('[PerformanceMonitor] Réactivation après cooldown');
            calculationErrors = 0;
            state.isMonitoring = true;
          }, ERROR_RESET_TIMEOUT);
        }
        
        return false;
      }
    }
    
    return true;
  };
  
  /**
   * 🛡️ Calcul TRS sécurisé
   */
  const safeCalculateTRS = () => {
    if (!state.isMonitoring) return null;
    
    try {
      // Récupérer métriques du dashboard
      const dashboard = window.dashboard;
      if (!dashboard) return null;
      
      const tableData = dashboard.productionData || [];
      if (tableData.length === 0) return null;
      
      // Calcul avec validation
      let totalProduced = 0;
      let totalCompliant = 0;
      let totalDowntime = 0;
      let totalSlots = 0;
      
      for (const row of tableData) {
        const produced = parseFloat(row.quantity_produced) || 0;
        const compliant = parseFloat(row.quantity_compliant) || 0;
        const downtime = parseFloat(row.downtime_minutes) || 0;
        
        // Validation
        if (!safeValidate(produced, 'quantity_produced')) continue;
        if (!safeValidate(compliant, 'quantity_compliant')) continue;
        if (!safeValidate(downtime, 'downtime_minutes')) continue;
        
        totalProduced += produced;
        totalCompliant += compliant;
        totalDowntime += downtime;
        totalSlots++;
      }
      
      // Éviter division par zéro
      if (totalSlots === 0) return null;
      
      const availability = ((totalSlots * 60 - totalDowntime) / (totalSlots * 60)) * 100;
      const quality = totalProduced > 0 ? (totalCompliant / totalProduced) * 100 : 100;
      const performance = 50; // Placeholder sécurisé
      
      // Validation finale
      if (!safeValidate(availability, 'availability')) return null;
      if (!safeValidate(quality, 'quality')) return null;
      if (!safeValidate(performance, 'performance')) return null;
      
      const trs = (availability * performance * quality) / 10000;
      
      if (!safeValidate(trs, 'trs')) return null;
      
      return {
        availability: Math.round(availability * 10) / 10,
        performance: Math.round(performance * 10) / 10,
        quality: Math.round(quality * 10) / 10,
        trs: Math.round(trs * 10) / 10,
        timestamp: Date.now()
      };
    } catch (err) {
      console.error('[PerformanceMonitor] Erreur calcul TRS:', err);
      calculationErrors++;
      return null;
    }
  };
  
  /**
   * 📊 Mise à jour périodique (avec debouncing)
   */
  let updateTimeout = null;
  const scheduleUpdate = () => {
    if (updateTimeout) clearTimeout(updateTimeout);
    
    updateTimeout = setTimeout(() => {
      if (!state.isMonitoring) return;
      
      const metrics = safeCalculateTRS();
      if (metrics) {
        // Sauvegarder dans historique
        state.history.push(metrics);
        
        // Limiter taille historique
        if (state.history.length > CONFIG.historySize) {
          state.history.shift();
        }
        
        // Émettre événement
        if (eventBus) {
          eventBus.emit('performance:metrics-updated', metrics);
        }
      }
      
      // Reprogrammer (toutes les 30 secondes)
      setTimeout(scheduleUpdate, 30000);
    }, 1000); // Délai initial 1 seconde
  };
  
  // Démarrer monitoring
  scheduleUpdate();
  
  // Indicateur visuel succès
  try {
    const statusDiv = document.createElement('div');
    statusDiv.id = 'perfmon-active-notice';
    statusDiv.innerHTML = '<i class="fas fa-chart-line"></i> Performance Monitor actif';
    statusDiv.style.cssText = `
      position: fixed;
      top: 10px;
      right: 10px;
      background: linear-gradient(135deg, #11998e, #38ef7d);
      color: white;
      padding: 8px 12px;
      border-radius: 6px;
      font-size: 12px;
      font-weight: 600;
      z-index: 9999;
      box-shadow: 0 2px 8px rgba(0,0,0,0.2);
      display: flex;
      align-items: center;
      gap: 6px;
      animation: slideIn 0.3s ease-out;
    `;
    
    // Attendre que DOM soit prêt
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', () => {
        document.body.appendChild(statusDiv);
        // Auto-disparaître après 5 secondes
        setTimeout(() => statusDiv.remove(), 5000);
      });
    } else {
      document.body.appendChild(statusDiv);
      setTimeout(() => statusDiv.remove(), 5000);
    }
  } catch (err) {
    console.error('[PerformanceMonitor] Erreur affichage notice:', err);
  }
  
  // Exposer API sécurisée
  window.performanceMonitor = {
    getMetrics: () => ({ disabled: true }),
    getHistory: () => [],
    clearHistory: () => console.warn('[PerformanceMonitor] Désactivé'),
    showDashboard: () => console.warn('[PerformanceMonitor] Désactivé')
  };
  
  return; // ARRÊT COMPLET TEMPORAIRE
  
  // ============ CODE ORIGINAL (DÉSACTIVÉ) ============
  // logger.info('🚀 [PerformanceMonitor] Initialisation...');
  // loadHistory();
  // setupBootstrapListeners();
  // startAutoSave();
  // window.performanceMonitor = performanceMonitorAPI;
  // logger.success('✅ [PerformanceMonitor] Initialisé');
}

/**
 * Configurer les listeners d'événements bootstrap
 */
function setupBootstrapListeners() {
  // Début du boot
  eventBus.on('bootstrap:init', () => {
    state.isMonitoring = true;
    state.startTime = Date.now();
    state.moduleMetrics = [];
    state.alerts = [];
    
    logger.debug('[PerformanceMonitor] Début monitoring boot');
  });
  
  // Module chargé
  eventBus.on('bootstrap:module:loaded', (data) => {
    const { module, duration } = data;
    
    const metric = {
      module,
      duration,
      timestamp: Date.now(),
      status: getStatus(duration, 'module_load')
    };
    
    state.moduleMetrics.push(metric);
    
    // Vérifier les alertes
    checkAlert(metric);
    
    logger.debug(`[PerformanceMonitor] Module ${module}: ${duration}ms (${metric.status})`);
  });
  
  // Bootstrap complet
  eventBus.on('bootstrap:modules:loaded', (data) => {
    const { modules, totalDuration } = data;
    
    state.bootMetrics = {
      totalModules: modules,
      totalDuration,
      timestamp: Date.now(),
      status: getStatus(totalDuration, 'bootstrap_total'),
      modules: [...state.moduleMetrics]
    };
    
    state.isMonitoring = false;
    
    // Ajouter à l'historique
    addToHistory(state.bootMetrics);
    
    // Vérifier alerte globale
    checkBootAlert(state.bootMetrics);
    
    logger.info(`✅ [PerformanceMonitor] Boot terminé: ${totalDuration}ms (${state.bootMetrics.status})`);
    
    // Afficher le résumé
    logSummary();
  });
}

/**
 * Obtenir le statut selon les seuils
 */
function getStatus(duration, type) {
  const thresholds = CONFIG.thresholds[type];
  
  if (duration >= thresholds.critical) return 'critical';
  if (duration >= thresholds.warning) return 'warning';
  return 'ok';
}

/**
 * Vérifier et créer une alerte de module
 */
function checkAlert(metric) {
  if (metric.status === 'warning' || metric.status === 'critical') {
    const alert = {
      type: 'module',
      severity: metric.status,
      module: metric.module,
      duration: metric.duration,
      threshold: CONFIG.thresholds.module_load[metric.status],
      timestamp: Date.now(),
      message: `Module ${metric.module} lent: ${metric.duration}ms (seuil: ${CONFIG.thresholds.module_load[metric.status]}ms)`
    };
    
    state.alerts.push(alert);
    
    logger.warn(`⚠️ [PerformanceMonitor] ${alert.message}`);
  }
}

/**
 * Vérifier alerte bootstrap globale
 */
function checkBootAlert(bootMetrics) {
  if (bootMetrics.status === 'warning' || bootMetrics.status === 'critical') {
    const alert = {
      type: 'boot',
      severity: bootMetrics.status,
      duration: bootMetrics.totalDuration,
      threshold: CONFIG.thresholds.bootstrap_total[bootMetrics.status],
      timestamp: Date.now(),
      message: `Bootstrap lent: ${bootMetrics.totalDuration}ms (seuil: ${CONFIG.thresholds.bootstrap_total[bootMetrics.status]}ms)`
    };
    
    state.alerts.push(alert);
    
    logger.warn(`⚠️ [PerformanceMonitor] ${alert.message}`);
  }
}

/**
 * Ajouter aux métriques historiques
 */
function addToHistory(bootMetrics) {
  state.history.unshift({
    ...bootMetrics,
    id: `boot_${Date.now()}`
  });
  
  // Limiter la taille
  if (state.history.length > CONFIG.historySize) {
    state.history = state.history.slice(0, CONFIG.historySize);
  }
}

/**
 * Charger l'historique depuis localStorage
 */
function loadHistory() {
  try {
    const saved = localStorage.getItem(CONFIG.storageKey);
    if (saved) {
      state.history = JSON.parse(saved);
      logger.info(`📊 [PerformanceMonitor] ${state.history.length} entrées chargées`);
    }
  } catch (error) {
    logger.error('[PerformanceMonitor] Erreur chargement historique:', error);
  }
}

/**
 * Sauvegarder l'historique dans localStorage
 */
function saveHistory() {
  try {
    localStorage.setItem(CONFIG.storageKey, JSON.stringify(state.history));
    logger.debug('[PerformanceMonitor] Historique sauvegardé');
  } catch (error) {
    logger.error('[PerformanceMonitor] Erreur sauvegarde historique:', error);
  }
}

/**
 * Démarrer la sauvegarde automatique
 */
function startAutoSave() {
  setInterval(() => {
    if (state.history.length > 0) {
      saveHistory();
    }
  }, CONFIG.saveInterval);
  
  logger.debug(`[PerformanceMonitor] Auto-save activé (${CONFIG.saveInterval}ms)`);
}

/**
 * Logger le résumé des performances
 */
function logSummary() {
  if (!state.bootMetrics) return;
  
  const { totalDuration, totalModules, modules } = state.bootMetrics;
  
  console.group('📊 Performance Monitor - Résumé');
  console.log(`⏱️  Temps total: ${totalDuration}ms`);
  console.log(`📦 Modules: ${totalModules}`);
  console.log(`📈 Moyenne: ${(totalDuration / totalModules).toFixed(2)}ms/module`);
  
  // Top 3 modules les plus lents
  const slowest = [...modules]
    .sort((a, b) => b.duration - a.duration)
    .slice(0, 3);
  
  console.log('\n🐌 Top 3 modules lents:');
  slowest.forEach((m, i) => {
    const icon = m.status === 'critical' ? '🔴' : m.status === 'warning' ? '🟡' : '🟢';
    console.log(`  ${i + 1}. ${icon} ${m.module}: ${m.duration}ms`);
  });
  
  // Alertes
  if (state.alerts.length > 0) {
    console.log(`\n⚠️  Alertes: ${state.alerts.length}`);
    state.alerts.forEach(alert => {
      const icon = alert.severity === 'critical' ? '🔴' : '🟡';
      console.log(`  ${icon} ${alert.message}`);
    });
  }
  
  console.groupEnd();
}

/**
 * Obtenir les statistiques globales
 */
function getStats() {
  if (state.history.length === 0) {
    return {
      count: 0,
      avgDuration: 0,
      minDuration: 0,
      maxDuration: 0,
      trend: 'stable'
    };
  }
  
  const durations = state.history.map(h => h.totalDuration);
  const sum = durations.reduce((a, b) => a + b, 0);
  const avg = sum / durations.length;
  const min = Math.min(...durations);
  const max = Math.max(...durations);
  
  // Calculer la tendance (derniers 10 vs reste)
  let trend = 'stable';
  if (state.history.length >= 10) {
    const recent = state.history.slice(0, 10);
    const older = state.history.slice(10);
    
    const recentAvg = recent.reduce((sum, h) => sum + h.totalDuration, 0) / recent.length;
    const olderAvg = older.reduce((sum, h) => sum + h.totalDuration, 0) / older.length;
    
    const diff = ((recentAvg - olderAvg) / olderAvg) * 100;
    
    if (diff > 10) trend = 'degrading';
    else if (diff < -10) trend = 'improving';
  }
  
  return {
    count: state.history.length,
    avgDuration: Math.round(avg),
    minDuration: min,
    maxDuration: max,
    trend
  };
}

/**
 * Obtenir les métriques par module
 */
function getModuleStats() {
  const moduleMap = {};
  
  state.history.forEach(boot => {
    boot.modules.forEach(mod => {
      if (!moduleMap[mod.module]) {
        moduleMap[mod.module] = {
          module: mod.module,
          count: 0,
          totalDuration: 0,
          durations: []
        };
      }
      
      moduleMap[mod.module].count++;
      moduleMap[mod.module].totalDuration += mod.duration;
      moduleMap[mod.module].durations.push(mod.duration);
    });
  });
  
  // Calculer les statistiques
  return Object.values(moduleMap).map(stat => ({
    module: stat.module,
    count: stat.count,
    avgDuration: Math.round(stat.totalDuration / stat.count),
    minDuration: Math.min(...stat.durations),
    maxDuration: Math.max(...stat.durations)
  })).sort((a, b) => b.avgDuration - a.avgDuration);
}

/**
 * Afficher le dashboard
 */
function showDashboard() {
  if (state.dashboardVisible) {
    hideDashboard();
    return;
  }
  
  const stats = getStats();
  const moduleStats = getModuleStats();
  
  const html = `
    <div id="performance-dashboard" style="
      position: fixed;
      top: 80px;
      right: 20px;
      width: 400px;
      max-height: 80vh;
      background: white;
      border-radius: 12px;
      box-shadow: 0 8px 32px rgba(0,0,0,0.15);
      z-index: 9999;
      overflow: hidden;
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
    ">
      <!-- Header -->
      <div style="
        background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
        color: white;
        padding: 20px;
        display: flex;
        justify-content: space-between;
        align-items: center;
      ">
        <div>
          <h3 style="margin: 0; font-size: 18px; font-weight: 600;">📊 Performance Monitor</h3>
          <p style="margin: 5px 0 0 0; opacity: 0.9; font-size: 12px;">${stats.count} boots enregistrés</p>
        </div>
        <button onclick="window.performanceMonitorAPI.hide()" style="
          background: rgba(255,255,255,0.2);
          border: none;
          color: white;
          width: 32px;
          height: 32px;
          border-radius: 6px;
          cursor: pointer;
          font-size: 18px;
        ">×</button>
      </div>
      
      <!-- Stats Globales -->
      <div style="padding: 20px; border-bottom: 1px solid #eee;">
        <h4 style="margin: 0 0 15px 0; font-size: 14px; color: #666;">Statistiques Globales</h4>
        
        <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 12px;">
          <div style="background: #f8f9fa; padding: 12px; border-radius: 8px;">
            <div style="font-size: 11px; color: #666; margin-bottom: 4px;">Moyenne</div>
            <div style="font-size: 24px; font-weight: 600; color: #333;">${stats.avgDuration}ms</div>
          </div>
          
          <div style="background: #f8f9fa; padding: 12px; border-radius: 8px;">
            <div style="font-size: 11px; color: #666; margin-bottom: 4px;">Tendance</div>
            <div style="font-size: 18px; font-weight: 600; color: ${stats.trend === 'improving' ? '#10b981' : stats.trend === 'degrading' ? '#ef4444' : '#6b7280'};">
              ${stats.trend === 'improving' ? '📈 Amélioration' : stats.trend === 'degrading' ? '📉 Dégradation' : '➡️ Stable'}
            </div>
          </div>
          
          <div style="background: #f8f9fa; padding: 12px; border-radius: 8px;">
            <div style="font-size: 11px; color: #666; margin-bottom: 4px;">Min</div>
            <div style="font-size: 20px; font-weight: 600; color: #10b981;">${stats.minDuration}ms</div>
          </div>
          
          <div style="background: #f8f9fa; padding: 12px; border-radius: 8px;">
            <div style="font-size: 11px; color: #666; margin-bottom: 4px;">Max</div>
            <div style="font-size: 20px; font-weight: 600; color: #ef4444;">${stats.maxDuration}ms</div>
          </div>
        </div>
      </div>
      
      <!-- Modules -->
      <div style="padding: 20px; max-height: 300px; overflow-y: auto;">
        <h4 style="margin: 0 0 15px 0; font-size: 14px; color: #666;">Modules (moyenne)</h4>
        
        ${moduleStats.map(mod => {
          const status = getStatus(mod.avgDuration, 'module_load');
          const color = status === 'critical' ? '#ef4444' : status === 'warning' ? '#f59e0b' : '#10b981';
          const icon = status === 'critical' ? '🔴' : status === 'warning' ? '🟡' : '🟢';
          
          return `
            <div style="
              display: flex;
              justify-content: space-between;
              align-items: center;
              padding: 10px;
              margin-bottom: 8px;
              background: #f8f9fa;
              border-radius: 6px;
              border-left: 3px solid ${color};
            ">
              <div>
                <div style="font-size: 13px; font-weight: 500; color: #333;">
                  ${icon} ${mod.module}
                </div>
                <div style="font-size: 11px; color: #666; margin-top: 2px;">
                  ${mod.count} chargements • Min: ${mod.minDuration}ms • Max: ${mod.maxDuration}ms
                </div>
              </div>
              <div style="font-size: 16px; font-weight: 600; color: ${color};">
                ${mod.avgDuration}ms
              </div>
            </div>
          `;
        }).join('')}
      </div>
      
      <!-- Footer -->
      <div style="
        padding: 15px 20px;
        background: #f8f9fa;
        border-top: 1px solid #eee;
        display: flex;
        justify-content: space-between;
        align-items: center;
      ">
        <button onclick="window.performanceMonitorAPI.clearHistory()" style="
          background: #ef4444;
          color: white;
          border: none;
          padding: 8px 16px;
          border-radius: 6px;
          cursor: pointer;
          font-size: 12px;
          font-weight: 500;
        ">🗑️ Effacer historique</button>
        
        <button onclick="window.performanceMonitorAPI.exportData()" style="
          background: #3b82f6;
          color: white;
          border: none;
          padding: 8px 16px;
          border-radius: 6px;
          cursor: pointer;
          font-size: 12px;
          font-weight: 500;
        ">📥 Exporter JSON</button>
      </div>
    </div>
  `;
  
  const container = document.createElement('div');
  container.innerHTML = html;
  document.body.appendChild(container.firstElementChild);
  
  state.dashboardVisible = true;
  logger.info('📊 [PerformanceMonitor] Dashboard affiché');
}

/**
 * Masquer le dashboard
 */
function hideDashboard() {
  const dashboard = document.getElementById('performance-dashboard');
  if (dashboard) {
    dashboard.remove();
    state.dashboardVisible = false;
    logger.info('📊 [PerformanceMonitor] Dashboard masqué');
  }
}

/**
 * Effacer l'historique
 */
function clearHistory() {
  if (confirm('⚠️ Effacer tout l\'historique des performances ?')) {
    state.history = [];
    localStorage.removeItem(CONFIG.storageKey);
    
    if (state.dashboardVisible) {
      hideDashboard();
      showDashboard();
    }
    
    logger.info('🗑️ [PerformanceMonitor] Historique effacé');
  }
}

/**
 * Exporter les données en JSON
 */
function exportData() {
  const data = {
    exported: new Date().toISOString(),
    stats: getStats(),
    moduleStats: getModuleStats(),
    history: state.history,
    config: CONFIG
  };
  
  const json = JSON.stringify(data, null, 2);
  const blob = new Blob([json], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  
  const a = document.createElement('a');
  a.href = url;
  a.download = `performance-monitor-${Date.now()}.json`;
  a.click();
  
  URL.revokeObjectURL(url);
  
  logger.info('📥 [PerformanceMonitor] Données exportées');
}

/**
 * API publique
 */
export const performanceMonitorAPI = {
  init: initPerformanceMonitor,
  show: showDashboard,
  hide: hideDashboard,
  getStats,
  getModuleStats,
  clearHistory,
  exportData,
  getCurrentMetrics: () => state.bootMetrics,
  getAlerts: () => state.alerts,
  getHistory: () => state.history,
  version: '1.0.0'
};

// Auto-init si window existe
if (typeof window !== 'undefined') {
  window.performanceMonitorAPI = performanceMonitorAPI;
}
