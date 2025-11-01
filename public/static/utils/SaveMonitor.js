/**
 * 🚨 SaveMonitor - Système Intelligent de Monitoring des Sauvegardes
 * 
 * Architecture avancée :
 * - Machine à états pour tracking précis
 * - Event-driven pour réactivité temps réel
 * - Pattern matching pour diagnostic automatique
 * - Circuit breaker pour protection contre cascades d'erreurs
 * - Health scoring pour prédiction de défaillances
 * 
 * @version 1.0.0
 */

class SaveMonitor {
  constructor() {
    // 📊 ÉTAT DU SYSTÈME
    this.saveStates = new Map(); // Map<rowId, SaveState>
    this.globalHealth = {
      status: 'healthy',        // 'healthy' | 'degraded' | 'critical'
      score: 100,               // 0-100
      lastUpdate: Date.now(),
      errors: []
    };
    
    // 🔄 STATISTIQUES TEMPS RÉEL
    this.stats = {
      totalSaves: 0,
      successfulSaves: 0,
      failedSaves: 0,
      pendingSaves: 0,
      averageSaveTime: 0,
      lastSaveTimestamp: null
    };
    
    // 🧠 CIRCUIT BREAKER PATTERN
    this.circuitBreaker = {
      state: 'closed',          // 'closed' | 'open' | 'half-open'
      failures: 0,
      threshold: 5,             // Ouvrir après 5 échecs
      resetTimeout: 30000,      // 30 secondes
      lastFailure: null
    };
    
    // 🎯 DÉTECTION D'ANOMALIES
    this.anomalyDetector = {
      patterns: new Map(),      // Map<errorType, count>
      lastErrors: [],           // Circular buffer des 10 dernières erreurs
      maxErrors: 10
    };
    
    // 📡 EVENT LISTENERS
    this.listeners = new Map();
    
    // 🔧 CONFIGURATION
    this.config = {
      healthCheckInterval: 5000,    // 5 secondes
      maxRetries: 3,
      retryDelay: 1000,             // 1 seconde
      healthScoreDecay: 5,          // -5 points par erreur
      healthScoreRecovery: 1,       // +1 point par succès
      autoHeal: true
    };
    
    // 🔥 v4.0.21: THROTTLE/DEBOUNCE pour health-changed
    // Évite de spammer les événements pendant le traitement par batch
    this.healthUpdateDebounce = {
      timeout: null,
      delay: 500,                   // Attendre 500ms après dernière mise à jour
      lastState: null,              // Tracker le dernier état émis
      pendingUpdate: false          // Flag pour savoir si update en attente
    };
    
    // 🚀 DÉMARRAGE
    this.init();
  }
  
  /**
   * 🚀 INITIALISATION
   */
  init() {
    console.log('🚨 [SaveMonitor v1.0.0] Initialisation du système intelligent...');
    
    // Démarrer le health check périodique
    this.startHealthCheck();
    
    // S'intégrer avec QueueManager
    this.integrateWithQueueManager();
    
    // Écouter les événements globaux
    this.setupGlobalListeners();
    
    console.log('✅ [SaveMonitor] Système de monitoring actif');
  }
  
  /**
   * 🔌 MÉTHODE PUBLIQUE : Attacher au QueueManager
   * Peut être appelée explicitement depuis l'extérieur
   */
  attachToQueueManager(queueManager) {
    if (!queueManager) {
      console.error('❌ [SaveMonitor] QueueManager invalide fourni');
      return;
    }
    
    // Stocker la référence
    this.queueManager = queueManager;
    
    // Lancer l'intégration
    this.integrateWithQueueManager();
  }
  
