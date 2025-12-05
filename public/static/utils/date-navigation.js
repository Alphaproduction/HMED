/**
 * 📅 SMART DATE NAVIGATION MANAGER v2.0.0 - SMART & DYNAMIC
 * Système de navigation intelligente et dynamique dans l'historique
 * 
 * 🆕 NOUVELLES FONCTIONNALITÉS v2.0.0:
 * ✨ Mini-calendrier popup avec vue mensuelle interactive
 * ⚡ Raccourcis clavier intelligents (flèches, Home/End, etc.)
 * 🧠 Suggestions intelligentes de dates basées sur les données
 * 📊 Prévisualisation instantanée au survol
 * 🎯 Navigation rapide (semaine, mois, plages personnalisées)
 * 💡 Indicateurs visuels de qualité de données en temps réel
 * 🔥 Highlights automatiques des jours importants
 * ⚡ Animations fluides et transitions
 */

class DateNavigationManager {
  constructor() {
    this.productionDateInput = document.getElementById('productionDate');
    this.historyDaysBtn = document.getElementById('historyDaysBtn');
    this.historyDaysModal = document.getElementById('historyDaysModal');
    this.closeHistoryDaysModal = document.getElementById('closeHistoryDaysModal');
    this.historyDaysList = document.getElementById('historyDaysList');
    this.searchHistoryDays = document.getElementById('searchHistoryDays');
    this.filterHistoryPeriod = document.getElementById('filterHistoryPeriod');
    this.historyDaysCount = document.getElementById('historyDaysCount');
    this.refreshHistoryDays = document.getElementById('refreshHistoryDays');
    
    // 🆕 v2.7.4: Nouveaux éléments du modal historique
    // (Éléments de navigation de date supprimés en v2.7.10)
    
    this.daysWithData = []; // Liste des jours avec données
    this.daysDataCache = {}; // Cache des statistiques par jour
    this.currentMonth = new Date(); // Mois actuellement affiché dans le calendrier
    this.miniCalendarVisible = false;
    this.smartSuggestionsVisible = false;
    
    // 🔧 v4.0.61: Protection contre boucle infinie
    this.isLoadingHistory = false; // Flag pour empêcher appels réentrants
    this.lastHistoryRefresh = 0; // Timestamp du dernier refresh
    this.REFRESH_DEBOUNCE_MS = 2000; // Minimum 2 secondes entre refreshs
    
    // 🔧 v4.0.69: Détection de changements réels
    this.currentDataHash = null; // Hash des données actuelles pour détecter changements
    
    // 🔇 v2.9.17: Log désactivé pour console propre
    if (window.CONFIG?.DEBUG) {
      console.log('📅 [SMART DateNavigationManager v2.7.4] Initialisation...');
    }
    this.init();
  }
  
  init() {
    // 🚨 ÉTAPE 1: Créer les nouveaux éléments UI
    this.createSmartUI();
    
    // 🚨 ÉTAPE 2: Événements du modal d'historique
    this.historyDaysBtn?.addEventListener('click', () => this.openHistoryModal());
    this.closeHistoryDaysModal?.addEventListener('click', () => this.closeHistoryModal());
    // 🔧 v4.0.61.2: Utiliser debounced pour éviter spam du bouton refresh
    this.refreshHistoryDays?.addEventListener('click', () => this.debouncedLoadHistoryDays());
    
    // 🆕 v2.7.4: Les événements du modal seront attachés dynamiquement dans openHistoryModal()
    // Car les éléments n'existent pas encore au chargement de la page
    this.modalEventsAttached = false;
    
    // Fermeture modal au clic en dehors
    this.historyDaysModal?.addEventListener('click', (e) => {
      if (e.target === this.historyDaysModal) {
        this.closeHistoryModal();
      }
    });
    
    // Recherche et filtrage
    this.searchHistoryDays?.addEventListener('input', () => this.filterHistoryDays());
    this.filterHistoryPeriod?.addEventListener('change', () => this.filterHistoryDays());
    
    // 🆕 ÉTAPE 4: Raccourcis clavier intelligents
    this.setupKeyboardShortcuts();
    
    // 🆕 ÉTAPE 5: Charger les données pour suggestions intelligentes
    this.loadDataForSmartFeatures();
    
    // 🔧 v4.0.61: Rafraîchir l'historique avec debouncing (évite boucle infinie)
    // 🔧 v4.0.77: DÉSACTIVÉ - SmartSyncManager gère maintenant la synchronisation intelligente
    // La logique ci-dessous est remplacée par le système MutationObserver + IntersectionObserver
    // Qui rafraîchit l'historique automatiquement quand visible ET quand données changent
    
    // ANCIEN CODE v4.0.71 (SUPPRIMÉ):
    // Restriction qui empêchait l'historique de se rafraîchir quand modal fermé
    // Causait le bug où les données saisies ne se reflétaient pas dans l'historique
    
    if (window.queueManager) {
      // 🔧 v4.0.77: Ces listeners sont maintenant gérés par SmartSyncManager
      // On les garde pour compatibilité descendante mais ils ne font rien
      window.queueManager.on('save-success', (eventData) => {
        // 🔇 v2.9.11.3: Log supprimé (trop répétitif, géré par SmartSync)
      });
      
      window.queueManager.on('ensure-success', (eventData) => {
        // 🔇 v2.9.11.3: Log supprimé (trop répétitif, géré par SmartSync)
      });
    }
    
    // 🔥 v4.0.61: DÉSACTIVÉ - Remplacé par listener debounced ci-dessus
    // this.setupSaveEventListeners();
    
    console.log('✅ [SMART DateNavigationManager] Prêt avec fonctionnalités intelligentes');
  }
  
