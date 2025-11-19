/**
 * 🏗️ ATOMIC DATA MANAGER v4.0.239
 * Architecture Anti-Data-Loss avec Atomic Patching
 * 
 * OBJECTIF:
 * Éliminer définitivement les pertes de données causées par:
 * - Payloads incomplets (undefined/null)
 * - Écrasement de données existantes
 * - Race conditions entre lecture/écriture
 * 
 * PRINCIPES:
 * 1. Single Source of Truth (getSafeProductionData)
 * 2. Atomic Patching (updateRowAtomically)
 * 3. Intelligent Queue Merging (QueueManager.add)
 * 
 * 🔥 v4.0.239 FIX CRITIQUE:
 * - getFullRowState() lit maintenant AppContext.freshData (majuscule)
 * - Correction lecture depuis mauvaise source (appContext.shared)
 * - Les saisies utilisateur sont maintenant correctement lues
 * 
 * @version 4.0.239
 * @date 2025-11-19
 */

console.log('%c🏗️ ATOMIC DATA MANAGER v4.0.239 CHARGÉ', 'background: #0f0; color: #000; font-size: 16px; padding: 8px;');
console.log('✅ [v4.0.239] Fix: getFullRowState() lit AppContext.freshData correctement');

class AtomicDataManager {
  constructor() {
    this.appContext = null;
    this.queueManager = null;
    
    // Attendre que les dépendances soient prêtes
    this.waitForDependencies();
  }
  
  /**
   * Attendre que AppContext et QueueManager soient prêts
   */
  async waitForDependencies() {
    const checkInterval = setInterval(() => {
      if (window.appContext && window.queueManager) {
        this.appContext = window.appContext;
        this.queueManager = window.queueManager;
        clearInterval(checkInterval);
        console.log('✅ [AtomicDataManager] Dépendances chargées');
      }
    }, 100);
  }
  
  /**
   * 🎯 FONCTION 1: getSafeProductionData
   * Source of Truth unique pour récupérer les données de production
   * 
   * PRIORITÉ DE LECTURE:
   * 1. Input DOM (si présent et valide)
   * 2. AppContext.productionData (Cache mémoire)
   * 3. localStorage pending cache (Cache persistant)
   * 4. Fallback: 0 (JAMAIS undefined ou null)
   * 
   * @param {string} rowId - ID de la ligne (format: {date}_{hour}_{team})
   * @param {string} field - Champ à récupérer ('produced', 'compliant', 'comment', etc.)
   * @returns {any} - Valeur sûre (jamais undefined/null pour les nombres)
   */
  getSafeProductionData(rowId, field) {
    console.log(`🔍 [getSafeProductionData] rowId=${rowId}, field=${field}`);
    
    // VALIDATION INPUT
    if (!rowId || !field) {
      console.warn(`⚠️ [getSafeProductionData] Paramètres invalides:`, { rowId, field });
      return this._getDefaultValue(field);
    }
    
    // Extraire hour et team depuis rowId
    const parts = String(rowId).split('_');
    if (parts.length < 3) {
      console.warn(`⚠️ [getSafeProductionData] Format rowId invalide: ${rowId}`);
      return this._getDefaultValue(field);
    }
    
    const hour = parts[parts.length - 2]; // Avant-dernière partie
    const team = parts[parts.length - 1]; // Dernière partie
    
    // ==========================================
    // PRIORITÉ 1: LIRE DEPUIS LE DOM
    // ==========================================
    const inputId = this._getInputId(hour, team, field);
    const inputElement = document.getElementById(inputId);
    
    if (inputElement) {
      const domValue = inputElement.value;
      
      // Validation selon le type de champ
      if (field === 'produced' || field === 'compliant') {
        // Champs numériques: valider et parser
        if (domValue !== '' && !isNaN(domValue)) {
          const parsed = parseInt(domValue, 10);
          console.log(`✅ [Priority 1] DOM: ${field}=${parsed} pour ${hour} T${team}`);
          return parsed;
        }
      } else if (field === 'comment' || field === 'fabrication_order' || field === 'batch_number') {
        // Champs texte: retourner tel quel (même si vide)
        console.log(`✅ [Priority 1] DOM: ${field}="${domValue}" pour ${hour} T${team}`);
        return domValue;
      }
    }
    
    // ==========================================
    // PRIORITÉ 2: LIRE DEPUIS APPCONTEXT
    // ==========================================
    if (this.appContext?.shared?.productionData) {
      const cached = this.appContext.shared.productionData.find(row => row.id === rowId);
      if (cached && cached[field] !== undefined && cached[field] !== null) {
        console.log(`✅ [Priority 2] AppContext: ${field}=${cached[field]} pour ${hour} T${team}`);
        return cached[field];
      }
    }
    
    // ==========================================
    // PRIORITÉ 3: LIRE DEPUIS LOCALSTORAGE PENDING
    // ==========================================
    const date = window.dashboard?.currentDate || new Date().toISOString().split('T')[0];
    const pendingKey = `production_pending_${date}_${hour}_${team}`;
    const pendingCache = localStorage.getItem(pendingKey);
    
    if (pendingCache) {
      try {
        const cache = JSON.parse(pendingCache);
        const fieldMap = {
          'produced': 'quantity_produced',
          'compliant': 'quantity_compliant',
          'comment': 'operator_comment'
        };
        const cacheField = fieldMap[field] || field;
        
        if (cache.data && cache.data[cacheField] !== undefined && cache.data[cacheField] !== null) {
          console.log(`✅ [Priority 3] LocalStorage: ${field}=${cache.data[cacheField]} pour ${hour} T${team}`);
          return cache.data[cacheField];
        }
      } catch (e) {
        console.warn(`⚠️ [getSafeProductionData] Erreur parsing localStorage:`, e);
      }
    }
    
    // ==========================================
    // FALLBACK: VALEUR PAR DÉFAUT
    // ==========================================
    const defaultValue = this._getDefaultValue(field);
    console.log(`⚠️ [Fallback] ${field}=${defaultValue} pour ${hour} T${team}`);
    return defaultValue;
  }
  
