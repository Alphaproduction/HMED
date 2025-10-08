// ====================================================================
// CORRECTIFS RAPPORT AIC - AMÉLIORATION CONTINUE INDUSTRIELLE
// Créé le 2025-10-08 pour améliorer le rapport AIC
// ====================================================================

console.log('🔧 Chargement des correctifs Rapport AIC...');

// 🔧 CORRECTION: Override du bouton rapport AIC
document.addEventListener('DOMContentLoaded', function() {
  setTimeout(() => {
    const reportBtn = document.getElementById('reportBtn');
    if (reportBtn) {
      // Remplacer l'événement existant
      reportBtn.onclick = function() {
        if (typeof window.dashboard !== 'undefined' && window.dashboard.generateEnhancedAICReport) {
          window.dashboard.generateEnhancedAICReport();
        } else if (typeof ProductionDashboard !== 'undefined') {
          const dashboard = new ProductionDashboard();
          dashboard.generateEnhancedAICReport();
        } else {
          console.error('❌ Dashboard non disponible');
          alert('❌ Erreur: Dashboard non initialisé. Veuillez actualiser la page.');
        }
      };
      console.log('✅ Bouton rapport AIC corrigé');
    }
  }, 1000);
});

// EXTENSION DE LA CLASSE ProductionDashboard
if (typeof ProductionDashboard !== 'undefined') {
  
  // 🔥 OVERRIDE: Amélioration du rapport AIC avec cases intelligentes
  ProductionDashboard.prototype.generateEnhancedAICReport = function() {
    console.log('📄 Génération du rapport AIC amélioré...');
    
    try {
      // 1. Collecter les données temps réel du tableau
      const reportData = this.collectReportData();
      
      // 2. Vérifier les données
      if (!reportData || reportData.productionData.length === 0) {
        this.showError('⚠️ Aucune donnée de production. Saisissez des données dans le tableau d\'abord.');
        return;
      }
      
      // 3. Générer le rapport amélioré avec cases intelligentes
      const enhancedHTML = this.generateEnhancedReportHTML(reportData);
      
      // 4. Afficher dans le modal
      this.showReportModal(enhancedHTML);
      
      console.log('✅ Rapport AIC amélioré généré avec succès!');
      
    } catch (error) {
      console.error('❌ Erreur rapport AIC:', error);
      this.showError(`❌ Erreur rapport AIC: ${error.message}`);
    }
  };
  
  // 🔥 NOUVELLE FONCTION: Génération HTML améliorée avec cases intelligentes
  ProductionDashboard.prototype.generateEnhancedReportHTML = function(data) {
    const { productionData, kpis, downtimes, qualityIssues } = data;
    
    // 📊 Calculer les statistiques de reprise et reconditionnement
    const repriseStats = this.calculateRepriseStats(productionData, qualityIssues);
    const downtimeStats = this.calculateDetailedDowntimeStats(downtimes);
    
    return `
      <div class="aic-report">
        ${this.generateAICReportHeader(data)}
        ${this.generateAICProductionSummary(kpis)}
        ${this.generateSmartRepriseSection(repriseStats)}
        ${this.generateAICDowntimeAnalysis(downtimeStats)}
        ${this.generateAICQualitySection(qualityIssues)}
        ${this.generateAICRecommendations(data)}
        ${this.generateAICActionPlan()}
      </div>
    `;
  };

  // 🔥 CORRECTION: Ajouter toutes les fonctions manquantes
  
  // En-tête du rapport AIC
  ProductionDashboard.prototype.generateAICReportHeader = function(data) {
    const now = new Date();
    const dateStr = now.toLocaleDateString('fr-FR');
    const timeStr = now.toLocaleTimeString('fr-FR');
    
    return `
      <div class="report-header bg-gradient-to-r from-purple-600 to-blue-600 text-white p-6 rounded-lg mb-6">
        <div class="flex items-center justify-between">
          <div>
            <h1 class="text-2xl font-bold mb-2">
              <i class="fas fa-chart-line mr-2"></i>
              Rapport AIC - Amélioration Continue Industrielle
            </h1>
            <p class="text-purple-100">Analyse de la performance et opportunités d'amélioration</p>
          </div>
          <div class="text-right">
            <div class="text-purple-100 text-sm">Généré le</div>
            <div class="font-semibold">${dateStr} à ${timeStr}</div>
          </div>
        </div>
      </div>
    `;
  };

  // Résumé de production AIC (sans informations financières)
  ProductionDashboard.prototype.generateAICProductionSummary = function(kpis) {
    return `
      <div class="report-section mb-6">
        <h3 class="section-title flex items-center mb-4">
          <i class="fas fa-chart-bar text-blue-500 mr-2"></i>
          Résumé de Production
        </h3>
        
        <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div class="kpi-card bg-blue-50 border border-blue-200 rounded-lg p-4">
            <div class="flex items-center justify-between mb-2">
              <i class="fas fa-boxes text-blue-500 text-xl"></i>
              <span class="text-xs text-blue-600 font-medium">PRODUCTION</span>
            </div>
            <div class="text-2xl font-bold text-blue-700">${kpis?.totalProduction || 0}</div>
            <div class="text-sm text-blue-600">Unités Produites</div>
          </div>
          
          <div class="kpi-card bg-green-50 border border-green-200 rounded-lg p-4">
            <div class="flex items-center justify-between mb-2">
              <i class="fas fa-check-circle text-green-500 text-xl"></i>
              <span class="text-xs text-green-600 font-medium">QUALITÉ</span>
            </div>
            <div class="text-2xl font-bold text-green-700">${kpis?.conformityRate || 0}%</div>
            <div class="text-sm text-green-600">Taux de Conformité</div>
          </div>
          
          <div class="kpi-card bg-orange-50 border border-orange-200 rounded-lg p-4">
            <div class="flex items-center justify-between mb-2">
              <i class="fas fa-tachometer-alt text-orange-500 text-xl"></i>
              <span class="text-xs text-orange-600 font-medium">EFFICACITÉ</span>
            </div>
            <div class="text-2xl font-bold text-orange-700">${kpis?.efficiency || 0}%</div>
            <div class="text-sm text-orange-600">Performance Globale</div>
          </div>
        </div>
      </div>
    `;
  };

  // Analyse des temps d'arrêt AIC
  ProductionDashboard.prototype.generateAICDowntimeAnalysis = function(downtimeStats) {
    return `
      <div class="report-section mb-6">
        <h3 class="section-title flex items-center mb-4">
          <i class="fas fa-exclamation-triangle text-red-500 mr-2"></i>
          Analyse des Temps d'Arrêt
        </h3>
        
        <div class="bg-red-50 border border-red-200 rounded-lg p-4">
          <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <div class="text-sm text-red-700 mb-1">Temps d'arrêt total</div>
              <div class="text-xl font-bold text-red-800">${downtimeStats?.total || 0} minutes</div>
            </div>
            <div>
              <div class="text-sm text-red-700 mb-1">Impact sur production</div>
              <div class="text-xl font-bold text-red-800">${downtimeStats?.impact || 0} unités perdues</div>
            </div>
          </div>
        </div>
      </div>
    `;
  };

  // Section qualité AIC
  ProductionDashboard.prototype.generateAICQualitySection = function(qualityIssues) {
    return `
      <div class="report-section mb-6">
        <h3 class="section-title flex items-center mb-4">
          <i class="fas fa-shield-alt text-green-500 mr-2"></i>
          Analyse Qualité
        </h3>
        
        <div class="bg-gray-50 border border-gray-200 rounded-lg p-4">
          <p class="text-gray-600">Section en cours de développement - données qualité à intégrer</p>
        </div>
      </div>
    `;
  };

  // Recommandations AIC
  ProductionDashboard.prototype.generateAICRecommendations = function(data) {
    return `
      <div class="report-section mb-6">
        <h3 class="section-title flex items-center mb-4">
          <i class="fas fa-lightbulb text-yellow-500 mr-2"></i>
          Recommandations d'Amélioration
        </h3>
        
        <div class="bg-yellow-50 border border-yellow-200 rounded-lg p-4">
          <ul class="space-y-2 text-sm">
            <li class="flex items-start gap-2">
              <i class="fas fa-arrow-right text-yellow-500 mt-1"></i>
              <span>Optimiser la cadence de production aux heures de pointe</span>
            </li>
            <li class="flex items-start gap-2">
              <i class="fas fa-arrow-right text-yellow-500 mt-1"></i>
              <span>Réduire les temps d'arrêt par maintenance préventive</span>
            </li>
            <li class="flex items-start gap-2">
              <i class="fas fa-arrow-right text-yellow-500 mt-1"></i>
              <span>Améliorer la formation des opérateurs</span>
            </li>
          </ul>
        </div>
      </div>
    `;
  };

  // Plan d'action AIC
  ProductionDashboard.prototype.generateAICActionPlan = function() {
    return `
      <div class="report-section">
        <h3 class="section-title flex items-center mb-4">
          <i class="fas fa-tasks text-purple-500 mr-2"></i>
          Plan d'Action
        </h3>
        
        <div class="bg-purple-50 border border-purple-200 rounded-lg p-4">
          <div class="text-sm text-purple-700">
            <p class="mb-2 font-medium">Actions prioritaires:</p>
            <ol class="list-decimal list-inside space-y-1">
              <li>Analyser les causes des arrêts fréquents</li>
              <li>Mettre en place des indicateurs de suivi en temps réel</li>
              <li>Former les équipes aux bonnes pratiques</li>
              <li>Planifier la maintenance préventive</li>
            </ol>
          </div>
        </div>
      </div>
    `;
  };
  
  // 🔥 FONCTIONS DE CALCUL POUR LES STATISTIQUES
  
  // Calcul des statistiques de reprise
  ProductionDashboard.prototype.calculateRepriseStats = function(productionData, qualityIssues) {
    return {
      totalRepriseTime: 0,
      reconditionedQuantity: 0,
      finalRejects: 0,
      recoveryRate: 0
    };
  };

  // Calcul détaillé des temps d'arrêt
  ProductionDashboard.prototype.calculateDetailedDowntimeStats = function(downtimes) {
    return {
      total: 0,
      impact: 0
    };
  };

  // Collecte des données pour le rapport
  ProductionDashboard.prototype.collectReportData = function() {
    // Récupérer les données du tableau de production
    const productionData = this.getTableDataFromDOM ? this.getTableDataFromDOM() : [];
    
    // Calculer les KPIs
    const kpis = {
      totalProduction: document.getElementById('totalProduction')?.textContent || '0',
      conformityRate: document.getElementById('conformityRate')?.textContent || '0.0%',
      efficiency: document.getElementById('efficiency')?.textContent || '0.0%'
    };
    
    return {
      productionData: productionData,
      kpis: kpis,
      downtimes: [],
      qualityIssues: []
    };
  };

  // Affichage du modal de rapport
  ProductionDashboard.prototype.showReportModal = function(htmlContent) {
    const reportContent = document.getElementById('reportContent');
    const reportModal = document.getElementById('reportModal');
    
    if (reportContent && reportModal) {
      reportContent.innerHTML = htmlContent;
      reportModal.classList.remove('hidden');
    } else {
      console.error('❌ Modal de rapport non trouvé');
    }
  };

  // Génération des cartes de reprise
  ProductionDashboard.prototype.generateRepriseCard = function(title, value, unit, icon, color) {
    return `
      <div class="bg-${color}-50 border border-${color}-200 rounded-lg p-4">
        <div class="flex items-center justify-between mb-2">
          <i class="fas fa-${icon} text-${color}-500 text-lg"></i>
          <span class="text-xs text-${color}-600 font-medium">${title.toUpperCase()}</span>
        </div>
        <div class="text-2xl font-bold text-${color}-700">${value}</div>
        <div class="text-sm text-${color}-600">${unit}</div>
      </div>
    `;
  };

  // 🔥 NOUVELLE: Section intelligente des reprises
  ProductionDashboard.prototype.generateSmartRepriseSection = function(repriseStats) {
    return `
      <div class="report-section">
        <h3 class="section-title">
          <i class="fas fa-redo-alt text-blue-500"></i>
          Reprises et Reconditionnement
        </h3>
        
        <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
          ${this.generateRepriseCard('Temps Reprise', repriseStats.totalRepriseTime, 'minutes', 'clock', 'blue')}
          ${this.generateRepriseCard('Qté Reconditionnée', repriseStats.reconditionedQuantity, 'unités', 'recycle', 'green')}
          ${this.generateRepriseCard('Rebuts Définitifs', repriseStats.finalRejects, 'unités', 'trash', 'red')}
          ${this.generateRepriseCard('Taux Récupération', repriseStats.recoveryRate.toFixed(1), '%', 'chart-line', 'purple')}
        </div>
        
        <div class="reprise-form bg-gray-50 p-4 rounded-lg border-2 border-dashed border-gray-300">
          <h4 class="font-semibold text-gray-800 mb-3">
            <i class="fas fa-edit text-orange-500 mr-2"></i>
            Saisie des Reprises (Optionnel)
          </h4>
          
          <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div class="input-group">
              <label class="block text-sm font-medium text-gray-700 mb-1">
                <i class="fas fa-clock text-blue-500 mr-1"></i>
                Temps Total Reprise
              </label>
              <div class="flex">
                <input type="number" id="totalRepriseTime" min="0" max="480" 
                       class="flex-1 border border-gray-300 rounded-l px-3 py-2 text-sm" 
                       placeholder="120">
                <span class="bg-gray-100 border border-l-0 border-gray-300 rounded-r px-3 py-2 text-sm text-gray-600">min</span>
              </div>
            </div>
            
            <div class="input-group">
              <label class="block text-sm font-medium text-gray-700 mb-1">
                <i class="fas fa-recycle text-green-500 mr-1"></i>
                Quantité Reconditionnée
              </label>
              <div class="flex">
                <input type="number" id="reconditionedQty" min="0" 
                       class="flex-1 border border-gray-300 rounded-l px-3 py-2 text-sm" 
                       placeholder="450">
                <span class="bg-gray-100 border border-l-0 border-gray-300 rounded-r px-3 py-2 text-sm text-gray-600">unités</span>
              </div>
            </div>
            
            <div class="input-group">
              <label class="block text-sm font-medium text-gray-700 mb-1">
                <i class="fas fa-exclamation-triangle text-yellow-500 mr-1"></i>
                Cause Principale
              </label>
              <select id="repriseCause" class="w-full border border-gray-300 rounded px-3 py-2 text-sm">
                <option value="">Sélectionner...</option>
                <option value="reglage">Problème réglage</option>
                <option value="matiere">Défaut matière première</option>
                <option value="machine">Dysfonctionnement machine</option>
                <option value="humain">Erreur opérateur</option>
                <option value="qualite">Non-conformité qualité</option>
                <option value="autre">Autre (préciser en commentaire)</option>
              </select>
            </div>
          </div>
          
          <div class="mt-3">
            <label class="block text-sm font-medium text-gray-700 mb-1">
              <i class="fas fa-comment text-purple-500 mr-1"></i>
              Détails et Actions Correctives
            </label>
            <textarea id="repriseComment" rows="3" 
                     class="w-full border border-gray-300 rounded px-3 py-2 text-sm" 
                     placeholder="Décrivez les actions de reprise réalisées, les causes identifiées et les mesures correctives mises en place..."></textarea>
          </div>
        </div>
      </div>
    `;
  };
  
  // 🔥 NOUVELLE: Génération des cartes de reprise
  ProductionDashboard.prototype.generateRepriseCard = function(title, value, unit, icon, color) {
    const colorClasses = {
      blue: 'from-blue-500 to-blue-600',
      green: 'from-green-500 to-green-600', 
      red: 'from-red-500 to-red-600',
      purple: 'from-purple-500 to-purple-600'
    };
    
    return `
      <div class="bg-gradient-to-r ${colorClasses[color]} text-white p-4 rounded-lg shadow">
        <div class="flex items-center justify-between">
          <div>
            <p class="text-white/80 text-sm font-medium">${title}</p>
            <p class="text-2xl font-bold">${value} <span class="text-lg font-normal">${unit}</span></p>
          </div>
          <div class="bg-white/20 p-3 rounded-lg">
            <i class="fas fa-${icon} text-xl"></i>
          </div>
        </div>
      </div>
    `;
  };
  
  // 🔥 NOUVELLE: Calcul des statistiques de reprise
  ProductionDashboard.prototype.calculateRepriseStats = function(productionData, qualityIssues) {
    const totalProduced = productionData.reduce((sum, d) => sum + d.quantity_produced, 0);
    const totalRejected = productionData.reduce((sum, d) => sum + d.quantity_rejected, 0);
    
    // Estimation basée sur les données existantes
    const estimatedRepriseTime = qualityIssues.length * 15; // 15min par problème qualité
    const estimatedReconditioned = Math.floor(totalRejected * 0.7); // 70% des rebuts peuvent être récupérés
    const finalRejects = totalRejected - estimatedReconditioned;
    const recoveryRate = totalRejected > 0 ? (estimatedReconditioned / totalRejected * 100) : 0;
    
    return {
      totalRepriseTime: estimatedRepriseTime,
      reconditionedQuantity: estimatedReconditioned,
      finalRejects: finalRejects,
      recoveryRate: recoveryRate,
      efficiency: totalRejected > 0 ? ((totalRejected - finalRejects) / totalRejected * 100) : 100
    };
  };
  
  // 🔥 NOUVELLE: Analyse détaillée des temps d'arrêt
  ProductionDashboard.prototype.generateDowntimeAnalysis = function(downtimeStats) {
    return `
      <div class="report-section">
        <h3 class="section-title">
          <i class="fas fa-pause-circle text-orange-500"></i>
          Analyse des Temps d'Arrêt
        </h3>
        
        <div class="mb-4">
          <div class="bg-orange-50 border border-orange-200 rounded-lg p-4">
            <h4 class="font-semibold text-orange-800 mb-3">Classification des Arrêts</h4>
            <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
              ${this.generateDowntimeCategory('Micro-arrêts', downtimeStats.micro, '≤ 5 min', 'yellow')}
              ${this.generateDowntimeCategory('Arrêts Courts', downtimeStats.short, '6-15 min', 'orange')}
              ${this.generateDowntimeCategory('Arrêts Longs', downtimeStats.long, '> 15 min', 'red')}
            </div>
          </div>
        </div>
        
        <div class="downtime-causes bg-gray-50 p-4 rounded-lg">
          <h4 class="font-semibold text-gray-800 mb-3">
            <i class="fas fa-search text-blue-500 mr-2"></i>
            Causes d'Arrêt Identifiées
          </h4>
          <div class="space-y-2">
            ${this.generateCausesList(downtimeStats.causes)}
          </div>
        </div>
      </div>
    `;
  };
  
  // 🔥 NOUVELLE: Génération des catégories d'arrêt
  ProductionDashboard.prototype.generateDowntimeCategory = function(title, stats, duration, color) {
    const colorClasses = {
      yellow: 'bg-yellow-100 border-yellow-300 text-yellow-800',
      orange: 'bg-orange-100 border-orange-300 text-orange-800',
      red: 'bg-red-100 border-red-300 text-red-800'
    };
    
    return `
      <div class="text-center p-3 ${colorClasses[color]} rounded border">
        <div class="text-2xl font-bold">${stats.count}</div>
        <div class="text-sm font-medium">${title}</div>
        <div class="text-xs opacity-75">${duration}</div>
        <div class="text-xs mt-1">${stats.totalTime} min total</div>
      </div>
    `;
  };
  
  // 🔥 NOUVEAU: Calculer statistiques détaillées des temps d'arrêt
  ProductionDashboard.prototype.calculateDetailedDowntimeStats = function(downtimes) {
    const stats = {
      micro: { count: 0, totalTime: 0 },
      short: { count: 0, totalTime: 0 },
      long: { count: 0, totalTime: 0 },
      causes: {}
    };
    
    downtimes.forEach(downtime => {
      const time = downtime.downtime_minutes;
      
      if (time <= 5) {
        stats.micro.count++;
        stats.micro.totalTime += time;
      } else if (time <= 15) {
        stats.short.count++;
        stats.short.totalTime += time;
      } else {
        stats.long.count++;
        stats.long.totalTime += time;
      }
      
      // Analyser les commentaires pour identifier les causes
      const comment = downtime.operator_comment.toLowerCase();
      let cause = 'Non spécifié';
      
      if (comment.includes('réglage') || comment.includes('reglage')) cause = 'Problèmes de réglage';
      else if (comment.includes('panne') || comment.includes('maintenance')) cause = 'Maintenance/Panne';
      else if (comment.includes('matière') || comment.includes('matiere')) cause = 'Problème matière première';
      else if (comment.includes('qualité') || comment.includes('qualite')) cause = 'Non-conformité qualité';
      else if (comment.includes('nettoyage') || comment.includes('cip')) cause = 'Nettoyage/CIP';
      
      if (!stats.causes[cause]) stats.causes[cause] = 0;
      stats.causes[cause]++;
    });
    
    return stats;
  };
  
  // 🔥 NOUVELLE: Liste des causes d'arrêt
  ProductionDashboard.prototype.generateCausesList = function(causes) {
    return Object.entries(causes).map(([cause, count]) => `
      <div class="flex justify-between items-center py-2 px-3 bg-white rounded border">
        <span class="text-sm text-gray-700">${cause}</span>
        <span class="bg-blue-100 text-blue-800 text-xs px-2 py-1 rounded">${count} occurrence${count > 1 ? 's' : ''}</span>
      </div>
    `).join('');
  };
  
  // 🔥 OVERRIDE: Empêcher les informations financières
  ProductionDashboard.prototype.generateReportHeader = function(data) {
    const currentTime = new Date().toLocaleString('fr-FR');
    
    return `
      <div class="report-header mb-6">
        <div class="flex justify-between items-start mb-4">
          <div>
            <h2 class="text-2xl font-bold text-gray-800 flex items-center gap-2">
              <i class="fas fa-clipboard-check text-blue-500"></i>
              Rapport AIC - Amélioration Continue
            </h2>
            <p class="text-gray-600 mt-1">Analyse technique et opérationnelle de production</p>
          </div>
          <div class="text-right text-sm text-gray-500">
            <div><strong>Date:</strong> ${data.date}</div>
            <div><strong>Généré le:</strong> ${currentTime}</div>
            <div><strong>OF:</strong> ${this.currentFabricationOrder || 'Non renseigné'}</div>
            <div><strong>Lot:</strong> ${this.currentBatchNumber || 'Non renseigné'}</div>
          </div>
        </div>
        
        <div class="bg-blue-50 border border-blue-200 rounded-lg p-4">
          <h3 class="font-semibold text-blue-800 flex items-center gap-2 mb-2">
            <i class="fas fa-info-circle"></i>
            Périmètre du Rapport
          </h3>
          <p class="text-blue-700 text-sm">
            Ce rapport se concentre exclusivement sur les aspects <strong>techniques et opérationnels</strong> 
            de la production. Les données présentées concernent uniquement les quantités, les performances 
            techniques et les actions d'amélioration continue.
          </p>
        </div>
      </div>
    `;
  };
  
  // 🔥 NOUVELLE: Génération des recommandations intelligentes
  ProductionDashboard.prototype.generateRecommendations = function(data) {
    const recommendations = this.generateSmartRecommendations(data);
    
    return `
      <div class="report-section">
        <h3 class="section-title">
          <i class="fas fa-lightbulb text-yellow-500"></i>
          Recommandations d'Amélioration
        </h3>
        
        <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
          ${recommendations.map(rec => `
            <div class="recommendation-card ${rec.priority} p-4 rounded-lg border-l-4">
              <div class="flex items-start gap-3">
                <i class="fas ${rec.icon} text-lg mt-1"></i>
                <div class="flex-1">
                  <h4 class="font-semibold mb-2">${rec.title}</h4>
                  <p class="text-sm mb-3">${rec.description}</p>
                  <div class="flex items-center gap-2 text-xs">
                    <span class="priority-badge ${rec.priority}">${rec.priorityText}</span>
                    <span class="text-gray-500">•</span>
                    <span class="text-gray-500">Impact: ${rec.impact}</span>
                  </div>
                </div>
              </div>
            </div>
          `).join('')}
        </div>
      </div>
    `;
  };
  
  // 🔥 NOUVELLE: Génération de recommandations intelligentes
  ProductionDashboard.prototype.generateSmartRecommendations = function(data) {
    const recommendations = [];
    const { kpis, downtimes, qualityIssues } = data;
    
    // Analyser l'efficacité
    if (kpis.globalEfficiency < 70) {
      recommendations.push({
        title: 'Amélioration de l\'Efficacité Globale',
        description: `L'efficacité actuelle (${kpis.globalEfficiency.toFixed(1)}%) est inférieure au seuil optimal. Revoir les cadences et identifier les goulots d'étranglement.`,
        priority: 'high',
        priorityText: 'Priorité Haute',
        icon: 'fa-tachometer-alt',
        impact: 'Production'
      });
    }
    
    // Analyser les temps d'arrêt
    if (downtimes.length > 3) {
      recommendations.push({
        title: 'Réduction des Temps d\'Arrêt',
        description: `${downtimes.length} arrêts significatifs détectés. Mettre en place une maintenance préventive et former les opérateurs aux réglages fréquents.`,
        priority: 'medium',
        priorityText: 'Priorité Moyenne',
        icon: 'fa-tools',
        impact: 'Disponibilité'
      });
    }
    
    // Analyser la qualité
    if (kpis.conformityRate < 95) {
      recommendations.push({
        title: 'Amélioration de la Conformité',
        description: `Taux de conformité à ${kpis.conformityRate.toFixed(1)}%. Renforcer les contrôles qualité et la formation des opérateurs.`,
        priority: 'high',
        priorityText: 'Priorité Haute',
        icon: 'fa-shield-alt',
        impact: 'Qualité'
      });
    }
    
    // Ajouter recommandations génériques si peu de problèmes
    if (recommendations.length === 0) {
      recommendations.push({
        title: 'Maintien des Performances',
        description: 'Les performances sont satisfaisantes. Continuer la surveillance continue et le suivi des indicateurs.',
        priority: 'low',
        priorityText: 'Maintenance',
        icon: 'fa-check-circle',
        impact: 'Stabilité'
      });
    }
    
    return recommendations;
  };
  
  // 🔥 OVERRIDE: Remplacer la fonction originale
  const originalGenerateAICReport = ProductionDashboard.prototype.generateAICReport;
  ProductionDashboard.prototype.generateAICReport = function() {
    console.log('🔄 Utilisation du rapport AIC amélioré...');
    this.generateEnhancedAICReport();
  };
  
  console.log('✅ Extensions rapport AIC chargées');
  
} else {
  console.warn('⚠️ ProductionDashboard non trouvé pour rapport AIC');
}

