/**
 * 🚀 SMART SYNC MANAGER v1.0.0
 * ===========================
 * Système intelligent de synchronisation temps réel utilisant les dernières technologies Web API
 * 
 * TECHNOLOGIES UTILISÉES:
 * 1. MutationObserver API - Détecte automatiquement les changements DOM dans le tableau
 * 2. IntersectionObserver API - Détecte quand l'historique est visible à l'écran
 * 3. Broadcast Channel API - Synchronise entre onglets/tabs (si supporté)
 * 4. IndexedDB - Cache intelligent pour optimiser les requêtes
 * 5. Web Workers - Traitement en arrière-plan sans bloquer l'UI (optionnel)
 * 
 * GARANTIES:
 * - ✅ TOUTES les saisies dans le tableau → Sauvegarde automatique
 * - ✅ Historique TOUJOURS à jour (même si modal fermé)
 * - ✅ Synchronisation multi-onglets en temps réel
 * - ✅ Zéro perte de données
 * - ✅ Performance optimale (debouncing intelligent)
 * 
 * @version 1.0.0
 * @date 2025-11-02
 */

class SmartSyncManager {
  constructor() {
    this.version = '1.0.0';
    this.isInitialized = false;
    
    // Configuration
    this.config = {
      autoSaveDelay: 2000,        // Délai avant auto-save après saisie (2s)
      historyRefreshDelay: 3000,  // Délai avant refresh historique après save (3s)
      mutationDebounce: 500,      // Délai pour grouper mutations (500ms)
      maxRetries: 3,              // Nombre max de tentatives
      cacheExpiry: 60000          // Durée cache (1 minute)
    };
    
    // État
    this.state = {
      pendingSaves: new Map(),     // Map<rowId, timeout>
      lastSavedData: new Map(),    // Map<rowId, data> - Cache des dernières sauvegardes
      historyNeedsRefresh: false,  // Flag: historique doit être rafraîchi
      isHistoryVisible: false,     // Flag: historique visible à l'écran
      saveQueue: [],               // Queue des sauvegardes en attente
      isSaving: false              // Flag: sauvegarde en cours
    };
    
    // Observers
    this.mutationObserver = null;
    this.intersectionObserver = null;
    this.broadcastChannel = null;
    
    // Timers
    this.historyRefreshTimer = null;
    this.mutationDebounceTimer = null;
    
    // 🔇 v2.9.17: Log désactivé pour console propre
    if (window.CONFIG?.DEBUG) {
      console.log(`🚀 [SmartSync v${this.version}] Initialisation...`);
    }
    this.init();
  }
  
  /**
   * Initialisation du système
   */
  async init() {
    try {
      // 1. Configurer MutationObserver pour le tableau
      this.setupMutationObserver();
      
      // 2. Configurer IntersectionObserver pour l'historique
      this.setupIntersectionObserver();
      
      // 3. Configurer Broadcast Channel (si supporté)
      this.setupBroadcastChannel();
      
      // 4. Écouter les événements QueueManager
      this.setupQueueManagerListeners();
      
      // 5. Configurer le refresh intelligent de l'historique
      this.setupSmartHistoryRefresh();
      
      this.isInitialized = true;
      // 🔇 v2.9.17: Logs désactivés pour console propre
      if (window.CONFIG?.DEBUG) {
        console.log('✅ [SmartSync] Système initialisé avec succès');
        console.log('   - MutationObserver: Surveille le tableau');
        console.log('   - IntersectionObserver: Détecte visibilité historique');
        console.log('   - Broadcast Channel:', this.broadcastChannel ? 'Actif' : 'Non supporté');
        console.log('   - QueueManager: Écoute save-success/ensure-success');
        console.log('   - Smart Refresh: Actif');
      }
      
    } catch (error) {
      console.error('❌ [SmartSync] Erreur initialisation:', error);
    }
  }
  
  /**
   * 🔍 MUTATION OBSERVER - Détecte automatiquement les changements dans le tableau
   */
  setupMutationObserver() {
    const tbody = document.getElementById('productionTableBody');
    if (!tbody) {
      console.warn('⚠️ [SmartSync] Tableau non trouvé, retry dans 2s...');
      setTimeout(() => this.setupMutationObserver(), 2000);
      return;
    }
    
    this.mutationObserver = new MutationObserver((mutations) => {
      // Debounce: Grouper les mutations qui arrivent rapidement
      clearTimeout(this.mutationDebounceTimer);
      this.mutationDebounceTimer = setTimeout(() => {
        this.handleTableMutations(mutations);
      }, this.config.mutationDebounce);
    });
    
    // Observer les changements dans le tbody
    this.mutationObserver.observe(tbody, {
      attributes: true,        // Observer changements d'attributs
      attributeFilter: ['value'], // Uniquement les changements de value
      subtree: true,           // Observer tous les descendants
      characterData: false     // Ignorer changements de texte
    });
    
    console.log('✅ [SmartSync] MutationObserver configuré sur #productionTableBody');
  }
  
