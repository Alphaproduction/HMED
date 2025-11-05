/**
 * Cross-Device Sync Manager v2.9.19
 * Système de synchronisation intelligent cross-device
 * Partage les données en temps réel entre tous les PC/tablettes/mobiles
 * 
 * Architecture:
 * - Cloud Storage: Cloudflare D1 (base de données)
 * - Real-time Sync: Synchronisation événementielle (sur modification uniquement)
 * - Conflict Resolution: Last-Write-Wins avec timestamps
 * - Offline Support: LocalStorage + IndexedDB comme cache
 * 
 * v2.9.19: Synchronisation UNIQUEMENT sur modification des données
 * - Sync immédiate lors de modification locale
 * - Vérification changements distants toutes les 10s (pas de sync si pas de modif)
 * - Plus de polling continu inutile
 */

export class CrossDeviceSync {
  constructor() {
    this.version = '2.9.19';
    this.deviceId = this.generateDeviceId();
    this.syncChannel = null;
    this.lastSyncTime = null;
    this.syncInterval = null;
    this.isOnline = navigator.onLine;
    this.pendingChanges = new Map(); // Changes non synchronisées
    
    // 🔥 v2.9.19: Synchronisation uniquement sur modification
    this.hasLocalChanges = false; // Flag pour détecter modifications locales
    this.lastCheckTime = null; // Dernière vérification de changements distants
    
    // Configuration
    this.config = {
      CHECK_INTERVAL: 10000, // 10 secondes - vérification changements distants seulement
      SYNC_ON_CHANGE: true, // Sync immédiate sur modification locale
      CONFLICT_STRATEGY: 'last-write-wins',
      ENABLE_LOCAL_CACHE: true,
      ENABLE_BROADCAST: true,
      MAX_RETRY: 3,
      RETRY_DELAY: 1000
    };
    
    // 🔇 v2.9.17: Log conditionnel
    if (window.CONFIG?.DEBUG) {
      console.log(`🌐 [CrossDeviceSync v${this.version}] Initialisation...`);
    }
    this.init();
  }
  
  /**
   * Initialisation du système de sync
   */
  async init() {
    try {
      // 1. Générer/récupérer l'ID unique de l'appareil
      this.loadDeviceId();
      
      // 2. Configurer le Broadcast Channel pour sync local (même navigateur, multi-onglets)
      if (this.config.ENABLE_BROADCAST) {
        this.setupBroadcastChannel();
      }
      
      // 3. Configurer le polling intelligent pour sync cloud
      this.setupCloudSync();
      
      // 4. Écouter les événements réseau (online/offline)
      this.setupNetworkListeners();
      
      // 5. Écouter les modifications de données
      this.setupDataChangeListeners();
      
      // 6. Synchronisation initiale
      await this.performInitialSync();
      
      // 🔇 v2.9.17: Logs conditionnels
      if (window.CONFIG?.DEBUG) {
        console.log('✅ [CrossDeviceSync] Système initialisé avec succès');
        console.log(`   📱 Device ID: ${this.deviceId}`);
        console.log(`   🌐 Online: ${this.isOnline}`);
        console.log(`   🔔 Sync sur modification uniquement (pas de polling continu)`);
        console.log(`   ⏱️ Vérification changements distants: ${this.config.CHECK_INTERVAL}ms`);
      }
    } catch (error) {
      console.error('❌ [CrossDeviceSync] Erreur initialisation:', error);
    }
  }
  
  /**
   * Génère un ID unique pour cet appareil
   */
  generateDeviceId() {
    const stored = localStorage.getItem('device_id');
    if (stored) return stored;
    
    // Créer un ID basé sur plusieurs facteurs
    const id = `device_${Date.now()}_${Math.random().toString(36).substring(7)}`;
    localStorage.setItem('device_id', id);
    return id;
  }
  
  /**
   * Charge l'ID de l'appareil
   */
  loadDeviceId() {
    this.deviceId = this.generateDeviceId();
  }
  
  /**
   * Configure le Broadcast Channel (sync multi-onglets même PC)
   */
  setupBroadcastChannel() {
    if (!('BroadcastChannel' in window)) {
      console.warn('⚠️ [CrossDeviceSync] BroadcastChannel non supporté');
      return;
    }
    
    this.syncChannel = new BroadcastChannel('production-sync');
    
    this.syncChannel.onmessage = (event) => {
      const { type, data, deviceId, timestamp } = event.data;
      
      // Ignorer nos propres messages
      if (deviceId === this.deviceId) return;
      
      if (window.CONFIG?.DEBUG) {
        console.log(`📡 [CrossDeviceSync] Message reçu d'un autre onglet:`, type);
      }
      
      switch (type) {
        case 'data-updated':
          this.handleRemoteDataUpdate(data, timestamp);
          break;
        case 'sync-request':
          this.handleSyncRequest(deviceId);
          break;
        case 'ping':
          this.handlePing(deviceId);
          break;
      }
    };
    
    // Annoncer notre présence
    this.broadcastMessage('ping', { deviceId: this.deviceId });
  }
  
