/**
 * 🕐 TIME TRAVEL - Historique et Restauration Granulaire des Cellules
 * @version 9.6.50
 * 
 * 🔥 v9.6.50 CHANGELOG - AFFICHAGE OUTIL SOURCE:
 * - NOUVEAU: Affichage de l'OUTIL RESPONSABLE du changement (ProductionSync, autoSaveRow, etc.)
 * - NOUVEAU: Section "🔧 Outil Responsable" dans l'historique
 * - NOUVEAU: Parsing intelligent du change_reason pour extraire source_tool et trigger
 * - NOUVEAU: Icône distincte et badge coloré pour l'outil
 * - AMÉLIORATION: analyzeCauseRacine() utilise source_tool pour meilleure précision
 * 
 * 🔥 v9.6.49 CHANGELOG - CAUSE RACINE DANS HISTORIQUE:
 * - NOUVEAU: Analyse intelligente de la CAUSE RACINE de chaque changement
 * - NOUVEAU: Icônes et couleurs distinctes selon le type de changement
 * - NOUVEAU: Détection automatique des PERTES DE DONNÉES (surlignées en rouge)
 * - NOUVEAU: Affichage de la session source pour traçabilité
 * - AMÉLIORATION: Messages explicatifs pour chaque modification
 * 
 * 🔥 v9.6.47 CHANGELOG - PROTECTION SERVEUR + CLIENT ÉTENDUE:
 * - Protection SERVEUR dans /api/production/batch (vérifie audit_trail)
 * - Bloque les UPDATE 0/null si ROLLBACK < 5 minutes dans audit_trail
 * - Protection client étendue à 60 secondes
 * 
 * 🔥 v9.6.46 CHANGELOG - VIDAGE BUFFER + RELOAD FORCÉ:
 * - FIX CRITIQUE: Le buffer ProductionSync contenait les anciennes valeurs (0)
 *   même après pause, et les envoyait au resume → écrasait le rollback
 * - NOUVEAU: VIDAGE COMPLET du buffer syncBuffer AVANT pause
 * - NOUVEAU: Annulation du batchTimer
 * - NOUVEAU: Vidage de dirtyRows
 * - NOUVEAU: Vidage de ProductionStateManager
 * - NOUVEAU: Protection étendue à 60 secondes
 * - NOUVEAU: Reload COMPLET depuis D1 après les 60 secondes
 * - SÉQUENCE: Vider buffer → Pause → Update DOM → 60s → Resume → Reload D1
 * 
 * 🔥 v9.6.45 CHANGELOG:
 * - FIX: updateTableCellSilent() utilise data-field au lieu d'indices
 * - NOUVEAU: rollbackTimestamp sur l'input pour bloquer autoSaveRow
 * 
 * 🔥 v9.6.44 CHANGELOG:
 * - NOUVEAU FLAG: window.ROLLBACK_IN_PROGRESS bloque rechargements D1
 * 
 * 🔥 v9.6.42 CHANGELOG:
 * - FIX: Deux boutons de restauration: "Restaurer AVANT" et "Restaurer APRÈS"
 * 
 * Permet aux superviseurs de:
 * - Voir l'historique complet d'une cellule
 * - Restaurer une version antérieure (ROLLBACK)
 * - Tracer toutes les modifications dans l'audit log
 */

class TimeTravelManager {
  constructor() {
    this.modal = null;
    this.currentCell = null;
    this.history = [];
    this.isLoading = false;
    
    this.init();
  }
  
  init() {
    this.createModal();
    this.attachGlobalStyles();
    console.log('🕐 [TIME TRAVEL] Manager initialisé v9.6.26');
  }
  
  /**
   * Créer la modale d'historique
   */
  createModal() {
    // Supprimer si existe déjà
    const existing = document.getElementById('timeTravelModal');
    if (existing) existing.remove();
    
    const modal = document.createElement('div');
    modal.id = 'timeTravelModal';
    modal.className = 'time-travel-modal hidden';
    modal.innerHTML = `
      <div class="time-travel-backdrop" onclick="window.TimeTravelManager?.close()"></div>
      <div class="time-travel-content">
        <!-- Header -->
        <div class="time-travel-header">
          <div class="time-travel-title">
            <i class="fas fa-history"></i>
            <span>Historique de la cellule</span>
          </div>
          <button class="time-travel-close" onclick="window.TimeTravelManager?.close()">
            <i class="fas fa-times"></i>
          </button>
        </div>
        
        <!-- Cell Info -->
        <div class="time-travel-cell-info" id="timeTravelCellInfo">
          <div class="cell-info-item">
            <i class="fas fa-calendar"></i>
            <span id="ttDate">-</span>
          </div>
          <div class="cell-info-item">
            <i class="fas fa-clock"></i>
            <span id="ttHour">-</span>
          </div>
          <div class="cell-info-item">
            <i class="fas fa-users"></i>
            <span id="ttTeam">-</span>
          </div>
          <div class="cell-info-item field">
            <i class="fas fa-edit"></i>
            <span id="ttField">-</span>
          </div>
        </div>
        
        <!-- Current Value -->
        <div class="time-travel-current">
          <div class="current-label">Valeur actuelle</div>
          <div class="current-value" id="ttCurrentValue">-</div>
        </div>
        
        <!-- Loading -->
        <div class="time-travel-loading hidden" id="timeTravelLoading">
          <i class="fas fa-spinner fa-spin"></i>
          <span>Chargement de l'historique...</span>
        </div>
        
        <!-- History List -->
        <div class="time-travel-history" id="timeTravelHistory">
          <div class="history-empty">
            <i class="fas fa-check-circle"></i>
            <span>Aucune modification enregistrée</span>
          </div>
        </div>
        
        <!-- Footer -->
        <div class="time-travel-footer">
          <div class="footer-info">
            <i class="fas fa-info-circle"></i>
            <span>Cliquez sur "Restaurer" pour revenir à une version antérieure</span>
          </div>
          <button class="btn-close" onclick="window.TimeTravelManager?.close()">
            Fermer
          </button>
        </div>
      </div>
    `;
    
    document.body.appendChild(modal);
    this.modal = modal;
  }
  
