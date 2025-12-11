/**
 * ============================================================
 * 📝 v10.2.0 - D3 ARCHITECTURE - ISOLATION TOTALE COMMENTAIRES
 * ============================================================
 * 
 * OBJECTIF: Intercepter les modifications de commentaires et les router
 * vers l'API dédiée /api/comments-store (table comments_store séparée)
 * 
 * ARCHITECTURE D3:
 * - Les commentaires sont stockés dans comments_store (table isolée)
 * - Les quantités restent dans production_data (table principale)
 * - Protection 403: /api/comments-store rejette tout champ de quantité
 * - AUCUN risque d'écrasement croisé (isolation physique)
 * 
 * ACTIVATION:
 * Ce module s'active automatiquement via la délégation d'événements sur <tbody>
 * 
 * ⚠️ v10.2.0 MIGRATION D3: Route /api/comments → /api/comments-store
 * ⚠️ v10.1.5 FIX CRITIQUE: Utilisation data-hour et data-team du <tr> pour construire ID composite
 */

console.log('📦 [v10.2.0 - D3 Architecture] Chargement comment-handler.js...');

class CommentHandler {
  constructor() {
    console.log('🏗️ [v10.2.0 - D3] Constructor CommentHandler démarré');
    
    this.debounceTimers = new Map();
    this.DEBOUNCE_DELAY = 1000; // 1 seconde
    this.initAttempts = 0;
    this.MAX_INIT_ATTEMPTS = 30; // 30 secondes max
    this.isInitialized = false;
    
    // Démarrer l'initialisation après un délai pour laisser les autres modules charger
    setTimeout(() => this.tryInit(), 500);
    
    console.log('✅ [v10.2.0 - D3] Constructor CommentHandler terminé');
  }
  
  /**
   * Tentative d'initialisation avec retry automatique
   */
  tryInit() {
    this.initAttempts++;
    
    console.log(`🔄 [v10.2.0] Tentative d'initialisation #${this.initAttempts}/${this.MAX_INIT_ATTEMPTS}`);
    
    // Vérifier limite d'essais
    if (this.initAttempts > this.MAX_INIT_ATTEMPTS) {
      console.error('❌ [v10.2.0] ÉCHEC INITIALISATION après 30 tentatives!');
      console.error('   → ProductionSync disponible:', !!window.ProductionSync);
      console.error('   → saveCommentOnly disponible:', typeof window.ProductionSync?.saveCommentOnly);
      console.error('   → DOM état:', document.readyState);
      console.error('   → productionTableBody existe:', !!document.getElementById('productionTableBody'));
      alert('⚠️ ERREUR CRITIQUE: Le système de commentaires n\'a pas pu s\'initialiser.\n\nVeuillez rafraîchir la page (Ctrl+Shift+R).');
      return;
    }
    
    // 1. Vérifier DOM
    if (document.readyState === 'loading') {
      console.log('⏳ [v10.2.0] DOM en cours de chargement, attente...');
      document.addEventListener('DOMContentLoaded', () => this.tryInit(), { once: true });
      return;
    }
    console.log('✅ [v10.2.0] DOM prêt');
    
    // 2. Vérifier ProductionSync
    if (!window.ProductionSync) {
      console.log('⏳ [v10.2.0] ProductionSync introuvable, retry dans 1s...');
      setTimeout(() => this.tryInit(), 1000);
      return;
    }
    console.log('✅ [v10.1.5] ProductionSync disponible');
    
    // 3. Vérifier saveCommentOnly
    if (typeof window.ProductionSync.saveCommentOnly !== 'function') {
      console.log('⏳ [v10.1.5] ProductionSync.saveCommentOnly introuvable, retry dans 1s...');
      setTimeout(() => this.tryInit(), 1000);
      return;
    }
    console.log('✅ [v10.1.5] ProductionSync.saveCommentOnly disponible');
    
    // 4. Vérifier productionTableBody
    const tbody = document.getElementById('productionTableBody');
    if (!tbody) {
      console.log('⏳ [v10.1.5] productionTableBody introuvable, retry dans 1s...');
      setTimeout(() => this.tryInit(), 1000);
      return;
    }
    console.log('✅ [v10.1.5] productionTableBody trouvé');
    
    // 5. INITIALISATION RÉUSSIE
    this.initialize(tbody);
  }
  
