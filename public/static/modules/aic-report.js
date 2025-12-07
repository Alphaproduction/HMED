/**
 * 📊 SYSTÈME RAPPORT AIC COMPLET - MODULE ES6
 * Version Dynamique avec Sections Sécurité et Reprise
 * Extension du ProductionDashboard pour générer rapports AIC
 * 
 * @version 4.0.119 (v9.5.48) - Section informations complémentaires compacte (1 ligne)
 * @date 2025-12-02
 * 
 * v4.0.119 (2025-12-02):
 * - 🔥 AMÉLIORATION: Textarea compact (1 seule ligne à l'état initial)
 * - ✅ S'agrandit automatiquement selon le texte saisi par l'opérateur
 * - ✅ Hauteur min: 36px (1 ligne) → max: 500px
 * - ✅ Interface épurée et compacte
 * 
 * v4.0.118 (2025-12-02):
 * - 🔥 NOUVEAU: Bouton "Ajouter des informations complémentaires" après Top 3 Arrêts
 * - ✅ Section avec textarea adaptatif (auto-resize selon contenu)
 * - ✅ Sauvegarde automatique dans localStorage par date
 * - ✅ Animation d'ouverture/fermeture fluide
 * - ✅ Inclus dans le rapport imprimé
 * 
 * v4.0.117 (2025-12-01):
 * - 🔥 NOUVEAU: Bouton "Ajouter" sous le bouton "Modifier" pour chaque changement
 * - ✅ Permet d'ajouter un nouveau changement indépendant directement depuis chaque entrée
 * - ✅ Les changements sont affichés séparément, non additionnés
 * 
 * v4.0.116 (2025-12-01):
 * - 🔥 CAUSE RACINE: collectReportData() ne transmettait pas type/impactTRS des justifications DB
 * - ✅ FIX: app.js collectReportData() ajoute maintenant type, impactTRS, impact_trs
 * - ✅ Le filtre Top 3 peut enfin identifier les arrêts planifiés correctement
 * 
 * v4.0.115 (2025-12-01):
 * - 🔥 FIX SIMPLIFIÉ: Utilise directement type='planned' ou impactTRS=0 du système
 * - ✅ Plus besoin de liste de catégories - le système de justification gère déjà
 * - ✅ type='planned' OU impactTRS=0 → Exclu du Top 3
 * - ✅ type='unplanned' OU impactTRS=1 → Inclus dans Top 3
 * 
 * v4.0.114 (2025-12-01):
 * - 🔥 FIX AMÉLIORÉ: Top 3 Arrêts NON PLANIFIÉS - Liste catégories étendue
 * - ✅ Exclusion: Début/Fin de Poste, Changement Série/Format, Changement OF
 * - ✅ Exclusion: Nettoyage Planifié, Réunion, Formation, Pause Repas
 * - ✅ Vérification du TYPE (planned/unplanned) + catégorie + impactTRS
 * 
 * v4.0.113 (2025-12-01):
 * - 🔥 FIX: Top 3 Arrêts les Plus Impactants affiche UNIQUEMENT les arrêts NON PLANIFIÉS
 * - ✅ Exclusion des arrêts planifiés (catégorie "Arrêts Planifiés" ou impactTRS=0)
 * - ✅ Les pauses, maintenances préventives, changements de série planifiés sont exclus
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
  showFormatChangeInReport: localStorage.getItem('showFormatChangeInReport') === 'true' || false,
  reworkData: new Map(),              // Map(hour_team -> quantité)
  securityReports: new Map(),         // Map(fieldId -> {hour, team, issue, action, resolved})
  reworkDetailedData: new Map(),      // Map(fieldId -> {hour, team, quantity, reconditioned, nonCompliant, defect})
  formatChangeData: {                 // 🔥 v9.5.35: Données changement de format
    lastPieceTime: '',                // Heure dernière pièce (ancien format)
    firstBoxTime: '',                 // Heure premier carton (nouveau format)
    deductions: []                    // [{type, duration, description}]
  },
  // 🔥 v9.5.39: Liste des changements de format (multiples indépendants)
  formatChanges: [],                  // [{id, lastPieceTime, firstBoxTime, deductions, grossTime, netTime}]
  securityFieldCounter: 0,
  reworkFieldCounter: 0,
  formatDeductionCounter: 0,
  formatChangeCounter: 0
};

// 🔥 v9.5.35: Initialiser showFormatChangeInReport dans window
window.showFormatChangeInReport = state.showFormatChangeInReport;
// 🔥 v9.5.39: Initialiser la liste des changements
window.formatChanges = state.formatChanges;

// ====================================================================
// 🔥 v9.6.68: ÉDITION QUANTITÉS PAR ÉQUIPE DANS RAPPORT AIC
// Permet à l'opérateur de corriger les quantités si mal déclarées
// ====================================================================

/**
 * Démarrer l'édition d'une valeur d'équipe
 * @param {number} team - Numéro d'équipe (1 ou 2)
 * @param {string} field - Champ à éditer ('produced' ou 'compliant')
 * @param {number} currentValue - Valeur actuelle
 */
window.editTeamProduction = function(team, field, currentValue) {
  console.log(`✏️ [v9.6.68] Édition Équipe ${team}, ${field} = ${currentValue}`);
  
  const elementId = `team${team}${field.charAt(0).toUpperCase() + field.slice(1)}Value`;
  const element = document.getElementById(elementId);
  if (!element) {
    console.error(`❌ Élément ${elementId} non trouvé`);
    return;
  }
  
  // Créer l'input d'édition
  const originalValue = currentValue;
  element.innerHTML = `
    <input type="number" 
           id="${elementId}Input" 
           value="${currentValue}" 
           min="0"
           style="width: 100px; padding: 6px 10px; font-size: 18px; font-weight: bold; text-align: center; 
                  border: 2px solid #3b82f6; border-radius: 6px; outline: none;"
           data-original="${originalValue}"
           data-team="${team}"
           data-field="${field}" />
    <div style="display: flex; gap: 4px; justify-content: center; margin-top: 6px;">
      <button onclick="saveTeamProduction(${team}, '${field}')" 
              style="background: #10b981; color: white; border: none; padding: 4px 12px; border-radius: 4px; cursor: pointer; font-size: 12px;">
        ✓ OK
      </button>
      <button onclick="cancelTeamEdit(${team}, '${field}', ${originalValue})" 
              style="background: #ef4444; color: white; border: none; padding: 4px 12px; border-radius: 4px; cursor: pointer; font-size: 12px;">
        ✕
      </button>
    </div>
  `;
  
  // Focus sur l'input
  const input = document.getElementById(`${elementId}Input`);
  if (input) {
    input.focus();
    input.select();
    
    // Gestion des touches
    input.addEventListener('keydown', function(e) {
      if (e.key === 'Enter') {
        saveTeamProduction(team, field);
      } else if (e.key === 'Escape') {
        cancelTeamEdit(team, field, originalValue);
      }
    });
  }
};

/**
 * Annuler l'édition
 */
window.cancelTeamEdit = function(team, field, originalValue) {
  const elementId = `team${team}${field.charAt(0).toUpperCase() + field.slice(1)}Value`;
  const element = document.getElementById(elementId);
  if (element) {
    const color = field === 'produced' ? 
      (team === 1 ? '#1e40af' : '#9d174d') : '#10b981';
    element.innerHTML = `
      <span style="font-size: 22px; font-weight: bold; color: ${color};">${originalValue.toLocaleString()}</span>
      <button onclick="editTeamProduction(${team}, '${field}', ${originalValue})" 
              style="margin-left: 8px; background: transparent; border: 1px solid #d1d5db; padding: 2px 8px; 
                     border-radius: 4px; cursor: pointer; font-size: 11px; color: #6b7280;"
              title="Modifier cette valeur">
        ✏️
      </button>
    `;
  }
};

/**
 * Sauvegarder la modification
 */
