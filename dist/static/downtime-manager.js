// ====================================================================
// GESTIONNAIRE DE TEMPS D'ARRÊT INTELLIGENT ET INDÉPENDANT
// Créé le 2025-10-08 pour la gestion autonome des temps d'arrêt
// ====================================================================

console.log('⏰ Chargement du Gestionnaire de Temps d\'Arrêt Intelligent...');

// CLASSE PRINCIPALE POUR LA GESTION DES TEMPS D'ARRÊT
class DowntimeManager {
  constructor() {
    this.currentProduction = 0;
    this.theoreticalRate = 40; // produits par minute
    this.expectedHourlyProduction = 2400; // 40 * 60
    this.downtimeData = this.loadDowntimeData();
    this.isActive = false;
    this.currentSession = null;
    this.justifications = [];
    this.autoCalculationEnabled = true;
    
    console.log('✅ Gestionnaire de Temps d\'Arrêt initialisé');
    this.init();
  }

  // 🚀 INITIALISATION DU GESTIONNAIRE
  init() {
    this.createDowntimeWidget();
    this.bindEvents();
    this.startRealTimeMonitoring();
    this.updateDisplay();
  }

  // 🎨 CRÉATION DU WIDGET TEMPS D'ARRÊT INDÉPENDANT
  createDowntimeWidget() {
    const widgetHTML = `
      <div id="downtimeManagerWidget" class="bg-white/90 backdrop-blur-sm rounded-2xl shadow-xl border border-white/20 overflow-hidden mb-8">
        <!-- EN-TÊTE DU GESTIONNAIRE -->
        <div class="bg-gradient-to-r from-orange-500 to-red-600 text-white p-4">
          <div class="flex items-center justify-between">
            <div class="flex items-center space-x-3">
              <div class="bg-white/20 p-2 rounded-lg backdrop-blur-sm">
                <i class="fas fa-pause-circle text-2xl"></i>
              </div>
              <div>
                <h3 class="text-xl font-bold">Gestionnaire de Temps d'Arrêt</h3>
                <p class="text-orange-100 text-sm">Surveillance et justification en temps réel</p>
              </div>
            </div>
            <div class="flex items-center space-x-2">
              <div id="downtimeStatus" class="w-3 h-3 bg-green-400 rounded-full animate-pulse"></div>
              <span class="text-sm font-medium">Actif</span>
            </div>
          </div>
        </div>

        <!-- PANNEAU PRINCIPAL -->
        <div class="p-6">
          <!-- INDICATEURS TEMPS RÉEL -->
          <div class="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
            <!-- Production Actuelle -->
            <div class="bg-gradient-to-br from-blue-50 to-blue-100 p-4 rounded-xl border border-blue-200">
              <div class="flex items-center justify-between mb-2">
                <i class="fas fa-chart-line text-blue-500 text-lg"></i>
                <span class="text-xs text-blue-600 font-medium">TEMPS RÉEL</span>
              </div>
              <div class="text-2xl font-bold text-blue-700" id="currentProductionDisplay">0</div>
              <div class="text-xs text-blue-600">Produits/Heure Actuel</div>
            </div>

            <!-- Temps d'Arrêt Calculé -->
            <div class="bg-gradient-to-br from-red-50 to-red-100 p-4 rounded-xl border border-red-200">
              <div class="flex items-center justify-between mb-2">
                <i class="fas fa-exclamation-triangle text-red-500 text-lg"></i>
                <span class="text-xs text-red-600 font-medium">AUTO-CALCULÉ</span>
              </div>
              <div class="text-2xl font-bold text-red-700" id="calculatedDowntimeDisplay">0</div>
              <div class="text-xs text-red-600">Minutes d'Arrêt</div>
            </div>

            <!-- Efficacité -->
            <div class="bg-gradient-to-br from-green-50 to-green-100 p-4 rounded-xl border border-green-200">
              <div class="flex items-center justify-between mb-2">
                <i class="fas fa-percentage text-green-500 text-lg"></i>
                <span class="text-xs text-green-600 font-medium">EFFICACITÉ</span>
              </div>
              <div class="text-2xl font-bold text-green-700" id="efficiencyDisplay">0%</div>
              <div class="text-xs text-green-600">Performance</div>
            </div>

            <!-- Arrêts Justifiés -->
            <div class="bg-gradient-to-br from-purple-50 to-purple-100 p-4 rounded-xl border border-purple-200">
              <div class="flex items-center justify-between mb-2">
                <i class="fas fa-check-circle text-purple-500 text-lg"></i>
                <span class="text-xs text-purple-600 font-medium">JUSTIFIÉS</span>
              </div>
              <div class="text-2xl font-bold text-purple-700" id="justifiedDowntimeDisplay">0</div>
              <div class="text-xs text-purple-600">Minutes Expliquées</div>
            </div>
          </div>

          <!-- SECTION SAISIE ET JUSTIFICATION -->
          <div class="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <!-- PANNEAU DE SAISIE PRODUCTION -->
            <div class="bg-gradient-to-br from-slate-50 to-slate-100 p-4 rounded-xl border-2 border-dashed border-slate-300">
              <h4 class="font-semibold text-slate-800 mb-3 flex items-center">
                <i class="fas fa-keyboard text-blue-500 mr-2"></i>
                Saisie Production en Temps Réel
              </h4>
              
              <div class="space-y-3">
                <div class="flex items-center space-x-3">
                  <label class="text-sm font-medium text-slate-700 w-32">Production Horaire:</label>
                  <div class="flex-1 flex">
                    <input type="number" id="manualProductionInput" min="0" max="3000" 
                           class="flex-1 border border-slate-300 rounded-l px-3 py-2 text-sm" 
                           placeholder="Ex: 1800">
                    <span class="bg-slate-100 border border-l-0 border-slate-300 rounded-r px-3 py-2 text-sm text-slate-600">unités/h</span>
                  </div>
                </div>
                
                <div class="flex items-center space-x-2">
                  <input type="checkbox" id="autoCalculationToggle" checked class="rounded text-blue-500">
                  <label class="text-sm text-slate-700">Calcul automatique des temps d'arrêt</label>
                </div>
                
                <button id="updateProductionBtn" class="w-full bg-blue-500 hover:bg-blue-600 text-white py-2 px-4 rounded-lg text-sm font-medium">
                  <i class="fas fa-refresh mr-2"></i>
                  Mettre à Jour Production
                </button>
              </div>
            </div>

            <!-- PANNEAU JUSTIFICATION DES ARRÊTS -->
            <div class="bg-gradient-to-br from-orange-50 to-orange-100 p-4 rounded-xl border-2 border-dashed border-orange-300">
              <h4 class="font-semibold text-orange-800 mb-3 flex items-center">
                <i class="fas fa-clipboard-list text-orange-500 mr-2"></i>
                Justification des Arrêts
              </h4>
              
              <div class="space-y-3">
                <div class="flex items-center space-x-3">
                  <label class="text-sm font-medium text-orange-700 w-32">Temps d'Arrêt:</label>
                  <div class="flex-1 flex">
                    <input type="number" id="manualDowntimeInput" min="0" max="60" 
                           class="flex-1 border border-orange-300 rounded-l px-3 py-2 text-sm" 
                           placeholder="Ex: 15">
                    <span class="bg-orange-100 border border-l-0 border-orange-300 rounded-r px-3 py-2 text-sm text-orange-600">min</span>
                  </div>
                </div>
                
                <select id="downtimeReasonSelect" class="w-full border border-orange-300 rounded px-3 py-2 text-sm">
                  <option value="">Sélectionner une cause...</option>
                  <option value="maintenance">🔧 Maintenance Préventive</option>
                  <option value="breakdown">⚠️ Panne Équipement</option>
                  <option value="changeover">🔄 Changement de Lot</option>
                  <option value="quality">🎯 Contrôle Qualité</option>
                  <option value="material">📦 Attente Matières</option>
                  <option value="cleaning">🧹 Nettoyage</option>
                  <option value="break">☕ Pause Réglementaire</option>
                  <option value="other">❓ Autre Cause</option>
                </select>
                
                <textarea id="downtimeCommentInput" placeholder="Commentaire détaillé (optionnel)..." 
                          class="w-full border border-orange-300 rounded px-3 py-2 text-sm resize-none" rows="2"></textarea>
                
                <button id="justifyDowntimeBtn" class="w-full bg-orange-500 hover:bg-orange-600 text-white py-2 px-4 rounded-lg text-sm font-medium">
                  <i class="fas fa-check mr-2"></i>
                  Justifier l'Arrêt
                </button>
              </div>
            </div>
          </div>

          <!-- HISTORIQUE DES JUSTIFICATIONS -->
          <div class="mt-6">
            <div class="flex items-center justify-between mb-3">
              <h4 class="font-semibold text-slate-800 flex items-center">
                <i class="fas fa-history text-slate-500 mr-2"></i>
                Historique des Arrêts Justifiés
              </h4>
              <button id="clearHistoryBtn" class="text-sm text-red-500 hover:text-red-700">
                <i class="fas fa-trash mr-1"></i>
                Effacer
              </button>
            </div>
            
            <div id="downtimeHistoryContainer" class="bg-slate-50 rounded-lg p-3 max-h-40 overflow-y-auto">
              <div class="text-sm text-slate-500 text-center py-4">
                Aucune justification enregistrée
              </div>
            </div>
          </div>

          <!-- ACTIONS RAPIDES -->
          <div class="flex flex-wrap gap-3 mt-6 pt-4 border-t border-slate-200">
            <button id="startDowntimeBtn" class="bg-red-500 hover:bg-red-600 text-white px-4 py-2 rounded-lg text-sm flex items-center gap-2">
              <i class="fas fa-play"></i>
              <span>Démarrer Arrêt</span>
            </button>
            <button id="stopDowntimeBtn" class="bg-green-500 hover:bg-green-600 text-white px-4 py-2 rounded-lg text-sm flex items-center gap-2" disabled>
              <i class="fas fa-stop"></i>
              <span>Arrêter Arrêt</span>
            </button>
            <button id="syncWithTableBtn" class="bg-blue-500 hover:bg-blue-600 text-white px-4 py-2 rounded-lg text-sm flex items-center gap-2">
              <i class="fas fa-sync"></i>
              <span>Sync Tableau</span>
            </button>
            <button id="exportDowntimeBtn" class="bg-purple-500 hover:bg-purple-600 text-white px-4 py-2 rounded-lg text-sm flex items-center gap-2">
              <i class="fas fa-download"></i>
              <span>Exporter</span>
            </button>
          </div>
        </div>
      </div>
    `;

    // Insérer le widget avant les indicateurs principaux
    const indicatorsSection = document.querySelector('.grid.grid-cols-1.md\\:grid-cols-2.xl\\:grid-cols-4.gap-6');
    if (indicatorsSection) {
      indicatorsSection.insertAdjacentHTML('beforebegin', widgetHTML);
      console.log('✅ Widget temps d\'arrêt inséré dans la page');
    }
  }

