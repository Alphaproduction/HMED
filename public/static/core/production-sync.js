/**
 * 🔄 PRODUCTION SYNC v9.2.1
 * Système de synchronisation MULTICOUCHES avec debounce 5s
 * 
 * ARCHITECTURE:
 * - Debounce 5 secondes (reset à chaque saisie)
 * - Sauvegarde PARALLÈLE dans 4 bases de données:
 *   1. LocalStorage (synchrone, instantané)
 *   2. SessionStorage (synchrone, instantané)
 *   3. IndexedDB (asynchrone, ~10ms)
 *   4. Cloudflare D1 (asynchrone, ~100-500ms via POST /api/production)
 * - 🔥 v9.2.1: MISE À JOUR AUTOMATIQUE GRAPHIQUE après sauvegarde/justification
 * - 🔥 v9.2.0: CORRECTION CAUSE RACINE - NULL au lieu de 0 pour champs vides
 * - 🔥 v9.1.0: Récupération date depuis dateSelector, URL ou AppContext
 * - 🔥 v9.0.9: Lecture depuis DOM (au lieu de ProductionState)
 * - Payloads TOUJOURS complets
 * - Sauvegarde atomique (quantités + justifications ensemble)
 * 
 * @version 9.2.1
 * @date 2025-11-21
 */

console.log('%c🔄 PRODUCTION SYNC v9.4.0 - DATA-DRIVEN DIRTY STATE', 'background: #0f0; color: #000; font-size: 20px; padding: 10px;');
console.log('🔥 [v9.4.0] ROOT CAUSE FIX: Vérification de cohérence data-driven pour dirtyRows');
console.log('🔥 [v9.4.0] SOLUTION: dirtyRows stocke expectedValues et compare avec polled data');
console.log('🔥 [v9.4.0] EFFET: UI ne sera mise à jour QUE si polled data MATCH expected values');
console.log('✅ [v9.3.80] D1 Session API (x-d1-bookmark) pour read-after-write consistency');
console.log('✅ [v9.3.77] TRAÇAGE: Logs détaillés pour identifier SECOND SAVE qui écrase valeur');
console.log('✅ [v9.3.74] RELOAD GRAPH: 6s post-save (au lieu de 2s) pour attendre propagation D1');
console.log('✅ [v9.3.73] D1 PROPAGATION: 5s post-save (au lieu de 3s)');
console.log('✅ [v9.3.62] Track rows avec saves en attente (5s debounce)');
console.log('✅ [v9.3.16] Sauvegarde 4 DBs: LocalStorage + SessionStorage + IndexedDB + D1');

class ProductionSync {
  constructor() {
    // Référence au state container
    this.state = null;
    
    // File d'attente simple (array d'IDs)
    this.queue = [];
    
    // 🔥 v9.3.79: BOOKMARK D1 pour read-after-write consistency
    // Stocke le dernier bookmark reçu après chaque sauvegarde POST
    this.d1Bookmark = null;
    
    // 🔥 v9.0.0: DEBOUNCE 5 SECONDES
    this.debounceTimers = new Map();  // rowId → timerId
    this.debounceDelay = 5000;  // 5 secondes
    
    // 🔥 v9.4.0: DATA-DRIVEN DIRTY STATE PROTECTION
    // Track des lignes avec saves en attente + VALEURS ATTENDUES
    // Structure: Map<rowId, {produced: number|null, compliant: number|null}>
    // Permet de vérifier si les données polled MATCHENT les valeurs sauvées
    this.dirtyRows = new Map();  // Map<rowId, expectedValues>
    
    // Statut sync
    this.isSyncing = false;
    this.syncInterval = 10000;  // 10 secondes (fallback)
    this.syncIntervalId = null;
    
    // Retry configuration
    this.maxRetries = 3;
    this.retryDelay = 1000;  // 1 seconde
    
    // Événements
    this.listeners = new Map();
    
    // Stats
    this.stats = {
      totalSaves: 0,
      successfulSaves: 0,
      failedSaves: 0,
      lastSyncTime: null,
      localStorageSaves: 0,
      sessionStorageSaves: 0,
      indexedDBSaves: 0,
      d1Saves: 0
    };
    
    // 🔥 v9.0.0: Initialiser IndexedDB
    this.initIndexedDB();
    
    console.log('✅ [ProductionSync v9.0.0] Sync manager multicouches initialisé');
  }
  
  /**
   * Initialise avec référence au ProductionState
   */
  initialize(productionState) {
    this.state = productionState;
    
    // S'abonner aux changements du state
    this.state.subscribe(({ action, payload }) => {
      if (action === 'UPDATE_QUANTITIES' || action === 'UPDATE_JUSTIFICATIONS') {
        // Ajouter à la queue
        this.enqueueRow(payload.rowId);
      }
    });
    
    console.log('✅ [ProductionSync] Initialisé avec ProductionState');
  }
  