  /**
   * Ajouter les styles CSS
   */
  attachGlobalStyles() {
    if (document.getElementById('timeTravelStyles')) return;
    
    const style = document.createElement('style');
    style.id = 'timeTravelStyles';
    style.textContent = `
      /* Modal Container */
      .time-travel-modal {
        position: fixed;
        inset: 0;
        z-index: 10000;
        display: flex;
        align-items: center;
        justify-content: center;
        padding: 20px;
      }
      
      .time-travel-modal.hidden {
        display: none;
      }
      
      .time-travel-backdrop {
        position: absolute;
        inset: 0;
        background: rgba(0, 0, 0, 0.6);
        backdrop-filter: blur(4px);
      }
      
      .time-travel-content {
        position: relative;
        background: white;
        border-radius: 16px;
        box-shadow: 0 25px 50px rgba(0, 0, 0, 0.3);
        width: 100%;
        max-width: 600px;
        max-height: 80vh;
        display: flex;
        flex-direction: column;
        overflow: hidden;
        animation: modalSlideIn 0.3s ease-out;
      }
      
      @keyframes modalSlideIn {
        from {
          opacity: 0;
          transform: translateY(-20px) scale(0.95);
        }
        to {
          opacity: 1;
          transform: translateY(0) scale(1);
        }
      }
      
      /* Header */
      .time-travel-header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        padding: 16px 20px;
        background: linear-gradient(135deg, #6366f1 0%, #8b5cf6 100%);
        color: white;
      }
      
      .time-travel-title {
        display: flex;
        align-items: center;
        gap: 10px;
        font-size: 18px;
        font-weight: 600;
      }
      
      .time-travel-title i {
        font-size: 20px;
      }
      
      .time-travel-close {
        background: rgba(255,255,255,0.2);
        border: none;
        color: white;
        width: 36px;
        height: 36px;
        border-radius: 8px;
        cursor: pointer;
        display: flex;
        align-items: center;
        justify-content: center;
        transition: background 0.2s;
      }
      
      .time-travel-close:hover {
        background: rgba(255,255,255,0.3);
      }
      
      /* Cell Info */
      .time-travel-cell-info {
        display: flex;
        flex-wrap: wrap;
        gap: 12px;
        padding: 16px 20px;
        background: #f8fafc;
        border-bottom: 1px solid #e2e8f0;
      }
      
      .cell-info-item {
        display: flex;
        align-items: center;
        gap: 6px;
        padding: 6px 12px;
        background: white;
        border-radius: 8px;
        font-size: 13px;
        color: #475569;
        border: 1px solid #e2e8f0;
      }
      
      .cell-info-item i {
        color: #6366f1;
        font-size: 12px;
      }
      
      .cell-info-item.field {
        background: #6366f1;
        color: white;
        border-color: #6366f1;
      }
      
      .cell-info-item.field i {
        color: white;
      }
      
      /* Current Value */
      .time-travel-current {
        padding: 16px 20px;
        background: linear-gradient(135deg, #ecfdf5 0%, #d1fae5 100%);
        border-bottom: 1px solid #a7f3d0;
      }
      
      .current-label {
        font-size: 11px;
        font-weight: 600;
        text-transform: uppercase;
        color: #059669;
        margin-bottom: 4px;
      }
      
      .current-value {
        font-size: 24px;
        font-weight: 700;
        color: #047857;
        font-family: 'Monaco', 'Consolas', monospace;
      }
      
      /* Loading */
      .time-travel-loading {
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 10px;
        padding: 40px;
        color: #6366f1;
      }
      
      .time-travel-loading.hidden {
        display: none;
      }
      
      /* History List */
      .time-travel-history {
        flex: 1;
        overflow-y: auto;
        padding: 16px 20px;
        min-height: 200px;
        max-height: 400px;
      }
      
      .history-empty {
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        gap: 10px;
        padding: 40px;
        color: #94a3b8;
      }
      
      .history-empty i {
        font-size: 40px;
        color: #22c55e;
      }
      
      /* History Item */
      .history-item {
        background: #f8fafc;
        border: 1px solid #e2e8f0;
        border-radius: 12px;
        padding: 16px;
        margin-bottom: 12px;
        transition: all 0.2s;
      }
      
      .history-item:hover {
        border-color: #6366f1;
        box-shadow: 0 4px 12px rgba(99, 102, 241, 0.15);
      }
      
      .history-item.rollback {
        background: linear-gradient(135deg, #fef3c7 0%, #fde68a 100%);
        border-color: #f59e0b;
      }
      
      /* 🔥 v9.6.49: Style pour perte de données */
      .history-item.data-loss {
        background: linear-gradient(135deg, #fee2e2 0%, #fecaca 100%);
        border-color: #ef4444;
        border-width: 2px;
      }
      
      .value-lost {
        background: #fef3c7 !important;
        border: 2px dashed #f59e0b !important;
      }
      
      .value-suspect {
        background: #fee2e2 !important;
        border: 2px solid #ef4444 !important;
      }
      
      .history-item-header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        margin-bottom: 12px;
      }
      
      .history-action-badge {
        display: inline-flex;
        align-items: center;
        gap: 4px;
        padding: 4px 10px;
        border-radius: 20px;
        font-size: 11px;
        font-weight: 600;
        text-transform: uppercase;
      }
      
      .history-action-badge.update {
        background: #dbeafe;
        color: #1d4ed8;
      }
      
      .history-action-badge.create {
        background: #dcfce7;
        color: #16a34a;
      }
      
      .history-action-badge.rollback {
        background: #fef3c7;
        color: #d97706;
      }
      
      .history-action-badge.justification {
        background: #f3e8ff;
        color: #7c3aed;
      }
      
      .history-timestamp {
        font-size: 12px;
        color: #64748b;
      }
      
      .history-values {
        display: flex;
        align-items: center;
        gap: 12px;
        margin-bottom: 12px;
      }
      
      .history-value-box {
        flex: 1;
        padding: 10px;
        border-radius: 8px;
        text-align: center;
      }
      
      .history-value-box.old {
        background: #fee2e2;
        border: 1px solid #fca5a5;
      }
      
      .history-value-box.new {
        background: #dcfce7;
        border: 1px solid #86efac;
      }
      
      .history-value-label {
        font-size: 10px;
        font-weight: 600;
        text-transform: uppercase;
        color: #64748b;
        margin-bottom: 4px;
      }
      
      .history-value-data {
        font-size: 18px;
        font-weight: 700;
        font-family: 'Monaco', 'Consolas', monospace;
      }
      
      .history-value-box.old .history-value-data {
        color: #dc2626;
      }
      
      .history-value-box.new .history-value-data {
        color: #16a34a;
      }
      
      .history-arrow {
        color: #94a3b8;
        font-size: 20px;
      }
      
      .history-meta {
        display: flex;
        flex-wrap: wrap;
        gap: 12px;
        font-size: 11px;
        color: #64748b;
        margin-bottom: 12px;
      }
      
      .history-meta-item {
        display: flex;
        align-items: center;
        gap: 4px;
      }
      
      .history-meta-item i {
        color: #94a3b8;
      }
      
      .history-actions {
        display: flex;
        justify-content: flex-end;
        gap: 8px;
        flex-wrap: wrap;
      }
      
      .btn-restore {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        padding: 8px 12px;
        background: linear-gradient(135deg, #f59e0b 0%, #d97706 100%);
        color: white;
        border: none;
        border-radius: 8px;
        font-size: 12px;
        font-weight: 600;
        cursor: pointer;
        transition: all 0.2s;
      }
      
      /* 🔥 v9.6.42: Bouton "Restaurer APRÈS" en bleu */
      .btn-restore-after {
        background: linear-gradient(135deg, #3b82f6 0%, #2563eb 100%);
      }
      
      .btn-restore-after:hover {
        box-shadow: 0 4px 12px rgba(59, 130, 246, 0.4) !important;
      }
      
      .btn-restore:hover {
        transform: translateY(-2px);
        box-shadow: 0 4px 12px rgba(245, 158, 11, 0.4);
      }
      
      .btn-restore:disabled {
        opacity: 0.5;
        cursor: not-allowed;
        transform: none;
      }
      
      /* Footer */
      .time-travel-footer {
        display: flex;
        align-items: center;
        justify-content: space-between;
        padding: 16px 20px;
        background: #f8fafc;
        border-top: 1px solid #e2e8f0;
      }
      
      .footer-info {
        display: flex;
        align-items: center;
        gap: 8px;
        font-size: 12px;
        color: #64748b;
      }
      
      .footer-info i {
        color: #6366f1;
      }
      
      .btn-close {
        padding: 10px 20px;
        background: #e2e8f0;
        color: #475569;
        border: none;
        border-radius: 8px;
        font-size: 14px;
        font-weight: 500;
        cursor: pointer;
        transition: background 0.2s;
      }
      
      .btn-close:hover {
        background: #cbd5e1;
      }
      
      /* Cell History Button in Table */
      .cell-history-btn {
        position: absolute;
        top: 2px;
        right: 2px;
        width: 18px;
        height: 18px;
        background: #6366f1;
        color: white;
        border: none;
        border-radius: 4px;
        font-size: 9px;
        cursor: pointer;
        opacity: 0;
        transition: opacity 0.2s;
        display: flex;
        align-items: center;
        justify-content: center;
        z-index: 10;
      }
      
      td:hover .cell-history-btn,
      .cell-history-btn:focus {
        opacity: 1;
      }
      
      .cell-history-btn:hover {
        background: #4f46e5;
        transform: scale(1.1);
      }
      
      /* Toast Notification */
      .time-travel-toast {
        position: fixed;
        bottom: 20px;
        right: 20px;
        padding: 16px 24px;
        background: #10b981;
        color: white;
        border-radius: 12px;
        box-shadow: 0 10px 25px rgba(0, 0, 0, 0.2);
        display: flex;
        align-items: center;
        gap: 10px;
        font-weight: 500;
        z-index: 10001;
        animation: toastSlideIn 0.3s ease-out;
      }
      
      .time-travel-toast.error {
        background: #ef4444;
      }
      
      @keyframes toastSlideIn {
        from {
          opacity: 0;
          transform: translateY(20px);
        }
        to {
          opacity: 1;
          transform: translateY(0);
        }
      }
    `;
    
    document.head.appendChild(style);
  }
  
