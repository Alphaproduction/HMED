/**
 * 📚 HISTORY MANAGER v1.0.0
 * Système de capture et archivage automatique des rapports AIC
 * 
 * Fonctionnalités:
 * - Capture automatique du rapport PDF lors de la validation d'une ligne
 * - Stockage localStorage avec métadonnées (date, heure, équipe, production)
 * - Gestion de l'historique avec limite de taille
 * - Export et visualisation des rapports archivés
 */

class HistoryManager {
  constructor() {
    this.storageKey = 'aic_reports_history';
    this.maxReportsInMemory = 100; // Limite pour éviter de saturer localStorage
    this.maxStorageSize = 50 * 1024 * 1024; // 50MB maximum
    
    console.log('📚 [HistoryManager] Initialisation...');
    this.init();
  }
  
  init() {
    // Vérifier si localStorage est disponible
    if (!this.isLocalStorageAvailable()) {
      console.error('❌ [HistoryManager] localStorage non disponible!');
      return;
    }
    
    // Initialiser le stockage si nécessaire
    if (!localStorage.getItem(this.storageKey)) {
      localStorage.setItem(this.storageKey, JSON.stringify([]));
      console.log('✅ [HistoryManager] Stockage initialisé');
    }
    
    // Nettoyer les vieux rapports si nécessaire
    this.cleanOldReports();
    
    console.log('✅ [HistoryManager] Prêt - ' + this.getReportsCount() + ' rapports en mémoire');
  }
  
  /**
   * 📸 Capturer le rapport AIC actuel
   * @param {Object} metadata - Métadonnées de la ligne validée
   * @returns {Promise<Object>} Le rapport capturé
   */
  async captureReport(metadata) {
    console.log('📸 [HistoryManager] Capture du rapport AIC...', metadata);
    
    try {
      // Générer le rapport HTML complet
      const reportHTML = await this.generateReportHTML();
      
      if (!reportHTML) {
        throw new Error('Impossible de générer le contenu du rapport');
      }
      
      // Créer l'objet rapport
      const report = {
        id: this.generateReportId(),
        timestamp: Date.now(),
        date: metadata.date || new Date().toISOString().split('T')[0],
        hour: metadata.hour,
        team: metadata.team,
        produced: metadata.produced || 0,
        compliant: metadata.compliant || 0,
        fabrication_order: metadata.fabrication_order || '',
        batch_number: metadata.batch_number || '',
        htmlContent: reportHTML,
        size: new Blob([reportHTML]).size
      };
      
      // Sauvegarder le rapport
      const saved = await this.saveReport(report);
      
      if (saved) {
        console.log(`✅ [HistoryManager] Rapport capturé: ${report.date} ${report.hour} Équipe ${report.team}`);
        
        // Émettre un événement pour notifier l'UI
        this.emitEvent('report-captured', report);
        
        return report;
      } else {
        throw new Error('Échec de la sauvegarde du rapport');
      }
      
    } catch (error) {
      console.error('❌ [HistoryManager] Erreur capture:', error);
      return null;
    }
  }
  
  /**
   * 📄 Générer le HTML du rapport AIC
   */
  async generateReportHTML() {
    try {
      // Utiliser la méthode existante de génération de rapport
      if (window.dashboard && typeof window.dashboard.generateReportContent === 'function') {
        const reportContent = window.dashboard.generateReportContent();
        
        // Encapsuler dans un document HTML complet
        const fullHTML = `
<!DOCTYPE html>
<html lang="fr">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Rapport AIC - ${new Date().toLocaleString('fr-FR')}</title>
  <link href="https://cdn.jsdelivr.net/npm/@fortawesome/fontawesome-free@6.4.0/css/all.min.css" rel="stylesheet">
  <script src="https://cdn.tailwindcss.com"></script>
  <style>
    body { font-family: Arial, sans-serif; padding: 20px; background: white; }
    @media print { body { padding: 0; } @page { margin: 2cm; } }
    .print\\:bg-blue-600 { background-color: #2563eb !important; }
  </style>
</head>
<body>
  ${reportContent}
</body>
</html>`;
        
        return fullHTML;
      } else {
        console.error('❌ [HistoryManager] Fonction generateReportContent non disponible');
        return null;
      }
    } catch (error) {
      console.error('❌ [HistoryManager] Erreur génération HTML:', error);
      return null;
    }
  }
  
  /**
   * 💾 Sauvegarder un rapport dans localStorage
   */
  async saveReport(report) {
    try {
      const reports = this.getAllReports();
      
      // Vérifier la limite de taille
      const estimatedSize = this.getStorageSize() + report.size;
      if (estimatedSize > this.maxStorageSize) {
        console.warn('⚠️ [HistoryManager] Limite de stockage atteinte, suppression des plus anciens...');
        this.cleanOldReports(10); // Supprimer les 10 plus anciens
      }
      
      // Vérifier la limite de nombre
      if (reports.length >= this.maxReportsInMemory) {
        console.warn('⚠️ [HistoryManager] Limite de rapports atteinte, suppression du plus ancien...');
        reports.shift(); // Supprimer le plus ancien
      }
      
      // Ajouter le nouveau rapport
      reports.push(report);
      
      // Sauvegarder dans localStorage
      localStorage.setItem(this.storageKey, JSON.stringify(reports));
      
      console.log(`💾 [HistoryManager] Rapport sauvegardé: ${report.id} (${this.formatBytes(report.size)})`);
      
      return true;
    } catch (error) {
      console.error('❌ [HistoryManager] Erreur sauvegarde:', error);
      return false;
    }
  }
  
