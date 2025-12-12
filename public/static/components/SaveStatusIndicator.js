/**
 * SaveStatusIndicator - Indicateur visuel de l'état de sauvegarde
 * Affiche l'état global du système de sauvegarde avec diagnostics détaillés
 * 
 * Fonctionnalités:
 * - Indicateur visuel rouge/vert à côté de "En ligne"
 * - Modal de diagnostic cliquable avec analyse précise des erreurs
 * - Intégration avec SaveMonitor pour état temps réel
 * - Alertes critiques automatiques
 * 
 * @version 3.3.13
 */
class SaveStatusIndicator {
  constructor() {
    this.container = null;
    this.indicator = null;
    this.diagnosticModal = null;
    this.saveMonitor = null;
    
    // État de l'interface
    this.isModalOpen = false;
    this.currentHealth = {
      status: 'healthy',
      score: 100,
      pendingCount: 0,
      errorCount: 0
    };
    
    // 🔥 v4.0.11: Tracker l'état de l'indicateur pour éviter re-rendu inutile
    this._lastIndicatorState = null;
    
    // 🔥 v4.0.23: DOUBLE PROTECTION - Throttle côté indicateur aussi
    // Même si SaveMonitor envoie des événements rapides, on limite les re-renders
    this._updateThrottle = {
      timeout: null,
      delay: 200,                    // 200ms minimum entre 2 updates
      lastUpdateTime: 0,
      pendingHealth: null
    };
    
    this.init();
  }
  
  /**
   * Initialise le composant
   */
  init() {
    this.createIndicator();
    this.createDiagnosticModal();
    this.setupEventListeners();
    
    // 🔥 v4.0.49e: Attendre que SaveMonitor soit disponible avec retry robuste
    const attemptConnection = (retries = 0, maxRetries = 10) => {
      if (window.saveMonitor) {
        this.connectToMonitor(window.saveMonitor);
        if (window.CONFIG?.DEBUG) console.log('[SaveStatusIndicator] ✅ Connexion SaveMonitor réussie');
      } else if (retries < maxRetries) {
        setTimeout(() => attemptConnection(retries + 1, maxRetries), 200);
        if (window.CONFIG?.DEBUG) console.log(`[SaveStatusIndicator] ⏳ Attente SaveMonitor... (${retries + 1}/${maxRetries})`);
      } else {
        console.warn('[SaveStatusIndicator] ⚠️ SaveMonitor non disponible après 10 tentatives');
      }
    };
    
    attemptConnection();
    
    // 🔇 v2.9.17: Log désactivé pour console propre
    if (window.CONFIG?.DEBUG) {
      console.log('[SaveStatusIndicator] ✅ Composant initialisé');
    }
  }
  
  /**
   * Crée l'indicateur visuel dans le header
   */
  createIndicator() {
    // 🔥 v4.0.49f: Vérifier si un indicateur existe déjà (éviter duplication)
    const existingIndicator = document.getElementById('save-status-indicator');
    if (existingIndicator) {
      if (window.CONFIG?.DEBUG) console.log('[SaveStatusIndicator] Indicateur existant trouvé, réutilisation');
      this.container = existingIndicator;
      this.indicator = existingIndicator;
      return;
    }
    
    // Trouver le conteneur "En ligne" dans le header
    // On cherche le texte "En ligne" et on remonte au parent div
    const allSpans = Array.from(document.querySelectorAll('span'));
    const onlineSpan = allSpans.find(span => span.textContent.trim() === 'En ligne');
    
    if (!onlineSpan) {
      console.error('[SaveStatusIndicator] Impossible de trouver l\'indicateur "En ligne"');
      return;
    }
    
    // Remonter au div parent qui contient "En ligne"
    const onlineIndicator = onlineSpan.closest('div.rounded-lg');
    if (!onlineIndicator) {
      console.error('[SaveStatusIndicator] Impossible de trouver le conteneur de l\'indicateur "En ligne"');
      return;
    }
    
    // Créer le conteneur de l'indicateur de sauvegarde
    this.container = document.createElement('div');
    this.container.id = 'save-status-indicator';
    this.container.className = 'flex items-center space-x-2 px-3 py-1.5 rounded-lg cursor-pointer transition-all duration-300 bg-green-100 text-green-800 hover:shadow-lg ml-2';
    this.container.title = 'Cliquez pour voir les détails de sauvegarde';
    this.container.innerHTML = `
      <div class="w-2 h-2 rounded-full bg-green-500 animate-pulse"></div>
      <span class="text-xs font-medium">
        <i class="fas fa-save mr-1"></i>
        Sauvegarde OK
      </span>
      <span id="save-pending-count" class="hidden text-xs bg-white px-2 py-0.5 rounded-full">
        0
      </span>
    `;
    
    // Insérer après l'indicateur "En ligne"
    onlineIndicator.parentElement.insertBefore(this.container, onlineIndicator.nextSibling);
    
    this.indicator = this.container;
    console.log('[SaveStatusIndicator] ✅ Nouvel indicateur créé');
  }
  
  /**
   * Crée la modal de diagnostic
   */
  createDiagnosticModal() {
    const modalHTML = `
      <div id="save-diagnostic-modal" 
           class="fixed inset-0 bg-black bg-opacity-50 z-50 hidden flex items-center justify-center p-4"
           style="z-index: 10000;">
        <div class="bg-white rounded-2xl shadow-2xl max-w-6xl w-full max-h-[90vh] overflow-hidden">
          <!-- Header -->
          <div class="bg-gradient-to-r from-indigo-600 to-blue-600 text-white px-6 py-4 flex items-center justify-between">
            <div class="flex items-center space-x-3">
              <i class="fas fa-database text-2xl"></i>
              <div>
                <h2 class="text-xl font-bold">Diagnostic Système - Bases de Données & Sauvegarde</h2>
                <p class="text-sm text-blue-100">Surveillance en temps réel et gestion des pannes</p>
              </div>
            </div>
            <button id="close-diagnostic-modal" 
                    class="text-white hover:bg-white hover:bg-opacity-20 rounded-lg p-2 transition-colors">
              <i class="fas fa-times text-xl"></i>
            </button>
          </div>
          
          <!-- Tabs Navigation -->
          <div class="bg-gray-100 px-6 py-2 flex space-x-2 border-b">
            <button id="tab-databases" class="tab-button active px-4 py-2 rounded-t-lg font-medium transition-colors">
              <i class="fas fa-server mr-2"></i>Bases de Données
            </button>
            <button id="tab-saves" class="tab-button px-4 py-2 rounded-t-lg font-medium transition-colors">
              <i class="fas fa-save mr-2"></i>Sauvegardes
            </button>
            <button id="tab-advanced" class="tab-button px-4 py-2 rounded-t-lg font-medium transition-colors">
              <i class="fas fa-cog mr-2"></i>Avancé
            </button>
          </div>
          
          <!-- Body -->
          <div class="p-6 overflow-y-auto" style="max-height: calc(90vh - 220px);">
            <!-- Tab: Bases de Données -->
            <div id="content-databases" class="tab-content">
              <!-- Gestion des Bases de Données -->
              <div id="databases-management" class="mb-6">
                <!-- Injecté dynamiquement -->
              </div>
              
              <!-- Actions Globales -->
              <div class="flex items-center gap-3 bg-gray-50 p-4 rounded-lg">
                <button id="reactivate-all-databases" 
                        class="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors flex items-center gap-2">
                  <i class="fas fa-sync-alt"></i>
                  Réactiver Toutes les Bases
                </button>
                <button id="clear-local-caches" 
                        class="px-4 py-2 bg-orange-600 text-white rounded-lg hover:bg-orange-700 transition-colors flex items-center gap-2">
                  <i class="fas fa-broom"></i>
                  Nettoyer Caches Locaux
                </button>
              </div>
            </div>
            
            <!-- Tab: Sauvegardes -->
            <div id="content-saves" class="tab-content hidden">
              <!-- Statut Global -->
              <div id="global-health-status" class="mb-6">
                <!-- Injecté dynamiquement -->
              </div>
              
              <!-- Statistiques -->
              <div id="save-statistics" class="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
                <!-- Injecté dynamiquement -->
              </div>
              
              <!-- Circuit Breaker Status -->
              <div id="circuit-breaker-status" class="mb-6">
                <!-- Injecté dynamiquement -->
              </div>
              
              <!-- Erreurs Récentes -->
              <div id="recent-errors" class="mb-6">
                <!-- Injecté dynamiquement -->
              </div>
              
              <!-- États des Sauvegardes par Ligne -->
              <div id="save-states-list">
                <!-- Injecté dynamiquement -->
              </div>
            </div>
            
            <!-- Tab: Avancé -->
            <div id="content-advanced" class="tab-content hidden">
              <div id="advanced-diagnostics">
                <!-- Injecté dynamiquement -->
              </div>
            </div>
          </div>
          
          <!-- Footer -->
          <div class="bg-gray-50 px-6 py-4 flex items-center justify-between border-t">
            <div class="flex items-center gap-3">
              <div class="text-sm text-gray-600">
                <i class="fas fa-info-circle mr-2"></i>
                Mise à jour automatique toutes les 10 secondes
              </div>
              <button id="run-auto-diagnostics" 
                      class="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors text-sm">
                <i class="fas fa-stethoscope mr-2"></i>
                Diagnostic Auto
              </button>
            </div>
            <button id="refresh-diagnostic" 
                    class="px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition-colors">
              <i class="fas fa-sync-alt mr-2"></i>
              Actualiser Maintenant
            </button>
          </div>
        </div>
      </div>
    `;
    
    document.body.insertAdjacentHTML('beforeend', modalHTML);
    this.diagnosticModal = document.getElementById('save-diagnostic-modal');
  }
  