  /**
   * Ouvrir la modale pour une cellule
   */
  async open(date, hour, team, field, currentValue = null) {
    this.currentCell = { date, hour, team, field };
    
    // Afficher la modale
    this.modal.classList.remove('hidden');
    
    // Mettre à jour les infos de la cellule
    document.getElementById('ttDate').textContent = date;
    document.getElementById('ttHour').textContent = hour;
    document.getElementById('ttTeam').textContent = `Équipe ${team}`;
    document.getElementById('ttField').textContent = this.getFieldLabel(field);
    document.getElementById('ttCurrentValue').textContent = currentValue ?? '-';
    
    // Charger l'historique
    await this.loadHistory(date, hour, team, field);
  }
  
  /**
   * Fermer la modale
   */
  close() {
    this.modal.classList.add('hidden');
    this.currentCell = null;
    this.history = [];
  }
  
  /**
   * Charger l'historique d'une cellule
   */
  async loadHistory(date, hour, team, field) {
    const loadingEl = document.getElementById('timeTravelLoading');
    const historyEl = document.getElementById('timeTravelHistory');
    
    loadingEl.classList.remove('hidden');
    historyEl.innerHTML = '';
    
    try {
      const encodedHour = encodeURIComponent(hour);
      const response = await fetch(`/api/history/audit/cell/${date}/${encodedHour}/${team}/${field}`);
      const data = await response.json();
      
      loadingEl.classList.add('hidden');
      
      if (!data.success) {
        historyEl.innerHTML = `
          <div class="history-empty">
            <i class="fas fa-exclamation-triangle" style="color: #ef4444;"></i>
            <span>Erreur: ${data.error}</span>
          </div>
        `;
        return;
      }
      
      // Mettre à jour la valeur actuelle
      // 🔧 v9.6.64: Formater la valeur pour enlever .0 inutile (ex: 1000.0 → 1000)
      if (data.cell?.current_value !== undefined) {
        let displayValue = data.cell.current_value;
        if (displayValue !== null && displayValue !== undefined) {
          // Si c'est un nombre avec .0, enlever la partie décimale inutile
          const num = parseFloat(displayValue);
          if (!isNaN(num) && Number.isInteger(num)) {
            displayValue = num.toString();
          }
        }
        document.getElementById('ttCurrentValue').textContent = displayValue ?? '-';
      }
      
      this.history = data.history || [];
      
      if (this.history.length === 0) {
        historyEl.innerHTML = `
          <div class="history-empty">
            <i class="fas fa-check-circle"></i>
            <span>Aucune modification enregistrée pour cette cellule</span>
          </div>
        `;
        return;
      }
      
      // Afficher l'historique
      historyEl.innerHTML = this.history.map((entry, index) => this.renderHistoryItem(entry, index)).join('');
      
    } catch (error) {
      console.error('❌ [TIME TRAVEL] Erreur chargement:', error);
      loadingEl.classList.add('hidden');
      historyEl.innerHTML = `
        <div class="history-empty">
          <i class="fas fa-exclamation-triangle" style="color: #ef4444;"></i>
          <span>Erreur de chargement</span>
        </div>
      `;
    }
  }
  