window.saveTeamProduction = async function(team, field) {
  const elementId = `team${team}${field.charAt(0).toUpperCase() + field.slice(1)}Value`;
  const input = document.getElementById(`${elementId}Input`);
  if (!input) return;
  
  const newValue = parseInt(input.value) || 0;
  const originalValue = parseInt(input.dataset.original) || 0;
  
  if (newValue === originalValue) {
    cancelTeamEdit(team, field, originalValue);
    return;
  }
  
  // Demander la raison
  const reason = prompt(
    `📝 Correction Équipe ${team}\n\n` +
    `${field === 'produced' ? '🏭 Produite' : '✅ Conforme'}\n` +
    `Ancienne valeur: ${originalValue.toLocaleString()}\n` +
    `Nouvelle valeur: ${newValue.toLocaleString()}\n\n` +
    `Raison de la correction (optionnel):`,
    ''
  );
  
  if (reason === null) {
    cancelTeamEdit(team, field, originalValue);
    return;
  }
  
  // Obtenir la date courante du rapport
  const currentDate = window.dashboard?.currentDate || new Date().toISOString().split('T')[0];
  const fieldName = field === 'produced' ? 'quantity_produced' : 'quantity_compliant';
  
  console.log(`💾 [v9.6.68] Sauvegarde: Équipe ${team}, ${fieldName} = ${newValue}`);
  
  try {
    // Désactiver l'input
    input.disabled = true;
    input.style.opacity = '0.5';
    
    const response = await fetch('/api/production/team-correction', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        date: currentDate,
        team: team,
        field: fieldName,
        value: newValue,
        reason: reason || null
      })
    });
    
    const result = await response.json();
    
    if (!result.success) {
      throw new Error(result.error || 'Erreur de sauvegarde');
    }
    
    console.log(`✅ [v9.6.82] Correction sauvegardée:`, result);
    
    // 🔥 v9.6.82: Si on modifie Produite, Conforme est automatiquement mis à jour
    if (field === 'produced' && result.correction?.autoAdjusted) {
      showAICToast(`✅ Équipe ${team} mise à jour:\n🏭 Produite: ${originalValue.toLocaleString()} → ${newValue.toLocaleString()}\n✅ Conforme: auto-ajusté à ${newValue.toLocaleString()}`, 'success');
      
      // Mettre à jour aussi l'affichage de Conforme
      const compliantElementId = `team${team}CompliantValue`;
      const compliantElement = document.getElementById(compliantElementId);
      if (compliantElement) {
        compliantElement.innerHTML = `
          <span style="font-size: 22px; font-weight: bold; color: #10b981;">${newValue.toLocaleString()}</span>
          <button onclick="editTeamProduction(${team}, 'compliant', ${newValue})" 
                  style="margin-left: 8px; background: transparent; border: 1px solid #d1d5db; padding: 2px 8px; 
                         border-radius: 4px; cursor: pointer; font-size: 11px; color: #6b7280;"
                  title="Modifier cette valeur">
            ✏️
          </button>
        `;
      }
    } else {
      showAICToast(`✅ Équipe ${team} mise à jour: ${originalValue.toLocaleString()} → ${newValue.toLocaleString()}`, 'success');
    }
    
    // Mettre à jour l'affichage avec la nouvelle valeur
    const color = field === 'produced' ? 
      (team === 1 ? '#1e40af' : '#9d174d') : '#10b981';
    const element = document.getElementById(elementId);
    if (element) {
      element.innerHTML = `
        <span style="font-size: 22px; font-weight: bold; color: ${color};">${newValue.toLocaleString()}</span>
        <button onclick="editTeamProduction(${team}, '${field}', ${newValue})" 
                style="margin-left: 8px; background: transparent; border: 1px solid #d1d5db; padding: 2px 8px; 
                       border-radius: 4px; cursor: pointer; font-size: 11px; color: #6b7280;"
                title="Modifier cette valeur">
          ✏️
        </button>
      `;
    }
    
    // 🔥 v9.6.82: Mettre à jour aussi les rebuts (Produite - Conforme = 0 quand égaux)
    if (field === 'produced') {
      const rebutsElementId = `team${team}RebutsValue`;
      const rebutsElement = document.getElementById(rebutsElementId);
      if (rebutsElement) {
        rebutsElement.innerHTML = `<span style="font-size: 22px; font-weight: bold; color: #dc2626;">0</span>`;
      }
    }
    
    // 🚨 v9.6.77: PROTECTION COMPLÈTE CONTRE ÉCRASEMENT
    // CAUSE RACINE DÉFINITIVE: D1 eventual consistency + loadProductionData() + événements input
    // SOLUTION: Flag global + Cache local avec priorité absolue
    console.log('🚨 [v9.6.77] ACTIVATION PROTECTION CORRECTION ÉQUIPE AIC');
    window.TEAM_CORRECTION_IN_PROGRESS = true;
    window.TEAM_CORRECTION_TIMESTAMP = Date.now();
    
    // 🔥 v9.6.77: SYNCHRONISATION COMPLÈTE après correction
    console.log('🔄 [v9.6.77] Synchronisation complète après correction équipe...');
    
    try {
      // 0️⃣ CRITIQUE: Vider le buffer ProductionSync pour éviter réécriture des anciennes valeurs
      if (window.ProductionSync) {
        console.log('🧹 [v9.6.77] Nettoyage ProductionSync avant synchronisation...');
        window.ProductionSync.syncBuffer?.clear();
        window.ProductionSync.clearDirtyRows?.();
        // Annuler tous les timers de debounce en attente
        if (window.ProductionSync.debounceTimers) {
          window.ProductionSync.debounceTimers.forEach((timer) => clearTimeout(timer));
          window.ProductionSync.debounceTimers.clear();
        }
        if (window.ProductionSync.batchTimer) {
          clearTimeout(window.ProductionSync.batchTimer);
          window.ProductionSync.batchTimer = null;
        }
        console.log('✅ [v9.6.77] ProductionSync nettoyé - aucune sauvegarde en attente');
      }
      
      // 1️⃣ Récupérer les données fraîches depuis le serveur
      // 🔥 v9.6.77: Attendre un peu que D1 propage les données (eventual consistency)
      console.log('⏳ [v9.6.77] Attente 500ms pour propagation D1...');
      await new Promise(resolve => setTimeout(resolve, 500));
      
      const freshResponse = await fetch(`/api/production/${currentDate}`);
      const freshData = await freshResponse.json();
      
      if (freshData.success && freshData.data) {
        console.log(`✅ [v9.6.77] ${freshData.data.length} lignes récupérées depuis D1`);
        
        // 🚨 v9.6.77: CRÉER CACHE DE CORRECTION AVEC PRIORITÉ ABSOLUE
        // Ce cache sera utilisé par mergeDataFromD1() pour ignorer les données D1 obsolètes
        const teamData = freshData.data.filter(r => r.team_number === team);
        window.TEAM_CORRECTION_CACHE = {
          timestamp: Date.now(),
          team: team,
          date: currentDate,
          data: teamData,
          correction: {
            field: fieldName,
            oldValue: originalValue,
            newValue: newValue
          }
        };
        console.log(`✅ [v9.6.77] Cache correction créé: équipe ${team}, ${teamData.length} lignes`);
        
        // 2️⃣ Mettre à jour AppContext.freshData (source de vérité)
        if (window.AppContext) {
          window.AppContext.freshData = freshData.data;
          window.AppContext.lastFreshDataUpdate = Date.now();
          console.log('✅ [v9.6.77] AppContext.freshData synchronisé');
        }
        
        // 3️⃣ Mettre à jour le tableau principal avec les nouvelles valeurs
        // Trouver les lignes de l'équipe modifiée et mettre à jour les inputs
        const teamRows = freshData.data.filter((row) => row.team_number === team);
        let updatedRowsCount = 0;
        
        for (const row of teamRows) {
          const rowId = String(row.id);
          const tableRow = document.querySelector(`tr[data-id="${rowId}"]`);
          
          if (tableRow) {
            // Mettre à jour quantity_produced
            const prodInput = tableRow.querySelector('[data-field="quantity_produced"]');
            if (prodInput && row.quantity_produced !== null) {
              const newProdValue = parseInt(row.quantity_produced) || 0;
              if (prodInput.value !== String(newProdValue)) {
                prodInput.value = newProdValue;
                updatedRowsCount++;
                console.log(`🔄 [v9.6.72] Mise à jour tableau: ligne ${rowId} (${row.hour}) produced = ${newProdValue}`);
              }
            }
            
            // Mettre à jour quantity_compliant
            const compInput = tableRow.querySelector('[data-field="quantity_compliant"]');
            if (compInput && row.quantity_compliant !== null) {
              const newCompValue = parseInt(row.quantity_compliant) || 0;
              if (compInput.value !== String(newCompValue)) {
                compInput.value = newCompValue;
                console.log(`🔄 [v9.6.72] Mise à jour tableau: ligne ${rowId} (${row.hour}) compliant = ${newCompValue}`);
              }
            }
            
            // 🔥 v9.6.72: Marquer la ligne comme "propre" dans ProductionStateManager
            // pour éviter que ProductionSync ne la resauvegarde avec les anciennes valeurs
            if (window.ProductionStateManager?.confirmAndClean) {
              window.ProductionStateManager.confirmAndClean(rowId);
            }
            if (window.ProductionSync?.dirtyRows) {
              window.ProductionSync.dirtyRows.delete(rowId);
            }
          }
        }
        
        console.log(`✅ [v9.6.72] ${updatedRowsCount} lignes du tableau mises à jour pour équipe ${team}`);
        
        // 4️⃣ 🔥 v9.6.73: METTRE À JOUR LE RAPPORT AIC avec les nouvelles données
        // Recalculer les totaux depuis freshData
        const team1Data = freshData.data.filter((r) => r.team_number === 1);
        const team2Data = freshData.data.filter((r) => r.team_number === 2);
        
        const newTeam1Produced = team1Data.reduce((sum, r) => sum + (parseInt(r.quantity_produced) || 0), 0);
        const newTeam1Compliant = team1Data.reduce((sum, r) => sum + (parseInt(r.quantity_compliant) || 0), 0);
        const newTeam2Produced = team2Data.reduce((sum, r) => sum + (parseInt(r.quantity_produced) || 0), 0);
        const newTeam2Compliant = team2Data.reduce((sum, r) => sum + (parseInt(r.quantity_compliant) || 0), 0);
        
        const totalProduced = newTeam1Produced + newTeam2Produced;
        const totalCompliant = newTeam1Compliant + newTeam2Compliant;
        const totalRebuts = totalProduced - totalCompliant;
        
        console.log(`📊 [v9.6.73] Nouveaux totaux: Team1=${newTeam1Produced}, Team2=${newTeam2Produced}, Total=${totalProduced}`);
        
        // Mettre à jour l'affichage du rapport AIC
        // Team 1 Produit
        const team1ProdEl = document.getElementById('team1ProducedValue');
        if (team1ProdEl) {
          const span = team1ProdEl.querySelector('span');
          if (span) span.textContent = newTeam1Produced.toLocaleString();
        }
        
        // Team 2 Produit  
        const team2ProdEl = document.getElementById('team2ProducedValue');
        if (team2ProdEl) {
          const span = team2ProdEl.querySelector('span');
          if (span) span.textContent = newTeam2Produced.toLocaleString();
        }
        
        // Total Produit - Chercher dans TOUT le document les stats du rapport AIC
        // Structure: div avec style "font-size: 28px" précédé d'un label avec "Produite Total" etc.
        const reportContainer = document.querySelector('#aicReportModal, .aic-report-modal, [class*="modal"]');
        const searchContainer = reportContainer || document;
        
        // Parcourir tous les divs pour trouver les stats
        const allDivs = searchContainer.querySelectorAll('div');
        allDivs.forEach(div => {
          const text = div.textContent || '';
          const style = div.getAttribute('style') || '';
          
          // Chercher les éléments avec font-size: 28px (les valeurs des stats)
          if (style.includes('font-size: 28px') || style.includes('font-size:28px')) {
            const parent = div.parentElement;
            const parentText = parent?.textContent || '';
            
            if (parentText.includes('Produite Total') && !parentText.includes('Équipe')) {
              div.textContent = totalProduced.toLocaleString();
              console.log(`✅ [v9.6.73] Produite Total mis à jour: ${totalProduced}`);
            }
            else if (parentText.includes('Conforme') && !parentText.includes('Équipe')) {
              div.textContent = totalCompliant.toLocaleString();
              console.log(`✅ [v9.6.73] Conforme mis à jour: ${totalCompliant}`);
            }
            else if (parentText.includes('Rebuts')) {
              div.textContent = totalRebuts.toLocaleString();
              console.log(`✅ [v9.6.73] Rebuts mis à jour: ${totalRebuts}`);
            }
          }
        });
        
        // Performance équipes
        const team1Obj = 2400 * team1Data.length; // approximatif
        const team2Obj = 2400 * team2Data.length;
        const team1Perf = team1Obj > 0 ? ((newTeam1Produced / team1Obj) * 100).toFixed(1) : 0;
        const team2Perf = team2Obj > 0 ? ((newTeam2Produced / team2Obj) * 100).toFixed(1) : 0;
        const globalPerf = (team1Obj + team2Obj) > 0 ? ((totalProduced / (team1Obj + team2Obj)) * 100).toFixed(1) : 0;
        
        console.log(`📊 [v9.6.73] Performance: Team1=${team1Perf}%, Team2=${team2Perf}%, Global=${globalPerf}%`);
        
        // 5️⃣ Recalculer les KPIs du dashboard
        if (window.KPIManager?.recalculate) {
          window.KPIManager.recalculate('team-correction');
          console.log('✅ [v9.6.73] KPIs recalculés');
        } else if (window.dashboard?.updateTRSGauges) {
          window.dashboard.updateTRSGauges(window.dashboard.getTableData());
          console.log('✅ [v9.6.73] TRS/TRG recalculés');
        }
        
        // 6️⃣ Rafraîchir le graphique
        if (window.dashboard?.updateChart) {
          window.dashboard.updateChart();
          console.log('✅ [v9.6.73] Graphique mis à jour');
        }
        
        // 7️⃣ Émettre un événement pour que les autres composants se mettent à jour
        document.dispatchEvent(new CustomEvent('appcontext-updated', { 
          detail: { source: 'team-correction', team, field } 
        }));
        
        console.log('✅ [v9.6.77] Synchronisation complète terminée');
        
        // 8️⃣ 🚨 v9.6.77: Désactiver la protection après un délai étendu
        // Le délai doit être PLUS LONG que la durée de consistance éventuelle D1 (5-10s)
        // Le cache reste actif pendant 30s pour protéger contre les écrasements
        setTimeout(() => {
          console.log('🔓 [v9.6.77] DÉSACTIVATION PROTECTION CORRECTION ÉQUIPE AIC');
          window.TEAM_CORRECTION_IN_PROGRESS = false;
          window.TEAM_CORRECTION_TIMESTAMP = null;
          // Note: Le cache TEAM_CORRECTION_CACHE reste actif pendant 30s
          // et sera nettoyé automatiquement par mergeDataFromD1()
        }, 10000); // 10 secondes de protection (augmenté de 3s)
      }
    } catch (syncError) {
      console.error('⚠️ [v9.6.77] Erreur lors de la synchronisation:', syncError);
      // Fallback: forcer le rechargement lors du prochain cycle
      if (window.AppContext) {
        window.AppContext.forceRefreshOnNextLoad = true;
      }
      // 🚨 v9.6.77: Désactiver la protection même en cas d'erreur
      setTimeout(() => {
        window.TEAM_CORRECTION_IN_PROGRESS = false;
        window.TEAM_CORRECTION_TIMESTAMP = null;
      }, 10000);
    }
    
  } catch (error) {
    console.error('❌ [v9.6.77] Erreur sauvegarde:', error);
    showAICToast(`❌ Erreur: ${error.message}`, 'error');
    cancelTeamEdit(team, field, originalValue);
    // 🚨 v9.6.77: Désactiver la protection même en cas d'erreur (délai plus court pour erreurs)
    setTimeout(() => {
      window.TEAM_CORRECTION_IN_PROGRESS = false;
      window.TEAM_CORRECTION_TIMESTAMP = null;
    }, 5000);
  }
};

/**
 * Afficher un toast dans le rapport AIC
 */