  // 🔗 LIAISON DES ÉVÉNEMENTS
  bindEvents() {
    // Bouton de mise à jour production
    document.getElementById('updateProductionBtn')?.addEventListener('click', () => {
      this.updateProductionManually();
    });

    // Bouton justification arrêt
    document.getElementById('justifyDowntimeBtn')?.addEventListener('click', () => {
      this.justifyDowntime();
    });

    // Toggle calcul automatique
    document.getElementById('autoCalculationToggle')?.addEventListener('change', (e) => {
      this.autoCalculationEnabled = e.target.checked;
      this.updateDisplay();
    });

    // Boutons de contrôle
    document.getElementById('startDowntimeBtn')?.addEventListener('click', () => {
      this.startDowntimeSession();
    });

    document.getElementById('stopDowntimeBtn')?.addEventListener('click', () => {
      this.stopDowntimeSession();
    });

    document.getElementById('syncWithTableBtn')?.addEventListener('click', () => {
      this.syncWithProductionTable();
    });

    document.getElementById('exportDowntimeBtn')?.addEventListener('click', () => {
      this.exportDowntimeData();
    });

    document.getElementById('clearHistoryBtn')?.addEventListener('click', () => {
      this.clearHistory();
    });

    // Auto-update sur saisie production
    document.getElementById('manualProductionInput')?.addEventListener('input', () => {
      if (this.autoCalculationEnabled) {
        this.calculateDowntimeFromProduction();
      }
    });
  }

