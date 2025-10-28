/**
 * 🆕 SYSTÈME DE CAUSES D'ARRÊT PERSONNALISÉES
 * 
 * Permet aux opérateurs d'ajouter leurs propres causes d'arrêt
 * si elles n'existent pas dans la liste prédéfinie
 * 
 * VERSION: 1.0.0
 * DATE: 2025-10-27
 */

console.log('🆕 [CUSTOM-CAUSES] Chargement du module...');

(function() {
  'use strict';

  const STORAGE_KEY = 'customDowntimeCauses';

  window.customDowntimeCauses = {
    
    /**
     * Récupérer les causes personnalisées depuis localStorage
     */
    getCustomCauses() {
      try {
        const stored = localStorage.getItem(STORAGE_KEY);
        if (stored) {
          const parsed = JSON.parse(stored);
          console.log('📂 [CUSTOM-CAUSES] Chargées:', parsed.length, 'causes personnalisées');
          return parsed;
        }
      } catch (e) {
        console.error('❌ [CUSTOM-CAUSES] Erreur chargement:', e);
      }
      return [];
    },

    /**
     * Sauvegarder une nouvelle cause personnalisée
     */
    saveCustomCause(causeText, categoryKey = 'custom') {
      try {
        const causes = this.getCustomCauses();
        
        // Éviter les doublons
        if (causes.some(c => c.text.toLowerCase() === causeText.toLowerCase())) {
          console.warn('⚠️ [CUSTOM-CAUSES] Cause déjà existante');
          return false;
        }

        const newCause = {
          id: `custom_${Date.now()}`,
          text: causeText,
          category: categoryKey,
          createdAt: new Date().toISOString()
        };

        causes.push(newCause);
        localStorage.setItem(STORAGE_KEY, JSON.stringify(causes));
        
        console.log('✅ [CUSTOM-CAUSES] Nouvelle cause sauvegardée:', newCause);
        return true;
      } catch (e) {
        console.error('❌ [CUSTOM-CAUSES] Erreur sauvegarde:', e);
        return false;
      }
    },

    /**
     * Supprimer une cause personnalisée
     */
    deleteCustomCause(causeId) {
      try {
        let causes = this.getCustomCauses();
        causes = causes.filter(c => c.id !== causeId);
        localStorage.setItem(STORAGE_KEY, JSON.stringify(causes));
        console.log('✅ [CUSTOM-CAUSES] Cause supprimée:', causeId);
        return true;
      } catch (e) {
        console.error('❌ [CUSTOM-CAUSES] Erreur suppression:', e);
        return false;
      }
    },

    /**
     * Obtenir les causes d'une catégorie spécifique (incluant les personnalisées)
     */
    getCausesForCategory(categoryKey) {
      const customCauses = this.getCustomCauses();
      return customCauses
        .filter(c => c.category === categoryKey)
        .map(c => c.text);
    },

    /**
     * Fusionner les causes prédéfinies avec les causes personnalisées
     */
    mergeCauses(predefinedCauses) {
      const customCauses = this.getCustomCauses();
      const merged = { ...predefinedCauses };

      // Créer une catégorie "Autres" si nécessaire
      if (!merged.custom) {
        merged.custom = {
          name: "Autres Causes",
          icon: "fas fa-plus-circle",
          causes: []
        };
      }

      // Ajouter les causes personnalisées à leurs catégories respectives
      customCauses.forEach(customCause => {
        if (merged[customCause.category]) {
          // Ajouter à la catégorie existante
          if (!merged[customCause.category].causes.includes(customCause.text)) {
            merged[customCause.category].causes.push(customCause.text);
          }
        } else {
          // Ajouter à la catégorie "Autres"
          if (!merged.custom.causes.includes(customCause.text)) {
            merged.custom.causes.push(customCause.text);
          }
        }
      });

      console.log('🔄 [CUSTOM-CAUSES] Fusion terminée, catégories:', Object.keys(merged).length);
      return merged;
    },

    /**
     * Afficher le modal pour ajouter une nouvelle cause
     */
    showAddCustomCauseModal(categoryKey, categoryName) {
      const existingModal = document.getElementById('customCauseModal');
      if (existingModal) {
        existingModal.remove();
      }

      const modalHTML = `
        <div id="customCauseModal" class="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-[80] p-4">
          <div class="bg-white rounded-2xl shadow-2xl max-w-md w-full animate-fadeIn">
            <!-- Header -->
            <div class="bg-gradient-to-r from-purple-500 to-indigo-600 text-white px-6 py-4 rounded-t-2xl">
              <div class="flex items-center justify-between">
                <div>
                  <h3 class="text-xl font-bold">Nouvelle Cause d'Arrêt</h3>
                  <p class="text-purple-100 text-sm">Catégorie: ${categoryName || 'Autres'}</p>
                </div>
                <button onclick="document.getElementById('customCauseModal').remove()" 
                        class="text-white hover:text-red-200 transition-colors">
                  <i class="fas fa-times text-xl"></i>
                </button>
              </div>
            </div>

            <!-- Body -->
            <div class="p-6">
              <div class="mb-4">
                <label class="block text-sm font-medium text-gray-700 mb-2">
                  <i class="fas fa-edit text-purple-500 mr-1"></i>
                  Description de la cause d'arrêt
                </label>
                <textarea 
                  id="customCauseText" 
                  rows="3"
                  class="w-full px-4 py-2 border-2 border-gray-300 rounded-lg focus:border-purple-500 focus:ring focus:ring-purple-200 transition-all"
                  placeholder="Ex: Problème de qualité sur capsule rouge..."
                  maxlength="200"></textarea>
                <p class="text-xs text-gray-500 mt-1">
                  <span id="charCount">0</span>/200 caractères
                </p>
              </div>

              <div class="bg-blue-50 border border-blue-200 rounded-lg p-3 mb-4">
                <p class="text-sm text-blue-800">
                  <i class="fas fa-info-circle mr-1"></i>
                  Cette cause sera ajoutée à la liste et disponible pour tous les arrêts futurs.
                </p>
              </div>
            </div>

            <!-- Footer -->
            <div class="bg-gray-50 px-6 py-4 rounded-b-2xl flex gap-3">
              <button 
                onclick="document.getElementById('customCauseModal').remove()"
                class="flex-1 bg-gray-200 hover:bg-gray-300 text-gray-700 px-4 py-2 rounded-lg font-medium transition-all">
                <i class="fas fa-times mr-2"></i>
                Annuler
              </button>
              <button 
                onclick="window.customDowntimeCauses.saveAndClose('${categoryKey}')"
                class="flex-1 bg-gradient-to-r from-purple-500 to-indigo-600 hover:from-purple-600 hover:to-indigo-700 text-white px-4 py-2 rounded-lg font-medium transition-all shadow-lg">
                <i class="fas fa-check mr-2"></i>
                Ajouter
              </button>
            </div>
          </div>
        </div>
      `;

      document.body.insertAdjacentHTML('beforeend', modalHTML);

      // Compteur de caractères
      const textarea = document.getElementById('customCauseText');
      const charCount = document.getElementById('charCount');
      textarea.addEventListener('input', () => {
        charCount.textContent = textarea.value.length;
      });

      // Focus automatique
      setTimeout(() => textarea.focus(), 100);
    },

    /**
     * Sauvegarder et fermer le modal
     */
    saveAndClose(categoryKey) {
      const textarea = document.getElementById('customCauseText');
      const causeText = textarea.value.trim();

      if (!causeText) {
        alert('❌ Veuillez saisir une description pour la cause d\'arrêt');
        return;
      }

      if (causeText.length < 5) {
        alert('❌ La description doit contenir au moins 5 caractères');
        return;
      }

      const success = this.saveCustomCause(causeText, categoryKey);
      
      if (success) {
        // Notification de succès
        const notification = document.createElement('div');
        notification.className = 'fixed top-4 right-4 bg-green-500 text-white px-6 py-3 rounded-lg shadow-xl z-50 animate-fadeIn';
        notification.innerHTML = `
          <i class="fas fa-check-circle mr-2"></i>
          Nouvelle cause ajoutée avec succès !
        `;
        document.body.appendChild(notification);
        setTimeout(() => notification.remove(), 3000);

        // 🔥 v2.6.18: Fermer le modal d'ajout de cause
        document.getElementById('customCauseModal').remove();

        // 🔥 v2.6.18: Sélectionner automatiquement la nouvelle cause dans le formulaire de justification
        if (window.multiDowntimeJustifications) {
          // 🔥 v2.6.22: Fermer TOUS les modals de la chaîne
          // 1. Fermer la fenêtre de sélection des causes (selectCauseModal)
          const selectCauseModal = document.getElementById('selectCauseModal');
          if (selectCauseModal) {
            console.log('🔥 [v2.6.22] Fermeture selectCauseModal après ajout cause');
            window.multiDowntimeJustifications.hideModal('selectCauseModal');
          }
          
          // 2. Fermer la fenêtre de sélection d'équipement (addCauseModal)
          const addCauseModal = document.getElementById('addCauseModal');
          if (addCauseModal) {
            console.log('🔥 [v2.6.22] Fermeture addCauseModal après ajout cause');
            window.multiDowntimeJustifications.hideModal('addCauseModal');
          }
          
          // Sélectionner automatiquement la nouvelle cause
          console.log('🔥 [v2.6.18] Sélection automatique de la nouvelle cause:', causeText);
          window.multiDowntimeJustifications.selectCause(causeText, categoryKey);
          
          // 💾 v2.6.18: Sauvegarder la nouvelle cause dans la base de données
          if (window.dashboard) {
            console.log('💾 [v2.6.18] Sauvegarde cause personnalisée dans DB');
            // Appeler l'API pour sauvegarder dans D1
            fetch('/api/custom-downtime-causes', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                causeText: causeText,
                category: categoryKey,
                createdAt: new Date().toISOString()
              })
            })
            .then(res => res.json())
            .then(data => {
              console.log('✅ [v2.6.18] Cause sauvegardée dans DB:', data);
            })
            .catch(err => {
              console.error('❌ [v2.6.18] Erreur sauvegarde DB:', err);
            });
          }
        }
      } else {
        alert('⚠️ Cette cause existe déjà dans la liste');
      }
    },

    /**
     * Initialiser le système
     */
    init() {
      console.log('✅ [CUSTOM-CAUSES] Module initialisé');
      
      // Surcharger getDowntimeCauses pour inclure les causes personnalisées
      if (window.dashboard) {
        const originalGetCauses = window.dashboard.getDowntimeCauses.bind(window.dashboard);
        window.dashboard.getDowntimeCauses = () => {
          const predefined = originalGetCauses();
          return this.mergeCauses(predefined);
        };
        console.log('✅ [CUSTOM-CAUSES] getDowntimeCauses surchargé');
      }
    }
  };

  // Auto-initialisation
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
      window.customDowntimeCauses.init();
    });
  } else {
    window.customDowntimeCauses.init();
  }

})();

console.log('✅ [CUSTOM-CAUSES] Module chargé');
