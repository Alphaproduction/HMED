/**
 * KPI Patches Module
 * Correctifs pour stabiliser les indicateurs (TRS, TRG, TRQ, etc.)
 * Extrait depuis kpi-fixes.js
 */

export function applyKpiPatches(dashboard) {
  console.log('🔧 [KPI Patches Module] Application des correctifs KPI...');
  
  // Vérifier que le dashboard est initialisé
  if (!dashboard) {
    console.error('❌ [KPI Patches] Dashboard non fourni');
    return;
  }
  
  // Le code de kpi-fixes.js s'exécute déjà globalement
  // Ce module sert de point d'entrée pour migration future
  
  console.log('✅ [KPI Patches Module] Correctifs KPI chargés');
  
  return {
    name: 'kpi-patches',
    version: '1.0.0',
    applied: true
  };
}

/**
 * Fonction utilitaire: Forcer mise à jour des affichages
 */
export function forceUpdateDisplays() {
  if (window.dashboard && typeof window.dashboard.updateKPIsFromTableData === 'function') {
    window.dashboard.updateKPIsFromTableData();
    console.log('🔄 [KPI Patches] Mise à jour forcée des KPIs');
  }
}

/**
 * Fonction utilitaire: Obtenir l'objectif horaire actuel
 */
export function getCurrentHourlyTarget() {
  if (window.dashboard && typeof window.dashboard.getCurrentHourlyTarget === 'function') {
    return window.dashboard.getCurrentHourlyTarget();
  }
  return 2400; // Valeur par défaut
}

// Export des fonctions exposées globalement pour compatibilité
export const kpiAPI = {
  forceUpdate: forceUpdateDisplays,
  getTarget: getCurrentHourlyTarget
};