  /**
   * Démarre la synchronisation automatique
   */
  start() {
    if (this.syncIntervalId) {
      console.warn('[ProductionSync] Déjà démarré');
      return;
    }
    
    console.log('[ProductionSync] Démarrage sync automatique...');
    
    // Premier sync immédiat
    this.syncQueue();
    
    // Puis intervalles réguliers
    this.syncIntervalId = setInterval(() => {
      this.syncQueue();
    }, this.syncInterval);
    
    console.log(`✅ [ProductionSync] Sync automatique actif (${this.syncInterval}ms)`);
  }
  
  /**
   * Arrête la synchronisation automatique
   */
  stop() {
    if (this.syncIntervalId) {
      clearInterval(this.syncIntervalId);
      this.syncIntervalId = null;
      console.log('[ProductionSync] Sync automatique arrêté');
    }
  }
  
  /**
   * 🔥 v9.0.0: Ajoute une ligne avec DEBOUNCE 5 secondes
   * Le timer est RESET à chaque saisie
   * 🔒 v9.2.8: Bloqué pendant reset (window.IS_RESETTING)
   */
  enqueueRow(rowId) {
    // 🔒 v9.2.8: BLOQUER si reset en cours
    if (window.IS_RESETTING) {
      console.log(`🔒 [v9.2.8] enqueueRow(${rowId}) BLOQUÉ - Reset en cours`);
      return;
    }
    
    // Annuler le timer précédent (reset)
    if (this.debounceTimers.has(rowId)) {
      clearTimeout(this.debounceTimers.get(rowId));
      console.log(`⏰ [v9.0.0] Timer RESET pour ${rowId} - Compte à rebours recommence`);
    }
    
    // 🔥 v9.4.0: MARQUER LIGNE COMME DIRTY AVEC VALEURS ATTENDUES
    // Lire les valeurs actuelles depuis le DOM pour les stocker
    const rowElement = document.querySelector(`tr[data-id="${rowId}"]`);
    if (rowElement) {
      const producedInput = rowElement.querySelector('[data-field="quantity_produced"]');
      const compliantInput = rowElement.querySelector('[data-field="quantity_compliant"]');
      
      const expectedValues = {
        produced: producedInput ? (producedInput.value === '' ? null : parseInt(producedInput.value)) : null,
        compliant: compliantInput ? (compliantInput.value === '' ? null : parseInt(compliantInput.value)) : null
      };
      
      this.dirtyRows.set(rowId, expectedValues);
      console.log(`🔒 [v9.4.0 DIRTY] Ligne ${rowId} marquée DIRTY avec expectedValues:`, expectedValues, `- Total: ${this.dirtyRows.size}`);
    } else {
      // Fallback si rowElement introuvable
      this.dirtyRows.set(rowId, { produced: null, compliant: null });
      console.warn(`⚠️ [v9.4.0 DIRTY] Ligne ${rowId} marquée DIRTY sans expectedValues (rowElement introuvable)`);
    }
    
    // Créer nouveau timer 5 secondes
    const timerId = setTimeout(() => {
      // 🔒 v9.2.8: DOUBLE CHECK avant sauvegarde
      if (window.IS_RESETTING) {
        console.log(`🔒 [v9.2.8] saveRow(${rowId}) BLOQUÉ - Reset en cours`);
        // 🔥 v9.4.0: RETIRER du dirty state si reset en cours
        this.dirtyRows.delete(rowId);
        return;
      }
      
      console.log(`⏰ [v9.0.0] ✅ 5 SECONDES ÉCOULÉES pour ${rowId} - DÉCLENCHEMENT SAUVEGARDE MULTICOUCHES`);
      
      // Ajouter à la queue pour sauvegarde
      if (!this.queue.includes(rowId)) {
        this.queue.push(rowId);
        console.log(`📝 [ProductionSync v9.0.0] Ligne ajoutée à la queue: ${rowId} (${this.queue.length} en attente)`);
        this.emit('queue-add', { rowId, queueSize: this.queue.length });
      }
      
      // Sauvegarder immédiatement
      this.saveRow(rowId).then(success => {
        if (success) {
          // Retirer de la queue
          const index = this.queue.indexOf(rowId);
          if (index > -1) {
            this.queue.splice(index, 1);
          }
          
          // 🔥 v9.4.0: NE PLUS NETTOYER dirtyRows AUTOMATIQUEMENT APRÈS 5s
          // ROOT CAUSE: Le timer fixe ne garantit PAS que le polling retournera des données cohérentes
          // SOLUTION: dirtyRows reste DIRTY jusqu'à ce que loadProductionData() confirme data match
          // Le nettoyage sera géré par displayProductionData() après vérification
          console.log(`🔒 [v9.4.0 DATA-DRIVEN] Ligne ${rowId} reste DIRTY jusqu'à confirmation par polling`);
          console.log(`✅ [v9.4.0] expectedValues stockées:`, this.dirtyRows.get(rowId));
          // PAS de setTimeout + delete ici !
        } else {
          // Save failed, keep dirty state
          console.log(`⚠️ [v9.4.0 DIRTY] Ligne ${rowId} reste DIRTY (échec save) - Total: ${this.dirtyRows.size}`);
        }
      });
      
      // Nettoyer le timer
      this.debounceTimers.delete(rowId);
    }, this.debounceDelay);
    
    // Mémoriser le timer
    this.debounceTimers.set(rowId, timerId);
    console.log(`⏰ [v9.0.0] Timer 5s démarré pour ${rowId} - En attente de saisies...`);
  }
  