  /**
   * 📡 INTÉGRATION AVEC QUEUEMANAGER
   */
  integrateWithQueueManager() {
    if (!window.queueManager) {
      console.warn('⚠️ [SaveMonitor] QueueManager non disponible, tentative de reconnexion...');
      setTimeout(() => this.integrateWithQueueManager(), 1000);
      return;
    }
    
    // Écouter les événements de sauvegarde
    window.queueManager.on('save-start', (data) => {
      this.onSaveStart(data);
    });
    
    window.queueManager.on('save-success', (data) => {
      this.onSaveSuccess(data);
    });
    
    window.queueManager.on('save-error', (data) => {
      this.onSaveError(data);
    });
    
    window.queueManager.on('queue-empty', () => {
      this.onQueueEmpty();
    });
    
    console.log('✅ [SaveMonitor] Intégration QueueManager réussie');
  }
  
  /**
   * 🎯 ÉVÉNEMENT : DÉBUT DE SAUVEGARDE
   */
  onSaveStart(data) {
    const { id, hour, team } = data.item?.data || {};
    const rowId = `${hour}_${team}`;
    
    this.saveStates.set(rowId, {
      status: 'pending',
      id: id,
      hour: hour,
      team: team,
      startTime: Date.now(),
      retries: 0,
      error: null
    });
    
    this.stats.pendingSaves++;
    this.stats.totalSaves++;
    
    this.updateGlobalHealth();
    this.emit('save-state-changed', { rowId, state: 'pending' });
  }
  
  /**
   * ✅ ÉVÉNEMENT : SAUVEGARDE RÉUSSIE
   */
  onSaveSuccess(data) {
    const { id, hour, team } = data.item?.data || {};
    const rowId = `${hour}_${team}`;
    
    const state = this.saveStates.get(rowId);
    if (state) {
      const saveTime = Date.now() - state.startTime;
      
      this.saveStates.set(rowId, {
        ...state,
        status: 'success',
        endTime: Date.now(),
        saveTime: saveTime
      });
      
      this.stats.successfulSaves++;
      this.stats.pendingSaves = Math.max(0, this.stats.pendingSaves - 1);
      this.stats.lastSaveTimestamp = Date.now();
      
      // Mise à jour temps moyen
      this.updateAverageSaveTime(saveTime);
      
      // Améliorer le health score
      this.improveHealthScore();
      
      // Reset circuit breaker en cas de succès
      if (this.circuitBreaker.state === 'half-open') {
        this.circuitBreaker.state = 'closed';
        this.circuitBreaker.failures = 0;
      }
    }
    
    this.updateGlobalHealth();
    this.emit('save-state-changed', { rowId, state: 'success' });
  }
  
  /**
   * ❌ ÉVÉNEMENT : ÉCHEC DE SAUVEGARDE
   */
  onSaveError(data) {
    const { id, hour, team } = data.item?.data || {};
    const error = data.error || new Error('Unknown error');
    const rowId = `${hour}_${team}`;
    
    const state = this.saveStates.get(rowId);
    if (state) {
      this.saveStates.set(rowId, {
        ...state,
        status: 'error',
        error: this.analyzeError(error),
        endTime: Date.now(),
        retries: (state.retries || 0) + 1
      });
      
      this.stats.failedSaves++;
      this.stats.pendingSaves = Math.max(0, this.stats.pendingSaves - 1);
      
      // Dégrader le health score
      this.degradeHealthScore(error);
      
      // Enregistrer dans l'anomaly detector
      this.recordAnomaly(error);
      
      // Gérer le circuit breaker
      this.handleCircuitBreaker();
      
      // Déclencher alerte si critique
      if (this.globalHealth.status === 'critical') {
        this.triggerCriticalAlert();
      }
    }
    
    this.updateGlobalHealth();
    this.emit('save-state-changed', { rowId, state: 'error', error });
    this.emit('critical-error', { rowId, error: this.analyzeError(error) });
  }
  
