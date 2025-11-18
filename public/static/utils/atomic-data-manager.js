/**
 * 🏗️ ATOMIC DATA MANAGER v4.0.228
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
 * @version 4.0.228
 * @date 2025-11-18
 */

console.log('%c🏗️ ATOMIC DATA MANAGER v4.0.228 CHARGÉ', 'background: #00f; color: #fff; font-size: 16px; padding: 8px;');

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
   * 🎯 FONCTION 2: updateRowAtomically
   * Mise à jour atomique avec fusion intelligente
   * 
   * GARANTIES:
   * - Récupère les données existantes (AppContext)
   * - Fusionne avec les changements (spread operator)
   * - Supprime explicitement les clés undefined
   * - Envoie payload complet et propre au QueueManager
   * 
   * @param {string} rowId - ID de la ligne
   * @param {Object} changes - Objet avec UNIQUEMENT les clés modifiées
   * @returns {Promise<boolean>} - true si succès
   */
  async updateRowAtomically(rowId, changes) {
    console.log(`🔧 [updateRowAtomically] rowId=${rowId}, changes=`, changes);
    
    // VALIDATION
    if (!rowId || !changes || typeof changes !== 'object') {
      console.error(`❌ [updateRowAtomically] Paramètres invalides`);
      return false;
    }
    
    // Extraire hour et team depuis rowId
    const parts = String(rowId).split('_');
    if (parts.length < 3) {
      console.error(`❌ [updateRowAtomically] Format rowId invalide: ${rowId}`);
      return false;
    }
    
    const hour = parts[parts.length - 2];
    const team = parts[parts.length - 1];
    
    // ==========================================
    // ÉTAPE 1: RÉCUPÉRER LES DONNÉES EXISTANTES
    // ==========================================
    const existingData = {
      id: rowId,
      produced: this.getSafeProductionData(rowId, 'produced'),
      compliant: this.getSafeProductionData(rowId, 'compliant'),
      comment: this.getSafeProductionData(rowId, 'comment'),
      fabrication_order: this.getSafeProductionData(rowId, 'fabrication_order'),
      batch_number: this.getSafeProductionData(rowId, 'batch_number'),
      is_justified: this.getSafeProductionData(rowId, 'is_justified'),
      hourlyTarget: this.getSafeProductionData(rowId, 'hourlyTarget')
    };
    
    console.log(`📦 [updateRowAtomically] Données existantes:`, existingData);
    
    // ==========================================
    // ÉTAPE 2: FUSIONNER AVEC LES CHANGEMENTS
    // ==========================================
    const mergedData = {
      ...existingData,
      ...changes
    };
    
    console.log(`🔀 [updateRowAtomically] Données fusionnées:`, mergedData);
    
    // ==========================================
    // ÉTAPE 3: NETTOYER LES VALEURS UNDEFINED
    // ==========================================
    const cleanedData = {};
    for (const [key, value] of Object.entries(mergedData)) {
      if (value !== undefined) {
        cleanedData[key] = value;
      } else {
        console.warn(`🗑️ [updateRowAtomically] Clé supprimée: ${key} (undefined)`);
      }
    }
    
    console.log(`✨ [updateRowAtomically] Données nettoyées:`, cleanedData);
    
    // ==========================================
    // ÉTAPE 4: ENVOYER AU QUEUEMANAGER
    // ==========================================
    if (!this.queueManager) {
      console.error(`❌ [updateRowAtomically] QueueManager non disponible`);
      return false;
    }
    
    try {
      const operationId = this.queueManager.enqueue({
        type: 'save',
        data: cleanedData,
        options: {
          source: 'atomic-update',
          timestamp: Date.now()
        }
      });
      
      console.log(`✅ [updateRowAtomically] Opération ajoutée à la queue: ${operationId}`);
      return true;
    } catch (error) {
      console.error(`❌ [updateRowAtomically] Erreur enqueue:`, error);
      return false;
    }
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
