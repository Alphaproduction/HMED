/**
 * QueueManager - Gestion de la file d'attente localStorage
 * VERSION: v4.0.200 - FIX CACHE CDN + PAYLOAD DIAGNOSTIC
 * MISE À JOUR: 2025-11-16 10:56 UTC
 * 
 * 🔥 v4.0.200: VÉRIFICATION CHARGEMENT
 */
console.log('%c🔥🔥🔥 QUEUEMANAGER.JS v4.0.211 CHARGÉ!', 'background: #0f0; color: #000; font-size: 20px; padding: 10px;');
console.log('📍 Timestamp: 1763290096');
console.log('🎯 Fix: Diagnostic payload complet');

/**
 * Architecture:
 * - UI Layer: onChange → enqueue() → localStorage (1-2ms, non-bloquant)
 * - Sync Layer: setInterval(10s) → processQueue() → API (async, n'affecte jamais l'UI)
 * 
 * 🚨 v4.0.1: TRAITEMENT SÉQUENTIEL POUR ÉVITER RATE LIMIT 429
 * - Intervalle sync: 10 secondes (au lieu de 5)
 * - Délai entre requêtes: 500ms (traitement séquentiel)
 * - Backoff automatique: 30s si 429 détecté
 * 
 * 🚨 v2.3.11: Intégration D1 Sessions API pour cohérence forte
 * - Utilise window.d1Session.fetch() au lieu de fetch() natif
 * - Bookmarks automatiquement gérés pour read-after-write garanti
 */
class QueueManager {
  constructor() {
    this.QUEUE_KEY = 'hmed_production_queue';
    this.SYNC_INTERVAL = 10000; // 🚨 v4.0.1: 10 secondes (au lieu de 5) pour éviter rate limit
    this.REQUEST_DELAY = 500; // 🚨 v4.0.1: 500ms entre chaque requête séquentielle
    this.MAX_BATCH_SIZE = 10; // 🚨 v4.0.1: Max 10 requêtes par batch (= 5 secondes de traitement)
    this.MAX_RETRIES = 3;
    this.isProcessing = false;
    this.syncIntervalId = null;
    this.isStarted = false; // 🛡️ v4.0.62: Flag pour éviter démarrages multiples
    
    // 🚀 v3.3.2: Système de backoff global pour erreurs 429
    this.isBackoffActive = false;
    this.backoffUntil = 0;
    this.backoffDuration = 30000; // 30 secondes initial
    this.maxBackoffDuration = 300000; // 5 minutes max
    this.consecutiveRateLimits = 0;
    
    // 🚀 v2.6.36.6: Système d'événements pour architecture réactive
    this.eventListeners = {};
    
    // 🔥 v4.0.49k: Cache local des dernières données sauvegardées (évite GET répétitifs)
    this.lastSavedData = new Map(); // Map<id, payloadData>
    
    // 🚨 v4.0.98: CIRCUIT BREAKER AUTO-FIX - Stop boucles infinies
    this.autoFixExecutions = 0;
    this.AUTO_FIX_MAX_EXECUTIONS = 3;
    this.autoFixBlocked = false;
    this.autoFixBlockedUntil = 0;
  }
  
  /**
   * 🚀 v2.6.36.6: Ajoute un listener pour un événement
   * @param {string} eventName - Nom de l'événement ('save-success', 'ensure-success', etc.)
   * @param {Function} callback - Fonction à appeler
   */
  on(eventName, callback) {
    if (!this.eventListeners[eventName]) {
      this.eventListeners[eventName] = [];
    }
    this.eventListeners[eventName].push(callback);
  }
  
  /**
   * 🚀 v2.6.36.6: Émet un événement
   * @param {string} eventName - Nom de l'événement
   * @param {*} data - Données à passer au callback
   */
  emitEvent(eventName, data) {
    const listeners = this.eventListeners[eventName] || [];
    listeners.forEach(callback => {
      try {
        callback(data);
      } catch (error) {
        window.logger?.error?.bind(window.logger) || console.error('[QueueManager] Error in event listener:', eventName, error);
      }
    });
  }

  /**
   * Démarre le synchroniseur en arrière-plan
   */
  async startBackgroundSync() {
    if (this.syncIntervalId) {
      window.logger?.warn?.bind(window.logger) || console.warn('[QueueManager] Background sync already running');
      return;
    }

    // 🚨 v2.3.15: Attendre que d1Session soit complètement initialisé (évite race condition)
    if (window.logger) window.logger.debug('[QueueManager] En attente de D1 Session...');
    await window.d1SessionReady;
    if (window.logger) window.logger.debug('[QueueManager] D1 Session prête. Démarrage de la synchronisation...');

    window.logger?.debug?.bind(window.logger) || console.log('[QueueManager] Starting background sync (interval: ' + this.SYNC_INTERVAL + 'ms)');
    this.syncIntervalId = setInterval(() => {
      this.processQueue();
    }, this.SYNC_INTERVAL);

    // 🛡️ v4.0.62: NE PLUS démarrer automatiquement
    // Le traitement démarrera UNIQUEMENT via startProcessing() appelé depuis app.js
    window.logger?.debug?.bind(window.logger) || console.log('[QueueManager] Background sync configuré (en attente de startProcessing)');
  }

  /**
   * Arrête le synchroniseur
   */
  stopBackgroundSync() {
    if (this.syncIntervalId) {
      clearInterval(this.syncIntervalId);
      this.syncIntervalId = null;
      this.isStarted = false;
      window.logger?.debug?.bind(window.logger) || console.log('[QueueManager] Background sync stopped');
    }
  }
  