  /**
   * Configure la synchronisation cloud (cross-device)
   * 🔥 v2.9.19: Ne synchronise QUE s'il y a des changements à envoyer
   *            ou pour vérifier périodiquement les changements distants
   */
  setupCloudSync() {
    // Vérification périodique des changements DISTANTS seulement (pas de sync si pas de modif locale)
    this.syncInterval = setInterval(() => {
      if (this.isOnline) {
        this.checkForRemoteChanges(); // Vérifie changements des autres devices
      }
    }, this.config.CHECK_INTERVAL); // 10 secondes au lieu de 3
    
    // 🔇 v2.9.17: Log conditionnel
    if (window.CONFIG?.DEBUG) {
      console.log('☁️ [CrossDeviceSync] Vérification changements distants activée (10s)');
      console.log('   → Sync immédiate uniquement sur modification locale');
    }
  }
  
  /**
   * Configure les listeners réseau
   */
  setupNetworkListeners() {
    window.addEventListener('online', () => {
      if (window.CONFIG?.DEBUG) {
        console.log('🌐 [CrossDeviceSync] Connexion rétablie');
      }
      this.isOnline = true;
      
      // 🔥 v2.9.19: Sync uniquement s'il y a des changements en attente
      if (this.hasLocalChanges || this.pendingChanges.size > 0) {
        this.syncLocalChangesToCloud();
      }
      
      // Vérifier les changements distants après reconnexion
      this.checkForRemoteChanges();
    });
    
    window.addEventListener('offline', () => {
      if (window.CONFIG?.DEBUG) {
        console.log('📴 [CrossDeviceSync] Connexion perdue');
      }
      this.isOnline = false;
    });
  }
  
  /**
   * Configure les listeners de modifications de données
   */
  setupDataChangeListeners() {
    // 🔧 v2.9.19.3: Attacher listeners avec retry si queueManager pas encore prêt
    const attachQueueListeners = () => {
      if (window.queueManager) {
        window.queueManager.on('save-success', (eventData) => {
          this.onLocalDataChange(eventData);
        });
        
        window.queueManager.on('ensure-success', (eventData) => {
          this.onLocalDataChange(eventData);
        });
        
        if (window.CONFIG?.DEBUG) {
          console.log('✅ [CrossDeviceSync] Listeners QueueManager attachés');
        }
        return true;
      }
      return false;
    };
    
    // Essayer d'attacher immédiatement
    if (!attachQueueListeners()) {
      // Si queueManager pas encore prêt, réessayer après 100ms
      if (window.CONFIG?.DEBUG) {
        console.log('⏳ [CrossDeviceSync] QueueManager pas encore prêt, retry dans 100ms...');
      }
      setTimeout(() => {
        if (!attachQueueListeners()) {
          console.warn('⚠️ [CrossDeviceSync] QueueManager toujours pas disponible après 100ms');
        }
      }, 100);
    }
    
    // Écouter les événements tableau-data-modified
    document.addEventListener('tableau-data-modified', (event) => {
      this.onLocalDataChange(event.detail);
    });
  }
  