  /**
   * 🎨 NOUVEAU: Créer l'interface UI smart
   */
  createSmartUI() {
    // Créer le conteneur de mini-calendrier
    const calendarContainer = document.createElement('div');
    calendarContainer.id = 'miniCalendarContainer';
    // 🆕 v2.7.5: Utiliser position fixed pour un positionnement global
    calendarContainer.className = 'hidden fixed z-50 bg-white rounded-lg shadow-2xl border border-gray-200 p-4';
    calendarContainer.style.width = '320px';
    calendarContainer.innerHTML = `
      <div class="mini-calendar">
        <div class="flex items-center justify-between mb-3">
          <button id="miniCalPrevMonth" class="text-gray-600 hover:text-purple-600 p-1">
            <i class="fas fa-chevron-left"></i>
          </button>
          <span id="miniCalCurrentMonth" class="font-semibold text-gray-800"></span>
          <button id="miniCalNextMonth" class="text-gray-600 hover:text-purple-600 p-1">
            <i class="fas fa-chevron-right"></i>
          </button>
        </div>
        <div id="miniCalendarGrid" class="grid grid-cols-7 gap-1"></div>
      </div>
      
      <div class="border-t border-gray-200 mt-3 pt-3">
        <div class="text-xs font-semibold text-gray-600 mb-2">🎯 Navigation rapide</div>
        <div class="flex flex-wrap gap-1">
          <button onclick="dateNavigation.quickJump('today')" class="text-xs bg-purple-100 hover:bg-purple-200 text-purple-700 px-2 py-1 rounded">Aujourd'hui</button>
          <button onclick="dateNavigation.quickJump('yesterday')" class="text-xs bg-blue-100 hover:bg-blue-200 text-blue-700 px-2 py-1 rounded">Hier</button>
          <button onclick="dateNavigation.quickJump('thisWeek')" class="text-xs bg-green-100 hover:bg-green-200 text-green-700 px-2 py-1 rounded">Cette semaine</button>
          <button onclick="dateNavigation.quickJump('lastWeek')" class="text-xs bg-orange-100 hover:bg-orange-200 text-orange-700 px-2 py-1 rounded">Semaine dernière</button>
        </div>
      </div>
    `;
    
    // Créer le conteneur de suggestions intelligentes
    const suggestionsContainer = document.createElement('div');
    suggestionsContainer.id = 'smartSuggestionsContainer';
    // 🆕 v2.7.5: Utiliser position fixed pour un positionnement global
    suggestionsContainer.className = 'hidden fixed z-50 bg-white rounded-lg shadow-2xl border border-purple-200 p-4';
    suggestionsContainer.style.width = '350px';
    suggestionsContainer.innerHTML = `
      <div class="text-sm font-bold text-purple-700 mb-3 flex items-center gap-2">
        <i class="fas fa-lightbulb"></i>
        Suggestions intelligentes
      </div>
      <div id="smartSuggestionsList"></div>
    `;
    
    // 🆕 v2.7.7: Créer le conteneur de prévisualisation tableau production
    const productionPreviewContainer = document.createElement('div');
    productionPreviewContainer.id = 'productionPreviewContainer';
    productionPreviewContainer.className = 'hidden fixed z-[60] bg-white rounded-lg shadow-2xl border-2 border-indigo-300 p-4';
    productionPreviewContainer.style.width = '500px';
    productionPreviewContainer.style.maxHeight = '400px';
    productionPreviewContainer.innerHTML = `
      <div class="flex items-center justify-between mb-3 pb-2 border-b border-gray-200">
        <div class="flex items-center gap-2">
          <i class="fas fa-table text-indigo-600"></i>
          <span class="font-bold text-gray-800" id="previewDateTitle">Aperçu Production</span>
        </div>
        <button onclick="dateNavigation.closeProductionPreview()" class="text-gray-400 hover:text-gray-600">
          <i class="fas fa-times"></i>
        </button>
      </div>
      <div id="productionPreviewContent" class="overflow-y-auto max-h-[320px]">
        <!-- Contenu dynamique -->
      </div>
    `;
    
    // 🆕 v2.7.5: Insérer les conteneurs dans le body (globalement accessibles)
    // Les popups ne seront accessibles que depuis le modal "Centre Historique & Navigation"
    document.body.appendChild(calendarContainer);
    document.body.appendChild(suggestionsContainer);
    document.body.appendChild(productionPreviewContainer);
    
    // 🆕 v2.7.7: Événements pour le popup de prévisualisation
    productionPreviewContainer.addEventListener('mouseenter', () => {
      clearTimeout(this.previewHideTimeout);
    });
    productionPreviewContainer.addEventListener('mouseleave', () => {
      this.closeProductionPreview();
    });
    
    // Événements du mini-calendrier
    document.getElementById('miniCalPrevMonth')?.addEventListener('click', () => this.changeMiniCalMonth(-1));
    document.getElementById('miniCalNextMonth')?.addEventListener('click', () => this.changeMiniCalMonth(1));
    
    // Fermer les popups au clic en dehors
    document.addEventListener('click', (e) => {
      const miniCal = document.getElementById('miniCalendarContainer');
      const smartSugg = document.getElementById('smartSuggestionsContainer');
      
      // Fermer le calendrier si clic en dehors
      if (miniCal && !miniCal.contains(e.target)) {
        miniCal.classList.add('hidden');
        this.miniCalendarVisible = false;
      }
      
      // Fermer les suggestions si clic en dehors
      if (smartSugg && !smartSugg.contains(e.target)) {
        smartSugg.classList.add('hidden');
        this.smartSuggestionsVisible = false;
      }
    });
    
    // Indicateur visuel sur le champ de date
    this.addDateInputIndicator();
  }
  
  /**
   * 💡 NOUVEAU: Ajouter un indicateur visuel sur le champ de date
   */
  addDateInputIndicator() {
    if (!this.productionDateInput) return;
    
    // Wrapper pour l'indicateur
    const wrapper = document.createElement('div');
    wrapper.style.position = 'relative';
    wrapper.style.display = 'inline-block';
    
    // Badge indicateur
    const badge = document.createElement('span');
    badge.id = 'dateQualityBadge';
    badge.className = 'absolute -top-1 -right-1 w-3 h-3 rounded-full border-2 border-white';
    badge.style.zIndex = '10';
    badge.title = 'Qualité des données';
    
    this.productionDateInput.parentElement?.insertBefore(wrapper, this.productionDateInput);
    wrapper.appendChild(this.productionDateInput);
    wrapper.appendChild(badge);
    
    // Mettre à jour l'indicateur quand la date change
    this.productionDateInput.addEventListener('change', () => this.updateDateQualityIndicator());
  }
  
  /**
   * 🔄 NOUVEAU: Mettre à jour l'indicateur de qualité
   */
  async updateDateQualityIndicator() {
    const badge = document.getElementById('dateQualityBadge');
    if (!badge) return;
    
    const currentDate = this.productionDateInput.value;
    const dayData = this.daysDataCache[currentDate];
    
    if (!dayData) {
      // Pas de données
      badge.style.backgroundColor = '#9CA3AF'; // gray-400
      badge.title = 'Aucune donnée';
    } else if (dayData.data_quality === 'complete') {
      badge.style.backgroundColor = '#10B981'; // green-500
      badge.title = '✓ Données complètes';
    } else if (dayData.data_quality === 'partial') {
      badge.style.backgroundColor = '#F59E0B'; // orange-500
      badge.title = '⚠ Données partielles';
    } else {
      badge.style.backgroundColor = '#EF4444'; // red-500
      badge.title = '○ Données minimales';
    }
  }
  
  /**
   * 🔥 v4.0.28: ÉCOUTER les événements de sauvegarde pour mise à jour temps réel
   * 🚀 v4.0.29: Rafraîchissement IMMÉDIAT + throttle pour éviter spam API
   * 🔧 v4.0.31: ÉCOUTER QueueManager directement (SaveMonitor ne relaye pas save-success)
   * 🛡️ v4.0.34: Protection contre listeners multiples
   */
  setupSaveEventListeners() {
    // 🛡️ v4.0.34: Éviter d'ajouter plusieurs fois les listeners
    if (this.saveListenersSetup) {
      console.log('⚠️ [DateNavigation] Listeners déjà configurés, skip');
      return;
    }
    this.saveListenersSetup = true;
    
    // Throttle pour éviter trop d'appels API (max 1 call / 500ms)
    this.lastRefreshTime = 0;
    this.pendingRefresh = false;
    this.refreshThrottleDelay = 500; // 500ms entre chaque appel API
    
    const doRefresh = async () => {
      const now = Date.now();
      const timeSinceLastRefresh = now - this.lastRefreshTime;
      
      // Si le dernier refresh est récent, attendre
      if (timeSinceLastRefresh < this.refreshThrottleDelay) {
        if (!this.pendingRefresh) {
          this.pendingRefresh = true;
          const delay = this.refreshThrottleDelay - timeSinceLastRefresh;
          setTimeout(() => {
            this.pendingRefresh = false;
            doRefresh();
          }, delay);
        }
        return;
      }
      
      // Rafraîchir maintenant
      this.lastRefreshTime = now;
      console.log('🔄 [DateNavigation] Rafraîchissement IMMÉDIAT de l\'historique...');
      
      await this.loadDataForSmartFeatures();
      
      // 🔧 v4.0.33: Si modal ouvert, RE-RENDER seulement (pas refetch API)
      // Car loadDataForSmartFeatures() a déjà mis à jour daysDataCache
      if (this.historyDaysModal && !this.historyDaysModal.classList.contains('hidden')) {
        console.log('🔄 [DateNavigation] Modal ouvert, re-render liste (pas refetch)...');
        // Utiliser les données déjà en cache au lieu de refetch
        this.renderHistoryDays();
      }
    };
    
    // 🔧 v4.0.31: ÉCOUTER DIRECTEMENT QueueManager (pas SaveMonitor)
    // Car SaveMonitor ne relaye pas l'événement save-success
    if (window.queueManager) {
      window.queueManager.on('save-success', (data) => {
        console.log('✅ [DateNavigation] Sauvegarde détectée (QueueManager):', data.id, '→ Rafraîchissement...');
        doRefresh();
      });
      
      window.queueManager.on('ensure-success', (data) => {
        console.log('✅ [DateNavigation] Ensure réussi (QueueManager):', data.id, '→ Rafraîchissement...');
        doRefresh();
      });
      
      console.log('✅ [DateNavigation] Écoute de QueueManager activée (save-success, ensure-success)');
    } else {
      // Retry après 500ms si QueueManager pas encore prêt
      setTimeout(() => {
        if (window.queueManager) {
          window.queueManager.on('save-success', (data) => {
            console.log('✅ [DateNavigation] Sauvegarde détectée (QueueManager):', data.id, '→ Rafraîchissement...');
            doRefresh();
          });
          
          window.queueManager.on('ensure-success', (data) => {
            console.log('✅ [DateNavigation] Ensure réussi (QueueManager):', data.id, '→ Rafraîchissement...');
            doRefresh();
          });
          
          console.log('✅ [DateNavigation] Écoute de QueueManager activée (retry)');
        }
      }, 500);
    }
    
    // Également écouter les mises à jour du tableau (si disponible)
    document.addEventListener('production-data-updated', () => {
      console.log('🔄 [DateNavigation] Événement production-data-updated → Rafraîchissement...');
      doRefresh();
    });
  }
  
