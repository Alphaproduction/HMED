/**
 * ============================================================
 * 📝 v10.0.0 - COMMENT HANDLER - GESTION INDÉPENDANTE COMMENTAIRES
 * ============================================================
 * 
 * OBJECTIF: Intercepter les modifications de commentaires et les router
 * vers l'API dédiée /api/comments au lieu de l'API production
 * 
 * ARCHITECTURE:
 * - Les commentaires sont stockés dans production_comments (table séparée)
 * - Les quantités restent dans production_data (table principale)
 * - AUCUN risque d'écrasement croisé
 * 
 * ACTIVATION:
 * Ce module s'active automatiquement via la délégation d'événements sur <tbody>
 */

class CommentHandler {
  constructor() {
    this.debounceTimers = new Map();
    this.DEBOUNCE_DELAY = 1000; // 1 seconde
    
    this.init();
  }
  
  init() {
    console.log('📝 [v10.1.3 CommentHandler] Initialisation...');
    console.log(`   → ProductionSync disponible: ${!!window.ProductionSync}`);
    console.log(`   → saveCommentOnly disponible: ${typeof window.ProductionSync?.saveCommentOnly === 'function'}`);
    
    // Vérifier que ProductionSync est prêt (avec retry)
    if (!window.ProductionSync?.saveCommentOnly) {
      console.warn('⏳ [v10.1.3] ProductionSync pas encore prêt, retry dans 500ms...');
      setTimeout(() => this.init(), 500);
      return;
    }
    
    // Attendre que le DOM soit prêt
    if (document.readyState === 'loading') {
      console.log('⏳ [v10.1.3] DOM pas encore prêt, attente DOMContentLoaded...');
      document.addEventListener('DOMContentLoaded', () => this.init());
      return;
    }
    
    // Délégation d'événements sur le tbody
    const tbody = document.getElementById('productionTableBody');
    if (!tbody) {
      console.warn('📝 [v10.1.3] productionTableBody introuvable, retry dans 1s...');
      setTimeout(() => this.init(), 1000);
      return;
    }
    
    // Écouter les événements blur et input sur les champs commentaire
    tbody.addEventListener('blur', this.handleCommentBlur.bind(this), true);
    tbody.addEventListener('input', this.handleCommentInput.bind(this), true);
    
    console.log('✅ [v10.1.3 CommentHandler] PRÊT - Délégation événements ACTIVE sur productionTableBody');
    console.log('   → Tapez un commentaire et cliquez ailleurs pour déclencher la sauvegarde');
  }
  
  /**
   * Détecte si l'événement provient d'un champ commentaire
   */
  isCommentField(element) {
    return element && 
           element.tagName === 'INPUT' && 
           element.dataset.field === 'operator_comment';
  }
  
  /**
   * Gestionnaire pour l'événement input (mise à jour en temps réel optionnelle)
   */
  handleCommentInput(event) {
    const target = event.target;
    if (!this.isCommentField(target)) return;
    
    // Optionnel: feedback visuel pendant la saisie
    const row = target.closest('tr');
    if (row) {
      row.classList.add('comment-editing');
    }
  }
  
  /**
   * Gestionnaire pour l'événement blur (sauvegarde déclenchée)
   */
  handleCommentBlur(event) {
    const target = event.target;
    
    console.log('🔍 [v10.1.3] Blur détecté sur:', target.tagName, target.dataset?.field);
    
    if (!this.isCommentField(target)) {
      console.log('   → Pas un champ commentaire, ignoré');
      return;
    }
    
    console.log('✅ [v10.1.3] C\'EST UN CHAMP COMMENTAIRE !');
    
    const row = target.closest('tr');
    if (!row) {
      console.warn('   → Ligne parente introuvable');
      return;
    }
    
    // Retirer feedback visuel
    row.classList.remove('comment-editing');
    
    const rowId = row.dataset.id;
    const comment = target.value || '';
    
    console.log(`📝 [v10.0.0] Blur détecté sur commentaire: rowId=${rowId}, comment="${comment.substring(0, 30)}..."`);
    
    // Debounce la sauvegarde
    this.debounceSave(rowId, comment);
  }
  
