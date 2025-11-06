/**
 * System Diagnostic Module
 * 
 * Outils de diagnostic pour vérifier l'état du système
 * - Vérification modules chargés
 * - Vérification éléments DOM
 * - Tests de connectivité
 * - Diagnostics performance
 * 
 * @version 1.0.0
 * @date 2025-01-06
 */

const logger = window.logger;

/**
 * Diagnostiquer les modules chargés
 */
export function diagnoseModules() {
  logger.debug('='.repeat(60));
  logger.debug('DIAGNOSTIC MODULES SYSTÈME');
  logger.debug('='.repeat(60));

  const modules = {
    'multiDowntimeJustifications': window.multiDowntimeJustifications,
    'dashboard': window.dashboard,
    'eventBus': window.eventBus,
    'performanceMonitor': window.performanceMonitor,
    'hourlyReminder': window.hourlyReminder,
    'customDowntimeCausesAPI': window.customDowntimeCausesAPI,
    'DowntimePersistence': window.DowntimePersistence
  };

  const results = {};

  Object.entries(modules).forEach(([name, module]) => {
    const exists = !!module;
    const type = typeof module;
    const methods = exists ? Object.keys(module).length : 0;

    results[name] = { exists, type, methods };

    logger.debug(`\n📦 ${name}:`);
    logger.debug(`  Status: ${exists ? '✅ Chargé' : '❌ Non chargé'}`);
    if (exists) {
      logger.debug(`  Type: ${type}`);
      logger.debug(`  Méthodes/Props: ${methods}`);
      if (methods <= 10) {
        logger.debug(`  Keys:`, Object.keys(module));
      }
    }
  });

  logger.debug('\n' + '='.repeat(60));

  return results;
}

/**
 * Diagnostiquer les éléments DOM
 */
export function diagnoseDOMElements() {
  logger.debug('='.repeat(60));
  logger.debug('DIAGNOSTIC ÉLÉMENTS DOM');
  logger.debug('='.repeat(60));

  const elements = [
    'multiDowntimeJustificationModal',
    'addCauseModal',
    'selectCauseModal',
    'durationInputModal',
    'downtimeJustificationModal',
    'downtimeCausesModal',
    'performance-dashboard',
    'hourly-reminder-modal'
  ];

  const results = {};

  elements.forEach(id => {
    const el = document.getElementById(id);
    const exists = !!el;
    
    results[id] = {
      exists,
      visible: exists ? (el.style.display !== 'none') : false,
      parent: exists ? el.parentElement?.tagName : null
    };

    logger.debug(`\n🎨 #${id}:`);
    logger.debug(`  Status: ${exists ? '✅ Existe' : '❌ Manquant'}`);
    if (exists) {
      logger.debug(`  Visible: ${el.style.display !== 'none' ? 'Oui' : 'Non'}`);
      logger.debug(`  Parent: ${el.parentElement?.tagName || 'unknown'}`);
    }
  });

  logger.debug('\n' + '='.repeat(60));

  return results;
}

/**
 * Diagnostiquer les performances
 */
export function diagnosePerformance() {
  logger.debug('='.repeat(60));
  logger.debug('DIAGNOSTIC PERFORMANCES');
  logger.debug('='.repeat(60));

  const results = {
    memory: null,
    navigation: null,
    resources: []
  };

  // Mémoire (si disponible)
  if (performance.memory) {
    results.memory = {
      used: Math.round(performance.memory.usedJSHeapSize / 1024 / 1024),
      total: Math.round(performance.memory.totalJSHeapSize / 1024 / 1024),
      limit: Math.round(performance.memory.jsHeapSizeLimit / 1024 / 1024)
    };

    logger.debug('\n💾 Mémoire JavaScript:');
    logger.debug(`  Utilisée: ${results.memory.used} MB`);
    logger.debug(`  Totale: ${results.memory.total} MB`);
    logger.debug(`  Limite: ${results.memory.limit} MB`);
    logger.debug(`  Usage: ${Math.round((results.memory.used / results.memory.limit) * 100)}%`);
  }

  // Navigation timing
  const nav = performance.getEntriesByType('navigation')[0];
  if (nav) {
    results.navigation = {
      domContentLoaded: Math.round(nav.domContentLoadedEventEnd - nav.fetchStart),
      loadComplete: Math.round(nav.loadEventEnd - nav.fetchStart),
      domInteractive: Math.round(nav.domInteractive - nav.fetchStart)
    };

    logger.debug('\n⏱️  Navigation Timing:');
    logger.debug(`  DOM Content Loaded: ${results.navigation.domContentLoaded}ms`);
    logger.debug(`  Load Complete: ${results.navigation.loadComplete}ms`);
    logger.debug(`  DOM Interactive: ${results.navigation.domInteractive}ms`);
  }

  // Ressources (top 10 plus lentes)
  const resources = performance.getEntriesByType('resource')
    .map(r => ({
      name: r.name.split('/').pop(),
      duration: Math.round(r.duration),
      size: r.transferSize || 0
    }))
    .sort((a, b) => b.duration - a.duration)
    .slice(0, 10);

  results.resources = resources;

  if (resources.length > 0) {
    logger.debug('\n📦 Top 10 Ressources Lentes:');
    resources.forEach((r, i) => {
      logger.debug(`  ${i + 1}. ${r.name}: ${r.duration}ms (${Math.round(r.size / 1024)}KB)`);
    });
  }

  logger.debug('\n' + '='.repeat(60));

  return results;
}

