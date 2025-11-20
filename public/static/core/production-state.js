/**
 * 🏗️ PRODUCTION STATE CONTAINER v4.0.267
 * Single Source of Truth pour toutes les données de production
 * 
 * ARCHITECTURE:
 * - State immutable (Redux-like)
 * - Flux unidirectionnel strict
 * - Actions pour toute modification
 * - Pas de lecture DOM directe
 * 
 * GARANTIES:
 * - 1 seule source de vérité
 * - Calculs atomiques (downtime + impactTRS + metrics ensemble)
 * - Pas de race conditions
 * - Payloads toujours complets
 * 
 * @version 4.0.267
 * @date 2025-11-20
 */

console.log('%c🏗️ PRODUCTION STATE v4.0.267 CHARGÉ', 'background: #00f; color: #fff; font-size: 18px; padding: 10px;');
console.log('✅ [v4.0.267] Single Source of Truth - Architecture Unifiée');

/**
 * Structure ProductionRow (état complet)
 */
class ProductionRow {
  constructor(data) {
    // Identifiants
    this.id = data.id;
    this.hour = data.hour;
    this.team = data.team || data.team_number;
    this.date = data.production_date || data.date;
    
    // Données production (TOUJOURS définies, jamais undefined)
    this.quantityProduced = data.quantity_produced ?? data.quantityProduced ?? null;
    this.quantityCompliant = data.quantity_compliant ?? data.quantityCompliant ?? null;
    this.operatorComment = data.operator_comment ?? data.operatorComment ?? '';
    this.fabricationOrder = data.fabrication_order ?? data.fabricationOrder ?? '';
    this.batchNumber = data.batch_number ?? data.batchNumber ?? '';
    
    // Downtime (structure complète)
    this.downtime = {
      calculated: data.downtime_minutes ?? data.downtime ?? 0,  // Calculé depuis quantité
      justifications: data.justifications || [],  // Array de Justification
      total: 0,  // Calculé = sum(justifications.duration)
      impactTRS: 1  // Calculé depuis justifications (0=planned, 1=unplanned)
    };
    
    // Métadonnées
    this.createdAt = data.created_at || new Date().toISOString();
    this.updatedAt = data.updated_at || new Date().toISOString();
    
    // État UI (séparé des données)
    this.ui = {
      isDirty: false,  // Modifications non sauvegardées
      lastEdit: null,  // Timestamp dernière édition
      isSaving: false  // Sauvegarde en cours
    };
    
    // Calculer champs dérivés
    this._calculateDerivedFields();
  }
  
  /**
   * Calcule tous les champs dérivés atomiquement
   * @private
   */
  _calculateDerivedFields() {
    // Calcul downtime total depuis justifications
    this.downtime.total = this.downtime.justifications.reduce(
      (sum, j) => sum + (j.duration || 0), 
      0
    );
    
    // Calcul impactTRS depuis justifications
    // Si AU MOINS UNE justification planifiée (impactTRS=0) ET toutes planifiées → impactTRS=0
    // Sinon → impactTRS=1
    if (this.downtime.justifications.length > 0) {
      const allPlanned = this.downtime.justifications.every(j => j.impactTRS === 0);
      this.downtime.impactTRS = allPlanned ? 0 : 1;
    } else {
      this.downtime.impactTRS = 1;  // Pas de justification = non planifié
    }
  }
  
  /**
   * Met à jour les quantités (retourne nouvelle instance, immutable)
   */
  updateQuantities(produced, compliant) {
    const newData = {
      ...this,
      quantityProduced: produced,
      quantityCompliant: compliant,
      updatedAt: new Date().toISOString(),
      ui: {
        ...this.ui,
        isDirty: true,
        lastEdit: Date.now()
      }
    };
    
    return new ProductionRow(newData);
  }
  
  /**
   * Ajoute/met à jour une justification (immutable)
   */
  updateJustifications(justifications) {
    const newData = {
      ...this,
      downtime: {
        ...this.downtime,
        justifications: justifications
      },
      updatedAt: new Date().toISOString(),
      ui: {
        ...this.ui,
        isDirty: true,
        lastEdit: Date.now()
      }
    };
    
    return new ProductionRow(newData);
  }
  
