/**
 * 🔥 RECONSTRUCTION COMPLÈTE DU FLUX DE DONNÉES v4.0.158
 * 
 * OBJECTIFS:
 * - Éliminer bug "Flip-Flop" (double chargement race condition)
 * - Tuer "Modules Zombie" (fonctions lisant DOM au lieu de données calculées)
 * - Source de Vérité Unique (Single Source of Truth)
 * 
 * ARCHITECTURE:
 * loadProductionData() {
 *   [MUTEX LOCK]
 *   ÉTAPE 1: CHARGER (BDD)
 *   ÉTAPE 2: FUSIONNER (Production + Justifications)
 *   ÉTAPE 3: CALCULER (Métriques TRS/TRG)
 *   ÉTAPE 4: AFFICHER (UI)
 *   ÉTAPE 5: ALERTES (freshData)
 *   [MUTEX UNLOCK]
 * }
 */

// ============================================================
// VERROU GLOBAL (Anti Flip-Flop)
// ============================================================

/**
 * Verrou global pour empêcher appels concurrents de loadProductionData()
 * @type {boolean}
 */
let isGlobalLoading = false;

// ============================================================
// ÉTAPE 2: FUSION DE DONNÉES
// ============================================================

/**
 * Fusionne les données de production avec les justifications
 * Corrige les bugs de qualité (conformes > produits)
 * 
 * @param {Array} productionData - Données brutes de production depuis BDD
 * @param {Map} justificationsMap - Map des justifications par clé "hour_team"
 * @returns {Array} freshData - Tableau de 16 lignes fusionnées
 */
function mergeData(productionData, justificationsMap) {
  console.log('🔀 [mergeData] Fusion production + justifications...');
  
  const freshData = [];
  
  // Générer toutes les heures (16 lignes: 8 heures × 2 équipes)
  const allHours = this.generateAllHours ? this.generateAllHours() : [];
  
  allHours.forEach(hourInfo => {
    // Trouver données production pour cette heure/équipe
    const prodRow = productionData.find(
      d => d.hour === hourInfo.hour && d.team_number === hourInfo.team
    );
    
    // Clé pour justifications
    const justifKey = `${hourInfo.hour}_${hourInfo.team}`;
    const justifications = justificationsMap.get(justifKey) || [];
    
    // Convertir en nombres (gérer null/"00"/etc.)
    const rawProduced = prodRow?.quantity_produced;
    const rawCompliant = prodRow?.quantity_compliant;
    
    let quantityProduced = parseInt(rawProduced) || 0;
    let quantityCompliant = parseInt(rawCompliant) || 0;
    
    // 🔥 CORRECTION BUG QUALITÉ: Conformes ne peut pas être > Produits
    if (quantityCompliant > quantityProduced) {
      console.warn(`⚠️ [mergeData] ${hourInfo.hour} T${hourInfo.team}: Conformes (${quantityCompliant}) > Produits (${quantityProduced}), correction appliquée`);
      quantityCompliant = quantityProduced;
    }
    
    // Détection arrêt explicite "00"
    const isDoubleZero = (String(rawProduced) === '00');
    
    // Calculer downtime avec formule standard
    let downtime = 0;
    if (this.calculateDowntime) {
      downtime = this.calculateDowntime(isDoubleZero ? 0 : quantityProduced, hourInfo.hour);
    }
    
    // Construire objet ligne fusionné
    const fusedRow = {
      id: prodRow?.id || null,
      hour: hourInfo.hour,
      team: hourInfo.team,
      
      // Quantités
      quantityProduced: quantityProduced,
      quantityCompliant: quantityCompliant,
      quantityRejected: quantityProduced - quantityCompliant,
      
      // Arrêts
      downtime: downtime,
      downtimeJustified: justifications.reduce((sum, j) => sum + (j.duration || 0), 0),
      hasJustification: justifications.length > 0,
      justifications: justifications,
      
      // Métadonnées
      operatorComment: prodRow?.operator_comment || '',
      createdAt: prodRow?.created_at || null,
      updatedAt: prodRow?.updated_at || null
    };
    
    freshData.push(fusedRow);
  });
  
  console.log(`✅ [mergeData] ${freshData.length} lignes fusionnées`);
  return freshData;
}

// ============================================================
// ÉTAPE 3: CALCUL MÉTRIQUES UNIFIÉES
// ============================================================

