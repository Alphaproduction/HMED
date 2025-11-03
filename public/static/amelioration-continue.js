/**
 * 💡 Module Amélioration Continue (AIC)
 * Version: 1.0.0
 * Description: Gestion des améliorations continues avec suivi de statut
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
    }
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

    // Fermeture du modal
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

    // Initialiser les champs date/heure
    initializeFormFields();

    // Vérifier les améliorations en attente
    checkPendingImprovements();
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
   */
  function openModal() {
    logger.info('Ouverture du modal');
    const modal = document.getElementById('ameliorationContinueModal');
    if (modal) {
      modal.classList.remove('hidden');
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
    if (!date || !hour || !team || !category || !description) {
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
  }

  /**
   * Créer la carte d'une amélioration
   */
  function createImprovementCard(improvement) {
    const statusInfo = getStatusInfo(improvement.status);
    const categoryIcon = getCategoryIcon(improvement.category);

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
          <div class="mb-3 p-3 bg-blue-50 border-l-4 border-blue-400 rounded">
            <div class="text-xs font-semibold text-blue-700 mb-1">💡 Impact estimé</div>
            <p class="text-sm text-gray-700">${improvement.impact}</p>
          </div>
        ` : ''}
        
        ${improvement.validated_by ? `
          <div class="mt-3 pt-3 border-t flex items-center justify-between text-sm">
            <div class="text-gray-600">
              <i class="fas fa-user-check mr-1"></i>
              Validé par <span class="font-semibold">${improvement.validated_by}</span>
            </div>
            <div class="text-gray-500">
              ${new Date(improvement.validated_at).toLocaleString('fr-FR')}
            </div>
          </div>
        ` : ''}
        
        <div class="mt-3 text-xs text-gray-400">
          Créé le ${new Date(improvement.created_at).toLocaleString('fr-FR')}
        </div>
      </div>
    `;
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
      const response = await fetch('/api/improvements/pending-count');
      const data = await response.json();

      if (data.success) {
        const count = data.count || 0;
        const badge = document.getElementById('improvementStatusBadge');
        
        if (badge) {
          if (count > 0) {
            badge.textContent = count;
            badge.classList.remove('hidden');
          } else {
            badge.classList.add('hidden');
          }
        }
      }
    } catch (error) {
      logger.error('Erreur vérification améliorations en attente:', error);
    }
  }

  // Initialiser le module
  init();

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