  /**
   * 🔥 v9.6.49: Analyser la CAUSE RACINE d'un changement
   */
  analyzeCauseRacine(entry) {
    const causes = [];
    
    // 1. Analyser le type d'action
    if (entry.action === 'ROLLBACK') {
      return {
        icon: 'undo-alt',
        label: 'RESTAURATION MANUELLE',
        description: entry.reason || 'Restauration par superviseur via Time Travel',
        color: '#7c3aed',  // Violet
        isManual: true
      };
    }
    
    // 2. Analyser la session pour détecter la source
    const session = entry.session || '';
    const isAutoSave = session.includes('session_');
    
    // 3. Analyser old_value vs new_value
    const oldVal = entry.old_value;
    const newVal = entry.new_value;
    const oldIsEmpty = oldVal === null || oldVal === '' || oldVal === 'null';
    const newIsEmpty = newVal === null || newVal === '' || newVal === 'null' || newVal === 0 || newVal === '0' || newVal === '00';
    
    // 4. Déterminer la cause probable
    if (oldIsEmpty && !newIsEmpty) {
      // Nouvelle valeur saisie
      return {
        icon: 'keyboard',
        label: 'SAISIE OPÉRATEUR',
        description: `Saisie de la valeur ${newVal}`,
        color: '#10b981',  // Vert
        isManual: true
      };
    }
    
    if (!oldIsEmpty && newIsEmpty) {
      // Valeur effacée ou perdue
      if (isAutoSave) {
        return {
          icon: 'exclamation-triangle',
          label: '⚠️ PERTE DE DONNÉES',
          description: `Valeur ${oldVal} écrasée par ${newVal} - Vérifier rechargement page ou conflit de synchronisation`,
          color: '#ef4444',  // Rouge
          isManual: false,
          isLoss: true
        };
      } else {
        return {
          icon: 'eraser',
          label: 'EFFACEMENT MANUEL',
          description: `Valeur ${oldVal} effacée par l'opérateur`,
          color: '#f59e0b',  // Orange
          isManual: true
        };
      }
    }
    
    if (!oldIsEmpty && !newIsEmpty && String(oldVal) !== String(newVal)) {
      // Modification de valeur
      return {
        icon: 'edit',
        label: 'MODIFICATION',
        description: `Valeur modifiée: ${oldVal} → ${newVal}`,
        color: '#3b82f6',  // Bleu
        isManual: true
      };
    }
    
    // Cas par défaut
    return {
      icon: 'sync',
      label: 'SYNCHRONISATION',
      description: entry.reason || 'Synchronisation automatique',
      color: '#6b7280',  // Gris
      isManual: false
    };
  }
  
