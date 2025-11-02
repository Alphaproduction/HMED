/**
 * Empty Fields Patch Module
 * Correctif pour gérer les cases vides dans le tableau
 * Extrait depuis empty-fields-fix.js
 */

export function applyEmptyFieldsPatch(dashboard) {
  // 🔇 v2.9.17: Logs désactivés pour console propre
  if (window.CONFIG?.DEBUG) {
    console.log('🛠️ [Empty Fields Patch] Application du correctif cases vides...');
  }
  
  // Vérifier que le dashboard est initialisé
  if (!dashboard) {
    console.error('❌ [Empty Fields Patch] Dashboard non fourni');
    return;
  }
  
  // Le code de empty-fields-fix.js s'exécute déjà globalement
  // Ce module sert de point d'entrée pour migration future
  
  // 🔇 v2.9.17: Log désactivé pour console propre
  if (window.CONFIG?.DEBUG) {
    console.log('✅ [Empty Fields Patch] Correctif cases vides chargé');
  }
  
  return {
    name: 'empty-fields-patch',
    version: '1.0.0',
    applied: true
  };
}

/**
 * Fonction utilitaire: Corriger manuellement les cases vides
 */
export function fixEmptyFields() {
  const tbody = document.querySelector('#productionTable tbody');
  if (!tbody) {
    console.warn('⚠️ [Empty Fields Patch] Tableau non trouvé');
    return 0;
  }
  
  let fixedCount = 0;
  const rows = tbody.querySelectorAll('tr[data-hour]');
  
  rows.forEach(row => {
    // Vérifier et corriger les cellules vides
    const inputs = row.querySelectorAll('input[type="number"]');
    inputs.forEach(input => {
      if (input.value === '' || input.value === null) {
        input.value = '0';
        fixedCount++;
      }
    });
  });
  
  console.log(`🔧 [Empty Fields Patch] ${fixedCount} cases corrigées`);
  return fixedCount;
}

// Export API publique
export const emptyFieldsAPI = {
  fix: fixEmptyFields
};
