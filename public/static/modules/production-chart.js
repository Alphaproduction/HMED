/**
 * 📊 PRODUCTION CHART MODULE ES6
 * Graphique de production avec Chart.js
 * - Production réelle vs conforme vs objectif
 * - Temps d'arrêt par heure
 * - TRS/TRG calculés et affichés
 * - Synchronisation avec jauges dashboard
 */

// 🔥 v10.3.2 AFNOR: Import des fonctions de calcul conformes à la norme NF E60-182
import { calculatePerformance } from './production-calculations.js';

const CONFIG = {
  VERSION: '2.2.0',          // 🚀 v9.6.8: IMMEDIATE update depuis freshData (pas de requête D1)
  UPDATE_DEBOUNCE: 100,      // ms - Délai minimal avant mise à jour (vs 200ms)
  ANTI_OSCILLATION: 100,     // ms - Temps minimum entre updates
  CHART_RETRY_DELAY: 100,    // ms - Délai retry si Chart.js pas chargé
  SETUP_RETRY_DELAY: 1000,   // ms - Délai retry si container pas trouvé
  INITIAL_LOAD_DELAY: 500,   // ms - Délai chargement initial données
  MIN_CANVAS_HEIGHT: 400,    // px - Hauteur minimum canvas
  THEORETICAL_RATE: 40,      // unités/minute
  DEBUG: true                // 🔥 v4.0.115: Activer logs pour traçabilité exclusion arrêts justifiés
};

// ================================================================
// CLASSE PRINCIPALE: ProductionChart
// ================================================================

class ProductionChart {
  constructor(canvasId = 'productionChart') {
    this.canvasId = canvasId;
    this.chart = null;
    this.container = null;
    this.canvas = null;
    this.updateInProgress = false;
    this.lastUpdateTime = 0;
    this.updateTimeout = null;
    this._lastLoadTime = 0; // 🛑 v4.0.168: Protection anti-boucle
    
    console.log(`🎨 ProductionChart: Initialisation (canvas: ${canvasId})...`);
    this.init();
  }

  init() {
    // Attendre que le DOM soit chargé
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', () => this.setup());
    } else {
      this.setup();
    }
  }

  async setup() {
    console.log('🎨 ProductionChart: Setup...');
    
    // 🔧 v3.3.1: Attendre explicitement que #chartContainer existe dans le DOM
    // Car le dashboard charge le HTML dynamiquement après l'init des modules
    const containerExists = await this.waitForContainer(5000); // Max 5 secondes
    
    if (!containerExists) {
      console.error('❌ Timeout: #chartContainer introuvable après 5 secondes');
      console.error('💡 Le dashboard n\'a probablement pas chargé le HTML correctement');
      return;
    }

    console.log('✅ Conteneur trouvé:', this.container.id || this.container.className);

    // Créer le canvas
    this.createCanvas();
    
    if (!this.canvas) {
      console.error('❌ Canvas non créé');
      return;
    }

    console.log('✅ Canvas créé:', this.canvas.id);
    
    // Initialiser le graphique avec des données vides
    await this.createChart(); // 🚀 v2.2.0: await pour import dynamique
    
    if (!this.chart) {
      console.error('❌ Chart.js non initialisé');
      return;
    }

    console.log('✅ Chart.js initialisé');
    
    // Écouter les événements du tableau
    this.setupTableListeners();
    
// Charger les données initiales (sauf en mode fullscreen/détaché)
    if (this.canvasId === 'productionChart') {
      // 🔥 v9.3.17: Chargement initial depuis D1 (pas AppContext)
      setTimeout(() => this.loadDataFromD1(), CONFIG.INITIAL_LOAD_DELAY);
    } else {
      console.log('📊 Mode fullscreen/détaché : pas de chargement initial depuis tableau');
    }
    
    console.log('✅ ProductionChart: Prêt !');
  }

  /**
   * 🆕 v3.3.1: Attendre que le conteneur existe dans le DOM
   * Utilise un polling intelligent avec timeout
   */
  waitForContainer(timeout = 5000) {
    return new Promise((resolve) => {
      const startTime = Date.now();
      const checkInterval = 100; // Vérifier toutes les 100ms
      
      const check = () => {
        // Trouver le conteneur
        this.findContainer();
        
        if (this.container) {
          console.log('✅ waitForContainer: Conteneur trouvé après', Date.now() - startTime, 'ms');
          resolve(true);
          return;
        }
        
        // Timeout dépassé
        if (Date.now() - startTime >= timeout) {
          console.warn('⚠️ waitForContainer: Timeout après', timeout, 'ms');
          resolve(false);
          return;
        }
        
        // Réessayer
        setTimeout(check, checkInterval);
      };
      
      check();
    });
  }

findContainer() {
    // Pour les modes fullscreen/détaché, le canvas existe déjà
    if (this.canvasId !== 'productionChart') {
      const canvas = document.getElementById(this.canvasId);
      if (canvas) {
        this.container = canvas.parentElement;
        console.log(`📦 Conteneur trouvé pour ${this.canvasId}`);
        return;
      }
    }
    
    // Chercher le conteneur du graphique dans plusieurs emplacements possibles
    const selectors = [
      '#chartContainer',
      '.chart-container',
      '[data-chart="production"]'
    ];

    for (const selector of selectors) {
      this.container = document.querySelector(selector);
      if (this.container) {
        console.log(`📦 Conteneur trouvé: ${selector}`);
        return;
      }
    }

    // Si aucun conteneur spécifique, créer un conteneur après le tableau
    const tableSection = document.getElementById('tableSection');
    if (tableSection) {
      // Chercher une section graphique existante
      let chartSection = tableSection.nextElementSibling;
      while (chartSection && !chartSection.classList.contains('chart-container')) {
        chartSection = chartSection.nextElementSibling;
      }

      if (chartSection) {
        this.container = chartSection.querySelector('.relative') || chartSection;
        console.log('📦 Conteneur trouvé après le tableau');
      }
    }
  }

