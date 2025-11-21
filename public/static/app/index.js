/**
 * 🚀 APP ENTRY POINT v9.2.5
 * Wrapper modulaire pour app.js monolithique
 * 
 * ARCHITECTURE:
 * - app.js reste monolithique (pour l'instant)
 * - Ce fichier structure les exports pour futur refactoring
 * - Permet lazy loading et code splitting progressif
 */

console.log('📦 [APP v9.2.5] Chargement modulaire...');

// Import du fichier monolithique (temporaire)
// TODO: Diviser app.js en modules séparés
import('../app.js').then(() => {
  console.log('✅ [APP] Dashboard chargé');
  
  // Exposer les exports principaux
  if (window.dashboard) {
    window.Dashboard = window.dashboard.constructor;
  }
  
  // Émettre événement pour signaler que l'app est prête
  window.dispatchEvent(new CustomEvent('app-ready'));
}).catch(error => {
  console.error('❌ [APP] Erreur chargement:', error);
});

// Exports pour futurs modules
export const AppConfig = {
  version: '9.2.5',
  modules: {
    dashboard: true,
    productionSync: true,
    chartManager: true
  }
};
