/**
 * ============================================================
 * 📝 v10.1.4 - COMMENT HANDLER - GESTION INDÉPENDANTE COMMENTAIRES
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
 * 
 * ⚠️ v10.1.4 FIX: Initialisation robuste avec MAX_RETRIES et logs détaillés
 */

console.log('📦 [v10.1.4] Chargement comment-handler.js...');

class CommentHandler {
  constructor() {
    console.log('🏗️ [v10.1.4] Constructor CommentHandler démarré');
    
    this.debounceTimers = new Map();
    this.DEBOUNCE_DELAY = 1000; // 1 seconde
    this.initAttempts = 0;
    this.MAX_INIT_ATTEMPTS = 30; // 30 secondes max
    this.isInitialized = false;
    
    // Démarrer l'initialisation après un délai pour laisser les autres modules charger
    setTimeout(() => this.tryInit(), 500);
    
    console.log('✅ [v10.1.4] Constructor CommentHandler terminé');
  }
  
  /**
   * Tentative d'initialisation avec retry automatique
   */
  tryInit() {
    this.initAttempts++;
    
    console.log(`🔄 [v10.1.4] Tentative d'initialisation #${this.initAttempts}/${this.MAX_INIT_ATTEMPTS}`);
    
    // Vérifier limite d'essais
    if (this.initAttempts > this.MAX_INIT_ATTEMPTS) {
      console.error('❌ [v10.1.4] ÉCHEC INITIALISATION après 30 tentatives!');
      console.error('   → ProductionSync disponible:', !!window.ProductionSync);
      console.error('   → saveCommentOnly disponible:', typeof window.ProductionSync?.saveCommentOnly);
      console.error('   → DOM état:', document.readyState);
      console.error('   → productionTableBody existe:', !!document.getElementById('productionTableBody'));
      alert('⚠️ ERREUR CRITIQUE: Le système de commentaires n\'a pas pu s\'initialiser.\n\nVeuillez rafraîchir la page (Ctrl+Shift+R).');
      return;
    }
    
    // 1. Vérifier DOM
    if (document.readyState === 'loading') {
      console.log('⏳ [v10.1.4] DOM en cours de chargement, attente...');
      document.addEventListener('DOMContentLoaded', () => this.tryInit(), { once: true });
      return;
    }
    console.log('✅ [v10.1.4] DOM prêt');
    
    // 2. Vérifier ProductionSync
    if (!window.ProductionSync) {
      console.log('⏳ [v10.1.4] ProductionSync introuvable, retry dans 1s...');
      setTimeout(() => this.tryInit(), 1000);
      return;
    }
    console.log('✅ [v10.1.4] ProductionSync disponible');
    
    // 3. Vérifier saveCommentOnly
    if (typeof window.ProductionSync.saveCommentOnly !== 'function') {
      console.log('⏳ [v10.1.4] ProductionSync.saveCommentOnly introuvable, retry dans 1s...');
      setTimeout(() => this.tryInit(), 1000);
      return;
    }
    console.log('✅ [v10.1.4] ProductionSync.saveCommentOnly disponible');
    
    // 4. Vérifier productionTableBody
    const tbody = document.getElementById('productionTableBody');
    if (!tbody) {
      console.log('⏳ [v10.1.4] productionTableBody introuvable, retry dans 1s...');
      setTimeout(() => this.tryInit(), 1000);
      return;
    }
    console.log('✅ [v10.1.4] productionTableBody trouvé');
    
    // 5. INITIALISATION RÉUSSIE
    this.initialize(tbody);
  }
  
  /**
   * Initialisation finale (appelée une seule fois)
   */
  initialize(tbody) {
    if (this.isInitialized) {
      console.warn('⚠️ [v10.1.4] CommentHandler déjà initialisé, ignoring...');
      return;
    }
    
    console.log('🚀 [v10.1.4] INITIALISATION FINALE...');
    
    // Écouter les événements blur et input sur les champs commentaire
    tbody.addEventListener('blur', this.handleCommentBlur.bind(this), true);
    tbody.addEventListener('input', this.handleCommentInput.bind(this), true);
    
    this.isInitialized = true;
    
    console.log('✅✅✅ [v10.1.4 CommentHandler] PLEINEMENT OPÉRATIONNEL ✅✅✅');
    console.log('   → Délégation événements ACTIVE sur productionTableBody');
    console.log('   → Tapez un commentaire et cliquez ailleurs pour sauvegarder');
    console.log('   → Tentatives: ' + this.initAttempts);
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
    
    console.log('⌨️ [v10.1.4] INPUT détecté sur commentaire:', target.value);
    
    // Optionnel: feedback visuel pendant la saisie
    const row = target.closest('tr');
    if (row) {
      row.classList.add('comment-editing');
    }
  }
  
