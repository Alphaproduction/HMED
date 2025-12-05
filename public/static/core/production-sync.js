/**
 * 🔄 PRODUCTION SYNC v9.6.54 - PROTECTION ÉCRASEMENT D1 PAR DOM VIDE
 * 
 * CHANGELOG v9.6.54:
 * - FIX CRITIQUE: flushBatch() bloque envoi de 0 si D1 a valeur > 0
 * - PROBLÈME: autoSaveRow lisait 0 du DOM vide et écrasait 462 dans D1
 * - SOLUTION: Vérifier AppContext.freshData avant envoi de valeurs vides
 * 
 * v9.6.50 - TRAÇABILITÉ OUTIL SOURCE COMPLET
 * 
 * 🚨 v9.6.50 CHANGELOG:
 * - NOUVEAU: source_tool et source_trigger dans toutes les données d'audit
 * - NOUVEAU: _getSimplifiedCallStack() pour tracer la pile d'appels
 * - NOUVEAU: buildRowData() inclut source_tool automatiquement
 * - NOUVEAU: Affichage de l'outil responsable dans Time Travel
 * - AMÉLIORATION: _determineChangeReason() format: [OUTIL] action (trigger)
 * 
 * 🚨 v9.6.49 CHANGELOG:
 * - NOUVEAU: sendAuditLog() enrichit les données avec operator_name et change_reason
 * - NOUVEAU: _determineChangeReason() analyse automatiquement le type de changement
 * - NOUVEAU: Détection: Saisie, Correction, Effacement, Synchronisation
 * - NOUVEAU: Envoi user_agent et client_timestamp pour traçabilité complète
 * 
 * 🚨 v9.6.45 CHANGELOG CRITIQUE:
 * - FIX: enqueueChange() et flushBatch() BLOQUÉS si ROLLBACK_IN_PROGRESS
 * - PROBLÈME: Après rollback (462), ProductionSync envoyait quand même 0 depuis le DOM
 * - SOLUTION: Triple protection:
 *   1. enqueueChange() vérifie window.ROLLBACK_IN_PROGRESS
 *   2. flushBatch() vérifie window.ROLLBACK_IN_PROGRESS (report 3s si true)
 *   3. autoSaveRow() bloqué par rollback timestamp sur l'input
 * 
 * 🚨 v9.6.41 CHANGELOG:
 * - INTÉGRATION: isDirtyRow() maintenant utilisé dans enqueueChange()
 * - BLOQUE: Les sauvegardes fantômes AVANT d'envoyer au buffer
 * - LOG: Message détaillé "[v9.6.41 DIRTY CHECK] BLOQUÉ - aucun changement réel"
 * 
 * 🚨 v9.6.40 CHANGELOG:
 * - NOUVEAU: normalizeValue() pour comparaison stricte des valeurs
 * - NOUVEAU: isDirtyRow() compare OLD vs NEW avec normalisation
 * - LOGIQUE: null/undefined/'' → 0 pour nombres, '' pour texte
 * 
 * 🚨 v9.6.19 CHANGELOG:
 * - FIX CRITIQUE: IS_HISTORY_MODE maintenant activé IMMÉDIATEMENT dans setDate()
 *   AVANT le déclenchement de l'événement 'change' qui appelle loadProductionData
 * - Problème: autoSaveRow était appelé ENTRE le changement de date et loadProductionData
 *   => IS_HISTORY_MODE n'était pas encore true => lignes NULL envoyées
 * 
 * ANCIEN v9.6.17 - JOURNAL D'AUDIT IMMUABLE
 * 
 * 🚨 v9.6.13 CHANGELOG CRITIQUE:
 * - FIX: enqueueChange() REJETTE maintenant les lignes vides (produced=null, compliant=null, comment='')
 * - PROBLÈME RÉSOLU: Lors du changement de date/historique, le DOM était vidé,
 *   autoSaveRow lisait les champs vides → NULL → écrasait les données D1 existantes
 * - PROTECTION: Les lignes vides ne sont plus jamais ajoutées au buffer ni marquées dirty
 * 
 * ANCIEN COMMENTAIRE v9.6.7 - BATCH + KPI DEBOUNCE + TRUST API + FRESHDATA SYNC
 * 
 * Transformation de l'architecture "séquentielle" (1 requête/ligne) 
 * en architecture "batch" (tir groupé) avec confiance au serveur
 * 
 * FONCTIONNALITÉS:
 * - ✅ Debounce 500ms (reset à chaque saisie)
 * - ✅ Buffer avec Map (évite doublons, dernière valeur gagne)
 * - ✅ Force envoi si buffer >= 20 items
 * - ✅ Sauvegarde LocalStorage immédiate (sécurité couche 1)
 * - ✅ Nettoyage dirty state uniquement après confirmation serveur
 * - ✅ KPI recalcul UNE SEULE FOIS après batch (via window.scheduleKPIUpdate)
 * - ✅ Log levels configurables (DEBUG/INFO/WARN/ERROR)
 * - ✅ TRUST API: Aucun GET après POST - confiance au bookmark
 * - ✅ v9.6.7: SYNC AppContext.freshData depuis verified_data (alertes réactives)
 * 
 * CHANGELOG v9.6.7:
 * - NOUVEAU: AppContext.freshData mis à jour après batch save
 * - NOUVEAU: Émet 'appcontext-updated' pour alertes réactives
 * - FIX: Alertes prioritaires reflètent maintenant exactement D1
 * 
 * CHANGELOG v9.6.3:
 * - Trust API Response: pas de GET verify après POST batch
 * - handleBatchSuccess() utilise processedIds + verified_data
 * - Feedback visuel (classe is-saved) après confirmation
 * - Bookmark stocké dans ProductionContext global
 * 
 * @version 9.6.7
 * @date 2025-12-03
 */

// ====================================================================
// SYSTÈME DE LOG LEVELS
// ====================================================================
const LOG_LEVEL = {
  DEBUG: 0,
  INFO: 1,
  WARN: 2,
  ERROR: 3
};

// 🔧 Configurable: mettre à WARN en production pour réduire les logs
const CURRENT_LOG_LEVEL = LOG_LEVEL.INFO;

