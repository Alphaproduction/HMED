/**
 * 📋 AUDIT VIEWER v9.6.17 - Interface de consultation du Journal d'Audit Immuable
 * 
 * Affiche le journal des modifications manuelles en temps réel
 * - Vue chronologique par créneau horaire
 * - Détails des modifications (ancienne/nouvelle valeur)
 * - Vérification d'intégrité blockchain-like
 * - Traçabilité qualité (BPF/GMP)
 * 
 * @version 9.6.17
 * @date 2025-12-04
 */

class AuditViewer {
  constructor() {
    this.currentDate = null;
    this.currentTeam = null;
    this.isVisible = false;
    this.container = null;
    
    console.log('%c📋 AUDIT VIEWER v9.6.17 - Journal Immuable', 
      'background: #7c3aed; color: #fff; font-size: 14px; padding: 6px;');
  }
  
  /**
   * Initialise le viewer d'audit
   */
  init() {
    this.createContainer();
    this.bindEvents();
    console.log('✅ AuditViewer initialisé');
  }
  
  /**
   * Crée le conteneur HTML pour le journal d'audit
   */
  createContainer() {
    // Vérifier si le conteneur existe déjà
    if (document.getElementById('audit-viewer-container')) {
      this.container = document.getElementById('audit-viewer-container');
      return;
    }
    
    const container = document.createElement('div');
    container.id = 'audit-viewer-container';
    container.className = 'audit-viewer-container hidden';
    container.innerHTML = `
      <div class="audit-viewer-header">
        <div class="audit-viewer-title">
          <i class="fas fa-history"></i>
          <span>Journal d'Audit Immuable</span>
          <span class="audit-badge">BLOCKCHAIN-LIKE</span>
        </div>
        <div class="audit-viewer-controls">
          <button id="audit-verify-btn" class="btn-audit-action" title="Vérifier l'intégrité">
            <i class="fas fa-shield-alt"></i> Vérifier
          </button>
          <button id="audit-refresh-btn" class="btn-audit-action" title="Actualiser">
            <i class="fas fa-sync"></i>
          </button>
          <button id="audit-close-btn" class="btn-audit-close" title="Fermer">
            <i class="fas fa-times"></i>
          </button>
        </div>
      </div>
      
      <div class="audit-viewer-info">
        <div class="audit-info-item">
          <span class="label">Date:</span>
          <span id="audit-date" class="value">-</span>
        </div>
        <div class="audit-info-item">
          <span class="label">Équipe:</span>
          <span id="audit-team" class="value">-</span>
        </div>
        <div class="audit-info-item">
          <span class="label">Modifications:</span>
          <span id="audit-count" class="value">0</span>
        </div>
        <div class="audit-info-item">
          <span class="label">Intégrité:</span>
          <span id="audit-integrity" class="value status-unknown">
            <i class="fas fa-question-circle"></i> Non vérifié
          </span>
        </div>
      </div>
      
      <div class="audit-viewer-timeline" id="audit-timeline">
        <div class="audit-loading">
          <i class="fas fa-spinner fa-spin"></i> Chargement du journal...
        </div>
      </div>
      
      <div class="audit-viewer-footer">
        <span class="audit-footer-text">
          <i class="fas fa-lock"></i> Ce journal est immuable et ne peut pas être modifié
        </span>
      </div>
    `;
    
    document.body.appendChild(container);
    this.container = container;
    
    // Ajouter les styles
    this.injectStyles();
  }
  