createCanvas() {
    if (!this.container) return;

    // Chercher d'abord si le canvas existe déjà (cas détaché/fullscreen)
    this.canvas = document.getElementById(this.canvasId);
    
    if (this.canvas) {
      console.log('✅ Canvas existant trouvé:', this.canvasId);
      return; // Canvas déjà présent, ne rien faire
    }

    // Mode normal : créer un nouveau canvas
    // Supprimer l'ancien canvas s'il existe
    const oldCanvas = this.container.querySelector('canvas');
    if (oldCanvas) {
      oldCanvas.remove();
    }

    // Créer le canvas
    this.canvas = document.createElement('canvas');
    this.canvas.id = this.canvasId;
    this.canvas.className = 'w-full h-full';
    this.canvas.style.minHeight = CONFIG.MIN_CANVAS_HEIGHT + 'px';
    this.container.appendChild(this.canvas);
    console.log('✅ Canvas créé:', this.canvasId);
  }

  async createChart() {
    if (!this.canvas) {
      console.error('❌ Canvas non disponible');
      return;
    }

    // Détruire l'ancien graphique s'il existe
    if (this.chart) {
      this.chart.destroy();
      this.chart = null;
    }

    // 🚀 v2.2.0: Import dynamique du module shared-chart-manager
    try {
      const { createProductionChartConfig } = await import('./shared-chart-manager.js');
      
      console.log('📊 [v2.2.0] Création graphique principal avec shared-chart-manager...');
      
      const ctx = this.canvas.getContext('2d');
      const chartConfig = createProductionChartConfig({
        maxDowntime: 60,
        showLegend: true
      });
      
      this.chart = new Chart(ctx, chartConfig);

      console.log('✅ [v2.2.0] Graphique Chart.js créé via shared-chart-manager');
      console.log('   - Source: createProductionChartConfig({ maxDowntime: 60 })');
      
      // Forcer un premier rendu
      this.chart.update('none');
      
    } catch (error) {
      console.error('❌ Erreur création graphique:', error);
    }
  }

  calculateDowntime(produced, hour) {
    // Cette fonction est appelée uniquement pour les heures AVEC saisie
    // Pour les heures SANS saisie, on retourne directement 0 dans loadDataFromTable()
    
    // ✅ CORRECTION CRITIQUE: Utiliser l'objectif horaire dynamique au lieu de CONFIG.THEORETICAL_RATE fixe
    const currentTarget = window.dashboard?.getCurrentHourlyTarget() || 2400;
    const theoreticalRate = currentTarget / 60; // Taux par minute DYNAMIQUE
    
    // 🎯 v4.0.118: NE PLUS utiliser les pauses hardcodées (10h-11h, 17h-18h)
    // L'opérateur déclare ses pauses via les justifications à n'importe quel moment
    // Les calculs TRS/TRG utilisent UNIQUEMENT les justifications déclarées
    const productionMinutes = 60; // Toujours 60 minutes - les pauses sont gérées par justifications
    
    const expectedProduction = productionMinutes * theoreticalRate;
    
    // Calculer le temps d'arrêt basé sur la production réelle
    const downtime = Math.max(0, (expectedProduction - produced) / theoreticalRate);
    
    // 🔇 v2.9.11.2: Log uniquement en mode DEBUG pour éviter spam console
    if (CONFIG.DEBUG) {
      console.log(`📊 [calculateDowntime] ${hour}: Produit=${produced}, Attendu=${expectedProduction.toFixed(0)}, Arrêt=${downtime.toFixed(1)}min (objectif=${currentTarget}/h)`);
    }
    
    return downtime;
  }


  async loadDataFromTable() {
    // 🔥 v9.3.17: NOUVELLE REDIRECTION - Charger depuis D1 (source unique)
    // ❌ SUPPRIMÉ: loadDataFromContext() (utilisait AppContext qui peut être obsolète)
    // ✅ NOUVEAU: loadDataFromD1() (lecture directe Cloudflare D1)
    console.log('🔄 [v9.3.17] loadDataFromTable() → REDIRIGÉ vers loadDataFromD1()');
    await this.loadDataFromD1();
  }

  /**
   * 🆕 v4.0.159: LECTURE DEPUIS AppContext (SOURCE DE VÉRITÉ UNIQUE)
   * 🛑 v4.0.168: PROTECTION ANTI-BOUCLE - Ajouter réentrance guard
   * Cette méthode remplace loadDataFromTable() pour éliminer la lecture du DOM
   * 
   * CRITÈRE D'ACCEPTATION:
   * - Aucun querySelectorAll/querySelector utilisé pour les données
   * - Lecture UNIQUEMENT depuis window.AppContext.hourlyMetrics
   * - Le log '📊 X lignes extraites du tableau' NE DOIT PLUS APPARAÎTRE
   * - Le graphique affiche le MÊME nombre de points que les lignes BDD (13, pas 8)
   * - 🛑 PROTECTION: Ne peut pas être appelé plus d'une fois par 2 secondes
   */
  loadDataFromContext() {
    // ⚠️ v9.3.17: MÉTHODE OBSOLÈTE - Préférer loadDataFromD1()
    console.warn('⚠️ [v9.3.17] loadDataFromContext() est OBSOLÈTE - Utilisez loadDataFromD1() pour données temps réel depuis D1');
    
    // 🛑 v4.0.168: ANTI-BOUCLE - Protection réentrance
    const now = Date.now();
    if (this._lastLoadTime && (now - this._lastLoadTime < 2000)) {
      console.warn(`🛑 [v4.0.168 ANTI-LOOP] loadDataFromContext() bloqué - Dernier appel il y a ${now - this._lastLoadTime}ms`);
      return;
    }
    this._lastLoadTime = now;
    
    if (CONFIG.DEBUG) console.log('📊 [v4.0.159] Chargement données depuis AppContext (OBSOLÈTE - Source non temps réel)...');
    
    // Vérifier que AppContext existe et contient des données
    if (!window.AppContext || !window.AppContext.hourlyMetrics) {
      if (CONFIG.DEBUG) console.warn('⚠️ [v4.0.159] AppContext.hourlyMetrics non disponible');
      return;
    }
    
    const hourlyMetrics = window.AppContext.hourlyMetrics;
    
    if (!Array.isArray(hourlyMetrics) || hourlyMetrics.length === 0) {
      if (CONFIG.DEBUG) console.log('📊 [v4.0.159] Aucune métrique horaire disponible');
      return;
    }
    
    // ✅ TRANSFORMATION: hourlyMetrics → format graphique
    // 🎯 v4.0.266: CRITIQUE - Appliquer impactTRS pour affichage graphique correct
    const data = hourlyMetrics.map(metric => {
      const downtime = metric.downtime || 0;
      const impactTRS = metric.impactTRS !== undefined ? metric.impactTRS : 1;
      const impactTRG = metric.impactTRG !== undefined ? metric.impactTRG : 1; // 🐛 v9.3.7: Lire impactTRG
      
      // 🔥 Si impactTRS = 0 (arrêt PLANIFIÉ), le downtime affiché doit être 0 pour TRS
      // Mais le downtime total (brut) reste pour traçabilité
      const downtimeTRS = impactTRS === 0 ? 0 : downtime;
      
      if (CONFIG.DEBUG && impactTRS === 0) {
        console.log(`📊 [v4.0.266] ${metric.hour} T${metric.team}: Arrêt PLANIFIÉ (impactTRS=0) - Downtime graphique: ${downtime}min → ${downtimeTRS}min`);
      }
      
      return {
        hour: metric.hour,
        team: metric.team,
        produced: metric.quantityProduced || 0,
        compliant: metric.quantityCompliant || 0,
        downtime: downtimeTRS,  // 🔥 v4.0.266: Downtime ajusté selon impactTRS
        downtimeBrut: downtime, // Conserver downtime brut pour traçabilité
        impactTRS: impactTRS,   // Conserver flag pour debugging
        impactTRG: impactTRG,   // 🐛 v9.3.7: Conserver flag pour debugging TRG
        trs: Math.max(0, Math.min(100, metric.trs || 0)),
        trg: Math.max(0, Math.min(100, metric.efficiency || 0))  // efficiency = TRG pour graphique
      };
    });
    
    if (CONFIG.DEBUG) {
      console.log(`✅ [v4.0.159] ${data.length} métriques horaires depuis AppContext (PAS depuis DOM)`);
      console.log(`✅ [v4.0.159] Exemple: ${data[0].hour} - TRS=${data[0].trs.toFixed(1)}%, Produits=${data[0].produced}`);
    }
    
    if (data.length > 0) {
      this.updateChartData(data);
    }
  }

  /**
   * 🚀 v9.6.8: NOUVEAU - Charger depuis freshData OU D1
   * Priorité 1: AppContext.freshData (déjà synchronisé avec D1 via verified_data)
   * Fallback: Appel API D1 si freshData non disponible
   * 
   * AVANTAGE: Pas de requête réseau si freshData est à jour
   * @returns {Promise<void>}
   */
  async loadDataFromFreshDataOrD1() {
    // 🚀 v9.6.8: Vérifier si freshData est disponible et à jour
    if (window.AppContext?.freshData?.length > 0) {
      console.log(`📊 [v9.6.8] Chargement IMMÉDIAT depuis AppContext.freshData (${window.AppContext.freshData.length} lignes)`);
      try {
        await this.updateChartFromData(window.AppContext.freshData);
        console.log('✅ [v9.6.8] Graphique mis à jour depuis freshData (AUCUNE requête réseau)');
        return;
      } catch (error) {
        console.warn('⚠️ [v9.6.8] Erreur freshData, fallback sur D1:', error);
      }
    }
    
    // Fallback: Charger depuis D1
    console.log('🔄 [v9.6.8] freshData non disponible, fallback sur D1...');
    await this.loadDataFromD1();
  }
  
  /**
   * 🔥 v9.3.16: Charger données DIRECTEMENT depuis Cloudflare D1
   * Appel API temps réel pour obtenir les données fraîches depuis la base
   * @returns {Promise<void>}
   */
  async loadDataFromD1() {
    // 🔥 v9.6.44: BLOQUER pendant un ROLLBACK pour éviter d'écraser la valeur restaurée
    if (window.ROLLBACK_IN_PROGRESS) {
      console.log('🛑 [v9.6.44] loadDataFromD1() BLOQUÉ - ROLLBACK en cours');
      console.log('   📦 Cellule protégée:', window.ROLLBACK_PROTECTED_CELL);
      return; // NE PAS recharger le graphique pendant un rollback
    }
    
    console.log('📡 [v9.3.16] Chargement DIRECT depuis Cloudflare D1...');
    
    try {
      // 🔍 Obtenir la date courante (depuis date selector ou aujourd'hui)
      const dateInput = document.getElementById('productionDate');
      const currentDate = dateInput ? dateInput.value : new Date().toISOString().split('T')[0];
      
      console.log(`📅 [v9.3.16] Date: ${currentDate}`);
      
      // 🔥 APPEL API DIRECT vers Cloudflare D1
      // 🔖 v9.4.9: Envoyer bookmark D1 pour read-after-write consistency
      const bookmark = window.productionSync?.getD1Bookmark?.() || null;
      const headers = bookmark ? { 'x-d1-bookmark': bookmark } : {};
      
      const response = await fetch(`/api/production/${currentDate}`, { headers });
      
      if (!response.ok) {
        throw new Error(`API error: ${response.status} ${response.statusText}`);
      }
      
      const apiResponse = await response.json();
      
      // 🔥 v9.3.18: FIX - Extraire le tableau data depuis la réponse API
      const apiData = apiResponse.success ? apiResponse.data : [];
      console.log(`✅ [v9.3.16] ${apiData.length} lignes reçues depuis D1`);
      
      if (apiData.length === 0) {
        console.warn('⚠️ [v9.3.16] Aucune donnée D1 pour cette date');
        return;
      }
      
      // 🔧 TRANSFORMATION: Format API → Format graphique
      // 🔥 v9.6.9 FIX: Préserver NULL au lieu de convertir en 0 pour les heures non saisies
      const chartData = apiData.map(row => {
        // Calculer TRS et TRG selon formules
        // 🎯 v9.6.9: NULL = non saisi (ignorer), 0 = saisi par opérateur (traiter)
        const rawProduced = row.quantity_produced;
        const produced = (rawProduced === null || rawProduced === undefined || rawProduced === '') ? 0 : parseInt(rawProduced);
        const rawCompliant = row.quantity_compliant;
        const compliant = (rawCompliant === null || rawCompliant === undefined || rawCompliant === '') ? 0 : parseInt(rawCompliant);
        // 🎯 v9.6.9: Marquer si heure non travaillée pour affichage graphique
        const isNonWorked = (rawProduced === null || rawProduced === undefined || rawProduced === '');
        const downtime = parseFloat(row.downtime_minutes) || 0;
        const objective = parseInt(row.hourlyTarget) || 2400;
        
        // 🔥 v10.3.2 AFNOR NF E60-182: Calculs conformes à la norme
        
        // 1. DISPONIBILITÉ = Temps de fonctionnement / Temps d'ouverture
        const availability = Math.max(0, Math.min(100, ((60 - downtime) / 60) * 100));
        
        // 2. PERFORMANCE = Production / (Temps fonctionnement × Cadence théorique)
        // AFNOR: Performance basée sur temps de FONCTIONNEMENT, pas sur objectif horaire total
        const operatingTime = 60 - downtime;
        const performance = calculatePerformance(produced, objective, operatingTime);
        
        // 3. QUALITÉ = Pièces conformes / Pièces produites
        const quality = produced > 0 ? Math.min(100, (compliant / produced) * 100) : 100;
        
        // 🔥 TRS (Taux de Rendement Synthétique) - AFNOR NF E60-182
        // TRS = Disponibilité (sans arrêts planifiés) × Performance × Qualité / 10000
        const impactTRSValue = row.impact_trs !== undefined ? row.impact_trs : 1;
        const downtimeTRS = impactTRSValue === 0 ? 0 : downtime; // Exclure arrêts planifiés
        const availabilityTRS = Math.max(0, Math.min(100, ((60 - downtimeTRS) / 60) * 100));
        const operatingTimeTRS = 60 - downtimeTRS;
        const performanceTRS = calculatePerformance(produced, objective, operatingTimeTRS);
        const trs = (availabilityTRS * performanceTRS * quality) / 10000;
        
        // 🔥 TRG (Taux de Rendement Global) - AFNOR NF E60-182
        // TRG = Disponibilité (avec TOUS les arrêts) × Performance × Qualité / 10000
        const availabilityTRG = availability; // Tous les arrêts comptés
        const operatingTimeTRG = 60 - downtime;
        const performanceTRG = calculatePerformance(produced, objective, operatingTimeTRG);
        const trg = (availabilityTRG * performanceTRG * quality) / 10000;
        
        // 🎯 Appliquer impactTRS pour downtime affiché
        const impactTRS = row.impact_trs !== undefined ? row.impact_trs : 1;
        const impactTRG = row.impact_trg !== undefined ? row.impact_trg : 1;
        const downtimeDisplay = impactTRS === 0 ? 0 : downtime;
        
        if (CONFIG.DEBUG) {
          console.log(`📊 [v9.3.16] ${row.hour} T${row.team_number}: TRS=${trs.toFixed(1)}% TRG=${trg.toFixed(1)}% Prod=${produced} Down=${downtimeDisplay}min`);
        }
        
        return {
          hour: row.hour,
          team: row.team_number,
          produced: produced,
          compliant: compliant,
          downtime: downtimeDisplay,
          downtimeBrut: downtime,
          impactTRS: impactTRS,
          impactTRG: impactTRG,
          trs: Math.max(0, Math.min(100, trs)),
          trg: Math.max(0, Math.min(100, trg))
        };
      });
      
      console.log(`✅ [v9.3.16] ${chartData.length} points transformés pour graphique`);
      
      // 🚨 v10.3.2: CHARGER LES JUSTIFICATIONS D'ARRÊTS depuis downtime_justifications
      try {
        console.log('🔄 [v10.3.2] Chargement justifications arrêts...');
        const justificationsResponse = await fetch(`/api/downtime-justifications/${currentDate}`);
        
        if (justificationsResponse.ok) {
          const justificationsData = await justificationsResponse.json();
          const justifications = justificationsData.justifications || [];
          console.log(`✅ [v10.3.2] ${justifications.length} justifications chargées`);
          
          // 📊 ENRICHIR chartData avec les justifications par heure/équipe
          chartData.forEach(point => {
            // Trouver toutes les justifications pour cette heure et équipe
            const hourJustifications = justifications.filter(j => 
              j.hour === point.hour && j.team_number === point.team
            );
            
            if (hourJustifications.length > 0) {
              point.justifications = hourJustifications;
              point.downtimeJustified = hourJustifications.reduce((sum, j) => sum + (j.duration_minutes || 0), 0);
              
              // 🔥 v10.3.2 FIX: RECALCULER TRS/TRG avec justifications détaillées
              // Calculer downtimeTRS (seulement arrêts NON planifiés)
              const downtimeTRS = hourJustifications
                .filter(j => j.impactTRS !== 0)
                .reduce((sum, j) => sum + (j.duration_minutes || 0), 0);
              
              // Calculer downtimeTRG (TOUS les arrêts)
              const downtimeTRG = hourJustifications
                .reduce((sum, j) => sum + (j.duration_minutes || 0), 0);
              
              // Recalculer TRS avec downtimeTRS
              const availabilityTRS = Math.max(0, Math.min(100, ((60 - downtimeTRS) / 60) * 100));
              const operatingTimeTRS = Math.max(0, 60 - downtimeTRS);
              const performanceTRS = calculatePerformance(point.produced, point.objective || 2400, operatingTimeTRS);
              const quality = point.produced > 0 ? Math.min(100, (point.compliant / point.produced) * 100) : 100;
              point.trs = Math.max(0, Math.min(100, (availabilityTRS * performanceTRS * quality) / 10000));
              
              // Recalculer TRG avec downtimeTRG
              const availabilityTRG = Math.max(0, Math.min(100, ((60 - downtimeTRG) / 60) * 100));
              const operatingTimeTRG = Math.max(0, 60 - downtimeTRG);
              const performanceTRG = calculatePerformance(point.produced, point.objective || 2400, operatingTimeTRG);
              point.trg = Math.max(0, Math.min(100, (availabilityTRG * performanceTRG * quality) / 10000));
              
              console.log(`📋 [v10.3.2] ${point.hour} T${point.team}: ${hourJustifications.length} justifications (${point.downtimeJustified} min) → TRS=${point.trs.toFixed(1)}% TRG=${point.trg.toFixed(1)}%`);
            }
          });
        } else {
          console.warn(`⚠️ [v10.3.2] Impossible de charger justifications: ${justificationsResponse.status}`);
        }
      } catch (justError) {
        console.error('❌ [v10.3.2] Erreur chargement justifications:', justError);
        // Ne pas bloquer l'affichage du graphique si les justifications échouent
      }
      
      // 📊 Mettre à jour le graphique
      if (chartData.length > 0) {
        this.updateChartData(chartData);
        console.log('🎨 [v9.3.16] Graphique mis à jour depuis D1');
      }
      
    } catch (error) {
      console.error('❌ [v9.3.16] Erreur chargement D1:', error);
      throw error;
    }
  }
  
  /**
   * 🚀 v9.6.8: Mettre à jour le graphique depuis un tableau de données
   * Utilisé pour freshData ou toute source de données déjà en mémoire
   * @param {Array} dataArray - Tableau de données (format API ou freshData)
   * @returns {Promise<void>}
   */
  async updateChartFromData(dataArray) {
    if (!dataArray || dataArray.length === 0) {
      console.warn('⚠️ [v9.6.8] updateChartFromData: Aucune donnée');
      return;
    }
    
    // 🔧 TRANSFORMATION: Format données → Format graphique
    // Supporte les deux formats: API (quantity_produced) et freshData (quantity_produced ou quantityProduced)
    // 🔥 v9.6.9 FIX: Préserver NULL au lieu de convertir en 0 pour les heures non saisies
    const chartData = dataArray.map(row => {
      // Supporter les deux formats de noms de propriétés (snake_case ET camelCase)
      // 🎯 v9.6.9: NULL = non saisi (ignorer), 0 = saisi par opérateur (traiter)
      // 🔥 v9.6.11: FIX - Supporter TOUS les formats de nommage pour compatibilité freshData/API
      const rawProduced = row.quantity_produced ?? row.quantityProduced;
      const produced = (rawProduced === null || rawProduced === undefined || rawProduced === '') ? 0 : parseInt(rawProduced);
      const rawCompliant = row.quantity_compliant ?? row.quantityCompliant;
      const compliant = (rawCompliant === null || rawCompliant === undefined || rawCompliant === '') ? 0 : parseInt(rawCompliant);
      // 🎯 v9.6.9: Marquer si heure non travaillée pour affichage graphique
      const isNonWorked = (rawProduced === null || rawProduced === undefined || rawProduced === '');
      // 🔥 v9.6.11 FIX: Supporter downtime_minutes ET downtime ET downtimeJustified
      const downtime = parseFloat(row.downtime_minutes ?? row.downtime ?? row.downtimeJustified) || 0;
      const objective = parseInt(row.hourlyTarget ?? row.hourly_target ?? row.hourlyTarget) || 2400;
      const team = row.team_number ?? row.team ?? 1;
      
      // 🔥 v10.3.2 AFNOR NF E60-182: Calculs conformes à la norme
      
      // 1. DISPONIBILITÉ = Temps de fonctionnement / Temps d'ouverture
      const availability = Math.max(0, Math.min(100, ((60 - downtime) / 60) * 100));
      
      // 2. PERFORMANCE = Production / (Temps fonctionnement × Cadence théorique)
      // AFNOR: Performance basée sur temps de FONCTIONNEMENT, pas sur objectif horaire total
      const operatingTime = 60 - downtime;
      const performance = calculatePerformance(produced, objective, operatingTime);
      
      // 3. QUALITÉ = Pièces conformes / Pièces produites
      const quality = produced > 0 ? Math.min(100, (compliant / produced) * 100) : 100;
      
      // 🔥 v10.3.2 TRS/TRG: Utiliser downtimeTRS et downtimeTRG de freshData si disponibles
      // freshData contient les downtimes séparés calculés depuis les justifications
      const downtimeTRSValue = row.downtimeTRS ?? (row.impactTRS === 0 ? 0 : downtime);
      const downtimeTRGValue = row.downtimeTRG ?? downtime;
      
      // 🔥 TRS (Taux de Rendement Synthétique) - AFNOR NF E60-182
      // TRS = Disponibilité (sans arrêts planifiés) × Performance × Qualité / 10000
      const availabilityTRS = Math.max(0, Math.min(100, ((60 - downtimeTRSValue) / 60) * 100));
      const operatingTimeTRS = 60 - downtimeTRSValue;
      const performanceTRS = calculatePerformance(produced, objective, operatingTimeTRS);
      const trs = (availabilityTRS * performanceTRS * quality) / 10000;
      
      // 🔥 TRG (Taux de Rendement Global) - AFNOR NF E60-182
      // TRG = Disponibilité (avec TOUS les arrêts) × Performance × Qualité / 10000
      const availabilityTRG = Math.max(0, Math.min(100, ((60 - downtimeTRGValue) / 60) * 100));
      const operatingTimeTRG = 60 - downtimeTRGValue;
      const performanceTRG = calculatePerformance(produced, objective, operatingTimeTRG);
      const trg = (availabilityTRG * performanceTRG * quality) / 10000;
      
      const impactTRS = row.impact_trs ?? row.impactTRS ?? 1;
      const impactTRG = row.impact_trg ?? row.impactTRG ?? 1;
      const downtimeDisplay = impactTRS === 0 ? 0 : downtime;
      
      return {
        hour: row.hour,
        team: team,
        produced: produced,
        compliant: compliant,
        downtime: downtimeDisplay,
        downtimeBrut: downtime,
        downtimeJustified: 0,  // 🚨 v10.3.2: Initialisé à 0, sera enrichi par justifications
        impactTRS: impactTRS,
        impactTRG: impactTRG,
        trs: Math.max(0, Math.min(100, trs)),
        trg: Math.max(0, Math.min(100, trg))
      };
    });
    
    console.log(`✅ [v9.6.8] ${chartData.length} points transformés depuis freshData`);
    
    // 🔍 v9.6.11 DEBUG: Afficher les premières lignes avec données SOURCE et RÉSULTAT
    if (dataArray.length > 0) {
      const row0 = dataArray[0];
      console.log(`🔍 [v9.6.11 DEBUG] RAW DATA row[0]:`, JSON.stringify({
        quantity_produced: row0.quantity_produced,
        quantityProduced: row0.quantityProduced,
        quantity_compliant: row0.quantity_compliant,
        quantityCompliant: row0.quantityCompliant,
        downtime_minutes: row0.downtime_minutes,
        downtime: row0.downtime,
        impact_trs: row0.impact_trs,
        impactTRS: row0.impactTRS
      }));
    }
    const firstRows = chartData.slice(0, 5);
    console.log(`🔍 [v9.6.11 DEBUG] Premiers points TRANSFORMÉS:`, JSON.stringify(firstRows.map(r => ({
      hour: r.hour,
      produced: r.produced,
      compliant: r.compliant,
      downtime: r.downtime,
      trs: r.trs.toFixed(1),
      trg: r.trg.toFixed(1)
    }))));
    
    // 🚨 v10.3.2: CHARGER LES JUSTIFICATIONS D'ARRÊTS depuis downtime_justifications
    try {
      // Obtenir la date courante depuis le date selector
      const dateInput = document.getElementById('productionDate');
      const currentDate = dateInput ? dateInput.value : new Date().toISOString().split('T')[0];
      
      console.log('🔄 [v10.3.2] Chargement justifications arrêts...');
      const justificationsResponse = await fetch(`/api/downtime-justifications/${currentDate}`);
      
      if (justificationsResponse.ok) {
        const justificationsData = await justificationsResponse.json();
        const justifications = justificationsData.justifications || [];
        console.log(`✅ [v10.3.2] ${justifications.length} justifications chargées`);
        
        // 📊 ENRICHIR chartData avec les justifications par heure/équipe
        chartData.forEach(point => {
          // Trouver toutes les justifications pour cette heure et équipe
          const hourJustifications = justifications.filter(j => 
            j.hour === point.hour && j.team_number === point.team
          );
          
          if (hourJustifications.length > 0) {
            point.justifications = hourJustifications;
            point.downtimeJustified = hourJustifications.reduce((sum, j) => sum + (j.duration_minutes || 0), 0);
            
            // 🔥 v10.3.2 FIX: RECALCULER TRS/TRG avec justifications détaillées
            // Calculer downtimeTRS (seulement arrêts NON planifiés)
            const downtimeTRS = hourJustifications
              .filter(j => j.impactTRS !== 0)
              .reduce((sum, j) => sum + (j.duration_minutes || 0), 0);
            
            // Calculer downtimeTRG (TOUS les arrêts)
            const downtimeTRG = hourJustifications
              .reduce((sum, j) => sum + (j.duration_minutes || 0), 0);
            
            // Recalculer TRS avec downtimeTRS
            const availabilityTRS = Math.max(0, Math.min(100, ((60 - downtimeTRS) / 60) * 100));
            const operatingTimeTRS = Math.max(0, 60 - downtimeTRS);
            const objective = point.objective || 2400;
            const performanceTRS = calculatePerformance(point.produced, objective, operatingTimeTRS);
            const quality = point.produced > 0 ? Math.min(100, (point.compliant / point.produced) * 100) : 100;
            point.trs = Math.max(0, Math.min(100, (availabilityTRS * performanceTRS * quality) / 10000));
            
            // Recalculer TRG avec downtimeTRG
            const availabilityTRG = Math.max(0, Math.min(100, ((60 - downtimeTRG) / 60) * 100));
            const operatingTimeTRG = Math.max(0, 60 - downtimeTRG);
            const performanceTRG = calculatePerformance(point.produced, objective, operatingTimeTRG);
            point.trg = Math.max(0, Math.min(100, (availabilityTRG * performanceTRG * quality) / 10000));
            
            console.log(`📋 [v10.3.2] ${point.hour} T${point.team}: ${hourJustifications.length} justifications (${point.downtimeJustified} min) → TRS=${point.trs.toFixed(1)}% TRG=${point.trg.toFixed(1)}%`);
          }
        });
      } else {
        console.warn(`⚠️ [v10.3.2] Impossible de charger justifications: ${justificationsResponse.status}`);
      }
    } catch (justError) {
      console.error('❌ [v10.3.2] Erreur chargement justifications:', justError);
      // Ne pas bloquer l'affichage du graphique si les justifications échouent
    }
    
    // 📊 Mettre à jour le graphique
    if (chartData.length > 0) {
      this.updateChartData(chartData);
    }
  }

  /**
   * 🔧 v4.0.76: Sauvegarder TOUTES les lignes du tableau qui ont des données
   * Utilisé par le bouton "Actualiser Données" pour garantir que TOUTES les données
   * saisies sont envoyées à la base de données avant le refresh de l'historique
   */
  saveAllRowsWithData() {
    console.log('💾 [v4.0.76] Sauvegarde de TOUTES les lignes avec données...');
    
    const tbody = document.getElementById('productionTableBody');
    if (!tbody) {
      console.warn('⚠️ Tableau non trouvé');
      return;
    }

    const rows = tbody.querySelectorAll('tr[data-hour]');
    let savedCount = 0;
    let skippedCount = 0;
    
    rows.forEach(row => {
      const id = row.dataset.id;
      const hour = row.dataset.hour;
      const team = parseInt(row.dataset.team);
      
      const producedInput = row.querySelector('[data-field="quantity_produced"]');
      const compliantInput = row.querySelector('[data-field="quantity_compliant"]');
      
      if (id && hour && producedInput && compliantInput) {
        const produced = parseInt(producedInput.value) || 0;
        const compliant = parseInt(compliantInput.value) || 0;
        
        // Sauvegarder TOUTES les lignes, même celles avec 0+0
        // Car elles existent en base et doivent être à jour
        if (window.dashboard && typeof window.dashboard.saveRowData === 'function') {
          window.dashboard.saveRowData(id, hour, team, false); // false = pas auto-save
          savedCount++;
          console.log(`  ✅ Ligne ${hour} (ID=${id}): Produit=${produced}, Conforme=${compliant} → Sauvegarde`);
        } else {
          skippedCount++;
          console.warn(`  ⚠️ Ligne ${hour} (ID=${id}): Dashboard non disponible`);
        }
      }
    });

    console.log(`💾 [v4.0.76] Sauvegarde terminée: ${savedCount} lignes sauvegardées, ${skippedCount} ignorées`);
    
    // Afficher notification utilisateur
    if (savedCount > 0 && window.dashboard && typeof window.dashboard.showInfo === 'function') {
      window.dashboard.showInfo(`✅ ${savedCount} ligne(s) sauvegardée(s) en base de données`);
    }
  }

  updateChartData(data) {
    if (!this.chart) {
      console.warn('⚠️ Graphique non initialisé');
      return;
    }

    // Anti-oscillation : limiter la fréquence de mise à jour
    const now = Date.now();
    if (now - this.lastUpdateTime < CONFIG.ANTI_OSCILLATION) {
      if (CONFIG.DEBUG) console.log('⏱️ Mise à jour graphique trop fréquente, ignorée');
      return;
    }
    this.lastUpdateTime = now;

    console.log(`📈 Mise à jour graphique avec ${data.length} points`);

    // Extraire les données
    // 🔥 v4.0.252: Afficher quantité produite COLORÉE (🟢 si ≥ objectif, 🔴 si < objectif) en GRAS
    const currentTarget = window.dashboard?.getCurrentHourlyTarget() || 2400;
    const labels = data.map(d => {
      const produced = d.produced || 0;
      const colorIndicator = produced >= currentTarget ? '🟢' : '🔴';
      return `${d.hour}\n${colorIndicator} ${produced}`;
    });
    const producedData = data.map(d => d.produced);
    const compliantData = data.map(d => d.compliant);
    const objectiveData = data.map(() => currentTarget);
    // 🚨 v10.3.2 FIX CRITIQUE: Utiliser downtimeJustified si présent, sinon downtime
    // PROBLÈME: d.downtime contient le calcul théorique (avec impactTRS), pas les justifications
    // SOLUTION: Priorité à downtimeJustified (durée réelle des justifications)
    const downtimeData = data.map(d => d.downtimeJustified ?? d.downtime);
    const trsData = data.map(d => d.trs);
    const trgData = data.map(d => d.trg);
    
    // 🔍 v9.6.11 DEBUG: Afficher toutes les données pour diagnostic
    console.log(`🔍 [v9.6.11] producedData: [${producedData.join(', ')}]`);
    console.log(`🔍 [v9.6.11] compliantData: [${compliantData.join(', ')}]`);
    console.log(`🔍 [v9.6.11] downtimeData: [${downtimeData.join(', ')}]`);
    console.log(`🔍 [v9.6.11] trsData: [${trsData.map(v => v.toFixed(1)).join(', ')}]`);
    console.log(`🔍 [v9.6.11] trgData: [${trgData.map(v => v.toFixed(1)).join(', ')}]`);

    // ✅ CORRECTION CRITIQUE: Ajuster l'échelle de l'axe y1 (arrêts) en fonction de l'objectif
    // Pour que 60 minutes corresponde visuellement à l'objectif horaire sur l'axe y
    // Formule: max_y1 = 60 * (max_y / currentTarget)
    // Si objectif = 1000, max_y sera ~1200, donc max_y1 = 60 * 1.2 = 72
    // Cela fait que 60min est à la même hauteur visuelle que l'objectif
    const maxProduction = Math.max(...producedData, currentTarget) * 1.1; // +10% de marge
    const downtimeScale = (maxProduction / currentTarget) * 60;
    
    // 🔇 v2.9.11.2: Log uniquement en mode DEBUG
    if (CONFIG.DEBUG) {
      console.log(`📊 [Échelle dynamique] Objectif=${currentTarget}, MaxProd=${maxProduction.toFixed(0)}, ÉchelleArrêts=${downtimeScale.toFixed(1)}min`);
    }

    // Mettre à jour l'échelle de l'axe y1 dynamiquement
    this.chart.options.scales.y1.max = Math.ceil(downtimeScale / 10) * 10; // Arrondir à 10 sup
    
    // Mettre à jour les données du graphique
    this.chart.data.labels = labels;
    this.chart.data.datasets[0].data = producedData;
    this.chart.data.datasets[1].data = compliantData;
    this.chart.data.datasets[2].data = objectiveData;
    this.chart.data.datasets[3].data = downtimeData;
    this.chart.data.datasets[4].data = trsData;
    this.chart.data.datasets[5].data = trgData;
    
    // 🚨 v10.3.2: STOCKER les justifications d'arrêts pour le tooltip
    this.chart._justificationsData = data.map(d => d.justifications || []);
    if (CONFIG.DEBUG && data.some(d => d.justifications && d.justifications.length > 0)) {
      console.log('📋 [v10.3.2] Justifications stockées pour tooltip:', 
        data.filter(d => d.justifications).map(d => `${d.hour}: ${d.justifications.length} justif`)
      );
    }

    // Mise à jour sans animation pour éviter les saccades
    this.chart.update('none');

    // 🔇 v2.9.11.3: Log uniquement en mode DEBUG
    if (CONFIG.DEBUG) {
      console.log('✅ Graphique mis à jour');
    }
    if (CONFIG.DEBUG) {
      console.log('📊 Résumé:', {
        production_moyenne: (producedData.reduce((a, b) => a + b, 0) / data.length).toFixed(0),
        downtime_total: downtimeData.reduce((a, b) => a + b, 0).toFixed(0),
        trs_moyen: (trsData.reduce((a, b) => a + b, 0) / data.length).toFixed(1) + '%',
        trg_moyen: (trgData.reduce((a, b) => a + b, 0) / data.length).toFixed(1) + '%'
      });
    }

    // Synchroniser les jauges TRS/TRG
    this.syncGauges(trsData, trgData);
  }

  syncGauges(trsData, trgData) {
    // 🔥🔥🔥 v9.6.98: DÉSACTIVÉ - Cette fonction utilisait l'ancienne formule via trsManager
    // Les jauges sont maintenant mises à jour par updateTRSGauges() avec formule AFNOR
    // via calculateAllMetrics() qui utilise AppContext.freshData
    console.log('🛡️ [v9.6.98] syncGauges DÉSACTIVÉ - Jauges gérées par updateTRSGauges AFNOR');
    return;
    
    // ANCIEN CODE DÉSACTIVÉ:
    // if (!window.trsManager) return;
    // try {
    //   const metrics = window.trsManager.calculateMetricsFromTable();
    //   if (metrics) {
    //     window.trsManager.trsValue = metrics.trs;
    //     ...
    //   }
    // } catch (error) {
    //   console.error('❌ Erreur sync jauges:', error);
    // }
  }