  /**
   * 🚨 v4.0.98: CIRCUIT BREAKER - Vérifie si AUTO-FIX peut être exécuté
   * Protection contre boucles infinies
   */
  shouldExecuteAutoFix(rowId) {
    const now = Date.now();
    
    // Vérifier si circuit breaker actif
    if (this.autoFixBlocked) {
      if (now < this.autoFixBlockedUntil) {
        const remainingSeconds = Math.ceil((this.autoFixBlockedUntil - now) / 1000);
        console.warn(`🚫 [v4.0.98 CIRCUIT BREAKER] AUTO-FIX BLOQUÉ - Cooldown actif (${remainingSeconds}s restantes)`);
        return false;
      } else {
        // Cooldown terminé, réinitialiser
        console.log(`✅ [v4.0.98 CIRCUIT BREAKER] AUTO-FIX réactivé après cooldown`);
        this.autoFixBlocked = false;
        this.autoFixExecutions = 0;
      }
    }
    
    // Incrémenter compteur
    this.autoFixExecutions++;
    console.log(`🔧 [v4.0.98 CIRCUIT BREAKER] AUTO-FIX execution #${this.autoFixExecutions}/${this.AUTO_FIX_MAX_EXECUTIONS} pour row ${rowId}`);
    
    // Vérifier limite atteinte
    if (this.autoFixExecutions >= this.AUTO_FIX_MAX_EXECUTIONS) {
      this.autoFixBlocked = true;
      this.autoFixBlockedUntil = now + (5 * 60 * 1000); // 5 minutes
      
      console.error(`🚫 [v4.0.98 CIRCUIT BREAKER] AUTO-FIX DÉSACTIVÉ`);
      console.error(`   Raison: ${this.autoFixExecutions} exécutions détectées - Boucle infinie probable`);
      console.error(`   Cooldown: 5 minutes`);
      console.error(`   Réactivation: ${new Date(this.autoFixBlockedUntil).toLocaleTimeString()}`);
      
      // Notification utilisateur
      if (window.showToast) {
        window.showToast('⚠️ AUTO-FIX temporairement désactivé (trop d\'exécutions)', 'warning');
      }
      
      return false;
    }
    
    return true;
  }
  
  /**
   * 🛡️ v4.0.62: Démarre le traitement de la file d'attente (appelé depuis app.js)
   * Cette fonction NE DOIT être appelée QUE lorsque APP_STATE.isReady = true
   */
  startProcessing() {
    // Vérifier que l'application est prête
    if (!window.APP_STATE || !window.APP_STATE.isReady) {
      window.logger?.warn?.bind(window.logger) || console.warn('[QueueManager] ⚠️ Demande de démarrage REFUSÉE - APP_STATE n\'est pas prête');
      window.logger?.warn?.bind(window.logger) || console.warn('[QueueManager] Attendez que window.APP_STATE.isReady = true');
      return;
    }
    
    // Éviter démarrages multiples
    if (this.isStarted) {
      window.logger?.debug?.bind(window.logger) || console.log('[QueueManager] Déjà démarré, ignoré');
      return;
    }
    
    this.isStarted = true;
    window.logger?.info?.bind(window.logger) || console.log('[QueueManager] 🟢 Traitement autorisé par Core - Démarrage...');
    
    // Déclencher le premier traitement
    this.processQueue();
    
    window.logger?.debug?.bind(window.logger) || console.log('[QueueManager] ✅ Traitement démarré avec succès');
  }

  /**
   * Ajoute une opération à la file d'attente
   * @param {Object} operation - L'opération à mettre en file
   * @param {string} operation.type - Type d'opération ('save', 'ensure', 'delete')
   * @param {Object} operation.data - Données de l'opération
   * @param {Object} operation.options - Options (ex: {isSilent: true}) 🛡️ v4.0.63
   * @returns {string} - ID de l'opération
   * 
   * 🚀 v4.0.30: Traitement IMMÉDIAT après enqueue pour mise à jour temps réel
   * 🛡️ v4.0.63: Support flag isSilent pour éviter boucle au démarrage
   */
  enqueue(operation) {
    const queue = this.getQueue();
    
    // Ajout d'un timestamp et d'un ID unique
    const item = {
      id: this.generateId(),
      timestamp: Date.now(),
      retries: 0,
      ...operation
    };

    queue.push(item);
    this.saveQueue(queue);

    window.logger?.debug?.bind(window.logger) || console.log('[QueueManager] Enqueued operation:', item.type, 'ID:', item.id);
    
    // 🔥 v4.0.113: CACHE PERMANENT pour données non sauvegardées
    // Ce cache survit à la fermeture du navigateur jusqu'à confirmation de sauvegarde
    if (operation.type === 'save' && operation.data) {
      const data = operation.data;
      // Extraire hour et team depuis l'ID (format: {date}_{hour}_{team})
      const rowId = data.id || '';
      const parts = String(rowId).split('_');
      
      if (parts.length >= 2) {
        const hour = parts[parts.length - 2];
        const team = parts[parts.length - 1];
        const date = window.dashboardApp?.currentDate || new Date().toISOString().split('T')[0];
        
        // 🔥 v4.0.120 FIX DÉFINITIF: Créer cache permanent avec TOUS LES 7 CHAMPS
        const pendingKey = `production_pending_${date}_${hour}_${team}`;
        const pendingCache = {
          data: {
            quantity_produced: data.produced,
            quantity_compliant: data.compliant,
            operator_comment: data.comment || '',
            fabrication_order: data.fabrication_order || '',          // ✅ AJOUTÉ v4.0.120
            batch_number: data.batch_number || '',                    // ✅ AJOUTÉ v4.0.120
            is_justified: data.is_justified || 0,         // ✅ AJOUTÉ v4.0.120
            hourlyTarget: data.hourlyTarget || 2400                   // ✅ AJOUTÉ v4.0.120 (compatible backend)
          },
          timestamp: Date.now(),
          saved: false // 🔥 CRITIQUE: Flag indiquant que la donnée n'est PAS encore en D1
        };
        
        localStorage.setItem(pendingKey, JSON.stringify(pendingCache));
        window.logger?.warn?.bind(window.logger) || console.warn(`⚠️ [v4.0.120 PENDING] ${hour} T${team}: Cache permanent créé avec 7 champs (protection perte totale)`);
      }
    }
    
    // 🛡️ v4.0.62: PLUS DE TRAITEMENT IMMÉDIAT AUTO
    // Le traitement se fera uniquement via setInterval (après startProcessing)
    // Cela évite les boucles infinies pendant l'initialisation
    window.logger?.debug?.bind(window.logger) || console.log('[QueueManager] Opération ajoutée (sera traitée au prochain cycle)');
    
    return item.id;
  }

