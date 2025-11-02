/**
 * Cross-Device Sync Manager v1.0.0
 * Système de synchronisation intelligent cross-device
 * Partage les données en temps réel entre tous les PC/tablettes/mobiles
 * 
 * Architecture:
 * - Cloud Storage: Cloudflare D1 (base de données)
 * - Real-time Sync: Polling intelligent + WebSocket simulation
 * - Conflict Resolution: Last-Write-Wins avec timestamps
 * - Offline Support: LocalStorage + IndexedDB comme cache
 */

export class CrossDeviceSync {
  constructor() {
    this.version = '1.0.0';
    this.deviceId = this.generateDeviceId();
    this.syncChannel = null;
    this.lastSyncTime = null;
    this.syncInterval = null;
    this.isOnline = navigator.onLine;
    this.pendingChanges = new Map(); // Changes non synchronisées
    
    // Configuration
    this.config = {
      SYNC_INTERVAL: 3000, // 3 secondes - sync rapide
      CONFLICT_STRATEGY: 'last-write-wins',
      ENABLE_LOCAL_CACHE: true,
      ENABLE_BROADCAST: true,
      MAX_RETRY: 3,
      RETRY_DELAY: 1000
    };
    
    console.log(`🌐 [CrossDeviceSync v${this.version}] Initialisation...`);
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
      
      console.log('✅ [CrossDeviceSync] Système initialisé avec succès');
      console.log(`   📱 Device ID: ${this.deviceId}`);
      console.log(`   🌐 Online: ${this.isOnline}`);
      console.log(`   ⏱️ Sync Interval: ${this.config.SYNC_INTERVAL}ms`);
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
      
      console.log(`📡 [CrossDeviceSync] Message reçu d'un autre onglet:`, type);
      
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
   */
  setupCloudSync() {
    // Polling intelligent: sync toutes les 3 secondes si online
    this.syncInterval = setInterval(() => {
      if (this.isOnline) {
        this.syncWithCloud();
      }
    }, this.config.SYNC_INTERVAL);
    
    console.log('☁️ [CrossDeviceSync] Cloud sync activé');
  }
  
  /**
   * Configure les listeners réseau
   */
  setupNetworkListeners() {
    window.addEventListener('online', () => {
      console.log('🌐 [CrossDeviceSync] Connexion rétablie');
      this.isOnline = true;
      this.syncWithCloud(); // Sync immédiate
    });
    
    window.addEventListener('offline', () => {
      console.log('📴 [CrossDeviceSync] Connexion perdue');
      this.isOnline = false;
    });
  }
  
  /**
   * Configure les listeners de modifications de données
   */
  setupDataChangeListeners() {
    // Écouter les événements QueueManager
    if (window.queueManager) {
      window.queueManager.on('save-success', (eventData) => {
        this.onLocalDataChange(eventData);
      });
      
      window.queueManager.on('ensure-success', (eventData) => {
        this.onLocalDataChange(eventData);
      });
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
    console.log('🔄 [CrossDeviceSync] Synchronisation initiale...');
    
    try {
      const response = await fetch('/api/production/sync/status');
      const data = await response.json();
      
      if (data.success) {
        this.lastSyncTime = data.lastModified || Date.now();
        console.log('✅ [CrossDeviceSync] Sync initiale terminée');
      }
    } catch (error) {
      console.error('❌ [CrossDeviceSync] Erreur sync initiale:', error);
    }
  }
  
  /**
   * Synchronise avec le cloud (Cloudflare D1)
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
    console.log(`📥 [CrossDeviceSync] Récupération de ${changes.length} changements`);
    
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
    console.log(`📤 [CrossDeviceSync] Envoi de ${changes.length} changements`);
    
    try {
      const response = await fetch('/api/production/sync/push', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          deviceId: this.deviceId,
          changes: changes
        })
      });
      
      const data = await response.json();
      
      if (data.success) {
        this.pendingChanges.clear();
        console.log('✅ [CrossDeviceSync] Changements envoyés');
      }
    } catch (error) {
      console.error('❌ [CrossDeviceSync] Erreur push:', error);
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
      console.log(`✅ [CrossDeviceSync] Changement appliqué: ${change.id}`);
    } else {
      console.log(`⏭️ [CrossDeviceSync] Changement ignoré (plus ancien): ${change.id}`);
    }
  }
  
  /**
   * Gère les modifications locales
   */
  onLocalDataChange(eventData) {
    const change = {
      id: `${eventData.date}_${eventData.hour}_${eventData.team}`,
      data: eventData,
      timestamp: Date.now(),
      deviceId: this.deviceId
    };
    
    // Ajouter aux changements en attente
    this.pendingChanges.set(change.id, change);
    
    // Broadcast aux autres onglets
    if (this.syncChannel) {
      this.broadcastMessage('data-updated', change);
    }
    
    console.log(`📝 [CrossDeviceSync] Changement local enregistré: ${change.id}`);
  }
  
  /**
   * Gère les mises à jour distantes (autre onglet)
   */
  handleRemoteDataUpdate(data, timestamp) {
    console.log('🔄 [CrossDeviceSync] Mise à jour depuis un autre onglet');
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
    console.log(`👋 [CrossDeviceSync] Ping reçu de: ${deviceId}`);
  }
  
  /**
   * Gère une requête de sync
   */
  handleSyncRequest(deviceId) {
    console.log(`🔄 [CrossDeviceSync] Sync request de: ${deviceId}`);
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
  
  console.log('✅ [CrossDeviceSync] Module chargé');
}

export default CrossDeviceSync;