/**
 * Calcule TOUTES les métriques à partir des données fraîches
 * Source de vérité unique pour TRS/TRG/Disponibilité/etc.
 * 
 * @param {Array} freshData - Données fusionnées
 * @param {Object} currentFilters - Filtres actuels (date, équipe)
 * @returns {Object} metrics - Objet contenant toutes les métriques
 */
function calculateAllMetrics(freshData, currentFilters) {
  console.log('🧮 [calculateAllMetrics] Calcul métriques avec données fraîches...');
  
  // 🔥 CORRECTION FILTRE ÉQUIPE: Ne calculer que sur les lignes filtrées
  let filteredData = freshData;
  if (currentFilters.team && currentFilters.team !== 'all') {
    const teamNum = parseInt(currentFilters.team);
    filteredData = freshData.filter(row => row.team === teamNum);
    console.log(`🎯 [calculateAllMetrics] Filtre équipe ${teamNum}: ${filteredData.length} lignes`);
  } else {
    console.log(`🎯 [calculateAllMetrics] Toutes équipes: ${filteredData.length} lignes`);
  }
  
  // Sommes globales
  let totalProduced = 0;
  let totalCompliant = 0;
  let totalRejected = 0;
  let totalDowntime = 0;
  let totalDowntimeJustified = 0;
  
  filteredData.forEach(row => {
    totalProduced += row.quantityProduced || 0;
    totalCompliant += row.quantityCompliant || 0;
    totalRejected += row.quantityRejected || 0;
    totalDowntime += row.downtime || 0;
    totalDowntimeJustified += row.downtimeJustified || 0;
  });
  
  // Temps disponible (en minutes)
  const hoursCount = filteredData.length; // Ex: 8 lignes pour une équipe
  const workMinutesPerHour = 60;
  const pauseMinutesTotal = 30; // Pause de 30min incluse dans les 8h
  const tempsDisponibleTotal = (hoursCount * workMinutesPerHour) - pauseMinutesTotal;
  
  console.log(`📊 [calculateAllMetrics] Temps disponible: ${tempsDisponibleTotal}min (${hoursCount} heures - ${pauseMinutesTotal}min pause)`);
  
  // Temps de fonctionnement = Temps disponible - Arrêts non justifiés
  const arrets NonJustifies = totalDowntime - totalDowntimeJustified;
  const tempsFonctionnement = tempsDisponibleTotal - arretsNonJustifies;
  
  // 🔥 CORRECTION FORMULE TRS
  // TRS = (Quantité Conforme / Quantité Théorique) × 100
  // Quantité Théorique = Cadence × Temps de Fonctionnement
  const cadenceTheorique = this.theoreticalRate || 60; // pièces/min
  const quantiteTheorique = cadenceTheorique * tempsFonctionnement;
  
  const trs = quantiteTheorique > 0 ? (totalCompliant / quantiteTheorique) * 100 : 0;
  
  // 🔥 CORRECTION FORMULE TRG (doit inclure Disponibilité)
  // TRG = TRS × Disponibilité
  // Disponibilité = Temps de Fonctionnement / Temps Disponible
  const disponibilite = tempsDisponibleTotal > 0 
    ? (tempsFonctionnement / tempsDisponibleTotal) * 100 
    : 0;
  
  const trg = (trs * disponibilite) / 100;
  
  // Qualité
  const tauxQualite = totalProduced > 0 
    ? (totalCompliant / totalProduced) * 100 
    : 0;
  
  // Performance
  const tauxPerformance = quantiteTheorique > 0
    ? (totalProduced / quantiteTheorique) * 100
    : 0;
  
  const metrics = {
    // Quantités
    totalProduced,
    totalCompliant,
    totalRejected,
    
    // Arrêts
    totalDowntime,
    totalDowntimeJustified,
    arretsNonJustifies,
    
    // Temps
    tempsDisponibleTotal,
    tempsFonctionnement,
    
    // Taux
    trs: Math.min(trs, 100), // Limiter à 100%
    trg: Math.min(trg, 100),
    disponibilite: Math.min(disponibilite, 100),
    tauxQualite: Math.min(tauxQualite, 100),
    tauxPerformance: Math.min(tauxPerformance, 100),
    
    // Métadonnées
    lignesCalculees: filteredData.length,
    equipeFiltre: currentFilters.team || 'all'
  };
  
  console.log('✅ [calculateAllMetrics] Métriques calculées:', {
    TRS: `${metrics.trs.toFixed(1)}%`,
    TRG: `${metrics.trg.toFixed(1)}%`,
    Disponibilité: `${metrics.disponibilite.toFixed(1)}%`,
    TotalProduit: metrics.totalProduced,
    TotalConforme: metrics.totalCompliant,
    Downtime: `${metrics.totalDowntime.toFixed(1)}min`
  });
  
  return metrics;
}