  /**
   * Configure les écouteurs d'événements
   */
  setupEventListeners() {
    // Clic sur l'indicateur pour ouvrir la modal
    if (this.indicator) {
      this.indicator.addEventListener('click', () => {
        this.openDiagnosticModal();
      });
    }
    
    // Fermer la modal
    const closeBtn = document.getElementById('close-diagnostic-modal');
    if (closeBtn) {
      closeBtn.addEventListener('click', () => {
        this.closeDiagnosticModal();
      });
    }
    
    // Clic en dehors de la modal
    if (this.diagnosticModal) {
      this.diagnosticModal.addEventListener('click', (e) => {
        if (e.target === this.diagnosticModal) {
          this.closeDiagnosticModal();
        }
      });
    }
    
    // Bouton actualiser - 🔥 v4.0.25: Rafraîchir l'onglet actif
    const refreshBtn = document.getElementById('refresh-diagnostic');
    console.log('[SaveStatusIndicator] 🔍 Bouton refresh trouvé:', refreshBtn);
    if (refreshBtn) {
      refreshBtn.addEventListener('click', () => {
        console.log('[SaveStatusIndicator] 🖱️ CLIC sur bouton Actualiser Maintenant !');
        // 🔥 v4.0.26: FIX - Utiliser la classe correcte 'active' au lieu de 'bg-indigo-600'
        // Les tabs actifs ont la classe 'active', pas 'bg-indigo-600'
        const activeTab = document.querySelector('.tab-button.active');
        console.log('[SaveStatusIndicator] 🔍 Tab actif:', activeTab, activeTab ? activeTab.id : 'AUCUN');
        if (activeTab) {
          const tabId = activeTab.id.replace('tab-', '');
          console.log('[SaveStatusIndicator] 📂 TabId extrait:', tabId);
          if (tabId === 'databases') {
            console.log('[SaveStatusIndicator] ✅ Rafraîchissement bases de données...');
            this.recheckAllDatabases(); // Rafraîchir bases de données
          } else if (tabId === 'advanced') {
            console.log('[SaveStatusIndicator] ✅ Rafraîchissement avancé...');
            this.updateAdvancedContent(); // Rafraîchir avancé
          } else {
            console.log('[SaveStatusIndicator] ✅ Rafraîchissement diagnostic (default)...');
            this.updateDiagnosticContent(); // Rafraîchir diagnostic (default)
          }
        } else {
          console.log('[SaveStatusIndicator] ⚠️ Aucun tab actif, fallback vers diagnostic');
          this.updateDiagnosticContent(); // Fallback
        }
        
        // 🔧 v4.0.74: Forcer refresh historique après actualisation
        // 🔧 v4.0.75: forceRefresh=true pour bypass hash comparison
        if (window.dateNavigation && typeof window.dateNavigation.loadHistoryDays === 'function') {
          window.dateNavigation.loadHistoryDays(true);
        }
      });
      console.log('[SaveStatusIndicator] ✅ Event listener ajouté au bouton refresh');
    } else {
      console.error('[SaveStatusIndicator] ❌ ERREUR: Bouton refresh-diagnostic non trouvé !');
    }
    
    // 🔧 v4.0.64: Bouton diagnostic automatique
    const autoDiagBtn = document.getElementById('run-auto-diagnostics');
    if (autoDiagBtn) {
      autoDiagBtn.addEventListener('click', async () => {
        console.log('[SaveStatusIndicator] 🩺 Lancement diagnostic automatique...');
        await this.runAutoDiagnostics();
      });
      console.log('[SaveStatusIndicator] ✅ Event listener ajouté au bouton diagnostic auto');
    }
    
    // Tabs navigation
    document.querySelectorAll('.tab-button').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const tabId = e.currentTarget.id.replace('tab-', '');
        this.switchTab(tabId);
      });
    });
    
    // Bouton réactiver toutes les bases
    const reactivateAllBtn = document.getElementById('reactivate-all-databases');
    if (reactivateAllBtn) {
      reactivateAllBtn.addEventListener('click', () => {
        this.reactivateAllDatabases();
      });
    }
    
    // Bouton nettoyer caches
    const clearCachesBtn = document.getElementById('clear-local-caches');
    if (clearCachesBtn) {
      clearCachesBtn.addEventListener('click', () => {
        this.clearLocalCaches();
      });
    }
  }
  
  /**
   * Connecte le composant au SaveMonitor
   */
  connectToMonitor(monitor) {
    this.saveMonitor = monitor;
    
    // S'abonner aux événements du monitor
    monitor.on('health-changed', (data) => {
      this.onHealthChanged(data);
    });
    
    monitor.on('critical-alert', (data) => {
      this.onCriticalAlert(data);
    });
    
    monitor.on('save-state-changed', (data) => {
      this.onSaveStateChanged(data);
    });
    
    // Mise à jour initiale
    this.updateIndicator(monitor.getGlobalHealth());
    
    console.log('[SaveStatusIndicator] ✅ Connecté au SaveMonitor');
  }
  
  /**
   * 🔥 v4.0.23: Gère les changements d'état de santé global avec THROTTLE
   * Double protection: SaveMonitor debounce + SaveStatusIndicator throttle
   */
  onHealthChanged(data) {
    this.currentHealth = data;
    
    // 🔥 v4.0.23: THROTTLE - Limiter fréquence des updates
    const now = Date.now();
    const timeSinceLastUpdate = now - this._updateThrottle.lastUpdateTime;
    
    // Si dernier update < 200ms, programmer update différé
    if (timeSinceLastUpdate < this._updateThrottle.delay) {
      // Stocker le dernier health reçu
      this._updateThrottle.pendingHealth = data;
      
      // Programmer update différé si pas déjà programmé
      if (!this._updateThrottle.timeout) {
        const remainingDelay = this._updateThrottle.delay - timeSinceLastUpdate;
        this._updateThrottle.timeout = setTimeout(() => {
          if (this._updateThrottle.pendingHealth) {
            this.updateIndicator(this._updateThrottle.pendingHealth);
            this._updateThrottle.lastUpdateTime = Date.now();
            this._updateThrottle.pendingHealth = null;
            
            // Si modal ouverte, mettre à jour aussi
            if (this.isModalOpen) {
              this.updateDiagnosticContent();
            }
          }
          this._updateThrottle.timeout = null;
        }, remainingDelay);
      }
      return; // Skip immediate update
    }
    
    // Update immédiat si délai respecté
    this._updateThrottle.lastUpdateTime = now;
    this.updateIndicator(data);
    
    // Si la modal est ouverte, mettre à jour le contenu
    if (this.isModalOpen) {
      this.updateDiagnosticContent();
    }
  }
  
  /**
   * Gère les alertes critiques
   */
  onCriticalAlert(data) {
    console.error('[SaveStatusIndicator] 🚨 ALERTE CRITIQUE:', data);
    
    // Faire clignoter l'indicateur
    this.blinkIndicator();
    
    // Optionnel: afficher une notification toast
    this.showCriticalToast(data);
  }
  
  /**
   * Gère les changements d'état de sauvegarde individuelle
   */
  onSaveStateChanged(data) {
    // Si la modal est ouverte, mettre à jour uniquement la ligne concernée
    if (this.isModalOpen) {
      this.updateSaveStateRow(data.id, data.state);
    }
  }
  
  /**
   * Met à jour l'indicateur visuel
   */
  updateIndicator(health) {
    if (!this.indicator) return;
    
    const { status, score, pendingCount, errorCount } = health;
    
    // 🔥 v4.0.23: CHANGE DETECTION AMÉLIORÉ - Inclut TOUS les champs visuels
    // Anciennement v4.0.11: Oubliait le 'score' → détectait des changements sur pendingCount même si visuel identique
    // Maintenant: Inclut status + pendingCount + errorCount pour détecter les vrais changements visuels
    const currentState = JSON.stringify({ 
      status,           // Détermine la couleur (green/yellow/red)
      pendingCount,     // Affiché dans le badge si > 0
      errorCount        // Affiché dans le badge si > 0
      // NOTE: 'score' intentionnellement EXCLU car non affiché visuellement (seulement dans tooltip)
      // Le tooltip est mis à jour silencieusement même si on skip le re-render
    });
    
    if (this._lastIndicatorState === currentState) {
      // Mise à jour silencieuse du tooltip uniquement (contient le score)
      this.indicator.title = `Score: ${score}/100 | En attente: ${pendingCount} | Erreurs: ${errorCount}`;
      return; // Skip re-render si aucun changement visuel réel
    }
    this._lastIndicatorState = currentState;
    
    // Couleurs selon le statut
    let bgColor, textColor, dotColor, icon, text;
    
    if (status === 'healthy') {
      bgColor = 'bg-green-100';
      textColor = 'text-green-800';
      dotColor = 'bg-green-500';
      icon = 'fa-check-circle';
      text = 'Sauvegarde OK';
    } else if (status === 'degraded') {
      bgColor = 'bg-yellow-100';
      textColor = 'text-yellow-800';
      dotColor = 'bg-yellow-500';
      icon = 'fa-exclamation-triangle';
      text = 'Dégradé';
    } else {
      bgColor = 'bg-red-100';
      textColor = 'text-red-800';
      dotColor = 'bg-red-500';
      icon = 'fa-exclamation-circle';
      text = 'Erreur Critique';
    }
    
    this.indicator.className = `flex items-center space-x-2 px-3 py-1.5 rounded-lg cursor-pointer transition-all duration-300 ${bgColor} ${textColor} hover:shadow-lg`;
    
    this.indicator.innerHTML = `
      <div class="w-2 h-2 rounded-full ${dotColor} animate-pulse"></div>
      <span class="text-xs font-medium">
        <i class="fas ${icon} mr-1"></i>
        ${text}
      </span>
      ${pendingCount > 0 ? `
        <span class="text-xs bg-white px-2 py-0.5 rounded-full font-bold">
          ${pendingCount}
        </span>
      ` : ''}
    `;
    
    // Tooltip avec score
    this.indicator.title = `Score: ${score}/100 | En attente: ${pendingCount} | Erreurs: ${errorCount}`;
  }
  
  /**
   * Fait clignoter l'indicateur pour attirer l'attention
   */
  blinkIndicator() {
    if (!this.indicator) return;
    
    let count = 0;
    const interval = setInterval(() => {
      this.indicator.style.opacity = this.indicator.style.opacity === '0.3' ? '1' : '0.3';
      count++;
      
      if (count >= 6) {
        clearInterval(interval);
        this.indicator.style.opacity = '1';
      }
    }, 300);
  }
  
  /**
   * Affiche une notification toast pour les alertes critiques
   */
  showCriticalToast(data) {
    const toast = document.createElement('div');
    toast.className = 'fixed top-4 right-4 bg-red-600 text-white px-6 py-4 rounded-lg shadow-2xl z-[10001] animate-bounce';
    toast.innerHTML = `
      <div class="flex items-center space-x-3">
        <i class="fas fa-exclamation-circle text-2xl"></i>
        <div>
          <div class="font-bold">Erreur de Sauvegarde Critique</div>
          <div class="text-sm">${data.message || 'Plusieurs sauvegardes ont échoué'}</div>
        </div>
        <button class="ml-4 hover:bg-red-700 rounded p-1" onclick="this.parentElement.parentElement.remove()">
          <i class="fas fa-times"></i>
        </button>
      </div>
    `;
    
    document.body.appendChild(toast);
    
    // Auto-suppression après 10 secondes
    setTimeout(() => {
      if (toast.parentElement) {
        toast.remove();
      }
    }, 10000);
  }
  
  /**
   * Ouvre la modal de diagnostic
   */
  openDiagnosticModal() {
    if (!this.diagnosticModal) return;
    
    this.isModalOpen = true;
    this.diagnosticModal.classList.remove('hidden');
    this.diagnosticModal.classList.add('flex');
    
    // 🆕 v4.0.0: Activer l'onglet Databases par défaut
    this.switchTab('databases');
    
    // Mettre à jour le contenu
    this.updateDiagnosticContent();
    
    console.log('[SaveStatusIndicator] Modal de diagnostic ouverte');
  }
  
  /**
   * Ferme la modal de diagnostic
   */
  closeDiagnosticModal() {
    if (!this.diagnosticModal) return;
    
    this.isModalOpen = false;
    this.diagnosticModal.classList.add('hidden');
    this.diagnosticModal.classList.remove('flex');
    
    console.log('[SaveStatusIndicator] Modal de diagnostic fermée');
  }
  
  /**
   * Met à jour le contenu de la modal de diagnostic
   */
  updateDiagnosticContent() {
    // 🔥 v4.0.49e: Tentative de connexion si pas encore connecté
    if (!this.saveMonitor && window.saveMonitor) {
      this.connectToMonitor(window.saveMonitor);
    }
    
    if (!this.saveMonitor) {
      console.warn('[SaveStatusIndicator] SaveMonitor non disponible pour mise à jour diagnostic');
      return;
    }
    
    // 🔥 v4.0.49e: Vérifier que les méthodes existent avant de les appeler
    if (typeof this.saveMonitor.getGlobalHealth !== 'function' ||
        typeof this.saveMonitor.getCircuitBreakerState !== 'function' ||
        typeof this.saveMonitor.getAnomalies !== 'function') {
      console.error('[SaveStatusIndicator] SaveMonitor incomplet, méthodes manquantes');
      return;
    }
    
    const health = this.saveMonitor.getGlobalHealth();
    const circuitBreaker = this.saveMonitor.getCircuitBreakerState(); // 🔥 v4.0.9: Utiliser getter
    const anomalies = this.saveMonitor.getAnomalies(); // 🔥 v4.0.9: Utiliser getter
    const saveStates = this.saveMonitor.saveStates; // Accès Map
    
    // Statut global
    this.updateGlobalHealthSection(health);
    
    // Statistiques
    this.updateStatisticsSection(health);
    
    // Circuit breaker
    this.updateCircuitBreakerSection(circuitBreaker);
    
    // Erreurs récentes
    this.updateRecentErrorsSection(anomalies.recentErrors);
    
    // États des sauvegardes
    this.updateSaveStatesSection(saveStates);
  }
  
  /**
   * Met à jour la section statut global
   */
  updateGlobalHealthSection(health) {
    const container = document.getElementById('global-health-status');
    if (!container) return;
    
    // v4.0.267: Protection contre undefined (SaveMonitor supprimé)
    if (!health) {
      health = { status: 'healthy', score: 100, successRate: 100 };
    }
    
    const { status = 'healthy', score = 100, successRate = 100 } = health;
    
    let statusColor, statusIcon, statusText;
    if (status === 'healthy') {
      statusColor = 'green';
      statusIcon = 'fa-check-circle';
      statusText = 'Système Opérationnel';
    } else if (status === 'degraded') {
      statusColor = 'yellow';
      statusIcon = 'fa-exclamation-triangle';
      statusText = 'Performance Dégradée';
    } else {
      statusColor = 'red';
      statusIcon = 'fa-exclamation-circle';
      statusText = 'Défaillance Critique';
    }
    
    container.innerHTML = `
      <div class="bg-${statusColor}-50 border-2 border-${statusColor}-200 rounded-xl p-6">
        <div class="flex items-center justify-between">
          <div class="flex items-center space-x-4">
            <div class="bg-${statusColor}-100 text-${statusColor}-600 rounded-full p-4">
              <i class="fas ${statusIcon} text-3xl"></i>
            </div>
            <div>
              <h3 class="text-xl font-bold text-${statusColor}-800">${statusText}</h3>
              <p class="text-${statusColor}-600">Score de santé: ${score}/100</p>
            </div>
          </div>
          <div class="text-right">
            <div class="text-3xl font-bold text-${statusColor}-700">${successRate.toFixed(1)}%</div>
            <div class="text-sm text-${statusColor}-600">Taux de succès</div>
          </div>
        </div>
        
        <!-- Barre de progression -->
        <div class="mt-4">
          <div class="flex justify-between text-sm text-${statusColor}-700 mb-1">
            <span>Score de santé</span>
            <span>${score}/100</span>
          </div>
          <div class="w-full bg-${statusColor}-200 rounded-full h-4">
            <div class="bg-${statusColor}-500 h-4 rounded-full transition-all duration-500" 
                 style="width: ${score}%"></div>
          </div>
        </div>
      </div>
    `;
  }
  
  /**
   * Met à jour la section statistiques
   */
  updateStatisticsSection(health) {
    const container = document.getElementById('save-statistics');
    if (!container) return;
    
    container.innerHTML = `
      <div class="bg-blue-50 border border-blue-200 rounded-lg p-4">
        <div class="flex items-center justify-between mb-2">
          <i class="fas fa-clock text-blue-600 text-xl"></i>
          <span class="text-2xl font-bold text-blue-800">${health.pendingCount}</span>
        </div>
        <div class="text-sm text-blue-700">En attente</div>
      </div>
      
      <div class="bg-red-50 border border-red-200 rounded-lg p-4">
        <div class="flex items-center justify-between mb-2">
          <i class="fas fa-exclamation-triangle text-red-600 text-xl"></i>
          <span class="text-2xl font-bold text-red-800">${health.errorCount}</span>
        </div>
        <div class="text-sm text-red-700">Erreurs</div>
      </div>
      
      <div class="bg-purple-50 border border-purple-200 rounded-lg p-4">
        <div class="flex items-center justify-between mb-2">
          <i class="fas fa-shield-alt text-purple-600 text-xl"></i>
          <span class="text-sm font-bold text-purple-800">${health.circuitBreakerState}</span>
        </div>
        <div class="text-sm text-purple-700">Circuit Breaker</div>
      </div>
    `;
  }
  
  /**
   * Met à jour la section circuit breaker
   */
  updateCircuitBreakerSection(circuitBreaker) {
    const container = document.getElementById('circuit-breaker-status');
    if (!container) return;
    
    const { state, failures, threshold, resetTimeout } = circuitBreaker;
    
    let stateColor, stateIcon, stateText;
    if (state === 'closed') {
      stateColor = 'green';
      stateIcon = 'fa-lock';
      stateText = 'Fermé (Normal)';
    } else if (state === 'half-open') {
      stateColor = 'yellow';
      stateIcon = 'fa-lock-open';
      stateText = 'Semi-ouvert (Test)';
    } else {
      stateColor = 'red';
      stateIcon = 'fa-unlock';
      stateText = 'Ouvert (Bloqué)';
    }
    
    container.innerHTML = `
      <div class="bg-gray-50 border border-gray-200 rounded-lg p-4">
        <h3 class="font-bold text-gray-800 mb-3 flex items-center">
          <i class="fas fa-shield-alt mr-2"></i>
          Protection Circuit Breaker
        </h3>
        <div class="flex items-center justify-between">
          <div class="flex items-center space-x-3">
            <div class="bg-${stateColor}-100 text-${stateColor}-600 rounded-full p-3">
              <i class="fas ${stateIcon} text-xl"></i>
            </div>
            <div>
              <div class="font-bold text-${stateColor}-800">${stateText}</div>
              <div class="text-sm text-gray-600">
                ${failures}/${threshold} échecs consécutifs
              </div>
            </div>
          </div>
          ${state === 'open' ? `
            <div class="text-right">
              <div class="text-sm text-gray-600">Réinitialisation dans</div>
              <div class="font-bold text-${stateColor}-700">${Math.ceil(resetTimeout / 1000)}s</div>
            </div>
          ` : ''}
        </div>
        
        <!-- Barre de progression des échecs -->
        <div class="mt-3">
          <div class="w-full bg-gray-200 rounded-full h-2">
            <div class="bg-${stateColor}-500 h-2 rounded-full transition-all duration-500" 
                 style="width: ${(failures / threshold) * 100}%"></div>
          </div>
        </div>
      </div>
    `;
  }
  
  /**
   * Met à jour la section erreurs récentes
   */
  updateRecentErrorsSection(errors) {
    const container = document.getElementById('recent-errors');
    if (!container) return;
    
    if (errors.length === 0) {
      container.innerHTML = `
        <div class="bg-green-50 border border-green-200 rounded-lg p-4 text-center">
          <i class="fas fa-check-circle text-green-600 text-2xl mb-2"></i>
          <p class="text-green-800 font-medium">Aucune erreur récente</p>
          <p class="text-green-600 text-sm">Le système fonctionne normalement</p>
        </div>
      `;
      return;
    }
    
    const errorsHTML = errors
      .filter(analysis => analysis && analysis.severity) // 🔧 v4.0.72: Filtrer erreurs invalides
      .map(analysis => {
      // Les erreurs dans lastErrors sont déjà des objets analysés avec severity, message, etc.
      const timeAgo = this.getTimeAgo(analysis.timestamp);
      
      let severityColor;
      if (analysis.severity === 'critical') severityColor = 'red';
      else if (analysis.severity === 'high') severityColor = 'orange';
      else severityColor = 'yellow';
      
      return `
        <div class="bg-${severityColor}-50 border border-${severityColor}-200 rounded-lg p-4 mb-3">
          <div class="flex items-start justify-between mb-2">
            <div class="flex items-center space-x-2">
              <i class="fas fa-exclamation-circle text-${severityColor}-600"></i>
              <span class="font-bold text-${severityColor}-800">${analysis.category}</span>
              <span class="px-2 py-0.5 bg-${severityColor}-200 text-${severityColor}-800 text-xs rounded-full">
                ${analysis.severity}
              </span>
            </div>
            <span class="text-xs text-${severityColor}-600">${timeAgo}</span>
          </div>
          
          <p class="text-sm text-${severityColor}-700 mb-2">${analysis.message}</p>
          
          <div class="bg-white border border-${severityColor}-200 rounded p-3 mb-2">
            <div class="text-xs font-bold text-gray-700 mb-1">💡 Solution Recommandée:</div>
            <div class="text-xs text-gray-600">${analysis.solution}</div>
          </div>
          
          ${Object.keys(analysis.technicalDetails || {}).length > 0 ? `
            <details class="text-xs text-${severityColor}-600">
              <summary class="cursor-pointer hover:text-${severityColor}-800">Détails techniques</summary>
              <pre class="mt-2 bg-white p-2 rounded overflow-x-auto">${JSON.stringify(analysis.technicalDetails, null, 2)}</pre>
            </details>
          ` : ''}
        </div>
      `;
    }).join('');
    
    container.innerHTML = `
      <div>
        <h3 class="font-bold text-gray-800 mb-3 flex items-center">
          <i class="fas fa-exclamation-triangle mr-2 text-red-600"></i>
          Erreurs Récentes (${errors.length})
        </h3>
        ${errorsHTML}
      </div>
    `;
  }
  
  /**
   * Met à jour la section états des sauvegardes
   */
  updateSaveStatesSection(saveStates) {
    const container = document.getElementById('save-states-list');
    if (!container) return;
    
    // 📅 v9.8.2: Obtenir les stats journalières
    const dailyStats = this.saveMonitor?.getDailyStats?.() || { successfulSaves: 0, failedSaves: 0, lastSaveTime: null };
    const lastSaveFormatted = dailyStats.lastSaveTime 
      ? new Date(dailyStats.lastSaveTime).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit', second: '2-digit' })
      : '--:--:--';
    
    if (saveStates.size === 0) {
      // 📅 v9.8.2: Afficher le compteur journalier même si aucune sauvegarde en cours
      const hasActivity = dailyStats.successfulSaves > 0 || dailyStats.failedSaves > 0;
      
      if (hasActivity) {
        container.innerHTML = `
          <div class="bg-green-50 border border-green-200 rounded-lg p-4">
            <div class="flex items-center justify-between mb-3">
              <div class="flex items-center">
                <i class="fas fa-calendar-check text-green-600 text-xl mr-2"></i>
                <span class="text-green-800 font-medium">Statistiques du jour</span>
              </div>
              <span class="text-xs text-green-600 bg-green-100 px-2 py-1 rounded-full">
                <i class="fas fa-clock mr-1"></i>${lastSaveFormatted}
              </span>
            </div>
            <div class="grid grid-cols-2 gap-3">
              <div class="bg-white rounded-lg p-3 text-center border border-green-100">
                <div class="text-2xl font-bold text-green-600">${dailyStats.successfulSaves}</div>
                <div class="text-xs text-gray-600">Sauvegardes réussies</div>
              </div>
              <div class="bg-white rounded-lg p-3 text-center border border-${dailyStats.failedSaves > 0 ? 'red' : 'gray'}-100">
                <div class="text-2xl font-bold text-${dailyStats.failedSaves > 0 ? 'red' : 'gray'}-600">${dailyStats.failedSaves}</div>
                <div class="text-xs text-gray-600">Échecs</div>
              </div>
            </div>
            <p class="text-green-600 text-xs mt-3 text-center">
              <i class="fas fa-check-circle mr-1"></i>
              Aucune sauvegarde en attente
            </p>
          </div>
        `;
      } else {
        container.innerHTML = `
          <div class="bg-blue-50 border border-blue-200 rounded-lg p-4 text-center">
            <i class="fas fa-info-circle text-blue-600 text-2xl mb-2"></i>
            <p class="text-blue-800 font-medium">Aucune sauvegarde aujourd'hui</p>
            <p class="text-blue-600 text-sm">Les données seront sauvegardées automatiquement lors de vos saisies</p>
          </div>
        `;
      }
      return;
    }
    
    const statesHTML = Array.from(saveStates.entries()).map(([id, state]) => {
      const { status, timestamp, attempts, error } = state;
      const timeAgo = this.getTimeAgo(timestamp);
      
      let statusColor, statusIcon, statusText;
      if (status === 'success') {
        statusColor = 'green';
        statusIcon = 'fa-check-circle';
        statusText = 'Sauvegardé';
      } else if (status === 'pending') {
        statusColor = 'blue';
        statusIcon = 'fa-spinner fa-spin';
        statusText = 'En cours';
      } else {
        statusColor = 'red';
        statusIcon = 'fa-exclamation-circle';
        statusText = 'Échec';
      }
      
      return `
        <div class="bg-white border border-gray-200 rounded-lg p-3 mb-2 hover:shadow-md transition-shadow">
          <div class="flex items-center justify-between">
            <div class="flex items-center space-x-3">
              <i class="fas ${statusIcon} text-${statusColor}-600"></i>
              <div>
                <div class="font-medium text-gray-800">Ligne #${id}</div>
                <div class="text-xs text-gray-500">${timeAgo} • ${attempts} tentative(s)</div>
              </div>
            </div>
            <span class="px-3 py-1 bg-${statusColor}-100 text-${statusColor}-800 text-xs font-medium rounded-full">
              ${statusText}
            </span>
          </div>
          
          ${status === 'error' && error ? `
            <div class="mt-2 pt-2 border-t border-gray-200">
              <div class="text-xs text-red-600 font-medium">Erreur:</div>
              <div class="text-xs text-gray-600 mt-1">${error.message || 'Erreur inconnue'}</div>
            </div>
          ` : ''}
        </div>
      `;
    }).join('');
    
    container.innerHTML = `
      <div>
        <h3 class="font-bold text-gray-800 mb-3 flex items-center">
          <i class="fas fa-list mr-2"></i>
          États des Sauvegardes (${saveStates.size})
        </h3>
        <div class="max-h-96 overflow-y-auto">
          ${statesHTML}
        </div>
      </div>
    `;
  }
  
  /**
   * Met à jour une ligne d'état de sauvegarde spécifique
   */
  updateSaveStateRow(id, state) {
    // Cette méthode serait appelée pour des mises à jour incrémentales
    // Pour simplifier, on va juste recharger toute la section
    if (this.saveMonitor) {
      const saveStates = this.saveMonitor.saveStates; // Accès Map
      this.updateSaveStatesSection(saveStates);
    }
  }
  
  /**
   * Calcule le temps écoulé depuis un timestamp
   */
  getTimeAgo(timestamp) {
    const seconds = Math.floor((Date.now() - timestamp) / 1000);
    
    if (seconds < 60) return `Il y a ${seconds}s`;
    if (seconds < 3600) return `Il y a ${Math.floor(seconds / 60)}min`;
    if (seconds < 86400) return `Il y a ${Math.floor(seconds / 3600)}h`;
    return `Il y a ${Math.floor(seconds / 86400)}j`;
  }
  
  /**
   * 🆕 Change l'onglet actif
   */
  switchTab(tabId) {
    // Retirer active de tous les boutons
    document.querySelectorAll('.tab-button').forEach(btn => {
      btn.classList.remove('active', 'bg-white', 'text-indigo-600');
      btn.classList.add('text-gray-600', 'hover:bg-gray-200');
    });
    
    // Cacher tous les contenus
    document.querySelectorAll('.tab-content').forEach(content => {
      content.classList.add('hidden');
    });
    
    // Activer le bouton cliqué
    const activeBtn = document.getElementById(`tab-${tabId}`);
    if (activeBtn) {
      activeBtn.classList.add('active', 'bg-white', 'text-indigo-600');
      activeBtn.classList.remove('text-gray-600', 'hover:bg-gray-200');
    }
    
    // Afficher le contenu correspondant
    const activeContent = document.getElementById(`content-${tabId}`);
    if (activeContent) {
      activeContent.classList.remove('hidden');
    }
    
    // Rafraîchir le contenu selon l'onglet
    if (tabId === 'databases') {
      this.updateDatabasesContent();
    } else if (tabId === 'advanced') {
      this.updateAdvancedContent();
    }
  }
  
  /**
   * 🆕 Met à jour le contenu de l'onglet Bases de Données
   */
  async updateDatabasesContent() {
    const container = document.getElementById('databases-management');
    if (!container) return;
    
    // Vérifier que DatabaseManager est disponible
    if (!window.databaseManager) {
      container.innerHTML = `
        <div class="bg-red-50 border border-red-200 rounded-lg p-6 text-center">
          <i class="fas fa-exclamation-circle text-red-600 text-3xl mb-3"></i>
          <h3 class="font-bold text-red-800 mb-2">DatabaseManager non disponible</h3>
          <p class="text-red-600 text-sm">Le gestionnaire de bases de données n'a pas été initialisé</p>
        </div>
      `;
      return;
    }
    
    // Afficher un loader pendant le check
    container.innerHTML = `
      <div class="text-center py-8">
        <i class="fas fa-spinner fa-spin text-indigo-600 text-3xl mb-3"></i>
        <p class="text-gray-600">Vérification des bases de données...</p>
      </div>
    `;
    
    // Forcer un check immédiat
    await window.databaseManager.checkAllDatabases();
    
    const status = window.databaseManager.getDatabasesStatus();
    const { databases, summary } = status;
    
    // Construire l'HTML pour chaque base
    const databasesHTML = Object.entries(databases).map(([key, db]) => {
      const isOnline = db.status === 'online';
      const statusColor = isOnline ? 'green' : (db.status === 'unknown' ? 'gray' : 'red');
      const statusIcon = isOnline ? 'fa-check-circle' : (db.status === 'unknown' ? 'fa-question-circle' : 'fa-exclamation-circle');
      const statusText = isOnline ? 'En ligne' : (db.status === 'unknown' ? 'Inconnu' : 'Hors ligne');
      
      const lastCheckText = db.lastCheck ? new Date(db.lastCheck).toLocaleTimeString('fr-FR') : 'Jamais';
      const responseTimeText = db.responseTime !== null ? `${db.responseTime}ms` : '-';
      
      return `
        <div class="bg-white border-2 ${isOnline ? 'border-green-200' : 'border-red-200'} rounded-xl p-5 hover:shadow-lg transition-shadow">
          <div class="flex items-start justify-between mb-4">
            <div class="flex items-center space-x-3">
              <div class="bg-${statusColor}-100 text-${statusColor}-600 rounded-full p-3">
                <i class="fas ${db.type === 'remote' ? 'fa-cloud' : 'fa-hdd'} text-xl"></i>
              </div>
              <div>
                <h3 class="font-bold text-gray-900">${db.name}</h3>
                <p class="text-sm text-gray-500">${db.type === 'remote' ? 'Base distante' : 'Stockage local'}</p>
              </div>
            </div>
            <div class="flex items-center space-x-2">
              <span class="px-3 py-1 rounded-full text-sm font-medium bg-${statusColor}-100 text-${statusColor}-800">
                <i class="fas ${statusIcon} mr-1"></i>
                ${statusText}
              </span>
            </div>
          </div>
          
          <div class="grid grid-cols-2 gap-4 mb-4">
            <div>
              <p class="text-xs text-gray-500">Dernière vérification</p>
              <p class="text-sm font-semibold text-gray-800">${lastCheckText}</p>
            </div>
            <div>
              <p class="text-xs text-gray-500">Temps de réponse</p>
              <p class="text-sm font-semibold text-gray-800">${responseTimeText}</p>
            </div>
            ${key === 'commentsStore' && typeof db.count !== 'undefined' ? `
            <div class="col-span-2">
              <p class="text-xs text-gray-500">Nombre d'entrées</p>
              <p class="text-sm font-semibold text-indigo-600">${db.count} commentaires</p>
            </div>
            ` : ''}
            ${key === 'downtimeJustifications' && typeof db.count !== 'undefined' ? `
            <div class="col-span-2">
              <p class="text-xs text-gray-500">Nombre d'entrées</p>
              <p class="text-sm font-semibold text-orange-600">${db.count} arrêts justifiés</p>
            </div>
            ` : ''}
            ${db.failureCount > 0 ? `
            <div>
              <p class="text-xs text-gray-500">Échecs consécutifs</p>
              <p class="text-sm font-semibold text-red-600">${db.failureCount}</p>
            </div>
            ` : ''}
            ${db.lastError ? `
            <div class="col-span-2">
              <p class="text-xs text-gray-500">Dernière erreur</p>
              <p class="text-sm font-medium text-red-600">${db.lastError}</p>
            </div>
            ` : ''}
          </div>
          
          ${db.downtime.length > 0 ? `
          <div class="mb-4">
            <p class="text-xs text-gray-500 mb-2">Historique des pannes (${db.downtime.length})</p>
            <div class="space-y-1 max-h-32 overflow-y-auto">
              ${db.downtime.slice(-5).reverse().map(dt => `
                <div class="bg-red-50 border border-red-200 rounded p-2 text-xs">
                  <span class="font-medium">${new Date(dt.timestamp).toLocaleString('fr-FR')}</span>
                  <span class="text-red-600 ml-2">${dt.error}</span>
                </div>
              `).join('')}
            </div>
          </div>
          ` : ''}
          
          <!-- 🔍 v9.8.4: Boutons avec styles inline pour garantir l'affichage -->
          <div style="display: flex; gap: 8px; margin-top: 16px;">
            <button onclick="window.saveStatusIndicator.showDatabaseData('${key}', '${db.name}')" 
                    style="flex: 1; padding: 10px 16px; background: #4F46E5; color: white; border: none; border-radius: 8px; cursor: pointer; display: flex; align-items: center; justify-content: center; gap: 8px; font-weight: 500;">
              <i class="fas fa-eye"></i>
              Voir données
            </button>
            ${!isOnline ? `
              <button onclick="window.saveStatusIndicator.reactivateDatabase('${key}')" 
                      style="padding: 10px 16px; background: #16A34A; color: white; border: none; border-radius: 8px; cursor: pointer; display: flex; align-items: center; justify-content: center; gap: 8px;">
                <i class="fas fa-power-off"></i>
              </button>
            ` : `
              <button onclick="window.saveStatusIndicator.recheckDatabase('${key}')" 
                      style="padding: 10px 16px; background: #2563EB; color: white; border: none; border-radius: 8px; cursor: pointer; display: flex; align-items: center; justify-content: center; gap: 8px;">
                <i class="fas fa-sync-alt"></i>
              </button>
            `}
            ${db.type === 'local' ? `
              <button onclick="window.saveStatusIndicator.clearDatabaseCache('${key}')" 
                      style="padding: 10px 16px; background: #EA580C; color: white; border: none; border-radius: 8px; cursor: pointer;">
                <i class="fas fa-trash-alt"></i>
              </button>
            ` : ''}
          </div>
        </div>
      `;
    }).join('');
    
    container.innerHTML = `
      <!-- Résumé Global -->
      <div class="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
        <div class="bg-gradient-to-br from-green-50 to-green-100 border border-green-200 rounded-xl p-4 text-center">
          <i class="fas fa-check-circle text-green-600 text-3xl mb-2"></i>
          <div class="text-3xl font-bold text-green-700">${summary.online}</div>
          <div class="text-sm text-green-600">En ligne</div>
        </div>
        <div class="bg-gradient-to-br from-red-50 to-red-100 border border-red-200 rounded-xl p-4 text-center">
          <i class="fas fa-exclamation-circle text-red-600 text-3xl mb-2"></i>
          <div class="text-3xl font-bold text-red-700">${summary.offline}</div>
          <div class="text-sm text-red-600">Hors ligne</div>
        </div>
        <div class="bg-gradient-to-br from-gray-50 to-gray-100 border border-gray-200 rounded-xl p-4 text-center">
          <i class="fas fa-database text-gray-600 text-3xl mb-2"></i>
          <div class="text-3xl font-bold text-gray-700">${summary.total}</div>
          <div class="text-sm text-gray-600">Total</div>
        </div>
      </div>
      
      <!-- Liste des bases de données -->
      <div class="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
        ${databasesHTML}
      </div>
    `;
  }
  
  /**
   * 🔥 v4.0.25: Re-vérifie une base de données spécifique
   */
  async recheckDatabase(dbKey) {
    if (!window.databaseManager) {
      alert('DatabaseManager non disponible');
      return;
    }
    
    // Afficher un loader
    const btn = event.target.closest('button');
    if (btn) {
      const originalHTML = btn.innerHTML;
      btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Vérification...';
      btn.disabled = true;
      
      // Check la base
      await window.databaseManager.checkAllDatabases();
      
      // Rafraîchir l'UI
      await this.updateDatabasesContent();
      
      btn.innerHTML = originalHTML;
      btn.disabled = false;
    }
  }
  
  /**
   * 🔥 v4.0.25: Re-vérifie toutes les bases de données
   */
  async recheckAllDatabases() {
    if (!window.databaseManager) {
      alert('DatabaseManager non disponible');
      return;
    }
    
    // Afficher un loader dans le conteneur
    const container = document.getElementById('databases-management');
    if (container) {
      container.innerHTML = `
        <div class="text-center py-8">
          <i class="fas fa-spinner fa-spin text-indigo-600 text-3xl mb-3"></i>
          <p class="text-gray-600">Re-vérification en cours...</p>
        </div>
      `;
      
      // Check toutes les bases
      await window.databaseManager.checkAllDatabases();
      
      // Rafraîchir l'UI
      await this.updateDatabasesContent();
    }
  }
  
  /**
   * 🆕 Réactive une base de données spécifique
   */
  async reactivateDatabase(dbKey) {
    if (!window.databaseManager) {
      alert('DatabaseManager non disponible');
      return;
    }
    
    // Afficher un loader dans le bouton
    const btn = event.target.closest('button');
    const originalHTML = btn.innerHTML;
    btn.innerHTML = '<i class="fas fa-spinner fa-spin mr-2"></i>Réactivation...';
    btn.disabled = true;
    
    const result = await window.databaseManager.reactivateDatabase(dbKey);
    
    if (result.success) {
      this.showToast('success', `✅ ${result.message}`);
      this.updateDatabasesContent();
    } else {
      this.showToast('error', `❌ ${result.message}`);
      btn.innerHTML = originalHTML;
      btn.disabled = false;
    }
  }
  
  /**
   * 🆕 Réactive toutes les bases de données
   */
  async reactivateAllDatabases() {
    if (!window.databaseManager) {
      alert('DatabaseManager non disponible');
      return;
    }
    
    const btn = document.getElementById('reactivate-all-databases');
    const originalHTML = btn.innerHTML;
    btn.innerHTML = '<i class="fas fa-spinner fa-spin mr-2"></i>Réactivation en cours...';
    btn.disabled = true;
    
    const results = await window.databaseManager.reactivateAllDatabases();
    
    const successCount = Object.values(results).filter(r => r.success && !r.skipped).length;
    const failCount = Object.values(results).filter(r => !r.success).length;
    const skippedCount = Object.values(results).filter(r => r.skipped).length;
    
    this.showToast('success', `✅ ${successCount} réactivée(s), ${failCount} échec(s), ${skippedCount} déjà en ligne`);
    
    btn.innerHTML = originalHTML;
    btn.disabled = false;
    
    this.updateDatabasesContent();
  }
  
  /**
   * 🆕 Nettoie les caches locaux
   */
  clearLocalCaches() {
    if (!window.databaseManager) {
      alert('DatabaseManager non disponible');
      return;
    }
    
    if (!confirm('⚠️ Êtes-vous sûr de vouloir nettoyer les caches locaux?\n\nLes données critiques seront préservées.')) {
      return;
    }
    
    const result = window.databaseManager.clearLocalCaches();
    
    if (result.success) {
      this.showToast('success', '✅ Caches nettoyés avec succès');
      this.updateDatabasesContent();
    } else {
      this.showToast('error', `❌ Erreur: ${result.message}`);
    }
  }
  
  /**
   * 🆕 Nettoie le cache d'une base spécifique
   */
  clearDatabaseCache(dbKey) {
    if (!confirm(`⚠️ Êtes-vous sûr de vouloir nettoyer le cache de ${dbKey}?`)) {
      return;
    }
    
    try {
      if (dbKey === 'localStorage') {
        const keysToKeep = ['queueManager_queue', 'production_targets', 'auth_token'];
        const backup = {};
        keysToKeep.forEach(key => {
          const value = localStorage.getItem(key);
          if (value) backup[key] = value;
        });
        localStorage.clear();
        Object.entries(backup).forEach(([key, value]) => {
          localStorage.setItem(key, value);
        });
      } else if (dbKey === 'sessionStorage') {
        sessionStorage.clear();
      } else if (dbKey === 'indexedDB') {
        indexedDB.deleteDatabase('production_offline_storage');
      }
      
      this.showToast('success', `✅ Cache de ${dbKey} nettoyé`);
      this.updateDatabasesContent();
    } catch (error) {
      this.showToast('error', `❌ Erreur: ${error.message}`);
    }
  }
  
  /**
   * 🆕 Met à jour le contenu de l'onglet Avancé
   */
  updateAdvancedContent() {
    const container = document.getElementById('advanced-diagnostics');
    if (!container) return;
    
    const recommendations = window.databaseManager ? 
      window.databaseManager.getRecommendations() : [];
    
    container.innerHTML = `
      <div class="space-y-6">
        <!-- Recommandations -->
        <div>
          <h3 class="font-bold text-gray-800 mb-4 flex items-center">
            <i class="fas fa-lightbulb mr-2 text-yellow-600"></i>
            Recommandations (${recommendations.length})
          </h3>
          ${recommendations.length === 0 ? `
            <div class="bg-green-50 border border-green-200 rounded-lg p-4 text-center">
              <i class="fas fa-check-circle text-green-600 text-2xl mb-2"></i>
              <p class="text-green-800 font-medium">Aucun problème détecté</p>
              <p class="text-green-600 text-sm">Tous les systèmes fonctionnent correctement</p>
            </div>
          ` : `
            <div class="space-y-3">
              ${recommendations.filter(rec => rec && rec.severity).map(rec => {
                let bgColor, borderColor, iconColor, icon;
                if (rec.severity === 'critical') {
                  bgColor = 'bg-red-50'; borderColor = 'border-red-200';
                  iconColor = 'text-red-600'; icon = 'fa-exclamation-circle';
                } else if (rec.severity === 'warning') {
                  bgColor = 'bg-yellow-50'; borderColor = 'border-yellow-200';
                  iconColor = 'text-yellow-600'; icon = 'fa-exclamation-triangle';
                } else {
                  bgColor = 'bg-blue-50'; borderColor = 'border-blue-200';
                  iconColor = 'text-blue-600'; icon = 'fa-info-circle';
                }
                
                return `
                  <div class="${bgColor} border ${borderColor} rounded-lg p-4">
                    <div class="flex items-start space-x-3">
                      <i class="fas ${icon} ${iconColor} text-xl mt-1"></i>
                      <div class="flex-1">
                        <h4 class="font-semibold text-gray-800 mb-1">${rec.message}</h4>
                        <p class="text-sm text-gray-600 mb-2">${rec.action}</p>
                        ${rec.error ? `<p class="text-xs text-red-600 font-mono">${rec.error}</p>` : ''}
                      </div>
                    </div>
                  </div>
                `;
              }).join('')}
            </div>
          `}
        </div>
        
        <!-- Informations système -->
        <div>
          <h3 class="font-bold text-gray-800 mb-4 flex items-center">
            <i class="fas fa-info-circle mr-2 text-blue-600"></i>
            Informations Système
          </h3>
          <div class="bg-gray-50 border border-gray-200 rounded-lg p-4 space-y-2 text-sm">
            <div class="flex justify-between">
              <span class="text-gray-600">Navigateur:</span>
              <span class="font-medium">${navigator.userAgent.split(' ').pop()}</span>
            </div>
            <div class="flex justify-between">
              <span class="text-gray-600">Connexion:</span>
              <span class="font-medium">${navigator.onLine ? '🟢 En ligne' : '🔴 Hors ligne'}</span>
            </div>
            <div class="flex justify-between">
              <span class="text-gray-600">LocalStorage disponible:</span>
              <span class="font-medium">${typeof(Storage) !== "undefined" ? '✅ Oui' : '❌ Non'}</span>
            </div>
            <div class="flex justify-between">
              <span class="text-gray-600">IndexedDB disponible:</span>
              <span class="font-medium">${typeof(indexedDB) !== "undefined" ? '✅ Oui' : '❌ Non'}</span>
            </div>
          </div>
        </div>
      </div>
    `;
  }
  
  /**
   * 🆕 Affiche un toast notification
   */
  showToast(type, message) {
    const bgColor = type === 'success' ? 'bg-green-600' : 'bg-red-600';
    
    const toast = document.createElement('div');
    toast.className = `fixed bottom-4 right-4 ${bgColor} text-white px-6 py-3 rounded-lg shadow-lg z-50 transition-opacity duration-300`;
    toast.innerHTML = message;
    
    document.body.appendChild(toast);
    
    setTimeout(() => {
      toast.style.opacity = '0';
      setTimeout(() => toast.remove(), 300);
    }, 3000);
  }
  
  /**
   * 🔧 v4.0.64: Exécuter diagnostic automatique + réparation
   */
  async runAutoDiagnostics() {
    const btn = document.getElementById('run-auto-diagnostics');
    const originalHTML = btn ? btn.innerHTML : '';
    
    if (btn) {
      btn.disabled = true;
      btn.innerHTML = '<i class="fas fa-spinner fa-spin mr-2"></i>Analyse en cours...';
    }
    
    try {
      // 1. Lancer le diagnostic
      console.log('🔍 [SaveStatusIndicator] Diagnostic système en cours...');
      const diagnostics = await this.saveMonitor.runSystemDiagnostics();
      
      console.log(`📊 [SaveStatusIndicator] Diagnostic terminé: ${diagnostics.issues.length} problème(s) détecté(s)`);
      
      // 2. Afficher les résultats dans le modal
      this.displayDiagnosticsResults(diagnostics);
      
      // 3. Si problèmes détectés ET auto-réparation possible, demander confirmation
      const autoFixableIssues = diagnostics.issues.filter(i => i.autoFixAvailable);
      
      if (autoFixableIssues.length > 0) {
        const confirmFix = confirm(
          `${autoFixableIssues.length} problème(s) peuvent être réparés automatiquement.\n\n` +
          autoFixableIssues.map(i => `• ${i.message}`).join('\n') +
          `\n\nLancer la réparation automatique ?`
        );
        
        if (confirmFix) {
          if (btn) {
            btn.innerHTML = '<i class="fas fa-wrench fa-spin mr-2"></i>Réparation...';
          }
          
          console.log('🔧 [SaveStatusIndicator] Lancement auto-réparation...');
          const repairs = await this.saveMonitor.autoRepair(diagnostics);
          
          console.log(`✅ [SaveStatusIndicator] Réparation terminée: ${repairs.succeeded.length} réussies, ${repairs.failed.length} échouées`);
          
          // Afficher les résultats de réparation
          this.displayRepairResults(repairs);
          
          // Toast notification
          if (repairs.succeeded.length > 0) {
            this.showToast('success', `✅ ${repairs.succeeded.length} problème(s) réparé(s) !`);
          }
          
          if (repairs.failed.length > 0) {
            this.showToast('error', `⚠️ ${repairs.failed.length} réparation(s) échouée(s)`);
          }
          
          // Rafraîchir le diagnostic après réparation
          setTimeout(() => {
            this.updateDiagnosticContent();
          }, 2000);
        }
      } else if (diagnostics.issues.length === 0) {
        this.showToast('success', '✅ Aucun problème détecté !');
      }
      
    } catch (error) {
      console.error('❌ [SaveStatusIndicator] Erreur diagnostic automatique:', error);
      this.showToast('error', `❌ Erreur: ${error.message}`);
    } finally {
      if (btn) {
        btn.disabled = false;
        btn.innerHTML = originalHTML;
      }
    }
  }
  
  /**
   * 📊 Afficher résultats du diagnostic dans le modal
   */
  displayDiagnosticsResults(diagnostics) {
    const advancedContent = document.getElementById('advanced-diagnostics');
    if (!advancedContent) return;
    
    let html = `
      <div class="bg-white p-4 rounded-lg border mb-4">
        <div class="flex items-center justify-between mb-4">
          <h3 class="text-lg font-semibold">
            <i class="fas fa-clipboard-check mr-2 text-indigo-600"></i>
            Résultats du Diagnostic
          </h3>
          <span class="text-sm text-gray-500">${new Date(diagnostics.timestamp).toLocaleString('fr-FR')}</span>
        </div>
        
        ${diagnostics.issues.length === 0 ? `
          <div class="bg-green-50 border border-green-200 rounded-lg p-4 text-center">
            <i class="fas fa-check-circle text-green-600 text-3xl mb-2"></i>
            <p class="text-green-800 font-semibold">✅ Système en parfait état</p>
            <p class="text-green-600 text-sm mt-1">Aucun problème détecté</p>
          </div>
        ` : `
          <div class="space-y-3">
            ${diagnostics.issues.filter(issue => issue && issue.severity).map(issue => `
              <div class="border-l-4 ${this.getSeverityColor(issue.severity)} bg-gray-50 p-4 rounded">
                <div class="flex items-start justify-between">
                  <div class="flex-1">
                    <div class="flex items-center gap-2 mb-2">
                      <i class="fas ${this.getSeverityIcon(issue.severity)} ${this.getSeverityTextColor(issue.severity)}"></i>
                      <span class="font-semibold text-gray-800">${issue.message}</span>
                    </div>
                    <p class="text-sm text-gray-600 mb-2">
                      <strong>Impact:</strong> ${issue.impact}
                    </p>
                    <p class="text-sm text-indigo-700">
                      <strong>Solution:</strong> ${issue.solution}
                    </p>
                  </div>
                  ${issue.autoFixAvailable ? `
                    <span class="bg-green-100 text-green-800 text-xs px-2 py-1 rounded">
                      <i class="fas fa-magic mr-1"></i>Auto-réparable
                    </span>
                  ` : `
                    <span class="bg-gray-200 text-gray-700 text-xs px-2 py-1 rounded">
                      <i class="fas fa-wrench mr-1"></i>Manuel
                    </span>
                  `}
                </div>
              </div>
            `).join('')}
          </div>
        `}
      </div>
    `;
    
    advancedContent.innerHTML = html;
    
    // Basculer vers l'onglet Avancé
    const advancedTab = document.getElementById('tab-advanced');
    if (advancedTab) {
      advancedTab.click();
    }
  }
  
  /**
   * 📊 Afficher résultats de la réparation
   */
  displayRepairResults(repairs) {
    const advancedContent = document.getElementById('advanced-diagnostics');
    if (!advancedContent) return;
    
    const html = `
      <div class="bg-white p-4 rounded-lg border mb-4">
        <div class="flex items-center justify-between mb-4">
          <h3 class="text-lg font-semibold">
            <i class="fas fa-wrench mr-2 text-green-600"></i>
            Résultats de la Réparation
          </h3>
          <span class="text-sm text-gray-500">${new Date(repairs.timestamp).toLocaleString('fr-FR')}</span>
        </div>
        
        <div class="grid grid-cols-3 gap-4 mb-4">
          <div class="bg-blue-50 p-3 rounded text-center">
            <div class="text-2xl font-bold text-blue-600">${repairs.attempted.length}</div>
            <div class="text-sm text-gray-600">Tentées</div>
          </div>
          <div class="bg-green-50 p-3 rounded text-center">
            <div class="text-2xl font-bold text-green-600">${repairs.succeeded.length}</div>
            <div class="text-sm text-gray-600">Réussies</div>
          </div>
          <div class="bg-red-50 p-3 rounded text-center">
            <div class="text-2xl font-bold text-red-600">${repairs.failed.length}</div>
            <div class="text-sm text-gray-600">Échouées</div>
          </div>
        </div>
        
        ${repairs.succeeded.length > 0 ? `
          <div class="mb-4">
            <h4 class="font-semibold text-green-700 mb-2">✅ Réparations Réussies</h4>
            <ul class="space-y-2">
              ${repairs.succeeded.map(r => `
                <li class="bg-green-50 border border-green-200 rounded p-2 text-sm">
                  <strong>${r.type}:</strong> ${r.message}
                </li>
              `).join('')}
            </ul>
          </div>
        ` : ''}
        
        ${repairs.failed.length > 0 ? `
          <div>
            <h4 class="font-semibold text-red-700 mb-2">❌ Réparations Échouées</h4>
            <ul class="space-y-2">
              ${repairs.failed.map(r => `
                <li class="bg-red-50 border border-red-200 rounded p-2 text-sm">
                  <strong>${r.type}:</strong> ${r.message}
                </li>
              `).join('')}
            </ul>
          </div>
        ` : ''}
      </div>
    `;
    
    advancedContent.insertAdjacentHTML('beforeend', html);
  }
  
  /**
   * Helper methods pour les couleurs de sévérité
   */
  getSeverityColor(severity) {
    switch (severity) {
      case 'critical': return 'border-red-500';
      case 'warning': return 'border-yellow-500';
      default: return 'border-blue-500';
    }
  }
  
  getSeverityTextColor(severity) {
    switch (severity) {
      case 'critical': return 'text-red-600';
      case 'warning': return 'text-yellow-600';
      default: return 'text-blue-600';
    }
  }
  
  getSeverityIcon(severity) {
    switch (severity) {
      case 'critical': return 'fa-exclamation-triangle';
      case 'warning': return 'fa-exclamation-circle';
      default: return 'fa-info-circle';
    }
  }
  
  // ═══════════════════════════════════════════════════════════════
  // 🔍 v9.8.3: VISUALISATION DES DONNÉES DE CHAQUE BASE
  // ═══════════════════════════════════════════════════════════════
  
  /**
   * 🔍 Afficher les données d'une base de données
   */
  async showDatabaseData(dbKey, dbName) {
    console.log(`🔍 [v9.8.3] Affichage données pour: ${dbKey} (${dbName})`);
    
    // Créer ou récupérer le modal de données
    let dataModal = document.getElementById('database-data-modal');
    if (!dataModal) {
      this.createDataViewerModal();
      dataModal = document.getElementById('database-data-modal');
    }
    
    // Afficher le modal avec loader
    dataModal.classList.remove('hidden');
    const contentDiv = document.getElementById('database-data-content');
    const titleSpan = document.getElementById('database-data-title');
    
    titleSpan.textContent = dbName;
    contentDiv.innerHTML = `
      <div class="text-center py-12">
        <i class="fas fa-spinner fa-spin text-indigo-600 text-4xl mb-4"></i>
        <p class="text-gray-600">Chargement des données de ${dbName}...</p>
      </div>
    `;
    
    try {
      // Charger les données selon le type de base
      const data = await this.fetchDatabaseData(dbKey);
      this.displayDatabaseData(dbKey, dbName, data, contentDiv);
    } catch (error) {
      console.error(`❌ Erreur chargement données ${dbKey}:`, error);
      contentDiv.innerHTML = `
        <div class="bg-red-50 border border-red-200 rounded-lg p-6 text-center">
          <i class="fas fa-exclamation-triangle text-red-600 text-3xl mb-3"></i>
          <h3 class="font-bold text-red-800 mb-2">Erreur de chargement</h3>
          <p class="text-red-600">${error.message}</p>
        </div>
      `;
    }
  }
  
  /**
   * 📦 Créer le modal de visualisation des données
   */
  createDataViewerModal() {
    const modalHTML = `
      <div id="database-data-modal" 
           class="fixed inset-0 bg-black bg-opacity-50 z-50 hidden flex items-center justify-center p-4"
           style="z-index: 10001;">
        <div class="bg-white rounded-2xl shadow-2xl max-w-5xl w-full max-h-[85vh] overflow-hidden">
          <!-- Header -->
          <div class="bg-gradient-to-r from-indigo-600 to-purple-600 text-white px-6 py-4 flex items-center justify-between">
            <div class="flex items-center space-x-3">
              <i class="fas fa-table text-2xl"></i>
              <div>
                <h2 class="text-xl font-bold">Données de <span id="database-data-title">Base</span></h2>
                <p class="text-sm text-indigo-100">Visualisation des enregistrements</p>
              </div>
            </div>
            <button id="close-database-data-modal" 
                    class="text-white hover:bg-white hover:bg-opacity-20 rounded-lg p-2 transition-colors">
              <i class="fas fa-times text-xl"></i>
            </button>
          </div>
          
          <!-- Body -->
          <div id="database-data-content" class="p-6 overflow-y-auto" style="max-height: calc(85vh - 140px);">
            <!-- Contenu injecté dynamiquement -->
          </div>
          
          <!-- Footer -->
          <div class="bg-gray-50 px-6 py-3 flex items-center justify-between border-t">
            <div class="text-sm text-gray-500">
              <i class="fas fa-info-circle mr-1"></i>
              Date de production: <span id="database-data-date" class="font-semibold">${this.getCurrentDateFormatted()}</span>
            </div>
            <button id="refresh-database-data" 
                    class="px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition-colors text-sm">
              <i class="fas fa-sync-alt mr-2"></i>Actualiser
            </button>
          </div>
        </div>
      </div>
    `;
    
    document.body.insertAdjacentHTML('beforeend', modalHTML);
    
    // Event listeners
    document.getElementById('close-database-data-modal')?.addEventListener('click', () => {
      document.getElementById('database-data-modal')?.classList.add('hidden');
    });
    
    document.getElementById('database-data-modal')?.addEventListener('click', (e) => {
      if (e.target.id === 'database-data-modal') {
        e.target.classList.add('hidden');
      }
    });
  }
  
  /**
   * 📅 Obtenir la date courante formatée
   */
  getCurrentDateFormatted() {
    const date = window.productionDashboard?.currentDate || new Date().toISOString().split('T')[0];
    return new Date(date).toLocaleDateString('fr-FR', { 
      weekday: 'long', 
      year: 'numeric', 
      month: 'long', 
      day: 'numeric' 
    });
  }
  
  /**
   * 🔌 Récupérer les données selon le type de base
   */
  async fetchDatabaseData(dbKey) {
    const currentDate = window.productionDashboard?.currentDate || new Date().toISOString().split('T')[0];
    
    switch (dbKey) {
      case 'd1':
      case 'D1':
        return await this.fetchD1Data(currentDate);
      
      case 'd2':
      case 'D2':
        return await this.fetchD2Data(currentDate);
      
      case 'localStorage':
      case 'local':
        return this.fetchLocalStorageData(currentDate);
      
      case 'sessionStorage':
      case 'session':
        return this.fetchSessionStorageData(currentDate);
      
      case 'indexedDB':
      case 'indexed':
        return await this.fetchIndexedDBData();
      
      case 'commentsStore':
        return await this.fetchCommentsStoreData(currentDate);
      
      case 'downtimeJustifications':
        return await this.fetchDowntimeJustificationsData(currentDate);
      
      case 'd2History':
        return await this.fetchD2HistoryData();
      
      default:
        throw new Error(`Base de données inconnue: ${dbKey}`);
    }
  }
  
  /**
   * 🌐 Récupérer données D1 (Production)
   * 🆕 v9.9.3: FALLBACK - Essayer /all, sinon récupérer dernières dates manuellement
   */
  async fetchD1Data(date) {
    // 🆕 v9.9.2: Essayer d'abord la nouvelle route /all
    try {
      const response = await fetch(`/api/production/all?limit=200`);
      if (response.ok) {
        const result = await response.json();
        if (result.success && result.data && result.data.length > 0) {
          console.log(`✅ [v9.9.3] Route /all OK: ${result.data.length} entrées`);
          return {
            type: 'D1',
            source: 'Cloudflare D1 (Production) - Toutes dates',
            date: 'Toutes',
            records: result.data,
            count: result.data.length
          };
        }
      }
    } catch (e) {
      console.warn(`⚠️ [v9.9.3] Route /all non disponible, fallback vers multi-dates`);
    }
    
    // 🔄 v9.9.3: FALLBACK - Récupérer les 5 derniers jours manuellement
    console.log(`🔄 [v9.9.3 FALLBACK] Récupération multi-dates...`);
    const allRecords = [];
    const today = new Date();
    
    // Récupérer les 5 derniers jours
    for (let i = 0; i < 5; i++) {
      const targetDate = new Date(today);
      targetDate.setDate(targetDate.getDate() - i);
      const dateStr = targetDate.toISOString().split('T')[0]; // Format YYYY-MM-DD
      
      try {
        const response = await fetch(`/api/production/${dateStr}`);
        if (response.ok) {
          const result = await response.json();
          if (result.success && result.data) {
            allRecords.push(...result.data);
            console.log(`  ✅ ${dateStr}: ${result.data.length} entrées`);
          }
        }
      } catch (e) {
        console.warn(`  ⚠️ Erreur ${dateStr}:`, e.message);
      }
    }
    
    console.log(`✅ [v9.9.3 FALLBACK] Total: ${allRecords.length} entrées (5 derniers jours)`);
    
    return {
      type: 'D1',
      source: 'Cloudflare D1 (Production) - 5 derniers jours',
      date: 'Multiples',
      records: allRecords,
      count: allRecords.length
    };
  }
  
  /**
   * 📚 Récupérer données D2 (Historique)
   */
  async fetchD2Data(date) {
    const response = await fetch(`/api/history/${date}`);
    if (!response.ok) throw new Error(`Erreur API: ${response.status}`);
    const result = await response.json();
    return {
      type: 'D2',
      source: 'Cloudflare D1 (Historique)',
      date: date,
      records: result.data || [],
      count: (result.data || []).length
    };
  }
  
  /**
   * 💾 Récupérer données LocalStorage - v9.8.9: Afficher TOUTES les clés
   */
  fetchLocalStorageData(date) {
    // Collecter TOUTES les clés du localStorage
    const allKeys = [];
    const productionData = [];
    const otherData = {};
    
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      const value = localStorage.getItem(key);
      
      // Classifier les clés
      if (key.includes('production') || key.includes('cache') || key.includes('freshData')) {
        // Données de production
        let parsedValue = value;
        let dataCount = 0;
        
        try {
          parsedValue = JSON.parse(value);
          if (parsedValue?.data && Array.isArray(parsedValue.data)) {
            dataCount = parsedValue.data.length;
            // Ajouter les lignes de production au résultat
            if (key.includes(date)) {
              productionData.push(...parsedValue.data);
            }
          } else if (Array.isArray(parsedValue)) {
            dataCount = parsedValue.length;
            if (key.includes(date)) {
              productionData.push(...parsedValue);
            }
          }
        } catch (e) {
          // Garder comme string
        }
        
        allKeys.push({
          key: key,
          type: 'production',
          size: value ? value.length : 0,
          dataCount: dataCount,
          isCurrentDate: key.includes(date)
        });
      } else {
        // Autres paramètres
        otherData[key] = value?.substring?.(0, 100) || value;
        allKeys.push({
          key: key,
          type: 'config',
          size: value ? value.length : 0,
          value: value?.substring?.(0, 50) || value
        });
      }
    }
    
    // Trier: clés de production en premier, puis par taille
    allKeys.sort((a, b) => {
      if (a.type === 'production' && b.type !== 'production') return -1;
      if (a.type !== 'production' && b.type === 'production') return 1;
      return b.size - a.size;
    });
    
    return {
      type: 'LocalStorage',
      source: 'Cache Navigateur (Toutes les clés)',
      date: date,
      records: productionData,
      count: productionData.length,
      allKeys: allKeys,
      totalKeys: localStorage.length,
      otherData: otherData
    };
  }
  
  /**
   * 📦 Récupérer données SessionStorage
   */
  fetchSessionStorageData(date) {
    // Collecter toutes les clés du sessionStorage
    const allData = {};
    const records = [];
    
    for (let i = 0; i < sessionStorage.length; i++) {
      const key = sessionStorage.key(i);
      const value = sessionStorage.getItem(key);
      
      // Essayer de parser comme JSON
      let parsedValue = value;
      try {
        parsedValue = JSON.parse(value);
      } catch (e) {
        // Garder comme string
      }
      
      allData[key] = parsedValue;
      records.push({
        key: key,
        value: typeof parsedValue === 'object' ? JSON.stringify(parsedValue).substring(0, 100) + '...' : parsedValue,
        type: typeof parsedValue,
        size: value ? value.length : 0
      });
    }
    
    return {
      type: 'SessionStorage',
      source: 'Stockage Session (Temporaire)',
      date: date,
      records: records,
      count: records.length,
      rawData: allData,
      message: records.length === 0 ? 'Le SessionStorage est vide (données temporaires de session)' : null
    };
  }
  
  /**
   * 🗄️ Récupérer données IndexedDB (ProductionBackups - Layer 4 du système 4 couches)
   */
  async fetchIndexedDBData() {
    return new Promise((resolve, reject) => {
      // 🔥 v9.8.6: Utiliser le bon nom de base (ProductionBackups du 4-layer-save-system)
      const request = indexedDB.open('ProductionBackups', 1);
      
      request.onerror = () => reject(new Error('Impossible d\'ouvrir IndexedDB'));
      
      request.onsuccess = (event) => {
        const db = event.target.result;
        
        // Vérifier si le store existe
        if (!db.objectStoreNames.contains('snapshots')) {
          resolve({
            type: 'IndexedDB',
            source: 'Snapshots de Secours (Layer 4)',
            records: [],
            count: 0,
            message: '⚠️ Le store de snapshots n\'existe pas encore. Il sera créé lors de la première sauvegarde automatique (toutes les 5 minutes).'
          });
          return;
        }
        
        const transaction = db.transaction(['snapshots'], 'readonly');
        const store = transaction.objectStore('snapshots');
        const getAllRequest = store.getAll();
        
        getAllRequest.onsuccess = () => {
          const snapshots = getAllRequest.result || [];
          if (snapshots.length === 0) {
            resolve({
              type: 'IndexedDB',
              source: 'Snapshots de Secours (Layer 4)',
              records: [],
              count: 0,
              message: '⚠️ Aucun snapshot créé. Les snapshots automatiques sont créés toutes les 5 minutes. Attendez quelques minutes ou effectuez une saisie pour déclencher une sauvegarde.'
            });
            return;
          }
          resolve({
            type: 'IndexedDB',
            source: 'Snapshots de Secours (Layer 4)',
            records: snapshots.slice(-10), // Derniers 10 snapshots
            count: snapshots.length,
            totalSnapshots: snapshots.length
          });
        };
        
        getAllRequest.onerror = () => reject(new Error('Erreur lecture IndexedDB'));
      };
      
      request.onupgradeneeded = (event) => {
        const db = event.target.result;
        if (!db.objectStoreNames.contains('snapshots')) {
          db.createObjectStore('snapshots', { keyPath: 'id', autoIncrement: true });
        }
      };
    });
  }
  
  /**
   * 💬 Récupérer données production_comments
   * v10.0.7: Afficher TOUS les commentaires récents (pas juste la date courante)
   */
  async fetchCommentsStoreData(date) {
    try {
      // 🔒 v10.3.2: Charger commentaires depuis l'API D3
      const response = await fetch(`/api/comments-store/${date}`);
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }
      
      const data = await response.json();
      
      return {
        type: 'comments_store',
        source: 'Table D3 - Commentaires Isolés (v10.3.2)',
        records: data.comments || [],
        count: data.count || 0,
        date: date
      };
    } catch (error) {
      console.error('❌ Erreur chargement comments_store (D3):', error);
      throw new Error(`Impossible de charger les commentaires D3: ${error.message}`);
    }
  }
  
  /**
   * 📋 Récupérer données downtime_justifications (Arrêts & Justifications)
   * v10.3.2: Afficher les justifications d'arrêts pour une date
   */
  async fetchDowntimeJustificationsData(date) {
    try {
      // 🔧 v10.3.2: Charger justifications depuis l'API
      const response = await fetch(`/api/downtime-justifications/${date}`);
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }
      
      const data = await response.json();
      
      return {
        type: 'downtime_justifications',
        source: 'Table Arrêts & Justifications (v10.3.2)',
        records: data.justifications || [],
        count: data.count || 0,
        date: date
      };
    } catch (error) {
      console.error('❌ Erreur chargement downtime_justifications:', error);
      throw new Error(`Impossible de charger les justifications: ${error.message}`);
    }
  }
  
  /**
   * 🔄 Récupérer données D2 History (webapp-history - Audit/Backup)
   * v10.2.9: Affichage COMPLET des lignes d'audit avec pagination
   */
  async fetchD2HistoryData(limit = 100, offset = 0) {
    try {
      // Requête 1: Charger les vraies lignes d'audit depuis /api/history/audit/logs
      const auditResponse = await fetch(`/api/history/audit/logs?limit=${limit}&offset=${offset}`);
      if (!auditResponse.ok) {
        throw new Error(`HTTP ${auditResponse.status}`);
      }
      
      const auditData = await auditResponse.json();
      if (!auditData.success) {
        throw new Error('Erreur chargement audit logs');
      }
      
      // Requête 2: Charger les stats globales depuis /api/diagnostic/databases
      const diagResponse = await fetch('/api/diagnostic/databases');
      const diagData = await diagResponse.json();
      const d2Data = diagData.databases?.d2;
      
      // Transformer les logs en format "records" pour affichage
      const auditRecords = (auditData.logs || []).map(log => ({
        id: log.id,
        timestamp: log.timestamp,
        action: log.action_type,
        date: log.production_date,
        hour: log.hour,
        team: log.team_number,
        field: log.field_name,
        old_value: log.old_value,
        new_value: log.new_value,
        operator: log.operator_id || log.operator_name || 'Inconnu',
        sequence: log.sequence_number,
        hash: log.entry_hash?.substring(0, 12) || ''
      }));
      
      return {
        type: 'D2 History',
        source: 'webapp-history (Audit Trail & Backup)',
        records: auditRecords,
        count: auditData.count || 0,
        total: auditData.total || 0,
        offset: auditData.offset || 0,
        limit: auditData.limit || 100,
        date: new Date().toISOString().split('T')[0],
        d2Stats: {
          audit_trail: d2Data?.tables?.audit_trail || 0,
          production_data_backup: d2Data?.tables?.production_data_backup || 0,
          last_audit: d2Data?.stats?.last_audit_entry || 'N/A',
          audits_today: d2Data?.stats?.audits_today || 0,
          action_types_today: d2Data?.stats?.action_types_today || []
        }
      };
    } catch (error) {
      console.error('❌ Erreur chargement D2 History:', error);
      throw new Error(`Impossible de charger D2 History: ${error.message}`);
    }
  }
  
  /**
   * 📊 Afficher les données dans le modal
   */
  displayDatabaseData(dbKey, dbName, data, container) {
    const { type, source, records, count, date, otherData, totalSnapshots, message, allKeys, totalKeys, d2Stats } = data;
    
    // 🔄 v10.2.9: Affichage COMPLET des lignes d'audit D2 avec table détaillée
    if (dbKey === 'd2History' && d2Stats) {
      const actionTypesHTML = d2Stats.action_types_today?.map(action => `
        <div class="flex justify-between items-center py-2 border-b border-gray-200 last:border-0">
          <span class="font-medium text-gray-700">${action.action_type}</span>
          <span class="bg-purple-100 text-purple-800 px-3 py-1 rounded-full text-sm font-bold">${action.count}</span>
        </div>
      `).join('') || '<p class="text-gray-500 text-sm">Aucune action aujourd\'hui</p>';
      
      // Générer les lignes de la table d'audit avec actions cliquables
      const auditTableRows = (records || []).map((log, index) => {
        // Stocker l'objet log complet dans un attribut data pour récupération
        const logJson = JSON.stringify(log).replace(/"/g, '&quot;');
        
        return `
        <tr class="border-b border-gray-100 hover:bg-gray-50">
          <td class="px-4 py-3 text-xs text-gray-600">#${log.id}</td>
          <td class="px-4 py-3 text-xs text-gray-600">${log.sequence}</td>
          <td class="px-4 py-3 text-xs text-gray-600 font-mono">${log.timestamp}</td>
          <td class="px-4 py-3">
            <button 
              onclick="window.saveStatusIndicator.showAuditDetails(${log.id})" 
              data-log="${logJson}"
              class="px-2 py-1 rounded-full text-xs font-semibold cursor-pointer hover:shadow-lg transition-all
              ${log.action === 'UPDATE' ? 'bg-blue-100 text-blue-800 hover:bg-blue-200' : ''}
              ${log.action === 'JUSTIFICATION' ? 'bg-yellow-100 text-yellow-800 hover:bg-yellow-200' : ''}
              ${log.action === 'ROLLBACK' ? 'bg-red-100 text-red-800 hover:bg-red-200' : ''}
              ${log.action === 'CRON_SYNC' ? 'bg-green-100 text-green-800 hover:bg-green-200' : ''}
            ">
              <i class="fas fa-search-plus mr-1"></i>${log.action}
            </button>
          </td>
          <td class="px-4 py-3 text-xs text-gray-700">${log.date}</td>
          <td class="px-4 py-3 text-xs text-gray-700">${log.hour}</td>
          <td class="px-4 py-3 text-xs text-center text-gray-700">T${log.team}</td>
          <td class="px-4 py-3 text-xs text-gray-700">${log.field}</td>
          <td class="px-4 py-3 text-xs text-gray-600">${log.old_value || '<em class="text-gray-400">vide</em>'}</td>
          <td class="px-4 py-3 text-xs text-gray-700 font-semibold">${log.new_value || '<em class="text-gray-400">vide</em>'}</td>
          <td class="px-4 py-3 text-xs text-gray-600">${log.operator}</td>
          <td class="px-4 py-3 text-xs text-gray-400 font-mono">${log.hash}</td>
        </tr>
      `}).join('');
      
      const pagination = data.total ? `
        <div class="flex justify-between items-center mt-4 text-sm text-gray-600">
          <div>
            Affichage ${data.offset + 1} à ${Math.min(data.offset + data.limit, data.total)} sur ${data.total.toLocaleString()} entrées
          </div>
          <div class="flex gap-2">
            ${data.offset > 0 ? `
              <button class="px-3 py-1 bg-blue-500 text-white rounded hover:bg-blue-600" 
                      onclick="loadD2Page(${data.offset - data.limit})">
                ← Précédent
              </button>
            ` : ''}
            ${data.offset + data.limit < data.total ? `
              <button class="px-3 py-1 bg-blue-500 text-white rounded hover:bg-blue-600" 
                      onclick="loadD2Page(${data.offset + data.limit})">
                Suivant →
              </button>
            ` : ''}
          </div>
        </div>
      ` : '';
      
      container.innerHTML = `
        <div class="space-y-6">
          <!-- Stats principales (résumé) -->
          <div class="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div class="bg-purple-50 border border-purple-200 rounded-lg p-4 text-center">
              <div class="text-3xl font-bold text-purple-700">${d2Stats.audit_trail.toLocaleString()}</div>
              <div class="text-xs text-purple-600">Entrées Audit Trail</div>
            </div>
            <div class="bg-blue-50 border border-blue-200 rounded-lg p-4 text-center">
              <div class="text-3xl font-bold text-blue-700">${d2Stats.production_data_backup.toLocaleString()}</div>
              <div class="text-xs text-blue-600">Lignes Backup</div>
            </div>
            <div class="bg-green-50 border border-green-200 rounded-lg p-4 text-center">
              <div class="text-2xl font-bold text-green-700">${d2Stats.audits_today}</div>
              <div class="text-xs text-green-600">Audits Aujourd'hui</div>
            </div>
            <div class="bg-orange-50 border border-orange-200 rounded-lg p-4 text-center">
              <div class="text-sm font-bold text-orange-700">${source}</div>
              <div class="text-xs text-orange-600">Base D2</div>
            </div>
          </div>
          
          <!-- Table des lignes d'audit (TOUTES LES DONNÉES) -->
          <div class="bg-white border border-gray-200 rounded-lg overflow-hidden">
            <div class="bg-gray-100 px-4 py-3 border-b border-gray-300">
              <h4 class="font-bold text-gray-800 flex items-center gap-2">
                <i class="fas fa-table text-gray-600"></i>
                Lignes d'Audit Détaillées (${count} sur ${data.total} affichées)
              </h4>
            </div>
            <div class="overflow-x-auto">
              <table class="w-full">
                <thead class="bg-gray-50 text-xs text-gray-600 uppercase">
                  <tr>
                    <th class="px-4 py-3 text-left">ID</th>
                    <th class="px-4 py-3 text-left">Seq</th>
                    <th class="px-4 py-3 text-left">Timestamp</th>
                    <th class="px-4 py-3 text-left">Action</th>
                    <th class="px-4 py-3 text-left">Date</th>
                    <th class="px-4 py-3 text-left">Heure</th>
                    <th class="px-4 py-3 text-center">Équipe</th>
                    <th class="px-4 py-3 text-left">Champ</th>
                    <th class="px-4 py-3 text-left">Ancienne Valeur</th>
                    <th class="px-4 py-3 text-left">Nouvelle Valeur</th>
                    <th class="px-4 py-3 text-left">Opérateur</th>
                    <th class="px-4 py-3 text-left">Hash</th>
                  </tr>
                </thead>
                <tbody>
                  ${auditTableRows || '<tr><td colspan="12" class="px-4 py-8 text-center text-gray-500">Aucune donnée d\'audit</td></tr>'}
                </tbody>
              </table>
            </div>
            ${pagination}
          </div>
          
          <!-- Types d'actions aujourd'hui (résumé) -->
          <div class="bg-white border border-gray-200 rounded-lg p-4">
            <h4 class="font-bold text-gray-800 mb-3 flex items-center gap-2">
              <i class="fas fa-list text-gray-600"></i>
              Types d'Actions (Aujourd'hui)
            </h4>
            <div class="space-y-2">
              ${actionTypesHTML}
            </div>
          </div>
          
          <!-- Info sync -->
          <div class="bg-blue-50 border border-blue-200 rounded-lg p-4 text-sm">
            <p class="text-blue-800">
              <i class="fas fa-info-circle mr-2"></i>
              <strong>D2 (webapp-history)</strong> est la base de données d'historique et d'audit. 
              Elle contient une copie de sauvegarde des données de production (D1) et un journal complet 
              de toutes les modifications (audit trail).
            </p>
          </div>
        </div>
      `;
      return;
    }
    
    // Stats header
    let statsHTML = `
      <div class="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
        <div class="bg-indigo-50 border border-indigo-200 rounded-lg p-4 text-center">
          <div class="text-2xl font-bold text-indigo-700">${count}</div>
          <div class="text-xs text-indigo-600">Enregistrements</div>
        </div>
        <div class="bg-green-50 border border-green-200 rounded-lg p-4 text-center">
          <div class="text-2xl font-bold text-green-700">${type}</div>
          <div class="text-xs text-green-600">Type</div>
        </div>
        <div class="bg-blue-50 border border-blue-200 rounded-lg p-4 text-center">
          <div class="text-lg font-bold text-blue-700">${date || 'N/A'}</div>
          <div class="text-xs text-blue-600">Date</div>
        </div>
        <div class="bg-purple-50 border border-purple-200 rounded-lg p-4 text-center">
          <div class="text-sm font-bold text-purple-700">${source}</div>
          <div class="text-xs text-purple-600">Source</div>
        </div>
      </div>
    `;
    
    // Message si vide (mais pas pour LocalStorage qui affiche toutes les clés)
    if (count === 0 && type !== 'LocalStorage') {
      // Si le message commence par ✅, afficher en vert (c'est normal), sinon en jaune (attention)
      const isPositiveMessage = message && message.startsWith('✅');
      const bgColor = isPositiveMessage ? 'green' : 'yellow';
      const icon = isPositiveMessage ? 'fa-check-circle' : 'fa-inbox';
      const title = isPositiveMessage ? 'Système OK' : 'Aucune donnée';
      
      container.innerHTML = statsHTML + `
        <div class="bg-${bgColor}-50 border border-${bgColor}-200 rounded-lg p-6 text-center">
          <i class="fas ${icon} text-${bgColor}-500 text-4xl mb-3"></i>
          <h3 class="font-bold text-${bgColor}-800 mb-2">${title}</h3>
          <p class="text-${bgColor}-600">${message || 'Cette base ne contient pas de données pour la date sélectionnée'}</p>
        </div>
      `;
      return;
    }
    
    // Pour LocalStorage sans données de production mais avec des clés
    if (count === 0 && type === 'LocalStorage' && allKeys && allKeys.length > 0) {
      // On continue pour afficher les clés
    }
    
    // Affichage spécial pour LocalStorage - toutes les clés
    let otherDataHTML = '';
    if (type === 'LocalStorage' && allKeys && allKeys.length > 0) {
      otherDataHTML = `
        <div class="bg-gray-50 border border-gray-200 rounded-lg p-4 mb-4">
          <h4 class="font-semibold text-gray-700 mb-3">
            <i class="fas fa-key mr-2"></i>Toutes les clés LocalStorage (${totalKeys || allKeys.length})
          </h4>
          <div class="overflow-x-auto">
            <table style="width: 100%; border-collapse: collapse; font-size: 13px;">
              <thead>
                <tr style="background: #E5E7EB;">
                  <th style="padding: 8px; text-align: left; border-bottom: 2px solid #D1D5DB;">Clé</th>
                  <th style="padding: 8px; text-align: center; border-bottom: 2px solid #D1D5DB;">Type</th>
                  <th style="padding: 8px; text-align: right; border-bottom: 2px solid #D1D5DB;">Taille</th>
                  <th style="padding: 8px; text-align: right; border-bottom: 2px solid #D1D5DB;">Données</th>
                </tr>
              </thead>
              <tbody>
                ${allKeys.map((item, i) => `
                  <tr style="background: ${i % 2 === 0 ? 'white' : '#F9FAFB'}; ${item.isCurrentDate ? 'border-left: 3px solid #10B981;' : ''}">
                    <td style="padding: 8px; border-bottom: 1px solid #E5E7EB; font-family: monospace; font-size: 12px; max-width: 300px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;" title="${item.key}">
                      ${item.key}
                      ${item.isCurrentDate ? '<span style="background: #D1FAE5; color: #065F46; padding: 2px 6px; border-radius: 4px; font-size: 10px; margin-left: 8px;">Aujourd\'hui</span>' : ''}
                    </td>
                    <td style="padding: 8px; border-bottom: 1px solid #E5E7EB; text-align: center;">
                      <span style="background: ${item.type === 'production' ? '#DBEAFE' : '#F3E8FF'}; color: ${item.type === 'production' ? '#1E40AF' : '#6B21A8'}; padding: 2px 8px; border-radius: 12px; font-size: 11px;">
                        ${item.type === 'production' ? '📊 Production' : '⚙️ Config'}
                      </span>
                    </td>
                    <td style="padding: 8px; border-bottom: 1px solid #E5E7EB; text-align: right; color: #6B7280;">
                      ${item.size > 1024 ? Math.round(item.size / 1024) + ' KB' : item.size + ' B'}
                    </td>
                    <td style="padding: 8px; border-bottom: 1px solid #E5E7EB; text-align: right; font-weight: ${item.dataCount > 0 ? '600' : '400'}; color: ${item.dataCount > 0 ? '#059669' : '#9CA3AF'};">
                      ${item.dataCount > 0 ? item.dataCount + ' lignes' : (item.value ? item.value.substring(0, 20) + '...' : '-')}
                    </td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        </div>
      `;
    } else if (otherData && Object.keys(otherData).length > 0) {
      // Fallback pour autres types
      otherDataHTML = `
        <div class="bg-gray-50 border border-gray-200 rounded-lg p-4 mb-4">
          <h4 class="font-semibold text-gray-700 mb-2">
            <i class="fas fa-cog mr-2"></i>Paramètres stockés
          </h4>
          <div class="grid grid-cols-2 gap-2 text-sm">
            ${Object.entries(otherData).slice(0, 20).map(([key, value]) => `
              <div class="flex justify-between bg-white p-2 rounded">
                <span class="text-gray-600">${key}:</span>
                <span class="font-mono text-gray-800">${String(value).substring(0, 30)}</span>
              </div>
            `).join('')}
          </div>
        </div>
      `;
    }
    
    // Tableau des données
    let tableHTML = '';
    if (type === 'IndexedDB') {
      // Affichage spécial pour les snapshots
      tableHTML = this.renderSnapshotsTable(records);
    } else if (type === 'SessionStorage') {
      // Affichage spécial pour SessionStorage (clé-valeur)
      tableHTML = this.renderKeyValueTable(records);
    } else if (type === 'production_comments') {
      // Affichage spécial pour production_comments
      tableHTML = this.renderCommentsTable(records);
    } else if (type === 'downtime_justifications') {
      // 🔧 v10.3.2: Affichage spécial pour downtime_justifications
      tableHTML = this.renderDowntimeJustificationsTable(records);
    } else {
      // Affichage standard pour D1/D2/LocalStorage
      tableHTML = this.renderProductionTable(records);
    }
    
    container.innerHTML = statsHTML + otherDataHTML + tableHTML;
  }
  
  /**
   * 📋 Rendre le tableau de production (D1/D2/LocalStorage)
   * 🆕 v9.9.2: Ajouter colonne Date pour voir toutes les dates
   */
  renderProductionTable(records) {
    if (!records || records.length === 0) return '';
    
    return `
      <div class="overflow-x-auto">
        <table class="min-w-full bg-white border border-gray-200 rounded-lg overflow-hidden">
          <thead class="bg-gray-100">
            <tr>
              <th class="px-4 py-3 text-left text-xs font-semibold text-gray-600 uppercase">Date</th>
              <th class="px-4 py-3 text-left text-xs font-semibold text-gray-600 uppercase">Heure</th>
              <th class="px-4 py-3 text-left text-xs font-semibold text-gray-600 uppercase">Équipe</th>
              <th class="px-4 py-3 text-right text-xs font-semibold text-gray-600 uppercase">Produit</th>
              <th class="px-4 py-3 text-right text-xs font-semibold text-gray-600 uppercase">Conforme</th>
              <th class="px-4 py-3 text-right text-xs font-semibold text-gray-600 uppercase">Arrêt (min)</th>
              <th class="px-4 py-3 text-left text-xs font-semibold text-gray-600 uppercase">Commentaire</th>
              <th class="px-4 py-3 text-left text-xs font-semibold text-gray-600 uppercase">Modifié</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-gray-200">
            ${records.map((r, idx) => {
              // 🆕 v9.9.2: Extraire la date formatée (YYYY-MM-DD ou format local)
              const dateFormatted = r.date ? new Date(r.date).toLocaleDateString('fr-FR') : '-';
              return `
              <tr class="${idx % 2 === 0 ? 'bg-white' : 'bg-gray-50'} hover:bg-indigo-50 transition-colors">
                <td class="px-4 py-3 text-sm font-semibold text-gray-800">${dateFormatted}</td>
                <td class="px-4 py-3 text-sm font-medium text-gray-900">${r.hour || '-'}</td>
                <td class="px-4 py-3 text-sm text-gray-700">
                  <span class="px-2 py-1 bg-blue-100 text-blue-800 rounded-full text-xs">T${r.team_number || r.team || '-'}</span>
                </td>
                <td class="px-4 py-3 text-sm text-right font-semibold ${this.getQuantityColor(r.quantity_produced)}">${r.quantity_produced ?? '-'}</td>
                <td class="px-4 py-3 text-sm text-right font-semibold ${this.getQuantityColor(r.quantity_compliant)}">${r.quantity_compliant ?? '-'}</td>
                <td class="px-4 py-3 text-sm text-right ${r.downtime_minutes > 0 ? 'text-red-600 font-semibold' : 'text-gray-500'}">${r.downtime_minutes ?? '-'}</td>
                <td class="px-4 py-3 text-sm text-gray-600 max-w-xs truncate" title="${r.operator_comment || ''}">${r.operator_comment || '-'}</td>
                <td class="px-4 py-3 text-xs text-gray-400">${r.updated_at ? new Date(r.updated_at).toLocaleTimeString('fr-FR') : '-'}</td>
              </tr>
              `;
            }).join('')}
          </tbody>
        </table>
      </div>
    `;
  }
  
  /**
   * 🚨 Rendre le tableau des justifications d'arrêts
   * 🔧 v10.3.2: Table downtime_justifications
   */
  renderDowntimeJustificationsTable(records) {
    if (!records || records.length === 0) {
      return `
        <div class="bg-yellow-50 border border-yellow-200 rounded-lg p-6 text-center">
          <i class="fas fa-stop-circle text-yellow-500 text-4xl mb-3"></i>
          <h3 class="font-bold text-yellow-800 mb-2">Aucun arrêt justifié</h3>
          <p class="text-yellow-600">Aucune justification d'arrêt trouvée pour cette date</p>
        </div>
      `;
    }
    
    return `
      <div class="overflow-x-auto">
        <table class="min-w-full bg-white border border-gray-200 rounded-lg overflow-hidden">
          <thead class="bg-gradient-to-r from-red-100 to-orange-100">
            <tr>
              <th class="px-4 py-3 text-left text-xs font-semibold text-gray-700 uppercase">Date</th>
              <th class="px-4 py-3 text-left text-xs font-semibold text-gray-700 uppercase">Créneau Horaire</th>
              <th class="px-4 py-3 text-left text-xs font-semibold text-gray-700 uppercase">Équipe</th>
              <th class="px-4 py-3 text-left text-xs font-semibold text-gray-700 uppercase">Durée</th>
              <th class="px-4 py-3 text-left text-xs font-semibold text-gray-700 uppercase">Type</th>
              <th class="px-4 py-3 text-left text-xs font-semibold text-gray-700 uppercase">Justifications</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-gray-200">
            ${records.map((r, idx) => {
              const dateFormatted = r.production_date ? new Date(r.production_date).toLocaleDateString('fr-FR') : '-';
              // 🔧 v10.3.2: Structure API PLATE (pas de tableau justifications imbriqué)
              const durationMinutes = r.duration_minutes || 0;
              const reason = r.reason || 'N/A';
              const category = r.category || '';
              const isPlanned = r.type === 'planned';
              const typeLabel = isPlanned ? 'Planifié' : 'Non planifié';
              const typeColor = isPlanned ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800';
              const typeIcon = isPlanned ? 'fa-calendar-check' : 'fa-exclamation-circle';
              const typeIconColor = isPlanned ? 'green' : 'red';
              
              return `
              <tr class="${idx % 2 === 0 ? 'bg-white' : 'bg-gray-50'} hover:bg-orange-50 transition-colors">
                <td class="px-4 py-3 text-sm font-semibold text-gray-800">${dateFormatted}</td>
                <td class="px-4 py-3 text-sm font-medium text-orange-600">${r.hour || '-'}</td>
                <td class="px-4 py-3 text-sm text-gray-700">
                  <span class="px-2 py-1 bg-blue-100 text-blue-800 rounded-full text-xs font-semibold">T${r.team_number || '-'}</span>
                </td>
                <td class="px-4 py-3 text-sm font-bold text-gray-900">${durationMinutes} min</td>
                <td class="px-4 py-3 text-sm">
                  <span class="px-2 py-1 ${typeColor} rounded-full text-xs font-semibold">${typeLabel}</span>
                </td>
                <td class="px-4 py-3 text-sm text-gray-700">
                  <div class="flex items-start gap-2">
                    <i class="fas ${typeIcon} text-${typeIconColor}-500 text-xs mt-1"></i>
                    <div class="flex-1">
                      <div class="font-semibold text-gray-800">${category}</div>
                      <div class="text-xs text-gray-600">${reason}</div>
                    </div>
                  </div>
                </td>
              </tr>
              `;
            }).join('')}
          </tbody>
        </table>
      </div>
    `;
  }
  
  /**
   * 💬 Rendre le tableau des commentaires (production_comments)
   * v10.0.5: Affichage spécifique pour la table séparée des commentaires
   */
  renderCommentsTable(records) {
    if (!records || records.length === 0) {
      return `
        <div class="bg-blue-50 border border-blue-200 rounded-lg p-6 text-center">
          <i class="fas fa-comment-slash text-blue-500 text-4xl mb-3"></i>
          <h3 class="font-bold text-blue-800 mb-2">Aucun commentaire</h3>
          <p class="text-blue-600">Aucun commentaire trouvé pour cette date</p>
        </div>
      `;
    }
    
    return `
      <div class="overflow-x-auto">
        <table class="min-w-full bg-white border border-gray-200 rounded-lg overflow-hidden">
          <thead class="bg-gradient-to-r from-indigo-100 to-purple-100">
            <tr>
              <th class="px-4 py-3 text-left text-xs font-semibold text-gray-700 uppercase">Date</th>
              <th class="px-4 py-3 text-left text-xs font-semibold text-gray-700 uppercase">Créneau Horaire</th>
              <th class="px-4 py-3 text-left text-xs font-semibold text-gray-700 uppercase">Équipe</th>
              <th class="px-4 py-3 text-left text-xs font-semibold text-gray-700 uppercase">Commentaire</th>
              <th class="px-4 py-3 text-left text-xs font-semibold text-gray-700 uppercase">Dernière Modification</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-gray-200">
            ${records.map((r, idx) => {
              const dateFormatted = r.production_date ? new Date(r.production_date).toLocaleDateString('fr-FR') : '-';
              const updatedFormatted = r.updated_at ? new Date(r.updated_at).toLocaleString('fr-FR') : '-';
              const commentPreview = r.operator_comment ? (r.operator_comment.length > 80 ? r.operator_comment.substring(0, 80) + '...' : r.operator_comment) : '-';
              const commentEmpty = !r.operator_comment || r.operator_comment.trim() === '';
              
              return `
              <tr class="${idx % 2 === 0 ? 'bg-white' : 'bg-gray-50'} hover:bg-indigo-50 transition-colors">
                <td class="px-4 py-3 text-sm font-semibold text-gray-800">${dateFormatted}</td>
                <td class="px-4 py-3 text-sm font-medium text-indigo-600">${r.hour_slot || '-'}</td>
                <td class="px-4 py-3 text-sm text-gray-700">
                  <span class="px-2 py-1 bg-blue-100 text-blue-800 rounded-full text-xs font-semibold">T${r.team_number || '-'}</span>
                </td>
                <td class="px-4 py-3 text-sm ${commentEmpty ? 'text-gray-400 italic' : 'text-gray-700'}" title="${r.operator_comment || 'Aucun commentaire'}">${commentPreview}</td>
                <td class="px-4 py-3 text-xs text-gray-500">${updatedFormatted}</td>
              </tr>
              `;
            }).join('')}
          </tbody>
        </table>
      </div>
    `;
  }
  
  /**
   * 📸 Rendre le tableau des snapshots (IndexedDB) avec boutons de restauration
   */
  renderSnapshotsTable(snapshots) {
    if (!snapshots || snapshots.length === 0) return '';
    
    // Trier par timestamp décroissant (plus récent en premier)
    const sortedSnapshots = [...snapshots].sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));
    
    return `
      <div class="space-y-4">
        <div class="flex items-center justify-between">
          <h4 class="font-semibold text-gray-700">
            <i class="fas fa-camera mr-2"></i>Snapshots disponibles (${snapshots.length})
          </h4>
          <div class="text-xs text-gray-500 bg-gray-100 px-3 py-1 rounded-full">
            <i class="fas fa-info-circle mr-1"></i>Cliquez sur "Restaurer" pour récupérer les données
          </div>
        </div>
        
        <!-- Alerte d'avertissement -->
        <div class="bg-amber-50 border border-amber-200 rounded-lg p-3 flex items-start gap-3">
          <i class="fas fa-exclamation-triangle text-amber-500 mt-0.5"></i>
          <div class="text-sm text-amber-800">
            <strong>Attention :</strong> La restauration remplacera toutes les données actuelles du tableau par celles du snapshot sélectionné. Cette action est irréversible.
          </div>
        </div>
        
        ${sortedSnapshots.map((snapshot, idx) => {
          const snapshotId = snapshot.id || snapshot.timestamp || idx;
          const dataCount = snapshot.data ? (Array.isArray(snapshot.data) ? snapshot.data.length : 0) : 0;
          const timestamp = snapshot.timestamp ? new Date(snapshot.timestamp) : null;
          const timeAgo = timestamp ? this.getTimeAgo(timestamp.getTime()) : 'Date inconnue';
          const isRecent = timestamp && (Date.now() - timestamp.getTime()) < 30 * 60 * 1000; // < 30 min
          
          return `
          <div class="bg-white border-2 ${isRecent ? 'border-green-200' : 'border-gray-200'} rounded-lg p-4 hover:shadow-lg transition-all">
            <div class="flex items-center justify-between">
              <div class="flex items-center space-x-4">
                <!-- Numéro du snapshot -->
                <div class="flex flex-col items-center">
                  <span class="bg-indigo-600 text-white w-10 h-10 rounded-full flex items-center justify-center font-bold">
                    ${sortedSnapshots.length - idx}
                  </span>
                  ${isRecent ? '<span class="text-xs text-green-600 mt-1">Récent</span>' : ''}
                </div>
                
                <!-- Infos du snapshot -->
                <div>
                  <div class="font-semibold text-gray-900">
                    ${timestamp ? timestamp.toLocaleString('fr-FR', { 
                      weekday: 'short', 
                      day: '2-digit', 
                      month: '2-digit', 
                      hour: '2-digit', 
                      minute: '2-digit' 
                    }) : 'Date inconnue'}
                  </div>
                  <div class="text-sm text-gray-500">
                    <i class="fas fa-clock mr-1"></i>${timeAgo}
                    <span class="mx-2">•</span>
                    <i class="fas fa-table mr-1"></i>${dataCount} lignes
                  </div>
                  ${snapshot.reason ? `
                    <div class="text-xs text-gray-400 mt-1">
                      <i class="fas fa-tag mr-1"></i>${snapshot.reason}
                    </div>
                  ` : ''}
                </div>
              </div>
              
              <!-- Boutons d'action -->
              <div class="flex items-center gap-2">
                <button onclick="window.saveStatusIndicator.previewSnapshot(${snapshotId})"
                        style="padding: 8px 16px; background: #3B82F6; color: white; border: none; border-radius: 6px; cursor: pointer; display: flex; align-items: center; gap: 6px; font-size: 14px;">
                  <i class="fas fa-eye"></i>
                  Aperçu
                </button>
                <button onclick="window.saveStatusIndicator.confirmRestoreSnapshot(${snapshotId}, '${timestamp ? timestamp.toLocaleString('fr-FR') : 'N/A'}')"
                        style="padding: 8px 16px; background: #10B981; color: white; border: none; border-radius: 6px; cursor: pointer; display: flex; align-items: center; gap: 6px; font-size: 14px; font-weight: 600;">
                  <i class="fas fa-undo-alt"></i>
                  Restaurer
                </button>
              </div>
            </div>
          </div>
        `}).join('')}
      </div>
    `;
  }
  
  /**
   * 👁️ Aperçu d'un snapshot
   */
  async previewSnapshot(snapshotId) {
    console.log(`👁️ [v9.8.8] Aperçu snapshot #${snapshotId}`);
    
    try {
      const snapshot = await this.getSnapshotById(snapshotId);
      if (!snapshot || !snapshot.data) {
        alert('❌ Snapshot introuvable ou vide');
        return;
      }
      
      // Créer un modal d'aperçu
      const previewModal = document.createElement('div');
      previewModal.id = 'snapshot-preview-modal';
      previewModal.style.cssText = 'position: fixed; inset: 0; background: rgba(0,0,0,0.7); z-index: 10002; display: flex; align-items: center; justify-content: center; padding: 20px;';
      
      const data = Array.isArray(snapshot.data) ? snapshot.data : [];
      const timestamp = snapshot.timestamp ? new Date(snapshot.timestamp).toLocaleString('fr-FR') : 'N/A';
      
      previewModal.innerHTML = `
        <div style="background: white; border-radius: 16px; max-width: 900px; width: 100%; max-height: 80vh; overflow: hidden; box-shadow: 0 25px 50px rgba(0,0,0,0.3);">
          <div style="background: linear-gradient(135deg, #3B82F6, #8B5CF6); color: white; padding: 20px; display: flex; justify-content: space-between; align-items: center;">
            <div>
              <h3 style="margin: 0; font-size: 18px; font-weight: bold;">
                <i class="fas fa-eye" style="margin-right: 10px;"></i>Aperçu du Snapshot
              </h3>
              <p style="margin: 5px 0 0 0; font-size: 14px; opacity: 0.9;">${timestamp} - ${data.length} lignes</p>
            </div>
            <button onclick="document.getElementById('snapshot-preview-modal').remove()" 
                    style="background: rgba(255,255,255,0.2); border: none; color: white; width: 36px; height: 36px; border-radius: 8px; cursor: pointer; font-size: 18px;">
              <i class="fas fa-times"></i>
            </button>
          </div>
          <div style="padding: 20px; max-height: 60vh; overflow-y: auto;">
            <table style="width: 100%; border-collapse: collapse; font-size: 14px;">
              <thead>
                <tr style="background: #F3F4F6;">
                  <th style="padding: 12px; text-align: left; border-bottom: 2px solid #E5E7EB;">Heure</th>
                  <th style="padding: 12px; text-align: center; border-bottom: 2px solid #E5E7EB;">Équipe</th>
                  <th style="padding: 12px; text-align: right; border-bottom: 2px solid #E5E7EB;">Produit</th>
                  <th style="padding: 12px; text-align: right; border-bottom: 2px solid #E5E7EB;">Conforme</th>
                  <th style="padding: 12px; text-align: right; border-bottom: 2px solid #E5E7EB;">Arrêt</th>
                  <th style="padding: 12px; text-align: left; border-bottom: 2px solid #E5E7EB;">Commentaire</th>
                </tr>
              </thead>
              <tbody>
                ${data.map((row, i) => `
                  <tr style="background: ${i % 2 === 0 ? 'white' : '#F9FAFB'};">
                    <td style="padding: 10px; border-bottom: 1px solid #E5E7EB; font-weight: 500;">${row.hour || '-'}</td>
                    <td style="padding: 10px; border-bottom: 1px solid #E5E7EB; text-align: center;">
                      <span style="background: #DBEAFE; color: #1E40AF; padding: 2px 8px; border-radius: 12px; font-size: 12px;">T${row.team_number || '-'}</span>
                    </td>
                    <td style="padding: 10px; border-bottom: 1px solid #E5E7EB; text-align: right; color: ${row.quantity_produced ? '#059669' : '#9CA3AF'};">${row.quantity_produced ?? '-'}</td>
                    <td style="padding: 10px; border-bottom: 1px solid #E5E7EB; text-align: right; color: ${row.quantity_compliant ? '#059669' : '#9CA3AF'};">${row.quantity_compliant ?? '-'}</td>
                    <td style="padding: 10px; border-bottom: 1px solid #E5E7EB; text-align: right; color: ${row.downtime_minutes > 0 ? '#DC2626' : '#9CA3AF'};">${row.downtime_minutes ?? '-'}</td>
                    <td style="padding: 10px; border-bottom: 1px solid #E5E7EB; color: #6B7280; max-width: 200px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">${row.operator_comment || '-'}</td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
          <div style="padding: 16px 20px; background: #F9FAFB; border-top: 1px solid #E5E7EB; display: flex; justify-content: flex-end; gap: 12px;">
            <button onclick="document.getElementById('snapshot-preview-modal').remove()"
                    style="padding: 10px 20px; background: #6B7280; color: white; border: none; border-radius: 8px; cursor: pointer;">
              Fermer
            </button>
            <button onclick="document.getElementById('snapshot-preview-modal').remove(); window.saveStatusIndicator.confirmRestoreSnapshot(${snapshotId}, '${timestamp}')"
                    style="padding: 10px 20px; background: #10B981; color: white; border: none; border-radius: 8px; cursor: pointer; font-weight: 600;">
              <i class="fas fa-undo-alt" style="margin-right: 8px;"></i>Restaurer ce snapshot
            </button>
          </div>
        </div>
      `;
      
      document.body.appendChild(previewModal);
      
      // Fermer en cliquant en dehors
      previewModal.addEventListener('click', (e) => {
        if (e.target === previewModal) previewModal.remove();
      });
      
    } catch (error) {
      console.error('❌ Erreur aperçu snapshot:', error);
      alert('❌ Erreur lors de l\'aperçu: ' + error.message);
    }
  }
  
  /**
   * ⚠️ Confirmer la restauration d'un snapshot
   */
  confirmRestoreSnapshot(snapshotId, timestamp) {
    console.log(`⚠️ [v9.8.8] Demande restauration snapshot #${snapshotId}`);
    
    const confirmed = confirm(
      `⚠️ RESTAURATION DE DONNÉES\n\n` +
      `Vous allez restaurer le snapshot du:\n${timestamp}\n\n` +
      `Cette action va:\n` +
      `• Remplacer TOUTES les données actuelles du tableau\n` +
      `• Sauvegarder les nouvelles données dans D1\n\n` +
      `Cette action est IRRÉVERSIBLE.\n\n` +
      `Êtes-vous sûr de vouloir continuer ?`
    );
    
    if (confirmed) {
      this.restoreSnapshot(snapshotId);
    }
  }
  
  /**
   * 🔄 Restaurer un snapshot
   */
  async restoreSnapshot(snapshotId) {
    console.log(`🔄 [v9.8.8] Restauration snapshot #${snapshotId}...`);
    
    try {
      // Afficher un loader
      this.showRestoreLoader();
      
      // Récupérer le snapshot
      const snapshot = await this.getSnapshotById(snapshotId);
      if (!snapshot || !snapshot.data) {
        throw new Error('Snapshot introuvable ou vide');
      }
      
      const data = Array.isArray(snapshot.data) ? snapshot.data : [];
      console.log(`📦 [v9.8.8] Snapshot contient ${data.length} lignes`);
      
      // Utiliser le système de récupération du 4-layer si disponible
      if (window.fourLayerSaveSystem?.recoverFromLayer4) {
        await window.fourLayerSaveSystem.recoverFromLayer4(snapshotId);
      } else {
        // Fallback: restauration manuelle
        await this.manualRestore(data);
      }
      
      // Fermer le loader et le modal
      this.hideRestoreLoader();
      document.getElementById('database-data-modal')?.classList.add('hidden');
      
      // Notification de succès
      this.showToast('success', `✅ Restauration réussie ! ${data.length} lignes restaurées.`);
      
      // Recharger les données de production
      if (window.productionDashboard?.loadProductionData) {
        setTimeout(() => {
          window.productionDashboard.loadProductionData();
        }, 1000);
      }
      
    } catch (error) {
      console.error('❌ Erreur restauration:', error);
      this.hideRestoreLoader();
      alert('❌ Erreur lors de la restauration: ' + error.message);
    }
  }
  
  /**
   * 🔧 Restauration manuelle des données
   */
  async manualRestore(data) {
    console.log(`🔧 [v9.8.8] Restauration manuelle de ${data.length} lignes...`);
    
    for (const row of data) {
      try {
        // Sauvegarder chaque ligne via l'API
        const response = await fetch('/api/production/ensure', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            date: row.production_date || row.date,
            hour: row.hour,
            team_number: row.team_number,
            quantity_produced: row.quantity_produced,
            quantity_compliant: row.quantity_compliant,
            downtime_minutes: row.downtime_minutes || 0,
            operator_comment: row.operator_comment || ''
          })
        });
        
        if (!response.ok) {
          console.warn(`⚠️ Erreur sauvegarde ligne ${row.hour}:`, await response.text());
        }
      } catch (err) {
        console.error(`❌ Erreur ligne ${row.hour}:`, err);
      }
    }
    
    console.log(`✅ [v9.8.8] Restauration manuelle terminée`);
  }
  
  /**
   * 📦 Récupérer un snapshot par ID
   */
  async getSnapshotById(snapshotId) {
    return new Promise((resolve, reject) => {
      const request = indexedDB.open('ProductionBackups', 1);
      
      request.onerror = () => reject(new Error('Erreur ouverture IndexedDB'));
      
      request.onsuccess = (event) => {
        const db = event.target.result;
        
        if (!db.objectStoreNames.contains('snapshots')) {
          reject(new Error('Store snapshots non trouvé'));
          return;
        }
        
        const transaction = db.transaction(['snapshots'], 'readonly');
        const store = transaction.objectStore('snapshots');
        const getRequest = store.get(snapshotId);
        
        getRequest.onsuccess = () => resolve(getRequest.result);
        getRequest.onerror = () => reject(new Error('Erreur lecture snapshot'));
      };
    });
  }
  
  /**
   * ⏳ Afficher le loader de restauration
   */
  showRestoreLoader() {
    const loader = document.createElement('div');
    loader.id = 'restore-loader';
    loader.style.cssText = 'position: fixed; inset: 0; background: rgba(0,0,0,0.8); z-index: 10003; display: flex; flex-direction: column; align-items: center; justify-content: center; color: white;';
    loader.innerHTML = `
      <div style="text-align: center;">
        <i class="fas fa-spinner fa-spin" style="font-size: 48px; margin-bottom: 20px;"></i>
        <h3 style="font-size: 24px; margin: 0 0 10px 0;">Restauration en cours...</h3>
        <p style="opacity: 0.8;">Veuillez patienter, ne fermez pas cette page.</p>
      </div>
    `;
    document.body.appendChild(loader);
  }
  
  /**
   * ⏳ Masquer le loader de restauration
   */
  hideRestoreLoader() {
    document.getElementById('restore-loader')?.remove();
  }
  
  /**
   * 🔑 Rendre le tableau clé-valeur (SessionStorage)
   */
  renderKeyValueTable(records) {
    if (!records || records.length === 0) return '';
    
    return `
      <div class="overflow-x-auto">
        <table class="min-w-full bg-white border border-gray-200 rounded-lg overflow-hidden">
          <thead class="bg-gray-100">
            <tr>
              <th class="px-4 py-3 text-left text-xs font-semibold text-gray-600 uppercase">Clé</th>
              <th class="px-4 py-3 text-left text-xs font-semibold text-gray-600 uppercase">Valeur</th>
              <th class="px-4 py-3 text-center text-xs font-semibold text-gray-600 uppercase">Type</th>
              <th class="px-4 py-3 text-right text-xs font-semibold text-gray-600 uppercase">Taille</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-gray-200">
            ${records.map((r, idx) => `
              <tr class="${idx % 2 === 0 ? 'bg-white' : 'bg-gray-50'} hover:bg-indigo-50 transition-colors">
                <td class="px-4 py-3 text-sm font-medium text-gray-900 font-mono">${r.key || '-'}</td>
                <td class="px-4 py-3 text-sm text-gray-700 max-w-md truncate" title="${String(r.value || '').replace(/"/g, '&quot;')}">${r.value || '-'}</td>
                <td class="px-4 py-3 text-sm text-center">
                  <span class="px-2 py-1 bg-blue-100 text-blue-800 rounded-full text-xs">${r.type || '-'}</span>
                </td>
                <td class="px-4 py-3 text-sm text-right text-gray-500">${r.size ? r.size + ' chars' : '-'}</td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
    `;
  }
  
  /**
   * 🎨 Obtenir la couleur selon la quantité
   */
  getQuantityColor(value) {
    if (value === null || value === undefined || value === '') return 'text-gray-400';
    if (value === 0) return 'text-orange-500';
    if (value > 0) return 'text-green-600';
    return 'text-gray-600';
  }
  
  /**
   * 🔍 v10.2.10 DRILL-DOWN: Afficher les détails complets d'une entrée d'audit
   * Charge les métadonnées complètes depuis /api/history/audit/entry/:id
   */
  async showAuditDetails(auditId) {
    try {
      // Supprimer tout modal existant pour éviter les conflits
      const existingModal = document.getElementById('auditDetailsModal');
      if (existingModal) {
        existingModal.remove();
      }
      
      // ⚡ SOLUTION ULTIME: Créer un portail au niveau racine avec z-index MAXIMUM
      const modalOverlay = document.createElement('div');
      modalOverlay.id = 'auditDetailsModal';
      
      // 🔥 FORCE MAXIMALE: z-index 2147483647 (valeur max CSS) avec !important
      modalOverlay.style.cssText = `
        position: fixed !important;
        top: 0 !important;
        left: 0 !important;
        right: 0 !important;
        bottom: 0 !important;
        z-index: 2147483647 !important;
        display: flex !important;
        align-items: center !important;
        justify-content: center !important;
        background-color: rgba(0, 0, 0, 0.75) !important;
        backdrop-filter: blur(4px) !important;
        padding: 1rem !important;
      `;
      
      modalOverlay.innerHTML = `
        <div class="bg-white rounded-lg shadow-2xl max-w-4xl w-full max-h-[90vh] overflow-y-auto" 
             style="position: relative !important; z-index: 2147483647 !important;">
          <div class="p-6 text-center">
            <i class="fas fa-spinner fa-spin text-4xl text-blue-500 mb-4"></i>
            <p class="text-gray-600">Chargement des détails de l'audit #${auditId}...</p>
          </div>
        </div>
      `;
      
      // 📌 IMPORTANT: Ajouter DIRECTEMENT au body (niveau racine absolu)
      document.body.appendChild(modalOverlay);
      
      // 🔒 Bloquer le scroll du body pendant que le modal est ouvert
      document.body.style.overflow = 'hidden';
      
      // 🎯 Forcer le modal au premier plan après ajout
      setTimeout(() => {
        modalOverlay.style.zIndex = '2147483647';
      }, 0);
      
      // 🧹 Fonction de fermeture propre (débloquer scroll + supprimer modal)
      window.closeAuditDetailsModal = () => {
        const modal = document.getElementById('auditDetailsModal');
        if (modal) {
          modal.remove();
        }
        document.body.style.overflow = '';
      };
      
      // 🖱️ Fermer le modal si on clique sur le backdrop (pas sur le contenu)
      modalOverlay.addEventListener('click', (e) => {
        if (e.target === modalOverlay) {
          window.closeAuditDetailsModal();
        }
      });
      
      // Charger les détails complets depuis l'API
      const response = await fetch(`/api/history/audit/entry/${auditId}`);
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }
      
      const data = await response.json();
      if (!data.success) {
        throw new Error('Erreur chargement détails audit');
      }
      
      const entry = data.entry;
      const integrity = data.integrity;
      const debug = data.debug;
      
      // Parser old_value et new_value si c'est du JSON
      let oldValueDisplay = entry.old_value || '<em class="text-gray-400">vide</em>';
      let newValueDisplay = entry.new_value || '<em class="text-gray-400">vide</em>';
      
      try {
        const oldObj = entry.old_value ? JSON.parse(entry.old_value) : null;
        if (oldObj) {
          oldValueDisplay = `<pre class="text-xs bg-gray-50 p-2 rounded overflow-x-auto">${JSON.stringify(oldObj, null, 2)}</pre>`;
        }
      } catch (e) {
        // Garder le texte brut
      }
      
      try {
        const newObj = entry.new_value ? JSON.parse(entry.new_value) : null;
        if (newObj) {
          newValueDisplay = `<pre class="text-xs bg-gray-50 p-2 rounded overflow-x-auto">${JSON.stringify(newObj, null, 2)}</pre>`;
        }
      } catch (e) {
        // Garder le texte brut
      }
      
      // Badge couleur selon action
      const actionBadge = entry.action_type === 'UPDATE' ? 'bg-blue-100 text-blue-800' :
                          entry.action_type === 'JUSTIFICATION' ? 'bg-yellow-100 text-yellow-800' :
                          entry.action_type === 'ROLLBACK' ? 'bg-red-100 text-red-800' :
                          entry.action_type === 'CRON_SYNC' ? 'bg-green-100 text-green-800' :
                          'bg-gray-100 text-gray-800';
      
      // Afficher le contenu détaillé avec animation et z-index MAXIMUM absolu
      modalOverlay.innerHTML = `
        <div class="bg-white rounded-lg shadow-2xl max-w-4xl w-full max-h-[90vh] overflow-y-auto transform transition-all duration-300 scale-100 opacity-100" 
             style="position: relative !important; z-index: 2147483647 !important; pointer-events: auto !important;">
          <!-- Header -->
          <div class="bg-gradient-to-r from-purple-600 to-blue-600 text-white p-6 sticky top-0 z-10 rounded-t-lg">
            <div class="flex justify-between items-start">
              <div>
                <h3 class="text-2xl font-bold mb-2">
                  <i class="fas fa-file-alt mr-2"></i>
                  Détails Audit #${entry.id}
                </h3>
                <div class="flex gap-2 items-center">
                  <span class="${actionBadge} px-3 py-1 rounded-full text-sm font-semibold">
                    ${entry.action_type}
                  </span>
                  <span class="bg-white bg-opacity-20 px-3 py-1 rounded-full text-sm">
                    Séquence #${entry.sequence_number}
                  </span>
                </div>
              </div>
              <button onclick="window.closeAuditDetailsModal()" 
                      class="text-white hover:bg-white hover:bg-opacity-20 rounded-full w-10 h-10 flex items-center justify-center transition-all">
                <i class="fas fa-times text-xl"></i>
              </button>
            </div>
          </div>
          
          <!-- Corps du modal -->
          <div class="p-6 space-y-6">
            <!-- Informations principales -->
            <div class="grid grid-cols-2 md:grid-cols-3 gap-4">
              <div class="bg-blue-50 border border-blue-200 rounded-lg p-4">
                <div class="text-xs text-blue-600 mb-1">📅 Date Production</div>
                <div class="font-bold text-blue-800">${entry.production_date || 'N/A'}</div>
              </div>
              <div class="bg-green-50 border border-green-200 rounded-lg p-4">
                <div class="text-xs text-green-600 mb-1">🕐 Heure</div>
                <div class="font-bold text-green-800">${entry.hour || 'N/A'}</div>
              </div>
              <div class="bg-purple-50 border border-purple-200 rounded-lg p-4">
                <div class="text-xs text-purple-600 mb-1">👥 Équipe</div>
                <div class="font-bold text-purple-800">T${entry.team_number}</div>
              </div>
              <div class="bg-orange-50 border border-orange-200 rounded-lg p-4">
                <div class="text-xs text-orange-600 mb-1">📝 Champ Modifié</div>
                <div class="font-bold text-orange-800">${entry.field_name || 'N/A'}</div>
              </div>
              <div class="bg-indigo-50 border border-indigo-200 rounded-lg p-4">
                <div class="text-xs text-indigo-600 mb-1">👤 Opérateur</div>
                <div class="font-bold text-indigo-800 text-sm">${entry.operator_id || entry.operator_name || 'Inconnu'}</div>
              </div>
              <div class="bg-pink-50 border border-pink-200 rounded-lg p-4">
                <div class="text-xs text-pink-600 mb-1">🕒 Timestamp</div>
                <div class="font-bold text-pink-800 text-xs">${entry.timestamp}</div>
              </div>
            </div>
            
            <!-- Valeurs Avant/Après -->
            <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div class="border border-red-200 rounded-lg p-4 bg-red-50">
                <h4 class="font-bold text-red-800 mb-2 flex items-center gap-2">
                  <i class="fas fa-arrow-left"></i>
                  Ancienne Valeur
                </h4>
                <div class="text-sm text-gray-700">
                  ${oldValueDisplay}
                </div>
              </div>
              <div class="border border-green-200 rounded-lg p-4 bg-green-50">
                <h4 class="font-bold text-green-800 mb-2 flex items-center gap-2">
                  <i class="fas fa-arrow-right"></i>
                  Nouvelle Valeur
                </h4>
                <div class="text-sm text-gray-700">
                  ${newValueDisplay}
                </div>
              </div>
            </div>
            
            <!-- Métadonnées Techniques -->
            <div class="bg-gray-50 border border-gray-200 rounded-lg p-4">
              <h4 class="font-bold text-gray-800 mb-3 flex items-center gap-2">
                <i class="fas fa-cogs"></i>
                Métadonnées Techniques
              </h4>
              <div class="grid grid-cols-1 md:grid-cols-2 gap-3 text-sm">
                <div>
                  <span class="text-gray-600">Session ID:</span>
                  <span class="font-mono text-gray-800 ml-2">${entry.session_id || 'N/A'}</span>
                </div>
                <div>
                  <span class="text-gray-600">IP Address:</span>
                  <span class="font-mono text-gray-800 ml-2">${entry.ip_address || 'N/A'}</span>
                </div>
                <div class="md:col-span-2">
                  <span class="text-gray-600">User Agent:</span>
                  <span class="font-mono text-xs text-gray-800 ml-2 block mt-1">${entry.user_agent || 'N/A'}</span>
                </div>
                <div>
                  <span class="text-gray-600">Workstation:</span>
                  <span class="font-mono text-gray-800 ml-2">${entry.workstation || 'N/A'}</span>
                </div>
                <div>
                  <span class="text-gray-600">Client Timestamp:</span>
                  <span class="font-mono text-gray-800 ml-2">${entry.client_timestamp || 'N/A'}</span>
                </div>
              </div>
            </div>
            
            <!-- Intégrité Blockchain -->
            <div class="bg-purple-50 border border-purple-300 rounded-lg p-4">
              <h4 class="font-bold text-purple-800 mb-3 flex items-center gap-2">
                <i class="fas fa-lock"></i>
                Intégrité Blockchain
              </h4>
              <div class="space-y-2 text-sm">
                <div class="flex items-center gap-2">
                  <span class="text-purple-600">Hash d'entrée:</span>
                  <code class="bg-purple-100 px-2 py-1 rounded text-xs font-mono flex-1">${entry.entry_hash}</code>
                  ${debug.hash_matches ? 
                    '<span class="text-green-600"><i class="fas fa-check-circle"></i> Vérifié</span>' : 
                    '<span class="text-red-600"><i class="fas fa-exclamation-triangle"></i> Corrompu</span>'}
                </div>
                <div class="flex items-center gap-2">
                  <span class="text-purple-600">Hash précédent:</span>
                  <code class="bg-purple-100 px-2 py-1 rounded text-xs font-mono flex-1">${entry.previous_hash}</code>
                </div>
                <div class="text-xs text-purple-700 mt-2 bg-purple-100 p-2 rounded">
                  <i class="fas fa-info-circle mr-1"></i>
                  Cette entrée fait partie d'une chaîne immuable et vérifiable (Blockchain-like)
                </div>
              </div>
            </div>
            
            <!-- Raison du changement -->
            ${entry.change_reason ? `
              <div class="bg-yellow-50 border border-yellow-200 rounded-lg p-4">
                <h4 class="font-bold text-yellow-800 mb-2 flex items-center gap-2">
                  <i class="fas fa-comment"></i>
                  Raison du Changement
                </h4>
                <p class="text-sm text-gray-700">${entry.change_reason}</p>
              </div>
            ` : ''}
            
            <!-- Bouton fermer -->
            <div class="flex justify-end pt-4 border-t">
              <button onclick="window.closeAuditDetailsModal()" 
                      class="px-6 py-2 bg-gray-500 text-white rounded-lg hover:bg-gray-600 transition-all">
                <i class="fas fa-times mr-2"></i>
                Fermer
              </button>
            </div>
          </div>
        </div>
      `;
      
    } catch (error) {
      console.error('❌ Erreur chargement détails audit:', error);
      
      const modalOverlay = document.getElementById('auditDetailsModal');
      if (modalOverlay) {
        modalOverlay.innerHTML = `
          <div class="bg-white rounded-lg shadow-2xl max-w-md w-full p-6" style="position: relative !important; z-index: 2147483647 !important; pointer-events: auto !important;">
            <div class="text-center">
              <i class="fas fa-exclamation-triangle text-5xl text-red-500 mb-4"></i>
              <h3 class="text-xl font-bold text-gray-800 mb-2">Erreur</h3>
              <p class="text-gray-600 mb-4">${error.message}</p>
              <button onclick="window.closeAuditDetailsModal()" 
                      class="px-4 py-2 bg-red-500 text-white rounded hover:bg-red-600">
                Fermer
              </button>
            </div>
          </div>
        `;
      }
    }
  }
}

// Exporter pour utilisation globale
window.SaveStatusIndicator = SaveStatusIndicator;
// 🔇 v2.9.17: Log désactivé pour console propre
if (window.CONFIG?.DEBUG) {
  console.log('[SaveStatusIndicator] ✅ Classe chargée');
}
