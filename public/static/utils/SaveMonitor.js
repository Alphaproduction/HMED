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
    
    // 📅 v9.8.2: STATISTIQUES JOURNALIÈRES (persistées en localStorage)
    this._loadDailyStats();
    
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
      
      // 📅 v9.8.2: Incrémenter stats journalières
      this.incrementDailySave(true);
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
      
      // 📅 v9.8.2: Incrémenter stats journalières (échec)
      this.incrementDailySave(false);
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
  
  /**
   * 🔧 v4.0.64: AUTO-DIAGNOSTIC SYSTÈME
   * Détecte automatiquement les problèmes courants et suggère des solutions
   */
  async runSystemDiagnostics() {
    console.log('🔍 [SaveMonitor] Diagnostic système en cours...');
    
    const diagnostics = {
      timestamp: new Date().toISOString(),
      issues: [],
      fixes: [],
      status: 'healthy'
    };
    
    try {
      // 1. Vérifier format des heures en base de données
      const hourFormatIssue = await this.checkHourFormatConsistency();
      if (hourFormatIssue) {
        diagnostics.issues.push(hourFormatIssue);
        diagnostics.status = 'warning';
      }
      
      // 2. Vérifier que hourly_objective existe pour toutes les lignes
      const objectiveIssue = await this.checkHourlyObjectiveConsistency();
      if (objectiveIssue) {
        diagnostics.issues.push(objectiveIssue);
        diagnostics.status = 'warning';
      }
      
      // 3. Vérifier connexion API
      const apiIssue = await this.checkAPIConnectivity();
      if (apiIssue) {
        diagnostics.issues.push(apiIssue);
        diagnostics.status = 'critical';
      }
      
      // 4. Vérifier cohérence historique vs tableau
      const consistencyIssue = await this.checkHistoryTableConsistency();
      if (consistencyIssue) {
        diagnostics.issues.push(consistencyIssue);
        diagnostics.status = 'warning';
      }
      
      console.log(`📊 [SaveMonitor] Diagnostic terminé: ${diagnostics.issues.length} problème(s) détecté(s)`);
      this.emit('diagnostics-complete', diagnostics);
      
      return diagnostics;
    } catch (error) {
      console.error('❌ [SaveMonitor] Erreur durant diagnostic:', error);
      diagnostics.status = 'error';
      diagnostics.error = error.message;
      return diagnostics;
    }
  }
  
  /**
   * 🔍 Vérifier format des heures (HH:MM vs HHh-HHh)
   */
  async checkHourFormatConsistency() {
    try {
      const response = await fetch('/api/production/diagnostics/hour-formats');
      if (!response.ok) return null;
      
      const data = await response.json();
      
      // Compter les formats
      const hhmmCount = data.formats?.filter(f => f.format === 'HH:MM').length || 0;
      const rangeCount = data.formats?.filter(f => f.format === 'HHh-HHh').length || 0;
      
      if (hhmmCount > 0 && rangeCount > 0) {
        return {
          type: 'hour_format_inconsistency',
          severity: 'warning',
          message: `Formats d'heures mixtes détectés: ${hhmmCount} lignes en HH:MM, ${rangeCount} en HHh-HHh`,
          impact: 'Certaines données peuvent ne pas apparaître dans l\'historique',
          autoFixAvailable: true,
          solution: 'Normaliser tous les formats vers HHh-HHh'
        };
      }
      
      return null;
    } catch (error) {
      console.warn('⚠️ [SaveMonitor] Impossible de vérifier formats d\'heures:', error);
      return null;
    }
  }
  
  /**
   * 🔍 Vérifier que hourly_objective est défini partout
   */
  async checkHourlyObjectiveConsistency() {
    try {
      const response = await fetch('/api/production/diagnostics/missing-objectives');
      if (!response.ok) return null;
      
      const data = await response.json();
      const missingCount = data.missing_count || 0;
      
      if (missingCount > 0) {
        return {
          type: 'missing_hourly_objectives',
          severity: 'warning',
          message: `${missingCount} ligne(s) sans objectif horaire défini`,
          impact: 'Calculs de downtime incorrects pour ces lignes',
          autoFixAvailable: true,
          solution: `Appliquer objectif par défaut (2400) à ${missingCount} ligne(s)`
        };
      }
      
      return null;
    } catch (error) {
      console.warn('⚠️ [SaveMonitor] Impossible de vérifier objectifs horaires:', error);
      return null;
    }
  }
  
  /**
   * 🔍 Vérifier connectivité API
   */
  async checkAPIConnectivity() {
    try {
      const response = await fetch('/api/health', { 
        method: 'GET',
        signal: AbortSignal.timeout(5000)
      });
      
      if (!response.ok) {
        return {
          type: 'api_connectivity',
          severity: 'critical',
          message: `API inaccessible (HTTP ${response.status})`,
          impact: 'Aucune sauvegarde possible',
          autoFixAvailable: false,
          solution: 'Vérifier connexion réseau et état du serveur'
        };
      }
      
      return null;
    } catch (error) {
      return {
        type: 'api_connectivity',
        severity: 'critical',
        message: 'API inaccessible (timeout ou erreur réseau)',
        impact: 'Aucune sauvegarde possible',
        autoFixAvailable: false,
        solution: 'Vérifier connexion réseau'
      };
    }
  }
  
  /**
   * 🔍 Vérifier cohérence historique vs tableau
   */
  async checkHistoryTableConsistency() {
    try {
      const today = new Date().toISOString().split('T')[0];
      
      // Récupérer données historique
      const historyResponse = await fetch('/api/production/history/days');
      if (!historyResponse.ok) return null;
      const historyData = await historyResponse.json();
      const todayHistory = historyData.days?.find(d => d.date === today);
      
      // Récupérer données tableau
      const tableResponse = await fetch(`/api/production/${today}`);
      if (!tableResponse.ok) return null;
      const tableData = await tableResponse.json();
      
      // Calculer downtime du tableau
      let tableDowntime = 0;
      tableData.data?.forEach(line => {
        if (line.hourly_objective && line.quantity_produced !== null) {
          const downtime = line.hourly_objective > line.quantity_produced
            ? (line.hourly_objective - line.quantity_produced) * 60 / line.hourly_objective
            : 0;
          tableDowntime += downtime;
        }
      });
      
      const historyDowntime = todayHistory?.total_downtime_minutes || 0;
      const difference = Math.abs(tableDowntime - historyDowntime);
      
      if (difference > 1) { // Plus d'1 minute de différence
        return {
          type: 'history_table_inconsistency',
          severity: 'warning',
          message: `Incohérence détectée: Historique=${historyDowntime.toFixed(1)}min, Tableau=${tableDowntime.toFixed(1)}min`,
          impact: 'Statistiques incorrectes dans l\'historique',
          autoFixAvailable: true,
          solution: 'Rafraîchir les données de l\'historique'
        };
      }
      
      return null;
    } catch (error) {
      console.warn('⚠️ [SaveMonitor] Impossible de vérifier cohérence:', error);
      return null;
    }
  }
  
  /**
   * 🛠️ v4.0.64: AUTO-RÉPARATION AUTOMATIQUE
   * Applique automatiquement les corrections pour les problèmes détectés
   */
  async autoRepair(diagnostics) {
    console.log('🔧 [SaveMonitor] Démarrage auto-réparation...');
    
    const repairs = {
      timestamp: new Date().toISOString(),
      attempted: [],
      succeeded: [],
      failed: [],
      status: 'completed'
    };
    
    for (const issue of diagnostics.issues) {
      if (!issue.autoFixAvailable) {
        console.log(`⏭️ [SaveMonitor] Réparation manuelle requise pour: ${issue.type}`);
        continue;
      }
      
      repairs.attempted.push(issue.type);
      
      try {
        let fixed = false;
        
        switch (issue.type) {
          case 'hour_format_inconsistency':
            fixed = await this.fixHourFormats();
            break;
            
          case 'missing_hourly_objectives':
            fixed = await this.fixMissingObjectives();
            break;
            
          case 'history_table_inconsistency':
            fixed = await this.refreshHistoryData();
            break;
            
          default:
            console.warn(`⚠️ [SaveMonitor] Type de réparation inconnu: ${issue.type}`);
        }
        
        if (fixed) {
          repairs.succeeded.push({
            type: issue.type,
            message: `${issue.type} réparé avec succès`
          });
          console.log(`✅ [SaveMonitor] ${issue.type} réparé`);
        } else {
          repairs.failed.push({
            type: issue.type,
            message: 'Réparation échouée'
          });
        }
      } catch (error) {
        console.error(`❌ [SaveMonitor] Erreur lors réparation ${issue.type}:`, error);
        repairs.failed.push({
          type: issue.type,
          message: error.message
        });
      }
    }
    
    console.log(`📊 [SaveMonitor] Auto-réparation terminée: ${repairs.succeeded.length} réussies, ${repairs.failed.length} échouées`);
    this.emit('auto-repair-complete', repairs);
    
    return repairs;
  }
  
  /**
   * 🔧 Normaliser les formats d'heures
   */
  async fixHourFormats() {
    try {
      const response = await fetch('/api/production/repair/normalize-hour-formats', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' }
      });
      
      if (response.ok) {
        const result = await response.json();
        console.log(`✅ [SaveMonitor] ${result.updated_count} format(s) normalisé(s)`);
        return true;
      }
      
      return false;
    } catch (error) {
      console.error('❌ [SaveMonitor] Erreur normalisation formats:', error);
      return false;
    }
  }
  
  /**
   * 🔧 Appliquer objectifs par défaut manquants
   */
  async fixMissingObjectives() {
    try {
      const response = await fetch('/api/production/repair/apply-default-objectives', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ default_value: 2400 })
      });
      
      if (response.ok) {
        const result = await response.json();
        console.log(`✅ [SaveMonitor] ${result.updated_count} objectif(s) appliqué(s)`);
        return true;
      }
      
      return false;
    } catch (error) {
      console.error('❌ [SaveMonitor] Erreur application objectifs:', error);
      return false;
    }
  }
  
  /**
   * 🔧 Rafraîchir données historique
   */
  async refreshHistoryData() {
    try {
      // Invalider cache si présent
      if ('caches' in window) {
        const cacheNames = await caches.keys();
        for (const name of cacheNames) {
          if (name.includes('history')) {
            await caches.delete(name);
          }
        }
      }
      
      // Recharger l'historique
      const response = await fetch('/api/production/history/days?refresh=true');
      return response.ok;
    } catch (error) {
      console.error('❌ [SaveMonitor] Erreur rafraîchissement historique:', error);
      return false;
    }
  }
  
  // ═══════════════════════════════════════════════════════════════
  // 📅 v9.8.2: STATISTIQUES JOURNALIÈRES
  // ═══════════════════════════════════════════════════════════════
  
  /**
   * 📅 Charger les stats du jour depuis localStorage
   */
  _loadDailyStats() {
    const today = this._getTodayKey();
    const stored = localStorage.getItem('saveMonitor_dailyStats');
    
    try {
      const parsed = stored ? JSON.parse(stored) : null;
      
      // Si c'est un nouveau jour, réinitialiser
      if (!parsed || parsed.date !== today) {
        this.dailyStats = {
          date: today,
          totalSaves: 0,
          successfulSaves: 0,
          failedSaves: 0,
          lastSaveTime: null,
          firstSaveTime: null
        };
        this._saveDailyStats();
        console.log(`📅 [SaveMonitor v9.8.2] Nouvelles stats journalières pour ${today}`);
      } else {
        this.dailyStats = parsed;
        console.log(`📅 [SaveMonitor v9.8.2] Stats chargées: ${parsed.successfulSaves} sauvegardes aujourd'hui`);
      }
    } catch (e) {
      this.dailyStats = {
        date: today,
        totalSaves: 0,
        successfulSaves: 0,
        failedSaves: 0,
        lastSaveTime: null,
        firstSaveTime: null
      };
    }
  }
  
  /**
   * 💾 Sauvegarder les stats du jour
   */
  _saveDailyStats() {
    try {
      localStorage.setItem('saveMonitor_dailyStats', JSON.stringify(this.dailyStats));
    } catch (e) {
      console.warn('[SaveMonitor] Impossible de sauvegarder dailyStats:', e);
    }
  }
  
  /**
   * 📆 Obtenir la clé du jour (YYYY-MM-DD)
   */
  _getTodayKey() {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  }
  
  /**
   * ✅ Incrémenter le compteur de sauvegardes réussies
   */
  incrementDailySave(success = true) {
    // Vérifier si c'est toujours le même jour
    const today = this._getTodayKey();
    if (this.dailyStats.date !== today) {
      this._loadDailyStats(); // Réinitialise si nouveau jour
    }
    
    this.dailyStats.totalSaves++;
    if (success) {
      this.dailyStats.successfulSaves++;
    } else {
      this.dailyStats.failedSaves++;
    }
    
    const now = Date.now();
    this.dailyStats.lastSaveTime = now;
    if (!this.dailyStats.firstSaveTime) {
      this.dailyStats.firstSaveTime = now;
    }
    
    this._saveDailyStats();
  }
  
  /**
   * 📊 Obtenir les stats journalières
   */
  getDailyStats() {
    // Vérifier si c'est toujours le même jour
    const today = this._getTodayKey();
    if (!this.dailyStats || this.dailyStats.date !== today) {
      this._loadDailyStats();
    }
    return { ...this.dailyStats };
  }
}

// 🚀 EXPORT GLOBAL DE LA CLASSE
window.SaveMonitor = SaveMonitor;
// 🔇 v2.9.17: Log désactivé pour console propre
if (window.CONFIG?.DEBUG) {
  console.log('✅ [SaveMonitor] Classe exportée globalement');
}

// 🚀 INITIALISATION GLOBALE
if (!window.saveMonitor) {
  window.saveMonitor = new SaveMonitor();
  if (window.CONFIG?.DEBUG) {
    console.log('✅ [SaveMonitor] Instance globale créée');
  }
}
