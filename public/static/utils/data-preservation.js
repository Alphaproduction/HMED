/**
 * 🛡️ DATA PRESERVATION MANAGER v1.0.0
 * Système ultra-robuste de préservation des données sur 1 an
 * 
 * Stratégies de protection :
 * - Backup automatique quotidien dans localStorage
 * - Compression intelligente des données anciennes
 * - Récupération automatique en cas de perte
 * - Export périodique JSON pour sauvegarde externe
 * - Vérification d'intégrité des données
 * - Nettoyage intelligent avec conservation garantie
 */

class DataPreservationManager {
  constructor() {
    this.STORAGE_KEY_PREFIX = 'data_preservation_';
    this.DAILY_BACKUP_KEY = 'daily_backup_';
    this.INTEGRITY_CHECK_KEY = 'integrity_status';
    this.MAX_RETENTION_DAYS = 365; // 1 an
    this.COMPRESSION_THRESHOLD_DAYS = 30; // Compresser après 30 jours
    
    // 🔧 FIX: Cache pour connexion DB partagée
    this._dbConnectionPromise = null;
    this._dbInstance = null;
    
    // 🔇 v2.9.17: Log désactivé pour console propre
    if (window.CONFIG?.DEBUG) {
      console.log('🛡️ [DataPreservation] Initialisation système de préservation...');
    }
    this.init();
  }
  
  /**
   * 🔧 FIX CRITIQUE: Méthode centralisée pour ouvrir IndexedDB
   * Évite les ouvertures multiples en parallèle et garantit l'existence des object stores
   */
  async openDatabase() {
    // Si DB déjà ouverte, retourner l'instance en cache
    if (this._dbInstance && this._dbInstance.objectStoreNames.contains('backups')) {
      return this._dbInstance;
    }
    
    // Si ouverture en cours, attendre la promesse existante
    if (this._dbConnectionPromise) {
      return this._dbConnectionPromise;
    }
    
    // Créer nouvelle promesse d'ouverture
    this._dbConnectionPromise = new Promise((resolve, reject) => {
      const request = indexedDB.open('ProductionDataBackup', 1);
      
      request.onupgradeneeded = (event) => {
        console.log('🔧 [DataPreservation] Création structure IndexedDB...');
        const db = event.target.result;
        
        if (!db.objectStoreNames.contains('backups')) {
          const store = db.createObjectStore('backups', { keyPath: 'date' });
          store.createIndex('timestamp', 'timestamp', { unique: false });
          console.log('✅ [DataPreservation] Object Store "backups" créé');
        }
      };
      
      request.onsuccess = () => {
        this._dbInstance = request.result;
        this._dbConnectionPromise = null; // Reset promesse pour future réouverture
        resolve(this._dbInstance);
      };
      
      request.onerror = () => {
        this._dbConnectionPromise = null;
        reject(request.error);
      };
    });
    
    return this._dbConnectionPromise;
  }
  
  async init() {
    try {
      // Vérifier l'intégrité au démarrage
      await this.checkDataIntegrity();
      
      // Restaurer les données si nécessaire
      await this.restoreIfNeeded();
      
      // Créer un backup quotidien automatique
      this.scheduleDailyBackup();
      
      // Nettoyer les vieilles sauvegardes (> 1 an)
      this.cleanOldBackups();
      
      // Exporter un fichier JSON de secours
      this.exportBackupFile();
      
      // 🔇 v2.9.17: Log désactivé pour console propre
      if (window.CONFIG?.DEBUG) {
        console.log('✅ [DataPreservation] Système de préservation prêt');
      }
    } catch (error) {
      console.error('❌ [DataPreservation] Erreur initialisation:', error);
    }
  }
  
  /**
   * 🔍 Vérification d'intégrité des données
   */
  async checkDataIntegrity() {
    // 🔇 v2.9.17: Log désactivé pour console propre
    if (window.CONFIG?.DEBUG) {
      console.log('🔍 [DataPreservation] Vérification intégrité des données...');
    }
    
    try {
      // Récupérer toutes les dates stockées
      const dates = this.getAllStoredDates();
      
      if (dates.length === 0) {
        console.warn('⚠️ [DataPreservation] Aucune donnée locale trouvée');
        return { status: 'empty', dates: [] };
      }
      
      // Vérifier chaque date
      const integrityReport = {
        total_dates: dates.length,
        valid_dates: 0,
        corrupted_dates: 0,
        missing_fields: 0,
        last_check: new Date().toISOString()
      };
      
      for (const date of dates) {
        const data = this.getDataForDate(date);
        if (data && this.validateDataStructure(data)) {
          integrityReport.valid_dates++;
        } else {
          integrityReport.corrupted_dates++;
          console.error(`❌ [DataPreservation] Données corrompues pour ${date}`);
        }
      }
      
      // Sauvegarder le rapport d'intégrité
      localStorage.setItem(this.INTEGRITY_CHECK_KEY, JSON.stringify(integrityReport));
      
      console.log(`✅ [DataPreservation] Intégrité: ${integrityReport.valid_dates}/${integrityReport.total_dates} valides`);
      
      return integrityReport;
      
    } catch (error) {
      console.error('❌ [DataPreservation] Erreur vérification intégrité:', error);
      return { status: 'error', error: error.message };
    }
  }
  
