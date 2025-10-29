// Script de test pour vérifier les causes
logger.debug('=== TEST CAUSES ===');
logger.debug('1. Dashboard existe ?', typeof window.dashboard);
logger.debug('2. getDowntimeCauses existe ?', typeof window.dashboard?.getDowntimeCauses);

if (window.dashboard && window.dashboard.getDowntimeCauses) {
  const causes = window.dashboard.getDowntimeCauses();
  logger.debug('3. Causes récupérées:', Object.keys(causes).length, 'catégories');
  
  // Tester Réglages Ligne spécifiquement
  if (causes.reglage_ligne) {
    logger.debug('4. Réglages Ligne:', causes.reglage_ligne);
    logger.debug('5. Nombre de causes:', causes.reglage_ligne.causes?.length);
    logger.debug('6. Première cause:', causes.reglage_ligne.causes?.[0]);
  } else {
    logger.error('4. ❌ reglage_ligne non trouvé');
  }
}