  /**
   * 🔥 v9.6.50: Parser le change_reason pour extraire l'outil source
   * Format attendu: "[OUTIL] action (trigger:xxx)"
   * Exemples:
   * - "[ProductionSync.enqueueChange] Saisie: 462 (trigger:user_input)"
   * - "[ProductionSync.buildRowData] Modif: 100→462 (trigger:user_input)"
   * - "Restauration manuelle depuis Time Travel"
   */
  parseSourceTool(reason) {
    if (!reason) {
      return { tool: null, action: null, trigger: null };
    }
    
    // Pattern: [OUTIL] action (trigger:xxx)
    const toolMatch = reason.match(/\[([^\]]+)\]/);
    const triggerMatch = reason.match(/\(trigger:([^)]+)\)/);
    
    // Extraire l'action (entre ] et ()
    let action = reason;
    if (toolMatch) {
      action = reason.substring(toolMatch[0].length).trim();
    }
    if (triggerMatch) {
      action = action.replace(triggerMatch[0], '').trim();
    }
    
    // Mapping des noms d'outils pour affichage lisible
    const toolNames = {
      'ProductionSync.enqueueChange': 'ProductionSync (enqueueChange)',
      'ProductionSync.buildRowData': 'ProductionSync (buildRowData)',
      'ProductionSync.flushBatch': 'ProductionSync (flushBatch)',
      'autoSaveRow': 'Auto-sauvegarde ligne',
      'loadProductionData': 'Chargement données',
      'loadDataFromD1': 'Reload depuis D1',
      'user_input': 'Saisie utilisateur',
      'unknown': 'Source inconnue'
    };
    
    const tool = toolMatch ? (toolNames[toolMatch[1]] || toolMatch[1]) : null;
    const trigger = triggerMatch ? triggerMatch[1] : null;
    
    // Fallback: Si pas de pattern, essayer d'identifier la source
    if (!tool && reason) {
      if (reason.includes('Time Travel') || reason.includes('Restauration')) {
        return { tool: 'Time Travel (Superviseur)', action: reason, trigger: 'manual_restore' };
      }
      if (reason.includes('ROLLBACK')) {
        return { tool: 'Time Travel (ROLLBACK)', action: reason, trigger: 'rollback' };
      }
      if (reason.includes('Sync') || reason.includes('sync')) {
        return { tool: 'ProductionSync', action: reason, trigger: 'auto_sync' };
      }
    }
    
    return { tool, action: action || null, trigger };
  }
  
  /**
   * Rendre un élément d'historique
   * 🔥 v9.6.50: Affiche l'OUTIL RESPONSABLE + CAUSE RACINE
   */
  renderHistoryItem(entry, index) {
    const actionClass = entry.action?.toLowerCase() || 'update';
    const actionLabel = this.getActionLabel(entry.action);
    const timestamp = new Date(entry.timestamp).toLocaleString('fr-FR');
    
    // 🔧 v9.6.64: Formater les valeurs pour enlever .0 inutile
    const formatValue = (val) => {
      if (val === null || val === undefined) return '-';
      const num = parseFloat(val);
      if (!isNaN(num) && Number.isInteger(num)) {
        return num.toString();
      }
      return val;
    };
    
    const oldVal = formatValue(entry.old_value);
    const newVal = formatValue(entry.new_value);
    
    // 🔥 v9.6.49: Analyser la cause racine
    const cause = this.analyzeCauseRacine(entry);
    
    // Ne pas permettre la restauration si c'est la dernière valeur
    const isCurrentValue = index === 0;
    const canRestore = !isCurrentValue && oldVal !== '-';
    
    // 🔥 v9.6.49: Extraire ID de session court pour affichage
    const sessionShort = entry.session ? entry.session.split('_').pop()?.substring(0, 8) : null;
    
    // 🔥 v9.6.50: Extraire OUTIL SOURCE depuis change_reason
    const toolInfo = this.parseSourceTool(entry.reason);
    
    return `
      <div class="history-item ${actionClass} ${cause.isLoss ? 'data-loss' : ''}">
        <div class="history-item-header">
          <span class="history-action-badge ${actionClass}">
            <i class="fas fa-${this.getActionIcon(entry.action)}"></i>
            ${actionLabel}
          </span>
          <span class="history-timestamp">${timestamp}</span>
        </div>
        
        <!-- 🔥 v9.6.50: OUTIL RESPONSABLE -->
        ${toolInfo.tool ? `
        <div class="history-tool" style="background: #1e293b; border-left: 3px solid #f59e0b; padding: 8px 12px; margin: 8px 0; border-radius: 4px;">
          <div style="display: flex; align-items: center; gap: 8px; font-weight: 600; color: #f59e0b;">
            <i class="fas fa-cog"></i>
            <span>🔧 OUTIL RESPONSABLE</span>
          </div>
          <div style="display: flex; flex-wrap: wrap; gap: 12px; margin-top: 6px;">
            <div style="background: #334155; padding: 4px 10px; border-radius: 4px; font-size: 13px; color: #e2e8f0;">
              <i class="fas fa-code" style="color: #60a5fa; margin-right: 4px;"></i>
              <strong>${toolInfo.tool}</strong>
            </div>
            ${toolInfo.trigger ? `
            <div style="background: #334155; padding: 4px 10px; border-radius: 4px; font-size: 13px; color: #e2e8f0;">
              <i class="fas fa-bolt" style="color: #fbbf24; margin-right: 4px;"></i>
              Trigger: <strong>${toolInfo.trigger}</strong>
            </div>
            ` : ''}
            ${toolInfo.action ? `
            <div style="background: #334155; padding: 4px 10px; border-radius: 4px; font-size: 13px; color: #e2e8f0;">
              <i class="fas fa-play" style="color: #34d399; margin-right: 4px;"></i>
              ${toolInfo.action}
            </div>
            ` : ''}
          </div>
        </div>
        ` : ''}
        
        <!-- 🔥 v9.6.49: CAUSE RACINE -->
        <div class="history-cause" style="background: ${cause.color}15; border-left: 3px solid ${cause.color}; padding: 8px 12px; margin: 8px 0; border-radius: 4px;">
          <div style="display: flex; align-items: center; gap: 8px; font-weight: 600; color: ${cause.color};">
            <i class="fas fa-${cause.icon}"></i>
            <span>${cause.label}</span>
          </div>
          <div style="font-size: 12px; color: #64748b; margin-top: 4px;">
            ${cause.description}
          </div>
        </div>
        
        <div class="history-values">
          <div class="history-value-box old ${cause.isLoss && oldVal !== '-' ? 'value-lost' : ''}">
            <div class="history-value-label">Avant</div>
            <div class="history-value-data">${this.formatValue(oldVal)}</div>
          </div>
          <i class="fas fa-arrow-right history-arrow"></i>
          <div class="history-value-box new ${cause.isLoss ? 'value-suspect' : ''}">
            <div class="history-value-label">Après</div>
            <div class="history-value-data">${this.formatValue(newVal)}</div>
          </div>
        </div>
        
        <div class="history-meta">
          <div class="history-meta-item">
            <i class="fas fa-user"></i>
            <span>${entry.operator || 'Système'}</span>
          </div>
          ${sessionShort ? `
            <div class="history-meta-item" title="Session: ${entry.session}">
              <i class="fas fa-laptop"></i>
              <span>Session: ${sessionShort}</span>
            </div>
          ` : ''}
          <div class="history-meta-item">
            <i class="fas fa-hashtag"></i>
            <span>Seq #${entry.sequence}</span>
          </div>
          <div class="history-meta-item">
            <i class="fas fa-fingerprint"></i>
            <span>${entry.hash}</span>
          </div>
        </div>
        
        ${canRestore ? `
          <div class="history-actions">
            ${oldVal !== '-' ? `
              <button class="btn-restore" onclick="window.TimeTravelManager?.restore(${entry.id}, '${this.escapeHtml(String(oldVal))}', 'AVANT')" title="Restaurer la valeur AVANT cette modification">
                <i class="fas fa-undo"></i>
                Restaurer AVANT (${this.formatValue(oldVal)})
              </button>
            ` : ''}
            ${newVal !== '-' ? `
              <button class="btn-restore btn-restore-after" onclick="window.TimeTravelManager?.restore(${entry.id}, '${this.escapeHtml(String(newVal))}', 'APRÈS')" title="Restaurer la valeur APRÈS cette modification">
                <i class="fas fa-redo"></i>
                Restaurer APRÈS (${this.formatValue(newVal)})
              </button>
            ` : ''}
          </div>
        ` : ''}
      </div>
    `;
  }
  
  /**
   * Restaurer une version antérieure
   * @param {number} auditId - ID de l'entrée d'audit
   * @param {string} value - Valeur à restaurer
   * @param {string} type - 'AVANT' ou 'APRÈS' (pour le message de confirmation)
   */
  async restore(auditId, value, type = 'AVANT') {
    if (!this.currentCell) {
      this.showToast('Erreur: Cellule non définie', true);
      return;
    }
    
    const { date, hour, team, field } = this.currentCell;
    
    // 🔥 v9.6.42: Message de confirmation amélioré
    const confirmed = confirm(
      `Voulez-vous vraiment restaurer la valeur "${value}" (${type}) ?\n\n` +
      `Cette action sera enregistrée dans le journal d'audit.`
    );
    
    if (!confirmed) return;
    
    // Demander une raison (optionnel)
    const reason = prompt('Raison de la restauration (optionnel):');
    
    try {
      const response = await fetch('/api/history/audit/rollback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          production_date: date,
          hour: hour,
          team_number: team,
          field: field,
          restore_value: value,
          restore_from_audit_id: auditId,
          operator_name: 'SUPERVISOR',
          reason: reason || `Restauration manuelle depuis Time Travel`
        })
      });
      
      const data = await response.json();
      
      if (data.success) {
        this.showToast(`✅ Valeur restaurée: ${value}`);
        
        // 🔥 v9.6.46: PROTECTION COMPLÈTE contre l'écrasement
        // PROBLÈME: Le buffer ProductionSync contenait les anciennes valeurs (0)
        // SOLUTION: VIDER le buffer AVANT pause, puis reload forcé depuis D1
        
        // 1️⃣ Flag global pour bloquer TOUS les rechargements D1
        window.ROLLBACK_IN_PROGRESS = true;
        window.ROLLBACK_PROTECTED_CELL = { date, hour, team, field, value };
        console.log('🔒 [v9.6.46 ROLLBACK] PROTECTION TOTALE ACTIVÉE');
        
        // 2️⃣ VIDER le buffer ProductionSync pour éliminer les anciennes valeurs
        if (window.ProductionSync) {
          // Vider le buffer AVANT pause
          if (window.ProductionSync.syncBuffer) {
            const bufferSize = window.ProductionSync.syncBuffer.size;
            window.ProductionSync.syncBuffer.clear();
            console.log(`🗑️ [v9.6.46] Buffer ProductionSync VIDÉ (${bufferSize} entrées supprimées)`);
          }
          // Annuler le timer de batch
          if (window.ProductionSync.batchTimer) {
            clearTimeout(window.ProductionSync.batchTimer);
            window.ProductionSync.batchTimer = null;
            console.log('🗑️ [v9.6.46] Timer batch annulé');
          }
          // Vider les dirtyRows pour cette cellule
          if (window.ProductionSync.dirtyRows) {
            window.ProductionSync.dirtyRows.clear();
            console.log('🗑️ [v9.6.46] DirtyRows vidé');
          }
          // Maintenant pause
          window.ProductionSync.pause();
        }
        
        // 3️⃣ Vider aussi ProductionStateManager
        if (window.ProductionStateManager) {
          window.ProductionStateManager.clearAll?.();
          console.log('🗑️ [v9.6.46] ProductionStateManager vidé');
        }
        
        // 4️⃣ Mettre à jour immédiatement l'input ET AppContext
        this.updateTableCellSilent(date, hour, team, field, value);
        this.updateAppContextFreshData(date, hour, team, field, value);
        
        // 5️⃣ Recharger l'historique
        await this.loadHistory(date, hour, team, field);
        
        // 6️⃣ Après 60 secondes, forcer un RELOAD COMPLET depuis D1
        // v9.6.47: Étendu de 10s à 60s car le serveur a une protection de 5 minutes
        setTimeout(async () => {
          console.log('🔓 [v9.6.47 ROLLBACK] Déblocage et reload forcé depuis D1...');
          
          // Désactiver le flag AVANT le reload
          window.ROLLBACK_IN_PROGRESS = false;
          window.ROLLBACK_PROTECTED_CELL = null;
          
          // Reprendre ProductionSync
          if (window.ProductionSync) {
            window.ProductionSync.resume();
          }
          
          // 🔥 FORCER UN RELOAD COMPLET depuis D1 pour synchroniser le DOM
          if (window.dashboard?.loadProductionData) {
            console.log('🔄 [v9.6.46] Reload complet depuis D1...');
            await window.dashboard.loadProductionData();
          }
          
          console.log('✅ [v9.6.47 ROLLBACK] Protection terminée, D1 synchronisé');
        }, 60000);  // v9.6.47: 60 secondes au lieu de 10
        
        // Déclencher un événement pour notification (mais pas reload immédiat)
        window.dispatchEvent(new CustomEvent('time-travel-rollback', {
          detail: { date, hour, team, field, value, preventReload: true }
        }));
        
      } else {
        this.showToast(`❌ Erreur: ${data.error}`, true);
      }
      
    } catch (error) {
      console.error('❌ [TIME TRAVEL] Erreur rollback:', error);
      this.showToast('❌ Erreur lors de la restauration', true);
    }
  }
  
  /**
   * 🔥 v9.6.45: Mettre à jour la cellule SANS déclencher de sauvegarde automatique
   * CORRECTION CRITIQUE: Utilise data-field au lieu d'indices de cellules
   * + Bloque autoSaveRow pendant la mise à jour
   */
  updateTableCellSilent(date, hour, team, field, value) {
    console.log(`🔇 [v9.6.45] Mise à jour SILENCIEUSE: ${hour} T${team} ${field} = ${value}`);
    
    const rows = document.querySelectorAll('#productionTableBody tr');
    let found = false;
    
    for (const row of rows) {
      const hourCell = row.querySelector('td:first-child');
      const teamCell = row.querySelector('td:nth-child(2)');
      
      if (!hourCell || !teamCell) continue;
      
      const rowHour = hourCell.textContent?.trim();
      const rowTeam = teamCell.textContent?.trim();
      
      // Vérifier l'heure et l'équipe
      if (rowHour === hour && (rowTeam === `Équipe ${team}` || rowTeam === `${team}`)) {
        // 🔥 v9.6.45: Utiliser data-field au lieu d'indices de cellules
        const input = row.querySelector(`[data-field="${field}"]`);
        
        if (input) {
          // 🔥 v9.6.45: Marquer cette ligne pour ignorer l'autoSave temporairement
          const rowId = row.dataset.id;
          if (rowId) {
            window.ROLLBACK_PROTECTED_ROW_ID = rowId;
          }
          
          // Mettre à jour l'input SANS déclencher d'événement
          input.value = value;
          
          // Mettre à jour les attributs de données pour que le dirty check voie la bonne valeur
          input.dataset.lastSavedValue = value;
          input.dataset.rollbackValue = value;
          input.dataset.rollbackTimestamp = Date.now();
          
          console.log(`✅ [v9.6.45] Input DOM mis à jour: [data-field="${field}"] = ${value}`);
          found = true;
        } else {
          console.warn(`⚠️ [v9.6.45] Input non trouvé pour [data-field="${field}"]`);
        }
        break;
      }
    }
    
    if (!found) {
      console.warn(`⚠️ [v9.6.45] Ligne non trouvée: ${hour} T${team}`);
    }
  }
  
  /**
   * 🔥 v9.6.43: Mettre à jour AppContext.freshData pour que le dirty check voie la bonne valeur
   */
  updateAppContextFreshData(date, hour, team, field, value) {
    if (!window.AppContext?.freshData) {
      console.warn('⚠️ [v9.6.43] AppContext.freshData non disponible');
      return;
    }
    
    // Trouver la ligne correspondante dans freshData
    const row = window.AppContext.freshData.find(r => 
      r.production_date === date && 
      r.hour === hour && 
      String(r.team_number) === String(team)
    );
    
    if (row) {
      const oldValue = row[field];
      row[field] = value;
      console.log(`✅ [v9.6.43] AppContext.freshData mis à jour: ${field} ${oldValue} → ${value}`);
      
      // Émettre un événement pour notifier les autres composants
      window.dispatchEvent(new CustomEvent('appcontext-updated', {
        detail: { source: 'time-travel-rollback', field, value }
      }));
    } else {
      console.warn(`⚠️ [v9.6.43] Ligne non trouvée dans freshData: ${date} ${hour} T${team}`);
    }
  }
  
  /**
   * Mettre à jour la cellule dans le tableau (méthode legacy)
   * @deprecated Utiliser updateTableCellSilent à la place
   */
  updateTableCell(date, hour, team, field, value) {
    // Trouver la ligne correspondante
    const rows = document.querySelectorAll('#productionTableBody tr');
    
    for (const row of rows) {
      const hourCell = row.querySelector('td:first-child');
      const teamCell = row.querySelector('td:nth-child(2)');
      
      if (!hourCell || !teamCell) continue;
      
      const rowHour = hourCell.textContent?.trim();
      const rowTeam = teamCell.textContent?.trim();
      
      if (rowHour === hour && rowTeam === `Équipe ${team}`) {
        // Trouver la bonne cellule selon le champ
        const fieldMap = {
          'quantity_produced': 2,
          'quantity_compliant': 3,
          'downtime_minutes': 5,
          'operator_comment': 7
        };
        
        const cellIndex = fieldMap[field];
        if (cellIndex) {
          const cell = row.querySelector(`td:nth-child(${cellIndex + 1})`);
          const input = cell?.querySelector('input, textarea');
          if (input) {
            input.value = value;
            // 🔥 v9.6.43: Ne plus déclencher d'événement ici
            // input.dispatchEvent(new Event('change', { bubbles: true }));
          }
        }
        break;
      }
    }
  }
  
  /**
   * Afficher un toast
   */
  showToast(message, isError = false) {
    const toast = document.createElement('div');
    toast.className = `time-travel-toast ${isError ? 'error' : ''}`;
    toast.innerHTML = `
      <i class="fas fa-${isError ? 'exclamation-circle' : 'check-circle'}"></i>
      <span>${message}</span>
    `;
    
    document.body.appendChild(toast);
    
    setTimeout(() => {
      toast.style.animation = 'toastSlideIn 0.3s ease-out reverse';
      setTimeout(() => toast.remove(), 300);
    }, 3000);
  }
  
  /**
   * Helpers
   */
  getFieldLabel(field) {
    const labels = {
      'quantity_produced': 'Quantité Produite',
      'quantity_compliant': 'Quantité Conforme',
      'downtime_minutes': 'Temps d\'Arrêt',
      'operator_comment': 'Commentaire Opérateur',
      'supervisor_comment': 'Commentaire Superviseur',
      'production_entry': 'Entrée Production'
    };
    return labels[field] || field;
  }
  
  getActionLabel(action) {
    const labels = {
      'UPDATE': 'Modification',
      'CREATE': 'Création',
      'ROLLBACK': 'Restauration',
      'JUSTIFICATION': 'Justification'
    };
    return labels[action] || action;
  }
  
  getActionIcon(action) {
    const icons = {
      'UPDATE': 'edit',
      'CREATE': 'plus',
      'ROLLBACK': 'undo',
      'JUSTIFICATION': 'clipboard-check'
    };
    return icons[action] || 'circle';
  }
  
  formatValue(val) {
    if (val === null || val === undefined || val === '-') return '-';
    if (typeof val === 'object') {
      try {
        return JSON.stringify(val);
      } catch {
        return String(val);
      }
    }
    return String(val);
  }
  
  escapeHtml(str) {
    return str.replace(/[&<>"']/g, (m) => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;'
    })[m]);
  }
  
  /**
   * Ajouter un bouton d'historique à une cellule
   */
  addHistoryButtonToCell(cell, date, hour, team, field) {
    // Vérifier si le bouton existe déjà
    if (cell.querySelector('.cell-history-btn')) return;
    
    // S'assurer que la cellule est positionnée
    const style = window.getComputedStyle(cell);
    if (style.position === 'static') {
      cell.style.position = 'relative';
    }
    
    const btn = document.createElement('button');
    btn.className = 'cell-history-btn';
    btn.title = 'Voir l\'historique de cette cellule';
    btn.innerHTML = '<i class="fas fa-history"></i>';
    btn.onclick = (e) => {
      e.stopPropagation();
      const input = cell.querySelector('input, textarea');
      const currentValue = input?.value || cell.textContent?.trim();
      this.open(date, hour, team, field, currentValue);
    };
    
    cell.appendChild(btn);
  }
}