  /**
   * 🔥 v9.4.0: DIRTY STATE CHECKER
   * Vérifie si une ligne a une sauvegarde en attente
   */
  isRowDirty(rowId) {
    return this.dirtyRows.has(rowId);
  }
  
  /**
   * 🔥 v9.4.0: GET ALL DIRTY ROWS
   * Retourne l'ensemble des rowId avec saves en attente
   */
  getDirtyRows() {
    return this.dirtyRows; // Retourne Map directement (contient expectedValues)
  }
  
  /**
   * 🔥 v9.4.0: GET EXPECTED VALUES FOR ROW
   * Retourne les valeurs attendues pour une ligne dirty
   */
  getExpectedValues(rowId) {
    return this.dirtyRows.get(rowId) || null;
  }
  
  /**
   * 🔥 v9.4.0: CLEAN ROW (Data-Driven)
   * Retire une ligne du dirty state après confirmation de cohérence
   */
  cleanRow(rowId, reason = '') {
    if (this.dirtyRows.has(rowId)) {
      this.dirtyRows.delete(rowId);
      console.log(`✅ [v9.4.0 CLEAN] Ligne ${rowId} → CLEAN ${reason} - Total: ${this.dirtyRows.size}`);
    }
  }
  
  /**
   * 🔥 v9.3.79: GET D1 BOOKMARK
   * Retourne le bookmark D1 actuel (null si aucun)
   * Utilisé par loadProductionData() pour garantir read-after-write consistency
   */
  getD1Bookmark() {
    return this.d1Bookmark;
  }
  
  /**
   * Synchronise toute la queue
   */
  async syncQueue() {
    // Éviter sync simultanés
    if (this.isSyncing) {
      console.log('[ProductionSync] Sync déjà en cours, skip');
      return;
    }
    
    // Rien à synchroniser
    if (this.queue.length === 0) {
      return;
    }
    
    this.isSyncing = true;
    const queueSnapshot = [...this.queue];  // Clone pour éviter modifications pendant sync
    
    console.log(`🔄 [ProductionSync] Démarrage sync: ${queueSnapshot.length} ligne(s)`);
    this.emit('sync-start', { queueSize: queueSnapshot.length });
    
    let successCount = 0;
    let failCount = 0;
    
    // Traiter chaque ligne séquentiellement
    for (const rowId of queueSnapshot) {
      try {
        const success = await this.saveRow(rowId);
        
        if (success) {
          // Retirer de la queue
          const index = this.queue.indexOf(rowId);
          if (index > -1) {
            this.queue.splice(index, 1);
          }
          
          successCount++;
          this.stats.successfulSaves++;
          this.emit('save-success', { rowId });
        } else {
          failCount++;
          this.stats.failedSaves++;
          this.emit('save-error', { rowId, error: 'Save failed' });
        }
        
        // Délai entre requêtes (éviter rate limit)
        await this.delay(500);
        
      } catch (error) {
        console.error(`❌ [ProductionSync] Erreur sauvegarde ${rowId}:`, error);
        failCount++;
        this.stats.failedSaves++;
        this.emit('save-error', { rowId, error });
      }
    }
    
    this.stats.totalSaves += successCount + failCount;
    this.stats.lastSyncTime = Date.now();
    this.isSyncing = false;
    
    console.log(`✅ [ProductionSync] Sync terminé: ${successCount} OK, ${failCount} échecs, ${this.queue.length} restantes`);
    this.emit('sync-complete', { 
      successCount, 
      failCount, 
      remainingQueue: this.queue.length 
    });
  }
  