  /**
   * Injecte les styles CSS
   */
  injectStyles() {
    if (document.getElementById('audit-viewer-styles')) return;
    
    const styles = document.createElement('style');
    styles.id = 'audit-viewer-styles';
    styles.textContent = `
      .audit-viewer-container {
        position: fixed;
        top: 50%;
        left: 50%;
        transform: translate(-50%, -50%);
        width: 90%;
        max-width: 800px;
        max-height: 85vh;
        background: #fff;
        border-radius: 12px;
        box-shadow: 0 20px 60px rgba(0,0,0,0.3);
        z-index: 10000;
        display: flex;
        flex-direction: column;
        overflow: hidden;
      }
      
      .audit-viewer-container.hidden {
        display: none;
      }
      
      .audit-viewer-header {
        display: flex;
        justify-content: space-between;
        align-items: center;
        padding: 16px 20px;
        background: linear-gradient(135deg, #7c3aed 0%, #5b21b6 100%);
        color: #fff;
      }
      
      .audit-viewer-title {
        display: flex;
        align-items: center;
        gap: 10px;
        font-size: 18px;
        font-weight: 600;
      }
      
      .audit-badge {
        background: rgba(255,255,255,0.2);
        padding: 2px 8px;
        border-radius: 4px;
        font-size: 10px;
        font-weight: 700;
        letter-spacing: 0.5px;
      }
      
      .audit-viewer-controls {
        display: flex;
        gap: 8px;
      }
      
      .btn-audit-action {
        background: rgba(255,255,255,0.2);
        border: none;
        color: #fff;
        padding: 8px 12px;
        border-radius: 6px;
        cursor: pointer;
        transition: all 0.2s;
        font-size: 13px;
      }
      
      .btn-audit-action:hover {
        background: rgba(255,255,255,0.3);
      }
      
      .btn-audit-close {
        background: rgba(255,255,255,0.1);
        border: none;
        color: #fff;
        width: 32px;
        height: 32px;
        border-radius: 50%;
        cursor: pointer;
        transition: all 0.2s;
        font-size: 16px;
      }
      
      .btn-audit-close:hover {
        background: #ef4444;
      }
      
      .audit-viewer-info {
        display: flex;
        gap: 24px;
        padding: 12px 20px;
        background: #f8fafc;
        border-bottom: 1px solid #e2e8f0;
        flex-wrap: wrap;
      }
      
      .audit-info-item {
        display: flex;
        align-items: center;
        gap: 6px;
      }
      
      .audit-info-item .label {
        color: #64748b;
        font-size: 13px;
      }
      
      .audit-info-item .value {
        font-weight: 600;
        color: #1e293b;
        font-size: 13px;
      }
      
      .status-valid {
        color: #059669 !important;
      }
      
      .status-invalid {
        color: #dc2626 !important;
      }
      
      .status-unknown {
        color: #64748b !important;
      }
      
      .audit-viewer-timeline {
        flex: 1;
        overflow-y: auto;
        padding: 16px 20px;
        min-height: 200px;
        max-height: 50vh;
      }
      
      .audit-loading {
        text-align: center;
        padding: 40px;
        color: #64748b;
      }
      
      .audit-hour-group {
        margin-bottom: 20px;
        border: 1px solid #e2e8f0;
        border-radius: 8px;
        overflow: hidden;
      }
      
      .audit-hour-header {
        display: flex;
        justify-content: space-between;
        align-items: center;
        padding: 10px 16px;
        background: #f1f5f9;
        cursor: pointer;
        transition: background 0.2s;
      }
      
      .audit-hour-header:hover {
        background: #e2e8f0;
      }
      
      .audit-hour-time {
        font-weight: 600;
        color: #1e293b;
        display: flex;
        align-items: center;
        gap: 8px;
      }
      
      .audit-hour-count {
        background: #7c3aed;
        color: #fff;
        padding: 2px 8px;
        border-radius: 12px;
        font-size: 12px;
        font-weight: 600;
      }
      
      .audit-hour-meta {
        font-size: 12px;
        color: #64748b;
      }
      
      .audit-modifications {
        padding: 0;
        display: none;
      }
      
      .audit-modifications.expanded {
        display: block;
      }
      
      .audit-entry {
        display: flex;
        padding: 12px 16px;
        border-top: 1px solid #e2e8f0;
        gap: 16px;
        transition: background 0.2s;
      }
      
      .audit-entry:hover {
        background: #f8fafc;
      }
      
      .audit-entry-time {
        flex-shrink: 0;
        width: 80px;
        font-size: 12px;
        color: #64748b;
        font-family: monospace;
      }
      
      .audit-entry-content {
        flex: 1;
      }
      
      .audit-entry-action {
        display: flex;
        align-items: center;
        gap: 6px;
        margin-bottom: 4px;
      }
      
      .audit-action-badge {
        padding: 2px 6px;
        border-radius: 4px;
        font-size: 10px;
        font-weight: 700;
        text-transform: uppercase;
      }
      
      .audit-action-badge.UPDATE {
        background: #dbeafe;
        color: #1d4ed8;
      }
      
      .audit-action-badge.CREATE {
        background: #d1fae5;
        color: #059669;
      }
      
      .audit-action-badge.DELETE {
        background: #fee2e2;
        color: #dc2626;
      }
      
      .audit-action-badge.JUSTIFICATION {
        background: #f3e8ff;
        color: #7c3aed;
      }
      
      .audit-action-badge.CRON_SYNC {
        background: #e0f2fe;
        color: #0369a1;
      }
      
      .audit-entry-changes {
        display: flex;
        flex-wrap: wrap;
        gap: 8px;
        font-size: 13px;
      }
      
      .audit-change-item {
        display: flex;
        align-items: center;
        gap: 4px;
      }
      
      .audit-old-value {
        text-decoration: line-through;
        color: #dc2626;
        background: #fee2e2;
        padding: 1px 4px;
        border-radius: 3px;
      }
      
      .audit-new-value {
        color: #059669;
        background: #d1fae5;
        padding: 1px 4px;
        border-radius: 3px;
        font-weight: 500;
      }
      
      .audit-entry-hash {
        font-size: 10px;
        color: #94a3b8;
        font-family: monospace;
        margin-top: 4px;
      }
      
      .audit-viewer-footer {
        padding: 12px 20px;
        background: #f8fafc;
        border-top: 1px solid #e2e8f0;
        text-align: center;
      }
      
      .audit-footer-text {
        font-size: 12px;
        color: #64748b;
      }
      
      .audit-empty {
        text-align: center;
        padding: 40px;
        color: #64748b;
      }
      
      .audit-empty i {
        font-size: 48px;
        margin-bottom: 16px;
        opacity: 0.5;
      }
      
      /* Overlay */
      .audit-overlay {
        position: fixed;
        top: 0;
        left: 0;
        right: 0;
        bottom: 0;
        background: rgba(0,0,0,0.5);
        z-index: 9999;
      }
      
      .audit-overlay.hidden {
        display: none;
      }
    `;
    
    document.head.appendChild(styles);
  }
  