  // ⏰ SURVEILLANCE TEMPS RÉEL
  startRealTimeMonitoring() {
    setInterval(() => {
      this.syncWithProductionTable();
      this.updateDisplay();
      this.saveDowntimeData();
    }, 5000); // Toutes les 5 secondes

    console.log('🔄 Surveillance temps réel activée (5s)');
  }

  // 📊 CALCUL AUTOMATIQUE DES TEMPS D'ARRÊT
  calculateDowntimeFromProduction() {
    const actualProduction = this.getCurrentProduction();
    const expectedProduction = this.expectedHourlyProduction;
    
    if (actualProduction < expectedProduction) {
      const lostProduction = expectedProduction - actualProduction;
      const downtimeMinutes = Math.ceil(lostProduction / this.theoreticalRate);
      
      document.getElementById('calculatedDowntimeDisplay').textContent = downtimeMinutes;
      document.getElementById('manualDowntimeInput').value = downtimeMinutes;
    } else {
      document.getElementById('calculatedDowntimeDisplay').textContent = '0';
    }
    
    this.updateEfficiencyDisplay();
  }

  // 📈 RÉCUPÉRATION PRODUCTION ACTUELLE
  getCurrentProduction() {
    // Essayer de récupérer depuis le tableau
    const tableData = this.getProductionFromTable();
    if (tableData.total > 0) {
      this.currentProduction = tableData.total;
      return this.currentProduction;
    }

    // Sinon utiliser la saisie manuelle
    const manualInput = document.getElementById('manualProductionInput');
    if (manualInput && manualInput.value) {
      this.currentProduction = parseInt(manualInput.value) || 0;
      return this.currentProduction;
    }

    return this.currentProduction;
  }

