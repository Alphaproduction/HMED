/**
 * 📊 SYSTÈME RAPPORT AIC COMPLET - MODULE ES6
 * Version Dynamique avec Sections Sécurité et Reprise
 * Extension du ProductionDashboard pour générer rapports AIC
 * 
 * @version 4.0.111 - TRS/TRG Corrigés - Exclusion Arrêts Justifiés
 * @date 2025-11-07
 * 
 * v4.0.111 (2025-11-07):
 * - 🔥 CORRECTION CRITIQUE: TRS/TRG excluent maintenant les arrêts justifiés
 * - ✅ Arrêts planifiés (pause, maintenance préventive) n'impactent plus la disponibilité
 * - ✅ Seuls les arrêts NON justifiés comptent dans le calcul TRS
 * - ✅ Calcul cohérent dans tous les graphiques (principal, rapport AIC, KPIs)
 * 
 * v4.0.110 (2025-11-07):
 * - ✅ Section sécurité collapsible avec animation de glissement
 * - ✅ État réduit par défaut (collapsed)
 * - ✅ Bouton toggle avec flèche rotative (▶️ → ▼)
 * - ✅ Transitions CSS fluides (max-height + opacity)
 * - ✅ Préservation données utilisateur lors du toggle
 * - ✅ Design professionnel avec hover effects
 */

// ====================================================================
// PARTIE 1: DONNÉES GLOBALES
// ====================================================================