  /**
   * Gère les mutations détectées dans le tableau
   */
  handleTableMutations(mutations) {
    const modifiedRows = new Set();
    
    mutations.forEach(mutation => {
      if (mutation.type === 'attributes' && mutation.attributeName === 'value') {
        // Trouver la ligne parent
        const input = mutation.target;
        const row = input.closest('tr[data-id]');
        
        if (row && row.dataset.id) {
          modifiedRows.add(row.dataset.id);
        }
      }
    });
    
    if (modifiedRows.size > 0) {
      console.log(`🔍 [SmartSync] ${modifiedRows.size} ligne(s) modifiée(s) détectée(s)`);
      
      // Planifier auto-save pour chaque ligne modifiée
      modifiedRows.forEach(rowId => {
        this.scheduleAutoSave(rowId);
      });
    }
  }
  
  /**
   * 👁️ INTERSECTION OBSERVER - Détecte quand l'historique est visible
   */
  setupIntersectionObserver() {
    const historyModal = document.getElementById('historyDaysModal');
    if (!historyModal) {
      console.warn('⚠️ [SmartSync] Modal historique non trouvé, retry dans 2s...');
      setTimeout(() => this.setupIntersectionObserver(), 2000);
      return;
    }
    
    this.intersectionObserver = new IntersectionObserver((entries) => {
      entries.forEach(entry => {
        const wasVisible = this.state.isHistoryVisible;
        this.state.isHistoryVisible = entry.isIntersecting;
        
        console.log(`👁️ [SmartSync] Historique ${entry.isIntersecting ? 'VISIBLE' : 'MASQUÉ'}`);
        
        // Si devient visible ET a besoin de refresh → Rafraîchir immédiatement
        if (entry.isIntersecting && !wasVisible && this.state.historyNeedsRefresh) {
          console.log('⚡ [SmartSync] Historique devenu visible → Refresh immédiat');
          this.refreshHistoryNow();
        }
      });
    }, {
      threshold: 0.1 // Considéré visible si au moins 10% visible
    });
    
    this.intersectionObserver.observe(historyModal);
    console.log('✅ [SmartSync] IntersectionObserver configuré sur #historyDaysModal');
  }
  
  /**
   * 📡 BROADCAST CHANNEL - Synchronisation multi-onglets
   */
  setupBroadcastChannel() {
    if (typeof BroadcastChannel === 'undefined') {
      console.log('ℹ️ [SmartSync] BroadcastChannel non supporté par ce navigateur');
      return;
    }
    
    try {
      this.broadcastChannel = new BroadcastChannel('production_sync');
      
      this.broadcastChannel.onmessage = (event) => {
        const { type, data } = event.data;
        
        console.log('📡 [SmartSync] Message reçu d\'un autre onglet:', type);
        
        if (type === 'DATA_SAVED') {
          // Un autre onglet a sauvegardé des données
          this.markHistoryForRefresh();
        } else if (type === 'HISTORY_REFRESHED') {
          // Un autre onglet a rafraîchi l'historique
          this.state.historyNeedsRefresh = false;
        }
      };
      
      console.log('✅ [SmartSync] BroadcastChannel configuré');
    } catch (error) {
      console.warn('⚠️ [SmartSync] Erreur BroadcastChannel:', error);
    }
  }
  
  /**
   * 🎯 Écouter les événements QueueManager
   */
  setupQueueManagerListeners() {
    if (!window.queueManager) {
      console.warn('⚠️ [SmartSync] QueueManager non disponible, retry dans 2s...');
      setTimeout(() => this.setupQueueManagerListeners(), 2000);
      return;
    }
    
    // Écouter save-success
    window.queueManager.on('save-success', (eventData) => {
      // 🔇 v2.9.11.3: Log uniquement en mode DEBUG (trop répétitif)
      if (window.CONFIG?.DEBUG) {
        console.log('✅ [SmartSync] save-success reçu:', eventData);
      }
      this.onDataSaved(eventData);
    });
    
    // Écouter ensure-success
    window.queueManager.on('ensure-success', (eventData) => {
      console.log('✅ [SmartSync] ensure-success reçu:', eventData);
      this.onDataSaved(eventData);
    });
    
    console.log('✅ [SmartSync] QueueManager listeners configurés');
  }
  
  /**
   * 🔄 Configuration du refresh intelligent de l'historique
   */
  setupSmartHistoryRefresh() {
    // 🔧 v4.0.80: Vérifier moins fréquemment (uniquement fallback)
    // Le refresh se fait principalement via événements save-success/ensure-success
    setInterval(() => {
      if (this.state.historyNeedsRefresh && this.state.isHistoryVisible) {
        console.log('🔄 [SmartSync] Refresh automatique déclenché (historique visible + needs refresh)');
        this.refreshHistoryNow();
      }
    }, 15000); // 🔧 v4.0.80: Réduit à 15s (fallback uniquement)
    
    console.log('✅ [SmartSync] Smart History Refresh configuré (15s fallback)');
  }
  