setupTableListeners() {
    // En mode fullscreen/détaché, ne pas écouter le tableau (pas de tableau présent)
    if (this.canvasId !== 'productionChart') {
      console.log('👂 Mode fullscreen/détaché : pas d\'écoute tableau');
      return;
    }
    
    console.log('👂 Configuration écoute événements tableau...');
    
    // Écouter les changements sur tous les inputs du tableau
    document.addEventListener('input', (e) => {
      const target = e.target;
      
      // Vérifier si c'est un input du tableau de production
      if (target.matches('[data-field="quantity_produced"], [data-field="quantity_compliant"]')) {
        if (CONFIG.DEBUG) console.log('📝 Modification détectée dans le tableau');
        
        // 🔥 v9.3.17: Debounce géré par production-sync.js
        // Ne rien faire ici - le graphique sera mis à jour automatiquement depuis D1
        // après sauvegarde (via updateGraphAfterSave dans production-sync.js)
      }
    });

    // Écouter le bouton "Actualiser Données"
    const updateBtn = document.getElementById('updateDataBtn');
    if (updateBtn) {
      updateBtn.addEventListener('click', async () => {
        console.log('🔄 Actualisation manuelle demandée');
        // 🔥 v9.3.17: Charger depuis D1 au lieu de AppContext
        await this.loadDataFromD1();
        
        // 🔧 v4.0.76: SAUVEGARDER TOUTES LES LIGNES AVEC DONNÉES avant refresh historique
        this.saveAllRowsWithData();
        
        // 🔧 v4.0.74: Forcer refresh historique après actualisation manuelle
        // 🔧 v4.0.75: forceRefresh=true pour bypass hash comparison
        if (window.dateNavigation && typeof window.dateNavigation.loadHistoryDays === 'function') {
          window.dateNavigation.loadHistoryDays(true);
        }
      });
    }

    console.log('✅ Écoute événements configurée');
  }

  /**
   * Met à jour UNIQUEMENT le dataset 'Objectif' (index 2) du graphique.
   */
  updateObjectiveDataset(newObjectiveValue) {
    if (!this.chart) {
      console.warn("📈 [Chart] Instance Chart.js non prête.");
      return;
    }

    const objectiveDatasetIndex = 2;

    if (this.chart.data && this.chart.data.datasets && this.chart.data.datasets[objectiveDatasetIndex]) {
      try {
        const numericValue = parseFloat(newObjectiveValue) || 2400;
        const newObjectiveData = Array(this.chart.data.labels.length).fill(numericValue);
        
        this.chart.data.datasets[objectiveDatasetIndex].data = newObjectiveData;
        this.chart.update('none');
        
        console.log(`✅ [Chart] Dataset Objectif mis à jour : ${numericValue}`);
      } catch (error) {
        console.error('📈 [Chart] Erreur MAJ dataset Objectif :', error);
      }
    } else {
      console.warn(`📈 [Chart] Dataset Objectif (index ${objectiveDatasetIndex}) non trouvé.`);
    }
  }

