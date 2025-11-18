/**
 * 🔧 QUEUEMANAGER MERGE PATCH v4.0.228
 * Amélioration de la méthode add/enqueue avec fusion intelligente
 * 
 * PROBLÈME RÉSOLU:
 * Avant: Deux saves successives pour le même ID écrasaient les données
 * Après: Les payloads sont fusionnés intelligemment (merge)
 * 
 * EXEMPLE:
 * 1. save({ id: 'X', produced: 100 }) → Queue: [{ produced: 100 }]
 * 2. save({ id: 'X', is_justified: 1 }) → Queue: [{ produced: 100, is_justified: 1 }] ✅
 * 
 * @version 4.0.228
 * @date 2025-11-18
 */

console.log('%c🔧 QUEUEMANAGER MERGE PATCH v4.0.228 CHARGÉ', 'background: #f90; color: #000; font-size: 16px; padding: 8px;');

(function() {
  'use strict';
  
  // Attendre que QueueManager soit chargé
  const waitForQueueManager = () => {
    if (!window.queueManager) {
      setTimeout(waitForQueueManager, 100);
      return;
    }
    
    console.log('✅ [QueueManager Merge Patch] QueueManager détecté, application du patch...');
    applyMergePatch();
  };
  
  function applyMergePatch() {
    const qm = window.queueManager;
    
    // Sauvegarder la méthode originale
    const originalEnqueue = qm.enqueue.bind(qm);
    
    /**
     * 🆕 MÉTHODE ENQUEUE AMÉLIORÉE avec FUSION INTELLIGENTE
     * 
     * LOGIQUE DE FUSION:
     * 1. Chercher dans la queue un item existant avec le même data.id
     * 2. Si trouvé ET que c'est un 'save':
     *    - Fusionner les payloads (spread operator)
     *    - Mettre à jour l'item existant
     *    - Retourner l'ID de l'item existant
     * 3. Sinon:
     *    - Ajouter normalement (comportement original)
     */
    qm.enqueue = function(operation) {
      console.log('🔀 [QueueManager Merge] enqueue appelé:', operation);
      
      // VALIDATION
      if (!operation || !operation.type || !operation.data) {
        console.warn('⚠️ [QueueManager Merge] Opération invalide, fallback original');
        return originalEnqueue(operation);
      }
      
      // FUSION UNIQUEMENT POUR LES SAVES
      if (operation.type !== 'save') {
        console.log('🔀 [QueueManager Merge] Non-save operation, fallback original');
        return originalEnqueue(operation);
      }
      
      const newDataId = operation.data.id;
      if (!newDataId) {
        console.warn('⚠️ [QueueManager Merge] Pas d\'ID dans data, fallback original');
        return originalEnqueue(operation);
      }
      
      // CHERCHER ITEM EXISTANT DANS LA QUEUE
      const queue = this.getQueue();
      const existingIndex = queue.findIndex(item => 
        item.type === 'save' && 
        item.data && 
        item.data.id === newDataId
      );
      
      if (existingIndex !== -1) {
        // ✅ ITEM EXISTANT TROUVÉ → FUSIONNER
        const existingItem = queue[existingIndex];
        
        console.log('🔀 [QueueManager Merge] Item existant trouvé:', {
          existingData: existingItem.data,
          newData: operation.data
        });
        
        // FUSIONNER LES DONNÉES (nouveau écrase ancien)
        const mergedData = {
          ...existingItem.data,
          ...operation.data
        };
        
        // NETTOYER LES UNDEFINED
        const cleanedData = {};
        for (const [key, value] of Object.entries(mergedData)) {
          if (value !== undefined) {
            cleanedData[key] = value;
          }
        }
        
        console.log('✨ [QueueManager Merge] Données fusionnées:', cleanedData);
        
        // METTRE À JOUR L'ITEM EXISTANT
        queue[existingIndex].data = cleanedData;
        queue[existingIndex].timestamp = Date.now(); // Mettre à jour timestamp
        
        // Fusionner les options aussi
        if (operation.options) {
          queue[existingIndex].options = {
            ...queue[existingIndex].options,
            ...operation.options
          };
        }
        
        this.saveQueue(queue);
        
        console.log(`✅ [QueueManager Merge] Item fusionné dans queue[${existingIndex}]`);
        
        return existingItem.id; // Retourner l'ID de l'item existant
      } else {
        // ❌ PAS D'ITEM EXISTANT → AJOUTER NORMALEMENT
        console.log('🔀 [QueueManager Merge] Pas d\'item existant, ajout normal');
        return originalEnqueue(operation);
      }
    };
    
    console.log('✅ [QueueManager Merge Patch] Patch appliqué avec succès');
    console.log('   → La méthode enqueue() fusionne maintenant les payloads intelligemment');
  }
  
  // Démarrer l'attente
  waitForQueueManager();
})();