  /**
   * Lie les événements
   */
  bindEvents() {
    // Bouton fermer
    document.getElementById('audit-close-btn')?.addEventListener('click', () => {
      this.hide();
    });
    
    // Bouton vérifier
    document.getElementById('audit-verify-btn')?.addEventListener('click', () => {
      this.verifyIntegrity();
    });
    
    // Bouton actualiser
    document.getElementById('audit-refresh-btn')?.addEventListener('click', () => {
      this.loadTimeline(this.currentDate, this.currentTeam);
    });
    
    // Fermer avec Escape
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && this.isVisible) {
        this.hide();
      }
    });
  }
  
  /**
   * Affiche le journal d'audit pour une date et équipe
   */
  async show(date, team = 'all') {
    this.currentDate = date;
    this.currentTeam = team;
    
    // Créer/afficher overlay
    let overlay = document.getElementById('audit-overlay');
    if (!overlay) {
      overlay = document.createElement('div');
      overlay.id = 'audit-overlay';
      overlay.className = 'audit-overlay';
      overlay.addEventListener('click', () => this.hide());
      document.body.appendChild(overlay);
    }
    overlay.classList.remove('hidden');
    
    // Afficher le conteneur
    this.container?.classList.remove('hidden');
    this.isVisible = true;
    
    // Mettre à jour les infos
    document.getElementById('audit-date').textContent = this.formatDate(date);
    document.getElementById('audit-team').textContent = team === 'all' ? 'Toutes' : `Équipe ${team}`;
    
    // Charger les données
    await this.loadTimeline(date, team);
  }
  
  /**
   * Cache le journal d'audit
   */
  hide() {
    this.container?.classList.add('hidden');
    document.getElementById('audit-overlay')?.classList.add('hidden');
    this.isVisible = false;
  }
  
  /**
   * Charge la timeline des modifications
   */
  async loadTimeline(date, team) {
    const timeline = document.getElementById('audit-timeline');
    timeline.innerHTML = '<div class="audit-loading"><i class="fas fa-spinner fa-spin"></i> Chargement du journal...</div>';
    
    try {
      const url = `/api/history/audit/timeline?date=${date}${team && team !== 'all' ? `&team=${team}` : ''}`;
      const response = await fetch(url);
      const data = await response.json();
      
      if (!data.success) {
        throw new Error(data.error || 'Erreur de chargement');
      }
      
      // Mettre à jour le compteur
      const totalMods = data.hourly_modifications?.reduce((sum, h) => sum + h.modification_count, 0) || 0;
      document.getElementById('audit-count').textContent = totalMods;
      
      // Afficher la timeline
      if (!data.hourly_modifications || data.hourly_modifications.length === 0) {
        timeline.innerHTML = `
          <div class="audit-empty">
            <i class="fas fa-check-circle"></i>
            <p>Aucune modification enregistrée pour cette date</p>
          </div>
        `;
        return;
      }
      
      timeline.innerHTML = data.hourly_modifications.map((hourData, index) => this.renderHourGroup(hourData, index)).join('');
      
      // Bind événements d'expansion
      timeline.querySelectorAll('.audit-hour-header').forEach(header => {
        header.addEventListener('click', () => {
          const mods = header.nextElementSibling;
          mods.classList.toggle('expanded');
          header.querySelector('.fa-chevron-down')?.classList.toggle('fa-chevron-up');
        });
      });
      
      // Développer le premier groupe
      const firstMods = timeline.querySelector('.audit-modifications');
      if (firstMods) {
        firstMods.classList.add('expanded');
      }
      
    } catch (error) {
      console.error('❌ [AUDIT VIEWER] Erreur:', error);
      timeline.innerHTML = `
        <div class="audit-empty">
          <i class="fas fa-exclamation-triangle"></i>
          <p>Erreur de chargement: ${error.message}</p>
        </div>
      `;
    }
  }
  
  /**
   * Rendu d'un groupe horaire
   */
  renderHourGroup(hourData, index) {
    const modifications = hourData.modifications || [];
    
    return `
      <div class="audit-hour-group">
        <div class="audit-hour-header">
          <div class="audit-hour-time">
            <i class="fas fa-clock"></i>
            ${hourData.hour}
            <span class="audit-hour-count">${hourData.modification_count} modif.</span>
          </div>
          <div class="audit-hour-meta">
            <i class="fas fa-chevron-down"></i>
          </div>
        </div>
        <div class="audit-modifications ${index === 0 ? 'expanded' : ''}">
          ${modifications.map(mod => this.renderModification(mod)).join('')}
        </div>
      </div>
    `;
  }
  
  /**
   * Rendu d'une modification
   * 🔥 v9.6.23: Support des justifications d'arrêts
   */
  renderModification(mod) {
    const time = mod.timestamp ? new Date(mod.timestamp).toLocaleTimeString('fr-FR') : '-';
    let oldVal = null;
    let newVal = null;
    
    try {
      if (mod.old_value) oldVal = JSON.parse(mod.old_value);
      if (mod.new_value) newVal = JSON.parse(mod.new_value);
    } catch (e) {
      // Valeurs non-JSON
      oldVal = mod.old_value;
      newVal = mod.new_value;
    }
    
    // 🔥 v9.6.23: Badge spécial pour JUSTIFICATION
    const actionBadgeClass = mod.action === 'JUSTIFICATION' ? 'JUSTIFICATION' : mod.action;
    const fieldLabel = mod.field === 'downtime_justification' ? 'Arrêt justifié' : (mod.field || 'production_entry');
    
    return `
      <div class="audit-entry">
        <div class="audit-entry-time">${time}</div>
        <div class="audit-entry-content">
          <div class="audit-entry-action">
            <span class="audit-action-badge ${actionBadgeClass}">${mod.action}</span>
            <span style="color: #64748b; font-size: 12px;">${fieldLabel}</span>
          </div>
          <div class="audit-entry-changes">
            ${this.renderChanges(oldVal, newVal, mod.action)}
          </div>
          <div class="audit-entry-hash">
            <i class="fas fa-fingerprint"></i> #${mod.sequence || '-'} | Hash: ${mod.hash || '-'}
          </div>
        </div>
      </div>
    `;
  }
  
  /**
   * Rendu des changements old/new
   * 🔥 v9.6.23: Support des justifications d'arrêts
   */
  renderChanges(oldVal, newVal, action = 'UPDATE') {
    if (!newVal) return '<span style="color: #94a3b8;">Pas de détails</span>';
    
    const changes = [];
    
    if (typeof newVal === 'object') {
      // 🔥 v9.6.25: Affichage spécial pour les CRON_SYNC
      if (newVal.synced_production !== undefined || newVal.synced_justifications !== undefined) {
        changes.push(`
          <div style="padding: 8px; background: #f0f9ff; border-radius: 6px; border-left: 3px solid #0369a1;">
            <div style="font-weight: 600; color: #0369a1; margin-bottom: 6px;">🔄 Synchronisation Automatique</div>
            <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 8px;">
              <div>
                <span style="color: #64748b;">Production:</span>
                <span style="color: #059669; font-weight: 600;">${newVal.synced_production || 0} lignes</span>
              </div>
              <div>
                <span style="color: #64748b;">Justifications:</span>
                <span style="color: #7c3aed; font-weight: 600;">${newVal.synced_justifications || 0} lignes</span>
              </div>
              ${newVal.purged_records > 0 ? `
              <div>
                <span style="color: #64748b;">Purgé:</span>
                <span style="color: #dc2626; font-weight: 600;">${newVal.purged_records} anciennes lignes</span>
              </div>
              ` : ''}
              ${newVal.target_date ? `
              <div>
                <span style="color: #64748b;">Date cible:</span>
                <span style="color: #1e293b; font-weight: 500;">${newVal.target_date}</span>
              </div>
              ` : ''}
            </div>
          </div>
        `);
        return changes.join('');
      }
      
      // 🔥 v9.6.23: Affichage spécial pour les justifications d'arrêts
      if (newVal.justifications && Array.isArray(newVal.justifications)) {
        // Durée totale d'arrêt
        if (newVal.downtime_minutes !== undefined) {
          changes.push(`
            <div class="audit-change-item" style="margin-bottom: 8px;">
              <span style="color: #64748b;">⏱️ Durée arrêt:</span>
              <span class="audit-new-value" style="background: #fef3c7; color: #92400e;">${newVal.downtime_minutes} min</span>
              <span style="color: #64748b; margin-left: 8px;">Type:</span>
              <span class="audit-new-value" style="background: ${newVal.impactTRS ? '#fee2e2' : '#d1fae5'}; color: ${newVal.impactTRS ? '#dc2626' : '#059669'};">
                ${newVal.type === 'unplanned' ? '❌ Non planifié' : '✅ Planifié'}
              </span>
            </div>
          `);
        }
        
        // Liste des causes
        changes.push(`<div style="margin-top: 8px; padding: 8px; background: #f8fafc; border-radius: 6px; border-left: 3px solid #7c3aed;">`);
        changes.push(`<div style="font-weight: 600; color: #7c3aed; margin-bottom: 6px;">📋 Causes justifiées:</div>`);
        
        newVal.justifications.forEach((j, idx) => {
          changes.push(`
            <div style="padding: 4px 0; border-bottom: ${idx < newVal.justifications.length - 1 ? '1px dashed #e2e8f0' : 'none'};">
              <span style="color: #1e293b; font-weight: 500;">🔧 ${j.equipment || 'Équipement'}</span>
              <span style="color: #64748b;"> → </span>
              <span style="color: #475569;">${j.cause || 'Cause'}</span>
              <span style="color: #7c3aed; font-weight: 600; margin-left: 8px;">${j.duration} min</span>
            </div>
          `);
        });
        
        changes.push(`</div>`);
        return changes.join('');
      }
      
      // Production entry avec plusieurs champs
      if (newVal.quantity_produced !== undefined) {
        const oldProd = oldVal?.quantity_produced;
        changes.push(`
          <div class="audit-change-item">
            <span style="color: #64748b;">Produit:</span>
            ${oldProd !== undefined && oldProd !== newVal.quantity_produced ? 
              `<span class="audit-old-value">${oldProd ?? 'vide'}</span> →` : ''}
            <span class="audit-new-value">${newVal.quantity_produced ?? 'vide'}</span>
          </div>
        `);
      }
      
      if (newVal.quantity_compliant !== undefined) {
        const oldConf = oldVal?.quantity_compliant;
        changes.push(`
          <div class="audit-change-item">
            <span style="color: #64748b;">Conforme:</span>
            ${oldConf !== undefined && oldConf !== newVal.quantity_compliant ? 
              `<span class="audit-old-value">${oldConf ?? 'vide'}</span> →` : ''}
            <span class="audit-new-value">${newVal.quantity_compliant ?? 'vide'}</span>
          </div>
        `);
      }
      
      if (newVal.operator_comment && newVal.operator_comment !== '') {
        changes.push(`
          <div class="audit-change-item">
            <span style="color: #64748b;">Commentaire:</span>
            <span class="audit-new-value">"${newVal.operator_comment}"</span>
          </div>
        `);
      }
    } else {
      changes.push(`<span class="audit-new-value">${newVal}</span>`);
    }
    
    return changes.length > 0 ? changes.join('') : '<span style="color: #94a3b8;">Pas de changements</span>';
  }
  
  /**
   * Vérifie l'intégrité de la chaîne d'audit
   */
  async verifyIntegrity() {
    const integrityEl = document.getElementById('audit-integrity');
    integrityEl.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Vérification...';
    integrityEl.className = 'value status-unknown';
    
    try {
      const response = await fetch('/api/history/audit/verify');
      const data = await response.json();
      
      if (data.chain_valid) {
        integrityEl.innerHTML = `<i class="fas fa-check-circle"></i> Intègre (${data.total_entries} entrées)`;
        integrityEl.className = 'value status-valid';
      } else {
        integrityEl.innerHTML = `<i class="fas fa-exclamation-triangle"></i> ALERTE: Chaîne brisée #${data.broken_at_sequence}`;
        integrityEl.className = 'value status-invalid';
      }
      
    } catch (error) {
      integrityEl.innerHTML = '<i class="fas fa-times-circle"></i> Erreur de vérification';
      integrityEl.className = 'value status-invalid';
    }
  }
  
  /**
   * Formate une date pour affichage
   */
  formatDate(dateStr) {
    try {
      const date = new Date(dateStr);
      return date.toLocaleDateString('fr-FR', {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
        year: 'numeric'
      });
    } catch (e) {
      return dateStr;
    }
  }
}

// ====================================================================
// INITIALISATION GLOBALE
// ====================================================================
window.AuditViewer = new AuditViewer();

// Initialiser quand le DOM est prêt
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', () => {
    window.AuditViewer.init();
  });
} else {
  window.AuditViewer.init();
}

// Export pour ES6
export { AuditViewer };