// Initialiser le manager
window.TimeTravelManager = new TimeTravelManager();

// ============================================================
// 🔄 AUTO-ATTACH: Observer le tableau et ajouter boutons d'historique
// ============================================================

/**
 * Observer les nouvelles lignes du tableau et y ajouter les boutons
 */
function setupTableObserver() {
  const tbody = document.getElementById('productionTableBody');
  if (!tbody) {
    console.log('⏳ [TIME TRAVEL] Tableau non trouvé, retry dans 1s...');
    setTimeout(setupTableObserver, 1000);
    return;
  }
  
  console.log('🔄 [TIME TRAVEL] Observer activé sur productionTableBody');
  
  // Ajouter boutons aux lignes existantes
  addHistoryButtonsToAllRows();
  
  // Observer les nouvelles lignes
  const observer = new MutationObserver((mutations) => {
    let needsUpdate = false;
    for (const mutation of mutations) {
      if (mutation.type === 'childList' && mutation.addedNodes.length > 0) {
        needsUpdate = true;
        break;
      }
    }
    if (needsUpdate) {
      // Debounce
      clearTimeout(window._timeTravelObserverTimeout);
      window._timeTravelObserverTimeout = setTimeout(addHistoryButtonsToAllRows, 100);
    }
  });
  
  observer.observe(tbody, { childList: true, subtree: true });
}

