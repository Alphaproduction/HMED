// Script de test pour vérifier les causes
console.log('=== TEST CAUSES ===');
console.log('1. Dashboard existe ?', typeof window.dashboard);
console.log('2. getDowntimeCauses existe ?', typeof window.dashboard?.getDowntimeCauses);

if (window.dashboard && window.dashboard.getDowntimeCauses) {
  const causes = window.dashboard.getDowntimeCauses();
  console.log('3. Causes récupérées:', Object.keys(causes).length, 'catégories');
  
  // Tester Réglages Ligne spécifiquement
  if (causes.reglage_ligne) {
    console.log('4. Réglages Ligne:', causes.reglage_ligne);
    console.log('5. Nombre de causes:', causes.reglage_ligne.causes?.length);
    console.log('6. Première cause:', causes.reglage_ligne.causes?.[0]);
  } else {
    console.error('4. ❌ reglage_ligne non trouvé');
  }
}