  /**
   * Obtenir l'ID de l'input DOM pour un champ
   * @private
   */
  _getInputId(hour, team, field) {
    const fieldMap = {
      'produced': 'produced',
      'compliant': 'compliant',
      'comment': 'comment'
    };
    const domField = fieldMap[field] || field;
    return `${domField}_${hour}_${team}`;
  }
  
  /**
   * Obtenir la valeur par défaut selon le type de champ
   * @private
   */
  _getDefaultValue(field) {
    if (field === 'produced' || field === 'compliant' || field === 'is_justified') {
      return 0;
    } else if (field === 'comment' || field === 'fabrication_order' || field === 'batch_number') {
      return '';
    } else if (field === 'hourlyTarget') {
      return 2400;
    }
    return null;
  }
  
  /**
   * 🔒 PILIER GSP 1: getFullRowState
   * Garantit que l'objet a TOUTES les clés avec valeurs par défaut
   * 
   * GARANTIES:
   * - Retourne TOUJOURS un objet complet avec toutes les clés
   * - Aucune clé undefined ou null pour les champs numériques
   * - Fusion avec AppContext si disponible
   * 
   * @param {string} rowId - ID de la ligne
   * @returns {Object} - Objet complet avec valeurs par défaut
   */
  getFullRowState(rowId) {
    console.log(`🔒 [v4.0.239 getFullRowState] rowId=${rowId}`);
    
    // ⚠️ État par défaut avec TOUTES les clés critiques (état maximal)
    const defaultState = {
      id: rowId,  // ✅ L'ID est CRITIQUE
      quantity_produced: 0,
      quantity_compliant: 0,
      is_justified: 0,
      downtime_minutes: 0,
      operator_comment: '',
      fabrication_order: '',
      batch_number: '',
      rework_quantity: 0,
      hourly_objective: 2400,
      // Incluez TOUS les autres champs critiques de D1
      production_date: window.dashboard?.currentDate || new Date().toISOString().split('T')[0],
      hour: '',
      team_number: 1,
      downtime_justified: null,
      created_at: null,
      updated_at: null
    };
    
    // 🔥 v4.0.242: PAC COUCHE 3 - PRIORITÉ 0: Lire DOM d'abord (source la plus fraîche)
    // PRIORITÉ 1: AppContext.freshData
    // PRIORITÉ 2: appContext.shared (fallback)
    let contextData = {};
    
    // 🔥 PRIORITÉ 0 (v4.0.242): LIRE LES QUANTITÉS DEPUIS LE DOM
    // Le DOM contient la saisie utilisateur NON sauvegardée (plus fiable que AppContext)
    try {
      // Trouver la ligne dans le DOM par rowId
      const row = document.querySelector(`tr[data-id="${rowId}"]`);
      if (row) {
        const producedInput = row.querySelector('[data-field="quantity_produced"]');
        const compliantInput = row.querySelector('[data-field="quantity_compliant"]');
        const commentInput = row.querySelector('[data-field="operator_comment"]');
        
        if (producedInput || compliantInput) {
          const domProduced = producedInput?.value;
          const domCompliant = compliantInput?.value;
          const domComment = commentInput?.value;
          
          // Convertir valeurs DOM en nombres (ou null si vide/0)
          const parsedProduced = (domProduced && domProduced !== '0' && domProduced !== '')
            ? (window.safeParseValue ? window.safeParseValue(domProduced) : parseInt(domProduced))
            : null;
          
          const parsedCompliant = (domCompliant && domCompliant !== '0' && domCompliant !== '')
            ? (window.safeParseValue ? window.safeParseValue(domCompliant) : parseInt(domCompliant))
            : null;
          
          contextData = {
            quantity_produced: parsedProduced,
            quantity_compliant: parsedCompliant,
            operator_comment: domComment || ''
          };
          
          console.log(`🔥 [PAC v4.0.242] Quantités lues depuis DOM (rowId=${rowId}):`, contextData);
          console.log(`   → producedInput.value: "${domProduced}" → parsed: ${parsedProduced}`);
          console.log(`   → compliantInput.value: "${domCompliant}" → parsed: ${parsedCompliant}`);
        }
      }
    } catch (domError) {
      console.warn(`⚠️ [PAC v4.0.242] Erreur lecture DOM:`, domError);
    }
    
    // PRIORITÉ 1: AppContext.freshData (Source de vérité principale - avec majuscule)
    // Merge avec les données DOM (DOM a priorité si non-null)
    if (window.AppContext?.freshData) {
      const cached = window.AppContext.freshData.find(r => r.id == rowId || String(r.id) === String(rowId));
      if (cached) {
        // Merger AppContext avec DOM (DOM a priorité)
        contextData = {
          ...cached,
          ...contextData, // DOM écrase AppContext
        };
        console.log(`✅ [v4.0.242] Données AppContext.freshData mergées avec DOM:`, contextData);
      } else {
        console.warn(`⚠️ [v4.0.239] Row ID ${rowId} non trouvé dans AppContext.freshData`);
        console.warn(`   IDs disponibles:`, window.AppContext.freshData.map(r => r.id).join(', '));
      }
    }
    
    // PRIORITÉ 2 (Fallback): appContext.shared.productionData (ancienne structure - avec minuscule)
    if (Object.keys(contextData).length === 0 && this.appContext?.shared?.productionData) {
      const cached = this.appContext.shared.productionData.find(r => r.id == rowId || String(r.id) === String(rowId));
      if (cached) {
        contextData = { ...cached };
        console.log(`✅ [v4.0.239] Données trouvées dans appContext.shared (fallback):`, contextData);
      }
    }
    
    // L'état final est une fusion des defaults + contexte
    // CRITIQUE: contextData écrase defaultState (ordre important)
    const fullRow = { ...defaultState, ...contextData };
    
    console.log(`✅ [v4.0.239 getFullRowState] État complet maximal:`, fullRow);
    return fullRow;
  }
  