/**
 * Ajouter les boutons d'historique à toutes les lignes du tableau
 */
function addHistoryButtonsToAllRows() {
  const tbody = document.getElementById('productionTableBody');
  if (!tbody) return;
  
  const rows = tbody.querySelectorAll('tr');
  const currentDate = document.getElementById('productionDate')?.value || new Date().toISOString().split('T')[0];
  
  let addedCount = 0;
  
  rows.forEach(row => {
    // Extraire hour et team depuis les attributs data ou le contenu
    const saveBtn = row.querySelector('.save-btn');
    const hour = saveBtn?.dataset.saveHour || extractHourFromRow(row);
    const team = saveBtn?.dataset.saveTeam || extractTeamFromRow(row);
    
    if (!hour || !team) return;
    
    // Cellules avec inputs éditables
    const editableCells = [
      { selector: '[data-field="quantity_produced"]', field: 'quantity_produced' },
      { selector: '[data-field="quantity_compliant"]', field: 'quantity_compliant' },
      { selector: '[data-field="operator_comment"]', field: 'operator_comment' }
    ];
    
    editableCells.forEach(({ selector, field }) => {
      const input = row.querySelector(selector);
      if (!input) return;
      
      const cell = input.closest('td');
      if (!cell || cell.querySelector('.cell-history-btn')) return;
      
      // Ajouter le bouton
      if (window.TimeTravelManager) {
        window.TimeTravelManager.addHistoryButtonToCell(cell, currentDate, hour, parseInt(team), field);
        addedCount++;
      }
    });
  });
  
  if (addedCount > 0) {
    console.log(`🕐 [TIME TRAVEL] ${addedCount} boutons d'historique ajoutés`);
  }
}

/**
 * Extraire l'heure depuis une ligne du tableau
 */
function extractHourFromRow(row) {
  const hourCell = row.querySelector('td:first-child');
  if (!hourCell) return null;
  
  // Chercher le texte d'heure (format: "05h-06h", "06h-07h", etc.)
  const text = hourCell.textContent?.trim() || '';
  const match = text.match(/\d{2}h-\d{2}h/);
  return match ? match[0] : null;
}

/**
 * Extraire l'équipe depuis une ligne du tableau
 */
function extractTeamFromRow(row) {
  const teamCell = row.querySelector('td:nth-child(2)');
  if (!teamCell) return null;
  
  const text = teamCell.textContent?.trim() || '';
  const match = text.match(/\d/);
  return match ? match[0] : null;
}

// Démarrer l'observateur quand le DOM est prêt
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', setupTableObserver);
} else {
  setTimeout(setupTableObserver, 500);
}

// Re-attacher après changement de date ou équipe
window.addEventListener('appcontext-updated', () => {
  setTimeout(addHistoryButtonsToAllRows, 200);
});

// Export pour utilisation modulaire
if (typeof module !== 'undefined' && module.exports) {
  module.exports = TimeTravelManager;
}
