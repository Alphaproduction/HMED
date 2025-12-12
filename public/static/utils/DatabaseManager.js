/**
 * DatabaseManager - Gestionnaire de bases de données avec diagnostic et réactivation
 * Supervise toutes les bases de données et stockages locaux
 * 
 * Fonctionnalités:
 * - Monitoring état D1, localStorage, sessionStorage, IndexedDB
 * - Tests de connectivité en temps réel
 * - Réactivation automatique en cas de panne
 * - Historique des pannes avec timestamps
 * - Mesure des temps de réponse
 * - Diagnostic détaillé avec solutions
 * 
 * @version 4.0.0
 */
class DatabaseManager {
  constructor() {
    this.databases = {
      d1: {
        name: 'Cloudflare D1 (Production)',
        type: 'remote',
        status: 'unknown',
        lastCheck: null,
        lastError: null,
        responseTime: null,
        endpoint: '/api/health', // 🔥 v4.0.10: Utiliser endpoint health check dédié
        active: true,
        failureCount: 0,
        downtime: []
      },
      localStorage: {
        name: 'LocalStorage (Cache)',
        type: 'local',
        status: 'unknown',
        lastCheck: null,
        lastError: null,
        responseTime: null,
        active: true,
        failureCount: 0,
        downtime: []
      },
      sessionStorage: {
        name: 'SessionStorage (Temporaire)',
        type: 'local',
        status: 'unknown',
        lastCheck: null,
        lastError: null,
        responseTime: null,
        active: true,
        failureCount: 0,
        downtime: []
      },
      indexedDB: {
        name: 'IndexedDB (Offline)',
        type: 'local',
        status: 'unknown',
        lastCheck: null,
        lastError: null,
        responseTime: null,
        active: true,
        failureCount: 0,
        downtime: []
      },
      commentsStore: {
        name: 'comments_store - D3 (Commentaires isolés)',
        type: 'remote',
        status: 'unknown',
        lastCheck: null,
        lastError: null,
        responseTime: null,
        endpoint: '/api/comments-store/stats',
        active: true,
        failureCount: 0,
        downtime: [],
        count: 0
      },
      downtimeJustifications: {
        name: 'downtime_justifications (Arrêts & Justifications)',
        type: 'remote',
        status: 'unknown',
        lastCheck: null,
        lastError: null,
        responseTime: null,
        endpoint: '/api/downtime-justifications/stats',
        active: true,
        failureCount: 0,
        downtime: [],
        count: 0
      },
      d2History: {
        name: 'D2 - webapp-history (Audit/Backup)',
        type: 'remote',
        status: 'unknown',
        lastCheck: null,
        lastError: null,
        responseTime: null,
        endpoint: '/api/diagnostic/databases',
        active: true,
        failureCount: 0,
        downtime: [],
        auditCount: 0,
        backupCount: 0
      }
    };
    
    this.checkInterval = null;
    this.listeners = [];
    
    // Démarrer le monitoring automatique
    this.startMonitoring();
    
    console.log('[DatabaseManager] 🗄️ Gestionnaire de bases de données initialisé');
  }
  
  /**
   * Démarre le monitoring automatique
   */
  startMonitoring() {
    // Check initial immédiat
    this.checkAllDatabases();
    
    // Check toutes les 10 secondes
    this.checkInterval = setInterval(() => {
      this.checkAllDatabases();
    }, 10000);
    
    console.log('[DatabaseManager] 🔄 Monitoring automatique démarré (10s)');
  }
  
  /**
   * Arrête le monitoring automatique
   */
  stopMonitoring() {
    if (this.checkInterval) {
      clearInterval(this.checkInterval);
      this.checkInterval = null;
      console.log('[DatabaseManager] ⏸️ Monitoring automatique arrêté');
    }
  }
  
  /**
   * Vérifie toutes les bases de données
   */
  async checkAllDatabases() {
    const checks = [
      this.checkD1Database(),
      this.checkLocalStorage(),
      this.checkSessionStorage(),
      this.checkIndexedDB(),
      this.checkCommentsStore(),
      this.checkDowntimeJustifications(),
      this.checkD2History()
    ];
    
    await Promise.all(checks);
    
    // Notifier les listeners
    this.notifyListeners();
    
    return this.getDatabasesStatus();
  }
  