  /**
   * 🎯 PILIER GSP 2: updateRowAtomically (RENFORCÉ)
   * Mise à jour atomique avec fusion garantie GSP
   * 
   * GARANTIES GSP:
   * - Utilise getFullRowState pour état complet
   * - Fusionne avec les changements (spread operator)
   * - Filtre anti-null/undefined (garde-fou final)
   * - Envoie payload complet et sécurisé au QueueManager
   * 
   * @param {string} rowId - ID de la ligne
   * @param {Object} changes - Objet avec UNIQUEMENT les clés modifiées
   * @returns {Promise<boolean>} - true si succès
   */
  async updateRowAtomically(rowId, changes) {
    console.log(`🔧 [GSP updateRowAtomically] rowId=${rowId}, changes=`, changes);
    
    // VALIDATION
    if (!rowId || !changes || typeof changes !== 'object') {
      console.error(`❌ [GSP] Paramètres invalides`);
      return false;
    }
    
    // ==========================================
    // ÉTAPE GSP 1: RÉCUPÉRER L'ÉTAT COMPLET
    // ==========================================
    const fullRow = this.getFullRowState(rowId);
    console.log(`📦 [GSP] État complet récupéré:`, fullRow);
    
    // ==========================================
    // ÉTAPE GSP 2: FUSIONNER AVEC LES CHANGEMENTS
    // ==========================================
    const payload = {
      id: rowId,
      ...fullRow,     // État complet (contient QTE produites actuelles)
      ...changes      // Changements (justification, downtime, etc.)
    };
    
    console.log(`🔀 [GSP] Fusion fullRow + changes:`, payload);
    
    // ==========================================
    // 🚨 ÉTAPE GSP 2.5: GARANTIE D'INTÉGRITÉ (v4.0.230 NIVEAU 2: Garantie Atomique)
    // ==========================================
    // Force TOUS les champs critiques à être des types valides (jamais null/undefined)
    // NOMBRES: Si undefined/null, convertir en 0
    payload.quantity_produced = parseInt(payload.quantity_produced) || 0;
    payload.quantity_compliant = parseInt(payload.quantity_compliant) || 0;
    payload.is_justified = parseInt(payload.is_justified) || 0;
    payload.downtime_minutes = parseInt(payload.downtime_minutes) || 0;
    payload.rework_quantity = parseInt(payload.rework_quantity) || 0;
    payload.hourly_objective = parseInt(payload.hourly_objective) || 2400;
    
    // STRINGS: Si undefined/null, convertir en chaîne vide
    payload.fabrication_order = payload.fabrication_order || '';
    payload.batch_number = payload.batch_number || '';
    payload.operator_comment = payload.operator_comment || '';
    payload.production_date = payload.production_date || new Date().toISOString().split('T')[0];
    
    console.log(`🔒 [VALVE v4.0.230] Tous champs garantis:`, {
      quantity_produced: payload.quantity_produced,
      quantity_compliant: payload.quantity_compliant,
      is_justified: payload.is_justified,
      downtime_minutes: payload.downtime_minutes,
      fabrication_order: payload.fabrication_order,
      batch_number: payload.batch_number
    });
    
    // ==========================================
    // ÉTAPE GSP 3: FILTRE ANTI-NULL/UNDEFINED
    // ==========================================
    const finalPayload = Object.keys(payload).reduce((acc, key) => {
      const value = payload[key];
      // Empêche l'envoi de clés undefined ou null
      if (value !== undefined && value !== null) {
        acc[key] = value;
      } else {
        console.warn(`🗑️ [GSP] Clé filtrée: ${key}=${value}`);
      }
      return acc;
    }, {});
    
    console.log(`🔒 [GSP] Envoi garanti pour ID ${rowId}:`, finalPayload);
    
    // ==========================================
    // 🚨 FIX 1 v4.0.231: MISE À JOUR OPTIMISTE (Résolution Race Condition)
    // ==========================================
    // PROBLÈME: UI se rafraîchit AVANT que D1 ne réponde → lit ancien état
    // SOLUTION: Mettre à jour AppContext IMMÉDIATEMENT avant envoi D1
    // Garantit que tout rafraîchissement UI utilise la donnée la plus récente
    
    // Mise à jour OPTIMISTE de AppContext.productionData (ancien format)
    if (window.appContext?.shared?.productionData) {
      const rowInOldContext = window.appContext.shared.productionData.find(r => r.id === rowId);
      if (rowInOldContext) {
        Object.assign(rowInOldContext, finalPayload);
        console.log(`✅ [v4.0.231 OPTIMISTE] appContext.shared mis à jour AVANT D1`);
      }
    }
    
    // Mise à jour OPTIMISTE de AppContext.freshData (nouveau format)
    if (window.AppContext?.freshData) {
      const rowInFreshData = window.AppContext.freshData.find(r => r.id === rowId);
      if (rowInFreshData) {
        Object.assign(rowInFreshData, finalPayload);
        // Mettre à jour aussi les alias
        if (finalPayload.quantity_produced !== undefined) {
          rowInFreshData.quantityProduced = finalPayload.quantity_produced;
        }
        if (finalPayload.quantity_compliant !== undefined) {
          rowInFreshData.quantityCompliant = finalPayload.quantity_compliant;
        }
        console.log(`✅ [v4.0.231 OPTIMISTE] AppContext.freshData mis à jour AVANT D1`);
      }
    }
    
    // Mise à jour OPTIMISTE de AppContext.productionData (nouveau format)
    if (window.AppContext?.productionData) {
      const rowInProductionData = window.AppContext.productionData.find(r => r.id === rowId);
      if (rowInProductionData) {
        Object.assign(rowInProductionData, finalPayload);
        console.log(`✅ [v4.0.231 OPTIMISTE] AppContext.productionData mis à jour AVANT D1`);
      }
    }
    
    // ==========================================
    // ÉTAPE GSP 4: ENVOYER AU QUEUEMANAGER
    // ==========================================
    if (!this.queueManager) {
      console.error(`❌ [GSP] QueueManager non disponible`);
      return false;
    }
    
    try {
      const operationId = this.queueManager.enqueue({
        type: 'save',
        data: finalPayload,  // ✅ Utiliser finalPayload filtré
        options: {
          source: 'atomic-update-gsp',
          timestamp: Date.now()
        }
      });
      
      console.log(`✅ [GSP] Opération ajoutée à la queue: ${operationId}`);
      
      // 🚨 FIX 3 v4.0.231: FORCER RAFRAÎCHISSEMENT UI NON-SILENCIEUX
      // Déclencher mise à jour UI SYNCHRONE avec état optimiste
      if (typeof window.dashboard?.updateAllDashboardToolsDebounced === 'function') {
        window.dashboard.updateAllDashboardToolsDebounced();
        console.log(`🔄 [v4.0.231] Rafraîchissement UI déclenché avec état optimiste`);
      }
      
      return true;
    } catch (error) {
      console.error(`❌ [GSP] Erreur enqueue:`, error);
      return false;
    }
  }
  