// ============================================================
// ÉTAPE 1+2+3+4+5: FONCTION PRINCIPALE (Avec Mutex)
// ============================================================

/**
 * 🔥 NOUVELLE FONCTION loadProductionData - RECONSTRUCTION COMPLÈTE
 * 
 * Ordre strict d'exécution:
 * 1. CHARGER (BDD)
 * 2. FUSIONNER (Production + Justifications)
 * 3. CALCULER (Métriques)
 * 4. AFFICHER (UI)
 * 5. ALERTES (freshData)
 */
async function loadProductionData() {
  // ═══════════════════════════════════════════════════════════════
  // MUTEX: Bloquer si déjà en cours (Anti Flip-Flop)
  // ═══════════════════════════════════════════════════════════════
  if (isGlobalLoading) {
    console.warn('⚠️ [MUTEX] loadProductionData déjà en cours, SKIP');
    logger.warn('[MUTEX] Tentative d\'appel concurrent bloquée');
    return; // 🔒 STOP ICI
  }
  
  try {
    isGlobalLoading = true; // 🔒 Verrouiller
    console.log('🔒 [MUTEX] loadProductionData VERROUILLÉ');
    
    // ═══════════════════════════════════════════════════════════════
    // ÉTAPE 1: CHARGER depuis BDD
    // ═══════════════════════════════════════════════════════════════
    console.log('📥 [ÉTAPE 1/5] Chargement données production...');
    
    const d1Fetch = window.d1Session?.fetch.bind(window.d1Session) || fetch;
    const response = await d1Fetch(`/api/production/${this.currentDate}?team=${this.currentTeam}`);
    
    if (!this.handleApiError(response, `GET production ${this.currentDate}`)) {
      logger.warn('⚠️ Impossible de charger depuis D1, données existantes préservées');
      return; // Arrêter sans effacer les données affichées
    }
    
    const result = await response.json();
    
    if (!result.success || !Array.isArray(result.data)) {
      logger.warn('⚠️ Données de production invalides, affichage tableau vide');
      this.displayProductionData([]);
      return;
    }
    
    const productionData = result.data;
    console.log(`✅ [ÉTAPE 1/5] ${productionData.length} lignes chargées`);
    
    // Charger justifications
    console.log('📥 [ÉTAPE 1/5] Chargement justifications...');
    const justificationsMap = new Map();
    
    try {
      const justifResponse = await window.fetchWithRetry(
        `/api/downtime-justifications/${this.currentDate}`, 
        {}, 
        { maxRetries: 2, timeout: 5000, context: 'LoadProductionData' }
      );
      
      if (justifResponse.ok) {
        const justifResult = await justifResponse.json();
        const justifications = justifResult.justifications || justifResult.data || [];
        
        justifications.forEach(just => {
          const key = `${just.hour}_${just.team_number}`;
          if (!justificationsMap.has(key)) {
            justificationsMap.set(key, []);
          }
          justificationsMap.get(key).push({
            category: just.category,
            reason: just.reason,
            duration: just.duration_minutes || 0,
            priority: just.priority || 'medium',
            created_at: just.created_at
          });
        });
        
        console.log(`✅ [ÉTAPE 1/5] ${justifications.length} justifications chargées`);
      }
    } catch (error) {
      logger.error('❌ Erreur chargement justifications:', error);
      // Continuer avec Map vide
    }
    
    // ═══════════════════════════════════════════════════════════════
    // ÉTAPE 2: FUSIONNER Production + Justifications
    // ═══════════════════════════════════════════════════════════════
    console.log('🔀 [ÉTAPE 2/5] Fusion données...');
    const freshData = mergeData.call(this, productionData, justificationsMap);
    console.log(`✅ [ÉTAPE 2/5] ${freshData.length} lignes fusionnées`);
    
    // ═══════════════════════════════════════════════════════════════
    // ÉTAPE 3: CALCULER Métriques
    // ═══════════════════════════════════════════════════════════════
    console.log('🧮 [ÉTAPE 3/5] Calcul métriques...');
    const currentFilters = {
      date: this.currentDate,
      team: this.currentTeam
    };
    const metrics = calculateAllMetrics.call(this, freshData, currentFilters);
    console.log(`✅ [ÉTAPE 3/5] Métriques calculées - TRS: ${metrics.trs.toFixed(1)}%, TRG: ${metrics.trg.toFixed(1)}%`);
    
    // ═══════════════════════════════════════════════════════════════
    // ÉTAPE 4: AFFICHER dans UI
    // ═══════════════════════════════════════════════════════════════
    console.log('📊 [ÉTAPE 4/5] Affichage UI...');
    
    // Afficher tableau
    this.displayProductionData(productionData);
    
    // Afficher métriques (NE PLUS APPELER updateKPIsFromTableData zombie)
    this.displayGauges(metrics.trs, metrics.trg);
    this.displayDashboardCards({
      totalProduced: metrics.totalProduced,
      totalCompliant: metrics.totalCompliant,
      totalRejected: metrics.totalRejected,
      totalDowntime: metrics.totalDowntime,
      tauxQualite: metrics.tauxQualite
    });
    
    // Graphique (ne recalcule PAS les métriques)
    this.updateChart(productionData);
    
    console.log('✅ [ÉTAPE 4/5] UI affichée');
    
    // ═══════════════════════════════════════════════════════════════
    // ÉTAPE 5: ALERTES avec freshData
    // ═══════════════════════════════════════════════════════════════
    console.log('🚨 [ÉTAPE 5/5] Mise à jour alertes...');
    
    // Réinitialiser mutex et cache alertes pour forcer mise à jour
    this._updateAlertsLock = false;
    this._lastAlertsDataHash = null;
    this._lastAlertsTime = 0;
    
    await this.updatePriorityAlerts(freshData);
    console.log('✅ [ÉTAPE 5/5] Alertes mises à jour');
    
    // ═══════════════════════════════════════════════════════════════
    // FINALISATION
    // ═══════════════════════════════════════════════════════════════
    this.updateHourlyPerformances();
    this.restoreAllAIBrainIcons();
    this.scanAndBlinkDowntimes();
    this.updateTableObjectivesColumn();
    
    console.log('✅ [loadProductionData] TERMINÉ avec succès');
    
    // Marquer fin du chargement initial
    setTimeout(() => {
      if (window.APP_STATE) {
        window.APP_STATE.isInitialDataLoad = false;
      }
    }, 1000);
    
  } catch (error) {
    logger.error('❌ [loadProductionData] Erreur:', error);
    this.showError('Erreur lors du chargement des données de production');
    this.displayProductionData([]);
    
  } finally {
    // 🔓 CRITIQUE: TOUJOURS déverrouiller, même en cas d'erreur
    isGlobalLoading = false;
    console.log('🔓 [MUTEX] loadProductionData DÉVERROUILLÉ');
  }
}

