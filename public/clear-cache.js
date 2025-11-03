// 🔥 v1.0.29 - Script d'invalidation de cache
// Force le rechargement complet en supprimant tous les Service Workers

(async function clearAllCaches() {
  console.log('🔥 [v1.0.29] INVALIDATION CACHE TOTALE');
  
  // 1. Supprimer tous les Service Workers
  if ('serviceWorker' in navigator) {
    const registrations = await navigator.serviceWorker.getRegistrations();
    for (const registration of registrations) {
      await registration.unregister();
      console.log('✅ Service Worker désinstallé');
    }
  }
  
  // 2. Supprimer tous les caches
  if ('caches' in window) {
    const cacheNames = await caches.keys();
    for (const cacheName of cacheNames) {
      await caches.delete(cacheName);
      console.log(`✅ Cache supprimé: ${cacheName}`);
    }
  }
  
  // 3. Recharger sans cache
  console.log('🔄 Rechargement forcé...');
  window.location.reload(true);
})();