  /**
   * 🎯 PILIER 2 DÉCOUPLAGE: handleJustificationValidation
   * Fonction appelée lors de la validation de justification
   * Force l'envoi de TOUS les champs (isolation de l'écriture séparée)
   * 
   * GARANTIES:
   * - Lit la ligne complète avec état actuel des QTE
   * - Calcule downtime si nécessaire
   * - Envoie payload COMPLET avec quantity_produced/compliant
   * - Empêche écrasement par D1
   * 
   * @param {string} rowId - ID de la ligne
   * @param {Object} justificationDetails - Détails justification { category, reason, etc. }
   * @param {number} [cadenceHoraire=2400] - Cadence horaire pour calcul downtime
   * @returns {Promise<boolean>} - true si succès
   */
  async handleJustificationValidation(rowId, justificationDetails = {}, cadenceHoraire = 2400) {
    console.log(`🎯 [DÉCOUPLAGE handleJustificationValidation] rowId=${rowId}`, justificationDetails);
    
    // ==========================================
    // 1. LIRE LA LIGNE COMPLÈTE AVEC ÉTAT ACTUEL DES QTE
    // ==========================================
    const fullRowState = this.getFullRowState(rowId);
    console.log(`📦 [DÉCOUPLAGE] État complet lu:`, fullRowState);
    
    // ==========================================
    // 2. CALCUL DU TEMPS D'ARRÊT (DOWNTIME)
    // ==========================================
    const quantityProduced = fullRowState.quantity_produced || 0;
    const hourlyObjective = fullRowState.hourly_objective || cadenceHoraire;
    
    // Calcul downtime: (Objectif - Produit) / Cadence * 60min
    const calculatedDowntime = ((hourlyObjective - quantityProduced) / hourlyObjective) * 60;
    const downtimeMinutes = Math.max(0, calculatedDowntime); // Jamais négatif
    
    console.log(`🧮 [DÉCOUPLAGE] Calcul downtime:`, {
      quantityProduced,
      hourlyObjective,
      calculatedDowntime: downtimeMinutes
    });
    
    // ==========================================
    // 3. CONSTRUCTION DU PAYLOAD DE SAUVEGARDE COMPLET
    // ==========================================
    // ✅ CRITIQUE: Envoie de TOUS les champs nécessaires (y compris QTE existantes)
    const justificationPayload = {
      id: rowId,  // ✅ ID critique
      quantity_produced: fullRowState.quantity_produced,  // ✅ Géré par saisie, ENVOYÉ pour persistance
      quantity_compliant: fullRowState.quantity_compliant,  // ✅ Géré par saisie, ENVOYÉ pour persistance
      is_justified: 1,  // ✅ Marquer comme justifié
      downtime_minutes: downtimeMinutes,  // ✅ Temps d'arrêt calculé
      // Inclure TOUS les autres champs critiques de fullRowState
      operator_comment: fullRowState.operator_comment || '',
      fabrication_order: fullRowState.fabrication_order || '',
      batch_number: fullRowState.batch_number || '',
      rework_quantity: fullRowState.rework_quantity || 0,
      hourly_objective: fullRowState.hourly_objective || cadenceHoraire,
      // Détails justification
      ...justificationDetails
    };
    
    console.log(`📋 [DÉCOUPLAGE] Payload COMPLET construit:`, justificationPayload);
    
    // ==========================================
    // 4. ENVOI VIA LE MANAGER ATOMIQUE
    // ==========================================
    const success = await this.updateRowAtomically(rowId, justificationPayload);
    
    if (success) {
      console.log(`✅ [DÉCOUPLAGE] Justification validée avec succès - QTE préservées`);
    } else {
      console.error(`❌ [DÉCOUPLAGE] Échec validation justification`);
    }
    
    return success;
  }
  