// ============================================================
// ÉTAPE 5: MISE À JOUR updatePriorityAlerts
// ============================================================

/**
 * 🔥 NOUVELLE VERSION updatePriorityAlerts
 * 
 * CHANGEMENTS:
 * - Reçoit freshData en paramètre (au lieu de lire DOM)
 * - Utilise nouveaux noms de champs (quantityProduced, downtime, hasJustification)
 * - Source de vérité unique
 * 
 * @param {Array} freshData - Données fusionnées depuis loadProductionData
 */
async function updatePriorityAlerts(freshData = null) {
  const alertsContainer = document.querySelector('#priorityAlertsContainer');
  if (!alertsContainer) return;
  
  // 🔥 MUTEX - Bloquer si déjà en cours d'exécution
  if (this._updateAlertsLock) {
    console.log('[MUTEX] updatePriorityAlerts déjà en cours, SKIP');
    return;
  }
  this._updateAlertsLock = true;
  
  try {
    console.log(`🚀 [updatePriorityAlerts] DÉMARRAGE avec ${freshData ? 'freshData' : 'lecture DOM'}`);
    
    // ═══════════════════════════════════════════════════════════════
    // VALIDATION: freshData doit être fourni par loadProductionData
    // ═══════════════════════════════════════════════════════════════
    if (!freshData || !Array.isArray(freshData) || freshData.length === 0) {
      console.warn('⚠️ [updatePriorityAlerts] freshData vide ou null, FALLBACK lecture DOM');
      
      // Fallback: lire depuis DOM (à éviter, mais sécurité)
      const activeTableBody = this.getActiveTableBody();
      if (!activeTableBody) {
        console.error('❌ [updatePriorityAlerts] Impossible de lire données');
        return;
      }
      
      freshData = [];
      const rows = activeTableBody.querySelectorAll('tr[data-hour][data-team]');
      rows.forEach(row => {
        const hour = row.dataset.hour;
        const team = parseInt(row.dataset.team);
        const producedInput = row.querySelector('[data-field="quantity_produced"]');
        const compliantInput = row.querySelector('[data-field="quantity_compliant"]');
        
        if (producedInput && compliantInput) {
          freshData.push({
            hour,
            team,
            quantityProduced: parseInt(producedInput.value) || 0,
            quantityCompliant: parseInt(compliantInput.value) || 0,
            downtime: this.calculateDowntime ? this.calculateDowntime(parseInt(producedInput.value) || 0, hour) : 0,
            hasJustification: false // Approximation
          });
        }
      });
    }
    
    // ═══════════════════════════════════════════════════════════════
    // TRAITEMENT DES ALERTES
    // ═══════════════════════════════════════════════════════════════
    const alerts = [];
    let totalDowntime = 0;
    let activeDowntimes = 0;
    let lowPerformance = 0;
    
    freshData.forEach(row => {
      const hour = row.hour;
      const team = row.team;
      
      if (!hour || !team) {
        console.warn('⚠️ [Alerte] Ligne sans hour/team ignorée');
        return;
      }
      
      // Filtre "non saisie": Ignorer lignes vides (qty=0 sans commentaire)
      if (row.quantityProduced === 0 && !row.operatorComment && !row.hasJustification) {
        console.log(`⏭️ [Alerte] SKIP période NON SAISIE: ${hour} Équipe ${team}`);
        return;
      }
      
      const downtime = row.downtime || 0;
      
      // Filtre: Ignorer downtimes < 5 min
      if (downtime < 5) {
        console.log(`⏭️ [Alerte] ${hour} Équipe ${team}: Downtime ${downtime.toFixed(1)}min < 5min, SKIP`);
        return;
      }
      
      totalDowntime += downtime;
      activeDowntimes++;
      
      // Vérifier justification
      const isJustified = row.hasJustification;
      
      if (!isJustified) {
        // 🔴 Arrêt NON justifié
        alerts.push({
          type: 'critical',
          icon: 'fas fa-exclamation-triangle',
          message: `Arrêt non justifié - ${hour} Équipe ${team} (${Math.round(downtime)}min)`,
          needsJustification: true,
          isJustified: false,
          hour: hour,
          team: team,
          downtime: Math.round(downtime),
          justifications: []
        });
        console.log(`🔴 [Alerte NON JUSTIFIÉE] ${hour} Équipe ${team}: ${Math.round(downtime)}min`);
        
      } else {
        // 🟢 Arrêt justifié
        alerts.push({
          type: 'success',
          icon: 'fas fa-check-circle',
          message: `Arrêt justifié - ${hour} Équipe ${team} (${Math.round(downtime)}min)`,
          needsJustification: true,
          isJustified: true,
          hour: hour,
          team: team,
          downtime: Math.round(downtime),
          justifications: row.justifications || []
        });
        console.log(`🟢 [Alerte JUSTIFIÉE] ${hour} Équipe ${team}: ${Math.round(downtime)}min`);
      }
      
      // Performance faible (efficacité < 70%)
      const isPauseHour = (hour === '10h-11h' || hour === '17h-18h');
      const expectedProduction = isPauseHour 
        ? (this.theoreticalRate * 30) 
        : (this.theoreticalRate * 60);
      
      const efficiency = expectedProduction > 0 
        ? (row.quantityProduced / expectedProduction) * 100 
        : 0;
      
      if (efficiency > 0 && efficiency < 70) {
        lowPerformance++;
        console.log(`⚠️ [Alerte] ${hour} Équipe ${team}: Performance faible (${efficiency.toFixed(1)}%)`);
      }
    });
    
    // Alertes globales
    if (activeDowntimes === 0) {
      alerts.push({
        type: 'success',
        icon: 'fas fa-check-circle',
        message: 'Aucune alerte critique'
      });
    }
    
    if (totalDowntime > 60) {
      alerts.push({
        type: 'warning',
        icon: 'fas fa-clock',
        message: `Temps d'arrêt total élevé (${Math.round(totalDowntime)}min)`
      });
    }
    
    if (lowPerformance > 3) {
      alerts.push({
        type: 'warning',
        icon: 'fas fa-chart-line-down',
        message: `${lowPerformance} périodes de faible performance détectées`
      });
    }
    
    // ═══════════════════════════════════════════════════════════════
    // AFFICHAGE HTML
    // ═══════════════════════════════════════════════════════════════
    this.renderAlertsHTML(alertsContainer, alerts);
    
    console.log(`✅ [updatePriorityAlerts] ${alerts.length} alertes générées`);
    
  } finally {
    this._updateAlertsLock = false;
  }
}