const Logger = {
  debug: (msg, data) => {
    if (CURRENT_LOG_LEVEL <= LOG_LEVEL.DEBUG) {
      console.log(`🐞 [DEBUG] ${msg}`, data || '');
    }
  },
  info: (msg, data) => {
    if (CURRENT_LOG_LEVEL <= LOG_LEVEL.INFO) {
      console.log(`ℹ️ [INFO] ${msg}`, data || '');
    }
  },
  warn: (msg, data) => {
    if (CURRENT_LOG_LEVEL <= LOG_LEVEL.WARN) {
      console.warn(`⚠️ [WARN] ${msg}`, data || '');
    }
  },
  error: (msg, data) => {
    console.error(`❌ [ERROR] ${msg}`, data || '');
  }
};

// ====================================================================
// 🔥 v9.6.40: FONCTIONS DE NORMALISATION POUR DIRTY CHECK
// ====================================================================

/**
 * Normalise une valeur pour comparaison stricte.
 * @param {any} value - La valeur brute (venant du state ou de l'input)
 * @param {string} type - Le type attendu: 'number' ou 'text'
 * @returns {number|string} Valeur normalisée
 */
function normalizeValue(value, type) {
  // Cas 1 : Gestion des NOMBRES (Production, Rebuts, Downtime)
  if (type === 'number') {
    // Transforme "", null, undefined en 0 pour la comparaison
    if (value === "" || value === null || value === undefined) return 0;
    // Transforme "730" (string) en 730 (number)
    return Number(value);
  }

  // Cas 2 : Gestion du TEXTE (Commentaires, Justifications)
  // Transforme null ou undefined en chaîne vide ""
  if (value === null || value === undefined) return "";
  
  // .trim() est CRUCIAL : il enlève les espaces avant/après
  // "  Panne  " devient "Panne"
  return String(value).trim();
}

/**
 * Vérifie si une valeur a réellement changé après normalisation.
 * @param {any} oldValue - Ancienne valeur (depuis DB/state)
 * @param {any} newValue - Nouvelle valeur (depuis input)
 * @param {string} type - 'number' ou 'text'
 * @returns {boolean} true si la valeur a RÉELLEMENT changé
 */
function hasValueChanged(oldValue, newValue, type) {
  const normalizedOld = normalizeValue(oldValue, type);
  const normalizedNew = normalizeValue(newValue, type);
  return normalizedOld !== normalizedNew;
}

/**
 * Vérifie si une ligne a des changements réels par rapport aux anciennes valeurs.
 * @param {Object} newData - Nouvelles données de la ligne
 * @param {Object} oldData - Anciennes données de la ligne
 * @returns {boolean} true si au moins un champ a changé
 */
function isDirtyRow(newData, oldData) {
  if (!oldData) return true; // Pas d'ancienne valeur = nouveau = dirty
  
  const producedChanged = hasValueChanged(oldData.quantity_produced, newData.quantity_produced, 'number');
  const compliantChanged = hasValueChanged(oldData.quantity_compliant, newData.quantity_compliant, 'number');
  const commentChanged = hasValueChanged(oldData.operator_comment, newData.operator_comment, 'text');
  
  if (producedChanged || compliantChanged || commentChanged) {
    Logger.debug(`[v9.6.40 DIRTY CHECK] Changement détecté:`, {
      produced: producedChanged ? `${oldData.quantity_produced} → ${newData.quantity_produced}` : 'inchangé',
      compliant: compliantChanged ? `${oldData.quantity_compliant} → ${newData.quantity_compliant}` : 'inchangé',
      comment: commentChanged ? `"${oldData.operator_comment}" → "${newData.operator_comment}"` : 'inchangé'
    });
    return true;
  }
  
  return false;
}

// ====================================================================
// CLASSE PRINCIPALE: ProductionSync
// ====================================================================
class ProductionSync {
  constructor() {
    // Buffer de synchronisation (Map pour éviter doublons)
    this.syncBuffer = new Map();
    
    // Timer pour le debounce
    this.batchTimer = null;
    
    // Configuration
    this.BATCH_DELAY = 500;      // 500ms d'attente (Debounce)
    this.MAX_BATCH_SIZE = 20;    // Force l'envoi si >20 lignes modifiées
    this.DEBOUNCE_DELAY = 2000;  // 2s debounce individuel par ligne
    
    // Timers de debounce par ligne
    this.debounceTimers = new Map();
    
    // Dirty rows tracking (legacy compatibility)
    this.dirtyRows = new Map();
    
    // D1 Bookmark pour read-after-write consistency
    this.d1Bookmark = null;
    
    // Timer KPI debounce
    this.kpiTimer = null;
    this.KPI_DELAY = 200;  // 200ms après dernière modif
    
    // Stats
    this.stats = {
      totalSaves: 0,
      batchCount: 0,
      totalRowsSaved: 0,
      lastSyncTime: null,
      localStorageSaves: 0,
      sessionStorageSaves: 0,
      indexedDBSaves: 0
    };
    
    // État sync
    this.isSyncing = false;
    
    // 🔒 v9.6.14: État pause pour mode historique (D2)
    this.isPaused = false;
    
    // Événements
    this.listeners = new Map();
    
    // Initialiser IndexedDB
    this.initIndexedDB();
    
    console.log('%c🔄 PRODUCTION SYNC v9.6.2 - BATCH OPTIMISÉ', 
      'background: #059669; color: #fff; font-size: 16px; padding: 8px;');
    Logger.info('✅ Batch Manager Initialisé');
    Logger.info(`   - Debounce: ${this.BATCH_DELAY}ms`);
    Logger.info(`   - Max batch size: ${this.MAX_BATCH_SIZE}`);
    Logger.info(`   - KPI delay: ${this.KPI_DELAY}ms`);
  }

  // ==================================================================
  // 🔒 v9.6.14: PAUSE/RESUME pour mode historique (D2)
  // ==================================================================
  
  /**
   * Pause la synchronisation (mode historique - D2 lecture seule)
   */
  pause() {
    this.isPaused = true;
    Logger.warn('⏸️ [v9.6.14] ProductionSync EN PAUSE (mode historique D2)');
    // Vider le buffer pour éviter d'envoyer des données de l'historique
    this.syncBuffer.clear();
    if (this.batchTimer) {
      clearTimeout(this.batchTimer);
      this.batchTimer = null;
    }
  }
  
  /**
   * Reprend la synchronisation (mode production - D1)
   */
  resume() {
    this.isPaused = false;
    Logger.info('▶️ [v9.6.14] ProductionSync REPRIS (mode production D1)');
  }
  
  /**
   * Vérifie si la synchronisation est en pause
   */
  isInPauseMode() {
    return this.isPaused || window.IS_HISTORY_MODE === true;
  }

