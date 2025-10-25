/**
 * 📊 SYSTÈME RAPPORT AIC COMPLET - MODULE ES6
 * Version Dynamique avec Sections Sécurité et Reprise
 * Extension du ProductionDashboard pour générer rapports AIC
 * 
 * @version 2.0 - ES6 Module
 * @date 2025-10-24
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
  // PARTIE 4: TOGGLE REPRISE
  // ====================================================================

  /**
   * Toggle affichage colonne Reprise DANS LE RAPPORT AIC
   */
  window.toggleReworkInReport = function() {
    window.showReworkInReport = !window.showReworkInReport;
    localStorage.setItem('showReworkInReport', window.showReworkInReport);
    
    // Régénérer le rapport avec/sans section reprise
    if (window.dashboard) {
      window.dashboard.generateAICReport();
    }
    
    console.log('🔄 Section Reprise dans rapport:', window.showReworkInReport ? 'VISIBLE' : 'MASQUÉE');
  };

  // ====================================================================
  // PARTIE 5: RÉCUPÉRATION DONNÉES PRODUCTION
  // ====================================================================

  /**
   * Récupérer toutes les données de production pour le rapport
   */
  ProductionDashboard.prototype.getProductionDataForReport = function() {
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
  ProductionDashboard.prototype.calculateReportKPIs = function(productionData) {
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
      totalDowntime,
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
  ProductionDashboard.prototype.generateReportContent = function() {
    // 🔍 Utiliser collectReportData() pour obtenir downtimes avec justifications
    const reportData = this.collectReportData();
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
                📊 Rapport AIC - Amélioration Continue Industrielle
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

        <!-- ⚠️ SECTION SÉCURITÉ EN PREMIER (PRIORITÉ ABSOLUE - DYNAMIQUE) -->
        <div style="background: linear-gradient(135deg, ${unresolvedSecurity > 0 ? '#fee2e2 0%, #fecaca 100%' : '#d1fae5 0%, #a7f3d0 100%'}); 
                    padding: 20px; 
                    border-radius: 12px; 
                    box-shadow: 0 4px 6px rgba(${unresolvedSecurity > 0 ? '220,38,38' : '16,185,129'},0.3); 
                    margin-bottom: 24px; 
                    border: 3px solid ${unresolvedSecurity > 0 ? '#dc2626' : '#10b981'};">
          <h2 style="font-size: 22px; font-weight: bold; color: ${unresolvedSecurity > 0 ? '#991b1b' : '#065f46'}; margin: 0 0 16px 0;">
            <i class="fas ${unresolvedSecurity > 0 ? 'fa-exclamation-triangle' : 'fa-shield-alt'}" 
               style="color: ${unresolvedSecurity > 0 ? '#dc2626' : '#10b981'}; ${unresolvedSecurity > 0 ? 'animation: blink 1s infinite;' : ''}"></i> 
            POINTS SÉCURITÉ PAR OPÉRATEUR (${securityCount} problème${securityCount > 1 ? 's' : ''} signalé${securityCount > 1 ? 's' : ''})
          </h2>
          
          <!-- Saisie Dynamique Sécurité -->
          <div style="background: white; padding: 16px; border-radius: 8px;">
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

        <!-- INFORMATIONS PRODUCTION -->
        <div style="background: #f3f4f6; padding: 20px; border-radius: 12px; margin-bottom: 24px;">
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
        <div style="margin-bottom: 24px;">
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
        <div style="background: white; padding: 20px; border-radius: 12px; box-shadow: 0 2px 4px rgba(0,0,0,0.1); margin-bottom: 24px;">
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
        <!-- 🔴 TOP 3 ARRÊTS LES PLUS IMPACTANTS -->
        <div style="background: linear-gradient(135deg, #fef2f2 0%, #fee2e2 100%); padding: 20px; border-radius: 12px; box-shadow: 0 4px 6px rgba(220,38,38,0.3); margin-bottom: 24px; border: 3px solid #dc2626;">
          <h2 style="font-size: 22px; font-weight: bold; color: #991b1b; margin: 0 0 20px 0;">
            <i class="fas fa-exclamation-circle" style="color: #dc2626; animation: pulse 2s infinite;"></i> 
            Top 3 Arrêts les Plus Impactants
          </h2>
          
          <div style="display: grid; gap: 16px;">
            ${top3Downtimes.map((downtime, index) => {
              const rankColors = ['#dc2626', '#ea580c', '#f59e0b'];
              const rankIcons = ['🥇', '🥈', '🥉'];
              const rankLabels = ['1ER', '2ÈME', '3ÈME'];
              
              return `
              <div style="background: white; border-left: 6px solid ${rankColors[index]}; padding: 20px; border-radius: 8px; box-shadow: 0 2px 4px rgba(0,0,0,0.1);">
                <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 16px;">
                  <div style="display: flex; align-items: center; gap: 12px;">
                    <span style="font-size: 32px;">${rankIcons[index]}</span>
                    <div>
                      <div style="font-size: 14px; color: #6b7280; font-weight: 600;">${rankLabels[index]} ARRÊT</div>
                      <div style="font-size: 18px; font-weight: bold; color: #1f2937;">
                        ${downtime.hour} • Équipe ${downtime.team_number}
                      </div>
                    </div>
                  </div>
                  <div style="background: ${rankColors[index]}; color: white; padding: 12px 20px; border-radius: 12px; font-weight: bold; font-size: 20px;">
                    ${downtime.downtime_minutes} min
                  </div>
                </div>
                
                ${downtime.justifications && downtime.justifications.length > 0 ? `
                  <div style="background: #f9fafb; border-radius: 8px; padding: 16px; border: 2px solid #e5e7eb;">
                    <h4 style="font-size: 14px; font-weight: bold; color: #374151; margin: 0 0 12px 0;">
                      <i class="fas fa-clipboard-list" style="color: #3b82f6;"></i> Justifications Opérateur
                    </h4>
                    ${downtime.justifications.map(just => `
                      <div style="background: white; padding: 12px; border-radius: 6px; margin-bottom: 8px; border-left: 3px solid ${
                        just.category === 'Panne Machine' ? '#dc2626' : 
                        just.category === 'Manque Matière' ? '#f59e0b' : 
                        just.category === 'Problème Qualité' ? '#ea580c' : 
                        just.category === 'Changement Série' ? '#3b82f6' : 
                        '#6b7280'
                      };">
                        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px;">
                          <span style="background: ${
                            just.category === 'Panne Machine' ? '#fee2e2' : 
                            just.category === 'Manque Matière' ? '#fef3c7' : 
                            just.category === 'Problème Qualité' ? '#ffedd5' : 
                            just.category === 'Changement Série' ? '#dbeafe' : 
                            '#f3f4f6'
                          }; color: ${
                            just.category === 'Panne Machine' ? '#991b1b' : 
                            just.category === 'Manque Matière' ? '#92400e' : 
                            just.category === 'Problème Qualité' ? '#9a3412' : 
                            just.category === 'Changement Série' ? '#1e40af' : 
                            '#374151'
                          }; padding: 4px 12px; border-radius: 12px; font-weight: 600; font-size: 12px;">
                            ${just.category}
                          </span>
                          <span style="font-size: 11px; color: #6b7280;">
                            ${just.duration} min
                          </span>
                        </div>
                        
                        <div style="margin-bottom: 8px;">
                          <div style="font-size: 12px; color: #6b7280; font-weight: 600; margin-bottom: 4px;">
                            <i class="fas fa-wrench" style="color: #d97706;"></i> Cause:
                          </div>
                          <div style="font-size: 13px; color: #374151;">
                            ${just.cause}
                          </div>
                        </div>
                        
                        ${just.equipment ? `
                          <div style="margin-bottom: 8px;">
                            <div style="font-size: 12px; color: #6b7280; font-weight: 600; margin-bottom: 4px;">
                              <i class="fas fa-cogs" style="color: #6b7280;"></i> Équipement:
                            </div>
                            <div style="font-size: 13px; color: #374151;">
                              ${just.equipment}
                            </div>
                          </div>
                        ` : ''}
                        
                        ${just.aiSolution ? `
                          <div style="background: #f0fdf4; padding: 10px; border-radius: 6px; border-left: 3px solid #10b981; margin-top: 8px;">
                            <div style="font-size: 12px; color: #065f46; font-weight: 600; margin-bottom: 4px;">
                              <i class="fas fa-lightbulb" style="color: #10b981;"></i> Solution IA:
                            </div>
                            <div style="font-size: 12px; color: #065f46; line-height: 1.5;">
                              ${just.aiSolution}
                            </div>
                          </div>
                        ` : ''}
                      </div>
                    `).join('')}
                  </div>
                ` : `
                  <div style="background: #fef3c7; border-radius: 8px; padding: 12px; border: 2px solid #fcd34d; text-align: center;">
                    <span style="color: #92400e; font-size: 14px;">
                      <i class="fas fa-info-circle"></i> Aucune justification renseignée
                    </span>
                  </div>
                `}
              </div>
              `;
            }).join('')}
          </div>
          
          <style>
            @keyframes pulse {
              0%, 100% { opacity: 1; }
              50% { opacity: 0.6; }
            }
          </style>
        </div>
        ` : ''}

        <!-- GRAPHIQUE ÉVOLUTION PRODUCTION + TRS/TRG -->
        <div style="background: white; padding: 20px; border-radius: 12px; box-shadow: 0 2px 4px rgba(0,0,0,0.1); margin-bottom: 24px;">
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

        ${window.showReworkInReport ? `
        <!-- SECTION REPRISE DÉTAILLÉE (DYNAMIQUE) -->
        <div style="background: linear-gradient(135deg, #fef3c7 0%, #fde68a 100%); padding: 20px; border-radius: 12px; box-shadow: 0 2px 4px rgba(0,0,0,0.1); margin-bottom: 24px; border: 2px solid #f59e0b;">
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
        <div style="background: white; padding: 20px; border-radius: 12px; box-shadow: 0 2px 4px rgba(0,0,0,0.1); margin-bottom: 24px;">
          <h2 style="font-size: 20px; font-weight: bold; color: #374151; margin: 0 0 16px 0;">
            <i class="fas fa-pause-circle"></i> Arrêts Justifiés (${justifiedDowntimes.length})
          </h2>
          <div style="display: grid; gap: 12px;">
            ${justifiedDowntimes.map(downtime => `
              <div style="background: #fef3c7; border-left: 4px solid #d97706; padding: 16px; border-radius: 8px;">
                <div style="display: flex; justify-content: space-between;">
                  <div><strong>${downtime.hour}</strong> • ${downtime.team}</div>
                  <span style="background: #dc2626; color: white; padding: 4px 12px; border-radius: 12px; font-weight: 600; font-size: 12px;">${downtime.downtime} min</span>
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

        <!-- RECOMMANDATIONS -->
        <div style="background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: white; padding: 20px; border-radius: 12px;">
          <h2 style="font-size: 20px; font-weight: bold; margin: 0 0 16px 0;">
            <i class="fas fa-lightbulb"></i> Recommandations AIC
          </h2>
          <ul style="margin: 0; padding-left: 20px; line-height: 1.8;">
            ${kpis.trs < 85 ? '<li><strong>TRS < 85%:</strong> Analyser les causes d\'arrêts et optimiser</li>' : ''}
            ${kpis.trq < 98 ? '<li><strong>TRQ < 98%:</strong> Revoir paramètres machines</li>' : ''}
            ${kpis.totalDowntime > 120 ? '<li><strong>Arrêts élevés:</strong> Planifier maintenance préventive</li>' : ''}
            ${kpis.totalReworkQuantity > 0 && window.showReworkInReport ? '<li><strong>Reprise détectée:</strong> Identifier causes racines</li>' : ''}
            ${unresolvedSecurity > 0 ? '<li><strong>⚠️ PROBLÈMES SÉCURITÉ NON RÉSOLUS - PRIORITÉ ABSOLUE</strong></li>' : ''}
            <li><strong>Suivi continu:</strong> Consulter régulièrement les solutions IA</li>
          </ul>
        </div>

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

  ProductionDashboard.prototype.downloadReportPDF = function() {
    console.log('📥 Génération PDF...');
    
    const reportContent = this.generateReportContent();
    const element = document.createElement('div');
    element.innerHTML = reportContent;
    element.style.padding = '20px';
    element.style.backgroundColor = 'white';
    
    if (typeof html2pdf === 'undefined') {
      console.error('❌ html2pdf non chargé');
      alert('Erreur: html2pdf non disponible');
      return;
    }
    
    const opt = {
      margin: [10, 10, 10, 10],
      filename: `Rapport_AIC_${this.currentDate.replace(/-/g, '')}.pdf`,
      image: { type: 'jpeg', quality: 0.98 },
      html2canvas: { scale: 2, useCORS: true, logging: false },
      jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' }
    };
    
    html2pdf().set(opt).from(element).save().then(() => {
      console.log('✅ PDF téléchargé');
      alert('✅ PDF téléchargé avec succès !');
    }).catch(error => {
      console.error('❌ Erreur PDF:', error);
      alert('❌ Erreur génération PDF');
    });
  };

  // ====================================================================
  // PARTIE 8: EMAIL
  // ====================================================================

  ProductionDashboard.prototype.emailReport = function() {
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

  ProductionDashboard.prototype.printReport = function() {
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
   */
  ProductionDashboard.prototype.generateReportChart = function() {
    console.log('📊 Génération graphique rapport AIC...');
    
    const canvas = document.getElementById('reportProductionChart');
    if (!canvas) {
      console.warn('⚠️ Canvas reportProductionChart non trouvé');
      return;
    }
    
    // Détruire graphique existant si présent
    if (window.reportChart) {
      window.reportChart.destroy();
    }
    
    // Récupérer données du tableau
    const productionData = this.getProductionDataForReport();
    if (!productionData || productionData.length === 0) {
      console.warn('⚠️ Aucune donnée pour le graphique');
      return;
    }
    
    // Préparer les données
    const labels = productionData.map(d => d.hour);
    const produced = productionData.map(d => d.quantityProduced);
    const compliant = productionData.map(d => d.quantityCompliant);
    const downtimes = productionData.map(d => d.downtime);
    
    // Calculer objectif horaire dynamique
    const currentTarget = this.getCurrentHourlyTarget();
    const objectives = productionData.map(d => {
      const isBreak = d.hour === '12h-13h' || d.hour === '00h-01h';
      return isBreak ? Math.round(currentTarget / 2) : currentTarget;
    });
    
    // Calculer TRS et TRG pour chaque heure
    const trsData = productionData.map(d => {
      const availability = Math.max(0, (60 - d.downtime) / 60 * 100);
      const target = d.hour === '12h-13h' || d.hour === '00h-01h' ? Math.round(currentTarget / 2) : currentTarget;
      const performance = d.quantityProduced > 0 ? (d.quantityProduced / target) * 100 : 0;
      const quality = d.quantityProduced > 0 ? (d.quantityCompliant / d.quantityProduced) * 100 : 100;
      return Math.max(0, Math.min(100, (availability * performance * quality) / 10000));
    });
    
    const trgData = productionData.map(d => {
      const target = d.hour === '12h-13h' || d.hour === '00h-01h' ? Math.round(currentTarget / 2) : currentTarget;
      const globalPerformance = d.quantityProduced > 0 ? (d.quantityProduced / target) * 100 : 0;
      const quality = d.quantityProduced > 0 ? (d.quantityCompliant / d.quantityProduced) * 100 : 100;
      return Math.max(0, Math.min(100, (globalPerformance * quality) / 100));
    });
    
    // ✅ CORRECTION CRITIQUE v1.4.10: Calculer échelle dynamique axe Y1 (arrêts)
    // Pour que 60 minutes corresponde visuellement à l'objectif horaire sur l'axe Y
    // Formule: max_y1 = 60 × (max_production / objectif_horaire)
    const maxProduction = Math.max(...produced, currentTarget) * 1.1; // +10% de marge
    const downtimeScale = (maxProduction / currentTarget) * 60;
    const y1MaxValue = Math.ceil(downtimeScale / 10) * 10; // Arrondir à 10 sup
    
    console.log(`📊 [AIC Chart - Échelle dynamique] Objectif=${currentTarget}, MaxProd=${maxProduction.toFixed(0)}, ÉchelleArrêts=${downtimeScale.toFixed(1)}min, Y1Max=${y1MaxValue}`);
    
    // Créer graphique
    const ctx = canvas.getContext('2d');
    window.reportChart = new Chart(ctx, {
      type: 'line',
      data: {
        labels: labels,
        datasets: [
          {
            label: 'Production',
            data: produced,
            borderColor: 'rgb(59, 130, 246)',
            backgroundColor: 'rgba(59, 130, 246, 0.1)',
            borderWidth: 3,
            fill: true,
            tension: 0.4,
            yAxisID: 'y'
          },
          {
            label: 'Conformes',
            data: compliant,
            borderColor: 'rgb(34, 197, 94)',
            backgroundColor: 'rgba(34, 197, 94, 0.1)',
            borderWidth: 2,
            fill: false,
            tension: 0.4,
            yAxisID: 'y'
          },
          {
            label: 'Objectif',
            data: objectives,
            borderColor: 'rgb(234, 88, 12)',
            backgroundColor: 'transparent',
            borderWidth: 2,
            borderDash: [5, 5],
            fill: false,
            pointRadius: 0,
            yAxisID: 'y'
          },
          {
            label: 'Arrêts (min)',
            data: downtimes,
            borderColor: 'rgb(249, 115, 22)',
            backgroundColor: 'rgba(249, 115, 22, 0.2)',
            borderWidth: 2,
            fill: true,
            tension: 0.4,
            yAxisID: 'y1'
          },
          {
            label: 'TRS (%)',
            data: trsData,
            borderColor: 'rgb(168, 85, 247)',
            backgroundColor: 'transparent',
            borderWidth: 2,
            fill: false,
            tension: 0.4,
            yAxisID: 'y2',
            hidden: false
          },
          {
            label: 'TRG (%)',
            data: trgData,
            borderColor: 'rgb(236, 72, 153)',
            backgroundColor: 'transparent',
            borderWidth: 2,
            borderDash: [3, 3],
            fill: false,
            tension: 0.4,
            yAxisID: 'y2',
            hidden: false
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        interaction: {
          mode: 'index',
          intersect: false
        },
        scales: {
          y: {
            type: 'linear',
            display: true,
            position: 'left',
            beginAtZero: true,
            title: {
              display: true,
              text: 'Production (unités)',
              font: { size: 14, weight: 'bold' }
            }
          },
          y1: {
            type: 'linear',
            display: true,
            position: 'right',
            beginAtZero: true,
            max: y1MaxValue, // ✅ Échelle dynamique (était 60 fixe)
            grid: { drawOnChartArea: false },
            title: {
              display: true,
              text: 'Arrêts (min)',
              font: { size: 12, weight: 'bold' },
              color: 'rgb(249, 115, 22)'
            }
          },
          y2: {
            type: 'linear',
            display: true,
            position: 'right',
            beginAtZero: true,
            max: 100,
            grid: { drawOnChartArea: false },
            title: {
              display: true,
              text: 'TRS/TRG (%)',
              font: { size: 12, weight: 'bold' },
              color: 'rgb(168, 85, 247)'
            }
          },
          x: {
            title: {
              display: true,
              text: 'Heure de Production',
              font: { size: 14, weight: 'bold' }
            }
          }
        },
        plugins: {
          legend: {
            position: 'top',
            labels: {
              padding: 15,
              font: { size: 12, weight: '500' },
              usePointStyle: true
            }
          },
          tooltip: {
            backgroundColor: 'rgba(17, 24, 39, 0.95)',
            titleFont: { size: 13, weight: 'bold' },
            bodyFont: { size: 12 },
            padding: 10,
            cornerRadius: 6
          }
        }
      }
    });
    
    console.log('✅ Graphique rapport AIC généré avec 6 courbes');
  };

  ProductionDashboard.prototype.generateAICReport = function() {
    console.log('📊 Génération rapport AIC dynamique...');
    
    const reportContent = this.generateReportContent();
    document.getElementById('reportContent').innerHTML = reportContent;
    
    // Attacher listeners
    attachSecurityInputListeners();
    attachReworkInputListeners();
    
    // Configurer event listeners boutons
    if (typeof this.setupReportModalListeners === 'function') {
      this.setupReportModalListeners();
    }
    
    document.getElementById('reportModal').classList.remove('hidden');
    
    // Générer graphique après affichage (attendre que le canvas soit dans le DOM)
    setTimeout(() => {
      this.generateReportChart();
    }, 100);
    
    console.log('✅ Rapport dynamique affiché');
  };

// ====================================================================
// FONCTION D'INITIALISATION
// ====================================================================

export function initAICReport() {
  console.log('✅ Module AIC Report Dynamique ES6 initialisé');
  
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
