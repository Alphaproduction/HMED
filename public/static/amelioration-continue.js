/**
 * 💡 Module Amélioration Continue (AIC)
 * Version: 2.0.0
 * Description: Gestion complète des améliorations continues avec édition, suppression et validation manager
 */

(function() {
  'use strict';

  const logger = {
    info: (...args) => {
      if (window.CONFIG?.DEBUG) {
        console.log('💡 [AmeliorationContinue]', ...args);
      }
    },
    error: (...args) => console.error('❌ [AmeliorationContinue]', ...args),
    warn: (...args) => {
      if (window.CONFIG?.DEBUG) {
        console.warn('⚠️ [AmeliorationContinue]', ...args);
      }
    }
  };

  // État du module
  const state = {
    currentTab: 'new',
    improvements: [],
    filters: {
      status: 'all',
      category: 'all',
      team: 'all',
      date: ''
    },
    editingId: null,
    validatingId: null
  };

  /**
   * Initialisation du module
   */
  function init() {
    logger.info('Initialisation du module...');
    
    // Attendre que le DOM soit prêt
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', setupEventListeners);
    } else {
      setupEventListeners();
    }
  }

  /**
   * Configuration des écouteurs d'événements
   */
  function setupEventListeners() {
    logger.info('Configuration des écouteurs...');

    // Bouton principal
    const btnAmelioration = document.getElementById('ameliorationContinueBtn');
    if (btnAmelioration) {
      btnAmelioration.addEventListener('click', openModal);
    }

    // Fermeture du modal principal
    const btnClose = document.getElementById('closeAmeliorationModal');
    if (btnClose) {
      btnClose.addEventListener('click', closeModal);
    }

    // Onglets
    const tabNew = document.getElementById('tabNewImprovement');
    const tabList = document.getElementById('tabImprovementsList');
    
    if (tabNew) {
      tabNew.addEventListener('click', () => switchTab('new'));
    }
    if (tabList) {
      tabList.addEventListener('click', () => switchTab('list'));
    }

    // Boutons formulaire
    const btnSave = document.getElementById('saveImprovementBtn');
    const btnReset = document.getElementById('resetImprovementFormBtn');
    
    if (btnSave) {
      btnSave.addEventListener('click', saveImprovement);
    }
    if (btnReset) {
      btnReset.addEventListener('click', resetForm);
    }

    // Filtres
    const btnApplyFilters = document.getElementById('applyFiltersBtn');
    const btnResetFilters = document.getElementById('resetFiltersBtn');
    
    if (btnApplyFilters) {
      btnApplyFilters.addEventListener('click', applyFilters);
    }
    if (btnResetFilters) {
      btnResetFilters.addEventListener('click', resetFilters);
    }

    // Modal d'édition
    setupEditModal();
    
    // Modal de validation
    setupValidateModal();

    // Initialiser les champs date/heure
    initializeFormFields();

    // Vérifier les améliorations en attente
    checkPendingImprovements();
  }

  /**
   * Configuration du modal d'édition
   */
  function setupEditModal() {
    const btnCloseEdit = document.getElementById('closeEditModal');
    const btnCancelEdit = document.getElementById('cancelEditBtn');
    const btnSaveEdit = document.getElementById('saveEditBtn');

    if (btnCloseEdit) {
      btnCloseEdit.addEventListener('click', closeEditModal);
    }
    if (btnCancelEdit) {
      btnCancelEdit.addEventListener('click', closeEditModal);
    }
    if (btnSaveEdit) {
      btnSaveEdit.addEventListener('click', saveEdit);
    }

    // Initialiser les heures pour le select d'édition
    const editHourSelect = document.getElementById('editHour');
    if (editHourSelect) {
      for (let h = 0; h < 24; h++) {
        const option = document.createElement('option');
        option.value = h;
        option.textContent = `${h.toString().padStart(2, '0')}h`;
        editHourSelect.appendChild(option);
      }
    }
  }

  /**
   * Configuration du modal de validation
   */
  function setupValidateModal() {
    const btnCloseValidate = document.getElementById('closeValidateModal');
    const btnCancelValidate = document.getElementById('cancelValidateBtn');
    const btnConfirmValidate = document.getElementById('confirmValidateBtn');
    const btnReject = document.getElementById('rejectImprovementBtn');

    if (btnCloseValidate) {
      btnCloseValidate.addEventListener('click', closeValidateModal);
    }
    if (btnCancelValidate) {
      btnCancelValidate.addEventListener('click', closeValidateModal);
    }
    if (btnConfirmValidate) {
      btnConfirmValidate.addEventListener('click', () => validateImprovement('validated'));
    }
    if (btnReject) {
      btnReject.addEventListener('click', () => validateImprovement('rejected'));
    }
  }

  /**
   * Initialiser les champs du formulaire
   */
  function initializeFormFields() {
    // Date du jour par défaut
    const dateInput = document.getElementById('improvementDate');
    if (dateInput) {
      dateInput.value = new Date().toISOString().split('T')[0];
    }

    // Heures (0-23)
    const hourSelect = document.getElementById('improvementHour');
    if (hourSelect) {
      for (let h = 0; h < 24; h++) {
        const option = document.createElement('option');
        option.value = h;
        option.textContent = `${h.toString().padStart(2, '0')}h`;
        hourSelect.appendChild(option);
      }
      // Heure actuelle par défaut
      hourSelect.value = new Date().getHours();
    }
  }

  /**
   * Ouvrir le modal
   * @param {string} defaultTab - Onglet à ouvrir par défaut ('new' ou 'list')
   */
  function openModal(defaultTab = null) {
    logger.info('Ouverture du modal', defaultTab ? `sur onglet: ${defaultTab}` : '');
    const modal = document.getElementById('ameliorationContinueModal');
    if (modal) {
      modal.classList.remove('hidden');
      
      // 🔥 v1.1.2: Basculer sur l'onglet demandé
      if (defaultTab) {
        switchTab(defaultTab);
      }
      
      // Charger la liste si on est sur l'onglet liste
      if (state.currentTab === 'list') {
        loadImprovements();
      }
    }
  }

  /**
   * Fermer le modal
   */
  function closeModal() {
    logger.info('Fermeture du modal');
    const modal = document.getElementById('ameliorationContinueModal');
    if (modal) {
      modal.classList.add('hidden');
    }
  }

  /**
   * Changer d'onglet
   */
  function switchTab(tab) {
    logger.info('Changement onglet:', tab);
    state.currentTab = tab;

    const tabNew = document.getElementById('tabNewImprovement');
    const tabList = document.getElementById('tabImprovementsList');
    const contentNew = document.getElementById('contentNewImprovement');
    const contentList = document.getElementById('contentImprovementsList');

    if (tab === 'new') {
      tabNew?.classList.add('border-teal-500', 'text-teal-600');
      tabNew?.classList.remove('border-transparent', 'text-gray-500');
      tabList?.classList.remove('border-teal-500', 'text-teal-600');
      tabList?.classList.add('border-transparent', 'text-gray-500');
      contentNew?.classList.remove('hidden');
      contentList?.classList.add('hidden');
    } else {
      tabList?.classList.add('border-teal-500', 'text-teal-600');
      tabList?.classList.remove('border-transparent', 'text-gray-500');
      tabNew?.classList.remove('border-teal-500', 'text-teal-600');
      tabNew?.classList.add('border-transparent', 'text-gray-500');
      contentList?.classList.remove('hidden');
      contentNew?.classList.add('hidden');
      loadImprovements();
    }
  }

  /**
   * Sauvegarder une amélioration
   */
  async function saveImprovement() {
    logger.info('Sauvegarde amélioration...');

    // Récupérer les valeurs du formulaire
    const date = document.getElementById('improvementDate')?.value;
    const hour = document.getElementById('improvementHour')?.value;
    const team = document.getElementById('improvementTeam')?.value;
    const category = document.getElementById('improvementCategory')?.value;
    const description = document.getElementById('improvementDescription')?.value;
    const impact = document.getElementById('improvementImpact')?.value;

    // Validation
    if (!date || !hour || !team || !category || !description || !impact) {
      alert('⚠️ Veuillez remplir tous les champs obligatoires (*)');
      return;
    }

    const btn = document.getElementById('saveImprovementBtn');
    const originalText = btn?.innerHTML;
    
    try {
      // Indication de chargement
      if (btn) {
        btn.disabled = true;
        btn.innerHTML = '<i class="fas fa-spinner fa-spin mr-2"></i>Enregistrement...';
      }

      // Envoyer à l'API
      const response = await fetch('/api/improvements', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          date,
          hour: parseInt(hour),
          team,
          category,
          description,
          impact: impact || null,
          status: 'pending'
        })
      });

      const data = await response.json();

      if (data.success) {
        logger.info('Amélioration enregistrée avec succès:', data);
        alert('✅ Amélioration enregistrée avec succès !\n\nElle sera soumise à validation par votre manager.');
        resetForm();
        checkPendingImprovements(); // Mettre à jour le badge
      } else {
        throw new Error(data.error || 'Erreur lors de l\'enregistrement');
      }
    } catch (error) {
      logger.error('Erreur sauvegarde:', error);
      alert('❌ Erreur lors de l\'enregistrement de l\'amélioration.\n\n' + error.message);
    } finally {
      if (btn) {
        btn.disabled = false;
        btn.innerHTML = originalText;
      }
    }
  }

  /**
   * Réinitialiser le formulaire
   */
  function resetForm() {
    logger.info('Réinitialisation formulaire');
    document.getElementById('improvementDate').value = new Date().toISOString().split('T')[0];
    document.getElementById('improvementHour').value = new Date().getHours();
    document.getElementById('improvementTeam').value = '';
    document.getElementById('improvementCategory').value = '';
    document.getElementById('improvementDescription').value = '';
    document.getElementById('improvementImpact').value = '';
  }

  /**
   * Charger les améliorations
   */
  async function loadImprovements() {
    logger.info('Chargement des améliorations...');

    const container = document.getElementById('improvementsList');
    if (!container) return;

    try {
      // Indication de chargement
      container.innerHTML = '<div class="text-center py-12"><i class="fas fa-spinner fa-spin text-4xl text-teal-500"></i><p class="mt-4 text-gray-600">Chargement...</p></div>';

      // Récupérer les données
      const response = await fetch('/api/improvements');
      const data = await response.json();

      if (data.success) {
        state.improvements = data.improvements || [];
        logger.info(`${state.improvements.length} améliorations chargées`);
        renderImprovements();
        updateStats();
      } else {
        throw new Error(data.error || 'Erreur lors du chargement');
      }
    } catch (error) {
      logger.error('Erreur chargement:', error);
      container.innerHTML = `
        <div class="text-center py-12 text-red-600">
          <i class="fas fa-exclamation-triangle text-4xl mb-4"></i>
          <p class="font-semibold">Erreur lors du chargement</p>
          <p class="text-sm">${error.message}</p>
        </div>
      `;
    }
  }

  /**
   * Afficher les améliorations
   */
  function renderImprovements() {
    const container = document.getElementById('improvementsList');
    if (!container) return;

    // Appliquer les filtres
    let filtered = state.improvements;

    if (state.filters.status !== 'all') {
      filtered = filtered.filter(i => i.status === state.filters.status);
    }
    if (state.filters.category !== 'all') {
      filtered = filtered.filter(i => i.category === state.filters.category);
    }
    if (state.filters.team !== 'all') {
      filtered = filtered.filter(i => i.team === state.filters.team);
    }
    if (state.filters.date) {
      filtered = filtered.filter(i => i.date === state.filters.date);
    }

    if (filtered.length === 0) {
      container.innerHTML = `
        <div class="text-center py-12 text-gray-500">
          <i class="fas fa-inbox text-4xl mb-4"></i>
          <p class="font-semibold">Aucune amélioration trouvée</p>
          <p class="text-sm">Utilisez l'onglet "Nouvelle Amélioration" pour en ajouter</p>
        </div>
      `;
      return;
    }

    // Trier par date/heure décroissante
    filtered.sort((a, b) => {
      const dateA = new Date(`${a.date}T${a.hour.toString().padStart(2, '0')}:00`);
      const dateB = new Date(`${b.date}T${b.hour.toString().padStart(2, '0')}:00`);
      return dateB - dateA;
    });

    container.innerHTML = filtered.map(improvement => createImprovementCard(improvement)).join('');
    
    // Attacher les événements après le rendu
    attachCardEvents();
  }

  /**
   * Attacher les événements aux boutons des cartes
   */
  function attachCardEvents() {
    // Boutons d'édition
    document.querySelectorAll('[data-edit-id]').forEach(btn => {
      btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-edit-id');
        openEditModal(id);
      });
    });

    // Boutons de suppression
    document.querySelectorAll('[data-delete-id]').forEach(btn => {
      btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-delete-id');
        deleteImprovement(id);
      });
    });

    // Boutons de validation manager
    document.querySelectorAll('[data-validate-id]').forEach(btn => {
      btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-validate-id');
        openValidateModal(id);
      });
    });
  }

  /**
   * Créer la carte d'une amélioration
   */
  function createImprovementCard(improvement) {
    const statusInfo = getStatusInfo(improvement.status);
    const categoryIcon = getCategoryIcon(improvement.category);
    const isPending = improvement.status === 'pending';

    return `
      <div class="bg-white border ${statusInfo.borderColor} rounded-lg p-4 hover:shadow-lg transition-all">
        <div class="flex items-start justify-between mb-3">
          <div class="flex items-center gap-3">
            <div class="${statusInfo.bgColor} p-3 rounded-lg">
              <i class="${statusInfo.icon} text-xl ${statusInfo.textColor}"></i>
            </div>
            <div>
              <div class="flex items-center gap-2">
                <span class="font-bold text-gray-800">${improvement.date}</span>
                <span class="text-gray-500">•</span>
                <span class="text-gray-600">${improvement.hour}h</span>
                <span class="text-gray-500">•</span>
                <span class="px-2 py-1 bg-blue-100 text-blue-700 text-xs font-semibold rounded">Équipe ${improvement.team}</span>
              </div>
              <div class="text-sm text-gray-500 mt-1">
                ${categoryIcon} ${getCategoryLabel(improvement.category)}
              </div>
            </div>
          </div>
          <div class="flex items-center gap-2">
            <span class="${statusInfo.badgeClass} px-3 py-1 rounded-full text-sm font-semibold">
              ${statusInfo.label}
            </span>
          </div>
        </div>
        
        <div class="mb-3">
          <p class="text-gray-800 leading-relaxed">${improvement.description}</p>
        </div>
        
        ${improvement.impact ? `
          <div class="mb-3 p-3 bg-gradient-to-r from-purple-50 to-pink-50 border-l-4 border-purple-400 rounded-lg">
            <div class="text-xs font-semibold text-purple-700 mb-1 flex items-center gap-2">
              <i class="fas fa-user"></i> Agent de conditionnement
            </div>
            <p class="text-sm text-gray-800 font-medium">${improvement.impact}</p>
          </div>
        ` : ''}
        
        ${improvement.validated_by ? `
          <div class="mt-3 pt-3 border-t flex items-center justify-between text-sm">
            <div class="text-gray-600">
              <i class="fas fa-user-check mr-1"></i>
              ${improvement.status === 'validated' ? 'Validé' : 'Rejeté'} par <span class="font-semibold">${improvement.validated_by}</span>
            </div>
            <div class="text-gray-500">
              ${new Date(improvement.validated_at).toLocaleString('fr-FR')}
            </div>
          </div>
        ` : ''}
        
        <div class="mt-4 pt-3 border-t flex items-center justify-between">
          <div class="text-xs text-gray-400">
            Créé le ${new Date(improvement.created_at).toLocaleString('fr-FR')}
          </div>
          <div class="flex gap-2">
            ${isPending ? `
              <button data-validate-id="${improvement.id}" class="bg-green-500 hover:bg-green-600 text-white px-3 py-1.5 rounded text-sm font-semibold flex items-center gap-1 transition-all">
                <i class="fas fa-check-circle"></i>
                <span>Valider</span>
              </button>
            ` : ''}
            <button data-edit-id="${improvement.id}" class="bg-blue-500 hover:bg-blue-600 text-white px-3 py-1.5 rounded text-sm font-semibold flex items-center gap-1 transition-all">
              <i class="fas fa-edit"></i>
              <span>Éditer</span>
            </button>
            <button data-delete-id="${improvement.id}" class="bg-red-500 hover:bg-red-600 text-white px-3 py-1.5 rounded text-sm font-semibold flex items-center gap-1 transition-all">
              <i class="fas fa-trash"></i>
              <span>Supprimer</span>
            </button>
          </div>
        </div>
      </div>
    `;
  }

  /**
   * Ouvrir le modal d'édition
   */
  async function openEditModal(id) {
    logger.info('Ouverture modal édition pour ID:', id);
    state.editingId = id;

    try {
      // Récupérer les données de l'amélioration
      const response = await fetch(`/api/improvements/${id}`);
      const data = await response.json();

      if (!data.success) {
        throw new Error(data.error || 'Amélioration non trouvée');
      }

      const improvement = data.improvement;

      // Pré-remplir le formulaire
      document.getElementById('editImprovementId').value = improvement.id;
      document.getElementById('editDate').value = improvement.date;
      document.getElementById('editHour').value = improvement.hour;
      document.getElementById('editTeam').value = improvement.team;
      document.getElementById('editCategory').value = improvement.category;
      document.getElementById('editDescription').value = improvement.description;
      document.getElementById('editImpact').value = improvement.impact || '';

      // Afficher le modal
      const modal = document.getElementById('editImprovementModal');
      if (modal) {
        modal.classList.remove('hidden');
      }
    } catch (error) {
      logger.error('Erreur ouverture modal édition:', error);
      alert('❌ Erreur lors du chargement de l\'amélioration.\n\n' + error.message);
    }
  }

  /**
   * Fermer le modal d'édition
   */
  function closeEditModal() {
    logger.info('Fermeture modal édition');
    const modal = document.getElementById('editImprovementModal');
    if (modal) {
      modal.classList.add('hidden');
    }
    state.editingId = null;
  }

  /**
   * Sauvegarder les modifications
   */
  async function saveEdit() {
    logger.info('Sauvegarde modifications...');

    const id = document.getElementById('editImprovementId')?.value;
    const date = document.getElementById('editDate')?.value;
    const hour = document.getElementById('editHour')?.value;
    const team = document.getElementById('editTeam')?.value;
    const category = document.getElementById('editCategory')?.value;
    const description = document.getElementById('editDescription')?.value;
    const impact = document.getElementById('editImpact')?.value;

    // Validation
    if (!date || !hour || !team || !category || !description) {
      alert('⚠️ Veuillez remplir tous les champs obligatoires (*)');
      return;
    }

    const btn = document.getElementById('saveEditBtn');
    const originalText = btn?.innerHTML;

    try {
      if (btn) {
        btn.disabled = true;
        btn.innerHTML = '<i class="fas fa-spinner fa-spin mr-2"></i>Enregistrement...';
      }

      const response = await fetch(`/api/improvements/${id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          date,
          hour: parseInt(hour),
          team,
          category,
          description,
          impact: impact || null
        })
      });

      const data = await response.json();

      if (data.success) {
        logger.info('Amélioration mise à jour avec succès');
        alert('✅ Amélioration mise à jour avec succès !');
        closeEditModal();
        loadImprovements(); // Recharger la liste
        checkPendingImprovements();
      } else {
        throw new Error(data.error || 'Erreur lors de la mise à jour');
      }
    } catch (error) {
      logger.error('Erreur sauvegarde édition:', error);
      alert('❌ Erreur lors de la mise à jour de l\'amélioration.\n\n' + error.message);
    } finally {
      if (btn) {
        btn.disabled = false;
        btn.innerHTML = originalText;
      }
    }
  }

  /**
   * Supprimer une amélioration
   */
  async function deleteImprovement(id) {
    logger.info('Suppression amélioration ID:', id);

    if (!confirm('⚠️ Êtes-vous sûr de vouloir supprimer cette amélioration ?\n\nCette action est irréversible.')) {
      return;
    }

    try {
      const response = await fetch(`/api/improvements/${id}`, {
        method: 'DELETE'
      });

      const data = await response.json();

      if (data.success) {
        logger.info('Amélioration supprimée avec succès');
        alert('✅ Amélioration supprimée avec succès !');
        loadImprovements(); // Recharger la liste
        checkPendingImprovements();
      } else {
        throw new Error(data.error || 'Erreur lors de la suppression');
      }
    } catch (error) {
      logger.error('Erreur suppression:', error);
      alert('❌ Erreur lors de la suppression de l\'amélioration.\n\n' + error.message);
    }
  }

  /**
   * Ouvrir le modal de validation manager
   */
  async function openValidateModal(id) {
    logger.info('Ouverture modal validation pour ID:', id);
    state.validatingId = id;

    try {
      // Récupérer les données de l'amélioration
      const response = await fetch(`/api/improvements/${id}`);
      const data = await response.json();

      if (!data.success) {
        throw new Error(data.error || 'Amélioration non trouvée');
      }

      const improvement = data.improvement;

      // Pré-remplir le preview
      document.getElementById('validateImprovementId').value = improvement.id;
      document.getElementById('validateImprovementPreview').textContent = improvement.description;
      document.getElementById('validateManagerName').value = '';

      // Afficher le modal
      const modal = document.getElementById('validateImprovementModal');
      if (modal) {
        modal.classList.remove('hidden');
      }
    } catch (error) {
      logger.error('Erreur ouverture modal validation:', error);
      alert('❌ Erreur lors du chargement de l\'amélioration.\n\n' + error.message);
    }
  }

  /**
   * Fermer le modal de validation
   */
  function closeValidateModal() {
    logger.info('Fermeture modal validation');
    const modal = document.getElementById('validateImprovementModal');
    if (modal) {
      modal.classList.add('hidden');
    }
    state.validatingId = null;
  }

  /**
   * Valider ou rejeter une amélioration
   */
  async function validateImprovement(status) {
    logger.info('Validation amélioration avec statut:', status);

    const id = document.getElementById('validateImprovementId')?.value;
    const managerName = document.getElementById('validateManagerName')?.value.trim();

    if (!managerName) {
      alert('⚠️ Veuillez entrer votre nom de manager');
      return;
    }

    const btnValidate = document.getElementById('confirmValidateBtn');
    const btnReject = document.getElementById('rejectImprovementBtn');
    const originalValidateText = btnValidate?.innerHTML;
    const originalRejectText = btnReject?.innerHTML;

    try {
      if (btnValidate && btnReject) {
        btnValidate.disabled = true;
        btnReject.disabled = true;
        if (status === 'validated') {
          btnValidate.innerHTML = '<i class="fas fa-spinner fa-spin mr-2"></i>Validation...';
        } else {
          btnReject.innerHTML = '<i class="fas fa-spinner fa-spin mr-2"></i>Rejet...';
        }
      }

      const response = await fetch(`/api/improvements/${id}/validate`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          status,
          validated_by: managerName
        })
      });

      const data = await response.json();

      if (data.success) {
        logger.info('Amélioration validée/rejetée avec succès');
        alert(status === 'validated' 
          ? '✅ Amélioration validée avec succès !' 
          : '❌ Amélioration rejetée');
        closeValidateModal();
        loadImprovements(); // Recharger la liste
        checkPendingImprovements();
      } else {
        throw new Error(data.error || 'Erreur lors de la validation');
      }
    } catch (error) {
      logger.error('Erreur validation:', error);
      alert('❌ Erreur lors de la validation de l\'amélioration.\n\n' + error.message);
    } finally {
      if (btnValidate && btnReject) {
        btnValidate.disabled = false;
        btnReject.disabled = false;
        btnValidate.innerHTML = originalValidateText;
        btnReject.innerHTML = originalRejectText;
      }
    }
  }

  /**
   * Obtenir les informations de statut
   */
  function getStatusInfo(status) {
    switch (status) {
      case 'validated':
        return {
          label: '✅ Validée',
          icon: 'fas fa-check-circle',
          bgColor: 'bg-green-100',
          textColor: 'text-green-600',
          borderColor: 'border-green-300',
          badgeClass: 'bg-green-100 text-green-700'
        };
      case 'rejected':
        return {
          label: '❌ Rejetée',
          icon: 'fas fa-times-circle',
          bgColor: 'bg-red-100',
          textColor: 'text-red-600',
          borderColor: 'border-red-300',
          badgeClass: 'bg-red-100 text-red-700'
        };
      default: // pending
        return {
          label: '⏳ En attente',
          icon: 'fas fa-clock',
          bgColor: 'bg-yellow-100',
          textColor: 'text-yellow-600',
          borderColor: 'border-yellow-300',
          badgeClass: 'bg-yellow-100 text-yellow-700'
        };
    }
  }

  /**
   * Obtenir l'icône de catégorie
   */
  function getCategoryIcon(category) {
    switch (category) {
      case 'quality': return '🎯';
      case 'productivity': return '⚡';
      case 'safety': return '🛡️';
      case 'cost': return '💰';
      case 'environment': return '🌱';
      case '5s': return '🧹';
      default: return '💡';
    }
  }

  /**
   * Obtenir le label de catégorie
   */
  function getCategoryLabel(category) {
    switch (category) {
      case 'quality': return 'Qualité';
      case 'productivity': return 'Productivité';
      case 'safety': return 'Sécurité';
      case 'cost': return 'Coût';
      case 'environment': return 'Environnement';
      case '5s': return '5S';
      default: return 'Autre';
    }
  }

  /**
   * Mettre à jour les statistiques
   */
  function updateStats() {
    const pending = state.improvements.filter(i => i.status === 'pending').length;
    const validated = state.improvements.filter(i => i.status === 'validated').length;
    const total = state.improvements.length;

    document.getElementById('statPending').textContent = pending;
    document.getElementById('statValidated').textContent = validated;
    document.getElementById('statTotal').textContent = total;
    
    // 🔥 v1.1.0: Mettre à jour les badges intelligents
    updateSmartBadges(pending, validated);
  }
  
  /**
   * 🔥 v1.1.0: Mettre à jour les badges dynamiques sur le bouton principal
   */
  function updateSmartBadges(pendingCount, validatedCount) {
    logger.info(`Mise à jour badges: ${pendingCount} en attente, ${validatedCount} validées`);
    
    // 🔥 Badges sur le bouton (position originale)
    updateBadgeSet('improvement', pendingCount, validatedCount);
    
    // 🔥 v1.1.1: Badges en haut de page (position photo)
    updateBadgeSet('topImprovement', pendingCount, validatedCount);
    
    // 🔥 v1.1.1: Attacher événements click aux nouveaux badges
    attachTopBadgeClickEvents();
  }
  
  /**
   * 🔥 v1.1.1: Mettre à jour un set de badges (réutilisable)
   */
  function updateBadgeSet(prefix, pendingCount, validatedCount) {
    const pendingBadge = document.getElementById(`${prefix}PendingBadge`);
    const pendingCountSpan = document.getElementById(`${prefix}PendingCount`);
    const validatedBadge = document.getElementById(`${prefix}ValidatedBadge`);
    const validatedCountSpan = document.getElementById(`${prefix}ValidatedCount`);
    
    // Badge En Attente (Orange/Jaune)
    if (pendingBadge && pendingCountSpan) {
      if (pendingCount > 0) {
        pendingCountSpan.textContent = pendingCount;
        pendingBadge.classList.remove('hidden');
      } else {
        pendingBadge.classList.add('hidden');
      }
    }
    
    // Badge Validées (Vert)
    if (validatedBadge && validatedCountSpan) {
      if (validatedCount > 0) {
        validatedCountSpan.textContent = validatedCount;
        validatedBadge.classList.remove('hidden');
      } else {
        validatedBadge.classList.add('hidden');
      }
    }
  }
  
  /**
   * 🔥 v1.1.1: Attacher événements click aux badges en haut de page
   * 🔥 v1.1.2: + Badges sur le bouton aussi cliquables
   */
  function attachTopBadgeClickEvents() {
    // Badges en haut de page
    const topPendingBadge = document.getElementById('topImprovementPendingBadge');
    const topValidatedBadge = document.getElementById('topImprovementValidatedBadge');
    
    if (topPendingBadge) {
      topPendingBadge.removeEventListener('click', handleTopBadgeClick);
      topPendingBadge.addEventListener('click', handleTopBadgeClick);
    }
    
    if (topValidatedBadge) {
      topValidatedBadge.removeEventListener('click', handleTopBadgeClick);
      topValidatedBadge.addEventListener('click', handleTopBadgeClick);
    }
    
    // 🔥 v1.1.2: Badges sur le bouton aussi cliquables
    const btnPendingBadge = document.getElementById('improvementPendingBadge');
    const btnValidatedBadge = document.getElementById('improvementValidatedBadge');
    
    if (btnPendingBadge) {
      btnPendingBadge.removeEventListener('click', handleBadgeOnButtonClick);
      btnPendingBadge.addEventListener('click', handleBadgeOnButtonClick);
    }
    
    if (btnValidatedBadge) {
      btnValidatedBadge.removeEventListener('click', handleBadgeOnButtonClick);
      btnValidatedBadge.addEventListener('click', handleBadgeOnButtonClick);
    }
  }
  
  /**
   * 🔥 v1.1.2: Gérer le clic sur les badges du bouton
   */
  function handleBadgeOnButtonClick(event) {
    event.stopPropagation(); // Empêcher le clic sur le bouton parent
    logger.info('Clic sur badge du bouton → Ouverture modal AIC sur onglet Consultation');
    openModal('list');
  }
  
  /**
   * 🔥 v1.1.1: Gérer le clic sur les badges en haut
   * 🔥 v1.1.2: Ouvre sur l'onglet Consultation (Historique)
   */
  function handleTopBadgeClick(event) {
    logger.info('Clic sur badge en haut → Ouverture modal AIC sur onglet Consultation');
    openModal('list'); // Ouvrir directement sur l'onglet historique
  }

  /**
   * 🔥 v1.1.4: Gérer le clic sur le badge total TRÈS PETIT (bouton Actions)
   */
  function handleTotalBadgeClick(event) {
    event.stopPropagation(); // Empêcher le clic sur le bouton parent
    logger.info('Clic sur badge total → Ouverture modal AIC sur onglet Consultation');
    openModal('list');
  }

  /**
   * Appliquer les filtres
   */
  function applyFilters() {
    logger.info('Application des filtres');
    state.filters.status = document.getElementById('filterStatus')?.value || 'all';
    state.filters.category = document.getElementById('filterCategory')?.value || 'all';
    state.filters.team = document.getElementById('filterTeam')?.value || 'all';
    state.filters.date = document.getElementById('filterDate')?.value || '';
    renderImprovements();
  }

  /**
   * Réinitialiser les filtres
   */
  function resetFilters() {
    logger.info('Réinitialisation des filtres');
    document.getElementById('filterStatus').value = 'all';
    document.getElementById('filterCategory').value = 'all';
    document.getElementById('filterTeam').value = 'all';
    document.getElementById('filterDate').value = '';
    state.filters = { status: 'all', category: 'all', team: 'all', date: '' };
    renderImprovements();
  }

  /**
   * Vérifier les améliorations en attente et mettre à jour le badge
   */
  async function checkPendingImprovements() {
    try {
      // 🔥 v1.1.0: Récupérer toutes les stats (pending + validated)
      const response = await fetch('/api/improvements/stats');
      const data = await response.json();

      if (data.success) {
        const pendingCount = data.pending || 0;
        const validatedCount = data.validated || 0;
        
        // 🔥 v1.1.0: Utiliser la nouvelle fonction de badges intelligents
        updateSmartBadges(pendingCount, validatedCount);
        
        logger.info(`Badges mis à jour: ${pendingCount} en attente, ${validatedCount} validées`);
      }
    } catch (error) {
      logger.error('Erreur vérification améliorations en attente:', error);
      
      // Fallback: essayer l'ancienne route
      try {
        const response = await fetch('/api/improvements/pending-count');
        const data = await response.json();
        if (data.success) {
          const count = data.count || 0;
          updateSmartBadges(count, 0); // Seulement pending
        }
      } catch (fallbackError) {
        logger.error('Erreur fallback:', fallbackError);
      }
    }
  }

  // Initialiser le module
  init();

  // 🔥 v4.0.73: Charger les badges immédiatement au démarrage
  checkPendingImprovements();

  // Vérifier périodiquement les améliorations en attente (toutes les 2 minutes)
  setInterval(checkPendingImprovements, 120000);

  // Exposer l'API publique
  window.AmeliorationContinue = {
    openModal,
    closeModal,
    checkPendingImprovements
  };

  logger.info('Module chargé avec succès ✓');

})();
