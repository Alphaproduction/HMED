/**
 * 🔧 SYSTÈME DE JUSTIFICATION MULTIPLE D'ARRÊTS
 * 
 * Permet de justifier un arrêt avec PLUSIEURS causes
 * et d'attribuer une durée spécifique à chaque cause
 * 
 * VERSION: v4.0.91 - État Immuable + Validation Robuste
 * TIMESTAMP: 2025-11-07
 * 
 * CORRECTIFS v4.0.91:
 * - État justification rendu IMMUABLE (Object.freeze)
 * - Validation regex du format d'heure (XXh-XXh)
 * - Détection de texte parasite dans hour (%, NaN, espaces)
 * - Réutilisation des variables validées (pas de re-extraction)
 * - Protection totale contre corruption de l'état
 */

(function() {
  'use strict';
  
  // ✅ v4.1.17: Logs de diagnostic supprimés pour console propre

  // 🔥 v4.1.13 FIX CRITIQUE: Logger fallback pour éviter erreurs si window.logger pas encore chargé
  const logger = window.logger || {
    info: console.log.bind(console),
    debug: console.log.bind(console),
    warn: console.warn.bind(console),
    error: console.error.bind(console)
  };

  // ✅ v4.1.12: Créer window.multiDowntimeJustifications IMMÉDIATEMENT
  // AVANT d'attendre window.logger pour que app.js puisse détecter le module

  // État global pour les justifications multiples (CRÉÉ IMMÉDIATEMENT)
  window.multiDowntimeJustifications = {
    currentDowntimeData: null, // {downtime, severity, hour, team}
    justifications: [],        // [{equipment, cause, duration, id}]
    
    /**
     * Afficher une modale (enlever hidden et pointer-events-none)
     * 🔥 v2.6.19: Forcer display:flex pour garantir affichage
     */
    showModal(modalId) {
      const modal = document.getElementById(modalId);
      if (modal) {
        logger.debug(`🔥 [v2.6.19] showModal appelé pour ${modalId}`);
        modal.classList.remove('hidden');
        modal.classList.remove('pointer-events-none');
        // 🔥 v2.6.19: Forcer display:flex car les modals utilisent flexbox
        modal.style.display = 'flex';
        logger.info(`✅ [v2.6.19] ${modalId} ouvert (display=${modal.style.display})`);
      } else {
        logger.warn(`⚠️ [v2.6.19] Modal ${modalId} non trouvé`);
      }
    },
    
    /**
     * Cacher une modale (ajouter hidden et pointer-events-none)
     * 🔥 v2.6.19: Forcer display:none pour garantir fermeture
     */
    hideModal(modalId) {
      const modal = document.getElementById(modalId);
      if (modal) {
        logger.debug(`🔥 [v2.6.19] hideModal appelé pour ${modalId}`);
        modal.classList.add('hidden');
        modal.classList.add('pointer-events-none');
        // 🔥 v2.6.19: Forcer display:none car hidden peut être surchargé par display:flex
        modal.style.display = 'none';
        logger.info(`✅ [v2.6.19] ${modalId} fermé (display=${modal.style.display})`);
      } else {
        logger.warn(`⚠️ [v2.6.19] Modal ${modalId} non trouvé`);
      }
    },
    
    /**
     * Initialiser le système
     * 🔧 v4.0.74: ATTENTE DASHBOARD avant setupEventListeners
     */
    init() {
      logger.info('🔧 [v4.0.74] Initialisation système justifications multiples...');
      
      // 🛡️ v4.0.74: VÉRIFICATION CRITIQUE - Dashboard doit être prêt
      const waitForDashboard = () => {
        if (!window.dashboard || typeof window.dashboard.getDowntimeCauses !== 'function') {
          logger.debug('⏳ [v4.0.74] init() - Dashboard pas encore prêt, attente 50ms...');
          setTimeout(waitForDashboard, 50);
          return;
        }
        
        logger.info('✅ [v4.0.74] init() - Dashboard prêt, configuration event listeners...');
        
        // Dashboard prêt, configurer les event listeners
        if (document.readyState === 'loading') {
          document.addEventListener('DOMContentLoaded', () => {
            this.setupEventListeners();
          });
        } else {
          this.setupEventListeners();
        }
      };
      
      // Démarrer l'attente
      waitForDashboard();
    },
    
    /**
     * Configuration des événements
     */
    setupEventListeners() {
      logger.debug('🔧 Configuration des event listeners...');
      
      // Bouton "Ajouter une cause"
      const addCauseBtn = document.getElementById('addDowntimeCauseBtn');
      if (addCauseBtn) {
        addCauseBtn.addEventListener('click', () => {
          logger.debug('🔘 Clic sur Ajouter une cause');
          this.showAddCauseModal();
        });
        logger.info('✅ Event listener addDowntimeCauseBtn configuré');
      } else {
        logger.warn('⚠️ addDowntimeCauseBtn non trouvé');
      }
      
      // Bouton "Valider les justifications"
      const validateBtn = document.getElementById('validateMultiDowntimeBtn');
      if (validateBtn) {
        // Log des styles CSS pour diagnostic
        logger.debug('🔧 Diagnostic validateMultiDowntimeBtn:', {
          id: validateBtn.id,
          pointerEvents: window.getComputedStyle(validateBtn).pointerEvents,
          parentPointerEvents: window.getComputedStyle(validateBtn.parentElement).pointerEvents,
          zIndex: window.getComputedStyle(validateBtn).zIndex,
          display: window.getComputedStyle(validateBtn).display,
          visibility: window.getComputedStyle(validateBtn).visibility
        });
        
        validateBtn.addEventListener('click', async (e) => {
          console.error('🚨🚨🚨 [v4.1.1-DEBUG] CLIC DÉTECTÉ sur bouton Valider 🚨🚨🚨');
          logger.debug('🔘 Clic sur Valider les justifications');
          e.preventDefault();
          e.stopPropagation();
          try {
            console.error('   → Appel de validateAndSave()...');
            await this.validateAndSave();
            console.error('   ✅ validateAndSave() terminé avec succès');
          } catch (error) {
            console.error('   ❌ ERREUR dans validateAndSave():', error);
            console.error('   Stack trace:', error.stack);
          }
        });
        logger.info('✅ Event listener validateMultiDowntimeBtn configuré');
      } else {
        logger.warn('⚠️ validateMultiDowntimeBtn non trouvé');
      }
      
      // Boutons de fermeture des modales
      const closeAddCauseBtn = document.getElementById('closeAddCauseModalBtn');
      if (closeAddCauseBtn) {
        closeAddCauseBtn.addEventListener('click', () => {
          this.hideModal('addCauseModal');
        });
      }
      
      const closeSelectCauseBtn = document.getElementById('closeSelectCauseModalBtn');
      if (closeSelectCauseBtn) {
        closeSelectCauseBtn.addEventListener('click', (e) => {
          logger.debug('🔘 Clic sur fermer selectCauseModal');
          e.preventDefault();
          e.stopPropagation();
          this.hideModal('selectCauseModal');
        });
        logger.info('✅ Event listener closeSelectCauseModalBtn configuré');
      } else {
        logger.warn('⚠️ closeSelectCauseModalBtn non trouvé');
      }
      
      // Fermer le modal en cliquant sur le fond noir
      const selectCauseModal = document.getElementById('selectCauseModal');
      if (selectCauseModal) {
        selectCauseModal.addEventListener('click', (e) => {
          // Fermer seulement si on clique sur le fond noir (pas sur le contenu)
          if (e.target === selectCauseModal) {
            logger.debug('🔘 Clic sur fond noir - fermeture modal');
            this.hideModal('selectCauseModal');
          }
        });
      }
      
      const cancelDurationBtn = document.getElementById('cancelDurationBtn');
      if (cancelDurationBtn) {
        cancelDurationBtn.addEventListener('click', () => {
          this.hideModal('durationInputModal');
        });
      }
      
      const backToEquipmentBtn = document.getElementById('backToEquipmentBtn');
      if (backToEquipmentBtn) {
        backToEquipmentBtn.addEventListener('click', (e) => {
          logger.debug('🔘 Clic sur retour à sélection équipement');
          e.preventDefault();
          e.stopPropagation();
          this.hideModal('selectCauseModal');
          this.showAddCauseModal();
        });
        logger.info('✅ Event listener backToEquipmentBtn configuré');
      } else {
        logger.warn('⚠️ backToEquipmentBtn non trouvé');
      }
      
      const confirmDurationBtn = document.getElementById('confirmDurationBtn');
      if (confirmDurationBtn) {
        confirmDurationBtn.addEventListener('click', () => {
          const input = document.getElementById('durationInput');
          const equipment = document.getElementById('durationEquipmentName').textContent;
          const cause = document.getElementById('durationCauseName').textContent;
          const duration = parseInt(input.value) || 0;
          
          logger.debug('🔵 [v1.4.42] Click Confirmer - equipment:', equipment, 'cause:', cause, 'duration:', duration);
          
          if (duration > 0) {
            logger.debug('🔵 [v1.4.42] Durée valide, ajout justification...');
            this.addJustification(equipment, cause, duration);
            logger.debug('🔵 [v1.4.42] Après addJustification, taille array:', this.justifications.length);
            
            // 🔥 v2.6.25: Fermer TOUS les modals après confirmation
            this.hideModal('durationInputModal');
            logger.debug('🔵 [v2.6.25] Modal durée fermé');
            
            // Fermer aussi le modal de sélection d'équipement
            this.hideModal('addCauseModal');
            logger.debug('🔵 [v2.6.25] Modal sélection équipement fermé');
            
            // 🐛 FIX v1.4.42: Forcer mise à jour avec this capturé
            const self = this;
            setTimeout(() => {
              logger.debug('🔵 [v1.4.42] setTimeout exécuté, taille array:', self.justifications.length);
              self.updateJustificationsList();
            }, 200);
          } else {
            alert('⚠️ Veuillez saisir une durée valide (> 0 minutes)');
          }
        });
      }
      
      // Bouton fermer modale principale
      const closeMainBtn = document.getElementById('closeMultiDowntimeBtn');
      if (closeMainBtn) {
        closeMainBtn.addEventListener('click', () => {
          this.hideModal('multiDowntimeJustificationModal');
          // Réinitialiser les données
          this.justifications = [];
          this.currentDowntimeData = null;
        });
        logger.info('✅ Event listener closeMultiDowntimeBtn configuré');
      }
      
      logger.info('✅ Tous les event listeners configurés');
    },
    
    /**
     * Ouvrir le modal de justifications multiples
     */
    open(downtime, severity, hour, team) {
      console.log('🔍 [v4.0.245 DEBUG] open() APPELÉE avec:', { downtime, severity, hour, team });
      console.log('🔍 [v4.0.245 DEBUG] this dans open():', this);
      console.log('🔍 [v4.0.245 DEBUG] this.currentDowntimeData AVANT _executeOpen:', this.currentDowntimeData);
      
      logger.debug(`🔧 [v4.0.74] Ouverture justifications multiples pour ${hour} Équipe ${team} (${downtime}min)`);
      
      // 🛡️ v4.0.74: ATTENTE DASHBOARD - Polling interne si nécessaire
      const openWhenReady = () => {
        if (!window.dashboard || typeof window.dashboard.getDowntimeCauses !== 'function') {
          logger.debug('⏳ [v4.0.74] open() - Dashboard pas encore prêt, attente 50ms...');
          setTimeout(openWhenReady, 50);
          return;
        }
        
        console.log('✅ [v4.0.245 DEBUG] Dashboard prêt, appel _executeOpen()...');
        logger.info(`✅ [v4.0.74] open() - Dashboard prêt, ouverture modal...`);
        this._executeOpen(downtime, severity, hour, team);
      };
      
      openWhenReady();
    },
    
    /**
     * 🔧 v4.0.89: Exécution réelle de l'ouverture avec VALIDATION STRICTE
     */
    _executeOpen(downtime, severity, hour, team) {
      console.log('🔍 [v4.0.245 DEBUG] _executeOpen() APPELÉE avec:', { downtime, severity, hour, team });
      console.log('🔍 [v4.0.245 DEBUG] this dans _executeOpen:', this);
      
      // 🔒 v4.0.89: VALIDATION STRICTE des paramètres AVANT sauvegarde
      const validatedDowntime = parseInt(downtime);
      const validatedTeam = parseInt(team);
      
      console.log('🔍 [v4.0.245 DEBUG] Validation:', { validatedDowntime, validatedTeam });
      
      if (isNaN(validatedDowntime) || isNaN(validatedTeam) || !hour || typeof hour !== 'string') {
        logger.error('❌ [v4.0.89] PARAMÈTRES INVALIDES pour justification:', {
          downtime, validatedDowntime,
          team, validatedTeam,
          hour, hourType: typeof hour
        });
        logger.error("❌ Erreur : paramètres de justification invalides");
        return;
      }
      
      // 🔒 v4.0.91: Nettoyer hour (enlever tout texte parasite comme "100%")
      const cleanHour = hour.trim().split(/\s/)[0]; // Prendre seulement la première partie avant espace
      
      // 🔒 v4.0.91: VALIDATION POST-NETTOYAGE - Vérifier format de l'heure
      // 🔥 v4.0.104: Regex étendue pour accepter formats vendredi "11h-11h45" ET "11h45-12h"
      // Format standard: "05h-06h" (2 chiffres + h + tiret + 2 chiffres + h)
      // Format pause vendredi: "11h-11h45" (fin production) OU "11h45-12h" (pause 15 min)
      const hourRegex = /^\d{2}h(?:\d{2})?-\d{2}h(?:\d{2})?$/; // Accepte 2 ou 4 chiffres PARTOUT
      if (!cleanHour || !hourRegex.test(cleanHour)) {
        logger.error('❌ [v4.0.91] HEURE INVALIDE APRÈS NETTOYAGE:', {
          original: hour,
          cleaned: cleanHour,
          expected: 'Format "XXh-XXh", "XXh-XXhXX", "XXhXX-XXh" ou "XXhXX-XXhXX"'
        });
        logger.error("❌ Erreur : format d'heure invalide");
        return;
      }
      
      // 🔒 v4.0.91: Sauvegarder les données VALIDÉES et NETTOYÉES
      // IMMUABLE : Object.freeze() empêche toute modification accidentelle
      this.currentDowntimeData = Object.freeze({ 
        downtime: validatedDowntime, 
        severity, 
        hour: cleanHour,  // 🔒 v4.0.91: Hour nettoyé et validé
        team: validatedTeam  // 🔒 v4.0.91: Team validé
      });
      
      console.log('✅ [v4.0.245 DEBUG] currentDowntimeData INITIALISÉ:', this.currentDowntimeData);
      console.log('✅ [v4.0.245 DEBUG] Object.isFrozen:', Object.isFrozen(this.currentDowntimeData));
      logger.info('✅ [v4.0.91] État justification initialisé (IMMUABLE):', this.currentDowntimeData);
      
      // Réinitialiser les justifications
      this.justifications = [];
      
      // 🔧 v4.0.91: Mettre à jour le titre avec valeurs VALIDÉES
      const modal = document.getElementById('multiDowntimeJustificationModal');
      const titleEl = document.getElementById('multiDowntimeModalTitle');
      if (titleEl) {
        titleEl.innerHTML = `
          <i class="fas fa-tools text-orange-500 mr-2"></i>
          Justifier arrêt de <span class="font-bold">${validatedDowntime} minutes</span> - ${cleanHour} Équipe ${validatedTeam}
        `;
      }
      
      // Afficher le temps total à justifier
      const totalEl = document.getElementById('multiDowntimeTotalDuration');
      if (totalEl) {
        totalEl.textContent = `${validatedDowntime} min`;
      }
      
      // Vider la liste actuelle
      this.updateJustificationsList();
      
      // Afficher le modal
      this.showModal('multiDowntimeJustificationModal');
    },
    
    /**
     * 🎯 v4.0.117 Phase 3 RECTIFIÉE: Modal avec CATÉGORIES organisées en 2 sections
     * ❌ CATÉGORIES NON PLANIFIÉES (rouge) - Impact TRS ✓
     * ✅ CATÉGORIES PLANIFIÉES (vert) - Impact TRS ✗
     * 
     * FLUX: Catégorie → Causes spécifiques → Durée (ANCIEN SYSTÈME RESTAURÉ)
     */
    showAddCauseModal() {
      logger.debug('🔧 [v4.0.117 RECTIFIÉ] Affichage modal CATÉGORIES organisées PLANIFIÉES vs NON PLANIFIÉES');
      
      const modal = document.getElementById('addCauseModal');
      const categoriesContainer = document.getElementById('equipmentCategoriesGrid');
      
      if (!categoriesContainer) {
        logger.error('❌ equipmentCategoriesGrid non trouvé');
        return;
      }
      
      logger.info('✅ equipmentCategoriesGrid trouvé');
      
      // 🛡️ VÉRIFICATION CRITIQUE: window.EQUIPMENT_CATEGORIES_CLASSIFIED doit être chargé
      if (!window.EQUIPMENT_CATEGORIES_CLASSIFIED) {
        logger.error('❌ window.EQUIPMENT_CATEGORIES_CLASSIFIED non chargé');
        categoriesContainer.innerHTML = `
          <div class="col-span-full p-6 text-center text-red-600">
            <i class="fas fa-exclamation-triangle text-3xl mb-3"></i>
            <p class="font-bold text-lg mb-2">Impossible de charger les catégories</p>
            <p class="text-sm">Le fichier equipment-categories-classified.js n'est pas encore chargé.</p>
            <p class="text-sm mt-2">Veuillez rafraîchir la page et réessayer.</p>
          </div>
        `;
        this.showModal('addCauseModal');
        return;
      }
      
      const classified = window.EQUIPMENT_CATEGORIES_CLASSIFIED;
      logger.debug('📊 [v4.0.117 RECTIFIÉ] EQUIPMENT_CATEGORIES_CLASSIFIED chargé:', classified);
      
      // Vider le container
      categoriesContainer.innerHTML = '';
      
      // Référence stable à this
      const self = this;
      
      // 🎨 CRÉER LE HTML AVEC 2 SECTIONS COLORÉES (CATÉGORIES)
      const sectionsHTML = `
        <div class="col-span-full space-y-6">
          
          <!-- ❌ SECTION CATÉGORIES NON PLANIFIÉES (ROUGE) -->
          <div class="section-unplanned border-l-4 border-red-600 bg-red-50 rounded-lg p-4">
            <div class="flex items-center justify-between mb-4">
              <h3 class="text-xl font-bold text-red-700 flex items-center gap-2">
                ${classified.unplanned.icon}
                ${classified.unplanned.label}
              </h3>
              <span class="badge bg-red-100 text-red-800 px-3 py-1 rounded-full text-sm font-semibold">
                Impact TRS ✓
              </span>
            </div>
            <div class="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3" id="unplanned-categories">
              <!-- Les catégories non planifiées seront ajoutées ici -->
            </div>
          </div>
          
          <!-- ✅ SECTION CATÉGORIES PLANIFIÉES (VERT) -->
          <div class="section-planned border-l-4 border-green-600 bg-green-50 rounded-lg p-4">
            <div class="flex items-center justify-between mb-4">
              <h3 class="text-xl font-bold text-green-700 flex items-center gap-2">
                ${classified.planned.icon}
                ${classified.planned.label}
              </h3>
              <span class="badge bg-green-100 text-green-800 px-3 py-1 rounded-full text-sm font-semibold">
                Impact TRS ✗
              </span>
            </div>
            <div class="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3" id="planned-categories">
              <!-- Les catégories planifiées seront ajoutées ici -->
            </div>
          </div>
          
        </div>
      `;
      
      categoriesContainer.innerHTML = sectionsHTML;
      
      // 🔴 REMPLIR LES CATÉGORIES NON PLANIFIÉES
      const unplannedContainer = document.getElementById('unplanned-categories');
      classified.unplanned.categories.forEach((category) => {
        const btn = document.createElement('button');
        btn.className = 'category-btn bg-white hover:bg-red-100 p-4 rounded-lg border-2 border-red-300 hover:border-red-500 transition-all flex flex-col items-center gap-2 shadow-sm hover:shadow-md';
        btn.innerHTML = `
          <i class="${category.icon} text-2xl text-red-600"></i>
          <span class="font-medium text-gray-800 text-sm text-center">${category.name}</span>
        `;
        btn.onclick = () => {
          logger.debug('🔴 [v4.0.117 RECTIFIÉ] Clic sur catégorie NON PLANIFIÉE:', category.name);
          // Récupérer les causes depuis window.dashboard.getDowntimeCauses()
          const causes = window.dashboard.getDowntimeCauses();
          const categoryData = causes[category.key];
          self.selectCategory(category.key, categoryData, 'unplanned');
        };
        unplannedContainer.appendChild(btn);
      });
      
      logger.info(`✅ [v4.0.117 RECTIFIÉ] ${classified.unplanned.categories.length} catégories NON PLANIFIÉES ajoutées`);
      
      // 🟢 REMPLIR LES CATÉGORIES PLANIFIÉES
      const plannedContainer = document.getElementById('planned-categories');
      classified.planned.categories.forEach((category) => {
        const btn = document.createElement('button');
        btn.className = 'category-btn bg-white hover:bg-green-100 p-4 rounded-lg border-2 border-green-300 hover:border-green-500 transition-all flex flex-col items-center gap-2 shadow-sm hover:shadow-md';
        btn.innerHTML = `
          <i class="${category.icon} text-2xl text-green-600"></i>
          <span class="font-medium text-gray-800 text-sm text-center">${category.name}</span>
        `;
        btn.onclick = () => {
          logger.debug('🟢 [v4.0.117 RECTIFIÉ] Clic sur catégorie PLANIFIÉE:', category.name);
          // Récupérer les causes depuis window.dashboard.getDowntimeCauses()
          const causes = window.dashboard.getDowntimeCauses();
          const categoryData = causes[category.key];
          self.selectCategory(category.key, categoryData, 'planned');
        };
        plannedContainer.appendChild(btn);
      });
      
      logger.info(`✅ [v4.0.117 RECTIFIÉ] ${classified.planned.categories.length} catégories PLANIFIÉES ajoutées`);
      logger.info(`✅ [v4.0.117 RECTIFIÉ] Modal prêt avec ${classified.unplanned.categories.length + classified.planned.categories.length} catégories au total`);
      
      // Afficher le modal
      this.showModal('addCauseModal');
    },
    
    /**
     * Sélectionner une catégorie d'équipement
     */
    selectCategory(categoryKey, category, categoryType) {
      // 🎯 v4.0.117 RECTIFIÉ: Stocker le type de catégorie
      this.currentCategoryType = categoryType; // 'planned' ou 'unplanned'
      
      console.error(`🚨🚨🚨 [v9.4.4 DEBUG] selectCategory appelé:`);
      console.error(`   → categoryKey: "${categoryKey}"`);
      console.error(`   → category.name: "${category?.name}"`);
      console.error(`   → categoryType REÇU: "${categoryType}"`);
      console.error(`   → this.currentCategoryType STOCKÉ: "${this.currentCategoryType}"`);
      
      logger.debug('🎯 [v4.0.117 RECTIFIÉ] Catégorie sélectionnée:', {
        key: categoryKey,
        name: category?.name,
        type: categoryType
      });
      
      // Fermer le modal des catégories
      const addModal = document.getElementById('addCauseModal');
      if (addModal) {
        addModal.classList.add('hidden');
      }
      
      // Ouvrir le modal des causes spécifiques
      this.showCausesModal(categoryKey, category);
    },
    
    /**
     * Afficher le modal des causes spécifiques
     */
    showCausesModal(categoryKey, category) {
      logger.info('🔧 Affichage modal causes pour', category?.name || 'UNDEFINED');
      logger.debug('📊 Category data:', category);
      logger.debug('📋 Nombre de causes:', category?.causes?.length || 0);
      
      const modal = document.getElementById('selectCauseModal');
      const titleEl = document.getElementById('selectCauseEquipmentName');
      const causesContainer = document.getElementById('causesList');
      
      if (!causesContainer) {
        logger.error('❌ causesList non trouvé dans le DOM');
        return;
      }
      
      logger.info('✅ causesList trouvé');
      
      // Vérifier que category existe
      if (!category) {
        logger.error('❌ category est undefined ou null');
        causesContainer.innerHTML = `
          <div class="p-4 text-center text-red-600">
            <i class="fas fa-exclamation-triangle text-2xl mb-2"></i>
            <p>Erreur: Catégorie non trouvée</p>
          </div>
        `;
        this.showModal('selectCauseModal');
        return;
      }
      
      // Mettre à jour le titre
      if (titleEl) {
        titleEl.textContent = category.name || 'Catégorie inconnue';
        logger.info('✅ Titre mis à jour:', category.name);
      } else {
        logger.warn('⚠️ selectCauseEquipmentName non trouvé');
      }
      
      // Vérifier que causes existe et est un tableau
      if (!category.causes || !Array.isArray(category.causes)) {
        logger.error('❌ category.causes invalide:', typeof category.causes, category.causes);
        causesContainer.innerHTML = `
          <div class="p-4 text-center text-red-600">
            <i class="fas fa-exclamation-triangle text-2xl mb-2"></i>
            <p>Aucune cause disponible pour cette catégorie</p>
            <p class="text-sm mt-2">Type: ${typeof category.causes}</p>
          </div>
        `;
        this.showModal('selectCauseModal');
        return;
      }
      
      if (category.causes.length === 0) {
        logger.warn('⚠️ category.causes est vide');
        causesContainer.innerHTML = `
          <div class="p-4 text-center text-orange-600">
            <i class="fas fa-info-circle text-2xl mb-2"></i>
            <p>Aucune cause enregistrée pour cette catégorie</p>
          </div>
        `;
        this.showModal('selectCauseModal');
        return;
      }
      
      // Remplir les causes
      logger.debug('🧹 Vidage de causesList avant ajout...');
      logger.debug('   Contenu actuel innerHTML:', causesContainer.innerHTML.substring(0, 100));
      causesContainer.innerHTML = '';
      logger.info('✅ causesList vidé, innerHTML maintenant:', causesContainer.innerHTML);
      logger.info('🔄 Création de', category.causes.length, 'éléments...');
      
      // Référence stable à this
      const self = this;
      
      category.causes.forEach((cause, index) => {
        logger.debug(`  ➕ Cause ${index + 1}:`, cause);
        
        const causeDiv = document.createElement('div');
        causeDiv.className = 'cause-item bg-white hover:bg-green-50 p-3 rounded-lg border border-gray-200 hover:border-green-400 cursor-pointer transition-all';
        causeDiv.innerHTML = `
          <div class="flex items-center justify-between">
            <span class="text-gray-800">${cause}</span>
            <i class="fas fa-arrow-right text-green-600"></i>
          </div>
        `;
        causeDiv.onclick = (e) => {
          logger.debug('🔸 Clic sur cause:', cause);
          e.preventDefault();
          e.stopPropagation();
          self.showDurationInput(category.name, cause);
        };
        causesContainer.appendChild(causeDiv);
        logger.info(`    ✅ Cause ${index + 1} ajoutée`);
      });
      
      logger.info(`✅ ${category.causes.length} causes ajoutées au DOM`);
      
      // Ajouter le bouton "Ajouter une cause personnalisée"
      const addCustomBtn = document.createElement('div');
      addCustomBtn.className = 'mt-4 pt-4 border-t-2 border-dashed border-gray-300';
      addCustomBtn.innerHTML = `
        <button class="w-full bg-gradient-to-r from-purple-500 to-indigo-600 hover:from-purple-600 hover:to-indigo-700 text-white p-4 rounded-lg font-medium transition-all shadow-lg flex items-center justify-center gap-2">
          <i class="fas fa-plus-circle text-xl"></i>
          <span>Ajouter une nouvelle cause</span>
        </button>
      `;
      addCustomBtn.querySelector('button').onclick = (e) => {
        e.preventDefault();
        e.stopPropagation();
        logger.debug('🆕 Clic sur Ajouter une nouvelle cause');
        if (window.customDowntimeCauses) {
          window.customDowntimeCauses.showAddCustomCauseModal(categoryKey, category.name);
        }
      };
      causesContainer.appendChild(addCustomBtn);
      logger.info('✅ Bouton "Ajouter cause personnalisée" ajouté');
      
      // Afficher le modal
      this.showModal('selectCauseModal');
      logger.info('✅ Modal selectCauseModal affiché avec', category.causes.length, 'causes');
    },
    
    /**
     * 🔥 v2.6.18: Sélectionner automatiquement une cause (appelé après ajout personnalisé)
     */
    selectCause(causeText, categoryKey) {
      logger.debug('🔥 [v2.6.18] selectCause appelé:', { causeText, categoryKey });
      
      // Récupérer le nom de la catégorie depuis getDowntimeCauses
      const causes = window.dashboard?.getDowntimeCauses() || {};
      const category = causes[categoryKey];
      const categoryName = category?.name || 'Autres Causes';
      
      logger.debug('📋 [v2.6.18] Catégorie trouvée:', categoryName);
      
      // Ouvrir directement le modal de durée avec la nouvelle cause
      this.showDurationInput(categoryName, causeText);
    },
    
    /**
     * Afficher l'input pour la durée
     */
    showDurationInput(equipment, cause) {
      console.log('🔍 [v4.0.247 DEBUG] showDurationInput() APPELÉE avec:', { equipment, cause });
      console.log('🔍 [v4.0.247 DEBUG] this dans showDurationInput:', this);
      console.log('🔍 [v4.0.247 DEBUG] this.currentDowntimeData dans showDurationInput:', this.currentDowntimeData);
      
      // 🔥 v4.0.247: RÉCUPÉRATION DE SECOURS depuis le DOM si currentDowntimeData est null
      if (!this.currentDowntimeData || !this.currentDowntimeData.downtime) {
        console.warn('⚠️ [v4.0.247] currentDowntimeData null - Tentative récupération depuis DOM...');
        
        // Extraire les données depuis le titre du modal principal
        const titleEl = document.getElementById('multiDowntimeModalTitle');
        const totalEl = document.getElementById('multiDowntimeTotalDuration');
        
        if (titleEl && totalEl) {
          const titleText = titleEl.textContent || titleEl.innerText;
          console.log('🔍 [v4.0.247] Titre modal:', titleText);
          
          // Extraire: "Justifier arrêt de 35 minutes - 05h-06h Équipe 1"
          const downtimeMatch = titleText.match(/(\d+)\s*minutes?/);
          const hourMatch = titleText.match(/(\d{2}h-\d{2}h(?:\d{2})?)/);
          const teamMatch = titleText.match(/Équipe\s+(\d+)/);
          
          if (downtimeMatch && hourMatch && teamMatch) {
            const downtime = parseInt(downtimeMatch[1]);
            const hour = hourMatch[1];
            const team = parseInt(teamMatch[1]);
            
            console.log('✅ [v4.0.247] Données extraites du DOM:', { downtime, hour, team });
            
            // Initialiser currentDowntimeData
            this.currentDowntimeData = Object.freeze({
              downtime: downtime,
              severity: 'normal', // Valeur par défaut
              hour: hour,
              team: team
            });
            
            console.log('✅ [v4.0.247] currentDowntimeData initialisé depuis DOM:', this.currentDowntimeData);
          } else {
            console.error('❌ [v4.0.247] Impossible d\'extraire les données du titre');
            console.error('❌ [v4.0.247] Matches:', { downtimeMatch, hourMatch, teamMatch });
            
            alert('ERREUR: Les données d\'arrêt ne sont pas disponibles.\\n\\nVeuillez fermer ce modal et recommencer en cliquant sur "Justifier" depuis le tableau de bord.');
            
            this.hideModal('selectCauseModal');
            this.hideModal('durationInputModal');
            this.hideModal('multiDowntimeJustificationModal');
            return;
          }
        } else {
          console.error('❌ [v4.0.247] Éléments DOM introuvables');
          
          alert('ERREUR: Les données d\'arrêt ne sont pas disponibles.\\n\\nVeuillez fermer ce modal et recommencer en cliquant sur "Justifier" depuis le tableau de bord.');
          
          this.hideModal('selectCauseModal');
          this.hideModal('durationInputModal');
          this.hideModal('multiDowntimeJustificationModal');
          return;
        }
      }
      
      logger.debug('🔧 [v2.6.19] Affichage input durée pour', equipment, cause);
      
      // 🔥 v2.6.19: Utiliser hideModal() au lieu de classList directement
      this.hideModal('selectCauseModal');
      
      // Ouvrir le modal de durée
      const modal = document.getElementById('durationInputModal');
      const equipmentEl = document.getElementById('durationEquipmentName');
      const causeTextEl = document.getElementById('durationCauseName');
      const input = document.getElementById('durationInput');
      const remainingEl = document.getElementById('remainingToJustify');
      
      if (equipmentEl) {
        equipmentEl.textContent = equipment;
      }
      
      if (causeTextEl) {
        causeTextEl.textContent = cause;
      }
      
      if (input) {
        input.value = '';
        input.focus();
      }
      
      // 🔥 v4.0.244: Calculer et afficher le temps restant à justifier
      console.log('🔍 [v4.0.244 DEBUG] AVANT appel updateRemainingTime()');
      this.updateRemainingTime();
      console.log('🔍 [v4.0.244 DEBUG] APRÈS appel updateRemainingTime()');
      
      // Afficher le modal
      this.showModal('durationInputModal');
    },
    
    /**
     * 🔥 v4.0.244: Mettre à jour l'affichage de la durée restante
     * FORCE CACHE BUST: 2025-11-19 19:45:00 UTC - Debug v3
     * Debug détaillé pour identifier pourquoi currentDowntimeData est null
     */
    updateRemainingTime() {
      console.log('🔍 [v4.0.244 DEBUG] updateRemainingTime() APPELÉE');
      console.log('🔍 [v4.0.244 DEBUG] this:', this);
      console.log('🔍 [v4.0.244 DEBUG] this.currentDowntimeData:', this.currentDowntimeData);
      console.log('🔍 [v4.0.244 DEBUG] typeof this.currentDowntimeData:', typeof this.currentDowntimeData);
      console.log('🔍 [v4.0.244 DEBUG] JSON.stringify(this.currentDowntimeData):', JSON.stringify(this.currentDowntimeData));
      
      const remainingEl = document.getElementById('remainingToJustify');
      
      if (!remainingEl) {
        logger.warn('⚠️ [v4.0.244] Element remainingToJustify non trouvé');
        return;
      }
      
      // Vérifier que currentDowntimeData est disponible et valide
      if (!this.currentDowntimeData) {
        console.error('❌ [v4.0.244] currentDowntimeData EST NULL OU UNDEFINED !');
        console.error('❌ [v4.0.244] Vérification this:', {
          hasThis: !!this,
          thisKeys: Object.keys(this),
          currentDowntimeData: this.currentDowntimeData,
          justifications: this.justifications
        });
        logger.warn('⚠️ [v4.0.244] currentDowntimeData non disponible');
        remainingEl.textContent = '0 min';
        remainingEl.classList.add('text-red-600');
        remainingEl.classList.remove('text-orange-600');
        return;
      }
      
      console.log('✅ [v4.0.244] currentDowntimeData existe:', this.currentDowntimeData);
      const totalDowntime = this.currentDowntimeData.downtime;
      console.log('🔍 [v4.0.244] totalDowntime extrait:', totalDowntime);
      console.log('🔍 [v4.0.244] typeof totalDowntime:', typeof totalDowntime);
      
      if (typeof totalDowntime !== 'number' || isNaN(totalDowntime)) {
        console.error('❌ [v4.0.244] downtime invalide:', {
          totalDowntime,
          type: typeof totalDowntime,
          isNaN: isNaN(totalDowntime),
          fullData: this.currentDowntimeData
        });
        logger.error('❌ [v4.0.244] downtime invalide:', totalDowntime);
        remainingEl.textContent = '0 min';
        remainingEl.classList.add('text-red-600');
        remainingEl.classList.remove('text-orange-600');
        return;
      }
      
      // Calculer le total déjà justifié
      const totalJustified = this.justifications.reduce((sum, j) => sum + (parseInt(j.duration) || 0), 0);
      const remaining = totalDowntime - totalJustified;
      
      console.log('✅ [v4.0.244] CALCUL RÉUSSI:', {
        totalDowntime,
        totalJustified,
        remaining,
        justifications: this.justifications
      });
      logger.info(`🕒 [v4.0.244] Durée restante: ${remaining} min (Total: ${totalDowntime}, Justifié: ${totalJustified})`);
      logger.debug(`🕒 [v4.0.244] Justifications actuelles:`, this.justifications);
      
      // Mettre à jour l'affichage
      remainingEl.textContent = `${remaining} min`;
      
      // Changer la couleur selon l'état
      if (remaining <= 0) {
        remainingEl.classList.add('text-green-600');
        remainingEl.classList.remove('text-orange-600', 'text-red-600');
      } else if (remaining === totalDowntime) {
        // Aucune justification encore
        remainingEl.classList.add('text-orange-600');
        remainingEl.classList.remove('text-green-600', 'text-red-600');
      } else {
        // En cours de justification
        remainingEl.classList.add('text-blue-600');
        remainingEl.classList.remove('text-orange-600', 'text-green-600', 'text-red-600');
      }
    },
    
    /**
     * Ajouter une justification à la liste
     */
    addJustification(equipment, cause, duration) {
      logger.debug('🔵 [v1.4.42] addJustification APPELÉE avec:', { equipment, cause, duration });
      
      const justification = {
        id: Date.now(),
        equipment: equipment,
        cause: cause,
        duration: duration
      };
      
      logger.debug('➕ [v1.4.42] AVANT push - Taille array:', this.justifications.length);
      logger.debug('➕ [v1.4.42] Array avant:', JSON.stringify(this.justifications));
      
      this.justifications.push(justification);
      
      logger.debug('➕ [v1.4.42] APRÈS push - Taille array:', this.justifications.length);
      logger.debug('➕ [v1.4.42] Array après:', JSON.stringify(this.justifications));
      logger.debug('➕ [v1.4.42] Justification ajoutée:', justification);
      
      // Mettre à jour l'affichage
      logger.debug('➕ [v1.4.42] Appel updateJustificationsList depuis addJustification');
      this.updateJustificationsList();
      logger.debug('➕ [v1.4.42] Retour de updateJustificationsList');
      
      // 🔥 v4.0.243: Mettre à jour la durée restante
      this.updateRemainingTime();
    },
    
    /**
     * Supprimer une justification
     */
    removeJustification(id) {
      this.justifications = this.justifications.filter(j => j.id !== id);
      logger.debug('➖ Justification supprimée:', id);
      this.updateJustificationsList();
      
      // 🔥 v4.0.243: Mettre à jour la durée restante
      this.updateRemainingTime();
    },
    
    /**
     * Modifier une justification existante
     */
    editJustification(id) {
      const justification = this.justifications.find(j => j.id === id);
      if (!justification) {
        logger.error('❌ Justification non trouvée:', id);
        return;
      }
      
      logger.debug('✏️ Modification justification:', justification);
      
      // Ouvrir le modal de durée avec les valeurs actuelles
      const modal = document.getElementById('durationInputModal');
      const equipmentEl = document.getElementById('durationEquipmentName');
      const causeEl = document.getElementById('durationCauseName');
      const input = document.getElementById('durationInput');
      
      if (equipmentEl) equipmentEl.textContent = justification.equipment;
      if (causeEl) causeEl.textContent = justification.cause;
      if (input) input.value = justification.duration;
      
      // Remplacer l'événement du bouton confirmer pour modifier au lieu d'ajouter
      const confirmBtn = document.getElementById('confirmDurationBtn');
      if (confirmBtn) {
        // Créer un nouveau bouton pour éviter les événements multiples
        const newBtn = confirmBtn.cloneNode(true);
        confirmBtn.parentNode.replaceChild(newBtn, confirmBtn);
        
        newBtn.addEventListener('click', () => {
          const newDuration = parseInt(input.value) || 0;
          
          if (newDuration > 0) {
            // Mettre à jour la justification existante
            justification.duration = newDuration;
            logger.info('✅ Justification modifiée:', justification);
            
            // Fermer le modal et mettre à jour
            modal.classList.add('hidden');
            this.updateJustificationsList();
          } else {
            alert('⚠️ Veuillez saisir une durée valide (> 0 minutes)');
          }
        });
      }
      
      // Afficher le modal
      this.showModal('durationInputModal');
    },
    
    /**
     * Mettre à jour l'affichage de la liste des justifications
     */
    updateJustificationsList() {
      logger.debug(`🔵 [v1.4.42] updateJustificationsList APPELÉE - Justifications:`, this.justifications);
      
      const container = document.getElementById('justificationsList');
      logger.debug('🔵 [v1.4.42] Container trouvé?', !!container);
      
      if (!container) {
        logger.error('❌ [v1.4.42] Conteneur justificationsList introuvable!');
        logger.error('❌ [v1.4.42] Tous les éléments avec ID:', 
          Array.from(document.querySelectorAll('[id]')).map(el => el.id));
        return;
      }
      
      logger.info(`🔄 [v1.4.42] Mise à jour liste: ${this.justifications.length} justification(s)`);
      
      // Calculer le total (avec conversion explicite en nombres)
      const totalJustified = this.justifications.reduce((sum, j) => sum + parseInt(j.duration), 0);
      const totalRequired = parseInt(this.currentDowntimeData?.downtime) || 0;
      const remaining = totalRequired - totalJustified;
      
      // Mettre à jour les totaux
      const justifiedEl = document.getElementById('multiDowntimeJustifiedDuration');
      const remainingEl = document.getElementById('multiDowntimeRemainingDuration');
      
      if (justifiedEl) {
        justifiedEl.textContent = `${totalJustified} min`;
        justifiedEl.className = totalJustified === totalRequired 
          ? 'text-2xl font-bold text-green-600' 
          : 'text-2xl font-bold text-blue-600';
      }
      
      if (remainingEl) {
        remainingEl.textContent = `${remaining} min`;
        remainingEl.className = remaining === 0
          ? 'text-2xl font-bold text-green-600'
          : remaining < 0
          ? 'text-2xl font-bold text-red-600'
          : 'text-2xl font-bold text-orange-600';
      }
      
      // Vider et remplir la liste
      container.innerHTML = '';
      
      if (this.justifications.length === 0) {
        container.innerHTML = `
          <div class="text-center py-8 text-gray-500">
            <i class="fas fa-info-circle text-4xl mb-3"></i>
            <p>Aucune justification ajoutée</p>
            <p class="text-sm mt-1">Cliquez sur "Ajouter une cause" ci-dessous</p>
          </div>
        `;
        return;
      }
      
      this.justifications.forEach(justification => {
        const div = document.createElement('div');
        div.className = 'justification-item bg-white p-4 rounded-lg border-2 border-blue-200 mb-3';
        div.innerHTML = `
          <div class="flex items-start justify-between">
            <div class="flex-1">
              <div class="flex items-center gap-2 mb-2">
                <i class="fas fa-wrench text-blue-600"></i>
                <span class="font-semibold text-gray-800">${justification.equipment}</span>
              </div>
              <div class="text-gray-600 text-sm mb-2">
                ${justification.cause}
              </div>
              <div class="flex items-center gap-2">
                <i class="fas fa-clock text-orange-500"></i>
                <span class="text-lg font-bold text-orange-600">${justification.duration} min</span>
              </div>
            </div>
            <div class="flex flex-col gap-2">
              <button onclick="window.multiDowntimeJustifications.editJustification(${justification.id})" 
                      class="bg-blue-100 hover:bg-blue-200 text-blue-600 px-3 py-1 rounded-lg transition-colors text-sm">
                <i class="fas fa-edit"></i>
              </button>
              <button onclick="window.multiDowntimeJustifications.removeJustification(${justification.id})" 
                      class="bg-red-100 hover:bg-red-200 text-red-600 px-3 py-1 rounded-lg transition-colors text-sm">
                <i class="fas fa-trash"></i>
              </button>
            </div>
          </div>
        `;
        container.appendChild(div);
      });
    },
    
    /**
     * Valider et sauvegarder toutes les justifications
     */
    async validateAndSave() {
      // 🎯 v4.2.0: FLAG _justificationInProgress SUPPRIMÉ (PANSEMENT)
      // CAUSE RACINE fixée: _programmaticUpdate dans updateTableRowData() bloque events 'input'
      console.log('🔵🔵🔵 [v4.2.0] ENTRÉE dans validateAndSave() 🔵🔵🔵');
      console.log('   - Nombre de justifications:', this.justifications.length);
      console.log('   - currentDowntimeData:', this.currentDowntimeData);
      
      // 🔒 v4.1.3: Déclarer validationError pour gérer les erreurs de validation
      let validationError = null;
      
      // Vérifier qu'il y a au moins une justification
      if (this.justifications.length === 0) {
        validationError = '⚠️ Veuillez ajouter au moins une justification';
        alert(validationError);
        // 🔒 v4.1.3: NE PAS return ici - continuer vers finally block
      } else {
        // Calculer les totaux avec conversion explicite en nombres
        const totalJustified = this.justifications.reduce((sum, j) => sum + parseInt(j.duration), 0);
        const totalRequired = parseInt(this.currentDowntimeData.downtime);
        
        // Logs de debug
        logger.debug('🔍 Validation:', {
          totalJustified,
          totalRequired,
          typeJustified: typeof totalJustified,
          typeRequired: typeof totalRequired,
          equal: totalJustified === totalRequired,
          justifications: this.justifications.map(j => ({ equipment: j.equipment, duration: j.duration, type: typeof j.duration }))
        });
        
        // Vérifier que le total correspond
        if (totalJustified !== totalRequired) {
          const diff = totalRequired - totalJustified;
          const action = diff > 0 ? 'ajouter' : 'retirer';
          const absDiff = Math.abs(diff);
          
          validationError = `Erreur de total : ${absDiff} min à ${action}`;
          alert(
            `⚠️ Erreur de total !\n\n` +
            `• Total arrêt : ${totalRequired} min\n` +
            `• Total justifié : ${totalJustified} min\n` +
            `• Différence : ${absDiff} min\n\n` +
            `Il faut ${action} ${absDiff} minute(s).\n\n` +
            `💡 Actions possibles :\n` +
            `  - Supprimer une justification (🗑️)\n` +
            `  - Ajouter une nouvelle cause\n` +
            `  - Modifier les durées`
          );
          // 🔒 v4.1.3: NE PAS return ici - continuer vers finally block
        } else {
          logger.info('✅ Validation réussie ! Sauvegarde des justifications multiples:', this.justifications);
          console.log('🟢🟢🟢 [v4.1.20] Validation OK, appel saveToSystem() 🟢🟢🟢');
        }
      }
      
      // 🔒 v4.1.3: GARANTIR FERMETURE MODAL - Utiliser try/finally
      // CRITICAL: finally block s'exécute TOUJOURS (validation OK ou KO)
      let saveSuccess = false;
      
      // Sauvegarder dans le système (async) - UNIQUEMENT si validation OK
      try {
        if (!validationError) {
          await this.saveToSystem();
          console.log('   ✅ [v4.1.20] saveToSystem() terminé avec succès');
          saveSuccess = true;
        } else {
          console.error('   ⚠️ Validation échouée, sauvegarde ignorée:', validationError);
          saveSuccess = false;
        }
      } catch (error) {
        console.error('   ❌ ERREUR dans saveToSystem():', error);
        console.error('   Stack trace:', error.stack);
        saveSuccess = false;
      } finally {
        // 🎯 v4.2.0: Fermeture modal simplifiée (FLAG MUTEX supprimé)
        // CAUSE RACINE fixée: _programmaticUpdate empêche déclenchement auto-saves
        this.hideModal('multiDowntimeJustificationModal');
        console.log('🔒 [v4.2.0] Modal fermé (pas de délai nécessaire)');
        
        // Notification selon résultat
        if (validationError) {
          // Validation échouée - pas de notification (alert déjà affiché)
          console.error('   ℹ️ Validation échouée - modal fermé sans sauvegarde');
        } else if (saveSuccess) {
          this.showNotification(`✅ ${this.justifications.length} justification(s) enregistrée(s) !`, 'success');
        } else {
          this.showNotification(`⚠️ Justification(s) enregistrée(s) avec des avertissements`, 'warning');
        }
      }
    },
    
    /**
     * Sauvegarder dans le système principal
     */
    async saveToSystem() {
      logger.info('💾 Sauvegarde justification démarrée');
      logger.info('🚀 [v4.0.89] ENTRÉE dans saveToSystem() - Début de la sauvegarde');
      
      // 🛡️ v4.0.89: VALIDATION CRITIQUE DE L'ÉTAT AVANT TOUTE OPÉRATION
      if (!this.currentDowntimeData) {
        logger.error('❌ [v4.0.89] ÉTAT CORROMPU: currentDowntimeData est null', 'critical');
        logger.error("❌ Erreur critique : état de justification perdu. Rechargez la page.");
        return;
      }
      
      const { hour, team, downtime, severity } = this.currentDowntimeData;
      
      // 🛡️ v4.0.91: Validation stricte des valeurs
      if (!hour || typeof hour !== 'string') {
        logger.error('❌ [v4.0.91] HEURE INVALIDE:', { hour, type: typeof hour }, 'critical');
        logger.error("❌ Erreur : heure invalide dans la justification");
        return;
      }
      
      // 🛡️ v4.0.91: VALIDATION CRITIQUE - Vérifier que hour ne contient pas de texte parasite
      if (hour.includes('%') || hour.includes('NaN') || hour.split(/\s/).length > 1) {
        logger.error('❌ [v4.0.91] HEURE CORROMPUE (contient texte parasite):', { hour }, 'critical');
        logger.error("❌ Erreur critique : heure corrompue. Rechargez la page.");
        return;
      }
      
      if (isNaN(team)) {
        logger.error('❌ [v4.0.91] ÉQUIPE INVALIDE:', { team, type: typeof team }, 'critical');
        logger.error("❌ Erreur : numéro d'équipe invalide");
        return;
      }
      
      if (isNaN(downtime)) {
        logger.error('❌ [v4.0.91] DOWNTIME INVALIDE:', { downtime, type: typeof downtime }, 'critical');
        logger.error("❌ Erreur : durée d'arrêt invalide");
        return;
      }
      
      logger.info('✅ [v4.0.91] État validé:', { hour, team, downtime, severity });
      logger.debug('   - justifications:', this.justifications);
      
      const key = `downtime_${hour}_${team}`;
      const downtimeKey = `${hour}_${team}`;
      
      // 🛡️ v4.0.89: Créer structure de données avec valeurs VALIDÉES
      // 🎯 v4.0.117 RECTIFIÉ: Utiliser le type de catégorie sélectionnée par l'utilisateur
      let categoryType = this.currentCategoryType || 'legacy'; // 'planned', 'unplanned', ou 'legacy'
      let impactTRS = false;
      let impactTRG = true;
      
      if (categoryType === 'unplanned') {
        impactTRS = true;
        impactTRG = true;
        logger.debug(`🎯 [v4.0.117 RECTIFIÉ] Arrêt NON PLANIFIÉ (catégorie rouge sélectionnée)`);
      } else if (categoryType === 'planned') {
        impactTRS = false;
        impactTRG = true;
        logger.debug(`🎯 [v4.0.117 RECTIFIÉ] Arrêt PLANIFIÉ (catégorie verte sélectionnée)`);
      } else {
        logger.warn(`⚠️ [v4.0.117 RECTIFIÉ] Type inconnu, utilisation type legacy`);
        categoryType = 'legacy';
        impactTRS = true;
        impactTRG = true;
      }
      
      const downtimeData = {
        hour: hour,  // Utiliser les variables validées
        team: team,
        downtime: downtime,
        severity: severity,
        type: categoryType,        // ⭐ v4.0.117 NEW: 'planned', 'unplanned', ou 'legacy'
        impactTRS: impactTRS,      // ⭐ v4.0.117 NEW: true si impact TRS
        impactTRG: impactTRG,      // ⭐ v4.0.117 NEW: true si impact TRG
        justifications: this.justifications.map(j => ({
          equipment: j.equipment,
          cause: j.cause,
          duration: j.duration
        })),
        timestamp: new Date().toISOString()
      };
      
      console.error(`🚨🚨🚨 [v9.4.4 DEBUG] DIAGNOSTIC COMPLET impactTRS:`);
      console.error(`   → this.currentCategoryType: "${this.currentCategoryType}"`);
      console.error(`   → categoryType: "${categoryType}"`);
      console.error(`   → impactTRS (booléen): ${impactTRS}`);
      console.error(`   → impactTRS (integer pour BDD): ${impactTRS ? 1 : 0}`);
      logger.info(`✅ [v4.0.117] Justification créée avec type: ${categoryType}, impactTRS=${impactTRS}, impactTRG=${impactTRG}`);
      
      // 🗑️ v4.0.124: SUPPRIMÉ - window.downtimeJustifications n'est utilisé nulle part
      // SOURCE UNIQUE: window.dashboard.justifiedDowntimes (ligne 1089)
      
      logger.info('💾 Données prêtes pour sauvegarde:', downtimeData);
      
      // 🔥 v9.2.10: LOG ENTRY POINT
      logger.info('🔥🔥🔥 [v9.2.10] POINT D\'ENTRÉE SAUVEGARDE JUSTIFICATIONS');
      logger.info(`   → this.justifications:`, this.justifications);
      logger.info(`   → hour: ${hour}, team: ${team}`);
      
      // 🔥 v9.5.35 FIX CRITIQUE: ENVOYER TOUTES LES JUSTIFICATIONS EN UN SEUL APPEL API
      // PROBLÈME v9.2.9: La boucle appelait saveJustificationToDatabase() pour CHAQUE justification
      // → 1er appel: API DELETE tout + INSERT cause1
      // → 2ème appel: API DELETE cause1 + INSERT cause2
      // → Résultat: SEULEMENT la dernière cause reste en DB!
      // 
      // SOLUTION v9.5.35: Appeler l'API UNE SEULE FOIS avec TOUTES les justifications
      logger.info('💾 [v9.5.35] Sauvegarde de TOUTES les justifications en UN SEUL appel API...');
      logger.info(`   → ${this.justifications.length} justification(s) à sauvegarder ENSEMBLE`);
      logger.info(`   → hour: ${hour}, team: ${team}, type: ${categoryType}`);
      
      try {
        // Préparer TOUTES les justifications pour l'API
        const allJustifications = this.justifications.map(justif => ({
          equipment: justif.equipment,
          category: justif.equipment,
          cause: justif.cause,
          reason: justif.cause,
          duration: justif.duration || downtime,
          priority: severity || 'medium',
          status: 'justified',
          type: categoryType,
          impactTRS: impactTRS,
          impactTRG: impactTRG
        }));
        
        logger.info(`📦 [v9.5.35] Payload avec ${allJustifications.length} justifications:`, 
          allJustifications.map(j => `${j.equipment}: ${j.cause} (${j.duration}min)`));
        
        // UN SEUL appel API avec toutes les justifications
        const response = await fetch('/api/downtime-justifications', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            date: window.dashboard?.currentDate || new Date().toISOString().split('T')[0],
            hour: hour,
            team: team,
            justifications: allJustifications
          })
        });
        
        if (!response.ok) {
          throw new Error(`HTTP ${response.status}: ${response.statusText}`);
        }
        
        const result = await response.json();
        logger.info(`✅ [v9.5.35] ${allJustifications.length} justification(s) sauvegardées en D1 en UN appel!`, result);
        
        // 🔥 v9.6.23: ENVOYER AU JOURNAL D'AUDIT IMMUABLE (D2)
        // Les arrêts justifiés sont des opérations manuelles importantes à tracer
        try {
          const auditPayload = {
            action: 'JUSTIFICATION',
            production_date: window.dashboard?.currentDate || new Date().toISOString().split('T')[0],
            hour: hour,
            team_number: team,
            field: 'downtime_justification',
            oldVal: null, // Pas d'ancienne valeur pour une nouvelle justification
            newVal: JSON.stringify({
              downtime_minutes: downtime,
              type: categoryType,
              impactTRS: impactTRS,
              justifications: allJustifications.map(j => ({
                equipment: j.equipment,
                cause: j.cause,
                duration: j.duration
              }))
            }),
            session_id: window.sessionId || `session_${Date.now()}`,
            client_timestamp: new Date().toISOString()
          };
          
          fetch('/api/history/audit', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(auditPayload)
          }).then(auditResponse => {
            if (auditResponse.ok) {
              logger.info(`📝 [v9.6.23] Justification enregistrée dans Journal Audit D2`);
            }
          }).catch(auditErr => {
            // Fire-and-forget - ne pas bloquer l'UI
            logger.warn(`⚠️ [v9.6.23] Audit log non envoyé (non bloquant):`, auditErr);
          });
        } catch (auditError) {
          logger.warn(`⚠️ [v9.6.23] Erreur audit (non bloquant):`, auditError);
        }
        
        // Mettre à jour AppContext.freshData avec TOUTES les justifications
        const rowToUpdate = window.AppContext?.freshData?.find(
          r => r.hour === hour && (r.team === team || r.team_number === team)
        );
        if (rowToUpdate) {
          rowToUpdate.justifications = allJustifications;
          rowToUpdate.is_justified = 1;
          rowToUpdate.hasJustification = true;
          rowToUpdate.downtime_justified = 1;
          logger.info(`✅ [v9.5.35] AppContext.freshData mis à jour avec ${allJustifications.length} justifications`);
          
          // Déclencher mise à jour des alertes
          document.dispatchEvent(new CustomEvent('appcontext-updated', {
            detail: { freshData: window.AppContext.freshData, trigger: 'multi-justification-saved' }
          }));
        }
        
        // Mettre à jour justificationsMap aussi
        if (window.AppContext?.justificationsMap) {
          const mapKey = `${hour}_${team}`;
          window.AppContext.justificationsMap.set(mapKey, allJustifications.map(j => ({
            category: j.equipment,
            reason: j.cause,
            duration: j.duration,
            priority: j.priority,
            impactTRS: j.impactTRS ? 1 : 0
          })));
          logger.info(`✅ [v9.5.35] justificationsMap mis à jour pour ${mapKey}`);
        }
        
      } catch (err) {
        logger.error('❌ [v9.5.35] Erreur sauvegarde justifications:', err);
        logger.error('   → Stack:', err.stack);
      }
      
      // 🚀 v4.0.228: INTÉGRATION ATOMIC DATA MANAGER - handleJustificationValidation
      // REMPLACEMENT COMPLET du système de MERGE manuel par l'architecture atomique
      // AVANTAGES:
      // 1. getFullRowState() lit l'état complet (DOM → AppContext → localStorage)
      // 2. Garantit que quantity_produced/quantity_compliant sont TOUJOURS envoyés
      // 3. GSP Triple-Layer Protection (Read → Merge → Send)
      // 4. Filtre anti-null/undefined avant envoi D1
      logger.info('🚀 [v4.0.228 ATOMIC] Utilisation handleJustificationValidation...');
      
      // ❌ v4.1.16: CODE OBSOLÈTE SUPPRIMÉ - AtomicDataManager n'existe plus
      // Les justifications sont sauvegardées via:
      // 1. window.dashboard.justifiedDowntimes (Map locale, lignes ci-dessous)
      // 2. POST /api/downtime-justifications (API backend avec DB.batch)
      
      // IMPORTANT: v4.0.89 - Marquer l'arrêt comme justifié avec valeurs VALIDÉES
      if (window.dashboard && window.dashboard.justifiedDowntimes) {
        // 🔧 v4.0.89: team est déjà validé comme nombre
        const teamNumber = team;  // Déjà parseInt() dans la validation
        const normalizedKey = `${hour}_${teamNumber}`;  // Utiliser variables validées
        
        // justifiedDowntimes est un Map(), utiliser .set() pas .add()
        window.dashboard.justifiedDowntimes.set(normalizedKey, downtimeData);
        logger.info('✅ [v2.8.8] Arrêt marqué comme justifié:', normalizedKey, downtimeData);
        
        // 🔥 v9.6.89: DÉCLENCHER PRODUCTION-SYNC directement
        // CAUSE RACINE v9.6.89: Erreur syntaxe (double déclaration rowId) dans production-sync.js
        // FIX v9.6.89: Corrigé ligne 434 production-sync.js - module charge maintenant correctement
        // → enqueueRow() → debounce 5s → saveRow() → apiSave() → 4 couches (LocalStorage + SessionStorage + IndexedDB + D1)
        if (window.ProductionSync && typeof window.ProductionSync.enqueueRow === 'function') {
          // Récupérer rowId depuis le DOM
          const row = window.dashboard.findRowByHourTeam(hour, teamNumber);
          if (row) {
            const rowId = row.dataset.id;
            if (rowId && rowId !== 'null' && rowId !== 'undefined') {
              // Appeler directement ProductionSync.enqueueRow()
              window.ProductionSync.enqueueRow(rowId);
              logger.info(`🔥 [v9.6.89] ProductionSync.enqueueRow() appelé directement!`);
              logger.info(`   → rowId: ${rowId}, ${this.justifications.length} justification(s)`);
              logger.info(`   → Debounce 5s → saveRow() → apiSave() → 4 couches`);
            } else {
              logger.warn(`⚠️ [v9.6.89] rowId manquant pour ${hour}_${teamNumber}, ProductionSync non déclenché`);
            }
          } else {
            logger.error(`❌ [v9.6.89] Ligne introuvable pour ${hour}_${teamNumber}, ProductionSync non déclenché`);
          }
        } else {
          logger.error('❌ [v9.6.89] ProductionSync.enqueueRow() INDISPONIBLE!');
          logger.error('   → Vérifier production-sync.js (erreur syntaxe possible)');
        }
        
        // 🎯 v6.0.1 ROOT CAUSE #2: Mettre à jour AppContext.freshData avec les justifications!
        // PROBLÈME: saveRowData() lit depuis AppContext.freshData qui ne contient PAS les impactTRS/impactTRG
        // CAUSE: Justifications sauvegardées dans justifiedDowntimes Map mais pas dans AppContext.freshData
        // SOLUTION: Synchroniser AppContext.freshData avec les nouvelles valeurs de justification
        if (window.AppContext?.freshData) {
          const rowIndex = window.AppContext.freshData.findIndex(row => 
            row.hour === hour && row.team_number === teamNumber
          );
          
          if (rowIndex !== -1) {
            // Mettre à jour la ligne existante avec les flags de justification
            window.AppContext.freshData[rowIndex] = {
              ...window.AppContext.freshData[rowIndex],
              downtime_justified: 1,
              impactTRS: impactTRS ? 1 : 0,
              impactTRG: impactTRG ? 1 : 0,
              justification_timestamp: new Date().toISOString()
            };
            console.log(`✅ [v6.0.1 ROOT CAUSE #2] AppContext.freshData[${rowIndex}] synchronisé avec justification`);
            console.log(`   → hour: ${hour}, team: ${teamNumber}`);
            console.log(`   → impactTRS: ${impactTRS}, impactTRG: ${impactTRG}`);
            
            // 🔥 v9.3.17: CORRECTION - Charger depuis D1 (source unique de vérité)
            // ❌ PROBLÈME ANCIEN: loadDataFromContext() lit depuis AppContext (peut être obsolète)
            // ✅ SOLUTION: loadDataFromD1() recharge DIRECTEMENT depuis Cloudflare D1
            if (window.productionChart && typeof window.productionChart.loadDataFromD1 === 'function') {
              setTimeout(async () => {
                console.log(`📈 [v9.3.17] Mise à jour graphique après justification (depuis D1)...`);
                await window.productionChart.loadDataFromD1();
                console.log(`✅ [v9.3.17] Graphique mis à jour depuis Cloudflare D1`);
              }, 100); // 100ms pour laisser la sauvegarde D1 se finaliser
            } else {
              console.warn(`⚠️ [v9.3.17] window.productionChart.loadDataFromD1() non disponible`);
            }
          } else {
            console.error(`❌ [v6.0.1 ROOT CAUSE #2] Ligne ${hour}_${teamNumber} INTROUVABLE dans AppContext.freshData!`);
          }
        } else {
          console.error(`❌ [v6.0.1 ROOT CAUSE #2] AppContext.freshData INDISPONIBLE!`);
        }
        logger.debug('🔍 [v2.8.8] Clé normalisée:', { hour: this.currentDowntimeData.hour, team: teamNumber, key: normalizedKey });
        
        // DIAGNOSTIC: Vérifier immédiatement après l'ajout
        logger.debug('🔍 Vérification immédiate:');
        logger.debug('  - Map.has():', window.dashboard.justifiedDowntimes.has(downtimeKey));
        logger.debug('  - Map.get():', window.dashboard.justifiedDowntimes.get(downtimeKey));
        logger.debug('  - Map.size:', window.dashboard.justifiedDowntimes.size);
        logger.debug('  - Toutes les clés:', Array.from(window.dashboard.justifiedDowntimes.keys()));
        
        // 🎯 v4.1.9: MISE À JOUR VISUELLE - Utiliser setTimeout pour garantir que la Map est visible
        // CAUSE RACINE: updateDowntimeCell() doit lire justifiedDowntimes APRÈS le .set()
        // setTimeout(..., 0) force l'exécution dans la prochaine boucle d'événements
        logger.debug('🔧 [v4.1.9] Planification mise à jour visuelle de la cellule d\'arrêt...');
        logger.debug('   - updateDowntimeCell existe?', typeof window.dashboard.updateDowntimeCell);
        
        if (typeof window.dashboard.updateDowntimeCell === 'function') {
          logger.debug('Planification mise à jour cellule');
          console.error('   → hour:', hour, 'team:', team);
          console.error('   → justifiedDowntimes.has(downtimeKey):', window.dashboard.justifiedDowntimes.has(downtimeKey));
          setTimeout(() => {
            logger.debug('Mise à jour cellule exécutée');
            console.error('   → justifiedDowntimes.has(downtimeKey) NOW:', window.dashboard.justifiedDowntimes.has(downtimeKey));
            try {
              logger.debug('🔥 [v4.1.9] Exécution updateDowntimeCell dans setTimeout...');
              window.dashboard.updateDowntimeCell(
                hour,  // Utiliser variable validée
                team   // Utiliser variable validée
              );
              logger.info('✅ [v4.1.9] Cellule d\'arrêt mise à jour visuellement');
              console.error('✅✅✅ [v4.1.11] updateDowntimeCell TERMINÉ');
            } catch (err) {
              logger.error('❌ [v4.1.9] Erreur updateDowntimeCell:', err);
              console.error('❌❌❌ [v4.1.11] ERREUR updateDowntimeCell:', err);
            }
          }, 0); // Prochaine boucle d'événements
        } else {
          logger.warn('⚠️ [v4.1.9] updateDowntimeCell n\'existe pas');
          console.error('❌❌❌ [v4.1.11] updateDowntimeCell N\'EXISTE PAS');
        }
        
        // 🔧 v4.1.9: Arrêter le clignotement APRÈS updateDowntimeCell
        // IMPORTANT: updateDowntimeCell re-génère le HTML, donc stopBlinking APRÈS
        const elementId = `downtime_${hour}_${teamNumber}`;
        logger.debug('🔧 [v4.1.9] Planification stopBlinking pour:', elementId);
        logger.debug('   - stopBlinking existe?', typeof window.dashboard.stopBlinking);
        
        setTimeout(() => {
          logger.debug('🔥 [v4.1.9] Exécution stopBlinking dans setTimeout...');
          logger.debug('   - Element existe?', !!document.getElementById(elementId));
          
          if (typeof window.dashboard.stopBlinking === 'function') {
            try {
              window.dashboard.stopBlinking(elementId);
              logger.info('✅ [v4.1.9] Clignotement arrêté pour:', elementId);
            } catch (err) {
              logger.error('❌ Erreur stopBlinking:', err);
            }
          } else {
            logger.warn('⚠️ [v4.1.9] stopBlinking n\'existe pas - essai de forcer l\'arrêt manuellement');
            const element = document.getElementById(elementId);
            if (element) {
              element.style.opacity = '1';
              element.style.animation = 'none';
              const row = element.closest('tr');
              if (row) {
                row.classList.remove('row-blinking-unjustified');
              }
              logger.info('✅ [v4.1.9] Clignotement arrêté manuellement');
            }
          }
        }, 100); // Délai 100ms pour laisser updateDowntimeCell se terminer
        
        // 🗑️ v4.0.271: SUPPRIMÉ - updateRowCalculations() appelé UNE SEULE FOIS dans autoSaveRow()
        // Ces appels créaient des auto-saves parasites pour TOUTES les lignes
        // PRINCIPE: Chaque ligne est INDÉPENDANTE et se sauvegarde elle-même
        
        // 🗑️ v4.0.271: SUPPRIMÉ - updateTableObjectivesColumn() parcourait TOUTES les lignes
        // Créait une AVALANCHE d'auto-saves parasites
        
        // 🗑️ v4.0.271: SUPPRIMÉ - scanAndBlinkDowntimes() parcourait TOUTES les lignes
        // Créait une AVALANCHE d'auto-saves parasites
        
        // ✅ v4.0.271: La ligne justifiée sera recalculée par autoSaveRow() ligne 1517
        logger.info('✅ [v4.0.271] Recalculs parasites supprimés - ligne sera mise à jour par autoSaveRow()')
      } else {
        logger.warn('⚠️ [v2.3.20] window.dashboard ou justifiedDowntimes n\'existe pas - skip mise à jour visuelle');
      }
      
      // 🎯 v4.0.89: MISE À JOUR DU BOUTON "JUSTIFIER" avec valeurs VALIDÉES
      logger.info(`✅ [v4.0.89] Justification pour ${hour}_${team} validée. Mise à jour de l'alerte...`);
      try {
        const alertKey = `${hour}_${team}`;  // Utiliser variables validées
        const alertElement = document.querySelector(`#priorityAlertsContainer [data-key="${alertKey}"]`);
        
        if (alertElement) {
          const justifyButton = alertElement.querySelector('.justify-alert-button');
          if (justifyButton) {
            // Changer l'apparence du bouton
            justifyButton.innerHTML = '<i class="fas fa-check-circle"></i> Justifié';
            justifyButton.disabled = true;
            justifyButton.classList.remove('bg-blue-500', 'hover:bg-blue-600');
            justifyButton.classList.add('bg-green-500', 'opacity-75', 'cursor-not-allowed');
            logger.info(`✅ Bouton Justifier pour ${alertKey} mis à jour.`);
          } else {
            logger.warn(`Bouton Justifier (.justify-alert-button) non trouvé dans l'alerte ${alertKey}`);
          }
        } else {
          logger.debug(`Aucune alerte prioritaire affichée pour ${alertKey}`);
        }
      } catch (error) {
        logger.error("Erreur lors de la mise à jour du bouton d'alerte:", error);
      }
      
      // 🧠 v4.0.91: AFFICHER LE CERVEAU IA avec structure CORRECTE
      logger.debug('🧠 [v4.0.91] Tentative affichage cerveau IA...');
      if (window.dashboard && typeof window.dashboard.showAIBrainIcon === 'function') {
        setTimeout(() => {
          // 🔧 v4.0.91: FIX CRITIQUE - RÉUTILISER les variables déjà validées (ligne 855)
          // NE PAS re-extraire de this.currentDowntimeData qui peut être corrompu
          const justificationForBrain = {
            hour: hour,              // Variables validées de la ligne 855
            team: team,              // Variables validées de la ligne 855
            downtime: downtime,      // Variables validées de la ligne 855
            severity: severity,      // Variables validées de la ligne 855
            justifications: this.justifications
          };
          logger.info('🧠 [v4.0.91] Appel showAIBrainIcon avec objet validé:', justificationForBrain);
          try {
            window.dashboard.showAIBrainIcon(justificationForBrain);
            logger.info('✅ [v4.0.91] Cerveau IA affiché avec succès');
          } catch (err) {
            logger.error('❌ [v4.0.91] Erreur showAIBrainIcon:', err);
          }
        }, 500);
      } else {
        logger.warn('⚠️ [v4.0.91] window.dashboard.showAIBrainIcon n\'existe pas');
      }
      
      // Déclencher sauvegarde KV
      if (window.kvSync && typeof window.kvSync.triggerAutoSave === 'function') {
        window.kvSync.triggerAutoSave();
      }
      
      // 🔥 v4.0.260: SAUVEGARDE AUTOMATIQUE DE LA LIGNE après justification
      // CRITICAL: Déclencher saveRowData pour recalculer et persister downtime_minutes
      // Pourquoi: La justification met à jour impactTRS/impactTRG mais pas downtime_minutes en D1
      // Solution: Simuler clic sur bouton sauvegarde (💾) pour forcer calcul + persistence
      logger.info('🔥🔥🔥 [v4.0.260] DÉCLENCHEMENT SAUVEGARDE AUTOMATIQUE après justification');
      logger.info(`   → hour: ${hour}, team: ${team}`);
      
      if (window.dashboard && typeof window.dashboard.findRowByHourTeam === 'function') {
        try {
          const row = window.dashboard.findRowByHourTeam(hour, team);
          if (row) {
            const rowId = row.dataset.id;
            
            // Vérifier que l'ID existe (ligne doit avoir été ensure avant)
            if (rowId && rowId !== 'null' && rowId !== 'undefined') {
              logger.info(`✅ [v4.0.260] ID trouvé: ${rowId}, déclenchement saveRowData...`);
              
              // 🔥 v9.9.12 FIX CRITIQUE: Forcer la sauvegarde après justification
              // PROBLÈME: CHECK-FIRST bloque l'envoi car détecte "pas de changement"
              // SOLUTION: force: true pour bypass le Deep Dirty Check et réécrire la quantité
              if (typeof window.dashboard.saveRowData === 'function') {
                // Utiliser autoSaveRow pour inclure options et guardrails
                if (typeof window.dashboard.autoSaveRow === 'function') {
                  // 🔥 v9.9.12: Ajouter force: true pour FORCER la réécriture
                  window.dashboard.autoSaveRow(row, { 
                    triggerSource: 'justification',
                    force: true  // ← CRITIQUE: Bypass CHECK-FIRST
                  });
                  logger.warn('🚨 [v9.9.12] autoSaveRow appelé avec FORCE: TRUE (corriger corruption D1)');
                } else {
                  window.dashboard.saveRowData(rowId, hour, team, false);
                  logger.info('✅ [v4.0.260] saveRowData appelé (fallback)');
                }
                
                logger.info('🎯 [v4.0.260] Sauvegarde déclenchée → downtime_minutes sera recalculé et persisté');
              } else {
                logger.error('❌ [v4.0.260] window.dashboard.saveRowData n\'existe pas');
              }
            } else {
              logger.warn(`⚠️ [v4.0.260] ID manquant pour ${hour}_${team}, sauvegarde non déclenchée`);
              logger.warn('   → La ligne doit être "ensure" avant justification');
            }
          } else {
            logger.warn(`⚠️ [v4.0.260] Ligne ${hour}_${team} non trouvée dans DOM`);
          }
        } catch (err) {
          logger.error('❌ [v4.0.260] Erreur sauvegarde automatique:', err);
        }
      } else {
        logger.error('❌ [v4.0.260] window.dashboard.findRowByHourTeam n\'existe pas');
      }
      
      // 🔧 v4.0.89: Émettre événement avec valeurs VALIDÉES
      try {
        const event = new CustomEvent('downtimeJustificationSaved', {
          detail: {
            date: window.dashboard?.selectedDate || new Date().toISOString().split('T')[0],
            team: team,        // Utiliser variable validée
            hour: hour,        // Utiliser variable validée
            justifications: this.justifications,
            downtime: downtime,  // Utiliser variable validée
            severity: severity   // Utiliser variable validée
          }
        });
        window.dispatchEvent(event);
        logger.info('✅ [v4.0.89 PERSISTENCE] Événement downtimeJustificationSaved émis');
      } catch (err) {
        logger.error('❌ [v4.0.89 PERSISTENCE] Erreur émission événement:', err);
      }
    },
    
    /**
     * Afficher une notification
     */
    showNotification(message, type = 'info') {
      let notification = document.getElementById('multi-downtime-notification');
      
      if (!notification) {
        notification = document.createElement('div');
        notification.id = 'multi-downtime-notification';
        notification.style.cssText = `
          position: fixed;
          top: 20px;
          right: 20px;
          padding: 12px 20px;
          border-radius: 8px;
          font-size: 14px;
          font-weight: 500;
          box-shadow: 0 4px 12px rgba(0,0,0,0.15);
          z-index: 10001;
          transition: opacity 0.3s ease;
        `;
        document.body.appendChild(notification);
      }
      
      if (type === 'success') {
        notification.style.backgroundColor = '#10b981';
        notification.style.color = 'white';
      } else if (type === 'error') {
        notification.style.backgroundColor = '#ef4444';
        notification.style.color = 'white';
      } else {
        notification.style.backgroundColor = '#3b82f6';
        notification.style.color = 'white';
      }
      
      notification.textContent = message;
      notification.style.opacity = '1';
      
      setTimeout(() => {
        notification.style.opacity = '0';
      }, 3000);
    },
    
    /**
     * Fermer tous les modals
     */
    closeAllModals() {
      const modals = [
        'multiDowntimeJustificationModal',
        'addCauseModal',
        'selectCauseModal',
        'durationInputModal'
      ];
      
      modals.forEach(modalId => {
        this.hideModal(modalId);
      });
    }
  };
  
  // ✅ v4.1.17: Module window.multiDowntimeJustifications créé avec succès
  
  // 🚀 v4.1.12: Initialiser immédiatement (init() attend window.dashboard en interne)
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
      logger.debug('DOMContentLoaded - Initialisation module justifications');
      window.multiDowntimeJustifications.init();
    });
  } else {
    logger.debug('DOM prêt - Initialisation module justifications');
    window.multiDowntimeJustifications.init();
  }

})();
