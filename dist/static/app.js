// Application de Tableau de Production Cosmétique
class ProductionDashboard {
  constructor() {
    this.currentDate = new Date().toISOString().split('T')[0];
    this.currentTeam = 'all';
    this.chart = null;
    this.editingId = null;
    
    this.init();
  }
  
  init() {
    this.setupEventListeners();
    this.loadInitialData();
    this.updateDateDisplay();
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
    
    // Équipe 1: 05:00 - 13:00
    for (let h = 5; h <= 12; h++) {
      hours.push({
        hour: String(h).padStart(2, '0') + ':00',
        team: 1
      });
    }
    
    // Équipe 2: 13:00 - 21:00
    for (let h = 13; h <= 20; h++) {
      hours.push({
        hour: String(h).padStart(2, '0') + ':00',
        team: 2
      });
    }
    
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
    
    row.innerHTML = `
      <td class="px-4 py-3 font-medium ${isBreakTime ? 'bg-yellow-50' : ''}">${data.hour}</td>
      <td class="px-4 py-3">
        <span class="px-2 py-1 rounded text-xs ${data.team_number === 1 ? 'bg-blue-100 text-blue-800' : 'bg-green-100 text-green-800'}">
          Équipe ${data.team_number}
        </span>
      </td>
      <td class="px-4 py-3">
        <input type="number" 
               value="${data.quantity_produced || 0}" 
               min="0" 
               class="w-20 px-2 py-1 border rounded text-center font-medium production-input"
               data-field="quantity_produced"
               data-id="${data.id || ''}"
               placeholder="0">
      </td>
      <td class="px-4 py-3">
        <input type="number" 
               value="${data.quantity_compliant || 0}" 
               min="0" 
               class="w-20 px-2 py-1 border rounded text-center text-green-600 compliant-input"
               data-field="quantity_compliant"
               data-id="${data.id || ''}"
               placeholder="0">
      </td>
      <td class="px-4 py-3">
        <span class="text-red-600 font-medium rejects-display">${(data.quantity_produced || 0) - (data.quantity_compliant || 0)}</span>
      </td>
      <td class="px-4 py-3">
        <span class="text-orange-600 font-medium downtime-display">${Math.round(downtime)} min</span>
        ${isBreakTime ? '<i class="fas fa-coffee text-yellow-500 ml-2" title="Pause prévue"></i>' : ''}
      </td>
      <td class="px-4 py-3 max-w-xs">
        <input type="text" 
               value="${data.operator_comment || ''}" 
               class="w-full px-2 py-1 border rounded text-sm comment-input"
               data-field="operator_comment"
               data-id="${data.id || ''}"
               placeholder="Commentaire...">
      </td>
      <td class="px-4 py-3">
        <div class="flex items-center gap-2">
          <button onclick="dashboard.saveRowData('${data.id || ''}', '${data.hour}', ${data.team_number})" 
                  class="text-green-500 hover:text-green-700 save-btn" title="Sauvegarder">
            <i class="fas fa-save"></i>
          </button>
          ${downtime > 10 ? `<button onclick="dashboard.generateSuggestion(${downtime}, '${(data.operator_comment || '').replace(/'/g, "\\'")}', '${data.hour}')" 
                  class="text-purple-500 hover:text-purple-700" title="Suggestions IA">
            <i class="fas fa-lightbulb"></i>
          </button>` : ''}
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
        
        if (!isAutoSave) {
          // Mise à jour des KPIs et graphiques
          this.updateKPIsFromTable();
          this.loadTopDowntimes();
        }
        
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
  
  async generateSuggestion(downtimeMinutes, comment, hour) {
    const container = document.getElementById('aiSuggestions');
    if (!container) return;
    
    container.innerHTML = `
      <div class="text-center py-4">
        <i class="fas fa-robot fa-spin text-blue-500 text-2xl mb-2"></i>
        <p class="text-blue-600">Analyse IA en cours...</p>
      </div>
    `;
    
    try {
      const response = await fetch('/api/ai-suggestions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          downtime_minutes: downtimeMinutes,
          comment: comment,
          hour: hour,
          context: `Production cosmétique - Équipe de ${hour}`
        })
      });
      
      const result = await response.json();
      
      if (result.success) {
        // Déterminer la source et l'icône
        const isAI = result.source === 'ai';
        const sourceIcon = isAI ? 'fas fa-robot' : 'fas fa-brain';
        const sourceText = isAI ? 'Analyse IA - Arrêt de Production' : 'Analyse Expert - Arrêt de Production';
        const sourceColor = isAI ? 'text-blue-800' : 'text-purple-800';
        const badgeColor = isAI ? 'bg-blue-100 text-blue-800' : 'bg-purple-100 text-purple-800';
        const badgeText = isAI ? 'IA Cloudflare' : 'Système Expert';
        
        // Affichage selon le format demandé
        container.innerHTML = `
          <div class="bg-gradient-to-r from-blue-50 to-purple-50 p-4 rounded-lg border border-blue-200">
            <div class="flex items-center justify-between mb-3">
              <div class="flex items-center">
                <i class="${sourceIcon} text-blue-600 text-xl mr-2"></i>
                <h4 class="font-bold ${sourceColor}">${sourceText}</h4>
              </div>
              <span class="px-2 py-1 rounded text-xs font-medium ${badgeColor}">
                ${badgeText}
              </span>
            </div>
            