// ============================================================
// HELPER: Affichage HTML des alertes
// ============================================================

/**
 * Rendre les alertes dans le DOM
 * @param {HTMLElement} container - Container HTML
 * @param {Array} alerts - Liste des alertes
 */
function renderAlertsHTML(container, alerts) {
  let html = '<div class="space-y-2">';
  
  alerts.forEach(alert => {
    const colorClass = {
      'critical': 'bg-red-500/10 border-red-500 text-red-300',
      'warning': 'bg-yellow-500/10 border-yellow-500 text-yellow-300',
      'success': 'bg-green-500/10 border-green-500 text-green-300'
    }[alert.type] || 'bg-gray-500/10 border-gray-500 text-gray-300';
    
    html += `
      <div class="flex items-start gap-3 p-3 rounded-lg border ${colorClass}">
        <i class="${alert.icon} mt-1"></i>
        <div class="flex-1">
          <p class="text-sm font-medium">${alert.message}</p>
          ${alert.justifications && alert.justifications.length > 0 ? `
            <div class="mt-2 text-xs opacity-80">
              ${alert.justifications.map(j => `• ${j.category}: ${j.reason} (${j.duration}min)`).join('<br>')}
            </div>
          ` : ''}
        </div>
      </div>
    `;
  });
  
  html += '</div>';
  container.innerHTML = html;
}

