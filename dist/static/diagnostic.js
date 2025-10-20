console.log('='.repeat(60));
console.log('DIAGNOSTIC SYSTÈME JUSTIFICATIONS MULTIPLES');
console.log('='.repeat(60));

// 1. Vérifier que le module existe
console.log('\n1️⃣ MODULE CHARGÉ:');
console.log('  window.multiDowntimeJustifications:', typeof window.multiDowntimeJustifications);
if (window.multiDowntimeJustifications) {
  console.log('  ✅ Module chargé correctement');
  console.log('  Méthodes disponibles:', Object.keys(window.multiDowntimeJustifications));
} else {
  console.error('  ❌ Module NON chargé !');
}

// 2. Vérifier les modales HTML
console.log('\n2️⃣ MODALES HTML:');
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
  console.log(`  ${id}:`, el ? '✅ Existe' : '❌ Manquant');
});

// 3. Vérifier causesList
console.log('\n3️⃣ ÉLÉMENT CAUSESL IST:');
const causesLists = document.querySelectorAll('[id="causesList"]');
console.log('  Nombre de causesList trouvés:', causesLists.length);
causesLists.forEach((el, idx) => {
  console.log(`  causesList ${idx + 1}:`, {
    parent: el.parentElement.parentElement.parentElement?.id || 'unknown',
    innerHTML: el.innerHTML.substring(0, 50) + '...',
    children: el.children.length
  });
});

// 4. Vérifier dashboard
console.log('\n4️⃣ DASHBOARD:');
console.log('  window.dashboard:', typeof window.dashboard);
console.log('  getDowntimeCauses:', typeof window.dashboard?.getDowntimeCauses);

// 5. Test manuel
console.log('\n5️⃣ TEST MANUEL:');
console.log('Pour tester manuellement, exécutez:');
console.log('  window.multiDowntimeJustifications.open(45, "importante", "08:00", 1);');

console.log('\n' + '='.repeat(60));