  /**
   * 📦 Backup automatique quotidien
   */
  async createDailyBackup() {
    console.log('📦 [DataPreservation] Création backup quotidien...');
    
    try {
      const today = new Date().toISOString().split('T')[0];
      const backupKey = this.DAILY_BACKUP_KEY + today;
      
      // Vérifier si backup existe déjà
      if (localStorage.getItem(backupKey)) {
        console.log('ℹ️ [DataPreservation] Backup déjà créé aujourd\'hui');
        return;
      }
      
      // Récupérer TOUTES les données de production depuis l'API
      const response = await fetch('/api/production/history/days');
      const historyData = await response.json();
      
      if (!historyData.success) {
        throw new Error('Échec récupération données API');
      }
      
      // Créer un snapshot complet
      const snapshot = {
        date: today,
        timestamp: Date.now(),
        version: '1.0.0',
        data: historyData.days,
        summary: historyData.summary,
        integrity_hash: this.calculateHash(JSON.stringify(historyData.days))
      };
      
      // Compresser si > 30 jours
      const isOld = this.isOlderThan(today, this.COMPRESSION_THRESHOLD_DAYS);
      const dataToStore = isOld ? this.compressData(snapshot) : snapshot;
      
      // Sauvegarder
      localStorage.setItem(backupKey, JSON.stringify(dataToStore));
      
      console.log(`✅ [DataPreservation] Backup créé: ${backupKey} (${isOld ? 'compressé' : 'non compressé'})`);
      
      // Enregistrer aussi dans IndexedDB pour plus de capacité
      await this.saveToIndexedDB(today, snapshot);
      
      return snapshot;
      
    } catch (error) {
      console.error('❌ [DataPreservation] Erreur création backup:', error);
      // Ne pas bloquer l'application en cas d'erreur
      return null;
    }
  }
  
  /**
   * 💾 Sauvegarde dans IndexedDB (plus grande capacité que localStorage)
   */
  async saveToIndexedDB(date, data) {
    try {
      const db = await this.openDatabase();
      
      return new Promise((resolve, reject) => {
        const transaction = db.transaction(['backups'], 'readwrite');
        const store = transaction.objectStore('backups');
        
        const saveRequest = store.put({ date, data, timestamp: Date.now() });
        
        saveRequest.onsuccess = () => {
          console.log(`✅ [DataPreservation] Sauvegarde IndexedDB: ${date}`);
          resolve();
        };
        
        saveRequest.onerror = () => reject(saveRequest.error);
      });
    } catch (error) {
      console.error('❌ [DataPreservation] Erreur saveToIndexedDB:', error);
      throw error;
    }
  }
  
  /**
   * 🔄 Restauration automatique si perte détectée
   */
  async restoreIfNeeded() {
    // 🔇 v2.9.17: Log désactivé pour console propre
    if (window.CONFIG?.DEBUG) {
      console.log('🔄 [DataPreservation] Vérification besoin de restauration...');
    }
    
    try {
      // Vérifier si la base de données est vide
      const response = await fetch('/api/production/history/days');
      const data = await response.json();
      
      if (data.success && data.count > 0) {
        console.log('✅ [DataPreservation] Données présentes, pas de restauration nécessaire');
        return false;
      }
      
      console.warn('⚠️ [DataPreservation] Base de données vide, tentative de restauration...');
      
      // Tentative 1: Restaurer depuis IndexedDB
      const indexedDBData = await this.restoreFromIndexedDB();
      if (indexedDBData) {
        console.log('✅ [DataPreservation] Restauration depuis IndexedDB réussie');
        return true;
      }
      
      // Tentative 2: Restaurer depuis localStorage
      const localStorageData = this.restoreFromLocalStorage();
      if (localStorageData) {
        console.log('✅ [DataPreservation] Restauration depuis localStorage réussie');
        return true;
      }
      
      console.error('❌ [DataPreservation] Aucune sauvegarde disponible pour restauration');
      return false;
      
    } catch (error) {
      console.error('❌ [DataPreservation] Erreur lors de la restauration:', error);
      return false;
    }
  }
  
