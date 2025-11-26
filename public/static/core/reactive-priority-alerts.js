/**
 * 🚨 SYSTÈME D'ALERTES PRIORITAIRES RÉACTIF
 * 
 * Affiche TOUTES les alertes (justifiées + non-justifiées) en TEMPS RÉEL
 * sans besoin de F5, avec mise à jour INSTANTANÉE à chaque modification.
 * 
 * @module ReactivePriorityAlerts
 * @version 2.1.0 (v9.3.62 - DIRTY STATE AWARENESS)
 * @date 2025-11-24
 * 
 * 🎯 PRINCIPE ARCHITECTURAL CRITIQUE:
 * ===================================
 * ⚠️ SOURCE DE VÉRITÉ UNIQUE: AppContext.freshData
 * 
 * Ce système utilise EXCLUSIVEMENT AppContext.freshData comme source de données.
 * AUCUNE lecture DOM directe n'est effectuée pour garantir la cohérence.
 * 
 * POURQUOI ?
 * - AppContext.freshData est synchronisé avec D1 (base de données)
 * - Mis à jour par loadProductionData() après chaque chargement
 * - Mis à jour par production-sync.js après chaque sauvegarde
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
    
    // 3. Écouter les événements save-success
    if (window.queueManager) {
      window.queueManager.on('save-success', () => {
        this.logger.info('💾 [REACTIVE ALERTS] Save success détecté, scheduling update...');
        this.scheduleUpdate();
      });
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
    
    // 4b. Écouter événement custom appcontext-updated
    document.addEventListener('appcontext-updated', () => {
      this.logger.info('📊 [REACTIVE ALERTS] AppContext.freshData mis à jour, scheduling update...');
      this.scheduleUpdate();
    });
    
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
   * 🎯 SINGLE SOURCE OF TRUTH : Collecte les données UNIQUEMENT depuis AppContext.freshData
   * 
   * PRINCIPE ARCHITECTURAL:
   * - AppContext.freshData est la SOURCE DE VÉRITÉ UNIQUE
   * - Alimenté par loadProductionData() qui lit D1
   * - Synchronisé après chaque save/justification
   * - PAS de lecture DOM directe (évite incohérences)
   * 
   * Si AppContext vide : attendre qu'il soit peuplé via MutationObserver/périodique
   */
  collectDataFromAppContext() {
    // 🔍 DIAGNOSTIC: Vérifier AppContext
    this.logger.info('🔍 [REACTIVE ALERTS DIAGNOSTIC] État AppContext:', {
      exists: !!window.AppContext,
      hasFreshData: !!window.AppContext?.freshData,
      isArray: Array.isArray(window.AppContext?.freshData),
      length: window.AppContext?.freshData?.length || 0,
      firstRow: window.AppContext?.freshData?.[0]
    });
    
    // 🎯 SOURCE DE VÉRITÉ UNIQUE: AppContext.freshData
    if (!window.AppContext?.freshData || !Array.isArray(window.AppContext.freshData) || window.AppContext.freshData.length === 0) {
      this.logger.warn('⚠️ [REACTIVE ALERTS] AppContext.freshData vide - En attente de chargement données...');
      this.logger.info('💡 [REACTIVE ALERTS] MutationObserver et vérification périodique vont détecter les données automatiquement');
      return [];
    }
    
    // ✅ Extraire données depuis AppContext.freshData
    this.logger.info(`📊 [REACTIVE ALERTS] SOURCE DE VÉRITÉ: AppContext.freshData (${window.AppContext.freshData.length} lignes)`);
    
    const data = window.AppContext.freshData.map(row => {
      // 🎯 CRITIQUE: Respecter NULL vs 0 (comme dans v9.2.0)
      // - NULL = Opérateur n'a RIEN saisi → IGNORER
      // - 0 = Opérateur a saisi zéro → Considérer comme arrêt
      const qtyProduced = row.quantity_produced ?? row.quantityProduced ?? null;
      const downtimeMins = row.downtime_minutes ?? row.downtime ?? null;
      
      const mapped = {
        hour: row.hour,
        team: row.team || row.team_number,
        quantity_produced: qtyProduced,
        downtime_minutes: downtimeMins,
        isJustified: (row.justifications && Array.isArray(row.justifications) && row.justifications.length > 0) || row.hasJustification || row.downtime_justified === 1,
        justifications: row.justifications || [],
        justificationText: row.justifications?.map(j => `${j.category}: ${j.reason}`).join(', ') || ''
      };
      
      // Log première ligne pour debug
      if (row.hour === window.AppContext.freshData[0].hour) {
        this.logger.info('🔍 [REACTIVE ALERTS] Exemple première ligne mappée:', mapped);
      }
      
      return mapped;
    });
    
    this.logger.info(`✅ [REACTIVE ALERTS] ${data.length} lignes extraites depuis AppContext.freshData`);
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
      
      // 🎯 v9.3.52 - CORRECTION CRITIQUE: Ignorer TOUTES les lignes non saisies
      // RÈGLE: Si quantity_produced ET downtime_minutes sont NULL → PAS DE SAISIE → IGNORER
      // 
      // CAS À IGNORER:
      // - quantity_produced = NULL, downtime_minutes = NULL → Heure non travaillée
      // - quantity_produced = NULL, downtime_minutes = NULL, justificationText = '' → Heure vide
      // 
      // CAS À TRAITER:
      // - quantity_produced = 0, downtime_minutes = NULL → Production saisie à 0
      // - quantity_produced = NULL, downtime_minutes = 10 → Arrêt saisi
      // - quantity_produced = 2000, downtime_minutes = NULL → Production saisie
      if (quantity_produced === null && downtime_minutes === null) {
        // 🚫 LIGNE COMPLÈTEMENT VIDE - PAS DE SAISIE OPÉRATEUR
        return;
      }
      
      // ✅ À partir d'ici, au moins UNE valeur a été saisie par l'opérateur
      
      // Utiliser les valeurs réelles (0 si saisi, null si pas saisi)
      const qtyProd = quantity_produced ?? 0;
      const downtimeMins = downtime_minutes ?? 0;
      
      // Calculer le downtime si l'opérateur a saisi une production mais pas de downtime
      let downtime = downtimeMins;
      
      // Seulement calculer downtime si:
      // - quantity_produced a été SAISI (pas NULL)
      // - downtime_minutes n'a PAS été saisi (NULL ou 0)
      // - Production < 80% de l'objectif
      if (quantity_produced !== null && downtime === 0 && qtyProd < hourlyTarget * 0.8) {
        // Estimer downtime basé sur manque de production
        const missingProduction = hourlyTarget - qtyProd;
        downtime = (missingProduction / hourlyTarget) * 60;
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
        alerts.push({
          type: 'success',
          priority: 2,
          icon: 'fas fa-check-circle',
          message: `Arrêt justifié - ${hour} Équipe ${team} (${Math.round(downtime)}min)`,
          hour,
          team,
          downtime: Math.round(downtime),
          isJustified: true,
          justifications: justifications || []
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
      
      html += `
        <div class="flex items-start gap-3 p-3 rounded-lg border ${colorClass} transition-all hover:scale-[1.01]">
          <i class="${alert.icon} mt-1 text-lg"></i>
          <div class="flex-1">
            <p class="text-sm font-medium">${alert.message}</p>
            ${alert.justifications && alert.justifications.length > 0 ? `
              <div class="mt-2 text-xs opacity-80 space-y-1">
                ${alert.justifications.map(j => `
                  <div class="flex items-center gap-2">
                    <i class="fas fa-arrow-right text-xs"></i>
                    <span>${j.category}: ${j.reason} (${j.duration_minutes || j.duration}min)</span>
                  </div>
                `).join('')}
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
