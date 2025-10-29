logger.debug('='.repeat(60));
logger.debug('DIAGNOSTIC SYSTÈME JUSTIFICATIONS MULTIPLES');
logger.debug('='.repeat(60));

// 1. Vérifier que le module existe
logger.info('\n1️⃣ MODULE CHARGÉ:');
logger.debug('  window.multiDowntimeJustifications:', typeof window.multiDowntimeJustifications);
if (window.multiDowntimeJustifications) {
  logger.info('  ✅ Module chargé correctement');
  logger.debug('  Méthodes disponibles:', Object.keys(window.multiDowntimeJustifications));
} else {
  logger.error('  ❌ Module NON chargé !');
}

// 2. Vérifier les modales HTML
logger.debug('\n2️⃣ MODALES HTML:');
const modals = [
  'multiDowntimeJustificationModal',
  'addCauseModal',
  'selectCauseModal',
  'durationInputModal',
  'downtimeJustificationModal',  // ancienne
  'downtimeCausesModal'           // ancienne
];

modals.forEach(id => {
  const el = document.getElementById(id);
  logger.error(`  ${id}:`, el ? '✅ Existe' : '❌ Manquant');
});

// 3. Vérifier causesList
logger.debug('\n3️⃣ ÉLÉMENT CAUSESL IST:');
const causesLists = document.querySelectorAll('[id="causesList"]');
logger.debug('  Nombre de causesList trouvés:', causesLists.length);
causesLists.forEach((el, idx) => {
  logger.debug(`  causesList ${idx + 1}:`, {
    parent: el.parentElement.parentElement.parentElement?.id || 'unknown',
    innerHTML: el.innerHTML.substring(0, 50) + '...',
    children: el.children.length
  });
});

// 4. Vérifier dashboard
logger.debug('\n4️⃣ DASHBOARD:');
logger.debug('  window.dashboard:', typeof window.dashboard);
logger.debug('  getDowntimeCauses:', typeof window.dashboard?.getDowntimeCauses);

// 5. Test manuel
logger.debug('\n5️⃣ TEST MANUEL:');
logger.debug('Pour tester manuellement, exécutez:');
logger.debug('  window.multiDowntimeJustifications.open(45, "importante", "08:00", 1);');

logger.debug('\n' + '='.repeat(60));