  // 🔄 SYNCHRONISATION AVEC LE TABLEAU DE PRODUCTION
  syncWithProductionTable() {
    try {
      const tableData = this.getProductionFromTable();
      
      if (tableData.total > 0) {
        this.currentProduction = tableData.total;
        
        // Mettre à jour l'affichage
        document.getElementById('currentProductionDisplay').textContent = tableData.total;
        document.getElementById('manualProductionInput').value = tableData.total;
        
        // Recalculer les temps d'arrêt si auto-calculation activée
        if (this.autoCalculationEnabled) {
          this.calculateDowntimeFromProduction();
        }
        
        console.log(`🔄 Sync tableau: ${tableData.total} produits, ${tableData.lines} lignes`);
      }
    } catch (error) {
      console.error('❌ Erreur sync tableau:', error);
    }
  }

  // 📋 RÉCUPÉRATION DES DONNÉES DU TABLEAU
  getProductionFromTable() {
    let total = 0;
    let lines = 0;
    
    try {
      // Récupérer les lignes du tableau principal
      const tableRows = document.querySelectorAll('#mainProductionTable tbody tr');
      
      tableRows.forEach(row => {
        const productionCell = row.querySelector('td:nth-child(3)'); // Colonne Qté Produite
        if (productionCell) {
          const value = parseInt(productionCell.textContent) || 0;
          total += value;
          if (value > 0) lines++;
        }
      });
      
      // Également vérifier les statistiques du tableau
      const tableStatProducts = document.getElementById('tableStatProducts');
      if (tableStatProducts && parseInt(tableStatProducts.textContent) > total) {
        total = parseInt(tableStatProducts.textContent);
      }
      
    } catch (error) {
      console.error('❌ Erreur lecture tableau:', error);
    }
    
    return { total, lines };
  }

  // ✏️ MISE À JOUR MANUELLE PRODUCTION
  updateProductionManually() {
    const productionInput = document.getElementById('manualProductionInput');
    const value = parseInt(productionInput.value) || 0;
    
    if (value >= 0 && value <= 3000) {
      this.currentProduction = value;
      
      if (this.autoCalculationEnabled) {
        this.calculateDowntimeFromProduction();
      }
      
      this.updateDisplay();
      this.showSuccess(`✅ Production mise à jour: ${value} unités/h`);
    } else {
      this.showError('❌ Valeur invalide (0-3000)');
    }
  }