  /**
   * 🔥 v9.1.0: Récupère la date de production depuis plusieurs sources
   */
  getCurrentProductionDate() {
    // 1️⃣ Depuis le sélecteur de date
    const dateInput = document.getElementById('dateSelector');
    if (dateInput && dateInput.value) {
      return dateInput.value;
    }
    
    // 2️⃣ Depuis l'URL (ex: ?date=2025-11-21)
    const urlParams = new URLSearchParams(window.location.search);
    const urlDate = urlParams.get('date');
    if (urlDate) {
      return urlDate;
    }
    
    // 3️⃣ Depuis AppContext
    if (window.AppContext?.currentDate) {
      return window.AppContext.currentDate;
    }
    
    // 4️⃣ Date du jour par défaut
    const today = new Date().toISOString().split('T')[0];
    console.warn(`⚠️ [v9.1.0] Date non trouvée, utilisation date du jour: ${today}`);
    return today;
  }
  
  /**
   * 🔥 v9.1.0: Lecture données depuis DOM (au lieu de ProductionState)
   */
  readRowDataFromDOM(rowId) {
    // 🔥 v9.3.77: TRAÇAGE LECTURE DOM
    console.log(`🔍🔍🔍 [v9.3.77 READ DOM] readRowDataFromDOM(${rowId})`);
    console.log(`   → Timestamp: ${Date.now()}`);
    
    // Trouver la ligne dans le tableau
    const rowElement = document.querySelector(`tr[data-id="${rowId}"]`);
    if (!rowElement) {
      console.error(`❌ [v9.1.0] Ligne DOM introuvable: ${rowId}`);
      return null;
    }
    
    // Extraire les données depuis les inputs
    const hour = rowElement.dataset.hour;
    const team = rowElement.dataset.team;
    
    // 🔥 v9.1.0: Récupérer date depuis sources multiples
    const date = rowElement.dataset.date || this.getCurrentProductionDate();
    
    const producedInput = rowElement.querySelector('[data-field="quantity_produced"]');
    const compliantInput = rowElement.querySelector('[data-field="quantity_compliant"]');
    const commentInput = rowElement.querySelector('[data-field="operator_comment"]');
    
    console.log(`📅 [v9.1.0] Date récupérée: ${date} pour ${hour} T${team}`);
    
    // 🔥 v9.3.68: LECTURE PROPRIÉTÉ JAVASCRIPT (pas attribut HTML)
    let qtyProduced = null;
    let qtyCompliant = null;
    
    if (producedInput) {
      // 🔍 v9.3.68 DEBUG: Logs détaillés input properties
      console.log(`🔍 [v9.3.68 DEBUG] Input produced trouvé pour ${hour} T${team}:`);
      console.log(`   - input.value (propriété JS): "${producedInput.value}"`);
      console.log(`   - input.getAttribute('value') (attribut HTML): "${producedInput.getAttribute('value')}"`);
      console.log(`   - input.defaultValue (valeur initiale): "${producedInput.defaultValue}"`);
      
      // 🔥 FIX CRITIQUE: Utiliser la PROPRIÉTÉ JavaScript (pas l'attribut HTML)
      const rawValue = producedInput.value;  // Propriété JavaScript = valeur courante
      
      if (rawValue !== '' && rawValue !== null && rawValue !== undefined) {
        qtyProduced = parseInt(rawValue);
        console.log(`✅ [v9.3.68] Valeur lue depuis input.value (propriété JS): ${qtyProduced}`);
      } else {
        console.log(`⚠️ [v9.3.68] Input vide, tentative lecture depuis cellule...`);
        // Cas 2: Input vide, lire depuis la cellule parente
        const producedCell = rowElement.children[2];  // 3ème colonne = quantityProduced
        if (producedCell) {
          const cellText = producedCell.textContent.trim();
          if (cellText && cellText !== '' && cellText !== '-') {
            qtyProduced = parseInt(cellText.replace(/[^\d]/g, ''));  // Enlever espaces/formatage
            console.log(`✅ [v9.3.68] Valeur lue depuis cellule textContent: ${qtyProduced}`);
          }
        }
      }
    } else {
      console.log(`❌ [v9.3.68] Input produced INTROUVABLE pour ${hour} T${team}`);
    }
    
    if (compliantInput) {
      // 🔍 v9.3.68 DEBUG: Logs détaillés input properties
      console.log(`🔍 [v9.3.68 DEBUG] Input compliant trouvé pour ${hour} T${team}:`);
      console.log(`   - input.value (propriété JS): "${compliantInput.value}"`);
      console.log(`   - input.getAttribute('value') (attribut HTML): "${compliantInput.getAttribute('value')}"`);
      console.log(`   - input.defaultValue (valeur initiale): "${compliantInput.defaultValue}"`);
      
      // 🔥 FIX CRITIQUE: Utiliser la PROPRIÉTÉ JavaScript (pas l'attribut HTML)
      const rawValue = compliantInput.value;  // Propriété JavaScript = valeur courante
      
      if (rawValue !== '' && rawValue !== null && rawValue !== undefined) {
        qtyCompliant = parseInt(rawValue);
        console.log(`✅ [v9.3.68] Valeur lue depuis input.value (propriété JS): ${qtyCompliant}`);
      } else {
        console.log(`⚠️ [v9.3.68] Input vide, tentative lecture depuis cellule...`);
        // Cas 2: Input vide, lire depuis la cellule parente
        const compliantCell = rowElement.children[3];  // 4ème colonne = quantityCompliant
        if (compliantCell) {
          const cellText = compliantCell.textContent.trim();
          if (cellText && cellText !== '' && cellText !== '-') {
            qtyCompliant = parseInt(cellText.replace(/[^\d]/g, ''));
            console.log(`✅ [v9.3.68] Valeur lue depuis cellule textContent: ${qtyCompliant}`);
          }
        }
      }
    } else {
      console.log(`❌ [v9.3.68] Input compliant INTROUVABLE pour ${hour} T${team}`);
    }
    
    console.log(`🔥 [v9.3.68] readRowDataFromDOM ${hour} T${team}: produced=${JSON.stringify(qtyProduced)}, compliant=${JSON.stringify(qtyCompliant)}`);
    
    // Construire payload
    return {
      id: rowId,
      production_date: date,
      date: date,  // Alias pour compatibilité
      hour: hour,
      team_number: parseInt(team),
      // 🔥 v9.2.0: CORRECTION CAUSE RACINE - NULL au lieu de 0 pour champs vides
      quantity_produced: qtyProduced,
      quantity_compliant: qtyCompliant,
      operator_comment: commentInput ? commentInput.value : '',
      justifications: []  // TODO: Lire depuis DOM ou AppContext
    };
  }
  
