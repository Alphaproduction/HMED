/**
 * 🚨 SYSTÈME D'ALERTES PRIORITAIRES RÉACTIF
 * 
 * Affiche TOUTES les alertes (justifiées + non-justifiées) en TEMPS RÉEL
 * sans besoin de F5, avec mise à jour INSTANTANÉE à chaque modification.
 * 
 * @module ReactivePriorityAlerts
 * @version 2.8.0 (v9.6.7 - D1 SOURCE OF TRUTH)
 * @date 2025-12-03
 * 
 * v2.7.0 (2025-12-01):
 * - 🔥 FIX CRITIQUE: Récupérer justifications depuis justificationsMap (pas freshData)
 * - ✅ freshData ne contient pas toujours les justifications correctement
 * - ✅ Utiliser AppContext.justificationsMap comme source de vérité pour les détails
 * - ✅ Affichage correct de TOUTES les multi-justifications
 * 
 * v2.6.0 (2025-12-01):
 * - 🔥 FIX: Affichage correct des MULTI-JUSTIFICATIONS pour une même heure
 * - ✅ Badge "X causes" pour heures avec plusieurs justifications
 * - ✅ Liste numérotée de toutes les causes avec durées individuelles
 * - ✅ Total des durées justifiées affiché
 * 
 * v2.5.0 (2025-12-01):
 * - 🔥 FIX: Ignorer heures non travaillées (quantity_produced=NULL ou 0 sans justification)
 * - ✅ Ne plus afficher 60min d'arrêt pour heures non saisies
 * - ✅ Seules les heures avec production OU justification sont affichées
 * 
 * v2.4.0 (2025-12-01):
 * - 🔥 FIX: Downtime recalculé TOUJOURS avec l'objectif actuel (plus depuis DB)
 * - ✅ Utilise ProductionCalc.calculateDowntime() comme source de vérité
 * - ✅ Les alertes s'adaptent quand l'opérateur change l'objectif horaire
 * 
 * 🎯 PRINCIPE ARCHITECTURAL CRITIQUE (v9.6.7):
 * =============================================
 * ⚠️ SOURCE DE VÉRITÉ: AppContext.freshData = Données D1
 * 
 * Ce système utilise AppContext.freshData comme source PRINCIPALE.
 * Cette source reflète EXACTEMENT les données en D1 car:
 * - Mis à jour par loadProductionData() après chaque chargement D1
 * - Mis à jour par ProductionSync.handleBatchSuccess() via verified_data
 * - L'événement 'appcontext-updated' est émis après chaque synchronisation
 * 
 * POURQUOI AppContext.freshData et non le DOM ?
 * - AppContext.freshData est synchronisé avec D1 (base de données) 
 * - Mis à jour PAR LE SERVEUR via verified_data (Trust API mode)
 * - Contient les justifications (contrairement au DOM)
 * - Garantit cohérence entre tableau, graphiques, et alertes
 * 
 * DÉTECTION AUTOMATIQUE:
 * - MutationObserver: Détecte ajout lignes dans tbody
 * - Hook loadProductionData: Déclenche après chargement D1
 * - Vérification périodique: Rattrape événements manqués (5s)
 * 
 * FONCTIONNALITÉS:
 * ===============
 * ✅ Affichage de TOUTES les alertes (pas seulement critiques)
 * ✅ Mise à jour INSTANTANÉE après chaque modification de cellule
 * ✅ Mise à jour après chaque justification ajoutée/supprimée
 * ✅ Pas besoin de F5 ou rechargement de page
 * ✅ Indicateurs visuels clairs (🔴 rouge = non justifié, 🟢 vert = justifié)
 * ✅ Calcul automatique du downtime si non fourni
 * ✅ Tri par criticité (non justifiés en premier)
 * 
 * DÉCLENCHEURS DE MISE À JOUR:
 * ============================
 * 1. Modification de cellule (quantity_produced, downtime_minutes)
 * 2. Ajout de justification
 * 3. Suppression de justification
 * 4. Sauvegarde réussie (save-success event)
 * 5. Chargement de données depuis D1 (loadProductionData)
 * 6. MutationObserver (détection lignes ajoutées)
 * 7. Vérification périodique (toutes les 5 secondes)
 * 
 * PERFORMANCE:
 * ===========
 * - Debouncing 100ms pour éviter spam
 * - Calcul léger (pas de requête réseau)
 * - Mise à jour incrémentale (pas de reconstruction DOM complète)
 * - Source unique = pas de conflits ni incohérences
 */

// 🔥 Logger stub inline qui fonctionne TOUJOURS (ne dépend de RIEN)
const safeLogger = {
  info: (...args) => console.info('[REACTIVE ALERTS]', ...args),
  warn: (...args) => console.warn('[REACTIVE ALERTS]', ...args),
  error: (...args) => console.error('[REACTIVE ALERTS]', ...args),
  debug: (...args) => console.debug('[REACTIVE ALERTS]', ...args)
};

export class ReactivePriorityAlerts {
  constructor() {
    // 🔥 Logger DOIT être initialisé EN PREMIER !
    // Utiliser safeLogger directement au lieu de getLogger()
    this.logger = safeLogger;
    
    this.container = null;
    this.lastUpdateTime = 0;
    this.debounceTimer = null;
    this.debounceMs = 100; // 100ms de debounce
    this.isUpdating = false;
    
    // Stats
    this.stats = {
      updates: 0,
      lastUpdate: null,
      totalAlerts: 0,
      criticalAlerts: 0,
      justifiedAlerts: 0
    };
    
    this.init();
  }
  
