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
    this.captureInProgress = new Set(); // Protection contre les doublons
    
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
      // Vérifier si cette ligne correspond aux conditions de capture
      // Équipe 1 : 12h-13h
      // Équipe 2 : 20h-21h
      const shouldCapture = this.shouldCaptureNow(metadata.hour, metadata.team);
      
      if (!shouldCapture) {
        console.log(`ℹ️ [HistoryManager] Ligne ${metadata.hour} Équipe ${metadata.team} ne déclenche pas de capture`);
        return null;
      }
      
      // Protection contre les doublons : créer une clé unique
      const captureKey = `${metadata.date}_${metadata.hour}_${metadata.team}`;
      
      // Vérifier si une capture est déjà en cours pour cette clé
      if (this.captureInProgress.has(captureKey)) {
        console.warn(`⚠️ [HistoryManager] Capture déjà en cours pour ${captureKey}, ignoré`);
        return null;
      }
      
      // Marquer cette capture comme en cours
      this.captureInProgress.add(captureKey);
      console.log(`🎯 [HistoryManager] Déclenchement capture PDF pour ${metadata.hour} Équipe ${metadata.team}`);

      
      // Générer et télécharger le PDF automatiquement
      const pdfBlob = await this.generateAndDownloadPDF(metadata);
      
      if (!pdfBlob) {
        throw new Error('Impossible de générer le PDF du rapport');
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
        pdfBlob: pdfBlob,
        pdfUrl: URL.createObjectURL(pdfBlob),
        size: pdfBlob.size
      };
      
      // Sauvegarder le rapport
      const saved = await this.saveReport(report);
      
      if (saved) {
        console.log(`✅ [HistoryManager] Rapport PDF capturé: ${report.date} ${report.hour} Équipe ${report.team}`);
        
        // Déclencher le téléchargement automatique vers le PC
        this.autoDownloadPDF(report);
        
        // Émettre un événement pour notifier l'UI
        this.emitEvent('report-captured', report);
        
        // Retirer la clé de captureInProgress
        this.captureInProgress.delete(captureKey);
        
        return report;
      } else {
        throw new Error('Échec de la sauvegarde du rapport');
      }
      
    } catch (error) {
      console.error('❌ [HistoryManager] Erreur capture:', error);
      // Retirer la clé même en cas d'erreur
      const captureKey = `${metadata.date}_${metadata.hour}_${metadata.team}`;
      this.captureInProgress.delete(captureKey);
      return null;
    }
  }
  
  /**
   * ⏰ Vérifier si on doit capturer maintenant
   * @param {String} hourRange - Format "12h-13h"
   * @param {String} team - "1" ou "2"
   * @returns {Boolean}
   */
  shouldCaptureNow(hourRange, team) {
    try {
      // Conditions spécifiques :
      // - Équipe 1 : UNIQUEMENT pour 12h-13h
      // - Équipe 2 : UNIQUEMENT pour 20h-21h
      
      console.log(`🔍 [HistoryManager] Vérification: hourRange="${hourRange}" (type: ${typeof hourRange}), team="${team}" (type: ${typeof team})`);
      
      // Convertir en string pour comparaison sûre
      const hourStr = String(hourRange || '');
      const teamStr = String(team || '');
      
      if (teamStr === '1' && hourStr === '12h-13h') {
        console.log('✅ [HistoryManager] Condition validée: Équipe 1, ligne 12h-13h');
        return true;
      }
      
      if (teamStr === '2' && hourStr === '20h-21h') {
        console.log('✅ [HistoryManager] Condition validée: Équipe 2, ligne 20h-21h');
        return true;
      }
      
      console.log(`ℹ️ [HistoryManager] Condition non remplie: Équipe ${teamStr}, ligne ${hourStr}`);
      return false;
      
    } catch (error) {
      console.error('❌ [HistoryManager] Erreur vérification condition:', error);
      return false;
    }
  }
  
  /**
   * 📄 Générer le PDF du rapport AIC SILENCIEUSEMENT (sans téléchargement)
   */
  async generateAndDownloadPDF(metadata) {
    try {
      console.log('🔇 [HistoryManager] Génération PDF silencieuse...');
      
      // Ouvrir le modal du rapport AIC si pas déjà ouvert
      const reportModal = document.getElementById('reportModal');
      const wasHidden = reportModal ? reportModal.classList.contains('hidden') : true;
      
      if (wasHidden) {
        // Générer le rapport
        if (window.dashboard && typeof window.dashboard.generateAICReport === 'function') {
          await window.dashboard.generateAICReport();
          console.log('✅ [HistoryManager] Rapport AIC généré');
        } else {
          throw new Error('Fonction generateAICReport non disponible');
        }
        
        // Attendre que le rapport soit complètement généré
        await new Promise(resolve => setTimeout(resolve, 2000));
      }
      
      // Récupérer le contenu du rapport
      const reportContent = document.getElementById('reportContent');
      if (!reportContent) {
        throw new Error('Contenu du rapport non trouvé');
      }
      
      console.log('📊 [HistoryManager] Capture du graphique...');
      
      // Capturer le graphique Chart.js comme image
      let chartImageDataURL = null;
      const chartCanvas = document.getElementById('reportProductionChart');
      
      if (chartCanvas) {
        try {
          chartImageDataURL = chartCanvas.toDataURL('image/png', 1.0);
          console.log('✅ [HistoryManager] Graphique capturé');
        } catch (error) {
          console.warn('⚠️ [HistoryManager] Erreur capture graphique:', error);
        }
      }
      
      // Cloner le contenu pour ne pas affecter le DOM
      const contentClone = reportContent.cloneNode(true);
      
      // Remplacer le canvas par l'image dans le clone
      if (chartImageDataURL) {
        const clonedCanvas = contentClone.querySelector('#reportProductionChart');
        if (clonedCanvas) {
          const imgElement = document.createElement('img');
          imgElement.src = chartImageDataURL;
          imgElement.style.width = '100%';
          imgElement.style.height = 'auto';
          imgElement.alt = 'Graphique Production';
          clonedCanvas.parentNode.replaceChild(imgElement, clonedCanvas);
          console.log('✅ [HistoryManager] Canvas remplacé par image');
        }
      }
      
      console.log('📄 [HistoryManager] Génération PDF avec html2pdf...');
      
      // Générer le PDF avec html2pdf (SANS téléchargement automatique)
      const opt = {
        margin: 10,
        filename: `Rapport_AIC_${metadata.date}_${metadata.hour}_Equipe${metadata.team}.pdf`,
        image: { type: 'jpeg', quality: 0.98 },
        html2canvas: { 
          scale: 2,
          useCORS: true,
          logging: false
        },
        jsPDF: { 
          unit: 'mm', 
          format: 'a4', 
          orientation: 'portrait' 
        }
      };
      
      // Générer le PDF comme Blob (SANS déclencher de téléchargement)
      // Utiliser .output('blob') au lieu de .outputPdf('blob') pour éviter téléchargement automatique
      const worker = html2pdf().from(contentClone).set(opt);
      const pdfBlob = await worker.output('blob');
      
      console.log(`✅ [HistoryManager] PDF généré en mémoire (${(pdfBlob.size / 1024).toFixed(2)} KB)`);
      
      // Fermer le modal si on l'avait ouvert
      if (wasHidden && reportModal) {
        reportModal.classList.add('hidden');
        console.log('🔒 [HistoryManager] Modal fermé');
      }
      
      return pdfBlob;
      
    } catch (error) {
      console.error('❌ [HistoryManager] Erreur génération PDF:', error);
      return null;
    }
  }
  
  /**
   * 📥 Télécharger automatiquement le PDF vers le PC
   */
  autoDownloadPDF(report) {
    try {
      // Créer un lien de téléchargement
      const a = document.createElement('a');
      a.href = report.pdfUrl;
      a.download = `Rapport_AIC_${report.date}_${report.hour.replace(/:/g, 'h')}_Equipe${report.team}.pdf`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      
      console.log('📥 [HistoryManager] PDF téléchargé automatiquement vers le PC');
    } catch (error) {
      console.error('❌ [HistoryManager] Erreur téléchargement auto:', error);
    }
  }
  
  /**
   * 💾 Sauvegarder un rapport dans localStorage
   */
  async saveReport(report) {
    try {
      const reports = this.getAllReports();
      
      // Convertir le Blob PDF en base64 pour localStorage
      if (report.pdfBlob) {
        const pdfBase64 = await this.blobToBase64(report.pdfBlob);
        report.pdfDataUrl = pdfBase64;
        delete report.pdfBlob; // Ne pas stocker le Blob directement
        delete report.pdfUrl; // Ne pas stocker l'URL Object
      }
      
      // Vérifier la limite de taille
      const reportSize = new Blob([JSON.stringify(report)]).size;
      const estimatedSize = this.getStorageSize() + reportSize;
      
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
      
      console.log(`💾 [HistoryManager] Rapport PDF sauvegardé: ${report.id} (${this.formatBytes(report.size)})`);
      
      return true;
    } catch (error) {
      console.error('❌ [HistoryManager] Erreur sauvegarde:', error);
      
      // Si erreur de quota dépassé, supprimer des anciens et réessayer
      if (error.name === 'QuotaExceededError') {
        console.warn('⚠️ [HistoryManager] Quota localStorage dépassé, suppression forcée...');
        this.cleanOldReports(20);
        
        // Réessayer une fois
        try {
          const reports = this.getAllReports();
          reports.push(report);
          localStorage.setItem(this.storageKey, JSON.stringify(reports));
          return true;
        } catch (retryError) {
          console.error('❌ [HistoryManager] Échec après nettoyage:', retryError);
          return false;
        }
      }
      
      return false;
    }
  }
  
  /**
   * 🔄 Convertir un Blob en base64
   */
  async blobToBase64(blob) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(reader.result);
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });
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
   * 📥 Télécharger un rapport PDF
   */
  downloadReport(reportId) {
    const report = this.getReportById(reportId);
    
    if (!report) {
      console.error('❌ [HistoryManager] Rapport introuvable:', reportId);
      return false;
    }
    
    try {
      const a = document.createElement('a');
      a.href = report.pdfUrl || report.pdfDataUrl;
      a.download = `Rapport_AIC_${report.date}_${report.hour.replace(':', 'h')}_Equipe${report.team}.pdf`;
      a.click();
      
      console.log(`📥 [HistoryManager] Rapport PDF téléchargé: ${report.id}`);
      return true;
    } catch (error) {
      console.error('❌ [HistoryManager] Erreur téléchargement:', error);
      return false;
    }
  }
  
  /**
   * 👁️ Ouvrir un rapport PDF dans une nouvelle fenêtre
   */
  viewReport(reportId) {
    const report = this.getReportById(reportId);
    
    if (!report) {
      console.error('❌ [HistoryManager] Rapport introuvable:', reportId);
      return false;
    }
    
    try {
      // Ouvrir le PDF dans une nouvelle fenêtre
      window.open(report.pdfUrl || report.pdfDataUrl, '_blank');
      
      console.log(`👁️ [HistoryManager] Rapport PDF ouvert: ${report.id}`);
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