  /**
   * Récupère la file d'attente depuis localStorage
   * @returns {Array} - La file d'attente
   */
  getQueue() {
    try {
      const queueStr = localStorage.getItem(this.QUEUE_KEY);
      return queueStr ? JSON.parse(queueStr) : [];
    } catch (error) {
      window.logger?.error?.bind(window.logger) || console.error('[QueueManager] Error reading queue:', error);
      return [];
    }
  }

  /**
   * Sauvegarde la file d'attente dans localStorage
   * @param {Array} queue - La file d'attente à sauvegarder
   */
  saveQueue(queue) {
    try {
      localStorage.setItem(this.QUEUE_KEY, JSON.stringify(queue));
    } catch (error) {
      window.logger?.error?.bind(window.logger) || console.error('[QueueManager] Error saving queue:', error);
    }
  }

  /**
   * Traite la file d'attente (envoi au serveur)
   * 🚨 v4.0.1: TRAITEMENT SÉQUENTIEL avec délai pour éviter rate limit 429
   */
  async processQueue() {
    // 🛡️ v3.3.2: Vérifier si on est en mode backoff
    if (this.isBackoffActive) {
      const remainingTime = Math.ceil((this.backoffUntil - Date.now()) / 1000);
      if (remainingTime > 0) {
        window.logger?.debug?.bind(window.logger) || console.log('[QueueManager] 🛑 Backoff actif - ' + remainingTime + 's restantes');
        return;
      } else {
        // Backoff terminé
        this.isBackoffActive = false;
        window.logger?.debug?.bind(window.logger) || console.log('[QueueManager] ✅ Backoff terminé - Reprise du traitement');
        
        // 🚀 v3.3.2: Traiter les opérations mises en attente pendant le backoff
        this.processPendingOperations();
      }
    }
    
    // Évite les traitements simultanés
    if (this.isProcessing) {
      return;
    }

    const queue = this.getQueue();
    if (queue.length === 0) {
      return; // Rien à traiter
    }

    // 🚨 v4.0.1: Limiter à MAX_BATCH_SIZE items par batch
    const batchSize = Math.min(queue.length, this.MAX_BATCH_SIZE);
    const batch = queue.slice(0, batchSize);
    const deferred = queue.slice(batchSize);

    if (window.logger) window.logger.debug('[QueueManager] 🔄 Processing ' + batch.length + ' operation(s) SÉQUENTIELLEMENT (Batch ' + batch.length + '/' + queue.length + ')');
    if (deferred.length > 0) {
      if (window.logger) window.logger.debug('[QueueManager] ⏳ ' + deferred.length + ' operation(s) deferred to next cycle');
    }
    
    this.isProcessing = true;

    try {
      const remainingQueue = [];

      // 🚨 v4.0.1: TRAITEMENT SÉQUENTIEL avec délai de 500ms entre chaque requête
      for (let i = 0; i < batch.length; i++) {
        const item = batch[i];
        
        try {
          // 🚨 CRITIQUE: Attendre REQUEST_DELAY ms AVANT chaque requête (sauf la première)
          if (i > 0) {
            // Waiting between requests silently...
            await new Promise(resolve => setTimeout(resolve, this.REQUEST_DELAY));
          }
          
          const result = await this.processItem(item);
          
          // 🚨 v3.3.2: Gérer les erreurs 429 spécifiquement
          if (result === 'RATE_LIMIT') {
            window.logger?.error?.bind(window.logger) || console.error('[QueueManager] 🚨 429 TOO MANY REQUESTS - Rate limit exceeded');
            
            // Activer le backoff avec durée exponentielle
            this.activateBackoff();
            
            // Remettre TOUS les items restants en file d'attente (y compris celui-ci)
            remainingQueue.push(item);
            remainingQueue.push(...batch.slice(i + 1));
            remainingQueue.push(...deferred); // Ne pas oublier les items différés
            
            window.logger?.debug?.bind(window.logger) || console.log('[QueueManager] 🛑 Rate limit hit - Stopping queue processing');
            window.logger?.debug?.bind(window.logger) || console.log('[QueueManager] 🔄 Queue will retry in ' + (this.backoffDuration / 1000) + 's (backoff active)');
            break; // Arrêter le traitement immédiatement
          }
          
          // 🚨 v4.0.100: Gérer les erreurs 404 - SUPPRIMER de la queue
          // Raison: L'ID n'existe pas en base, inutile de réessayer
          if (result === 'NOT_FOUND_404') {
            console.warn(`🗑️ [v4.0.100] Item ID ${item.id} supprimé de la queue (404 - n'existe pas en base)`);
            console.warn(`   💡 L'item sera recréé automatiquement quand l'utilisateur modifiera la ligne`);
            // NE PAS ajouter à remainingQueue = suppression automatique
            continue; // Passer à l'item suivant
          }
          
          if (!result) {
            // Échec : incrémenter les tentatives
            item.retries = (item.retries || 0) + 1;

            if (item.retries < this.MAX_RETRIES) {
              // Garder dans la file pour réessayer
              remainingQueue.push(item);
              window.logger?.warn?.bind(window.logger) || console.warn('[QueueManager] ⚠️ Operation failed, will retry (' + item.retries + '/' + this.MAX_RETRIES + '):', item.type);
            } else {
              // Trop de tentatives : abandonner et logger
              window.logger?.error?.bind(window.logger) || console.error('[QueueManager] ❌ Operation failed after ' + this.MAX_RETRIES + ' retries, discarding:', item.type, item.id);
              this.logFailedOperation(item);
            }
          } else {
            // Silenced: Operation processed successfully (too verbose)
            // ✅ Succès : réinitialiser le compteur de rate limits
            this.consecutiveRateLimits = 0;
            this.backoffDuration = 30000; // Reset à 30s
          }
          // Si success = true, l'opération est retirée de la file
        } catch (error) {
          window.logger?.error?.bind(window.logger) || console.error('[QueueManager] ❌ Error processing item:', error, item);
          
          // En cas d'erreur inattendue, garder dans la file
          item.retries = (item.retries || 0) + 1;
          if (item.retries < this.MAX_RETRIES) {
            remainingQueue.push(item);
          }
        }
      }

      // 🚨 v4.0.1: Ajouter les items différés à la fin
      const finalQueue = [...remainingQueue, ...deferred];
      
      // Mise à jour de la file avec les opérations non traitées
      this.saveQueue(finalQueue);

      if (finalQueue.length > 0) {
        // Silenced: operations remaining (too verbose)
      } else {
        // Silenced: queue processed (too verbose)
      }
    } finally {
      this.isProcessing = false;
    }
  }

