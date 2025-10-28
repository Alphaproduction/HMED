/**
 * 📚 HISTORY UI v1.0.0
 * Interface utilisateur pour la gestion de l'historique des rapports AIC
 */

class HistoryUI {
  constructor() {
    this.modal = null;
    this.historyContent = null;
    this.historyCount = null;
    this.storageSize = null;
    
    console.log('🎨 [HistoryUI] Initialisation...');
    this.init();
  }
  
  init() {
    // Attendre que le DOM soit chargé
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', () => this.setupUI());
    } else {
      this.setupUI();
    }
  }
  
  setupUI() {
    // Récupérer les éléments DOM
    this.modal = document.getElementById('historyModal');
    this.historyContent = document.getElementById('historyContent');
    this.historyCount = document.getElementById('historyCount');
    this.storageSize = document.getElementById('historyStorageSize');
    
    if (!this.modal || !this.historyContent) {
      console.error('❌ [HistoryUI] Éléments DOM introuvables');
      return;
    }
    
    // Attacher les event listeners
    this.attachEventListeners();
    
    // Écouter les événements du HistoryManager
    this.listenToHistoryEvents();
    
    console.log('✅ [HistoryUI] Interface prête');
  }
  
  attachEventListeners() {
    // Bouton d'ouverture de l'historique
    const historyBtn = document.getElementById('historyBtn');
    if (historyBtn) {
      historyBtn.addEventListener('click', () => this.openModal());
    }
    
    // Bouton de fermeture
    const closeBtn = document.getElementById('closeHistoryModal');
    if (closeBtn) {
      closeBtn.addEventListener('click', () => this.closeModal());
    }
    
    // Fermer en cliquant sur le fond
    this.modal.addEventListener('click', (e) => {
      if (e.target === this.modal) {
        this.closeModal();
      }
    });
    
    // Bouton d'actualisation
    const refreshBtn = document.getElementById('refreshHistoryBtn');
    if (refreshBtn) {
      refreshBtn.addEventListener('click', () => this.refreshList());
    }
    
    // Bouton d'effacement total
    const clearBtn = document.getElementById('clearHistoryBtn');
    if (clearBtn) {
      clearBtn.addEventListener('click', () => this.clearAll());
    }
  }
  
  listenToHistoryEvents() {
    // Écouter les nouveaux rapports capturés
    window.historyManager.on('report-captured', (report) => {
      console.log('📚 [HistoryUI] Nouveau rapport capturé:', report.id);
      
      // Afficher une notification
      this.showNotification(`✅ Rapport capturé: ${report.date} ${report.hour} Équipe ${report.team}`);
      
      // Rafraîchir la liste si le modal est ouvert
      if (!this.modal.classList.contains('hidden')) {
        this.refreshList();
      }
    });
    
    // Écouter les suppressions
    window.historyManager.on('report-deleted', (data) => {
      console.log('📚 [HistoryUI] Rapport supprimé:', data.reportId);
      this.refreshList();
    });
    
    // Écouter l'effacement complet
    window.historyManager.on('reports-cleared', () => {
      console.log('📚 [HistoryUI] Tous les rapports supprimés');
      this.refreshList();
    });
  }
  
  /**
   * 🔓 Ouvrir le modal
   */
  openModal() {
    this.modal.classList.remove('hidden');
    this.refreshList();
    console.log('🔓 [HistoryUI] Modal ouvert');
  }
  
  /**
   * 🔒 Fermer le modal
   */
  closeModal() {
    this.modal.classList.add('hidden');
    console.log('🔒 [HistoryUI] Modal fermé');
  }
  
  /**
   * 🔄 Rafraîchir la liste des rapports
   */
  refreshList() {
    if (!window.historyManager) {
      console.error('❌ [HistoryUI] HistoryManager non disponible');
      return;
    }
    
    const reports = window.historyManager.getAllReports();
    const count = reports.length;
    const storageSize = window.historyManager.getStorageSize();
    
    // Mettre à jour le compteur
    if (this.historyCount) {
      this.historyCount.textContent = `${count} rapport${count > 1 ? 's' : ''}`;
    }
    
    // Mettre à jour la taille de stockage
    if (this.storageSize) {
      this.storageSize.textContent = `Taille: ${window.historyManager.formatBytes(storageSize)}`;
    }
    
    // Afficher les rapports
    this.renderReportsList(reports);
    
    console.log(`🔄 [HistoryUI] Liste actualisée: ${count} rapports`);
  }
  
  /**
   * 🎨 Afficher la liste des rapports
   */
  renderReportsList(reports) {
    if (!this.historyContent) return;
    
    // Si aucun rapport
    if (reports.length === 0) {
      this.historyContent.innerHTML = `
        <div class="text-center py-12 text-gray-500">
          <i class="fas fa-file-archive text-6xl mb-4 opacity-20"></i>
          <p class="text-lg font-medium">Aucun rapport archivé</p>
          <p class="text-sm mt-2">Les rapports seront automatiquement capturés lors de la validation des lignes horaires</p>
        </div>
      `;
      return;
    }
    
    // Grouper les rapports par date
    const reportsByDate = this.groupReportsByDate(reports);
    
    // Générer le HTML
    let html = '';
    
    for (const [date, dateReports] of Object.entries(reportsByDate)) {
      const formattedDate = this.formatDate(date);
      
      html += `
        <div class="mb-6">
          <h4 class="text-lg font-semibold text-gray-700 mb-3 flex items-center gap-2">
            <i class="fas fa-calendar-alt text-teal-500"></i>
            ${formattedDate}
            <span class="text-sm font-normal text-gray-500">(${dateReports.length} rapport${dateReports.length > 1 ? 's' : ''})</span>
          </h4>
          
          <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
      `;
      
      // Trier par timestamp décroissant (plus récent en premier)
      dateReports.sort((a, b) => b.timestamp - a.timestamp);
      
      for (const report of dateReports) {
        html += this.renderReportCard(report);
      }
      
      html += `
          </div>
        </div>
      `;
    }
    
    this.historyContent.innerHTML = html;
    
    // Attacher les event listeners aux boutons
    this.attachReportActions();
  }
  
  /**
   * 🎨 Générer la carte d'un rapport
   */
  renderReportCard(report) {
    const timestamp = new Date(report.timestamp).toLocaleString('fr-FR', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit'
    });
    
    return `
      <div class="bg-white rounded-lg shadow-md border border-gray-200 p-4 hover:shadow-lg transition-all">
        <div class="flex items-start justify-between mb-3">
          <div class="flex-1">
            <h5 class="font-semibold text-gray-800 flex items-center gap-2">
              <i class="fas fa-clock text-blue-500"></i>
              ${report.hour}
              <span class="bg-${report.team === '1' ? 'green' : 'orange'}-100 text-${report.team === '1' ? 'green' : 'orange'}-700 px-2 py-0.5 rounded text-xs font-medium">
                Équipe ${report.team}
              </span>
            </h5>
            <p class="text-xs text-gray-500 mt-1">Capturé à ${timestamp}</p>
          </div>
          <button onclick="historyUI.deleteReport('${report.id}')" 
                  class="text-red-500 hover:text-red-700 p-1"
                  title="Supprimer ce rapport">
            <i class="fas fa-trash"></i>
          </button>
        </div>
        
        <div class="grid grid-cols-2 gap-2 mb-3 text-sm">
          <div class="flex items-center gap-2">
            <i class="fas fa-boxes text-purple-500"></i>
            <span class="text-gray-600">Produit:</span>
            <span class="font-semibold text-gray-800">${report.produced || 0}</span>
          </div>
          <div class="flex items-center gap-2">
            <i class="fas fa-check-circle text-green-500"></i>
            <span class="text-gray-600">Conforme:</span>
            <span class="font-semibold text-gray-800">${report.compliant || 0}</span>
          </div>
        </div>
        
        ${report.fabrication_order ? `
          <div class="text-xs text-gray-600 mb-2">
            <i class="fas fa-clipboard-list mr-1"></i>
            OF: ${report.fabrication_order}
            ${report.batch_number ? `| Lot: ${report.batch_number}` : ''}
          </div>
        ` : ''}
        
        <div class="flex gap-2 mt-3">
          <button onclick="historyUI.viewReport('${report.id}')" 
                  class="flex-1 bg-blue-500 hover:bg-blue-600 text-white px-3 py-2 rounded text-sm flex items-center justify-center gap-2 transition-all">
            <i class="fas fa-eye"></i>
            Visualiser
          </button>
          <button onclick="historyUI.downloadReport('${report.id}')" 
                  class="flex-1 bg-green-500 hover:bg-green-600 text-white px-3 py-2 rounded text-sm flex items-center justify-center gap-2 transition-all">
            <i class="fas fa-download"></i>
            Télécharger
          </button>
        </div>
        
        <div class="text-xs text-gray-400 mt-2 text-right">
          ${window.historyManager.formatBytes(report.size)}
        </div>
      </div>
    `;
  }
  
  /**
   * 📊 Grouper les rapports par date
   */
  groupReportsByDate(reports) {
    const grouped = {};
    
    for (const report of reports) {
      if (!grouped[report.date]) {
        grouped[report.date] = [];
      }
      grouped[report.date].push(report);
    }
    
    // Trier les dates en ordre décroissant
    const sortedGrouped = {};
    Object.keys(grouped)
      .sort((a, b) => new Date(b) - new Date(a))
      .forEach(key => {
        sortedGrouped[key] = grouped[key];
      });
    
    return sortedGrouped;
  }
  
  /**
   * 📅 Formater une date
   */
  formatDate(dateStr) {
    const date = new Date(dateStr);
    const today = new Date();
    const yesterday = new Date(today);
    yesterday.setDate(yesterday.getDate() - 1);
    
    if (dateStr === today.toISOString().split('T')[0]) {
      return "Aujourd'hui";
    } else if (dateStr === yesterday.toISOString().split('T')[0]) {
      return "Hier";
    } else {
      return date.toLocaleDateString('fr-FR', {
        weekday: 'long',
        year: 'numeric',
        month: 'long',
        day: 'numeric'
      });
    }
  }
  
  /**
   * 🔗 Attacher les actions des rapports
   */
  attachReportActions() {
    // Les actions sont gérées via onclick dans le HTML
    // Exposer les méthodes globalement
    window.historyUI = this;
  }
  
  /**
   * 👁️ Visualiser un rapport
   */
  viewReport(reportId) {
    if (window.historyManager) {
      window.historyManager.viewReport(reportId);
    }
  }
  
  /**
   * 📥 Télécharger un rapport
   */
  downloadReport(reportId) {
    if (window.historyManager) {
      window.historyManager.downloadReport(reportId);
    }
  }
  
  /**
   * 🗑️ Supprimer un rapport
   */
  deleteReport(reportId) {
    if (!confirm('Êtes-vous sûr de vouloir supprimer ce rapport ?')) {
      return;
    }
    
    if (window.historyManager) {
      const success = window.historyManager.deleteReport(reportId);
      if (success) {
        this.showNotification('✅ Rapport supprimé');
      }
    }
  }
  
  /**
   * 🗑️ Effacer tous les rapports
   */
  clearAll() {
    const count = window.historyManager ? window.historyManager.getReportsCount() : 0;
    
    if (!confirm(`Êtes-vous sûr de vouloir supprimer tous les ${count} rapports ?\n\nCette action est irréversible !`)) {
      return;
    }
    
    if (window.historyManager) {
      const success = window.historyManager.clearAllReports();
      if (success) {
        this.showNotification('✅ Tous les rapports ont été supprimés');
      }
    }
  }
  
  /**
   * 📢 Afficher une notification
   */
  showNotification(message) {
    // Utiliser le système de notification existant du dashboard si disponible
    if (window.dashboard && typeof window.dashboard.showSuccess === 'function') {
      window.dashboard.showSuccess(message);
    } else {
      // Fallback: notification simple
      console.log('📢 [HistoryUI]', message);
      
      // Créer une notification visuelle temporaire
      const notification = document.createElement('div');
      notification.className = 'fixed top-4 right-4 bg-teal-500 text-white px-6 py-3 rounded-lg shadow-lg z-50 animate-fade-in';
      notification.innerHTML = `
        <div class="flex items-center gap-2">
          <i class="fas fa-check-circle"></i>
          <span>${message}</span>
        </div>
      `;
      
      document.body.appendChild(notification);
      
      setTimeout(() => {
        notification.classList.add('animate-fade-out');
        setTimeout(() => notification.remove(), 300);
      }, 3000);
    }
  }
}

// Initialiser l'interface utilisateur
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', () => {
    window.historyUI = new HistoryUI();
    console.log('✅ [HistoryUI] Module chargé et disponible via window.historyUI');
  });
} else {
  window.historyUI = new HistoryUI();
  console.log('✅ [HistoryUI] Module chargé et disponible via window.historyUI');
}