  /**
   * ⚡ NOUVEAU: Configurer les raccourcis clavier
   */
  setupKeyboardShortcuts() {
    document.addEventListener('keydown', (e) => {
      // Ne pas intercepter si l'utilisateur tape dans un champ
      if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') {
        return;
      }
      
      switch(e.key) {
        case 'ArrowLeft':
          e.preventDefault();
          this.navigateToPreviousDay();
          this.showToast('◀ Jour précédent');
          break;
        case 'ArrowRight':
          e.preventDefault();
          this.navigateToNextDay();
          this.showToast('▶ Jour suivant');
          break;
        case 'Home':
          e.preventDefault();
          this.navigateToToday();
          this.showToast('📍 Aujourd\'hui');
          break;
        case 'PageUp':
          e.preventDefault();
          this.navigateByDays(-7);
          this.showToast('⏪ -7 jours');
          break;
        case 'PageDown':
          e.preventDefault();
          this.navigateByDays(7);
          this.showToast('⏩ +7 jours');
          break;
        case 'h':
        case 'H':
          if (e.ctrlKey || e.metaKey) {
            e.preventDefault();
            this.openHistoryModal();
          }
          break;
      }
    });
    
    // 🔇 v2.9.17: Log désactivé pour console propre
    if (window.CONFIG?.DEBUG) {
      console.log('⚡ [Keyboard Shortcuts] Activés: ←/→ (jours), Home (aujourd\'hui), PgUp/PgDown (semaine), Ctrl+H (historique)');
    }
  }
  
  /**
   * 🎯 NOUVEAU: Navigation rapide par nombre de jours
   */
  navigateByDays(days) {
    const currentDate = new Date(this.productionDateInput.value);
    currentDate.setDate(currentDate.getDate() + days);
    this.setDate(currentDate);
  }
  
  /**
   * 🎨 NOUVEAU: Toggle du mini-calendrier
   */
  toggleMiniCalendar(triggerElement = null) {
    const container = document.getElementById('miniCalendarContainer');
    if (!container) return;
    
    this.miniCalendarVisible = !this.miniCalendarVisible;
    
    if (this.miniCalendarVisible) {
      container.classList.remove('hidden');
      
      // 🆕 v2.7.5: Positionner dynamiquement près de l'élément déclencheur
      if (triggerElement) {
        const rect = triggerElement.getBoundingClientRect();
        container.style.top = `${rect.bottom + 8}px`;
        container.style.left = `${rect.left}px`;
      } else {
        // Position par défaut au centre de l'écran
        container.style.top = '50%';
        container.style.left = '50%';
        container.style.transform = 'translate(-50%, -50%)';
      }
      
      // Fermer les suggestions si ouvertes
      document.getElementById('smartSuggestionsContainer')?.classList.add('hidden');
      this.smartSuggestionsVisible = false;
      // Rendre le calendrier pour le mois actuel
      this.renderMiniCalendar();
    } else {
      container.classList.add('hidden');
    }
  }
  
  /**
   * 📅 NOUVEAU: Rendre le mini-calendrier
   */
  renderMiniCalendar() {
    const monthLabel = document.getElementById('miniCalCurrentMonth');
    const grid = document.getElementById('miniCalendarGrid');
    
    if (!monthLabel || !grid) return;
    
    // Label du mois
    monthLabel.textContent = this.currentMonth.toLocaleDateString('fr-FR', { 
      month: 'long', 
      year: 'numeric' 
    });
    
    // Calculer le premier jour du mois et le nombre de jours
    const firstDay = new Date(this.currentMonth.getFullYear(), this.currentMonth.getMonth(), 1);
    const lastDay = new Date(this.currentMonth.getFullYear(), this.currentMonth.getMonth() + 1, 0);
    const daysInMonth = lastDay.getDate();
    const startDayOfWeek = firstDay.getDay(); // 0 = dimanche
    
    // Jours de la semaine
    const weekDays = ['D', 'L', 'M', 'M', 'J', 'V', 'S'];
    let html = '';
    
    // Headers des jours
    weekDays.forEach(day => {
      html += `<div class="text-center text-xs font-semibold text-gray-500 py-1">${day}</div>`;
    });
    
    // Espaces vides avant le premier jour
    const startOffset = startDayOfWeek === 0 ? 6 : startDayOfWeek - 1; // Lundi = 0
    for (let i = 0; i < startOffset; i++) {
      html += `<div></div>`;
    }
    
    // Jours du mois
    const today = new Date();
    const selectedDate = this.productionDateInput.value;
    
    for (let day = 1; day <= daysInMonth; day++) {
      const date = new Date(this.currentMonth.getFullYear(), this.currentMonth.getMonth(), day);
      const dateStr = this.formatDate(date);
      const dayData = this.daysDataCache[dateStr];
      
      const isToday = dateStr === this.formatDate(today);
      const isSelected = dateStr === selectedDate;
      const hasData = !!dayData;
      
      let classNames = 'text-center py-1 cursor-pointer rounded transition-all hover:bg-purple-100 text-sm';
      let badge = '';
      
      if (isToday) {
        classNames += ' font-bold text-purple-600 bg-purple-50';
      }
      if (isSelected) {
        classNames += ' bg-purple-500 text-white hover:bg-purple-600';
      }
      if (hasData && !isSelected) {
        // Badge de qualité
        const quality = dayData.data_quality;
        if (quality === 'complete') {
          badge = '<span class="absolute top-0 right-0 w-1.5 h-1.5 bg-green-500 rounded-full"></span>';
        } else if (quality === 'partial') {
          badge = '<span class="absolute top-0 right-0 w-1.5 h-1.5 bg-orange-500 rounded-full"></span>';
        }
      }
      
      html += `
        <div class="relative calendar-day-cell" 
             data-date="${dateStr}"
             data-has-data="${hasData}"
             onclick="dateNavigation.selectDateFromCalendar('${dateStr}')">
          <div class="${classNames}">${day}</div>
          ${badge}
        </div>
      `;
    }
    
    grid.innerHTML = html;
    
    // 🆕 v2.7.7: Attacher les événements de survol après le rendu
    const dayCells = grid.querySelectorAll('.calendar-day-cell');
    console.log('📅 Attacher événements survol à', dayCells.length, 'cellules de date');
    
    dayCells.forEach(cell => {
      const dateStr = cell.getAttribute('data-date');
      
      // Attacher à TOUTES les dates (la fonction showProductionPreview gérera si données ou non)
      cell.addEventListener('mouseenter', (e) => {
        console.log('🖱️ Survol date:', dateStr);
        this.showProductionPreview(dateStr, e);
      });
      
      cell.addEventListener('mouseleave', () => {
        console.log('🖱️ Sortie date:', dateStr);
        this.hideProductionPreview();
      });
    });
  }
  
  /**
   * 📅 NOUVEAU: Changer de mois dans le mini-calendrier
   */
  changeMiniCalMonth(direction) {
    this.currentMonth.setMonth(this.currentMonth.getMonth() + direction);
    this.renderMiniCalendar();
  }
  
  /**
   * 📅 NOUVEAU: Sélectionner une date depuis le calendrier
   */
  selectDateFromCalendar(dateStr) {
    const date = new Date(dateStr);
    this.setDate(date);
    this.toggleMiniCalendar(); // Fermer le calendrier
    this.closeProductionPreview(); // Fermer la prévisualisation
    this.showToast(`📅 ${this.formatDateReadable(date)}`);
  }
  
  /**
   * 🆕 v2.7.7: Afficher la prévisualisation du tableau de production
   */
  async showProductionPreview(dateStr, event) {
    console.log('📊 showProductionPreview appelée pour:', dateStr);
    
    const container = document.getElementById('productionPreviewContainer');
    const titleEl = document.getElementById('previewDateTitle');
    const contentEl = document.getElementById('productionPreviewContent');
    
    console.log('📦 Conteneur trouvé:', !!container, 'Titre:', !!titleEl, 'Contenu:', !!contentEl);
    
    if (!container || !contentEl) {
      console.error('❌ Conteneur non trouvé!');
      return;
    }
    
    // Vérifier si la date a des données
    const dayData = this.daysDataCache[dateStr];
    if (!dayData) {
      contentEl.innerHTML = `
        <div class="text-center py-8 text-gray-500">
          <i class="fas fa-info-circle text-3xl mb-2"></i>
          <p class="text-sm">Aucune donnée pour cette date</p>
        </div>
      `;
      this.positionPreviewPopup(container, event);
      container.classList.remove('hidden');
      return;
    }
    
    // Mettre à jour le titre
    const date = new Date(dateStr);
    titleEl.textContent = `Production du ${date.toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric' })}`;
    
    // Afficher un loader pendant le chargement
    contentEl.innerHTML = `
      <div class="text-center py-8">
        <i class="fas fa-spinner fa-spin text-2xl text-indigo-600 mb-2"></i>
        <p class="text-sm text-gray-600">Chargement...</p>
      </div>
    `;
    
    // Positionner et afficher le popup
    this.positionPreviewPopup(container, event);
    container.classList.remove('hidden');
    
    // Charger les données de production
    try {
      const response = await fetch(`/api/production/entries?date=${dateStr}`);
      if (!response.ok) throw new Error('Erreur chargement données');
      
      const data = await response.json();
      const entries = data.entries || [];
      
      if (entries.length === 0) {
        contentEl.innerHTML = `
          <div class="text-center py-8 text-gray-500">
            <i class="fas fa-inbox text-3xl mb-2"></i>
            <p class="text-sm">Aucune entrée de production</p>
          </div>
        `;
        return;
      }
      
      // Générer le tableau miniature
      let html = `
        <div class="space-y-2">
          <div class="grid grid-cols-4 gap-2 text-xs font-semibold text-gray-600 bg-gray-50 p-2 rounded">
            <div>Heure</div>
            <div>Qté Produite</div>
            <div>Conforme</div>
            <div>Arrêts</div>
          </div>
      `;
      
      entries.forEach(entry => {
        const conformRate = entry.produced_quantity > 0 
          ? ((entry.conforming_quantity / entry.produced_quantity) * 100).toFixed(1)
          : 0;
        
        const conformColor = conformRate >= 98 ? 'text-green-600' : conformRate >= 95 ? 'text-yellow-600' : 'text-red-600';
        
        html += `
          <div class="grid grid-cols-4 gap-2 text-xs p-2 hover:bg-indigo-50 rounded transition-colors">
            <div class="font-mono font-medium">${entry.time_slot}</div>
            <div class="font-semibold text-blue-600">${entry.produced_quantity || 0}</div>
            <div class="${conformColor} font-semibold">${conformRate}%</div>
            <div class="text-orange-600">${entry.downtime_minutes || 0}min</div>
          </div>
        `;
      });
      
      // Statistiques totales
      const totalProduced = entries.reduce((sum, e) => sum + (e.produced_quantity || 0), 0);
      const totalConforming = entries.reduce((sum, e) => sum + (e.conforming_quantity || 0), 0);
      const totalDowntime = entries.reduce((sum, e) => sum + (e.downtime_minutes || 0), 0);
      const overallRate = totalProduced > 0 ? ((totalConforming / totalProduced) * 100).toFixed(1) : 0;
      
      html += `
        </div>
        <div class="mt-3 pt-3 border-t border-gray-200">
          <div class="grid grid-cols-3 gap-2 text-center">
            <div class="bg-blue-50 p-2 rounded">
              <div class="text-lg font-bold text-blue-600">${totalProduced}</div>
              <div class="text-xs text-gray-600">Produit</div>
            </div>
            <div class="bg-green-50 p-2 rounded">
              <div class="text-lg font-bold text-green-600">${overallRate}%</div>
              <div class="text-xs text-gray-600">Conformité</div>
            </div>
            <div class="bg-orange-50 p-2 rounded">
              <div class="text-lg font-bold text-orange-600">${totalDowntime}min</div>
              <div class="text-xs text-gray-600">Arrêts</div>
            </div>
          </div>
        </div>
      `;
      
      contentEl.innerHTML = html;
      
    } catch (error) {
      console.error('Erreur chargement prévisualisation:', error);
      contentEl.innerHTML = `
        <div class="text-center py-8 text-red-500">
          <i class="fas fa-exclamation-triangle text-3xl mb-2"></i>
          <p class="text-sm">Erreur de chargement</p>
        </div>
      `;
    }
  }
  
  /**
   * 🆕 v2.7.7: Positionner le popup de prévisualisation
   */
  positionPreviewPopup(container, event) {
    if (!event || !event.target) return;
    
    const cellRect = event.target.closest('.calendar-day-cell').getBoundingClientRect();
    const calendarContainer = document.getElementById('miniCalendarContainer');
    
    if (calendarContainer) {
      const calRect = calendarContainer.getBoundingClientRect();
      
      // Positionner à droite du calendrier
      container.style.top = `${calRect.top}px`;
      container.style.left = `${calRect.right + 10}px`;
      
      // Vérifier si ça dépasse l'écran à droite
      const containerWidth = 500; // Largeur définie dans createSmartUI
      if (calRect.right + 10 + containerWidth > window.innerWidth) {
        // Afficher à gauche du calendrier
        container.style.left = `${calRect.left - containerWidth - 10}px`;
      }
    }
  }
  
  /**
   * 🆕 v2.7.7: Cacher la prévisualisation du tableau
   */
  hideProductionPreview() {
    // Délai pour permettre de passer la souris sur le popup
    this.previewHideTimeout = setTimeout(() => {
      const container = document.getElementById('productionPreviewContainer');
      if (container) {
        container.classList.add('hidden');
      }
    }, 200);
  }
  
  /**
   * 🆕 v2.7.7: Fermer immédiatement la prévisualisation
   */
  closeProductionPreview() {
    clearTimeout(this.previewHideTimeout);
    const container = document.getElementById('productionPreviewContainer');
    if (container) {
      container.classList.add('hidden');
    }
  }
  
  /**
   * 🎯 NOUVEAU: Sauts rapides
   */
  quickJump(period) {
    const today = new Date();
    let targetDate = new Date();
    
    switch(period) {
      case 'today':
        targetDate = today;
        break;
      case 'yesterday':
        targetDate.setDate(today.getDate() - 1);
        break;
      case 'thisWeek':
        // Lundi de cette semaine
        const dayOfWeek = today.getDay();
        const diff = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
        targetDate.setDate(today.getDate() + diff);
        break;
      case 'lastWeek':
        // Lundi de la semaine dernière
        const lastWeekMonday = new Date(today);
        const currentDay = today.getDay();
        const daysToLastMonday = currentDay === 0 ? -13 : -(currentDay + 6);
        lastWeekMonday.setDate(today.getDate() + daysToLastMonday);
        targetDate = lastWeekMonday;
        break;
    }
    
    this.setDate(targetDate);
    this.toggleMiniCalendar(); // Fermer le calendrier
  }
  
  /**
   * 💡 NOUVEAU: Toggle des suggestions intelligentes
   */
  toggleSmartSuggestions(triggerElement = null) {
    const container = document.getElementById('smartSuggestionsContainer');
    if (!container) return;
    
    this.smartSuggestionsVisible = !this.smartSuggestionsVisible;
    
    if (this.smartSuggestionsVisible) {
      container.classList.remove('hidden');
      
      // 🆕 v2.7.5: Positionner dynamiquement près de l'élément déclencheur
      if (triggerElement) {
        const rect = triggerElement.getBoundingClientRect();
        container.style.top = `${rect.bottom + 8}px`;
        container.style.left = `${rect.left}px`;
      } else {
        // Position par défaut au centre de l'écran
        container.style.top = '50%';
        container.style.left = '50%';
        container.style.transform = 'translate(-50%, -50%)';
      }
      
      // Fermer le calendrier si ouvert
      document.getElementById('miniCalendarContainer')?.classList.add('hidden');
      this.miniCalendarVisible = false;
      // Générer les suggestions
      this.renderSmartSuggestions();
    } else {
      container.classList.add('hidden');
    }
  }
  
  /**
   * 🧠 NOUVEAU: Générer les suggestions intelligentes
   */
  renderSmartSuggestions() {
    const list = document.getElementById('smartSuggestionsList');
    if (!list) return;
    
    const suggestions = this.generateSmartSuggestions();
    
    if (suggestions.length === 0) {
      list.innerHTML = `
        <div class="text-sm text-gray-500 text-center py-4">
          <i class="fas fa-info-circle mb-2"></i>
          <p>Pas encore assez de données pour des suggestions</p>
        </div>
      `;
      return;
    }
    
    let html = '';
    suggestions.forEach(suggestion => {
      html += `
        <button onclick="dateNavigation.selectDate('${suggestion.date}')" 
                class="w-full text-left bg-${suggestion.color}-50 hover:bg-${suggestion.color}-100 border border-${suggestion.color}-200 rounded-lg p-3 mb-2 transition-all">
          <div class="flex items-center gap-2 mb-1">
            <i class="${suggestion.icon} text-${suggestion.color}-600"></i>
            <span class="font-semibold text-${suggestion.color}-800 text-sm">${suggestion.title}</span>
          </div>
          <div class="text-xs text-gray-600">${suggestion.date} - ${suggestion.description}</div>
          ${suggestion.stats ? `<div class="text-xs text-${suggestion.color}-700 font-medium mt-1">${suggestion.stats}</div>` : ''}
        </button>
      `;
    });
    
    list.innerHTML = html;
  }
  
  /**
   * 🧠 NOUVEAU: Générer les suggestions basées sur les données
   */
  generateSmartSuggestions() {
    const suggestions = [];
    
    if (this.daysWithData.length === 0) {
      return suggestions;
    }
    
    // 🔥 Jour avec la meilleure production
    const bestProduction = [...this.daysWithData].sort((a, b) => b.total_produced - a.total_produced)[0];
    if (bestProduction && bestProduction.total_produced > 0) {
      suggestions.push({
        date: bestProduction.date,
        title: '🏆 Meilleure production',
        description: 'Record de production',
        stats: `${bestProduction.total_produced} pièces produites`,
        icon: 'fas fa-trophy',
        color: 'green'
      });
    }
    
    // ⚠️ Jour avec le plus d'arrêts
    const mostDowntime = [...this.daysWithData]
      .filter(d => d.total_downtime_minutes > 0)
      .sort((a, b) => b.total_downtime_minutes - a.total_downtime_minutes)[0];
    if (mostDowntime) {
      suggestions.push({
        date: mostDowntime.date,
        title: '⚠️ Plus d\'arrêts',
        description: 'Jour nécessitant attention',
        stats: `${Math.round(mostDowntime.total_downtime_minutes)} min d'arrêts`,
        icon: 'fas fa-exclamation-triangle',
        color: 'orange'
      });
    }
    
    // 📊 Dernier jour avec données complètes
    const lastComplete = [...this.daysWithData]
      .filter(d => d.data_quality === 'complete')
      .sort((a, b) => new Date(b.date) - new Date(a.date))[0];
    if (lastComplete) {
      suggestions.push({
        date: lastComplete.date,
        title: '✓ Dernières données complètes',
        description: 'Rapport complet disponible',
        stats: `${lastComplete.total_produced} prod. | ${lastComplete.conformity_rate}% conf.`,
        icon: 'fas fa-check-circle',
        color: 'blue'
      });
    }
    
    // 💯 Jour avec meilleure conformité
    const bestConformity = [...this.daysWithData]
      .filter(d => d.conformity_rate >= 95)
      .sort((a, b) => b.conformity_rate - a.conformity_rate)[0];
    if (bestConformity) {
      suggestions.push({
        date: bestConformity.date,
        title: '💯 Meilleure conformité',
        description: 'Qualité exceptionnelle',
        stats: `${bestConformity.conformity_rate}% de conformité`,
        icon: 'fas fa-star',
        color: 'purple'
      });
    }
    
    // 📅 Dernier jour de production
    const lastProduction = [...this.daysWithData]
      .sort((a, b) => new Date(b.date) - new Date(a.date))[0];
    if (lastProduction) {
      suggestions.push({
        date: lastProduction.date,
        title: '📅 Dernier jour de production',
        description: 'Données les plus récentes',
        stats: `${lastProduction.total_produced} pièces`,
        icon: 'fas fa-calendar-check',
        color: 'indigo'
      });
    }
    
    return suggestions;
  }
  
  /**
   * 📊 NOUVEAU: Charger les données pour les fonctionnalités smart
   */
  async loadDataForSmartFeatures() {
    try {
      console.log('📊 [Smart Features] Chargement des données...');
      
      // 🔧 v4.0.32: Cache-buster pour forcer données fraîches
      const cacheBuster = Date.now();
      const response = await fetch(`/api/production/history/days?_=${cacheBuster}`);
      if (!response.ok) {
        throw new Error(`Erreur API: ${response.status}`);
      }
      
      const data = await response.json();
      this.daysWithData = data.days || [];
      
      // Construire le cache
      this.daysWithData.forEach(day => {
        this.daysDataCache[day.date] = day;
      });
      
      console.log(`✅ [Smart Features] ${this.daysWithData.length} jours chargés dans le cache`);
      
      // 🔍 v4.0.35: Log des données pour la date sélectionnée (debug)
      const selectedDate = this.productionDateInput?.value || new Date().toISOString().split('T')[0];
      const selectedDateData = this.daysDataCache[selectedDate];
      if (selectedDateData) {
        console.log(`📊 [Smart Features] Données du jour ${selectedDate}:`, {
          total_produced: selectedDateData.total_produced,
          total_compliant: selectedDateData.total_compliant,
          conformity_rate: selectedDateData.conformity_rate,
          lines_count: selectedDateData.lines_count,
          data_quality: selectedDateData.data_quality,
          last_update: selectedDateData.last_update
        });
      } else {
        console.log(`⚠️ [Smart Features] Aucune donnée pour ${selectedDate}`);
      }
      
      // 🆕 Mettre à jour le compteur dans la carte historique
      this.updateHistoryCardCounter();
      
      // Mettre à jour l'indicateur pour la date actuelle
      this.updateDateQualityIndicator();
      
      // Mettre à jour le mini-calendrier si visible
      if (this.miniCalendarVisible) {
        this.renderMiniCalendar();
      }
      
    } catch (error) {
      console.error('❌ [Smart Features] Erreur chargement:', error);
    }
  }
  
  /**
   * 🆕 NOUVEAU: Mettre à jour le compteur de la carte historique
   */
  updateHistoryCardCounter() {
    const counterElement = document.getElementById('historyDaysTotal');
    if (counterElement && this.daysWithData) {
      const count = this.daysWithData.length;
      counterElement.textContent = `${count} jour${count > 1 ? 's' : ''}`;
      console.log(`📊 [History Card] Compteur mis à jour: ${count} jours`);
    }
  }
  
  /**
   * 💬 NOUVEAU: Afficher un toast de notification
   */
  showToast(message, duration = 2000) {
    // Supprimer l'ancien toast s'il existe
    const oldToast = document.getElementById('dateNavToast');
    if (oldToast) {
      oldToast.remove();
    }
    
    // Créer le nouveau toast
    const toast = document.createElement('div');
    toast.id = 'dateNavToast';
    toast.className = 'fixed bottom-4 right-4 bg-gray-800 text-white px-4 py-2 rounded-lg shadow-lg z-50 animate-fade-in';
    toast.textContent = message;
    
    document.body.appendChild(toast);
    
    // Animer et supprimer
    setTimeout(() => {
      toast.classList.add('animate-fade-out');
      setTimeout(() => toast.remove(), 300);
    }, duration);
  }
  
  /**
   * 🔙 Naviguer au jour précédent
   */
  navigateToPreviousDay() {
    const currentDate = new Date(this.productionDateInput.value);
    currentDate.setDate(currentDate.getDate() - 1);
    this.setDate(currentDate);
    console.log('🔙 [DateNavigationManager] Jour précédent:', this.formatDate(currentDate));
  }
  
  /**
   * 🔜 Naviguer au jour suivant
   */
  navigateToNextDay() {
    const currentDate = new Date(this.productionDateInput.value);
    currentDate.setDate(currentDate.getDate() + 1);
    this.setDate(currentDate);
    console.log('🔜 [DateNavigationManager] Jour suivant:', this.formatDate(currentDate));
  }
  
  /**
   * 📍 Naviguer à aujourd'hui
   */
  navigateToToday() {
    const today = new Date();
    this.setDate(today);
    console.log('📍 [DateNavigationManager] Retour à aujourd\'hui:', this.formatDate(today));
  }
  
  /**
   * 📅 Définir une date et recharger les données
   * 🔒 v9.6.19: PROTECTION CRITIQUE - Bloquer autoSaveRow AVANT changement de date
   */
  setDate(date) {
    const formattedDate = this.formatDate(date);
    
    // 🔒 v9.6.19 FIX CRITIQUE: Déterminer IMMÉDIATEMENT si c'est une date historique
    // AVANT de changer la date dans l'input (pour bloquer autoSaveRow)
    const today = new Date().toISOString().split('T')[0];
    const isHistoryDate = formattedDate !== today;
    
    if (isHistoryDate && !window.IS_HISTORY_MODE) {
      // 🛑 BLOQUER IMMÉDIATEMENT les sauvegardes automatiques
      window.IS_HISTORY_MODE = true;
      window.ProductionSync?.pause?.();
      console.log(`🔒 [v9.6.19 setDate] IS_HISTORY_MODE=true ACTIVÉ IMMÉDIATEMENT - Date: ${formattedDate}`);
    }
    
    this.productionDateInput.value = formattedDate;
    
    // Mettre à jour le mois du calendrier
    this.currentMonth = new Date(date);
    
    // Déclencher l'événement change pour recharger les données
    // L'événement change sur productionDateInput appelle automatiquement loadProductionData()
    const event = new Event('change', { bubbles: true });
    this.productionDateInput.dispatchEvent(event);
    
    // 🔄 v4.0.52: Mise à jour des éléments UI après déclenchement de l'événement change
    // L'événement change déclenche déjà loadProductionData() qui met à jour tout le tableau
    // Pas besoin de cliquer sur updateDataBtn qui ne fait qu'un manualSync() des KPIs
    setTimeout(() => {
      // Mettre à jour l'indicateur de qualité
      this.updateDateQualityIndicator();
      
      // Mettre à jour le calendrier si visible
      if (this.miniCalendarVisible) {
        this.renderMiniCalendar();
      }
    }, 100);
  }
  
  /**
   * 📖 Ouvrir le modal d'historique
   * 🆕 v9.6.22: Activer FORCE_HISTORY_MODE pour permettre historique même pour aujourd'hui
   */
  async openHistoryModal() {
    // 🆕 v9.6.22: Flag global pour forcer le mode historique même pour aujourd'hui
    window.FORCE_HISTORY_MODE = true;
    console.log('🔒🔒🔒 [v9.6.22] FORCE_HISTORY_MODE=true - Historique forcé même pour aujourd\'hui');
    
    this.historyDaysModal.classList.remove('hidden');
    
    // 🆕 v2.7.4: Récupérer les références aux éléments du modal (ils existent maintenant)
    this.historyModalDatePicker = document.getElementById('historyModalDatePicker');
    this.historyModalPrevDay = document.getElementById('historyModalPrevDay');
    this.historyModalNextDay = document.getElementById('historyModalNextDay');

    // Éléments de navigation de date supprimés en v2.7.10
    
    // 🔧 v4.0.61.2: Utiliser debounced même pour ouverture modal (évite spam open/close)
    this.debouncedLoadHistoryDays();
    console.log('📖 [DateNavigationManager] Modal historique ouvert');
  }
  
  /**
   * 🆕 v2.7.4: Attacher les événements du modal (désactivé en v2.7.10)
   * Navigation de date supprimée du modal
   */
  attachModalEvents() {
    // Navigation de date supprimée en v2.7.10
    this.modalEventsAttached = true;
    console.log('✅ Événements modal (simplifié v2.7.10)');
  }
  
  /**
   * 🔒 Fermer le modal d'historique
   */
  closeHistoryModal() {
    this.historyDaysModal.classList.add('hidden');
    console.log('🔒 [DateNavigationManager] Modal historique fermé');
  }
  
  /**
   * 🔧 v4.0.61: Charger l'historique avec debouncing (évite boucle infinie)
   */
  debouncedLoadHistoryDays() {
    const now = Date.now();
    const timeSinceLastRefresh = now - this.lastHistoryRefresh;
    
    // 🛑 PROTECTION 1: Empêcher appels trop fréquents (< 2 secondes)
    if (timeSinceLastRefresh < this.REFRESH_DEBOUNCE_MS) {
      console.log(`⏸️ [DateNavigation] Refresh ignoré (dernière refresh il y a ${timeSinceLastRefresh}ms, minimum ${this.REFRESH_DEBOUNCE_MS}ms)`);
      return;
    }
    
    // 🛑 PROTECTION 2: Empêcher appels réentrants
    if (this.isLoadingHistory) {
      console.log('⏸️ [DateNavigation] Refresh ignoré (chargement déjà en cours)');
      return;
    }
    
    console.log('✅ [DateNavigation] Refresh autorisé → Chargement historique');
    this.loadHistoryDays();
  }
  
  /**
   * 🔧 v4.0.69: Calculer un hash simple des données pour détecter changements
   */
  calculateDataHash(days) {
    // Créer une signature unique basée sur les données critiques
    const signature = days.map(day => 
      `${day.date}:${day.total_produced}:${day.total_compliant}:${day.total_downtime_minutes}`
    ).join('|');
    
    // Simple hash (pas besoin de crypto pour détection)
    let hash = 0;
    for (let i = 0; i < signature.length; i++) {
      const char = signature.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash; // Convertir en 32bit integer
    }
    return hash;
  }
  
  /**
   * 📊 Charger la liste des jours avec données
   * @param {boolean} forceRefresh - Si true, ignore la comparaison de hash et force le refresh
   */
  async loadHistoryDays(forceRefresh = false) {
    try {
      // 🔒 Verrouiller pour empêcher appels réentrants
      this.isLoadingHistory = true;
      this.lastHistoryRefresh = Date.now();
      
      if (forceRefresh) {
        console.log('📊 [DateNavigationManager] ⚡ FORCE REFRESH - Bypass hash comparison');
      } else {
        console.log('📊 [DateNavigationManager] Chargement jours avec données...');
      }
      
      // 🔧 v4.0.69: Afficher le loader SEULEMENT si modal ouvert
      if (this.historyDaysList) {
        this.historyDaysList.innerHTML = `
          <div class="text-center py-12 text-gray-500">
            <i class="fas fa-spinner fa-spin text-4xl mb-4"></i>
            <p class="text-lg font-medium">Chargement de l'historique...</p>
          </div>
        `;
      }
      
      // 🔧 v9.6.18: CORRECTION CRITIQUE - Utiliser D2 (historique immuable) au lieu de D1
      // L'ancienne API /api/production/history/days retournait des données vides
      // La bonne API est /api/history/dates/available qui lit depuis D2
      const cacheBuster = Date.now();
      const response = await fetch(`/api/history/dates/available?_=${cacheBuster}`);
      
      if (!response.ok) {
        throw new Error(`Erreur API: ${response.status}`);
      }
      
      const data = await response.json();
      
      // 🔧 v9.6.18: Adapter le format D2 (dates) vers le format attendu (days)
      // Format D2 enrichi: { dates: [{ production_date, record_count, data_count, total_produced, total_compliant, conformity_rate, data_quality }] }
      const rawDates = data.dates || [];
      const newDays = rawDates.map(d => ({
        date: d.production_date,
        total_produced: d.total_produced || 0,
        total_compliant: d.total_compliant || 0,
        trs_percentage: d.conformity_rate || 0,
        hours_with_data: d.data_count || 0,
        total_hours: d.record_count || 0,
        data_quality: d.data_quality || 'minimal'
      }));
      
      console.log(`📊 [DateNavigation] D2 retourne ${rawDates.length} dates depuis l'historique immuable`);
      
      // 🔧 v4.0.69: Calculer hash des nouvelles données
      const newHash = this.calculateDataHash(newDays);
      
      // 🔧 v4.0.75: Si forceRefresh, ignorer la comparaison de hash
      if (!forceRefresh && this.currentDataHash !== null && this.currentDataHash === newHash) {
        console.log('⏸️ [DateNavigation] AUCUN CHANGEMENT détecté - Refresh ignoré');
        this.isLoadingHistory = false;
        
        // 🔧 v4.0.70: Si modal ouvert, restaurer le contenu précédent
        if (this.historyDaysList) {
          this.renderHistoryDays(); // Afficher les données en cache
        }
        
        return; // Pas de changement, ne pas refaire le fetch
      }
      
      // 🔧 v4.0.75: Log si force refresh bypass
      if (forceRefresh && this.currentDataHash === newHash) {
        console.log('⚡ [DateNavigation] FORCE REFRESH - Hash identique mais refresh forcé');
      }
      
      console.log(`✅ [DateNavigation] CHANGEMENTS détectés (hash: ${this.currentDataHash} → ${newHash})`);
      this.currentDataHash = newHash;
      this.daysWithData = newDays;
      
      // Mettre à jour le cache
      this.daysWithData.forEach(day => {
        this.daysDataCache[day.date] = day;
      });
      
      console.log(`✅ [DateNavigationManager] ${this.daysWithData.length} jours avec données trouvés`);
      
      // 🆕 Mettre à jour le compteur de la carte historique
      this.updateHistoryCardCounter();
      
      this.renderHistoryDays();
      
    } catch (error) {
      console.error('❌ [DateNavigationManager] Erreur chargement historique:', error);
      this.historyDaysList.innerHTML = `
        <div class="text-center py-12 text-red-500">
          <i class="fas fa-exclamation-triangle text-4xl mb-4"></i>
          <p class="text-lg font-medium">Erreur de chargement</p>
          <p class="text-sm mt-2">${error.message}</p>
        </div>
      `;
    } finally {
      // 🔓 Déverrouiller après chargement (succès ou échec)
      this.isLoadingHistory = false;
    }
  }
  
  /**
   * 🎨 Afficher la liste des jours
   */
  renderHistoryDays() {
    if (this.daysWithData.length === 0) {
      this.historyDaysList.innerHTML = `
        <div class="text-center py-12 text-gray-500">
          <i class="fas fa-calendar-times text-6xl mb-4 opacity-20"></i>
          <p class="text-lg font-medium">Aucune donnée de production</p>
          <p class="text-sm mt-2">Commencez à saisir des données pour les voir apparaître ici</p>
        </div>
      `;
      this.historyDaysCount.textContent = '0 jours trouvés';
      return;
    }
    
    // Grouper par mois
    const groupedByMonth = this.groupByMonth(this.daysWithData);
    
    let html = '';
    for (const [month, days] of Object.entries(groupedByMonth)) {
      html += `
        <div class="mb-6">
          <h4 class="text-lg font-semibold text-gray-700 mb-3 flex items-center gap-2">
            <i class="fas fa-calendar text-purple-500"></i>
            ${month}
          </h4>
          <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            ${days.map(day => this.renderDayCard(day)).join('')}
          </div>
        </div>
      `;
    }
    
    this.historyDaysList.innerHTML = html;
    this.historyDaysCount.textContent = `${this.daysWithData.length} jour${this.daysWithData.length > 1 ? 's' : ''} trouvé${this.daysWithData.length > 1 ? 's' : ''}`;
  }
  
  /**
   * 🃏 Générer une carte pour un jour avec TOUTES les données
   */
  renderDayCard(day) {
    const date = new Date(day.date);
    const dayName = this.getDayName(date);
    const isToday = this.formatDate(date) === this.formatDate(new Date());
    
    // Badge de qualité des données
    const qualityBadge = {
      'complete': '<span class="text-xs bg-green-500 text-white px-2 py-1 rounded-full">✓ Complet</span>',
      'partial': '<span class="text-xs bg-orange-500 text-white px-2 py-1 rounded-full">⚠ Partiel</span>',
      'minimal': '<span class="text-xs bg-gray-400 text-white px-2 py-1 rounded-full">○ Minimal</span>'
    };
    
    return `
      <button onclick="dateNavigation.selectDate('${day.date}')" 
              class="bg-white hover:bg-purple-50 border ${isToday ? 'border-purple-500 border-2' : 'border-gray-200'} rounded-lg p-4 text-left transition-all hover:shadow-md group">
        <div class="flex items-center justify-between mb-2">
          <span class="text-sm font-medium text-gray-500">${dayName}</span>
          <div class="flex items-center gap-2">
            ${isToday ? '<span class="text-xs bg-purple-500 text-white px-2 py-1 rounded-full">Aujourd\'hui</span>' : ''}
            ${qualityBadge[day.data_quality] || ''}
          </div>
        </div>
        <div class="text-lg font-bold text-gray-800 mb-3">${this.formatDateReadable(date)}</div>
        
        <!-- Statistiques de production -->
        <div class="grid grid-cols-2 gap-2 mb-2">
          <div class="bg-blue-50 rounded px-2 py-1">
            <div class="text-xs text-blue-600 font-medium">Production</div>
            <div class="text-sm font-bold text-blue-800">${day.total_produced || 0}</div>
          </div>
          <div class="bg-green-50 rounded px-2 py-1">
            <div class="text-xs text-green-600 font-medium">Conforme</div>
            <div class="text-sm font-bold text-green-800">${day.total_compliant || 0}</div>
          </div>
        </div>
        
        <!-- Indicateurs -->
        <div class="flex items-center gap-3 text-xs text-gray-600 mb-2">
          <span title="Lignes de production">
            <i class="fas fa-list text-blue-500"></i> ${day.lines_count || 0}
          </span>
          <span title="Équipes">
            <i class="fas fa-users text-green-500"></i> ${day.teams_count || 0}
          </span>
          ${day.justifications_count > 0 ? `
            <span title="Justifications d'arrêts">
              <i class="fas fa-exclamation-triangle text-orange-500"></i> ${day.justifications_count}
            </span>
          ` : ''}
        </div>
        
        <!-- KPIs -->
        ${day.conformity_rate > 0 ? `
          <div class="flex items-center gap-2 text-xs">
            <span class="font-medium text-gray-600">Conformité:</span>
            <span class="font-bold ${day.conformity_rate >= 95 ? 'text-green-600' : day.conformity_rate >= 90 ? 'text-orange-600' : 'text-red-600'}">
              ${day.conformity_rate}%
            </span>
            ${day.total_downtime_minutes > 0 ? `
              <span class="ml-2 font-medium text-gray-600">Arrêts:</span>
              <span class="font-bold text-orange-600">${Math.round(day.total_downtime_minutes)} min</span>
            ` : ''}
          </div>
        ` : ''}
        
        <!-- Outils disponibles -->
        <div class="mt-2 pt-2 border-t border-gray-100 flex items-center gap-2 text-xs text-gray-500">
          <i class="fas fa-tools"></i>
          ${day.lines_count > 0 ? '<i class="fas fa-chart-bar text-blue-500" title="Rapport AIC"></i>' : ''}
          ${day.justifications_count > 0 ? '<i class="fas fa-clipboard-list text-orange-500" title="Justifications"></i>' : ''}
          ${day.total_produced > 0 ? '<i class="fas fa-tachometer-alt text-green-500" title="KPIs (TRG/TRS)"></i>' : ''}
        </div>
      </button>
    `;
  }
  
  /**
   * 📅 Sélectionner un jour et fermer le modal
   * 🔒 v9.6.20: BASCULEMENT IMMÉDIAT - Affiche l'historique INSTANTANÉMENT
   */
  selectDate(dateString) {
    console.log('📅📅📅 [v9.6.40 selectDate] ========================================');
    console.log('📅📅📅 [v9.6.40 selectDate] Date cliquée:', dateString);
    
    // 🔥 v9.6.40: Utiliser getLocalDateString() pour éviter décalage UTC
    const today = window.getLocalDateString ? window.getLocalDateString() : new Date().toISOString().split('T')[0];
    const isDateInPast = dateString < today; // Strictement dans le passé
    const isToday = dateString === today;
    
    // 🔥 v9.6.40 FIX CRITIQUE: Si l'utilisateur sélectionne AUJOURD'HUI, désactiver FORCE_HISTORY_MODE
    // Car il veut voir les données actuelles de production (D1), pas l'historique (D2)
    if (isToday) {
      console.log('🔥🔥🔥 [v9.6.40] Date sélectionnée = AUJOURD\'HUI → Désactivation FORCE_HISTORY_MODE');
      window.FORCE_HISTORY_MODE = false;
    }
    
    const forceHistory = window.FORCE_HISTORY_MODE === true;
    const isHistoryDate = isDateInPast || forceHistory;
    
    console.log('📅📅📅 [v9.6.40 selectDate] today:', today);
    console.log('📅📅📅 [v9.6.40 selectDate] isDateInPast:', isDateInPast);
    console.log('📅📅📅 [v9.6.40 selectDate] isToday:', isToday);
    console.log('📅📅📅 [v9.6.40 selectDate] FORCE_HISTORY_MODE (après correction):', forceHistory);
    console.log('📅📅📅 [v9.6.40 selectDate] isHistoryDate (final):', isHistoryDate);
    
    // 🔒 v9.6.22: BASCULEMENT IMMÉDIAT pour historique (date passée OU forcé)
    if (isHistoryDate) {
      // 1️⃣ BLOQUER les sauvegardes IMMÉDIATEMENT
      window.IS_HISTORY_MODE = true;
      window.ProductionSync?.pause?.();
      console.log('🔒🔒🔒 [v9.6.22] IS_HISTORY_MODE=true - Sauvegardes BLOQUÉES');
      console.log('🔒🔒🔒 [v9.6.22] Raison:', isDateInPast ? 'Date passée' : 'FORCE_HISTORY_MODE actif');
      
      // 2️⃣ AFFICHER l'indicateur visuel IMMÉDIATEMENT
      if (window.dashboard?.showHistoryModeIndicator) {
        window.dashboard.currentDate = dateString;
        window.dashboard.showHistoryModeIndicator(true);
        console.log('🎯🎯🎯 [v9.6.22] Indicateur MODE HISTORIQUE AFFICHÉ IMMÉDIATEMENT');
      }
    } else {
      // Mode production (aujourd'hui sans FORCE_HISTORY)
      window.IS_HISTORY_MODE = false;
      window.FORCE_HISTORY_MODE = false; // Réinitialiser le flag
      window.ProductionSync?.resume?.();
      if (window.dashboard?.showHistoryModeIndicator) {
        window.dashboard.showHistoryModeIndicator(false);
      }
      console.log('✏️✏️✏️ [v9.6.22] Mode PRODUCTION - Sauvegardes ACTIVES');
    }
    
    // 3️⃣ Changer la date et recharger les données
    const date = new Date(dateString);
    this.setDate(date);
    this.closeHistoryModal();
    
    console.log('📅📅📅 [v9.6.20 selectDate] FIN - Basculement COMPLET');
    console.log('📅📅📅 [v9.6.20 selectDate] ========================================');
  }
  
  /**
   * 🔍 Filtrer les jours affichés
   */
  filterHistoryDays() {
    const searchTerm = this.searchHistoryDays.value.toLowerCase();
    const periodFilter = parseInt(this.filterHistoryPeriod.value);
    
    let filtered = [...this.daysWithData];
    
    // Filtrage par recherche
    if (searchTerm) {
      filtered = filtered.filter(day => {
        return day.date.toLowerCase().includes(searchTerm);
      });
    }
    
    // Filtrage par période
    if (periodFilter && periodFilter !== 'all') {
      const cutoffDate = new Date();
      cutoffDate.setDate(cutoffDate.getDate() - periodFilter);
      
      filtered = filtered.filter(day => {
        return new Date(day.date) >= cutoffDate;
      });
    }
    
    // Réafficher avec les filtres
    const originalData = this.daysWithData;
    this.daysWithData = filtered;
    this.renderHistoryDays();
    this.daysWithData = originalData;
    
    console.log(`🔍 [DateNavigationManager] ${filtered.length} jours après filtrage`);
  }
  
  /**
   * 📆 Grouper les jours par mois
   */
  groupByMonth(days) {
    const groups = {};
    
    days.forEach(day => {
      const date = new Date(day.date);
      const monthKey = this.getMonthYear(date);
      
      if (!groups[monthKey]) {
        groups[monthKey] = [];
      }
      groups[monthKey].push(day);
    });
    
    // Trier par date décroissante
    for (const month in groups) {
      groups[month].sort((a, b) => new Date(b.date) - new Date(a.date));
    }
    
    return groups;
  }
  
  /**
   * 🗓️ Utilitaires de formatage de dates
   */
  formatDate(date) {
    return date.toISOString().split('T')[0];
  }
  
  formatDateReadable(date) {
    return date.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });
  }
  
  getDayName(date) {
    return date.toLocaleDateString('fr-FR', { weekday: 'long' });
  }
  
  getMonthYear(date) {
    return date.toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' });
  }
  
  /**
   * 🆕 v2.7.4: Navigation vers le jour précédent
   */
  navigateToPreviousDay() {
    const currentDate = new Date(this.productionDateInput.value || new Date());
    currentDate.setDate(currentDate.getDate() - 1);
    this.navigateToDate(currentDate.toISOString().split('T')[0]);
  }
  
  /**
   * 🆕 v2.7.4: Navigation vers le jour suivant
   */
  navigateToNextDay() {
    const currentDate = new Date(this.productionDateInput.value || new Date());
    currentDate.setDate(currentDate.getDate() + 1);
    this.navigateToDate(currentDate.toISOString().split('T')[0]);
  }
  
  /**
   * 🆕 v2.7.4: Navigation vers aujourd'hui
   */
  navigateToToday() {
    const today = new Date().toISOString().split('T')[0];
    this.navigateToDate(today);
  }
  
  /**
   * 🆕 v2.7.4: Navigation vers une date spécifique
   */
  navigateToDate(dateString) {
    // Mettre à jour l'input principal
    if (this.productionDateInput) {
      this.productionDateInput.value = dateString;
      
      // Déclencher l'événement change pour recharger les données
      this.productionDateInput.dispatchEvent(new Event('change', { bubbles: true }));
    }
    
    // Date picker et badge supprimés en v2.7.10
    
    console.log(`📅 [DateNavigationManager] Navigation vers ${dateString}`);
  }
  
  /**
   * 🆕 v2.7.4: Mettre à jour le badge de qualité dans le modal (désactivé v2.7.10)
   */
  updateModalQualityBadge(dateString) {
    // Badge de qualité supprimé en v2.7.10
    return;
  }
}

// Initialiser au chargement de la page
let dateNavigation;
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', () => {
    dateNavigation = new DateNavigationManager();
    window.dateNavigation = dateNavigation;
  });
} else {
  dateNavigation = new DateNavigationManager();
  window.dateNavigation = dateNavigation;
}
