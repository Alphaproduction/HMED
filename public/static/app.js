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
        <span class="font-medium">${data.quantity_produced || 0}</span>
      </td>
      <td class="px-4 py-3">
        <span class="text-green-600">${data.quantity_compliant || 0}</span>
      </td>
      <td class="px-4 py-3">
        <span class="text-red-600 font-medium">${(data.quantity_produced || 0) - (data.quantity_compliant || 0)}</span>
      </td>
      <td class="px-4 py-3">
        <span class="text-orange-600 font-medium">${Math.round(downtime)} min</span>
        ${isBreakTime ? '<i class="fas fa-coffee text-yellow-500 ml-2" title="Pause prévue"></i>' : ''}
      </td>
      <td class="px-4 py-3 max-w-xs">
        <span class="text-sm text-gray-600 truncate">${data.operator_comment || ''}</span>
      </td>
      <td class="px-4 py-3">
        <button onclick="dashboard.editRow(${data.id}, '${data.hour}', ${data.team_number}, ${data.quantity_produced || 0}, ${data.quantity_compliant || 0}, '${(data.operator_comment || '').replace(/'/g, "\\'")}')}" 
                class="text-blue-500 hover:text-blue-700 mr-2">
          <i class="fas fa-edit"></i>
        </button>
        ${downtime > 10 ? `<button onclick="dashboard.generateSuggestion(${downtime}, '${(data.operator_comment || '').replace(/'/g, "\\'")}', '${data.hour}')" 
                class="text-purple-500 hover:text-purple-700">
          <i class="fas fa-lightbulb"></i>
        </button>` : ''}
      </td>
    `;
    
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
  
  editRow(id, hour, team, produced, compliant, comment) {
    this.editingId = id;
    
    document.getElementById('editQuantityProduced').value = produced;
    document.getElementById('editQuantityCompliant').value = compliant;
    document.getElementById('editComment').value = comment;
    
    this.showEditModal();
  }
  
  async saveEdit() {
    const produced = parseInt(document.getElementById('editQuantityProduced').value) || 0;
    const compliant = parseInt(document.getElementById('editQuantityCompliant').value) || 0;
    const comment = document.getElementById('editComment').value || '';
    
    if (compliant > produced) {
      alert('La quantité conforme ne peut pas être supérieure à la quantité produite.');
      return;
    }
    
    try {
      const response = await fetch(`/api/production/${this.editingId}`, {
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
        this.hideEditModal();
        this.loadProductionData();
      } else {
        throw new Error('Erreur lors de la sauvegarde');
      }
    } catch (error) {
      console.error('Erreur:', error);
      alert('Erreur lors de la sauvegarde des données');
    }
  }
  
  async generateSuggestion(downtimeMinutes, comment, hour) {
    const container = document.getElementById('aiSuggestions');
    if (!container) return;
    
    container.innerHTML = '<div class="text-center py-4"><i class="fas fa-spinner fa-spin text-blue-500"></i> Génération de suggestions...</div>';
    
    try {
      const response = await fetch('/api/ai-suggestions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          downtime_minutes: downtimeMinutes,
          comment: comment,
          context: `Heure: ${hour}, Production cosmétique`
        })
      });
      
      const result = await response.json();
      
      if (result.success) {
        container.innerHTML = `
          <div class="bg-blue-50 p-4 rounded-lg">
            <h4 class="font-semibold text-blue-800 mb-2">
              <i class="fas fa-robot mr-2"></i>
              Analyse IA pour l'arrêt de ${hour}
            </h4>
            <div class="text-sm text-blue-700 whitespace-pre-line">${result.suggestion}</div>
            <div class="mt-3 pt-3 border-t border-blue-200">
              <button onclick="dashboard.discussSuggestion()" class="text-blue-600 hover:text-blue-800 text-sm font-medium">
                <i class="fas fa-comments mr-1"></i>
                Discuter avec l'équipe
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
        <div class="text-red-600 text-sm">
          <i class="fas fa-exclamation-triangle mr-2"></i>
          Erreur lors de la génération des suggestions
        </div>
      `;
    }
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