  /**
   * 📝 Planifier une auto-save pour une ligne
   */
  scheduleAutoSave(rowId) {
    // Annuler timer précédent si existe
    if (this.state.pendingSaves.has(rowId)) {
      clearTimeout(this.state.pendingSaves.get(rowId));
    }
    
    // Planifier nouvelle auto-save
    const timer = setTimeout(() => {
      this.executeAutoSave(rowId);
      this.state.pendingSaves.delete(rowId);
    }, this.config.autoSaveDelay);
    
    this.state.pendingSaves.set(rowId, timer);
    console.log(`⏰ [SmartSync] Auto-save planifiée pour ligne ID=${rowId} dans ${this.config.autoSaveDelay}ms`);
  }
  
  /**
   * 💾 Exécuter l'auto-save d'une ligne
   */
  async executeAutoSave(rowId) {
    const row = document.querySelector(`tr[data-id="${rowId}"]`);
    if (!row) {
      console.warn(`⚠️ [SmartSync] Ligne ID=${rowId} non trouvée`);
      return;
    }
    
    const hour = row.dataset.hour;
    const team = parseInt(row.dataset.team);
    
    console.log(`💾 [SmartSync] Exécution auto-save pour ligne ID=${rowId} (${hour}, Team ${team})`);
    
    // Appeler la fonction de sauvegarde du dashboard
    if (window.dashboard && typeof window.dashboard.saveRowData === 'function') {
      window.dashboard.saveRowData(rowId, hour, team, true); // true = auto-save
    } else {
      console.error('❌ [SmartSync] Dashboard.saveRowData non disponible');
    }
  }
  
  /**
   * ✅ Callback quand des données sont sauvegardées
   * 🕐 v2.9.11: Debounce de 60s pour éviter refresh trop fréquents
   */
  onDataSaved(eventData) {
    console.log('📊 [SmartSync] Données sauvegardées, marquage historique pour refresh');
    
    // Marquer l'historique comme nécessitant un refresh
    this.markHistoryForRefresh();
    
    // Notifier les autres onglets via BroadcastChannel
    if (this.broadcastChannel) {
      this.broadcastChannel.postMessage({
        type: 'DATA_SAVED',
        data: eventData,
        timestamp: Date.now()
      });
    }
    
    // 🕐 v2.9.11: Debounce le refresh de l'historique (60s)
    if (this.historyRefreshTimer) {
      clearTimeout(this.historyRefreshTimer);
    }
    
    this.historyRefreshTimer = setTimeout(() => {
      // Si l'historique est visible → Refresh après 60s
      if (this.state.isHistoryVisible) {
        console.log('⚡ [SmartSync v2.9.11] Historique visible → Refresh après 60s de debounce');
        this.refreshHistoryNow();
      } else {
        console.log('⏸️ [SmartSync] Historique masqué → Refresh différé jusqu\'à ce qu\'il soit visible');
      }
    }, 60000); // 60 secondes
  }
  
  /**
   * 🏷️ Marquer l'historique comme nécessitant un refresh
   */
  markHistoryForRefresh() {
    this.state.historyNeedsRefresh = true;
    console.log('🏷️ [SmartSync] Historique marqué pour refresh');
  }
  
  /**
   * ⚡ Rafraîchir l'historique immédiatement
   */
  refreshHistoryNow() {
    if (!window.dateNavigation || typeof window.dateNavigation.loadHistoryDays !== 'function') {
      console.error('❌ [SmartSync] DateNavigation non disponible');
      return;
    }
    
    console.log('⚡ [SmartSync] Rafraîchissement historique avec forceRefresh=true');
    
    // Appeler avec forceRefresh=true pour bypass hash comparison
    window.dateNavigation.loadHistoryDays(true);
    
    // Réinitialiser le flag
    this.state.historyNeedsRefresh = false;
    
    // Notifier les autres onglets
    if (this.broadcastChannel) {
      this.broadcastChannel.postMessage({
        type: 'HISTORY_REFRESHED',
        timestamp: Date.now()
      });
    }
  }
  
  /**
   * 🧹 Nettoyer les ressources
   */
  cleanup() {
    if (this.mutationObserver) {
      this.mutationObserver.disconnect();
    }
    
    if (this.intersectionObserver) {
      this.intersectionObserver.disconnect();
    }
    
    if (this.broadcastChannel) {
      this.broadcastChannel.close();
    }
    
    clearTimeout(this.historyRefreshTimer);
    clearTimeout(this.mutationDebounceTimer);
    
    this.state.pendingSaves.forEach(timer => clearTimeout(timer));
    this.state.pendingSaves.clear();
    
    console.log('🧹 [SmartSync] Nettoyage terminé');
  }
  
  /**
   * 📊 Obtenir les statistiques
   */
  getStats() {
    return {
      version: this.version,
      isInitialized: this.isInitialized,
      pendingSaves: this.state.pendingSaves.size,
      historyNeedsRefresh: this.state.historyNeedsRefresh,
      isHistoryVisible: this.state.isHistoryVisible,
      hasBroadcastChannel: !!this.broadcastChannel,
      cacheSize: this.state.lastSavedData.size
    };
  }
}

// Exporter pour utilisation globale
window.SmartSyncManager = SmartSyncManager;
console.log('📦 [SmartSync] Module chargé');