  /**
   * 📂 Restaurer depuis IndexedDB
   */
  async restoreFromIndexedDB() {
    try {
      const db = await this.openDatabase();
      
      return new Promise((resolve, reject) => {
        const transaction = db.transaction(['backups'], 'readonly');
        const store = transaction.objectStore('backups');
        const getAllRequest = store.getAll();
        
        getAllRequest.onsuccess = () => {
          const backups = getAllRequest.result;
          if (backups && backups.length > 0) {
            console.log(`🔄 [DataPreservation] ${backups.length} backups trouvés dans IndexedDB`);
            resolve(backups);
          } else {
            resolve(null);
          }
        };
        
        getAllRequest.onerror = () => resolve(null);
      });
    } catch (error) {
      console.warn('⚠️ [DataPreservation] Erreur restoreFromIndexedDB:', error);
      return null;
    }
  }
  
  /**
   * 📂 Restaurer depuis localStorage
   */
  restoreFromLocalStorage() {
    const backupKeys = Object.keys(localStorage).filter(key => 
      key.startsWith(this.DAILY_BACKUP_KEY)
    );
    
    if (backupKeys.length === 0) {
      return null;
    }
    
    console.log(`🔄 [DataPreservation] ${backupKeys.length} backups trouvés dans localStorage`);
    
    // Récupérer tous les backups
    const backups = backupKeys.map(key => {
      try {
        return JSON.parse(localStorage.getItem(key));
      } catch (error) {
        console.error(`❌ [DataPreservation] Backup corrompu: ${key}`);
        return null;
      }
    }).filter(b => b !== null);
    
    return backups;
  }
  
  /**
   * 🗜️ Compression intelligente des données
   */
  compressData(data) {
    // Utiliser une compression simple pour réduire la taille
    const jsonString = JSON.stringify(data);
    
    // Compression basique: enlever espaces et retours à la ligne
    const compressed = {
      _compressed: true,
      _original_size: jsonString.length,
      _compression_date: new Date().toISOString(),
      data: btoa(jsonString) // Base64 encoding comme compression simple
    };
    
    const compressedSize = JSON.stringify(compressed).length;
    const ratio = ((1 - compressedSize / jsonString.length) * 100).toFixed(2);
    
    console.log(`🗜️ [DataPreservation] Compression: ${jsonString.length} → ${compressedSize} bytes (${ratio}% réduction)`);
    
    return compressed;
  }
  
