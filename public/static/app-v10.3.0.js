// VERSION: v10.3.0 - ARCHITECTURE MODULAIRE (Fix commentaires écrasent quantités)
// 🚨 v10.3.0 SÉPARATION TOTALE:
//    - SUPPRESSION: Code monolithique v9.6.77 (19k lignes)
//    - NOUVEAU: Architecture modulaire propre
//    - OBJECTIF: Éviter conflits entre modules
//
// 🔥 v10.3.0 CHANGELOG:
//    - FIX CRITIQUE: Les commentaires n'écrasent plus les quantités
//    - ARCHITECTURE: production-sync.js v10.0.4 supprime operator_comment du payload
//    - ARCHITECTURE: comment-handler.js v10.1.5 route vers /api/comments
//    - ARCHITECTURE: app.js v10.3.0 ne fait que coordonner les modules
//
// 📦 MODULES CHARGÉS (dans index.tsx):
//    - /static/logger.js
//    - /static/auth-check.js
//    - /static/utils/d1-session.js
//    - /static/utils/fetch-with-retry.js
//    - /static/utils/DatabaseManager.js
//    - /static/core/production-state-manager.js
//    - /static/core/protection-manager.js
//    - /static/core/mode-manager.js
//    - /static/core/production-sync.js (v10.0.4 - SUPPRIME operator_comment)
//    - /static/core/comment-handler.js (v10.1.5 - Route vers /api/comments)
//    - /static/core/audit-viewer.js
//    - /static/core/time-travel.js
//    - /static/core/4-layer-save-system.js
//    - /static/core/reactive-priority-alerts.js
//    - /static/utils/SaveMonitor.js
//    - /static/components/SaveStatusIndicator.js
//    - /static/utils/date-navigation.js
//    - /static/modules/performance-indicator.js
//
// 🎯 STRATÉGIE:
//    - Ce fichier app.js v10.3.0 est MINIMAL
//    - Tout le code métier est dans les modules
//    - Pas de duplication de code
//    - Pas de conflit entre modules

(function() {
  'use strict';

  console.log(`
╔════════════════════════════════════════════════════════════════╗
║                                                                ║
║   📦 APPLICATION v10.3.0 - ARCHITECTURE MODULAIRE              ║
║                                                                ║
║   ✅ FIX CRITIQUE: Commentaires n'écrasent plus quantités     ║
║                                                                ║
║   🔧 MODULES:                                                  ║
║      • production-sync.js v10.0.4 (SUPPRIME operator_comment) ║
║      • comment-handler.js v10.1.5 (Route /api/comments)       ║
║                                                                ║
╚════════════════════════════════════════════════════════════════╝
  `);

  // 📌 VERSION
  window.APP_VERSION = 'v10.3.0';
  
  // ✅ Vérifier que les modules critiques sont chargés
  const requiredModules = [
    { name: 'window.ProductionSync', obj: window.ProductionSync },
    { name: 'window.CommentHandler', obj: window.CommentHandler },
    { name: 'window.DatabaseManager', obj: window.DatabaseManager },
    { name: 'window.logger', obj: window.logger }
  ];

  let allModulesLoaded = true;
  requiredModules.forEach(module => {
    if (!module.obj) {
      console.error(`❌ MODULE MANQUANT: ${module.name}`);
      allModulesLoaded = false;
    } else {
      console.log(`✅ MODULE CHARGÉ: ${module.name}`);
    }
  });

  if (allModulesLoaded) {
    console.log('✅ TOUS LES MODULES CRITIQUES SONT CHARGÉS');
  } else {
    console.error('❌ CERTAINS MODULES CRITIQUES SONT MANQUANTS');
  }

  // 🎯 INITIALISATION GLOBALE
  window.addEventListener('DOMContentLoaded', () => {
    console.log('🚀 DOM chargé - Application v10.3.0 prête');
    
    // Afficher les versions des modules critiques
    if (window.ProductionSync && window.ProductionSync.version) {
      console.log(`   • ProductionSync: ${window.ProductionSync.version}`);
    }
    if (window.CommentHandler && window.CommentHandler.version) {
      console.log(`   • CommentHandler: ${window.CommentHandler.version}`);
    }

    // 🚀 CHARGER LES DONNÉES DE PRODUCTION (CRITIQUE)
    console.log('📊 [v10.3.0] Chargement des données de production...');
    
    // Attendre que window.dashboard soit initialisé
    const waitForDashboard = (attempts = 0, maxAttempts = 20) => {
      if (window.dashboard && typeof window.dashboard.loadProductionData === 'function') {
        console.log(`✅ [v10.3.0] window.dashboard.loadProductionData trouvé (tentative ${attempts + 1})`);
        console.log('🔄 [v10.3.0] Appel window.dashboard.loadProductionData()...');
        window.dashboard.loadProductionData();
      } else if (attempts < maxAttempts) {
        console.log(`⏳ [v10.3.0] Attente window.dashboard (tentative ${attempts + 1}/${maxAttempts})...`);
        setTimeout(() => waitForDashboard(attempts + 1, maxAttempts), 200);
      } else {
        console.error('❌ [v10.3.0] window.dashboard.loadProductionData NON TROUVÉ après 20 tentatives (4 secondes)');
        console.log('⚠️ [v10.3.0] Les données ne seront pas chargées automatiquement');
        console.log('💡 [v10.3.0] Cliquez sur "Actualiser Données" pour charger manuellement');
      }
    };
    
    // Commencer à attendre après 500ms
    setTimeout(() => waitForDashboard(), 500);
  });

  // 🚨 DÉTECTION PROBLÈMES
  window.addEventListener('error', (event) => {
    console.error('❌ ERREUR GLOBALE:', {
      message: event.message,
      filename: event.filename,
      lineno: event.lineno,
      colno: event.colno
    });
  });

  // 📊 STATISTIQUES PERFORMANCES
  if (performance && performance.timing) {
    window.addEventListener('load', () => {
      const loadTime = performance.timing.loadEventEnd - performance.timing.navigationStart;
      console.log(`⚡ Temps de chargement total: ${loadTime}ms`);
    });
  }

})();