  /**
   * Synchronisation initiale au chargement
   */
  async performInitialSync() {
    if (window.CONFIG?.DEBUG) {
      console.log('🔄 [CrossDeviceSync] Synchronisation initiale...');
    }
    
    try {
      // 🔧 v2.9.19.2: POST method required
      const response = await fetch('/api/production/sync/status', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' }
      });
      const data = await response.json();
      
      if (data.success) {
        this.lastSyncTime = data.lastModified || Date.now();
        this.lastCheckTime = this.lastSyncTime;
        if (window.CONFIG?.DEBUG) {
          console.log('✅ [CrossDeviceSync] Sync initiale terminée');
        }
      }
    } catch (error) {
      console.error('❌ [CrossDeviceSync] Erreur sync initiale:', error);
    }
  }
  
  /**
   * 🔥 v2.9.19: Vérifie UNIQUEMENT les changements DISTANTS (autres devices)
   * Ne pousse PAS de changements locaux - utiliser syncLocalChangesToCloud() pour ça
   */
  async checkForRemoteChanges() {
    if (!this.isOnline) return;
    
    try {
      // Vérifier s'il y a des changements depuis la dernière vérification
      const response = await fetch('/api/production/sync/check', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          deviceId: this.deviceId,
          lastSyncTime: this.lastCheckTime || this.lastSyncTime
        })
      });
      
      const data = await response.json();
      
      if (data.hasChanges && data.changes.length > 0) {
        if (window.CONFIG?.DEBUG) {
          console.log(`📥 [CrossDeviceSync] ${data.changes.length} changements distants détectés`);
        }
        await this.pullChangesFromCloud(data.changes);
      }
      
      this.lastCheckTime = Date.now();
    } catch (error) {
      console.error('❌ [CrossDeviceSync] Erreur vérification changements distants:', error);
    }
  }
  
  /**
   * 🔥 v2.9.19: Pousse UNIQUEMENT les changements LOCAUX vers le cloud
   * Ne vérifie PAS les changements distants - utiliser checkForRemoteChanges() pour ça
   */
  async syncLocalChangesToCloud() {
    if (!this.isOnline) {
      if (window.CONFIG?.DEBUG) {
        console.log('📴 [CrossDeviceSync] Hors ligne - sync différée');
      }
      return;
    }
    
    if (this.pendingChanges.size === 0) {
      if (window.CONFIG?.DEBUG) {
        console.log('✅ [CrossDeviceSync] Aucun changement à synchroniser');
      }
      return;
    }
    
    try {
      await this.pushChangesToCloud();
      this.hasLocalChanges = false;
      this.lastSyncTime = Date.now();
      
      if (window.CONFIG?.DEBUG) {
        console.log('✅ [CrossDeviceSync] Changements locaux synchronisés');
      }
    } catch (error) {
      console.error('❌ [CrossDeviceSync] Erreur sync changements locaux:', error);
      // Ne pas réinitialiser hasLocalChanges pour réessayer plus tard
    }
  }
  
  /**
   * Synchronise avec le cloud (Cloudflare D1)
   * ⚠️ Méthode legacy - utilisée pour sync manuelle/forcée uniquement
   */
  async syncWithCloud() {
    if (!this.isOnline) return;
    
    try {
      // Vérifier s'il y a des changements depuis la dernière sync
      const response = await fetch('/api/production/sync/check', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          deviceId: this.deviceId,
          lastSyncTime: this.lastSyncTime
        })
      });
      
      const data = await response.json();
      
      if (data.hasChanges) {
        console.log('📥 [CrossDeviceSync] Nouveaux changements détectés');
        await this.pullChangesFromCloud(data.changes);
      }
      
      // Envoyer nos changements locaux non synchronisés
      if (this.pendingChanges.size > 0) {
        await this.pushChangesToCloud();
      }
      
      this.lastSyncTime = Date.now();
    } catch (error) {
      console.error('❌ [CrossDeviceSync] Erreur sync cloud:', error);
    }
  }
  
  /**
   * Récupère les changements depuis le cloud
   */
  async pullChangesFromCloud(changes) {
    if (window.CONFIG?.DEBUG) {
      console.log(`📥 [CrossDeviceSync] Récupération de ${changes.length} changements`);
    }
    
    for (const change of changes) {
      await this.applyRemoteChange(change);
    }
    
    // Notifier le tableau de se rafraîchir
    this.notifyDataUpdate();
  }
  
  /**
   * Envoie les changements locaux au cloud
   */
  async pushChangesToCloud() {
    const changes = Array.from(this.pendingChanges.values());
    
    if (window.CONFIG?.DEBUG) {
      console.log(`📤 [CrossDeviceSync] Envoi de ${changes.length} changements`);
    }
    
    try {
      // 🛡️ v4.0.71: Utiliser fetchWithRetry pour tolérer erreurs 502
      const response = await window.fetchWithRetry('/api/production/sync/push', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          deviceId: this.deviceId,
          changes: changes
        })
      }, {
        maxRetries: 2,
        timeout: 5000,
        context: 'CrossDeviceSync'
      });
      
      const data = await response.json();
      
      if (data.success) {
        this.pendingChanges.clear();
        if (window.CONFIG?.DEBUG) {
          console.log('✅ [CrossDeviceSync] Changements envoyés avec succès');
        }
      }
    } catch (error) {
      console.error('❌ [CrossDeviceSync] Erreur push:', error);
      throw error; // Re-throw pour que syncLocalChangesToCloud() puisse gérer l'erreur
    }
  }
  
  /**
   * Applique un changement distant
   */
  async applyRemoteChange(change) {
    // Résolution de conflit: Last-Write-Wins
    const localData = await this.getLocalData(change.id);
    
    if (!localData || change.timestamp > localData.timestamp) {
      // Appliquer le changement distant
      await this.updateLocalData(change);
      if (window.CONFIG?.DEBUG) {
        console.log(`✅ [CrossDeviceSync] Changement appliqué: ${change.id}`);
      }
    } else {
      if (window.CONFIG?.DEBUG) {
        console.log(`⏭️ [CrossDeviceSync] Changement ignoré (plus ancien): ${change.id}`);
      }
    }
  }
  
  /**
   * Gère les modifications locales
   * 🔥 v2.9.19: Déclenche sync IMMÉDIATE sur modification
   */
  onLocalDataChange(eventData) {
    // 🔧 v2.9.19 FIX: eventData contient {id, item} depuis queueManager save-success
    // item.data a la structure: {id, produced, compliant, comment, fabrication_order, batch_number, hourlyTarget, downtime_justified}
    const productionId = eventData.id
    const itemData = eventData.item?.data || {}
    
    if (!productionId) {
      if (window.CONFIG?.DEBUG) {
        console.warn('⚠️ [CrossDeviceSync] Événement sans ID ignoré', eventData)
      }
      return
    }
    
    const change = {
      id: productionId,
      data: {
        id: productionId,
        produced: itemData.produced,
        compliant: itemData.compliant,
        comment: itemData.comment,
        fabrication_order: itemData.fabrication_order,
        batch_number: itemData.batch_number,
        hourlyTarget: itemData.hourlyTarget,
        downtime_justified: itemData.downtime_justified
      },
      timestamp: Date.now(),
      deviceId: this.deviceId
    };
    
    // Ajouter aux changements en attente
    this.pendingChanges.set(change.id, change);
    this.hasLocalChanges = true;
    
    // Broadcast aux autres onglets (instantané)
    if (this.syncChannel) {
      this.broadcastMessage('data-updated', change);
    }
    
    if (window.CONFIG?.DEBUG) {
      console.log(`📝 [CrossDeviceSync] Changement local enregistré: ${change.id}`);
    }
    
    // 🔥 v2.9.19: SYNC IMMÉDIATE sur modification (pas d'attente)
    if (this.isOnline && this.config.SYNC_ON_CHANGE) {
      this.syncLocalChangesToCloud();
    }
  }
  
  /**
   * Gère les mises à jour distantes (autre onglet)
   */
  handleRemoteDataUpdate(data, timestamp) {
    if (window.CONFIG?.DEBUG) {
      console.log('🔄 [CrossDeviceSync] Mise à jour depuis un autre onglet');
    }
    this.notifyDataUpdate();
  }
  
  /**
   * Notifie le tableau d'une mise à jour
   */
  notifyDataUpdate() {
    // Émettre un événement pour que le tableau se rafraîchisse
    const event = new CustomEvent('cross-device-sync-update', {
      detail: { timestamp: Date.now() }
    });
    document.dispatchEvent(event);
    
    // Rafraîchir le tableau si window.dashboard existe
    if (window.dashboard?.loadData) {
      window.dashboard.loadData();
    }
  }
  
  /**
   * Envoie un message broadcast
   */
  broadcastMessage(type, data) {
    if (!this.syncChannel) return;
    
    this.syncChannel.postMessage({
      type,
      data,
      deviceId: this.deviceId,
      timestamp: Date.now()
    });
  }
  
  /**
   * Gère une requête de ping
   */
  handlePing(deviceId) {
    if (window.CONFIG?.DEBUG) {
      console.log(`👋 [CrossDeviceSync] Ping reçu de: ${deviceId}`);
    }
  }
  
  /**
   * Gère une requête de sync
   */
  handleSyncRequest(deviceId) {
    if (window.CONFIG?.DEBUG) {
      console.log(`🔄 [CrossDeviceSync] Sync request de: ${deviceId}`);
    }
    this.syncWithCloud();
  }
  
  /**
   * Récupère les données locales
   */
  async getLocalData(id) {
    // Implémentation simple avec localStorage
    const stored = localStorage.getItem(`production_${id}`);
    return stored ? JSON.parse(stored) : null;
  }
  
  /**
   * Met à jour les données locales
   */
  async updateLocalData(change) {
    localStorage.setItem(`production_${change.id}`, JSON.stringify(change));
  }
  
  /**
   * Force une synchronisation manuelle
   */
  async forceSyncNow() {
    console.log('🔄 [CrossDeviceSync] Synchronisation forcée...');
    await this.syncWithCloud();
  }
  
  /**
   * Nettoie les ressources
   */
  destroy() {
    if (this.syncInterval) {
      clearInterval(this.syncInterval);
    }
    
    if (this.syncChannel) {
      this.syncChannel.close();
    }
    
    console.log('🛑 [CrossDeviceSync] Système arrêté');
  }
}

// Export pour utilisation globale
if (typeof window !== 'undefined') {
  window.CrossDeviceSync = CrossDeviceSync;
  
  // Auto-initialisation
  if (!window.crossDeviceSync) {
    window.crossDeviceSync = new CrossDeviceSync();
  }
  
  if (window.CONFIG?.DEBUG) {
    console.log('✅ [CrossDeviceSync] Module chargé');
  }
}

export default CrossDeviceSync;