  // 📝 JUSTIFICATION D'UN ARRÊT
  justifyDowntime() {
    const downtimeMinutes = parseInt(document.getElementById('manualDowntimeInput').value) || 0;
    const reason = document.getElementById('downtimeReasonSelect').value;
    const comment = document.getElementById('downtimeCommentInput').value;
    
    if (downtimeMinutes === 0) {
      this.showError('❌ Veuillez indiquer la durée de l\'arrêt');
      return;
    }
    
    if (!reason) {
      this.showError('❌ Veuillez sélectionner une cause d\'arrêt');
      return;
    }
    
    // Créer l'entrée de justification
    const justification = {
      id: Date.now(),
      timestamp: new Date().toLocaleString('fr-FR'),
      duration: downtimeMinutes,
      reason: reason,
      reasonText: document.getElementById('downtimeReasonSelect').selectedOptions[0].text,
      comment: comment,
      production: this.currentProduction
    };
    
    // Ajouter à l'historique
    this.justifications.push(justification);
    
    // Mettre à jour l'affichage
    this.updateJustificationHistory();
    this.updateDisplay();
    
    // Réinitialiser le formulaire
    document.getElementById('manualDowntimeInput').value = '';
    document.getElementById('downtimeReasonSelect').value = '';
    document.getElementById('downtimeCommentInput').value = '';
    
    this.showSuccess(`✅ Arrêt de ${downtimeMinutes} min justifié`);
    this.saveDowntimeData();
  }

  // 📅 MISE À JOUR DE L'HISTORIQUE
  updateJustificationHistory() {
    const container = document.getElementById('downtimeHistoryContainer');
    if (!container) return;
    
    if (this.justifications.length === 0) {
      container.innerHTML = '<div class="text-sm text-slate-500 text-center py-4">Aucune justification enregistrée</div>';
      return;
    }
    
    const historyHTML = this.justifications
      .slice(-10) // Garder seulement les 10 derniers
      .reverse()
      .map(j => `
        <div class="bg-white rounded p-3 mb-2 border-l-4 border-orange-500">
          <div class="flex items-center justify-between mb-1">
            <span class="font-medium text-sm">${j.reasonText}</span>
            <span class="text-xs text-slate-500">${j.timestamp}</span>
          </div>
          <div class="flex items-center justify-between text-xs text-slate-600">
            <span>⏱️ ${j.duration} min</span>
            <span>📊 ${j.production} unités/h</span>
          </div>
          ${j.comment ? `<div class="text-xs text-slate-600 mt-1 italic">"${j.comment}"</div>` : ''}
        </div>
      `).join('');
    
    container.innerHTML = historyHTML;
  }

  // 🎯 MISE À JOUR DE L'AFFICHAGE PRINCIPAL
  updateDisplay() {
    // Affichage production
    document.getElementById('currentProductionDisplay').textContent = this.currentProduction;
    
    // Calcul efficacité
    const efficiency = this.currentProduction > 0 ? 
      Math.min(100, (this.currentProduction / this.expectedHourlyProduction * 100)) : 0;
    document.getElementById('efficiencyDisplay').textContent = `${efficiency.toFixed(1)}%`;
    
    // Temps d'arrêt justifiés
    const totalJustified = this.justifications.reduce((sum, j) => sum + j.duration, 0);
    document.getElementById('justifiedDowntimeDisplay').textContent = totalJustified;
    
    // Couleur du statut
    const statusElement = document.getElementById('downtimeStatus');
    if (statusElement) {
      if (efficiency >= 90) {
        statusElement.className = 'w-3 h-3 bg-green-400 rounded-full animate-pulse';
      } else if (efficiency >= 70) {
        statusElement.className = 'w-3 h-3 bg-yellow-400 rounded-full animate-pulse';
      } else {
        statusElement.className = 'w-3 h-3 bg-red-400 rounded-full animate-pulse';
      }
    }
  }