  // ==================================================================
  // MÉTHODE PRINCIPALE: enqueueChange
  // Remplace l'ancien saveRow(data)
  // ==================================================================
  
  /**
   * Ajoute une modification au buffer de synchronisation
   * @param {Object} rowData - Données de la ligne {id, hour, team_number, quantity_produced, ...}
   */
  enqueueChange(rowData) {
    // 🔒 v9.6.45: Bloquer si un rollback est en cours
    if (window.ROLLBACK_IN_PROGRESS === true) {
      Logger.warn(`🔒 [v9.6.45] enqueueChange(${rowData.id}) BLOQUÉ - Rollback en cours (protection valeur restaurée)`);
      return;
    }
    
    // 🔒 v9.6.14: Bloquer si en mode historique (D2 - lecture seule)
    if (this.isInPauseMode()) {
      Logger.warn(`🔒 [v9.6.14] enqueueChange(${rowData.id}) BLOQUÉ - Mode historique D2 (lecture seule)`);
      return;
    }
    
    // 🔒 Bloquer si reset en cours
    if (window.IS_RESETTING) {
      Logger.debug(`enqueueChange(${rowData.id}) BLOQUÉ - Reset en cours`);
      return;
    }
    
    // 🚨 v9.6.13 FIX CRITIQUE: BLOQUER IMMÉDIATEMENT les lignes vides
    // PROBLÈME: Lors du changement de date/historique, le DOM est vidé,
    // autoSaveRow lit les champs vides → NULL → écraserait les données D1
    // SOLUTION: Rejeter EN AMONT les lignes sans données réelles
    const produced = rowData.quantity_produced;
    const compliant = rowData.quantity_compliant;
    const comment = rowData.operator_comment || '';
    
    if (produced === null && compliant === null && comment === '') {
      Logger.warn(`🛑 [v9.6.13] enqueueChange(${rowData.id}) REJETÉ - ligne vide (produced=null, compliant=null)`);
      return; // NE PAS ajouter au buffer, NE PAS marquer dirty
    }
    
    const rowId = String(rowData.id);
    
    // 🔥 v9.6.17: Récupérer l'ancienne valeur pour audit et dirty check
    const oldValue = this.getOldValueForRow(rowId);
    
    // 🔥 v9.6.41 DIRTY CHECK INTELLIGENT: Comparer OLD vs NEW avec normalisation
    // Évite les sauvegardes fantômes causées par:
    // - null vs 0 (pas de différence réelle)
    // - "  Panne  " vs "Panne" (espaces invisibles)
    // - "" vs null (chaînes vides)
    const newData = {
      quantity_produced: rowData.quantity_produced,
      quantity_compliant: rowData.quantity_compliant,
      operator_comment: rowData.operator_comment || ''
    };
    
    if (oldValue && !isDirtyRow(newData, oldValue)) {
      Logger.info(`🛡️ [v9.6.41 DIRTY CHECK] enqueueChange(${rowId}) BLOQUÉ - aucun changement réel`, {
        old: oldValue,
        new: newData,
        normalized: {
          produced: `${normalizeValue(oldValue.quantity_produced, 'number')} === ${normalizeValue(newData.quantity_produced, 'number')}`,
          compliant: `${normalizeValue(oldValue.quantity_compliant, 'number')} === ${normalizeValue(newData.quantity_compliant, 'number')}`,
          comment: `"${normalizeValue(oldValue.operator_comment, 'text')}" === "${normalizeValue(newData.operator_comment, 'text')}"`
        }
      });
      return; // 🛡️ NE PAS sauvegarder si aucun changement réel
    }
    
    // 🔥 v9.6.50: JOURNAL D'AUDIT IMMUABLE avec SOURCE TOOL
    // Envoyer uniquement si changement réel (après dirty check)
    this.sendAuditLog({
      action: 'UPDATE',
      id: rowData.id,
      production_date: rowData.production_date,
      hour: rowData.hour,
      team_number: rowData.team_number,
      field: 'production_entry',
      oldVal: oldValue ? JSON.stringify(oldValue) : null,
      newVal: JSON.stringify(newData),
      client_timestamp: new Date().toISOString(),
      // 🔥 v9.6.50: Tracer l'outil source
      source_tool: 'ProductionSync.enqueueChange',
      source_trigger: rowData._trigger || 'user_input'
    });
    
    // 1️⃣ Sauvegarde de sécurité IMMÉDIATE (LocalStorage)
    this.saveToLocalStorage(rowData);
    this.saveToSessionStorage(rowData);
    this.saveToIndexedDB(rowData);
    
    // 2️⃣ Marquer comme dirty dans ProductionStateManager
    if (window.ProductionStateManager) {
      window.ProductionStateManager.markDirty(rowId, {
        produced: rowData.quantity_produced,
        compliant: rowData.quantity_compliant,
        comment: rowData.operator_comment || ''
      });
    }
    this.dirtyRows.set(rowId, rowData);
    
    // 3️⃣ Ajout au buffer (Si l'ID existe déjà, mise à jour avec nouvelles valeurs)
    this.syncBuffer.set(rowId, {
      ...rowData,
      _localTimestamp: Date.now()
    });
    
    Logger.debug(`📦 Buffer: ${rowId} ajouté (${this.syncBuffer.size} en attente)`);
    
    // 4️⃣ Gestion du déclenchement
    if (this.syncBuffer.size >= this.MAX_BATCH_SIZE) {
      Logger.info(`⚡ Buffer plein (${this.MAX_BATCH_SIZE}), envoi immédiat !`);
      if (this.batchTimer) clearTimeout(this.batchTimer);
      this.flushBatch();
    } else {
      // Reset le timer: tant que l'utilisateur tape, on n'envoie rien
      if (this.batchTimer) clearTimeout(this.batchTimer);
      this.batchTimer = setTimeout(() => this.flushBatch(), this.BATCH_DELAY);
    }
    
    // Émettre événement
    this.emit('queue-add', { rowId, queueSize: this.syncBuffer.size });
  }

