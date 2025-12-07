/**
 * 📊 TEAM SUMMARY EDITOR v1.0.5
 * Module pour permettre aux opérateurs de corriger les quantités par équipe
 * dans la section "Résumé Production" du rapport AIC
 * 
 * @version 1.0.5
 * @date 2025-12-06
 * @changelog
 * - v1.0.5: FIX DÉFINITIF ÉCRASEMENT - Cache TEAM_CORRECTION_CACHE avec priorité absolue
 *           Protection étendue à 10s (D1 eventual consistency)
 *           Attente 500ms avant récupération données D1
 * - v1.0.4: FIX CRITIQUE - Suppression loadProductionData() qui écrasait les corrections
 *           Ajout flag TEAM_CORRECTION_IN_PROGRESS pour protection
 *           Mise à jour directe AppContext.freshData après correction
 * - v1.0.1: Intégration améliorée avec le dashboard existant
 */

(function() {
  'use strict';

  const VERSION = '1.0.5';
  
  // État du module
  const state = {
    currentDate: null,
    summaryData: null,
    isEditing: false,
    editingTeam: null,
    editingField: null
  };

  /**
   * Initialisation du module
   */
  function init() {
    console.log(`📊 [TeamSummaryEditor v${VERSION}] Initialisation...`);
    
    // Attendre que le dashboard soit prêt
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', setup);
    } else {
      setup();
    }
  }

  /**
   * Configuration initiale
   */
  function setup() {
    // v1.0.3: Attendre que le dashboard soit vraiment prêt
    const waitForDashboard = () => {
      if (window.dashboard?.currentDate) {
        initializeEditor();
      } else {
        console.log('⏳ [TeamSummaryEditor] Attente du dashboard...');
        setTimeout(waitForDashboard, 500);
      }
    };
    
    // Délai initial pour laisser le temps au dashboard de s'initialiser
    setTimeout(waitForDashboard, 1500);
  }
  
  /**
   * Initialiser l'éditeur une fois le dashboard prêt
   */
  function initializeEditor() {
    // Charger le résumé initial
    const currentDate = window.dashboard?.currentDate || window.getLocalDateString?.() || new Date().toISOString().split('T')[0];
    state.currentDate = currentDate;
    
    // Créer le conteneur du résumé
    createSummaryContainer();
    
    // Charger les données après un délai pour s'assurer que le DOM est prêt
    setTimeout(() => loadTeamSummary(currentDate), 500);
    
    // v1.0.3: Observer les changements de date via le dashboard
    // Proxy sur dashboard.currentDate pour détecter les changements
    if (window.dashboard) {
      const originalSetDate = window.ModeManager?.setDate;
      if (originalSetDate) {
        window.ModeManager.setDate = function(newDate, options) {
          const result = originalSetDate.call(this, newDate, options);
          // Recharger le résumé après changement de date
          if (newDate !== state.currentDate) {
            console.log(`📅 [TeamSummaryEditor] Changement de date détecté: ${state.currentDate} → ${newDate}`);
            state.currentDate = newDate;
            setTimeout(() => loadTeamSummary(newDate), 1000);
          }
          return result;
        };
      }
      
      // Observer aussi les clics sur le sélecteur de date
      const dateInput = document.querySelector('#productionDateSelector, input[type="date"]');
      if (dateInput) {
        dateInput.addEventListener('change', (e) => {
          const newDate = e.target.value;
          if (newDate && newDate !== state.currentDate) {
            console.log(`📅 [TeamSummaryEditor] Date sélectionnée: ${newDate}`);
            state.currentDate = newDate;
            setTimeout(() => loadTeamSummary(newDate), 1000);
          }
        });
      }
    }
    
    console.log(`✅ [TeamSummaryEditor] Initialisé pour ${currentDate}`);
  }

  /**
   * Créer le conteneur HTML pour le résumé
   */
  function createSummaryContainer() {
    // Chercher où insérer le résumé
    // v1.0.2: Insérer AVANT le graphique (#chartSection) pour meilleure visibilité
    const chartSection = document.querySelector('#chartSection');
    const kpiGrid = document.querySelector('[id="totalProduction"]')?.closest('.grid');
    
    // Utiliser la grille KPI comme référence, ou chartSection si pas trouvé
    const insertAfter = kpiGrid || chartSection;
    
    if (!insertAfter) {
      console.warn('⚠️ [TeamSummaryEditor] Section de référence non trouvée, réessayer dans 2s...');
      setTimeout(() => createSummaryContainer(), 2000);
      return;
    }

    // Vérifier si le conteneur existe déjà
    if (document.getElementById('teamSummaryEditor')) {
      console.log('ℹ️ [TeamSummaryEditor] Conteneur déjà existant');
      return;
    }

    const container = document.createElement('div');
    container.id = 'teamSummaryEditor';
    container.className = 'mt-6 mb-6 bg-white/80 backdrop-blur-sm rounded-2xl shadow-xl border border-white/20 overflow-hidden';
    container.innerHTML = `
      <div class="bg-gradient-to-r from-indigo-500 to-purple-600 p-4 text-white">
        <div class="flex items-center justify-between">
          <div class="flex items-center gap-3">
            <div class="bg-white/20 p-2 rounded-xl">
              <i class="fas fa-users text-xl"></i>
            </div>
            <div>
              <h3 class="text-lg font-bold">Résumé Production par Équipe</h3>
              <p class="text-indigo-100 text-sm">Cliquez sur une valeur pour la modifier</p>
            </div>
          </div>
          <button id="refreshTeamSummary" class="px-4 py-2 bg-white/20 hover:bg-white/30 rounded-lg text-sm flex items-center gap-2 transition-colors">
            <i class="fas fa-sync-alt"></i> Actualiser
          </button>
        </div>
      </div>
      
      <div class="p-6">
        <div id="teamSummaryContent" class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          <div class="col-span-full text-center text-gray-500 py-8">
            <i class="fas fa-spinner fa-spin text-2xl mb-2"></i>
            <p>Chargement du résumé...</p>
          </div>
        </div>
        
        <div id="teamSummaryGlobal" class="mt-4 pt-4 border-t border-gray-200">
          <!-- Totaux globaux -->
        </div>
      </div>
    `;

    // Insérer après la grille KPI ou avant le graphique
    if (kpiGrid) {
      kpiGrid.parentNode.insertBefore(container, kpiGrid.nextSibling);
    } else if (chartSection) {
      chartSection.parentNode.insertBefore(container, chartSection);
    }
    
    console.log('✅ [TeamSummaryEditor] Conteneur créé et inséré');
    
    // Attacher les événements
    document.getElementById('refreshTeamSummary')?.addEventListener('click', () => {
      loadTeamSummary(state.currentDate);
    });
  }

  /**
   * Charger le résumé par équipe depuis l'API
   */
  async function loadTeamSummary(date) {
    if (!date) {
      date = window.dashboard?.currentDate || new Date().toISOString().split('T')[0];
    }
    
    state.currentDate = date;
    
    const content = document.getElementById('teamSummaryContent');
    if (!content) {
      // Recréer le conteneur
      createSummaryContainer();
      return;
    }

    content.innerHTML = `
      <div class="col-span-full text-center text-gray-500 py-8">
        <i class="fas fa-spinner fa-spin text-2xl mb-2"></i>
        <p>Chargement du résumé...</p>
      </div>
    `;

    try {
      const response = await fetch(`/api/production/team-summary/${date}`);
      const result = await response.json();
      
      if (!result.success) {
        throw new Error(result.error || 'Erreur de chargement');
      }
      
      state.summaryData = result;
      renderSummary(result);
      
    } catch (error) {
      console.error('❌ [TeamSummaryEditor] Erreur:', error);
      content.innerHTML = `
        <div class="col-span-full text-center text-red-500 py-8">
          <i class="fas fa-exclamation-triangle text-2xl mb-2"></i>
          <p>Erreur: ${error.message}</p>
          <button onclick="window.TeamSummaryEditor.reload()" class="mt-2 px-4 py-2 bg-blue-500 text-white rounded hover:bg-blue-600">
            Réessayer
          </button>
        </div>
      `;
    }
  }

  /**
   * Afficher le résumé
   */
  function renderSummary(data) {
    const content = document.getElementById('teamSummaryContent');
    const globalSection = document.getElementById('teamSummaryGlobal');
    
    if (!content || !data.teams) return;

    // Rendu des cartes par équipe
    content.innerHTML = data.teams.map(team => `
      <div class="team-card bg-gradient-to-br from-blue-50 to-indigo-50 rounded-xl p-4 border border-blue-100" data-team="${team.team}">
        <div class="flex items-center justify-between mb-3">
          <h4 class="font-bold text-blue-800 flex items-center gap-2">
            <span class="w-8 h-8 bg-blue-500 text-white rounded-full flex items-center justify-center text-sm font-bold">
              ${team.team}
            </span>
            Équipe ${team.team}
          </h4>
          <span class="text-xs text-gray-500">${team.hours} heures</span>
        </div>
        
        <div class="space-y-3">
          <!-- Quantité Produite -->
          <div class="flex items-center justify-between">
            <span class="text-sm text-gray-600 flex items-center gap-1">
              <i class="fas fa-box text-orange-500"></i> Produite
            </span>
            <div class="flex items-center gap-2">
              <span class="team-value font-bold text-lg text-orange-600" 
                    data-team="${team.team}" 
                    data-field="quantity_produced"
                    onclick="window.TeamSummaryEditor.startEdit(${team.team}, 'quantity_produced', ${team.produced})">
                ${team.produced.toLocaleString()}
              </span>
              <button class="edit-btn text-gray-400 hover:text-blue-500 transition-colors" 
                      onclick="window.TeamSummaryEditor.startEdit(${team.team}, 'quantity_produced', ${team.produced})"
                      title="Modifier">
                <i class="fas fa-edit text-sm"></i>
              </button>
            </div>
          </div>
          
          <!-- Quantité Conforme -->
          <div class="flex items-center justify-between">
            <span class="text-sm text-gray-600 flex items-center gap-1">
              <i class="fas fa-check-circle text-green-500"></i> Conforme
            </span>
            <div class="flex items-center gap-2">
              <span class="team-value font-bold text-lg text-green-600"
                    data-team="${team.team}" 
                    data-field="quantity_compliant"
                    onclick="window.TeamSummaryEditor.startEdit(${team.team}, 'quantity_compliant', ${team.compliant})">
                ${team.compliant.toLocaleString()}
              </span>
              <button class="edit-btn text-gray-400 hover:text-blue-500 transition-colors"
                      onclick="window.TeamSummaryEditor.startEdit(${team.team}, 'quantity_compliant', ${team.compliant})"
                      title="Modifier">
                <i class="fas fa-edit text-sm"></i>
              </button>
            </div>
          </div>
          
          <!-- Rebuts -->
          <div class="flex items-center justify-between">
            <span class="text-sm text-gray-600 flex items-center gap-1">
              <i class="fas fa-times-circle text-red-500"></i> Rebuts
            </span>
            <span class="font-bold text-lg text-red-500">${team.rebuts.toLocaleString()}</span>
          </div>
          
          <!-- Arrêts -->
          <div class="flex items-center justify-between">
            <span class="text-sm text-gray-600 flex items-center gap-1">
              <i class="fas fa-pause-circle text-yellow-500"></i> Arrêts
            </span>
            <span class="font-bold text-lg text-yellow-600">${team.downtime} min</span>
          </div>
        </div>
      </div>
    `).join('');

    // Rendu des totaux globaux
    if (globalSection && data.global) {
      globalSection.innerHTML = `
        <div class="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
          <div class="text-center p-3 bg-purple-50 rounded-lg">
            <div class="text-xs text-purple-600 font-medium mb-1">🎯 Objectif Total</div>
            <div class="text-xl font-bold text-purple-700">${data.objective.toLocaleString()}</div>
          </div>
          <div class="text-center p-3 bg-orange-50 rounded-lg">
            <div class="text-xs text-orange-600 font-medium mb-1">📦 Produite Total</div>
            <div class="text-xl font-bold text-orange-700">${data.global.produced.toLocaleString()}</div>
          </div>
          <div class="text-center p-3 bg-green-50 rounded-lg">
            <div class="text-xs text-green-600 font-medium mb-1">✅ Conforme</div>
            <div class="text-xl font-bold text-green-700">${data.global.compliant.toLocaleString()}</div>
          </div>
          <div class="text-center p-3 bg-red-50 rounded-lg">
            <div class="text-xs text-red-600 font-medium mb-1">❌ Rebuts</div>
            <div class="text-xl font-bold text-red-700">${data.global.rebuts.toLocaleString()}</div>
          </div>
          <div class="text-center p-3 bg-yellow-50 rounded-lg">
            <div class="text-xs text-yellow-600 font-medium mb-1">⏸️ Arrêts</div>
            <div class="text-xl font-bold text-yellow-700">${data.global.downtime} min</div>
          </div>
          <div class="text-center p-3 bg-blue-50 rounded-lg">
            <div class="text-xs text-blue-600 font-medium mb-1">⚡ Performance</div>
            <div class="text-xl font-bold text-blue-700">${data.global.performance}%</div>
          </div>
        </div>
      `;
    }

    // Ajouter le style pour les valeurs cliquables
    addEditStyles();
  }

  /**
   * Ajouter les styles CSS pour l'édition
   */
  function addEditStyles() {
    if (document.getElementById('teamSummaryEditorStyles')) return;
    
    const style = document.createElement('style');
    style.id = 'teamSummaryEditorStyles';
    style.textContent = `
      .team-value {
        cursor: pointer;
        padding: 2px 8px;
        border-radius: 4px;
        transition: all 0.2s ease;
      }
      .team-value:hover {
        background-color: rgba(59, 130, 246, 0.1);
        transform: scale(1.05);
      }
      .team-value.editing {
        background-color: white;
        padding: 4px 8px;
      }
      .edit-input {
        width: 100px;
        padding: 4px 8px;
        border: 2px solid #3b82f6;
        border-radius: 6px;
        font-size: 1.125rem;
        font-weight: bold;
        text-align: center;
        outline: none;
      }
      .edit-input:focus {
        box-shadow: 0 0 0 3px rgba(59, 130, 246, 0.3);
      }
      .edit-actions {
        display: flex;
        gap: 4px;
        margin-left: 8px;
      }
      .edit-btn-save, .edit-btn-cancel {
        width: 28px;
        height: 28px;
        border-radius: 6px;
        border: none;
        cursor: pointer;
        display: flex;
        align-items: center;
        justify-content: center;
        transition: all 0.2s ease;
      }
      .edit-btn-save {
        background-color: #10b981;
        color: white;
      }
      .edit-btn-save:hover {
        background-color: #059669;
        transform: scale(1.1);
      }
      .edit-btn-cancel {
        background-color: #ef4444;
        color: white;
      }
      .edit-btn-cancel:hover {
        background-color: #dc2626;
        transform: scale(1.1);
      }
    `;
    document.head.appendChild(style);
  }

  /**
   * Démarrer l'édition d'une valeur
   */
  function startEdit(team, field, currentValue) {
    console.log(`✏️ [TeamSummaryEditor] Édition: Équipe ${team}, ${field} = ${currentValue}`);
    
    // Fermer toute édition en cours
    cancelEdit();
    
    state.isEditing = true;
    state.editingTeam = team;
    state.editingField = field;
    
    // Trouver l'élément à éditer
    const valueEl = document.querySelector(`.team-value[data-team="${team}"][data-field="${field}"]`);
    if (!valueEl) return;
    
    // Remplacer par un input
    const originalValue = currentValue;
    valueEl.classList.add('editing');
    
    const container = valueEl.parentElement;
    container.innerHTML = `
      <input type="number" 
             class="edit-input" 
             value="${currentValue}" 
             data-original="${originalValue}"
             min="0"
             autofocus>
      <div class="edit-actions">
        <button class="edit-btn-save" onclick="window.TeamSummaryEditor.saveEdit()" title="Enregistrer">
          <i class="fas fa-check"></i>
        </button>
        <button class="edit-btn-cancel" onclick="window.TeamSummaryEditor.cancelEdit()" title="Annuler">
          <i class="fas fa-times"></i>
        </button>
      </div>
    `;
    
    // Focus sur l'input
    const input = container.querySelector('input');
    input.focus();
    input.select();
    
    // Gérer les touches
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        saveEdit();
      } else if (e.key === 'Escape') {
        cancelEdit();
      }
    });
  }

  /**
   * Sauvegarder l'édition
   */
  async function saveEdit() {
    if (!state.isEditing) return;
    
    const input = document.querySelector('.edit-input');
    if (!input) return;
    
    const newValue = parseInt(input.value) || 0;
    const originalValue = parseInt(input.dataset.original) || 0;
    
    if (newValue === originalValue) {
      cancelEdit();
      return;
    }
    
    // Demander la raison de la correction
    const reason = prompt(
      `📝 Correction Équipe ${state.editingTeam}\n\n` +
      `Valeur actuelle: ${originalValue.toLocaleString()}\n` +
      `Nouvelle valeur: ${newValue.toLocaleString()}\n\n` +
      `Raison de la correction (optionnel):`,
      ''
    );
    
    // Si l'utilisateur annule
    if (reason === null) {
      cancelEdit();
      return;
    }
    
    console.log(`💾 [TeamSummaryEditor] Sauvegarde: ${state.editingField} = ${newValue} (Raison: ${reason || 'Non spécifiée'})`);
    
    try {
      // Afficher un indicateur de chargement
      input.disabled = true;
      input.style.opacity = '0.5';
      
      const response = await fetch('/api/production/team-correction', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          date: state.currentDate,
          team: state.editingTeam,
          field: state.editingField,
          value: newValue,
          reason: reason || null
        })
      });
      
      const result = await response.json();
      
      if (!result.success) {
        throw new Error(result.error || 'Erreur de sauvegarde');
      }
      
      console.log(`✅ [TeamSummaryEditor] Correction sauvegardée:`, result.correction);
      
      // Afficher un message de succès
      showToast(`✅ Équipe ${state.editingTeam} mise à jour: ${result.correction.oldValue} → ${result.correction.newValue}`, 'success');
      
      // 🚨 v1.0.5 FIX CRITIQUE: Activer la protection AVANT toute mise à jour
      // Cela empêche ProductionSync et loadProductionData d'écraser la correction
      console.log('🚨 [TeamSummaryEditor v1.0.5] ACTIVATION PROTECTION CORRECTION');
      window.TEAM_CORRECTION_IN_PROGRESS = true;
      window.TEAM_CORRECTION_TIMESTAMP = Date.now();
      
      // Vider les buffers ProductionSync
      if (window.ProductionSync) {
        window.ProductionSync.syncBuffer?.clear();
        window.ProductionSync.clearDirtyRows?.();
        if (window.ProductionSync.debounceTimers) {
          window.ProductionSync.debounceTimers.forEach((timer) => clearTimeout(timer));
          window.ProductionSync.debounceTimers.clear();
        }
        if (window.ProductionSync.batchTimer) {
          clearTimeout(window.ProductionSync.batchTimer);
          window.ProductionSync.batchTimer = null;
        }
      }
      
      // 🔥 v1.0.5: Récupérer les données fraîches et mettre à jour AppContext.freshData
      // Attendre un peu que D1 propage les données (eventual consistency)
      console.log('⏳ [TeamSummaryEditor v1.0.5] Attente 500ms pour propagation D1...');
      await new Promise(resolve => setTimeout(resolve, 500));
      
      try {
        const freshResponse = await fetch(`/api/production/${state.currentDate}`);
        const freshData = await freshResponse.json();
        
        if (freshData.success && freshData.data) {
          // 🚨 v1.0.5: CRÉER CACHE DE CORRECTION AVEC PRIORITÉ ABSOLUE
          const teamData = freshData.data.filter(r => r.team_number === state.editingTeam);
          window.TEAM_CORRECTION_CACHE = {
            timestamp: Date.now(),
            team: state.editingTeam,
            date: state.currentDate,
            data: teamData,
            correction: {
              field: state.editingField,
              oldValue: parseInt(document.querySelector('.edit-input')?.dataset.original) || 0,
              newValue: newValue
            }
          };
          console.log(`✅ [TeamSummaryEditor v1.0.5] Cache correction créé: équipe ${state.editingTeam}, ${teamData.length} lignes`);
          
          // Mettre à jour AppContext.freshData (source de vérité)
          if (window.AppContext) {
            window.AppContext.freshData = freshData.data;
            window.AppContext.lastFreshDataUpdate = Date.now();
            console.log(`✅ [TeamSummaryEditor v1.0.5] AppContext.freshData synchronisé (${freshData.data.length} lignes)`);
          }
          
          // Mettre à jour les inputs du tableau principal SANS déclencher d'événements
          const teamData = freshData.data.filter((row) => row.team_number === state.editingTeam);
          for (const row of teamData) {
            const rowId = String(row.id);
            const tableRow = document.querySelector(`tr[data-id="${rowId}"]`);
            if (tableRow) {
              const prodInput = tableRow.querySelector('[data-field="quantity_produced"]');
              const compInput = tableRow.querySelector('[data-field="quantity_compliant"]');
              
              // Mise à jour silencieuse (sans déclencher les événements input/change)
              if (prodInput && row.quantity_produced !== null) {
                const newVal = parseInt(row.quantity_produced) || 0;
                if (prodInput.value !== String(newVal)) {
                  // Désactiver temporairement les événements
                  prodInput.dataset.silentUpdate = 'true';
                  prodInput.value = newVal;
                  delete prodInput.dataset.silentUpdate;
                }
              }
              if (compInput && row.quantity_compliant !== null) {
                const newVal = parseInt(row.quantity_compliant) || 0;
                if (compInput.value !== String(newVal)) {
                  compInput.dataset.silentUpdate = 'true';
                  compInput.value = newVal;
                  delete compInput.dataset.silentUpdate;
                }
              }
              
              // Marquer la ligne comme propre
              if (window.ProductionStateManager?.confirmAndClean) {
                window.ProductionStateManager.confirmAndClean(rowId);
              }
            }
          }
          
          // Recalculer les KPIs
          if (window.KPIManager?.recalculate) {
            window.KPIManager.recalculate('team-correction');
          } else if (window.dashboard?.updateTRSGauges) {
            window.dashboard.updateTRSGauges(window.dashboard.getTableData());
          }
          
          // Rafraîchir le graphique
          if (window.dashboard?.updateChart) {
            window.dashboard.updateChart();
          }
        }
      } catch (syncError) {
        console.error('⚠️ [TeamSummaryEditor v1.0.5] Erreur sync:', syncError);
      }
      
      // 🔥 v1.0.5: Recharger le résumé (pas le tableau complet!)
      cancelEdit();
      await loadTeamSummary(state.currentDate);
      
      // 🚨 v1.0.5: Désactiver la protection après délai étendu (10s)
      setTimeout(() => {
        console.log('🔓 [TeamSummaryEditor v1.0.5] DÉSACTIVATION PROTECTION');
        window.TEAM_CORRECTION_IN_PROGRESS = false;
        window.TEAM_CORRECTION_TIMESTAMP = null;
        // Note: Le cache TEAM_CORRECTION_CACHE reste actif pendant 30s
      }, 10000); // 10 secondes de protection (augmenté pour D1 eventual consistency)
      
    } catch (error) {
      console.error('❌ [TeamSummaryEditor] Erreur sauvegarde:', error);
      showToast(`❌ Erreur: ${error.message}`, 'error');
      
      // Restaurer l'input
      input.disabled = false;
      input.style.opacity = '1';
    }
  }

  /**
   * Annuler l'édition en cours
   */
  function cancelEdit() {
    if (!state.isEditing) return;
    
    state.isEditing = false;
    state.editingTeam = null;
    state.editingField = null;
    
    // Recharger le résumé pour restaurer l'affichage
    if (state.summaryData) {
      renderSummary(state.summaryData);
    }
  }

  /**
   * Afficher un toast notification
   */
  function showToast(message, type = 'info') {
    const toast = document.createElement('div');
    toast.className = `fixed bottom-4 right-4 px-6 py-3 rounded-lg shadow-lg text-white z-50 ${
      type === 'success' ? 'bg-green-500' : 
      type === 'error' ? 'bg-red-500' : 
      'bg-blue-500'
    }`;
    toast.innerHTML = message;
    document.body.appendChild(toast);
    
    setTimeout(() => {
      toast.style.transition = 'opacity 0.3s ease';
      toast.style.opacity = '0';
      setTimeout(() => toast.remove(), 300);
    }, 3000);
  }

  /**
   * Recharger le résumé (méthode publique)
   */
  function reload() {
    loadTeamSummary(state.currentDate);
  }

  // Exposer l'API publique
  window.TeamSummaryEditor = {
    init,
    reload,
    loadTeamSummary,
    startEdit,
    saveEdit,
    cancelEdit,
    getState: () => ({ ...state })
  };

  // Auto-initialisation
  init();

})();