            <div class="bg-white p-4 rounded-lg shadow-sm mb-4">
              <div class="flex items-center mb-2">
                <span class="bg-red-100 text-red-800 px-2 py-1 rounded text-sm font-medium">
                  ARRÊT : ${result.duration} minutes (${result.timeRange})
                </span>
              </div>
              <p class="text-sm text-gray-600 italic">
                Commentaire opérateur : "${result.operatorComment}"
              </p>
            </div>

            <div class="space-y-3">
              ${this.formatAISuggestion(result.suggestion)}
            </div>
            
            ${!isAI ? `
            <div class="mt-3 p-3 bg-yellow-50 border border-yellow-200 rounded-lg">
              <div class="flex items-start">
                <i class="fas fa-info-circle text-yellow-600 mt-1 mr-2"></i>
                <div class="text-sm text-yellow-700">
                  <p class="font-medium">Mode Développement</p>
                  <p>Suggestions basées sur la base de connaissances expert. En production, l'IA Cloudflare générera des analyses plus précises.</p>
                </div>
              </div>
            </div>
            ` : ''}
            
            <div class="mt-4 pt-3 border-t border-blue-200 flex gap-2">
              <button onclick="dashboard.discussSuggestion()" 
                      class="flex-1 bg-blue-500 text-white px-3 py-2 rounded hover:bg-blue-600 text-sm font-medium">
                <i class="fas fa-comments mr-1"></i>
                Discuter avec l'équipe
              </button>
              <button onclick="dashboard.saveAction('${hour}', ${downtimeMinutes})" 
                      class="flex-1 bg-green-500 text-white px-3 py-2 rounded hover:bg-green-600 text-sm font-medium">
                <i class="fas fa-check mr-1"></i>
                Action réalisée
              </button>
            </div>
          </div>
        `;
      } else {
        throw new Error(result.error);
      }
    } catch (error) {
      console.error('Erreur génération IA:', error);
      container.innerHTML = `
        <div class="bg-red-50 border border-red-200 p-4 rounded-lg">
          <div class="flex items-center text-red-600">
            <i class="fas fa-exclamation-triangle mr-2"></i>
            <span class="font-medium">Erreur lors de la génération des suggestions</span>
          </div>
          <p class="text-red-500 text-sm mt-1">Veuillez réessayer dans quelques instants.</p>
        </div>
      `;
    }
  }
  
  formatAISuggestion(suggestion) {
    // Parser la suggestion pour extraire les différentes parties
    const lines = suggestion.split('\n').filter(line => line.trim());
    let formattedHTML = '';
    
    lines.forEach(line => {
      const trimmedLine = line.trim();
      
      if (trimmedLine.includes('CAUSE PROBABLE')) {
        const cause = trimmedLine.replace(/.*CAUSE PROBABLE\s*:?\s*/i, '');
        formattedHTML += `
          <div class="bg-orange-50 border-l-4 border-orange-400 p-3 rounded">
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
          <div class="bg-blue-50 border-l-4 border-blue-400 p-3 rounded">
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
          <div class="bg-green-50 border-l-4 border-green-400 p-3 rounded">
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
    
    // Si le formatage automatique n'a pas fonctionné, afficher le texte brut mais stylé
    if (!formattedHTML) {
      formattedHTML = `
        <div class="bg-gray-50 border border-gray-200 p-4 rounded">
          <div class="flex items-start">
            <i class="fas fa-info-circle text-gray-600 mt-1 mr-2"></i>
            <div class="text-gray-700 whitespace-pre-line">${suggestion}</div>
          </div>
        </div>
      `;
    }
    
    return formattedHTML;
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
    
    // Supprimer automatiquement après 5 secondes
    setTimeout(() => {
      if (notification.parentElement) {
        notification.remove();
      }
    }, 5000);
  }
}

// Initialiser l'application
let dashboard;
document.addEventListener('DOMContentLoaded', () => {
  dashboard = new ProductionDashboard();
});

// Fonction globale pour les événements onclick
window.dashboard = dashboard;