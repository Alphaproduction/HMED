// ====================================================================
// SYSTÈME RAPPORT AIC COMPLET + COLONNE REPRISE DANS RAPPORT
// Date: 2025-10-20 - Version Corrigée
// ====================================================================

// Extension du ProductionDashboard pour gérer AIC et Reprise
(function() {
  'use strict';

  // ====================================================================
  // PARTIE 1: DONNÉES REPRISE (DANS RAPPORT AIC UNIQUEMENT)
  // ====================================================================
  
  // Variable globale pour l'état de la colonne reprise DANS LE RAPPORT
  window.showReworkInReport = localStorage.getItem('showReworkInReport') === 'true' || false;
  
  // Données reprise stockées en mémoire
  window.reworkData = new Map(); // Map(hour_team -> quantité)

  /**
   * Toggle affichage colonne Reprise DANS LE RAPPORT AIC
   */
  window.toggleReworkInReport = function() {
    window.showReworkInReport = !window.showReworkInReport;
    localStorage.setItem('showReworkInReport', window.showReworkInReport);
    
    // Régénérer le rapport avec/sans colonne reprise
    if (window.dashboard) {
      const reportContent = window.dashboard.generateReportContent();
      document.getElementById('reportContent').innerHTML = reportContent;
      
      // Réattacher les event listeners après régénération
      attachReworkInputListeners();
    }
    
    // Mettre à jour le bouton toggle dans le modal
    updateToggleButton();
    
    console.log('🔄 Colonne Reprise dans rapport:', window.showReworkInReport ? 'VISIBLE' : 'MASQUÉE');
  };

  /**
   * Mettre à jour l'apparence du bouton toggle
   */
  function updateToggleButton() {
    const toggleBtn = document.getElementById('toggleReworkInReportBtn');
    if (toggleBtn) {
      const icon = toggleBtn.querySelector('i');
      const text = toggleBtn.querySelector('.btn-text');
      if (window.showReworkInReport) {
        icon.className = 'fas fa-toggle-on';
        text.textContent = 'Masquer Reprise';
        toggleBtn.classList.remove('bg-gray-500', 'hover:bg-gray-600');
        toggleBtn.classList.add('bg-green-500', 'hover:bg-green-600');
      } else {
        icon.className = 'fas fa-toggle-off';
        text.textContent = 'Afficher Reprise';
        toggleBtn.classList.remove('bg-green-500', 'hover:bg-green-600');
        toggleBtn.classList.add('bg-gray-500', 'hover:bg-gray-600');
      }
    }
  }

  /**
   * Attacher event listeners aux inputs reprise du rapport
   */
  function attachReworkInputListeners() {
    const reworkInputs = document.querySelectorAll('.report-rework-input');
    reworkInputs.forEach(input => {
      input.addEventListener('change', function() {
        const hour = this.dataset.hour;
        const team = this.dataset.team;
        const quantity = parseInt(this.value) || 0;
        saveReworkQuantity(hour, team, quantity);
      });
    });
  }

  /**
   * Sauvegarder quantité reprise
   */
  window.saveReworkQuantity = async function(hour, team, quantity) {
    const key = `${hour}_${team}`;
    window.reworkData.set(key, parseInt(quantity) || 0);
    
    console.log(`✅ Reprise sauvegardée: ${key} = ${quantity}`);
    
    // Sauvegarder en DB si possible
    try {
      const response = await fetch('/api/production/save-rework', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          date: window.dashboard.currentDate,
          hour: hour,
          team_number: team,
          rework_quantity: parseInt(quantity) || 0
        })
      });
      
      if (response.ok) {
        console.log('✅ Reprise sauvegardée en DB');
        
        // Régénérer le rapport pour mettre à jour les KPIs
        if (window.dashboard) {
          const reportContent = window.dashboard.generateReportContent();
          document.getElementById('reportContent').innerHTML = reportContent;
          attachReworkInputListeners();
        }
      }
    } catch (error) {
      console.error('❌ Erreur sauvegarde reprise:', error);
    }
  };

  // ====================================================================
  // PARTIE 2: GÉNÉRATION CONTENU RAPPORT AIC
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
      
      // Récupérer arrêt
      const downtimeSpan = row.querySelector('.modern-downtime');
      const downtime = downtimeSpan ? parseInt(downtimeSpan.textContent.replace(' min', '')) || 0 : 0;
      
      // Récupérer reprise si existe
      const reworkKey = `${hour}_${team}`;
      const reworkQuantity = window.reworkData.get(reworkKey) || 0;
      
      // Récupérer justification arrêt
      const justification = this.justifiedDowntimes?.get(reworkKey);
      
      data.push({
        hour,
        team,
        quantityProduced,
        quantityCompliant,
        rejects,
        downtime,
        reworkQuantity,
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
    let totalRework = 0;
    let totalObjective = 0;
    
    productionData.forEach(row => {
      totalProduced += row.quantityProduced;
      totalCompliant += row.quantityCompliant;
      totalRejects += row.rejects;
      totalDowntime += row.downtime;
      totalRework += row.reworkQuantity;
      
      // Objectif: 2400/h sauf pauses (1200/h)
      const isBreakTime = (row.hour === '12h-13h' || row.hour === '00h-01h');
      totalObjective += isBreakTime ? 1200 : 2400;
    });
    
    // Calcul TRS (Taux Rendement Synthétique)
    const trs = totalObjective > 0 ? ((totalCompliant / totalObjective) * 100).toFixed(1) : 0;
    
    // Calcul TRG (Taux Rendement Global) - temps disponible
    const totalMinutes = productionData.length * 60; // 1h par ligne
    const availableMinutes = totalMinutes - totalDowntime;
    const trg = totalMinutes > 0 ? ((availableMinutes / totalMinutes) * 100).toFixed(1) : 0;
    
    // Calcul TRQ (Taux Rendement Qualité)
    const trq = totalProduced > 0 ? ((totalCompliant / totalProduced) * 100).toFixed(1) : 0;
    
    // Calcul TRQ avec reprise
    const totalGoodUnits = totalCompliant - totalRework;
    const trqWithRework = totalProduced > 0 ? ((totalGoodUnits / totalProduced) * 100).toFixed(1) : 0;
    
    return {
      totalProduced,
      totalCompliant,
      totalRejects,
      totalDowntime,
      totalRework,
      totalObjective,
      trs: parseFloat(trs),
      trg: parseFloat(trg),
      trq: parseFloat(trq),
      trqWithRework: parseFloat(trqWithRework),
      performance: totalObjective > 0 ? ((totalProduced / totalObjective) * 100).toFixed(1) : 0
    };
  };

  /**
   * Générer le contenu HTML du rapport AIC
   */
  ProductionDashboard.prototype.generateReportContent = function() {
    const productionData = this.getProductionDataForReport();
    const kpis = this.calculateReportKPIs(productionData);
    
    // Récupérer infos production
    const productName = document.getElementById('productName')?.value || 'Non spécifié';
    const productCode = document.getElementById('productCode')?.value || 'N/A';
    const fabricationOrder = this.currentFabricationOrder || 'N/A';
    const batchNumber = this.currentBatchNumber || 'N/A';
    
    // Filtrer les arrêts justifiés
    const justifiedDowntimes = productionData
      .filter(row => row.justification && row.downtime > 0)
      .map(row => ({
        hour: row.hour,
        team: `Équipe ${row.team}`,
        downtime: row.downtime,
        category: row.justification.category,
        cause: row.justification.cause,
        solution: row.justification.aiSolution ? 'Solution IA fournie' : 'En attente'
      }));
    
    // Générer HTML
    const html = `
      <div class="report-container" style="font-family: Arial, sans-serif; color: #1f2937;">
        
        <!-- BOUTON TOGGLE REPRISE EN HAUT DU RAPPORT -->
        <div style="margin-bottom: 20px; text-align: right;">
          <button id="toggleReworkInReportBtn" onclick="toggleReworkInReport()" style="background: ${window.showReworkInReport ? 'linear-gradient(135deg, #10b981 0%, #059669 100%)' : 'linear-gradient(135deg, #6b7280 0%, #4b5563 100%)'}; color: white; padding: 12px 24px; border-radius: 8px; border: none; cursor: pointer; font-weight: 600; box-shadow: 0 2px 4px rgba(0,0,0,0.1); transition: all 0.3s;">
            <i class="fas ${window.showReworkInReport ? 'fa-toggle-on' : 'fa-toggle-off'}" style="margin-right: 8px;"></i>
            <span class="btn-text">${window.showReworkInReport ? 'Masquer Reprise' : 'Afficher Reprise'}</span>
          </button>
        </div>

        <!-- EN-TÊTE RAPPORT -->
        <div class="report-header" style="background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: white; padding: 24px; border-radius: 12px; margin-bottom: 24px;">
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

        <!-- INFORMATIONS PRODUCTION -->
        <div class="production-info" style="background: #f3f4f6; padding: 20px; border-radius: 12px; margin-bottom: 24px;">
          <h2 style="font-size: 20px; font-weight: bold; color: #374151; margin: 0 0 16px 0; display: flex; align-items: center; gap: 8px;">
            <i class="fas fa-industry"></i>
            Informations Production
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

        <!-- INDICATEURS DE PERFORMANCE (KPI) -->
        <div class="kpi-section" style="margin-bottom: 24px;">
          <h2 style="font-size: 20px; font-weight: bold; color: #374151; margin: 0 0 16px 0; display: flex; align-items: center; gap: 8px;">
            <i class="fas fa-chart-line"></i>
            Indicateurs de Performance
          </h2>
          <div style="display: grid; grid-template-columns: repeat(3, 1fr); gap: 16px; margin-bottom: 16px;">
            <div class="kpi-card" style="background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: white; padding: 20px; border-radius: 12px; box-shadow: 0 4px 6px rgba(0,0,0,0.1);">
              <div style="font-size: 14px; opacity: 0.9; margin-bottom: 8px;">📊 TRS - Rendement Synthétique</div>
              <div style="font-size: 36px; font-weight: bold;">${kpis.trs}%</div>
              <div style="font-size: 12px; opacity: 0.8; margin-top: 4px;">Objectif: ≥ 85%</div>
            </div>
            <div class="kpi-card" style="background: linear-gradient(135deg, #f093fb 0%, #f5576c 100%); color: white; padding: 20px; border-radius: 12px; box-shadow: 0 4px 6px rgba(0,0,0,0.1);">
              <div style="font-size: 14px; opacity: 0.9; margin-bottom: 8px;">⏱️ TRG - Rendement Global</div>
              <div style="font-size: 36px; font-weight: bold;">${kpis.trg}%</div>
              <div style="font-size: 12px; opacity: 0.8; margin-top: 4px;">Temps disponible utilisé</div>
            </div>
            <div class="kpi-card" style="background: linear-gradient(135deg, #4facfe 0%, #00f2fe 100%); color: white; padding: 20px; border-radius: 12px; box-shadow: 0 4px 6px rgba(0,0,0,0.1);">
              <div style="font-size: 14px; opacity: 0.9; margin-bottom: 8px;">✅ TRQ - Rendement Qualité</div>
              <div style="font-size: 36px; font-weight: bold;">${kpis.trq}%</div>
              <div style="font-size: 12px; opacity: 0.8; margin-top: 4px;">${window.showReworkInReport && kpis.totalRework > 0 ? `Avec reprise: ${kpis.trqWithRework}%` : 'Conformité production'}</div>
            </div>
          </div>
        </div>

        <!-- STATISTIQUES PRODUCTION -->
        <div class="production-stats" style="background: white; padding: 20px; border-radius: 12px; box-shadow: 0 2px 4px rgba(0,0,0,0.1); margin-bottom: 24px;">
          <h2 style="font-size: 20px; font-weight: bold; color: #374151; margin: 0 0 16px 0; display: flex; align-items: center; gap: 8px;">
            <i class="fas fa-calculator"></i>
            Statistiques de Production
          </h2>
          <div style="display: grid; grid-template-columns: repeat(${window.showReworkInReport ? '3' : '2'}, 1fr); gap: 16px;">
            <div style="text-align: center; padding: 16px; background: #f9fafb; border-radius: 8px;">
              <div style="font-size: 14px; color: #6b7280; margin-bottom: 8px;">🎯 Objectif Total</div>
              <div style="font-size: 28px; font-weight: bold; color: #1f2937;">${kpis.totalObjective.toLocaleString()}</div>
              <div style="font-size: 12px; color: #9ca3af; margin-top: 4px;">tubes</div>
            </div>
            <div style="text-align: center; padding: 16px; background: #f9fafb; border-radius: 8px;">
              <div style="font-size: 14px; color: #6b7280; margin-bottom: 8px;">🏭 Quantité Produite</div>
              <div style="font-size: 28px; font-weight: bold; color: ${kpis.totalProduced >= kpis.totalObjective ? '#10b981' : '#f59e0b'};">${kpis.totalProduced.toLocaleString()}</div>
              <div style="font-size: 12px; color: #9ca3af; margin-top: 4px;">${kpis.performance}% de l'objectif</div>
            </div>
            <div style="text-align: center; padding: 16px; background: #f9fafb; border-radius: 8px;">
              <div style="font-size: 14px; color: #6b7280; margin-bottom: 8px;">✅ Quantité Conforme</div>
              <div style="font-size: 28px; font-weight: bold; color: #10b981;">${kpis.totalCompliant.toLocaleString()}</div>
              <div style="font-size: 12px; color: #9ca3af; margin-top: 4px;">${kpis.trq}% de conformité</div>
            </div>
            ${window.showReworkInReport ? `
            <div style="text-align: center; padding: 16px; background: #fef3c7; border-radius: 8px;">
              <div style="font-size: 14px; color: #92400e; margin-bottom: 8px;">🔄 Quantité en Reprise</div>
              <div style="font-size: 28px; font-weight: bold; color: #d97706;">${kpis.totalRework.toLocaleString()}</div>
              <div style="font-size: 12px; color: #92400e; margin-top: 4px;">À retravailler</div>
            </div>
            ` : ''}
            <div style="text-align: center; padding: 16px; background: #fee2e2; border-radius: 8px;">
              <div style="font-size: 14px; color: #991b1b; margin-bottom: 8px;">❌ Rebuts</div>
              <div style="font-size: 28px; font-weight: bold; color: #dc2626;">${kpis.totalRejects.toLocaleString()}</div>
              <div style="font-size: 12px; color: #991b1b; margin-top: 4px;">${kpis.totalProduced > 0 ? ((kpis.totalRejects / kpis.totalProduced) * 100).toFixed(1) : 0}% de perte</div>
            </div>
            <div style="text-align: center; padding: 16px; background: #fef3c7; border-radius: 8px;">
              <div style="font-size: 14px; color: #92400e; margin-bottom: 8px;">⏸️ Temps d'Arrêt Total</div>
              <div style="font-size: 28px; font-weight: bold; color: #d97706;">${kpis.totalDowntime}</div>
              <div style="font-size: 12px; color: #92400e; margin-top: 4px;">minutes</div>
            </div>
          </div>
        </div>

        <!-- TABLEAU DE PRODUCTION DÉTAILLÉ -->
        <div class="production-table" style="background: white; padding: 20px; border-radius: 12px; box-shadow: 0 2px 4px rgba(0,0,0,0.1); margin-bottom: 24px; overflow-x: auto;">
          <h2 style="font-size: 20px; font-weight: bold; color: #374151; margin: 0 0 16px 0; display: flex; align-items: center; gap: 8px;">
            <i class="fas fa-table"></i>
            Détail Production Horaire
          </h2>
          <table style="width: 100%; border-collapse: collapse; font-size: 14px;">
            <thead>
              <tr style="background: #f3f4f6; border-bottom: 2px solid #e5e7eb;">
                <th style="padding: 12px; text-align: left; font-weight: 600; color: #374151;">Heure</th>
                <th style="padding: 12px; text-align: center; font-weight: 600; color: #374151;">Équipe</th>
                <th style="padding: 12px; text-align: right; font-weight: 600; color: #374151;">Produite</th>
                <th style="padding: 12px; text-align: right; font-weight: 600; color: #374151;">Conforme</th>
                <th style="padding: 12px; text-align: right; font-weight: 600; color: #374151;">Rebuts</th>
                ${window.showReworkInReport ? '<th style="padding: 12px; text-align: right; font-weight: 600; color: #374151;">Reprise</th>' : ''}
                <th style="padding: 12px; text-align: right; font-weight: 600; color: #374151;">Arrêts (min)</th>
                <th style="padding: 12px; text-align: left; font-weight: 600; color: #374151;">Commentaire</th>
              </tr>
            </thead>
            <tbody>
              ${productionData.map((row, index) => `
                <tr style="border-bottom: 1px solid #e5e7eb; ${index % 2 === 0 ? 'background: #f9fafb;' : ''}">
                  <td style="padding: 12px; font-weight: 500;">${row.hour || 'N/A'}</td>
                  <td style="padding: 12px; text-align: center;">
                    <span style="background: ${row.team === 1 ? '#dbeafe' : '#dcfce7'}; color: ${row.team === 1 ? '#1e40af' : '#166534'}; padding: 4px 12px; border-radius: 12px; font-weight: 600; font-size: 12px;">
                      Éq. ${row.team}
                    </span>
                  </td>
                  <td style="padding: 12px; text-align: right; font-weight: 600;">${row.quantityProduced.toLocaleString()}</td>
                  <td style="padding: 12px; text-align: right; color: #10b981; font-weight: 600;">${row.quantityCompliant.toLocaleString()}</td>
                  <td style="padding: 12px; text-align: right; color: #dc2626; font-weight: 600;">${row.rejects.toLocaleString()}</td>
                  ${window.showReworkInReport ? `
                  <td style="padding: 8px; text-align: right;">
                    <input type="number" 
                           class="report-rework-input" 
                           data-hour="${row.hour}" 
                           data-team="${row.team}"
                           value="${row.reworkQuantity}" 
                           min="0"
                           style="width: 80px; padding: 6px; border: 2px solid #f59e0b; border-radius: 6px; background: #fef3c7; text-align: center; font-weight: 600; color: #92400e;" />
                  </td>
                  ` : ''}
                  <td style="padding: 12px; text-align: right; ${row.downtime > 0 ? 'color: #dc2626; font-weight: 600;' : ''}">${row.downtime > 0 ? row.downtime : '-'}</td>
                  <td style="padding: 12px; font-size: 12px; color: #6b7280;">${row.comment || '-'}</td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>

        <!-- ARRÊTS JUSTIFIÉS -->
        ${justifiedDowntimes.length > 0 ? `
        <div class="downtimes-section" style="background: white; padding: 20px; border-radius: 12px; box-shadow: 0 2px 4px rgba(0,0,0,0.1); margin-bottom: 24px;">
          <h2 style="font-size: 20px; font-weight: bold; color: #374151; margin: 0 0 16px 0; display: flex; align-items: center; gap: 8px;">
            <i class="fas fa-pause-circle"></i>
            Arrêts Justifiés (${justifiedDowntimes.length})
          </h2>
          <div style="display: grid; gap: 12px;">
            ${justifiedDowntimes.map(downtime => `
              <div style="background: #fef3c7; border-left: 4px solid #d97706; padding: 16px; border-radius: 8px;">
                <div style="display: flex; justify-content: space-between; align-items: start; margin-bottom: 8px;">
                  <div>
                    <span style="font-weight: 600; color: #92400e;">${downtime.hour}</span>
                    <span style="margin: 0 8px; color: #d97706;">•</span>
                    <span style="color: #92400e;">${downtime.team}</span>
                  </div>
                  <span style="background: #dc2626; color: white; padding: 4px 12px; border-radius: 12px; font-weight: 600; font-size: 12px;">
                    ${downtime.downtime} min
                  </span>
                </div>
                <div style="font-size: 14px; color: #92400e; margin-bottom: 4px;">
                  <strong>Catégorie:</strong> ${downtime.category}
                </div>
                <div style="font-size: 14px; color: #92400e; margin-bottom: 4px;">
                  <strong>Cause:</strong> ${downtime.cause}
                </div>
                <div style="font-size: 12px; color: #78716c; margin-top: 8px; padding: 8px; background: white; border-radius: 4px;">
                  <i class="fas fa-lightbulb" style="color: #d97706; margin-right: 4px;"></i>
                  ${downtime.solution}
                </div>
              </div>
            `).join('')}
          </div>
        </div>
        ` : ''}

        <!-- RECOMMANDATIONS -->
        <div class="recommendations" style="background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: white; padding: 20px; border-radius: 12px; margin-bottom: 24px;">
          <h2 style="font-size: 20px; font-weight: bold; margin: 0 0 16px 0; display: flex; align-items: center; gap: 8px;">
            <i class="fas fa-lightbulb"></i>
            Recommandations AIC
          </h2>
          <ul style="margin: 0; padding-left: 20px; line-height: 1.8;">
            ${kpis.trs < 85 ? '<li><strong>TRS en dessous de l\'objectif (85%):</strong> Analyser les causes d\'arrêts et optimiser les changements de série</li>' : ''}
            ${kpis.trq < 98 ? '<li><strong>Taux de qualité perfectible:</strong> Revoir les paramètres machines et former les opérateurs aux bonnes pratiques</li>' : ''}
            ${kpis.totalDowntime > 120 ? '<li><strong>Temps d\'arrêt élevé:</strong> Planifier maintenance préventive et améliorer l\'approvisionnement matières</li>' : ''}
            ${kpis.totalRework > 0 && window.showReworkInReport ? '<li><strong>Reprise détectée:</strong> Identifier les causes racines et mettre en place actions correctives</li>' : ''}
            ${justifiedDowntimes.length === 0 ? '<li><strong>Arrêts non justifiés:</strong> Utiliser le système IA pour documenter tous les arrêts</li>' : ''}
            <li><strong>Suivi continu:</strong> Consulter régulièrement les solutions IA pour chaque arrêt enregistré</li>
          </ul>
        </div>

        <!-- FOOTER -->
        <div class="report-footer" style="text-align: center; color: #9ca3af; font-size: 12px; padding: 16px; border-top: 1px solid #e5e7eb;">
          <p style="margin: 0;">Rapport généré automatiquement le ${new Date().toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' })}</p>
          <p style="margin: 4px 0 0 0;">Système MES - Production Cosmétique | © 2025</p>
        </div>

      </div>
    `;
    
    return html;
  };

  // ====================================================================
  // PARTIE 3: TÉLÉCHARGER PDF AVEC html2pdf.js
  // ====================================================================

  ProductionDashboard.prototype.downloadReportPDF = function() {
    console.log('📥 Génération PDF...');
    
    // Afficher indicateur de chargement
    const originalContent = document.getElementById('reportContent').innerHTML;
    
    document.getElementById('reportContent').innerHTML = `
      <div style="text-align: center; padding: 40px;">
        <div style="display: inline-block; width: 50px; height: 50px; border: 4px solid #e5e7eb; border-top-color: #3b82f6; border-radius: 50%; animation: spin 1s linear infinite;"></div>
        <p style="margin-top: 16px; color: #6b7280; font-weight: 600;">Génération du PDF en cours...</p>
      </div>
      <style>
        @keyframes spin {
          to { transform: rotate(360deg); }
        }
      </style>
    `;
    
    // Générer le contenu
    const reportContent = this.generateReportContent();
    
    // Créer élément temporaire pour le PDF
    const element = document.createElement('div');
    element.innerHTML = reportContent;
    element.style.padding = '20px';
    element.style.backgroundColor = 'white';
    
    // Vérifier si html2pdf est chargé
    if (typeof html2pdf === 'undefined') {
      console.error('❌ html2pdf.js non chargé');
      alert('Erreur: Bibliothèque PDF non disponible. Veuillez rafraîchir la page.');
      document.getElementById('reportContent').innerHTML = originalContent;
      return;
    }
    
    // Options PDF
    const opt = {
      margin: [10, 10, 10, 10],
      filename: `Rapport_AIC_${this.currentDate.replace(/-/g, '')}.pdf`,
      image: { type: 'jpeg', quality: 0.98 },
      html2canvas: { 
        scale: 2,
        useCORS: true,
        logging: false
      },
      jsPDF: { 
        unit: 'mm', 
        format: 'a4', 
        orientation: 'portrait' 
      }
    };
    
    // Générer et télécharger PDF
    html2pdf()
      .set(opt)
      .from(element)
      .save()
      .then(() => {
        console.log('✅ PDF téléchargé avec succès');
        document.getElementById('reportContent').innerHTML = originalContent;
        attachReworkInputListeners();
        
        // Notification succès
        const notification = document.createElement('div');
        notification.innerHTML = `
          <div style="position: fixed; top: 20px; right: 20px; background: #10b981; color: white; padding: 16px 24px; border-radius: 8px; box-shadow: 0 4px 6px rgba(0,0,0,0.1); z-index: 10000; animation: slideIn 0.3s ease-out;">
            <i class="fas fa-check-circle" style="margin-right: 8px;"></i>
            PDF téléchargé avec succès !
          </div>
          <style>
            @keyframes slideIn {
              from { transform: translateX(400px); opacity: 0; }
              to { transform: translateX(0); opacity: 1; }
            }
          </style>
        `;
        document.body.appendChild(notification);
        setTimeout(() => notification.remove(), 3000);
      })
      .catch(error => {
        console.error('❌ Erreur génération PDF:', error);
        alert('Erreur lors de la génération du PDF. Veuillez réessayer.');
        document.getElementById('reportContent').innerHTML = originalContent;
        attachReworkInputListeners();
      });
  };

  // ====================================================================
  // PARTIE 4: ENVOYER PAR EMAIL
  // ====================================================================

  ProductionDashboard.prototype.emailReport = function() {
    console.log('📧 Préparation email...');
    
    const reportContent = this.generateReportContent();
    const productName = document.getElementById('productName')?.value || 'Production';
    
    // Créer version texte simplifiée pour email
    const productionData = this.getProductionDataForReport();
    const kpis = this.calculateReportKPIs(productionData);
    
    const textContent = `
RAPPORT AIC - AMÉLIORATION CONTINUE INDUSTRIELLE
Date: ${this.currentDate}
Produit: ${productName}

═══════════════════════════════════════════════
INDICATEURS DE PERFORMANCE
═══════════════════════════════════════════════

📊 TRS (Rendement Synthétique): ${kpis.trs}%
⏱️ TRG (Rendement Global): ${kpis.trg}%
✅ TRQ (Rendement Qualité): ${kpis.trq}%
${window.showReworkInReport && kpis.totalRework > 0 ? `🔄 TRQ avec reprise: ${kpis.trqWithRework}%\n` : ''}
═══════════════════════════════════════════════
STATISTIQUES PRODUCTION
═══════════════════════════════════════════════

🎯 Objectif Total: ${kpis.totalObjective.toLocaleString()} tubes
🏭 Quantité Produite: ${kpis.totalProduced.toLocaleString()} tubes (${kpis.performance}%)
✅ Quantité Conforme: ${kpis.totalCompliant.toLocaleString()} tubes
❌ Rebuts: ${kpis.totalRejects.toLocaleString()} tubes
${window.showReworkInReport ? `🔄 Reprise: ${kpis.totalRework.toLocaleString()} tubes\n` : ''}⏸️ Temps d'Arrêt: ${kpis.totalDowntime} minutes

═══════════════════════════════════════════════

Pour consulter le rapport détaillé avec graphiques et tableaux,
veuillez ouvrir l'application MES et générer le PDF.

Cordialement,
Système MES - Production Cosmétique
    `.trim();
    
    const subject = `Rapport AIC - ${productName} - ${this.currentDate}`;
    const body = encodeURIComponent(textContent);
    
    // Ouvrir client email
    window.location.href = `mailto:?subject=${encodeURIComponent(subject)}&body=${body}`;
    
    // Notification
    const notification = document.createElement('div');
    notification.innerHTML = `
      <div style="position: fixed; top: 20px; right: 20px; background: #3b82f6; color: white; padding: 16px 24px; border-radius: 8px; box-shadow: 0 4px 6px rgba(0,0,0,0.1); z-index: 10000; animation: slideIn 0.3s ease-out;">
        <i class="fas fa-envelope" style="margin-right: 8px;"></i>
        Client email ouvert avec le rapport
      </div>
      <style>
        @keyframes slideIn {
          from { transform: translateX(400px); opacity: 0; }
          to { transform: translateX(0); opacity: 1; }
        }
      </style>
    `;
    document.body.appendChild(notification);
    setTimeout(() => notification.remove(), 3000);
    
    console.log('✅ Email préparé');
  };

  // ====================================================================
  // PARTIE 5: IMPRIMER RAPPORT
  // ====================================================================

  ProductionDashboard.prototype.printReport = function() {
    console.log('🖨️ Impression rapport...');
    
    const reportContent = this.generateReportContent();
    
    const printWindow = window.open('', '_blank');
    printWindow.document.write(`
      <!DOCTYPE html>
      <html lang="fr">
      <head>
        <meta charset="UTF-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>Rapport AIC - ${this.currentDate}</title>
        <link href="https://cdn.jsdelivr.net/npm/@fortawesome/fontawesome-free@6.4.0/css/all.min.css" rel="stylesheet">
        <style>
          * {
            margin: 0;
            padding: 0;
            box-sizing: border-box;
          }
          
          body {
            font-family: Arial, sans-serif;
            padding: 20px;
            background: white;
          }
          
          @media print {
            body {
              padding: 0;
            }
            
            .report-container {
              page-break-inside: avoid;
            }
            
            .kpi-section,
            .production-stats,
            .production-table,
            .downtimes-section {
              page-break-inside: avoid;
            }
            
            @page {
              margin: 2cm;
            }
          }
        </style>
      </head>
      <body>
        ${reportContent}
        <script>
          window.onload = function() {
            setTimeout(() => {
              window.print();
            }, 500);
          };
        </script>
      </body>
      </html>
    `);
    
    printWindow.document.close();
    
    console.log('✅ Fenêtre d\'impression ouverte');
  };

  // ====================================================================
  // PARTIE 6: OUVRIR MODAL RAPPORT AVEC CONTENU
  // ====================================================================

  ProductionDashboard.prototype.openAICReport = function() {
    console.log('📊 Ouverture rapport AIC...');
    
    // Générer le contenu
    const reportContent = this.generateReportContent();
    
    // Injecter dans le modal
    document.getElementById('reportContent').innerHTML = reportContent;
    
    // Attacher listeners aux inputs reprise
    attachReworkInputListeners();
    
    // Afficher le modal
    document.getElementById('reportModal').classList.remove('hidden');
    
    console.log('✅ Rapport AIC affiché');
  };

  console.log('✅ Module AIC Report Complete (Version Corrigée) chargé');

})();