// État et données du module
export const state = {
  showReworkInReport: localStorage.getItem('showReworkInReport') === 'true' || false,
  reworkData: new Map(),              // Map(hour_team -> quantité)
  securityReports: new Map(),         // Map(fieldId -> {hour, team, issue, action, resolved})
  reworkDetailedData: new Map(),      // Map(fieldId -> {hour, team, quantity, reconditioned, nonCompliant, defect})
  securityFieldCounter: 0,
  reworkFieldCounter: 0
};

  // ====================================================================
  // PARTIE 2: GESTION SÉCURITÉ DYNAMIQUE
  // ====================================================================

  /**
   * Ajouter un champ sécurité dynamiquement
   */
  window.addSecurityField = function() {
    window.securityFieldCounter++;
    const fieldId = `security_${window.securityFieldCounter}_${Date.now()}`;
    
    const container = document.getElementById('securityFieldsContainer');
    if (!container) {
      console.error('❌ Container sécurité non trouvé');
      return;
    }
    
    const fieldHTML = `
      <div id="${fieldId}" style="background: #fef2f2; padding: 16px; border-radius: 8px; border: 2px solid #fca5a5; margin-bottom: 12px; position: relative;">
        <button onclick="removeSecurityField('${fieldId}')" 
                style="position: absolute; top: 8px; right: 8px; background: #dc2626; color: white; border: none; border-radius: 50%; width: 28px; height: 28px; cursor: pointer; font-size: 16px; font-weight: bold; line-height: 1; box-shadow: 0 2px 4px rgba(0,0,0,0.2); transition: all 0.2s;"
                onmouseover="this.style.background='#991b1b'"
                onmouseout="this.style.background='#dc2626'"
                title="Supprimer ce point sécurité">
          ×
        </button>
        
        <div style="display: grid; grid-template-columns: 140px 90px 1fr 1fr 110px; gap: 10px; align-items: center;">
          <div>
            <label style="font-size: 11px; color: #991b1b; font-weight: 600; display: block; margin-bottom: 4px;">Heure</label>
            <input type="text" 
                   class="security-input" 
                   data-field-id="${fieldId}"
                   data-field="hour"
                   placeholder="Ex: 08h-09h"
                   style="width: 100%; padding: 8px; border: 2px solid #dc2626; border-radius: 6px; background: white; font-size: 13px; color: #374151;" />
          </div>
          
          <div>
            <label style="font-size: 11px; color: #991b1b; font-weight: 600; display: block; margin-bottom: 4px;">Équipe</label>
            <select class="security-input" 
                    data-field-id="${fieldId}"
                    data-field="team"
                    style="width: 100%; padding: 8px; border: 2px solid #dc2626; border-radius: 6px; background: white; font-size: 13px; color: #374151; cursor: pointer;">
              <option value="1">Éq. 1</option>
              <option value="2">Éq. 2</option>
            </select>
          </div>
          
          <div>
            <label style="font-size: 11px; color: #991b1b; font-weight: 600; display: block; margin-bottom: 4px;">Problème Sécurité</label>
            <input type="text" 
                   class="security-input" 
                   data-field-id="${fieldId}"
                   data-field="issue"
                   placeholder="Décrire le problème..."
                   style="width: 100%; padding: 8px; border: 2px solid #dc2626; border-radius: 6px; background: white; font-size: 13px; color: #374151;" />
          </div>
          
          <div>
            <label style="font-size: 11px; color: #991b1b; font-weight: 600; display: block; margin-bottom: 4px;">Action Prise</label>
            <input type="text" 
                   class="security-input" 
                   data-field-id="${fieldId}"
                   data-field="action"
                   placeholder="Action corrective..."
                   style="width: 100%; padding: 8px; border: 2px solid #10b981; border-radius: 6px; background: white; font-size: 13px; color: #374151;" />
          </div>
          
          <div>
            <label style="font-size: 11px; color: #991b1b; font-weight: 600; display: block; margin-bottom: 4px;">Résolu ?</label>
            <select class="security-input" 
                    data-field-id="${fieldId}"
                    data-field="resolved"
                    style="width: 100%; padding: 8px; border: 2px solid #dc2626; border-radius: 6px; background: #fee2e2; font-weight: 600; color: #991b1b; cursor: pointer;">
              <option value="false">⚠️ Non</option>
              <option value="true">✅ Oui</option>
            </select>
          </div>
        </div>
      </div>
    `;
    
    container.insertAdjacentHTML('beforeend', fieldHTML);
    attachSecurityInputListeners();
    console.log(`✅ Champ sécurité ajouté: ${fieldId}`);
  };

  /**
   * Supprimer un champ sécurité
   */
  window.removeSecurityField = function(fieldId) {
    const field = document.getElementById(fieldId);
    if (field) {
      // Supprimer les données associées
      window.securityReports.delete(fieldId);
      field.remove();
      console.log(`🗑️ Champ sécurité supprimé: ${fieldId}`);
    }
  };

  /**
   * Sauvegarder rapport sécurité dynamique
   */
  window.saveSecurityReportDynamic = function(fieldId, field, value) {
    let securityData = window.securityReports.get(fieldId) || {
      hour: '',
      team: 1,
      issue: '',
      action: '',
      resolved: false
    };
    
    if (field === 'resolved') {
      securityData.resolved = value === 'true';
    } else if (field === 'team') {
      securityData.team = parseInt(value);
    } else {
      securityData[field] = value;
    }
    
    window.securityReports.set(fieldId, securityData);
    console.log(`✅ Sécurité dynamique sauvegardée: ${fieldId}`, securityData);
  };

  /**
   * 🎯 v4.0.110: Toggle Section Sécurité avec animation de glissement
   */
  window.toggleSecuritySection = function() {
    const content = document.getElementById('securityContent');
    const arrowIcon = document.getElementById('securityArrowIcon');
    
    if (!content || !arrowIcon) {
      console.error('❌ Éléments section sécurité non trouvés');
      return;
    }
    
    const isCollapsed = content.style.maxHeight === '0px' || content.style.maxHeight === '';
    
    if (isCollapsed) {
      // ⬇️ EXPAND: Déplier la section
      content.style.maxHeight = '2000px'; // Hauteur max pour animation fluide
      content.style.opacity = '1';
      arrowIcon.style.transform = 'rotate(90deg)'; // ▼
      console.log('✅ Section sécurité dépliée');
    } else {
      // ⬆️ COLLAPSE: Replier la section
      content.style.maxHeight = '0';
      content.style.opacity = '0';
      arrowIcon.style.transform = 'rotate(0deg)'; // ▶️
      console.log('✅ Section sécurité repliée');
    }
  };

  /**
   * Attacher event listeners aux inputs sécurité
   */
  function attachSecurityInputListeners() {
    const securityInputs = document.querySelectorAll('.security-input');
    console.log(`🔒 Attachement listeners à ${securityInputs.length} inputs sécurité`);
    
    securityInputs.forEach(input => {
      // Supprimer ancien listener si existe
      const newInput = input.cloneNode(true);
      input.parentNode.replaceChild(newInput, input);
      
      newInput.addEventListener('change', function() {
        const fieldId = this.dataset.fieldId;
        const field = this.dataset.field;
        const value = this.value;
        
        console.log(`🔒 Sauvegarde sécurité: ${fieldId} ${field} = ${value}`);
        window.saveSecurityReportDynamic(fieldId, field, value);
      });
    });
  }

  // ====================================================================
  // PARTIE 3: GESTION REPRISE DYNAMIQUE
  // ====================================================================

  /**
   * Ajouter un champ reprise dynamiquement
   */
  window.addReworkField = function() {
    window.reworkFieldCounter++;
    const fieldId = `rework_${window.reworkFieldCounter}_${Date.now()}`;
    
    const container = document.getElementById('reworkFieldsContainer');
    if (!container) {
      console.error('❌ Container reprise non trouvé');
      return;
    }
    
    const fieldHTML = `
      <div id="${fieldId}" style="background: #fffbeb; padding: 16px; border-radius: 8px; border: 2px solid #fcd34d; margin-bottom: 12px; position: relative;">
        <button onclick="removeReworkField('${fieldId}')" 
                style="position: absolute; top: 8px; right: 8px; background: #d97706; color: white; border: none; border-radius: 50%; width: 28px; height: 28px; cursor: pointer; font-size: 16px; font-weight: bold; line-height: 1; box-shadow: 0 2px 4px rgba(0,0,0,0.2); transition: all 0.2s;"
                onmouseover="this.style.background='#92400e'"
                onmouseout="this.style.background='#d97706'"
                title="Supprimer cette reprise">
          ×
        </button>
        
        <div style="display: grid; grid-template-columns: 140px 90px repeat(3, 90px) 1fr; gap: 10px; align-items: center;">
          <div>
            <label style="font-size: 11px; color: #92400e; font-weight: 600; display: block; margin-bottom: 4px;">Heure</label>
            <input type="text" 
                   class="rework-detail-input" 
                   data-field-id="${fieldId}"
                   data-field="hour"
                   placeholder="Ex: 08h-09h"
                   style="width: 100%; padding: 8px; border: 2px solid #f59e0b; border-radius: 6px; background: white; font-size: 13px; color: #374151;" />
          </div>
          
          <div>
            <label style="font-size: 11px; color: #92400e; font-weight: 600; display: block; margin-bottom: 4px;">Équipe</label>
            <select class="rework-detail-input" 
                    data-field-id="${fieldId}"
                    data-field="team"
                    style="width: 100%; padding: 8px; border: 2px solid #f59e0b; border-radius: 6px; background: white; font-size: 13px; color: #374151; cursor: pointer;">
              <option value="1">Éq. 1</option>
              <option value="2">Éq. 2</option>
            </select>
          </div>
          
          <div>
            <label style="font-size: 11px; color: #92400e; font-weight: 600; display: block; margin-bottom: 4px;">Qté à Reprendre</label>
            <input type="number" 
                   class="rework-detail-input" 
                   data-field-id="${fieldId}"
                   data-field="quantity"
                   placeholder="0"
                   min="0"
                   style="width: 100%; padding: 8px; border: 2px solid #f59e0b; border-radius: 6px; background: white; text-align: center; font-weight: 600; color: #d97706;" />
          </div>
          
          <div>
            <label style="font-size: 11px; color: #92400e; font-weight: 600; display: block; margin-bottom: 4px;">Reconditionné</label>
            <input type="number" 
                   class="rework-detail-input" 
                   data-field-id="${fieldId}"
                   data-field="reconditioned"
                   placeholder="0"
                   min="0"
                   style="width: 100%; padding: 8px; border: 2px solid #10b981; border-radius: 6px; background: white; text-align: center; font-weight: 600; color: #059669;" />
          </div>
          
          <div>
            <label style="font-size: 11px; color: #92400e; font-weight: 600; display: block; margin-bottom: 4px;">Non Conforme</label>
            <input type="number" 
                   class="rework-detail-input" 
                   data-field-id="${fieldId}"
                   data-field="nonCompliant"
                   placeholder="0"
                   min="0"
                   style="width: 100%; padding: 8px; border: 2px solid #dc2626; border-radius: 6px; background: white; text-align: center; font-weight: 600; color: #b91c1c;" />
          </div>
          
          <div>
            <label style="font-size: 11px; color: #92400e; font-weight: 600; display: block; margin-bottom: 4px;">Défaut</label>
            <input type="text" 
                   class="rework-detail-input" 
                   data-field-id="${fieldId}"
                   data-field="defect"
                   placeholder="Ex: Étiquette mal collée..."
                   style="width: 100%; padding: 8px; border: 2px solid #6b7280; border-radius: 6px; background: white; font-size: 12px; color: #374151;" />
          </div>
        </div>
      </div>
    `;
    
    container.insertAdjacentHTML('beforeend', fieldHTML);
    attachReworkInputListeners();
    console.log(`✅ Champ reprise ajouté: ${fieldId}`);
  };

  /**
   * Supprimer un champ reprise
   */
  window.removeReworkField = function(fieldId) {
    const field = document.getElementById(fieldId);
    if (field) {
      // Supprimer les données associées
      window.reworkDetailedData.delete(fieldId);
      field.remove();
      console.log(`🗑️ Champ reprise supprimé: ${fieldId}`);
    }
  };

  /**
   * Sauvegarder détail reprise dynamique
   */
  window.saveReworkDetailDynamic = function(fieldId, field, value) {
    let reworkData = window.reworkDetailedData.get(fieldId) || {
      hour: '',
      team: 1,
      quantity: 0,
      reconditioned: 0,
      nonCompliant: 0,
      defect: ''
    };
    
    if (field === 'defect' || field === 'hour') {
      reworkData[field] = value;
    } else if (field === 'team') {
      reworkData.team = parseInt(value);
    } else {
      reworkData[field] = parseInt(value) || 0;
    }
    
    window.reworkDetailedData.set(fieldId, reworkData);
    console.log(`✅ Reprise dynamique sauvegardée: ${fieldId}`, reworkData);
    
    // 🔄 MISE À JOUR EN TEMPS RÉEL des statistiques
    updateReworkStatistics();
  };

  /**
   * 🔄 NOUVEAU: Mettre à jour les statistiques de reprise en temps réel
   */
  function updateReworkStatistics() {
    // Calculer les totaux depuis window.reworkDetailedData
    let totalQuantity = 0;
    let totalReconditioned = 0;
    let totalNonCompliant = 0;
    
    window.reworkDetailedData.forEach(rework => {
      totalQuantity += rework.quantity || 0;
      totalReconditioned += rework.reconditioned || 0;
      totalNonCompliant += rework.nonCompliant || 0;
    });
    
    // Calculer TRQ Final (avec données du tableau principal)
    const productionData = window.dashboard?.getProductionDataForReport() || [];
    let totalCompliant = 0;
    let totalProduced = 0;
    
    productionData.forEach(row => {
      totalCompliant += row.quantityCompliant || 0;
      totalProduced += row.quantityProduced || 0;
    });
    
    const totalFinalGood = totalCompliant + totalReconditioned - totalNonCompliant;
    const trqWithRework = totalProduced > 0 ? ((totalFinalGood / totalProduced) * 100).toFixed(1) : 0;
    
    // Mettre à jour les éléments HTML
    const quantityEl = document.getElementById('rework-stat-quantity');
    const reconditionedEl = document.getElementById('rework-stat-reconditioned');
    const nonCompliantEl = document.getElementById('rework-stat-noncompliant');
    const trqFinalEl = document.getElementById('rework-stat-trq');
    
    if (quantityEl) quantityEl.textContent = totalQuantity.toLocaleString();
    if (reconditionedEl) reconditionedEl.textContent = totalReconditioned.toLocaleString();
    if (nonCompliantEl) nonCompliantEl.textContent = totalNonCompliant.toLocaleString();
    if (trqFinalEl) trqFinalEl.textContent = trqWithRework + '%';
    
    console.log(`📊 Statistiques reprise mises à jour: Qté=${totalQuantity}, Recondit=${totalReconditioned}, NonConf=${totalNonCompliant}, TRQ=${trqWithRework}%`);
  }

  /**
   * Attacher event listeners aux inputs reprise
   */
  function attachReworkInputListeners() {
    const reworkInputs = document.querySelectorAll('.rework-detail-input');
    console.log(`📝 Attachement listeners à ${reworkInputs.length} inputs reprise`);
    
    reworkInputs.forEach(input => {
      // Supprimer ancien listener si existe
      const newInput = input.cloneNode(true);
      input.parentNode.replaceChild(newInput, input);
      
      // 🔄 Utiliser 'input' pour mise à jour EN TEMPS RÉEL (pendant la frappe)
      newInput.addEventListener('input', function() {
        const fieldId = this.dataset.fieldId;
        const field = this.dataset.field;
        const value = this.value;
        
        console.log(`💾 Sauvegarde reprise temps réel: ${fieldId} ${field} = ${value}`);
        window.saveReworkDetailDynamic(fieldId, field, value);
      });
    });
  }

  // ====================================================================
  // PARTIE 3.5: AMÉLIORATION CONTINUE
  // ====================================================================

  /**
   * Initialiser les données d'amélioration continue
   */
  if (!window.continuousImprovementData) {
    window.continuousImprovementData = new Map();
  }
  if (typeof window.improvementFieldCounter === 'undefined') {
    window.improvementFieldCounter = 0;
  }

  /**
   * Ajouter un champ d'amélioration continue
   */
  window.addContinuousImprovement = function() {
    window.improvementFieldCounter++;
    const fieldId = `improvement_${window.improvementFieldCounter}_${Date.now()}`;
    
    const container = document.getElementById('continuousImprovementContainer');
    if (!container) {
      console.error('❌ Container amélioration continue non trouvé');
      return;
    }
    
    const fieldHTML = `
      <div id="${fieldId}" style="background: #eff6ff; padding: 16px; border-radius: 8px; border: 2px solid #93c5fd; margin-bottom: 16px; position: relative;">
        <button onclick="removeContinuousImprovement('${fieldId}')" 
                style="position: absolute; top: 8px; right: 8px; background: #3b82f6; color: white; border: none; border-radius: 50%; width: 28px; height: 28px; cursor: pointer; font-size: 16px; font-weight: bold; line-height: 1; box-shadow: 0 2px 4px rgba(0,0,0,0.2); transition: all 0.2s;"
                onmouseover="this.style.background='#2563eb'"
                onmouseout="this.style.background='#3b82f6'"
                title="Supprimer cette amélioration">
          ×
        </button>
        
        <div style="display: grid; grid-template-columns: 1fr; gap: 12px;">
          <div>
            <label style="font-size: 12px; color: #1e40af; font-weight: 600; display: block; margin-bottom: 6px;">
              <i class="fas fa-user" style="color: #3b82f6;"></i> Nom de l'Opérateur
            </label>
            <input type="text" 
                   class="improvement-input" 
                   data-field-id="${fieldId}"
                   data-field="operatorName"
                   placeholder="Votre nom et prénom..."
                   style="width: 100%; padding: 10px; border: 2px solid #3b82f6; border-radius: 6px; background: white; font-size: 13px; color: #374151; font-family: inherit;" />
          </div>
          
          <div>
            <label style="font-size: 12px; color: #1e40af; font-weight: 600; display: block; margin-bottom: 6px;">
              <i class="fas fa-exclamation-circle" style="color: #ef4444;"></i> Problème Constaté
            </label>
            <textarea 
                   class="improvement-input" 
                   data-field-id="${fieldId}"
                   data-field="problem"
                   placeholder="Décrivez le problème rencontré..."
                   rows="2"
                   style="width: 100%; padding: 10px; border: 2px solid #3b82f6; border-radius: 6px; background: white; font-size: 13px; color: #374151; resize: vertical; font-family: inherit;"></textarea>
          </div>
          
          <div>
            <label style="font-size: 12px; color: #1e40af; font-weight: 600; display: block; margin-bottom: 6px;">
              <i class="fas fa-chart-line" style="color: #f59e0b;"></i> Impact du Problème
            </label>
            <textarea 
                   class="improvement-input" 
                   data-field-id="${fieldId}"
                   data-field="impact"
                   placeholder="Quel est l'impact (production, qualité, sécurité, temps)..."
                   rows="2"
                   style="width: 100%; padding: 10px; border: 2px solid #3b82f6; border-radius: 6px; background: white; font-size: 13px; color: #374151; resize: vertical; font-family: inherit;"></textarea>
          </div>
          
          <div>
            <label style="font-size: 12px; color: #1e40af; font-weight: 600; display: block; margin-bottom: 6px;">
              <i class="fas fa-lightbulb" style="color: #10b981;"></i> Solution Proposée
            </label>
            <textarea 
                   class="improvement-input" 
                   data-field-id="${fieldId}"
                   data-field="solution"
                   placeholder="Quelle solution proposez-vous..."
                   rows="2"
                   style="width: 100%; padding: 10px; border: 2px solid #3b82f6; border-radius: 6px; background: white; font-size: 13px; color: #374151; resize: vertical; font-family: inherit;"></textarea>
          </div>
          
          <div>
            <label style="font-size: 12px; color: #1e40af; font-weight: 600; display: block; margin-bottom: 6px;">
              <i class="fas fa-trophy" style="color: #8b5cf6;"></i> Bénéfices Attendus
            </label>
            <textarea 
                   class="improvement-input" 
                   data-field-id="${fieldId}"
                   data-field="benefits"
                   placeholder="Quels sont les bénéfices attendus (gain temps, amélioration qualité, réduction coûts)..."
                   rows="2"
                   style="width: 100%; padding: 10px; border: 2px solid #3b82f6; border-radius: 6px; background: white; font-size: 13px; color: #374151; resize: vertical; font-family: inherit;"></textarea>
          </div>
        </div>
      </div>
    `;
    
    container.insertAdjacentHTML('beforeend', fieldHTML);
    attachImprovementInputListeners();
    console.log(`✅ Champ amélioration continue ajouté: ${fieldId}`);
  };

  /**
   * Supprimer un champ d'amélioration continue
   */
  window.removeContinuousImprovement = function(fieldId) {
    const field = document.getElementById(fieldId);
    if (field) {
      window.continuousImprovementData.delete(fieldId);
      field.remove();
      console.log(`🗑️ Champ amélioration continue supprimé: ${fieldId}`);
    }
  };

  /**
   * Sauvegarder amélioration continue
   */
  window.saveImprovementData = function(fieldId, field, value) {
    let improvementData = window.continuousImprovementData.get(fieldId) || {
      operatorName: '',
      problem: '',
      impact: '',
      solution: '',
      benefits: ''
    };
    
    improvementData[field] = value;
    window.continuousImprovementData.set(fieldId, improvementData);
    
    console.log(`💾 Amélioration continue sauvegardée: ${fieldId} - ${field}:`, value.substring(0, 50));
  };

  /**
   * Attacher event listeners aux inputs amélioration continue
   */
  function attachImprovementInputListeners() {
    const improvementInputs = document.querySelectorAll('.improvement-input');
    console.log(`📝 Attachement listeners à ${improvementInputs.length} inputs amélioration`);
    
    improvementInputs.forEach(input => {
      const newInput = input.cloneNode(true);
      input.parentNode.replaceChild(newInput, input);
      
      newInput.addEventListener('input', function() {
        const fieldId = this.dataset.fieldId;
        const field = this.dataset.field;
        const value = this.value;
        
        console.log(`💾 Sauvegarde amélioration temps réel: ${fieldId} ${field}`);
        window.saveImprovementData(fieldId, field, value);
      });
    });
  }

  // ====================================================================
  // PARTIE 4: TOGGLE REPRISE
  // ====================================================================

  /**
   * Toggle affichage colonne Reprise DANS LE RAPPORT AIC
   */
  window.toggleReworkInReport = async function() {
    window.showReworkInReport = !window.showReworkInReport;
    localStorage.setItem('showReworkInReport', window.showReworkInReport);
    
    // Régénérer le rapport avec/sans section reprise
    if (window.dashboard) {
      await window.dashboard.generateAICReport();
    }
    
    console.log('🔄 Section Reprise dans rapport:', window.showReworkInReport ? 'VISIBLE' : 'MASQUÉE');
  };

  // ====================================================================
  // PARTIE 5: RÉCUPÉRATION DONNÉES PRODUCTION
  // ====================================================================

  /**
   * ✅ FONCTION D'ATTACHEMENT DES MÉTHODES PROTOTYPE
   * Cette fonction attache toutes les méthodes au ProductionDashboard.prototype
   * Elle doit être appelée APRÈS que ProductionDashboard soit disponible
   */
  function attachPrototypeMethods() {
    if (!window.ProductionDashboard) {
      console.error('❌ [attachPrototypeMethods] ProductionDashboard non disponible');
      return false;
    }
    
    console.log('📎 [attachPrototypeMethods] Attachement des 9 méthodes au prototype...');

  /**
   * Récupérer toutes les données de production pour le rapport
   */
  window.window.ProductionDashboard.prototype.getProductionDataForReport = function() {
    const data = [];
    const table = document.getElementById('productionTableBody');
    
    if (!table) return data;
    
    const rows = table.querySelectorAll('tr');
    rows.forEach(row => {
      const hourInput = row.querySelector('[data-field="quantity_produced"]');
      if (!hourInput) return;
      
      const hour = hourInput.dataset.id?.split('_')[0] || row.dataset.hour;
      const team = parseInt(row.dataset.team) || 1;
      
      const quantityProduced = parseInt(row.querySelector('[data-field="quantity_produced"]')?.value) || 0;
      const quantityCompliant = parseInt(row.querySelector('[data-field="quantity_compliant"]')?.value) || 0;
      const rejects = quantityProduced - quantityCompliant;
      const comment = row.querySelector('[data-field="operator_comment"]')?.value || '';
      
      // Récupérer arrêt TEMPS RÉEL depuis le div .downtime-display
      let downtime = 0;
      const downtimeDiv = row.querySelector('.downtime-display');
      
      if (downtimeDiv) {
        // Extraire le texte contenant les minutes (ex: "15m", "30m", "OK")
        const downtimeText = downtimeDiv.textContent.trim();
        
        // Si c'est "OK" ou "Pause", downtime = 0 ou spécial
        if (downtimeText.includes('OK')) {
          downtime = 0;
        } else if (downtimeText.includes('Pause')) {
          // Pause = 60 min mais on peut ignorer pour le calcul
          downtime = 60;
        } else {
          // Extraire le nombre (ex: "15m" → 15)
          const match = downtimeText.match(/(\d+)m/);
          if (match) {
            downtime = parseFloat(match[1]) || 0;
          }
        }
      }
      
      // Récupérer justification arrêt
      const key = `${hour}_${team}`;
      const justification = this.justifiedDowntimes?.get(key);
      
      data.push({
        hour,
        team,
        quantityProduced,
        quantityCompliant,
        rejects,
        downtime,
        comment,
        justification
      });
    });
    
    return data;
  };

  /**
   * Calculer les KPIs pour le rapport
   */
  window.ProductionDashboard.prototype.calculateReportKPIs = function(productionData) {
    let totalProduced = 0;
    let totalCompliant = 0;
    let totalRejects = 0;
    let totalDowntime = 0;
    let totalObjective = 0;
    
    // Calcul depuis les données dynamiques
    let totalReworkQuantity = 0;
    let totalReworkReconditioned = 0;
    let totalReworkNonCompliant = 0;
    
    window.reworkDetailedData.forEach(rework => {
      totalReworkQuantity += rework.quantity || 0;
      totalReworkReconditioned += rework.reconditioned || 0;
      totalReworkNonCompliant += rework.nonCompliant || 0;
    });
    
    // ⬇️ CORRECTION BUG RAPPORT AIC - Utiliser objectif horaire actuel depuis input
    const currentHourlyTarget = this.getCurrentHourlyTarget();
    console.log(`📊 [calculateReportKPIs] Utilisation de l'objectif actuel: ${currentHourlyTarget}`);
    // ⬆️ FIN CORRECTION
    
    productionData.forEach(row => {
      totalProduced += row.quantityProduced;
      totalCompliant += row.quantityCompliant;
      totalRejects += row.rejects;
      totalDowntime += row.downtime;
      
      // ⬇️ CORRECTION BUG - Utiliser objectif dynamique au lieu de 2400 hardcodé
      // Objectif: currentHourlyTarget/h sauf pauses (currentHourlyTarget/2)
      const isBreakTime = (row.hour === '12h-13h' || row.hour === '00h-01h');
      totalObjective += isBreakTime ? Math.round(currentHourlyTarget / 2) : currentHourlyTarget;
      // ⬆️ FIN CORRECTION
    });
    
    // Calcul TRS (Taux Rendement Synthétique)
    const trs = totalObjective > 0 ? ((totalCompliant / totalObjective) * 100).toFixed(1) : 0;
    
    // Calcul TRG (Taux Rendement Global) - temps disponible
    const totalMinutes = productionData.length * 60;
    const availableMinutes = totalMinutes - totalDowntime;
    const trg = totalMinutes > 0 ? ((availableMinutes / totalMinutes) * 100).toFixed(1) : 0;
    
    // Calcul TRQ (Taux Rendement Qualité)
    const trq = totalProduced > 0 ? ((totalCompliant / totalProduced) * 100).toFixed(1) : 0;
    
    // TRQ avec reprise
    const totalFinalGood = totalCompliant + totalReworkReconditioned - totalReworkNonCompliant;
    const trqWithRework = totalProduced > 0 ? ((totalFinalGood / totalProduced) * 100).toFixed(1) : 0;
    
    return {
      totalProduced,
      totalCompliant,
      totalRejects,
      totalDowntime: Math.round(totalDowntime),
      totalReworkQuantity,
      totalReworkReconditioned,
      totalReworkNonCompliant,
      totalObjective,
      trs: parseFloat(trs),
      trg: parseFloat(trg),
      trq: parseFloat(trq),
      trqWithRework: parseFloat(trqWithRework),
      performance: totalObjective > 0 ? ((totalProduced / totalObjective) * 100).toFixed(1) : 0
    };
  };

  // ====================================================================
  // PARTIE 6: GÉNÉRATION HTML RAPPORT
  // ====================================================================

  /**
   * Générer le contenu HTML du rapport AIC
   */
  window.ProductionDashboard.prototype.generateReportContent = async function() {
    // 🔍 Utiliser collectReportData() pour obtenir downtimes avec justifications DEPUIS LA DB
    const reportData = await this.collectReportData();
    console.log('📊 [generateReportContent] Données rapport collectées:', reportData.downtimes.length, 'arrêts');
    
    const productionData = this.getProductionDataForReport();
    const kpis = this.calculateReportKPIs(productionData);
    
    // Récupérer infos production
    const productName = document.getElementById('productName')?.value || 'Non spécifié';
    const productCode = document.getElementById('productCode')?.value || 'N/A';
    const fabricationOrder = this.currentFabricationOrder || 'N/A';
    const batchNumber = this.currentBatchNumber || 'N/A';
    
    // 🎯 Top 3 arrêts les plus impactants (depuis collectReportData qui inclut justifications)
    const top3Downtimes = reportData.downtimes.slice(0, 3);
    console.log('🔝 [generateReportContent] Top 3 arrêts:', top3Downtimes.map(d => ({
      hour: d.hour,
      team: d.team_number,
      minutes: d.downtime_minutes,
      justifications: d.justifications?.length || 0
    })));
    
    // Filtrer les arrêts justifiés (pour la section actuelle)
    const justifiedDowntimes = productionData
      .filter(row => row.justification && row.downtime > 0)
      .map(row => ({
        hour: row.hour,
        team: `Équipe ${row.team}`,
        downtime: row.downtime,
        category: row.justification.category,
        cause: row.justification.cause,
        solution: row.justification.aiSolution || 'En attente'
      }));
    
    // Compter problèmes sécurité
    const securityCount = window.securityReports.size;
    const unresolvedSecurity = Array.from(window.securityReports.values()).filter(s => !s.resolved).length;
    
    // Générer HTML
    const html = `
      <div class="report-container" style="font-family: Arial, sans-serif; color: #1f2937;">
        
        <!-- BOUTON TOGGLE REPRISE EN HAUT DU RAPPORT -->
        <div style="margin-bottom: 20px; text-align: right;">
          <button onclick="toggleReworkInReport()" 
                  style="background: ${window.showReworkInReport ? 'linear-gradient(135deg, #10b981 0%, #059669 100%)' : 'linear-gradient(135deg, #6b7280 0%, #4b5563 100%)'}; 
                         color: white; 
                         padding: 12px 24px; 
                         border-radius: 8px; 
                         border: none; 
                         cursor: pointer; 
                         font-weight: 600; 
                         box-shadow: 0 2px 4px rgba(0,0,0,0.1); 
                         transition: all 0.3s;">
            <i class="fas ${window.showReworkInReport ? 'fa-toggle-on' : 'fa-toggle-off'}" style="margin-right: 8px;"></i>
            <span>${window.showReworkInReport ? 'Masquer Reprise' : 'Afficher Reprise'}</span>
          </button>
        </div>

        <!-- EN-TÊTE RAPPORT -->
        <div style="background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: white; padding: 24px; border-radius: 12px; margin-bottom: 24px;">
          <div style="display: flex; justify-content: space-between; align-items: center;">
            <div>
              <h1 style="font-size: 28px; font-weight: bold; margin: 0 0 8px 0;">
                📊 Rapport AIC - Animation à Intervalle Court
              </h1>
              <p style="opacity: 0.9; margin: 0;">Date: ${this.currentDate}</p>
            </div>
            <div style="text-align: right;">
              <div style="background: rgba(255,255,255,0.2); padding: 12px; border-radius: 8px;">
                <div style="font-size: 14px; opacity: 0.9;">Produit</div>
                <div style="font-size: 18px; font-weight: bold;">${productName}</div>
                <div style="font-size: 12px; opacity: 0.8;">Code: ${productCode}</div>
              </div>
            </div>
          </div>
        </div>

        <!-- ⚠️ SECTION SÉCURITÉ COLLAPSIBLE (v4.0.110) - État réduit par défaut -->
        <div class="report-section" style="background: linear-gradient(135deg, ${unresolvedSecurity > 0 ? '#fee2e2 0%, #fecaca 100%' : '#d1fae5 0%, #a7f3d0 100%'}); 
                    padding: 20px; 
                    border-radius: 12px; 
                    box-shadow: 0 4px 6px rgba(${unresolvedSecurity > 0 ? '220,38,38' : '16,185,129'},0.3); 
                    margin-bottom: 24px; 
                    border: 3px solid ${unresolvedSecurity > 0 ? '#dc2626' : '#10b981'};">
          
          <!-- Titre avec bouton toggle -->
          <h2 style="font-size: 22px; 
                     font-weight: bold; 
                     color: ${unresolvedSecurity > 0 ? '#991b1b' : '#065f46'}; 
                     margin: 0 0 16px 0; 
                     display: flex; 
                     justify-content: space-between; 
                     align-items: center;
                     cursor: pointer;"
              onclick="toggleSecuritySection()">
            <span>
              <i class="fas ${unresolvedSecurity > 0 ? 'fa-exclamation-triangle' : 'fa-shield-alt'}" 
                 style="color: ${unresolvedSecurity > 0 ? '#dc2626' : '#10b981'}; ${unresolvedSecurity > 0 ? 'animation: blink 1s infinite;' : ''}"></i> 
              POINTS SÉCURITÉ PAR OPÉRATEUR (${securityCount} problème${securityCount > 1 ? 's' : ''} signalé${securityCount > 1 ? 's' : ''})
            </span>
            
            <!-- Bouton toggle avec flèche -->
            <button id="securityToggleBtn"
                    style="background: ${unresolvedSecurity > 0 ? '#dc2626' : '#10b981'}; 
                           color: white; 
                           border: none; 
                           border-radius: 8px; 
                           width: 40px; 
                           height: 40px; 
                           cursor: pointer; 
                           display: flex; 
                           align-items: center; 
                           justify-content: center;
                           font-size: 18px;
                           transition: all 0.3s ease;
                           box-shadow: 0 2px 4px rgba(0,0,0,0.2);"
                    onmouseover="this.style.transform='scale(1.1)'"
                    onmouseout="this.style.transform='scale(1)'">
              <i id="securityArrowIcon" class="fas fa-chevron-right" style="transition: transform 0.3s ease;"></i>
            </button>
          </h2>
          
          <!-- Conteneur collapsible avec animation de glissement -->
          <div id="securityContent" 
               style="max-height: 0; 
                      overflow: hidden; 
                      transition: max-height 0.4s ease-in-out;
                      opacity: 0;
                      transition: max-height 0.4s ease-in-out, opacity 0.3s ease;">
            <!-- Saisie Dynamique Sécurité -->
            <div style="background: white; padding: 16px; border-radius: 8px; margin-top: 16px;">
              <h3 style="font-size: 16px; font-weight: bold; color: #991b1b; margin: 0 0 12px 0;">
                📝 Renseignement Sécurité (Ajouter selon besoin)
              </h3>
              
              <div id="securityFieldsContainer">
                <!-- Les champs seront ajoutés dynamiquement ici -->
              </div>
              
              <button onclick="addSecurityField()" 
                      style="background: linear-gradient(135deg, #dc2626 0%, #991b1b 100%); 
                             color: white; 
                             padding: 12px 24px; 
                             border-radius: 8px; 
                             border: none; 
                             cursor: pointer; 
                             font-weight: 600; 
                             box-shadow: 0 2px 4px rgba(0,0,0,0.2); 
                             transition: all 0.3s; 
                             width: 100%; 
                             margin-top: 12px;"
                      onmouseover="this.style.transform='translateY(-2px)'; this.style.boxShadow='0 4px 8px rgba(0,0,0,0.3)'"
                      onmouseout="this.style.transform='translateY(0)'; this.style.boxShadow='0 2px 4px rgba(0,0,0,0.2)'">
                <i class="fas fa-plus-circle" style="margin-right: 8px;"></i>
                Ajouter un Point Sécurité
              </button>
              
              <p style="margin-top: 12px; font-size: 12px; color: #6b7280; font-style: italic;">
                💡 Conseil: Ajoutez uniquement les problèmes de sécurité rencontrés pour une traçabilité efficace
              </p>
            </div>
          </div>
        </div>

        <!-- INFORMATIONS PRODUCTION -->
        <div class="report-section" style="background: #f3f4f6; padding: 20px; border-radius: 12px; margin-bottom: 24px;">
          <h2 style="font-size: 20px; font-weight: bold; color: #374151; margin: 0 0 16px 0;">
            <i class="fas fa-industry"></i> Informations Production
          </h2>
          <div style="display: grid; grid-template-columns: repeat(2, 1fr); gap: 16px;">
            <div style="background: white; padding: 16px; border-radius: 8px; box-shadow: 0 1px 3px rgba(0,0,0,0.1);">
              <div style="font-size: 12px; color: #6b7280; margin-bottom: 4px;">📋 Ordre de Fabrication</div>
              <div style="font-size: 18px; font-weight: bold; color: #1f2937;">${fabricationOrder}</div>
            </div>
            <div style="background: white; padding: 16px; border-radius: 8px; box-shadow: 0 1px 3px rgba(0,0,0,0.1);">
              <div style="font-size: 12px; color: #6b7280; margin-bottom: 4px;">🏷️ Numéro de Lot</div>
              <div style="font-size: 18px; font-weight: bold; color: #1f2937;">${batchNumber}</div>
            </div>
          </div>
        </div>

        <!-- KPIs -->
        <div class="report-section" style="margin-bottom: 24px;">
          <h2 style="font-size: 20px; font-weight: bold; color: #374151; margin: 0 0 16px 0;">
            <i class="fas fa-chart-line"></i> Indicateurs de Performance
          </h2>
          <div style="display: grid; grid-template-columns: repeat(3, 1fr); gap: 16px;">
            <div style="background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: white; padding: 20px; border-radius: 12px; box-shadow: 0 4px 6px rgba(0,0,0,0.1);">
              <div style="font-size: 14px; opacity: 0.9; margin-bottom: 8px;">📊 TRS - Rendement Synthétique</div>
              <div style="font-size: 36px; font-weight: bold;">${kpis.trs}%</div>
              <div style="font-size: 12px; opacity: 0.8; margin-top: 4px;">Objectif: ≥ 85%</div>
            </div>
            <div style="background: linear-gradient(135deg, #f093fb 0%, #f5576c 100%); color: white; padding: 20px; border-radius: 12px; box-shadow: 0 4px 6px rgba(0,0,0,0.1);">
              <div style="font-size: 14px; opacity: 0.9; margin-bottom: 8px;">⏱️ TRG - Rendement Global</div>
              <div style="font-size: 36px; font-weight: bold;">${kpis.trg}%</div>
              <div style="font-size: 12px; opacity: 0.8; margin-top: 4px;">Temps disponible</div>
            </div>
            <div style="background: linear-gradient(135deg, #4facfe 0%, #00f2fe 100%); color: white; padding: 20px; border-radius: 12px; box-shadow: 0 4px 6px rgba(0,0,0,0.1);">
              <div style="font-size: 14px; opacity: 0.9; margin-bottom: 8px;">✅ TRQ - Rendement Qualité</div>
              <div style="font-size: 36px; font-weight: bold;">${kpis.trq}%</div>
              <div style="font-size: 12px; opacity: 0.8; margin-top: 4px;">
                ${window.showReworkInReport && kpis.totalReworkQuantity > 0 ? `Avec reprise: ${kpis.trqWithRework}%` : 'Conformité'}
              </div>
            </div>
          </div>
        </div>

        <!-- RÉSUMÉ PRODUCTION -->
        <div class="report-section" style="background: white; padding: 20px; border-radius: 12px; box-shadow: 0 2px 4px rgba(0,0,0,0.1); margin-bottom: 24px;">
          <h2 style="font-size: 20px; font-weight: bold; color: #374151; margin: 0 0 16px 0;">
            <i class="fas fa-calculator"></i> Résumé Production
          </h2>
          <div style="display: grid; grid-template-columns: repeat(3, 1fr); gap: 16px;">
            <div style="text-align: center; padding: 16px; background: #f9fafb; border-radius: 8px;">
              <div style="font-size: 14px; color: #6b7280; margin-bottom: 8px;">🎯 Objectif</div>
              <div style="font-size: 28px; font-weight: bold; color: #1f2937;">${kpis.totalObjective.toLocaleString()}</div>
            </div>
            <div style="text-align: center; padding: 16px; background: #f9fafb; border-radius: 8px;">
              <div style="font-size: 14px; color: #6b7280; margin-bottom: 8px;">🏭 Produite</div>
              <div style="font-size: 28px; font-weight: bold; color: ${kpis.totalProduced >= kpis.totalObjective ? '#10b981' : '#f59e0b'};">${kpis.totalProduced.toLocaleString()}</div>
            </div>
            <div style="text-align: center; padding: 16px; background: #f9fafb; border-radius: 8px;">
              <div style="font-size: 14px; color: #6b7280; margin-bottom: 8px;">✅ Conforme</div>
              <div style="font-size: 28px; font-weight: bold; color: #10b981;">${kpis.totalCompliant.toLocaleString()}</div>
            </div>
            <div style="text-align: center; padding: 16px; background: #fee2e2; border-radius: 8px;">
              <div style="font-size: 14px; color: #991b1b; margin-bottom: 8px;">❌ Rebuts</div>
              <div style="font-size: 28px; font-weight: bold; color: #dc2626;">${kpis.totalRejects.toLocaleString()}</div>
            </div>
            <div style="text-align: center; padding: 16px; background: #fef3c7; border-radius: 8px;">
              <div style="font-size: 14px; color: #92400e; margin-bottom: 8px;">⏸️ Arrêts</div>
              <div style="font-size: 28px; font-weight: bold; color: #d97706;">${kpis.totalDowntime} min</div>
            </div>
            <div style="text-align: center; padding: 16px; background: #e0e7ff; border-radius: 8px;">
              <div style="font-size: 14px; color: #3730a3; margin-bottom: 8px;">⚡ Performance</div>
              <div style="font-size: 28px; font-weight: bold; color: #4f46e5;">${kpis.performance}%</div>
            </div>
          </div>
        </div>

        ${top3Downtimes.length > 0 ? `
        <!-- 🔴 3 ARRÊTS LES PLUS IMPACTANTS - v4.0.109 Design Compact Pro -->
        <div class="report-section page-break-after" style="margin-bottom: 24px;">
          <h2 style="font-size: 18px; font-weight: bold; color: #991b1b; margin: 0 0 16px 0; display: flex; align-items: center; gap: 10px;">
            <i class="fas fa-exclamation-circle" style="color: #dc2626; font-size: 20px;"></i> 
            3 Arrêts les Plus Impactants
          </h2>
          
          <!-- Grille Horizontale Compacte -->
          <div style="display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px;">
            ${top3Downtimes.map((downtime, index) => {
              const rankColors = ['#dc2626', '#ea580c', '#f59e0b'];
              const rankGradients = [
                'linear-gradient(135deg, #fee2e2 0%, #fecaca 100%)',
                'linear-gradient(135deg, #ffedd5 0%, #fed7aa 100%)',
                'linear-gradient(135deg, #fef3c7 0%, #fde68a 100%)'
              ];
              const rankIcons = ['🥇', '🥈', '🥉'];
              
              return `
              <!-- Carte Arrêt ${index + 1} - Design Compact -->
              <div style="background: ${rankGradients[index]}; border-radius: 12px; padding: 16px; box-shadow: 0 2px 8px rgba(0,0,0,0.1); border: 2px solid ${rankColors[index]}; position: relative; overflow: hidden;">
                
                <!-- Badge Rang -->
                <div style="position: absolute; top: -8px; right: -8px; width: 48px; height: 48px; background: ${rankColors[index]}; border-radius: 50%; display: flex; align-items: center; justify-content: center; box-shadow: 0 2px 6px rgba(0,0,0,0.2); transform: rotate(12deg);">
                  <span style="font-size: 24px; transform: rotate(-12deg);">${rankIcons[index]}</span>
                </div>
                
                <!-- En-tête Compact -->
                <div style="margin-bottom: 12px;">
                  <div style="font-size: 16px; font-weight: bold; color: #1f2937; margin-bottom: 4px;">
                    ${downtime.hour}
                  </div>
                  <div style="display: flex; align-items: center; justify-content: space-between;">
                    <span style="font-size: 13px; color: #6b7280; font-weight: 500;">
                      <i class="fas fa-users" style="font-size: 11px;"></i> Équipe ${downtime.team_number}
                    </span>
                    <div style="background: ${rankColors[index]}; color: white; padding: 4px 12px; border-radius: 20px; font-weight: bold; font-size: 14px;">
                      ${Math.round(downtime.downtime_minutes)} min
                    </div>
                  </div>
                </div>
                
                <!-- Justifications Compactes -->
                ${downtime.justifications && downtime.justifications.length > 0 ? `
                  <div style="background: white; border-radius: 8px; padding: 10px; font-size: 11px;">
                    <div style="font-weight: 600; color: #374151; margin-bottom: 6px; font-size: 12px;">
                      <i class="fas fa-clipboard-list" style="color: #3b82f6; font-size: 10px;"></i> Justifications
                    </div>
                    ${downtime.justifications.map(just => `
                      <div style="background: #f9fafb; padding: 6px 8px; border-radius: 6px; margin-bottom: 4px; border-left: 2px solid ${
                        just.category === 'Panne Machine' ? '#dc2626' : 
                        just.category === 'Manque Matière' ? '#f59e0b' : 
                        just.category === 'Problème Qualité' ? '#ea580c' : 
                        just.category === 'Changement Série' ? '#3b82f6' : 
                        '#6b7280'
                      };">
                        <div style="display: flex; align-items: center; justify-content: space-between; gap: 6px; margin-bottom: 3px;">
                          ${just.equipment ? `
                            <span style="font-weight: 600; color: #1f2937; font-size: 11px;">
                              <i class="fas fa-cogs" style="font-size: 9px; color: #6b7280;"></i> ${just.equipment}
                            </span>
                          ` : ''}
                          <span style="background: #1f2937; color: white; padding: 2px 6px; border-radius: 8px; font-weight: bold; font-size: 10px;">
                            ${Math.round(just.duration)}m
                          </span>
                        </div>
                        <div style="color: #6b7280; font-size: 10px; line-height: 1.3;">
                          ${just.cause}
                        </div>
                        ${just.aiSolution ? `
                          <div style="background: #f0fdf4; padding: 4px 6px; border-radius: 4px; margin-top: 3px; font-size: 10px; color: #065f46;">
                            <i class="fas fa-lightbulb" style="font-size: 9px; color: #10b981;"></i> ${just.aiSolution}
                          </div>
                        ` : ''}
                      </div>
                    `).join('')}
                  </div>
                ` : `
                  <div style="background: white; border-radius: 8px; padding: 8px; text-align: center; font-size: 11px; color: #92400e;">
                    <i class="fas fa-info-circle" style="font-size: 10px;"></i> Aucune justification
                  </div>
                `}
              </div>
              `;
            }).join('')}
          </div>
        </div>
        ` : ''}

        <!-- GRAPHIQUE ÉVOLUTION PRODUCTION + TRS/TRG -->
        <div class="report-section page-break-before" style="background: white; padding: 20px; border-radius: 12px; box-shadow: 0 2px 4px rgba(0,0,0,0.1); margin-bottom: 24px;">
          <h2 style="font-size: 20px; font-weight: bold; color: #374151; margin: 0 0 16px 0;">
            <i class="fas fa-chart-line"></i> Évolution Production + TRS/TRG
          </h2>
          <div style="position: relative; height: 400px;">
            <canvas id="reportProductionChart"></canvas>
          </div>
          <div style="margin-top: 16px; padding: 12px; background: #f3f4f6; border-radius: 8px; font-size: 13px; color: #6b7280;">
            <i class="fas fa-info-circle" style="color: #3b82f6;"></i>
            <strong>Légende:</strong> Production (quantité produite), Conformes (unités conformes), Objectif (objectif horaire), Arrêts (minutes d'arrêt), TRS (Taux Rendement Synthétique), TRG (Taux Rendement Global)
          </div>
        </div>

        <!-- SECTION AMÉLIORATION CONTINUE (OPTIONNELLE) -->
        <div class="report-section" style="background: linear-gradient(135deg, #dbeafe 0%, #bfdbfe 100%); 
                    padding: 20px; 
                    border-radius: 12px; 
                    box-shadow: 0 4px 6px rgba(59,130,246,0.3); 
                    margin-bottom: 24px; 
                    border: 2px solid #3b82f6;">
          <h2 style="font-size: 22px; font-weight: bold; color: #1e40af; margin: 0 0 16px 0;">
            <i class="fas fa-lightbulb" style="color: #3b82f6;"></i> 
            Amélioration Continue
          </h2>
          
          <div style="background: white; padding: 16px; border-radius: 8px; margin-bottom: 16px;">
            <p style="font-size: 14px; color: #6b7280; margin: 0 0 12px 0;">
              <i class="fas fa-info-circle" style="color: #3b82f6;"></i>
              Utilisez cet outil pour documenter les problèmes rencontrés et proposer des améliorations.
            </p>
          </div>
          
          <div id="continuousImprovementContainer">
            <!-- Les améliorations seront ajoutées dynamiquement ici -->
          </div>
          
          <button onclick="addContinuousImprovement()" 
                  style="background: linear-gradient(135deg, #3b82f6 0%, #2563eb 100%); 
                         color: white; 
                         padding: 12px 24px; 
                         border-radius: 8px; 
                         border: none; 
                         cursor: pointer; 
                         font-weight: 600; 
                         box-shadow: 0 2px 4px rgba(0,0,0,0.2); 
                         transition: all 0.3s; 
                         width: 100%; 
                         margin-top: 12px;"
                  onmouseover="this.style.transform='translateY(-2px)'; this.style.boxShadow='0 4px 8px rgba(0,0,0,0.3)'"
                  onmouseout="this.style.transform='translateY(0)'; this.style.boxShadow='0 2px 4px rgba(0,0,0,0.2)'">
            <i class="fas fa-plus-circle" style="margin-right: 8px;"></i>
            Ajouter une Amélioration Continue
          </button>
        </div>

        ${window.showReworkInReport ? `
        <!-- SECTION REPRISE DÉTAILLÉE (DYNAMIQUE) -->
        <div class="report-section" style="background: linear-gradient(135deg, #fef3c7 0%, #fde68a 100%); padding: 20px; border-radius: 12px; box-shadow: 0 2px 4px rgba(0,0,0,0.1); margin-bottom: 24px; border: 2px solid #f59e0b;">
          <h2 style="font-size: 20px; font-weight: bold; color: #92400e; margin: 0 0 16px 0;">
            <i class="fas fa-recycle"></i> Détail Reprise & Reconditionnement (Opérateur)
          </h2>
          
          <!-- Statistiques Reprise (Mise à jour en temps réel) -->
          <div style="display: grid; grid-template-columns: repeat(4, 1fr); gap: 12px; margin-bottom: 20px;">
            <div style="text-align: center; padding: 12px; background: white; border-radius: 8px; border: 2px solid #f59e0b;">
              <div style="font-size: 12px; color: #92400e; margin-bottom: 4px;">🔄 Qté à Reprendre</div>
              <div id="rework-stat-quantity" style="font-size: 24px; font-weight: bold; color: #d97706;">${kpis.totalReworkQuantity.toLocaleString()}</div>
            </div>
            <div style="text-align: center; padding: 12px; background: white; border-radius: 8px; border: 2px solid #10b981;">
              <div style="font-size: 12px; color: #065f46; margin-bottom: 4px;">✅ Reconditionné</div>
              <div id="rework-stat-reconditioned" style="font-size: 24px; font-weight: bold; color: #10b981;">${kpis.totalReworkReconditioned.toLocaleString()}</div>
            </div>
            <div style="text-align: center; padding: 12px; background: white; border-radius: 8px; border: 2px solid #dc2626;">
              <div style="font-size: 12px; color: #991b1b; margin-bottom: 4px;">❌ Non Conforme</div>
              <div id="rework-stat-noncompliant" style="font-size: 24px; font-weight: bold; color: #dc2626;">${kpis.totalReworkNonCompliant.toLocaleString()}</div>
            </div>
            <div style="text-align: center; padding: 12px; background: white; border-radius: 8px; border: 2px solid #4f46e5;">
              <div style="font-size: 12px; color: #3730a3; margin-bottom: 4px;">💯 TRQ Final</div>
              <div id="rework-stat-trq" style="font-size: 24px; font-weight: bold; color: #4f46e5;">${kpis.trqWithRework}%</div>
            </div>
          </div>

          <!-- Saisie Dynamique Reprise -->
          <div style="background: white; padding: 16px; border-radius: 8px;">
            <h3 style="font-size: 16px; font-weight: bold; color: #92400e; margin: 0 0 12px 0;">
              📝 Saisie Opérateur (Ajouter selon besoin)
            </h3>
            
            <div id="reworkFieldsContainer">
              <!-- Les champs seront ajoutés dynamiquement ici -->
            </div>
            
            <button onclick="addReworkField()" 
                    style="background: linear-gradient(135deg, #f59e0b 0%, #d97706 100%); 
                           color: white; 
                           padding: 12px 24px; 
                           border-radius: 8px; 
                           border: none; 
                           cursor: pointer; 
                           font-weight: 600; 
                           box-shadow: 0 2px 4px rgba(0,0,0,0.2); 
                           transition: all 0.3s; 
                           width: 100%; 
                           margin-top: 12px;"
                    onmouseover="this.style.transform='translateY(-2px)'; this.style.boxShadow='0 4px 8px rgba(0,0,0,0.3)'"
                    onmouseout="this.style.transform='translateY(0)'; this.style.boxShadow='0 2px 4px rgba(0,0,0,0.2)'">
              <i class="fas fa-plus-circle" style="margin-right: 8px;"></i>
              Ajouter une Reprise
            </button>
          </div>
        </div>
        ` : ''}

        ${justifiedDowntimes.length > 0 ? `
        <div class="report-section" style="background: white; padding: 20px; border-radius: 12px; box-shadow: 0 2px 4px rgba(0,0,0,0.1); margin-bottom: 24px;">
          <h2 style="font-size: 20px; font-weight: bold; color: #374151; margin: 0 0 16px 0;">
            <i class="fas fa-pause-circle"></i> Arrêts Justifiés (${justifiedDowntimes.length})
          </h2>
          <div style="display: grid; gap: 12px;">
            ${justifiedDowntimes.map(downtime => `
              <div style="background: #fef3c7; border-left: 4px solid #d97706; padding: 16px; border-radius: 8px;">
                <div style="display: flex; justify-content: space-between;">
                  <div><strong>${downtime.hour}</strong> • ${downtime.team}</div>
                  <span style="background: #dc2626; color: white; padding: 4px 12px; border-radius: 12px; font-weight: 600; font-size: 12px;">${Math.round(downtime.downtime)} min</span>
                </div>
                <div style="margin-top: 8px; font-size: 14px; color: #92400e;">
                  <strong>Catégorie:</strong> ${downtime.category}<br>
                  <strong>Cause:</strong> ${downtime.cause}<br>
                  ${downtime.solution !== 'En attente' ? `<strong>Solution:</strong> ${downtime.solution}` : ''}
                </div>
              </div>
            `).join('')}
          </div>
        </div>
        ` : ''}


        <style>
          @keyframes blink {
            0%, 50%, 100% { opacity: 1; }
            25%, 75% { opacity: 0.5; }
          }
        </style>

      </div>
    `;
    
    return html;
  };

  // ====================================================================
  // PARTIE 7: TÉLÉCHARGER PDF
  // ====================================================================

  window.ProductionDashboard.prototype.downloadReportPDF = async function() {
    console.log('🖨️ [v2.5.8] Génération PDF avec graphique comme image...');
    
    // 🔥 v2.5.8: Capturer le graphique comme image AVANT de créer la fenêtre
    // Cette approche garantit que le graphique sera visible dans le PDF
    
    try {
      // Récupérer le contenu complet du rapport depuis le DOM
      const reportContent = document.getElementById('reportContent');
      if (!reportContent) {
        alert('❌ Erreur: Contenu du rapport non trouvé. Veuillez ouvrir le rapport d\'abord.');
        return;
      }
      
      // 📊 ÉTAPE 1: Capturer le graphique Chart.js comme image
      console.log('📊 Capture du graphique Chart.js...');
      let chartImageDataURL = null;
      const chartCanvas = document.getElementById('reportProductionChart');
      
      if (chartCanvas) {
        try {
          // Convertir le canvas en image base64
          chartImageDataURL = chartCanvas.toDataURL('image/png', 1.0);
          console.log('✅ Graphique capturé comme image PNG (base64)');
        } catch (error) {
          console.warn('⚠️ Erreur capture graphique:', error);
          // Continuer sans graphique si erreur
        }
      } else {
        console.warn('⚠️ Canvas graphique non trouvé');
      }
      
      // Cloner le contenu pour ne pas affecter le DOM original
      const contentClone = reportContent.cloneNode(true);
      
      // 🖼️ ÉTAPE 2: Remplacer le canvas par une image dans le clone
      if (chartImageDataURL) {
        const clonedCanvas = contentClone.querySelector('#reportProductionChart');
        if (clonedCanvas) {
          // Créer une image à la place du canvas
          const imgElement = document.createElement('img');
          imgElement.src = chartImageDataURL;
          imgElement.style.width = '100%';
          imgElement.style.height = 'auto';
          imgElement.style.maxWidth = '100%';
          imgElement.alt = 'Graphique Production';
          
          // Remplacer le canvas par l'image
          clonedCanvas.parentNode.replaceChild(imgElement, clonedCanvas);
          console.log('✅ Canvas remplacé par image dans le clone');
        }
      }
      
      // Créer une nouvelle fenêtre
      const printWindow = window.open('', '_blank', 'width=1200,height=800');
      if (!printWindow) {
        alert('❌ Impossible d\'ouvrir la fenêtre d\'impression.\nVérifiez que les popups ne sont pas bloqués.');
        return;
      }
      
      // Construire le HTML complet avec tous les styles nécessaires
      printWindow.document.write(`
        <!DOCTYPE html>
        <html lang="fr">
        <head>
          <meta charset="UTF-8">
          <meta name="viewport" content="width=device-width, initial-scale=1.0">
          <title>Rapport AIC - ${this.currentDate || 'Production'}</title>
          
          <!-- FontAwesome pour les icônes -->
          <link href="https://cdn.jsdelivr.net/npm/@fortawesome/fontawesome-free@6.4.0/css/all.min.css" rel="stylesheet">
          
          <style>
            /* ===== STYLES GÉNÉRAUX ===== */
            * {
              margin: 0;
              padding: 0;
              box-sizing: border-box;
            }
            
            body {
              font-family: Arial, sans-serif;
              color: #1f2937;
              background: white;
              padding: 20px;
              line-height: 1.6;
            }
            
            /* ===== STYLES IMPRESSION ===== */
            @media print {
              body {
                padding: 0;
                background: white;
              }
              
              /* Cacher les boutons */
              .no-print, button {
                display: none !important;
              }
              
              /* Préserver les couleurs */
              * {
                -webkit-print-color-adjust: exact !important;
                print-color-adjust: exact !important;
                color-adjust: exact !important;
              }
              
              /* Pagination intelligente */
              .report-section {
                page-break-inside: avoid;
                margin-bottom: 10mm;
              }
              
              h1, h2, h3 {
                page-break-after: avoid;
              }
              
              /* Images (y compris graphique converti) */
              img {
                page-break-inside: avoid;
                max-width: 100% !important;
                height: auto !important;
                display: block;
                margin: 0 auto;
              }
              
              /* Canvas (au cas où) */
              canvas {
                page-break-inside: avoid;
                max-width: 100%;
                height: auto;
              }
              
              @page {
                size: A4;
                margin: 15mm 10mm;
              }
            }
            
            /* ===== STYLES ÉCRAN ===== */
            @media screen {
              body {
                max-width: 210mm;
                margin: 0 auto;
                box-shadow: 0 0 10px rgba(0,0,0,0.1);
                background: white;
              }
            }
            
            /* Boutons de contrôle (visible uniquement à l'écran) */
            .print-controls {
              position: sticky;
              top: 0;
              background: #1e40af;
              color: white;
              padding: 16px;
              display: flex;
              justify-content: space-between;
              align-items: center;
              z-index: 1000;
              box-shadow: 0 2px 8px rgba(0,0,0,0.2);
            }
            
            @media print {
              .print-controls {
                display: none !important;
              }
            }
            
            .print-controls button {
              background: white;
              color: #1e40af;
              border: none;
              padding: 10px 20px;
              border-radius: 6px;
              font-weight: 600;
              cursor: pointer;
              transition: all 0.2s;
            }
            
            .print-controls button:hover {
              background: #f3f4f6;
              transform: translateY(-1px);
            }
            
            .btn-primary {
              background: #10b981 !important;
              color: white !important;
            }
            
            .btn-primary:hover {
              background: #059669 !important;
            }
          </style>
        </head>
        <body>
          <!-- Boutons de contrôle (masqués lors de l'impression) -->
          <div class="print-controls no-print">
            <div>
              <strong>📊 Rapport AIC</strong>
              <span style="opacity: 0.9; margin-left: 12px; font-size: 14px;">
                Prêt pour impression/PDF
              </span>
            </div>
            <div style="display: flex; gap: 12px;">
              <button onclick="window.print()" class="btn-primary" style="display: none">
                <i class="fas fa-print"></i> Imprimer / Sauvegarder PDF
              </button>
              <button onclick="window.close()">
                <i class="fas fa-times"></i> Fermer
              </button>
            </div>
          </div>
          
          <!-- Contenu du rapport -->
          <div id="report-container">
            ${contentClone.innerHTML}
          </div>
          
          <script>
            // 🖼️ v2.5.8: Le graphique est déjà présent comme image PNG
            // Plus besoin de recréer avec Chart.js
            window.addEventListener('load', function() {
              console.log('✅ [v2.5.8] Fenêtre d\'impression chargée');
              console.log('✅ Graphique déjà présent comme image PNG');
              console.log('📄 Fenêtre prête pour impression/PDF');
            });
          </script>
        </body>
        </html>
      `);
      
      printWindow.document.close();
      
      console.log('✅ [v2.5.7] Fenêtre d\'impression créée avec contenu complet');
      console.log('   - Contenu HTML cloné depuis #reportContent');
      console.log('   - Tous les styles inclus (gradients, couleurs, FontAwesome)');
      console.log('   - Graphique sera recréé automatiquement');
      console.log('   - L\'utilisateur peut maintenant imprimer via Ctrl+P ou le bouton');
      
    } catch (error) {
      console.error('❌ Erreur lors de la génération du PDF:', error);
      alert('❌ Erreur lors de la génération du PDF.\nVeuillez réessayer ou contactez le support.');
    }
  };

  // ====================================================================
  // PARTIE 8: EMAIL
  // ====================================================================

  window.ProductionDashboard.prototype.emailReport = function() {
    console.log('📧 Envoi email...');
    
    const productionData = this.getProductionDataForReport();
    const kpis = this.calculateReportKPIs(productionData);
    const productName = document.getElementById('productName')?.value || 'Production';
    
    // Extraire problèmes sécurité
    const securityIssues = Array.from(window.securityReports.values()).filter(s => s.issue && s.issue.trim() !== '');
    const unresolvedCount = securityIssues.filter(s => !s.resolved).length;
    
    let textContent = `
═══════════════════════════════════════════
📊 RAPPORT AIC - ${this.currentDate}
═══════════════════════════════════════════
Produit: ${productName}
OF: ${this.currentFabricationOrder || 'N/A'}
Lot: ${this.currentBatchNumber || 'N/A'}

`;

    // Section Sécurité EN PREMIER
    if (securityIssues.length > 0) {
      textContent += `
═══════════════════════════════════════════
⚠️ POINTS SÉCURITÉ (PRIORITÉ ABSOLUE)
═══════════════════════════════════════════
${securityIssues.map(sec => `
${sec.hour || 'N/A'} • Équipe ${sec.team}
Problème: ${sec.issue}
Action: ${sec.action || 'En attente'}
Statut: ${sec.resolved ? '✅ RÉSOLU' : '⚠️ EN COURS'}
`).join('\n')}
`;
    } else {
      textContent += `
═══════════════════════════════════════════
✅ SÉCURITÉ
═══════════════════════════════════════════
Aucun problème de sécurité signalé.
`;
    }

    textContent += `
═══════════════════════════════════════════
INDICATEURS DE PERFORMANCE
═══════════════════════════════════════════
TRS: ${kpis.trs}% (Objectif: ≥ 85%)
TRG: ${kpis.trg}%
TRQ: ${kpis.trq}%
${window.showReworkInReport && kpis.totalReworkQuantity > 0 ? `TRQ Final (avec reprise): ${kpis.trqWithRework}%\n` : ''}
═══════════════════════════════════════════
RÉSUMÉ PRODUCTION
═══════════════════════════════════════════
Objectif: ${kpis.totalObjective} unités
Produite: ${kpis.totalProduced} unités (${kpis.performance}%)
Conforme: ${kpis.totalCompliant} unités
Rebuts: ${kpis.totalRejects} unités
Arrêts: ${kpis.totalDowntime} min
`;

    if (window.showReworkInReport && kpis.totalReworkQuantity > 0) {
      textContent += `
═══════════════════════════════════════════
DÉTAIL REPRISE & RECONDITIONNEMENT
═══════════════════════════════════════════
Quantité à reprendre: ${kpis.totalReworkQuantity} unités
Reconditionné: ${kpis.totalReworkReconditioned} unités
Non conforme: ${kpis.totalReworkNonCompliant} unités
`;
    }

    textContent += `
Ce rapport a été généré automatiquement.
`;
    
    const subject = `[AIC] Rapport Production - ${productName} - ${this.currentDate}${unresolvedCount > 0 ? ' ⚠️ SÉCURITÉ' : ''}`;
    const mailtoLink = `mailto:?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(textContent)}`;
    
    window.location.href = mailtoLink;
    console.log('✅ Client email ouvert');
  };

  // ====================================================================
  // PARTIE 9: IMPRESSION
  // ====================================================================

  window.ProductionDashboard.prototype.printReport = function() {
    console.log('🖨️ Impression...');
    
    const reportContent = this.generateReportContent();
    const printWindow = window.open('', '_blank');
    
    printWindow.document.write(`
      <!DOCTYPE html>
      <html lang="fr">
      <head>
        <meta charset="UTF-8">
        <title>Rapport AIC - ${this.currentDate}</title>
        <link href="https://cdn.jsdelivr.net/npm/@fortawesome/fontawesome-free@6.4.0/css/all.min.css" rel="stylesheet">
        <style>
          * { margin: 0; padding: 0; box-sizing: border-box; }
          body { font-family: Arial, sans-serif; padding: 20px; }
          @media print {
            body { padding: 0; }
            @page { margin: 2cm; }
          }
        </style>
      </head>
      <body>
        ${reportContent}
        <script>
          window.onload = function() {
            setTimeout(() => window.print(), 500);
          };
        </script>
      </body>
      </html>
    `);
    
    printWindow.document.close();
    console.log('✅ Fenêtre impression ouverte');
  };

  // ====================================================================
  // PARTIE 10: OUVRIR RAPPORT
  // ====================================================================

  /**
   * 📊 Générer le graphique d'évolution dans le rapport AIC
   * 🚀 v2.2.0: Refactorisé pour utiliser shared-chart-manager.js
   * 🔥 v4.0.106: Fix attente graphique principal + retry automatique
   * 🔒 v4.0.107: Protection contre appels multiples simultanés
   */
  window.ProductionDashboard.prototype.generateReportChart = async function(retryCount = 0) {
    // 🔒 v4.0.107: Empêcher appels multiples simultanés
    if (!this._reportChartGenerating) {
      this._reportChartGenerating = true;
    } else if (retryCount === 0) {
      console.warn('⚠️ [v4.0.107] Génération graphique déjà en cours, appel ignoré');
      return;
    }
    
    console.log(`📊 [v4.0.106] Création graphique rapport AIC (tentative ${retryCount + 1})...`);
    
    const canvas = document.getElementById('reportProductionChart');
    if (!canvas) {
      console.warn('⚠️ Canvas reportProductionChart non trouvé');
      this._reportChartGenerating = false;
      return;
    }
    
    // Détruire graphique existant si présent
    if (window.reportChart) {
      window.reportChart.destroy();
    }
    
    // 🔥 v4.0.106: Vérifier que le graphique principal existe avec retry
    const mainChart = window.productionChart?.chart;
    
    // 🐛 v4.0.107: Debug détaillé
    console.log(`🐛 [v4.0.107] État graphique principal:`, {
      productionChartExists: !!window.productionChart,
      chartExists: !!(window.productionChart?.chart),
      dataExists: !!(mainChart?.data),
      labelsExists: !!(mainChart?.data?.labels),
      labelsLength: mainChart?.data?.labels?.length || 0
    });
    
    if (!mainChart || !mainChart.data || !mainChart.data.labels || mainChart.data.labels.length === 0) {
      console.warn(`⚠️ [v4.0.106] Graphique principal non disponible ou vide (tentative ${retryCount + 1})`);
      
      // 🔥 v4.0.108: Si graphique principal n'existe pas, créer depuis données tableau
      if (retryCount === 0 && window.productionChart && !window.productionChart.chart) {
        console.log('🔧 [v4.0.108] Graphique principal non initialisé, création depuis tableau...');
        this._reportChartGenerating = false;
        return this.generateReportChartFromTable();
      }
      
      // 🔄 Retry automatique jusqu'à 5 tentatives avec délai croissant
      if (retryCount < 5) {
        const retryDelay = 500 * (retryCount + 1); // 500ms, 1s, 1.5s, 2s, 2.5s
        console.log(`🔄 [v4.0.106] Nouvelle tentative dans ${retryDelay}ms...`);
        
        // Afficher message d'attente dans le canvas
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = '#f3f4f6';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.fillStyle = '#3b82f6';
        ctx.font = 'bold 18px Arial';
        ctx.textAlign = 'center';
        ctx.fillText('⏳ Chargement du graphique...', canvas.width / 2, canvas.height / 2 - 20);
        ctx.font = '14px Arial';
        ctx.fillStyle = '#6b7280';
        ctx.fillText(`Tentative ${retryCount + 1}/5`, canvas.width / 2, canvas.height / 2 + 10);
        ctx.fillText('Veuillez patienter...', canvas.width / 2, canvas.height / 2 + 35);
        
        setTimeout(() => {
          this.generateReportChart(retryCount + 1);
        }, retryDelay);
        return;
      } else {
        console.error('❌ [v4.0.106] Échec après 5 tentatives - fallback');
        this._reportChartGenerating = false; // 🔒 v4.0.107: Libérer flag
        return this.generateReportChartFallback();
      }
    }
    
    // 🚀 v2.2.0: Import du module shared-chart-manager
    try {
      const { createChartConfigFromSource } = await import('./shared-chart-manager.js');
      
      console.log('📊 Copie des données du graphique principal via shared-chart-manager...');
      
      // Créer configuration en copiant le graphique principal
      const chartConfig = createChartConfigFromSource(mainChart);
      
      // Créer le graphique avec la configuration unifiée
      const ctx = canvas.getContext('2d');
      window.reportChart = new Chart(ctx, chartConfig);
      
      this._reportChartGenerating = false; // 🔒 v4.0.107: Libérer flag après succès
      
      console.log('✅ [v4.0.106] Graphique rapport AIC créé avec succès');
      console.log(`   - Labels: ${chartConfig.data.labels.length}`);
      console.log(`   - Datasets: ${chartConfig.data.datasets.length}`);
      console.log(`   - Source: createChartConfigFromSource(mainChart)`);
      
    } catch (error) {
      console.error('❌ Erreur import shared-chart-manager:', error);
      this._reportChartGenerating = false; // 🔒 v4.0.107: Libérer flag après erreur
      // Fallback vers ancienne méthode si module non disponible
      return this.generateReportChartFallback();
    }
  };
  
  /**
   * 🔥 v4.0.108: Créer graphique depuis données tableau (contournement graphique principal manquant)
   */
  window.ProductionDashboard.prototype.generateReportChartFromTable = async function() {
    console.log('🔧 [v4.0.108] Création graphique AIC depuis données tableau...');
    
    const canvas = document.getElementById('reportProductionChart');
    if (!canvas) {
      console.warn('⚠️ Canvas reportProductionChart non trouvé');
      return;
    }
    
    // Détruire graphique existant
    if (window.reportChart) {
      window.reportChart.destroy();
    }
    
    // Récupérer données depuis tableau
    const productionData = this.getProductionDataForReport();
    if (!productionData || productionData.length === 0) {
      console.warn('⚠️ Aucune donnée disponible dans le tableau');
      return this.generateReportChartFallback();
    }
    
    console.log(`✅ [v4.0.108] ${productionData.length} lignes extraites du tableau`);
    
    // Préparer données pour Chart.js
    const labels = productionData.map(d => d.hour);
    const producedData = productionData.map(d => d.quantityProduced || 0);
    const compliantData = productionData.map(d => d.quantityCompliant || 0);
    const currentTarget = this.getCurrentHourlyTarget() || 2400;
    const objectiveData = labels.map(() => currentTarget);
    const downtimeData = productionData.map(d => d.downtime || 0);
    
    // Calculer TRS/TRG pour chaque créneau
    // 🔥 v4.0.111: EXCLUSION ARRÊTS JUSTIFIÉS - Ne compte que les arrêts non planifiés
    const trsData = [];
    const trgData = [];
    
    productionData.forEach(row => {
      // 🔥 v4.0.111: Si l'arrêt est justifié, ne pas le compter dans la disponibilité
      const effectiveDowntime = (row.hasJustification || row.downtimeJustified) ? 0 : (row.downtime || 0);
      
      const availability = effectiveDowntime ? Math.max(0, (60 - effectiveDowntime) / 60 * 100) : 100;
      const performance = row.quantityProduced > 0 ? (row.quantityProduced / currentTarget) * 100 : 0;
      const quality = row.quantityProduced > 0 ? (row.quantityCompliant / row.quantityProduced) * 100 : 100;
      const trs = (availability * performance * quality) / 10000;
      const trg = (performance * quality) / 100;
      
      if (effectiveDowntime !== row.downtime) {
        console.log(`⏭️  [v4.0.111 AIC] Arrêt justifié EXCLU: ${row.hour} - ${row.downtime}min (TRS non impacté)`);
      }
      
      trsData.push(Math.max(0, Math.min(100, trs)));
      trgData.push(Math.max(0, Math.min(100, trg)));
    });
    
    // Import shared-chart-manager
    try {
      const { createProductionChartConfig } = await import('./shared-chart-manager.js');
      
      const ctx = canvas.getContext('2d');
      const chartConfig = createProductionChartConfig({
        maxDowntime: 60,
        showLegend: true
      });
      
      // Injecter les données
      chartConfig.data.labels = labels;
      chartConfig.data.datasets[0].data = producedData;
      chartConfig.data.datasets[1].data = compliantData;
      chartConfig.data.datasets[2].data = objectiveData;
      chartConfig.data.datasets[3].data = downtimeData;
      chartConfig.data.datasets[4].data = trsData;
      chartConfig.data.datasets[5].data = trgData;
      
      // Créer graphique
      window.reportChart = new Chart(ctx, chartConfig);
      
      console.log('✅ [v4.0.108] Graphique AIC créé depuis tableau avec succès');
      console.log(`   - Labels: ${labels.length}, Production: ${producedData.reduce((a,b)=>a+b,0)} unités`);
      
    } catch (error) {
      console.error('❌ [v4.0.108] Erreur création graphique depuis tableau:', error);
      return this.generateReportChartFallback();
    }
  };
  
  // ✅ v1.4.32: Fallback si graphique principal non disponible
  // 🔥 v4.0.106: Amélioration message utilisateur
  window.ProductionDashboard.prototype.generateReportChartFallback = function() {
    console.warn('⚠️ [v4.0.106] Fallback: graphique non disponible après 5 tentatives');
    
    const canvas = document.getElementById('reportProductionChart');
    const ctx = canvas.getContext('2d');
    
    // Afficher message d'erreur explicatif dans le canvas
    ctx.fillStyle = '#fef3c7'; // Fond jaune pâle
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    
    ctx.fillStyle = '#f59e0b'; // Texte orange
    ctx.font = 'bold 18px Arial';
    ctx.textAlign = 'center';
    ctx.fillText('⚠️ Graphique temporairement indisponible', canvas.width / 2, canvas.height / 2 - 30);
    
    ctx.font = '14px Arial';
    ctx.fillStyle = '#92400e';
    ctx.fillText('Le graphique principal n\'a pas encore chargé', canvas.width / 2, canvas.height / 2 + 5);
    ctx.fillText('Veuillez fermer et rouvrir le rapport dans quelques secondes', canvas.width / 2, canvas.height / 2 + 30);
    
    ctx.font = '12px Arial';
    ctx.fillStyle = '#6b7280';
    ctx.fillText('💡 Astuce : Attendez que le graphique s\'affiche dans l\'écran principal', canvas.width / 2, canvas.height / 2 + 60);
  };

  window.ProductionDashboard.prototype.generateAICReport = async function() {
    console.log('📊 Génération rapport AIC dynamique...');
    
    const reportContent = await this.generateReportContent();
    document.getElementById('reportContent').innerHTML = reportContent;
    
    // Attacher listeners
    attachSecurityInputListeners();
    attachReworkInputListeners();
    
    // 🎯 v4.0.110: Forcer état initial collapsed de la section sécurité
    console.log('🔧 [v4.0.110] Tentative initialisation section sécurité collapsed...');
    setTimeout(() => {
      const securityContent = document.getElementById('securityContent');
      const securityArrow = document.getElementById('securityArrowIcon');
      
      console.log('🐛 [v4.0.110] Debug:', {
        securityContentExists: !!securityContent,
        securityArrowExists: !!securityArrow,
        reportContentExists: !!document.getElementById('reportContent')
      });
      
      if (securityContent) {
        securityContent.style.maxHeight = '0';
        securityContent.style.opacity = '0';
        securityContent.style.overflow = 'hidden';
        console.log('✅ [v4.0.110] Section sécurité initialisée en mode collapsed');
      } else {
        console.error('❌ [v4.0.110] Élément #securityContent introuvable dans le DOM');
      }
      
      if (securityArrow) {
        securityArrow.style.transform = 'rotate(0deg)';
      } else {
        console.error('❌ [v4.0.110] Élément #securityArrowIcon introuvable dans le DOM');
      }
    }, 10); // Court délai pour garantir que le DOM est prêt
    
    // 🔥 v4.0.45: RESTAURER les champs de reprise existants après régénération HTML
    if (window.reworkDetailedData && window.reworkDetailedData.size > 0) {
      console.log(`🔄 [v4.0.45] Restauration de ${window.reworkDetailedData.size} champs de reprise...`);
      
      const container = document.getElementById('reworkFieldsContainer');
      if (container) {
        // Parcourir tous les champs sauvegardés et les recréer
        window.reworkDetailedData.forEach((reworkData, fieldId) => {
          // Générer le HTML du champ avec les valeurs pré-remplies
          const fieldHTML = `
            <div id="${fieldId}" style="background: #fffbeb; padding: 16px; border-radius: 8px; border: 2px solid #fcd34d; margin-bottom: 12px; position: relative;">
              <button onclick="removeReworkField('${fieldId}')" 
                      style="position: absolute; top: 8px; right: 8px; background: #d97706; color: white; border: none; border-radius: 50%; width: 28px; height: 28px; cursor: pointer; font-size: 16px; font-weight: bold; line-height: 1; box-shadow: 0 2px 4px rgba(0,0,0,0.2); transition: all 0.2s;"
                      onmouseover="this.style.background='#92400e'"
                      onmouseout="this.style.background='#d97706'"
                      title="Supprimer cette reprise">
                ×
              </button>
              
              <div style="display: grid; grid-template-columns: 140px 90px repeat(3, 90px) 1fr; gap: 10px; align-items: center;">
                <div>
                  <label style="font-size: 11px; color: #92400e; font-weight: 600; display: block; margin-bottom: 4px;">Heure</label>
                  <input type="text" 
                         class="rework-detail-input" 
                         data-field-id="${fieldId}"
                         data-field="hour"
                         value="${reworkData.hour || ''}"
                         placeholder="Ex: 08h-09h"
                         style="width: 100%; padding: 8px; border: 2px solid #f59e0b; border-radius: 6px; background: white; font-size: 13px; color: #374151;" />
                </div>
                
                <div>
                  <label style="font-size: 11px; color: #92400e; font-weight: 600; display: block; margin-bottom: 4px;">Équipe</label>
                  <select class="rework-detail-input" 
                          data-field-id="${fieldId}"
                          data-field="team"
                          style="width: 100%; padding: 8px; border: 2px solid #f59e0b; border-radius: 6px; background: white; font-size: 13px; color: #374151; cursor: pointer;">
                    <option value="1" ${reworkData.team == 1 ? 'selected' : ''}>Éq. 1</option>
                    <option value="2" ${reworkData.team == 2 ? 'selected' : ''}>Éq. 2</option>
                  </select>
                </div>
                
                <div>
                  <label style="font-size: 11px; color: #92400e; font-weight: 600; display: block; margin-bottom: 4px;">Qté à Reprendre</label>
                  <input type="number" 
                         class="rework-detail-input" 
                         data-field-id="${fieldId}"
                         data-field="quantity"
                         value="${reworkData.quantity || 0}"
                         placeholder="0"
                         min="0"
                         style="width: 100%; padding: 8px; border: 2px solid #f59e0b; border-radius: 6px; background: white; text-align: center; font-weight: 600; color: #d97706;" />
                </div>
                
                <div>
                  <label style="font-size: 11px; color: #92400e; font-weight: 600; display: block; margin-bottom: 4px;">Reconditionné</label>
                  <input type="number" 
                         class="rework-detail-input" 
                         data-field-id="${fieldId}"
                         data-field="reconditioned"
                         value="${reworkData.reconditioned || 0}"
                         placeholder="0"
                         min="0"
                         style="width: 100%; padding: 8px; border: 2px solid #10b981; border-radius: 6px; background: white; text-align: center; font-weight: 600; color: #059669;" />
                </div>
                
                <div>
                  <label style="font-size: 11px; color: #92400e; font-weight: 600; display: block; margin-bottom: 4px;">Non Conforme</label>
                  <input type="number" 
                         class="rework-detail-input" 
                         data-field-id="${fieldId}"
                         data-field="nonCompliant"
                         value="${reworkData.nonCompliant || 0}"
                         placeholder="0"
                         min="0"
                         style="width: 100%; padding: 8px; border: 2px solid #dc2626; border-radius: 6px; background: white; text-align: center; font-weight: 600; color: #b91c1c;" />
                </div>
                
                <div>
                  <label style="font-size: 11px; color: #92400e; font-weight: 600; display: block; margin-bottom: 4px;">Défaut</label>
                  <input type="text" 
                         class="rework-detail-input" 
                         data-field-id="${fieldId}"
                         data-field="defect"
                         value="${reworkData.defect || ''}"
                         placeholder="Ex: Étiquette mal collée..."
                         style="width: 100%; padding: 8px; border: 2px solid #6b7280; border-radius: 6px; background: white; font-size: 12px; color: #374151;" />
                </div>
              </div>
            </div>
          `;
          
          container.insertAdjacentHTML('beforeend', fieldHTML);
        });
        
        // Réattacher les listeners pour les champs restaurés
        attachReworkInputListeners();
        console.log(`✅ [v4.0.45] ${window.reworkDetailedData.size} champs de reprise restaurés avec succès`);
      }
    }
    
    // Configurer event listeners boutons
    if (typeof this.setupReportModalListeners === 'function') {
      this.setupReportModalListeners();
    }
    
    document.getElementById('reportModal').classList.remove('hidden');
    
    // 🔥 v4.0.106: Augmenter délai pour garantir canvas prêt + graphique principal chargé
    // Générer graphique après affichage (attendre que le canvas soit dans le DOM)
    setTimeout(() => {
      this.generateReportChart();
    }, 300); // 100ms → 300ms pour plus de robustesse
    
    console.log('✅ Rapport dynamique affiché');
  };
  
  console.log('✅ [attachPrototypeMethods] Toutes les méthodes attachées avec succès');
  return true;
}