  /**
   * Initialisation finale (appelée une seule fois)
   */
  initialize(tbody) {
    if (this.isInitialized) {
      console.warn('⚠️ [v10.1.5] CommentHandler déjà initialisé, ignoring...');
      return;
    }
    
    console.log('🚀 [v10.1.5] INITIALISATION FINALE...');
    
    // Écouter les événements blur et input sur les champs commentaire
    tbody.addEventListener('blur', this.handleCommentBlur.bind(this), true);
    tbody.addEventListener('input', this.handleCommentInput.bind(this), true);
    
    this.isInitialized = true;
    
    console.log('✅✅✅ [v10.2.0 - D3 CommentHandler] PLEINEMENT OPÉRATIONNEL ✅✅✅');
    console.log('   → Délégation événements ACTIVE sur productionTableBody');
    console.log('   → API D3: /api/comments-store (isolation totale)');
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
    
    console.log('⌨️ [v10.1.5] INPUT détecté sur commentaire:', target.value);
    
    // Optionnel: feedback visuel pendant la saisie
    const row = target.closest('tr');
    if (row) {
      row.classList.add('comment-editing');
    }
  }
  
  /**
   * Gestionnaire pour l'événement blur (déclencheur de sauvegarde)
   * 🔥 v10.1.5: Lecture data-hour et data-team du <tr> pour construire l'ID composite
   */
  handleCommentBlur(event) {
    const target = event.target;
    if (!this.isCommentField(target)) {
      return; // Pas un champ commentaire
    }
    
    console.log('🎯 [v10.1.5] BLUR DÉTECTÉ sur champ commentaire!');
    console.log('   → Valeur:', target.value);
    console.log('   → data-field:', target.dataset.field);
    
    const row = target.closest('tr');
    if (!row) {
      console.warn('⚠️ [v10.1.5] Impossible de trouver <tr> parent');
      return;
    }
    
    // 🔥 v10.1.5 FIX: Lire date, hour, team depuis <tr> et window.currentDate
    const rowId = row.dataset.id;
    const hour = row.dataset.hour;
    const team = row.dataset.team;
    const currentDate = window.currentDate || new Date().toISOString().split('T')[0]; // fallback today
    
    console.log('📋 [v10.1.5] Données extraites du <tr>:', {
      rowId,
      hour,
      team,
      currentDate
    });
    
    if (!hour || !team || !currentDate) {
      console.error('❌ [v10.1.5] Données manquantes dans <tr>:', { hour, team, currentDate });
      alert('⚠️ Erreur: Impossible de sauvegarder le commentaire (données manquantes)');
      return;
    }
    
    // 🔥 v10.1.5: Construire l'ID composite attendu par saveCommentOnly
    const compositeId = `${currentDate}_${hour}_${team}`;
    const comment = target.value ? target.value.trim() : '';
    
    console.log('💾 [v10.1.5] Préparation sauvegarde commentaire:', {
      compositeId,
      comment,
      commentLength: comment.length
    });
    
    // Retirer le feedback "editing"
    row.classList.remove('comment-editing');
    
    // Annuler le timer existant pour ce compositeId
    if (this.debounceTimers.has(compositeId)) {
      console.log(`⏱️ [v10.1.5] Annulation timer précédent pour compositeId=${compositeId}`);
      clearTimeout(this.debounceTimers.get(compositeId));
    }
    
    // Créer un nouveau timer debounce
    const timerId = setTimeout(() => {
      console.log(`🚀 [v10.1.5] DÉCLENCHEMENT SAUVEGARDE (debounce ${this.DEBOUNCE_DELAY}ms écoulé) pour compositeId=${compositeId}`);
      this.saveComment(compositeId, comment);
      this.debounceTimers.delete(compositeId);
    }, this.DEBOUNCE_DELAY);
    
    this.debounceTimers.set(compositeId, timerId);
    console.log(`⏳ [v10.1.5] Timer debounce créé (${this.DEBOUNCE_DELAY}ms) pour compositeId=${compositeId}`);
  }
  