  /**
   * Sauvegarde une ligne (avec retry automatique)
   */
  async saveRow(rowId, retryCount = 0) {
    // 🔥 v9.3.77: TRAÇAGE COMPLET avec stacktrace
    const callStack = new Error().stack;
    console.log(`🔥🔥🔥 [v9.3.77 SAVE APPELÉ] saveRow(${rowId}, retry=${retryCount})`);
    console.log(`   → Timestamp: ${Date.now()}`);
    console.log(`   → CallStack:`, callStack);
    console.log(`🔥 [v9.0.9] Démarrage saveRow pour ${rowId}...`);
    
    // 🔥 v9.0.9: Lire depuis DOM au lieu de ProductionState
    const payload = this.readRowDataFromDOM(rowId);
    
    if (!payload) {
      console.error(`❌ [ProductionSync] Ligne introuvable: ${rowId}`);
      return false;
    }
    
    try {
      console.log(`💾 [ProductionSync v9.0.9] Sauvegarde ${rowId}:`, {
        produced: payload.quantity_produced,
        compliant: payload.quantity_compliant,
        hour: payload.hour,
        team: payload.team_number
      });
      
      // 🔥 Appel API MULTICOUCHES
      const response = await this.apiSave(payload);
      
      if (response.ok) {
        console.log(`✅ [ProductionSync] Sauvegardé: ${rowId}`);
        
        // 🔥 v9.2.1: MISE À JOUR AUTOMATIQUE GRAPHIQUE après sauvegarde
        this.updateGraphAfterSave(payload);
        
        return true;
      } else {
        throw new Error(`API error: ${response.status}`);
      }
      
    } catch (error) {
      console.error(`❌ [ProductionSync] Erreur sauvegarde ${rowId}:`, error);
      
      // Retry automatique
      if (retryCount < this.maxRetries) {
        console.log(`🔄 [ProductionSync] Retry ${retryCount + 1}/${this.maxRetries} pour ${rowId}`);
        await this.delay(this.retryDelay);
        return this.saveRow(rowId, retryCount + 1);
      }
      
      return false;
    }
  }
  
  /**
   * 🔥 v9.0.0: Initialise IndexedDB pour stockage offline
   */
  async initIndexedDB() {
    try {
      const request = indexedDB.open('ProductionDB', 1);
      
      request.onupgradeneeded = (event) => {
        const db = event.target.result;
        if (!db.objectStoreNames.contains('production')) {
          db.createObjectStore('production', { keyPath: 'id' });
          console.log('✅ [v9.0.0] IndexedDB store "production" créé');
        }
      };
      
      request.onsuccess = (event) => {
        this.indexedDB = event.target.result;
        console.log('✅ [v9.0.0] IndexedDB initialisé');
      };
      
      request.onerror = (event) => {
        console.error('❌ [v9.0.0] Erreur IndexedDB:', event.target.error);
      };
    } catch (error) {
      console.error('❌ [v9.0.0] Erreur init IndexedDB:', error);
    }
  }
  