// ====================================================================
// FONCTION D'INITIALISATION
// ====================================================================

export function initAICReport() {
  console.log('✅ Module AIC Report Dynamique ES6 initialisé');
  
  // ✅ CRITIQUE: Attendre que ProductionDashboard soit disponible
  if (!window.ProductionDashboard) {
    console.error('❌ ProductionDashboard non disponible - Retry dans 500ms');
    setTimeout(initAICReport, 500);
    return;
  }
  
  console.log('✅ ProductionDashboard disponible - Attachement des méthodes prototype...');
  
  // ✅ SOLUTION: Appeler attachPrototypeMethods() pour attacher toutes les méthodes
  const attached = attachPrototypeMethods();
  
  if (!attached) {
    console.error('❌ Échec de l\'attachement des méthodes prototype');
    return;
  }
  
  // Vérifier que toutes les méthodes sont bien attachées
  console.log('📎 Vérification des méthodes AIC...');
  const methods = [
    'getProductionDataForReport',
    'calculateReportKPIs',
    'generateReportContent',
    'downloadReportPDF',
    'emailReport',
    'printReport',
    'generateReportChart',
    'generateReportChartFromTable',
    'generateReportChartFallback',
    'generateAICReport'
  ];
  
  let allAttached = true;
  methods.forEach(method => {
    const exists = typeof window.ProductionDashboard.prototype[method] === 'function';
    console.log(`  - ${method}: ${exists ? '✅' : '❌ MANQUANT'}`);
    if (!exists) allAttached = false;
  });
  
  if (!allAttached) {
    console.error('❌ Certaines méthodes AIC ne sont pas attachées!');
    return;
  }
  
  // Exposer globalement pour backward compatibility
  window.showReworkInReport = state.showReworkInReport;
  window.reworkData = state.reworkData;
  window.securityReports = state.securityReports;
  window.reworkDetailedData = state.reworkDetailedData;
  window.securityFieldCounter = state.securityFieldCounter;
  window.reworkFieldCounter = state.reworkFieldCounter;
  
  // Exposer les fonctions globalement
  window.addSecurityField = addSecurityField;
  window.removeSecurityField = removeSecurityField;
  window.saveSecurityReportDynamic = saveSecurityReportDynamic;
  window.addReworkField = addReworkField;
  window.removeReworkField = removeReworkField;
  window.saveReworkDetailDynamic = saveReworkDetailDynamic;
  window.toggleReworkInReport = toggleReworkInReport;
  
  console.log('✅ AIC Report Module initialisé - Backward compatibility activée');
}

// ====================================================================
// EXPORT API
// ====================================================================

export const aicReportAPI = {
  init: initAICReport,
  state: state,
  version: '2.0'
};
