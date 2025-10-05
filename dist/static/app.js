// Application de Tableau de Production Cosmétique
class ProductionDashboard {
  constructor() {
    this.currentDate = new Date().toISOString().split('T')[0];
    this.currentTeam = 'all';
    this.chart = null;
    this.editingId = null;
    
    // Timeouts pour les actualisations différées
    this.chartUpdateTimeout = null;
    this.realtimeChartTimeout = null;
    this.globalStatusTimeout = null;
    
    // Variables du chat diagnostic
    this.currentChatId = null;
    this.currentChatHour = null;
    this.currentChatTeam = null;
    this.chatHistory = [];
    this.chatListenersSetup = false;
    
    // Variables de vue adaptative
    this.currentViewMode = 'compact';
    this.isFullscreen = false;
    this.viewTransitionTimeout = null;
    this.indicatorTimeout = null;
    this.indicatorVisible = false;
    
    // Variables indicateur temps style Street Fighter
    this.timeProgressInterval = null;
    this.currentHourCell = null;
    this.lastUpdateTime = null;
    
    // Variables performance heures positives/négatives
    this.hourlyPerformances = new Map();
    this.theoreticalHourlyTarget = 40 * 60; // 40 produits/min * 60 min = 2400 produits/heure
    
    this.init();
  }
  
  init() {
    this.setupEventListeners();
    this.setupViewControls();
    this.setupTimeProgressIndicator();
    this.loadInitialData();
    this.updateDateDisplay();
    
    // 🔗 Rendre les fonctions accessibles globalement pour les événements onclick
    window.selectQuickAnswer = this.selectQuickAnswer.bind(this);
  }
  
  setupEventListeners() {
    // Date et équipe
    const dateInput = document.getElementById('productionDate');
    const teamFilter = document.getElementById('teamFilter');
    const refreshBtn = document.getElementById('refreshBtn');
    const configBtn = document.getElementById('configBtn');
    
    if (dateInput) {
      dateInput.value = this.currentDate;
      dateInput.addEventListener('change', (e) => {
        this.currentDate = e.target.value;
        this.loadProductionData();
      });
    }
    
    if (teamFilter) {
      teamFilter.addEventListener('change', (e) => {
        this.currentTeam = e.target.value;
        this.loadProductionData();
      });
    }
    
    if (refreshBtn) {
      refreshBtn.addEventListener('click', () => {
        this.loadProductionData();
      });
    }
    
    if (configBtn) {
      configBtn.addEventListener('click', () => {
        this.showConfigModal();
      });
    }
    
    // Modal d'édition
    const editModal = document.getElementById('editModal');
    const editForm = document.getElementById('editForm');
    const cancelEdit = document.getElementById('cancelEdit');
    
    if (editForm) {
      editForm.addEventListener('submit', (e) => {
        e.preventDefault();
        this.saveEdit();
      });
    }
    
    if (cancelEdit) {
      cancelEdit.addEventListener('click', () => {
        this.hideEditModal();
      });
    }
    
    if (editModal) {
      editModal.addEventListener('click', (e) => {
        if (e.target === editModal) {
          this.hideEditModal();
        }
      });
    }
  }
  
  updateDateDisplay() {
    const dateInput = document.getElementById('productionDate');
    if (dateInput) {
      dateInput.value = this.currentDate;
    }
  }
  
  async loadInitialData() {
    try {
      // Créer les données par défaut si nécessaire
      await this.createDefaultHourlyData();
      
      // Charger les données de production
      await this.loadProductionData();
    } catch (error) {
      console.error('Erreur lors du chargement initial:', error);
      this.showError('Erreur lors du chargement des données');
    }
  }
  