  /**
   * 🔍 ANALYSE INTELLIGENTE DE L'ERREUR
   */
  analyzeError(error) {
    const analysis = {
      type: 'unknown',
      severity: 'medium',
      message: error.message || 'Erreur inconnue',
      category: 'general',
      solution: 'Réessayer la sauvegarde',
      technicalDetails: {},
      timestamp: Date.now()
    };
    
    // 🔍 PATTERN MATCHING INTELLIGENT
    
    // 1️⃣ ERREURS RÉSEAU
    if (error.message?.includes('fetch') || error.message?.includes('network')) {
      analysis.type = 'network';
      analysis.severity = 'high';
      analysis.category = 'Connexion';
      analysis.message = 'Problème de connexion réseau';
      analysis.solution = 'Vérifier votre connexion Internet. Les données seront sauvegardées automatiquement dès que la connexion sera rétablie.';
      analysis.technicalDetails = {
        errorName: error.name,
        stack: error.stack,
        offline: !navigator.onLine
      };
    }
    
    // 2️⃣ ERREURS 429 (RATE LIMIT)
    else if (error.status === 429 || error.message?.includes('429') || error.message?.includes('rate limit')) {
      analysis.type = 'rate_limit';
      analysis.severity = 'high';
      analysis.category = 'Limite de requêtes';
      analysis.message = 'Trop de requêtes simultanées (429)';
      analysis.solution = 'Le système va ralentir automatiquement. Attendez 30 secondes avant de continuer.';
      analysis.technicalDetails = {
        retryAfter: error.headers?.['retry-after'],
        queueSize: window.queueManager?.getQueue().length
      };
    }
    
    // 3️⃣ ERREURS 503 (SERVICE UNAVAILABLE)
    else if (error.status === 503 || error.message?.includes('503')) {
      analysis.type = 'service_unavailable';
      analysis.severity = 'critical';
      analysis.category = 'Service indisponible';
      analysis.message = 'Base de données D1 temporairement indisponible';
      analysis.solution = 'Le service est temporairement indisponible. Les données sont en sécurité dans la file d\'attente locale et seront sauvegardées automatiquement.';
      analysis.technicalDetails = {
        d1Status: 'unavailable',
        localQueueSize: window.queueManager?.getQueue().length
      };
    }
    
    // 4️⃣ ERREURS 400 (BAD REQUEST)
    else if (error.status === 400) {
      analysis.type = 'validation';
      analysis.severity = 'critical';  // 🔥 v4.0.49c: Monté à critical pour visibilité
      analysis.category = 'Données invalides';
      analysis.message = error.details?.message || error.message || 'Données de sauvegarde invalides';
      analysis.solution = 'Activer "Dépannage Automatique" dans Réglages Alerte pour corriger automatiquement les valeurs null/undefined.';
      analysis.technicalDetails = {
        requestData: error.requestData,
        serverError: error.details || {},
        status: 400
      };
    }
    
    // 5️⃣ ERREURS 401/403 (AUTHENTIFICATION)
    else if (error.status === 401 || error.status === 403) {
      analysis.type = 'auth';
      analysis.severity = 'critical';
      analysis.category = 'Authentification';
      analysis.message = 'Session expirée ou droits insuffisants';
      analysis.solution = 'Recharger la page pour vous reconnecter.';
      analysis.technicalDetails = {
        status: error.status,
        needsReauth: true
      };
    }
    
    // 6️⃣ ERREURS TIMEOUT
    else if (error.name === 'AbortError' || error.message?.includes('timeout')) {
      analysis.type = 'timeout';
      analysis.severity = 'high';
      analysis.category = 'Délai dépassé';
      analysis.message = 'La sauvegarde a pris trop de temps';
      analysis.solution = 'Connexion lente détectée. Le système va réessayer avec un délai plus long.';
      analysis.technicalDetails = {
        timeout: 'exceeded'
      };
    }
    
    // 7️⃣ ERREURS QUOTA (STORAGE)
    else if (error.name === 'QuotaExceededError') {
      analysis.type = 'quota';
      analysis.severity = 'critical';
      analysis.category = 'Stockage saturé';
      analysis.message = 'Espace de stockage local saturé';
      analysis.solution = 'Vider le cache du navigateur ou utiliser un navigateur différent.';
      analysis.technicalDetails = {
        storageUsed: this.getStorageUsage()
      };
    }
    
    return analysis;
  }
  