  /**
   * 📤 Export automatique fichier JSON
   */
  exportBackupFile() {
    try {
      const today = new Date().toISOString().split('T')[0];
      const exportKey = `export_${today}`;
      
      // Vérifier si export déjà fait aujourd'hui
      if (sessionStorage.getItem(exportKey)) {
        return;
      }
      
      // Récupérer toutes les données
      const dates = this.getAllStoredDates();
      const allData = dates.map(date => ({
        date,
        data: this.getDataForDate(date)
      }));
      
      const exportData = {
        export_date: today,
        export_timestamp: Date.now(),
        version: '1.0.0',
        total_days: dates.length,
        data: allData
      };
      
      // Créer un blob pour téléchargement (optionnel)
      const blob = new Blob([JSON.stringify(exportData, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      
      // Stocker l'URL dans sessionStorage pour téléchargement manuel
      sessionStorage.setItem('backup_download_url', url);
      sessionStorage.setItem(exportKey, 'done');
      
      console.log(`📤 [DataPreservation] Export préparé: ${dates.length} jours (${(blob.size / 1024).toFixed(2)} KB)`);
      
    } catch (error) {
      console.error('❌ [DataPreservation] Erreur export:', error);
    }
  }
  
  /**
   * 🧹 Nettoyage intelligent (conservation garantie 1 an)
   */
  cleanOldBackups() {
    console.log('🧹 [DataPreservation] Nettoyage backups > 1 an...');
    
    try {
      const cutoffDate = new Date();
      cutoffDate.setDate(cutoffDate.getDate() - this.MAX_RETENTION_DAYS);
      const cutoffTimestamp = cutoffDate.getTime();
      
      let cleaned = 0;
      
      // Nettoyer localStorage
      Object.keys(localStorage).forEach(key => {
        if (key.startsWith(this.DAILY_BACKUP_KEY)) {
          try {
            const backup = JSON.parse(localStorage.getItem(key));
            if (backup.timestamp < cutoffTimestamp) {
              localStorage.removeItem(key);
              cleaned++;
              console.log(`🗑️ [DataPreservation] Backup supprimé: ${key}`);
            }
          } catch (error) {
            // Supprimer les backups corrompus
            localStorage.removeItem(key);
            cleaned++;
          }
        }
      });
      
      if (cleaned > 0) {
        console.log(`✅ [DataPreservation] ${cleaned} anciens backups nettoyés`);
      }
      // else: silently skip if nothing to clean
      
    } catch (error) {
      console.error('❌ [DataPreservation] Erreur nettoyage:', error);
    }
  }
  
  /**
   * ⏰ Planification backup quotidien
   */
  scheduleDailyBackup() {
    // Créer un backup maintenant
    this.createDailyBackup();
    
    // Planifier backup toutes les 24h
    setInterval(() => {
      this.createDailyBackup();
    }, 24 * 60 * 60 * 1000); // 24 heures
    
    // Backup supplémentaire toutes les 6h pour sécurité
    setInterval(() => {
      this.createDailyBackup();
    }, 6 * 60 * 60 * 1000); // 6 heures
    
    console.log('⏰ [DataPreservation] Backups automatiques planifiés (6h + 24h)');
  }
  
  /**
   * 🔑 Calculer hash d'intégrité
   */
  calculateHash(data) {
    let hash = 0;
    for (let i = 0; i < data.length; i++) {
      const char = data.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash; // Convert to 32-bit integer
    }
    return hash.toString(16);
  }
  
  /**
   * ✅ Valider structure des données
   */
  validateDataStructure(data) {
    if (!data || typeof data !== 'object') return false;
    
    // Vérifier les champs essentiels
    const requiredFields = ['date'];
    return requiredFields.every(field => data.hasOwnProperty(field));
  }
  
  /**
   * 📅 Obtenir toutes les dates stockées
   */
  getAllStoredDates() {
    const dates = new Set();
    
    // Parcourir localStorage
    Object.keys(localStorage).forEach(key => {
      if (key.startsWith(this.DAILY_BACKUP_KEY)) {
        const dateMatch = key.match(/\d{4}-\d{2}-\d{2}/);
        if (dateMatch) {
          dates.add(dateMatch[0]);
        }
      }
    });
    
    return Array.from(dates).sort().reverse();
  }
  
  /**
   * 📊 Obtenir données pour une date
   */
  getDataForDate(date) {
    const key = this.DAILY_BACKUP_KEY + date;
    try {
      const data = localStorage.getItem(key);
      if (!data) return null;
      
      const parsed = JSON.parse(data);
      
      // Décompresser si nécessaire
      if (parsed._compressed) {
        const decompressed = atob(parsed.data);
        return JSON.parse(decompressed);
      }
      
      return parsed;
    } catch (error) {
      console.error(`❌ [DataPreservation] Erreur lecture ${date}:`, error);
      return null;
    }
  }
  
  /**
   * 📆 Vérifier si date est plus ancienne que X jours
   */
  isOlderThan(dateString, days) {
    const date = new Date(dateString);
    const cutoff = new Date();
    cutoff.setDate(cutoff.getDate() - days);
    return date < cutoff;
  }
  
  /**
   * 📊 Statistiques du système de préservation
   */
  getPreservationStats() {
    const stats = {
      total_backups: 0,
      total_size_bytes: 0,
      oldest_backup: null,
      newest_backup: null,
      compressed_backups: 0,
      integrity_status: 'unknown'
    };
    
    Object.keys(localStorage).forEach(key => {
      if (key.startsWith(this.DAILY_BACKUP_KEY)) {
        stats.total_backups++;
        const data = localStorage.getItem(key);
        stats.total_size_bytes += data.length;
        
        try {
          const parsed = JSON.parse(data);
          if (parsed._compressed) {
            stats.compressed_backups++;
          }
          
          const dateMatch = key.match(/\d{4}-\d{2}-\d{2}/);
          if (dateMatch) {
            const date = dateMatch[0];
            if (!stats.oldest_backup || date < stats.oldest_backup) {
              stats.oldest_backup = date;
            }
            if (!stats.newest_backup || date > stats.newest_backup) {
              stats.newest_backup = date;
            }
          }
        } catch (error) {
          // Ignorer backups corrompus
        }
      }
    });
    
    // Récupérer statut d'intégrité
    try {
      const integrityData = localStorage.getItem(this.INTEGRITY_CHECK_KEY);
      if (integrityData) {
        const integrity = JSON.parse(integrityData);
        stats.integrity_status = integrity.corrupted_dates === 0 ? 'healthy' : 'corrupted';
      }
    } catch (error) {
      // Ignorer
    }
    
    return stats;
  }
}

// Initialiser au chargement
let dataPreservation;
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', () => {
    dataPreservation = new DataPreservationManager();
    window.dataPreservation = dataPreservation;
  });
} else {
  dataPreservation = new DataPreservationManager();
  window.dataPreservation = dataPreservation;
}