  /**
   * Vérifie la base de données D1
   */
  async checkD1Database() {
    const db = this.databases.d1;
    const startTime = Date.now();
    const previousStatus = db.status; // 🔥 v4.0.7: Mémoriser l'état précédent
    
    // 🔥 v4.0.70: RETRY LOGIC - Tolérer erreurs réseau temporaires (502 Bad Gateway)
    const MAX_RETRIES = 2;
    const TIMEOUT_MS = 5000;
    
    for (let attempt = 1; attempt <= MAX_RETRIES; attempt++) {
      try {
        // 🔥 v4.0.70: Ajouter timeout pour éviter attente infinie
        console.log(`[DatabaseManager] 🔍 Vérification D1 (tentative ${attempt}/${MAX_RETRIES}, statut: ${previousStatus})`);
        
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), TIMEOUT_MS);
        
        const response = await fetch(db.endpoint, {
          method: 'GET',
          headers: {
            'Accept': 'application/json'
          },
          signal: controller.signal
        });
        
        clearTimeout(timeoutId);
        
        const responseTime = Date.now() - startTime;
        console.log(`[DatabaseManager] 📡 D1 Response: status=${response.status}, time=${responseTime}ms`);
        
        // 200 = database online
        // 503 = database offline/unavailable
        if (response.status === 200) {
          const data = await response.json();
          console.log(`[DatabaseManager] 📊 D1 Data:`, data);
          if (data.database === 'online') {
            db.status = 'online';
            db.lastError = null;
            db.failureCount = 0;
            db.active = true;
            console.log(`[DatabaseManager] ✅ D1 marquée comme ONLINE`);
          } else {
            console.error(`[DatabaseManager] ⚠️ D1 répond 200 mais database='${data.database}'`);
            throw new Error(data.message || 'Database unavailable');
          }
        } else if (response.status === 502) {
          // 🔥 v4.0.70: 502 = Bad Gateway (proxy/tunnel temporaire)
          console.warn(`[DatabaseManager] ⚠️ D1 erreur proxy 502 (tentative ${attempt}/${MAX_RETRIES})`);
          if (attempt < MAX_RETRIES) {
            await new Promise(resolve => setTimeout(resolve, 1000)); // Wait 1s before retry
            continue; // Retry
          }
          throw new Error(`Bad Gateway (502) - Échec après ${MAX_RETRIES} tentatives`);
        } else if (response.status === 503) {
          const data = await response.json();
          console.error(`[DatabaseManager] 🚨 D1 retourne 503:`, data);
          throw new Error(data.message || 'Service Unavailable (503)');
        } else if (response.status >= 500) {
          console.error(`[DatabaseManager] 🚨 D1 erreur serveur ${response.status}`);
          throw new Error(`Server Error (${response.status})`);
        } else {
          console.error(`[DatabaseManager] 🚨 D1 statut inattendu ${response.status}`);
          throw new Error(`Unexpected status (${response.status})`);
        }
        
        db.responseTime = responseTime;
        db.lastCheck = new Date().toISOString();
        
        // 🔥 v4.0.7: Ne logger QUE lors des changements d'état
        if (previousStatus !== 'online') {
          console.log(`[DatabaseManager] ✅ D1 Database online (${responseTime}ms) - Récupération réussie`);
        }
        
        // Success - exit retry loop
        return;
        
      } catch (error) {
        // 🔥 v4.0.70: Distinguer erreurs réseau temporaires vs erreurs DB permanentes
        const isNetworkError = error.name === 'AbortError' || error.message.includes('Bad Gateway') || error.message.includes('fetch');
        const isLastAttempt = attempt === MAX_RETRIES;
        
        console.error(`[DatabaseManager] 💥 D1 CHECK FAILED (tentative ${attempt}/${MAX_RETRIES}):`, error);
        
        if (isNetworkError && !isLastAttempt) {
          console.warn(`[DatabaseManager] 🔄 Erreur réseau temporaire, retry dans 1s...`);
          await new Promise(resolve => setTimeout(resolve, 1000));
          continue; // Retry
        }
        
        // Échec définitif après tous les retries
        db.status = 'offline';
        db.lastError = error.message;
        db.failureCount++;
        db.responseTime = Date.now() - startTime;
        db.lastCheck = new Date().toISOString();
        db.active = false;
        
        // Enregistrer le downtime
        db.downtime.push({
          timestamp: new Date().toISOString(),
          error: error.message,
          duration: null // Sera calculé lors de la récupération
        });
        
        // Garder seulement les 10 derniers downtime
        if (db.downtime.length > 10) {
          db.downtime = db.downtime.slice(-10);
        }
        
        // 🔥 v4.0.52: TOUJOURS logger les erreurs D1 critiques
        console.error(`[DatabaseManager] 🚨 D1 Database OFFLINE: ${error.message} (failureCount: ${db.failureCount})`);
        
        // 🔥 v4.0.7: Logger aussi les changements d'état
        if (previousStatus !== 'offline') {
          console.error(`[DatabaseManager] ⚠️ CHANGEMENT D'ÉTAT: ${previousStatus} → offline`);
        }
        
        // Stop retrying
        return;
      }
    }
  }
  
  /**
   * Vérifie localStorage
   */
  async checkLocalStorage() {
    const db = this.databases.localStorage;
    const startTime = Date.now();
    const previousStatus = db.status; // 🔥 v4.0.7: Mémoriser l'état précédent
    
    try {
      // Test d'écriture/lecture
      const testKey = '__db_test__';
      const testValue = Date.now().toString();
      
      localStorage.setItem(testKey, testValue);
      const readValue = localStorage.getItem(testKey);
      localStorage.removeItem(testKey);
      
      if (readValue !== testValue) {
        throw new Error('Read/Write mismatch');
      }
      
      db.status = 'online';
      db.lastError = null;
      db.failureCount = 0;
      db.active = true;
      db.responseTime = Date.now() - startTime;
      db.lastCheck = new Date().toISOString();
      
      // 🔥 v4.0.7: Ne logger QUE lors des changements d'état
      if (previousStatus !== 'online') {
        console.log(`[DatabaseManager] ✅ LocalStorage online (${db.responseTime}ms) - Récupération réussie`);
      }
      
    } catch (error) {
      db.status = 'offline';
      db.lastError = error.message;
      db.failureCount++;
      db.responseTime = Date.now() - startTime;
      db.lastCheck = new Date().toISOString();
      db.active = false;
      
      db.downtime.push({
        timestamp: new Date().toISOString(),
        error: error.message,
        duration: null
      });
      
      if (db.downtime.length > 10) {
        db.downtime = db.downtime.slice(-10);
      }
      
      // 🔥 v4.0.7: Ne logger QUE lors du premier échec
      if (previousStatus !== 'offline') {
        console.error(`[DatabaseManager] ❌ LocalStorage offline: ${error.message}`);
      }
    }
  }
  
  /**
   * Vérifie sessionStorage
   */
  async checkSessionStorage() {
    const db = this.databases.sessionStorage;
    const startTime = Date.now();
    const previousStatus = db.status; // 🔥 v4.0.7: Mémoriser l'état précédent
    
    try {
      const testKey = '__db_test__';
      const testValue = Date.now().toString();
      
      sessionStorage.setItem(testKey, testValue);
      const readValue = sessionStorage.getItem(testKey);
      sessionStorage.removeItem(testKey);
      
      if (readValue !== testValue) {
        throw new Error('Read/Write mismatch');
      }
      
      db.status = 'online';
      db.lastError = null;
      db.failureCount = 0;
      db.active = true;
      db.responseTime = Date.now() - startTime;
      db.lastCheck = new Date().toISOString();
      
      // 🔥 v4.0.7: Ne logger QUE lors des changements d'état
      if (previousStatus !== 'online') {
        console.log(`[DatabaseManager] ✅ SessionStorage online (${db.responseTime}ms) - Récupération réussie`);
      }
      
    } catch (error) {
      db.status = 'offline';
      db.lastError = error.message;
      db.failureCount++;
      db.responseTime = Date.now() - startTime;
      db.lastCheck = new Date().toISOString();
      db.active = false;
      
      db.downtime.push({
        timestamp: new Date().toISOString(),
        error: error.message,
        duration: null
      });
      
      if (db.downtime.length > 10) {
        db.downtime = db.downtime.slice(-10);
      }
      
      // 🔥 v4.0.7: Ne logger QUE lors du premier échec
      if (previousStatus !== 'offline') {
        console.error(`[DatabaseManager] ❌ SessionStorage offline: ${error.message}`);
      }
    }
  }
  
  /**
   * Vérifie IndexedDB
   */
  async checkIndexedDB() {
    const db = this.databases.indexedDB;
    const startTime = Date.now();
    const previousStatus = db.status; // 🔥 v4.0.7: Mémoriser l'état précédent
    
    try {
      // Test d'ouverture de connexion
      const request = indexedDB.open('__db_test__', 1);
      
      await new Promise((resolve, reject) => {
        request.onsuccess = () => {
          const database = request.result;
          database.close();
          indexedDB.deleteDatabase('__db_test__');
          resolve();
        };
        
        request.onerror = () => {
          reject(new Error(request.error?.message || 'IndexedDB error'));
        };
        
        request.onupgradeneeded = (event) => {
          const database = event.target.result;
          if (!database.objectStoreNames.contains('test')) {
            database.createObjectStore('test', { keyPath: 'id' });
          }
        };
        
        // Timeout après 3 secondes
        setTimeout(() => reject(new Error('Timeout')), 3000);
      });
      
      db.status = 'online';
      db.lastError = null;
      db.failureCount = 0;
      db.active = true;
      db.responseTime = Date.now() - startTime;
      db.lastCheck = new Date().toISOString();
      
      // 🔥 v4.0.7: Ne logger QUE lors des changements d'état
      if (previousStatus !== 'online') {
        console.log(`[DatabaseManager] ✅ IndexedDB online (${db.responseTime}ms) - Récupération réussie`);
      }
      
    } catch (error) {
      db.status = 'offline';
      db.lastError = error.message;
      db.failureCount++;
      db.responseTime = Date.now() - startTime;
      db.lastCheck = new Date().toISOString();
      db.active = false;
      
      db.downtime.push({
        timestamp: new Date().toISOString(),
        error: error.message,
        duration: null
      });
      
      if (db.downtime.length > 10) {
        db.downtime = db.downtime.slice(-10);
      }
      
      // 🔥 v4.0.7: Ne logger QUE lors du premier échec
      if (previousStatus !== 'offline') {
        console.error(`[DatabaseManager] ❌ IndexedDB offline: ${error.message}`);
      }
    }
  }
  
  /**
   * Vérifie la table comments_store (D3)
   * v10.3.2: Monitoring de la table D3 pour commentaires isolés
   */
  async checkCommentsStore() {
    const db = this.databases.commentsStore;
    const startTime = Date.now();
    const previousStatus = db.status;
    
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 5000);
      
      const response = await fetch(db.endpoint, {
        method: 'GET',
        headers: {
          'Accept': 'application/json'
        },
        signal: controller.signal
      });
      
      clearTimeout(timeoutId);
      
      const responseTime = Date.now() - startTime;
      
      if (response.ok) {
        const data = await response.json();
        db.count = data.count || 0;
        db.status = 'online';
        db.lastError = null;
        db.failureCount = 0;
        db.active = true;
        db.responseTime = responseTime;
        db.lastCheck = new Date().toISOString();
        
        if (previousStatus !== 'online') {
          console.log(`[DatabaseManager] ✅ comments_store (D3) online (${db.count} commentaires, ${responseTime}ms)`);
        }
      } else {
        throw new Error(`HTTP ${response.status}`);
      }
      
    } catch (error) {
      db.status = 'offline';
      db.lastError = error.message;
      db.failureCount++;
      db.responseTime = Date.now() - startTime;
      db.lastCheck = new Date().toISOString();
      db.active = false;
      db.count = 0;
      
      db.downtime.push({
        timestamp: new Date().toISOString(),
        error: error.message,
        duration: null
      });
      
      if (db.downtime.length > 10) {
        db.downtime = db.downtime.slice(-10);
      }
      
      if (previousStatus !== 'offline') {
        console.error(`[DatabaseManager] ❌ comments_store (D3) offline: ${error.message}`);
      }
    }
  }
  
  /**
   * Vérifie la table downtime_justifications (Arrêts & Justifications)
   * v10.3.2: Monitoring de la table des justifications d'arrêts
   */
  async checkDowntimeJustifications() {
    const db = this.databases.downtimeJustifications;
    const startTime = Date.now();
    const previousStatus = db.status;
    
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 5000);
      
      const response = await fetch(db.endpoint, {
        method: 'GET',
        headers: {
          'Accept': 'application/json'
        },
        signal: controller.signal
      });
      
      clearTimeout(timeoutId);
      
      const responseTime = Date.now() - startTime;
      
      if (response.ok) {
        const data = await response.json();
        db.count = data.count || 0;
        db.status = 'online';
        db.lastError = null;
        db.failureCount = 0;
        db.active = true;
        db.responseTime = responseTime;
        db.lastCheck = new Date().toISOString();
        
        if (previousStatus !== 'online') {
          console.log(`[DatabaseManager] ✅ downtime_justifications online (${db.count} arrêts, ${responseTime}ms)`);
        }
      } else {
        throw new Error(`HTTP ${response.status}`);
      }
      
    } catch (error) {
      db.status = 'offline';
      db.lastError = error.message;
      db.failureCount++;
      db.responseTime = Date.now() - startTime;
      db.lastCheck = new Date().toISOString();
      db.active = false;
      db.count = 0;
      
      db.downtime.push({
        timestamp: new Date().toISOString(),
        error: error.message,
        duration: null
      });
      
      if (db.downtime.length > 10) {
        db.downtime = db.downtime.slice(-10);
      }
      
      if (previousStatus !== 'offline') {
        console.error(`[DatabaseManager] ❌ downtime_justifications offline: ${error.message}`);
      }
    }
  }
  
  /**
   * Vérifie D2 (webapp-history) - Base historique/audit
   * v10.2.7: Ajout monitoring D2 pour audit trail et backup
   */
  async checkD2History() {
    const db = this.databases.d2History;
    const startTime = Date.now();
    const previousStatus = db.status;
    
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 5000);
      
      const response = await fetch(db.endpoint, {
        method: 'GET',
        headers: {
          'Accept': 'application/json'
        },
        signal: controller.signal
      });
      
      clearTimeout(timeoutId);
      
      const responseTime = Date.now() - startTime;
      
      if (response.ok) {
        const data = await response.json();
        
        // Vérifier que D2 est connecté
        if (data.databases?.d2?.status === 'connected') {
          db.auditCount = data.databases.d2.tables?.audit_trail || 0;
          db.backupCount = data.databases.d2.tables?.production_data_backup || 0;
          db.status = 'online';
          db.lastError = null;
          db.failureCount = 0;
          db.active = true;
          db.responseTime = responseTime;
          db.lastCheck = new Date().toISOString();
          
          if (previousStatus !== 'online') {
            console.log(`[DatabaseManager] ✅ D2 History online (${db.auditCount} audits, ${db.backupCount} backups, ${responseTime}ms)`);
          }
        } else {
          throw new Error(data.databases?.d2?.error || 'D2 not connected');
        }
      } else {
        throw new Error(`HTTP ${response.status}`);
      }
      
    } catch (error) {
      db.status = 'offline';
      db.lastError = error.message;
      db.failureCount++;
      db.responseTime = Date.now() - startTime;
      db.lastCheck = new Date().toISOString();
      db.active = false;
      db.auditCount = 0;
      db.backupCount = 0;
      
      db.downtime.push({
        timestamp: new Date().toISOString(),
        error: error.message,
        duration: null
      });
      
      if (db.downtime.length > 10) {
        db.downtime = db.downtime.slice(-10);
      }
      
      if (previousStatus !== 'offline') {
        console.error(`[DatabaseManager] ❌ D2 History offline: ${error.message}`);
      }
    }
  }
  
  /**
   * Réactive une base de données spécifique
   */
  async reactivateDatabase(dbKey) {
    console.log(`[DatabaseManager] 🔄 Tentative de réactivation: ${dbKey}`);
    
    const db = this.databases[dbKey];
    if (!db) {
      console.error(`[DatabaseManager] ❌ Base de données inconnue: ${dbKey}`);
      return { success: false, message: 'Base de données inconnue' };
    }
    
    // Réinitialiser les compteurs
    db.failureCount = 0;
    db.lastError = null;
    
    // Tentative de check immédiat
    switch (dbKey) {
      case 'd1':
        await this.checkD1Database();
        break;
      case 'localStorage':
        await this.checkLocalStorage();
        break;
      case 'sessionStorage':
        await this.checkSessionStorage();
        break;
      case 'indexedDB':
        await this.checkIndexedDB();
        break;
      case 'commentsStore':
        await this.checkCommentsStore();
        break;
      case 'downtimeJustifications':
        await this.checkDowntimeJustifications();
        break;
      case 'd2History':
        await this.checkD2History();
        break;
    }
    
    // Notifier les listeners
    this.notifyListeners();
    
    if (db.status === 'online') {
      console.log(`[DatabaseManager] ✅ ${dbKey} réactivée avec succès`);
      return { 
        success: true, 
        message: `${db.name} réactivée avec succès`,
        responseTime: db.responseTime
      };
    } else {
      console.error(`[DatabaseManager] ❌ Échec réactivation ${dbKey}: ${db.lastError}`);
      return { 
        success: false, 
        message: `Échec: ${db.lastError}`,
        error: db.lastError
      };
    }
  }
  
  /**
   * Réactive toutes les bases de données offline
   */
  async reactivateAllDatabases() {
    console.log('[DatabaseManager] 🔄 Réactivation de toutes les bases...');
    
    const results = {};
    
    for (const [key, db] of Object.entries(this.databases)) {
      if (db.status === 'offline') {
        results[key] = await this.reactivateDatabase(key);
      } else {
        results[key] = { 
          success: true, 
          message: 'Déjà en ligne',
          skipped: true 
        };
      }
    }
    
    return results;
  }
  
  /**
   * Nettoie les caches locaux (localStorage, sessionStorage)
   */
  clearLocalCaches() {
    try {
      // Sauvegarder les données critiques
      const criticalKeys = [
        'queueManager_queue',
        'production_targets',
        'auth_token'
      ];
      
      const backup = {};
      criticalKeys.forEach(key => {
        const value = localStorage.getItem(key);
        if (value) {
          backup[key] = value;
        }
      });
      
      // Nettoyer
      localStorage.clear();
      sessionStorage.clear();
      
      // Restaurer les données critiques
      Object.entries(backup).forEach(([key, value]) => {
        localStorage.setItem(key, value);
      });
      
      console.log('[DatabaseManager] 🧹 Caches locaux nettoyés (données critiques préservées)');
      return { success: true, message: 'Caches nettoyés avec succès' };
      
    } catch (error) {
      console.error('[DatabaseManager] ❌ Erreur nettoyage caches:', error);
      return { success: false, message: error.message };
    }
  }
  
  /**
   * Obtient le statut de toutes les bases
   */
  getDatabasesStatus() {
    return {
      databases: this.databases,
      summary: {
        total: Object.keys(this.databases).length,
        online: Object.values(this.databases).filter(db => db.status === 'online').length,
        offline: Object.values(this.databases).filter(db => db.status === 'offline').length,
        unknown: Object.values(this.databases).filter(db => db.status === 'unknown').length
      },
      timestamp: new Date().toISOString()
    };
  }
  
  /**
   * Ajoute un listener pour les changements d'état
   */
  addListener(callback) {
    this.listeners.push(callback);
  }
  
  /**
   * Retire un listener
   */
  removeListener(callback) {
    this.listeners = this.listeners.filter(cb => cb !== callback);
  }
  
  /**
   * Notifie tous les listeners
   */
  notifyListeners() {
    const status = this.getDatabasesStatus();
    this.listeners.forEach(callback => {
      try {
        callback(status);
      } catch (error) {
        console.error('[DatabaseManager] Erreur listener:', error);
      }
    });
  }
  
  /**
   * Obtient des recommandations basées sur l'état
   */
  getRecommendations() {
    const recommendations = [];
    
    Object.entries(this.databases).forEach(([key, db]) => {
      if (db.status === 'offline') {
        recommendations.push({
          severity: 'critical',
          database: key,
          message: `${db.name} est hors ligne`,
          action: `Cliquez sur "Réactiver" pour tenter une reconnexion`,
          error: db.lastError
        });
      } else if (db.failureCount > 0 && db.status === 'online') {
        recommendations.push({
          severity: 'warning',
          database: key,
          message: `${db.name} a eu ${db.failureCount} échecs récents`,
          action: 'Surveillez la stabilité de cette base'
        });
      } else if (db.responseTime && db.responseTime > 1000) {
        recommendations.push({
          severity: 'info',
          database: key,
          message: `${db.name} a un temps de réponse élevé (${db.responseTime}ms)`,
          action: 'Vérifiez votre connexion réseau'
        });
      }
    });
    
    return recommendations;
  }
  
  /**
   * Destruction du gestionnaire
   */
  destroy() {
    this.stopMonitoring();
    this.listeners = [];
    console.log('[DatabaseManager] 🗑️ Gestionnaire détruit');
  }
}

// Export global
window.DatabaseManager = DatabaseManager;