  /**
   * 🔄 CIRCUIT BREAKER PATTERN
   */
  handleCircuitBreaker() {
    this.circuitBreaker.failures++;
    this.circuitBreaker.lastFailure = Date.now();
    
    if (this.circuitBreaker.failures >= this.circuitBreaker.threshold) {
      if (this.circuitBreaker.state === 'closed') {
        console.error('🚨 [SaveMonitor] Circuit breaker OUVERT - Système en mode dégradé');
        this.circuitBreaker.state = 'open';
        
        // Auto-guérison après timeout
        setTimeout(() => {
          console.log('🔄 [SaveMonitor] Circuit breaker en mode HALF-OPEN - Test de guérison...');
          this.circuitBreaker.state = 'half-open';
          this.circuitBreaker.failures = 0;
        }, this.circuitBreaker.resetTimeout);
      }
    }
  }
  
  /**
   * 📊 MISE À JOUR DU HEALTH SCORE
   */
  degradeHealthScore(error) {
    const analysis = this.analyzeError(error);
    let penalty = this.config.healthScoreDecay;
    
    // Pénalités variables selon la sévérité
    if (analysis.severity === 'critical') penalty = 15;
    else if (analysis.severity === 'high') penalty = 10;
    else if (analysis.severity === 'medium') penalty = 5;
    
    this.globalHealth.score = Math.max(0, this.globalHealth.score - penalty);
  }
  
  improveHealthScore() {
    this.globalHealth.score = Math.min(100, this.globalHealth.score + this.config.healthScoreRecovery);
  }
  
  /**
   * 🎯 MISE À JOUR DE L'ÉTAT GLOBAL
   */
  updateGlobalHealth() {
    const pendingCount = this.stats.pendingSaves;
    const errorCount = Array.from(this.saveStates.values()).filter(s => s.status === 'error').length;
    const successRate = this.stats.totalSaves > 0 
      ? (this.stats.successfulSaves / this.stats.totalSaves) * 100 
      : 100;
    
    // Déterminer le statut global
    let status = 'healthy';
    if (this.circuitBreaker.state === 'open' || this.globalHealth.score < 30) {
      status = 'critical';
    } else if (errorCount > 0 || this.globalHealth.score < 70) {
      status = 'degraded';
    }
    
    this.globalHealth = {
      ...this.globalHealth,
      status: status,
      lastUpdate: Date.now(),
      pendingCount: pendingCount,
      errorCount: errorCount,
      successRate: successRate, // 🔥 v4.0.8: Garder comme nombre pour permettre .toFixed() dans UI
      circuitBreakerState: this.circuitBreaker.state
    };
    
    // 🔥 v4.0.21: DEBOUNCED EMISSION pour éviter spam pendant batch processing
    // Au lieu d'émettre immédiatement, on attend 500ms après la dernière mise à jour
    this.scheduleHealthChangedEmission();
  }
  
  /**
   * 🔥 v4.0.21: NOUVELLE MÉTHODE - Émission debouncée des événements health-changed
   * Évite de spammer les listeners pendant le traitement séquentiel des batches
   */
  scheduleHealthChangedEmission() {
    // Clear le timeout existant si présent
    if (this.healthUpdateDebounce.timeout) {
      clearTimeout(this.healthUpdateDebounce.timeout);
    }
    
    // Créer un state snapshot pour change detection
    const currentState = JSON.stringify({
      status: this.globalHealth.status,
      score: this.globalHealth.score,
      pendingCount: this.globalHealth.pendingCount,
      errorCount: this.globalHealth.errorCount
    });
    
    // 🚀 OPTIMISATION: Ne pas émettre si aucun changement réel
    if (this.healthUpdateDebounce.lastState === currentState) {
      return; // État identique, skip emission
    }
    
    // Marquer qu'une mise à jour est en attente
    this.healthUpdateDebounce.pendingUpdate = true;
    
    // Programmer l'émission après le délai de debounce
    this.healthUpdateDebounce.timeout = setTimeout(() => {
      // Émettre seulement si toujours pending (pas annulé entre-temps)
      if (this.healthUpdateDebounce.pendingUpdate) {
        this.healthUpdateDebounce.lastState = currentState;
        this.healthUpdateDebounce.pendingUpdate = false;
        
        // Émettre l'événement
        this.emit('health-changed', this.globalHealth);
      }
    }, this.healthUpdateDebounce.delay);
  }
  