  async createDefaultHourlyData() {
    // Créer des entrées vides pour toutes les heures de production si elles n'existent pas
    const hours = [];
    
    // Équipe 1: 05:00 - 12:00 (8 heures)
    for (let h = 5; h <= 12; h++) {
      hours.push({
        hour: String(h).padStart(2, '0') + ':00',
        team: 1
      });
    }
    
    // Équipe 2: 13:00 - 20:00 (8 heures)  
    for (let h = 13; h <= 20; h++) {
      hours.push({
        hour: String(h).padStart(2, '0') + ':00',
        team: 2
      });
    }
    
    // Créer les entrées vides pour la date courante
    for (const hourData of hours) {
      try {
        await fetch('/api/production/ensure', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            date: this.currentDate,
            hour: hourData.hour,
            team_number: hourData.team
          })
        });
      } catch (error) {
        console.log('Entrée déjà existante ou erreur:', error);
      }
    }
  }
  
  async loadProductionData() {
    try {
      const response = await fetch(`/api/production/${this.currentDate}?team=${this.currentTeam}`);
      const result = await response.json();
      
      if (result.success) {
        this.displayProductionData(result.data);
        this.updateKPIs(result.data);
        this.updateChart(result.data);
        this.loadTopDowntimes();
        
        // Actualiser l'état global après chargement des données
        setTimeout(() => {
          this.updateGlobalLineStatus();
          this.updateHourlyPerformances(); // Mettre à jour les performances après chargement
        }, 100);
      }
    } catch (error) {
      console.error('Erreur lors du chargement des données:', error);
      this.showError('Erreur lors du chargement des données de production');
    }
  }
  
  displayProductionData(data) {
    const tbody = document.getElementById('productionTableBody');
    if (!tbody) return;
    
    tbody.innerHTML = '';
    
    // Créer toutes les heures de production même si pas de données
    const allHours = this.generateAllHours();
    
    allHours.forEach(hourInfo => {
      const existing = data.find(d => d.hour === hourInfo.hour && d.team_number === hourInfo.team);
      const row = this.createTableRow(existing || {
        id: null,
        hour: hourInfo.hour,
        team_number: hourInfo.team,
        quantity_produced: 0,
        quantity_compliant: 0,
        quantity_rejected: 0,
        downtime_minutes: 0,
        operator_comment: ''
      });
      tbody.appendChild(row);
    });
  }
  
  generateAllHours() {
    const hours = [];
    
    if (this.currentTeam === 'all' || this.currentTeam === '1') {
      // Équipe 1: 05:00 - 12:00
      for (let h = 5; h <= 12; h++) {
        hours.push({
          hour: String(h).padStart(2, '0') + ':00',
          team: 1
        });
      }
    }
    
    if (this.currentTeam === 'all' || this.currentTeam === '2') {
      // Équipe 2: 13:00 - 20:00
      for (let h = 13; h <= 20; h++) {
        hours.push({
          hour: String(h).padStart(2, '0') + ':00',
          team: 2
        });
      }
    }
    
    return hours;
  }
  
  createTableRow(data) {
    const row = document.createElement('tr');
    row.className = 'border-b hover:bg-gray-50';
    row.dataset.id = data.id || '';
    row.dataset.hour = data.hour;
    row.dataset.team = data.team_number;
    
    const downtime = this.calculateDowntime(data.quantity_produced || 0);
    const isBreakTime = this.isBreakTime(data.hour);
    
    // Calcul de performance pour couleur de ligne
    const performance = this.calculatePerformance(data.quantity_produced || 0);
    const performanceClass = this.getPerformanceClass(performance, isBreakTime);
    const performanceBadge = this.getPerformanceBadge(performance, isBreakTime);
    const rejects = (data.quantity_produced || 0) - (data.quantity_compliant || 0);
    
    // Appliquer classe de performance à la ligne
    row.className = performanceClass;
    
    row.innerHTML = `
      <td class="modern-hour-cell">${data.hour}</td>
      <td>
        <span class="modern-team-badge ${data.team_number === 1 ? 'modern-team-1' : 'modern-team-2'}">
          Éq. ${data.team_number}
        </span>
      </td>
      <td>
        <input type="number" 
               value="${data.quantity_produced || 0}" 
               min="0" 
               class="production-input"
               data-field="quantity_produced"
               data-id="${data.id || ''}"
               placeholder="0">
        ${performanceBadge}
      </td>
      <td>
        <input type="number" 
               value="${data.quantity_compliant || 0}" 
               min="0" 
               class="compliant-input"
               data-field="quantity_compliant"
               data-id="${data.id || ''}"
               placeholder="0">
      </td>
      <td>
        <span class="modern-rejects">${rejects}</span>
      </td>
      <td>
        ${this.getSmartDowntimeDisplay(downtime, data.operator_comment, isBreakTime)}
      </td>
      <td>
        <input type="text" 
               value="${data.operator_comment || ''}" 
               class="comment-input"
               data-field="operator_comment"
               data-id="${data.id || ''}"
               placeholder="Commentaire...">
      </td>
      <td class="suggestions-cell">
        <div class="suggestion-container" data-hour="${data.hour}" data-team="${data.team_number}">
          ${this.getSuggestionContent(data, downtime)}
        </div>
      </td>
      <td class="line-status-cell">
        <div class="line-status-container" data-hour="${data.hour}" data-team="${data.team_number}">
          ${this.getLineStatusContent(data, downtime)}
        </div>
      </td>
      <td>
        <div class="flex items-center justify-center gap-2">
          <button onclick="dashboard.saveRowData('${data.id || ''}', '${data.hour}', ${data.team_number})" 
                  class="save-btn" title="Sauvegarder">
            <i class="fas fa-save"></i>
          </button>
          <button onclick="dashboard.openChat('${data.id || ''}', '${data.hour}', ${data.team_number})" 
                  class="chat-btn" title="Chat Diagnostic">
            <i class="fas fa-comments"></i>
          </button>
          <span class="save-status text-xs text-gray-500"></span>
        </div>
      </td>
    `;
    
    // Ajouter les écouteurs d'événements pour la saisie en temps réel
    this.addRowEventListeners(row);
    
    return row;
  }
  
  calculateDowntime(quantityProduced) {
    const theoreticalRate = 40; // produits par minute
    const expectedProduction = 60 * theoreticalRate; // production attendue par heure
    return Math.max(0, (expectedProduction - quantityProduced) / theoreticalRate);
  }
  
  // NOUVEAU: Calcul de performance automatique
  calculatePerformance(quantityProduced) {
    const theoreticalProduction = 60 * 40; // 2400 produits/heure théorique
    if (quantityProduced === 0 || theoreticalProduction === 0) return 0;
    return Math.round((quantityProduced / theoreticalProduction) * 100);
  }
  
  // NOUVEAU: Classe CSS selon performance
  getPerformanceClass(performance, isBreakTime) {
    if (isBreakTime) return 'break-time';
    if (performance >= 80) return 'performance-excellent';
    if (performance >= 50) return 'performance-good';
    if (performance > 0) return 'performance-poor';
    return 'performance-neutral';
  }
  
  // NOUVEAU: Badge de performance
  getPerformanceBadge(performance, isBreakTime) {
    if (isBreakTime) return '<span class="performance-indicator neutral">☕</span>';
    if (performance >= 80) return `<span class="performance-badge excellent">+${performance}%</span>`;
    if (performance >= 50) return `<span class="performance-badge good">${performance}%</span>`;
    if (performance > 0) return `<span class="performance-badge poor">${performance}%</span>`;
    return '<span class="performance-indicator neutral">-</span>';
  }
  
  // NOUVEAU: Mise à jour performance d'une ligne
  updateRowPerformance(row) {
    const prodInput = row.querySelector('.production-input');
    const confInput = row.querySelector('.compliant-input');
    
    if (!prodInput || !confInput) return;
    
    const quantityProduced = parseInt(prodInput.value) || 0;
    const quantityCompliant = parseInt(confInput.value) || 0;
    const rejects = quantityProduced - quantityCompliant;
    
    // Mise à jour rebuts
    const rejectsDisplay = row.querySelector('.modern-rejects');
    if (rejectsDisplay) {
      rejectsDisplay.textContent = rejects;
    }
    
    // Mise à jour performance
    const isBreakTime = this.isBreakTime(row.dataset.hour);
    const performance = this.calculatePerformance(quantityProduced);
    const performanceClass = this.getPerformanceClass(performance, isBreakTime);
    const performanceBadge = this.getPerformanceBadge(performance, isBreakTime);
    
    // Changer la classe de performance de la ligne
    row.className = performanceClass;
    
    // Mettre à jour le badge de performance
    const existingBadge = row.querySelector('.performance-badge, .performance-indicator');
    if (existingBadge) {
      existingBadge.outerHTML = performanceBadge;
    }
    
    // Mise à jour temps d'arrêt
    const downtime = this.calculateDowntime(quantityProduced);
    const downtimeDisplay = row.querySelector('.font-medium.text-orange-600');
    if (downtimeDisplay) {
      downtimeDisplay.innerHTML = `${Math.round(downtime)} min`;
    }
  }
  
  isBreakTime(hour) {
    const breakTimes = ['10:00', '17:30'];
    return breakTimes.includes(hour);
  }
  
  updateKPIs(data) {
    const totalProduced = data.reduce((sum, d) => sum + (d.quantity_produced || 0), 0);
    const totalCompliant = data.reduce((sum, d) => sum + (d.quantity_compliant || 0), 0);
    const totalDowntime = data.reduce((sum, d) => sum + this.calculateDowntime(d.quantity_produced || 0), 0);
    
    const conformityRate = totalProduced > 0 ? (totalCompliant / totalProduced * 100) : 0;
    const theoreticalTotal = data.length * 60 * 40; // 40 produits/min * 60 min/heure
    const efficiency = theoreticalTotal > 0 ? (totalProduced / theoreticalTotal * 100) : 0;
    
    const elements = {
      totalProduction: totalProduced.toLocaleString(),
      conformityRate: conformityRate.toFixed(1) + '%',
      totalDowntime: Math.round(totalDowntime) + ' min',
      efficiency: efficiency.toFixed(1) + '%'
    };
    
    Object.entries(elements).forEach(([id, value]) => {
      const element = document.getElementById(id);
      if (element) element.textContent = value;
    });
  }
  
  updateChart(data) {
    const ctx = document.getElementById('productionChart');
    if (!ctx) return;
    
    if (this.chart) {
      this.chart.destroy();
    }
    
    const labels = data.map(d => d.hour);
    const producedData = data.map(d => d.quantity_produced || 0);
    const compliantData = data.map(d => d.quantity_compliant || 0);
    const theoreticalData = data.map(() => 2400); // 40 produits/min * 60 min
    
    this.chart = new Chart(ctx, {
      type: 'line',
      data: {
        labels: labels,
        datasets: [
          {
            label: 'Production Réelle',
            data: producedData,
            borderColor: 'rgb(59, 130, 246)',
            backgroundColor: 'rgba(59, 130, 246, 0.1)',
            tension: 0.4
          },
          {
            label: 'Production Conforme',
            data: compliantData,
            borderColor: 'rgb(34, 197, 94)',
            backgroundColor: 'rgba(34, 197, 94, 0.1)',
            tension: 0.4
          },
          {
            label: 'Objectif Théorique',
            data: theoreticalData,
            borderColor: 'rgb(156, 163, 175)',
            backgroundColor: 'transparent',
            borderDash: [5, 5],
            tension: 0
          }
        ]
      },
      options: {
        responsive: true,
        scales: {
          y: {
            beginAtZero: true,
            title: {
              display: true,
              text: 'Quantité'
            }
          },
          x: {
            title: {
              display: true,
              text: 'Heure'
            }
          }
        },
        plugins: {
          legend: {
            position: 'top'
          },
          title: {
            display: false
          }
        }
      }
    });
  }
  
  // Nouvelle méthode pour actualiser le graphique en rechargeant les données
  async refreshChart() {
    try {
      // Indicateur visuel d'actualisation
      const chartContainer = document.getElementById('productionChart')?.parentElement;
      if (chartContainer) {
        chartContainer.style.opacity = '0.7';
      }
      
      const response = await fetch(`/api/production/${this.currentDate}?team=${this.currentTeam}`);
      const result = await response.json();
      
      if (result.success) {
        this.updateChart(result.data);
      }
      
      // Restaurer l'opacité
      if (chartContainer) {
        chartContainer.style.opacity = '1';
      }
    } catch (error) {
      console.error('Erreur lors de l\'actualisation du graphique:', error);
    }
  }
  
  // Méthode pour mettre à jour le graphique avec les données actuelles du tableau
  updateChartFromTable() {
    const rows = document.querySelectorAll('#productionTableBody tr');
    const data = [];
    
    rows.forEach(row => {
      const hour = row.dataset.hour;
      const team = parseInt(row.dataset.team);
      const producedInput = row.querySelector('[data-field="quantity_produced"]');
      const compliantInput = row.querySelector('[data-field="quantity_compliant"]');
      
      if (hour && (this.currentTeam === 'all' || this.currentTeam == team)) {
        data.push({
          hour: hour,
          team_number: team,
          quantity_produced: parseInt(producedInput?.value || 0),
          quantity_compliant: parseInt(compliantInput?.value || 0)
        });
      }
    });
    
    // Trier par heure
    data.sort((a, b) => a.hour.localeCompare(b.hour));
    
    this.updateChart(data);
  }
  
  async loadTopDowntimes() {
    try {
      const response = await fetch(`/api/top-downtimes/${this.currentDate}`);
      const result = await response.json();
      
      if (result.success) {
        this.displayTopDowntimes(result.data);
      }
    } catch (error) {
      console.error('Erreur lors du chargement des arrêts:', error);
    }
  }
  
  displayTopDowntimes(downtimes) {
    const container = document.getElementById('topDowntimes');
    if (!container) return;
    
    if (downtimes.length === 0) {
      container.innerHTML = '<p class="text-gray-500 text-sm">Aucun arrêt significatif détecté.</p>';
      return;
    }
    
    container.innerHTML = downtimes.map((item, index) => `
      <div class="flex items-center justify-between p-3 border rounded mb-2">
        <div class="flex-1">
          <div class="flex items-center gap-2">
            <span class="w-6 h-6 bg-red-100 text-red-600 rounded-full text-xs flex items-center justify-center font-bold">
              ${index + 1}
            </span>
            <span class="font-medium">${item.hour} - Équipe ${item.team_number}</span>
          </div>
          <p class="text-sm text-gray-600 mt-1">${item.operator_comment || 'Pas de commentaire'}</p>
        </div>
        <div class="text-right">
          <span class="text-red-600 font-bold">${Math.round(item.downtime_minutes)} min</span>
          <button onclick="dashboard.generateSuggestion(${item.downtime_minutes}, '${(item.operator_comment || '').replace(/'/g, "\\'")}', '${item.hour}')" 
                  class="ml-2 text-purple-500 hover:text-purple-700">
            <i class="fas fa-lightbulb"></i>
          </button>
        </div>
      </div>
    `).join('');
  }
  
  addRowEventListeners(row) {
    const inputs = row.querySelectorAll('input');
    
    inputs.forEach(input => {
      // Calcul automatique des rebuts et temps d'arrêt en temps réel
      input.addEventListener('input', (e) => {
        this.updateRowCalculations(row);
        this.updateKPIsFromTable();
        this.showSaveIndicator(row, 'modified');
        
        // NOUVEAU: Mise à jour performance visuelle en temps réel
        this.updateRowPerformance(row);
        
        // Mettre à jour les performances en temps réel
        this.onDataChanged();
        
        // Actualisation différée du graphique pour éviter trop de calculs
        clearTimeout(this.realtimeChartTimeout);
        this.realtimeChartTimeout = setTimeout(() => {
          this.updateChartFromTable();
        }, 1000);
      });
      
      // Sauvegarde automatique après 2 secondes d'inactivité
      let saveTimeout;
      input.addEventListener('input', (e) => {
        clearTimeout(saveTimeout);
        saveTimeout = setTimeout(() => {
          this.autoSaveRow(row);
        }, 2000);
      });
      
      // Validation en temps réel
      if (input.dataset.field === 'quantity_compliant') {
        input.addEventListener('blur', (e) => {
          this.validateCompliantQuantity(row);
        });
      }
    });
  }
  
  updateRowCalculations(row) {
    const producedInput = row.querySelector('[data-field="quantity_produced"]');
    const compliantInput = row.querySelector('[data-field="quantity_compliant"]');
    const rejectsDisplay = row.querySelector('.rejects-display');
    const downtimeDisplay = row.querySelector('.downtime-display');
    
    const produced = parseInt(producedInput.value) || 0;
    const compliant = parseInt(compliantInput.value) || 0;
    
    // Calcul des rebuts
    const rejects = Math.max(0, produced - compliant);
    rejectsDisplay.textContent = rejects;
    
    // Calcul du temps d'arrêt
    const downtime = this.calculateDowntime(produced);
    downtimeDisplay.textContent = `${Math.round(downtime)} min`;
    
    // Mise à jour de l'indicateur couleur pour les rebuts
    if (rejects > 0) {
      rejectsDisplay.className = 'text-red-600 font-bold';
    } else {
      rejectsDisplay.className = 'text-gray-600 font-medium';
    }
    
    // Mise à jour de l'indicateur couleur pour les temps d'arrêt
    if (downtime > 30) {
      downtimeDisplay.className = 'text-red-600 font-bold';
    } else if (downtime > 10) {
      downtimeDisplay.className = 'text-orange-600 font-medium';
    } else {
      downtimeDisplay.className = 'text-green-600 font-medium';
    }
    
    // MISE À JOUR ÉTAT DE LIGNE EN TEMPS RÉEL
    this.updateLineStatus(row, produced, compliant, downtime);
    
    // Actualiser l'état global après un délai pour éviter trop de calculs
    clearTimeout(this.globalStatusTimeout);
    this.globalStatusTimeout = setTimeout(() => {
      this.updateGlobalLineStatus();
    }, 300);
  }
  
  updateLineStatus(row, produced, compliant, downtime) {
    const lineStatusContainer = row.querySelector('.line-status-container');
    if (!lineStatusContainer) return;
    
    // Récupérer les données actuelles de la ligne
    const hour = row.dataset.hour;
    const team = row.dataset.team;
    const commentInput = row.querySelector('[data-field="operator_comment"]');
    const comment = commentInput ? commentInput.value : '';
    
    // Créer un objet data temporaire pour la fonction getLineStatusContent
    const currentData = {
      hour: hour,
      team_number: parseInt(team),
      quantity_produced: produced,
      quantity_compliant: compliant,
      operator_comment: comment
    };
    
    // Régénérer le contenu de l'état de ligne
    const newContent = this.getLineStatusContent(currentData, downtime);
    lineStatusContainer.innerHTML = newContent;
    
    // Animation de mise à jour
    const statusIcon = document.getElementById(`status-${hour}-${team}`);
    if (statusIcon) {
      statusIcon.classList.add('fa-spin');
      setTimeout(() => {
        statusIcon.classList.remove('fa-spin');
      }, 500);
    }
  }
  
  validateCompliantQuantity(row) {
    const producedInput = row.querySelector('[data-field="quantity_produced"]');
    const compliantInput = row.querySelector('[data-field="quantity_compliant"]');
    
    const produced = parseInt(producedInput.value) || 0;
    const compliant = parseInt(compliantInput.value) || 0;
    
    if (compliant > produced) {
      compliantInput.value = produced;
      compliantInput.style.borderColor = '#ef4444';
      this.showError('La quantité conforme ne peut pas être supérieure à la quantité produite.');
      
      // Retirer l'indicateur d'erreur après 3 secondes
      setTimeout(() => {
        compliantInput.style.borderColor = '';
      }, 3000);
      
      // Recalculer avec la valeur corrigée
      this.updateRowCalculations(row);
    }
  }
  
  showSaveIndicator(row, status) {
    const indicator = row.querySelector('.save-status');
    
    switch(status) {
      case 'modified':
        indicator.textContent = '•';
        indicator.className = 'save-status text-xs text-orange-500';
        break;
      case 'saving':
        indicator.innerHTML = '<i class="fas fa-spinner fa-spin"></i>';
        indicator.className = 'save-status text-xs text-blue-500';
        break;
      case 'saved':
        indicator.innerHTML = '<i class="fas fa-check"></i>';
        indicator.className = 'save-status text-xs text-green-500';
        setTimeout(() => {
          indicator.textContent = '';
        }, 2000);
        break;
      case 'error':
        indicator.innerHTML = '<i class="fas fa-exclamation-triangle"></i>';
        indicator.className = 'save-status text-xs text-red-500';
        break;
    }
  }
  
  async autoSaveRow(row) {
    const id = row.dataset.id;
    const hour = row.dataset.hour;
    const team = row.dataset.team;
    
    if (!id) {
      // Créer une nouvelle entrée si elle n'existe pas
      await this.createNewEntry(row, hour, team);
      return;
    }
    
    await this.saveRowData(id, hour, team, true); // true = auto-save
  }
  
  async createNewEntry(row, hour, team) {
    try {
      this.showSaveIndicator(row, 'saving');
      
      // Créer l'entrée dans la base de données
      await fetch('/api/production/ensure', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          date: this.currentDate,
          hour: hour,
          team_number: parseInt(team)
        })
      });
      
      // Recharger les données pour récupérer l'ID
      await this.loadProductionData();
      
    } catch (error) {
      console.error('Erreur création entrée:', error);
      this.showSaveIndicator(row, 'error');
    }
  }
  
  async saveRowData(id, hour, team, isAutoSave = false) {
    const row = document.querySelector(`tr[data-id="${id}"]`) || 
                document.querySelector(`tr[data-hour="${hour}"][data-team="${team}"]`);
    
    if (!row) return;
    
    const producedInput = row.querySelector('[data-field="quantity_produced"]');
    const compliantInput = row.querySelector('[data-field="quantity_compliant"]');
    const commentInput = row.querySelector('[data-field="operator_comment"]');
    
    const produced = parseInt(producedInput.value) || 0;
    const compliant = parseInt(compliantInput.value) || 0;
    const comment = commentInput.value || '';
    
    // Validation
    if (compliant > produced) {
      this.validateCompliantQuantity(row);
      return;
    }
    
    try {
      this.showSaveIndicator(row, 'saving');
      
      const response = await fetch(`/api/production/${id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          quantity_produced: produced,
          quantity_compliant: compliant,
          operator_comment: comment
        })
      });
      
      if (response.ok) {
        this.showSaveIndicator(row, 'saved');
        
        // ACTUALISATION AUTOMATIQUE : Toujours mettre à jour après sauvegarde
        this.updateKPIsFromTable();
        this.loadTopDowntimes();
        
        // Mettre à jour les performances horaires après sauvegarde
        this.onDataChanged();
        
        // Actualiser le graphique après un délai pour éviter trop de requêtes
        clearTimeout(this.chartUpdateTimeout);
        this.chartUpdateTimeout = setTimeout(() => {
          this.refreshChart();
        }, 500);
        
      } else {
        throw new Error('Erreur lors de la sauvegarde');
      }
    } catch (error) {
      console.error('Erreur sauvegarde:', error);
      this.showSaveIndicator(row, 'error');
      
      if (!isAutoSave) {
        this.showError('Erreur lors de la sauvegarde des données');
      }
    }
  }
  
  updateKPIsFromTable() {
    const rows = document.querySelectorAll('#productionTableBody tr');
    let totalProduced = 0;
    let totalCompliant = 0;
    let totalDowntime = 0;
    
    rows.forEach(row => {
      const producedInput = row.querySelector('[data-field="quantity_produced"]');
      const compliantInput = row.querySelector('[data-field="quantity_compliant"]');
      
      if (producedInput && compliantInput) {
        const produced = parseInt(producedInput.value) || 0;
        const compliant = parseInt(compliantInput.value) || 0;
        
        totalProduced += produced;
        totalCompliant += compliant;
        totalDowntime += this.calculateDowntime(produced);
      }
    });
    
    const conformityRate = totalProduced > 0 ? (totalCompliant / totalProduced * 100) : 0;
    const theoreticalTotal = rows.length * 60 * 40; // 40 produits/min * 60 min/heure
    const efficiency = theoreticalTotal > 0 ? (totalProduced / theoreticalTotal * 100) : 0;
    
    // Mise à jour des éléments
    const elements = {
      totalProduction: totalProduced.toLocaleString(),
      conformityRate: conformityRate.toFixed(1) + '%',
      totalDowntime: Math.round(totalDowntime) + ' min',
      efficiency: efficiency.toFixed(1) + '%'
    };
    
    Object.entries(elements).forEach(([id, value]) => {
      const element = document.getElementById(id);
      if (element) element.textContent = value;
    });
  }
  

  
  getSuggestionContent(data, downtime) {
    const urgencyLevel = this.getUrgencyLevel(downtime, data.operator_comment);
    
    return `
      <div class="ai-suggestion-card ${urgencyLevel.class}">
        <div class="ai-header">
          <div class="ai-status">
            ${urgencyLevel.icon}
            <span class="ai-label">${urgencyLevel.label}</span>
          </div>
          <button onclick="dashboard.generateRowSuggestion('${data.hour}', ${data.team_number}, ${downtime}, '${(data.operator_comment || '').replace(/'/g, "\\'")}', '${data.id || ''}')" 
                  class="ai-analyze-btn ${urgencyLevel.btnClass}"
                  title="${urgencyLevel.actionText}">
            <i class="fas fa-brain"></i>
            <span class="btn-text">${urgencyLevel.actionBtn}</span>
          </button>
        </div>
        <div class="ai-content">
          <div class="suggestion-display">
            ${urgencyLevel.message}
          </div>
        </div>
      </div>
    `;
  }
  
  // 🕒 NOUVELLE FONCTION: Affichage intelligent du temps d'arrêt
  getSmartDowntimeDisplay(downtime, comment, isBreakTime) {
    const roundedDowntime = Math.round(downtime);
    const commentLower = (comment || '').toLowerCase();
    
    if (isBreakTime) {
      return `
        <div class="downtime-display break-time">
          <i class="fas fa-coffee text-yellow-500"></i>
          <span class="text-yellow-600 font-medium">Pause</span>
        </div>
      `;
    }
    
    if (roundedDowntime < 5) {
      return `
        <div class="downtime-display optimal">
          <i class="fas fa-check-circle text-green-500"></i>
          <span class="text-green-600 font-medium">OK</span>
        </div>
      `;
    }
    
    if (roundedDowntime > 30) {
      return `
        <div class="downtime-display critical">
          <i class="fas fa-exclamation-triangle text-red-500"></i>
          <span class="text-red-600 font-bold">${roundedDowntime}m</span>
          <div class="urgency-indicator critical"></div>
        </div>
      `;
    }
    
    if (roundedDowntime > 15) {
      return `
        <div class="downtime-display warning">
          <i class="fas fa-clock text-orange-500"></i>
          <span class="text-orange-600 font-semibold">${roundedDowntime}m</span>
          <div class="urgency-indicator warning"></div>
        </div>
      `;
    }
    
    return `
      <div class="downtime-display standard">
        <i class="fas fa-clock text-blue-500"></i>
        <span class="text-blue-600 font-medium">${roundedDowntime}m</span>
      </div>
    `;
  }
  
  // 🎯 NOUVELLE FONCTION: Classification intelligente de l'urgence
  getUrgencyLevel(downtime, comment) {
    const commentLower = (comment || '').toLowerCase();
    
    // 🚨 CRITIQUE: Action immédiate requise
    if (downtime > 30 || commentLower.includes('panne') || commentLower.includes('critique') || commentLower.includes('arrêt')) {
      return {
        class: 'ai-critical',
        icon: '<i class="fas fa-exclamation-triangle text-red-500"></i>',
        label: 'CRITIQUE',
        btnClass: 'btn-critical',
        actionBtn: 'ANALYSER',
        actionText: 'Diagnostic urgent requis',
        message: '<span class="text-red-600 font-semibold">🚨 Intervention immédiate nécessaire</span>'
      };
    }
    
    // ⚠️ ATTENTION: Surveillance renforcée
    if (downtime > 15 || commentLower.includes('problème') || commentLower.includes('lent') || commentLower.includes('défaut')) {
      return {
        class: 'ai-warning',
        icon: '<i class="fas fa-exclamation-circle text-orange-500"></i>',
        label: 'ATTENTION',
        btnClass: 'btn-warning',
        actionBtn: 'DIAGNOSTIQUER',
        actionText: 'Analyse recommandée',
        message: '<span class="text-orange-600">⚠️ Surveillance requise</span>'
      };
    }
    
    // ✅ OPTIMAL: Fonctionnement normal
    if (downtime < 5) {
      return {
        class: 'ai-optimal',
        icon: '<i class="fas fa-check-circle text-green-500"></i>',
        label: 'OPTIMAL',
        btnClass: 'btn-optimal',
        actionBtn: 'OPTIMISER',
        actionText: 'Suggestions d\'amélioration',
        message: '<span class="text-green-600">✅ Performance excellente</span>'
      };
    }
    
    // ℹ️ STANDARD: Fonctionnement acceptable  
    return {
      class: 'ai-standard',
      icon: '<i class="fas fa-info-circle text-blue-500"></i>',
      label: 'STANDARD',
      btnClass: 'btn-standard', 
      actionBtn: 'ANALYSER',
      actionText: 'Analyse de performance',
      message: '<span class="text-blue-600">ℹ️ Fonctionnement normal</span>'
    };
  }
  
  getLineStatusContent(data, downtime) {
    // Évaluation intelligente de l'état de la ligne
    const produced = data.quantity_produced || 0;
    const compliant = data.quantity_compliant || 0;
    const comment = (data.operator_comment || '').toLowerCase();
    const theoretical = 2400; // 40 produits/min * 60 min
    const efficiency = theoretical > 0 ? (produced / theoretical) * 100 : 0;
    const qualityRate = produced > 0 ? (compliant / produced) * 100 : 100;
    const rejects = produced - compliant;
    
    // Analyse des mots-clés critiques dans les commentaires
    const criticalKeywords = ['panne', 'casse', 'arrêt', 'problème', 'défaut', 'maintenance', 'urgent'];
    const warningKeywords = ['lent', 'bruit', 'vibration', 'chaud', 'froid', 'étrange'];
    const hasCritical = criticalKeywords.some(keyword => comment.includes(keyword));
    const hasWarning = warningKeywords.some(keyword => comment.includes(keyword));
    
    // Calcul du score global de santé (0-100)
    let healthScore = 100;
    let status = 'optimal';
    let statusIcon = 'fa-check-circle';
    let statusColor = 'text-green-600';
    let bgColor = 'bg-green-50';
    let borderColor = 'border-green-200';
    let actions = [];
    
    // Pénalités sur le score de santé avec messages courts
    if (downtime > 45) {
      healthScore -= 40;
      actions.push('🚨 Arrêt critique > 45min');
    } else if (downtime > 20) {
      healthScore -= 20;
      actions.push('⚠️ Arrêt significatif');
    } else if (downtime > 5) {
      healthScore -= 10;
    }
    
    if (efficiency < 50) {
      healthScore -= 30;
      actions.push('📉 Rendement faible');
    } else if (efficiency < 70) {
      healthScore -= 15;
      actions.push('📊 À améliorer');
    }
    
    if (qualityRate < 80) {
      healthScore -= 25;
      actions.push('🔴 Qualité dégradée');
    } else if (qualityRate < 95) {
      healthScore -= 10;
      actions.push('🟡 Surveiller qualité');
    }
    
    if (rejects > 100) {
      healthScore -= 20;
      actions.push('🗑️ Rebuts élevés');
    }
    
    if (hasCritical) {
      healthScore -= 35;
      actions.push('🆘 Action urgente');
    } else if (hasWarning) {
      healthScore -= 15;
      actions.push('⚠️ Attention requise');
    }
    
    // Détermination du statut final
    if (healthScore >= 85) {
      status = 'OPTIMAL';
      statusIcon = 'fa-check-circle';
      statusColor = 'text-green-600';
      bgColor = 'bg-green-50';
      borderColor = 'border-green-200';
    } else if (healthScore >= 65) {
      status = 'BON';
      statusIcon = 'fa-thumbs-up';
      statusColor = 'text-blue-600';
      bgColor = 'bg-blue-50';
      borderColor = 'border-blue-200';
    } else if (healthScore >= 45) {
      status = 'ATTENTION';
      statusIcon = 'fa-exclamation-triangle';
      statusColor = 'text-yellow-600';
      bgColor = 'bg-yellow-50';
      borderColor = 'border-yellow-200';
    } else if (healthScore >= 25) {
      status = 'DÉGRADÉ';
      statusIcon = 'fa-exclamation-circle';
      statusColor = 'text-orange-600';
      bgColor = 'bg-orange-50';
      borderColor = 'border-orange-200';
    } else {
      status = 'CRITIQUE';
      statusIcon = 'fa-times-circle';
      statusColor = 'text-red-600';
      bgColor = 'bg-red-50';
      borderColor = 'border-red-200';
    }
    
    // Génération du contenu visuel - VERSION MOBILE OPTIMISÉE
    return `
      <div class="line-status-box ${bgColor} ${borderColor} border rounded-lg p-2 w-full max-w-[140px]">
        <!-- En-tête État + Score -->
        <div class="flex items-center justify-between mb-2">
          <div class="flex items-center gap-1">
            <i class="fas ${statusIcon} ${statusColor} text-sm"></i>
            <span class="text-xs font-bold ${statusColor} leading-tight">${status}</span>
          </div>
          <div class="text-xs font-bold ${statusColor} bg-white/70 px-1 rounded">${Math.round(healthScore)}%</div>
        </div>
        
        <!-- Indicateurs Compacts -->
        <div class="space-y-1">
          <div class="text-xs leading-tight">
            <div class="flex justify-between items-center">
              <span class="text-gray-600 font-medium">Efficacité</span>
              <span class="${efficiency >= 70 ? 'text-green-600' : efficiency >= 50 ? 'text-yellow-600' : 'text-red-600'} font-bold">
                ${Math.round(efficiency)}%
              </span>
            </div>
            <div class="flex justify-between items-center">
              <span class="text-gray-600 font-medium">Qualité</span>
              <span class="${qualityRate >= 95 ? 'text-green-600' : qualityRate >= 80 ? 'text-yellow-600' : 'text-red-600'} font-bold">
                ${Math.round(qualityRate)}%
              </span>
            </div>
          </div>
          
          <!-- Action Principale (1 seule pour éviter surcharge) -->
          ${actions.length > 0 ? `
            <div class="mt-2">
              <div class="text-xs ${statusColor} bg-white/70 rounded px-2 py-1 text-center font-medium leading-tight">
                ${actions[0]}
              </div>
            </div>
          ` : `
            <div class="mt-2">
              <div class="text-xs text-green-600 bg-white/70 rounded px-2 py-1 text-center font-medium leading-tight">
                ✅ Fonctionnel
              </div>
            </div>
          `}
        </div>
        
        <!-- Indicateur Temps Réel Discret -->
        <div class="mt-2 flex items-center justify-center">
          <div class="text-xs text-gray-400 flex items-center gap-1">
            <span class="hidden sm:inline">Temps réel</span>
            <i class="fas fa-sync-alt text-xs" id="status-${data.hour}-${data.team_number}"></i>
          </div>
        </div>
      </div>
    `;
  }
  
  async generateRowSuggestion(hour, team, downtime, comment, rowId) {
    const container = document.querySelector(`[data-hour="${hour}"][data-team="${team}"] .suggestion-content`);
    if (!container) return;
    
    // Afficher le loading
    container.innerHTML = `
      <div class="flex items-center text-blue-600">
        <i class="fas fa-spinner fa-spin mr-1"></i>
        <span class="text-xs">Analyse en cours...</span>
      </div>
    `;
    
    try {
      const response = await fetch('/api/ai-suggestions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          downtime_minutes: downtime,
          comment: comment,
          hour: hour,
          context: `Production cosmétique - Équipe ${team}`
        })
      });
      
      const result = await response.json();
      
      if (result.success) {
        container.innerHTML = this.formatCompactSuggestion(result.suggestion, result.source);
      } else {
        throw new Error(result.error);
      }
    } catch (error) {
      console.error('Erreur génération IA:', error);
      container.innerHTML = `
        <div class="text-red-600 text-xs">
          <i class="fas fa-exclamation-triangle mr-1"></i>
          Erreur d'analyse
        </div>
      `;
    }
  }
  
  formatCompactSuggestion(suggestion, source) {
    // Nettoyer d'abord la suggestion de tout code résiduel
    let cleanSuggestion = suggestion;
    
    // Supprimer tout code JavaScript/HTML résiduel
    cleanSuggestion = cleanSuggestion.replace(/class=\"[^\"]*\"/g, '');
    cleanSuggestion = cleanSuggestion.replace(/style=\"[^\"]*\"/g, '');
    cleanSuggestion = cleanSuggestion.replace(/<[^>]*>/g, '');
    cleanSuggestion = cleanSuggestion.replace(/\\[n\"']/g, ' ');
    cleanSuggestion = cleanSuggestion.replace(/fallback/g, '');
    cleanSuggestion = cleanSuggestion.replace(/px-\d+/g, '');
    cleanSuggestion = cleanSuggestion.replace(/text-\w+/g, '');
    cleanSuggestion = cleanSuggestion.replace(/border\w*/g, '');
    cleanSuggestion = cleanSuggestion.replace(/hover:/g, '');
    
    // Parser la suggestion pour extraire les parties importantes
    const lines = cleanSuggestion.split('\n').filter(line => {
      const trimmed = line.trim();
      // Exclure les lignes qui contiennent du code résiduel
      return trimmed && 
             !trimmed.includes('class=') && 
             !trimmed.includes('px-') && 
             !trimmed.includes('text-') &&
             !trimmed.includes('border') &&
             !trimmed.includes('hover:') &&
             !trimmed.includes('fallback') &&
             trimmed.length > 5;
    });
    
    let cause = '';
    let action = '';
    
    // Parser plus robuste pour éviter les erreurs d'affichage
    lines.forEach(line => {
      const trimmedLine = line.trim();
      
      if (trimmedLine.match(/CAUSE\s*PROBABLE/i)) {
        let extracted = trimmedLine.replace(/.*CAUSE\s*PROBABLE\s*:?\s*/i, '');
        // Nettoyer complètement le texte
        extracted = extracted.replace(/['\"`]/g, '').replace(/\s+/g, ' ').trim();
        cause = extracted.length > 60 ? extracted.substring(0, 60) + '...' : extracted;
      } else if (trimmedLine.match(/ACTION\s*RAPIDE/i)) {
        let extracted = trimmedLine.replace(/.*ACTION\s*RAPIDE[^:]*:?\s*/i, '');
        // Nettoyer complètement le texte
        extracted = extracted.replace(/['\"`]/g, '').replace(/\s+/g, ' ').trim();
        action = extracted.length > 60 ? extracted.substring(0, 60) + '...' : extracted;
      }
    });
    
    // Valeurs par défaut si parsing échoue
    if (!cause || cause.length < 5) {
      cause = 'Arrêt de production non spécifié';
    }
    if (!action || action.length < 5) {
      action = 'OPÉRATEUR : URGENT: Consulter le superviseur pour diagnostic...';
    }
    
    const sourceIcon = source === 'ai' ? 'fas fa-robot' : 'fas fa-brain';
    const sourceBadge = source === 'ai' ? 'IA' : 'Expert';
    const sourceColor = source === 'ai' ? 'bg-blue-100 text-blue-700' : 'bg-purple-100 text-purple-700';
    
    // Créer une version sûre pour le modal (sans échappement dans l'onclick)
    const modalId = 'modal_' + Date.now() + '_' + Math.random().toString(36).substring(7);
    
    // Stocker la suggestion dans une variable globale temporaire
    window.tempSuggestions = window.tempSuggestions || {};
    window.tempSuggestions[modalId] = { suggestion: cleanSuggestion, source };
    
    return `
      <div class="space-y-2">
        <div class="flex items-center justify-between mb-2">
          <span class="text-xs px-2 py-1 rounded ${sourceColor}">
            <i class="${sourceIcon} mr-1"></i>
            ${sourceBadge}
          </span>
          <button onclick="dashboard.showFullSuggestionById('${modalId}')" 
                  class="text-xs text-blue-600 hover:text-blue-800 px-2 py-1 border rounded">
            <i class="fas fa-expand-alt mr-1"></i>
            Détails
          </button>
        </div>
        
        <div class="bg-orange-50 border-l-3 border-orange-300 p-2 rounded text-xs">
          <div class="font-medium text-orange-800 mb-1">
            <i class="fas fa-search mr-1"></i>
            Cause:
          </div>
          <div class="text-orange-700">${this.escapeHtml(cause)}</div>
        </div>
        
        <div class="bg-green-50 border-l-3 border-green-300 p-2 rounded text-xs">
          <div class="font-medium text-green-800 mb-1">
            <i class="fas fa-bolt mr-1"></i>
            Action:
          </div>
          <div class="text-green-700">${this.escapeHtml(action)}</div>
        </div>
      </div>
    `;
  }
  
  showFullSuggestion(suggestion, source) {
    // Nettoyer la suggestion pour l'affichage
    const cleanSuggestion = suggestion.replace(/\\n/g, '\n').replace(/\\'/g, "'").replace(/\\"/g, '"');
    
    // Créer un modal pour afficher la suggestion complète
    const modal = document.createElement('div');
    modal.className = 'fixed inset-0 bg-black bg-opacity-50 z-50 flex items-center justify-center p-4';
    
    const sourceIcon = source === 'ai' ? 'fas fa-robot' : 'fas fa-brain';
    const sourceText = source === 'ai' ? 'Analyse IA Complète' : 'Analyse Expert Complète';
    const sourceColor = source === 'ai' ? 'text-blue-600' : 'text-purple-600';
    
    modal.innerHTML = `
      <div class="bg-white rounded-lg max-w-2xl w-full max-h-[80vh] overflow-y-auto">
        <div class="p-6">
          <div class="flex items-center justify-between mb-4">
            <h3 class="text-lg font-semibold text-gray-800">
              <i class="${sourceIcon} ${sourceColor} mr-2"></i>
              ${sourceText}
            </h3>
            <button class="modal-close text-gray-400 hover:text-gray-600 p-1">
              <i class="fas fa-times"></i>
            </button>
          </div>
          <div class="bg-gradient-to-br from-blue-50 to-purple-50 p-4 rounded-lg border">
            <div class="whitespace-pre-wrap text-sm text-gray-700 leading-relaxed">${this.formatFullSuggestion(cleanSuggestion)}</div>
          </div>
          <div class="mt-6 flex justify-end gap-3">
            <button class="modal-close px-4 py-2 bg-gray-500 text-white rounded hover:bg-gray-600 transition-colors">
              Fermer
            </button>
            <button onclick="dashboard.copySuggestion('${cleanSuggestion.replace(/'/g, "\\'")}'); dashboard.closeModal();" 
                    class="px-4 py-2 bg-blue-500 text-white rounded hover:bg-blue-600 transition-colors">
              <i class="fas fa-copy mr-1"></i>
              Copier
            </button>
          </div>
        </div>
      </div>
    `;
    
    document.body.appendChild(modal);
    
    // Ajouter les event listeners pour fermer le modal
    const closeButtons = modal.querySelectorAll('.modal-close');
    closeButtons.forEach(btn => {
      btn.addEventListener('click', () => modal.remove());
    });
    
    // Fermer au clic sur le fond
    modal.addEventListener('click', (e) => {
      if (e.target === modal) {
        modal.remove();
      }
    });
    
    // Fermer avec la touche Escape
    const handleEscape = (e) => {
      if (e.key === 'Escape') {
        modal.remove();
        document.removeEventListener('keydown', handleEscape);
      }
    };
    document.addEventListener('keydown', handleEscape);
  }
  
  formatFullSuggestion(suggestion) {
    // Parser et formater la suggestion pour un affichage propre
    const lines = suggestion.split('\n').filter(line => line.trim());
    let formattedHTML = '';
    
    lines.forEach(line => {
      const trimmedLine = line.trim();
      
      if (trimmedLine.includes('ARRÊT :')) {
        formattedHTML += `<div class="text-lg font-bold text-red-600 mb-3">${trimmedLine}</div>`;
      } else if (trimmedLine.includes('Commentaire opérateur :')) {
        formattedHTML += `<div class="text-sm text-gray-600 italic mb-4">${trimmedLine}</div>`;
      } else if (trimmedLine.includes('CAUSE PROBABLE')) {
        const cause = trimmedLine.replace(/.*CAUSE PROBABLE\s*:?\s*/i, '');
        formattedHTML += `
          <div class="bg-orange-100 border-l-4 border-orange-400 p-3 rounded mb-3">
            <div class="flex items-start">
              <i class="fas fa-search text-orange-600 mt-1 mr-2"></i>
              <div>
                <p class="font-semibold text-orange-800">Cause Probable :</p>
                <p class="text-orange-700">${cause}</p>
              </div>
            </div>
          </div>
        `;
      } else if (trimmedLine.includes('SOLUTION CORRECTIVE')) {
        const solution = trimmedLine.replace(/.*SOLUTION CORRECTIVE\s*:?\s*/i, '');
        formattedHTML += `
          <div class="bg-blue-100 border-l-4 border-blue-400 p-3 rounded mb-3">
            <div class="flex items-start">
              <i class="fas fa-tools text-blue-600 mt-1 mr-2"></i>
              <div>
                <p class="font-semibold text-blue-800">Solution Corrective :</p>
                <p class="text-blue-700">${solution}</p>
              </div>
            </div>
          </div>
        `;
      } else if (trimmedLine.includes('ACTION RAPIDE')) {
        const action = trimmedLine.replace(/.*ACTION RAPIDE.*?:?\s*/i, '');
        formattedHTML += `
          <div class="bg-green-100 border-l-4 border-green-400 p-3 rounded mb-3">
            <div class="flex items-start">
              <i class="fas fa-bolt text-green-600 mt-1 mr-2"></i>
              <div>
                <p class="font-semibold text-green-800">Action Rapide Opérateur :</p>
                <p class="text-green-700 font-medium">${action}</p>
              </div>
            </div>
          </div>
        `;
      }
    });
    
    return formattedHTML || `<div class="text-gray-700">${suggestion}</div>`;
  }
  
  copySuggestion(suggestion) {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(suggestion).then(() => {
        this.showNotification('Suggestion copiée dans le presse-papier', 'success');
      });
    }
  }
  
  closeModal() {
    const modal = document.querySelector('.fixed.inset-0.bg-black');
    if (modal) modal.remove();
  }
  
  showNotification(message, type = 'info') {
    const notification = document.createElement('div');
    notification.className = `fixed top-4 right-4 px-4 py-2 rounded shadow-lg z-50 ${
      type === 'success' ? 'bg-green-500 text-white' : 'bg-blue-500 text-white'
    }`;
    notification.textContent = message;
    
    document.body.appendChild(notification);
    
    setTimeout(() => {
      notification.remove();
    }, 3000);
  }
  
  saveAction(hour, downtimeMinutes) {
    // Fonctionnalité future : sauvegarder que l'action a été réalisée
    alert(`Action sauvegardée pour l'arrêt de ${hour} (${Math.round(downtimeMinutes)} minutes)`);
  }
  
  discussSuggestion() {
    alert('Fonctionnalité de discussion interactive à implémenter selon vos besoins (chat, notifications, etc.)');
  }
  
  showEditModal() {
    const modal = document.getElementById('editModal');
    if (modal) {
      modal.classList.remove('hidden');
    }
  }
  
  hideEditModal() {
    const modal = document.getElementById('editModal');
    if (modal) {
      modal.classList.add('hidden');
    }
    this.editingId = null;
  }
  
  showConfigModal() {
    // Implémentation future pour la configuration des équipes et pauses
    alert('Configuration des équipes et pauses - À implémenter selon vos besoins spécifiques');
  }
  
  // === DIAGNOSTIC RAPIDE - SOLUTIONS INSTANTANÉES ===
  
  openChat(id, hour, team) {
    this.currentDiagnosticId = id;
    this.currentDiagnosticHour = hour;
    this.currentDiagnosticTeam = team;
    this.currentMode = 'quick'; // quick ou chat
    this.chatHistory = [];
    
    // Initialiser l'interface
    document.getElementById('diagnosticHour').textContent = hour;
    
    // Analyser le problème et déterminer le mode initial
    const problemAnalysis = this.analyzeInitialProblem(id, hour, team);
    
    if (problemAnalysis.canQuickSolve) {
      // Mode diagnostic rapide
      this.showQuickMode(problemAnalysis);
    } else {
      // Mode dialogue intelligent requis
      this.showChatMode(problemAnalysis);
    }
    
    // Afficher le modal
    const modal = document.getElementById('smartDiagnosticModal');
    if (modal) {
      modal.classList.remove('hidden');
    }
    
    // Configurer les événements
    this.setupSmartDiagnosticListeners();
  }
  
  // NOUVEAU: Analyse intelligente pour déterminer si dialogue nécessaire
  analyzeInitialProblem(id, hour, team) {
    const row = document.querySelector(`tr[data-hour="${hour}"][data-team="${team}"]`);
    const production = parseInt(row?.querySelector('[data-field="quantity_produced"]')?.value) || 0;
    const comment = (row?.querySelector('[data-field="operator_comment"]')?.value || '').toLowerCase().trim();
    const downtime = this.calculateDowntime(production);
    
    // Critères pour diagnostic rapide vs dialogue
    const hasSpecificKeywords = comment.includes('bec') || comment.includes('bouché') || 
                               comment.includes('matière') || comment.includes('stock') || 
                               comment.includes('panne') || comment.includes('cassé');
    
    const hasEnoughInfo = comment.length > 5 && hasSpecificKeywords;
    const isMinorIssue = downtime < 15;
    const canQuickSolve = hasEnoughInfo || isMinorIssue;
    
    return {
      canQuickSolve,
      downtime,
      comment,
      production,
      problemType: this.detectProblemType(comment, downtime),
      needsInfo: !hasEnoughInfo && downtime > 15,
      urgency: downtime > 30 ? 'high' : downtime > 15 ? 'medium' : 'low'
    };
  }
  
  // NOUVEAU: Détection du type de problème
  detectProblemType(comment, downtime) {
    if (comment.includes('bec') || comment.includes('bouché') || comment.includes('buse')) return 'clogging';
    if (comment.includes('matière') || comment.includes('stock') || comment.includes('attente')) return 'supply';
    if (comment.includes('panne') || comment.includes('défaut') || comment.includes('cassé')) return 'breakdown';
    if (downtime > 30) return 'major_unknown';
    if (downtime > 15) return 'minor_unknown';
    return 'normal';
  }
  
  // NOUVEAU: Afficher mode diagnostic rapide
  showQuickMode(analysis) {
    this.currentMode = 'quick';
    
    // Mettre à jour l'en-tête
    document.getElementById('diagnosticTitle').textContent = 'Diagnostic Rapide';
    document.getElementById('diagnosticSubtitle').textContent = 'Solutions immédiates disponibles';
    document.getElementById('diagnosticHeader').className = 'p-4 border-b bg-gradient-to-r from-green-500 to-blue-500 text-white';
    
    // Afficher le mode rapide
    document.getElementById('quickMode').classList.remove('hidden');
    document.getElementById('chatMode').classList.add('hidden');
    
    // Charger la solution IA rapide
    this.loadQuickAISolution(analysis);
  }
  
  // NOUVEAU: Charger solution IA rapide via API
  async loadQuickAISolution(analysis) {
    const container = document.getElementById('quickDiagnosticContent');
    
    // Affichage de chargement
    container.innerHTML = `
      <div class="flex items-center justify-center p-8">
        <div class="text-center">
          <div class="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-500 mx-auto mb-2"></div>
          <p class="text-sm text-gray-600">Analyse intelligente en cours...</p>
        </div>
      </div>
    `;
    
    try {
      // Appel à l'API ai-suggestions
      const response = await fetch('/api/ai-suggestions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          downtime_minutes: analysis.downtime,
          comment: analysis.comment,
          hour: this.currentDiagnosticHour,
          context: `Production cosmétique - Équipe ${this.currentDiagnosticTeam}`
        })
      });
      
      const result = await response.json();
      
      if (result.success) {
        // Format de la solution rapide avec actions
        container.innerHTML = `
          <div class="bg-green-50 border border-green-200 rounded-lg p-4 mb-4">
            <h4 class="font-bold text-green-800 mb-2">
              <i class="fas fa-check-circle mr-1"></i>
              Solution trouvée instantanément
            </h4>
            <p class="text-xs text-green-600">Source: ${result.source === 'ai' ? 'Intelligence Artificielle' : 'Base de connaissances'}</p>
          </div>
          
          <div class="bg-white border rounded-lg p-4 mb-4">
            <pre class="whitespace-pre-wrap text-sm font-mono text-gray-800">${result.suggestion}</pre>
          </div>
          
          <div class="space-y-3">
            <button onclick="dashboard.markResolved()" 
                    class="w-full bg-green-500 text-white py-2 rounded-lg hover:bg-green-600 font-semibold">
              <i class="fas fa-thumbs-up mr-1"></i>
              Problème résolu
            </button>
            
            <button onclick="dashboard.switchToChatMode()" 
                    class="w-full bg-blue-500 text-white py-2 rounded-lg hover:bg-blue-600">
              <i class="fas fa-comments mr-1"></i>
              Besoin de plus d'aide
            </button>
            
            <button onclick="dashboard.reportCritical()" 
                    class="w-full bg-red-500 text-white py-2 rounded-lg hover:bg-red-600">
              <i class="fas fa-exclamation-triangle mr-1"></i>
              Escalader vers maintenance
            </button>
          </div>
        `;
      } else {
        throw new Error(result.error || 'Erreur API');
      }
    } catch (error) {
      console.error('Erreur chargement solution rapide:', error);
      container.innerHTML = `
        <div class="bg-red-50 border border-red-200 rounded-lg p-4">
          <h4 class="font-bold text-red-800 mb-2">
            <i class="fas fa-exclamation-triangle mr-1"></i>
            Erreur système
          </h4>
          <p class="text-sm text-red-600 mb-4">Impossible de charger la solution automatique</p>
          <button onclick="dashboard.switchToChatMode()" 
                  class="w-full bg-blue-500 text-white py-2 rounded-lg hover:bg-blue-600">
            <i class="fas fa-comments mr-1"></i>
            Passer au mode dialogue
          </button>
        </div>
      `;
    }
  }
  
  // NOUVEAU: Afficher mode dialogue intelligent
  showChatMode(analysis) {
    this.currentMode = 'chat';
    
    // Mettre à jour l'en-tête
    document.getElementById('diagnosticTitle').textContent = 'Dialogue IA';
    document.getElementById('diagnosticSubtitle').textContent = 'Questions ciblées pour solution pertinente';
    document.getElementById('diagnosticHeader').className = 'p-4 border-b bg-gradient-to-r from-purple-500 to-blue-500 text-white';
    
    // Afficher le mode dialogue
    document.getElementById('quickMode').classList.add('hidden');
    document.getElementById('chatMode').classList.remove('hidden');
    
    // Démarrer la conversation intelligente
    this.startIntelligentConversation(analysis);
  }
  
  // NOUVEAU: Démarrer conversation intelligente selon contexte
  startIntelligentConversation(analysis) {
    this.clearChatMessages();
    
    let welcomeMessage = '';
    let quickAnswers = [];
    
    if (analysis.urgency === 'high') {
      welcomeMessage = `🚨 **ARRÊT CRITIQUE** détecté (${Math.round(analysis.downtime)} minutes)\n\n` +
                      `Pour vous donner la solution la plus efficace, j'ai besoin de savoir :\n\n` +
                      `**Que s'est-il passé exactement au moment de l'arrêt ?**`;
      
      quickAnswers = [
        'Bruit anormal entendu',
        'Machine s\'est arrêtée seule', 
        'Voyant rouge allumé',
        'Matière qui sort mal',
        'Blocage mécanique'
      ];
    } else if (analysis.urgency === 'medium') {
      welcomeMessage = `⚠️ **Arrêt modéré** détecté (${Math.round(analysis.downtime)} minutes)\n\n` +
                      `Pour identifier la cause rapidement :\n\n` +
                      `**Pouvez-vous me dire ce qui vous a fait arrêter la production ?**`;
      
      quickAnswers = [
        'Qualité produit douteuse',
        'Réglage nécessaire',
        'Nettoyage/maintenance',
        'Changement de série',
        'Autre problème'
      ];
    } else {
      welcomeMessage = `ℹ️ **Situation normale** (${Math.round(analysis.downtime)} minutes)\n\n` +
                      `Pour m'assurer que tout va bien :\n\n` +
                      `**Y a-t-il quelque chose de particulier à signaler ?**`;
      
      quickAnswers = [
        'Tout va bien',
        'Pause programmée',
        'Test de qualité',
        'Formation opérateur',
        'Petit ajustement'
      ];
    }
    
    this.addChatMessage('assistant', welcomeMessage);
    this.showQuickAnswers(quickAnswers);
    
    // Focus sur l'input si urgence élevée
    if (analysis.urgency === 'high') {
      setTimeout(() => document.getElementById('chatInput')?.focus(), 100);
    }
  }
  
  // NOUVEAU: Solutions instantanées selon problème détecté
  // NOUVEAU: Fonctions de dialogue intelligent
  addChatMessage(sender, message) {
    const messagesList = document.getElementById('chatMessagesList');
    if (!messagesList) return null;
    
    const isUser = sender === 'user';
    const messageDiv = document.createElement('div');
    messageDiv.className = `flex ${isUser ? 'justify-end' : 'justify-start'} mb-3`;
    
    const timestamp = new Date().toLocaleTimeString('fr-FR', { 
      hour: '2-digit', 
      minute: '2-digit' 
    });
    
    messageDiv.innerHTML = `
      <div class="max-w-[80%] ${isUser ? 'bg-blue-500 text-white' : 'bg-white border'} rounded-lg p-3">
        <div class="text-sm whitespace-pre-line">${this.formatMessage(message)}</div>
        <div class="text-xs ${isUser ? 'text-blue-200' : 'text-gray-500'} mt-1">${timestamp}</div>
      </div>
    `;
    
    messagesList.appendChild(messageDiv);
    
    // Scroll vers le bas
    const chatMessages = document.getElementById('chatMessages');
    if (chatMessages) {
      chatMessages.scrollTop = chatMessages.scrollHeight;
    }
    
    // Stocker dans l'historique
    this.chatHistory.push({ sender, message, timestamp });
    
    // Retourner l'élément créé pour pouvoir le supprimer si nécessaire
    return messageDiv;
  }
  
  formatMessage(message) {
    return message
      .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
      .replace(/^\• /gm, '• ')
      .replace(/^(\d+\.)/gm, '<span class="font-semibold text-blue-600">$1</span>');
  }
  
  showQuickAnswers(answers) {
    const container = document.getElementById('quickAnswers');
    if (!container) return;
    
    container.innerHTML = answers.map(answer => 
      `<button class="quick-answer-btn text-sm px-3 py-1 border border-blue-300 rounded-full hover:bg-blue-50 hover:border-blue-500 transition-colors" 
               onclick="selectQuickAnswer('${answer.replace(/'/g, "\\'")}')">
        ${answer}
      </button>`
    ).join('');
  }
  
  selectQuickAnswer(answer) {
    console.log('selectQuickAnswer appelée avec:', answer); // Debug
    
    // 🛠️ GESTION DES ACTIONS SPÉCIALES
    if (answer.includes('Forcer réponse IA')) {
      this.forceAIResponse();
      document.getElementById('quickAnswers').innerHTML = '';
      return;
    }
    
    if (answer.includes('Assistance humaine')) {
      this.addChatMessage('assistant', `📞 **Contacts d'urgence production:**\n\n• **Maintenance:** Poste 2345\n• **Chef équipe:** Poste 1234\n• **Urgence:** Poste 9999\n\n**Votre problème:** "${this.chatHistory.filter(m => m.sender === 'user').pop()?.message || 'Non spécifié'}"`);
      document.getElementById('quickAnswers').innerHTML = '';
      return;
    }
    
    if (answer.includes('Solutions génériques')) {
      this.showGenericSolutions();
      document.getElementById('quickAnswers').innerHTML = '';
      return;
    }
    
    // Ajouter la réponse comme message utilisateur
    this.addChatMessage('user', answer);
    
    // 🔄 GÉNÉRER RÉPONSE AVEC DEBUG
    console.log('Génération réponse pour:', answer);
    
    // Effacer les boutons rapides d'abord
    document.getElementById('quickAnswers').innerHTML = '';
    
    // Générer réponse contextuelle
    this.generateIntelligentResponse(answer);
  }
  
  sendChatMessage() {
    console.log('sendChatMessage appelée!'); // Debug
    const chatInput = document.getElementById('chatInput');
    const message = chatInput?.value?.trim();
    
    console.log('Message:', message); // Debug
    
    // 🛡️ VALIDATION ROBUSTE DU MESSAGE
    if (!message || message.length < 3) {
      this.addChatMessage('assistant', '⚠️ **Message trop court**\n\nMerci de préciser davantage votre message (minimum 3 caractères).\n\n**Exemples:**\n• "Bruit anormal"\n• "Bec bouché"\n• "Matière manque"');
      this.showQuickAnswers(['Bruit machine', 'Bouchage buse', 'Attente matière', 'Problème qualité', 'Autre']);
      return;
    }
    
    if (message.length > 200) {
      this.addChatMessage('assistant', '⚠️ **Message trop long**\n\nVeuillez résumer votre problème en moins de 200 caractères.');
      return;
    }
    
    // Ajouter le message utilisateur
    this.addChatMessage('user', message);
    
    // Vider l'input
    chatInput.value = '';
    document.getElementById('chatCharCount').textContent = '0';
    document.getElementById('quickAnswers').innerHTML = '';
    
    // Générer réponse intelligente
    this.generateIntelligentResponse(message);
  }
  
  async generateIntelligentResponse(userMessage) {
    console.log('generateIntelligentResponse appelée avec:', userMessage); // Debug
    
    // Indicateur de frappe
    const loadingMessage = this.addChatMessage('assistant', '🤖 Analyse en cours...');
    
    // 🔄 SYSTÈME DE RELANCE AUTOMATIQUE AVEC TIMEOUT
    const timeoutPromise = new Promise((resolve, reject) => {
      setTimeout(() => {
        reject(new Error('Timeout: IA non responsive après 10 secondes'));
      }, 10000); // 10 secondes timeout
    });
    
    try {
      // Récupérer les informations du problème
      const analysis = this.analyzeInitialProblem(this.currentDiagnosticId, this.currentDiagnosticHour, this.currentDiagnosticTeam);
      console.log('Analysis:', analysis); // Debug
      
      // Créer un contexte enrichi avec le message utilisateur
      const enrichedComment = `${analysis.comment} | DIALOGUE: ${userMessage}`;
      console.log('Enriched comment:', enrichedComment); // Debug
      
      // 🚀 APPEL API AVEC GESTION TIMEOUT
      const apiPromise = fetch('/api/ai-suggestions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          downtime_minutes: analysis.downtime,
          comment: enrichedComment,
          hour: this.currentDiagnosticHour,
          context: `Production cosmétique - Équipe ${this.currentDiagnosticTeam} - DIALOGUE avec opérateur: "${userMessage}"`
        })
      });
      
      // Race entre API et timeout
      const response = await Promise.race([apiPromise, timeoutPromise]);
      
      const result = await response.json();
      
      // Supprimer indicateur de chargement
      const messages = document.getElementById('chatMessagesList');
      if (messages?.lastChild && messages.lastChild.textContent.includes('Analyse en cours')) {
        messages.removeChild(messages.lastChild);
      }
      
      if (result.success) {
        // Ajouter la réponse de l'IA
        this.addChatMessage('assistant', `💡 **Solution basée sur vos explications:**\n\n${result.suggestion}`);
        
        // Proposer des actions rapides
        this.showQuickAnswers(['Problème résolu', 'Besoin d\'autre chose', 'Escalader maintenance']);
      } else {
        throw new Error(result.error || 'Erreur API');
      }
      
    } catch (error) {
      console.error('Erreur génération réponse IA:', error);
      
      // Supprimer indicateur de chargement
      const messages = document.getElementById('chatMessagesList');
      if (messages?.lastChild && messages.lastChild.textContent.includes('Analyse en cours')) {
        messages.removeChild(messages.lastChild);
      }
      
      // 🚨 GESTION INTELLIGENTE DES ERREURS SELON LE TYPE
      if (error.message.includes('Timeout')) {
        this.addChatMessage('assistant', `⏰ **L'agent IA ne répond pas**\n\nL'analyse prend plus de temps que prévu.\n\n**Que souhaitez-vous faire ?**`);
        this.showQuickAnswers(['🔄 Réessayer', '📞 Assistance humaine', '🛠️ Solutions génériques', '🚀 Forcer réponse IA']);
        
        // Journalisation pour debug
        this.logUnprocessedMessage(userMessage, 'timeout');
      } else {
        // Fallback intelligent avec options guidées
        this.showIntelligentFallback(userMessage);
      }
    }
  }
  
  analyzeUserMessage(message) {
    const msgLower = message.toLowerCase();
    const analysis = this.analyzeInitialProblem(this.currentDiagnosticId, this.currentDiagnosticHour, this.currentDiagnosticTeam);
    
    // Analyse contextuelle intelligente
    if (msgLower.includes('bruit') || msgLower.includes('son') || msgLower.includes('vibration')) {
      return {
        message: `🔧 **Problème de bruit détecté**\n\nPour préciser le diagnostic :\n\n**Le bruit vient-il de :**`,
        quickAnswers: ['Moteur principal', 'Système pneumatique', 'Courroies/chaînes', 'Pompe', 'Autre zone'],
        showSolution: false
      };
    }
    
    if (msgLower.includes('voyant') || msgLower.includes('rouge') || msgLower.includes('alarme')) {
      return {
        message: `🚨 **Alarme détectée**\n\n**Quel voyant/alarme est actif ?**`,
        quickAnswers: ['Sécurité', 'Température', 'Pression', 'Bourrage', 'Maintenance'],
        showSolution: false
      };
    }
    
    if (msgLower.includes('matière') || msgLower.includes('produit') || msgLower.includes('sort mal')) {
      return {
        message: `📦 **Problème de matière/produit**\n\n**SOLUTION IMMÉDIATE :**\n\n1. **VÉRIFIER** alimentation matière première\n2. **CONTRÔLER** réglages débit\n3. **NETTOYER** conduits si nécessaire\n4. **TESTER** redémarrage progressif\n\n**Cette solution résout-elle le problème ?**`,
        quickAnswers: ['Oui, résolu', 'Partiellement', 'Non, toujours bloqué'],
        showSolution: true,
        solution: 'supply_flow'
      };
    }
    
    if (msgLower.includes('blocage') || msgLower.includes('coincé') || msgLower.includes('bloqué')) {
      return {
        message: `⚠️ **Blocage mécanique détecté**\n\n**PROCÉDURE SÉCURISÉE :**\n\n1. **ARRÊT D'URGENCE** immédiat\n2. **CONSIGNATION** électrique\n3. **LOCALISER** le blocage visuellement\n4. **APPELER** maintenance si doute\n\n**Pouvez-vous localiser le blocage ?**`,
        quickAnswers: ['Oui, trouvé', 'Zone suspecte', 'Rien de visible', 'Besoin aide'],
        showSolution: true,
        solution: 'mechanical_jam'
      };
    }
    
    // Réponses génériques intelligentes
    return {
      message: `💡 **Merci pour ces informations**\n\nBasé sur vos explications, voici la **solution recommandée** :\n\n${this.generateContextualSolution(message, analysis)}`,
      quickAnswers: ['Problème résolu', 'Besoin précisions', 'Autre problème'],
      showSolution: true
    };
  }
  
  generateContextualSolution(userMessage, analysis) {
    const urgency = analysis.urgency;
    
    if (urgency === 'high') {
      return `**🚨 INTERVENTION URGENTE :**\n\n1. **SÉCURISER** immédiatement la zone\n2. **APPELER** maintenance (Poste 2345)\n3. **NE PAS** tenter de redémarrer\n4. **DOCUMENTER** l'incident\n\n**Temps estimé résolution : 15-30 min**`;
    } else if (urgency === 'medium') {
      return `**⚠️ ACTION CORRECTIVE :**\n\n1. **IDENTIFIER** la cause exacte\n2. **APPLIQUER** procédure standard\n3. **TESTER** redémarrage supervisé\n4. **SURVEILLER** 10 minutes\n\n**Temps estimé résolution : 5-15 min**`;
    } else {
      return `**✅ VÉRIFICATION STANDARD :**\n\n1. **CONTRÔLER** paramètres habituels\n2. **REDÉMARRER** normalement\n3. **NOTER** l'incident si récurrent\n\n**Temps estimé résolution : 2-5 min**`;
    }
  }
  
  clearChatMessages() {
    const messagesList = document.getElementById('chatMessagesList');
    if (messagesList) {
      messagesList.innerHTML = '';
    }
  }
  
  getInstantSolution(analysis) {
    const { problemType, downtime, comment, urgency } = analysis;
    let solution = '';
    
    // ANALYSE INTELLIGENTE RAPIDE
    if (downtime > 30) {
      urgency = 'high';
      if (comment.includes('bec') || comment.includes('bouché') || comment.includes('buse')) {
        problemType = 'clogging';
        solution = `
          <div class="bg-red-50 border-l-4 border-red-500 p-4 mb-4">
            <h4 class="font-bold text-red-800">🚨 BOUCHAGE DÉTECTÉ</h4>
            <p class="text-red-700">Arrêt critique: ${Math.round(downtime)} minutes</p>
          </div>
          <div class="space-y-3">
            <div class="bg-white border rounded p-3">
              <h5 class="font-semibold text-green-600">✅ SOLUTION IMMÉDIATE:</h5>
              <ol class="list-decimal list-inside text-sm mt-2 space-y-1">
                <li>ARRÊTER la ligne immédiatement</li>
                <li>DÉMONTER le bec/buse bouché</li>
                <li>NETTOYER avec solvant approprié</li>
                <li>VÉRIFIER l'étanchéité</li>
                <li>REMONTER et tester</li>
              </ol>
            </div>
            <div class="bg-yellow-50 border rounded p-3">
              <h5 class="font-semibold text-orange-600">⚠️ PRÉVENTION:</h5>
              <p class="text-sm">Contrôle quotidien buses + nettoyage préventif</p>
            </div>
          </div>
        `;
      } else if (comment.includes('matière') || comment.includes('stock') || comment.includes('attente')) {
        problemType = 'supply';
        solution = `
          <div class="bg-orange-50 border-l-4 border-orange-500 p-4 mb-4">
            <h4 class="font-bold text-orange-800">📦 PROBLÈME D'APPROVISIONNEMENT</h4>
            <p class="text-orange-700">Arrêt: ${Math.round(downtime)} minutes</p>
          </div>
          <div class="space-y-3">
            <div class="bg-white border rounded p-3">
              <h5 class="font-semibold text-green-600">✅ ACTIONS IMMÉDIATES:</h5>
              <ol class="list-decimal list-inside text-sm mt-2 space-y-1">
                <li>CONTACTER magasinier (Poste 2222)</li>
                <li>VÉRIFIER stock tampon</li>
                <li>PRÉPARER ligne pour redémarrage</li>
                <li>ANTICIPER prochaine livraison</li>
              </ol>
            </div>
          </div>
        `;
      } else if (comment.includes('panne') || comment.includes('défaut') || comment.includes('cassé')) {
        problemType = 'breakdown';
        solution = `
          <div class="bg-red-50 border-l-4 border-red-500 p-4 mb-4">
            <h4 class="font-bold text-red-800">🔧 PANNE ÉQUIPEMENT</h4>
            <p class="text-red-700">Arrêt critique: ${Math.round(downtime)} minutes</p>
          </div>
          <div class="space-y-3">
            <div class="bg-white border rounded p-3">
              <h5 class="font-semibold text-green-600">✅ PROCÉDURE D'URGENCE:</h5>
              <ol class="list-decimal list-inside text-sm mt-2 space-y-1">
                <li>SÉCURISER la zone (arrêt d'urgence)</li>
                <li>APPELER maintenance (Poste 2345)</li>
                <li>NE PAS redémarrer avant diagnostic</li>
                <li>PRÉPARER pièces de rechange si connues</li>
              </ol>
            </div>
          </div>
        `;
      } else {
        // Problème générique
        solution = `
          <div class="bg-blue-50 border-l-4 border-blue-500 p-4 mb-4">
            <h4 class="font-bold text-blue-800">🔍 DIAGNOSTIC REQUIS</h4>
            <p class="text-blue-700">Arrêt: ${Math.round(downtime)} minutes</p>
          </div>
          <div class="space-y-3">
            <div class="bg-white border rounded p-3">
              <h5 class="font-semibold text-green-600">✅ VÉRIFICATIONS STANDARD:</h5>
              <ol class="list-decimal list-inside text-sm mt-2 space-y-1">
                <li>VÉRIFIER alimentation électrique</li>
                <li>CONTRÔLER pression air/eau</li>
                <li>EXAMINER voyants d'alerte</li>
                <li>TESTER redémarrage simple</li>
              </ol>
            </div>
          </div>
        `;
      }
    } else if (downtime > 10) {
      // Arrêt mineur
      solution = `
        <div class="bg-yellow-50 border-l-4 border-yellow-500 p-4 mb-4">
          <h4 class="font-bold text-yellow-800">⚠️ ARRÊT MINEUR</h4>
          <p class="text-yellow-700">Durée: ${Math.round(downtime)} minutes</p>
        </div>
        <div class="space-y-3">
          <div class="bg-white border rounded p-3">
            <h5 class="font-semibold text-green-600">✅ ACTIONS RAPIDES:</h5>
            <ol class="list-decimal list-inside text-sm mt-2 space-y-1">
              <li>REDÉMARRER la ligne</li>
              <li>SURVEILLER production 5 min</li>
              <li>NOTER l'heure de reprise</li>
              <li>SIGNALER si récurrent</li>
            </ol>
          </div>
        </div>
      `;
    } else {
      // Production normale
      solution = `
        <div class="bg-green-50 border-l-4 border-green-500 p-4 mb-4">
          <h4 class="font-bold text-green-800">✅ PRODUCTION NORMALE</h4>
          <p class="text-green-700">Performance OK</p>
        </div>
        <div class="bg-white border rounded p-3">
          <p class="text-sm text-gray-600">Aucune action requise. Continuez la production.</p>
        </div>
      `;
    }
    
    return solution;
  }
  
  // 🛡️ FALLBACK INTELLIGENT AVEC OPTIONS GUIDÉES
  showIntelligentFallback(userMessage) {
    this.addChatMessage('assistant', `🤖 **L'agent IA ne comprend pas bien**\n\nJe n'ai pas pu traiter: "${userMessage}"\n\n**Choisissez le type de problème:**`);
    
    // Options guidées selon votre recommandation
    this.showQuickAnswers([
      '🔧 Nettoyage/maintenance', 
      '⚙️ Problème technique', 
      '📦 Matière/approvisionnement',
      '⚡ Panne électrique',
      '📞 Besoin assistance humaine'
    ]);
    
    // Journalisation pour analyse
    this.logUnprocessedMessage(userMessage, 'incomprehension');
  }
  
  // 📝 JOURNALISATION DES ÉCHANGES NON TRAITÉS
  logUnprocessedMessage(message, errorType) {
    const logEntry = {
      timestamp: new Date().toISOString(),
      message: message,
      errorType: errorType,
      hour: this.currentDiagnosticHour,
      team: this.currentDiagnosticTeam
    };
    
    console.log('Message non traité:', logEntry);
    
    // Stocker en localStorage pour analyse
    const logs = JSON.parse(localStorage.getItem('unprocessedMessages') || '[]');
    logs.push(logEntry);
    if (logs.length > 50) logs.shift(); // Garder seulement les 50 derniers
    localStorage.setItem('unprocessedMessages', JSON.stringify(logs));
  }
  
  // 🔄 FONCTION DE RELANCE MANUELLE
  forceAIResponse() {
    const lastUserMessage = this.chatHistory
      .filter(msg => msg.sender === 'user')
      .pop()?.message;
    
    if (lastUserMessage) {
      this.addChatMessage('assistant', '🔄 **Nouvelle tentative...**');
      this.generateIntelligentResponse(lastUserMessage);
    } else {
      this.addChatMessage('assistant', '⚠️ **Aucun message à retraiter**\n\nVeuillez d\'abord décrire votre problème.');
    }
  }
  
  // 🛠️ SOLUTIONS GÉNÉRIQUES DE SECOURS
  showGenericSolutions() {
    const analysis = this.analyzeInitialProblem(this.currentDiagnosticId, this.currentDiagnosticHour, this.currentDiagnosticTeam);
    
    this.addChatMessage('assistant', `🛠️ **Solutions génériques cosmétique**\n\n**Problèmes fréquents et actions:**\n\n• **Bouchage:** Arrêt ligne → Démonter buse → Nettoyer solvant → Remonter\n• **Attente matière:** Vérifier stock → Contacter magasinier → Prévoir buffer\n• **Réglage machine:** Check paramètres → Rappel standards → Formation si besoin\n• **Qualité défaut:** Contrôle pH/densité → Ajustement formulation → Validation\n• **Maintenance:** Suivre planning → Optimiser CIP → Préventif renforcé\n\n**Temps d'arrêt actuel:** ${Math.round(analysis.downtime)} minutes\n**Impact estimé:** ${Math.round(analysis.downtime * 40)} produits perdus`);
    
    this.showQuickAnswers(['Problème résolu', 'Appeler maintenance', 'Escalader chef équipe']);
  }
  
  cleanupDiagnosticListeners() {
    // Nettoyer les anciens événements pour éviter les doublons
    const oldCloseBtn = document.getElementById('closeDiagnosticModal');
    const oldSolutionBtn = document.getElementById('solutionAppliedBtn'); 
    const oldMoreInfoBtn = document.getElementById('needMoreInfoBtn');
    const oldBackBtn = document.getElementById('backToQuickMode');
    const oldSendBtn = document.getElementById('sendChatMessage');
    const oldChatInput = document.getElementById('chatInput');
    
    if (oldCloseBtn) oldCloseBtn.replaceWith(oldCloseBtn.cloneNode(true));
    if (oldSolutionBtn) oldSolutionBtn.replaceWith(oldSolutionBtn.cloneNode(true));
    if (oldMoreInfoBtn) oldMoreInfoBtn.replaceWith(oldMoreInfoBtn.cloneNode(true));
    if (oldBackBtn) oldBackBtn.replaceWith(oldBackBtn.cloneNode(true));
    if (oldSendBtn) oldSendBtn.replaceWith(oldSendBtn.cloneNode(true));
    if (oldChatInput) oldChatInput.replaceWith(oldChatInput.cloneNode(true));
  }
  
  setupSmartDiagnosticListeners() {
    // Nettoyer les anciens événements
    this.cleanupDiagnosticListeners();
    
    // Bouton fermer
    document.getElementById('closeDiagnosticModal')?.addEventListener('click', () => {
      this.closeDiagnostic();
    });
    
    // Bouton "Problème Résolu"
    document.getElementById('solutionAppliedBtn')?.addEventListener('click', () => {
      this.markResolved();
    });
    
    // Bouton "Expliquer le Problème" (passage en mode chat)
    document.getElementById('needMoreInfoBtn')?.addEventListener('click', () => {
      this.switchToChatMode();
    });
    
    // Bouton "Retour diagnostic rapide"
    document.getElementById('backToQuickMode')?.addEventListener('click', () => {
      this.switchToQuickMode();
    });
    
    // Chat - Bouton envoyer (utiliser setTimeout pour s'assurer que l'élément existe)
    setTimeout(() => {
      const sendBtn = document.getElementById('sendChatMessage');
      if (sendBtn) {
        sendBtn.addEventListener('click', () => {
          console.log('Bouton send cliqué!'); // Debug
          this.sendChatMessage();
        });
      }
    }, 100);
    
    // Chat - Entrée (utiliser setTimeout pour s'assurer que l'élément existe) 
    setTimeout(() => {
      const chatInput = document.getElementById('chatInput');
      if (chatInput) {
        chatInput.addEventListener('keypress', (e) => {
          if (e.key === 'Enter') {
            console.log('Entrée pressée!'); // Debug
            this.sendChatMessage();
          }
        });
        
        // Compteur de caractères
        chatInput.addEventListener('input', (e) => {
          const count = e.target.value.length;
          document.getElementById('chatCharCount').textContent = count;
        });
      }
    }, 100);
    
    // Fermer au clic sur le fond
    document.getElementById('smartDiagnosticModal')?.addEventListener('click', (e) => {
      if (e.target.id === 'smartDiagnosticModal') {
        this.closeDiagnostic();
      }
    });
  }
  
  // NOUVEAU: Basculer vers mode chat
  switchToChatMode() {
    const analysis = this.analyzeInitialProblem(this.currentDiagnosticId, this.currentDiagnosticHour, this.currentDiagnosticTeam);
    this.showChatMode(analysis);
  }
  
  // NOUVEAU: Basculer vers mode rapide
  switchToQuickMode() {
    const analysis = this.analyzeInitialProblem(this.currentDiagnosticId, this.currentDiagnosticHour, this.currentDiagnosticTeam);
    this.showQuickMode(analysis);
  }
  
  // NOUVEAU: Marquer problème comme résolu (RAPIDE)
  markResolved() {
    // Mise à jour immédiate du commentaire
    const row = document.querySelector(`tr[data-hour="${this.currentDiagnosticHour}"][data-team="${this.currentDiagnosticTeam}"]`);
    const commentInput = row?.querySelector('[data-field="operator_comment"]');
    if (commentInput && !commentInput.value.includes('RÉSOLU')) {
      commentInput.value = (commentInput.value + ' - RÉSOLU').trim();
      // Sauvegarder automatiquement
      this.saveRowData(this.currentDiagnosticId, this.currentDiagnosticHour, this.currentDiagnosticTeam);
    }
    
    // Notification de succès
    this.showSuccessNotification('✅ Problème marqué comme résolu');
    this.closeDiagnostic();
  }
  
  // NOUVEAU: Fermer diagnostic
  closeDiagnostic() {
    const modal = document.getElementById('smartDiagnosticModal');
    if (modal) {
      modal.classList.add('hidden');
    }
    // Réinitialiser
    document.getElementById('emergencyHelp').classList.add('hidden');
    this.clearChatMessages();
    this.currentDiagnosticId = null;
    this.currentDiagnosticHour = null;
    this.currentDiagnosticTeam = null;
    this.currentMode = null;
    this.chatHistory = [];
  }
  
  // NOUVEAU: Notification de succès
  showSuccessNotification(message) {
    const notification = document.createElement('div');
    notification.className = 'fixed top-20 right-4 bg-green-500 text-white p-4 rounded-lg shadow-lg z-50 transform transition-all duration-300';
    notification.innerHTML = `
      <div class="flex items-center gap-2">
        <i class="fas fa-check-circle"></i>
        <span>${message}</span>
      </div>
    `;
    
    document.body.appendChild(notification);
    
    // Animation d'entrée
    setTimeout(() => {
      notification.style.transform = 'translateX(0)';
    }, 10);
    
    // Suppression automatique après 3 secondes
    setTimeout(() => {
      notification.style.transform = 'translateX(100%)';
      setTimeout(() => {
        document.body.removeChild(notification);
      }, 300);
    }, 3000);
  }
  
  // === FIN MODULE DIAGNOSTIC RAPIDE ===
  
  addChatMessage(sender, message) {
    const messagesList = document.getElementById('chatMessagesList');
    if (!messagesList) return;
    
    const isUser = sender === 'user';
    const messageDiv = document.createElement('div');
    messageDiv.className = `flex ${isUser ? 'justify-end' : 'justify-start'}`;
    
    const timestamp = new Date().toLocaleTimeString('fr-FR', { 
      hour: '2-digit', 
      minute: '2-digit' 
    });
    
    messageDiv.innerHTML = `
      <div class="max-w-[80%] ${isUser ? 'bg-blue-500 text-white' : 'bg-white border'} rounded-lg p-3 shadow-sm">
        <div class="flex items-center gap-2 mb-1">
          <i class="fas ${isUser ? 'fa-user' : 'fa-robot'} text-xs"></i>
          <span class="text-xs opacity-75">${isUser ? 'Opérateur' : 'Assistant IA'}</span>
          <span class="text-xs opacity-50 ml-auto">${timestamp}</span>
        </div>
        <div class="text-sm whitespace-pre-wrap">${this.escapeHtml(message)}</div>
      </div>
    `;
    
    messagesList.appendChild(messageDiv);
    
    // Scroll vers le bas
    const chatMessages = document.getElementById('chatMessages');
    if (chatMessages) {
      chatMessages.scrollTop = chatMessages.scrollHeight;
    }
    
    // Stocker dans l'historique
    if (!this.chatHistory) this.chatHistory = [];
    this.chatHistory.push({ sender, message, timestamp });
  }
  
  generateChatResponse(userMessage) {
    // Ajouter indicateur de "typing"
    this.addChatMessage('assistant', '🤖 Analyse en cours...');
    
    setTimeout(async () => {
      // Supprimer le message "typing"
      const messages = document.getElementById('chatMessagesList');
      if (messages?.lastChild) {
        messages.removeChild(messages.lastChild);
      }
      
      // Analyser le message et générer une réponse contextuelle
      const response = await this.generateIntelligentResponse(userMessage);
      this.addChatMessage('assistant', response);
    }, 1500);
  }
  
  async generateIntelligentResponse(userMessage) {
    const messageLower = userMessage.toLowerCase();
    
    // Obtenir les données de production actuelles
    const row = document.querySelector(`tr[data-hour="${this.currentChatHour}"][data-team="${this.currentChatTeam}"]`);
    const currentProduction = row?.querySelector('[data-field="quantity_produced"]')?.value || 0;
    const currentCompliant = row?.querySelector('[data-field="quantity_compliant"]')?.value || 0;
    const currentComment = row?.querySelector('[data-field="operator_comment"]')?.value || '';
    
    // Questions intelligentes basées sur le contexte
    if (messageLower.includes('bruit') || messageLower.includes('son')) {
      return `🔧 Bruits anormaux détectés !\n\n` +
             `Questions de diagnostic :\n` +
             `• Le bruit est-il continu ou intermittent ?\n` +
             `• Ressemble-t-il à un grincement, claquement ou sifflement ?\n` +
             `• Vient-il de la zone de remplissage, bouchage ou étiquetage ?\n\n` +
             `Ces informations m'aideront à identifier la cause exacte.`;
    }
    
    if (messageLower.includes('voyant') || messageLower.includes('lumière') || messageLower.includes('alerte')) {
      return `⚠️ Voyants d'alerte !\n\n` +
             `Diagnostic urgentiel :\n` +
             `• De quelle couleur est le voyant (rouge, orange, jaune) ?\n` +
             `• Est-il fixe ou clignotant ?\n` +
             `• Y a-t-il un code d'erreur affiché quelque part ?\n` +
             `• D'autres voyants sont-ils allumés en même temps ?`;
    }
    
    if (messageLower.includes('température') || messageLower.includes('chaud') || messageLower.includes('froid')) {
      return `🌡️ Problème de température !\n\n` +
             `Vérifications nécessaires :\n` +
             `• La température est-elle trop haute ou trop basse ?\n` +
             `• Avez-vous vérifié les consignes sur l'écran ?\n` +
             `• Le système de refroidissement/chauffage fonctionne-t-il ?\n` +
             `• Y a-t-il de la vapeur ou de la condensation visible ?`;
    }
    
    if (messageLower.includes('bourrage') || messageLower.includes('coincé') || messageLower.includes('bloqué')) {
      return `🚫 Bourrage détecté !\n\n` +
             `Actions de déblocage :\n` +
             `• Où exactement est-ce bloqué (convoyeur, remplissage, bouchage) ?\n` +
             `• Avez-vous essayé le mode manuel/dégagement ?\n` +
             `• Y a-t-il des produits visibles coincés ?\n` +
             `• La machine était-elle en marche normale avant le blocage ?`;
    }
    
    if (messageLower.includes('étiquette') || messageLower.includes('marquage')) {
      return `🏷️ Problème d'étiquetage !\n\n` +
             `Diagnostic étiqueteuse :\n` +
             `• Les étiquettes se décollent-elles du rouleau ?\n` +
             `• L'impression est-elle floue ou absente ?\n` +
             `• Y a-t-il encore des étiquettes en stock ?\n` +
             `• La tête d'impression est-elle propre ?`;
    }
    
    // Réponse générale intelligente
    return `🤔 Je comprends. Basé sur votre description "${userMessage}", voici mes questions :\n\n` +
           `Contexte actuel :\n` +
           `• Production : ${currentProduction} unités\n` +
           `• Conformes : ${currentCompliant} unités\n` +
           `• Commentaire : "${currentComment || 'Aucun'}"\n\n` +
           `Pour un diagnostic précis :\n` +
           `• Quand exactement l'arrêt s'est-il produit ?\n` +
           `• Y a-t-il eu des signes avant-coureurs ?\n` +
           `• Avez-vous tenté des actions correctives ?\n\n` +
           `Cliquez sur "Générer Suggestions" pour obtenir des recommandations !`;
  }
  
  async generateChatSuggestions() {
    if (!this.chatHistory || this.chatHistory.length === 0) {
      this.addChatMessage('assistant', '💡 Veuillez d\'abord décrire le problème pour obtenir des suggestions personnalisées.');
      return;
    }
    
    // Compiler la conversation
    const conversation = this.chatHistory
      .filter(msg => msg.sender === 'user')
      .map(msg => msg.message)
      .join(' | ');
    
    // Obtenir les données actuelles
    const row = document.querySelector(`tr[data-hour="${this.currentChatHour}"][data-team="${this.currentChatTeam}"]`);
    const downtime = this.calculateDowntime(
      parseInt(row?.querySelector('[data-field="quantity_produced"]')?.value || 0)
    );
    
    this.addChatMessage('assistant', '🔄 Génération de suggestions basées sur notre conversation...');
    
    try {
      // Appeler l'API avec le contexte de la conversation
      const response = await fetch('/api/ai-suggestions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          downtime_minutes: downtime,
          comment: conversation,
          context: `Chat diagnostic détaillé - Équipe ${this.currentChatTeam}`,
          hour: this.currentChatHour
        })
      });
      
      const result = await response.json();
      
      // Supprimer le message de chargement
      const messages = document.getElementById('chatMessagesList');
      if (messages?.lastChild) {
        messages.removeChild(messages.lastChild);
      }
      
      if (result.success) {
        this.addChatMessage('assistant', `💡 SUGGESTIONS PERSONNALISÉES :\n\n${result.suggestion}\n\n✅ Ces suggestions sont basées sur notre conversation et vos descriptions détaillées.`);
      } else {
        this.addChatMessage('assistant', '❌ Erreur lors de la génération des suggestions. Veuillez réessayer.');
      }
    } catch (error) {
      console.error('Erreur suggestions chat:', error);
      this.addChatMessage('assistant', '❌ Erreur technique. Vérifiez votre connexion et réessayez.');
    }
  }
  
  clearChat() {
    const messagesList = document.getElementById('chatMessagesList');
    if (messagesList) {
      messagesList.innerHTML = '';
    }
    this.chatHistory = [];
  }
  
  closeChat() {
    const chatModal = document.getElementById('chatModal');
    if (chatModal) {
      chatModal.classList.add('hidden');
    }
    
    // Réinitialiser les variables
    this.currentChatId = null;
    this.currentChatHour = null;
    this.currentChatTeam = null;
  }
  
  showError(message) {
    // Afficher une notification d'erreur
    console.error(message);
    
    // Créer une notification temporaire
    const notification = document.createElement('div');
    notification.className = 'fixed top-4 right-4 bg-red-500 text-white p-4 rounded-lg shadow-lg z-50';
    notification.innerHTML = `
      <div class="flex items-center gap-2">
        <i class="fas fa-exclamation-triangle"></i>
        <span>${message}</span>
        <button onclick="this.parentElement.parentElement.remove()" class="ml-2 text-white hover:text-gray-200">
          <i class="fas fa-times"></i>
        </button>
      </div>
    `;
    
    document.body.appendChild(notification);
  }
  
  // Fonction pour échapper le HTML et éviter les problèmes d'affichage
  escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
  }
  
  // Nouvelle fonction pour afficher les suggestions via ID sécurisé
  showFullSuggestionById(modalId) {
    const suggestionData = window.tempSuggestions && window.tempSuggestions[modalId];
    if (suggestionData) {
      this.showFullSuggestion(suggestionData.suggestion, suggestionData.source);
      // Nettoyer la suggestion temporaire
      delete window.tempSuggestions[modalId];
    } else {
      console.error('Suggestion non trouvée:', modalId);
    }
  }
  
  // === ÉTAT GLOBAL DE LA LIGNE DE PRODUCTION ===
  
  updateGlobalLineStatus() {
    const globalContainer = document.getElementById('globalLineStatus');
    if (!globalContainer) return;
    
    const rows = document.querySelectorAll('#productionTableBody tr');
    if (rows.length === 0) {
      globalContainer.innerHTML = '<p class="text-gray-500 col-span-3 text-center">Aucune donnée de production disponible</p>';
      return;
    }
    
    // Analyser toutes les lignes de production
    let totalProduced = 0;
    let totalCompliant = 0;
    let totalDowntime = 0;
    let criticalIssues = 0;
    let warningIssues = 0;
    let optimalHours = 0;
    let activeHours = 0;
    let currentIssues = [];
    
    rows.forEach(row => {
      const produced = parseInt(row.querySelector('[data-field="quantity_produced"]')?.value || 0);
      const compliant = parseInt(row.querySelector('[data-field="quantity_compliant"]')?.value || 0);
      const comment = (row.querySelector('[data-field="operator_comment"]')?.value || '').toLowerCase();
      const hour = row.dataset.hour;
      const downtime = this.calculateDowntime(produced);
      
      if (produced > 0 || comment.trim()) {
        activeHours++;
        totalProduced += produced;
        totalCompliant += compliant;
        totalDowntime += downtime;
        
        // Analyser les problèmes
        if (downtime > 30 || comment.includes('panne') || comment.includes('arrêt') || comment.includes('critique')) {
          criticalIssues++;
          currentIssues.push(`🚨 ${hour}: Arrêt critique (${Math.round(downtime)}min)`);
        } else if (downtime > 15 || comment.includes('problème') || comment.includes('lent')) {
          warningIssues++;
          currentIssues.push(`⚠️ ${hour}: Attention requise (${Math.round(downtime)}min)`);
        } else if (downtime < 5 && (compliant / Math.max(produced, 1)) > 0.95) {
          optimalHours++;
        }
      }
    });
    
    // Calculs globaux
    const globalEfficiency = activeHours > 0 ? (totalProduced / (activeHours * 2400)) * 100 : 0;
    const globalQuality = totalProduced > 0 ? (totalCompliant / totalProduced) * 100 : 100;
    const avgDowntime = activeHours > 0 ? totalDowntime / activeHours : 0;
    
    // Déterminer l'état global
    let globalStatus = 'OPTIMAL';
    let statusColor = 'text-green-600';
    let statusBg = 'bg-green-50';
    let statusIcon = 'fa-check-circle';
    
    if (criticalIssues > 0 || globalEfficiency < 40) {
      globalStatus = 'CRITIQUE';
      statusColor = 'text-red-600';
      statusBg = 'bg-red-50';
      statusIcon = 'fa-times-circle';
    } else if (warningIssues > 1 || globalEfficiency < 60) {
      globalStatus = 'DÉGRADÉ';
      statusColor = 'text-orange-600';
      statusBg = 'bg-orange-50';
      statusIcon = 'fa-exclamation-circle';
    } else if (warningIssues > 0 || globalEfficiency < 80) {
      globalStatus = 'ATTENTION';
      statusColor = 'text-yellow-600';
      statusBg = 'bg-yellow-50';
      statusIcon = 'fa-exclamation-triangle';
    } else if (globalEfficiency > 85 && globalQuality > 95) {
      globalStatus = 'EXCELLENT';
      statusColor = 'text-green-600';
      statusBg = 'bg-green-50';
      statusIcon = 'fa-star';
    }
    
    globalContainer.innerHTML = `
      <!-- État Global -->
      <div class="${statusBg} border border-gray-200 rounded-lg p-4">
        <div class="flex items-center justify-between mb-3">
          <h3 class="font-semibold ${statusColor} flex items-center gap-2">
            <i class="fas ${statusIcon}"></i>
            État Global: ${globalStatus}
          </h3>
          <div class="text-xs text-gray-500">
            ${new Date().toLocaleTimeString('fr-FR')}
          </div>
        </div>
        <div class="grid grid-cols-2 gap-2 text-sm">
          <div class="flex justify-between">
            <span class="text-gray-600">Efficacité:</span>
            <span class="${globalEfficiency >= 70 ? 'text-green-600' : globalEfficiency >= 50 ? 'text-yellow-600' : 'text-red-600'} font-medium">
              ${Math.round(globalEfficiency)}%
            </span>
          </div>
          <div class="flex justify-between">
            <span class="text-gray-600">Qualité:</span>
            <span class="${globalQuality >= 95 ? 'text-green-600' : globalQuality >= 80 ? 'text-yellow-600' : 'text-red-600'} font-medium">
              ${Math.round(globalQuality)}%
            </span>
          </div>
          <div class="flex justify-between">
            <span class="text-gray-600">Heures actives:</span>
            <span class="font-medium">${activeHours}/16</span>
          </div>
          <div class="flex justify-between">
            <span class="text-gray-600">Arrêt moyen:</span>
            <span class="${avgDowntime <= 10 ? 'text-green-600' : avgDowntime <= 20 ? 'text-yellow-600' : 'text-red-600'} font-medium">
              ${Math.round(avgDowntime)}min
            </span>
          </div>
        </div>
      </div>
      
      <!-- Alertes Prioritaires -->
      <div class="bg-gray-50 border border-gray-200 rounded-lg p-4">
        <h3 class="font-semibold text-gray-700 mb-3 flex items-center gap-2">
          <i class="fas fa-bell text-orange-500"></i>
          Alertes Prioritaires
        </h3>
        <div class="space-y-1 max-h-20 overflow-y-auto">
          ${currentIssues.length > 0 ? currentIssues.slice(0, 3).map(issue => `
            <div class="text-xs p-1 bg-white rounded border">
              ${issue}
            </div>
          `).join('') : `
            <div class="text-xs text-green-600 p-1 bg-white rounded border">
              ✅ Aucune alerte critique
            </div>
          `}
        </div>
        ${currentIssues.length > 3 ? `
          <div class="text-xs text-gray-500 mt-1">
            +${currentIssues.length - 3} autres alertes...
          </div>
        ` : ''}
      </div>
      
      <!-- Actions Recommandées -->
      <div class="bg-blue-50 border border-blue-200 rounded-lg p-4">
        <h3 class="font-semibold text-blue-700 mb-3 flex items-center gap-2">
          <i class="fas fa-lightbulb text-blue-500"></i>
          Actions Recommandées
        </h3>
        <div class="space-y-1 text-xs">
          ${this.generateRecommendations(globalStatus, criticalIssues, warningIssues, globalEfficiency, globalQuality).map(rec => `
            <div class="p-1 bg-white rounded border">
              ${rec}
            </div>
          `).join('')}
        </div>
      </div>
    `;
  }
  
  generateRecommendations(status, criticalIssues, warningIssues, efficiency, quality) {
    const recommendations = [];
    
    if (criticalIssues > 0) {
      recommendations.push('🚨 Traiter immédiatement les arrêts critiques');
      recommendations.push('📞 Appeler superviseur si problème persiste');
    }
    
    if (efficiency < 60) {
      recommendations.push('📊 Analyser causes des faibles rendements');
      recommendations.push('🔧 Vérifier paramètres machine');
    }
    
    if (quality < 90) {
      recommendations.push('🎯 Contrôler qualité matières premières');
      recommendations.push('⚙️ Calibrer systèmes de contrôle');
    }
    
    if (warningIssues > 2) {
      recommendations.push('⚠️ Planifier maintenance préventive');
    }
    
    if (recommendations.length === 0) {
      if (status === 'EXCELLENT') {
        recommendations.push('⭐ Maintenir les performances excellentes');
        recommendations.push('📈 Documenter les bonnes pratiques');
      } else {
        recommendations.push('✅ Surveiller les performances');
        recommendations.push('📋 Continuer saisie données');
      }
    }
    
    return recommendations.slice(0, 3); // Maximum 3 recommandations
  }

  // ==========================================
  //    SYSTÈME DE VUE ADAPTATIVE INTELLIGENTE
  // ==========================================

  setupViewControls() {
    // Gestionnaires des boutons de vue
    const compactBtn = document.getElementById('compactViewBtn');
    const expandedBtn = document.getElementById('expandedViewBtn');
    const fullscreenBtn = document.getElementById('fullscreenViewBtn');
    const smartFitBtn = document.getElementById('smartFitBtn');

    if (compactBtn) {
      compactBtn.addEventListener('click', () => this.setViewMode('compact'));
    }
    
    if (expandedBtn) {
      expandedBtn.addEventListener('click', () => this.setViewMode('expanded'));
    }
    
    if (fullscreenBtn) {
      fullscreenBtn.addEventListener('click', () => this.toggleFullscreen());
    }
    
    if (smartFitBtn) {
      smartFitBtn.addEventListener('click', () => this.smartFitView());
    }

    // Gestionnaire pour sortir du plein écran avec Escape
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && this.isFullscreen) {
        this.exitFullscreen();
      }
    });

    // Détection automatique de redimensionnement
    window.addEventListener('resize', () => {
      clearTimeout(this.viewTransitionTimeout);
      this.viewTransitionTimeout = setTimeout(() => {
        this.autoAdjustView();
      }, 300);
    });

    // Initialiser la vue par défaut
    this.autoAdjustView();
    
    // Gestionnaires pour auto-masquage de l'indicateur
    this.setupIndicatorAutoHide();
  }

  setupIndicatorAutoHide() {
    const tableContainer = document.getElementById('tableViewContainer');
    const viewControls = document.querySelector('.view-controls');
    const indicator = document.getElementById('currentViewMode');
    
    if (!tableContainer || !viewControls || !indicator) return;

    // Masquer l'indicateur par défaut après 3 secondes
    this.hideIndicatorAfterDelay(3000);

    // Événements pour afficher l'indicateur
    const showEvents = ['mouseenter', 'touchstart', 'focus'];
    const hideEvents = ['mouseleave', 'touchend', 'blur'];

    // Afficher lors de l'interaction avec le tableau
    showEvents.forEach(event => {
      tableContainer.addEventListener(event, () => {
        this.showViewIndicator();
      });
    });

    // Masquer après interaction
    hideEvents.forEach(event => {
      tableContainer.addEventListener(event, () => {
        this.hideIndicatorAfterDelay(2000);
      });
    });

    // Afficher lors du survol des contrôles
    viewControls.addEventListener('mouseenter', () => {
      this.showViewIndicator();
    });

    viewControls.addEventListener('mouseleave', () => {
      this.hideIndicatorAfterDelay(1500);
    });

    // Afficher lors de changement de vue
    document.querySelectorAll('.view-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        this.showViewIndicator();
        this.hideIndicatorAfterDelay(3000);
      });
    });
  }

  showViewIndicator() {
    const indicator = document.getElementById('currentViewMode');
    const indicatorParent = indicator?.parentElement;
    
    if (!indicator || !indicatorParent) return;

    clearTimeout(this.indicatorTimeout);
    
    // Animation d'apparition avec classes CSS
    indicatorParent.classList.remove('hidden');
    indicatorParent.classList.add('showing');
    
    // Supprimer la classe d'animation après la transition
    setTimeout(() => {
      indicatorParent.classList.remove('showing');
    }, 400);
    
    this.indicatorVisible = true;
  }

  hideIndicatorAfterDelay(delay = 2000) {
    clearTimeout(this.indicatorTimeout);
    
    this.indicatorTimeout = setTimeout(() => {
      this.hideViewIndicator();
    }, delay);
  }

  hideViewIndicator() {
    const indicator = document.getElementById('currentViewMode');
    const indicatorParent = indicator?.parentElement;
    
    if (!indicator || !indicatorParent) return;

    // Animation de disparition avec classe CSS
    indicatorParent.classList.add('hidden');
    indicatorParent.classList.remove('showing');
    
    this.indicatorVisible = false;
  }

  // Réattacher tous les événements du tableau au clone plein écran
  reattachTableEvents(clonedContainer) {
    if (!clonedContainer) return;

    // 1. Réattacher les événements de saisie (inputs)
    const inputs = clonedContainer.querySelectorAll('input, textarea');
    inputs.forEach((input, index) => {
      const originalInput = document.querySelectorAll('#tableViewContainer input, #tableViewContainer textarea')[index];
      if (originalInput) {
        // Copier la valeur actuelle
        input.value = originalInput.value;
        
        // Réattacher les événements de saisie
        input.addEventListener('input', (e) => {
          originalInput.value = e.target.value;
          originalInput.dispatchEvent(new Event('input', { bubbles: true }));
        });
        
        input.addEventListener('blur', (e) => {
          originalInput.value = e.target.value;
          originalInput.dispatchEvent(new Event('blur', { bubbles: true }));
        });
      }
    });

    // 2. Réattacher les boutons "Analyser" IA
    const analyzeButtons = clonedContainer.querySelectorAll('[onclick*="generateAISuggestion"]');
    analyzeButtons.forEach(button => {
      const onclickAttr = button.getAttribute('onclick');
      if (onclickAttr) {
        // Extraire les paramètres de l'onclick original
        const match = onclickAttr.match(/generateAISuggestion\(([^)]+)\)/);
        if (match) {
          const params = match[1];
          button.removeAttribute('onclick');
          button.addEventListener('click', (e) => {
            e.preventDefault();
            // Exécuter la fonction avec les paramètres extraits
            eval(`window.dashboard.generateAISuggestion(${params})`);
          });
        }
      }
    });

    // 3. Réattacher les boutons "Détails" des suggestions
    const detailButtons = clonedContainer.querySelectorAll('[onclick*="showSuggestionModal"]');
    detailButtons.forEach(button => {
      const onclickAttr = button.getAttribute('onclick');
      if (onclickAttr) {
        const match = onclickAttr.match(/showSuggestionModal\(([^)]+)\)/);
        if (match) {
          const params = match[1];
          button.removeAttribute('onclick');
          button.addEventListener('click', (e) => {
            e.preventDefault();
            eval(`window.dashboard.showSuggestionModal(${params})`);
          });
        }
      }
    });

    // 4. Réattacher les boutons de chat diagnostic
    const chatButtons = clonedContainer.querySelectorAll('[onclick*="openChatDiagnostic"]');
    chatButtons.forEach(button => {
      const onclickAttr = button.getAttribute('onclick');
      if (onclickAttr) {
        const match = onclickAttr.match(/openChatDiagnostic\(([^)]+)\)/);
        if (match) {
          const params = match[1];
          button.removeAttribute('onclick');
          button.addEventListener('click', (e) => {
            e.preventDefault();
            eval(`window.dashboard.openChatDiagnostic(${params})`);
          });
        }
      }
    });

    // 5. Réattacher les boutons de sauvegarde
    const saveButtons = clonedContainer.querySelectorAll('[onclick*="saveRow"]');
    saveButtons.forEach(button => {
      const onclickAttr = button.getAttribute('onclick');
      if (onclickAttr) {
        const match = onclickAttr.match(/saveRow\(([^)]+)\)/);
        if (match) {
          const params = match[1];
          button.removeAttribute('onclick');
          button.addEventListener('click', (e) => {
            e.preventDefault();
            eval(`window.dashboard.saveRow(${params})`);
          });
        }
      }
    });

    // 6. Réattacher les boutons d'édition
    const editButtons = clonedContainer.querySelectorAll('[onclick*="editRow"]');
    editButtons.forEach(button => {
      const onclickAttr = button.getAttribute('onclick');
      if (onclickAttr) {
        const match = onclickAttr.match(/editRow\(([^)]+)\)/);
        if (match) {
          const params = match[1];
          button.removeAttribute('onclick');
          button.addEventListener('click', (e) => {
            e.preventDefault();
            eval(`window.dashboard.editRow(${params})`);
          });
        }
      }
    });

    // 7. Synchroniser les changements de retour vers le tableau original
    this.syncFullscreenToOriginal(clonedContainer);
  }

  // Synchroniser les données du plein écran vers le tableau original
  syncFullscreenToOriginal(clonedContainer) {
    const originalContainer = document.getElementById('tableViewContainer');
    if (!originalContainer) return;

    // Observer les changements dans le tableau cloné et les répercuter
    const observer = new MutationObserver((mutations) => {
      mutations.forEach((mutation) => {
        if (mutation.type === 'childList' || mutation.type === 'attributes') {
          // Synchroniser le contenu modifié
          this.syncTableContent();
        }
      });
    });

    observer.observe(clonedContainer, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['value', 'innerHTML']
    });

    // Nettoyer l'observer quand on sort du plein écran
    const fullscreenContainer = document.getElementById('fullscreenTableContainer');
    if (fullscreenContainer) {
      fullscreenContainer.addEventListener('remove', () => {
        observer.disconnect();
      });
    }
  }

  // Synchroniser le contenu entre tableaux
  syncTableContent() {
    // Cette méthode sera appelée automatiquement par les événements
    // La synchronisation se fait déjà via les événements réattachés
    if (!this.isFullscreen) return;
    
    // Recharger les données si nécessaire
    setTimeout(() => {
      this.loadProductionData();
    }, 100);
  }

  // ==========================================
  //    INDICATEUR TEMPS STYLE STREET FIGHTER
  // ==========================================

  setupTimeProgressIndicator() {
    // Démarrer l'indicateur de progression du temps
    this.updateTimeProgress();
    
    // Mettre à jour toutes les 10 secondes
    this.timeProgressInterval = setInterval(() => {
      this.updateTimeProgress();
    }, 10000);

    // Mise à jour plus fréquente toutes les secondes pour l'heure actuelle
    setInterval(() => {
      this.updateCurrentHourProgress();
    }, 1000);
  }

  updateTimeProgress() {
    const now = new Date();
    const currentHour = now.getHours();
    const currentMinute = now.getMinutes();
    
    // Identifier toutes les cellules d'heure
    const hourCells = document.querySelectorAll('[data-hour]');
    
    hourCells.forEach(cell => {
      const cellHour = parseInt(cell.getAttribute('data-hour').split(':')[0]);
      
      if (cellHour === currentHour) {
        this.activateCurrentHour(cell, currentMinute);
      } else {
        this.deactivateHour(cell);
      }
    });
  }

  activateCurrentHour(cell, currentMinute) {
    if (this.currentHourCell !== cell) {
      // Désactiver l'ancienne cellule
      if (this.currentHourCell) {
        this.deactivateHour(this.currentHourCell);
      }
      
      this.currentHourCell = cell;
      cell.classList.add('current-hour');
      
      // Ajouter l'indicateur de progression s'il n'existe pas
      this.addProgressIndicator(cell);
    }
    
    // Mettre à jour la progression
    this.updateHourProgress(cell, currentMinute);
  }

  deactivateHour(cell) {
    cell.classList.remove('current-hour', 'progress-green', 'progress-yellow', 'progress-orange', 'progress-red', 'progress-dark-red');
    
    // Retirer l'indicateur de progression
    const progressContainer = cell.querySelector('.time-progress-container');
    if (progressContainer) {
      progressContainer.remove();
    }
  }

  addProgressIndicator(cell) {
    // Vérifier si l'indicateur existe déjà
    if (cell.querySelector('.time-progress-container')) return;
    
    const progressContainer = document.createElement('div');
    progressContainer.className = 'time-progress-container';
    progressContainer.innerHTML = `
      <div class="time-progress-indicator">
        <div class="time-progress-bar"></div>
      </div>
      <div class="time-digital-display">
        <span class="time-remaining">--:--</span>
      </div>
    `;
    
    // Insérer après le contenu principal de la cellule
    const hourText = cell.querySelector('td:first-child') || cell;
    hourText.appendChild(progressContainer);
  }

  updateHourProgress(cell, currentMinute) {
    const progressBar = cell.querySelector('.time-progress-bar');
    const timeDisplay = cell.querySelector('.time-remaining');
    
    if (!progressBar || !timeDisplay) return;
    
    // Calculer la progression (0-100%)
    const progressPercent = (currentMinute / 60) * 100;
    
    // Mettre à jour la barre de progression
    progressBar.style.width = `${progressPercent}%`;
    
    // Calculer le temps restant
    const minutesLeft = 59 - currentMinute;
    const secondsLeft = 60 - new Date().getSeconds();
    const displaySeconds = secondsLeft === 60 ? 0 : secondsLeft;
    
    // Affichage style Street Fighter
    timeDisplay.textContent = `${minutesLeft.toString().padStart(2, '0')}:${displaySeconds.toString().padStart(2, '0')}`;
    
    // Changer les couleurs selon la progression
    this.updateProgressColor(cell, progressPercent, minutesLeft);
  }

  updateProgressColor(cell, progressPercent, minutesLeft) {
    // Retirer toutes les classes de couleur
    cell.classList.remove('progress-green', 'progress-yellow', 'progress-orange', 'progress-red', 'progress-dark-red');
    
    // Ajouter la classe appropriée selon la progression
    if (progressPercent < 20) {
      cell.classList.add('progress-green');
    } else if (progressPercent < 40) {
      cell.classList.add('progress-yellow');
    } else if (progressPercent < 70) {
      cell.classList.add('progress-orange');
    } else if (progressPercent < 90) {
      cell.classList.add('progress-red');
    } else {
      cell.classList.add('progress-dark-red');
      
      // Effet d'urgence pour les 10 dernières minutes
      if (minutesLeft <= 10) {
        const timeDisplay = cell.querySelector('.time-digital-display');
        if (timeDisplay) {
          timeDisplay.classList.add('time-remaining-urgent');
        }
      }
    }
  }

  updateCurrentHourProgress() {
    // Mise à jour rapide pour l'animation fluide
    if (this.currentHourCell) {
      const now = new Date();
      const currentMinute = now.getMinutes();
      this.updateHourProgress(this.currentHourCell, currentMinute);
    }
  }

  // Méthode pour forcer l'affichage sur une heure spécifique (pour tests)
  debugTimeProgress(hour, minute = 0) {
    const targetCell = document.querySelector(`[data-hour="${hour.toString().padStart(2, '0')}:00"]`);
    if (targetCell) {
      // Désactiver toutes les autres heures
      document.querySelectorAll('.current-hour').forEach(cell => {
        this.deactivateHour(cell);
      });
      
      // Activer l'heure cible
      this.activateCurrentHour(targetCell, minute);
      
      console.log(`🕐 Debug: Affichage forcé sur ${hour}:${minute.toString().padStart(2, '0')}`);
    }
  }

  // Démonstration automatique de l'indicateur (pour tests)
  demonstrateTimeProgress() {
    console.log('🎮 DÉMONSTRATION STYLE STREET FIGHTER - Indicateur de temps');
    
    const hours = [8, 9, 10, 14, 15, 16]; // Heures à démontrer
    let currentIndex = 0;
    
    const demonstrate = () => {
      if (currentIndex < hours.length) {
        const hour = hours[currentIndex];
        
        // Tester différents niveaux de progression
        const minutes = [5, 15, 30, 45, 55]; // Différents stades de progression
        let minuteIndex = 0;
        
        const progressDemo = () => {
          if (minuteIndex < minutes.length) {
            this.debugTimeProgress(hour, minutes[minuteIndex]);
            minuteIndex++;
            setTimeout(progressDemo, 2000); // 2 secondes entre chaque étape
          } else {
            currentIndex++;
            setTimeout(demonstrate, 1000);
          }
        };
        
        progressDemo();
      } else {
        console.log('✅ Démonstration terminée');
        // Revenir à l'heure réelle
        this.updateTimeProgress();
      }
    };
    
    demonstrate();
  }

  // ==========================================
  //    PERFORMANCES HEURES POSITIVES/NÉGATIVES
  // ==========================================

  // Calculer et appliquer les performances horaires
  updateHourlyPerformances() {
    const tableRows = document.querySelectorAll('#productionTableBody tr[data-hour]');
    
    tableRows.forEach(row => {
      const hourData = this.extractRowData(row);
      if (hourData) {
        const performance = this.calculateHourPerformance(hourData);
        this.applyPerformanceStatus(row, performance, hourData);
      }
    });
  }

  // Extraire les données d'une ligne
  extractRowData(row) {
    const hour = row.getAttribute('data-hour');
    const team = row.getAttribute('data-team');
    
    // Récupérer les inputs de la ligne
    const quantityInput = row.querySelector('[data-field="quantity_produced"]');
    const compliantInput = row.querySelector('[data-field="quantity_compliant"]');
    const commentInput = row.querySelector('[data-field="operator_comment"]');
    
    if (!quantityInput || !compliantInput) return null;
    
    const quantityProduced = parseInt(quantityInput.value) || 0;
    const quantityCompliant = parseInt(compliantInput.value) || 0;
    const operatorComment = commentInput ? commentInput.value.trim() : '';
    
    return {
      hour,
      team,
      quantityProduced,
      quantityCompliant,
      operatorComment,
      hasData: quantityProduced > 0 || operatorComment.length > 0
    };
  }

  // Calculer la performance d'une heure
  calculateHourPerformance(hourData) {
    // Si pas de données, c'est neutre
    if (!hourData.hasData) {
      return {
        status: 'neutral',
        percentage: 0,
        target: this.theoreticalHourlyTarget,
        actual: 0,
        difference: 0
      };
    }

    // Vérifier si c'est une pause (commentaires spécifiques)
    const comment = hourData.operatorComment.toLowerCase();
    const isBreak = comment.includes('pause') || comment.includes('repos') || 
                   comment.includes('déjeuner') || comment.includes('break');
    
    if (isBreak) {
      return {
        status: 'neutral', 
        percentage: 0,
        target: 0,
        actual: hourData.quantityProduced,
        difference: 0,
        isBreak: true
      };
    }

    // Calculer la performance par rapport à l'objectif
    const actual = hourData.quantityProduced;
    const target = this.theoreticalHourlyTarget;
    const percentage = (actual / target) * 100;
    const difference = actual - target;

    // Déterminer le statut
    let status = 'neutral';
    if (actual >= target * 0.8) { // 80% ou plus = positif
      status = 'positive';
    } else if (actual > 0) { // Entre 1% et 79% = négatif
      status = 'negative';  
    }

    return {
      status,
      percentage: Math.round(percentage),
      target,
      actual,
      difference,
      efficiency: Math.min(percentage, 150) // Limiter à 150% pour l'affichage
    };
  }

  // Appliquer le statut visuel de performance
  applyPerformanceStatus(row, performance, hourData) {
    // Retirer les anciennes classes
    row.classList.remove('hour-row-positive', 'hour-row-negative', 'hour-row-neutral', 'performance-status-change');
    
    // Retirer les anciens badges
    const existingBadge = row.querySelector('.hour-performance-badge');
    if (existingBadge) {
      existingBadge.remove();
    }

    // Ne pas appliquer le statut si c'est l'heure courante (indicateur temps prioritaire)
    const isCurrentHour = row.classList.contains('current-hour');
    
    // Appliquer la nouvelle classe selon la performance
    const newClass = `hour-row-${performance.status}`;
    row.classList.add(newClass);
    
    // Animation de transition
    row.classList.add('performance-status-change');
    setTimeout(() => {
      row.classList.remove('performance-status-change');
    }, 1000);

    // Ajouter le badge de performance dans la cellule heure
    if (performance.status !== 'neutral' && hourData.hasData) {
      this.addPerformanceBadge(row, performance);
    }

    // Stocker la performance pour référence
    this.hourlyPerformances.set(hourData.hour, performance);
  }

  // Ajouter un badge de performance dans la cellule heure
  addPerformanceBadge(row, performance) {
    const hourCell = row.querySelector('.hour-cell');
    if (!hourCell) return;

    const badge = document.createElement('span');
    badge.className = `hour-performance-badge ${performance.status}`;
    
    if (performance.status === 'positive') {
      badge.textContent = `+${performance.percentage}%`;
      badge.title = `Performance: ${performance.actual}/${performance.target} (+${performance.difference})`;
    } else if (performance.status === 'negative') {
      badge.textContent = `${performance.percentage}%`;
      badge.title = `Performance: ${performance.actual}/${performance.target} (${performance.difference})`;
    }

    hourCell.appendChild(badge);
  }

  // Méthode appelée quand les données changent
  onDataChanged() {
    // Mettre à jour les performances avec un léger délai pour la saisie
    clearTimeout(this.performanceUpdateTimeout);
    this.performanceUpdateTimeout = setTimeout(() => {
      this.updateHourlyPerformances();
    }, 500);
  }

  // Override de la méthode deactivateHour pour préserver les performances
  deactivateHour(cell) {
    cell.classList.remove('current-hour', 'progress-green', 'progress-yellow', 'progress-orange', 'progress-red', 'progress-dark-red');
    
    // NE PAS retirer les classes de performance (hour-row-positive/negative/neutral)
    
    // Retirer seulement l'indicateur de progression
    const progressContainer = cell.querySelector('.time-progress-container');
    if (progressContainer) {
      progressContainer.remove();
    }
  }

  // Obtenir un résumé des performances globales
  getPerformanceSummary() {
    const performances = Array.from(this.hourlyPerformances.values());
    const positive = performances.filter(p => p.status === 'positive').length;
    const negative = performances.filter(p => p.status === 'negative').length;
    const neutral = performances.filter(p => p.status === 'neutral').length;
    
    const totalProduced = performances.reduce((sum, p) => sum + p.actual, 0);
    const totalTarget = performances.filter(p => !p.isBreak).length * this.theoreticalHourlyTarget;
    const globalEfficiency = totalTarget > 0 ? (totalProduced / totalTarget) * 100 : 0;

    return {
      positive,
      negative, 
      neutral,
      totalProduced,
      totalTarget,
      globalEfficiency: Math.round(globalEfficiency)
    };
  }

  // Nettoyer les intervalles quand nécessaire
  destroy() {
    if (this.timeProgressInterval) {
      clearInterval(this.timeProgressInterval);
    }
    
    if (this.performanceUpdateTimeout) {
      clearTimeout(this.performanceUpdateTimeout);
    }
  }

  setViewMode(mode) {
    const container = document.getElementById('tableViewContainer');
    const indicator = document.getElementById('currentViewMode');
    const buttons = document.querySelectorAll('.view-btn');
    
    if (!container) return;

    // Retirer les classes existantes
    container.classList.remove('table-view-compact', 'table-view-expanded', 'view-transition-enter');
    
    // Animation de transition
    container.classList.add('view-transition-enter');
    
    setTimeout(() => {
      // Appliquer la nouvelle vue
      if (mode === 'compact') {
        container.classList.add('table-view-compact');
        if (indicator) indicator.textContent = 'Vue Compacte Active - Tableau entièrement visible';
      } else if (mode === 'expanded') {
        container.classList.add('table-view-expanded');  
        if (indicator) indicator.textContent = 'Vue Agrandie Active - Plus de détails';
      }
      
      // Afficher temporairement l'indicateur lors du changement
      this.showViewIndicator();
      
      // Mettre à jour les boutons actifs
      buttons.forEach(btn => btn.classList.remove('active'));
      const activeBtn = document.getElementById(mode + 'ViewBtn');
      if (activeBtn) activeBtn.classList.add('active');
      
      this.currentViewMode = mode;
      
      // Supprimer l'animation après transition
      setTimeout(() => {
        container.classList.remove('view-transition-enter');
      }, 300);
      
    }, 50);

    // Notification utilisateur
    this.showViewNotification(`Basculé vers vue ${mode === 'compact' ? 'compacte' : 'agrandie'}`);
  }

  toggleFullscreen() {
    if (this.isFullscreen) {
      this.exitFullscreen();
    } else {
      this.enterFullscreen();
    }
  }

  enterFullscreen() {
    const container = document.getElementById('tableViewContainer');
    const indicator = document.getElementById('currentViewMode');
    
    if (!container) return;

    // Créer le container plein écran
    const fullscreenContainer = document.createElement('div');
    fullscreenContainer.id = 'fullscreenTableContainer';
    fullscreenContainer.className = 'table-fullscreen-mode';
    
    // Header plein écran avec contrôles
    const fullscreenHeader = document.createElement('div');
    fullscreenHeader.className = 'flex justify-between items-center mb-4 bg-blue-50 p-4 rounded-lg';
    fullscreenHeader.innerHTML = `
      <div class="flex items-center gap-3">
        <i class="fas fa-expand text-blue-600 text-xl"></i>
        <h3 class="text-lg font-semibold text-blue-800">Mode Plein Écran - Tableau de Production</h3>
      </div>
      <div class="flex items-center gap-2">
        <button id="exitFullscreenBtn" class="view-btn" title="Sortir du plein écran (Echap)">
          <i class="fas fa-compress"></i>
          <span>Sortir</span>
        </button>
      </div>
    `;
    
    // Cloner le tableau
    const tableClone = container.cloneNode(true);
    tableClone.classList.remove('table-view-compact');
    tableClone.classList.add('table-view-expanded');
    
    // Assembler le plein écran
    fullscreenContainer.appendChild(fullscreenHeader);
    fullscreenContainer.appendChild(tableClone);
    
    // Ajouter au DOM
    document.body.appendChild(fullscreenContainer);
    
    // CRITIQUE: Réattacher tous les événements au tableau cloné
    this.reattachTableEvents(tableClone);
    
    // Animation d'entrée
    setTimeout(() => {
      fullscreenContainer.style.opacity = '1';
      fullscreenContainer.style.transform = 'scale(1)';
    }, 50);
    
    // Gestionnaire de sortie
    const exitBtn = fullscreenContainer.querySelector('#exitFullscreenBtn');
    if (exitBtn) {
      exitBtn.addEventListener('click', () => this.exitFullscreen());
    }
    
    this.isFullscreen = true;
    if (indicator) indicator.textContent = 'Mode Plein Écran Actif - Focus Total';
    
    // Afficher temporairement l'indicateur
    this.showViewIndicator();
    this.hideIndicatorAfterDelay(4000);
    
    // Mettre à jour le bouton
    const fullscreenBtn = document.getElementById('fullscreenViewBtn');
    if (fullscreenBtn) {
      fullscreenBtn.innerHTML = '<i class="fas fa-compress"></i><span>Sortir</span>';
      fullscreenBtn.classList.add('active');
    }

    this.showViewNotification('Mode plein écran activé - Appuyez sur Echap pour sortir');
  }

  exitFullscreen() {
    const fullscreenContainer = document.getElementById('fullscreenTableContainer');
    const indicator = document.getElementById('currentViewMode');
    
    if (fullscreenContainer) {
      // Animation de sortie
      fullscreenContainer.style.opacity = '0';
      fullscreenContainer.style.transform = 'scale(0.95)';
      
      setTimeout(() => {
        fullscreenContainer.remove();
      }, 300);
    }
    
    this.isFullscreen = false;
    
    // Restaurer l'indicateur
    const modeText = this.currentViewMode === 'compact' ? 
      'Vue Compacte Active - Tableau entièrement visible' : 
      'Vue Agrandie Active - Plus de détails';
    if (indicator) indicator.textContent = modeText;
    
    // Afficher brièvement puis masquer l'indicateur
    this.showViewIndicator();
    this.hideIndicatorAfterDelay(2000);
    
    // Restaurer le bouton
    const fullscreenBtn = document.getElementById('fullscreenViewBtn');
    if (fullscreenBtn) {
      fullscreenBtn.innerHTML = '<i class="fas fa-expand"></i><span>Plein Écran</span>';
      fullscreenBtn.classList.remove('active');
    }

    this.showViewNotification('Mode plein écran désactivé');
  }

  smartFitView() {
    // Ajustement automatique intelligent selon l'écran
    const screenWidth = window.innerWidth;
    const screenHeight = window.innerHeight;
    const tableContainer = document.getElementById('tableViewContainer');
    
    if (!tableContainer) return;

    let recommendedMode = 'compact';
    let reason = '';

    // Logique d'ajustement intelligent
    if (screenWidth >= 1400 && screenHeight >= 800) {
      recommendedMode = 'expanded';
      reason = 'Grand écran détecté - Vue agrandie optimale';
    } else if (screenWidth >= 1200) {
      recommendedMode = 'expanded';
      reason = 'Écran moyen - Vue agrandie recommandée';
    } else if (screenWidth < 768) {
      recommendedMode = 'compact';
      reason = 'Écran mobile - Vue compacte optimale';
    } else {
      // Analyser le contenu du tableau pour décider
      const tableWidth = tableContainer.scrollWidth;
      const containerWidth = tableContainer.clientWidth;
      
      if (tableWidth > containerWidth * 1.2) {
        recommendedMode = 'compact';
        reason = 'Tableau large détecté - Vue compacte recommandée';
      } else {
        recommendedMode = 'expanded';
        reason = 'Espace suffisant - Vue agrandie appliquée';
      }
    }

    // Appliquer le mode recommandé
    this.setViewMode(recommendedMode);
    
    // Afficher la recommandation
    this.showViewNotification(`🪄 Ajustement intelligent: ${reason}`, 4000);

    // Mettre à jour le bouton smart comme actif temporairement
    const smartBtn = document.getElementById('smartFitBtn');
    if (smartBtn) {
      smartBtn.classList.add('active');
      setTimeout(() => {
        smartBtn.classList.remove('active');
      }, 2000);
    }
  }

  autoAdjustView() {
    // Ajustement automatique moins intrusif au redimensionnement
    if (this.isFullscreen) return; // Ne pas ajuster en plein écran
    
    const screenWidth = window.innerWidth;
    
    // Ajustement minimal seulement pour les changements drastiques
    if (screenWidth < 768 && this.currentViewMode === 'expanded') {
      this.setViewMode('compact');
    } else if (screenWidth >= 1400 && this.currentViewMode === 'compact') {
      // Suggérer agrandissement pour grands écrans mais ne pas forcer
      const indicator = document.getElementById('currentViewMode');
      if (indicator) {
        indicator.textContent = 'Vue Compacte Active - 💡 Vue agrandie disponible';
      }
    }
  }

  showViewNotification(message, duration = 3000) {
    // Créer notification temporaire
    const notification = document.createElement('div');
    notification.className = 'fixed top-4 right-4 bg-blue-600 text-white px-4 py-2 rounded-lg shadow-lg z-50 notification-enter';
    notification.innerHTML = `
      <div class="flex items-center gap-2">
        <i class="fas fa-info-circle"></i>
        <span>${message}</span>
      </div>
    `;
    
    document.body.appendChild(notification);
    
    // Supprimer après durée
    setTimeout(() => {
      notification.classList.remove('notification-enter');
      notification.classList.add('notification-exit');
      setTimeout(() => {
        notification.remove();
      }, 300);
    }, duration);
  }

  // Amélioration du scroll vers une ligne spécifique
  scrollToRow(hour, highlight = true) {
    const row = document.querySelector(`tr[data-hour="${hour}"]`);
    if (row) {
      row.scrollIntoView({ 
        behavior: 'smooth', 
        block: 'center'
      });
      
      if (highlight) {
        row.classList.add('smart-scroll');
        setTimeout(() => {
          row.classList.remove('smart-scroll');
        }, 2000);
      }
    }
  }
}

// Initialiser l'application
let dashboard;
document.addEventListener('DOMContentLoaded', () => {
  dashboard = new ProductionDashboard();
});

// Fonction globale pour les événements onclick
window.dashboard = dashboard;

// Fonctions de test disponibles dans la console
window.testTimeProgress = (hour, minute) => dashboard?.debugTimeProgress(hour, minute);
window.demoTimeProgress = () => dashboard?.demonstrateTimeProgress();
window.updatePerformances = () => dashboard?.updateHourlyPerformances();
window.getPerformanceSummary = () => dashboard?.getPerformanceSummary();