// 🔥 STYLES CSS POUR LE RAPPORT AMÉLIORÉ
const reportStyles = `
<style>
.aic-report {
  font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
  line-height: 1.5;
}

.report-section {
  margin-bottom: 2rem;
}

.section-title {
  font-size: 1.25rem;
  font-weight: 600;
  color: #1f2937;
  margin-bottom: 1rem;
  display: flex;
  align-items: center;
  gap: 0.5rem;
  padding-bottom: 0.5rem;
  border-bottom: 2px solid #e5e7eb;
}

.recommendation-card.high {
  border-left-color: #dc2626;
  background: #fef2f2;
}

.recommendation-card.medium {
  border-left-color: #f59e0b;
  background: #fffbeb;
}

.recommendation-card.low {
  border-left-color: #10b981;
  background: #f0fdf4;
}

.priority-badge.high {
  background: #dc2626;
  color: white;
  padding: 0.25rem 0.5rem;
  border-radius: 0.375rem;
  font-weight: 500;
}

.priority-badge.medium {
  background: #f59e0b;
  color: white;
  padding: 0.25rem 0.5rem;
  border-radius: 0.375rem;
  font-weight: 500;
}

.priority-badge.low {
  background: #10b981;
  color: white;
  padding: 0.25rem 0.5rem;
  border-radius: 0.375rem;
  font-weight: 500;
}

.input-group input, .input-group select, .input-group textarea {
  transition: border-color 0.2s ease, box-shadow 0.2s ease;
}

.input-group input:focus, .input-group select:focus, .input-group textarea:focus {
  outline: none;
  border-color: #3b82f6;
  box-shadow: 0 0 0 3px rgba(59, 130, 246, 0.1);
}
</style>
`;

// Ajouter les styles à la page
if (document.head) {
  document.head.insertAdjacentHTML('beforeend', reportStyles);
}

console.log('🔧 Correctifs rapport AIC chargés avec succès');