/**
   * 🖥️ Sauvegarde les données dans localStorage pour synchronisation
   * 🔥 v2.6.36: NE sauvegarder QUE depuis l'instance principale (pas fullscreen/detached)
   * 🚀 v4.0.6: Ne sauvegarder QUE si les données ont changé
   */
  saveDataToStorage() {
    // 🚨 v2.6.36: Empêcher sauvegarde depuis instances secondaires
    if (this.canvasId !== 'productionChart') {
      if (CONFIG.DEBUG) console.log(`⏭️ [v2.6.36] Sauvegarde ignorée pour ${this.canvasId} (seule instance principale sauvegarde)`);
      return; // ❌ Ne sauvegarder que depuis l'instance principale
    }
    
    try {
      if (this.chart && this.chart.data) {
        const data = this.chart.data.labels.map((label, index) => ({
          hour: label,
          produced: this.chart.data.datasets[0].data[index] || 0,
          compliant: this.chart.data.datasets[1].data[index] || 0,
          objective: this.chart.data.datasets[2].data[index] || 0,
          downtime: this.chart.data.datasets[3].data[index] || 0,
          trs: this.chart.data.datasets[4].data[index] || 0,
          trg: this.chart.data.datasets[5].data[index] || 0
        }));
        
        // 🚀 v4.0.6: Vérifier si les données ont réellement changé
        const newDataString = JSON.stringify(data);
        const previousDataString = localStorage.getItem('productionChartData');
        
        if (newDataString === previousDataString) {
          // ⏭️ Aucun changement détecté, pas de sauvegarde
          if (CONFIG.DEBUG) console.log('⏭️ [v4.0.6] Sauvegarde ignorée: données identiques');
          return;
        }
        
        // ✅ Les données ont changé, on sauvegarde
        localStorage.setItem('productionChartData', newDataString);
        localStorage.setItem('productionChartLastUpdate', Date.now().toString());
        console.log('💾 [v4.0.6 Instance principale] Données sauvegardées dans localStorage:', data.length, 'points (changement détecté)');
      }
    } catch (error) {
      console.error('❌ Erreur sauvegarde données:', error);
    }
  }

  /**
   * 🔥 v9.0.5: MISE À JOUR IMMÉDIATE depuis saisie utilisateur
   * Lecture directe DOM pour mise à jour temps réel du graphique
   * SANS passer par AppContext (évite anti-loop et latence)
   */
  updateFromInputChange() {
    console.log('⚡ [v9.0.5] Mise à jour graphique depuis saisie utilisateur...');
    
    const tbody = document.getElementById('productionTableBody');
    if (!tbody) {
      console.warn('⚠️ Tableau non trouvé');
      return;
    }

    const rows = tbody.querySelectorAll('tr[data-hour]');
    const data = [];
    
    rows.forEach(row => {
      const hour = row.dataset.hour;
      const team = parseInt(row.dataset.team);
      const producedInput = row.querySelector('[data-field="quantity_produced"]');
      const compliantInput = row.querySelector('[data-field="quantity_compliant"]');
      
      if (hour && producedInput && compliantInput) {
        const producedRaw = producedInput.value || '';
        const compliantRaw = compliantInput.value || '';
        
        // 🔥 v9.0.5: IGNORER lignes vides (comme extractDataFromTable v9.0.1)
        if (producedRaw === '' || producedRaw === '0') {
          return; // Skip
        }
        
        const produced = parseInt(producedRaw);
        const compliant = compliantRaw !== '' ? parseInt(compliantRaw) : 0;
        
        // Calculer downtime
        const downtime = window.ProductionCalc 
          ? window.ProductionCalc.calculateDowntime(produced, hour, 2400, false, compliant)
          : 0;
        
        // Calculer TRS/TRG
        const tableData = [{
          quantityProduced: produced,
          quantityCompliant: compliant,
          downtime: downtime,
          hour: hour,
          team: team
        }];
        
        const metrics = window.ProductionCalc 
          ? window.ProductionCalc.calculateTRSMetrics(tableData, 2400)
          : { trs: 0, trg: 0 };
        
        data.push({
          hour: hour,
          team: team,
          produced: produced,
          compliant: compliant,
          downtime: downtime,
          trs: metrics.trs || 0,
          trg: (metrics.performance * metrics.quality) / 100 || 0
        });
      }
    });
    
    console.log(`✅ [v9.0.5] ${data.length} lignes extraites du DOM pour graphique`);
    
    if (data.length > 0) {
      this.updateChartData(data);
    }
  }

  destroy() {
    if (this.chart) {
      this.chart.destroy();
      this.chart = null;
    }
    // Ne pas supprimer le canvas du DOM si c'est le canvas fullscreen
    // car il est défini dans le HTML et doit persister
    if (this.canvas && this.canvas.id !== 'productionChartFullscreen') {
      this.canvas.remove();
    }
    this.canvas = null;
    console.log('🗑️ ProductionChart détruit (canvas conservé si fullscreen)');
  }
}