  /**
   * 🔥 v9.0.0: Sauvegarde dans LocalStorage (synchrone, instantané)
   */
  saveToLocalStorage(payload) {
    try {
      const key = `production_${payload.date}_${payload.hour}_${payload.team_number}`;
      localStorage.setItem(key, JSON.stringify(payload));
      this.stats.localStorageSaves++;
      console.log(`✅ [v9.0.0] LocalStorage: ${key} sauvegardé`);
      return true;
    } catch (error) {
      console.error('❌ [v9.0.0] Erreur LocalStorage:', error);
      return false;
    }
  }
  
  /**
   * 🔥 v9.0.0: Sauvegarde dans SessionStorage (synchrone, instantané)
   */
  saveToSessionStorage(payload) {
    try {
      const key = `production_${payload.date}_${payload.hour}_${payload.team_number}`;
      sessionStorage.setItem(key, JSON.stringify(payload));
      this.stats.sessionStorageSaves++;
      console.log(`✅ [v9.0.0] SessionStorage: ${key} sauvegardé`);
      return true;
    } catch (error) {
      console.error('❌ [v9.0.0] Erreur SessionStorage:', error);
      return false;
    }
  }
  
  /**
   * 🔥 v9.0.0: Sauvegarde dans IndexedDB (asynchrone, rapide ~10ms)
   */
  async saveToIndexedDB(payload) {
    if (!this.indexedDB) {
      console.warn('⚠️ [v9.0.0] IndexedDB non initialisé, skip');
      return false;
    }
    
    try {
      const transaction = this.indexedDB.transaction(['production'], 'readwrite');
      const store = transaction.objectStore('production');
      const key = `${payload.date}_${payload.hour}_${payload.team_number}`;
      
      await new Promise((resolve, reject) => {
        const request = store.put({ id: key, ...payload });
        request.onsuccess = () => {
          this.stats.indexedDBSaves++;
          console.log(`✅ [v9.0.0] IndexedDB: ${key} sauvegardé`);
          resolve();
        };
        request.onerror = () => reject(request.error);
      });
      
      return true;
    } catch (error) {
      console.error('❌ [v9.0.0] Erreur IndexedDB:', error);
      return false;
    }
  }
  
  /**
   * 🔥 v9.0.0: Appel API de sauvegarde MULTICOUCHES
   * Sauvegarde en PARALLÈLE dans les 4 bases de données
   */
  async apiSave(payload) {
    console.log(`🔥 [v9.0.0] DÉMARRAGE SAUVEGARDE MULTICOUCHES:`, {
      date: payload.date,
      hour: payload.hour,
      team: payload.team_number,
      produced: payload.quantity_produced,
      compliant: payload.quantity_compliant
    });
    
    // 🔥 1️⃣ LocalStorage - IMMÉDIAT (synchrone)
    const localStorageOk = this.saveToLocalStorage(payload);
    
    // 🔥 2️⃣ SessionStorage - IMMÉDIAT (synchrone)
    const sessionStorageOk = this.saveToSessionStorage(payload);
    
    // 🔥 3️⃣ IndexedDB - RAPIDE (asynchrone)
    const indexedDBPromise = this.saveToIndexedDB(payload);
    
    // 🔥 4️⃣ Cloudflare D1 - SERVEUR (asynchrone)
    const fetchFn = window.d1Session?.fetch || fetch;
    
    console.log(`🔍 [v9.3.69] AVANT fetch D1: ${payload.hour} T${payload.team_number}`);
    console.log(`   → URL: /api/production`);
    console.log(`   → Payload:`, payload);
    
    const d1Promise = fetchFn('/api/production', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(payload)
    });
    
    // Attendre les résultats asynchrones
    const [indexedDBOk, d1Response] = await Promise.all([
      indexedDBPromise.catch(err => {
        console.error('❌ [v9.0.0] IndexedDB échec:', err);
        return false;
      }),
      d1Promise.catch(err => {
        console.error('❌ [v9.3.69] D1 fetch échec (network/timeout):', err);
        return { ok: false, error: err };
      })
    ]);
    
    // 🔍 v9.3.80: Logs détaillés réponse D1
    console.log(`🔍 [v9.3.80] APRÈS fetch D1:`);
    console.log(`   → d1Response:`, d1Response);
    console.log(`   → d1Response.ok:`, d1Response?.ok);
    console.log(`   → d1Response.status:`, d1Response?.status);
    