  /**
   * Initialise le système
   */
  init() {
    this.logger.info('🚨 [REACTIVE ALERTS] Initialisation...');
    
    // Attendre que le DOM soit prêt
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', () => this.setup());
    } else {
      this.setup();
    }
  }
  
  /**
   * Configuration du système
   */
  setup() {
    // Trouver le conteneur
    this.container = document.querySelector('#priorityAlertsContainer');
    
    if (!this.container) {
      this.logger.error('❌ [REACTIVE ALERTS] Container #priorityAlertsContainer introuvable');
      return;
    }
    
    this.logger.info('✅ [REACTIVE ALERTS] Container trouvé');
    
    // Configurer les event listeners
    this.setupEventListeners();
    
    // Première mise à jour immédiate
    this.scheduleUpdate();
    
    this.logger.info('🚨 [REACTIVE ALERTS] Système activé');
    this.logArchitecture();
  }
  
  /**
   * Affiche l'architecture du système
   */
  logArchitecture() {
    console.log('%c╔═══════════════════════════════════════════════════════════╗', 'color: #E91E63; font-weight: bold');
    console.log('%c║  🚨 SYSTÈME D\'ALERTES PRIORITAIRES RÉACTIF              ║', 'color: #E91E63; font-weight: bold');
    console.log('%c╠═══════════════════════════════════════════════════════════╣', 'color: #E91E63; font-weight: bold');
    console.log('%c║                                                           ║', 'color: #E91E63');
    console.log('%c║  ✅ Affichage TOUTES les alertes (justifiées + non)     ║', 'color: #4CAF50');
    console.log('%c║  ⚡ Mise à jour INSTANTANÉE (100ms debounce)             ║', 'color: #FF9800');
    console.log('%c║  🔄 Déclencheurs multiples:                              ║', 'color: #2196F3');
    console.log('%c║     • Modification de cellule                            ║', 'color: #2196F3');
    console.log('%c║     • Ajout/suppression justification                    ║', 'color: #2196F3');
    console.log('%c║     • Sauvegarde réussie (save-success)                  ║', 'color: #2196F3');
    console.log('%c║     • Chargement D1 (loadProductionData)                 ║', 'color: #2196F3');
    console.log('%c║                                                           ║', 'color: #E91E63');
    console.log('%c║  🔴 Rouge = Arrêt NON justifié (critique)                ║', 'color: #F44336');
    console.log('%c║  🟢 Vert = Arrêt justifié (conforme)                     ║', 'color: #4CAF50');
    console.log('%c║                                                           ║', 'color: #E91E63');
    console.log('%c╚═══════════════════════════════════════════════════════════╝', 'color: #E91E63; font-weight: bold');
  }
  
  /**
   * Configure tous les event listeners
   */
  setupEventListeners() {
    // 1. Écouter les modifications de cellules
    document.addEventListener('input', (e) => {
      const cell = e.target.closest('td');
      if (cell && (
        cell.classList.contains('qty-cell') ||
        cell.classList.contains('downtime-cell')
      )) {
        this.logger.debug('📝 [REACTIVE ALERTS] Cellule modifiée, scheduling update...');
        this.scheduleUpdate();
      }
    });
    
    // 2. Écouter les changements de contenteditable
    document.addEventListener('blur', (e) => {
      if (e.target.hasAttribute('contenteditable')) {
        this.logger.debug('📝 [REACTIVE ALERTS] ContentEditable modifié, scheduling update...');
        this.scheduleUpdate();
      }
    }, true);
    
    // 3. Écouter les événements save-success (legacy queueManager)
    if (window.queueManager) {
      window.queueManager.on('save-success', () => {
        this.logger.info('💾 [REACTIVE ALERTS] Save success détecté, scheduling update...');
        this.scheduleUpdate();
      });
    }
    
    // 3b. 🚀 v9.6.3: Écouter ProductionSync batch-save-success
    if (window.ProductionSync) {
      window.ProductionSync.on('batch-save-success', (data) => {
        this.logger.info(`🚀 [REACTIVE ALERTS v9.6.3] Batch save success (${data.count} lignes), scheduling update...`);
        this.scheduleUpdate();
      });
      this.logger.info('✅ [REACTIVE ALERTS] Listener ProductionSync.batch-save-success configuré');
    } else {
      // Fallback: attendre que ProductionSync soit disponible
      const checkProductionSync = setInterval(() => {
        if (window.ProductionSync) {
          window.ProductionSync.on('batch-save-success', (data) => {
            this.logger.info(`🚀 [REACTIVE ALERTS v9.6.3] Batch save success (${data.count} lignes), scheduling update...`);
            this.scheduleUpdate();
          });
          this.logger.info('✅ [REACTIVE ALERTS] Listener ProductionSync.batch-save-success configuré (delayed)');
          clearInterval(checkProductionSync);
        }
      }, 500);
      // Timeout après 10s
      setTimeout(() => clearInterval(checkProductionSync), 10000);
    }
    
    // 4. Écouter les événements de justification
    document.addEventListener('justification-added', () => {
      this.logger.info('✅ [REACTIVE ALERTS] Justification ajoutée, scheduling update...');
      this.scheduleUpdate();
    });
    
    document.addEventListener('justification-removed', () => {
      this.logger.info('🗑️ [REACTIVE ALERTS] Justification supprimée, scheduling update...');
      this.scheduleUpdate();
    });
    
    // 4b. 🚀 v9.6.7: Écouter événement appcontext-updated (émis par ProductionSync après batch save)
    // CRITIQUE: Cet événement signifie que AppContext.freshData a été synchronisé avec D1
    document.addEventListener('appcontext-updated', (e) => {
      const detail = e.detail || {};
      this.logger.info(`📊 [REACTIVE ALERTS v9.6.7] AppContext.freshData synchronisé avec D1 (source: ${detail.source}, count: ${detail.count})`);
      // Utiliser un délai court pour s'assurer que freshData est complètement mis à jour
      setTimeout(() => this.scheduleUpdate(), 50);
    });
    
    // 4b2. 🚀 v9.6.4: Écouter événement kpi-updated (après batch save)
    document.addEventListener('kpi-updated', (e) => {
      this.logger.info(`🧮 [REACTIVE ALERTS v9.6.4] KPI mis à jour (source: ${e.detail?.source}), scheduling update...`);
      this.scheduleUpdate();
    });
    
    // 4c. 🔥 v9.5.27: Écouter les changements d'objectif horaire
    const hourlyTargetInput = document.querySelector('#hourlyTarget');
    if (hourlyTargetInput) {
      hourlyTargetInput.addEventListener('input', () => {
        this.logger.info('🎯 [REACTIVE ALERTS v9.5.27] Objectif horaire modifié, recalcul alertes...');
        this.scheduleUpdate();
      });
      this.logger.info('✅ [REACTIVE ALERTS] Listener objectif horaire configuré');
    }
    
    // 5. Intercepter loadProductionData (SI dashboard existe déjà)
    this.setupDashboardHook();
    
    // 6. Observer les changements du tableau (MutationObserver)
    this.setupTableObserver();
    
    // 7. Vérifier périodiquement si données disponibles (fallback)
    this.startPeriodicCheck();
    
    this.logger.info('🎧 [REACTIVE ALERTS] Event listeners configurés');
  }
  
  /**
   * Configure le hook sur loadProductionData
   */
  setupDashboardHook() {
    const tryHook = () => {
      if (window.dashboard && typeof window.dashboard.loadProductionData === 'function') {
        const originalLoadProductionData = window.dashboard.loadProductionData.bind(window.dashboard);
        
        window.dashboard.loadProductionData = async function(...args) {
          const result = await originalLoadProductionData(...args);
          safeLogger.info('📊 [REACTIVE ALERTS] loadProductionData terminé, scheduling update...');
          window.reactivePriorityAlerts?.scheduleUpdate();
          return result;
        };
        
        safeLogger.info('✅ [REACTIVE ALERTS] Hook dashboard.loadProductionData installé');
        return true;
      }
      return false;
    };
    
    // Essayer immédiatement
    if (!tryHook()) {
      // Si dashboard pas encore prêt, réessayer après 1s, 3s, 5s
      setTimeout(() => {
        if (!tryHook()) {
          setTimeout(() => tryHook(), 2000);
        }
      }, 1000);
    }
  }
  
  /**
   * Observer les changements du tableau avec MutationObserver
   */
  setupTableObserver() {
    const tbody = document.querySelector('tbody');
    if (!tbody) {
      safeLogger.warn('⚠️ [REACTIVE ALERTS] tbody introuvable, observer non installé');
      return;
    }
    
    // Créer observer pour détecter ajout de lignes
    const observer = new MutationObserver((mutations) => {
      // Vérifier si des lignes avec data-hour ont été ajoutées
      let hasNewRows = false;
      
      mutations.forEach(mutation => {
        mutation.addedNodes.forEach(node => {
          if (node.nodeType === 1 && node.tagName === 'TR' && node.hasAttribute('data-hour')) {
            hasNewRows = true;
          }
        });
      });
      
      if (hasNewRows) {
        safeLogger.info('🔄 [REACTIVE ALERTS] Nouvelles lignes détectées dans tbody, scheduling update...');
        this.scheduleUpdate();
      }
    });
    
    // Observer les modifications du tbody
    observer.observe(tbody, {
      childList: true,
      subtree: true
    });
    
    this.logger.info('👀 [REACTIVE ALERTS] MutationObserver installé sur tbody');
  }
  
  /**
   * Vérification périodique (fallback si événements ratés)
   * 🔥 v9.3.60: POLLING ACTIF D1 - Recharge automatiquement depuis D1 toutes les 3 secondes
   */
  startPeriodicCheck() {
    // 🔥 v9.4.5: Initialiser window._isInputActive
    window._isInputActive = false;
    
    // 🔥 v9.3.73: POLLING 6s - Éviter race condition avec debounce 5s
    // PROBLÈME: Polling 3s déclenche AVANT fin debounce 5s → écrase saisies
    // SOLUTION: Polling 6s > debounce 5s + propagation D1 5s = 10s total protection
    this.periodicCheckInterval = setInterval(async () => {
      try {
        // 🔥 v9.4.5: Skip si un input/textarea a le focus
        const activeElement = document.activeElement;
        const isInputFocused = activeElement && 
          (activeElement.tagName === 'INPUT' || 
           activeElement.tagName === 'TEXTAREA' ||
           activeElement.getAttribute('contenteditable') === 'true');
        
        // Skip si saisie utilisateur active (PAC COUCHE 1)
        if (window._isInputActive || isInputFocused) {
          safeLogger.debug('⏸️ [REACTIVE ALERTS v9.4.5] Polling D1 skipped (saisie active)');
          return;
        }
        
        // Skip si loadProductionData déjà en cours (MUTEX)
        if (window._isLoadProductionDataRunning) {
          safeLogger.debug('⏳ [REACTIVE ALERTS v9.3.73] Polling D1 skipped (load en cours)');
          return;
        }
        
        // 🔥 v9.3.73: BLOQUER polling si DIRTY rows existent
        // CRITIQUE: Ne JAMAIS recharger D1 si saves en attente
        const dirtyRows = window.ProductionSync?.getDirtyRows() || new Set();
        if (dirtyRows.size > 0) {
          safeLogger.warn(`🛡️ [v9.3.73 PROTECTION] ${dirtyRows.size} ligne(s) DIRTY → SKIP polling D1`);
          return; // BLOQUER polling totalement
        }
        
        // 🔥 RECHARGEMENT ACTIF DEPUIS D1 (seulement si AUCUN dirty row)
        safeLogger.info('🔄 [v9.3.73 POLLING] Rechargement automatique D1 → Alertes...');
        
        if (window.dashboard && typeof window.dashboard.loadProductionData === 'function') {
          await window.dashboard.loadProductionData();
          safeLogger.info('✅ [v9.3.73 POLLING] D1 rechargé → Alertes mises à jour');
        } else {
          safeLogger.warn('⚠️ [v9.3.73 POLLING] dashboard.loadProductionData() non disponible');
        }
        
      } catch (error) {
        safeLogger.error('❌ [v9.3.73 POLLING] Erreur rechargement D1:', error);
      }
    }, 6000); // 6s pour éviter race condition avec debounce 5s + D1 propagation 5s
    
    this.logger.info('⏰ [v9.3.73 POLLING] Rechargement D1 automatique activé (6s, BLOQUÉ si DIRTY)');
    this.logger.info('✅ [v9.3.73] Protection ABSOLUE: Polling SKIP si saves en attente');
  }
  
  /**
   * Nettoyer les timers
   */
  destroy() {
    if (this.periodicCheckInterval) {
      clearInterval(this.periodicCheckInterval);
    }
    if (this.debounceTimer) {
      clearTimeout(this.debounceTimer);
    }
  }
  
  /**
   * Schedule une mise à jour avec debouncing
   */
  scheduleUpdate() {
    // Annuler le timer précédent
    if (this.debounceTimer) {
      clearTimeout(this.debounceTimer);
    }
    
    // Nouveau timer
    this.debounceTimer = setTimeout(() => {
      this.updateAlerts();
    }, this.debounceMs);
  }
  
  /**
   * Met à jour les alertes (fonction principale)
   */
  async updateAlerts() {
    if (this.isUpdating) {
      this.logger.debug('⏭️ [REACTIVE ALERTS] Mise à jour déjà en cours, skip');
      return;
    }
    
    this.isUpdating = true;
    const startTime = performance.now();
    
    try {
      this.logger.info('🔄 [REACTIVE ALERTS] Mise à jour des alertes...');
      
      // 🎯 Récupérer les données depuis SOURCE DE VÉRITÉ UNIQUE (AppContext.freshData)
      const data = this.collectDataFromAppContext();
      
      if (!data || data.length === 0) {
        // Diagnostic détaillé
        const tbodyRows = document.querySelectorAll('tbody tr').length;
        const dataHourRows = document.querySelectorAll('tbody tr[data-hour]').length;
        const allTRs = document.querySelectorAll('tr').length;
        
        this.logger.warn('⚠️ [REACTIVE ALERTS] Aucune donnée collectée', {
          totalTRs: allTRs,
          tbodyTRs: tbodyRows,
          dataHourTRs: dataHourRows,
          hasAppContext: !!window.AppContext,
          hasFreshData: !!window.AppContext?.freshData,
          freshDataLength: window.AppContext?.freshData?.length || 0
        });
        
        this.showNoData();
        return;
      }
      
      // Calculer les alertes
      const alerts = this.calculateAlerts(data);
      
      // Afficher les alertes
      this.renderAlerts(alerts);
      
      // Stats
      this.stats.updates++;
      this.stats.lastUpdate = new Date();
      this.stats.totalAlerts = alerts.length;
      this.stats.criticalAlerts = alerts.filter(a => a.type === 'critical').length;
      this.stats.justifiedAlerts = alerts.filter(a => a.type === 'success').length;
      
      const duration = Math.round(performance.now() - startTime);
      
      this.logger.info(
        `✅ [REACTIVE ALERTS] Mise à jour terminée (${duration}ms) - ` +
        `${alerts.length} alertes (🔴 ${this.stats.criticalAlerts} critiques, 🟢 ${this.stats.justifiedAlerts} justifiées)`
      );
      
    } catch (error) {
      this.logger.error('❌ [REACTIVE ALERTS] Erreur:', error);
      this.showError(error.message);
      
    } finally {
      this.isUpdating = false;
    }
  }
  
  /**
   * 🎯 v9.6.7: LECTURE D1 VIA AppContext.freshData (SOURCE DE VÉRITÉ)
   * 
   * PRINCIPE ARCHITECTURAL:
   * - PRIORITÉ 1: AppContext.freshData = données synchronisées avec D1
   * - FALLBACK: dashboard.getTableData() si freshData vide (rare)
   * 
   * POURQUOI AppContext.freshData en priorité ?
   * - freshData est mis à jour après chaque batch save via verified_data
   * - verified_data contient les VRAIES valeurs écrites en D1
   * - L'événement 'appcontext-updated' signale la synchronisation
   * - Garantit que les alertes reflètent EXACTEMENT D1
   * 
   * CHAÎNE DE DONNÉES:
   * 1. Utilisateur modifie → DOM
   * 2. ProductionSync envoie batch → D1
   * 3. D1 retourne verified_data → ProductionSync
   * 4. ProductionSync met à jour AppContext.freshData
   * 5. ProductionSync émet 'appcontext-updated'
   * 6. ReactiveAlerts reçoit l'événement et lit freshData
   * 7. Alertes affichent EXACTEMENT ce qui est en D1
   */
  collectDataFromAppContext() {
    // 🚀 v9.6.7: PRIORITÉ 1 - AppContext.freshData = données D1 synchronisées
    let tableData = [];
    let dataSource = 'none';
    
    // Priorité 1: AppContext.freshData (synchronisé avec D1 via verified_data)
    if (window.AppContext?.freshData?.length > 0) {
      tableData = window.AppContext.freshData;
      dataSource = 'AppContext.freshData (D1 sync)';
      this.logger.info(`📊 [REACTIVE ALERTS v9.6.7] SOURCE: ${dataSource} (${tableData.length} lignes depuis D1)`);
    }
    // Fallback: DOM si freshData vide (cas rare: page vient de charger)
    else if (window.dashboard && typeof window.dashboard.getTableData === 'function') {
      tableData = window.dashboard.getTableData();
      if (tableData && tableData.length > 0) {
        dataSource = 'DOM (fallback)';
        this.logger.warn(`⚠️ [REACTIVE ALERTS v9.6.7] FALLBACK: ${dataSource} (${tableData.length} lignes) - freshData vide`);
      }
    }
    
    // 🔍 DIAGNOSTIC
    this.logger.info('🔍 [REACTIVE ALERTS v9.6.7 DIAGNOSTIC]:', {
      source: dataSource,
      freshDataLength: window.AppContext?.freshData?.length || 0,
      domAvailable: !!(window.dashboard?.getTableData),
      finalLength: tableData.length
    });
    
    if (tableData.length === 0) {
      this.logger.warn('⚠️ [REACTIVE ALERTS] Aucune donnée disponible (freshData et DOM vides)');
      return [];
    }
    
    // ✅ Utiliser les données collectées
    this.logger.info(`📊 [REACTIVE ALERTS] SOURCE DE VÉRITÉ: ${dataSource} (${tableData.length} lignes)`);
    
    // 🔥 v9.5.31: DIAGNOSTIC - Vérifier les sources de justifications disponibles
    const hasJustificationsMap = !!(window.AppContext?.justificationsMap && window.AppContext.justificationsMap.size > 0);
    const hasJustifiedDowntimes = !!(window.dashboard?.justifiedDowntimes && window.dashboard.justifiedDowntimes.size > 0);
    this.logger.info(`🔍 [v9.5.31 DIAGNOSTIC SOURCES]:`);
    this.logger.info(`   - AppContext.justificationsMap: ${hasJustificationsMap ? window.AppContext.justificationsMap.size + ' entrées' : 'NON DISPONIBLE'}`);
    this.logger.info(`   - dashboard.justifiedDowntimes: ${hasJustifiedDowntimes ? window.dashboard.justifiedDowntimes.size + ' entrées' : 'NON DISPONIBLE'}`);
    
    // Lister les clés si disponibles
    if (hasJustificationsMap) {
      this.logger.info(`   - Clés justificationsMap: ${Array.from(window.AppContext.justificationsMap.keys()).join(', ')}`);
    }
    if (hasJustifiedDowntimes) {
      this.logger.info(`   - Clés justifiedDowntimes: ${Array.from(window.dashboard.justifiedDowntimes.keys()).join(', ')}`);
    }
    
    const data = tableData.map(row => {
      // 🎯 CRITIQUE: Respecter NULL vs 0 (comme dans v9.2.0)
      // - NULL = Opérateur n'a RIEN saisi → IGNORER
      // - 0 = Opérateur a saisi zéro → Considérer comme arrêt
      // 🚀 v9.6.7: Supporter les deux formats (DOM = quantityProduced, API = quantity_produced)
      const qtyProduced = row.quantityProduced ?? row.quantity_produced ?? null;
      const downtimeMins = row.downtime ?? row.downtime_minutes ?? null;
      
      // 🔥 v9.5.30 FIX CRITIQUE: Récupérer justifications depuis justificationsMap
      // PROBLÈME: row.justifications est souvent VIDE même si des justifications existent
      // CAUSE: Les justifications sont stockées dans AppContext.justificationsMap, pas dans freshData
      // SOLUTION: Chercher dans justificationsMap avec la clé hour_team
      const team = row.team || row.team_number;
      const justifKey = `${row.hour}_${team}`;
      
      // 1. Essayer depuis row.justifications (si disponible)
      let justifArray = row.justifications || [];
      let justifSource = 'row.justifications';
      
      // 2. Si vide, chercher dans justificationsMap (source de vérité pour les détails)
      if (justifArray.length === 0 && window.AppContext?.justificationsMap) {
        const mapJustifs = window.AppContext.justificationsMap.get(justifKey);
        if (mapJustifs && Array.isArray(mapJustifs) && mapJustifs.length > 0) {
          justifArray = mapJustifs;
          justifSource = 'AppContext.justificationsMap';
        }
      }
      
      // 3. Si toujours vide, chercher dans dashboard.justifiedDowntimes
      if (justifArray.length === 0 && window.dashboard?.justifiedDowntimes) {
        const dashJustifs = window.dashboard.justifiedDowntimes.get(justifKey);
        if (dashJustifs && dashJustifs.justifications && dashJustifs.justifications.length > 0) {
          // 🔥 v9.5.31: Normaliser format (equipment/cause/duration → category/reason/duration_minutes)
          justifArray = dashJustifs.justifications.map(j => ({
            category: j.equipment || j.category || 'N/A',
            reason: j.cause || j.reason || 'N/A',
            duration: j.duration || j.duration_minutes || 0,
            duration_minutes: j.duration || j.duration_minutes || 0
          }));
          justifSource = 'dashboard.justifiedDowntimes';
        }
      }
      
      // 4. 🔥 v9.5.31 FALLBACK: Si toujours vide mais row dit justified, chercher via DOM
      if (justifArray.length === 0 && (row.is_justified === 1 || row.hasJustification)) {
        // Essayer de récupérer depuis le DOM (bouton de justification)
        const tableRow = document.querySelector(`tr[data-hour="${row.hour}"][data-team="${team}"]`);
        if (tableRow) {
          const justifCell = tableRow.querySelector('td:last-child');
          if (justifCell) {
            const badges = justifCell.querySelectorAll('.badge, .justif-badge, [class*="badge"]');
            if (badges.length > 0) {
              badges.forEach(badge => {
                const text = badge.textContent || badge.innerText;
                if (text && text.trim()) {
                  justifArray.push({
                    category: 'Justification',
                    reason: text.trim(),
                    duration: 0,
                    duration_minutes: 0
                  });
                }
              });
              if (justifArray.length > 0) {
                justifSource = 'DOM badges';
              }
            }
          }
        }
      }
      
      // 🔥 v9.5.31: Log détaillé pour chaque ligne avec justifications
      if (justifArray.length > 0) {
        this.logger.info(`✅ [v9.5.31] ${row.hour} T${team}: ${justifArray.length} justification(s) depuis ${justifSource}`);
        justifArray.forEach((j, idx) => {
          this.logger.info(`   ${idx+1}. ${j.category}: ${j.reason} (${j.duration || j.duration_minutes || 0}min)`);
        });
      } else if (row.is_justified === 1 || row.hasJustification) {
        // PROBLÈME: Marqué justifié mais pas de détails!
        this.logger.warn(`⚠️ [v9.5.31] ${row.hour} T${team}: JUSTIFIÉ mais AUCUN DÉTAIL trouvé!`);
        this.logger.warn(`   - row.is_justified=${row.is_justified}, row.hasJustification=${row.hasJustification}`);
        this.logger.warn(`   - Clé recherchée: ${justifKey}`);
      }
      
      const mapped = {
        hour: row.hour,
        team: team,
        quantity_produced: qtyProduced,
        downtime_minutes: downtimeMins,
        // 🔥 v9.5.30 FIX: Déterminer isJustified en incluant justifArray récupéré
        isJustified: justifArray.length > 0 
                     || row.hasJustification 
                     || row.downtime_justified === 1
                     || row.is_justified === 1
                     || row.is_justified === true,
        justifications: justifArray,
        justificationText: justifArray.map(j => `${j.category}: ${j.reason}`).join(', ') || ''
      };
      
      // Log première ligne pour debug
      if (row.hour === tableData[0]?.hour) {
        this.logger.info('🔍 [v9.5.14 REACTIVE ALERTS] Exemple première ligne mappée:', mapped);
        this.logger.info('🔍 [v9.5.14 DEBUG] row.is_justified =', row.is_justified, 'row.justifications =', row.justifications);
        // 🔥 v9.5.14: Afficher les causes d'arrêts si présentes
        if (row.justifications && row.justifications.length > 0) {
          // 🔧 v9.6.7: Supporter duration OU duration_minutes
          this.logger.info('✅ [v9.5.14 CAUSES ARRÊTS]', row.justifications.map(j => `${j.category}: ${j.reason} (${j.duration_minutes ?? j.duration ?? 0}min)`));
        }
      }
      
      return mapped;
    });
    
    this.logger.info(`✅ [REACTIVE ALERTS v9.6.7] ${data.length} lignes extraites depuis ${dataSource}`);
    return data;
  }
  
  /**
   * Calcule les alertes depuis les données
   */
  calculateAlerts(data) {
    const alerts = [];
    const hourlyTarget = this.getHourlyTarget();
    
    data.forEach(row => {
      const { hour, team, quantity_produced, downtime_minutes, isJustified, justifications, justificationText } = row;
      
      // 🎯 v9.5.28 - CORRECTION: Ignorer les heures NON TRAVAILLÉES / NON SAISIES
      // 
      // CAS À IGNORER (heure non travaillée):
      // - quantity_produced = NULL → Opérateur n'a RIEN saisi
      // - quantity_produced = 0 sans justification et sans commentaire → Heure vide
      // 
      // CAS À TRAITER (heure travaillée avec arrêt):
      // - quantity_produced = 0 AVEC justification → Arrêt justifié
      // - quantity_produced > 0 mais < objectif → Arrêt partiel
      // - downtime_minutes saisi manuellement → Arrêt explicite
      
      // 🚫 Si quantity_produced est NULL → IGNORER (pas de saisie opérateur)
      if (quantity_produced === null) {
        this.logger.debug(`⏭️ [v9.5.28] ${hour} T${team}: IGNORÉ - quantity_produced=NULL (non saisi)`);
        return;
      }
      
      // 🚫 Si quantity_produced = 0 SANS justification → IGNORER (heure non travaillée)
      if (quantity_produced === 0 && !isJustified && !justificationText) {
        this.logger.debug(`⏭️ [v9.5.28] ${hour} T${team}: IGNORÉ - qty=0 sans justification (heure non travaillée)`);
        return;
      }
      
      // ✅ À partir d'ici: heure travaillée avec production OU arrêt justifié
      const qtyProd = quantity_produced;
      
      // 🔥 v9.5.27 FIX: TOUJOURS recalculer downtime avec l'objectif ACTUEL
      // PROBLÈME: downtime_minutes en DB utilise l'ancien objectif (2400)
      // SOLUTION: Utiliser ProductionCalc.calculateDowntime() qui lit l'objectif actuel
      let downtime = 0;
      
      // Utiliser ProductionCalc si disponible (source de vérité)
      if (window.ProductionCalc && typeof window.ProductionCalc.calculateDowntime === 'function') {
        // Vérifier si c'est une pause
        const isBreakHour = window.dashboard?.isBreakTime?.(hour) || false;
        downtime = window.ProductionCalc.calculateDowntime(qtyProd, hour, hourlyTarget, isBreakHour, null);
        this.logger.debug(`🎯 [v9.5.27] ${hour} T${team}: downtime=${downtime.toFixed(1)}min (ProductionCalc, objectif=${hourlyTarget})`);
      } else {
        // Fallback: calculer manuellement avec objectif actuel
        if (qtyProd < hourlyTarget) {
          downtime = ((hourlyTarget - qtyProd) / hourlyTarget) * 60;
        }
        this.logger.debug(`🎯 [v9.5.27] ${hour} T${team}: downtime=${downtime.toFixed(1)}min (fallback, objectif=${hourlyTarget})`);
      }
      
      // Ignorer les downtimes < 5 min
      if (downtime < 5) {
        return;
      }
      
      // Créer l'alerte
      if (!isJustified) {
        // 🔴 ARRÊT NON JUSTIFIÉ - CRITIQUE
        alerts.push({
          type: 'critical',
          priority: 1,
          icon: 'fas fa-exclamation-triangle',
          message: `Arrêt non justifié - ${hour} Équipe ${team} (${Math.round(downtime)}min)`,
          hour,
          team,
          downtime: Math.round(downtime),
          isJustified: false,
          justifications: []
        });
        
      } else {
        // 🟢 ARRÊT JUSTIFIÉ - CONFORME
        // 🔥 v9.5.29: MULTI-JUSTIFICATION - Calculer durée totale justifiée
        const totalJustifiedDuration = justifications.reduce((sum, j) => sum + (j.duration || j.duration_minutes || 0), 0);
        const justifCount = justifications.length;
        
        this.logger.debug(`🟢 [v9.5.29] ${hour} T${team}: ${justifCount} justification(s), total=${totalJustifiedDuration}min`);
        
        alerts.push({
          type: 'success',
          priority: 2,
          icon: 'fas fa-check-circle',
          // 🔥 v9.5.29: Afficher le nombre de justifications si > 1
          message: justifCount > 1 
            ? `Arrêt justifié - ${hour} Équipe ${team} (${justifCount} justifications, ${totalJustifiedDuration}min)`
            : `Arrêt justifié - ${hour} Équipe ${team} (${Math.round(downtime)}min)`,
          hour,
          team,
          downtime: Math.round(downtime),
          isJustified: true,
          justifications: justifications || [],
          justificationCount: justifCount,
          totalJustifiedDuration
        });
      }
    });
    
    // Trier par priorité (critiques en premier) puis par downtime décroissant
    alerts.sort((a, b) => {
      if (a.priority !== b.priority) {
        return a.priority - b.priority;
      }
      return b.downtime - a.downtime;
    });
    
    return alerts;
  }
  
  /**
   * Affiche les alertes dans le DOM
   */
  renderAlerts(alerts) {
    if (!this.container) return;
    
    if (alerts.length === 0) {
      this.container.innerHTML = `
        <div class="flex items-center gap-3 p-3 bg-green-500/10 border border-green-500 rounded-lg">
          <i class="fas fa-check-circle text-green-400 text-xl"></i>
          <div class="text-green-300">
            <p class="font-medium">Aucun arrêt significatif détecté</p>
            <p class="text-sm opacity-80">Production conforme aux objectifs</p>
          </div>
        </div>
      `;
      return;
    }
    
    // Calculer totaux
    const totalDowntime = alerts.reduce((sum, a) => sum + a.downtime, 0);
    const criticalCount = alerts.filter(a => a.type === 'critical').length;
    const justifiedCount = alerts.filter(a => a.type === 'success').length;
    
    // Header avec stats
    let html = `
      <div class="mb-3 p-3 bg-gray-700/50 rounded-lg border border-gray-600">
        <div class="flex items-center justify-between">
          <div class="flex items-center gap-4 text-sm">
            <span class="text-gray-300">
              <i class="fas fa-list mr-1"></i>
              <strong>${alerts.length}</strong> alertes
            </span>
            <span class="text-red-300">
              <i class="fas fa-exclamation-triangle mr-1"></i>
              <strong>${criticalCount}</strong> non justifiées
            </span>
            <span class="text-green-300">
              <i class="fas fa-check-circle mr-1"></i>
              <strong>${justifiedCount}</strong> justifiées
            </span>
          </div>
          <div class="text-sm text-yellow-300">
            <i class="fas fa-clock mr-1"></i>
            Total: <strong>${totalDowntime}min</strong>
          </div>
        </div>
      </div>
    `;
    
    // Liste des alertes
    html += '<div class="space-y-2">';
    
    alerts.forEach(alert => {
      const colorClass = {
        'critical': 'bg-red-500/10 border-red-500 text-red-300',
        'success': 'bg-green-500/10 border-green-500 text-green-300'
      }[alert.type] || 'bg-gray-500/10 border-gray-500 text-gray-300';
      
      // 🔥 v9.5.29: Amélioration affichage MULTI-JUSTIFICATION
      const hasMultipleJustifs = alert.justifications && alert.justifications.length > 1;
      const justifBadge = hasMultipleJustifs 
        ? `<span class="ml-2 px-2 py-0.5 bg-green-600/30 text-green-200 text-xs rounded-full">${alert.justifications.length} causes</span>` 
        : '';
      
      html += `
        <div class="flex items-start gap-3 p-3 rounded-lg border ${colorClass} transition-all hover:scale-[1.01]" 
             data-hour="${alert.hour}" data-team="${alert.team}">
          <i class="${alert.icon} mt-1 text-lg"></i>
          <div class="flex-1">
            <p class="text-sm font-medium">${alert.message}${justifBadge}</p>
            ${alert.justifications && alert.justifications.length > 0 ? `
              <div class="mt-2 text-xs opacity-90 space-y-1 ${hasMultipleJustifs ? 'bg-black/20 p-2 rounded' : ''}">
                ${alert.justifications.map((j, idx) => `
                  <div class="flex items-start gap-2 ${hasMultipleJustifs ? 'border-l-2 border-green-400/50 pl-2' : ''}">
                    <span class="text-green-400 font-bold">${hasMultipleJustifs ? (idx + 1) + '.' : '→'}</span>
                    <span class="flex-1">
                      <strong>${j.category || 'N/A'}</strong>: ${j.reason || 'N/A'} 
                      <span class="text-yellow-300/80">(${j.duration_minutes || j.duration || 0}min)</span>
                    </span>
                  </div>
                `).join('')}
                ${hasMultipleJustifs ? `
                  <div class="mt-2 pt-2 border-t border-green-400/30 text-green-200">
                    <strong>Total justifié: ${alert.totalJustifiedDuration || 0}min</strong>
                  </div>
                ` : ''}
              </div>
            ` : ''}
          </div>
          <span class="text-xs opacity-60 whitespace-nowrap">${alert.downtime}min</span>
        </div>
      `;
    });
    
    html += '</div>';
    
    // Mettre à jour le DOM
    this.container.innerHTML = html;
    
    // Supprimer les styles de debug (si présents)
    this.container.style.backgroundColor = '';
    this.container.style.border = '';
    this.container.style.padding = '';
    
    this.logger.debug(`🎨 [REACTIVE ALERTS] ${alerts.length} alertes affichées`);
  }
  
  /**
   * Affiche le message "Aucune donnée"
   */
  showNoData() {
    if (!this.container) return;
    
    this.container.innerHTML = `
      <div class="flex items-center gap-3 p-3 bg-blue-500/10 border border-blue-400 rounded-lg">
        <i class="fas fa-info-circle text-blue-400 text-xl"></i>
        <div class="text-blue-300">
          <p class="font-medium">Aucune donnée disponible</p>
          <p class="text-sm opacity-80">Commencez par saisir les quantités produites</p>
        </div>
      </div>
    `;
  }
  
  /**
   * Affiche un message d'erreur
   */
  showError(message) {
    if (!this.container) return;
    
    this.container.innerHTML = `
      <div class="flex items-center gap-3 p-3 bg-red-500/10 border border-red-500 rounded-lg">
        <i class="fas fa-exclamation-circle text-red-400 text-xl"></i>
        <div class="text-red-300">
          <p class="font-medium">Erreur de chargement</p>
          <p class="text-sm opacity-80">${message}</p>
        </div>
      </div>
    `;
  }
  
  /**
   * Récupère l'objectif horaire
   */
  getHourlyTarget() {
    // Essayer depuis AppContext
    if (window.AppContext?.hourlyTarget) {
      return window.AppContext.hourlyTarget;
    }
    
    // Essayer depuis le DOM
    const targetInput = document.querySelector('#hourlyTarget');
    if (targetInput) {
      return parseInt(targetInput.value) || 2400;
    }
    
    // Valeur par défaut
    return 2400;
  }
  
  /**
   * Affiche les statistiques
   */
  showStats() {
    console.log('%c╔═══════════════════════════════════════════════════╗', 'color: #E91E63; font-weight: bold');
    console.log('%c║  📊 STATISTIQUES ALERTES RÉACTIVES              ║', 'color: #E91E63; font-weight: bold');
    console.log('%c╠═══════════════════════════════════════════════════╣', 'color: #E91E63; font-weight: bold');
    console.log(`%c║  Mises à jour: ${this.stats.updates.toString().padEnd(33)} ║`, 'color: #2196F3');
    console.log(`%c║  Dernière MAJ: ${(this.stats.lastUpdate?.toLocaleTimeString() || 'N/A').padEnd(32)} ║`, 'color: #2196F3');
    console.log(`%c║  Total alertes: ${this.stats.totalAlerts.toString().padEnd(32)} ║`, 'color: #2196F3');
    console.log(`%c║  🔴 Critiques: ${this.stats.criticalAlerts.toString().padEnd(33)} ║`, 'color: #F44336');
    console.log(`%c║  🟢 Justifiées: ${this.stats.justifiedAlerts.toString().padEnd(32)} ║`, 'color: #4CAF50');
    console.log('%c╚═══════════════════════════════════════════════════╝', 'color: #E91E63; font-weight: bold');
  }
  
  /**
   * Force une mise à jour immédiate
   */
  forceUpdate() {
    this.logger.info('🔄 [REACTIVE ALERTS] Mise à jour forcée...');
    if (this.debounceTimer) {
      clearTimeout(this.debounceTimer);
    }
    this.updateAlerts();
  }
}

// Export global
window.ReactivePriorityAlerts = ReactivePriorityAlerts;

// Auto-initialisation
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', () => {
    window.reactivePriorityAlerts = new ReactivePriorityAlerts();
  });
} else {
  window.reactivePriorityAlerts = new ReactivePriorityAlerts();
}

// Commandes console
window.showAlertStats = () => window.reactivePriorityAlerts?.showStats();
window.updateAlertsNow = () => window.reactivePriorityAlerts?.forceUpdate();

// 🔧 v9.3.49: Commande de test pour vérifier événement custom
window.testAlertesEvent = () => {
  console.log('🧪 [TEST] Déclenchement manuel événement appcontext-updated...');
  if (!window.AppContext?.freshData) {
    console.error('❌ [TEST] AppContext.freshData vide ! Sélectionnez une date d\'abord.');
    return;
  }
  document.dispatchEvent(new CustomEvent('appcontext-updated', {
    detail: { freshData: window.AppContext.freshData, count: window.AppContext.freshData.length }
  }));
  console.log(`✅ [TEST] Événement déclenché avec ${window.AppContext.freshData.length} lignes`);
};

safeLogger.info('📦 [REACTIVE ALERTS] Module chargé');