// ================================================================
// FONCTIONS GLOBALES : PLEIN ÉCRAN ET DÉTACHEMENT
// ================================================================

let fullscreenChartInstance = null;

/**
 * 🖥️ Ouvre le graphique en mode plein écran
 */
function openFullscreen() {
  console.log('🖥️ Ouverture mode plein écran...');
  
  const modal = document.getElementById('chartFullscreenModal');
  if (!modal) {
    console.error('❌ Modal fullscreen non trouvé');
    return;
  }
  
  // Détruire toute instance existante avant de créer une nouvelle
  if (fullscreenChartInstance) {
    console.log('🧹 Nettoyage de l\'instance fullscreen existante...');
    fullscreenChartInstance.destroy();
    fullscreenChartInstance = null;
  }
  
  // Afficher le modal
  modal.classList.remove('hidden');
  
  // Attendre que le modal soit visible et le DOM mis à jour
  setTimeout(async () => {
    try {
      await waitForChartJS();
      
      const canvas = document.getElementById('productionChartFullscreen');
      if (!canvas) {
        console.error('❌ Canvas fullscreen non trouvé');
        console.log('🔍 Recherche du modal dans le DOM:', !!document.getElementById('chartFullscreenModal'));
        console.log('🔍 État du modal:', modal.classList.contains('hidden') ? 'caché' : 'visible');
        return;
      }
      
      console.log('✅ Canvas fullscreen trouvé, création instance...');
      
      // Créer l'instance avec le canvasId
      fullscreenChartInstance = new ProductionChart('productionChartFullscreen');
      
      // Attendre que l'instance soit prête
      setTimeout(() => {
        // Copier les données du graphique principal
        console.log('🔍 Vérification window.productionChart:', !!window.productionChart);
        console.log('🔍 Vérification chart principal:', !!(window.productionChart && window.productionChart.chart));
        console.log('🔍 Vérification fullscreenChartInstance:', !!fullscreenChartInstance);
        console.log('🔍 Vérification chart fullscreen:', !!(fullscreenChartInstance && fullscreenChartInstance.chart));
        
        if (window.productionChart && window.productionChart.chart && fullscreenChartInstance && fullscreenChartInstance.chart) {
          console.log('📊 Copie des données du graphique principal...');
          
          const mainChart = window.productionChart.chart;
          const fullscreenChart = fullscreenChartInstance.chart;
          
          console.log('📊 Données graphique principal - Labels:', mainChart.data.labels.length);
          console.log('📊 Données graphique principal - Datasets:', mainChart.data.datasets.map((d, i) => `${i}:${d.data.length}`));
          
          // Copier les labels (heures)
          fullscreenChart.data.labels = [...mainChart.data.labels];
          console.log('📊 Labels copiés:', fullscreenChart.data.labels);
          
          // Copier chaque dataset
          mainChart.data.datasets.forEach((dataset, index) => {
            if (fullscreenChart.data.datasets[index]) {
              fullscreenChart.data.datasets[index].data = [...dataset.data];
              console.log(`📊 Dataset ${index} (${dataset.label}) copié:`, dataset.data.length, 'points');
            }
          });
          
          // ✅ CORRECTION v1.4.11: Forcer le resize du graphique pour adaptation écran
          // Appliquer d'abord la correction Y1 dynamique
          const currentTarget = window.dashboard?.getCurrentHourlyTarget() || 2400;
          const producedData = fullscreenChart.data.datasets[0].data;
          const maxProduction = Math.max(...producedData, currentTarget) * 1.1;
          const downtimeScale = (maxProduction / currentTarget) * 60;
          fullscreenChart.options.scales.y1.max = Math.ceil(downtimeScale / 10) * 10;
          
          // 🔇 v2.9.11.2: Log uniquement en mode DEBUG
          if (CONFIG.DEBUG) {
            console.log(`📊 [Fullscreen - Échelle dynamique] Objectif=${currentTarget}, MaxProd=${maxProduction.toFixed(0)}, Y1Max=${fullscreenChart.options.scales.y1.max}`);
          }
          
          // Forcer la mise à jour avec resize
          fullscreenChart.resize();
          fullscreenChart.update('active');
          
          // Second resize après un court délai pour garantir adaptation
          setTimeout(() => {
            if (fullscreenChart) {
              fullscreenChart.resize();
              console.log('✅ Graphique fullscreen resize forcé - dimensions finales');
            }
          }, 100);
          
          console.log('✅ Données copiées et graphique mis à jour:', fullscreenChart.data.labels.length, 'points');
          console.log('📊 Chart fullscreen datasets:', fullscreenChart.data.datasets.map(d => d.data.length));
        } else {
          console.error('❌ Impossible de copier les données - Une des instances est manquante');
          if (!window.productionChart) console.error('  → window.productionChart manquant');
          if (window.productionChart && !window.productionChart.chart) console.error('  → window.productionChart.chart manquant');
          if (!fullscreenChartInstance) console.error('  → fullscreenChartInstance manquant');
          if (fullscreenChartInstance && !fullscreenChartInstance.chart) console.error('  → fullscreenChartInstance.chart manquant');
        }
        
        // Event listeners pour les toggles fullscreen
        setupFullscreenToggles();
      }, 500);
      
    } catch (error) {
      console.error('❌ Erreur création graphique fullscreen:', error);
    }
  }, 150);
}

