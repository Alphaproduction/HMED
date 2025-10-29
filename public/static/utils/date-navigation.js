/**
 * 📅 DATE NAVIGATION MANAGER v1.0.0
 * Système de navigation dans l'historique des jours de production
 * 
 * Fonctionnalités:
 * - Navigation jour par jour (précédent/suivant)
 * - Retour rapide à aujourd'hui
 * - Modal d'historique avec liste des jours ayant des données
 * - Recherche et filtrage par période
 * - Chargement automatique des données au changement de date
 */

class DateNavigationManager {
  constructor() {
    this.productionDateInput = document.getElementById('productionDate');
    this.prevDayBtn = document.getElementById('prevDayBtn');
    this.nextDayBtn = document.getElementById('nextDayBtn');
    this.todayBtn = document.getElementById('todayBtn');
    this.historyDaysBtn = document.getElementById('historyDaysBtn');
    this.historyDaysModal = document.getElementById('historyDaysModal');
    this.closeHistoryDaysModal = document.getElementById('closeHistoryDaysModal');
    this.historyDaysList = document.getElementById('historyDaysList');
    this.searchHistoryDays = document.getElementById('searchHistoryDays');
    this.filterHistoryPeriod = document.getElementById('filterHistoryPeriod');
    this.historyDaysCount = document.getElementById('historyDaysCount');
    this.refreshHistoryDays = document.getElementById('refreshHistoryDays');
    
    this.daysWithData = []; // Liste des jours ayant des données
    
    console.log('📅 [DateNavigationManager] Initialisation...');
    this.init();
  }
  
  init() {
    // Événements des boutons de navigation
    this.prevDayBtn?.addEventListener('click', () => this.navigateToPreviousDay());
    this.nextDayBtn?.addEventListener('click', () => this.navigateToNextDay());
    this.todayBtn?.addEventListener('click', () => this.navigateToToday());
    
    // Événements du modal d'historique
    this.historyDaysBtn?.addEventListener('click', () => this.openHistoryModal());
    this.closeHistoryDaysModal?.addEventListener('click', () => this.closeHistoryModal());
    this.refreshHistoryDays?.addEventListener('click', () => this.loadHistoryDays());
    
    // Fermeture modal au clic en dehors
    this.historyDaysModal?.addEventListener('click', (e) => {
      if (e.target === this.historyDaysModal) {
        this.closeHistoryModal();
      }
    });
    
    // Recherche et filtrage
    this.searchHistoryDays?.addEventListener('input', () => this.filterHistoryDays());
    this.filterHistoryPeriod?.addEventListener('change', () => this.filterHistoryDays());
    
    console.log('✅ [DateNavigationManager] Prêt');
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
   */
  setDate(date) {
    const formattedDate = this.formatDate(date);
    this.productionDateInput.value = formattedDate;
    
    // Déclencher l'événement change pour recharger les données
    const event = new Event('change', { bubbles: true });
    this.productionDateInput.dispatchEvent(event);
    
    // Déclencher aussi le clic sur "Mettre à jour les données"
    setTimeout(() => {
      const updateBtn = document.getElementById('updateDataBtn');
      if (updateBtn) {
        updateBtn.click();
      }
    }, 100);
  }
  
  /**
   * 📖 Ouvrir le modal d'historique
   */
  async openHistoryModal() {
    this.historyDaysModal.classList.remove('hidden');
    await this.loadHistoryDays();
    console.log('📖 [DateNavigationManager] Modal historique ouvert');
  }
  
  /**
   * 🔒 Fermer le modal d'historique
   */
  closeHistoryModal() {
    this.historyDaysModal.classList.add('hidden');
    console.log('🔒 [DateNavigationManager] Modal historique fermé');
  }
  
  /**
   * 📊 Charger la liste des jours avec données
   */
  async loadHistoryDays() {
    try {
      console.log('📊 [DateNavigationManager] Chargement jours avec données...');
      
      // Afficher le loader
      this.historyDaysList.innerHTML = `
        <div class="text-center py-12 text-gray-500">
          <i class="fas fa-spinner fa-spin text-4xl mb-4"></i>
          <p class="text-lg font-medium">Chargement de l'historique...</p>
        </div>
      `;
      
      // Appeler l'API pour récupérer les jours avec données
      const response = await fetch('/api/production/history/days');
      
      if (!response.ok) {
        throw new Error(`Erreur API: ${response.status}`);
      }
      
      const data = await response.json();
      this.daysWithData = data.days || [];
      
      console.log(`✅ [DateNavigationManager] ${this.daysWithData.length} jours avec données trouvés`);
      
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
   */
  selectDate(dateString) {
    const date = new Date(dateString);
    this.setDate(date);
    this.closeHistoryModal();
    console.log('📅 [DateNavigationManager] Date sélectionnée:', dateString);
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