  /**
   * 🔥 MÉTHODE LEGACY: enqueueRow (pour compatibilité avec ancien code)
   * Redirige vers enqueueChange avec construction du payload
   */
  enqueueRow(rowId, values = null) {
    // 🔒 v9.6.14: Bloquer si en mode historique
    if (this.isInPauseMode()) {
      Logger.warn(`🔒 [v9.6.14] enqueueRow(${rowId}) BLOQUÉ - Mode historique D2`);
      return;
    }
    if (window.IS_RESETTING) return;
    
    const stringRowId = String(rowId);
    
    // Annuler debounce précédent
    if (this.debounceTimers.has(stringRowId)) {
      clearTimeout(this.debounceTimers.get(stringRowId));
    }
    
    // Créer timer debounce individuel
    const timerId = setTimeout(() => {
      // Construire le payload depuis DOM ou StateManager
      const rowData = this.buildRowData(stringRowId, values);
      if (rowData) {
        this.enqueueChange(rowData);
      }
      this.debounceTimers.delete(stringRowId);
    }, this.DEBOUNCE_DELAY);
    
    this.debounceTimers.set(stringRowId, timerId);
    Logger.debug(`⏰ Timer ${this.DEBOUNCE_DELAY}ms démarré pour ${stringRowId}`);
  }

  /**
   * Construit les données d'une ligne depuis DOM ou StateManager
   */
  buildRowData(rowId, values = null) {
    const rowElement = document.querySelector(`tr[data-id="${rowId}"]`);
    if (!rowElement) {
      Logger.warn(`Élément DOM introuvable: ${rowId}`);
      return null;
    }
    
    // Priorité: valeurs fournies ou StateManager
    let produced = null;
    let compliant = null;
    let comment = '';
    
    if (values) {
      produced = values.produced;
      compliant = values.compliant;
      comment = values.comment || '';
    } else if (window.ProductionStateManager) {
      const pending = window.ProductionStateManager.getPendingValues(rowId);
      if (pending) {
        produced = pending.produced;
        compliant = pending.compliant;
        comment = pending.comment || '';
      }
    }
    
    // Fallback: lire depuis DOM
    if (produced === null && compliant === null) {
      const producedInput = rowElement.querySelector('[data-field="quantity_produced"]');
      const compliantInput = rowElement.querySelector('[data-field="quantity_compliant"]');
      const commentInput = rowElement.querySelector('[data-field="operator_comment"]');
      
      produced = producedInput?.value !== '' ? parseInt(producedInput.value) : null;
      compliant = compliantInput?.value !== '' ? parseInt(compliantInput.value) : null;
      comment = commentInput?.value || '';
    }
    
    // Récupérer downtime si disponible
    let downtime = 0;
    const downtimeEl = rowElement.querySelector('[data-field="downtime_minutes"]');
    if (downtimeEl) {
      downtime = parseInt(downtimeEl.textContent) || 0;
    }
    
    // 🔥 v9.6.50: Ajouter source_tool pour traçabilité complète
    return {
      id: parseInt(rowId) || rowId,
      production_date: rowElement.dataset.date || this.getCurrentProductionDate(),
      hour: rowElement.dataset.hour,
      team_number: parseInt(rowElement.dataset.team),
      quantity_produced: produced,
      quantity_compliant: compliant,
      downtime_minutes: downtime,
      operator_comment: comment,
      // 🔥 v9.6.50: TRAÇABILITÉ OUTIL SOURCE
      _trigger: 'user_input',
      source_tool: 'ProductionSync.buildRowData'
    };
  }

  // ==================================================================
  // FLUSH BATCH: Envoi groupé vers le serveur
  // ==================================================================
  