/**
 * 🖥️ Ferme le mode plein écran
 */
function closeFullscreen() {
  console.log('🖥️ Fermeture mode plein écran...');
  
  // Détruire l'instance AVANT de cacher le modal
  if (fullscreenChartInstance) {
    console.log('🧹 Destruction de l\'instance fullscreen...');
    fullscreenChartInstance.destroy();
    fullscreenChartInstance = null;
  }
  
  const modal = document.getElementById('chartFullscreenModal');
  if (modal) {
    modal.classList.add('hidden');
    console.log('✅ Modal fullscreen caché');
  }
}

/**
 * 🪟 NOUVELLE FONCTION: Ouvre le graphique dans une fenêtre détachée
 * 
 * Architecture:
 * 1. Vérifie que les données du graphique principal existent
 * 2. Clone le graphique principal dans une nouvelle fenêtre popup
 * 3. Synchronise les données en temps réel via BroadcastChannel
 * 4. Gère la fermeture propre de la fenêtre
 */
let detachedWindow = null;
let detachedChannel = null;

function openDetached() {
  console.log('🪟 [DÉTACHEMENT] Initialisation...');
  
  // Vérifier que le graphique principal existe
  if (!window.productionChart || !window.productionChart.chart) {
    console.error('❌ [DÉTACHEMENT] Graphique principal non disponible');
    alert('⚠️ Le graphique principal n\'est pas encore chargé. Veuillez patienter.');
    return;
  }
  
  // Fermer la fenêtre existante si elle est ouverte
  if (detachedWindow && !detachedWindow.closed) {
    console.log('🔄 [DÉTACHEMENT] Fermeture de la fenêtre existante');
    detachedWindow.close();
  }
  
  // Configuration de la fenêtre popup - Maximiser l'espace disponible
  const width = Math.min(screen.availWidth - 100, 1600);
  const height = Math.min(screen.availHeight - 100, 1000);
  const left = Math.max(0, (screen.width - width) / 2);
  const top = Math.max(0, (screen.height - height) / 2);
  
  const features = [
    `width=${width}`,
    `height=${height}`,
    `left=${left}`,
    `top=${top}`,
    'resizable=yes',
    'scrollbars=no',
    'menubar=no',
    'toolbar=no',
    'location=no',
    'status=yes'
  ].join(',');
  
  console.log('🚀 [DÉTACHEMENT] Ouverture de la fenêtre popup...');
  
  // Ouvrir la popup
  detachedWindow = window.open('', 'GraphiqueDetache', features);
  
  if (!detachedWindow) {
    console.error('❌ [DÉTACHEMENT] Popup bloquée par le navigateur');
    alert('⚠️ Les popups sont bloquées.\n\nVeuillez autoriser les fenêtres popup pour ce site dans les paramètres de votre navigateur.');
    return;
  }
  
  // Construire le contenu HTML de la fenêtre détachée
  buildDetachedWindow(detachedWindow);
  
  // Initialiser le canal de communication
  setupBroadcastChannel();
  
  // Envoyer les données initiales
  sendInitialData();
  
  console.log('✅ [DÉTACHEMENT] Fenêtre détachée créée avec succès');
}

/**
 * 🏗️ Construit le contenu HTML de la fenêtre détachée
 * Design identique au mode plein écran
 */