  /**
   * Marque comme sauvegardé (immutable)
   */
  markAsSaved() {
    const newData = {
      ...this,
      ui: {
        ...this.ui,
        isDirty: false,
        isSaving: false
      }
    };
    
    return new ProductionRow(newData);
  }
  
  /**
   * Marque comme en cours de sauvegarde (immutable)
   */
  markAsSaving() {
    const newData = {
      ...this,
      ui: {
        ...this.ui,
        isSaving: true
      }
    };
    
    return new ProductionRow(newData);
  }
  
  /**
   * Exporte vers format API (payload complet)
   */
  toAPIPayload() {
    return {
      id: this.id,
      hour: this.hour,
      team_number: this.team,
      production_date: this.date,
      quantity_produced: this.quantityProduced,
      quantity_compliant: this.quantityCompliant,
      operator_comment: this.operatorComment,
      fabrication_order: this.fabricationOrder,
      batch_number: this.batchNumber,
      downtime_minutes: this.downtime.calculated,
      // Justifications envoyées séparément si nécessaire
      justifications: this.downtime.justifications,
      // Métadonnées
      updated_at: this.updatedAt
    };
  }
}

/**
 * ProductionState - Conteneur d'état unique
 */
class ProductionState {
  constructor() {
    // État: Map<rowId, ProductionRow>
    this._rows = new Map();
    
    // Métadonnées globales
    this._metadata = {
      currentDate: null,
      theoreticalHourlyTarget: 2400,
      lastSyncTimestamp: null,
      isLoading: false
    };
    
    // Listeners (pour notifications changements)
    this._listeners = new Set();
    
    console.log('✅ [ProductionState] State container initialisé');
  }
  
  // ================================================================
  // GETTERS (Read-only access)
  // ================================================================
  
  /**
   * Obtient une ligne par ID (lecture seule)
   */
  getRow(rowId) {
    return this._rows.get(rowId);
  }
  
  /**
   * Obtient toutes les lignes (lecture seule)
   */
  getAllRows() {
    return Array.from(this._rows.values());
  }
  
  /**
   * Obtient lignes filtrées par équipe
   */
  getRowsByTeam(team) {
    return this.getAllRows().filter(row => row.team === team);
  }
  
  /**
   * Obtient lignes avec modifications non sauvegardées
   */
  getDirtyRows() {
    return this.getAllRows().filter(row => row.ui.isDirty);
  }
  
  /**
   * Obtient métadonnées globales
   */
  getMetadata() {
    return { ...this._metadata };  // Clone pour immutabilité
  }
  
  // ================================================================
  // ACTIONS (Seule façon de modifier l'état)
  // ================================================================
  
  /**
   * ACTION: Initialise l'état depuis API/D1
   */
  initializeFromAPI(apiData, metadata = {}) {
    console.log(`🔄 [ProductionState] Initialisation depuis API: ${apiData.length} lignes`);
    
    this._rows.clear();
    
    apiData.forEach(data => {
      const row = new ProductionRow(data);
      this._rows.set(row.id, row);
    });
    
    this._metadata = {
      ...this._metadata,
      ...metadata,
      lastSyncTimestamp: Date.now()
    };
    
    this._notifyListeners('INIT', { rowCount: apiData.length });
    
    console.log(`✅ [ProductionState] État initialisé: ${this._rows.size} lignes`);
  }
  
  /**
   * ACTION: Met à jour quantités d'une ligne
   */
  updateQuantities(rowId, produced, compliant) {
    const row = this._rows.get(rowId);
    if (!row) {
      console.error(`❌ [ProductionState] Ligne introuvable: ${rowId}`);
      return false;
    }
    
    // Créer nouvelle instance (immutable)
    const updatedRow = row.updateQuantities(produced, compliant);
    
    // Mettre à jour dans la Map
    this._rows.set(rowId, updatedRow);
    
    // Notifier listeners
    this._notifyListeners('UPDATE_QUANTITIES', { rowId, row: updatedRow });
    
    console.log(`✅ [ProductionState] Quantités mises à jour: ${rowId}`);
    return true;
  }
  