  /**
   * 🚀 v2.3.9: Force le traitement immédiat de toute la file d'attente
   * Utilisé pour éviter les race conditions (ex: changement d'équipe)
   * @returns {Promise<void>} - Promesse résolue quand toutes les opérations sont traitées
   */
  async flush() {
    window.logger?.debug?.bind(window.logger) || console.log('[QueueManager] 🔄 Flush: Traitement immédiat de la file d\'attente...');
    
    // Traiter la queue immédiatement (même si déjà en cours)
    await this.processQueue();
    
    // Vérifier qu'il ne reste rien
    const remainingQueue = this.getQueue();
    if (remainingQueue.length > 0) {
      window.logger?.warn?.bind(window.logger) || console.warn('[QueueManager] ⚠️ Flush: ' + remainingQueue.length + ' opération(s) échouée(s)');
      window.logger?.warn?.bind(window.logger) || console.warn('[QueueManager] Certaines opérations ont échoué et seront réessayées plus tard');
    } else {
      window.logger?.debug?.bind(window.logger) || console.log('[QueueManager] ✅ Flush: Toutes les opérations traitées avec succès');
    }
  }

  /**
   * Traite une opération individuelle
   * @param {Object} item - L'opération à traiter
   * @returns {boolean} - true si succès, false si échec
   */
  async processItem(item) {
    switch (item.type) {
      case 'ensure':
        return await this.processEnsure(item);
      case 'save':
        return await this.processSave(item);
      case 'delete':
        return await this.processDelete(item);
      default:
        window.logger?.error?.bind(window.logger) || console.error('[QueueManager] Unknown operation type:', item.type);
        return false;
    }
  }