  /**
   * 📊 DÉTECTION D'ANOMALIES
   */
  recordAnomaly(error) {
    const analysis = this.analyzeError(error);
    
    // Enregistrer dans le pattern detector
    const count = this.anomalyDetector.patterns.get(analysis.type) || 0;
    this.anomalyDetector.patterns.set(analysis.type, count + 1);
    
    // Circular buffer des erreurs
    this.anomalyDetector.lastErrors.push(analysis);
    if (this.anomalyDetector.lastErrors.length > this.anomalyDetector.maxErrors) {
      this.anomalyDetector.lastErrors.shift();
    }
    
    // Détection de patterns répétitifs
    if (count >= 3) {
      console.error(`🚨 [SaveMonitor] ANOMALIE DÉTECTÉE: ${analysis.type} répété ${count + 1} fois`);
      this.emit('anomaly-detected', { type: analysis.type, count: count + 1 });
    }
  }
  
  /**
   * 🚨 ALERTE CRITIQUE
   */
  triggerCriticalAlert() {
    console.error('🚨🚨🚨 [SaveMonitor] ALERTE CRITIQUE - SYSTÈME DE SAUVEGARDE EN DÉFAILLANCE');
    
    const criticalErrors = Array.from(this.saveStates.values())
      .filter(s => s.status === 'error')
      .map(s => ({
        hour: s.hour,
        team: s.team,
        error: s.error,
        retries: s.retries
      }));
    
    this.emit('critical-alert', {
      message: 'Plusieurs sauvegardes ont échoué',
      errors: criticalErrors,
      health: this.globalHealth,
      timestamp: Date.now()
    });
  }
  
  /**
   * 🔄 HEALTH CHECK PÉRIODIQUE
   */
  startHealthCheck() {
    setInterval(() => {
      this.performHealthCheck();
    }, this.config.healthCheckInterval);
  }
  
  performHealthCheck() {
    // Vérifier si QueueManager est opérationnel
    const queueOperational = window.queueManager?.isProcessing !== undefined;
    
    // Vérifier si localStorage est disponible
    let storageAvailable = false;
    try {
      localStorage.setItem('_health_check', '1');
      localStorage.removeItem('_health_check');
      storageAvailable = true;
    } catch (e) {
      storageAvailable = false;
    }
    
    // Vérifier la connectivité
    const online = navigator.onLine;
    
    const healthReport = {
      timestamp: Date.now(),
      queueOperational,
      storageAvailable,
      online,
      globalHealth: this.globalHealth,
      stats: this.stats
    };
    
    this.emit('health-check', healthReport);
    
    // Déclencher warning si problème détecté
    if (!queueOperational || !storageAvailable || !online) {
      console.warn('⚠️ [SaveMonitor] Problème détecté dans le health check:', healthReport);
    }
  }
  
  /**
   * 📊 STATISTIQUES
   */
  updateAverageSaveTime(saveTime) {
    const count = this.stats.successfulSaves;
    const currentAvg = this.stats.averageSaveTime;
    this.stats.averageSaveTime = ((currentAvg * (count - 1)) + saveTime) / count;
  }
  
  getStorageUsage() {
    try {
      let total = 0;
      for (let key in localStorage) {
        if (localStorage.hasOwnProperty(key)) {
          total += localStorage[key].length + key.length;
        }
      }
      return {
        used: total,
        usedKB: (total / 1024).toFixed(2),
        usedMB: (total / 1024 / 1024).toFixed(2)
      };
    } catch (e) {
      return { error: e.message };
    }
  }
  