/**
 * Diagnostiquer le stockage localStorage
 */
export function diagnoseStorage() {
  logger.debug('='.repeat(60));
  logger.debug('DIAGNOSTIC LOCALSTORAGE');
  logger.debug('='.repeat(60));

  const results = {
    keys: [],
    totalSize: 0,
    quota: null
  };

  // Lister toutes les clés
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);
    const value = localStorage.getItem(key);
    const size = new Blob([value]).size;

    results.keys.push({
      key,
      size: Math.round(size / 1024 * 10) / 10, // KB avec 1 décimale
      preview: value.substring(0, 50)
    });

    results.totalSize += size;
  }

  // Trier par taille
  results.keys.sort((a, b) => b.size - a.size);

  // Quota (estimation)
  const quotaEstimate = 5 * 1024 * 1024; // 5 MB typique
  results.quota = {
    used: Math.round(results.totalSize / 1024 * 10) / 10,
    estimate: Math.round(quotaEstimate / 1024),
    percentage: Math.round((results.totalSize / quotaEstimate) * 100)
  };

  logger.debug('\n💾 LocalStorage:');
  logger.debug(`  Clés: ${results.keys.length}`);
  logger.debug(`  Taille totale: ${results.quota.used} KB`);
  logger.debug(`  Quota estimé: ${results.quota.estimate} KB`);
  logger.debug(`  Usage: ${results.quota.percentage}%`);

  logger.debug('\n📋 Top 10 Clés Plus Volumineuses:');
  results.keys.slice(0, 10).forEach((item, i) => {
    logger.debug(`  ${i + 1}. ${item.key}: ${item.size} KB`);
  });

  logger.debug('\n' + '='.repeat(60));

  return results;
}

/**
 * Exécuter diagnostic complet
 */
export function runFullDiagnostic() {
  logger.info('🔍 [SystemDiagnostic] Début diagnostic complet...\n');

  const results = {
    modules: diagnoseModules(),
    dom: diagnoseDOMElements(),
    performance: diagnosePerformance(),
    storage: diagnoseStorage(),
    timestamp: new Date().toISOString()
  };

  logger.info('\n✅ [SystemDiagnostic] Diagnostic terminé\n');

  return results;
}

/**
 * Exporter le diagnostic en JSON
 */
export function exportDiagnostic() {
  const results = runFullDiagnostic();

  const json = JSON.stringify(results, null, 2);
  const blob = new Blob([json], { type: 'application/json' });
  const url = URL.createObjectURL(blob);

  const a = document.createElement('a');
  a.href = url;
  a.download = `diagnostic-${Date.now()}.json`;
  a.click();

  URL.revokeObjectURL(url);

  logger.info('📥 [SystemDiagnostic] Diagnostic exporté');
}

/**
 * Initialiser le module de diagnostic
 */
export function initSystemDiagnostic() {
  logger.info('🚀 [SystemDiagnostic] Initialisation...');

  // Exposer l'API
  window.systemDiagnostic = systemDiagnosticAPI;

  // Commande rapide
  logger.info('💡 Commandes disponibles:');
  logger.info('  - window.systemDiagnostic.run() → Diagnostic complet');
  logger.info('  - window.systemDiagnostic.modules() → Vérifier modules');
  logger.info('  - window.systemDiagnostic.performance() → Check performance');
  logger.info('  - window.systemDiagnostic.export() → Exporter JSON');

  logger.success('✅ [SystemDiagnostic] Initialisé');
}

/**
 * API publique
 */
export const systemDiagnosticAPI = {
  init: initSystemDiagnostic,
  run: runFullDiagnostic,
  modules: diagnoseModules,
  dom: diagnoseDOMElements,
  performance: diagnosePerformance,
  storage: diagnoseStorage,
  export: exportDiagnostic,
  version: '1.0.0'
};

// Auto-init si window existe
if (typeof window !== 'undefined') {
  window.systemDiagnosticAPI = systemDiagnosticAPI;
}