  /**
   * 📋 Récupérer tous les rapports
   */
  getAllReports() {
    try {
      const data = localStorage.getItem(this.storageKey);
      return data ? JSON.parse(data) : [];
    } catch (error) {
      console.error('❌ [HistoryManager] Erreur lecture rapports:', error);
      return [];
    }
  }
  
  /**
   * 🔍 Récupérer un rapport par ID
   */
  getReportById(reportId) {
    const reports = this.getAllReports();
    return reports.find(r => r.id === reportId);
  }
  
  /**
   * 📅 Récupérer les rapports par date
   */
  getReportsByDate(date) {
    const reports = this.getAllReports();
    return reports.filter(r => r.date === date).sort((a, b) => b.timestamp - a.timestamp);
  }
  
  /**
   * 🔢 Compter les rapports
   */
  getReportsCount() {
    return this.getAllReports().length;
  }
  
  /**
   * 📊 Obtenir la taille totale du stockage
   */
  getStorageSize() {
    try {
      const data = localStorage.getItem(this.storageKey) || '[]';
      return new Blob([data]).size;
    } catch (error) {
      return 0;
    }
  }
  
  /**
   * 🗑️ Nettoyer les anciens rapports
   */
  cleanOldReports(count = null) {
    try {
      let reports = this.getAllReports();
      
      if (count) {
        // Supprimer un nombre spécifique de rapports (les plus anciens)
        reports = reports.slice(count);
      } else {
        // Supprimer les rapports de plus de 30 jours
        const thirtyDaysAgo = Date.now() - (30 * 24 * 60 * 60 * 1000);
        reports = reports.filter(r => r.timestamp > thirtyDaysAgo);
      }
      
      localStorage.setItem(this.storageKey, JSON.stringify(reports));
      console.log(`🗑️ [HistoryManager] Nettoyage terminé: ${reports.length} rapports conservés`);
    } catch (error) {
      console.error('❌ [HistoryManager] Erreur nettoyage:', error);
    }
  }
  
  /**
   * 🗑️ Supprimer un rapport par ID
   */
  deleteReport(reportId) {
    try {
      let reports = this.getAllReports();
      const initialLength = reports.length;
      
      reports = reports.filter(r => r.id !== reportId);
      
      if (reports.length < initialLength) {
        localStorage.setItem(this.storageKey, JSON.stringify(reports));
        console.log(`🗑️ [HistoryManager] Rapport supprimé: ${reportId}`);
        this.emitEvent('report-deleted', { reportId });
        return true;
      }
      
      return false;
    } catch (error) {
      console.error('❌ [HistoryManager] Erreur suppression:', error);
      return false;
    }
  }
  
  /**
   * 🗑️ Supprimer tous les rapports
   */
  clearAllReports() {
    try {
      localStorage.setItem(this.storageKey, JSON.stringify([]));
      console.log('🗑️ [HistoryManager] Tous les rapports supprimés');
      this.emitEvent('reports-cleared');
      return true;
    } catch (error) {
      console.error('❌ [HistoryManager] Erreur suppression totale:', error);
      return false;
    }
  }
  
  /**
   * 📥 Télécharger un rapport en HTML
   */
  downloadReport(reportId) {
    const report = this.getReportById(reportId);
    
    if (!report) {
      console.error('❌ [HistoryManager] Rapport introuvable:', reportId);
      return false;
    }
    
    try {
      const blob = new Blob([report.htmlContent], { type: 'text/html' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      
      a.href = url;
      a.download = `Rapport_AIC_${report.date}_${report.hour.replace(':', 'h')}_Equipe${report.team}.html`;
      a.click();
      
      URL.revokeObjectURL(url);
      
      console.log(`📥 [HistoryManager] Rapport téléchargé: ${report.id}`);
      return true;
    } catch (error) {
      console.error('❌ [HistoryManager] Erreur téléchargement:', error);
      return false;
    }
  }
  
  /**
   * 👁️ Ouvrir un rapport dans une nouvelle fenêtre
   */
  viewReport(reportId) {
    const report = this.getReportById(reportId);
    
    if (!report) {
      console.error('❌ [HistoryManager] Rapport introuvable:', reportId);
      return false;
    }
    
    try {
      const newWindow = window.open('', '_blank');
      newWindow.document.write(report.htmlContent);
      newWindow.document.close();
      
      console.log(`👁️ [HistoryManager] Rapport ouvert: ${report.id}`);
      return true;
    } catch (error) {
      console.error('❌ [HistoryManager] Erreur ouverture:', error);
      return false;
    }
  }
  
  /**
   * 🔧 Utilitaires
   */
  generateReportId() {
    return `report_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }
  
  formatBytes(bytes) {
    if (bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  }
  
  isLocalStorageAvailable() {
    try {
      const test = '__localStorage_test__';
      localStorage.setItem(test, test);
      localStorage.removeItem(test);
      return true;
    } catch (error) {
      return false;
    }
  }
  
  /**
   * 📡 Système d'événements
   */
  emitEvent(eventName, data) {
    const event = new CustomEvent(`historymanager:${eventName}`, { detail: data });
    window.dispatchEvent(event);
  }
  
  on(eventName, callback) {
    window.addEventListener(`historymanager:${eventName}`, (e) => callback(e.detail));
  }
}

// Initialiser le HistoryManager globalement
window.historyManager = new HistoryManager();

console.log('✅ [HistoryManager] Module chargé et disponible via window.historyManager');
