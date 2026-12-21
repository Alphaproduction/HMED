/**
 * Script de test automatisé pour vérifier le fix v1.0.15 des Alertes Prioritaires
 * Test: "00" doit générer des alertes avec downtime >= 5 min
 */

import puppeteer from 'puppeteer';

(async () => {
  console.log('🚀 Lancement du test des Alertes Prioritaires v1.0.15\n');

  const browser = await puppeteer.launch({
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox']
  });

  const page = await browser.newPage();

  // Capture tous les logs console
  const logs = [];
  page.on('console', msg => {
    const text = msg.text();
    logs.push(text);
    console.log(`📋 [CONSOLE] ${text}`);
  });

  try {
    // 1. Naviguer vers la page de login
    console.log('1️⃣ Navigation vers login...');
    await page.goto('https://3000-i82zcnpubhw0qzg6zfv51-82b888ba.sandbox.novita.ai/static/login', {
      waitUntil: 'networkidle0',
      timeout: 60000
    });

    // 2. Remplir le formulaire de connexion
    console.log('2️⃣ Connexion avec utilisateur de test...');
    await page.type('#username', process.env.HMED_TEST_USERNAME || '');
    await page.type('#password', process.env.HMED_TEST_PASSWORD || '');
    await page.click('button[type="submit"]');

    // 3. Attendre le chargement du dashboard
    console.log('3️⃣ Attente du dashboard...');
    await page.waitForNavigation({ waitUntil: 'networkidle0', timeout: 60000 });

    // Attendre que le dashboard charge les données
    await page.waitForTimeout(5000);

    // 4. Vérifier les logs critiques
    console.log('\n4️⃣ Analyse des logs console:\n');

    const updateAlertsLog = logs.find(l => l.includes('[updatePriorityAlerts] DÉMARRAGE'));
    const dataPassedLog = logs.find(l => l.includes('Utilisation des données passées'));
    const summaryLog = logs.find(l => l.includes('[updatePriorityAlerts] RÉSUMÉ'));
    const displayLog = logs.find(l => l.includes('[displayPriorityAlerts]'));

    console.log('✅ updatePriorityAlerts appelé:', !!updateAlertsLog);
    console.log('✅ Données API utilisées:', !!dataPassedLog);
    console.log('✅ Résumé généré:', !!summaryLog);
    console.log('✅ displayPriorityAlerts appelé:', !!displayLog);

    // Extraire le nombre d'alertes du résumé
    if (summaryLog) {
      const match = summaryLog.match(/Alerts générées: (\d+)/);
      if (match) {
        console.log(`\n📊 Alertes générées: ${match[1]}`);
      }
    }

    // 5. Vérifier le DOM
    console.log('\n5️⃣ Vérification du DOM:\n');

    const alertsHTML = await page.evaluate(() => {
      const container = document.querySelector('.priority-alerts-container');
      if (!container) return 'Container introuvable';
      
      const alerts = container.querySelectorAll('.alert');
      return {
        containerExists: true,
        alertsCount: alerts.length,
        innerHTML: container.innerHTML.substring(0, 500),
        hasContent: container.innerHTML.length > 100
      };
    });

    console.log('Container trouvé:', alertsHTML.containerExists);
    console.log('Nombre d\'alertes dans DOM:', alertsHTML.alertsCount);
    console.log('Container a du contenu:', alertsHTML.hasContent);
    
    if (alertsHTML.innerHTML && alertsHTML.innerHTML !== 'Container introuvable') {
      console.log('\n📄 Aperçu HTML:\n', alertsHTML.innerHTML);
    }

    // 6. Screenshot pour vérification visuelle
    console.log('\n6️⃣ Capture d\'écran...');
    await page.screenshot({ path: '/home/user/webapp/test-screenshot.png', fullPage: true });
    console.log('✅ Screenshot sauvegardé: /home/user/webapp/test-screenshot.png');

    // 7. Résumé final
    console.log('\n' + '='.repeat(60));
    console.log('📊 RÉSUMÉ DU TEST v1.0.15');
    console.log('='.repeat(60));

    const success = updateAlertsLog && dataPassedLog && alertsHTML.alertsCount > 0;

    if (success) {
      console.log('✅ TEST RÉUSSI - Les alertes sont affichées correctement');
      console.log(`   - Alertes détectées: ${alertsHTML.alertsCount}`);
    } else {
      console.log('❌ TEST ÉCHOUÉ - Problème détecté:');
      if (!updateAlertsLog) console.log('   - updatePriorityAlerts non appelé');
      if (!dataPassedLog) console.log('   - Données API non utilisées');
      if (alertsHTML.alertsCount === 0) console.log('   - Aucune alerte dans le DOM');
    }

    console.log('='.repeat(60) + '\n');

    // Afficher tous les logs qui contiennent [Alerte]
    console.log('\n📋 Logs détaillés des alertes:\n');
    const alertLogs = logs.filter(l => l.includes('[Alerte]'));
    alertLogs.forEach(log => console.log(log));

  } catch (error) {
    console.error('❌ Erreur pendant le test:', error.message);
    console.error(error.stack);
  } finally {
    await browser.close();
  }
})();