window.showAICToast = function(message, type = 'info') {
  // Vérifier si un conteneur de toast existe déjà
  let toastContainer = document.getElementById('aicToastContainer');
  if (!toastContainer) {
    toastContainer = document.createElement('div');
    toastContainer.id = 'aicToastContainer';
    toastContainer.style.cssText = 'position: fixed; bottom: 20px; right: 20px; z-index: 10000;';
    document.body.appendChild(toastContainer);
  }
  
  const toast = document.createElement('div');
  toast.style.cssText = `
    padding: 12px 20px;
    margin-top: 8px;
    border-radius: 8px;
    color: white;
    font-size: 14px;
    box-shadow: 0 4px 12px rgba(0,0,0,0.2);
    animation: slideIn 0.3s ease;
    background: ${type === 'success' ? '#10b981' : type === 'error' ? '#ef4444' : '#3b82f6'};
  `;
  toast.innerHTML = message;
  toastContainer.appendChild(toast);
  
  setTimeout(() => {
    toast.style.opacity = '0';
    toast.style.transition = 'opacity 0.3s ease';
    setTimeout(() => toast.remove(), 300);
  }, 3000);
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
  // 🔥 v9.5.15: Formulaire simplifié - Quantité, Temps, Cause, Commentaires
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
        
        <!-- v9.5.15: Ligne 1 - Quantité et Temps -->
        <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 12px; margin-bottom: 12px;">
          <div>
            <label style="font-size: 11px; color: #92400e; font-weight: 600; display: block; margin-bottom: 4px;">📦 Quantité Reprise</label>
            <input type="number" 
                   class="rework-detail-input" 
                   data-field-id="${fieldId}"
                   data-field="quantity"
                   placeholder="Ex: 150"
                   min="0"
                   style="width: 100%; padding: 10px; border: 2px solid #f59e0b; border-radius: 6px; background: white; text-align: center; font-weight: 600; font-size: 16px; color: #d97706;" />
          </div>
          
          <div>
            <label style="font-size: 11px; color: #92400e; font-weight: 600; display: block; margin-bottom: 4px;">⏱️ Temps Reprise (min)</label>
            <input type="number" 
                   class="rework-detail-input" 
                   data-field-id="${fieldId}"
                   data-field="duration"
                   placeholder="Ex: 30"
                   min="0"
                   style="width: 100%; padding: 10px; border: 2px solid #3b82f6; border-radius: 6px; background: white; text-align: center; font-weight: 600; font-size: 16px; color: #1d4ed8;" />
          </div>
        </div>
        
        <!-- v9.5.15: Ligne 2 - Cause -->
        <div style="margin-bottom: 12px;">
          <label style="font-size: 11px; color: #92400e; font-weight: 600; display: block; margin-bottom: 4px;">🔍 Cause de la Reprise</label>
          <input type="text" 
                 class="rework-detail-input" 
                 data-field-id="${fieldId}"
                 data-field="cause"
                 placeholder="Ex: Étiquette mal collée, défaut d'emballage..."
                 style="width: 100%; padding: 10px; border: 2px solid #dc2626; border-radius: 6px; background: white; font-size: 13px; color: #374151;" />
        </div>
        
        <!-- v9.5.15: Ligne 3 - Commentaires -->
        <div>
          <label style="font-size: 11px; color: #92400e; font-weight: 600; display: block; margin-bottom: 4px;">💬 Commentaires</label>
          <textarea class="rework-detail-input" 
                    data-field-id="${fieldId}"
                    data-field="comments"
                    placeholder="Commentaires additionnels..."
                    rows="2"
                    style="width: 100%; padding: 10px; border: 2px solid #6b7280; border-radius: 6px; background: white; font-size: 13px; color: #374151; resize: vertical;"></textarea>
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
  // 🔥 v9.5.15: Structure simplifiée - Quantité, Temps, Cause, Commentaires
  window.saveReworkDetailDynamic = function(fieldId, field, value) {
    let reworkData = window.reworkDetailedData.get(fieldId) || {
      quantity: 0,
      duration: 0,
      cause: '',
      comments: ''
    };
    
    if (field === 'cause' || field === 'comments') {
      reworkData[field] = value;
    } else if (field === 'quantity' || field === 'duration') {
      reworkData[field] = parseInt(value) || 0;
    }
    
    window.reworkDetailedData.set(fieldId, reworkData);
    console.log(`✅ [v9.5.15] Reprise sauvegardée: ${fieldId}`, reworkData);
    
    // 🔄 MISE À JOUR EN TEMPS RÉEL des statistiques
    updateReworkStatistics();
  };

  /**
   * 🔄 v9.5.15: Mettre à jour les statistiques de reprise en temps réel
   * Affiche: Quantité totale et Temps total
   */
  function updateReworkStatistics() {
    // Calculer les totaux depuis window.reworkDetailedData
    let totalQuantity = 0;
    let totalDuration = 0;
    
    window.reworkDetailedData.forEach(rework => {
      totalQuantity += rework.quantity || 0;
      totalDuration += rework.duration || 0;
    });
    
    // Mettre à jour les éléments HTML
    const quantityEl = document.getElementById('rework-stat-quantity');
    const durationEl = document.getElementById('rework-stat-duration');
    
    if (quantityEl) quantityEl.textContent = totalQuantity.toLocaleString();
    if (durationEl) durationEl.textContent = totalDuration + ' min';
    
    console.log(`📊 [v9.5.15] Statistiques reprise: Qté=${totalQuantity}, Temps=${totalDuration}min`);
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
  // 🔥 v9.5.35: PARTIE 4B - GESTION CHANGEMENT DE FORMAT
  // ====================================================================

  /**
   * Toggle affichage section Changement de Format
   */
  window.toggleFormatChangeInReport = async function() {
    window.showFormatChangeInReport = !window.showFormatChangeInReport;
    localStorage.setItem('showFormatChangeInReport', window.showFormatChangeInReport);
    
    // Régénérer le rapport
    if (window.dashboard) {
      await window.dashboard.generateAICReport();
    }
    
    console.log('🔄 Section Changement de Format:', window.showFormatChangeInReport ? 'VISIBLE' : 'MASQUÉE');
  };

  /**
   * 🔥 v9.5.39: Calculer et sauvegarder un changement de format
   * Supporte maintenant plusieurs changements indépendants
   */
  window.calculateFormatChangeTime = function(editingId = null) {
    const lastPieceInput = document.getElementById('formatChangeLastPiece');
    const firstBoxInput = document.getElementById('formatChangeFirstBox');
    const resultDiv = document.getElementById('formatChangeResult');
    
    if (!lastPieceInput || !firstBoxInput || !resultDiv) {
      console.error('❌ Éléments de changement de format non trouvés');
      return;
    }
    
    const lastPiece = lastPieceInput.value;
    const firstBox = firstBoxInput.value;
    
    if (!lastPiece || !firstBox) {
      // 🔥 Si on est en mode ajout/édition mais pas de données, juste afficher les existants
      renderAllFormatChanges();
      return;
    }
    
    // Parser les heures (format HH:MM)
    const [lastH, lastM] = lastPiece.split(':').map(Number);
    const [firstH, firstM] = firstBox.split(':').map(Number);
    
    if (isNaN(lastH) || isNaN(lastM) || isNaN(firstH) || isNaN(firstM)) {
      alert('Format d\'heure invalide. Utilisez HH:MM');
      return;
    }
    
    // Calculer la différence en minutes
    let totalMinutes = (firstH * 60 + firstM) - (lastH * 60 + lastM);
    
    // Si négatif, on suppose que c'est le jour suivant
    if (totalMinutes < 0) {
      totalMinutes += 24 * 60;
    }
    
    // Calculer les déductions
    let totalDeductions = 0;
    const deductionInputs = document.querySelectorAll('.format-deduction-input');
    const deductionDetails = [];
    
    deductionInputs.forEach(input => {
      const minutes = parseInt(input.value) || 0;
      const type = input.dataset.type || 'Autre';
      if (minutes > 0) {
        totalDeductions += minutes;
        deductionDetails.push({ type, minutes });
      }
    });
    
    const netChangeTime = totalMinutes - totalDeductions;
    
    // 🔥 v9.5.41: Récupérer le commentaire
    const commentInput = document.getElementById('formatChangeCommentInput');
    const comment = commentInput?.value?.trim() || '';
    
    // 🔥 v9.5.39: Créer ou mettre à jour le changement de format
    const formatChange = {
      id: editingId || `fc_${Date.now()}_${state.formatChangeCounter++}`,
      lastPieceTime: lastPiece,
      firstBoxTime: firstBox,
      grossTime: totalMinutes,
      deductions: deductionDetails,
      totalDeductions: totalDeductions,
      netTime: netChangeTime,
      comment: comment,  // 🔥 v9.5.41: Ajouter le commentaire
      createdAt: new Date().toISOString()
    };
    
    // Si on édite un existant, le remplacer (conserver le commentaire existant si pas modifié)
    if (editingId) {
      const index = state.formatChanges.findIndex(fc => fc.id === editingId);
      if (index !== -1) {
        // Conserver l'ancien commentaire si le nouveau est vide
        if (!comment && state.formatChanges[index].comment) {
          formatChange.comment = state.formatChanges[index].comment;
        }
        state.formatChanges[index] = formatChange;
      } else {
        state.formatChanges.push(formatChange);
      }
    } else {
      // Ajouter nouveau changement
      state.formatChanges.push(formatChange);
    }
    
    // Sync avec window
    window.formatChanges = state.formatChanges;
    
    // Masquer le formulaire
    const formSection = document.getElementById('formatChangeForm');
    if (formSection) {
      formSection.style.display = 'none';
    }
    
    // Réinitialiser le formulaire pour le prochain ajout
    lastPieceInput.value = '';
    firstBoxInput.value = '';
    const deductionsContainer = document.getElementById('formatDeductionsContainer');
    if (deductionsContainer) deductionsContainer.innerHTML = '';
    const noMsg = document.getElementById('noDeductionsMsg');
    if (noMsg) noMsg.style.display = 'block';
    
    // 🔥 v9.5.41: Réinitialiser le commentaire
    if (commentInput) commentInput.value = '';
    
    // Effacer l'ID d'édition
    window.currentEditingFormatChangeId = null;
    
    // Afficher tous les changements
    renderAllFormatChanges();
    
    console.log('✅ Changement de format sauvegardé:', formatChange);
    console.log(`📊 Total: ${state.formatChanges.length} changement(s) de format`);
  };

  /**
   * 🔥 v9.5.39: Afficher tous les changements de format indépendamment
   */
  window.renderAllFormatChanges = function() {
    const resultDiv = document.getElementById('formatChangeResult');
    if (!resultDiv) return;
    
    if (state.formatChanges.length === 0) {
      resultDiv.innerHTML = `
        <div style="color: #6b7280; padding: 16px; background: #f9fafb; border-radius: 8px; text-align: center; font-size: 13px;">
          <i class="fas fa-info-circle"></i> Cliquez sur le formulaire ci-dessus pour ajouter un changement de format
        </div>
      `;
      return;
    }
    
    // Générer le HTML pour tous les changements
    let html = '<div style="display: flex; flex-direction: column; gap: 12px;">';
    
    state.formatChanges.forEach((fc, index) => {
      html += `
        <div id="fc-result-${fc.id}" style="background: linear-gradient(135deg, #d1fae5 0%, #a7f3d0 100%); padding: 12px; border-radius: 12px; border: 2px solid #10b981; position: relative;">
          <!-- Numéro du changement -->
          <div style="position: absolute; top: -10px; left: 16px; background: #10b981; color: white; padding: 2px 12px; border-radius: 12px; font-size: 11px; font-weight: bold;">
            Changement #${index + 1}
          </div>
          
          <!-- 🔥 v9.5.43: Layout optimisé - Header + Infos sur une ligne -->
          <div style="display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 8px; margin-top: 4px; flex-wrap: wrap; gap: 8px;">
            <!-- Colonne gauche: Heures + Déductions + Commentaire -->
            <div style="flex: 1; min-width: 300px;">
              <!-- Heures sur une ligne -->
              <div style="display: flex; gap: 8px; margin-bottom: 6px; font-size: 11px; color: #374151; flex-wrap: wrap;">
                <span style="background: white; padding: 4px 8px; border-radius: 4px;">
                  <i class="fas fa-stop-circle" style="color: #dc2626;"></i> 
                  Dernière pièce: <strong>${fc.lastPieceTime}</strong>
                </span>
                <span style="background: white; padding: 4px 8px; border-radius: 4px;">
                  <i class="fas fa-play-circle" style="color: #10b981;"></i> 
                  Premier carton: <strong>${fc.firstBoxTime}</strong>
                </span>
              </div>
              
              <!-- Déductions inline (si présentes) -->
              ${fc.deductions.length > 0 ? `
                <div style="display: flex; align-items: center; gap: 6px; margin-bottom: 6px; flex-wrap: wrap;">
                  <span style="font-size: 10px; color: #065f46; font-weight: 600;">📋 Déductions:</span>
                  ${fc.deductions.map(d => `<span style="background: #fee2e2; color: #991b1b; padding: 2px 6px; border-radius: 10px; font-size: 10px;">${d.type}: ${d.minutes}min</span>`).join('')}
                </div>
              ` : ''}
              
              <!-- Commentaire inline -->
              ${fc.comment ? `
                <div style="display: flex; align-items: flex-start; gap: 6px;">
                  <span style="font-size: 10px; color: #065f46; font-weight: 600; white-space: nowrap;">💬 Commentaire:</span>
                  <span style="background: white; padding: 3px 8px; border-radius: 4px; font-size: 11px; color: #374151; flex: 1;">${fc.comment}</span>
                </div>
              ` : ''}
            </div>
            
            <!-- Colonne droite: Boutons -->
            <div style="display: flex; flex-direction: column; gap: 4px;">
              <div style="display: flex; gap: 6px;">
                <button onclick="editFormatChange('${fc.id}')" 
                        style="background: #8b5cf6; color: white; border: none; padding: 4px 10px; 
                               border-radius: 4px; cursor: pointer; font-size: 11px;">
                  <i class="fas fa-edit"></i> Modifier
                </button>
                <button onclick="deleteFormatChange('${fc.id}')" 
                        style="background: #dc2626; color: white; border: none; padding: 4px 10px; 
                               border-radius: 4px; cursor: pointer; font-size: 11px;">
                  <i class="fas fa-trash"></i> Supprimer
                </button>
              </div>
              <!-- 🔥 v9.5.44: Bouton AJOUTER un nouveau changement indépendant -->
              <button onclick="showFormatChangeFormForNew()" 
                      style="background: linear-gradient(135deg, #10b981 0%, #059669 100%); 
                             color: white; border: none; padding: 4px 10px; 
                             border-radius: 4px; cursor: pointer; font-size: 11px; width: 100%;
                             box-shadow: 0 2px 4px rgba(16, 185, 129, 0.3);">
                <i class="fas fa-plus"></i> Ajouter
              </button>
            </div>
          </div>
          
          <!-- Résultats EN MINUTES - Plus compact -->
          <div style="display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 8px; text-align: center;">
            <div style="background: white; padding: 8px; border-radius: 6px;">
              <div style="font-size: 10px; color: #6b7280;">⏱️ Temps Brut</div>
              <div style="font-size: 24px; font-weight: bold; color: #374151;">${fc.grossTime}</div>
              <div style="font-size: 9px; color: #6b7280;">minutes</div>
            </div>
            <div style="background: white; padding: 8px; border-radius: 6px;">
              <div style="font-size: 10px; color: #dc2626;">➖ Déductions</div>
              <div style="font-size: 24px; font-weight: bold; color: #dc2626;">${fc.totalDeductions}</div>
              <div style="font-size: 9px; color: #dc2626;">minutes</div>
            </div>
            <div style="background: white; padding: 8px; border-radius: 6px; border: 2px solid #10b981;">
              <div style="font-size: 10px; color: #065f46;">✅ Temps Net</div>
              <div style="font-size: 28px; font-weight: bold; color: #10b981;">${fc.netTime}</div>
              <div style="font-size: 9px; color: #065f46;">minutes</div>
            </div>
          </div>
        </div>
      `;
    });
    
    // 🔥 v9.5.45: Zone de commentaire uniquement (bouton Ajouter supprimé - doublon avec celui de chaque changement)
    html += `
      <div style="background: white; padding: 12px; border-radius: 12px; border: 2px dashed #8b5cf6; margin-top: 8px;">
        <label style="font-size: 12px; font-weight: 600; color: #5b21b6; display: block; margin-bottom: 8px;">
          <i class="fas fa-comment-dots"></i> Commentaire pour le prochain changement (optionnel)
        </label>
        <textarea id="formatChangeCommentInput"
                  placeholder="Ajouter un commentaire sur le changement de format..."
                  style="width: 100%; min-height: 60px; padding: 10px; border: 2px solid #a78bfa; border-radius: 8px; 
                         font-size: 13px; resize: vertical; font-family: inherit; background: #f5f3ff;
                         transition: border-color 0.2s, min-height 0.2s;"
                  oninput="this.style.height = 'auto'; this.style.height = (this.scrollHeight) + 'px';"
                  onfocus="this.style.borderColor = '#8b5cf6'; this.style.background = 'white';"
                  onblur="this.style.borderColor = '#a78bfa'; this.style.background = '#f5f3ff';"></textarea>
      </div>
    `;
    
    html += '</div>';
    resultDiv.innerHTML = html;
  };

  /**
   * 🔥 v9.5.38: Réafficher le formulaire de saisie
   */
  window.showFormatChangeForm = function() {
    const formSection = document.getElementById('formatChangeForm');
    const resultDiv = document.getElementById('formatChangeResult');
    
    if (formSection) {
      formSection.style.display = 'block';
    }
    
    if (resultDiv) {
      resultDiv.innerHTML = `
        <div style="color: #6b7280; padding: 12px; background: #f9fafb; border-radius: 8px; text-align: center; font-size: 13px;">
          <i class="fas fa-calculator"></i> Modifiez les informations ci-dessus
        </div>
      `;
    }
  };

  /**
   * 🔥 v9.5.46: Ajouter une déduction depuis le dropdown
   * Avec modal calendrier pour Redémarrage Journée et Weekend/Férié
   */
  window.formatDeductionCounter = 0;
  
  /**
   * 🔥 v9.5.46: Afficher le modal calendrier pour calculer les heures d'arrêt
   */
  window.showProductionStopCalendar = function(type, icon, color) {
    // Créer le modal
    const modalHTML = `
      <div id="productionStopModal" style="position: fixed; top: 0; left: 0; width: 100%; height: 100%; 
                                           background: rgba(0,0,0,0.5); z-index: 10000; 
                                           display: flex; justify-content: center; align-items: center;">
        <div style="background: white; border-radius: 16px; padding: 24px; max-width: 500px; width: 90%; 
                    box-shadow: 0 20px 60px rgba(0,0,0,0.3); animation: fadeIn 0.3s ease;">
          <!-- Header -->
          <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 20px;">
            <h3 style="margin: 0; color: #1f2937; font-size: 18px;">
              <span style="font-size: 24px; margin-right: 8px;">${icon}</span>
              ${type}
            </h3>
            <button onclick="closeProductionStopModal()" 
                    style="background: none; border: none; font-size: 24px; cursor: pointer; color: #6b7280;">
              ×
            </button>
          </div>
          
          <!-- Dates -->
          <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 16px; margin-bottom: 20px;">
            <div>
              <label style="display: block; font-size: 13px; font-weight: 600; color: #374151; margin-bottom: 6px;">
                📅 Date fin de production
              </label>
              <input type="date" id="stopDateEnd" 
                     style="width: 100%; padding: 10px; border: 2px solid #d1d5db; border-radius: 8px; font-size: 14px;"
                     onchange="calculateProductionStopTime()">
            </div>
            <div>
              <label style="display: block; font-size: 13px; font-weight: 600; color: #374151; margin-bottom: 6px;">
                📅 Date reprise production
              </label>
              <input type="date" id="stopDateStart" 
                     style="width: 100%; padding: 10px; border: 2px solid #d1d5db; border-radius: 8px; font-size: 14px;"
                     onchange="calculateProductionStopTime()">
            </div>
          </div>
          
          <!-- Heures sup -->
          <div style="background: #f3f4f6; padding: 16px; border-radius: 12px; margin-bottom: 20px;">
            <div style="font-size: 13px; font-weight: 600; color: #374151; margin-bottom: 12px;">
              ⏰ Heures supplémentaires
            </div>
            <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 12px;">
              <!-- Heure sup fin de journée (21h) -->
              <label style="display: flex; align-items: center; gap: 8px; cursor: pointer; 
                           background: white; padding: 12px; border-radius: 8px; border: 2px solid #e5e7eb;">
                <input type="checkbox" id="heureSupSoir" onchange="calculateProductionStopTime()"
                       style="width: 18px; height: 18px; cursor: pointer;">
                <div>
                  <div style="font-weight: 600; color: #1f2937; font-size: 13px;">Fin à 21h</div>
                  <div style="font-size: 11px; color: #6b7280;">Au lieu de 20h</div>
                </div>
              </label>
              <!-- Heure sup matin (5h) -->
              <label style="display: flex; align-items: center; gap: 8px; cursor: pointer; 
                           background: white; padding: 12px; border-radius: 8px; border: 2px solid #e5e7eb;">
                <input type="checkbox" id="heureSupMatin" onchange="calculateProductionStopTime()"
                       style="width: 18px; height: 18px; cursor: pointer;">
                <div>
                  <div style="font-weight: 600; color: #1f2937; font-size: 13px;">Reprise à 5h</div>
                  <div style="font-size: 11px; color: #6b7280;">Au lieu de 6h</div>
                </div>
              </label>
            </div>
          </div>
          
          <!-- Info horaires -->
          <div style="background: #dbeafe; padding: 12px; border-radius: 8px; margin-bottom: 20px; font-size: 12px; color: #1e40af;">
            <strong>ℹ️ Rappel horaires :</strong><br>
            • Sans heure sup : 6h → 20h (14h de prod/jour)<br>
            • Avec heure sup matin : 5h → 20h ou 21h<br>
            • Avec heure sup soir : 6h ou 5h → 21h
          </div>
          
          <!-- Résultat calcul -->
          <div id="stopTimeResult" style="background: #f0fdf4; padding: 16px; border-radius: 12px; 
                                          border: 2px solid #22c55e; text-align: center; margin-bottom: 20px; display: none;">
            <div style="font-size: 12px; color: #166534; margin-bottom: 4px;">Temps d'arrêt calculé</div>
            <div id="stopTimeValue" style="font-size: 36px; font-weight: bold; color: #16a34a;">0</div>
            <div style="font-size: 12px; color: #166534;">minutes</div>
            <div id="stopTimeDetails" style="font-size: 11px; color: #6b7280; margin-top: 8px;"></div>
          </div>
          
          <!-- Boutons -->
          <div style="display: flex; gap: 12px;">
            <button onclick="closeProductionStopModal()" 
                    style="flex: 1; padding: 12px; border: 2px solid #d1d5db; background: white; 
                           border-radius: 8px; font-size: 14px; cursor: pointer; color: #374151;">
              Annuler
            </button>
            <button onclick="confirmProductionStopDeduction('${type}', '${icon}', '${color}')" 
                    id="confirmStopBtn"
                    style="flex: 1; padding: 12px; border: none; background: linear-gradient(135deg, #22c55e 0%, #16a34a 100%); 
                           border-radius: 8px; font-size: 14px; cursor: pointer; color: white; font-weight: 600;
                           opacity: 0.5; pointer-events: none;">
              <i class="fas fa-check"></i> Confirmer
            </button>
          </div>
        </div>
      </div>
    `;
    
    document.body.insertAdjacentHTML('beforeend', modalHTML);
    
    // Pré-remplir avec la date d'aujourd'hui
    const today = new Date().toISOString().split('T')[0];
    document.getElementById('stopDateEnd').value = today;
    document.getElementById('stopDateStart').value = today;
  };
  
  /**
   * 🔥 v9.5.46: Fermer le modal calendrier
   */
  window.closeProductionStopModal = function() {
    const modal = document.getElementById('productionStopModal');
    if (modal) modal.remove();
  };
  
  /**
   * 🔥 v9.5.46: Calculer le temps d'arrêt de production
   * Horaires standards:
   * - Sans heure sup: 6h → 20h (14h de prod)
   * - Heure sup matin: 5h → ...
   * - Heure sup soir: ... → 21h
   */
  window.calculateProductionStopTime = function() {
    const dateEndInput = document.getElementById('stopDateEnd');
    const dateStartInput = document.getElementById('stopDateStart');
    const heureSupSoir = document.getElementById('heureSupSoir')?.checked || false;
    const heureSupMatin = document.getElementById('heureSupMatin')?.checked || false;
    const resultDiv = document.getElementById('stopTimeResult');
    const valueDiv = document.getElementById('stopTimeValue');
    const detailsDiv = document.getElementById('stopTimeDetails');
    const confirmBtn = document.getElementById('confirmStopBtn');
    
    if (!dateEndInput?.value || !dateStartInput?.value) {
      if (resultDiv) resultDiv.style.display = 'none';
      if (confirmBtn) {
        confirmBtn.style.opacity = '0.5';
        confirmBtn.style.pointerEvents = 'none';
      }
      return 0;
    }
    
    const dateEnd = new Date(dateEndInput.value);
    const dateStart = new Date(dateStartInput.value);
    
    // Horaires de fin et début selon heures sup
    const heureFin = heureSupSoir ? 21 : 20;   // Fin de prod le jour d'arrêt
    const heureDebut = heureSupMatin ? 5 : 6; // Reprise de prod le jour de reprise
    
    // Calculer le temps d'arrêt
    let totalMinutes = 0;
    let details = '';
    
    // Si même jour
    if (dateEnd.toDateString() === dateStart.toDateString()) {
      // Pas d'arrêt réel, ou juste la nuit
      totalMinutes = 0;
      details = 'Même jour - pas d\'arrêt inter-journée';
    } else {
      // Calculer le temps entre la fin de prod et la reprise
      // Jour d'arrêt: de heureFin jusqu'à minuit = (24 - heureFin) heures
      // Jours intermédiaires: 24h chacun
      // Jour de reprise: de minuit jusqu'à heureDebut = heureDebut heures
      
      const diffDays = Math.floor((dateStart - dateEnd) / (1000 * 60 * 60 * 24));
      
      if (diffDays < 0) {
        totalMinutes = 0;
        details = '⚠️ La date de reprise doit être après la date de fin';
      } else if (diffDays === 0) {
        // Même jour
        totalMinutes = 0;
        details = 'Même jour';
      } else {
        // Temps du soir du jour d'arrêt (après fin de prod jusqu'à minuit)
        const minutesSoirArret = (24 - heureFin) * 60;
        
        // Temps du matin du jour de reprise (de minuit jusqu'à reprise)
        const minutesMatinReprise = heureDebut * 60;
        
        // Jours complets entre les deux (si diffDays > 1)
        const joursComplets = diffDays - 1;
        const minutesJoursComplets = joursComplets * 24 * 60;
        
        totalMinutes = minutesSoirArret + minutesJoursComplets + minutesMatinReprise;
        
        // Détails
        const heures = Math.floor(totalMinutes / 60);
        const mins = totalMinutes % 60;
        details = `${dateEndInput.value} (fin ${heureFin}h) → ${dateStartInput.value} (reprise ${heureDebut}h)`;
        details += `<br>${heures}h ${mins}min d'arrêt total`;
        if (joursComplets > 0) {
          details += ` (${joursComplets} jour(s) complet(s))`;
        }
      }
    }
    
    // Afficher le résultat
    if (resultDiv) resultDiv.style.display = 'block';
    if (valueDiv) valueDiv.textContent = totalMinutes;
    if (detailsDiv) detailsDiv.innerHTML = details;
    
    // Activer/désactiver le bouton confirmer
    if (confirmBtn) {
      if (totalMinutes > 0) {
        confirmBtn.style.opacity = '1';
        confirmBtn.style.pointerEvents = 'auto';
      } else {
        confirmBtn.style.opacity = '0.5';
        confirmBtn.style.pointerEvents = 'none';
      }
    }
    
    // Stocker la valeur pour confirmation
    window.calculatedStopMinutes = totalMinutes;
    
    return totalMinutes;
  };
  
  /**
   * 🔥 v9.5.46: Confirmer et ajouter la déduction calculée
   */
  window.confirmProductionStopDeduction = function(type, icon, color) {
    const minutes = window.calculatedStopMinutes || 0;
    if (minutes <= 0) {
      alert('Veuillez sélectionner des dates valides');
      return;
    }
    
    // Récupérer les détails pour le type
    const dateEnd = document.getElementById('stopDateEnd')?.value || '';
    const dateStart = document.getElementById('stopDateStart')?.value || '';
    const heureSupSoir = document.getElementById('heureSupSoir')?.checked || false;
    const heureSupMatin = document.getElementById('heureSupMatin')?.checked || false;
    
    // Créer un type enrichi avec les détails
    const heureFin = heureSupSoir ? '21h' : '20h';
    const heureDebut = heureSupMatin ? '5h' : '6h';
    const finalType = `${type} (${dateEnd} ${heureFin} → ${dateStart} ${heureDebut})`;
    
    // Fermer le modal
    closeProductionStopModal();
    
    // Ajouter la déduction
    addDeductionBadge(finalType, icon, color, minutes);
  };
  
  /**
   * 🔥 v9.5.46: Ajouter un badge de déduction (fonction utilitaire)
   */
  window.addDeductionBadge = function(type, icon, color, duration) {
    window.formatDeductionCounter++;
    const container = document.getElementById('formatDeductionsContainer');
    const noMsg = document.getElementById('noDeductionsMsg');
    if (!container) return;
    
    // Masquer le message "Aucune déduction"
    if (noMsg) noMsg.style.display = 'none';
    
    const fieldId = `deduction_${window.formatDeductionCounter}_${Date.now()}`;
    
    // Créer un badge compact
    const badgeHTML = `
      <div id="${fieldId}" 
           class="format-deduction-badge"
           style="display: inline-flex; align-items: center; gap: 8px; 
                  background: linear-gradient(135deg, ${color}15 0%, ${color}25 100%); 
                  border: 2px solid ${color}; 
                  padding: 8px 12px; 
                  border-radius: 20px;
                  font-size: 13px;
                  animation: fadeIn 0.3s ease;">
        <span style="font-size: 16px;">${icon}</span>
        <span style="font-weight: 600; color: #374151; max-width: 200px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;" 
              title="${type}">${type}</span>
        <input type="number" 
               value="${parseInt(duration)}"
               class="format-deduction-input" 
               data-type="${type}"
               onchange="calculateFormatChangeTime()"
               style="width: 60px; padding: 4px; border: 1px solid ${color}; border-radius: 6px; 
                      text-align: center; font-weight: bold; font-size: 13px; background: white;" />
        <span style="color: #6b7280; font-size: 11px;">min</span>
        <button onclick="removeFormatDeduction('${fieldId}')" 
                style="background: none; border: none; color: #dc2626; cursor: pointer; 
                       font-size: 16px; padding: 0 4px; opacity: 0.7; transition: opacity 0.2s;"
                onmouseover="this.style.opacity='1'"
                onmouseout="this.style.opacity='0.7'">
          <i class="fas fa-times-circle"></i>
        </button>
      </div>
    `;
    
    container.insertAdjacentHTML('beforeend', badgeHTML);
    
    // Reset le select
    const select = document.getElementById('deductionTypeSelect');
    if (select) select.value = '';
    
    // Recalculer
    window.calculateFormatChangeTime();
    
    console.log(`✅ Déduction ajoutée: ${type} (${duration} min)`);
  };
  
  window.addSelectedDeduction = function() {
    const select = document.getElementById('deductionTypeSelect');
    if (!select || !select.value) {
      alert('Veuillez sélectionner un type de déduction');
      return;
    }
    
    const [type, icon, color] = select.value.split('|');
    
    // 🔥 v9.5.46: Si Redémarrage Journée ou Weekend/Férié, afficher le modal calendrier
    if (type === 'Redémarrage' || type === 'Weekend/Férié') {
      // Afficher un nom plus descriptif pour le modal
      const displayName = type === 'Redémarrage' ? 'Redémarrage Journée' : type;
      showProductionStopCalendar(displayName, icon, color);
      return;
    }
    
    // Si "Autre", demander le nom
    let finalType = type;
    if (type === 'Autre') {
      finalType = prompt('Nom de la déduction:');
      if (!finalType) return;
    }
    
    // Demander la durée
    const duration = prompt(`Durée de "${finalType}" en minutes:`);
    if (!duration || isNaN(parseInt(duration))) {
      alert('Veuillez entrer une durée valide en minutes');
      return;
    }
    
    // Utiliser la fonction utilitaire
    addDeductionBadge(finalType, icon, color, parseInt(duration));
  };

  /**
   * Supprimer une déduction
   */
  window.removeFormatDeduction = function(fieldId) {
    const field = document.getElementById(fieldId);
    if (field) {
      field.remove();
      
      // Afficher le message si plus de déductions
      const container = document.getElementById('formatDeductionsContainer');
      const noMsg = document.getElementById('noDeductionsMsg');
      if (container && container.children.length === 0 && noMsg) {
        noMsg.style.display = 'block';
      }
    }
  };

  // ====================================================================
  // 🔥 v9.5.47: SECTION INFORMATIONS COMPLÉMENTAIRES ARRÊTS
  // ====================================================================

  /**
   * Toggle l'affichage de la section informations complémentaires
   */
  window.toggleComplementaryInfoSection = function() {
    const section = document.getElementById('complementaryInfoSection');
    const btnText = document.getElementById('btnComplementaryInfoText');
    const btnIcon = document.getElementById('btnComplementaryInfoIcon');
    
    if (!section) return;
    
    const isVisible = section.style.display !== 'none';
    
    if (isVisible) {
      // Masquer
      section.style.display = 'none';
      if (btnText) btnText.textContent = 'Ajouter des informations complémentaires';
      if (btnIcon) btnIcon.style.transform = 'rotate(0deg)';
    } else {
      // Afficher
      section.style.display = 'block';
      if (btnText) btnText.textContent = 'Masquer les informations complémentaires';
      if (btnIcon) btnIcon.style.transform = 'rotate(180deg)';
      
      // Charger les données sauvegardées
      loadComplementaryInfo();
      
      // Focus sur le textarea
      setTimeout(() => {
        const textarea = document.getElementById('complementaryInfoTextarea');
        if (textarea) {
          textarea.focus();
          autoResizeComplementaryTextarea(textarea);
        }
      }, 100);
    }
    
    console.log('📝 [v9.5.47] Section informations complémentaires:', isVisible ? 'masquée' : 'affichée');
  };

  /**
   * Auto-resize du textarea selon le contenu (1 ligne min → s'agrandit avec le texte)
   */
  window.autoResizeComplementaryTextarea = function(textarea) {
    if (!textarea) return;
    
    // Reset height pour recalculer correctement
    textarea.style.height = '36px';
    
    // Calculer la nouvelle hauteur basée sur le contenu
    // Minimum 36px (1 ligne), Maximum 500px
    const scrollHeight = textarea.scrollHeight;
    const newHeight = Math.min(Math.max(scrollHeight, 36), 500);
    textarea.style.height = newHeight + 'px';
    
    // Ajouter scrollbar si contenu dépasse max
    textarea.style.overflowY = newHeight >= 500 ? 'auto' : 'hidden';
  };

  /**
   * Sauvegarder les informations complémentaires (localStorage + state)
   */
  window.saveComplementaryInfo = function() {
    const textarea = document.getElementById('complementaryInfoTextarea');
    const statusEl = document.getElementById('complementaryInfoSaveStatus');
    
    if (!textarea) return;
    
    const content = textarea.value;
    const date = window.AppContext?.selectedDate || new Date().toISOString().split('T')[0];
    const key = `complementary_info_${date}`;
    
    // Sauvegarder dans localStorage
    try {
      localStorage.setItem(key, content);
      
      // Sauvegarder dans state pour le rapport
      state.complementaryInfo = content;
      window.complementaryInfo = content;
      
      // Afficher confirmation
      if (statusEl) {
        statusEl.style.display = 'inline';
        setTimeout(() => {
          statusEl.style.display = 'none';
        }, 2000);
      }
      
      console.log('💾 [v9.5.47] Informations complémentaires sauvegardées:', content.length, 'caractères');
    } catch (e) {
      console.error('❌ Erreur sauvegarde infos complémentaires:', e);
    }
  };

  /**
   * Charger les informations complémentaires sauvegardées
   */
  window.loadComplementaryInfo = function() {
    const textarea = document.getElementById('complementaryInfoTextarea');
    
    if (!textarea) return;
    
    const date = window.AppContext?.selectedDate || new Date().toISOString().split('T')[0];
    const key = `complementary_info_${date}`;
    
    try {
      const content = localStorage.getItem(key) || '';
      textarea.value = content;
      state.complementaryInfo = content;
      window.complementaryInfo = content;
      
      // Auto-resize
      autoResizeComplementaryTextarea(textarea);
      
      console.log('📂 [v9.5.47] Informations complémentaires chargées:', content.length, 'caractères');
    } catch (e) {
      console.error('❌ Erreur chargement infos complémentaires:', e);
    }
  };

  /**
   * 🔥 v9.5.39: Afficher le formulaire pour un NOUVEAU changement
   */
  window.showFormatChangeFormForNew = function() {
    const formSection = document.getElementById('formatChangeForm');
    const lastPieceInput = document.getElementById('formatChangeLastPiece');
    const firstBoxInput = document.getElementById('formatChangeFirstBox');
    const deductionsContainer = document.getElementById('formatDeductionsContainer');
    const noMsg = document.getElementById('noDeductionsMsg');
    
    // Réinitialiser le formulaire
    if (lastPieceInput) lastPieceInput.value = '';
    if (firstBoxInput) firstBoxInput.value = '';
    if (deductionsContainer) deductionsContainer.innerHTML = '';
    if (noMsg) noMsg.style.display = 'block';
    
    // Pas d'ID d'édition
    window.currentEditingFormatChangeId = null;
    
    // Afficher le formulaire
    if (formSection) {
      formSection.style.display = 'block';
    }
    
    console.log('📝 Formulaire ouvert pour nouveau changement de format');
  };

  /**
   * 🔥 v9.5.39: Éditer un changement de format existant
   */
  window.editFormatChange = function(id) {
    const fc = state.formatChanges.find(f => f.id === id);
    if (!fc) {
      console.error('❌ Changement de format non trouvé:', id);
      return;
    }
    
    const formSection = document.getElementById('formatChangeForm');
    const lastPieceInput = document.getElementById('formatChangeLastPiece');
    const firstBoxInput = document.getElementById('formatChangeFirstBox');
    const deductionsContainer = document.getElementById('formatDeductionsContainer');
    const noMsg = document.getElementById('noDeductionsMsg');
    
    // Remplir le formulaire avec les données existantes
    if (lastPieceInput) lastPieceInput.value = fc.lastPieceTime;
    if (firstBoxInput) firstBoxInput.value = fc.firstBoxTime;
    
    // Remplir les déductions
    if (deductionsContainer) {
      deductionsContainer.innerHTML = '';
      
      if (fc.deductions && fc.deductions.length > 0) {
        if (noMsg) noMsg.style.display = 'none';
        
        fc.deductions.forEach(d => {
          window.formatDeductionCounter++;
          const fieldId = `deduction_${window.formatDeductionCounter}_${Date.now()}`;
          const color = '#6b7280'; // Couleur par défaut
          
          const badgeHTML = `
            <div id="${fieldId}" 
                 class="format-deduction-badge"
                 style="display: inline-flex; align-items: center; gap: 8px; 
                        background: linear-gradient(135deg, ${color}15 0%, ${color}25 100%); 
                        border: 2px solid ${color}; 
                        padding: 8px 12px; 
                        border-radius: 20px;
                        font-size: 13px;">
              <span style="font-weight: 600; color: #374151;">${d.type}</span>
              <input type="number" 
                     value="${d.minutes}"
                     class="format-deduction-input" 
                     data-type="${d.type}"
                     style="width: 50px; padding: 4px; border: 1px solid ${color}; border-radius: 6px; 
                            text-align: center; font-weight: bold; font-size: 13px; background: white;" />
              <span style="color: #6b7280; font-size: 11px;">min</span>
              <button onclick="removeFormatDeduction('${fieldId}')" 
                      style="background: none; border: none; color: #dc2626; cursor: pointer; 
                             font-size: 16px; padding: 0 4px; opacity: 0.7;">
                <i class="fas fa-times-circle"></i>
              </button>
            </div>
          `;
          deductionsContainer.insertAdjacentHTML('beforeend', badgeHTML);
        });
      } else {
        if (noMsg) noMsg.style.display = 'block';
      }
    }
    
    // 🔥 v9.5.41: Remplir le commentaire existant
    const commentInput = document.getElementById('formatChangeCommentInput');
    if (commentInput) {
      commentInput.value = fc.comment || '';
      // Ajuster la hauteur du textarea
      commentInput.style.height = 'auto';
      commentInput.style.height = (commentInput.scrollHeight) + 'px';
    }
    
    // Sauvegarder l'ID d'édition
    window.currentEditingFormatChangeId = id;
    
    // Afficher le formulaire
    if (formSection) {
      formSection.style.display = 'block';
    }
    
    console.log('✏️ Édition du changement de format:', id);
  };

  /**
   * 🔥 v9.5.39: Supprimer un changement de format
   */
  window.deleteFormatChange = function(id) {
    if (!confirm('Êtes-vous sûr de vouloir supprimer ce changement de format ?')) {
      return;
    }
    
    const index = state.formatChanges.findIndex(f => f.id === id);
    if (index !== -1) {
      state.formatChanges.splice(index, 1);
      window.formatChanges = state.formatChanges;
      
      // Réafficher les résultats
      renderAllFormatChanges();
      
      console.log('🗑️ Changement de format supprimé:', id);
    }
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
      
      // 🔥 v9.7.4 FIX COMPLET: Inclure impactTRS depuis justifiedDowntimes pour calcul TRS correct
      // DIAGNOSTIC: Vérifier que justifiedDowntimes contient bien impactTRS
      let impactTRS = 1; // Défaut: arrêt non planifié
      
      if (justification) {
        // Chercher impactTRS dans différentes sources possibles
        if (justification.impactTRS !== undefined) {
          impactTRS = justification.impactTRS;
        } else if (justification.justifications && justification.justifications.length > 0) {
          // Multi-justification: prendre le max (si une seule est non-planifiée, impacte TRS)
          impactTRS = Math.max(...justification.justifications.map(j => 
            j.impactTRS !== undefined ? j.impactTRS : 1
          ));
        }
        
        // 🔍 DEBUG v9.7.4
        if (downtime > 0) {
          console.log(`🔍 [v9.7.4 AIC DEBUG] ${key}: downtime=${downtime}min, impactTRS=${impactTRS}, justif.impactTRS=${justification.impactTRS}`);
        }
      }
      
      data.push({
        hour,
        team,
        quantityProduced,
        quantityCompliant,
        rejects,
        downtime,
        comment,
        justification,
        impactTRS  // 🔥 v9.7.3: CRITIQUE - Ajouter impactTRS pour TRS rapport = TRS jauges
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
    
    // 🔥 v9.5.15: Calcul par équipe pour résumé production
    let team1Produced = 0;
    let team1Objective = 0;
    let team2Produced = 0;
    let team2Objective = 0;
    
    // 🔥 v9.5.15: Calcul simplifié des reprises - Quantité et Temps seulement
    let totalReworkQuantity = 0;
    let totalReworkDuration = 0;
    
    window.reworkDetailedData.forEach(rework => {
      totalReworkQuantity += rework.quantity || 0;
      totalReworkDuration += rework.duration || 0;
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
      const hourObjective = isBreakTime ? Math.round(currentHourlyTarget / 2) : currentHourlyTarget;
      totalObjective += hourObjective;
      // ⬆️ FIN CORRECTION
      
      // 🔥 v9.5.15: Calcul par équipe
      if (row.team === 1) {
        team1Produced += row.quantityProduced;
        team1Objective += hourObjective;
      } else if (row.team === 2) {
        team2Produced += row.quantityProduced;
        team2Objective += hourObjective;
      }
    });
    
    // 🔥 v9.7.6 FIX DÉFINITIF: COPIER DIRECTEMENT les valeurs des jauges principales
    // Plus de recalcul - le rapport AIC affiche EXACTEMENT les mêmes valeurs que les jauges
    
    // 📊 Lire TRS et TRG directement depuis les jauges de la page principale
    const mainTRS = parseFloat(document.getElementById('trsValue')?.textContent) || 0;
    const mainTRG = parseFloat(document.getElementById('trgValue')?.textContent) || 0;
    
    // 📊 Lire les autres métriques depuis les jauges si disponibles
    const mainAvailability = parseFloat(document.getElementById('availabilityValue')?.textContent) || 0;
    const mainPerformance = parseFloat(document.getElementById('performanceValue')?.textContent) || 0;
    const mainQuality = parseFloat(document.getElementById('qualityValue')?.textContent) || 0;
    
    console.log(`📊 [v9.7.6 COPIE JAUGES] TRS=${mainTRS}%, TRG=${mainTRG}%`);
    console.log(`📊 [v9.7.6 COPIE JAUGES] Dispo=${mainAvailability}%, Perf=${mainPerformance}%, Qual=${mainQuality}%`);
    
    // Utiliser directement les valeurs des jauges
    const trs = mainTRS.toFixed(1);
    const trg = mainTRG.toFixed(1);
    
    // Calcul TRQ (Taux Rendement Qualité) depuis la qualité des jauges ou depuis les données
    const trq = mainQuality > 0 ? mainQuality.toFixed(1) : 
                (totalProduced > 0 ? ((totalCompliant / totalProduced) * 100).toFixed(1) : 0);
    
    // Valeurs de disponibilité/performance/qualité pour le rapport détaillé
    const availability = mainAvailability || 100;
    const performance = mainPerformance || (totalObjective > 0 ? (totalProduced / totalObjective * 100) : 0);
    const quality = mainQuality || (totalProduced > 0 ? (totalCompliant / totalProduced * 100) : 0);
    
    return {
      totalProduced,
      totalCompliant,
      totalRejects,
      totalDowntime: Math.round(totalDowntime),
      totalReworkQuantity,
      totalReworkDuration,  // 🔥 v9.5.15: Temps total reprise
      totalObjective,
      trs: parseFloat(trs),
      trg: parseFloat(trg),
      trq: parseFloat(trq),
      performance: totalObjective > 0 ? ((totalProduced / totalObjective) * 100).toFixed(1) : 0,
      // 🔥 v9.5.15: Données par équipe
      team1Produced,
      team1Objective,
      team2Produced,
      team2Objective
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
    
    // 🎯 Top 3 arrêts les plus impactants - UNIQUEMENT NON PLANIFIÉS (v4.0.115)
    // FILTRE SIMPLIFIÉ: Utiliser directement le champ type/impactTRS du système de justification
    // - type='planned' OU impactTRS=0 → Arrêt PLANIFIÉ → EXCLURE
    // - type='unplanned' OU impactTRS=1 → Arrêt NON PLANIFIÉ → INCLURE
    
    const unplannedDowntimes = reportData.downtimes.filter(downtime => {
      // Si pas de justifications, on garde l'arrêt (non justifié = problème à traiter)
      if (!downtime.justifications || downtime.justifications.length === 0) {
        return true;
      }
      
      // 🔥 v4.0.116: Vérifier si AU MOINS UNE justification est planifiée
      // Un arrêt est planifié si:
      // - type === 'planned' OU
      // - impactTRS === 0 (ou impact_trs === 0)
      
      // 🔍 v4.0.116 DEBUG: Afficher les champs reçus
      console.log(`🔍 [v4.0.116 DEBUG] ${downtime.hour} T${downtime.team_number}: justifications=`, 
        downtime.justifications.map(j => ({type: j.type, impactTRS: j.impactTRS, impact_trs: j.impact_trs, category: j.category})));
      
      const isPlanned = downtime.justifications.some(j => {
        const isPlannedType = j.type === 'planned';
        const isPlannedImpact = j.impactTRS === 0 || j.impact_trs === 0 || 
                                j.impactTRS === false || j.impact_trs === false;
        return isPlannedType || isPlannedImpact;
      });
      
      if (isPlanned) {
        console.log(`🚧 [Rapport AIC v4.0.116] Arrêt PLANIFIÉ exclu: ${downtime.hour} Équipe ${downtime.team_number} - type=${downtime.justifications[0]?.type}, impactTRS=${downtime.justifications[0]?.impactTRS}`);
        return false;
      }
      
      return true;
    });
    
    // Trier par durée décroissante et prendre les 3 premiers
    const top3Downtimes = unplannedDowntimes
      .sort((a, b) => (b.downtime_minutes || 0) - (a.downtime_minutes || 0))
      .slice(0, 3);
    
    console.log('🔝 [generateReportContent v4.0.116] Top 3 arrêts NON PLANIFIÉS:', top3Downtimes.map(d => ({
      hour: d.hour,
      team: d.team_number,
      minutes: d.downtime_minutes,
      category: d.justifications?.[0]?.category,
      type: d.justifications?.[0]?.type,
      impactTRS: d.justifications?.[0]?.impactTRS
    })));
    console.log(`📊 [Rapport AIC v4.0.116] Total arrêts: ${reportData.downtimes.length}, Non planifiés: ${unplannedDowntimes.length}, Top 3 affichés: ${top3Downtimes.length}`);
    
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
        
        <!-- BOUTONS TOGGLE EN HAUT DU RAPPORT -->
        <div style="margin-bottom: 20px; display: flex; justify-content: flex-end; gap: 12px; flex-wrap: wrap;">
          
          <!-- 🔥 v9.5.48: Bouton Informations Complémentaires -->
          <button onclick="toggleComplementaryInfoSection()" 
                  id="btnToggleComplementaryInfo"
                  style="background: linear-gradient(135deg, #3b82f6 0%, #1d4ed8 100%); 
                         color: white; 
                         padding: 12px 24px; 
                         border-radius: 8px; 
                         border: none; 
                         cursor: pointer; 
                         font-weight: 600; 
                         box-shadow: 0 2px 4px rgba(0,0,0,0.1); 
                         transition: all 0.3s;
                         display: flex; align-items: center; gap: 8px;">
            <i class="fas fa-info-circle"></i>
            <span id="btnComplementaryInfoText">Informations Complémentaires</span>
            <i class="fas fa-chevron-down" id="btnComplementaryInfoIcon" style="transition: transform 0.3s ease;"></i>
          </button>
          
          <!-- 🔥 v9.5.35: Bouton Changement de Format -->
          <button onclick="toggleFormatChangeInReport()" 
                  style="background: ${window.showFormatChangeInReport ? 'linear-gradient(135deg, #8b5cf6 0%, #7c3aed 100%)' : 'linear-gradient(135deg, #6b7280 0%, #4b5563 100%)'}; 
                         color: white; 
                         padding: 12px 24px; 
                         border-radius: 8px; 
                         border: none; 
                         cursor: pointer; 
                         font-weight: 600; 
                         box-shadow: 0 2px 4px rgba(0,0,0,0.1); 
                         transition: all 0.3s;">
            <i class="fas ${window.showFormatChangeInReport ? 'fa-toggle-on' : 'fa-exchange-alt'}" style="margin-right: 8px;"></i>
            <span>${window.showFormatChangeInReport ? 'Masquer Changement Format' : 'Changement de Format'}</span>
          </button>
          
          <!-- Bouton Afficher Reprise -->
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
              <div style="font-size: 12px; opacity: 0.8; margin-top: 4px;">Conformité</div>
            </div>
          </div>
        </div>

        <!-- RÉSUMÉ PRODUCTION - v9.6.68 avec édition par équipe -->
        <div class="report-section" style="background: white; padding: 20px; border-radius: 12px; box-shadow: 0 2px 4px rgba(0,0,0,0.1); margin-bottom: 24px;">
          <h2 style="font-size: 20px; font-weight: bold; color: #374151; margin: 0 0 4px 0;">
            <i class="fas fa-calculator"></i> Résumé Production
          </h2>
          <p style="font-size: 12px; color: #6b7280; margin: 0 0 16px 0;">
            💡 Cliquez sur ✏️ pour corriger une valeur si mal déclarée
          </p>
          
          <!-- 🔥 v9.6.68: Production par équipe avec édition -->
          <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 16px; margin-bottom: 20px;">
            <!-- Équipe 1 -->
            <div style="background: linear-gradient(135deg, #dbeafe 0%, #bfdbfe 100%); padding: 16px; border-radius: 12px; border: 2px solid #3b82f6;">
              <div style="font-size: 16px; font-weight: bold; color: #1e40af; margin-bottom: 12px; display: flex; align-items: center; gap: 8px;">
                <i class="fas fa-users"></i> Équipe 1
              </div>
              <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 12px;">
                <div style="background: white; padding: 12px; border-radius: 8px; text-align: center;">
                  <div style="font-size: 12px; color: #6b7280; margin-bottom: 4px;">🎯 Objectif</div>
                  <div style="font-size: 22px; font-weight: bold; color: #1f2937;">${kpis.team1Objective.toLocaleString()}</div>
                </div>
                <div style="background: white; padding: 12px; border-radius: 8px; text-align: center;">
                  <div style="font-size: 12px; color: #6b7280; margin-bottom: 4px;">🏭 Produite</div>
                  <div id="team1ProducedValue" style="display: flex; align-items: center; justify-content: center; gap: 4px;">
                    <span style="font-size: 22px; font-weight: bold; color: ${kpis.team1Produced >= kpis.team1Objective ? '#10b981' : '#f59e0b'};">${kpis.team1Produced.toLocaleString()}</span>
                    <button onclick="editTeamProduction(1, 'produced', ${kpis.team1Produced})" 
                            style="background: transparent; border: 1px solid #d1d5db; padding: 2px 8px; 
                                   border-radius: 4px; cursor: pointer; font-size: 11px; color: #6b7280;"
                            title="Modifier cette valeur">
                      ✏️
                    </button>
                  </div>
                </div>
              </div>
              <div style="margin-top: 8px; text-align: center; font-size: 13px; color: #1e40af;">
                Performance: <strong>${kpis.team1Objective > 0 ? ((kpis.team1Produced / kpis.team1Objective) * 100).toFixed(1) : 0}%</strong>
              </div>
            </div>
            
            <!-- Équipe 2 -->
            <div style="background: linear-gradient(135deg, #fce7f3 0%, #fbcfe8 100%); padding: 16px; border-radius: 12px; border: 2px solid #ec4899;">
              <div style="font-size: 16px; font-weight: bold; color: #9d174d; margin-bottom: 12px; display: flex; align-items: center; gap: 8px;">
                <i class="fas fa-users"></i> Équipe 2
              </div>
              <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 12px;">
                <div style="background: white; padding: 12px; border-radius: 8px; text-align: center;">
                  <div style="font-size: 12px; color: #6b7280; margin-bottom: 4px;">🎯 Objectif</div>
                  <div style="font-size: 22px; font-weight: bold; color: #1f2937;">${kpis.team2Objective.toLocaleString()}</div>
                </div>
                <div style="background: white; padding: 12px; border-radius: 8px; text-align: center;">
                  <div style="font-size: 12px; color: #6b7280; margin-bottom: 4px;">🏭 Produite</div>
                  <div id="team2ProducedValue" style="display: flex; align-items: center; justify-content: center; gap: 4px;">
                    <span style="font-size: 22px; font-weight: bold; color: ${kpis.team2Produced >= kpis.team2Objective ? '#10b981' : '#f59e0b'};">${kpis.team2Produced.toLocaleString()}</span>
                    <button onclick="editTeamProduction(2, 'produced', ${kpis.team2Produced})" 
                            style="background: transparent; border: 1px solid #d1d5db; padding: 2px 8px; 
                                   border-radius: 4px; cursor: pointer; font-size: 11px; color: #6b7280;"
                            title="Modifier cette valeur">
                      ✏️
                    </button>
                  </div>
                </div>
              </div>
              <div style="margin-top: 8px; text-align: center; font-size: 13px; color: #9d174d;">
                Performance: <strong>${kpis.team2Objective > 0 ? ((kpis.team2Produced / kpis.team2Objective) * 100).toFixed(1) : 0}%</strong>
              </div>
            </div>
          </div>
          
          <!-- Totaux globaux avec édition Conforme -->
          <div style="display: grid; grid-template-columns: repeat(3, 1fr); gap: 16px;">
            <div style="text-align: center; padding: 16px; background: #f9fafb; border-radius: 8px;">
              <div style="font-size: 14px; color: #6b7280; margin-bottom: 8px;">🎯 Objectif Total</div>
              <div style="font-size: 28px; font-weight: bold; color: #1f2937;">${kpis.totalObjective.toLocaleString()}</div>
            </div>
            <div style="text-align: center; padding: 16px; background: #f9fafb; border-radius: 8px;">
              <div style="font-size: 14px; color: #6b7280; margin-bottom: 8px;">🏭 Produite Total</div>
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

        ${window.showFormatChangeInReport ? `
        <!-- 🔥 v9.5.38: SECTION CHANGEMENT DE FORMAT - Compacte après saisie -->
        <div class="report-section" style="background: linear-gradient(135deg, #ede9fe 0%, #ddd6fe 100%); padding: 16px; border-radius: 12px; box-shadow: 0 2px 4px rgba(0,0,0,0.1); margin-bottom: 24px; border: 2px solid #8b5cf6;">
          
          <!-- Formulaire de saisie (masqué après calcul) -->
          <div id="formatChangeForm">
            <h2 style="font-size: 18px; font-weight: bold; color: #5b21b6; margin: 0 0 12px 0;">
              <i class="fas fa-exchange-alt"></i> Changement de Format
            </h2>
            
            <!-- Saisie des heures - Plus compact -->
            <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 12px; margin-bottom: 12px;">
              <div style="background: white; padding: 12px; border-radius: 10px; border: 2px solid #a78bfa;">
                <label style="font-size: 12px; font-weight: 600; color: #5b21b6; display: block; margin-bottom: 6px;">
                  <i class="fas fa-stop-circle" style="color: #dc2626;"></i> Dernière Pièce
                </label>
                <input type="time" 
                       id="formatChangeLastPiece"
                       value="${state.formatChangeData.lastPieceTime || ''}"
                       style="width: 100%; padding: 10px; border: 2px solid #a78bfa; border-radius: 8px; font-size: 16px; text-align: center; background: #f5f3ff;" />
              </div>
              
              <div style="background: white; padding: 12px; border-radius: 10px; border: 2px solid #10b981;">
                <label style="font-size: 12px; font-weight: 600; color: #065f46; display: block; margin-bottom: 6px;">
                  <i class="fas fa-play-circle" style="color: #10b981;"></i> Premier Carton
                </label>
                <input type="time" 
                       id="formatChangeFirstBox"
                       value="${state.formatChangeData.firstBoxTime || ''}"
                       style="width: 100%; padding: 10px; border: 2px solid #10b981; border-radius: 8px; font-size: 16px; text-align: center; background: #f0fdf4;" />
              </div>
            </div>
          
            <!-- 🔥 v9.5.37: Déductions COMPACTES avec dropdown -->
          <div style="background: white; padding: 12px; border-radius: 12px; margin-bottom: 16px;">
            <!-- Header avec bouton d'ajout -->
            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px;">
              <span style="font-size: 13px; font-weight: 600; color: #5b21b6;">
                <i class="fas fa-minus-circle" style="color: #dc2626;"></i> Temps à Déduire
              </span>
              
              <!-- Dropdown + Bouton Ajouter -->
              <div style="display: flex; gap: 8px; align-items: center;">
                <select id="deductionTypeSelect" 
                        style="padding: 8px 12px; border: 2px solid #8b5cf6; border-radius: 8px; font-size: 13px; background: white; cursor: pointer; min-width: 180px;">
                  <option value="">-- Choisir une déduction --</option>
                  <option value="Pause|☕|#f59e0b">☕ Pause</option>
                  <option value="Réunion|👥|#3b82f6">👥 Réunion</option>
                  <option value="Redémarrage|🔄|#ec4899">🔄 Redémarrage Journée</option>
                  <option value="Arrêt Production|🛑|#dc2626">🛑 Arrêt Production</option>
                  <option value="Weekend/Férié|📅|#6366f1">📅 Weekend/Férié</option>
                  <option value="Formation|📚|#10b981">📚 Formation</option>
                  <option value="Maintenance|🔧|#f97316">🔧 Maintenance</option>
                  <option value="Nettoyage|🧹|#14b8a6">🧹 Nettoyage</option>
                  <option value="Autre|📝|#6b7280">📝 Autre...</option>
                </select>
                
                <button onclick="addSelectedDeduction()" 
                        style="background: linear-gradient(135deg, #8b5cf6 0%, #7c3aed 100%); 
                               color: white; 
                               padding: 8px 16px; 
                               border-radius: 8px; 
                               border: none; 
                               cursor: pointer; 
                               font-size: 13px;
                               font-weight: 600;
                               white-space: nowrap;">
                  <i class="fas fa-plus"></i> Ajouter
                </button>
              </div>
            </div>
            
            <!-- Liste des déductions ajoutées -->
            <div id="formatDeductionsContainer" style="display: flex; flex-wrap: wrap; gap: 8px;">
              <!-- Les déductions seront ajoutées ici sous forme de badges -->
            </div>
            
            <!-- Message si aucune déduction -->
            <div id="noDeductionsMsg" style="color: #9ca3af; font-size: 12px; font-style: italic; text-align: center; padding: 8px;">
              Aucune déduction ajoutée
            </div>
          </div>
          
            <!-- Bouton Calculer - Passe l'ID d'édition si présent -->
            <button onclick="calculateFormatChangeTime(window.currentEditingFormatChangeId)" 
                    style="width: 100%; background: linear-gradient(135deg, #10b981 0%, #059669 100%); 
                           color: white; padding: 12px; border-radius: 8px; border: none; 
                           cursor: pointer; font-size: 14px; font-weight: 600; margin-top: 8px;">
              <i class="fas fa-calculator"></i> Valider le changement
            </button>
          </div>
          <!-- Fin du formulaire -->
          
          <!-- 🔥 v9.5.39: Zone d'affichage de TOUS les changements de format -->
          <div id="formatChangeResult">
            <!-- Les changements seront affichés ici indépendamment -->
          </div>
        </div>
        ` : ''}

        ${window.showReworkInReport ? `
        <!-- 🔥 v9.5.15: SECTION REPRISE - Placée après Résumé Production -->
        <div class="report-section" style="background: linear-gradient(135deg, #fef3c7 0%, #fde68a 100%); padding: 20px; border-radius: 12px; box-shadow: 0 2px 4px rgba(0,0,0,0.1); margin-bottom: 24px; border: 2px solid #f59e0b;">
          <h2 style="font-size: 20px; font-weight: bold; color: #92400e; margin: 0 0 16px 0;">
            <i class="fas fa-recycle"></i> Détail Reprise
          </h2>
          
          <!-- v9.5.15: Statistiques simplifiées - Quantité et Temps -->
          <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 16px; margin-bottom: 20px;">
            <div style="text-align: center; padding: 16px; background: white; border-radius: 12px; border: 2px solid #f59e0b;">
              <div style="font-size: 14px; color: #92400e; margin-bottom: 8px;">📦 Quantité Totale Reprise</div>
              <div id="rework-stat-quantity" style="font-size: 32px; font-weight: bold; color: #d97706;">${kpis.totalReworkQuantity.toLocaleString()}</div>
              <div style="font-size: 12px; color: #92400e; margin-top: 4px;">unités</div>
            </div>
            <div style="text-align: center; padding: 16px; background: white; border-radius: 12px; border: 2px solid #3b82f6;">
              <div style="font-size: 14px; color: #1d4ed8; margin-bottom: 8px;">⏱️ Temps Total Reprise</div>
              <div id="rework-stat-duration" style="font-size: 32px; font-weight: bold; color: #1d4ed8;">${kpis.totalReworkDuration} min</div>
              <div style="font-size: 12px; color: #1d4ed8; margin-top: 4px;">minutes</div>
            </div>
          </div>

          <!-- v9.5.15: Saisie simplifiée -->
          <div style="background: white; padding: 16px; border-radius: 8px;">
            <h3 style="font-size: 16px; font-weight: bold; color: #92400e; margin: 0 0 12px 0;">
              📝 Saisie Reprise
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

        ${top3Downtimes.length > 0 ? `
        <!-- 🔴 3 ARRÊTS NON PLANIFIÉS LES PLUS IMPACTANTS - v4.0.113 -->
        <div class="report-section page-break-after" style="margin-bottom: 24px;">
          <h2 style="font-size: 18px; font-weight: bold; color: #991b1b; margin: 0 0 16px 0; display: flex; align-items: center; gap: 10px;">
            <i class="fas fa-exclamation-circle" style="color: #dc2626; font-size: 20px;"></i> 
            3 Arrêts Non Planifiés les Plus Impactants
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
          
          <!-- 🔥 v9.5.49: Section Informations Complémentaires (après Top 3 Arrêts) -->
          <div id="complementaryInfoSection" style="display: none; margin-top: 16px;">
            <div style="background: linear-gradient(135deg, #eff6ff 0%, #dbeafe 100%); 
                        border: 2px solid #3b82f6; border-radius: 12px; padding: 12px 16px;">
              <label style="display: block; font-size: 13px; font-weight: 600; color: #1e40af; margin-bottom: 8px;">
                <i class="fas fa-edit" style="margin-right: 6px;"></i>
                Informations complémentaires opérateur
              </label>
              <textarea id="complementaryInfoTextarea"
                        placeholder="Saisissez vos informations complémentaires ici..."
                        oninput="autoResizeComplementaryTextarea(this); saveComplementaryInfo()"
                        rows="1"
                        style="width: 100%; min-height: 36px; max-height: 500px; padding: 8px 12px; 
                               border: 2px solid #93c5fd; border-radius: 8px; font-size: 14px; 
                               font-family: inherit; resize: none; line-height: 1.5;
                               background: white; color: #1f2937;
                               transition: border-color 0.2s, box-shadow 0.2s, height 0.15s ease;
                               overflow-y: hidden;"
                        onfocus="this.style.borderColor='#3b82f6'; this.style.boxShadow='0 0 0 3px rgba(59,130,246,0.2)';"
                        onblur="this.style.borderColor='#93c5fd'; this.style.boxShadow='none';"></textarea>
              <span id="complementaryInfoSaveStatus" style="font-size: 11px; color: #10b981; display: none; margin-top: 4px;">
                <i class="fas fa-check-circle"></i> Sauvegardé
              </span>
            </div>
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
            
            /* ===== STYLES IMPRESSION OPTIMISÉS v9.5.42 ===== */
            @media print {
              body {
                padding: 0 !important;
                margin: 0 !important;
                background: white !important;
                font-size: 10pt !important;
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
              
              /* 🔥 OPTIMISATION ESPACE - Réduire TOUS les margins et paddings */
              .report-container {
                padding: 0 !important;
              }
              
              .report-section {
                page-break-inside: avoid;
                margin-bottom: 8px !important;
                padding: 10px !important;
                border-radius: 6px !important;
              }
              
              /* Headers compacts */
              h1 {
                font-size: 18pt !important;
                margin: 0 0 6px 0 !important;
                page-break-after: avoid;
              }
              
              h2 {
                font-size: 12pt !important;
                margin: 0 0 6px 0 !important;
                page-break-after: avoid;
              }
              
              h3 {
                font-size: 10pt !important;
                margin: 0 0 4px 0 !important;
                page-break-after: avoid;
              }
              
              /* Grilles compactes */
              [style*="grid"] {
                gap: 6px !important;
              }
              
              [style*="gap: 16px"], [style*="gap: 12px"], [style*="gap: 24px"] {
                gap: 6px !important;
              }
              
              /* Paddings réduits dans les cartes */
              [style*="padding: 20px"], [style*="padding: 24px"] {
                padding: 10px !important;
              }
              
              [style*="padding: 16px"] {
                padding: 8px !important;
              }
              
              [style*="padding: 12px"] {
                padding: 6px !important;
              }
              
              /* Margins réduits */
              [style*="margin-bottom: 24px"], [style*="margin-bottom: 20px"] {
                margin-bottom: 8px !important;
              }
              
              [style*="margin-bottom: 16px"], [style*="margin-bottom: 12px"] {
                margin-bottom: 6px !important;
              }
              
              /* Tailles de texte compactes */
              [style*="font-size: 36px"], [style*="font-size: 32px"] {
                font-size: 20pt !important;
              }
              
              [style*="font-size: 28px"] {
                font-size: 16pt !important;
              }
              
              [style*="font-size: 22px"], [style*="font-size: 20px"], [style*="font-size: 18px"] {
                font-size: 11pt !important;
              }
              
              [style*="font-size: 14px"], [style*="font-size: 16px"] {
                font-size: 9pt !important;
              }
              
              [style*="font-size: 12px"], [style*="font-size: 13px"] {
                font-size: 8pt !important;
              }
              
              [style*="font-size: 11px"] {
                font-size: 7pt !important;
              }
              
              /* Border-radius réduits */
              [style*="border-radius: 12px"], [style*="border-radius: 8px"] {
                border-radius: 4px !important;
              }
              
              /* Images/Graphiques optimisés */
              img {
                page-break-inside: avoid;
                max-width: 100% !important;
                max-height: 250px !important;
                display: block;
                margin: 4px auto !important;
              }
              
              canvas {
                page-break-inside: avoid;
                max-width: 100%;
                max-height: 250px;
              }
              
              /* Section changement de format compacte */
              #formatChangeResult > div {
                padding: 8px !important;
                margin-bottom: 6px !important;
              }
              
              /* Section sécurité compacte */
              #securityFieldsContainer > div {
                padding: 8px !important;
                margin-bottom: 6px !important;
              }
              
              /* Masquer les éléments d'édition à l'impression */
              textarea, input[type="text"], input[type="number"], input[type="time"] {
                border: none !important;
                background: transparent !important;
                padding: 0 !important;
              }
              
              /* Tableau de données compact */
              table {
                font-size: 8pt !important;
              }
              
              table td, table th {
                padding: 3px 4px !important;
              }
              
              @page {
                size: A4;
                margin: 10mm 8mm;
              }
              
              /* Première page */
              @page :first {
                margin-top: 10mm;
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
═══════════════════════════════════════════
RÉSUMÉ PRODUCTION
═══════════════════════════════════════════
Objectif: ${kpis.totalObjective} unités
Produite: ${kpis.totalProduced} unités (${kpis.performance}%)
Conforme: ${kpis.totalCompliant} unités
Rebuts: ${kpis.totalRejects} unités
Arrêts: ${kpis.totalDowntime} min
`;

    // 🔥 v9.5.15: Section reprise simplifiée avec temps
    if (window.showReworkInReport && kpis.totalReworkQuantity > 0) {
      textContent += `
═══════════════════════════════════════════
DÉTAIL REPRISE
═══════════════════════════════════════════
Quantité reprise: ${kpis.totalReworkQuantity} unités
Temps reprise: ${kpis.totalReworkDuration} min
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
    
    // 🔥 v9.5.7 FIX: FORMULES UNIFIÉES (identiques à production-calculations.js)
    productionData.forEach(row => {
      // Récupérer impactTRS (0 = planifié, 1 = non planifié)
      const impactTRS = row.impactTRS !== undefined ? row.impactTRS : 1;
      const downtime = row.downtime || 0;
      
      // TRS: Exclut arrêts planifiés (impactTRS=0)
      const downtimeTRS = impactTRS === 0 ? 0 : downtime;
      const availabilityTRS = Math.max(0, (60 - downtimeTRS) / 60 * 100);
      
      // TRG: Inclut TOUS les arrêts
      const availabilityTRG = Math.max(0, (60 - downtime) / 60 * 100);
      
      // Performance et Qualité communes
      const performance = row.quantityProduced > 0 ? (row.quantityProduced / currentTarget) * 100 : 0;
      const quality = row.quantityProduced > 0 ? (row.quantityCompliant / row.quantityProduced) * 100 : 100;
      
      // FORMULES UNIFIÉES
      const trs = (availabilityTRS * performance * quality) / 10000;
      const trg = (availabilityTRG * performance * quality) / 10000;
      
      if (impactTRS === 0) {
        console.log(`⏭️  [v9.5.7 AIC] Arrêt PLANIFIÉ (impactTRS=0): ${row.hour} - ${downtime}min (exclu du TRS, inclus dans TRG)`);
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
                         value="${reworkData.quantity || ''}"
                         placeholder=""
                         min="0"
                         style="width: 100%; padding: 8px; border: 2px solid #f59e0b; border-radius: 6px; background: white; text-align: center; font-weight: 600; color: #d97706;" />
                </div>
                
                <div>
                  <label style="font-size: 11px; color: #92400e; font-weight: 600; display: block; margin-bottom: 4px;">Reconditionné</label>
                  <input type="number" 
                         class="rework-detail-input" 
                         data-field-id="${fieldId}"
                         data-field="reconditioned"
                         value="${reworkData.reconditioned || ''}"
                         placeholder=""
                         min="0"
                         style="width: 100%; padding: 8px; border: 2px solid #10b981; border-radius: 6px; background: white; text-align: center; font-weight: 600; color: #059669;" />
                </div>
                
                <div>
                  <label style="font-size: 11px; color: #92400e; font-weight: 600; display: block; margin-bottom: 4px;">Non Conforme</label>
                  <input type="number" 
                         class="rework-detail-input" 
                         data-field-id="${fieldId}"
                         data-field="nonCompliant"
                         value="${reworkData.nonCompliant || ''}"
                         placeholder=""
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
      
      // 🔥 v9.5.39: Afficher les changements de format existants
      if (window.showFormatChangeInReport && typeof window.renderAllFormatChanges === 'function') {
        window.renderAllFormatChanges();
        // Masquer le formulaire par défaut si des changements existent
        if (state.formatChanges.length > 0) {
          const formSection = document.getElementById('formatChangeForm');
          if (formSection) formSection.style.display = 'none';
        }
      }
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