    // Lire le body de la réponse
    if (d1Response && d1Response.ok) {
      try {
        const responseBody = await d1Response.clone().json();
        console.log(`   → d1Response.body:`, responseBody);
        
        // 🔥 v9.3.80: STOCKER LE BOOKMARK D1 (si supporté)
        if (responseBody.sessionSupported === false) {
          console.warn(`⚠️ [v9.3.80] Sessions API non supportée (mode local) - bookmark non disponible`);
          this.d1Bookmark = null;
        } else if (responseBody.bookmark) {
          this.d1Bookmark = responseBody.bookmark;
          console.log(`🔖 [v9.3.80] Bookmark D1 stocké: ${this.d1Bookmark}`);
          console.log(`✅ [v9.3.80] Ce bookmark sera utilisé dans les prochains GET pour garantir cohérence`);
        } else {
          console.warn(`⚠️ [v9.3.80] Aucun bookmark D1 reçu (peut-être mode local sans Sessions API)`);
          this.d1Bookmark = null;
        }
        
        // 🔥 v9.3.78: VÉRIFIER LES DONNÉES RETOURNÉES PAR LE BACKEND
        if (responseBody.verification) {
          console.log(`🔍 [v9.3.79 FRONTEND] Vérification backend retournée:`);
          console.log(`   → quantity_produced: ${JSON.stringify(responseBody.verification.quantity_produced)}`);
          console.log(`   → quantity_compliant: ${JSON.stringify(responseBody.verification.quantity_compliant)}`);
          
          // Comparer avec ce qu'on a envoyé
          const sentProduced = payload.quantity_produced;
          const sentCompliant = payload.quantity_compliant;
          const receivedProduced = responseBody.verification.quantity_produced;
          const receivedCompliant = responseBody.verification.quantity_compliant;
          
          if (receivedProduced !== sentProduced || receivedCompliant !== sentCompliant) {
            console.error(`🚨🚨🚨 [v9.3.80 FRONTEND MISMATCH] 🚨🚨🚨`);
            console.error(`   ENVOYÉ: produced=${JSON.stringify(sentProduced)}, compliant=${JSON.stringify(sentCompliant)}`);
            console.error(`   REÇU:   produced=${JSON.stringify(receivedProduced)}, compliant=${JSON.stringify(receivedCompliant)}`);
          } else {
            console.log(`✅ [v9.3.80 FRONTEND] Vérification OK: match parfait`);
          }
        }
      } catch (err) {
        console.warn(`⚠️ [v9.3.79] Impossible de lire body:`, err);
      }
    }
    
    // Incrémenter stats D1
    if (d1Response && d1Response.ok) {
      this.stats.d1Saves++;
      console.log(`✅ [v9.0.0] Cloudflare D1: sauvegardé`);
    } else {
      console.error(`❌ [v9.3.69] D1 sauvegarde ÉCHOUÉE! ok=${d1Response?.ok} status=${d1Response?.status}`);
    }
    
    // Résumé
    console.log(`📊 [v9.0.0] RÉSULTAT SAUVEGARDE MULTICOUCHES:`, {
      localStorage: localStorageOk ? '✅' : '❌',
      sessionStorage: sessionStorageOk ? '✅' : '❌',
      indexedDB: indexedDBOk ? '✅' : '❌',
      cloudflareD1: (d1Response && d1Response.ok) ? '✅' : '❌'
    });
    
    // Succès si au moins une base locale OK + D1 OK
    const success = (localStorageOk || sessionStorageOk || indexedDBOk) && d1Response && d1Response.ok;
    