  /**
   * Sauvegarde le commentaire via ProductionSync.saveCommentOnly
   * 🔥 v10.1.5: Utilise compositeId au format "YYYY-MM-DD_HHh-HHh_T"
   */
  async saveComment(compositeId, comment) {
    console.log(`📝 [v10.1.5] saveComment() appelée:`, { compositeId, comment });
    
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
      console.error('❌ [v10.1.5] ProductionSync.saveCommentOnly non disponible après attente!');
      alert('⚠️ Erreur: Le système de sauvegarde des commentaires n\'est pas prêt. Veuillez rafraîchir la page.');
      return;
    }
    
    try {
      console.log(`📡 [v10.1.5] Appel window.ProductionSync.saveCommentOnly("${compositeId}", "${comment}")...`);
      const success = await window.ProductionSync.saveCommentOnly(compositeId, comment);
      
      if (success) {
        console.log(`✅ [v10.1.5] Commentaire sauvegardé avec succès: ${compositeId}`);
        
        // 🔥 v10.1.5: Extraire date, hour, team pour retrouver le <tr>
        const [date, hour, team] = compositeId.split('_');
        
        // Feedback visuel sur le <tr> correspondant
        const row = document.querySelector(`tr[data-hour="${hour}"][data-team="${team}"]`);
        if (row) {
          row.classList.add('comment-saved');
          setTimeout(() => row.classList.remove('comment-saved'), 1500);
        }
      } else {
        console.error(`❌ [v10.1.5] Échec sauvegarde commentaire: ${compositeId}`);
        
        // Feedback visuel erreur
        const [date, hour, team] = compositeId.split('_');
        const row = document.querySelector(`tr[data-hour="${hour}"][data-team="${team}"]`);
        if (row) {
          row.classList.add('comment-save-error');
          setTimeout(() => row.classList.remove('comment-save-error'), 2000);
        }
      }
    } catch (error) {
      console.error(`❌ [v10.1.5] Erreur saveCommentOnly:`, error);
    }
  }
  
  /**
   * Force la sauvegarde immédiate (sans debounce)
   * 🔥 v10.1.5: Utilise compositeId
   */
  forceSaveAll() {
    console.log(`🚀 [v10.1.5] Force save all comments (${this.debounceTimers.size} en attente)`);
    
    // Déclencher tous les timers immédiatement
    for (const [compositeId, timerId] of this.debounceTimers.entries()) {
      clearTimeout(timerId);
      
      // Extraire date, hour, team depuis compositeId
      const [date, hour, team] = compositeId.split('_');
      
      // Lire la valeur actuelle du DOM
      const row = document.querySelector(`tr[data-hour="${hour}"][data-team="${team}"]`);
      if (row) {
        const commentInput = row.querySelector('[data-field="operator_comment"]');
        if (commentInput) {
          this.saveComment(compositeId, commentInput.value || '');
        }
      }
    }
    
    this.debounceTimers.clear();
  }
}

// ====================================================================
// INITIALISATION GLOBALE
// ====================================================================
console.log('🏗️ [v10.1.5] Création instance globale window.CommentHandler...');
window.CommentHandler = new CommentHandler();

// Exposer pour debug
window.debugCommentHandler = () => {
  console.log('📝 [v10.1.5] CommentHandler Debug:', {
    isInitialized: window.CommentHandler.isInitialized,
    initAttempts: window.CommentHandler.initAttempts,
    debounceTimers: window.CommentHandler.debounceTimers.size,
    ProductionSyncAvailable: typeof window.ProductionSync?.saveCommentOnly === 'function'
  });
};

console.log('✅ [v10.1.5] comment-handler.js CHARGÉ (attente initialisation...)');
console.log('   → Pour debug manuel: tapez debugCommentHandler() dans la console');