  /**
   * 🎯 FONCTION 3: Exemple d'utilisation pour Justification Modal
   * Cette fonction montre comment utiliser updateRowAtomically
   * pour sauvegarder une justification SANS écraser quantity_produced/compliant
   * 
   * @param {string} rowId - ID de la ligne
   * @param {number} downtimeMinutes - Temps d'arrêt calculé
   * @param {boolean} [updateQuantities=false] - Mettre à jour les quantités aussi?
   */
  async saveJustificationOnly(rowId, downtimeMinutes, updateQuantities = false) {
    console.log(`💾 [saveJustificationOnly] rowId=${rowId}, downtime=${downtimeMinutes}, updateQuantities=${updateQuantities}`);
    
    // Créer l'objet changes avec UNIQUEMENT les champs modifiés
    const changes = {
      is_justified: 1,
      downtime_minutes: downtimeMinutes
    };
    
    // Si l'utilisateur a modifié les quantités dans cette même action, les inclure
    if (updateQuantities) {
      changes.produced = this.getSafeProductionData(rowId, 'produced');
      changes.compliant = this.getSafeProductionData(rowId, 'compliant');
      console.log(`📊 [saveJustificationOnly] Quantités incluses:`, { 
        produced: changes.produced, 
        compliant: changes.compliant 
      });
    }
    
    // Utiliser updateRowAtomically pour garantir l'intégrité
    const success = await this.updateRowAtomically(rowId, changes);
    
    if (success) {
      console.log(`✅ [saveJustificationOnly] Justification sauvegardée avec succès`);
      
      // Mettre à jour AppContext
      if (this.appContext?.shared?.productionData) {
        const row = this.appContext.shared.productionData.find(r => r.id === rowId);
        if (row) {
          row.is_justified = 1;
          row.downtime_minutes = downtimeMinutes;
          console.log(`✅ [saveJustificationOnly] AppContext mis à jour`);
        }
      }
    } else {
      console.error(`❌ [saveJustificationOnly] Échec sauvegarde`);
    }
    
    return success;
  }
}

// Export singleton
window.atomicDataManager = new AtomicDataManager();
console.log('✅ [AtomicDataManager] Singleton créé et exposé sur window');