  /**
   * Debounce la sauvegarde du commentaire
   */
  debounceSave(rowId, comment) {
    // Annuler le timer existant
    if (this.debounceTimers.has(rowId)) {
      clearTimeout(this.debounceTimers.get(rowId));
    }
    
    // Créer un nouveau timer
    const timerId = setTimeout(() => {
      this.saveComment(rowId, comment);
      this.debounceTimers.delete(rowId);
    }, this.DEBOUNCE_DELAY);
    
    this.debounceTimers.set(rowId, timerId);
    console.log(`⏰ [v10.0.0] Timer ${this.DEBOUNCE_DELAY}ms démarré pour commentaire ${rowId}`);
  }
  
  /**
   * Sauvegarde le commentaire via ProductionSync.saveCommentOnly()
   */
  async saveComment(rowId, comment) {
    console.log(`💾 [v10.0.0] Sauvegarde commentaire: ${rowId}`);
    
    // 🔥 v10.0.8: Attendre que ProductionSync soit disponible (race condition entre modules)
    const maxRetries = 10;
    let retries = 0;
    
    while (retries < maxRetries) {
      if (window.ProductionSync && typeof window.ProductionSync.saveCommentOnly === 'function') {
        break; // ProductionSync prêt!
      }
      
      console.warn(`⏳ [v10.0.8] Attente ProductionSync... (tentative ${retries + 1}/${maxRetries})`);
      await new Promise(resolve => setTimeout(resolve, 100)); // Attendre 100ms
      retries++;
    }
    
    // Vérifier que ProductionSync est disponible
    if (!window.ProductionSync || typeof window.ProductionSync.saveCommentOnly !== 'function') {
      console.error('❌ [v10.0.8] ProductionSync.saveCommentOnly non disponible après attente!');
      alert('⚠️ Erreur: Le système de sauvegarde des commentaires n\'est pas prêt. Veuillez rafraîchir la page.');
      return;
    }
    
    try {
      const success = await window.ProductionSync.saveCommentOnly(rowId, comment);
      
      if (success) {
        console.log(`✅ [v10.0.0] Commentaire sauvegardé: ${rowId}`);
        
        // Feedback visuel
        const row = document.querySelector(`tr[data-id="${rowId}"]`);
        if (row) {
          row.classList.add('comment-saved');
          setTimeout(() => row.classList.remove('comment-saved'), 1500);
        }
      } else {
        console.error(`❌ [v10.0.0] Échec sauvegarde commentaire: ${rowId}`);
        
        // Feedback visuel erreur
        const row = document.querySelector(`tr[data-id="${rowId}"]`);
        if (row) {
          row.classList.add('comment-save-error');
          setTimeout(() => row.classList.remove('comment-save-error'), 2000);
        }
      }
    } catch (error) {
      console.error(`❌ [v10.0.0] Erreur saveCommentOnly:`, error);
    }
  }
  
  /**
   * Force la sauvegarde immédiate (sans debounce)
   */
  forceSaveAll() {
    console.log(`🚀 [v10.0.0] Force save all comments (${this.debounceTimers.size} en attente)`);
    
    // Déclencher tous les timers immédiatement
    for (const [rowId, timerId] of this.debounceTimers.entries()) {
      clearTimeout(timerId);
      
      // Lire la valeur actuelle du DOM
      const row = document.querySelector(`tr[data-id="${rowId}"]`);
      if (row) {
        const commentInput = row.querySelector('[data-field="operator_comment"]');
        if (commentInput) {
          this.saveComment(rowId, commentInput.value || '');
        }
      }
    }
    
    this.debounceTimers.clear();
  }
}

// ====================================================================
// INITIALISATION GLOBALE
// ====================================================================
window.CommentHandler = new CommentHandler();

// Exposer pour debug
window.debugCommentHandler = () => {
  console.log('📝 CommentHandler Debug:', {
    debounceTimers: window.CommentHandler.debounceTimers.size,
    ProductionSyncAvailable: typeof window.ProductionSync?.saveCommentOnly === 'function'
  });
};

console.log('📝 [v10.0.8] comment-handler.js chargé - Fix race condition avec ProductionSync');