function buildDetachedWindow(popup) {
  const mainChart = window.productionChart.chart;
  const chartData = {
    labels: mainChart.data.labels,
    datasets: mainChart.data.datasets.map(ds => ({
      label: ds.label,
      data: ds.data,
      borderColor: ds.borderColor,
      backgroundColor: ds.backgroundColor,
      tension: ds.tension,
      borderWidth: ds.borderWidth,
      pointRadius: ds.pointRadius,
      pointHoverRadius: ds.pointHoverRadius,
      borderDash: ds.borderDash,
      yAxisID: ds.yAxisID,
      hidden: ds.hidden || false
    }))
  };
  
  popup.document.write(`
    <!DOCTYPE html>
    <html lang="fr">
    <head>
      <meta charset="UTF-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      <title>📊 Graphique Production - Vue Détachée</title>
      <script src="https://cdn.jsdelivr.net/npm/chart.js"></script>
      <link href="https://cdn.jsdelivr.net/npm/@fortawesome/fontawesome-free@6.4.0/css/all.min.css" rel="stylesheet">
      <style>
        * { margin: 0; padding: 0; box-sizing: border-box; }
        body {
          font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
          background: #1f2937;
          overflow: hidden;
          display: flex;
          flex-direction: column;
          height: 100vh;
        }
        
        /* Header - Style identique au plein écran */
        .header {
          background: linear-gradient(to right, #2563eb, #4f46e5);
          padding: 16px 24px;
          color: white;
          display: flex;
          justify-content: space-between;
          align-items: center;
        }
        .header-left {
          display: flex;
          align-items: center;
          gap: 16px;
        }
        .header-left i {
          font-size: 32px;
        }
        .header-title h1 {
          font-size: 24px;
          font-weight: 700;
        }
        .header-title p {
          font-size: 14px;
          color: #bfdbfe;
          margin-top: 2px;
        }
        .header-right {
          display: flex;
          align-items: center;
          gap: 12px;
        }
        .sync-status {
          display: flex;
          align-items: center;
          gap: 8px;
          background: rgba(255, 255, 255, 0.1);
          padding: 6px 12px;
          border-radius: 6px;
        }
        .sync-dot {
          width: 8px;
          height: 8px;
          background: #6ee7b7;
          border-radius: 50%;
          animation: pulse 2s infinite;
        }
        @keyframes pulse {
          0%, 100% { opacity: 1; transform: scale(1); }
          50% { opacity: 0.6; transform: scale(0.95); }
        }
        .close-btn {
          background: rgba(255, 255, 255, 0.2);
          border: none;
          color: white;
          padding: 8px 16px;
          border-radius: 8px;
          cursor: pointer;
          transition: background 0.2s;
          font-size: 14px;
        }
        .close-btn:hover {
          background: rgba(255, 255, 255, 0.3);
        }
        
        /* Controls - Style identique au plein écran */
        .controls {
          background: #374151;
          padding: 12px 24px;
          display: flex;
          justify-content: space-between;
          align-items: center;
        }
        .controls-left {
          display: grid;
          grid-template-columns: repeat(6, 1fr);
          gap: 12px;
          font-size: 12px;
          color: white;
        }
        .control-item {
          display: flex;
          align-items: center;
          gap: 8px;
          cursor: pointer;
          padding: 6px 8px;
          border-radius: 6px;
          transition: background 0.2s;
        }
        .control-item:hover {
          background: rgba(255, 255, 255, 0.1);
        }
        .control-item input[type="checkbox"] {
          cursor: pointer;
        }
        .legend-bar {
          width: 12px;
          height: 2px;
          border-radius: 1px;
        }
        
        /* Chart Container - Optimisé pour plein écran */
        .chart-container {
          flex: 1;
          padding: 20px;
          background: #1f2937;
          overflow: hidden;
          display: flex;
          flex-direction: column;
        }
        .chart-wrapper {
          flex: 1;
          position: relative;
          min-height: 0;
          display: flex;
          flex-direction: column;
        }
        #detachedChart {
          width: 100% !important;
          height: 100% !important;
          max-height: 100%;
        }
        
        /* KPI Cards */
        .kpi-cards-container {
          display: grid;
          grid-template-columns: repeat(4, 1fr);
          gap: 16px;
          padding: 20px;
          background: #1f2937;
        }
        .kpi-card {
          padding: 20px;
          border-radius: 16px;
          box-shadow: 0 10px 15px -3px rgba(0, 0, 0, 0.3);
          transition: all 0.3s ease;
          color: white;
        }
        .kpi-card:hover {
          transform: scale(1.05);
          box-shadow: 0 20px 25px -5px rgba(0, 0, 0, 0.5);
        }
        .kpi-card-blue {
          background: linear-gradient(to bottom right, #3b82f6, #2563eb);
        }
        .kpi-card-green {
          background: linear-gradient(to bottom right, #10b981, #059669);
        }
        .kpi-card-orange {
          background: linear-gradient(to bottom right, #f97316, #dc2626);
        }
        .kpi-card-purple {
          background: linear-gradient(to bottom right, #a855f7, #7c3aed);
        }
        .kpi-card-content {
          display: flex;
          align-items: center;
          justify-content: space-between;
        }
        .kpi-card-label {
          color: rgba(255, 255, 255, 0.9);
          font-size: 12px;
          font-weight: 500;
          text-transform: uppercase;
          letter-spacing: 0.5px;
          margin-bottom: 8px;
        }
        .kpi-card-value {
          font-size: 28px;
          font-weight: bold;
          margin: 8px 0;
        }
        .kpi-card-footer {
          display: flex;
          align-items: center;
          gap: 4px;
          color: rgba(255, 255, 255, 0.8);
          font-size: 11px;
          margin-top: 8px;
        }
        .kpi-card-icon {
          background: rgba(255, 255, 255, 0.2);
          padding: 16px;
          border-radius: 12px;
          backdrop-filter: blur(10px);
        }
        .kpi-card-icon i {
          font-size: 24px;
        }
        
        /* Responsive pour KPI Cards */
        @media (max-width: 1200px) {
          .kpi-cards-container {
            grid-template-columns: repeat(2, 1fr);
          }
        }
        @media (max-width: 768px) {
          .kpi-cards-container {
            grid-template-columns: 1fr;
          }
        }
      </style>
    </head>
    <body>
      <!-- Header -->
      <div class="header">
        <div class="header-left">
          <i class="fas fa-chart-line"></i>
          <div class="header-title">
            <h1>Évolution Production + TRS/TRG</h1>
            <p>Vue détachée - Synchronisation temps réel</p>
          </div>
        </div>
        <div class="header-right">
          <div class="sync-status">
            <div class="sync-dot"></div>
            <span style="font-size: 12px;">Synchronisé</span>
          </div>
          <button class="close-btn" onclick="toggleFullscreen()" style="margin-right: 8px;">
            <i class="fas fa-expand"></i> Plein écran
          </button>
          <button class="close-btn" onclick="window.close()">
            <i class="fas fa-times"></i> Fermer
          </button>
        </div>
      </div>
      
      <!-- Controls -->
      <div class="controls">
        <div class="controls-left" id="controls"></div>
      </div>
      
      <!-- KPI Cards -->
      <div class="kpi-cards-container">
        <div class="kpi-card kpi-card-blue">
          <div class="kpi-card-content">
            <div>
              <p class="kpi-card-label">Production Totale</p>
              <p class="kpi-card-value" id="detachedTotalProduction">0</p>
              <div class="kpi-card-footer">
                <i class="fas fa-trending-up"></i>
                <span>unités</span>
              </div>
            </div>
            <div class="kpi-card-icon">
              <i class="fas fa-boxes"></i>
            </div>
          </div>
        </div>
        
        <div class="kpi-card kpi-card-green">
          <div class="kpi-card-content">
            <div>
              <p class="kpi-card-label">Conformité</p>
              <p class="kpi-card-value" id="detachedConformityRate">0.0%</p>
              <div class="kpi-card-footer">
                <i class="fas fa-check-circle"></i>
                <span>qualité</span>
              </div>
            </div>
            <div class="kpi-card-icon">
              <i class="fas fa-shield-alt"></i>
            </div>
          </div>
        </div>
        
        <div class="kpi-card kpi-card-orange">
          <div class="kpi-card-content">
            <div>
              <p class="kpi-card-label">Temps d'Arrêt Total</p>
              <p class="kpi-card-value" id="detachedTotalDowntime">0</p>
              <div class="kpi-card-footer">
                <i class="fas fa-pause-circle"></i>
                <span>minutes d'arrêt</span>
              </div>
            </div>
            <div class="kpi-card-icon">
              <i class="fas fa-clock"></i>
            </div>
          </div>
        </div>
        
        <div class="kpi-card kpi-card-purple">
          <div class="kpi-card-content">
            <div>
              <p class="kpi-card-label">Efficacité</p>
              <p class="kpi-card-value" id="detachedEfficiency">0.0%</p>
              <div class="kpi-card-footer">
                <i class="fas fa-rocket"></i>
                <span>performance</span>
              </div>
            </div>
            <div class="kpi-card-icon">
              <i class="fas fa-tachometer-alt"></i>
            </div>
          </div>
        </div>
      </div>
      
      <!-- Chart -->
      <div class="chart-container">
        <div class="chart-wrapper">
          <canvas id="detachedChart"></canvas>
        </div>
      </div>
      
      <script>
        let chart = null;
        let channel = null;
        
        // Initialiser le canal de communication
        function initChannel() {
          channel = new BroadcastChannel('production_chart_sync');
          channel.onmessage = (event) => {
            if (event.data.type === 'UPDATE_CHART' && chart) {
              updateChartData(event.data.chartData, event.data.kpis);
            }
          };
          console.log('✅ [DÉTACHÉ] Canal de communication initialisé');
        }
        
        // 🚀 v2.3.7: Créer le graphique SANS import (inline config)
        // FIX: Import ES6 échoue dans popup window.open('', ...) car pas de baseURL
        function initChart(chartData) {
          try {
            console.log('📊 [v2.3.7] Création graphique détaché avec config inline...');
            
            const ctx = document.getElementById('detachedChart').getContext('2d');
            
            // 🔧 Configuration Chart.js inline (copie de shared-chart-manager.js)
            const chartConfig = {
              type: 'line',
              data: {
                labels: chartData.labels,
                datasets: chartData.datasets
              },
              options: {
                responsive: true,
                maintainAspectRatio: false,
                animation: {
                  duration: 300,
                  easing: 'easeInOutQuart'
                },
                interaction: {
                  intersect: false,
                  mode: 'index'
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
                      font: { size: 14, weight: 'bold' },
                      color: '#374151'
                    },
                    grid: { color: 'rgba(156, 163, 175, 0.2)' },
                    ticks: {
                      font: { size: 12 },
                      color: '#6B7280'
                    }
                  },
                  y1: {
                    type: 'linear',
                    display: true,
                    position: 'right',
                    beginAtZero: true,
                    max: 60,
                    title: {
                      display: true,
                      text: 'Temps Arrêt (min)',
                      font: { size: 12, weight: 'bold' },
                      color: 'rgb(249, 115, 22)'
                    },
                    grid: { drawOnChartArea: false },
                    ticks: {
                      font: { size: 11 },
                      color: 'rgb(249, 115, 22)'
                    }
                  },
                  y2: {
                    type: 'linear',
                    display: false,
                    position: 'right',
                    beginAtZero: true,
                    max: 100
                  },
                  x: {
                    type: 'category',
                    grid: { color: 'rgba(156, 163, 175, 0.2)' },
                    title: {
                      display: true,
                      text: 'Heure de Production',
                      font: { size: 14, weight: 'bold' },
                      color: '#374151'
                    },
                    ticks: {
                      font: { size: 12 },
                      color: '#6B7280'
                    }
                  }
                },
                plugins: {
                  legend: {
                    display: true,
                    position: 'top',
                    labels: {
                      padding: 20,
                      font: { size: 13, weight: '500' },
                      usePointStyle: true,
                      pointStyle: 'line'
                    }
                  },
                  tooltip: {
                    backgroundColor: 'rgba(17, 24, 39, 0.95)',
                    titleColor: '#F9FAFB',
                    bodyColor: '#F9FAFB',
                    borderColor: 'rgba(156, 163, 175, 0.2)',
                    borderWidth: 1,
                    titleFont: { size: 14, weight: 'bold' },
                    bodyFont: { size: 13 },
                    padding: 12,
                    cornerRadius: 8,
                    displayColors: true
                  }
                }
              }
            };
            
            chart = new Chart(ctx, chartConfig);
            
            console.log('✅ [v2.3.7] [DÉTACHÉ] Graphique créé avec config inline (', chartData.labels.length, 'points)');
            console.log('   - FIX: Plus de dépendance à shared-chart-manager.js (inline config)');
            
            // Créer les contrôles
            createControls(chartData);
            
            // Les KPI seront mis à jour via le premier message BroadcastChannel
          } catch (error) {
            console.error('❌ Erreur création graphique détaché:', error);
            console.error('   Stack:', error.stack);
          }
        }
        
        // Créer les contrôles de visibilité
        function createControls(chartData) {
          const controlsContainer = document.getElementById('controls');
          chartData.datasets.forEach((dataset, index) => {
            const item = document.createElement('label');
            item.className = 'control-item';
            item.innerHTML = \`
              <input type="checkbox" \${dataset.hidden ? '' : 'checked'} onchange="toggleDataset(\${index}, this.checked)">
              <div class="legend-bar" style="background: \${dataset.borderColor}"></div>
              <span>\${dataset.label}</span>
            \`;
            controlsContainer.appendChild(item);
          });
        }
        
        // Basculer la visibilité d'un dataset
        function toggleDataset(index, visible) {
          if (chart) {
            chart.setDatasetVisibility(index, visible);
            chart.update();
          }
        }
        
        // Mettre à jour les données du graphique
        function updateChartData(newData, kpis) {
          if (!chart) return;
          
          chart.data.labels = newData.labels;
          newData.datasets.forEach((dataset, index) => {
            if (chart.data.datasets[index]) {
              chart.data.datasets[index].data = dataset.data;
            }
          });
          
          chart.update('none');
          
          // Mettre à jour les KPI si fournis
          if (kpis) {
            updateKPIs(kpis);
          }
        }
        
        // Mettre à jour les KPIs depuis les valeurs de la page principale
        function updateKPIs(kpis) {
          if (!kpis) return;
          
          // Utiliser directement les valeurs de la page d'accueil
          const totalProdEl = document.getElementById('detachedTotalProduction');
          const conformityEl = document.getElementById('detachedConformityRate');
          const downtimeEl = document.getElementById('detachedTotalDowntime');
          const efficiencyEl = document.getElementById('detachedEfficiency');
          
          if (totalProdEl) totalProdEl.textContent = kpis.totalProduction;
          if (conformityEl) conformityEl.textContent = kpis.conformityRate;
          if (downtimeEl) downtimeEl.textContent = kpis.totalDowntime;
          if (efficiencyEl) efficiencyEl.textContent = kpis.efficiency;
          
          console.log('✅ [DÉTACHÉ] KPIs mis à jour:', kpis);
        }
        
        // Basculer le mode plein écran de la fenêtre
        function toggleFullscreen() {
          if (!document.fullscreenElement) {
            document.documentElement.requestFullscreen().then(() => {
              console.log('✅ Mode plein écran activé');
              // Redimensionner le graphique après un court délai
              setTimeout(() => {
                if (chart) {
                  chart.resize();
                }
              }, 300);
            }).catch(err => {
              console.error('❌ Erreur plein écran:', err);
            });
          } else {
            document.exitFullscreen();
          }
        }
        
        // Écouter les changements de plein écran
        document.addEventListener('fullscreenchange', () => {
          if (chart) {
            setTimeout(() => {
              chart.resize();
            }, 300);
          }
        });
        
        // Redimensionner le graphique lors du resize de la fenêtre
        window.addEventListener('resize', () => {
          if (chart) {
            chart.resize();
          }
        });
        
        // Attendre que Chart.js soit chargé
        function waitForChartJS() {
          if (typeof Chart !== 'undefined') {
            const chartData = ${JSON.stringify(chartData)};
            initChannel();
            initChart(chartData); // 🚀 v2.3.7: Plus besoin de await (config inline)
          } else {
            setTimeout(waitForChartJS, 100);
          }
        }
        
        // Nettoyer à la fermeture
        window.onbeforeunload = () => {
          if (channel) channel.close();
          if (chart) chart.destroy();
        };
        
        // Démarrer
        waitForChartJS();
      </script>
    </body>
    </html>
  `);
  
  popup.document.close();
}

/**
 * 📡 Initialise le canal de communication BroadcastChannel
 */