  /**
   * 🎯 OBTENIR L'ÉTAT GLOBAL
   */
  getGlobalHealth() {
    return {
      ...this.globalHealth,
      stats: this.stats,
      circuitBreaker: this.circuitBreaker,
      anomalies: {
        patterns: Object.fromEntries(this.anomalyDetector.patterns),
        recentErrors: this.anomalyDetector.lastErrors.slice(-5)
      }
    };
  }
  
  /**
   * 📊 OBTENIR TOUTES LES ERREURS
   */
  getAllErrors() {
    return Array.from(this.saveStates.values())
      .filter(s => s.status === 'error')
      .map(s => ({
        rowId: `${s.hour}_${s.team}`,
        hour: s.hour,
        team: s.team,
        error: s.error,
        retries: s.retries,
        timestamp: s.endTime
      }))
      .sort((a, b) => b.timestamp - a.timestamp);
  }
  
  /**
   * 🔥 v4.0.9: OBTENIR L'ÉTAT DU CIRCUIT BREAKER
   */
  getCircuitBreakerState() {
    return { ...this.circuitBreaker };
  }
  
  /**
   * 🔥 v4.0.9: OBTENIR LES ANOMALIES
   */
  getAnomalies() {
    return {
      patterns: Object.fromEntries(this.anomalyDetector.patterns),
      recentErrors: this.anomalyDetector.lastErrors.slice(-5)
    };
  }
  
  /**
   * 🔄 RÉESSAYER TOUTES LES SAUVEGARDES ÉCHOUÉES
   */
  async retryAllFailed() {
    const failedStates = Array.from(this.saveStates.entries())
      .filter(([_, state]) => state.status === 'error');
    
    console.log(`🔄 [SaveMonitor] Réessai de ${failedStates.length} sauvegarde(s) échouée(s)...`);
    
    for (const [rowId, state] of failedStates) {
      // Remettre en queue
      if (window.queueManager && state.id) {
        // Récupérer les données de la ligne
        const row = document.querySelector(`tr[data-id="${state.id}"]`);
        if (row && window.productionDashboard) {
          await window.productionDashboard.autoSaveRow(row);
        }
      }
    }
  }
  
  /**
   * 🎯 EVENT SYSTEM
   */
  on(eventName, callback) {
    if (!this.listeners.has(eventName)) {
      this.listeners.set(eventName, []);
    }
    this.listeners.get(eventName).push(callback);
  }
  
  emit(eventName, data) {
    const callbacks = this.listeners.get(eventName) || [];
    callbacks.forEach(callback => {
      try {
        callback(data);
      } catch (error) {
        console.error(`[SaveMonitor] Error in event listener '${eventName}':`, error);
      }
    });
  }
  
  /**
   * 🔧 CONFIGURATION GLOBALE
   */
  setupGlobalListeners() {
    // Écouter les changements de connectivité
    window.addEventListener('online', () => {
      console.log('✅ [SaveMonitor] Connexion rétablie');
      this.globalHealth.score = Math.min(100, this.globalHealth.score + 10);
      this.updateGlobalHealth();
      this.emit('connectivity-restored');
    });
    
    window.addEventListener('offline', () => {
      console.warn('⚠️ [SaveMonitor] Connexion perdue');
      this.globalHealth.score = Math.max(0, this.globalHealth.score - 20);
      this.updateGlobalHealth();
      this.emit('connectivity-lost');
    });
  }
  
  /**
   * 🎯 VÉRIFIER SI QUEUE EST VIDE
   */
  onQueueEmpty() {
    console.log('✅ [SaveMonitor] File d\'attente vide - Toutes les sauvegardes traitées');
    this.emit('all-saved');
  }
}

// 🚀 EXPORT GLOBAL DE LA CLASSE
window.SaveMonitor = SaveMonitor;
console.log('✅ [SaveMonitor] Classe exportée globalement');

// 🚀 INITIALISATION GLOBALE
if (!window.saveMonitor) {
  window.saveMonitor = new SaveMonitor();
  console.log('✅ [SaveMonitor] Instance globale créée');
}