  /**
   * ACTION: Met à jour justifications d'une ligne
   */
  updateJustifications(rowId, justifications) {
    const row = this._rows.get(rowId);
    if (!row) {
      console.error(`❌ [ProductionState] Ligne introuvable: ${rowId}`);
      return false;
    }
    
    // Créer nouvelle instance avec justifications (immutable)
    const updatedRow = row.updateJustifications(justifications);
    
    // Mettre à jour dans la Map
    this._rows.set(rowId, updatedRow);
    
    // Notifier listeners
    this._notifyListeners('UPDATE_JUSTIFICATIONS', { rowId, row: updatedRow });
    
    console.log(`✅ [ProductionState] Justifications mises à jour: ${rowId}`);
    return true;
  }
  
  /**
   * ACTION: Marque une ligne comme sauvegardée
   */
  markRowAsSaved(rowId) {
    const row = this._rows.get(rowId);
    if (!row) return false;
    
    const savedRow = row.markAsSaved();
    this._rows.set(rowId, savedRow);
    
    this._notifyListeners('MARK_SAVED', { rowId });
    
    return true;
  }
  
  /**
   * ACTION: Marque une ligne comme en cours de sauvegarde
   */
  markRowAsSaving(rowId) {
    const row = this._rows.get(rowId);
    if (!row) return false;
    
    const savingRow = row.markAsSaving();
    this._rows.set(rowId, savingRow);
    
    this._notifyListeners('MARK_SAVING', { rowId });
    
    return true;
  }
  
  /**
   * ACTION: Met à jour métadonnées globales
   */
  updateMetadata(updates) {
    this._metadata = {
      ...this._metadata,
      ...updates
    };
    
    this._notifyListeners('UPDATE_METADATA', updates);
  }
  
  // ================================================================
  // LISTENERS (Notifications changements)
  // ================================================================
  
  /**
   * Ajoute un listener pour les changements d'état
   */
  subscribe(listener) {
    this._listeners.add(listener);
    
    // Retourner fonction unsubscribe
    return () => {
      this._listeners.delete(listener);
    };
  }
  
  /**
   * Notifie tous les listeners
   * @private
   */
  _notifyListeners(action, payload) {
    this._listeners.forEach(listener => {
      try {
        listener({ action, payload, state: this });
      } catch (error) {
        console.error('[ProductionState] Erreur dans listener:', error);
      }
    });
  }
  
  // ================================================================
  // UTILITAIRES
  // ================================================================
  
  /**
   * Export complet de l'état (debugging)
   */
  exportState() {
    return {
      rows: Array.from(this._rows.entries()).map(([id, row]) => ({
        id,
        ...row
      })),
      metadata: this._metadata
    };
  }
  
  /**
   * Obtient statistiques de l'état
   */
  getStats() {
    const rows = this.getAllRows();
    const dirtyRows = this.getDirtyRows();
    
    return {
      totalRows: rows.length,
      dirtyRows: dirtyRows.length,
      totalProduced: rows.reduce((sum, r) => sum + (r.quantityProduced || 0), 0),
      totalCompliant: rows.reduce((sum, r) => sum + (r.quantityCompliant || 0), 0),
      totalDowntime: rows.reduce((sum, r) => sum + r.downtime.calculated, 0),
      totalJustifications: rows.reduce((sum, r) => sum + r.downtime.justifications.length, 0)
    };
  }
}

// ================================================================
// INSTANCE GLOBALE (Singleton)
// ================================================================

if (!window.ProductionState) {
  window.ProductionState = new ProductionState();
  console.log('✅ [v4.0.267] ProductionState exposé sur window');
} else {
  console.warn('⚠️ [ProductionState] Instance déjà existante');
}

// Export pour modules ES6
export { ProductionState, ProductionRow };