// ============================================================
// FIX LISTENER save-success (Déconnecter loadProductionData)
// ============================================================

/**
 * 🔥 NOUVELLE VERSION du listener save-success
 * 
 * CHANGEMENT CRITIQUE:
 * - NE PLUS appeler loadProductionData() (cause flip-flop)
 * - Garder SEULEMENT les mises à jour locales
 * 
 * À REMPLACER dans app.js ligne ~15879
 */
window.queueManager.on('save-success', (data) => {
  // Protection chargement initial
  if (window.APP_STATE && window.APP_STATE.isInitialDataLoad === true) {
    console.log(`🔇 [save-success] CHARGEMENT INITIAL - SKIP pour ID=${data.id}`);
    const row = document.querySelector(`tr[data-id="${data.id}"]`);
    if (row) {
      row.classList.remove('sync-pending');
    }
    return;
  }
  
  // Protection AUTO-FIX silencieux
  const isSilent = data.item?.options?.isSilent === true;
  if (isSilent) {
    logger.info(`🔇 [save-success] AUTO-FIX SILENCIEUX pour ID=${data.id} - SKIP recalculs`);
    const row = document.querySelector(`tr[data-id="${data.id}"]`);
    if (row) {
      row.classList.remove('sync-pending');
    }
    return;
  }
  
  // 📢 SAVE NORMAL - Mises à jour locales UNIQUEMENT
  logger.info(`🎯 [save-success] ID=${data.id}, mises à jour locales...`);
  
  // Retirer indicateur sync-pending
  const row = document.querySelector(`tr[data-id="${data.id}"]`);
  if (row) {
    row.classList.remove('sync-pending');
    dashboard.showSaveIndicator(row, 'saved');
  }
  
  // ❌ SUPPRIMÉ: loadProductionData() (causait flip-flop)
  // ❌ SUPPRIMÉ: updatePriorityAlerts() (causait double calcul)
  
  // ✅ GARDER: Mises à jour légères (debounced)
  dashboard.updateKPIsFromTable();
  dashboard.updateAllDashboardToolsDebounced();
  dashboard.scheduleChartUpdate('save_success', 'normal');
  
  logger.debug(`✅ [save-success] Mises à jour locales terminées pour ID=${data.id}`);
});

// ============================================================
// EXPORT POUR INTÉGRATION
// ============================================================

/**
 * Pour intégrer ce code dans app.js:
 * 
 * 1. Copier la variable isGlobalLoading en haut du fichier
 * 2. Remplacer la fonction loadProductionData (ligne ~3265)
 * 3. Ajouter les fonctions mergeData et calculateAllMetrics
 * 4. Remplacer updatePriorityAlerts (ligne ~9463)
 * 5. Modifier le listener save-success (ligne ~15879)
 * 6. Ajouter renderAlertsHTML et displayGauges/displayDashboardCards si manquantes
 */