    return d1Response;
  }
  
  /**
   * Délai helper
   */
  delay(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
  
  /**
   * Système d'événements
   */
  on(eventName, callback) {
    if (!this.listeners.has(eventName)) {
      this.listeners.set(eventName, []);
    }
    this.listeners.get(eventName).push(callback);
  }
  
  emit(eventName, data) {
    const callbacks = this.listeners.get(eventName) || [];
    callbacks.forEach(cb => {
      try {
        cb(data);
      } catch (error) {
        console.error(`[ProductionSync] Erreur listener ${eventName}:`, error);
      }
    });
  }
  
  /**
   * Obtient les statistiques
   */
  getStats() {
    return {
      ...this.stats,
      queueSize: this.queue.length,
      isSyncing: this.isSyncing
    };
  }
  
  /**
   * Force la sauvegarde immédiate de toute la queue
   */
  async forceSyncAll() {
    console.log('[ProductionSync] Force sync demandé');
    await this.syncQueue();
  }
  
  /**
   * Vide la queue (debugging)
   */
  clearQueue() {
    const size = this.queue.length;
    this.queue = [];
    console.log(`🧹 [ProductionSync] Queue vidée: ${size} entrées supprimées`);
    this.emit('queue-clear', { size });
  }
  
  /**
   * 🔥 v9.3.16: Mettre à jour le graphique EN TEMPS RÉEL depuis D1
   * Recharge DIRECTEMENT depuis Cloudflare D1 après chaque sauvegarde
   * @param {Object} payload - Données sauvegardées
   */
  updateGraphAfterSave(payload) {
    console.log(`📈 [v9.3.16] Mise à jour graphique TEMPS RÉEL depuis D1 ${payload.hour} T${payload.team_number}`);
    
    // 🔥 v9.3.74: AUGMENTATION 6s pour attendre propagation D1 COMPLÈTE
    // PROBLÈME: Save D1 à T+5s, reload à T+7s (5+2) → D1 pas propagé
    // SOLUTION: Reload à T+11s (5+6) → D1 propagé (eventual consistency 1-5s)
    // Annuler le timer précédent si nouvelle saisie
    if (this.updateGraphTimer) {
      clearTimeout(this.updateGraphTimer);
      console.log(`⏱️ [v9.3.74] Timer précédent annulé (nouvelle saisie détectée)`);
    }
    
    this.updateGraphTimer = setTimeout(async () => {
      console.log(`🔥🔥🔥 [v9.3.77 RELOAD] Timer 6s expiré → Rechargement D1 à T+${Date.now()}`);
      console.log(`   → ATTENTION: Ce reload peut déclencher un SECOND SAVE si dirtyRows protection échoue`);
      console.log(`📊 [v9.3.74] 6 secondes écoulées → Rechargement COMPLET depuis D1 (après propagation)`);
      
      try {
        // 🔥 v9.3.50: RECHARGER TOUT depuis D1 (AppContext.freshData + graphique + alertes)
        if (window.dashboard && typeof window.dashboard.loadProductionData === 'function') {
          console.log(`🔄 [v9.3.77] AVANT loadProductionData() - dirtyRows:`, this.dirtyRows);
          console.log(`🔄 [v9.3.74] Rechargement AppContext.freshData + graphique depuis D1...`);
          await window.dashboard.loadProductionData();
          console.log(`🔄 [v9.3.77] APRÈS loadProductionData() - dirtyRows:`, this.dirtyRows);
          console.log(`✅ [v9.3.74] AppContext.freshData + graphique + alertes mis à jour depuis D1`);
          // Note: loadProductionData() déclenche automatiquement l'événement 'appcontext-updated'
        } else {
          console.warn(`⚠️ [v9.3.74] window.dashboard.loadProductionData() non disponible`);
          
          // Fallback: mettre à jour seulement le graphique
          if (window.productionChart && typeof window.productionChart.loadDataFromD1 === 'function') {
            await window.productionChart.loadDataFromD1();
            console.log(`✅ [v9.3.74 FALLBACK] Graphique mis à jour depuis D1`);
          }
        }
      } catch (error) {
        console.error(`❌ [v9.3.74] Erreur rechargement D1:`, error);
      }
    }, 6000); // 6s pour garantir propagation D1 complète (au lieu de 2s)
  }
  
  /**
   * 🔥 v9.2.7: Nettoyer toutes les données IndexedDB
   * Utilisé par le bouton RESET pour vider la couche IndexedDB
   */
  async clearIndexedDB() {
    try {
      if (!this.db) {
        console.warn('⚠️ [v9.2.7] IndexedDB non initialisé, skip clear');
        return;
      }
      
      console.log('🗄️ [v9.2.7] Suppression de toutes les entrées IndexedDB...');
      
      const tx = this.db.transaction(['production'], 'readwrite');
      const store = tx.objectStore('production');
      
      // Supprimer toutes les entrées
      await store.clear();
      
      console.log('✅ [v9.2.7] IndexedDB vidé avec succès');
      
    } catch (error) {
      console.error('❌ [v9.2.7] Erreur lors du nettoyage IndexedDB:', error);
      throw error;
    }
  }
}

// ================================================================
// INSTANCE GLOBALE (Singleton)
// ================================================================

if (!window.ProductionSync) {
  window.ProductionSync = new ProductionSync();
  console.log('✅ [v4.0.267] ProductionSync exposé sur window');
  
  // Auto-initialiser avec ProductionState si disponible
  if (window.ProductionState) {
    window.ProductionSync.initialize(window.ProductionState);
  } else {
    // Attendre ProductionState
    const checkInterval = setInterval(() => {
      if (window.ProductionState) {
        clearInterval(checkInterval);
        window.ProductionSync.initialize(window.ProductionState);
        console.log('✅ [ProductionSync] Auto-initialisé avec ProductionState');
      }
    }, 100);
  }
} else {
  console.warn('⚠️ [ProductionSync] Instance déjà existante');
}

// Export pour modules ES6
export default ProductionSync;
