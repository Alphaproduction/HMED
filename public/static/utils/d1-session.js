/**
 * 🚨 v2.3.11: D1 Session Manager
 * Gère les bookmarks D1 pour garantir la cohérence séquentielle (read-after-write)
 * 
 * Basé sur Cloudflare D1 Sessions API:
 * https://blog.cloudflare.com/d1-read-replication-beta/
 * 
 * Garanties:
 * - Read-your-own-writes: Les lectures voient toujours les écritures précédentes
 * - Sequential consistency: Ordre total des écritures
 * - Writes-follow-reads: Les écritures voient les lectures précédentes
 */

class D1SessionManager {
  constructor() {
    // Bookmark actuel de la session (timestamp Lamport)
    this.bookmark = null;
    
    // Stockage localStorage pour persistance inter-requêtes
    this.STORAGE_KEY = 'd1_session_bookmark';
    
    // Charger le bookmark depuis localStorage au démarrage
    this.loadBookmark();
    
    if (window.logger) window.logger.debug('[D1 Session] Manager initialisé, bookmark:', this.bookmark || 'first-unconstrained');
  }

  /**
   * Charge le bookmark depuis localStorage
   */
  loadBookmark() {
    try {
      const stored = localStorage.getItem(this.STORAGE_KEY);
      if (stored) {
        this.bookmark = stored;
        if (window.logger) window.logger.debug('[D1 Session] Bookmark chargé depuis localStorage:', this.bookmark);
      }
    } catch (e) {
      if (window.logger) window.logger.warn('[D1 Session] Impossible de charger bookmark:', e);
    }
  }

  /**
   * Sauvegarde le bookmark dans localStorage
   */
  saveBookmark() {
    if (!this.bookmark) return;
    
    try {
      localStorage.setItem(this.STORAGE_KEY, this.bookmark);
    } catch (e) {
      if (window.logger) window.logger.warn('[D1 Session] Impossible de sauvegarder bookmark:', e);
    }
  }

  /**
   * Obtient le bookmark actuel pour l'inclure dans les requêtes
   * @returns {string|null} Le bookmark ou null si aucun
   */
  getBookmark() {
    return this.bookmark || null;
  }

  /**
   * Met à jour le bookmark depuis la réponse du serveur
   * @param {Response} response - Réponse fetch contenant potentiellement un header x-d1-bookmark
   */
  updateFromResponse(response) {
    const newBookmark = response.headers.get('x-d1-bookmark');
    
    if (newBookmark && newBookmark !== this.bookmark) {
      if (window.logger) window.logger.debug('[D1 Session] Bookmark mis à jour:', this.bookmark, '→', newBookmark);
      this.bookmark = newBookmark;
      this.saveBookmark();
    }
  }

  /**
   * Wrapper pour fetch qui ajoute automatiquement le bookmark
   * et met à jour le bookmark depuis la réponse
   * 
   * @param {string} url - URL de l'API
   * @param {RequestInit} options - Options fetch
   * @returns {Promise<Response>} Réponse fetch
   */
  // 🚨 v2.3.16: Arrow function pour préserver le contexte 'this'
  // 🚨 v2.3.17: FIX CRITIQUE - Utiliser window.fetch pour éviter récursion infinie
  fetch = async (url, options = {}) => {
    // Préparer les headers
    const headers = new Headers(options.headers || {});
    
    // Ajouter le bookmark si disponible
    if (this.bookmark) {
      headers.set('x-d1-bookmark', this.bookmark);
    }
    
    // Exécuter la requête avec le bookmark
    // ⚠️ IMPORTANT: Utiliser window.fetch (natif) et non this.fetch (récursion infinie)
    const response = await window.fetch(url, {
      ...options,
      headers
    });
    
    // Mettre à jour le bookmark depuis la réponse
    this.updateFromResponse(response);
    
    return response;
  }

  /**
   * Reset le bookmark (pour tests ou déconnexion)
   */
  reset() {
    if (window.logger) window.logger.debug('[D1 Session] Reset bookmark');
    this.bookmark = null;
    try {
      localStorage.removeItem(this.STORAGE_KEY);
    } catch (e) {
      if (window.logger) window.logger.warn('[D1 Session] Impossible de supprimer bookmark:', e);
    }
  }
}

// 🚨 v2.3.15: Promise pour synchronisation avec QueueManager (évite race condition)
let resolveD1Ready;
window.d1SessionReady = new Promise((resolve) => {
  resolveD1Ready = resolve;
});

// 🚨 v2.3.14: Instance globale unique (pas d'export - déjà sur window)
window.d1Session = new D1SessionManager();

// Résoudre la Promise après initialisation complète
setTimeout(() => {
  if (window.logger) window.logger.debug('[D1 Session] Résolution de d1SessionReady - QueueManager peut démarrer');
  resolveD1Ready(true);
}, 100); // Petit délai pour garantir que loadBookmark() est terminé