  async flushBatch() {
    // 🔒 v9.6.45: Bloquer si un rollback est en cours
    if (window.ROLLBACK_IN_PROGRESS === true) {
      Logger.warn(`🔒 [v9.6.45] flushBatch BLOQUÉ - Rollback en cours, report de 3s`);
      this.batchTimer = setTimeout(() => this.flushBatch(), 3000);
      return;
    }
    
    if (this.syncBuffer.size === 0) {
      Logger.debug('Buffer vide, rien à envoyer');
      return;
    }
    
    // Éviter exécution simultanée
    if (this.isSyncing) {
      Logger.warn('Sync déjà en cours, report du batch');
      this.batchTimer = setTimeout(() => this.flushBatch(), 200);
      return;
    }
    
    this.isSyncing = true;
    
    // Copier et vider le buffer immédiatement (ne pas bloquer futures saisies)
    let batchPayload = Array.from(this.syncBuffer.values());
    let rowIds = Array.from(this.syncBuffer.keys());
    this.syncBuffer.clear();
    this.batchTimer = null;
    
    // 🔥 v9.6.9 FIX: NE PAS ENVOYER les lignes vides (produced=null ET compliant=null)
    // PROBLÈME: Au démarrage, autoSaveRow était appelé pour toutes les lignes,
    // même celles non saisies, ce qui sauvegardait 0 au lieu de NULL
    // SOLUTION: Filtrer les lignes vides avant envoi
    const originalCount = batchPayload.length;
    const filteredPayload = [];
    const filteredIds = [];
    
    for (let i = 0; i < batchPayload.length; i++) {
      const row = batchPayload[i];
      const produced = row.quantity_produced ?? row.data?.quantity_produced;
      const compliant = row.quantity_compliant ?? row.data?.quantity_compliant;
      const comment = row.operator_comment ?? row.data?.comment ?? '';
      
      // Si tous les champs sont vides/null, ignorer cette ligne
      if (produced === null && compliant === null && comment === '') {
        Logger.debug(`⏭️ [v9.6.9] ${rowIds[i]}: IGNORÉ (ligne vide - aucune saisie)`);
        // Déverrouiller immédiatement cette ligne
        if (window.ProductionStateManager) {
          window.ProductionStateManager.confirmAndClean(String(rowIds[i]));
        }
        this.dirtyRows.delete(String(rowIds[i]));
        continue;
      }
      
      // 🔥 v9.6.54 FIX CRITIQUE: BLOQUER écrasement de D1 par 0
      // PROBLÈME: DOM vide (0) envoyé vers D1 → écrase vraie valeur (462)
      // SOLUTION: Vérifier AppContext.freshData avant envoi de 0
      const isZeroOrEmpty = (produced === 0 || produced === null || produced === '');
      if (isZeroOrEmpty && window.AppContext?.freshData) {
        // Chercher la vraie valeur D1 dans le cache
        const hour = row.hour;
        const team = row.team_number || row.team;
        const d1Row = window.AppContext.freshData.find(r => 
          r.hour === hour && r.team_number === parseInt(team)
        );
        const d1HasValue = d1Row && d1Row.quantity_produced !== null && 
                          d1Row.quantity_produced !== '' && d1Row.quantity_produced > 0;
        
        if (d1HasValue) {
          Logger.warn(`🚫 [v9.6.54 PROTECTION D1] ${rowIds[i]}: BLOQUÉ - DOM=0 mais D1=${d1Row.quantity_produced}`);
          Logger.warn(`   → Ne pas écraser D1 avec une valeur vide!`);
          // Déverrouiller mais NE PAS ENVOYER
          if (window.ProductionStateManager) {
            window.ProductionStateManager.confirmAndClean(String(rowIds[i]));
          }
          this.dirtyRows.delete(String(rowIds[i]));
          continue;
        }
      }
      
      filteredPayload.push(row);
      filteredIds.push(rowIds[i]);
    }
    
    // Si toutes les lignes ont été filtrées, ne rien envoyer
    if (filteredPayload.length === 0) {
      Logger.info(`⏭️ [v9.6.9] Batch ignoré: ${originalCount} ligne(s) vide(s) filtrée(s)`);
      this.isSyncing = false;
      return;
    }
    
    batchPayload = filteredPayload;
    rowIds = filteredIds;
    
    if (filteredPayload.length < originalCount) {
      Logger.info(`🔍 [v9.6.9] ${originalCount - filteredPayload.length} ligne(s) vide(s) filtrée(s)`);
    }
    
    Logger.info(`🚀 [Batch] Envoi de ${batchPayload.length} ligne(s) vers D1...`);
    
    try {
      // 1️⃣ Envoi vers D1 (base principale - production)
      const response = await fetch('/api/production/batch', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ changes: batchPayload })
      });
      
      if (!response.ok) {
        throw new Error(`Erreur HTTP ${response.status}`);
      }
      
      const result = await response.json();
      
      // 2️⃣ 🔥 v9.6.15: BACKUP TEMPS RÉEL vers D2 (historique - sécurité)
      // Chaque modification manuelle est immédiatement dupliquée dans D2
      // En cas de perte de données D1, D2 aura une copie de secours
      this.backupToD2(batchPayload).catch(err => {
        Logger.warn(`⚠️ [D2 BACKUP] Échec backup D2 (non bloquant): ${err.message}`);
      });
      
      // Succès: nettoyer l'état dirty
      this.handleBatchSuccess(batchPayload, rowIds, result);
      
    } catch (error) {
      Logger.error('Erreur critique d\'envoi batch', error);
      this.handleBatchError(batchPayload, rowIds, error);
    }
    
    this.isSyncing = false;
    this.stats.lastSyncTime = Date.now();
  }

  /**
   * 🚀 v9.6.3: TRUST API RESPONSE - Mise à jour locale SANS rechargement réseau
   * Le serveur a confirmé l'écriture, on fait confiance et on déverrouille
   */
  handleBatchSuccess(sentRows, rowIds, serverResult) {
    Logger.info(`✅ [Batch v9.6.3] Sauvegarde confirmée - ${sentRows.length} lignes (TRUST MODE)`);
    
    // Stats
    this.stats.batchCount++;
    this.stats.totalRowsSaved += sentRows.length;
    this.stats.totalSaves++;
    
    // 1. 🔖 MISE À JOUR DU BOOKMARK GLOBAL (CRITIQUE)
    // On stocke la preuve pour que le prochain "Load Global" soit cohérent
    if (serverResult.bookmark) {
      this.d1Bookmark = serverResult.bookmark;
      // Stocker aussi dans un contexte global pour autres modules
      if (window.ProductionContext) {
        window.ProductionContext.lastBookmark = serverResult.bookmark;
      }
      Logger.debug(`🔖 Bookmark D1 mis à jour: ${this.d1Bookmark.substring(0, 20)}...`);
    }
    
    // 2. 🔓 DÉVERROUILLAGE LOCAL - On retire les "cadenas"
    // Utiliser processedIds si disponible, sinon rowIds
    const idsToClean = serverResult.processedIds || rowIds;
    
    for (const rowId of idsToClean) {
      const key = String(rowId);
      
      // A. Nettoyer dans ProductionStateManager (méthode principale)
      if (window.ProductionStateManager) {
        // confirmAndClean est la méthode officielle qui nettoie tout
        if (typeof window.ProductionStateManager.confirmAndClean === 'function') {
          window.ProductionStateManager.confirmAndClean(key);
        }
      }
      
      // B. Nettoyer localement dans ce module
      this.dirtyRows.delete(key);
      
      // C. 🎨 Feedback visuel optionnel - petit flash vert
      this.showSaveConfirmation(key);
    }
    
    // 3. 🚀 v9.6.7 SYNC AppContext.freshData: Mise à jour IMMÉDIATE depuis verified_data
    // CRITIQUE: Les alertes utilisent AppContext.freshData comme source de vérité
    // En mode Trust API, on n'a plus de GET de vérification, donc on DOIT mettre à jour freshData
    if (serverResult.verified_data && window.AppContext?.freshData) {
      let updatedCount = 0;
      
      for (const [id, verifiedRow] of Object.entries(serverResult.verified_data)) {
        // Trouver la ligne correspondante dans freshData
        const freshIndex = window.AppContext.freshData.findIndex(row => {
          // Matcher par hour + team OU par ID direct
          const hourMatch = row.hour === verifiedRow.hour;
          const teamMatch = String(row.team || row.team_number) === String(verifiedRow.team_number || verifiedRow.team);
          const idMatch = String(row.id) === String(id);
          return idMatch || (hourMatch && teamMatch);
        });
        
        if (freshIndex >= 0) {
          // Mettre à jour les valeurs avec les données vérifiées du serveur
          const existingRow = window.AppContext.freshData[freshIndex];
          window.AppContext.freshData[freshIndex] = {
            ...existingRow,
            quantity_produced: verifiedRow.quantity_produced,
            quantity_compliant: verifiedRow.quantity_compliant,
            operator_comment: verifiedRow.operator_comment ?? existingRow.operator_comment,
            supervisor_comment: verifiedRow.supervisor_comment ?? existingRow.supervisor_comment,
            // Conserver les justifications existantes (ne changent pas via batch)
            is_justified: existingRow.is_justified,
            justifications: existingRow.justifications
          };
          updatedCount++;
          Logger.debug(`   ✓ freshData[${freshIndex}] synced: prod=${verifiedRow.quantity_produced}, conf=${verifiedRow.quantity_compliant}`);
        }
      }
      
      if (updatedCount > 0) {
        Logger.info(`📊 [v9.6.7 SYNC] AppContext.freshData mis à jour: ${updatedCount}/${Object.keys(serverResult.verified_data).length} lignes`);
        // Émettre événement pour que ReactiveAlerts se mette à jour
        document.dispatchEvent(new CustomEvent('appcontext-updated', { 
          detail: { source: 'batch-save', count: updatedCount } 
        }));
      }
    } else if (serverResult.verified_data) {
      Logger.debug(`📊 [v9.6.7] verified_data reçu mais AppContext.freshData non disponible`);
    }
    
    // 4. Émettre événement pour autres modules
    this.emit('batch-save-success', { 
      count: sentRows.length, 
      rowIds: idsToClean,
      duration: serverResult.duration,
      bookmark: serverResult.bookmark
    });
    
    // 5. 🧮 KPI: Déclencher recalcul UNE SEULE FOIS (via debouncer global)
    this.scheduleKPIUpdate();
    
    Logger.info(`🔓 [Trust API] ${idsToClean.length} lignes déverrouillées - AUCUN GET nécessaire`);
  }
  
  /**
   * 🎨 Afficher un feedback visuel de confirmation de sauvegarde
   */
  showSaveConfirmation(rowId) {
    try {
      const row = document.querySelector(`tr[data-id="${rowId}"]`);
      if (row) {
        row.classList.remove('is-dirty');
        row.classList.add('is-saved');
        setTimeout(() => row.classList.remove('is-saved'), 1000);
      }
    } catch (e) {
      // Silencieux si DOM pas dispo
    }
  }

  /**
   * Gère l'erreur du batch
   */
  handleBatchError(failedRows, rowIds, error) {
    Logger.error(`Batch échoué: ${error.message}`);
    this.stats.totalSaves++;
    
    // Les données sont déjà en LocalStorage (sauvegarde de sécurité)
    // On peut tenter un retry ou notifier l'utilisateur
    
    // Émettre événement d'erreur
    this.emit('batch-save-error', { count: failedRows.length, error });
    
    // Optionnel: Remettre dans le buffer pour retry
    // for (const row of failedRows) {
    //   this.syncBuffer.set(String(row.id), row);
    // }
    
    // Quand même mettre à jour les KPIs (données locales valides)
    this.scheduleKPIUpdate();
  }

  // ==================================================================
  // 🔥 v9.6.15: BACKUP D2 - Sauvegarde temps réel vers historique
  // ==================================================================
  
  /**
   * Sauvegarde les modifications vers D2 (base historique)
   * Cette copie de secours permet de récupérer les données en cas de perte D1
   * @param {Array} rows - Lignes à sauvegarder
   */
  async backupToD2(rows) {
    if (!rows || rows.length === 0) return;
    
    // Ne pas backup si on est en mode historique (lecture seule)
    if (this.isInPauseMode()) {
      Logger.debug('⏭️ [D2 BACKUP] Skip - Mode historique actif');
      return;
    }
    
    try {
      Logger.info(`💾 [D2 BACKUP] Sauvegarde temps réel: ${rows.length} ligne(s)...`);
      
      const response = await fetch('/api/history/backup/batch', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ changes: rows })
      });
      
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }
      
      const result = await response.json();
      
      if (result.success) {
        Logger.info(`✅ [D2 BACKUP] ${result.saved} ligne(s) sauvegardées dans D2`);
        
        // Émettre événement pour UI
        this.emit('d2-backup-success', { count: result.saved });
      } else {
        Logger.warn(`⚠️ [D2 BACKUP] Échec: ${result.error}`);
      }
      
    } catch (error) {
      // Non bloquant - D1 reste la source principale
      Logger.warn(`⚠️ [D2 BACKUP] Erreur (non bloquante): ${error.message}`);
      this.emit('d2-backup-error', { error: error.message });
    }
  }

  // ==================================================================
  // 🔥 v9.6.16: JOURNAL D'AUDIT (Boîte Noire) - Fire and Forget
  // ==================================================================
  
  /**
   * Envoie un log d'audit vers D2 (Fire-and-Forget)
   * Cette méthode est NON BLOQUANTE - elle ne retourne pas de Promise await
   * Le log est envoyé en arrière-plan sans impacter l'UI
   * 
   * @param {Object} data - Données de l'audit
   * @param {string} data.action - Type d'action ('UPDATE', 'CREATE', 'DELETE')
   * @param {number} data.id - ID de la ligne modifiée
   * @param {string} data.production_date - Date de production
   * @param {string} data.hour - Créneau horaire
   * @param {number} data.team_number - Numéro d'équipe
   * @param {string} data.field - Nom du champ modifié
   * @param {string} data.oldVal - Ancienne valeur (JSON)
   * @param {string} data.newVal - Nouvelle valeur (JSON)
   */
  sendAuditLog(data) {
    // 🔥 v9.6.50: Enrichir les données d'audit avec OUTIL SOURCE
    const enrichedData = {
      ...data,
      session_id: this.getSessionId(),
      // 🔥 v9.6.49: Ajouter des informations sur la source du changement
      operator_name: this._getCurrentOperator(),
      change_reason: this._determineChangeReason(data),
      user_agent: navigator.userAgent?.substring(0, 200),
      client_timestamp: new Date().toISOString(),
      // 🔥 v9.6.50: OUTIL SOURCE - Tracer quelle fonction a déclenché le changement
      source_tool: data.source_tool || 'unknown',
      source_trigger: data.source_trigger || 'unknown',
      // 🔥 v9.6.50: Stack trace simplifié pour debug
      call_stack: this._getSimplifiedCallStack()
    };
    
    // 🔥 Fire-and-Forget: fetch SANS await = non bloquant pour l'UI
    // On lance la requête et on laisse le navigateur gérer
    fetch('/api/history/audit', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(enrichedData)
    })
    .then(response => {
      if (response.ok) {
        Logger.debug(`📝 [AUDIT] Log enregistré: ${data.hour} T${data.team_number}`);
      }
    })
    .catch(err => {
      // Silencieux - on ne bloque JAMAIS la prod pour un log
      Logger.debug(`⚠️ [AUDIT] Échec log (non bloquant): ${err.message}`);
    });
  }
  
  /**
   * 🔥 v9.6.49: Récupérer le nom de l'opérateur actuel
   */
  _getCurrentOperator() {
    // Chercher dans différentes sources
    return localStorage.getItem('operator_name') 
      || sessionStorage.getItem('operator_name')
      || window.AppContext?.operatorName
      || 'Opérateur';
  }
  
  /**
   * 🔥 v9.6.50: Déterminer la raison du changement avec OUTIL SOURCE
   */
  _determineChangeReason(data) {
    const oldVal = data.oldVal;
    const newVal = data.newVal;
    const sourceTool = data.source_tool || 'unknown';
    const sourceTrigger = data.source_trigger || 'unknown';
    
    // Analyser le type de changement
    const oldParsed = this._parseAuditValue(oldVal);
    const newParsed = this._parseAuditValue(newVal);
    
    // 🔥 v9.6.50: Construire la raison avec l'outil source
    let reason = '';
    let toolInfo = `[${sourceTool}]`;
    
    // Nouvelle saisie
    if (this._isEmpty(oldParsed?.quantity_produced) && !this._isEmpty(newParsed?.quantity_produced)) {
      reason = `Saisie: ${newParsed.quantity_produced}`;
    }
    // Modification
    else if (!this._isEmpty(oldParsed?.quantity_produced) && !this._isEmpty(newParsed?.quantity_produced)) {
      if (String(oldParsed.quantity_produced) !== String(newParsed.quantity_produced)) {
        reason = `Modif: ${oldParsed.quantity_produced}→${newParsed.quantity_produced}`;
      } else {
        reason = 'Sync (même valeur)';
      }
    }
    // Effacement
    else if (!this._isEmpty(oldParsed?.quantity_produced) && this._isEmpty(newParsed?.quantity_produced)) {
      reason = `Effacé: ${oldParsed.quantity_produced}→vide`;
    }
    // Autre
    else {
      reason = 'Sync auto';
    }
    
    // 🔥 v9.6.50: Format final avec OUTIL SOURCE
    return `${toolInfo} ${reason} (trigger:${sourceTrigger})`;
  }
  
  /**
   * 🔥 v9.6.49: Parser une valeur d'audit
   */
  _parseAuditValue(val) {
    if (!val) return null;
    try {
      if (typeof val === 'string') {
        return JSON.parse(val);
      }
      return val;
    } catch {
      return { quantity_produced: val };
    }
  }
  
  /**
   * 🔥 v9.6.49: Vérifier si une valeur est vide
   */
  _isEmpty(val) {
    return val === null || val === undefined || val === '' || val === 'null';
  }
  
  /**
   * 🔥 v9.6.50: Obtenir un stack trace simplifié pour tracer l'origine de l'appel
   */
  _getSimplifiedCallStack() {
    try {
      const stack = new Error().stack || '';
      const lines = stack.split('\n').slice(2, 6); // Skip Error + this function
      
      // Extraire les noms de fonctions pertinents
      const relevantFunctions = lines
        .map(line => {
          // Extraire nom de fonction depuis "at functionName (file:line)"
          const match = line.match(/at\s+([^\s(]+)/);
          return match ? match[1] : null;
        })
        .filter(fn => fn && !fn.includes('sendAuditLog') && !fn.includes('_get'))
        .slice(0, 3);
      
      return relevantFunctions.join(' → ');
    } catch {
      return 'unavailable';
    }
  }
  
  /**
   * Génère ou récupère un ID de session unique
   */
  getSessionId() {
    if (!this._sessionId) {
      // Utiliser sessionStorage pour persister pendant la session
      this._sessionId = sessionStorage.getItem('audit_session_id');
      if (!this._sessionId) {
        this._sessionId = `session_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
        sessionStorage.setItem('audit_session_id', this._sessionId);
      }
    }
    return this._sessionId;
  }
  
  /**
   * 🔥 v9.6.17: Récupère l'ancienne valeur d'une ligne pour l'audit trail
   * Sources de données (par ordre de priorité):
   * 1. AppContext.freshData (données confirmées depuis D1)
   * 2. Dernière valeur dirty enregistrée
   * 3. LocalStorage backup
   */
  getOldValueForRow(rowId) {
    const stringRowId = String(rowId);
    
    // 1. Chercher dans AppContext.freshData (source de vérité confirmée)
    if (window.AppContext?.freshData) {
      const row = window.AppContext.freshData.find(r => 
        String(r.id) === stringRowId
      );
      if (row) {
        return {
          quantity_produced: row.quantity_produced,
          quantity_compliant: row.quantity_compliant,
          operator_comment: row.operator_comment || ''
        };
      }
    }
    
    // 2. Chercher dans le cache des anciennes valeurs (si disponible)
    if (this._oldValuesCache?.has(stringRowId)) {
      return this._oldValuesCache.get(stringRowId);
    }
    
    // 3. Chercher dans ProductionStateManager (dernière valeur confirmée)
    if (window.ProductionStateManager?.getConfirmedValues) {
      const confirmed = window.ProductionStateManager.getConfirmedValues(stringRowId);
      if (confirmed) {
        return {
          quantity_produced: confirmed.produced,
          quantity_compliant: confirmed.compliant,
          operator_comment: confirmed.comment || ''
        };
      }
    }
    
    // 4. Fallback: chercher dans LocalStorage
    try {
      const rowElement = document.querySelector(`tr[data-id="${stringRowId}"]`);
      if (rowElement) {
        const date = rowElement.dataset.date;
        const hour = rowElement.dataset.hour;
        const team = rowElement.dataset.team;
        const key = `prod_${date}_${hour}_${team}`;
        const stored = localStorage.getItem(key);
        if (stored) {
          const parsed = JSON.parse(stored);
          return {
            quantity_produced: parsed.quantity_produced,
            quantity_compliant: parsed.quantity_compliant,
            operator_comment: parsed.operator_comment || ''
          };
        }
      }
    } catch (e) {
      // Silencieux
    }
    
    return null;
  }
  
  /**
   * 🔥 v9.6.17: Cache les anciennes valeurs avant modification
   * Appelé au moment du focus sur un input
   */
  cacheOldValue(rowId, values) {
    if (!this._oldValuesCache) {
      this._oldValuesCache = new Map();
    }
    this._oldValuesCache.set(String(rowId), values);
  }

  // ==================================================================
  // KPI DEBOUNCING
  // ==================================================================
  
  /**
   * Planifie la mise à jour des KPIs avec debounce
   * Évite les recalculs multiples lors de modifications rapides
   */
  scheduleKPIUpdate() {
    // 🚀 v9.6.2: Déléguer à la fonction globale window.scheduleKPIUpdate
    // Elle gère son propre debounce de 300ms et centralise tous les appels
    if (typeof window.scheduleKPIUpdate === 'function') {
      Logger.debug('🧮 [KPI] Délégation vers window.scheduleKPIUpdate (source: ProductionSync)');
      window.scheduleKPIUpdate('ProductionSync.batch');
    } else {
      // Fallback si la fonction globale n'existe pas encore
      Logger.info('🧮 [KPI] Recalcul direct (fallback)');
      if (window.dashboard) {
        window.dashboard.updateTRSGauges(window.dashboard.getTableData());
        window.dashboard.scheduleChartUpdate('batch_complete', 'high');
      }
    }
  }

  // ==================================================================
  // SAUVEGARDE LOCALE (Sécurité multicouches)
  // ==================================================================
  
  saveToLocalStorage(row) {
    try {
      const key = `prod_${row.production_date}_${row.hour}_${row.team_number}`;
      localStorage.setItem(key, JSON.stringify(row));
      this.stats.localStorageSaves++;
      Logger.debug(`LocalStorage: ${key}`);
      return true;
    } catch (e) {
      Logger.warn('Erreur LocalStorage', e);
      return false;
    }
  }
  
  saveToSessionStorage(row) {
    try {
      const key = `prod_${row.production_date}_${row.hour}_${row.team_number}`;
      sessionStorage.setItem(key, JSON.stringify(row));
      this.stats.sessionStorageSaves++;
      return true;
    } catch (e) {
      return false;
    }
  }
  
  async initIndexedDB() {
    try {
      const request = indexedDB.open('ProductionDB', 1);
      
      request.onupgradeneeded = (event) => {
        const db = event.target.result;
        if (!db.objectStoreNames.contains('production')) {
          db.createObjectStore('production', { keyPath: 'id' });
        }
      };
      
      request.onsuccess = (event) => {
        this.indexedDB = event.target.result;
        Logger.debug('IndexedDB initialisé');
      };
      
      request.onerror = (event) => {
        Logger.warn('Erreur IndexedDB init', event.target.error);
      };
    } catch (e) {
      Logger.warn('IndexedDB non supporté', e);
    }
  }
  
  async saveToIndexedDB(row) {
    if (!this.indexedDB) return false;
    
    try {
      const transaction = this.indexedDB.transaction(['production'], 'readwrite');
      const store = transaction.objectStore('production');
      const key = `${row.production_date}_${row.hour}_${row.team_number}`;
      
      await new Promise((resolve, reject) => {
        const request = store.put({ id: key, ...row });
        request.onsuccess = () => {
          this.stats.indexedDBSaves++;
          resolve();
        };
        request.onerror = () => reject(request.error);
      });
      
      return true;
    } catch (e) {
      return false;
    }
  }

  // ==================================================================
  // UTILITAIRES
  // ==================================================================
  
  getCurrentProductionDate() {
    // 1. Depuis le sélecteur de date
    const dateInput = document.getElementById('dateSelector');
    if (dateInput?.value) return dateInput.value;
    
    // 2. Depuis l'URL
    const urlParams = new URLSearchParams(window.location.search);
    const urlDate = urlParams.get('date');
    if (urlDate) return urlDate;
    
    // 3. Depuis AppContext
    if (window.AppContext?.currentDate) return window.AppContext.currentDate;
    if (window.AppContext?.selectedDate) return window.AppContext.selectedDate;
    
    // 4. Date du jour
    return new Date().toISOString().split('T')[0];
  }
  
  getD1Bookmark() {
    return this.d1Bookmark;
  }
  
  getDirtyRows() {
    // Priorité au StateManager global
    if (window.ProductionStateManager) {
      return window.ProductionStateManager.getDirtyRows();
    }
    return new Set(this.dirtyRows.keys());
  }
  
  /**
   * 🧹 v9.6.27: Clear toutes les dirty rows
   * Utilisé lors du basculement vers mode historique pour éviter le blocage
   */
  clearDirtyRows() {
    const count = this.dirtyRows.size;
    this.dirtyRows.clear();
    Logger.info(`🧹 [v9.6.27] ProductionSync: ${count} dirty rows cleared`);
    
    // Également clearer dans StateManager si disponible
    if (window.ProductionStateManager?.clearAllDirty) {
      window.ProductionStateManager.clearAllDirty();
    }
  }
  
  isRowDirty(rowId) {
    if (window.ProductionStateManager) {
      return window.ProductionStateManager.isRowDirty(rowId);
    }
    return this.dirtyRows.has(String(rowId));
  }
  
  getStats() {
    return {
      ...this.stats,
      bufferSize: this.syncBuffer.size,
      isSyncing: this.isSyncing
    };
  }

  // ==================================================================
  // ÉVÉNEMENTS
  // ==================================================================
  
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
      } catch (e) {
        Logger.error(`Erreur listener ${eventName}`, e);
      }
    });
  }

  // ==================================================================
  // MÉTHODES LEGACY (compatibilité)
  // ==================================================================
  
  /**
   * @deprecated Utiliser enqueueChange() à la place
   */
  async saveRow(rowId) {
    const rowData = this.buildRowData(String(rowId));
    if (rowData) {
      this.enqueueChange(rowData);
    }
    return true;
  }
  
  /**
   * @deprecated
   */
  async saveRowFromQueue(rowId, values) {
    const rowData = this.buildRowData(String(rowId), values);
    if (rowData) {
      this.enqueueChange(rowData);
    }
    return true;
  }
  
  /**
   * Force sync immédiat de tout le buffer
   */
  async forceSyncAll() {
    Logger.info('Force sync demandé');
    if (this.batchTimer) clearTimeout(this.batchTimer);
    await this.flushBatch();
  }
  
  /**
   * Nettoie le dirty state d'une ligne
   */
  cleanRow(rowId, reason = '') {
    const stringRowId = String(rowId);
    
    if (window.ProductionStateManager) {
      window.ProductionStateManager.confirmSave(stringRowId);
    }
    this.dirtyRows.delete(stringRowId);
    
    Logger.debug(`cleanRow(${stringRowId}) ${reason}`);
  }
  
  start() {
    Logger.info('ProductionSync démarré');
  }
  
  stop() {
    if (this.batchTimer) {
      clearTimeout(this.batchTimer);
      this.batchTimer = null;
    }
    if (this.kpiTimer) {
      clearTimeout(this.kpiTimer);
      this.kpiTimer = null;
    }
    Logger.info('ProductionSync arrêté');
  }
}

// ====================================================================
// INITIALISATION GLOBALE
// ====================================================================
window.ProductionSync = new ProductionSync();

// Export pour compatibilité ES6
export { ProductionSync, Logger, LOG_LEVEL };