  /**
   * Traite une opération "ensure" (création d'entrée)
   * @param {Object} item - L'opération
   * @returns {boolean|string} - true si succès, false si échec, 'RATE_LIMIT' si 429
   */
  async processEnsure(item) {
    try {
      const response = await fetch('/api/production/ensure', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(item.data)
      });

      // 🚨 v3.3.2: Détecter les erreurs 429
      if (response.status === 429) {
        window.logger?.error?.bind(window.logger) || console.error('[QueueManager] 🚨 Rate limit hit (429) for ensure operation');
        return 'RATE_LIMIT';
      }

      if (!response.ok) {
        window.logger?.error?.bind(window.logger) || console.error('[QueueManager] Ensure failed:', response.status, response.statusText);
        
        // 🔥 v4.0.24: Émettre événement save-error pour monitoring (BUGFIX)
        // AVANT: Retournait false silencieusement → SaveMonitor ne détectait RIEN
        // APRÈS: Émet save-error → SaveMonitor affiche indicateur rouge + diagnostic
        this.emitEvent('save-error', { 
          item, 
          error: {
            status: response.status,
            statusText: response.statusText,
            message: `HTTP ${response.status}: ${response.statusText}`,
            operation: 'ensure'
          }
        });
        
        return false;
      }

      const result = await response.json();
      window.logger?.debug?.bind(window.logger) || console.log('[QueueManager] Ensure success:', item.data.hour, item.data.team);
      
      // ✅ v4.0.122: CRITIQUE - Retourner ID réel pour remplacer ID temporaire
      const realId = result.id;
      window.logger?.info?.bind(window.logger) || console.log(`✅ [v4.0.122] ID réel obtenu: ${realId} pour ${item.data.hour} T${item.data.team}`);
      
      // 🚀 v4.0.122: Émettre événement avec ID réel
      this.emitEvent('ensure-success', { 
        item, 
        realId,  // ✅ AJOUTÉ: ID réel pour remplacer temp ID
        date: item.data.date,
        hour: item.data.hour,
        team: item.data.team_number
      });
      
      return true;
    } catch (error) {
      window.logger?.error?.bind(window.logger) || console.error('[QueueManager] Ensure error:', error);
      
      // 🔥 v4.0.24: Émettre événement save-error pour monitoring (erreur catch)
      this.emitEvent('save-error', { 
        item, 
        error: {
          message: error.message || 'Unknown error',
          type: error.name || 'Error',
          stack: error.stack,
          operation: 'ensure'
        }
      });
      
      return false;
    }
  }

  /**
   * Traite une opération "save" (mise à jour de données)
   * @param {Object} item - L'opération
   * @returns {boolean|string} - true si succès, false si échec, 'RATE_LIMIT' si 429
   */
  async processSave(item) {
    try {
      const { 
        id, 
        produced, 
        compliant, 
        comment, 
        fabrication_order, 
        batch_number, 
        hourlyTarget, 
        downtime_minutes,  // ✅ v4.0.121: AJOUTÉ pour synchroniser avec frontend
        is_justified 
      } = item.data;

      // 🚀 v3.3.13: Émettre événement save-start pour monitoring
      this.emitEvent('save-start', { id, item });

      // 🚨 v2.3.11: Utiliser d1Session.fetch() pour gérer les bookmarks automatiquement
      // Garantit que les lectures suivantes verront cette écriture (read-after-write)
      const d1Fetch = window.d1Session?.fetch || fetch;
      
      // 🔥 v4.0.49: Vérifier si auto-fix est activé
      const hourlyReminderConfig = JSON.parse(localStorage.getItem('hourlyReminderConfig') || '{}');
      const autoFixEnabled = hourlyReminderConfig.autoFixEnabled === true; // ✅ v4.0.122: Par défaut DÉSACTIVÉ
      
      // 🔧 v4.0.78: Récupérer la date actuelle depuis le dashboard
      const currentDate = window.dashboard?.currentDate || new Date().toISOString().split('T')[0];
      
      // 🔥 v4.0.80: FIX CRITIQUE - Préserver "00" lors de l'auto-fix
      // Problème: L'opérateur ?? convertit "00" en 0
      // Solution: Vérifier si la valeur est "00" (string) AVANT d'appliquer ??
      const preserveDoubleZero = (value) => {
        // Si la valeur est strictement la string "00", la préserver
        if (value === "00") return "00";
        // Sinon appliquer la logique normale
        return value;
      };
      
      // Préparer les données (nettoyer si auto-fix activé)
      const payloadData = autoFixEnabled ? {
        // 🔧 AUTO-FIX ACTIVÉ: Nettoyer automatiquement null/undefined MAIS préserver "00"
        quantity_produced: preserveDoubleZero(produced) ?? 0,
        quantity_compliant: preserveDoubleZero(compliant) ?? 0,
        operator_comment: comment ?? '',
        fabrication_order: fabrication_order ?? '',
        batch_number: batch_number ?? '',
        hourlyTarget: hourlyTarget ?? 2400,  // 🔧 v4.0.120: FIX - hourlyTarget (compatible backend)
        downtime_minutes: downtime_minutes,  // ✅ v4.0.121: AJOUTÉ - Utiliser calcul frontend
        is_justified: is_justified ?? 0,
        production_date: currentDate  // 🔧 v4.0.78: Nécessaire pour résoudre IDs temporaires
      } : {
        // AUTO-FIX DÉSACTIVÉ: Envoyer les données telles quelles
        quantity_produced: produced,
        quantity_compliant: compliant,
        operator_comment: comment,
        fabrication_order: fabrication_order,
        batch_number: batch_number,
        hourlyTarget: hourlyTarget,  // 🔧 v4.0.120: FIX - hourlyTarget (compatible backend)
        downtime_minutes: downtime_minutes,  // ✅ v4.0.121: AJOUTÉ - Utiliser calcul frontend
        is_justified: is_justified,
        production_date: currentDate  // 🔧 v4.0.78: Nécessaire pour résoudre IDs temporaires
      };
      
      // 🔥 v4.0.49k: Utiliser cache local au lieu de GET pour éviter race conditions
      const lastSaved = this.lastSavedData.get(id);
      let hasDataChanged = true;
      
      if (lastSaved) {
        // Comparer avec les dernières données sauvegardées
        const fieldsToCompare = ['quantity_produced', 'quantity_compliant', 'operator_comment', 'fabrication_order', 'batch_number', 'is_justified'];
        hasDataChanged = fieldsToCompare.some(field => {
          const newValue = payloadData[field];
          const oldValue = lastSaved[field];
          // Comparaison stricte
          return newValue !== oldValue;
        });
        
        if (!hasDataChanged) {
          // 🔥 v4.0.49k: Données identiques au dernier save, skip silencieusement
          this.emitEvent('save-success', { id, item }); // Émettre succès quand même
          return true; // Retourner succès
        }
      }
      
      // Vérifier si les données sont valides
      const hasInvalidData = Object.entries(payloadData).some(([key, value]) => {
        if (key === 'operator_comment' || key === 'fabrication_order' || key === 'batch_number') {
          return false; // Ces champs peuvent être des strings vides
        }
        if (value === null || value === undefined) return true; // Invalide
        return typeof value === 'number' && !isFinite(value); // NaN ou Infinity
      });
      
      if (hasInvalidData && !autoFixEnabled) {
        console.error(`❌ [v4.0.49k] Données invalides pour ID ${id}:`, payloadData);
        console.warn(`💡 [v4.0.49k] Activez "Dépannage Automatique" dans Réglages Alerte pour corriger automatiquement.`);
      } else if (autoFixEnabled && hasDataChanged) {
        // 🚨 v4.0.98: CIRCUIT BREAKER - Vérifier avant AUTO-FIX
        if (!this.shouldExecuteAutoFix(id)) {
          console.error(`🚫 [v4.0.98] AUTO-FIX BLOQUÉ pour ID ${id} - Circuit breaker actif`);
          return 'CIRCUIT_BREAKER_BLOCKED';
        }
        
        console.log(`✅ [v4.0.49k] 🔧 AUTO-FIX: Envoi PUT /api/production/${id}:`, payloadData);
        
        // 🔥 v4.0.82: FIX BOUCLE INFINIE - FORCER isSilent TOUJOURS pour AUTO-FIX
        // PROBLÈME: Ligne 527 avait "!lastSaved" qui ne forçait isSilent que pour 1ère save
        // RÉSULTAT: Boucle infinie → 942.5min → 882.5min → 42.5min → Système bloqué
        // SOLUTION: TOUJOURS forcer isSilent=true quand autoFixEnabled
        if (!item.options) {
          item.options = {};
        }
        if (!item.options.hasOwnProperty('isSilent') && autoFixEnabled) {
          item.options.isSilent = true;
          console.log(`🔇 [v4.0.82] AUTO-FIX détecté → isSilent=true FORCÉ (casse boucle infinie)`);
        }
      } else if (hasDataChanged) {
        console.log(`✅ [v4.0.49k] Envoi PUT /api/production/${id}:`, payloadData);
      }
      
      // 🛡️ v4.0.97: FILTRAGE PRÉVENTIF RENFORCÉ - Détecter et supprimer champs dangereux
      // Ces champs ne doivent JAMAIS passer par PUT /api/production/:id
      // v4.0.97: Liste élargie pour inclure tous les champs calculés côté serveur
      const dangerousFields = ['downtime_minutes', 'is_justified', 'updated_by']; 
      const foundDangerousFields = dangerousFields.filter(field => field in payloadData);
      
      // 🔍 v4.0.97: DIAGNOSTIC LOGGING
      console.log(`🔍 [v4.0.97 DIAGNOSTIC queueManager] Payload AVANT filtrage:`, JSON.stringify(payloadData, null, 2));
      
      if (foundDangerousFields.length > 0) {
        console.error(`❌ [v4.0.177 QUEUEMANAGER] CHAMPS DANGEREUX DÉTECTÉS:`, foundDangerousFields);
        console.error(`   Source: queueManager.js processItem()`);
        console.error(`   Valeurs:`, foundDangerousFields.map(f => ({ field: f, value: payloadData[f] })));
        console.error(`   💡 NOTE: is_justified géré via /api/downtime-justifications (système atomique)`);
        console.error(`   💡 NOTE: downtime_minutes est calculé automatiquement côté serveur`);
        
        // Supprimer les champs dangereux AVANT envoi
        foundDangerousFields.forEach(field => {
          console.warn(`🗑️ [v4.0.97] Suppression automatique: ${field} (calculé/géré côté serveur)`);
          delete payloadData[field];
        });
        
        console.log(`✅ [v4.0.97] Payload nettoyé:`, payloadData);
      }
      
      // 🔧 v4.0.85: FIX AUTO-FIX avec IDs temporaires
      // Si l'ID est temporaire (commence par "temp-"), appeler /ensure d'abord
      let finalId = id;
      if (String(id).startsWith('temp-')) {
        console.log(`🔧 [v4.0.85] ID temporaire détecté: ${id}, appel de /ensure...`);
        
        // Extraire date, hour, team depuis l'ID temporaire
        // Format: temp-TIMESTAMP-STARTh-ENDh-TEAM
        const parts = String(id).split('-');
        if (parts.length >= 5) {
          const startHour = parts[2].replace('h', '');
          const endHour = parts[3].replace('h', '');
          const team = parts[4];
          const hour = `${startHour}h-${endHour}h`;
          const date = payloadData.production_date || currentDate;
          
          const ensureResponse = await d1Fetch('/api/production/ensure', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              date: date,
              hour: hour,
              team_number: parseInt(team)
            })
          });
          
          if (ensureResponse.ok) {
            const ensureData = await ensureResponse.json();
            finalId = ensureData.id;
            console.log(`✅ [v4.0.85] Entrée créée/trouvée avec ID: ${finalId}`);
          } else {
            console.error(`❌ [v4.0.85] Échec création entrée pour ${id}`);
            return 'ERROR';
          }
        } else {
          console.error(`❌ [v4.0.85] Format ID temporaire invalide: ${id}`);
          return 'ERROR';
        }
      }
      
      // ==========================================
      // 🔒 PILIER GSP 3: READ-MERGE-SEND v4.0.234
      // ==========================================
      // 1. LIRE la ligne complète depuis D1
      // 2. MERGER avec le payload partiel
      // 3. ENVOYER le payload complet
      
      console.log(`🔍 [GSP v4.0.236] LECTURE D1 pour ID ${finalId} avant merge...`);
      let existingRow = {};
      
      try {
        const readResponse = await d1Fetch('/api/production/row/' + finalId);
        if (readResponse.ok) {
          const responseData = await readResponse.json();
          console.log(`📦 [GSP v4.0.236] Réponse brute API:`, responseData);
          
          // L'API /api/production/row/:id retourne {success: true, data: row}
          if (responseData.data && typeof responseData.data === 'object') {
            existingRow = responseData.data;
            console.log(`✅ [GSP v4.0.236] Ligne lue depuis D1:`, existingRow);
          } else {
            console.warn(`⚠️ [GSP v4.0.236] Format API inattendu ou data vide pour ID ${finalId}`);
          }
        } else {
          console.warn(`⚠️ [GSP v4.0.236] Impossible de lire ID ${finalId} (${readResponse.status})`);
        }
      } catch (readError) {
        console.error(`❌ [GSP v4.0.236] Erreur lecture D1:`, readError);
      }
      
      // 2. MERGE: Fusionner existingRow avec payloadData
      //    - Conserver les valeurs existantes si payloadData a undefined
      //    - Écraser avec payloadData si défini
      const mergedPayload = { ...existingRow };
      for (const key in payloadData) {
        const value = payloadData[key];
        if (value !== null && value !== undefined) {
          mergedPayload[key] = value;
        }
        // Si undefined, on garde la valeur existante de D1
      }
      
      console.log(`🔀 [GSP v4.0.236] Payload mergé (D1 + modifications):`, mergedPayload);
      
      // 3. Filtrer les null/undefined du payload final
      const safePayload = {};
      for (const key in mergedPayload) {
        const value = mergedPayload[key];
        if (value !== null && value !== undefined) {
          safePayload[key] = value;
        }
      }
      
      console.log(`🔒 [GSP v4.0.236] Payload final sécurisé pour ID ${finalId}:`, safePayload);
      
      const response = await d1Fetch('/api/production/' + finalId, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(safePayload)  // ✅ Utiliser safePayload au lieu de payloadData
      });

      // 🚨 v3.3.2: Détecter les erreurs 429 spécifiquement
      if (response.status === 429) {
        window.logger?.error?.bind(window.logger) || console.error('[QueueManager] 🚨 Rate limit hit (429) for save operation ID=' + id);
        return 'RATE_LIMIT';
      }

      if (!response.ok) {
        let errorBody = null;
        
        // 🔥 v4.0.49c: Capturer le corps de l'erreur pour diagnostic
        try {
          const contentType = response.headers.get('content-type') || '';
          if (contentType.includes('application/json')) {
            errorBody = await response.json();
          } else {
            errorBody = { message: await response.text() };
          }
        } catch (e) {
          errorBody = { message: `Impossible de lire le corps de l'erreur: ${e.message}` };
        }
        
        // 🚨 v4.0.99: ERREUR 404 - Ne PAS compter comme échec AUTO-FIX
        // Raison: L'ID n'existe pas encore en base (ligne non créée)
        // Action: Réinitialiser Circuit Breaker et retourner sans compter comme tentative
        if (response.status === 404) {
          console.warn(`⚠️ [v4.0.99] ID ${finalId} introuvable (404) - Ligne pas encore créée en base`);
          console.warn(`   💡 SOLUTION: Attendre création automatique ou utiliser /api/production/ensure`);
          
          // NE PAS compter comme échec Circuit Breaker - réinitialiser le compteur
          if (autoFixEnabled) {
            console.log(`🔄 [v4.0.99] Reset Circuit Breaker (404 ≠ échec AUTO-FIX)`);
            this.autoFixExecutions = 0; // Réinitialiser compteur
          }
          
          return 'NOT_FOUND_404';
        }
        
        // 🔥 v4.0.48: Afficher détails erreur 400
        if (response.status === 400) {
          console.error(`❌ [v4.0.49c] Erreur 400 pour ID ${id}:`, errorBody);
          console.error(`❌ [v4.0.49c] Données envoyées:`, payloadData);
        }
        
        window.logger?.error?.bind(window.logger) || console.error('[QueueManager] Save failed:', response.status, response.statusText);
        
        // 🚀 v3.3.13: Émettre événement save-error pour monitoring
        this.emitEvent('save-error', { 
          id, 
          item, 
          error: {
            status: response.status,
            statusText: response.statusText,
            message: errorBody?.message || `HTTP ${response.status}: ${response.statusText}`,
            details: errorBody
          }
        });
        
        return false;
      }

      // Silenced: Save success (too verbose)
      
      // 🔥 v4.0.49k: Mettre à jour le cache local après sauvegarde réussie
      this.lastSavedData.set(id, { ...payloadData });
      
      // 🔥 v4.0.113: Marquer le cache permanent comme sauvegardé
      // Extraire hour et team depuis l'ID pour trouver le cache correspondant
      const rowId = id || '';
      const parts = String(rowId).split('_');
      
      if (parts.length >= 2) {
        const hour = parts[parts.length - 2];
        const team = parts[parts.length - 1];
        const date = window.dashboardApp?.currentDate || new Date().toISOString().split('T')[0];
        const pendingKey = `production_pending_${date}_${hour}_${team}`;
        
        const pendingCache = localStorage.getItem(pendingKey);
        if (pendingCache) {
          try {
            const cache = JSON.parse(pendingCache);
            cache.saved = true; // 🔥 Marquer comme sauvegardé
            cache.savedAt = Date.now(); // Timestamp de sauvegarde
            localStorage.setItem(pendingKey, JSON.stringify(cache));
            window.logger?.info?.bind(window.logger) || console.log(`✅ [v4.0.113] ${hour} T${team}: Cache permanent marqué saved=true`);
          } catch (e) {
            window.logger?.warn?.bind(window.logger) || console.warn(`⚠️ [v4.0.113] Erreur mise à jour cache pending:`, e);
          }
        }
      }
      
      // 🛡️ v4.0.63: Respecter le flag isSilent pour éviter boucle au démarrage
      if (item.options && item.options.isSilent) {
        console.log(`🔇 [QueueManager v4.0.63] Sauvegarde silencieuse (isSilent=true) pour ID=${id} - SKIP save-success event`);
        return true; // Succès mais sans événement
      }
      
      // 🛡️ v4.0.63 AUTO-FIX SILENCIEUX: Détection AUTO-FIX au démarrage
      // Si AUTO-FIX activé ET en phase de chargement initial → Silent
      // Évite que les 16 PUT envoyés au démarrage déclenchent 16x updatePriorityAlerts
      if (autoFixEnabled && window.APP_STATE && window.APP_STATE.isInitialDataLoad) {
        console.log(`🔇 [QueueManager v4.0.63] AUTO-FIX au démarrage pour ID=${id} (isInitialDataLoad=true) - SKIP save-success event`);
        return true; // Succès mais sans événement
      }
      
      // 🚀 v2.6.36.6: Émettre événement pour mise à jour UI
      // Architecture correcte: QueueManager déclenche les calculs UI APRÈS sauvegarde
      // 🔧 v4.0.61: Log pour debug boucle infinie
      console.log(`🎉 [QueueManager] save-success émis pour ID=${id}`);
      this.emitEvent('save-success', { id, item });
      
      return true;
    } catch (error) {
      window.logger?.error?.bind(window.logger) || console.error('[QueueManager] Save error:', error);
      
      // 🚀 v3.3.13: Émettre événement save-error pour monitoring (erreur catch)
      this.emitEvent('save-error', { 
        id, 
        item, 
        error: {
          message: error.message || 'Unknown error',
          type: error.name || 'Error',
          stack: error.stack
        }
      });
      
      return false;
    }
  }

  /**
   * Traite une opération "delete" (suppression)
   * @param {Object} item - L'opération
   * @returns {boolean|string} - true si succès, false si échec, 'RATE_LIMIT' si 429
   */
  async processDelete(item) {
    try {
      const response = await fetch('/api/production/' + item.data.id, {
        method: 'DELETE'
      });

      // 🚨 v3.3.2: Détecter les erreurs 429
      if (response.status === 429) {
        window.logger?.error?.bind(window.logger) || console.error('[QueueManager] 🚨 Rate limit hit (429) for delete operation');
        return 'RATE_LIMIT';
      }

      if (!response.ok) {
        window.logger?.error?.bind(window.logger) || console.error('[QueueManager] Delete failed:', response.status, response.statusText);
        
        // 🔥 v4.0.24: Émettre événement save-error pour monitoring (BUGFIX)
        this.emitEvent('save-error', { 
          item, 
          error: {
            status: response.status,
            statusText: response.statusText,
            message: `HTTP ${response.status}: ${response.statusText}`,
            operation: 'delete'
          }
        });
        
        return false;
      }

      window.logger?.debug?.bind(window.logger) || console.log('[QueueManager] Delete success: ID=' + item.data.id);
      return true;
    } catch (error) {
      window.logger?.error?.bind(window.logger) || console.error('[QueueManager] Delete error:', error);
      
      // 🔥 v4.0.24: Émettre événement save-error pour monitoring (erreur catch)
      this.emitEvent('save-error', { 
        item, 
        error: {
          message: error.message || 'Unknown error',
          type: error.name || 'Error',
          stack: error.stack,
          operation: 'delete'
        }
      });
      
      return false;
    }
  }

  /**
   * Génère un ID unique pour une opération
   * @returns {string} - ID unique
   */
  generateId() {
    return Date.now() + '-' + Math.random().toString(36).substring(2, 9);
  }

  /**
   * Log une opération échouée pour investigation
   * @param {Object} item - L'opération échouée
   */
  logFailedOperation(item) {
    try {
      const failedOps = JSON.parse(localStorage.getItem('hmed_failed_operations') || '[]');
      failedOps.push({
        ...item,
        failedAt: Date.now()
      });
      
      // Garder seulement les 50 dernières opérations échouées
      if (failedOps.length > 50) {
        failedOps.shift();
      }
      
      localStorage.setItem('hmed_failed_operations', JSON.stringify(failedOps));
    } catch (error) {
      window.logger?.error?.bind(window.logger) || console.error('[QueueManager] Error logging failed operation:', error);
    }
  }

  /**
   * Récupère les statistiques de la file
   * @returns {Object} - Statistiques
   */
  getStats() {
    const queue = this.getQueue();
    let failedCount = 0;
    
    try {
      const failedOps = JSON.parse(localStorage.getItem('hmed_failed_operations') || '[]');
      failedCount = failedOps.length;
    } catch (error) {
      // Ignore errors
    }

    return {
      pending: queue.length,
      failed: failedCount,
      isProcessing: this.isProcessing,
      syncActive: !!this.syncIntervalId
    };
  }

  /**
   * Vide complètement la file d'attente (pour debug)
   */
  clearQueue() {
    localStorage.removeItem(this.QUEUE_KEY);
    window.logger?.debug?.bind(window.logger) || console.log('[QueueManager] Queue cleared');
  }

  /**
   * Affiche les statistiques dans la console
   */
  logStats() {
    const stats = this.getStats();
    window.logger?.debug?.bind(window.logger) || console.log('[QueueManager] Stats:', stats);
  }
  
  /**
   * 🚨 v3.3.2: Active le mode backoff avec durée exponentielle
   */
  activateBackoff() {
    this.consecutiveRateLimits++;
    
    // Backoff exponentiel: 30s, 60s, 120s, 240s, max 300s (5min)
    this.backoffDuration = Math.min(
      30000 * Math.pow(2, this.consecutiveRateLimits - 1),
      this.maxBackoffDuration
    );
    
    this.isBackoffActive = true;
    this.backoffUntil = Date.now() + this.backoffDuration;
    
    window.logger?.debug?.bind(window.logger) || console.log('[QueueManager] 🛑 Backoff activé: ' + (this.backoffDuration / 1000) + 's (tentative #' + this.consecutiveRateLimits + ')');
    
    // Émettre événement pour informer l'UI
    this.emitEvent('backoff-activated', {
      duration: this.backoffDuration,
      until: this.backoffUntil,
      attempt: this.consecutiveRateLimits
    });
  }
  
  /**
   * 🚨 v3.3.2: Vérifie si le système est en mode backoff
   * @returns {boolean} - true si en backoff
   */
  isInBackoff() {
    if (this.isBackoffActive && Date.now() < this.backoffUntil) {
      return true;
    }
    return false;
  }
  
  /**
   * 🚨 v3.3.2: Ajoute une opération à la file SEULEMENT si pas en backoff
   * Version sécurisée pour les sauvegardes d'urgence
   * @param {Object} operation - L'opération à ajouter
   * @returns {string|null} - ID de l'opération ou null si refusée
   */
  enqueueSafe(operation) {
    if (this.isInBackoff()) {
      const remainingTime = Math.ceil((this.backoffUntil - Date.now()) / 1000);
      window.logger?.warn?.bind(window.logger) || console.warn('[QueueManager] ⚠️ Opération refusée - Backoff actif (' + remainingTime + 's restantes)');
      window.logger?.warn?.bind(window.logger) || console.warn('[QueueManager] L\'opération sera ajoutée après la fin du backoff');
      
      // Stocker l'opération dans une file d'attente spéciale
      const pendingKey = 'hmed_pending_operations';
      try {
        const pending = JSON.parse(localStorage.getItem(pendingKey) || '[]');
        pending.push(operation);
        localStorage.setItem(pendingKey, JSON.stringify(pending));
        window.logger?.debug?.bind(window.logger) || console.log('[QueueManager] ✅ Opération mise en attente post-backoff');
      } catch (error) {
        window.logger?.error?.bind(window.logger) || console.error('[QueueManager] Erreur lors de la mise en attente:', error);
      }
      
      return null;
    }
    
    // Pas de backoff, ajouter normalement
    return this.enqueue(operation);
  }
  
  /**
   * 🚨 v3.3.2: Traite les opérations en attente après un backoff
   */
  processPendingOperations() {
    const pendingKey = 'hmed_pending_operations';
    try {
      const pending = JSON.parse(localStorage.getItem(pendingKey) || '[]');
      if (pending.length > 0) {
        window.logger?.debug?.bind(window.logger) || console.log('[QueueManager] 🔄 Ajout de ' + pending.length + ' opérations en attente à la file');
        pending.forEach(op => this.enqueue(op));
        localStorage.removeItem(pendingKey);
      }
    } catch (error) {
      window.logger?.error?.bind(window.logger) || console.error('[QueueManager] Erreur lors du traitement des opérations en attente:', error);
    }
  }
}

// Export singleton
window.queueManager = new QueueManager();
window.logger?.debug?.bind(window.logger) || console.log('[QueueManager] Initialized');