  updateEfficiencyDisplay() {
    const efficiency = this.currentProduction > 0 ? 
      Math.min(100, (this.currentProduction / this.expectedHourlyProduction * 100)) : 0;
    document.getElementById('efficiencyDisplay').textContent = `${efficiency.toFixed(1)}%`;
  }

  // 🕐 GESTION DES SESSIONS D'ARRÊT
  startDowntimeSession() {
    this.isActive = true;
    this.currentSession = {
      startTime: new Date(),
      startProduction: this.currentProduction
    };
    
    document.getElementById('startDowntimeBtn').disabled = true;
    document.getElementById('stopDowntimeBtn').disabled = false;
    
    this.showSuccess('⏰ Session d\'arrêt démarrée');
  }

  stopDowntimeSession() {
    if (!this.currentSession) return;
    
    this.isActive = false;
    const endTime = new Date();
    const duration = Math.round((endTime - this.currentSession.startTime) / 1000 / 60);
    
    // Pré-remplir le formulaire de justification
    document.getElementById('manualDowntimeInput').value = duration;
    
    this.currentSession = null;
    document.getElementById('startDowntimeBtn').disabled = false;
    document.getElementById('stopDowntimeBtn').disabled = true;
    
    this.showSuccess(`⏱️ Session terminée: ${duration} minutes`);
  }

  // 💾 PERSISTANCE DES DONNÉES
  saveDowntimeData() {
    const data = {
      currentProduction: this.currentProduction,
      justifications: this.justifications,
      autoCalculationEnabled: this.autoCalculationEnabled,
      lastSaved: new Date().toISOString()
    };
    
    localStorage.setItem('downtimeManagerData', JSON.stringify(data));
  }

  loadDowntimeData() {
    try {
      const saved = localStorage.getItem('downtimeManagerData');
      if (saved) {
        const data = JSON.parse(saved);
        this.justifications = data.justifications || [];
        this.autoCalculationEnabled = data.autoCalculationEnabled !== false;
        return data;
      }
    } catch (error) {
      console.error('❌ Erreur chargement données:', error);
    }
    return { justifications: [] };
  }

  // 🗑️ NETTOYAGE DE L'HISTORIQUE
  clearHistory() {
    if (confirm('Êtes-vous sûr de vouloir effacer l\'historique des justifications ?')) {
      this.justifications = [];
      this.updateJustificationHistory();
      this.updateDisplay();
      this.saveDowntimeData();
      this.showSuccess('🗑️ Historique effacé');
    }
  }

  // 📥 EXPORT DES DONNÉES
  exportDowntimeData() {
    const data = {
      exportDate: new Date().toISOString(),
      currentProduction: this.currentProduction,
      justifications: this.justifications,
      summary: {
        totalDowntime: this.justifications.reduce((sum, j) => sum + j.duration, 0),
        averageProduction: this.currentProduction,
        efficiency: this.currentProduction / this.expectedHourlyProduction * 100
      }
    };
    
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `downtime-data-${new Date().toISOString().split('T')[0]}.json`;
    a.click();
    URL.revokeObjectURL(url);
    
    this.showSuccess('📥 Données exportées');
  }

  // 💬 MESSAGES UTILISATEUR
  showSuccess(message) {
    console.log('✅', message);
    // Optionnel: ajouter une notification visuelle
  }

  showError(message) {
    console.error('❌', message);
    // Optionnel: ajouter une notification d'erreur
    alert(message);
  }
}

// INITIALISATION AUTOMATIQUE QUAND LE DOM EST PRÊT
document.addEventListener('DOMContentLoaded', function() {
  // Attendre que la page soit complètement chargée
  setTimeout(() => {
    if (typeof window.downtimeManager === 'undefined') {
      window.downtimeManager = new DowntimeManager();
      console.log('🚀 Gestionnaire de Temps d\'Arrêt initialisé automatiquement');
    }
  }, 2000);
});

// Export global pour utilisation externe
window.DowntimeManager = DowntimeManager;

console.log('📦 Module Gestionnaire de Temps d\'Arrêt chargé');