  /**
   * Gestionnaire pour l'événement blur (déclencheur de sauvegarde)
   * 🔥 v10.1.4: Logs détaillés pour chaque étape
   */
  handleCommentBlur(event) {
    const target = event.target;
    if (!this.isCommentField(target)) {
      return; // Pas un champ commentaire
    }
    
    console.log('🎯 [v10.1.4] BLUR DÉTECTÉ sur champ commentaire!');
    console.log('   → Valeur:', target.value);
    console.log('   → data-field:', target.dataset.field);
    
    const row = target.closest('tr');
    if (!row) {
      console.warn('⚠️ [v10.1.4] Impossible de trouver <tr> parent');
      return;
    }
    
    const rowId = row.dataset.id;
    const comment = target.value ? target.value.trim() : '';
    
    console.log('💾 [v10.1.4] Préparation sauvegarde commentaire:', {
      rowId,
      comment,
      commentLength: comment.length
    });
    
    // Retirer le feedback "editing"
    row.classList.remove('comment-editing');
    
    // Annuler le timer existant pour ce rowId
    if (this.debounceTimers.has(rowId)) {
      console.log(`⏱️ [v10.1.4] Annulation timer précédent pour rowId=${rowId}`);
      clearTimeout(this.debounceTimers.get(rowId));
    }
    
    // Créer un nouveau timer debounce
    const timerId = setTimeout(() => {
      console.log(`🚀 [v10.1.4] DÉCLENCHEMENT SAUVEGARDE (debounce ${this.DEBOUNCE_DELAY}ms écoulé) pour rowId=${rowId}`);
      this.saveComment(rowId, comment);
      this.debounceTimers.delete(rowId);
    }, this.DEBOUNCE_DELAY);
    
    this.debounceTimers.set(rowId, timerId);
    console.log(`⏳ [v10.1.4] Timer debounce créé (${this.DEBOUNCE_DELAY}ms) pour rowId=${rowId}`);
  }
  
  /**
   * Sauvegarde le commentaire via ProductionSync.saveCommentOnly
   * 🔥 v10.0.8: Retry logic si ProductionSync pas encore prêt
   */
  async saveComment(rowId, comment) {
    console.log(`📝 [v10.1.4] saveComment() appelée:`, { rowId, comment });
    
    // Vérifier que ProductionSync.saveCommentOnly existe (avec retry)
    let retries = 0;
    const maxRetries = 5;
    
    while ((!window.ProductionSync || typeof window.ProductionSync.saveCommentOnly !== 'function') && retries < maxRetries) {
      console.warn(`⏳ [v10.1.4] Attente ProductionSync.saveCommentOnly... (tentative ${retries + 1}/${maxRetries})`);
      await new Promise(resolve => setTimeout(resolve, 100)); // Attendre 100ms
      retries++;
    }
    
    // Vérifier que ProductionSync est disponible
    if (!window.ProductionSync || typeof window.ProductionSync.saveCommentOnly !== 'function') {
      console.error('❌ [v10.1.4] ProductionSync.saveCommentOnly non disponible après attente!');
      alert('⚠️ Erreur: Le système de sauvegarde des commentaires n\'est pas prêt. Veuillez rafraîchir la page.');
      return;
    }
    
    try {
      console.log(`📡 [v10.1.4] Appel window.ProductionSync.saveCommentOnly(${rowId}, "${comment}")...`);
      const success = await window.ProductionSync.saveCommentOnly(rowId, comment);
      
      if (success) {
        console.log(`✅ [v10.1.4] Commentaire sauvegardé avec succès: ${rowId}`);
        
        // Feedback visuel
        const row = document.querySelector(`tr[data-id="${rowId}"]`);
        if (row) {
          row.classList.add('comment-saved');
          setTimeout(() => row.classList.remove('comment-saved'), 1500);
        }
      } else {
        console.error(`❌ [v10.1.4] Échec sauvegarde commentaire: ${rowId}`);
        
        // Feedback visuel erreur
        const row = document.querySelector(`tr[data-id="${rowId}"]`);
        if (row) {
          row.classList.add('comment-save-error');
          setTimeout(() => row.classList.remove('comment-save-error'), 2000);
        }
      }
    } catch (error) {
      console.error(`❌ [v10.1.4] Erreur saveCommentOnly:`, error);
    }
  }
  
  /**
   * Force la sauvegarde immédiate (sans debounce)
   */
  forceSaveAll() {
    console.log(`🚀 [v10.1.4] Force save all comments (${this.debounceTimers.size} en attente)`);
    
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
console.log('🏗️ [v10.1.4] Création instance globale window.CommentHandler...');
window.CommentHandler = new CommentHandler();

// Exposer pour debug
window.debugCommentHandler = () => {
  console.log('📝 [v10.1.4] CommentHandler Debug:', {
    isInitialized: window.CommentHandler.isInitialized,
    initAttempts: window.CommentHandler.initAttempts,
    debounceTimers: window.CommentHandler.debounceTimers.size,
    ProductionSyncAvailable: typeof window.ProductionSync?.saveCommentOnly === 'function'
  });
};

console.log('✅ [v10.1.4] comment-handler.js CHARGÉ (attente initialisation...)');
console.log('   → Pour debug manuel: tapez debugCommentHandler() dans la console');