function setupBroadcastChannel() {
  if (detachedChannel) {
    detachedChannel.close();
  }
  
  detachedChannel = new BroadcastChannel('production_chart_sync');
  console.log('✅ [DÉTACHEMENT] Canal BroadcastChannel initialisé');
  
  // 🔧 v4.0.80: Synchroniser UNIQUEMENT sur modifications tableau
  // Écouter les événements de modification au lieu de polling continu
  
  // 1. Écouter événement custom (immédiat)
  window.addEventListener('tableau-data-modified', () => {
    if (detachedWindow && !detachedWindow.closed) {
      sendChartUpdate();
      console.log('📊 [v4.1.1] Graphique détaché mis à jour suite à modification');
    }
  });
  
  // 2. Écouter événements QueueManager (après sauvegarde)
  // 🕐 v2.9.11.3: Debounce de 60 secondes pour éviter mises à jour trop fréquentes
  let detachedChartUpdateTimer = null;
  
  const debouncedDetachedUpdate = () => {
    if (detachedChartUpdateTimer) {
      clearTimeout(detachedChartUpdateTimer);
    }
    
    detachedChartUpdateTimer = setTimeout(() => {
      if (detachedWindow && !detachedWindow.closed) {
        sendChartUpdate();
        console.log('📊 [v2.9.11.3] Graphique détaché mis à jour (après 60s de debounce)');
      }
    }, 60000); // 60 secondes
  };
  
  if (window.queueManager) {
    window.queueManager.on('save-success', debouncedDetachedUpdate);
    window.queueManager.on('ensure-success', debouncedDetachedUpdate);
    
    console.log('✅ [v2.9.11.3] Sync graphique détaché: debouncée (60s) sur événements');
  }
  
  // Vérifier périodiquement si fenêtre fermée (cleanup seulement)
  setInterval(() => {
    if (detachedWindow && detachedWindow.closed) {
      if (detachedChannel) {
        detachedChannel.close();
        detachedChannel = null;
        console.log('🧹 [DÉTACHEMENT] Canal fermé (fenêtre détachée fermée)');
      }
    }
  }, 10000); // Vérifier toutes les 10s (cleanup uniquement)
}

/**
 * 📤 Envoie les données initiales à la fenêtre détachée
 */
function sendInitialData() {
  setTimeout(() => {
    sendChartUpdate();
  }, 500);
}

/**
 * 🔄 Envoie une mise à jour du graphique
 */
function sendChartUpdate() {
  if (!window.productionChart || !window.productionChart.chart) return;
  if (!detachedChannel) return;
  
  const mainChart = window.productionChart.chart;
  const chartData = {
    labels: mainChart.data.labels,
    datasets: mainChart.data.datasets.map(ds => ({
      label: ds.label,
      data: ds.data
    }))
  };
  
  // Récupérer les KPI depuis les éléments de la page d'accueil
  const kpis = {
    totalProduction: document.getElementById('totalProduction')?.textContent || '0',
    conformityRate: document.getElementById('conformityRate')?.textContent || '0.0%',
    totalDowntime: document.getElementById('totalDowntime')?.textContent || '0',
    efficiency: document.getElementById('efficiency')?.textContent || '0.0%'
  };
  
  detachedChannel.postMessage({
    type: 'UPDATE_CHART',
    chartData: chartData,
    kpis: kpis,
    timestamp: Date.now()
  });
}

/**
 * 🎛️ Configure les event listeners pour les toggles fullscreen
 */
function setupFullscreenToggles() {
  document.querySelectorAll('.chart-toggle-fullscreen').forEach((checkbox) => {
    checkbox.addEventListener('change', (e) => {
      const datasetIndex = parseInt(e.target.dataset.dataset);
      const isVisible = e.target.checked;
      
      if (fullscreenChartInstance && fullscreenChartInstance.chart) {
        fullscreenChartInstance.chart.setDatasetVisibility(datasetIndex, isVisible);
        fullscreenChartInstance.chart.update();
      }
    });
  });
}

// ================================================================
// FONCTION D'INITIALISATION
// ================================================================

function waitForChartJS() {
  return new Promise((resolve) => {
    if (typeof Chart !== 'undefined') {
      resolve();
      return;
    }

    console.log('⏳ Attente chargement Chart.js...');
    const checkInterval = setInterval(() => {
      if (typeof Chart !== 'undefined') {
        clearInterval(checkInterval);
        resolve();
      }
    }, CONFIG.CHART_RETRY_DELAY);
  });
}

export async function initProductionChart() {
  console.log('🚀 Initialisation ProductionChart Module ES6...');
  
  // Attendre que Chart.js soit chargé
  await waitForChartJS();
  
  console.log('✅ Chart.js détecté, création instance ProductionChart');
  const chartInstance = new ProductionChart();
  
  // Exposer globalement pour backward compatibility
  window.productionChart = chartInstance;
  window.ProductionChart = ProductionChart;
  
// Fonction globale pour mise à jour objectif (backward compatibility)
  window.updateChartObjectiveDataset = function(newObjectiveValue) {
    console.log(`📈 [Chart] Tentative MAJ Objectif Graphique -> ${newObjectiveValue}`);
    
    if (window.productionChart && window.productionChart.updateObjectiveDataset) {
      window.productionChart.updateObjectiveDataset(newObjectiveValue);
    } else {
      console.warn("📈 [Chart] Instance ProductionChart non prête.");
    }
  };
  
// Event listeners pour les boutons plein écran et détachement
  // Attendre que les boutons existent dans le DOM
  const setupButtons = () => {
    const expandBtn = document.getElementById('expandChartBtn');
    const detachBtn = document.getElementById('detachChartBtn');
    const closeFullscreenBtn = document.getElementById('closeFullscreenBtn');
    
    if (expandBtn && detachBtn) {
      expandBtn.addEventListener('click', openFullscreen);
      detachBtn.addEventListener('click', openDetached);
      
      if (closeFullscreenBtn) {
        closeFullscreenBtn.addEventListener('click', closeFullscreen);
      }
      
      console.log('✅ Boutons graphique configurés (Plein écran + Détacher)');
      return true;
    }
    return false;
  };
  
  // Essayer d'attacher immédiatement
  if (!setupButtons()) {
    // Si les boutons n'existent pas encore, attendre
    console.log('⏳ Attente des boutons graphique...');
    const checkInterval = setInterval(() => {
      if (setupButtons()) {
        clearInterval(checkInterval);
      }
    }, 100);
    
    // Timeout de sécurité après 5 secondes
    setTimeout(() => {
      clearInterval(checkInterval);
      console.warn('⚠️ Timeout : Boutons graphique non trouvés après 5s');
    }, 5000);
  }
  
  // 🔧 v4.0.80: Mise à jour UNIQUEMENT après modifications tableau
  // Écouter les événements au lieu de polling continu
  
  // 1. Écouter événement custom tableau-data-modified (immédiat)
  window.addEventListener('tableau-data-modified', (e) => {
    console.log('📊 [v9.3.17] Tableau modifié → Ignoré (géré par production-sync.js)', e.detail);
    // 🔥 v9.3.17: Ne rien faire - updateGraphAfterSave() dans production-sync.js
    // gère déjà la mise à jour depuis D1 avec debounce 2s
  });
  
  // 2. Écouter save-success du QueueManager (après sauvegarde DB)
  // 🕐 v2.9.11: Debounce de 60 secondes pour éviter mises à jour trop fréquentes
  let chartUpdateTimer = null;
  
  const debouncedChartUpdate = () => {
    if (chartUpdateTimer) {
      clearTimeout(chartUpdateTimer);
    }
    
    chartUpdateTimer = setTimeout(async () => {
      if (window.productionChart) {
        window.productionChart.saveDataToStorage();
        // 🔥 v9.3.17: Charger depuis D1 au lieu de AppContext
        await window.productionChart.loadDataFromD1();
        console.log('💾 [v9.3.17] Graphique mis à jour depuis D1 (après 60s de debounce)');
      }
    }, 60000); // 60 secondes
  };
  
  if (window.queueManager) {
    window.queueManager.on('save-success', debouncedChartUpdate);
    window.queueManager.on('ensure-success', debouncedChartUpdate);
    
    console.log('✅ [v2.9.11] Graphique: mise à jour debouncée (60s) sur événements queueManager');
  }
  
  // 🚀 v9.6.8: Écouter ProductionSync batch-save-success (nouveau système)
  // MISE À JOUR IMMÉDIATE depuis AppContext.freshData (déjà synchronisé avec D1)
  const setupProductionSyncListener = () => {
    if (window.ProductionSync) {
      window.ProductionSync.on('batch-save-success', async (data) => {
        console.log(`🚀 [v9.6.8 CHART] Batch save success (${data.count} lignes), mise à jour IMMÉDIATE...`);
        // 🚀 v9.6.8: Debounce minimal (100ms) car freshData est déjà synchronisé
        if (chartUpdateTimer) clearTimeout(chartUpdateTimer);
        chartUpdateTimer = setTimeout(async () => {
          if (window.productionChart) {
            // 🚀 v9.6.8: Priorité à freshData (déjà synchronisé via verified_data)
            await window.productionChart.loadDataFromFreshDataOrD1();
            console.log('📊 [v9.6.8] Graphique mis à jour IMMÉDIATEMENT après batch');
          }
        }, 100); // 100ms seulement (vs 2000ms avant)
      });
      console.log('✅ [v9.6.8] Graphique: listener ProductionSync.batch-save-success configuré (IMMEDIATE)');
    } else {
      // Retry si ProductionSync pas encore disponible
      setTimeout(setupProductionSyncListener, 1000);
    }
  };
  setupProductionSyncListener();
  
  // 🚀 v9.6.8: Écouter événement appcontext-updated (freshData synchronisé avec D1)
  document.addEventListener('appcontext-updated', async (e) => {
    const detail = e.detail || {};
    if (detail.source === 'batch-save' && window.productionChart) {
      console.log(`📊 [v9.6.8 CHART] AppContext synchronisé (${detail.count} lignes), refresh immédiat...`);
      // Très court délai pour laisser le temps à freshData d'être complètement mis à jour
      if (chartUpdateTimer) clearTimeout(chartUpdateTimer);
      chartUpdateTimer = setTimeout(async () => {
        await window.productionChart.loadDataFromFreshDataOrD1();
      }, 50);
    }
  });
  
  // 🚀 v9.6.5: Écouter événement kpi-updated (après calculs KPI)
  document.addEventListener('kpi-updated', async (e) => {
    console.log(`🧮 [v9.6.8 CHART] KPI mis à jour (source: ${e.detail?.source}), refresh graphique...`);
    // Mise à jour immédiate si source = batch
    if (e.detail?.source?.includes('batch') && window.productionChart) {
      // Annuler le timer précédent car kpi-updated arrive après batch-save-success
      if (chartUpdateTimer) clearTimeout(chartUpdateTimer);
      chartUpdateTimer = setTimeout(async () => {
        await window.productionChart.loadDataFromFreshDataOrD1();
        console.log('📊 [v9.6.8] Graphique rafraîchi après KPI update');
      }, 100); // 100ms (vs 500ms avant)
    }
  });
  
  console.log('✅ ProductionChart Module initialisé (v9.6.5 - Batch reactive)');
  
  return chartInstance;
}

// ================================================================
// EXPORT API
// ================================================================

export const productionChartAPI = {
  init: initProductionChart,
  ProductionChart: ProductionChart,
  openFullscreen: openFullscreen,
  closeFullscreen: closeFullscreen,
  openDetached: openDetached,
  config: CONFIG
};
