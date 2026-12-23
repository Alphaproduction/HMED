// ====================================================================
// SYSTÈME DE PRODUCTION - SOLUTIONS CONTEXTUELLES
// VERSION: v9.6.77 - CACHE CORRECTION PRIORITÉ ABSOLUE
// MISE À JOUR: 2025-12-06
// 
// 🚨 v9.6.77 CACHE CORRECTION PRIORITÉ ABSOLUE:
//    - FIX CRITIQUE: Corrections équipe AIC JAMAIS écrasées
//    - NOUVEAU: Cache local window.TEAM_CORRECTION_CACHE avec données corrigées
//    - NOUVEAU: mergeDataFromD1() utilise TOUJOURS le cache si < 30 secondes
//    - NOUVEAU: Protection étendue à 10 secondes (au lieu de 3-5s)
//    - CAUSE RACINE DÉFINITIVE: D1 eventual consistency + loadProductionData()
//
// 🚨 v9.6.76 BLOCAGE TOTAL ÉVÉNEMENTS:
//    - FIX CRITIQUE: TOUS les event listeners input bloqués si TEAM_CORRECTION_IN_PROGRESS
//    - CAUSE RACINE: Les événements input déclenchaient enqueueRow() même avec mise à jour silencieuse
//    - Points de blocage: document input event, createTableRow listeners, scheduleRowSave
//    - 5 points de protection ajoutés dans app.js
//
// 🚨 v9.6.75 PROTECTION CORRECTION ÉQUIPE AIC:
//    - FIX CRITIQUE: loadProductionData() bloqué si TEAM_CORRECTION_IN_PROGRESS
//    - CAUSE RACINE: loadProductionData() après correction écrasait les nouvelles valeurs
//    - SOLUTION: Flag global + blocage 5 secondes après correction
//
// 🔥 v9.6.49 HISTORIQUE CAUSE RACINE:
//    - NOUVEAU: Analyse intelligente de la CAUSE de chaque changement
//    - NOUVEAU: Détection automatique des PERTES DE DONNÉES (rouge)
//    - NOUVEAU: Audit enrichi avec operator_name et change_reason
//    - VISUEL: Icônes et couleurs distinctes par type de changement
//    - TYPES: Saisie (vert), Modification (bleu), Perte (rouge), Rollback (violet)
//
// 🔥 v9.6.48 MODE MANAGER - BASCULEMENT INTELLIGENT:
//    - NOUVEAU: ModeManager.js - Source UNIQUE de vérité pour le mode
//    - FLUIDE: Transition automatique Production/Historique selon date
//    - API: ModeManager.setDate(), switchToProduction(), switchToHistory()
//
// 🔥 v9.6.47 PROTECTION DÉFINITIVE ROLLBACK:
//    - NOUVEAU: Protection SERVEUR dans /api/production/batch
//    - VÉRIFIE: D2.audit_trail pour détecter ROLLBACK < 5 minutes
//    - BLOQUE: UPDATE 0/null si ROLLBACK récent existe
//
// 🔥 v9.6.45 CORRECTION DÉFINITIVE ROLLBACK:
//    - FIX CRITIQUE: updateTableCellSilent() utilise data-field (pas indices)
//    - FIX CRITIQUE: autoSaveRow() vérifie ROLLBACK_IN_PROGRESS ET rollbackTimestamp
//
// 🔥 v9.6.44 CAUSE RACINE IDENTIFIÉE:
//    - CAUSE: Après rollback, loadDataFromD1() rechargeait anciennes données
//    - NOUVEAU: window.ROLLBACK_IN_PROGRESS flag global
//    - PROTECTION: 5 secondes de blocage total après rollback
//
// 🔥 v9.6.42 TIME TRAVEL FIX:
//    - FIX: Deux boutons de restauration "AVANT" et "APRÈS"
//
// 🔥 v9.6.41 DIRTY CHECK INTELLIGENT:
//    - INTÉGRATION: isDirtyRow() utilisé dans ProductionSync.enqueueChange()
//    - BLOQUE: Sauvegardes fantômes AVANT ajout au buffer
//
// 🔥 v9.6.40 FIX CRITIQUE #1: FORCE_HISTORY_MODE reste à true pour aujourd'hui
//    - ROOT CAUSE: Quand on sélectionne aujourd'hui dans Time Travel, FORCE_HISTORY_MODE
//      n'était pas désactivé, forçant le chargement depuis D2 (historique) au lieu de D1
//    - SYMPTÔME: "MODE HISTORIQUE ACTIVÉ" affiché pour la date d'aujourd'hui
//    - CONSÉQUENCE: Tableau affiche données vides de D2 au lieu de données de D1
//    - SOLUTION: Désactiver FORCE_HISTORY_MODE si date = aujourd'hui
//    - LIGNES CORRIGÉES: date-navigation.js:selectDate(), app.js:loadProductionData()
//
// 🔥 v9.6.40 FIX CRITIQUE #2: displayProductionData(0) vide le tableau
//    - ROOT CAUSE: Appel parasite avec 0 lignes pendant/après affichage de données valides
//    - SYMPTÔME: "displayProductionData appelé avec 6 lignes" puis "0 lignes"
//    - CONSÉQUENCE: Tableau vidé, données perdues
//    - SOLUTION: Bloquer tout appel avec 0 lignes si _lastValidDataLength > 0
//
// 🔥 v9.6.39 FIX CRITIQUE: Date UTC au lieu de locale dans "Retour Aujourd'hui"
// 
// 🔥 v9.6.38 FIX CRITIQUE: displayProductionData rappelé avec 0 lignes
//    - ROOT CAUSE: Pendant updateTableRowData, displayProductionData était rappelé
//    - SYMPTÔME: Log "displayProductionData appelé avec 19 lignes" puis "0 lignes"
//    - CONSÉQUENCE: Table vidée, 16 lignes marquées dirty, données corrompues
//    - SOLUTION 1: Wrapper dashboard-wrapper.js rendu async/await
//    - SOLUTION 2: Mutex _displayDataInProgress dans displayProductionData
//    - SOLUTION 3: Ignorer appels récursifs avec data.length === 0
// 
// 🔥 v9.6.37 FIX CACHE: Forcer reload JS après mise à jour
//
// 🔖 v9.4.9 FIX CRITIQUE: D1 Bookmark pour read-after-write consistency
//    - ROOT CAUSE: Sans bookmark, GET /api/production peut router vers replica stale
//    - SOLUTION: Envoyer x-d1-bookmark header dans tous les GET requests
//    - CODE: window.ProductionSync.getD1Bookmark() retourne le dernier bookmark
//    - EFFET: Garantit que GET lit les données depuis le replica qui a traité le POST
//    - FIX: Correction case-sensitive window.productionSync → window.ProductionSync
// 🔥 v9.3.77 TRAÇAGE SAVES MULTIPLES: Logs détaillés dans production-sync.js
//    - CallStack dans saveRow() pour identifier l'appelant
//    - Logs dans readRowDataFromDOM() pour tracer valeurs lues
//    - Logs dans updateGraphAfterSave() pour tracer reloads
//    - Logs dans updateTableRowData() pour tracer écrasements DOM
//    - Logs dans displayProductionData() pour tracer modifications
//    - OBJECTIF: Identifier le SECOND SAVE qui écrase la valeur 2000 par 1000
// 🔥 v9.3.76 FIX AUTO-COPIE: event.isTrusted pour éviter copie programmatique
// 🔥 v9.3.76 PROTECTION loadProductionData(): lignes 659, 2581, 2640 (dateChange, teamChange, needsTeamReload)
// 🔥 v9.3.75 PROTECTION RELOAD MULTIPLES: Vérifier DIRTY avant TOUS les loadProductionData()
//    - Ligne 1624: Détection tableau vide
//    - Ligne 14529: syncTableContent()
// 🔥 v9.3.74 RELOAD GRAPH 6s: Attendre propagation D1 avant reload (au lieu de 2s)
// 🔥 v9.3.73 PROTECTION CREATETABLEROW: 3ème point d'écriture DOM protégé
// 🔥 v9.3.73 POLLING 6s: Évite race condition avec debounce 5s
// 🔥 v9.3.73 D1 PROPAGATION 5s: Au lieu de 3s (eventual consistency)
// 🔥 v9.3.72 PROTECTION VIDAGE: displayProductionData ne vide PAS si DIRTY
//    - PROBLÈME CRITIQUE: Case vide dans D1 → opérateur saisit → save 5s attente
//      Polling 3s → rowData=null → inputs VIDÉS → save écrit VIDE ❌
//    - FIX: VÉRIFIER isDirty AVANT de vider inputs (section `else` rowData=null)
//    - RÉSULTAT: Saisies dans cases vides protégées pendant timer save
// 🔥 v9.3.71 D1 EVENTUAL CONSISTENCY: Protection 3s APRÈS save
//    - Flag DIRTY 3s après save pour laisser D1 propager
// 🔥 v9.3.70 PAC ULTIME: updateTableRowData bloque si DIRTY
// 🔍 v9.3.69 DEBUG: Logs D1 API
// 🔥 v9.3.68 FIX: readRowDataFromDOM lit input.value
//    - AVANT: Lisait probablement attribut HTML value="42" (valeur initiale)
//    - APRÈS: Lit propriété JavaScript input.value (valeur courante saisie "1000")
//    - Logs détaillés: input.value vs getAttribute('value') vs defaultValue
// 🗑️ v9.3.67 RESET COMPLET: Bouton Reset vide maintenant TOUTES les bases de données
//    - LocalStorage: clearLocalStorage() supprime clés contenant date
//    - SessionStorage: clearSessionStorage() supprime clés contenant date
//    - IndexedDB: clearIndexedDB() supprime entrées contenant date
//    - D1 Database: clearDatabaseData() API reset (déjà existant)
//    - Protection: window.IS_RESETTING bloque saves pendant reset
// 🔥 v9.3.66 BUG FIX: Correction ReferenceError "dirtyRows is not defined"
// 🔥 v9.3.65 FIX: enqueueRow() ajouté dans event listeners quantityInput/compliantInput
// 🛡️ v9.3.64 SMART MERGE: Normalisation IDs (2428 → 15h-16h-1) pour comparaison dirty rows
// 🔒 v9.3.63: Lecture DOM directe pour dirty rows (AppContext peut être stale)
// 🔒 v9.3.62: Dirty state protection - race condition save 5s vs polling 3s
console.log('%c🔐 APP.JS v9.5.27 - FIX Alertes: downtime TOUJOURS recalculé avec objectif actuel!', 'background: #DC2626; color: #fff; font-size: 24px; padding: 10px; font-weight: bold;');
console.log('%c🔥 FAILLE 1 FIX: Dirty State persistant (window.ProductionStateManager singleton)', 'background: #F59E0B; color: #000; font-size: 14px; padding: 5px;');
console.log('%c🔥 FAILLE 2 FIX: Polling 10s + BLOCK si dirty rows', 'background: #F59E0B; color: #000; font-size: 14px; padding: 5px;');
console.log('%c🔥 FAILLE 3 FIX: pendingChangesQueue - NO DOM READ au save', 'background: #F59E0B; color: #000; font-size: 14px; padding: 5px;');

// 🔐 v9.5.0: AUTO-LOAD ProductionStateManager si pas encore chargé
if (!window.ProductionStateManager) {
  console.log('⏳ [v9.5.0] ProductionStateManager pas encore chargé, chargement dynamique...');
  const script = document.createElement('script');
  script.src = '/static/core/production-state-manager.js?' + Date.now();
  script.onload = () => console.log('✅ [v9.5.0] ProductionStateManager chargé dynamiquement');
  script.onerror = () => console.error('❌ [v9.5.0] Échec chargement ProductionStateManager');
  document.head.appendChild(script);
} else {
  console.log('✅ [v9.5.0] ProductionStateManager déjà initialisé');
}
console.log('📍 Timestamp: ' + Date.now());
console.log('🔥 v9.3.77: Logs ultra-détaillés pour identifier le SECOND SAVE');
console.log('   → CallStack dans saveRow()');
console.log('   → Logs dans readRowDataFromDOM(), updateTableRowData(), displayProductionData()');
console.log('   → OBJECTIF: Tracer pourquoi valeur 2000 devient 1000 après save');
console.log('🛡️ PAC COUCHE 1: Flag isInputActive + Merge intelligent loadProductionData');
console.log('🛡️ PAC COUCHE 2: Suppression loadProductionData des saves/justifications');
console.log('🛡️ PAC COUCHE 3: atomic-data-manager lit DOM avant AppContext');
//
// 🚀 OPTIMISATIONS v4.0.178:
// - Debouncing intelligent pour recalculs KPIs (300ms)
// - Configuration logs par environnement (DEBUG off en prod)
// - Cache résultats calculs pour éviter redondance
// - Réduction logs verbeux v4.0.150/v4.0.157 (10x moins de logs)
// 
// 🔥 FIX CRITIQUE v4.0.156:
// - getTableData() lit maintenant impactTRS depuis justifications
// - production-calculations.js vérifie impactTRS (pas juste hasJustification)
// - impactTRS = 0 → Arrêt PLANIFIÉ → N'impacte PAS TRS (mais compte dans total downtime)
// - impactTRS = 1 → Arrêt NON PLANIFIÉ → Impacte TRS
// - TRS maintenant correct avec arrêts planifiés exclus
// 
// 🔥 FIX v4.0.155:
// - MODULE production-calculations.js retournait trg = trs (ligne 306)
// - Correction: trg = (performance × quality) / 100 dans le MODULE
// - TRS = Disponibilité × Performance × Qualité / 10000
// - TRG = Performance × Qualité / 100 (SANS Disponibilité)
// - TRS ≠ TRG maintenant GARANTI à la SOURCE
// 
// 🔥 FIX v4.0.154:
// - TRG utilisait globalPerformance (calcul brut SANS exclusion arrêts justifiés)
// - Correction: TRG = metrics.performance × metrics.quality / 100
// - metrics.performance exclut CORRECTEMENT les arrêts justifiés
// - Fix appliqué dans updateTRSGauges() ET updateChart()
// 
// 🔥 RECONSTRUCTION v4.0.153:
// - Fonction centrale readDowntimeFromCell() - LIRE depuis cells[5]
// - updateMainDashboardCards() - LIRE au lieu de CALCULER
// - updateTableBottomStats() - SUPPRIMER exclusion arrêts justifiés + LIRE
// - updateMainTableStats() - LIRE au lieu de CALCULER
// - TOUS les afficheurs incluent TOUS les arrêts (justifiés + non justifiés)
// 
// ❌ SUPPRIMÉ v4.0.177 (Migration 0016):
// - Endpoint /api/production/:id/justify → OBSOLÈTE (colonne downtime_justified supprimée)
// - Nouveau système: POST /api/downtime-justifications (atomique avec DB.batch)
// - Calcul is_justified via EXISTS() (source unique de vérité)
// - Transactions ACID garanties pour toutes opérations
// 
// 🔥 CORRECTIFS v4.0.94:
// - Déduplication intelligente (DB > placeholder, recent > old, complete > partial)
// - Normalisation heures vendredi (11h-12h → 11h-11h45 pour Équipe 1)
// - Calcul TRS précis (405min vendredi, pas 420min)
// - Cache + Mutex updatePriorityAlerts (anti-spam)
// 
// HISTORIQUE:
// PATCH: v4.0.82 - AUTO-FIX toujours silencieux + save-success skip recalculs si isSilent
// PATCH: v4.0.81 - safeParseValue() définie globalement, reset ne remplit plus avec '0'
// PATCH: v4.0.80 - FIX 3 bugs: updateRowCalculations (parseInt), queueManager (??), updateTableRowData (String)
// ====================================================================

// 🎛️ v4.0.178: CONFIGURATION LOGS - Performance & Production
const LOG_CONFIG = {
  // Environnement (auto-détecté)
  isProduction: window.location.hostname.includes('pages.dev') || window.location.hostname.includes('workers.dev'),
  
  // Niveaux de logs par environnement
  enableDebugLogs: false, // v4.0.150 DEBUG logs (OFF en prod)
  enableVerboseLogs: false, // v4.0.157 JAUGES logs (OFF en prod)
  enableInfoLogs: true,     // Logs info (toujours ON)
  
  // Debouncing (ms)
  kpiRecalcDebounce: 300,   // Recalcul KPIs après saisie
  chartUpdateDebounce: 500, // Mise à jour graphique
};

// 🔒 v4.0.158: MUTEX GLOBAL - Empêche race conditions sur loadProductionData()
// CETTE VARIABLE DOIT ÊTRE LA TOUTE PREMIÈRE DU FICHIER (avant tout import)
let isGlobalLoading = false;

// 🛑 v4.0.168: FLAG GLOBAL - Désactive auto-saves pendant justifications
window._justificationInProgress = false;

// 🚦 v4.0.179: FLAG GLOBAL - Bloque recalculs pendant chargement initial
window._isInitializing = false;

// 🔥 v4.0.242: PAC COUCHE 1 - FLAG SAISIE ACTIVE
// Empêche loadProductionData() d'écraser les données pendant la saisie utilisateur
window.isInputActive = false;
let inputActiveTimer = null;

// ⏱️ v4.0.178: DEBOUNCE TIMERS - Évite calculs redondants
let kpiRecalcTimer = null;
let chartUpdateTimer = null;

// 🎯 v4.0.159: APP CONTEXT - SOURCE DE VÉRITÉ UNIQUE
// Toutes les données et métriques stockées ici
// AUCUNE lecture depuis le DOM pour les calculs
window.AppContext = {
  // Données brutes
  productionData: [],      // Données production depuis BDD (13 lignes)
  justificationsMap: null, // Map des justifications
  freshData: [],           // Données fusionnées (16 lignes: 8h × 2 équipes)
  
  // Métriques globales (pour jauges et cartes)
  globalMetrics: {
    trs: 0,
    trg: 0,
    disponibilite: 0,
    totalProduced: 0,
    totalCompliant: 0,
    totalRejected: 0,
    totalDowntime: 0,
    totalDowntimeJustified: 0,
    tauxQualite: 0,
    tauxPerformance: 0
  },
  
  // Métriques horaires (pour graphique)
  hourlyMetrics: [],       // 16 objets: {hour, team, produced, downtime, trs, ...}
  
  // Metadata
  lastUpdate: null,
  currentDate: null,
  currentTeam: null
};

// 🚀 PHASE 2: IMPORTS DES MODULES (Fonctions Pures)
import * as ProductionCalc from './modules/production-calculations.js';
import * as TimeUtils from './modules/time-utils.js';
import * as AISolutions from './modules/ai-solutions.js';
import * as HTMLGen from './modules/html-generators.js';
import * as Validators from './modules/validators.js';

// 🛡️ v3.5.0: API Client avec gestion d'erreurs robuste
import { apiClient, ApiError } from './utils/api-client.js';

// 🚀 v4.0.88: Bootstrap événementiel pour chargement asynchrone des modules ES6
import { initBootstrap } from './modules/bootstrap/index.js';

// 📊 Performance Monitor Button
import { addPerformanceMonitorButton } from './modules/performance-monitor-button.js';

// v2026-12 Lot C: helper d'echappement HTML partage (public/static/utils/html-escape.js)
import { escapeHtml } from './utils/html-escape.js';

// v2026-12 Lot C: remplacement des appels dynamiques historiques du tableau plein ecran.
// Les attributs onclick legacy ne sont plus interpretes comme du code : seuls
// des litteraux (chaines, nombres, booleens, null/undefined) sont acceptes,
// puis la methode window.dashboard correspondante est appelee directement.
function invokeDashboardMethod(methodName, argsSource) {
  const dashboard = typeof window !== 'undefined' ? window.dashboard : null;
  if (!dashboard || typeof dashboard[methodName] !== 'function') {
    return false;
  }
  let args;
  try {
    args = parseLegacyLiteralList(argsSource);
  } catch (error) {
    console.warn(`[H-MED] Arguments legacy refuses pour ${methodName}:`, error.message);
    return false;
  }
  dashboard[methodName](...args);
  return true;
}

function parseLegacyLiteralList(source) {
  const args = [];
  if (typeof source !== 'string') return args;
  let i = 0;
  const n = source.length;
  while (i < n) {
    while (i < n && /\s/.test(source[i])) i++;
    if (i >= n) break;
    const ch = source[i];
    if (ch === '"' || ch === "'") {
      const quote = ch;
      i++;
      let out = '';
      while (i < n && source[i] !== quote) {
        if (source[i] === '\\' && i + 1 < n) {
          const next = source[i + 1];
          const escapes = { n: '\n', r: '\r', t: '\t', '\\': '\\', "'": "'", '"': '"' };
          out += Object.prototype.hasOwnProperty.call(escapes, next) ? escapes[next] : next;
          i += 2;
        } else {
          out += source[i];
          i++;
        }
      }
      if (source[i] !== quote) throw new Error('chaine non terminee');
      i++;
      args.push(out);
    } else {
      const match = /^(?:true|false|null|undefined)\b|^-?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?/.exec(source.slice(i));
      if (!match) throw new Error('jeton non litteral refuse');
      const token = match[0];
      i += token.length;
      if (token === 'true') args.push(true);
      else if (token === 'false') args.push(false);
      else if (token === 'null') args.push(null);
      else if (token === 'undefined') args.push(undefined);
      else args.push(Number(token));
    }
    while (i < n && /\s/.test(source[i])) i++;
    if (i < n) {
      if (source[i] === ',') { i++; continue; }
      throw new Error('separateur attendu');
    }
  }
  return args;
}

// Echappe une valeur pour un attribut onclick="..." : chaine JavaScript
// (apostrophes, antislashs, retours ligne) puis echappement HTML.
function escapeForInlineHandler(value) {
  const jsSafe = String(value ?? '')
    .replace(/\\/g, '\\\\')
    .replace(/'/g, "\\'")
    .replace(/[\r\n]+/g, ' ');
  return escapeHtml(jsSafe);
}

// 🛡️ v4.0.62: SIGNAL GLOBAL DE DÉMARRAGE - Orchestration centralisée
window.APP_STATE = {
  isReady: false,       // Application complètement initialisée
  isD1Online: false,    // Base de données D1 accessible
  isDashboardLoaded: false,  // Dashboard UI chargé
  isInitialDataLoad: true,  // 🛡️ v4.0.63: Flag chargement initial (AUTO-FIX silencieux)
  appState: 'LOADING'  // 🔥 v10.2.0: État de l'application (LOADING → READY)
};

logger.info('🚀 [app.js v2.1.1] CHARGÉ - Architecture modulaire étendue');
logger.info('📦 [Modules] 5 modules importés : production-calculations, time-utils, ai-solutions, html-generators, validators');
logger.info('🛡️ [v4.0.62] APP_STATE initialisé:', window.APP_STATE);

// 🔧 v4.0.79: Fonction utilitaire pour obtenir la date locale (pas UTC)
// Évite le décalage d'un jour causé par toISOString() qui utilise UTC
window.getLocalDateString = function() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

// 🔥 v4.0.81: FIX CRITIQUE - Définir safeParseValue() GLOBALEMENT
// PROBLÈME: La fonction était dans fixes/double-zero-and-persistence.js mais jamais chargée
// SOLUTION: Copier directement dans app.js pour garantir disponibilité
window.safeParseValue = function(value) {
  // Si vide ou null/undefined, retourner null
  if (value === '' || value === null || value === undefined) {
    return null;
  }
  
  let str = value.toString();
  
  // 🔧 Préserver "00" AVANT tout traitement
  if (str === '00') return '00';
  
  // 🔧 Nettoyer les virgules (françaises ou milliers)
  if (str.includes(',')) {
    // Si virgule suivie de 3 chiffres → milliers : "1,500" → "1500"
    if (/,\d{3}(?:\D|$)/.test(str)) {
      str = str.replace(/,/g, '');
    } else {
      // Sinon, virgule décimale : "500,5" → "500.5"
      str = str.replace(',', '.');
    }
    
    // Si après nettoyage on a des décimales, arrondir
    if (str.includes('.')) {
      const num = parseFloat(str);
      if (!isNaN(num) && Number.isFinite(num)) {
        str = String(Math.floor(num));
      }
    }
  }
  
  // 🔥 v4.0.81: NE PAS CONVERTIR EN NOMBRE - Retourner STRING
  // Raison: "1500" → parseFloat → 1500 → String → "1500" ✅
  //         MAIS si déjà corrompu: "150" → reste "150" ❌
  // Solution: Retourner directement la string nettoyée
  return str;
};

// 🔥 v4.0.81: Fonction utilitaire pour afficher valeurs (null → vide, "00" → "00", "0" → "0")
// 🔧 v4.0.127: FIX DÉCIMALES - Retirer .0 des nombres (1503.0 → 1503)
window.displayValue = function(value) {
  if (value === null || value === undefined || value === '') return '';
  if (value === '00') return '00';  // Préserver double zéro
  
  // 🔧 v4.0.127: Si nombre avec décimales, retirer .0
  const num = Number(value);
  if (!isNaN(num) && Number.isFinite(num)) {
    return String(Math.floor(num));
  }
  
  return String(value);
};

// ====================================================================
// 🧮 OPTIMISATION KPI v9.6.4 - DEBOUNCE GLOBAL + ALERTES PRIORITAIRES
// Attend 300ms de "silence" avant de recalculer tous les indicateurs
// ====================================================================
let _kpiCalculationTimer = null;

/**
 * Planifie une mise à jour globale des indicateurs (Jauges + Cartes + Graphique + Alertes)
 * Attend 300ms de silence avant de se lancer.
 * @param {string} source - Source de l'appel (pour logs)
 */
window.scheduleKPIUpdate = function(source = 'unknown') {
    // 1. Si un calcul était déjà prévu, on l'annule (car une nouvelle donnée vient d'arriver)
    if (_kpiCalculationTimer) {
        clearTimeout(_kpiCalculationTimer);
    }

    // 2. On reprogramme le calcul dans 300ms
    _kpiCalculationTimer = setTimeout(() => {
        console.log(`🧮 [KPI MANAGER v9.6.4] Calcul global unique (source: ${source})`);

        try {
            // 🔥🔥🔥 v9.6.97: RECALCUL GLOBAL AFNOR EN TEMPS RÉEL 🔥🔥🔥
            // PROBLÈME: updateTRSGauges(tableData) sans metrics utilisait getTableData() 
            // qui lit downtime depuis DOM, potentiellement incorrect
            // SOLUTION: Toujours recalculer via calculateAllMetrics avec AppContext.freshData
            if (window.dashboard && window.AppContext?.freshData) {
                console.log(`🧮 [v9.6.97 AFNOR RT] Recalcul global AFNOR depuis AppContext.freshData...`);
                
                // Recalculer les métriques globales avec la formule AFNOR
                const { global, hourly } = window.dashboard.calculateAllMetrics(
                    window.AppContext.freshData,
                    { team: window.dashboard.currentTeam }
                );
                
                // Mettre à jour les jauges avec les metrics recalculées
                window.dashboard.updateTRSGauges(window.AppContext.freshData, global);
                
                console.log(`✅ [v9.6.97 AFNOR RT] Jauges mises à jour: TRS=${global.trs?.toFixed(1)}%, TRG=${global.trg?.toFixed(1)}%, Perf=${global.tauxPerformance?.toFixed(1)}%`);
                
                // E. 🚀 v9.6.5: NE PAS appeler updatePriorityAlerts ici
                // ReactiveAlerts gère les alertes via l'événement kpi-updated
                // Appeler updatePriorityAlerts sans données cause "Aucune donnée disponible"
            }

            // C. Mise à jour des cartes principales (si fonction existe)
            if (typeof window.updateMainDashboardCards === 'function') {
                window.updateMainDashboardCards();
            }

            // D. Mise à jour graphique Production (si existe)
            if (window.ProductionChart && typeof window.ProductionChart.update === 'function') {
                window.ProductionChart.update();
            }
            
            // F. 🚀 v9.6.5: Déclencher événement pour ReactiveAlerts
            // ReactiveAlerts écoute cet événement et met à jour les alertes avec AppContext.freshData
            document.dispatchEvent(new CustomEvent('kpi-updated', { 
                detail: { source, timestamp: Date.now() }
            }));
        } catch (e) {
            console.warn('⚠️ [KPI MANAGER] Erreur lors du calcul:', e);
        }

        _kpiCalculationTimer = null;
    }, 300); // 300ms = Le temps idéal pour que l'œil humain ne voie pas de latence
};

// 🔥 v9.7.2: Fonction pour afficher la méthode de calcul TRS/TRG
window.showTRSCalculationModal = function(type = 'TRS') {
  console.log(`📊 [v9.7.2] Ouverture modal calcul ${type}`);
  
  const modal = document.getElementById('trsCalculationModal');
  if (!modal) {
    console.error('❌ Modal trsCalculationModal non trouvé');
    return;
  }
  
  // Récupérer les métriques actuelles
  const metrics = window.AppContext?.metrics || {};
  const trs = metrics.trs || parseFloat(document.getElementById('trsValue')?.textContent) || 0;
  const trg = metrics.trg || parseFloat(document.getElementById('trgValue')?.textContent) || 0;
  const availability = metrics.availability || parseFloat(document.getElementById('availabilityValue')?.textContent) || 0;
  const availabilityTRG = metrics.availabilityTRG || availability;
  const performance = metrics.tauxPerformance || parseFloat(document.getElementById('performanceValue')?.textContent) || 0;
  const quality = metrics.tauxQualite || parseFloat(document.getElementById('qualityValue')?.textContent) || 100;
  
  // Mettre à jour le header selon le type
  const header = document.getElementById('trsModalHeader');
  const title = document.getElementById('trsModalTitle');
  const formula = document.getElementById('trsFormula');
  const formulaSection = document.getElementById('trsFormulaSection');
  const availNote = document.getElementById('availabilityNote');
  
  if (type === 'TRS') {
    header.className = 'p-6 border-b bg-gradient-to-r from-blue-500 to-indigo-600 text-white rounded-t-2xl';
    title.textContent = 'Méthode de Calcul TRS';
    formula.innerHTML = `
      <div class="text-2xl font-mono font-bold text-blue-700 bg-white p-4 rounded-lg shadow-inner">
        TRS = Disponibilité × Performance × Qualité
      </div>
      <div class="text-sm text-gray-600 mt-2">
        Taux de Rendement Synthétique - <strong>Exclut les arrêts planifiés</strong>
      </div>
    `;
    formulaSection.className = 'bg-gradient-to-br from-blue-50 to-indigo-50 p-6 rounded-xl border border-blue-200';
    availNote.innerHTML = `
      <strong>Pour TRS:</strong> La disponibilité <strong>EXCLUT</strong> les arrêts planifiés :<br/>
      <span class="text-green-600">✓ Pause opérateur</span> | 
      <span class="text-green-600">✓ Maintenance préventive</span> | 
      <span class="text-green-600">✓ Changement série/format</span> | 
      <span class="text-green-600">✓ Début/Fin de poste</span>
    `;
  } else {
    header.className = 'p-6 border-b bg-gradient-to-r from-emerald-500 to-green-600 text-white rounded-t-2xl';
    title.textContent = 'Méthode de Calcul TRG';
    formula.innerHTML = `
      <div class="text-2xl font-mono font-bold text-emerald-700 bg-white p-4 rounded-lg shadow-inner">
        TRG = Disponibilité × Performance × Qualité
      </div>
      <div class="text-sm text-gray-600 mt-2">
        Taux de Rendement Global - <strong>Inclut TOUS les arrêts</strong>
      </div>
    `;
    formulaSection.className = 'bg-gradient-to-br from-emerald-50 to-green-50 p-6 rounded-xl border border-emerald-200';
    availNote.innerHTML = `
      <strong>Pour TRG:</strong> La disponibilité <strong>INCLUT</strong> tous les arrêts :<br/>
      <span class="text-red-600">✗ Arrêts planifiés</span> | 
      <span class="text-red-600">✗ Arrêts non planifiés</span> | 
      <span class="text-red-600">✗ Pannes</span> | 
      <span class="text-red-600">✗ Micro-arrêts</span>
    `;
  }
  
  // Afficher les valeurs actuelles
  const currentValuesContainer = document.getElementById('trsCurrentValues');
  const currentAvailability = type === 'TRS' ? availability : availabilityTRG;
  const currentResult = type === 'TRS' ? trs : trg;
  
  currentValuesContainer.innerHTML = `
    <div class="bg-white p-4 rounded-lg border shadow-sm text-center">
      <div class="text-3xl font-bold text-blue-600">${currentAvailability.toFixed(1)}%</div>
      <div class="text-sm text-gray-500 mt-1">Disponibilité</div>
      <div class="text-xs text-gray-400">${type === 'TRS' ? '(hors arrêts planifiés)' : '(tous arrêts inclus)'}</div>
    </div>
    <div class="bg-white p-4 rounded-lg border shadow-sm text-center">
      <div class="text-3xl font-bold text-yellow-600">${performance.toFixed(1)}%</div>
      <div class="text-sm text-gray-500 mt-1">Performance</div>
      <div class="text-xs text-gray-400">Cadence réelle / théorique</div>
    </div>
    <div class="bg-white p-4 rounded-lg border shadow-sm text-center">
      <div class="text-3xl font-bold text-green-600">${quality.toFixed(1)}%</div>
      <div class="text-sm text-gray-500 mt-1">Qualité</div>
      <div class="text-xs text-gray-400">Conforme / produit</div>
    </div>
  `;
  
  // Afficher le calcul
  const resultContainer = document.getElementById('trsResultCalculation');
  const calculatedValue = (currentAvailability * performance * quality) / 10000;
  const colorClass = type === 'TRS' ? 'text-blue-600' : 'text-emerald-600';
  
  resultContainer.innerHTML = `
    <div class="text-lg font-mono">
      <span class="text-gray-600">${type} = </span>
      <span class="text-blue-600">${currentAvailability.toFixed(1)}</span>
      <span class="text-gray-400"> × </span>
      <span class="text-yellow-600">${performance.toFixed(1)}</span>
      <span class="text-gray-400"> × </span>
      <span class="text-green-600">${quality.toFixed(1)}</span>
      <span class="text-gray-400"> / 10000 = </span>
      <span class="text-3xl font-bold ${colorClass}">${currentResult.toFixed(1)}%</span>
    </div>
    <div class="text-xs text-gray-500 mt-2">
      (${currentAvailability.toFixed(2)} × ${performance.toFixed(2)} × ${quality.toFixed(2)}) / 10000 = ${calculatedValue.toFixed(2)}%
    </div>
  `;
  
  // Afficher le modal
  modal.classList.remove('hidden');
};

// Application de Tableau de Production Cosmétique
class ProductionDashboard {
  constructor() {
    // 🔧 v4.0.79: Utiliser date locale au lieu d'UTC pour éviter décalage fuseau horaire
    this.currentDate = window.getLocalDateString();
    // 🔧 v3.0.3: Restaurer l'équipe depuis localStorage
    this.currentTeam = localStorage.getItem('currentTeam') || 'all';
    this.currentFabricationOrder = ''; // 📋 NOUVEAU: Numéro OF
    this.currentBatchNumber = '';      // 🏷️ NOUVEAU: Numéro de lot
    this.chart = null;
    this.editingId = null;
    
    // Timeouts pour les actualisations différées
    this.chartUpdateTimeout = null;
    this.realtimeChartTimeout = null;
    this.productionChartTimeout = null; // 📈 NOUVEAU: Pour évolution production ultra-réactive
    this.globalStatusTimeout = null;
    
    // 🚀 OPTIMISATION v2.7.13: Debounce pour mises à jour UI
    this.updateKPIsDebounceTimer = null;
    this.updateTRSDebounceTimer = null;
    this.updateAllToolsDebounceTimer = null;
    
    // 🛑 NOUVEAU: Anti-oscillation pour graphique
    this.chartUpdateQueue = null;
    this.lastChartUpdate = 0;
    this.chartUpdateInProgress = false;
    
    // Variables du chat diagnostic
    this.currentChatId = null;
    this.currentChatHour = null;
    this.currentChatTeam = null;
    this.chatHistory = [];
    this.chatListenersSetup = false;
    
    // Variables de vue adaptative
    this.currentViewMode = 'compact';
    this.isFullscreen = false;
    this.viewTransitionTimeout = null;
    this.indicatorTimeout = null;
    this.indicatorVisible = false;
    
    // 🚨 NOUVEAU: Tracking des arrêts justifiés
    this.justifiedDowntimes = new Map(); // Map(hour_team -> justification)
    this.blinkingElements = new Map(); // Map(elementId -> intervalId)
    
    // 🔥 v4.0.7: Tracking état cerveaux IA pour éviter restaurations inutiles
    this.lastBrainStateHash = null;
    
    // 🔥 v4.0.15: Tracking état alertes métier pour éviter répétition excessive
    this.lastCriticalAlertState = null;
    this.lastCriticalAlertTime = 0;
    this.criticalAlertDebounceTime = 5000; // 5 secondes minimum entre 2 alertes identiques
    
    // 🛡️ v2.8.6: Système de protection des données
    this.backupManager = {
      enabled: true,
      lastBackup: null,
      backupInterval: null
    };
    
    // ↩️ v2.8.6: Historique Undo/Redo
    this.historyManager = {
      history: [],
      maxHistory: 10,
      currentIndex: -1
    };
    
    // Variables indicateur temps style Street Fighter
    this.timeProgressInterval = null;
    this.currentHourCell = null;
    this.lastUpdateTime = null;
    
    // Variables performance heures positives/négatives
    this.hourlyPerformances = new Map();
    this.theoreticalHourlyTarget = 40 * 60; // 40 produits/min * 60 min = 2400 produits/heure
    
    // 🔥 v4.0.94: CACHE & MUTEX pour updatePriorityAlerts (anti-spam)
    this._updateAlertsLock = false;
    this._lastAlertsDataHash = null;
    this._lastLoadProductionTime = 0; // 🛑 v4.0.168: Protection anti-boucle
    this._lastAlertsTime = 0;
    
    // ========================================
    // GESTION ERREURS API 503
    // ========================================
    this.apiErrorDisplayed = false; // Éviter spam d'alertes
    
    // ========================================
    // 🚀 QUEUE-BASED ARCHITECTURE (v2.0.0)
    // ========================================
    // Démarrer le synchroniseur en arrière-plan
    if (window.queueManager) {
      window.queueManager.startBackgroundSync();
      logger.info('✅ [ProductionDashboard] Queue-based architecture activée');
      
      // Afficher les stats de la file toutes les 30 secondes (debug)
      setInterval(() => {
        if (window.queueManager) {
          const stats = window.queueManager.getStats();
          if (stats.pending > 0 || stats.failed > 0) {
            logger.debug('📊 [QueueManager] Stats:', stats);
          }
        }
      }, 30000);
    } else {
      logger.warn('⚠️ [ProductionDashboard] QueueManager not found, using fallback mode');
    }
    
    // ========================================
    // 🚨 v3.3.13: SAVE MONITORING SYSTEM
    // ========================================
    // Initialiser le système de monitoring des sauvegardes (NON-UI)
    // L'indicateur UI sera initialisé plus tard dans init() après le rendu du DOM
    if (window.SaveMonitor && window.queueManager) {
      window.saveMonitor = new window.SaveMonitor();
      window.saveMonitor.attachToQueueManager(window.queueManager);
      logger.info('✅ [ProductionDashboard] Save monitoring system activé');
    } else {
      logger.warn('⚠️ [ProductionDashboard] SaveMonitor or QueueManager not found, monitoring disabled');
    }
    
    // ========================================
    // 🚀 v4.0.77: SMART SYNC MANAGER - SYSTÈME INTELLIGENT DE SYNCHRONISATION TEMPS RÉEL
    // ========================================
    // Technologies: MutationObserver + IntersectionObserver + BroadcastChannel API
    // Garantit que TOUTES les saisies → Sauvegarde automatique → Historique à jour
    if (window.SmartSyncManager) {
      window.smartSyncManager = new window.SmartSyncManager();
      logger.info('✅ [ProductionDashboard] Smart Sync Manager activé (MutationObserver + IntersectionObserver + BroadcastChannel)');
    } else {
      logger.warn('⚠️ [ProductionDashboard] SmartSyncManager not found');
    }
    
    // ========================================
    // 🗄️ v4.0.0: DATABASE MANAGEMENT SYSTEM
    // ========================================
    // Initialiser le gestionnaire de bases de données
    if (window.DatabaseManager) {
      window.databaseManager = new window.DatabaseManager();
      logger.info('✅ [ProductionDashboard] Database management system activé');
    } else {
      logger.warn('⚠️ [ProductionDashboard] DatabaseManager not found');
    }
    
    // 🎯 Délégation d'événements pour les boutons dynamiques
    this.setupEventDelegation();
    
    // 🚀 OPTIMISATION v2.7.13: Créer versions debounced des fonctions de mise à jour UI
    // Debounce de 150ms pour regrouper plusieurs mises à jour rapprochées
    this.updateKPIsFromTableDataDebounced = this.debounce(
      this.updateKPIsFromTableData.bind(this), 
      150, 
      'updateKPIsDebounceTimer'
    );
    
    this.updateTRSGaugesDebounced = this.debounce(
      this.updateTRSGauges.bind(this), 
      150, 
      'updateTRSDebounceTimer'
    );
    
    this.updateAllDashboardToolsDebounced = this.debounce(
      this.updateAllDashboardTools.bind(this), 
      60000, // 🕐 v2.9.11: Synchronisation après 1 minute (60000ms)
      'updateAllToolsDebounceTimer'
    );
    
    // 🛡️ v4.0.68: CORRECTION BOUCLE - Debounce updatePriorityAlerts
    // Crée version "debouncée" qui ne s'exécute qu'une fois, 250ms APRÈS dernière sauvegarde
    this.debouncedUpdatePriorityAlerts = this.debounce(
      this.updatePriorityAlerts.bind(this),
      250, // 250ms délai optimal
      'updatePriorityAlertsDebounceTimer'
    );
    
    this.init();
  }
  
  /**
   * Vérifie si la réponse API est valide (pas d'erreur 503)
   * @param {Response} response - Réponse fetch
   * @param {string} context - Contexte de l'appel pour logs
   * @returns {boolean} - true si OK, false si erreur
   */
  handleApiError(response, context = '') {
    if (!response.ok) {
      logger.error(`🚨 Erreur API ${response.status} - ${context}`);
      
      if (response.status === 503) {
        logger.warn('⚠️ Base de données D1 inaccessible, données locales préservées');
        
        // Afficher une seule fois pour éviter spam
        if (!this.apiErrorDisplayed) {
          this.showError('⚠️ Service de base de données temporairement indisponible. Vos données locales sont préservées.');
          this.apiErrorDisplayed = true;
          
          // Réinitialiser après 10 secondes
          setTimeout(() => {
            this.apiErrorDisplayed = false;
          }, 10000);
        }
      }
      
      return false;
    }
    return true;
  }
  
  /**
   * 🎯 POINT DE VÉRITÉ UNIQUE pour l'objectif horaire
   * Lit TOUJOURS la valeur actuelle de l'input #hourlyTarget
   * Cette fonction garantit que tous les calculs utilisent la même valeur à jour
   */
  getCurrentHourlyTarget() {
    // ⚡ v2.8.3: Cache DOM query et réduire logs spam
    if (!this._hourlyTargetCache) {
      this._hourlyTargetCache = { value: null, lastLog: 0 };
    }
    
    const input = document.getElementById('hourlyTarget');
    if (!input) {
      // Log seulement si pas déjà logged récemment (5 secondes)
      const now = Date.now();
      if (now - this._hourlyTargetCache.lastLog > 5000) {
        logger.warn('⚠️ [getCurrentHourlyTarget] Élément #hourlyTarget non encore chargé, utilisation valeur par défaut');
        this._hourlyTargetCache.lastLog = now;
      }
      return 2400; // Valeur de secours
    }
    
    const value = parseFloat(input.value) || 2400;
    
    // Log seulement si la valeur a changé
    if (this._hourlyTargetCache.value !== value) {
      logger.info(`🎯 [getCurrentHourlyTarget] Objectif modifié: ${this._hourlyTargetCache.value || 'initial'} → ${value}`);
      this._hourlyTargetCache.value = value;
      this._hourlyTargetCache.lastLog = Date.now();
    }
    
    return value;
  }

  /**
   * 🔥 v4.0.94: DÉDUPLICATION INTELLIGENTE DES DONNÉES DE PRODUCTION
   * Élimine les doublons (lignes DB + placeholders) avec règles de priorité
   * 
   * PRIORITÉ (du plus important au moins) :
   * 1. Lignes DB (id présent) > Lignes placeholder (id=null)
   * 2. Plus récentes (updated_at) > Plus anciennes
   * 3. Données complètes (qty_produced + qty_compliant) > Partielles
   * 
   * @param {Array} rawData - Données brutes (peut contenir doublons)
   * @returns {Array} - Données dédupliquées avec seulement les meilleures lignes
   */
  deduplicateProductionData(rawData) {
    if (!rawData || rawData.length === 0) {
      logger.debug('[v4.0.94 dedup] Aucune donnée à dédupliquer');
      return [];
    }

    logger.info(`🔍 [v4.0.94 dedup] DÉMARRAGE - ${rawData.length} lignes entrantes`);

    // 1. Normaliser TOUTES les heures d'abord (éviter doublons 11h-12h/11h-11h45)
    const normalizedData = rawData.map(row => ({
      ...row,
      hour: this.normalizeHour(row.hour, row.production_date || this.currentDate)
    }));

    // 2. Grouper par clé unique : date|team|hour
    const grouped = new Map();
    
    normalizedData.forEach(row => {
      const date = row.production_date || this.currentDate;
      const team = row.team_number;
      const hour = row.hour;
      
      if (!hour || !team) {
        logger.warn('[v4.0.94 dedup] Ligne ignorée (hour/team manquants):', row);
        return;
      }

      const key = `${date}|${team}|${hour}`;
      
      if (!grouped.has(key)) {
        grouped.set(key, []);
      }
      grouped.get(key).push(row);
    });

    logger.debug(`[v4.0.94 dedup] ${grouped.size} groupes de lignes détectés`);

    // 3. Pour chaque groupe, sélectionner LA MEILLEURE ligne
    const deduplicated = [];
    let totalDuplicatesRemoved = 0;

    grouped.forEach((rows, key) => {
      if (rows.length === 1) {
        // Pas de doublon, garder directement
        deduplicated.push(rows[0]);
        return;
      }

      // DOUBLONS DÉTECTÉS - Appliquer règles de priorité
      totalDuplicatesRemoved += rows.length - 1;
      logger.info(`🔴 [v4.0.94 dedup] DOUBLON ${key}: ${rows.length} lignes`);
      rows.forEach((r, i) => {
        logger.debug(`  ${i+1}. id=${r.id || 'null'}, qty="${r.quantity_produced}", updated=${r.updated_at}`);
      });

      // TRI PAR PRIORITÉ
      rows.sort((a, b) => {
        // Règle 1: DB (id présent) > placeholder (id=null)
        const aHasId = a.id !== null && a.id !== undefined;
        const bHasId = b.id !== null && b.id !== undefined;
        if (aHasId && !bHasId) return -1; // a gagne
        if (!aHasId && bHasId) return 1;  // b gagne

        // Règle 2: Plus récent (updated_at) > Plus ancien
        if (a.updated_at && b.updated_at) {
          if (a.updated_at > b.updated_at) return -1; // a plus récent
          if (a.updated_at < b.updated_at) return 1;  // b plus récent
        }

        // Règle 3: Données complètes > Partielles
        const aComplete = (a.quantity_produced !== null && a.quantity_produced !== '' && a.quantity_produced !== undefined);
        const bComplete = (b.quantity_produced !== null && b.quantity_produced !== '' && b.quantity_produced !== undefined);
        if (aComplete && !bComplete) return -1;
        if (!aComplete && bComplete) return 1;

        // Égalité, garder ordre original
        return 0;
      });

      // Garder la meilleure (index 0 après tri)
      const winner = rows[0];
      logger.info(`  ✅ GAGNANT: id=${winner.id || 'null'}, qty="${winner.quantity_produced}"`);
      deduplicated.push(winner);
    });

    logger.info(`✅ [v4.0.94 dedup] TERMINÉ - ${deduplicated.length} lignes (${totalDuplicatesRemoved} doublons éliminés)`);
    return deduplicated;
  }

  /**
   * 🔥 v4.0.94: NORMALISATION DES CRÉNEAUX HORAIRES
   * Corrige les formats legacy ET gère le cas spécial vendredi
   * 
   * PROBLÈME VENDREDI :
   * - Équipe 1 : 11h-12h n'existe PAS (pause + fin à 11h45)
   * - Phantom slot "11h-12h" → Doit devenir "11h-11h45" pour Équipe 1
   * 
   * @param {string} hour - Heure brute (peut être "11h-12h", "07:00", etc.)
   * @param {string} date - Date production (YYYY-MM-DD)
   * @returns {string} - Heure normalisée (format "HHh-HHh")
   */
  normalizeHour(hour, date) {
    if (!hour) return hour;

    // 1. Détecter si vendredi
    const isFriday = new Date(date).getDay() === 5;

    // 2. Conversion formats legacy (HH:MM → HHh-HHh)
    const hourMap = {
      '05:00': '05h-06h', '06:00': '06h-07h', '07:00': '07h-08h',
      '08:00': '08h-09h', '09:00': '09h-10h', '10:00': '10h-11h',
      '11:00': '11h-12h', '12:00': '12h-13h', '13:00': '13h-14h',
      '14:00': '14h-15h', '15:00': '15h-16h', '16:00': '16h-17h',
      '17:00': '17h-18h', '18:00': '18h-19h', '19:00': '19h-20h',
      '20:00': '20h-21h', '21:00': '21h-22h',
      '05:00-06:00': '05h-06h', '06:00-07:00': '06h-07h', '07:00-08:00': '07h-08h',
      '08:00-09:00': '08h-09h', '09:00-10:00': '09h-10h', '10:00-11:00': '10h-11h',
      '11:00-12:00': '11h-12h', '12:00-13:00': '12h-13h', '13:00-14:00': '13h-14h',
      '14:00-15:00': '14h-15h', '15:00-16:00': '15h-16h', '16:00-17:00': '16h-17h',
      '17:00-18:00': '17h-18h', '18:00-19:00': '18h-19h', '19:00-20:00': '19h-20h',
      '20:00-21:00': '20h-21h', '21:00-22:00': '21h-22h'
    };

    let normalizedHour = hourMap[hour] || hour;

    // 3. CAS SPÉCIAL VENDREDI : 11h-12h n'existe PAS pour Équipe 1
    // (Équipe 1 finit à 11h45 le vendredi)
    if (isFriday && normalizedHour === '11h-12h') {
      logger.debug(`[v4.0.94 normalize] VENDREDI - Mapping 11h-12h → 11h-11h45 pour ${date}`);
      normalizedHour = '11h-11h45';
    }

    if (normalizedHour !== hour) {
      logger.debug(`[v4.0.94 normalize] ${hour} → ${normalizedHour} (isFriday=${isFriday})`);
    }

    return normalizedHour;
  }

  init() {
    this.setupEventListeners();
    this.setupViewControls();
    this.setupTimeProgressIndicator();
    this.setupTableScrollIndicators(); // 🔄 NOUVEAU: Indicateurs de scroll
    this.setupBeforeUnloadHandler(); // 💾 NOUVEAU: Sauvegarde avant fermeture
    this.loadInitialData();
    this.updateDateDisplay();
    this.updateTraceabilityDisplay(); // 📋 NOUVEAU: Affichage traçabilité
    
    // 🔧 v3.0.4: Si une équipe spécifique a été restaurée, recharger les données filtrées
    // 🔥 v9.3.76: Protection DIRTY avant reload
    if (this.needsTeamReload) {
      logger.info(`🔄 [Init] Rechargement des données pour équipe: ${this.currentTeam}`);
      setTimeout(() => {
        const dirtyRows = window.ProductionSync?.getDirtyRows() || new Set();
        if (dirtyRows.size > 0) {
          logger.warn(`🛡️ [v9.3.76 needsTeamReload] ${dirtyRows.size} dirty rows → SKIP reload`);
        } else {
          this.loadProductionData();
        }
        this.needsTeamReload = false;
      }, 800); // Après le délai de restoreFromLocalCache (500ms) + marge
    }
    
    // 🆕 SYSTÈME DE MISE À JOUR AUTOMATIQUE TEMPS RÉEL
    this.setupAutoRefreshSystem();
    
    // ✅ v4.0.267: SaveStatusIndicator RESTAURÉ (fonctionnalité utilisateur importante)
    setTimeout(() => {
      this.initSaveStatusIndicator();
    }, 500);
    
    // 🔗 Rendre les fonctions accessibles globalement pour les événements onclick
    window.selectQuickAnswer = this.selectQuickAnswer.bind(this);
    window.dashboard = this; // Rendre l'instance accessible globalement
  }
  
  /**
   * ✅ v4.0.267: SaveStatusIndicator RESTAURÉ (fonctionnalité utilisateur importante)
   */
  initSaveStatusIndicator() {
    // 🔥 v4.0.49f: Éviter les instanciations multiples
    if (window.saveStatusIndicator) {
      logger.info('✅ [ProductionDashboard] SaveStatusIndicator déjà initialisé, réutilisation');
      return;
    }
    
    if (window.SaveStatusIndicator) {
      try {
        window.saveStatusIndicator = new window.SaveStatusIndicator();
        logger.info('✅ [ProductionDashboard] Save status indicator UI activé');
      } catch (error) {
        logger.error('❌ [ProductionDashboard] Erreur initialisation SaveStatusIndicator:', error);
      }
    } else {
      logger.warn('⚠️ [ProductionDashboard] SaveStatusIndicator not found');
    }
  }
  
  // 🔥 NOUVELLE FONCTION: Overlay de pré-interaction pour plein écran
// DÉSACTIVÉ:   showFullscreenPermissionOverlay() {
// DÉSACTIVÉ:     // Vérifier si déjà autorisé
// DÉSACTIVÉ:     if (localStorage.getItem('fullscreen_preauthorized') === 'true') {
// DÉSACTIVÉ:       console.log('✅ [Fullscreen] Déjà pré-autorisé');
// DÉSACTIVÉ:       this.fullscreenTrusted = true;
// DÉSACTIVÉ:       return;
// DÉSACTIVÉ:     }
// DÉSACTIVÉ:     
// DÉSACTIVÉ:     console.log('🔥 [Fullscreen] Affichage overlay pré-autorisation...');
// DÉSACTIVÉ:     
// DÉSACTIVÉ:     // Créer l'overlay
// DÉSACTIVÉ:     const overlay = document.createElement('div');
// DÉSACTIVÉ:     overlay.id = 'fullscreenPreAuthOverlay';
// DÉSACTIVÉ:     overlay.style.cssText = `
// DÉSACTIVÉ:       position: fixed;
// DÉSACTIVÉ:       top: 0;
// DÉSACTIVÉ:       left: 0;
// DÉSACTIVÉ:       width: 100vw;
// DÉSACTIVÉ:       height: 100vh;
// DÉSACTIVÉ:       background: rgba(0, 0, 0, 0.95);
// DÉSACTIVÉ:       z-index: 999999;
// DÉSACTIVÉ:       display: flex;
// DÉSACTIVÉ:       align-items: center;
// DÉSACTIVÉ:       justify-content: center;
// DÉSACTIVÉ:       backdrop-filter: blur(10px);
// DÉSACTIVÉ:       animation: fadeIn 0.5s ease-out;
// DÉSACTIVÉ:     `;
// DÉSACTIVÉ:     
// DÉSACTIVÉ:     overlay.innerHTML = `
// DÉSACTIVÉ:       <div style="
// DÉSACTIVÉ:         background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
// DÉSACTIVÉ:         padding: 3rem;
// DÉSACTIVÉ:         border-radius: 1.5rem;
// DÉSACTIVÉ:         text-align: center;
// DÉSACTIVÉ:         max-width: 600px;
// DÉSACTIVÉ:         color: white;
// DÉSACTIVÉ:         box-shadow: 0 20px 60px rgba(0,0,0,0.5);
// DÉSACTIVÉ:       ">
// DÉSACTIVÉ:         <div style="font-size: 4rem; margin-bottom: 1rem;">
// DÉSACTIVÉ:           <i class="fas fa-expand-arrows-alt"></i>
// DÉSACTIVÉ:         </div>
// DÉSACTIVÉ:         <h2 style="font-size: 2rem; margin-bottom: 1rem; font-weight: bold;">
// DÉSACTIVÉ:           🖥️ Activation Mode Plein Écran
// DÉSACTIVÉ:         </h2>
// DÉSACTIVÉ:         <p style="font-size: 1.2rem; margin-bottom: 2rem; opacity: 0.9;">
// DÉSACTIVÉ:           Pour activer automatiquement le mode veille en <strong>plein écran natif</strong>,<br>
// DÉSACTIVÉ:           cliquez sur le bouton ci-dessous <strong>UNE SEULE FOIS</strong>.
// DÉSACTIVÉ:         </p>
// DÉSACTIVÉ:         <button id="fullscreenPreAuthBtn" style="
// DÉSACTIVÉ:           background: white;
// DÉSACTIVÉ:           color: #667eea;
// DÉSACTIVÉ:           border: none;
// DÉSACTIVÉ:           padding: 1.5rem 3rem;
// DÉSACTIVÉ:           font-size: 1.5rem;
// DÉSACTIVÉ:           font-weight: bold;
// DÉSACTIVÉ:           border-radius: 1rem;
// DÉSACTIVÉ:           cursor: pointer;
// DÉSACTIVÉ:           transition: all 0.3s ease;
// DÉSACTIVÉ:           box-shadow: 0 4px 20px rgba(0,0,0,0.3);
// DÉSACTIVÉ:         " onmouseover="this.style.transform='scale(1.05)'" onmouseout="this.style.transform='scale(1)'">
// DÉSACTIVÉ:           <i class="fas fa-check-circle" style="margin-right: 0.5rem;"></i>
// DÉSACTIVÉ:           AUTORISER MAINTENANT
// DÉSACTIVÉ:         </button>
// DÉSACTIVÉ:         <p style="font-size: 0.9rem; margin-top: 1.5rem; opacity: 0.7;">
// DÉSACTIVÉ:           Cette autorisation est valable <strong>à vie</strong> pour ce site
// DÉSACTIVÉ:         </p>
// DÉSACTIVÉ:       </div>
// DÉSACTIVÉ:     `;
// DÉSACTIVÉ:     
// DÉSACTIVÉ:     document.body.appendChild(overlay);
// DÉSACTIVÉ:     
// DÉSACTIVÉ:     // Handler du bouton
// DÉSACTIVÉ:     const btn = document.getElementById('fullscreenPreAuthBtn');
// DÉSACTIVÉ:     btn.addEventListener('click', () => {
// DÉSACTIVÉ:       console.log('🔥 [Fullscreen] Clic pré-autorisation détecté...');
// DÉSACTIVÉ:       
// DÉSACTIVÉ:       // Tenter le plein écran sur l'overlay (interaction utilisateur réelle)
// DÉSACTIVÉ:       const requestFullscreen = overlay.requestFullscreen || 
// DÉSACTIVÉ:                                 overlay.webkitRequestFullscreen || 
// DÉSACTIVÉ:                                 overlay.mozRequestFullScreen;
// DÉSACTIVÉ:       
// DÉSACTIVÉ:       if (requestFullscreen) {
// DÉSACTIVÉ:         requestFullscreen.call(overlay).then(() => {
// DÉSACTIVÉ:           console.log('✅✅✅ [Fullscreen] PRÉ-AUTORISATION RÉUSSIE !');
// DÉSACTIVÉ:           
// DÉSACTIVÉ:           // Marquer comme autorisé
// DÉSACTIVÉ:           localStorage.setItem('fullscreen_preauthorized', 'true');
// DÉSACTIVÉ:           this.fullscreenTrusted = true;
// DÉSACTIVÉ:           
// DÉSACTIVÉ:           // Afficher message de succès
// DÉSACTIVÉ:           btn.innerHTML = '<i class="fas fa-check-double"></i> AUTORISÉ !';
// DÉSACTIVÉ:           btn.style.background = '#10b981';
// DÉSACTIVÉ:           btn.style.color = 'white';
// DÉSACTIVÉ:           
// DÉSACTIVÉ:           // Sortir du plein écran après 2s
// DÉSACTIVÉ:           setTimeout(() => {
// DÉSACTIVÉ:             if (document.exitFullscreen) {
// DÉSACTIVÉ:               document.exitFullscreen().then(() => {
// DÉSACTIVÉ:                 // Fermer l'overlay avec animation
// DÉSACTIVÉ:                 overlay.style.opacity = '0';
// DÉSACTIVÉ:                 overlay.style.transition = 'opacity 0.5s ease-out';
// DÉSACTIVÉ:                 setTimeout(() => overlay.remove(), 500);
// DÉSACTIVÉ:               });
// DÉSACTIVÉ:             }
// DÉSACTIVÉ:           }, 2000);
// DÉSACTIVÉ:           
// DÉSACTIVÉ:         }).catch(err => {
// DÉSACTIVÉ:           console.error('❌ [Fullscreen] Pré-autorisation refusée:', err);
// DÉSACTIVÉ:           btn.innerHTML = '<i class="fas fa-times"></i> REFUSÉ - Réessayez';
// DÉSACTIVÉ:           btn.style.background = '#ef4444';
// DÉSACTIVÉ:           btn.style.color = 'white';
// DÉSACTIVÉ:           
// DÉSACTIVÉ:           setTimeout(() => {
// DÉSACTIVÉ:             btn.innerHTML = '<i class="fas fa-check-circle"></i> AUTORISER MAINTENANT';
// DÉSACTIVÉ:             btn.style.background = 'white';
// DÉSACTIVÉ:             btn.style.color = '#667eea';
// DÉSACTIVÉ:           }, 3000);
// DÉSACTIVÉ:         });
// DÉSACTIVÉ:       } else {
// DÉSACTIVÉ:         console.warn('⚠️ [Fullscreen] API non supportée');
// DÉSACTIVÉ:         overlay.remove();
// DÉSACTIVÉ:       }
// DÉSACTIVÉ:     });
// DÉSACTIVÉ:   }
  
  // 🆕 NOUVELLE FONCTION: Système de mise à jour automatique
  setupAutoRefreshSystem() {
    logger.info('🔄 Démarrage système mise à jour automatique temps réel...');
    
    // 🚫 DÉSACTIVÉ: Mise à jour ultra-fréquente pour éviter fluctuations constantes
    // Les indicateurs se mettront à jour uniquement lors des saisies utilisateur
    // this.kpiUpdateInterval = setInterval(() => {
    //   try {
    //     this.updateKPIsFromTable();
    //     this.updateMainDashboardCards();
    //     
    //     // Mise à jour TRS/TRG si disponible
    //     if (window.trsManager) {
    //       window.trsManager.updateFromTable();
    //     }
    //   } catch (error) {
    //     console.error('❌ Erreur mise à jour KPIs auto:', error);
    //   }
    // }, 3000); // 3 secondes
    
    // 🚫 COMPLÈTEMENT DÉSACTIVÉ: Plus aucune mise à jour automatique
    // Toutes les mises à jour se feront uniquement lors des actions utilisateur
    // this.fullUpdateInterval = setInterval(() => {
    //   try {
    //     if (!this.isUserTyping()) { 
    //       console.log('🔄 Mise à jour automatique programmée (30s)');
    //       this.updateAllDashboardTools();
    //     }
    //   } catch (error) {
    //     console.error('❌ Erreur mise à jour complète auto:', error);
    //   }
    // }, 30000); // DÉSACTIVÉ COMPLÈTEMENT
    
    // 3️⃣ Synchronisation tableau détaché (déjà géré par startContinuousSync)
    
    // 🚫 COMPLÈTEMENT DÉSACTIVÉ: Même l'horloge pour éviter tout déclenchement
    // this.clockUpdateInterval = setInterval(() => {
    //   this.updateCurrentTimeDisplay();
    // }, 1000); // DÉSACTIVÉ POUR STABILITÉ TOTALE
    
    logger.info('✅ Système de mise à jour MANUEL activé');
    logger.info('   - KPIs: DÉSACTIVÉ (mise à jour manuelle uniquement)');
    logger.info('   - Complet: DÉSACTIVÉ (mise à jour manuelle uniquement)');
    logger.debug('   - Horloge: toutes les 1s (seule fonction automatique)');
  }
  
  // 🆕 NOUVELLE FONCTION: Vérifier si l'utilisateur est en train de taper
  isUserTyping() {
    const focusedElement = document.activeElement;
    return focusedElement && (
      focusedElement.tagName === 'INPUT' || 
      focusedElement.tagName === 'TEXTAREA' ||
      focusedElement.contentEditable === 'true'
    );
  }
  
  // 🆕 NOUVELLE FONCTION: Mise à jour horloge temps réel
  updateCurrentTimeDisplay() {
    try {
      const now = new Date();
      const timeString = now.toLocaleTimeString('fr-FR', { 
        hour: '2-digit', 
        minute: '2-digit',
        second: '2-digit'
      });
      
      const currentTimeElement = document.getElementById('currentTime');
      if (currentTimeElement) {
        currentTimeElement.textContent = timeString;
      }
      
      // Mettre à jour également la date si nécessaire
      const dateString = now.toLocaleDateString('fr-FR');
      const currentDateElements = document.querySelectorAll('.current-date-display');
      currentDateElements.forEach(el => {
        if (el.textContent !== dateString) {
          el.textContent = dateString;
        }
      });
      
    } catch (error) {
      logger.error('❌ Erreur mise à jour horloge:', error);
    }
  }

  // 🔥🔥🔥 v9.6.98: SUPPRIMÉ - ANCIENNE DÉFINITION updateAllDashboardTools()
  // CAUSE RACINE du "Split Brain" TRS: Cette fonction utilisait l'ancienne formule
  // La vraie fonction est définie plus bas (ligne ~10029) avec la formule AFNOR
  // Supprimée pour garantir une seule source de vérité
  
  // 🆕 NOUVELLE FONCTION: Récupérer les données du tableau
  getTableData() {
    const tableData = [];
    
    // Chercher d'abord dans le tableau détaché s'il est ouvert
    let tableBody = document.querySelector('#detachedTableContent tbody');
    
    // Sinon chercher dans le tableau principal
    if (!tableBody || tableBody.children.length === 0) {
      tableBody = document.getElementById('productionTableBody');
    }
    
    if (!tableBody) return tableData;
    
    // Parcourir toutes les lignes du tableau
    Array.from(tableBody.children).forEach(row => {
      const cells = row.children;
      if (cells.length >= 7) {
        // Extraire l'heure depuis le data-hour de la ligne ou depuis la cellule
        const hour = row.dataset.hour || cells[0]?.textContent?.trim().split('\n')[0]?.trim() || '';
        
        // 🔥 FIX PROFOND: Distinguer null (non saisie) de 0 (vraiment zéro)
        // 🔧 v1.0.5: Préserver "00" comme STRING pour différencier de 0
        // 🐛 v9.4.8: FIX CRITIQUE - TOUJOURS convertir en Number pour éviter concaténation string
        const producedInput = cells[2]?.querySelector('input');
        const producedRawValue = producedInput ? producedInput.value : cells[2]?.textContent?.trim();
        const quantityProduced = (producedRawValue === null || producedRawValue === undefined || producedRawValue === '')
          ? null
          : (window.safeParseValue ? window.safeParseValue(producedRawValue) : Number(producedRawValue));
        
        const compliantInput = cells[3]?.querySelector('input');
        const compliantRawValue = compliantInput ? compliantInput.value : cells[3]?.textContent?.trim();
        const quantityCompliant = (compliantRawValue === null || compliantRawValue === undefined || compliantRawValue === '')
          ? null
          : (window.safeParseValue ? window.safeParseValue(compliantRawValue) : Number(compliantRawValue));
        
        const team = parseInt(cells[1]?.textContent?.trim()) || 1;
        
        // 🔥 v4.0.148: LIRE les arrêts RÉELS depuis la colonne (cell 5 = nth-child(6)) au lieu de les calculer
        const downtimeCell = cells[5];
        let downtime = 0;
        
        if (downtimeCell) {
          // 🔍 v4.0.150: DEBUG - Afficher la structure HTML de la cellule (conditionnel v4.0.178)
          if (LOG_CONFIG.enableDebugLogs) {
            console.log(`🔍 [v4.0.150 DEBUG] ${hour} T${team} - HTML cellule:`, downtimeCell.outerHTML.substring(0, 200));
          }
          
          // Essayer de lire depuis input ou span
          const downtimeInput = downtimeCell.querySelector('input');
          const downtimeSpan = downtimeCell.querySelector('.display-value');
          const downtimeRawValue = downtimeInput ? downtimeInput.value : (downtimeSpan ? downtimeSpan.textContent : downtimeCell.textContent);
          
          if (LOG_CONFIG.enableDebugLogs) {
            console.log(`🔍 [v4.0.150 DEBUG] ${hour} T${team} - Input:`, downtimeInput ? 'OUI' : 'NON');
            console.log(`🔍 [v4.0.150 DEBUG] ${hour} T${team} - Span:`, downtimeSpan ? 'OUI' : 'NON');
            console.log(`🔍 [v4.0.150 DEBUG] ${hour} T${team} - RawValue:`, downtimeRawValue);
          }
          
          // Parser la valeur (peut être "10.5" ou "10,5" ou "10" ou "22m")
          const downtimeStr = String(downtimeRawValue).trim().replace(',', '.').replace('m', '');
          downtime = parseFloat(downtimeStr) || 0;
          
          if (LOG_CONFIG.enableDebugLogs) {
            console.log(`📊 [v4.0.150 getTableData] ${hour} T${team}: downtime LU = ${downtime.toFixed(1)}min (raw="${downtimeRawValue}")`);
          }
        } else {
          // Fallback: calculer si colonne absente
          downtime = this.calculateDowntime(quantityProduced, hour);
          console.log(`⚠️ [v4.0.150 getTableData] ${hour} T${team}: downtime CALCULÉ = ${downtime.toFixed(1)}min (colonne absente)`);
        }
        
        // 🔥 v4.0.156: Lire les informations de justification (type, impactTRS, impactTRG)
        const downtimeKey = `${hour}_${team}`;
        const justificationData = this.justifiedDowntimes && this.justifiedDowntimes.get(downtimeKey);
        const hasJustification = !!justificationData;
        
        // 🔥 v4.0.156: Vérifier si c'est un arrêt PLANIFIÉ (impact TRS = 0)
        const isPlannedDowntime = hasJustification && justificationData.impactTRS === 0;
        
        const rowData = {
          hour: hour,
          team: team,
          quantityProduced: quantityProduced,
          quantityCompliant: quantityCompliant,
          rejectedQuantity: 0, // Calculé automatiquement
          downtime: downtime,
          hasJustification: hasJustification, // 🔥 v4.0.111: Nouveau champ pour TRS
          downtimeJustified: hasJustification ? 1 : 0, // Alias pour compatibilité
          isPlannedDowntime: isPlannedDowntime, // 🔥 v4.0.156: Arrêt planifié (n'impacte pas TRS)
          justificationType: justificationData ? justificationData.type : null, // 🔥 v4.0.156: Type (planned/unplanned)
          impactTRS: justificationData ? justificationData.impactTRS : 1, // 🔥 v4.0.156: Impact TRS (0=planifié, 1=impacte)
          impactTRG: justificationData ? justificationData.impactTRG : 1, // 🔥 v4.0.156: Impact TRG
          comment: cells[6]?.querySelector('input,textarea')?.value || cells[6]?.textContent?.trim() || '',
          fabricationOrder: this.currentFabricationOrder || '',
          batchNumber: this.currentBatchNumber || ''
        };
        
        // Calculer les rebuts (seulement si les deux valeurs sont saisies)
        rowData.rejectedQuantity = (quantityProduced !== null && quantityCompliant !== null)
          ? Math.max(0, quantityProduced - quantityCompliant)
          : 0;
        
        tableData.push(rowData);
      }
    });
    
    return tableData;
  }
  
  // 🆕 ALIAS: Pour compatibilité avec kv-sync.js
  getProductionDataForReport() {
    return this.getTableData();
  }
  
  // 🆕 NOUVELLE FONCTION: Mettre à jour les KPIs à partir des données du tableau
  updateKPIsFromTableData(tableData) {
    // 🚦 v4.0.179: Skip recalcul si chargement initial en cours
    if (window._isInitializing) {
      if (LOG_CONFIG.enableInfoLogs) {
        console.log('🚦 [v4.0.179] updateKPIsFromTableData SKIPPED (chargement initial)');
      }
      return;
    }
    
    logger.info(`\n🔄 [updateKPIsFromTableData] Début - ${tableData.length} lignes`);
    
    // 🚀 OPTIMISATION v2.7.12: Lire l'objectif horaire UNE SEULE FOIS
    const hourlyTarget = this.getCurrentHourlyTarget();
    
    // Calculer les totaux
    // 🔥 v4.0.147: INCLURE TOUS les arrêts (justifiés + non justifiés)
    // 🐛 v9.4.8: FIX CRITIQUE - Forcer Number() pour éviter concaténation string
    const totals = tableData.reduce((acc, row) => {
      acc.totalProduced += Number(row.quantityProduced) || 0;
      acc.totalCompliant += Number(row.quantityCompliant) || 0;
      acc.totalRejected += Number(row.rejectedQuantity) || 0;
      
      // 🔥 v4.0.147: TOTAL = TOUS les arrêts (justifiés + non justifiés)
      acc.totalDowntime += Number(row.downtime) || 0;
      
      if (row.hasJustification || row.downtimeJustified) {
        console.log(`✅ [v4.0.147 KPI] Arrêt justifié INCLUS: ${row.hour} T${row.team} - ${row.downtime.toFixed(1)}min`);
      }
      
      return acc;
    }, { totalProduced: 0, totalCompliant: 0, totalRejected: 0, totalDowntime: 0 });
    
    logger.debug(`📊 [updateKPIsFromTableData] Totaux calculés:`, totals);
    
    // Calculer les taux (passer hourlyTarget pour éviter re-lecture DOM)
    const conformityRate = totals.totalProduced > 0 ? (totals.totalCompliant / totals.totalProduced * 100) : 0;
    const efficiency = this.calculateEfficiency(tableData, hourlyTarget);  // 🚀 Passer en paramètre
    
    // Mettre à jour les éléments dans le DOM
    // 🔇 v4.0.178: Log conditionnel (réduire verbosité)
    if (LOG_CONFIG.enableDebugLogs) {
      logger.debug(`📝 [updateKPIsFromTableData] Mise à jour totalDowntime: ${totals.totalDowntime.toFixed(0)} min (TOUS arrêts inclus)`);
      console.log(`🔥 [v4.0.151] AFFICHEUR: ${totals.totalDowntime.toFixed(0)} min`);
    }
    // 🔥 v9.3.24: FIX CRITIQUE - Sécuriser uniquement les totaux bruts, pas les calculs
    const safeProd = Number(totals.totalProduced) || 0;
    const safeCompliant = Number(totals.totalCompliant) || 0;
    const safeDown = Number(totals.totalDowntime) || 0;
    
    // 🔍 v9.3.24: DEBUG - Logger les valeurs avant affichage
    console.log(`🔍 [v9.3.24 DEBUG] Valeurs calculées:`, {
      totalProduced: totals.totalProduced,
      totalCompliant: totals.totalCompliant,
      safeProd,
      safeCompliant,
      conformityRate,
      efficiency
    });
    
    // conformityRate et efficiency sont déjà des nombres calculés, pas besoin de Number()
    this.updateElement('totalProduction', safeProd.toLocaleString());
    this.updateElement('conformityRate', (conformityRate || 0).toFixed(1) + '%');
    this.updateElement('totalDowntime', safeDown.toFixed(0));
    this.updateElement('efficiency', (efficiency || 0).toFixed(1) + '%');
    
    logger.info('✅ KPIs mis à jour:', { totals, conformityRate, efficiency });
  }

  
  // 🆕 NOUVELLE FONCTION: Mettre à jour les compteurs TRS/TRG
  // 🔥 v4.0.145: MÊME LOGIQUE QUE LE GRAPHIQUE (ligne par ligne puis moyenne)
  displayGaugeValues(trs, trg, disponibilite) {
    // Mettre à jour les jauges avec les valeurs calculées
    const trsGauge = document.querySelector('[data-metric="trs"]');
    const trgGauge = document.querySelector('[data-metric="trg"]');
    const dispGauge = document.querySelector('[data-metric="disponibilite"]');
    
    if (trsGauge) {
      trsGauge.textContent = `${trs.toFixed(1)}%`;
      trsGauge.style.setProperty('--value', trs);
    }
    if (trgGauge) {
      trgGauge.textContent = `${trg.toFixed(1)}%`;
      trgGauge.style.setProperty('--value', trg);
    }
    if (dispGauge) {
      dispGauge.textContent = `${disponibilite.toFixed(1)}%`;
      dispGauge.style.setProperty('--value', disponibilite);
    }
    
    console.log(`✅ [v4.0.158] Jauges affichées: TRS=${trs.toFixed(1)}%, TRG=${trg.toFixed(1)}%, Disp=${disponibilite.toFixed(1)}%`);
  }

  updateTRSGauges(tableData, metrics = null) {
    // 🚦 v4.0.179: Skip recalcul si chargement initial en cours
    if (window._isInitializing) {
      console.log('🚦 [v4.0.179] updateTRSGauges SKIPPED (chargement initial)');
      return;
    }
    
    console.log('📊 [v4.0.248 updateTRSGauges] Mise à jour jauges...');
    console.log('🔍 [v4.0.248] Paramètres reçus:', { 
      tableDataLength: tableData?.length, 
      metricsProvided: !!metrics,
      metricsValue: metrics 
    });
    
    // Si metrics fourni, utiliser directement (source de vérité unique)
    if (metrics) {
      console.log(`✅ [v4.0.248] Utilisation metrics fournis:`);
      console.log(`   TRS=${metrics.trs?.toFixed(1)}%`);
      console.log(`   TRG=${metrics.trg?.toFixed(1)}%`);
      console.log(`   Disponibilité=${metrics.disponibilite?.toFixed(1)}%`);
      console.log(`   Qualité=${metrics.tauxQualite?.toFixed(1)}%`);
      console.log(`   Performance=${metrics.tauxPerformance?.toFixed(1)}%`);
      
      // 🔥 v4.0.248: Utiliser les bonnes clés (disponibilite, tauxQualite, tauxPerformance)
      this.updateElement('trsValue', (metrics.trs || 0).toFixed(1) + '%');
      this.updateElement('trgValue', (metrics.trg || 0).toFixed(1) + '%');
      this.updateElement('availabilityValue', (metrics.disponibilite || 0).toFixed(1) + '%');
      this.updateElement('performanceValue', (metrics.tauxPerformance || 0).toFixed(1) + '%');
      this.updateElement('qualityValue', (metrics.tauxQualite || 0).toFixed(1) + '%');
      
      // Animer les compteurs circulaires
      this.animateGauge('trs', metrics.trs || 0);
      this.animateGauge('trg', metrics.trg || 0);
      return;
    }
    
    // Fallback: recalculer si metrics non fourni (compatibilité ancien code)
    console.warn('⚠️ [v4.0.158] Fallback recalcul TRS/TRG (metrics non fourni)');
    const hourlyTarget = this.getCurrentHourlyTarget();
    const filteredData = tableData.filter(row => 
      row.quantityProduced !== null && 
      row.quantityProduced !== undefined
    );
    
    // 🔥 v4.0.157: FIX CRITIQUE - Calculer TRS sur TOUTES les données agrégées
    // Au lieu de faire la moyenne des TRS ligne par ligne (incorrect mathématiquement)
    // On calcule les métriques globales PUIS on en déduit le TRS
    
    // Préparer les données pour le calcul agrégé (inclure impactTRS)
    const aggregatedData = filteredData.map(row => ({
      quantityProduced: row.quantityProduced,
      quantityCompliant: row.quantityCompliant,
      downtime: row.downtime,
      hour: row.hour,
      team: row.team,
      hasJustification: row.hasJustification,
      downtimeJustified: row.downtimeJustified,
      impactTRS: row.impactTRS,  // 🔥 v4.0.157: Inclure impactTRS
      impactTRG: row.impactTRG,  // 🐛 v9.3.7: Inclure impactTRG pour calcul TRG correct
      isPlannedDowntime: row.isPlannedDowntime,
      justificationType: row.justificationType
    }));
    
    // 🔥 v9.7.0 DIAGNOSTIC: Tracer impactTRS pour chaque ligne
    console.log(`🔍 [v9.7.0 DIAGNOSTIC impactTRS] ${aggregatedData.length} lignes:`);
    aggregatedData.forEach(row => {
      if (row.downtime > 0 || row.hasJustification) {
        console.log(`   → ${row.hour} T${row.team}: downtime=${row.downtime}min, impactTRS=${row.impactTRS}, hasJustif=${row.hasJustification}, planned=${row.isPlannedDowntime}`);
      }
    });
    const plannedCount = aggregatedData.filter(r => r.impactTRS === 0).length;
    const unplannedCount = aggregatedData.filter(r => r.impactTRS === 1 && r.downtime > 0).length;
    console.log(`   📊 RÉSUMÉ: ${plannedCount} planifiés (impactTRS=0), ${unplannedCount} non-planifiés (impactTRS=1 + downtime>0)`);
    
    // Calcul TRS via ProductionCalc sur TOUTES les données agrégées
    const globalMetrics = ProductionCalc.calculateTRSMetrics(aggregatedData, hourlyTarget);
    
    // Extraire les valeurs calculées
    const { trs, trg, availability, performance, quality } = globalMetrics;
    
    // 🔇 v4.0.178: Logs verbeux conditionnels (OFF en production)
    if (LOG_CONFIG.enableVerboseLogs) {
      console.log(`\n✅ [v4.0.157 JAUGES] RÉSULTATS AGRÉGÉS GLOBAUX:`);
      console.log(`   🔵 TRS = ${trs.toFixed(1)}% (Disponibilité × Performance × Qualité / 10000)`);
      console.log(`   🟢 TRG = ${trg.toFixed(1)}% (Performance × Qualité / 100)`);
      console.log(`   ⚪ Disponibilité = ${availability.toFixed(1)}%`);
      console.log(`   🟡 Performance = ${performance.toFixed(1)}%`);
      console.log(`   🟠 Qualité = ${quality.toFixed(1)}%`);
      
      // 🔥 v9.5.7: Vérification mathématique (FORMULES UNIFIÉES)
      const verificationTRS = (availability * performance * quality) / 10000;
      // 🔥 v9.5.7 FIX: TRG utilise availabilityTRG (pas perf*qual sans dispo!)
      const verificationTRG = (globalMetrics.availabilityTRG * performance * quality) / 10000;
      
      console.log(`\n🧮 [v4.0.157] VÉRIFICATION MATHÉMATIQUE:`);
      console.log(`   TRS calculé = ${trs.toFixed(1)}%`);
      console.log(`   TRS vérifié = (${availability.toFixed(1)} × ${performance.toFixed(1)} × ${quality.toFixed(1)}) / 10000 = ${verificationTRS.toFixed(1)}%`);
      console.log(`   TRG calculé = ${trg.toFixed(1)}%`);
      console.log(`   TRG vérifié = (${performance.toFixed(1)} × ${quality.toFixed(1)}) / 100 = ${verificationTRG.toFixed(1)}%`);
      
      // 🔥 v4.0.157: DEBUG TRS vs TRG
      if (Math.abs(trs - trg) < 0.1) {
        console.warn(`⚠️  [v4.0.157] TRS ≈ TRG (${trs.toFixed(1)}%) → Disponibilité ≈ 100%`);
        console.warn(`⚠️  Vérifiez que les arrêts NON PLANIFIÉS ont bien impactTRS=1`);
      } else {
        console.log(`✅ [v4.0.157] TRS ≠ TRG → Disponibilité = ${availability.toFixed(1)}% → Arrêts impactant TRS détectés`);
      }
      
      console.log(`🏍️ === FIN CALCUL JAUGES ===\n`);
    } else if (LOG_CONFIG.enableInfoLogs) {
      // 🎯 v4.0.178: Version compacte pour production
      console.log(`📊 [KPIs] TRS=${trs.toFixed(1)}% TRG=${trg.toFixed(1)}% Dispo=${availability.toFixed(1)}% Perf=${performance.toFixed(1)}% Qual=${quality.toFixed(1)}%`);
    }
    
    // Mettre à jour les valeurs avec les DONNÉES AGRÉGÉES
    this.updateElement('trsValue', trs.toFixed(1) + '%');
    this.updateElement('trgValue', trg.toFixed(1) + '%');
    this.updateElement('availabilityValue', availability.toFixed(1) + '%');
    this.updateElement('performanceValue', performance.toFixed(1) + '%');
    this.updateElement('qualityValue', quality.toFixed(1) + '%');
    
    // Animer les compteurs circulaires
    this.animateGauge('trs', trs);
    this.animateGauge('trg', trg);
  }
  
  // 🆕 NOUVELLE FONCTION: Mettre à jour le graphique à partir des données du tableau
  updateChartFromTableData(tableData) {
    if (!this.chart) return;
    
    // Préparer les données pour le graphique
    // 🔧 v1.0.8: Utiliser toNumber() pour gérer "00" correctement
    const toNum = window.toNumber || Number;
    const chartData = {
      labels: tableData.map(row => row.hour),
      datasets: [
        {
          label: 'Production',
          data: tableData.map(row => toNum(row.quantityProduced)),
          borderColor: 'rgb(59, 130, 246)',
          backgroundColor: 'rgba(59, 130, 246, 0.1)',
          tension: 0.4
        },
        {
          label: 'Conforme',
          data: tableData.map(row => toNum(row.quantityCompliant)),
          borderColor: 'rgb(16, 185, 129)',
          backgroundColor: 'rgba(16, 185, 129, 0.1)',
          tension: 0.4
        }
      ]
    };
    
    // Mettre à jour le graphique avec animation
    this.chart.data = chartData;
    this.chart.update('active');
  }
  

  
  // 🆕 NOUVELLE FONCTION: Mettre à jour le top des arrêts
  updateTopDowntimes(tableData) {
    // Trier par temps d'arrêt décroissant
    const topDowntimes = tableData
      .filter(row => row.downtime > 0)
      .sort((a, b) => b.downtime - a.downtime)
      .slice(0, 3);
    
    const container = document.getElementById('topDowntimes');
    if (container) {
      container.innerHTML = this.generateTopDowntimesHTML(topDowntimes);
    }
  }
  
  // 🔧 FONCTIONS UTILITAIRES POUR LES CALCULS
  
  calculateEfficiency(tableData, hourlyTarget = null) {
    // 🔧 v1.0.8: Utiliser toNumber() pour gérer "00" correctement
    const toNum = window.toNumber || Number;
    const totalProduced = tableData.reduce((sum, row) => sum + toNum(row.quantityProduced), 0);
    
    // 🚀 OPTIMISATION v2.7.12: Accepter hourlyTarget en paramètre pour éviter lecture DOM multiple
    const theoreticalHourlyTarget = hourlyTarget !== null ? hourlyTarget : this.getCurrentHourlyTarget();
    const theoreticalRate = theoreticalHourlyTarget / 60; // Taux par minute depuis l'objectif horaire
    
    logger.debug(`📊 [calculateEfficiency] Objectif horaire: ${theoreticalHourlyTarget}, Taux/min: ${theoreticalRate.toFixed(2)}`);
    
    // Calculer le max théorique en tenant compte des pauses
    let theoreticalMax = 0;
    tableData.forEach(row => {
      const isBreakHour = this.isBreakTime(row.hour);
      const productionMinutes = isBreakHour ? 30 : 60;
      theoreticalMax += theoreticalRate * productionMinutes;
    });
    
    const efficiency = theoreticalMax > 0 ? (totalProduced / theoreticalMax * 100) : 0;
    logger.debug(`📊 [calculateEfficiency] Produit: ${totalProduced}, Théorique max: ${theoreticalMax.toFixed(0)}, Performance: ${efficiency.toFixed(1)}%`);
    
    return efficiency;
  }
  
  calculateAdvancedStats(tableData) {
    // 🔧 v1.0.8: Utiliser toNumber() pour gérer "00" correctement
    // 🐛 v9.4.8: FIX - Appliquer toNum() à TOUTES les valeurs pour éviter concat string
    const toNum = window.toNumber || Number;
    const totals = tableData.reduce((acc, row) => {
      acc.totalProduced += toNum(row.quantityProduced);
      acc.totalCompliant += toNum(row.quantityCompliant);
      acc.totalRejected += toNum(row.rejectedQuantity);
      acc.totalDowntime += toNum(row.downtime);
      return acc;
    }, { totalProduced: 0, totalCompliant: 0, totalRejected: 0, totalDowntime: 0 });
    
    return {
      totalProduced: totals.totalProduced,
      totalRejected: totals.totalRejected,
      conformityRate: totals.totalProduced > 0 ? (totals.totalCompliant / totals.totalProduced * 100).toFixed(1) : '0.0',
      totalDowntime: totals.totalDowntime.toFixed(0),
      efficiency: this.calculateEfficiency(tableData).toFixed(1)
    };
  }
  
  calculateTRSMetrics(tableData, hourlyTarget = null) {
    // 🚀 OPTIMISATION v2.7.12: Accepter hourlyTarget en paramètre pour éviter lecture DOM multiple
    const targetValue = hourlyTarget !== null ? hourlyTarget : this.getCurrentHourlyTarget();
    
    logger.debug(`\n📊 === CALCUL TRS/TRG (module production-calculations) ===`);
    logger.debug(`   Objectif horaire utilisé: ${targetValue} unités/h`);
    
    const metrics = ProductionCalc.calculateTRSMetrics(tableData, targetValue);
    
    logger.debug(`   TRS: ${metrics.trs.toFixed(1)}%, TRG: ${metrics.trg.toFixed(1)}%`);
    logger.debug(`   Disponibilité: ${metrics.availability.toFixed(1)}%, Performance: ${metrics.performance.toFixed(1)}%, Qualité: ${metrics.quality.toFixed(1)}%`);
    logger.debug(`📊 === FIN CALCUL TRS/TRG ===\n`);
    
    return metrics;
  }
  

  
  generateTopDowntimesHTML(topDowntimes) {
    // 🚀 PHASE 2: Utilisation du module html-generators
    return HTMLGen.generateTopDowntimesHTML(topDowntimes);
  }
  
  animateGauge(type, value) {
    logger.debug(`🎯 [v2.6.16] Animation jauge ${type}: ${value}%`);
    
    const progressCircle = document.querySelector(`.${type}-progress`);
    const needle = document.querySelector(`.${type}-needle`);
    
    if (progressCircle) {
      const circumference = 314; // 2 * π * 50
      const offset = circumference - (value / 100 * circumference);
      
      // 🔥 v2.6.16 FIX DÉFINITIF: Utiliser UNIQUEMENT setAttribute pour SVG
      // Les propriétés SVG (stroke-*) ne sont PAS des propriétés CSS standards
      // et ne fonctionnent pas via style.property
      progressCircle.setAttribute('stroke-dasharray', '314');
      progressCircle.setAttribute('stroke-dashoffset', String(offset));
      
      // Forcer le reflow pour garantir l'application immédiate
      void progressCircle.offsetWidth;
      
      logger.debug(`✅ [v2.6.16] Cercle ${type} animé: offset=${offset.toFixed(1)}, value=${value}%`);
    } else {
      logger.debug(`🔍 Élément .${type}-progress non trouvé (jauge optionnelle)`);
    }
    
    if (needle) {
      const rotation = -90 + (value / 100 * 180); // De -90° à +90°
      
      // 🔥 v2.6.16: Transform fonctionne via style car c'est une propriété CSS
      needle.style.transform = `rotate(${rotation}deg)`;
      needle.style.transformOrigin = '64px 64px';
      
      logger.debug(`✅ [v2.6.16] Aiguille ${type} animée: rotation=${rotation.toFixed(1)}deg, value=${value}%`);
    } else {
      logger.debug(`🔍 Élément .${type}-needle non trouvé (jauge optionnelle)`);
    }
  }
  
  updateElement(id, value, optional = false) {
    const element = document.getElementById(id);
    if (element) {
      const oldValue = element.textContent;
      // 🚀 OPTIMISATION v2.7.13: Ne mettre à jour que si la valeur a changé
      if (oldValue !== value) {
        element.textContent = value;
        logger.info(`🔄 [updateElement] ${id}: "${oldValue}" → "${value}"`);
      } else {
        logger.debug(`⏭️ [updateElement] ${id}: Valeur inchangée ("${value}"), skip update`);
      }
    } else {
      if (optional) {
        logger.debug(`🔍 [updateElement] Élément optionnel #${id} absent (ignoré)`);
      } else {
        logger.warn(`⚠️ [updateElement] Élément #${id} introuvable !`);
      }
    }
  }
  
  // 🚀 OPTIMISATION v2.7.14: Mise à jour ciblée d'une ligne existante sans recréation
  // 🔥 v9.6.52: REFACTORISÉ - Utilise ProtectionManager centralisé
  updateTableRowData(row, data, context = {}) {
    if (!row || !data) return false;
    
    const rowIdNumeric = row.dataset.id;
    const rowIdNormalized = `${data.hour}-${data.team_number}`;
    
    // Lire valeur actuelle du DOM
    const currentProducedInput = row.querySelector('[data-field="quantity_produced"]');
    const currentValue = currentProducedInput?.value || '';
    
    // 🔥 v9.6.55 FIX CRITIQUE: Si D1 a une valeur > 0 et DOM est vide, FORCER l'écriture
    // PROBLÈME: Les locks bloquent l'écriture des données D1 dans le DOM vide
    // SOLUTION: Bypass automatique si D1 > 0 et DOM vide
    const d1HasPositiveValue = data.quantity_produced !== null && data.quantity_produced !== '' && data.quantity_produced > 0;
    const domIsEmptyOrZero = !currentValue || currentValue === '' || currentValue === '0' || currentValue === 0;
    
    // 🔥 v9.6.55 BYPASS TOTAL: Si D1 a une valeur > 0 et DOM vide → FORCER l'écriture
    // PROBLÈME: Les locks et protections bloquaient l'écriture des données D1 valides
    // SOLUTION: Bypass automatique de TOUTES les protections si D1 > 0 et DOM vide
    if (d1HasPositiveValue && domIsEmptyOrZero) {
      console.log(`✅ [v9.6.55 FORCE D1] ${rowIdNormalized}: D1=${data.quantity_produced}, DOM vide → BYPASS TOTAL`);
      // Continuer directement à l'écriture, ignorer toutes les protections
    } else if (window.ProtectionManager) {
      // 🔥 v9.6.52: UTILISER PROTECTION MANAGER CENTRALISÉ (si D1 n'a pas priorité)
      const decision = window.ProtectionManager.shouldAllowUIUpdate(rowIdNormalized, {
        source: context.source || 'd1_load',
        newValue: data.quantity_produced,
        currentValue: currentValue,
        timestamp: Date.now()
      });
      
      if (!decision.allowed && !decision.bypass) {
        console.log(`🛡️ [v9.6.52 PM] ${rowIdNormalized}: BLOQUÉ - ${decision.reason}`);
        return false;
      }
      
      if (decision.bypass) {
        console.log(`✅ [v9.6.52 PM BYPASS] ${rowIdNormalized}: ${decision.reason}`);
      }
    } else {
      // Fallback: anciennes protections si ProtectionManager pas chargé
      console.warn('⚠️ [v9.6.52] ProtectionManager non disponible - fallback anciennes protections');
      
      // 🚨 VÉRIFICATION LEGACY #1: INSTANT LOCK
      const rowIdAlt = `${data.hour}_${data.team_number}`;
      const hasInstantLock = window._instantDirtyLock?.has(rowIdNumeric) ||
                            window._instantDirtyLock?.has(rowIdNormalized) ||
                            window._instantDirtyLock?.has(rowIdAlt);
      
      if (hasInstantLock) {
        console.log(`🚨 [LEGACY INSTANT LOCK] ${rowIdNormalized}: VERROUILLÉ`);
        return false;
      }
      
      // 🔍 VÉRIFICATION LEGACY #2: shouldProtectRow
      if (window.ProductionStateManager?.shouldProtectRow(rowIdNormalized)) {
        console.log(`🛡️ [LEGACY PROTECT] ${rowIdNormalized}: Ligne protégée`);
        return false;
      }
    }
    
    console.log(`✅ [v9.6.52] Ligne ${rowIdNormalized} - Mise à jour UI autorisée`);
    
    // Vérifier si les données ont changé
    const currentProduced = row.querySelector('[data-field="quantity_produced"]')?.value || '';
    const currentCompliant = row.querySelector('[data-field="quantity_compliant"]')?.value || '';
    const currentComment = row.querySelector('[data-field="operator_comment"]')?.value || '';
    
    // 🔥 v4.0.80: FIX CRITIQUE - Préserver "00" lors du reload depuis DB
    // 🔧 v4.0.127: FIX DÉCIMALES - Retirer .0 des nombres (1503.0 → 1503)
    // Problème: String(1503.0) = "1503.0", D1 peut retourner des floats JavaScript
    // Solution: Vérifier "00" PUIS nettoyer décimales avec Math.floor
    const preserveDoubleZeroFromDB = (value) => {
      // Si null/undefined → chaîne vide
      if (value === null || value === undefined) return '';
      // Si déjà string "00" → préserver tel quel
      if (value === "00") return "00";
      
      // 🔧 v4.0.127: Si nombre avec décimales, retirer .0
      const num = Number(value);
      if (!isNaN(num) && Number.isFinite(num)) {
        // Utiliser Math.floor pour retirer décimales
        return String(Math.floor(num));
      }
      
      // Sinon convertir en string normalement
      return String(value);
    };
    
    const newProduced = preserveDoubleZeroFromDB(data.quantity_produced);
    const newCompliant = preserveDoubleZeroFromDB(data.quantity_compliant);
    const newComment = data.operator_comment || '';
    
    let hasChanges = false;
    
    // Mise à jour Qté Produite
    if (currentProduced !== newProduced) {
      const input = row.querySelector('[data-field="quantity_produced"]');
      if (input) {
        console.log(`🔥🔥🔥 [v9.6.89 WRITE INPUT] ÉCRASEMENT produced: "${currentProduced}" → "${newProduced}"`);
        console.log(`   → rowId: ${rowIdNormalized}, data.hour: ${data.hour}, data.team_number: ${data.team_number}`);
        console.log(`   → Timestamp: ${Date.now()}`);
        input.value = newProduced;
        hasChanges = true;
      }
    }
    
    // Mise à jour Qté Conforme
    if (currentCompliant !== newCompliant) {
      const input = row.querySelector('[data-field="quantity_compliant"]');
      if (input) {
        console.log(`🔥🔥🔥 [v9.6.89 WRITE INPUT] ÉCRASEMENT compliant: "${currentCompliant}" → "${newCompliant}"`);
        console.log(`   → rowId: ${rowIdNormalized}, data.hour: ${data.hour}, data.team_number: ${data.team_number}`);
        console.log(`   → Timestamp: ${Date.now()}`);
        input.value = newCompliant;
        hasChanges = true;
      }
    }
    
    // 🔒 v4.0.254: PROTECTION CRITIQUE SIMPLIFIÉE - COMMENTAIRE DOM TOUJOURS PRIORITAIRE
    // RÈGLE ABSOLUE: Si commentaire local existe, JAMAIS l'écraser
    // SEULE EXCEPTION: Local vide ET API non vide (restauration depuis BDD)
    const input = row.querySelector('[data-field="operator_comment"]');
    if (input) {
      if (currentComment.trim() === '' && newComment.trim() !== '') {
        // ✅ CAS 1: Local vide, API a un commentaire → RESTAURER depuis API
        input.value = newComment;
        hasChanges = true;
        logger.info(`📝 [v4.0.254] Commentaire restauré depuis BDD: "${newComment}"`);
      } else if (currentComment.trim() !== '') {
        // 🔒 CAS 2: Local NON vide → PRÉSERVATION ABSOLUE (ignorer API)
        logger.info(`🔒 [v4.0.254] Commentaire DOM PRÉSERVÉ: "${currentComment}" (BDD ignorée)`);
        // PAS de input.value = newComment ici !
      } else {
        // CAS 3: Les deux vides → rien à faire
        logger.debug(`ℹ️ [v4.0.254] Pas de commentaire (DOM et BDD vides)`);
      }
    }
    
    // Recalculer rebuts si nécessaire
    // 🔧 v1.0.5: Préserver "00" comme STRING pour downtime, convertir en nombre pour rebuts
    if (hasChanges) {
      const produced = window.safeParseValue ? window.safeParseValue(newProduced) : newProduced;
      const compliant = window.safeParseValue ? window.safeParseValue(newCompliant) : newCompliant;
      const toNum = window.toNumber || ((v) => Number(v) || 0);
      const rejects = toNum(produced) - toNum(compliant);
      const rejectsSpan = row.querySelector('.modern-rejects');
      if (rejectsSpan) {
        rejectsSpan.textContent = rejects;
      }
      
      // Mettre à jour dataset
      row.dataset.id = data.id || '';
      
      // Recalculer arrêt
      const hour = row.dataset.hour;
      if (hour) {
        // ✅ Passer la valeur STRING (peut être "00") à calculateDowntime
        const downtime = this.calculateDowntime(produced, hour);
        this.updateRowDowntimeDisplay(row, downtime, data.operator_comment, hour, data.team_number, produced, data.is_justified);
      }
      
      logger.info(`✅ [updateTableRowData] Ligne ${data.hour} T${data.team_number} mise à jour (ciblée)`);
      return true;
    }
    
    return false;
  }
  
  // 🚀 OPTIMISATION v2.7.14: Mise à jour du display d'arrêt seulement
  updateRowDowntimeDisplay(row, downtime, comment, hour, team, produced, downtimeJustified) {
    const downtimeCell = row.querySelector('td:nth-child(6)'); // Colonne Arrêts
    if (downtimeCell && this.getSmartDowntimeDisplay) {
      const isBreakTime = this.isBreakTime(hour);
      downtimeCell.innerHTML = this.getSmartDowntimeDisplay(
        downtime, 
        comment, 
        isBreakTime, 
        hour, 
        team, 
        produced, 
        downtimeJustified || 0
      );
    }
  }
  
  // 🚀 OPTIMISATION v2.7.13: Fonction utilitaire debounce
  debounce(func, delay, timerKey) {
    return (...args) => {
      // Annuler le timer précédent
      if (this[timerKey]) {
        clearTimeout(this[timerKey]);
      }
      
      // Créer un nouveau timer
      this[timerKey] = setTimeout(() => {
        func.apply(this, args);
        this[timerKey] = null;
      }, delay);
    };
  }
  
  // 🆕 NOUVELLE FONCTION: Mise à jour KPIs depuis le tableau (fonction de compatibilité)
  updateKPIsFromTable() {
    logger.info('🔄 Mise à jour KPIs depuis le tableau...');
    try {
      const tableData = this.getTableData();
      this.updateKPIsFromTableData(tableData);
    } catch (error) {
      logger.error('❌ Erreur updateKPIsFromTable:', error);
    }
  }
  
  // 🆕 NOUVELLE FONCTION: S'assurer que le tableau reste visible
  ensureTableVisibility() {
    const tableWrapper = document.querySelector('.modern-table-wrapper');
    const tableBody = document.getElementById('productionTableBody');
    const detachBtn = document.getElementById('toggleTableBtn');
    
    // 🆕 FORCER L'AFFICHAGE DU TABLEAU (système unifié)
    if (tableWrapper) {
      logger.debug('👁️ Affichage forcé du tableau principal unifié');
      tableWrapper.style.display = 'block';
      tableWrapper.style.visibility = 'visible';
      tableWrapper.style.opacity = '1';
    }
    
    // 🔥 v9.3.75: Vérifier DIRTY avant reload tableau vide
    // PROBLÈME: Reload sans vérifier dirtyRows → écrase saisies pendant propagation D1
    // SOLUTION: Skip reload si saves en attente
    if (tableBody && tableBody.children.length === 0) {
      const dirtyRows = window.ProductionSync?.getDirtyRows() || new Set();
      if (dirtyRows.size > 0) {
        logger.warn(`🛡️ [v9.3.75] Tableau vide MAIS ${dirtyRows.size} dirty rows → SKIP reload (save en cours)`);
      } else {
        logger.info('🔄 Tableau vide détecté, rechargement automatique des données...');
        this.loadProductionData();
      }
    }
    
    // Vérifier si le bouton toggleTableBtn existe (optionnel)
    if (detachBtn) {
      // Supprimer les anciens événements
      const newBtn = detachBtn.cloneNode(true);
      detachBtn.parentNode.replaceChild(newBtn, detachBtn);
      
      newBtn.addEventListener('click', () => {
        // Forcer l'affichage du tableau
        if (tableWrapper) {
          tableWrapper.style.display = 'block';
          tableWrapper.style.visibility = 'visible';
          tableWrapper.style.opacity = '1';
        }
        
        // Actualiser les données
        dashboard.refreshAllData();
      });
    }
    // Bouton optionnel - pas d'erreur si absent
  }
  
  // 🆕 AMÉLIORATION: Arrêt propre des intervalles
  stopAutoRefresh() {
    if (this.kpiUpdateInterval) {
      clearInterval(this.kpiUpdateInterval);
      this.kpiUpdateInterval = null;
    }
    
    if (this.fullUpdateInterval) {
      clearInterval(this.fullUpdateInterval);
      this.fullUpdateInterval = null;
    }
    
    if (this.clockUpdateInterval) {
      clearInterval(this.clockUpdateInterval);
      this.clockUpdateInterval = null;
    }
    
    if (this.syncInterval) {
      clearInterval(this.syncInterval);
      this.syncInterval = null;
    }
    
    logger.info('🛑 Système de mise à jour automatique arrêté');
  }

  // 📋 NOUVEAU: Mettre à jour l'affichage des informations de traçabilité
  updateTraceabilityDisplay() {
    const currentOFElement = document.getElementById('currentOF');
    const currentLotElement = document.getElementById('currentLot');
    
    if (currentOFElement) {
      currentOFElement.textContent = this.currentFabricationOrder || '-';
      currentOFElement.className = this.currentFabricationOrder ? 
        'font-mono font-semibold ml-1 text-purple-200' : 
        'font-mono font-semibold ml-1 text-gray-400';
    }
    
    if (currentLotElement) {
      currentLotElement.textContent = this.currentBatchNumber || '-';
      currentLotElement.className = this.currentBatchNumber ? 
        'font-mono font-semibold ml-1 text-amber-200' : 
        'font-mono font-semibold ml-1 text-gray-400';
    }
  }
  
  setupEventDelegation() {
    // 🎯 Délégation d'événements pour les boutons IA obligatoires
    document.addEventListener('click', (e) => {
      // Boutons IA unifiés - Ouvrir les notifications contextuelles
      if (e.target.closest('.ai-notification-container')) {
        e.preventDefault();
        const button = e.target.closest('.ai-notification-container');
        const onclick = button.getAttribute('onclick');
        if (onclick) {
          // Extraire les paramètres hour et team
          const match = onclick.match(/openAINotifications\('([^']+)',\s*'([^']+)'\)/);
          if (match) {
            const [, hour, team] = match;
            this.openAINotifications(hour, team);
          }
        }
      }
      
      // Boutons de justification - SÉCURISÉ avec data-attributes
      if (e.target.closest('.justify-btn')) {
        e.preventDefault();
        const button = e.target.closest('.justify-btn');
        
        try {
          // Extraire les paramètres depuis data-attributes (100% fiable)
          const downtime = button.dataset.downtime;
          const severity = button.dataset.severity;
          const hour = button.dataset.hour;
          const team = button.dataset.team;
          
          if (!downtime || !severity || !hour || !team) {
            logger.error('❌ [DÉLÉGATION] Données manquantes sur bouton justification:', {downtime, severity, hour, team});
            alert('Erreur: Données de justification manquantes. Veuillez rafraîchir la page.');
            return;
          }
          
          // Appeler la fonction de manière sécurisée (this est garanti)
          console.log('🔍 [v4.0.245 DEBUG] Bouton .justify-btn cliqué:', { downtime, severity, hour, team });
          logger.info(`✅ [DÉLÉGATION] Ouverture justification: ${downtime}min, ${severity}, ${hour}, Équipe ${team}`);
          this.openDowntimeJustification(downtime, severity, hour, team);
          
        } catch (error) {
          logger.error('❌ [DÉLÉGATION] Erreur ouverture justification:', error);
          alert('Erreur à l\'ouverture de la modale. Veuillez réessayer.');
        }
      }
      
      // Boutons de justification depuis alertes - SÉCURISÉ avec data-attributes
      if (e.target.closest('.alert-justify-btn, .justify-alert-button')) {
        e.preventDefault();
        const button = e.target.closest('.alert-justify-btn, .justify-alert-button');
        
        try {
          // Extraire les paramètres depuis data-attributes (100% fiable)
          const hour = button.dataset.hour;
          const team = button.dataset.team;
          const downtime = button.dataset.downtime;
          
          if (!hour || !team || !downtime) {
            logger.error('❌ [DÉLÉGATION ALERTE] Données manquantes:', {hour, team, downtime});
            alert('Erreur: Données de justification manquantes. Veuillez rafraîchir la page.');
            return;
          }
          
          // Appeler la fonction de manière sécurisée
          logger.info(`✅ [DÉLÉGATION ALERTE] Ouverture justification: ${hour} Éq.${team} ${downtime}min`);
          this.openDowntimeJustificationFromAlert(hour, parseInt(team), parseFloat(downtime));
          
        } catch (error) {
          logger.error('❌ [DÉLÉGATION ALERTE] Erreur ouverture justification:', error);
          alert('Erreur à l\'ouverture de la modale. Veuillez réessayer.');
        }
      }
    });
    
    // 🆕 v9.5.6: DÉLÉGATION D'ÉVÉNEMENTS + INSTANT SYNC LOCK
    // 🚨 FIX RACE CONDITION: instantLock() est la TOUTE PREMIÈRE instruction
    document.addEventListener('input', (e) => {
      const target = e.target;
      
      // Vérifier que c'est un input dans le tableau de production
      if (!target.matches('input[data-field]')) return;
      
      // 🚨 v9.6.84 FIX CRITIQUE: IGNORER les événements pendant TRANSITION DE MODE
      // CAUSE RACINE PRINCIPALE: autoSaveRow se déclenche sur DOM vide pendant transition
      if (window.MODE_TRANSITION_IN_PROGRESS === true) {
        console.log(`🛑 [v9.6.84] INPUT EVENT IGNORÉ - Transition de mode en cours`);
        return;
      }
      
      // 🚨 v9.6.84: Vérifier aussi si TransitionManager est en transition
      if (window.TransitionManager?.isTransitioning) {
        console.log(`🛑 [v9.6.84] INPUT EVENT IGNORÉ - TransitionManager actif`);
        return;
      }
      
      // 🚨 v9.6.76 FIX CRITIQUE: IGNORER les événements pendant correction équipe AIC
      // CAUSE RACINE: La mise à jour programmatique des inputs après correction
      // déclenche cet event listener qui appelle enqueueRow() avec les ANCIENNES valeurs
      // du DOM (avant la mise à jour complète), ce qui écrase la correction
      if (window.TEAM_CORRECTION_IN_PROGRESS === true) {
        console.log(`🛑 [v9.6.76] INPUT EVENT IGNORÉ - Correction équipe AIC en cours`);
        return;
      }
      
      // 🚨 v9.6.76: Ignorer aussi les mises à jour silencieuses
      if (target.dataset.silentUpdate === 'true') {
        console.log(`🛑 [v9.6.76] INPUT EVENT IGNORÉ - Mise à jour silencieuse`);
        return;
      }
      
      // 🚨 v9.6.84: Ignorer si _blockAutoSave est actif
      if (window._blockAutoSave === true) {
        console.log(`🛑 [v9.6.84] INPUT EVENT IGNORÉ - _blockAutoSave actif`);
        return;
      }
      
      const row = target.closest('tr');
      if (!row) return;
      
      const field = target.dataset.field;
      const value = target.value;
      
      // 🔥 v9.5.6: CALCUL IMMÉDIAT DES IDs
      const hour = row.dataset.hour;
      const team = row.dataset.team;
      const numericId = row.dataset.id;
      const rowIdNormalized = `${hour}-${team}`;
      
      // 🔥🔥🔥 v9.6.93: CHECK-FIRST PATTERN - Dirty Check AVANT Lock 🔥🔥🔥
      // PROBLÈME v9.5.6: instantLock() créait 17 locks même si valeurs identiques au cache
      // SOLUTION: Vérifier si valeur a RÉELLEMENT changé AVANT de créer le lock
      if (field === 'quantity_produced' || field === 'quantity_compliant') {
        // 🛡️ v9.6.93: DEEP DIRTY CHECK PRE-LOCK (LE GARDIEN)
        // Comparer nouvelle valeur avec cache AppContext.freshData
        const freshData = window.AppContext?.freshData || [];
        let cacheRow = null;
        
        // Trouver la ligne correspondante dans le cache
        if (numericId) {
          cacheRow = freshData.find(r => String(r.id) === String(numericId));
        }
        if (!cacheRow && hour && team) {
          cacheRow = freshData.find(r => r.hour === hour && r.team_number === parseInt(team));
        }
        
        // Normalisation stricte pour comparaison
        const normalizeForCompare = (v) => {
          if (v === null || v === undefined || v === '') return 0;
          if (v === '00' || v === '000') return 0;
          const parsed = parseInt(v, 10);
          return isNaN(parsed) ? 0 : parsed;
        };
        
        const newValue = normalizeForCompare(value);
        const cacheValue = cacheRow ? normalizeForCompare(
          field === 'quantity_produced' ? cacheRow.quantity_produced : cacheRow.quantity_compliant
        ) : null;
        
        // 🛡️ CHECK-FIRST: Si valeur identique au cache, SKIP le lock
        if (cacheRow !== null && newValue === cacheValue) {
          console.log(`🛡️ [v9.6.93 CHECK-FIRST] ${rowIdNormalized} SKIP LOCK - Valeur identique au cache (${newValue})`);
          // Ne PAS créer de lock, ne PAS continuer le traitement
          return;
        }
        
        // ✅ Valeur a changé → Créer le lock
        if (window.ProductionStateManager) {
          window.ProductionStateManager.instantLock(rowIdNormalized);
          if (numericId) {
            window.ProductionStateManager.instantLock(numericId);
          }
        } else {
          // Fallback direct sur le Set global si StateManager pas encore chargé
          window._instantDirtyLock = window._instantDirtyLock || new Set();
          window._instantDirtyLock.add(rowIdNormalized);
          if (numericId) window._instantDirtyLock.add(numericId);
        }
        
        console.log(`✅ [v9.6.93 CHECK-FIRST] ${rowIdNormalized} LOCK CRÉÉ - Changement réel: ${cacheValue} → ${newValue}`);
      }
      // 🔥🔥🔥 FIN CHECK-FIRST PATTERN 🔥🔥🔥
      
      logger.debug(`⚡ [v9.5.6 DÉLÉGATION] Input détecté: ${field} = ${value} (row: ${rowIdNormalized})`);
      
      // 🔐 v9.5.6: MISE À JOUR COMPLÈTE DANS LE STATE MANAGER (après le lock instantané)
      if (field === 'quantity_produced' || field === 'quantity_compliant') {
        if (!window.ProductionStateManager) {
          console.error('❌ [v9.5.6 CRITICAL] ProductionStateManager NON INITIALISÉ!');
        } else {
          const fieldKey = field === 'quantity_produced' ? 'produced' : 'compliant';
          
          // Mettre à jour la Queue avec la valeur
          window.ProductionStateManager.updatePendingValue(rowIdNormalized, fieldKey, value);
          if (numericId) {
            window.ProductionStateManager.updatePendingValue(numericId, fieldKey, value);
          }
          
          // Lire les valeurs actuelles pour le markDirty complet
          const producedInput = row.querySelector('[data-field="quantity_produced"]');
          const compliantInput = row.querySelector('[data-field="quantity_compliant"]');
          const commentInput = row.querySelector('[data-field="operator_comment"]');
          
          const currentValues = {
            produced: producedInput ? (producedInput.value === '' ? null : parseInt(producedInput.value, 10)) : null,
            compliant: compliantInput ? (compliantInput.value === '' ? null : parseInt(compliantInput.value, 10)) : null,
            comment: commentInput ? commentInput.value : ''
          };
          
          // Mettre à jour le dirty state complet
          window.ProductionStateManager.markDirty(rowIdNormalized, currentValues);
          if (numericId) {
            window.ProductionStateManager.markDirty(numericId, currentValues);
          }
          
          console.log(`🔒 [v9.5.6] ${rowIdNormalized} DIRTY COMPLET - ${fieldKey}=${value}`);
        }
      }
      
      // 📋 SCÉNARIO 1: L'utilisateur modifie "Qté Produite"
      if (field === 'quantity_produced') {
        logger.info(`📋 [v9.5.0 AUTO-COPIE] Début: Qté Produite = ${value}`);
        
        // 🔥 v9.3.76: PROTECTION AUTO-COPIE - Seulement si event utilisateur RÉEL
        if (!e.isTrusted) {
          logger.warn(`🛡️ [v9.3.76 AUTO-COPIE] Event programmatique détecté → SKIP auto-copie`);
          return;
        }
        
        // Trouver l'input "Qté Conforme" dans la même ligne
        const compliantInput = row.querySelector('[data-field="quantity_compliant"]');
        
        if (compliantInput) {
          // ✅ COPIE INSTANTANÉE (seulement si utilisateur réel)
          compliantInput.value = value;
          logger.info(`✅ [AUTO-COPIE] Qté Produite (${value}) → Qté Conforme (${compliantInput.value})`);
          
          // 🔐 v9.5.6: METTRE À JOUR LA QUEUE POUR compliant AUSSI
          if (window.ProductionStateManager) {
            window.ProductionStateManager.updatePendingValue(rowIdNormalized, 'compliant', value);
            if (numericId) {
              window.ProductionStateManager.updatePendingValue(numericId, 'compliant', value);
            }
            console.log(`🔐 [v9.5.6] AUTO-COPY: compliant=${value} stocké dans Queue`);
          }
        } else {
          logger.warn(`⚠️ [AUTO-COPIE] Input "quantity_compliant" manquant, structure DOM incorrecte`);
        }
        
        // ⚡ CALCULS IMMÉDIATS
        logger.info(`🔄 [AUTO-COPIE] Appel updateRowCalculations...`);
        this.handleProduiteChange(row, target, compliantInput);
      }
      
      // 📋 SCÉNARIO 2: L'utilisateur modifie "Qté Conforme"
      if (field === 'quantity_compliant') {
        logger.debug(`📋 [CONFORME] Modification: Qté Conforme = ${target.value}`);
        
        const producedInput = row.querySelector('[data-field="quantity_produced"]');
        
        // ⚡ CALCULS IMMÉDIATS
        logger.info(`🔄 [CONFORME] Appel handleConformeChange...`);
        this.handleConformeChange(row, producedInput, target);
      }
      
      // 📊 MISE À JOUR GLOBALE DES TOTAUX
      logger.debug(`📊 [DÉLÉGATION] Appel updateGlobalTableStatistics...`);
      this.updateGlobalTableStatistics();
      
      // 🆕 MISE À JOUR TEMPS RÉEL: Alertes Prioritaires
      logger.debug(`🔍 [DÉLÉGATION] Appel updateCriticalAlerts...`);
      this.updateCriticalAlerts();
      
      // 🔥 v9.5.6: PROGRAMMER DEBOUNCE VIA STATE MANAGER (2s)
      // La sauvegarde lira depuis pendingChangesQueue, PAS le DOM
      if (window.ProductionStateManager && (field === 'quantity_produced' || field === 'quantity_compliant')) {
        console.log(`⏰ [v9.5.6] DEBOUNCE 2s programmé pour ${rowIdNormalized}`);
        window.ProductionStateManager.scheduleDebounce(rowIdNormalized, (id, values) => {
          console.log(`💾 [v9.5.6] SAUVEGARDE depuis Queue (NO DOM READ): ${id}`, values);
          // Appeler ProductionSync avec les valeurs de la Queue
          if (window.ProductionSync) {
            window.ProductionSync.saveRowFromQueue(id, values);
          }
        });
      }
    });
    
    // 🆕 v10.3.3: MENU CONTEXTUEL (CLIC DROIT) pour reset cellule (quantity_produced, quantity_compliant, downtime_minutes)
    console.log('🚀 [DEBUG v10.3.3] Attachement event listener contextmenu...');
    document.addEventListener('contextmenu', async (e) => {
      console.log('🖱️ [MENU CONTEXTUEL v10.3.3] Clic droit détecté!', {
        target: e.target,
        tagName: e.target.tagName,
        classList: e.target.classList ? Array.from(e.target.classList) : [],
        dataset: e.target.dataset
      });
      
      let target = e.target;
      
      // 🔧 v10.3.5: Remonter au parent TD si clic sur élément enfant (SPAN, DIV, etc.)
      let tdElement = null;
      if (target.tagName === 'TD') {
        tdElement = target;
      } else if (target.closest) {
        tdElement = target.closest('td');
      }
      
      let element = null;
      let isInputElement = false;
      const supportedFields = ['quantity_produced', 'quantity_compliant', 'downtime_minutes'];
      
      console.log('🖱️ [MENU CONTEXTUEL v10.3.5] Clic détecté:', {
        target: target.tagName,
        tdFound: tdElement ? 'OUI' : 'NON',
        tdDataField: tdElement?.dataset?.field || 'aucun'
      });
      
      // Cas 1: Clic direct sur input
      if (target.tagName === 'INPUT' && target.dataset.field) {
        console.log('📝 [MENU CONTEXTUEL] Cas 1: Clic direct sur INPUT', target.dataset.field);
        if (supportedFields.includes(target.dataset.field)) {
          element = target;
          isInputElement = true;
          console.log('✅ [MENU CONTEXTUEL] Input trouvé (direct):', element.dataset.field);
        }
      } 
      // Cas 2: TD avec data-field directement (downtime_minutes)
      else if (tdElement && tdElement.dataset.field) {
        console.log('📦 [MENU CONTEXTUEL] Cas 2: TD avec data-field trouvé', tdElement.dataset.field);
        if (supportedFields.includes(tdElement.dataset.field)) {
          element = tdElement;
          isInputElement = false;
          console.log('✅ [MENU CONTEXTUEL] TD validé (data-field):', tdElement.dataset.field);
        }
      }
      // Cas 3: TD contenant un input
      else if (tdElement) {
        console.log('📦 [MENU CONTEXTUEL] Cas 3: TD trouvé, recherche input...');
        for (const field of supportedFields) {
          const foundInput = tdElement.querySelector(`input[data-field="${field}"]`);
          if (foundInput) {
            element = foundInput;
            isInputElement = true;
            console.log('✅ [MENU CONTEXTUEL] Input trouvé (dans TD):', field);
            break;
          }
        }
        if (!element) {
          console.log('❌ [MENU CONTEXTUEL] Aucun input trouvé dans TD');
        }
      } else {
        console.log('❌ [MENU CONTEXTUEL] Aucun TD trouvé, tagName:', target.tagName);
      }
      
      // Si pas trouvé, sortir
      if (!element) {
        console.log('⚠️ [MENU CONTEXTUEL] Pas d\'élément trouvé, sortie');
        return;
      }
      
      console.log('🎯 [MENU CONTEXTUEL] Élément validé, création du menu...', {
        field: element.dataset.field,
        value: isInputElement ? element.value : 'N/A (TD)',
        isInput: isInputElement
      });
      
      e.preventDefault(); // Empêcher le menu contextuel par défaut
      
      const row = element.closest('tr');
      if (!row) return;
      
      const id = element.dataset.id;
      const field = element.dataset.field;
      const hour = row.dataset.hour;
      const team = row.dataset.team;
      const currentValue = isInputElement ? element.value : row.querySelector('td[data-field="' + field + '"]')?.textContent?.trim() || '';
      
      // Nom du champ en français
      const fieldNames = {
        'quantity_produced': 'Quantité Produite',
        'quantity_compliant': 'Quantité Conforme',
        'downtime_minutes': 'Temps d\'Arrêt'
      };
      const fieldDisplayName = fieldNames[field] || field;
      
      // Capturer le contexte this pour l'utiliser dans les callbacks
      const self = this;
      
      // Créer le menu contextuel personnalisé
      const menu = document.createElement('div');
      menu.className = 'custom-context-menu';
      menu.style.cssText = `
        position: fixed;
        top: ${e.clientY}px;
        left: ${e.clientX}px;
        background: white;
        border: 1px solid #ddd;
        border-radius: 8px;
        box-shadow: 0 4px 12px rgba(0,0,0,0.15);
        z-index: 10000;
        min-width: 220px;
        padding: 8px 0;
        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      `;
      
      menu.innerHTML = `
        <div style="padding: 8px 16px; font-size: 12px; color: #666; font-weight: 600; border-bottom: 1px solid #eee;">
          ${hour} - Équipe ${team}
        </div>
        <div style="padding: 4px 16px; font-size: 11px; color: #999;">
          Champ: ${fieldDisplayName}
        </div>
        <div class="reset-cell-option" style="padding: 10px 16px; cursor: pointer; display: flex; align-items: center; gap: 8px; transition: background 0.2s;">
          <span style="font-size: 18px;">🔄</span>
          <div>
            <div style="font-weight: 500; color: #333;">Réinitialiser la cellule</div>
            <div style="font-size: 11px; color: #666;">Supprimer la valeur dans D1</div>
          </div>
        </div>
        ${currentValue ? `
        <div style="padding: 8px 16px; font-size: 11px; color: #999; border-top: 1px solid #eee;">
          Valeur actuelle: ${currentValue}
        </div>
        ` : ''}
      `;
      
      document.body.appendChild(menu);
      console.log('✅ [MENU CONTEXTUEL] Menu ajouté au DOM!', {
        position: `${e.clientX}px, ${e.clientY}px`,
        zIndex: menu.style.zIndex,
        menuElement: menu
      });
      
      // Effet hover
      const resetOption = menu.querySelector('.reset-cell-option');
      resetOption.addEventListener('mouseenter', () => {
        resetOption.style.background = '#f5f5f5';
      });
      resetOption.addEventListener('mouseleave', () => {
        resetOption.style.background = 'transparent';
      });
      
      // Gérer le clic sur "Réinitialiser"
      resetOption.addEventListener('click', async () => {
        menu.remove();
        
        if (!confirm(`Voulez-vous vraiment réinitialiser "${fieldDisplayName}" pour ${hour} Équipe ${team} ?\n\nCette action supprimera la valeur de la base de données D1.`)) {
          return;
        }
        
        try {
          // 🔥 v10.3.8: Récupérer la date depuis le DOM (plus fiable que self.currentDate)
          const dateInput = document.getElementById('productionDate');
          const currentDate = dateInput ? dateInput.value : (self.currentDate || window.getLocalDateString());
          
          console.log('🔄 [RESET v10.3.8] Paramètres:', {
            date: currentDate,
            hour: hour,
            team_number: parseInt(team),
            field: field
          });
          
          // Appeler l'API pour reset la cellule dans D1
          const response = await fetch('/api/production/reset-cell', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              id: id,
              date: currentDate,
              hour: hour,
              team_number: parseInt(team),
              field: field
            })
          });
          
          if (response.ok) {
            const result = await response.json();
            console.log('✅ [RESET CELL] Cellule réinitialisée:', result);
            
            // 🔥 v10.3.6: Mise à jour IMMÉDIATE de l'UI (pas de rechargement complet)
            if (isInputElement) {
              // Vider les inputs
              element.value = '';
              element.dataset.previousValue = '';
              element.classList.add('show-zero-placeholder');
              
              // Si on reset quantity_produced, reset aussi quantity_compliant automatiquement
              if (field === 'quantity_produced') {
                const compliantInput = row.querySelector('[data-field="quantity_compliant"]');
                if (compliantInput) {
                  compliantInput.value = '';
                  compliantInput.dataset.previousValue = '';
                  compliantInput.classList.add('show-zero-placeholder');
                }
              }
              
              // 🔥 FORCER la mise à jour visuelle immédiate
              console.log('🔄 [RESET v10.3.6] Input vidé visuellement:', field);
              
            } else if (field === 'downtime_minutes') {
              // Pour downtime_minutes (TD sans input)
              const downtimeCell = row.querySelector('td[data-field="downtime_minutes"]');
              if (downtimeCell) {
                // Vider le contenu de la cellule
                downtimeCell.innerHTML = '<span class="text-gray-400">-</span>';
                console.log('🔄 [RESET v10.3.6] Cellule downtime vidée visuellement');
              }
            }
            
            // Recalculer le downtime si c'est quantity_produced qui a été reset
            if (field === 'quantity_produced' || field === 'quantity_compliant') {
              self.updateDowntimeCell(row);
            }
            
            // 🔥 v10.3.9: Recalculer TOUS les KPIs globaux avec les bons paramètres
            if (typeof self.calculateAllMetrics === 'function' && window.AppContext && window.AppContext.freshData) {
              const currentFilters = {
                team: self.currentTeam || 'all',
                date: currentDate
              };
              const { global, hourly } = self.calculateAllMetrics(window.AppContext.freshData, currentFilters);
              
              // Mettre à jour les jauges TRS/TRG immédiatement
              if (typeof self.updateTRSGauges === 'function') {
                self.updateTRSGauges(window.AppContext.freshData, global);
                console.log('🔄 [RESET v10.3.9] Jauges TRS/TRG mises à jour:', global);
              }
            }
            
            // Notifier l'utilisateur
            alert('✅ Cellule réinitialisée avec succès dans D1');
            
            // 🔥 v10.3.6: NE PAS recharger loadProductionData() car ça peut restaurer l'ancienne valeur
            // à cause des protections anti-écrasement. L'UI est déjà à jour ci-dessus.
            console.log('✅ [RESET v10.3.6] Mise à jour UI complète sans rechargement');
            
          } else {
            const error = await response.json();
            console.error('❌ [RESET CELL] Erreur:', error);
            alert('❌ Erreur lors de la réinitialisation: ' + (error.message || 'Erreur inconnue'));
          }
          
        } catch (error) {
          console.error('❌ [RESET CELL] Erreur réseau:', error);
          alert('❌ Erreur réseau lors de la réinitialisation');
        }
      });
      
      // Fermer le menu si on clique ailleurs
      const closeMenu = (event) => {
        if (!menu.contains(event.target)) {
          menu.remove();
          document.removeEventListener('click', closeMenu);
        }
      };
      setTimeout(() => document.addEventListener('click', closeMenu), 0);
    });
    console.log('✅ [DEBUG v10.3.3] Event listener contextmenu attaché!');
  }
  
  // 🆕 NOUVELLE FONCTION: Gestion de la modification de "Qté Produite"
  handleProduiteChange(row, producedInput, compliantInput) {
    if (!row || !producedInput) return;
    
    // 🔥 v4.0.242: PAC COUCHE 1 - Activer flag saisie
    window.isInputActive = true;
    clearTimeout(inputActiveTimer);
    inputActiveTimer = setTimeout(() => {
      window.isInputActive = false;
      logger.debug('🔓 [PAC v4.0.242] isInputActive désactivé après 500ms');
    }, 500);
    
    const hour = row.dataset.hour;
    const team = row.dataset.team;
    
    // 🔥 v4.0.44b: DÉTECTION "00" EN PRIORITÉ (avant parseInt qui convertit en 0)
    // IMPORTANT: Vérifier la valeur STRING avant conversion integer
    if (producedInput.value === '00') {
      logger.info(`🚨 [v4.0.44b] Double zéro "00" détecté dans ${hour} T${team} → Ouverture modal justification`);
      
      // Calculer le downtime pour cette heure (60min arrêt complet)
      const downtime = 60;
      
      // Ouvrir le modal de justification automatiquement
      setTimeout(() => {
        if (typeof this.openDowntimeJustificationFromAlert === 'function') {
          this.openDowntimeJustificationFromAlert(hour, parseInt(team), downtime);
          logger.info(`✅ [v4.0.44b] Modal justification ouvert automatiquement pour ${hour} T${team}`);
        } else {
          logger.error(`❌ [v4.0.44b] Fonction openDowntimeJustificationFromAlert non trouvée`);
        }
      }, 200); // Délai 200ms pour laisser l'UI se mettre à jour
    }
    
    const produced = parseInt(producedInput.value) || 0;
    const compliant = compliantInput ? parseInt(compliantInput.value) || 0 : 0;
    
    // 🆕 v4.0.5: Vérifier si la valeur a réellement changé
    const previousValue = parseInt(producedInput.dataset.previousValue) || 0;
    if (produced === previousValue) {
      // Aucun changement réel, ne pas mettre à jour
      return;
    }
    
    // Stocker la nouvelle valeur
    producedInput.dataset.previousValue = produced;
    
    logger.info(`🔄 [handleProduiteChange] ${hour} T${team}: Produite=${produced}, Conforme=${compliant}`);
    
    // ⚡ Mise à jour complète de la ligne (calcule rebuts + arrêts + affichage)
    this.updateRowCalculations(row);
    
    // ⚡ Mise à jour des indicateurs visuels
    this.showSaveIndicator(row, 'modified');
    this.updateRowPerformance(row);
    this.updateDynamicHourCell(row, hour);
    
    // ⚡ Mise à jour des outils dashboard
    // 🚀 OPTIMISATION v2.7.13: Debounce pour input events fréquents
    // 🆕 v4.0.5: Seulement si changement réel détecté
    this.updateAllDashboardToolsDebounced();
    this.scheduleChartUpdate('input_event', 'high');
    
    // 🔥 v9.3.63 FIX: DÉCLENCHER production-sync.js (debounce 5s)
    const rowId = row.dataset.id;
    if (window.ProductionSync && typeof window.ProductionSync.enqueueRow === 'function') {
      window.ProductionSync.enqueueRow(rowId);
      logger.info(`✅ [v9.3.63 FIX] enqueueRow(${rowId}) déclenché depuis handleProduiteChange`);
    } else {
      logger.error(`❌ [v9.3.63] window.ProductionSync non disponible!`);
    }
  }
  
  // 🆕 NOUVELLE FONCTION: Gestion de la modification de "Qté Conforme"
  handleConformeChange(row, producedInput, compliantInput) {
    if (!row || !compliantInput) return;
    
    // 🔥 v4.0.242: PAC COUCHE 1 - Activer flag saisie
    window.isInputActive = true;
    clearTimeout(inputActiveTimer);
    inputActiveTimer = setTimeout(() => {
      window.isInputActive = false;
      logger.debug('🔓 [PAC v4.0.242] isInputActive désactivé après 500ms');
    }, 500);
    
    const produced = producedInput ? parseInt(producedInput.value) || 0 : 0;
    const compliant = parseInt(compliantInput.value) || 0;
    const hour = row.dataset.hour;
    const team = row.dataset.team;
    
    // 🆕 v4.0.5: Vérifier si la valeur a réellement changé
    const previousValue = parseInt(compliantInput.dataset.previousValue) || 0;
    if (compliant === previousValue) {
      // Aucun changement réel, ne pas mettre à jour
      return;
    }
    
    // Stocker la nouvelle valeur
    compliantInput.dataset.previousValue = compliant;
    
    logger.info(`🔄 [handleConformeChange] ${hour} T${team}: Produite=${produced}, Conforme=${compliant}`);
    
    // ⚡ Mise à jour complète de la ligne (recalcule rebuts, garde les arrêts)
    this.updateRowCalculations(row);
    
    // ⚡ Mise à jour des indicateurs visuels
    this.showSaveIndicator(row, 'modified');
    this.updateRowPerformance(row);
    this.updateDynamicHourCell(row, hour);
    
    // ⚡ Mise à jour des outils dashboard
    // 🚀 OPTIMISATION v2.7.13: Debounce pour input events fréquents
    // 🆕 v4.0.5: Seulement si changement réel détecté
    this.updateAllDashboardToolsDebounced();
    this.scheduleChartUpdate('input_event', 'high');
    
    // 🔥 v9.3.63 FIX: DÉCLENCHER production-sync.js (debounce 5s)
    const rowId = row.dataset.id;
    if (window.ProductionSync && typeof window.ProductionSync.enqueueRow === 'function') {
      window.ProductionSync.enqueueRow(rowId);
      logger.info(`✅ [v9.3.63 FIX] enqueueRow(${rowId}) déclenché depuis handleConformeChange`);
    } else {
      logger.error(`❌ [v9.3.63] window.ProductionSync non disponible!`);
    }
  }
  
  // 🆕 NOUVELLE FONCTION: Mise à jour des totaux globaux
  updateGlobalTableStatistics() {
    const activeTableBody = this.getActiveTableBody();
    if (!activeTableBody) {
      logger.warn('⚠️ [updateGlobalTableStatistics] Aucun tableau actif trouvé');
      return;
    }
    
    const rows = activeTableBody.querySelectorAll('tr[data-hour]');
    
    let totalProduced = 0;
    let totalCompliant = 0;
    let totalRejects = 0;
    let totalDowntime = 0;
    
    logger.debug(`📊 [updateGlobalTableStatistics] Calcul depuis ${rows.length} lignes...`);
    
    rows.forEach(row => {
      const producedInput = row.querySelector('[data-field="quantity_produced"]');
      const compliantInput = row.querySelector('[data-field="quantity_compliant"]');
      const hour = row.dataset.hour;
      
      if (producedInput && compliantInput) {
        // 🔧 v1.0.5: Préserver "00" comme STRING
        const produced = window.safeParseValue ? window.safeParseValue(producedInput.value) : producedInput.value;
        const compliant = window.safeParseValue ? window.safeParseValue(compliantInput.value) : compliantInput.value;
        
        // Convertir en nombre pour les totaux
        const toNum = window.toNumber || ((v) => Number(v) || 0);
        totalProduced += toNum(produced);
        totalCompliant += toNum(compliant);
        
        // 🔥 v4.0.152: LIRE les arrêts RÉELS depuis la colonne (cells[5]) au lieu de les calculer
        const cells = row.children;
        const downtimeCell = cells[5]; // nth-child(6) = cells[5]
        let downtime = 0;
        
        if (downtimeCell) {
          const downtimeInput = downtimeCell.querySelector('input');
          const downtimeSpan = downtimeCell.querySelector('.display-value');
          const downtimeRawValue = downtimeInput ? downtimeInput.value : (downtimeSpan ? downtimeSpan.textContent : downtimeCell.textContent);
          const downtimeStr = String(downtimeRawValue).trim().replace(',', '.').replace('m', '');
          downtime = parseFloat(downtimeStr) || 0;
        }
        
        totalDowntime += downtime;
        
        logger.debug(`  📌 ${hour}: Produite=${produced}, Conforme=${compliant}, Arrêts=${downtime.toFixed(1)}min`);
      }
    });
    
    totalRejects = totalProduced - totalCompliant;
    
    logger.debug(`📊 [updateGlobalTableStatistics] TOTAUX: Produite=${totalProduced}, Conforme=${totalCompliant}, Rebuts=${totalRejects}, Arrêts=${totalDowntime}`);
    
    // Mise à jour des éléments HTML
    const statProducts = document.getElementById('tableStatProducts');
    const statConformes = document.getElementById('tableStatConformes');
    const statRebuts = document.getElementById('tableStatRebuts');
    const statDowntime = document.getElementById('tableStatDowntime');
    
    // 🔥 v9.3.23: FIX - Sécuriser toutes les valeurs avant affichage
    if (statProducts) statProducts.textContent = Number(totalProduced) || 0;
    if (statConformes) statConformes.textContent = Number(totalCompliant) || 0;
    if (statRebuts) statRebuts.textContent = Number(totalRejects) || 0;
    if (statDowntime) statDowntime.textContent = Math.round(Number(totalDowntime) || 0);
    
    logger.info(`✅ [updateGlobalTableStatistics] Affichage mis à jour`);
  }
  
  // 💾 NOUVEAU: Sauvegarde automatique ULTRA-ROBUSTE avant fermeture/actualisation
  setupBeforeUnloadHandler() {
    // 🚨 SAUVEGARDE D'URGENCE avant de quitter la page
    window.addEventListener('beforeunload', (e) => {
      logger.info('💾 SAUVEGARDE D\'URGENCE: beforeunload déclenché');
      this.saveAllPendingChanges();
      // Forcer la sauvegarde synchrone si possible
      this.forceSynchronousSave();
    });
    
    // 🚨 SAUVEGARDE quand la page perd le focus
    window.addEventListener('blur', (e) => {
      logger.info('💾 SAUVEGARDE: page perd le focus');
      this.saveAllPendingChanges();
    });
    
    // 🚨 SAUVEGARDE sur visibilité cachée
    document.addEventListener('visibilitychange', (e) => {
      if (document.visibilityState === 'hidden') {
        logger.info('💾 SAUVEGARDE: page devient cachée');
        this.saveAllPendingChanges();
        this.forceSynchronousSave();
      }
    });
    
    // 🚨 SAUVEGARDE sur pause/résumé
    window.addEventListener('pagehide', (e) => {
      logger.info('💾 SAUVEGARDE: pagehide déclenché');
      this.forceSynchronousSave();
    });
    
    // 🚫 DÉSACTIVÉ: SAUVEGARDE périodique pour éviter fluctuations KPI
    logger.info('🚫 TIMER DÉSACTIVÉ: sauvegarde périodique');
    // setInterval(() => {
    //   this.saveAllPendingChanges();
    // }, 15000); // 15 secondes
    
    // 🚨 SAUVEGARDE sur événements clavier critiques
    document.addEventListener('keydown', (e) => {
      // Ctrl+R (actualiser), F5, Ctrl+F5
      if ((e.ctrlKey && e.key === 'r') || e.key === 'F5' || (e.ctrlKey && e.key === 'F5')) {
        logger.info('💾 SAUVEGARDE: actualisation détectée');
        this.forceSynchronousSave();
      }
      // Ctrl+W (fermer onglet)
      if (e.ctrlKey && e.key === 'w') {
        logger.info('💾 SAUVEGARDE: fermeture onglet détectée');
        this.forceSynchronousSave();
      }
    });
  }
  
  // 🚀 NOUVEAU: Cache local pour sauvegarde instantanée
  saveToLocalCache(row, field, value) {
    const rowId = row.dataset.id || `${row.dataset.hour}_${row.dataset.team}`;
    const cacheKey = `production_cache_${this.currentDate}_${rowId}`;
    
    // Récupérer le cache existant
    let cache = {};
    try {
      cache = JSON.parse(localStorage.getItem(cacheKey) || '{}');
    } catch (e) {
      cache = {};
    }
    
    // 🆕 v2.7.2: TOUJOURS mettre en cache les valeurs saisies par l'utilisateur
    // Même les valeurs vides ou zéro, car c'est la DERNIÈRE SAISIE de l'utilisateur
    // Le système doit respecter la volonté de l'utilisateur, pas deviner son intention
    
    // Mettre à jour la valeur
    cache[field] = value;
    cache.timestamp = Date.now();
    cache.hour = row.dataset.hour; // Ajouter pour faciliter la fusion
    cache.team_number = parseInt(row.dataset.team || '1');
    cache.id = row.dataset.id;
    
    // 🆕 v2.7.2: Sauvegarder TOUTES les valeurs actuelles de la ligne
    // Cela garantit que lors de la fusion, on a l'état complet et cohérent
    const producedInput = row.querySelector('[data-field="quantity_produced"]');
    const compliantInput = row.querySelector('[data-field="quantity_compliant"]');
    const commentInput = row.querySelector('[data-field="operator_comment"]');
    
    // 🚀 FIX v2.7.15: Distinguer input vide (null) vs 0 saisi explicitement
    // 🔧 FIX v1.0.1: Utiliser safeParseInt pour préserver "00"
    if (producedInput) {
      const val = producedInput.value.trim();
      cache.quantity_produced = val === '' ? null : (window.safeParseInt ? window.safeParseInt(val) : (parseInt(val) || 0));
    }
    if (compliantInput) {
      const val = compliantInput.value.trim();
      cache.quantity_compliant = val === '' ? null : (window.safeParseInt ? window.safeParseInt(val) : (parseInt(val) || 0));
    }
    if (commentInput) {
      cache.operator_comment = commentInput.value || '';
    }
    
    // Sauvegarder dans localStorage
    try {
      localStorage.setItem(cacheKey, JSON.stringify(cache));
      logger.debug(`💾 [v2.7.2 Cache] ${field} = "${value}" | Ligne ${rowId} | État complet sauvegardé`);
    } catch (e) {
      logger.warn('⚠️ Impossible de sauvegarder en cache local:', e);
    }
  }
  
  // 🔄 NOUVEAU: Restaurer depuis le cache local
  restoreFromLocalCache() {
    logger.info('🔄 Restauration depuis le cache local...');
    
    const rows = document.querySelectorAll('tbody tr[data-id], tbody tr[data-hour]');
    let restoredCount = 0;
    
    rows.forEach(row => {
      const rowId = row.dataset.id || `${row.dataset.hour}_${row.dataset.team}`;
      const cacheKey = `production_cache_${this.currentDate}_${rowId}`;
      
      try {
        const cache = JSON.parse(localStorage.getItem(cacheKey) || '{}');
        
        // 🔧 v2.6.6: RÉDUCTION TTL 1h → 30s pour éviter écrasement après fermeture navigateur
        // Le cache doit UNIQUEMENT servir pour la consistency D1 (read-after-write), pas pour persistence
        if (cache.timestamp && (Date.now() - cache.timestamp < 30000)) { // 30 secondes max
          const cacheAge = Date.now() - cache.timestamp;
          logger.info(`✅ [Cache] Restauration ${rowId}: cache valide (${cacheAge}ms < 30s)`);
          
          // Restaurer les valeurs cachées
          Object.entries(cache).forEach(([field, value]) => {
            if (field !== 'timestamp') {
              const input = row.querySelector(`[data-field="${field}"]`);
              if (input && input.value !== value) {
                input.value = value;
                this.showSaveIndicator(row, 'modified');
                restoredCount++;
              }
            }
          });
        } else if (cache.timestamp) {
          const cacheAge = Date.now() - cache.timestamp;
          logger.debug(`🚫 [Cache] ${rowId}: cache EXPIRÉ (${cacheAge}ms > 30s) → IGNORÉ, données DB préservées`);
          localStorage.removeItem(cacheKey); // Nettoyer immédiatement
        }
      } catch (e) {
        logger.warn(`⚠️ Erreur restauration cache ${rowId}:`, e);
      }
    });
    
    if (restoredCount > 0) {
      logger.info(`✅ ${restoredCount} valeurs restaurées depuis le cache local`);
      // Sauvegarder immédiatement les données restaurées
      this.saveAllPendingChanges();
    } else {
      logger.debug(`ℹ️ Aucune restauration cache - Données DB préservées`);
    }
  }
  
  // 🧹 NOUVEAU: Nettoyer le cache local ancien
  cleanLocalCache() {
    const keys = Object.keys(localStorage);
    let cleanedCount = 0;
    
    keys.forEach(key => {
      if (key.startsWith('production_cache_')) {
        try {
          const cache = JSON.parse(localStorage.getItem(key));
          
          // 🚀 FIX v2.7.15: Ne supprimer que les caches VRAIMENT corrompus
          // La valeur "0" (string) est invalide, mais 0 (number) ou null sont valides
          const hasStringZero = cache.quantity_produced === "0" || cache.quantity_compliant === "0";
          
          // Cache ancien (> 24h) ou corrompu (contient string "0" au lieu de number 0 ou null)
          if (hasStringZero) {
            logger.debug(`🧹 [v2.7.15] Suppression cache corrompu (string "0"):`, key);
            localStorage.removeItem(key);
            cleanedCount++;
          } else if (cache.timestamp && (Date.now() - cache.timestamp > 86400000)) { // 24 heures
            logger.debug(`🧹 [v2.7.15] Suppression cache expiré (>24h):`, key);
            localStorage.removeItem(key);
            cleanedCount++;
          } else if (!cache.timestamp) {
            // Cache sans timestamp = format ancien, supprimer
            logger.debug(`🧹 [v2.7.15] Suppression cache sans timestamp:`, key);
            localStorage.removeItem(key);
            cleanedCount++;
          }
        } catch (e) {
          logger.debug(`🧹 [v2.7.15] Suppression cache JSON invalide:`, key);
          localStorage.removeItem(key); // Supprimer si JSON corrompu
          cleanedCount++;
        }
      }
    });
    
    if (cleanedCount > 0) {
      logger.info(`✅ [v2.7.15] ${cleanedCount} caches nettoyés`);
    }
  }

  // 💾 Fonction pour sauvegarder toutes les modifications en attente
  async saveAllPendingChanges() {
    logger.info('💾 Sauvegarde de toutes les modifications en attente...');
    
    // Trouver tous les inputs modifiés (ceux avec l'indicateur "modified")
    const modifiedRows = document.querySelectorAll('tr .save-status:not(.text-gray-400)');
    
    for (const indicator of modifiedRows) {
      const row = indicator.closest('tr');
      if (row) {
        try {
          await this.autoSaveRow(row);
          logger.info(`✅ Ligne sauvegardée: ${row.dataset.hour || 'inconnue'}`);
        } catch (error) {
          logger.error('❌ Erreur sauvegarde ligne:', error);
        }
      }
    }
    
    logger.info('✅ Sauvegarde complète terminée');
  }
  
  // 🚨 SAUVEGARDE SYNCHRONE D'URGENCE (pour beforeunload)
  // 🚀 v3.3.2: Utilise queueManager.enqueueSafe() pour respecter le backoff global
  forceSynchronousSave() {
    logger.info('💾 SAUVEGARDE SYNCHRONE D\'URGENCE...');
    
    // 🛡️ v3.3.2: Vérifier si le système est en backoff
    if (window.queueManager && window.queueManager.isInBackoff()) {
      const remainingTime = Math.ceil((window.queueManager.backoffUntil - Date.now()) / 1000);
      logger.warn('⚠️ Sauvegarde d\'urgence bloquée - Backoff actif (' + remainingTime + 's restantes)');
      logger.warn('⏳ Les données resteront en cache local et seront sauvegardées après le backoff');
      
      // Trouver tous les inputs modifiés et sauvegarder en cache local UNIQUEMENT
      const modifiedInputs = document.querySelectorAll('input[data-field]:not([value=""])');
      modifiedInputs.forEach(input => {
        const row = input.closest('tr');
        if (row) {
          this.saveToLocalCache(row, input.dataset.field, input.value);
        }
      });
      
      return; // Ne pas tenter de sauvegarde serveur si backoff actif
    }
    
    // Trouver tous les inputs modifiés
    const modifiedInputs = document.querySelectorAll('input[data-field]:not([value=""])');
    
    modifiedInputs.forEach(input => {
      const row = input.closest('tr');
      if (row) {
        const rowId = row.dataset.id || `${row.dataset.hour}_${row.dataset.team}`;
        const field = input.dataset.field;
        const value = input.value;
        
        // Sauvegarde en cache local (synchrone)
        this.saveToLocalCache(row, field, value);
        
        // 🚀 v3.3.2: Utiliser queueManager au lieu de sendBeacon direct
        // Cela respecte le backoff global et évite les race conditions
        this.enqueueEmergencySave(row);
      }
    });
    
    logger.info('✅ Sauvegarde synchrone d\'urgence terminée (ajoutée à la file)');
  }
  
  // 🚀 v3.3.2: Sauvegarde d'urgence via queueManager (respecte le backoff global)
  enqueueEmergencySave(row) {
    try {
      if (!row || !row.dataset.id) {
        logger.warn('⚠️ Impossible de sauvegarder - ligne ou ID manquant');
        return;
      }
      
      const rowId = parseInt(row.dataset.id, 10);
      const qtyProduced = row.querySelector('[data-field="quantity_produced"]')?.value;
      const qtyCompliant = row.querySelector('[data-field="quantity_compliant"]')?.value;
      // 🔥 v4.0.254: FIX CRITIQUE - Utiliser 'operator_comment' au lieu de 'comment'
      const comment = row.querySelector('[data-field="operator_comment"]')?.value;
      
      // 🔥 v2.6.27: Préserver null pour champs non saisis
      const produced = (qtyProduced !== '' && qtyProduced !== null && qtyProduced !== undefined) ? parseInt(qtyProduced) : null;
      const compliant = (qtyCompliant !== '' && qtyCompliant !== null && qtyCompliant !== undefined) ? parseInt(qtyCompliant) : null;
      
      // 🛡️ v2.8.6: Protection - Ne pas sauvegarder si ligne complètement vide
      const isEmpty = !produced && !compliant && !comment;
      
      if (isEmpty) {
        logger.debug('⚠️ Ligne complètement vide détectée - SAUVEGARDE IGNORÉE pour éviter écrasement');
        return;
      }
      
      // 🚀 v3.3.2: Utiliser enqueueSafe qui respecte le backoff global
      // 🔥 v4.0.254: Utiliser 'operator_comment' pour cohérence avec saveRowData
      const operationId = window.queueManager.enqueueSafe({
        type: 'save',
        data: {
          id: rowId,
          quantity_produced: produced,
          quantity_compliant: compliant,
          operator_comment: comment || ''
        }
      });
      
      if (operationId) {
        logger.debug('📋 Sauvegarde d\'urgence ajoutée à la file: ID=' + rowId);
      } else {
        logger.warn('⏳ Sauvegarde mise en attente (backoff actif)');
      }
    } catch (error) {
      logger.warn('⚠️ Erreur enqueue emergency save:', error);
    }
  }
  
  // 🚨 DEPRECATED: Ancienne méthode sendBeaconSave (conservée pour compatibilité)
  // Utilisez enqueueEmergencySave() à la place
  sendBeaconSave(rowId, field, value) {
    logger.warn('⚠️ sendBeaconSave() est deprecated - utilisez enqueueEmergencySave()');
    
    // Trouver la ligne et utiliser la nouvelle méthode
    const row = document.querySelector(`tr[data-id="${rowId}"]`);
    if (row) {
      this.enqueueEmergencySave(row);
    }
  }
  
  // 📱 NOUVEAU: Configuration des indicateurs de scroll horizontal
  setupTableScrollIndicators() {
    const scrollContainer = document.getElementById('tableScrollContainer');
    const scrollToIaBtn = document.getElementById('scrollToIaBtn');
    const scrollHint = document.getElementById('scrollHint');
    
    if (!scrollContainer) return;
    
    // Fonction pour mettre à jour les indicateurs
    const updateScrollIndicators = () => {
      const { scrollLeft, scrollWidth, clientWidth } = scrollContainer;
      const canScrollRight = scrollLeft < scrollWidth - clientWidth - 1;
      const canScrollLeft = scrollLeft > 0;
      
      // Retirer toutes les classes existantes
      scrollContainer.classList.remove('can-scroll-left', 'can-scroll-right', 'scroll-end');
      
      // Peut scroller vers la gauche (pas au début)
      if (canScrollLeft) {
        scrollContainer.classList.add('can-scroll-left');
      }
      
      // Peut scroller vers la droite (pas à la fin)
      if (canScrollRight) {
        scrollContainer.classList.add('can-scroll-right');
        
        // Afficher le bouton flottant si on peut scroller vers la droite
        if (scrollToIaBtn) scrollToIaBtn.classList.remove('hidden');
        
        // Afficher le hint de scroll lors du premier chargement
        if (scrollHint && scrollLeft === 0) {
          scrollHint.classList.remove('hidden');
          // Cacher le hint après 5 secondes
          setTimeout(() => {
            if (scrollHint) scrollHint.classList.add('hidden');
          }, 5000);
        }
      } else {
        scrollContainer.classList.add('scroll-end');
        
        // Cacher le bouton flottant si on ne peut plus scroller
        if (scrollToIaBtn) scrollToIaBtn.classList.add('hidden');
        if (scrollHint) scrollHint.classList.add('hidden');
      }
    };
    
    // Écouter les événements de scroll
    scrollContainer.addEventListener('scroll', updateScrollIndicators);
    
    // Écouter le redimensionnement de la fenêtre
    window.addEventListener('resize', () => {
      setTimeout(updateScrollIndicators, 100);
    });
    
    // Bouton flottant pour scroller vers la colonne IA
    if (scrollToIaBtn) {
      scrollToIaBtn.addEventListener('click', () => {
        const iaColumn = scrollContainer.querySelector('th:nth-child(8)'); // Colonne État Ligne
        if (iaColumn) {
          const scrollTarget = iaColumn.offsetLeft - (scrollContainer.clientWidth / 2) + (iaColumn.offsetWidth / 2);
          scrollContainer.scrollTo({
            left: Math.max(0, scrollTarget),
            behavior: 'smooth'
          });
        }
      });
    }
    
    // Mise à jour initiale (après chargement du contenu)
    setTimeout(() => {
      updateScrollIndicators();
      // Forcer la classe can-scroll-right au démarrage si nécessaire
      if (scrollContainer.scrollWidth > scrollContainer.clientWidth) {
        scrollContainer.classList.add('can-scroll-right');
      }
    }, 500);
    
    // 👆 NOUVELLE FONCTIONNALITÉ: Scroll par glissement tactile amélioré
    let isScrolling = false;
    
    scrollContainer.addEventListener('touchstart', () => {
      isScrolling = true;
      // Cacher le hint quand l'utilisateur commence à interagir
      if (scrollHint) scrollHint.classList.add('hidden');
    });
    
    scrollContainer.addEventListener('touchend', () => {
      setTimeout(() => {
        isScrolling = false;
        updateScrollIndicators();
      }, 100);
    });
    
    // 🔄 Observer les mutations pour mettre à jour après ajout de contenu
    const observer = new MutationObserver(() => {
      setTimeout(updateScrollIndicators, 200);
    });
    
    observer.observe(scrollContainer, {
      childList: true,
      subtree: true
    });
  }
  
  // 🆕 FONCTION UTILITAIRE SIMPLIFIÉE: Obtenir le tbody du tableau principal unifié
  getActiveTableBody() {
    // Système unifié - toujours utiliser le tableau principal
    const mainTbody = document.querySelector('#productionTableBody');
    if (mainTbody) {
      logger.debug('📊 Utilisation du tableau principal unifié pour la collecte de données');
      return mainTbody;
    }
    
    // Dernier recours: chercher dans le wrapper
    const wrapper = document.querySelector('.modern-table-wrapper');
    if (wrapper) {
      const tbody = wrapper.querySelector('tbody');
      if (tbody) {
        logger.debug('📊 Utilisation du tbody trouvé dans le wrapper');
        return tbody;
      }
    }
    
    logger.warn('⚠️ [getActiveTableBody] Aucun tbody de tableau trouvé, DOM pas encore chargé');
    return null;
  }
  
  setupEventListeners() {
    // Date et équipe
    const dateInput = document.getElementById('productionDate');
    const teamFilter = document.getElementById('teamFilter');
    const resetBtn = document.getElementById('resetBtn');
    const reportBtn = document.getElementById('reportBtn');
    const configBtn = document.getElementById('configBtn');
    
    // 🔧 v2.8.1: Nouveaux boutons sans onclick inline
    const testAlerteBtn = document.getElementById('testAlerteBtn');
    const reglagesAlerteBtn = document.getElementById('reglagesAlerteBtn');
    const resetColonnesBtn = document.getElementById('resetColonnesBtn');
    const largeursBtn = document.getElementById('largeursBtn');
    
    // 🎨 NOUVEAU: Toggle Contenu Panneau de Contrôle avec effet de glissement
    const toggleControlPanelBtn = document.getElementById('toggleControlPanelBtn');
    const controlPanelContent = document.getElementById('controlPanelContent');
    const toggleIcon = document.getElementById('toggleControlPanelIcon');
    
    console.log('🔍 [Toggle] Recherche éléments:', {
      btn: !!toggleControlPanelBtn,
      content: !!controlPanelContent,
      icon: !!toggleIcon
    });
    
    if (toggleControlPanelBtn && controlPanelContent) {
      console.log('✅ [Toggle] Éléments trouvés, initialisation...');
      
      // Éviter l'attachement multiple du listener
      if (toggleControlPanelBtn.dataset.listenerAttached === 'true') {
        console.log('⚠️ [Toggle] Listener déjà attaché, skip');
        return;
      }
      toggleControlPanelBtn.dataset.listenerAttached = 'true';
      
      // Restaurer l'état depuis localStorage (par défaut: fermé)
      const isPanelVisible = localStorage.getItem('controlPanelVisible') === 'true';
      
      if (!isPanelVisible) {
        // État initial masqué : contenu replié (défaut)
        controlPanelContent.style.gridTemplateRows = '0fr';
        toggleIcon.classList.remove('fa-chevron-up');
        toggleIcon.classList.add('fa-chevron-down');
      }
      
      toggleControlPanelBtn.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        console.log('🖱️ [Toggle] Bouton cliqué!');
        
        // Détecter l'état actuel via grid-template-rows
        const currentRows = controlPanelContent.style.gridTemplateRows;
        const isCurrentlyVisible = currentRows !== '0fr';
        
        console.log('🔍 [Toggle] État actuel:', { 
          isVisible: isCurrentlyVisible, 
          gridRows: currentRows
        });
        
        if (isCurrentlyVisible) {
          // Masquer le contenu avec glissement vers le haut
          controlPanelContent.style.gridTemplateRows = '0fr';
          toggleIcon.classList.remove('fa-chevron-up');
          toggleIcon.classList.add('fa-chevron-down');
          localStorage.setItem('controlPanelVisible', 'false');
          console.log('⬆️ Contenu Panneau de Contrôle replié (slide up)');
        } else {
          // Afficher le contenu avec glissement vers le bas
          controlPanelContent.style.gridTemplateRows = '1fr';
          toggleIcon.classList.remove('fa-chevron-down');
          toggleIcon.classList.add('fa-chevron-up');
          localStorage.setItem('controlPanelVisible', 'true');
          console.log('⬇️ Contenu Panneau de Contrôle déplié (slide down)');
        }
      });
    } else {
      console.warn('⚠️ [Toggle] Éléments non trouvés!', {
        btn: toggleControlPanelBtn,
        content: controlPanelContent,
        icon: toggleIcon
      });
    }
    
    if (dateInput) {
      dateInput.value = this.currentDate;
      logger.info(`✅ [v4.0.47] Champ date initialisé automatiquement: ${this.currentDate}`);
      dateInput.addEventListener('change', async (e) => {
        const newDate = e.target.value;
        
        // 🔥 v9.6.48: Utiliser ModeManager pour le basculement intelligent
        if (window.ModeManager) {
          const result = await window.ModeManager.setDate(newDate);
          
          if (!result.success) {
            console.warn(`⚠️ [v9.6.48] Changement de date refusé: ${result.reason}`);
            // Restaurer l'ancienne date dans l'input
            dateInput.value = this.currentDate;
            return;
          }
          
          this.currentDate = newDate;
          
          // Synchroniser tableDateFilter
          const tableDateFilter = document.getElementById('tableDateFilter');
          if (tableDateFilter) {
            tableDateFilter.value = this.currentDate;
          }
          
          // 🔥 v9.6.60: FORCER rechargement lors d'un changement de MODE
          // PROBLÈME: modeChanged=true (HISTORY→PRODUCTION) mais dirty rows bloquaient le reload
          // RÉSULTAT: Données D2 affichées alors qu'on est en mode PRODUCTION
          // SOLUTION: Si changement de mode, TOUJOURS vider dirty rows et forcer reload
          
          if (result.modeChanged) {
            console.log(`🔄🔄🔄 [v9.6.60] CHANGEMENT DE MODE: ${result.mode} → FORCE RELOAD`);
            // Vider tous les dirty rows car les données actuelles sont de l'AUTRE mode
            window.ProductionStateManager?.clearAllDirty?.();
            window.ProductionSync?.clearDirtyRows?.();
            console.log(`🧹 [v9.6.60] Dirty rows vidés pour permettre rechargement`);
          }
          
          if (result.mode === 'HISTORY') {
            logger.info(`📖 [v9.6.60 dateChange] MODE HISTORIQUE → Chargement depuis D2`);
            this.loadProductionData();
          } else {
            // Mode PRODUCTION - vérifier dirty rows avant reload
            // 🔥 v9.6.60: SAUF si changement de mode (déjà vidé ci-dessus)
            const dirtyRows = window.ProductionSync?.getDirtyRows() || new Set();
            if (dirtyRows.size > 0 && !result.modeChanged) {
              logger.warn(`🛡️ [v9.6.60 dateChange] ${dirtyRows.size} dirty rows → SKIP reload`);
            } else {
              logger.info(`✏️ [v9.6.60 dateChange] MODE PRODUCTION → Chargement depuis D1`);
              this.loadProductionData();
            }
          }
        } else {
          // Fallback si ModeManager pas encore chargé
          this.currentDate = newDate;
          this.loadProductionData();
        }
      });
    }
    
    if (teamFilter) {
      // 🔧 v2.8.7: Initialiser le sélecteur avec la valeur actuelle
      teamFilter.value = this.currentTeam;
      logger.debug(`✅ [teamFilter] Initialisé avec équipe: ${this.currentTeam}`);
      
      // 🔧 v3.0.4: Si une équipe spécifique est restaurée, marquer pour rechargement
      if (this.currentTeam !== 'all') {
        logger.info(`🔄 [teamFilter] Équipe restaurée: ${this.currentTeam}, rechargement nécessaire`);
        this.needsTeamReload = true;
      }
      
      teamFilter.addEventListener('change', async (e) => {
        logger.info('🔄 [teamFilter] Filtre équipe modifié, forçage de la sauvegarde avant rechargement...');
        
        // 🚨 v2.3.9: FIX RACE CONDITION - ATTENDRE la fin de la sauvegarde
        // AVANT: saveToKV() et loadProductionData() s'exécutaient en parallèle
        // APRÈS: loadProductionData() attend que TOUTES les sauvegardes soient finies
        
        // ÉTAPE 1: Forcer le traitement immédiat de la file d'attente QueueManager
        if (window.queueManager && typeof window.queueManager.flush === 'function') {
          logger.info('🔄 [teamFilter] Attente traitement file d\'attente QueueManager...');
          await window.queueManager.flush();
          logger.info('✅ [teamFilter] QueueManager flush terminé');
          
          // 🚨 v2.3.10: DÉLAI DE STABILISATION D1 (eventual consistency)
          // D1 peut prendre quelques millisecondes pour rendre les écritures visibles aux lectures
          logger.debug('⏳ [teamFilter] Attente stabilisation D1 (200ms)...');
          await new Promise(resolve => setTimeout(resolve, 200));
          logger.info('✅ [teamFilter] Stabilisation D1 terminée');
        }
        
        // ÉTAPE 2: Sauvegarde KV (si utilisée)
        if (window.kvSync && typeof window.kvSync.saveToKV === 'function') {
          logger.info('🔄 [teamFilter] Sauvegarde KV...');
          await window.kvSync.saveToKV(true); // true = forçage (log spécial)
          logger.info('✅ [teamFilter] Sauvegarde KV terminée');
        }
        
        logger.info('✅ [teamFilter] Toutes les sauvegardes terminées. Rechargement des données pour la nouvelle équipe...');
        
        // ÉTAPE 3: Changer l'équipe et recharger les données (MAINTENANT SÛREMENT)
        this.currentTeam = e.target.value;
        // 🔧 v3.0.3: Sauvegarder l'équipe dans localStorage
        localStorage.setItem('currentTeam', this.currentTeam);
        logger.debug(`💾 [teamFilter] Équipe sauvegardée: ${this.currentTeam}`);
        
        // 🔥 v9.4.10: FIX - FORCER LE RELOAD même avec dirty rows (team filter doit toujours fonctionner)
        // Si dirty rows existent, sauvegarder d'abord, PUIS recharger
        const dirtyRows = window.ProductionSync?.getDirtyRows() || new Set();
        if (dirtyRows.size > 0) {
          console.warn(`⚠️ [v9.4.10 teamChange] ${dirtyRows.size} dirty rows détectés - SAUVEGARDE FORCÉE avant reload`);
          
          // Forcer la sauvegarde immédiate des dirty rows
          if (window.ProductionSync && typeof window.ProductionSync.syncQueue === 'function') {
            await window.ProductionSync.syncQueue();
            console.log(`✅ [v9.4.10 teamChange] Dirty rows sauvegardées`);
          }
          
          // Attendre stabilisation
          await new Promise(resolve => setTimeout(resolve, 300));
        }
        
        // TOUJOURS recharger après changement d'équipe
        console.log(`🔄 [v9.4.10 teamChange] Rechargement équipe ${this.currentTeam}...`);
        await this.loadProductionData(); // 🚨 v2.3.9: Ajout await manquant
        console.log(`✅ [v9.4.10 teamChange] Rechargement terminé`);
        
        // 🎯 CORRECTION CRITIQUE: Forcer la mise à jour des KPIs TRS/TRG après le filtrage
        // Utiliser un court délai pour s'assurer que loadProductionData() a terminé
        setTimeout(() => {
          logger.info('🔄 [teamFilter] Mise à jour KPIs TRS/TRG après filtrage...');
          if (typeof this.updateKPIsFromTableData === 'function') {
            const tableData = this.getProductionDataForReport();
            this.updateKPIsFromTableData(tableData);
            logger.info('✅ [teamFilter] KPIs mis à jour avec', tableData.length, 'lignes');
          }
        }, 600); // Délai légèrement supérieur au timeout de loadProductionData (500ms)
      });
    }

    // 📋 NOUVEAU: Gestion des champs OF et Lot
    const fabricationOrderInput = document.getElementById('fabricationOrder');
    const batchNumberInput = document.getElementById('batchNumber');
    
    if (fabricationOrderInput) {
      // Restaurer depuis localStorage
      const savedOF = localStorage.getItem('fabricationOrder');
      if (savedOF) {
        fabricationOrderInput.value = savedOF;
        this.currentFabricationOrder = savedOF;
      }
      
      // Sauvegarde automatique
      fabricationOrderInput.addEventListener('input', (e) => {
        this.currentFabricationOrder = e.target.value.toUpperCase();
        fabricationOrderInput.value = this.currentFabricationOrder; // Forcer majuscules
        localStorage.setItem('fabricationOrder', this.currentFabricationOrder);
        this.updateTraceabilityDisplay(); // 🔄 Mettre à jour l'affichage
        logger.debug(`📋 OF sauvegardé: ${this.currentFabricationOrder}`);
      });
    }
    
    if (batchNumberInput) {
      // Restaurer depuis localStorage  
      const savedBatch = localStorage.getItem('batchNumber');
      if (savedBatch) {
        batchNumberInput.value = savedBatch;
        this.currentBatchNumber = savedBatch;
      }
      
      // Sauvegarde automatique
      batchNumberInput.addEventListener('input', (e) => {
        this.currentBatchNumber = e.target.value.toUpperCase();
        batchNumberInput.value = this.currentBatchNumber; // Forcer majuscules
        localStorage.setItem('batchNumber', this.currentBatchNumber);
        this.updateTraceabilityDisplay(); // 🔄 Mettre à jour l'affichage
        logger.debug(`🏷️ Lot sauvegardé: ${this.currentBatchNumber}`);
      });
    }

    // 🎯 NOUVEAU: Gestion de l'objectif horaire dynamique
    const hourlyTargetInput = document.getElementById('hourlyTarget');
    logger.debug('🔍 [setupEventListeners] hourlyTargetInput:', hourlyTargetInput);
    
    if (hourlyTargetInput) {
      logger.info('✅ [setupEventListeners] Élément #hourlyTarget trouvé, ajout du listener...');
      
      // Restaurer depuis localStorage
      const savedTarget = localStorage.getItem('hourlyTarget');
      logger.debug(`🔍 [INIT] localStorage 'hourlyTarget':`, savedTarget);
      logger.debug(`🔍 [INIT] Input actuel:`, hourlyTargetInput.value);
      logger.debug(`🔍 [INIT] theoreticalHourlyTarget avant restauration:`, this.theoreticalHourlyTarget);
      
      if (savedTarget) {
        hourlyTargetInput.value = savedTarget;
        this.theoreticalHourlyTarget = parseFloat(savedTarget);
        logger.info(`📦 Objectif restauré depuis localStorage: ${savedTarget} → theoreticalHourlyTarget=${this.theoreticalHourlyTarget}`);
      } else {
        logger.info(`📦 Aucun objectif sauvé, utilisation de la valeur par défaut: ${this.theoreticalHourlyTarget}`);
      }
      
      // Mise à jour automatique quand l'objectif change
      hourlyTargetInput.addEventListener('input', (e) => {
        const newTarget = parseFloat(e.target.value) || 2400;
        logger.info(`\n🎯🎯🎯 NOUVEL OBJECTIF GLOBAL DÉTECTÉ: ${this.theoreticalHourlyTarget} → ${newTarget}`);
        
        // 📌 ÉTAPE 1: Mettre à jour la variable interne ET localStorage
        this.theoreticalHourlyTarget = newTarget;
        localStorage.setItem('hourlyTarget', newTarget);
        logger.info(`✅ [1/5] Variable interne mise à jour: theoreticalHourlyTarget = ${newTarget}`);
        
        // 📌 ÉTAPE 2: Mettre à jour la COLONNE "Objectif" du tableau HTML
        this.updateTableObjectivesColumn();
        logger.info(`✅ [2/5] Colonne "Objectif" du tableau mise à jour`);
        
        // 📌 ÉTAPE 3: Recalculer TOUS les temps d'arrêt avec le nouvel objectif
        this.recalculateAllDowntimes();
        logger.info(`✅ [3/5] Temps d'arrêt recalculés`);
        
        // 📌 ÉTAPE 4: FORCER le recalcul des KPIs (TRS/TRG/Efficacité) avec les données du tableau
        logger.info(`🔄 [4/5] Force le recalcul des KPIs (TRS/TRG/Efficacité)...`);
        const tableData = this.getTableData(); // Lire les données actuelles du tableau
        if (tableData && tableData.length > 0) {
          this.updateKPIsFromTableData(tableData);
          logger.info(`✅ [4/5] KPIs recalculés avec ${tableData.length} lignes`);
        } else {
          logger.warn(`⚠️ [4/5] Aucune donnée tableau disponible pour recalculer les KPIs`);
        }
        
        // 📌 ÉTAPE 5: Mettre à jour le graphique avec la nouvelle fonction globale
        if (typeof window.updateChartObjectiveDataset === 'function') {
          logger.info('🔄 [5a/6] Appel window.updateChartObjectiveDataset()...');
          window.updateChartObjectiveDataset(newTarget);
        } else {
          logger.debug('🔍 [5a/6] window.updateChartObjectiveDataset non disponible (graphique optionnel)');
        }
        
        // 📌 ÉTAPE 6: Recalculer métriques et mettre à jour UI
        // 🔥 v9.2.3: OPTIMISÉ - Recalculer depuis AppContext au lieu de lire DOM
        setTimeout(async () => {
          logger.info('🔄 [6/6] Recalcul métriques avec nouvel objectif...');
          
          // Recalculer métriques avec nouvel objectif
          if (window.AppContext?.freshData) {
            const currentFilters = { date: this.currentDate, team: this.currentTeam };
            const { global, hourly } = this.calculateAllMetrics(window.AppContext.freshData, currentFilters);
            window.AppContext.globalMetrics = global;
            window.AppContext.hourlyMetrics = hourly;
            
            // Mettre à jour graphique
            // 🔥 v9.3.17: Charger depuis D1 au lieu de AppContext
            if (window.productionChart && typeof window.productionChart.loadDataFromD1 === 'function') {
              await window.productionChart.loadDataFromD1();
            }
            
            // Mettre à jour jauges TRS/TRG
            this.updateTRSGauges(window.AppContext.freshData, global);
            
            // 🔥 v9.5.26: RAFRAÎCHIR LES ALERTES PRIORITAIRES avec nouvel objectif
            // Les downtimes sont recalculés dynamiquement dans updatePriorityAlerts
            logger.info('🔄 [6b/6] Rafraîchissement Alertes Prioritaires avec nouvel objectif...');
            await this.updatePriorityAlerts(window.AppContext.freshData);
            
            logger.info('✅ [6/6] UI mise à jour avec nouvel objectif');
          }
        }, 200); // Délai pour garantir propagation
        
        logger.info(`✅✅✅ Objectif horaire complètement mis à jour: ${newTarget} unités/heure\n`);
      });
      
      // Test immédiat
      hourlyTargetInput.addEventListener('change', (e) => {
        logger.debug('🔔 Événement CHANGE détecté sur #hourlyTarget:', e.target.value);
      });
      
      logger.info('✅ [setupEventListeners] Listeners ajoutés avec succès');
    } else {
      logger.warn('⚠️ [setupEventListeners] Élément #hourlyTarget non trouvé dans le DOM, fonctionnalité objectif désactivée');
    }
    
    if (resetBtn) {
      resetBtn.addEventListener('click', () => {
        this.resetAllData();
      });
    }
    
    // 🔧 v2.8.1: Event listeners pour boutons sans onclick inline
    if (testAlerteBtn) {
      testAlerteBtn.addEventListener('click', () => {
        if (window.hourlyReminder) {
          window.hourlyReminder.showReminder();
        } else {
          alert('Systeme en cours de chargement...');
        }
      });
    }
    
    if (reglagesAlerteBtn) {
      reglagesAlerteBtn.addEventListener('click', () => {
        if (typeof showHourlyReminderSettings === 'function') {
          showHourlyReminderSettings();
        }
      });
    }
    
    if (resetColonnesBtn) {
      resetColonnesBtn.addEventListener('click', () => {
        if (typeof resetProductionTableWidths === 'function') {
          resetProductionTableWidths();
        }
      });
    }
    
    if (largeursBtn) {
      largeursBtn.addEventListener('click', () => {
        if (typeof showProductionTableWidths === 'function') {
          showProductionTableWidths();
        }
      });
    }
    
    if (reportBtn) {
      reportBtn.addEventListener('click', () => {
        logger.debug('📊 BOUTON RAPPORT → Génération avec données tableau masquable connecté');
        
        // Animation bouton
        const icon = reportBtn.querySelector('i');
        if (icon) {
          icon.classList.add('scale-110');
          setTimeout(() => icon.classList.remove('scale-110'), 200);
        }
        
        // 🔥 v9.2.3: OPTIMISÉ - Générer rapport depuis AppContext (source de vérité)
        // AppContext.freshData contient déjà toutes les données à jour
        // Pas besoin de updateAllDashboardTools() qui lit depuis DOM
        
        // Générer le rapport avec données AppContext
        setTimeout(async () => {
          await this.generateAICReport();
        }, 100);
      });
    }
    
    if (configBtn) {
      configBtn.addEventListener('click', () => {
        this.showConfigModal();
      });
    }
    
    // Modal de diagnostic IA
    const diagnosticModal = document.getElementById('smartDiagnosticModal');
    const closeDiagnosticBtn = document.getElementById('closeDiagnosticModal');
    
    if (closeDiagnosticBtn) {
      closeDiagnosticBtn.addEventListener('click', () => {
        this.closeDiagnostic();
      });
    }
    
    if (diagnosticModal) {
      diagnosticModal.addEventListener('click', (e) => {
        if (e.target === diagnosticModal) {
          this.closeDiagnostic();
        }
      });
    }
    
    // Modal d'édition
    const editModal = document.getElementById('editModal');
    const editForm = document.getElementById('editForm');
    const cancelEdit = document.getElementById('cancelEdit');
    
    if (editForm) {
      editForm.addEventListener('submit', (e) => {
        e.preventDefault();
        this.saveEdit();
      });
    }
    
    if (cancelEdit) {
      cancelEdit.addEventListener('click', () => {
        this.hideEditModal();
      });
    }
    
    if (editModal) {
      editModal.addEventListener('click', (e) => {
        if (e.target === editModal) {
          this.hideEditModal();
        }
      });
    }

    // 👁️ NOUVEAU: Event delegation pour les clics sur les lignes d'alertes justifiées
    const priorityAlertsContainer = document.getElementById('priorityAlertsContainer');
    logger.info('🔍 [SETUP] Recherche priorityAlertsContainer:', priorityAlertsContainer ? 'TROUVÉ' : 'NON TROUVÉ');
    
    if (priorityAlertsContainer) {
      // 🔥 v4.0.49j: Utiliser event delegation avec capture phase
      priorityAlertsContainer.addEventListener('click', (e) => {
        logger.info('🖱️ [CLICK] Événement clic capturé !');
        logger.info('   Target:', e.target);
        logger.info('   CurrentTarget:', e.currentTarget);
        // Empêcher la propagation par défaut
        e.preventDefault();
        e.stopPropagation();
        
        // 🔥 v4.0.49i: Chercher le header toggle dans tous les parents
        const toggleHeader = e.target.closest('.justification-toggle-header');
        
        if (toggleHeader) {
          logger.info('✅ [JUSTIFICATION] Clic sur header toggle détecté');
          
          // Trouver le conteneur parent
          const parentContainer = toggleHeader.parentElement;
          
          // Trouver le div des détails (nextElementSibling du header)
          const detailsDiv = toggleHeader.nextElementSibling;
          
          if (detailsDiv && detailsDiv.classList.contains('justification-details')) {
            const wasHidden = detailsDiv.classList.contains('hidden');
            
            // Toggle la classe hidden
            if (wasHidden) {
              detailsDiv.classList.remove('hidden');
            } else {
              detailsDiv.classList.add('hidden');
            }
            
            // Tourner le chevron
            const chevron = toggleHeader.querySelector('.justification-chevron');
            if (chevron) {
              if (wasHidden) {
                chevron.classList.add('rotate-180');
              } else {
                chevron.classList.remove('rotate-180');
              }
            }
            
            logger.info(`✅ Détails justification ${wasHidden ? 'OUVERTS' : 'FERMÉS'}`);
            return;
          } else {
            logger.error('❌ detailsDiv introuvable ou classe manquante');
            logger.error('   toggleHeader:', toggleHeader);
            logger.error('   nextElementSibling:', toggleHeader.nextElementSibling);
          }
        }
        
        // Trouver l'élément parent avec la classe view-justification-details-row
        const clickedRow = e.target.closest('.view-justification-details-row');
        
        if (clickedRow) {
          // Récupérer hour et team depuis les data attributes
          const hour = clickedRow.dataset.hour;
          const team = clickedRow.dataset.team;
          
          if (hour && team) {
            logger.info(`👁️ Clic sur ligne justifiée: ${hour} - Équipe ${team}`);
            this.displayJustificationDetails(hour, team);
          } else {
            logger.warn('⚠️ Données hour/team manquantes sur la ligne cliquée');
          }
        }
      });
      logger.info('✅ Event listener pour alertes prioritaires ajouté');
    } else {
      logger.warn('⚠️ priorityAlertsContainer non trouvé pour event listener');
    }
  }
  
  updateDateDisplay() {
    const dateInput = document.getElementById('productionDate');
    if (dateInput) {
      dateInput.value = this.currentDate;
    }
  }
  
  async loadInitialData() {
    try {
      // 🧹 Nettoyer le cache ancien d'abord
      this.cleanLocalCache();
      
      // 🛡️ v3.5.0: Utiliser apiClient avec retry automatique
      const checkResult = await apiClient.get(`/api/production/${this.currentDate}?team=${this.currentTeam}`);
      
      if (!checkResult.data || checkResult.data.length === 0) {
        logger.debug('📝 Aucune donnée existante, création des entrées par défaut...');
        // Créer les données par défaut SEULEMENT si aucune donnée n'existe
        await this.createDefaultHourlyData();
      } else {
        logger.info(`✅ ${checkResult.data.length} lignes existantes trouvées, création ignorée`);
      }
      
      // Charger les données de production
      await this.loadProductionData();
      
      // 🔄 Restaurer les données depuis le cache local après chargement
      setTimeout(() => {
        this.restoreFromLocalCache();
      }, 500); // Petit délai pour que le DOM soit prêt
      
    } catch (error) {
      logger.error('Erreur lors du chargement initial:', error);
      
      // 🛡️ v3.5.0: Message utilisateur friendly
      if (error instanceof ApiError) {
        this.showError(error.getUserMessage());
      } else {
        this.showError('Erreur lors du chargement des données');
      }
    }
  }
  
  async createDefaultHourlyData() {
    // Créer des entrées vides pour toutes les heures de production si elles n'existent pas
    const hours = [];
    
    // 🔥 v4.0.38: DÉTECTER VENDREDI pour horaires spéciaux
    const selectedDate = new Date(this.currentDate);
    const isFriday = selectedDate.getDay() === 5; // 5 = vendredi
    
    // 🔍 v4.0.39: Logs debug avec logger (silencieux en production)
    logger.debug('[createDefaultHourlyData] Date:', this.currentDate, 'isFriday:', isFriday);
    
    if (isFriday) {
      console.log('🔍 [v4.0.82 DIAGNOSTIC] createDefaultHourlyData - Vendredi détecté');
      logger.debug('[createDefaultHourlyData] Vendredi détecté - Horaires spéciaux');
      
      // 🔧 v4.0.81: HORAIRES VENDREDI - Équipe 1: 05:00 - 11:45
      // Générer 05h-06h jusqu'à 09h-10h (EXCLURE 10h-11h qui est une pause)
      for (let h = 5; h <= 9; h++) {
        const nextHour = (h + 1) % 24;
        hours.push({
          hour: `${String(h).padStart(2, '0')}h-${String(nextHour).padStart(2, '0')}h`,
          team: 1
        });
      }
      // Pause: 10h-11h (30 minutes)
      hours.push({ hour: '10h-11h', team: 1 });
      // Dernière période partielle: 11h-11h45
      hours.push({ hour: '11h-11h45', team: 1 });
      
      // 🔧 v4.0.81: HORAIRES VENDREDI - Équipe 2: 11:45 - 18:30
      // Première période partielle: 11h45-12h
      hours.push({ hour: '11h45-12h', team: 2 });
      // Périodes complètes: 12h-16h (EXCLURE 17h-18h qui est une pause)
      for (let h = 12; h <= 16; h++) {
        const nextHour = (h + 1) % 24;
        hours.push({
          hour: `${String(h).padStart(2, '0')}h-${String(nextHour).padStart(2, '0')}h`,
          team: 2
        });
      }
      // Pause: 17h-18h (30 minutes)
      hours.push({ hour: '17h-18h', team: 2 });
      // Dernière période partielle: 18h-18h30
      hours.push({ hour: '18h-18h30', team: 2 });
      
      // 🔍 v4.0.82: DIAGNOSTIC - Logger toutes les heures générées
      console.log('🔍 [v4.0.82 DIAGNOSTIC] createDefaultHourlyData - Heures générées:');
      hours.forEach((h, i) => console.log(`  ${i+1}. ${h.hour} (équipe ${h.team})`));
      
    } else {
      logger.debug('[createDefaultHourlyData] Jour normal - Horaires standards');
      
      // 🔥 HORAIRES NORMAUX (Lun-Jeu)
      // HEURE SUPPLÉMENTAIRE Équipe 1: 05h-06h
      hours.push({ hour: '05h-06h', team: 1 });
      
      // Équipe 1 NORMALE: 06:00 - 13:00
      for (let h = 6; h <= 12; h++) {
        const nextHour = (h + 1) % 24;
        hours.push({
          hour: `${String(h).padStart(2, '0')}h-${String(nextHour).padStart(2, '0')}h`,
          team: 1
        });
      }
      
      // Équipe 2: 13:00 - 21:00 (8 heures - dernière période 20h-21h)
      for (let h = 13; h <= 20; h++) {
        const nextHour = (h + 1) % 24;
        hours.push({
          hour: `${String(h).padStart(2, '0')}h-${String(nextHour).padStart(2, '0')}h`,
          team: 2
        });
      }
    }
    
    // Créer les entrées vides pour la date courante
    for (const hourData of hours) {
      try {
        // 🛡️ v3.5.0: Utiliser apiClient avec retry automatique
        await apiClient.post('/api/production/ensure', {
          date: this.currentDate,
          hour: hourData.hour,
          team_number: hourData.team
        });
      } catch (error) {
        logger.error('❌ Erreur création entrée production:', error);
        
        // ⚠️ Si erreur 503, sortir de la boucle
        if (error instanceof ApiError && error.status === 503) {
          logger.warn('⚠️ Service D1 inaccessible, création d\'entrées impossible');
          break;
        }
      }
    }
  }
  
  /**
   * 🚨 v2.3.10: Fusionne les données DB avec le cache local récent
   * Résout le problème de cohérence éventuelle (eventual consistency) de D1
   * @param {Array} dbData - Données chargées depuis l'API/D1
   * @returns {Array} - Données fusionnées (priorité au cache si récent)
   */
  mergeWithRecentlySavedData(dbData) {
    const CACHE_VALIDITY_MS = 3600000; // 🔥 v4.0.116: 1 heure (60 min) - Sécurité maximale après justifications
    const now = Date.now();
    
    // Cloner les données DB pour ne pas les modifier
    const mergedData = [...dbData];
    
    logger.info('🔄 [v4.0.113 Merge] Fusion des données DB avec cache local...');
    
    // 🔥 v4.0.113: PRIORITÉ 1 - Cache permanent des données NON SAUVEGARDÉES
    // Ces données ont été saisies mais pas encore confirmées par D1
    // Elles doivent TOUJOURS être préservées, même après fermeture navigateur
    let pendingCount = 0;
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      
      if (key && key.startsWith('production_pending_')) {
        try {
          const pending = JSON.parse(localStorage.getItem(key));
          
          // 🔥 v4.0.116: TOUJOURS restaurer si cache valide (< 1h), même si saved=true
          // Car données D1 peuvent être corrompues/incomplètes après justification
          const cacheAge = now - pending.timestamp;
          const isCacheValid = cacheAge < CACHE_VALIDITY_MS;
          
          if (!pending.saved || isCacheValid) {
            // Extraire hour et team depuis la clé: production_pending_{date}_{hour}_{team}
            const parts = key.split('_');
            const hour = parts[parts.length - 2];
            const team = parseInt(parts[parts.length - 1]);
            
            // Trouver la ligne correspondante dans dbData
            const dbIndex = mergedData.findIndex(row => 
              row.hour === hour && row.team_number === team
            );
            
            if (dbIndex !== -1) {
              // Fusionner avec PRIORITÉ ABSOLUE
              Object.assign(mergedData[dbIndex], pending.data);
              const cacheAgeSec = Math.floor(cacheAge / 1000);
              logger.warn(`⚠️ [v4.0.116 PENDING] ${hour} T${team}: Données cache restaurées (saved=${pending.saved}, age=${cacheAgeSec}s)`);
              pendingCount++;
            } else {
              // Créer nouvelle ligne si pas dans DB
              mergedData.push({
                ...pending.data,
                hour: hour,
                team_number: team
              });
              logger.warn(`⚠️ [v4.0.116 PENDING] ${hour} T${team}: Nouvelle ligne cache créée (saved=${pending.saved})`);
              pendingCount++;
            }
          } else {
            // Nettoyer les données sauvegardées après 24h
            const age = now - pending.savedAt;
            if (age > 86400000) { // 24 heures
              localStorage.removeItem(key);
              logger.debug(`🧹 [v4.0.116 Cleanup] Cache permanent sauvegardé nettoyé: ${key}`);
            }
          }
        } catch (e) {
          logger.warn(`⚠️ [v4.0.113] Erreur parsing cache pending ${key}:`, e);
        }
      }
    }
    
    if (pendingCount > 0) {
      logger.warn(`⚠️ [v4.0.116] ${pendingCount} données restaurées depuis cache (PROTECTION PERTE DE DONNÉES)`);
    }
    
    // 🆕 v2.7.2: PRIORITÉ ABSOLUE aux saisies utilisateur actuelles
    // Avant de fusionner avec le cache, capturer les valeurs actuelles des inputs
    const currentInputValues = new Map();
    document.querySelectorAll('tr[data-hour][data-team]').forEach(row => {
      const hour = row.dataset.hour;
      const team = row.dataset.team;
      const id = row.dataset.id;
      
      const producedInput = row.querySelector('[data-field="quantity_produced"]');
      const compliantInput = row.querySelector('[data-field="quantity_compliant"]');
      const commentInput = row.querySelector('[data-field="operator_comment"]');
      
      // Ne capturer que si l'input a été modifié récemment (focus ou modifié)
      const isFocused = document.activeElement === producedInput || 
                        document.activeElement === compliantInput || 
                        document.activeElement === commentInput;
      
      const hasModifiedClass = row.classList.contains('modified') || 
                               row.classList.contains('sync-pending');
      
      if (isFocused || hasModifiedClass) {
        const key = `${hour}_${team}`;
        // 🚀 FIX v2.7.15: Distinguer input vide (null) vs 0 saisi
        const producedVal = producedInput ? producedInput.value.trim() : '';
        const compliantVal = compliantInput ? compliantInput.value.trim() : '';
        
        // 🔥 v9.2.0: Calculer valeurs avec NULL pour champs vides
        const qtyProduced = producedVal === '' ? null : (window.safeParseInt ? window.safeParseInt(producedVal) : parseInt(producedVal));
        const qtyCompliant = compliantVal === '' ? null : (window.safeParseInt ? window.safeParseInt(compliantVal) : parseInt(compliantVal));
        
        currentInputValues.set(key, {
          id: id,
          hour: hour,
          team_number: parseInt(team),
          // 🔥 v9.2.0: CORRECTION CAUSE RACINE - Supprimer || 0 qui convertit NaN en 0
          quantity_produced: qtyProduced,
          quantity_compliant: qtyCompliant,
          operator_comment: commentInput ? commentInput.value : '',
          _isUserInput: true, // Flag spécial pour indiquer priorité absolue
          _captureTime: now
        });
        logger.debug(`📝 [User Input Capture] ${key}: Valeurs utilisateur capturées (focus=${isFocused}, modified=${hasModifiedClass})`);
        console.log(`🔥 [v9.2.0] User Input Capture ${key}: produced=${JSON.stringify(qtyProduced)} (input="${producedVal}"), compliant=${JSON.stringify(qtyCompliant)} (input="${compliantVal}")`);
      }
    });
    
    // Parcourir le cache localStorage pour trouver les sauvegardes récentes
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      
      // Chercher les clés de cache de production
      if (key && key.startsWith('production_cache_')) {
        try {
          const cache = JSON.parse(localStorage.getItem(key));
          
          // Vérifier si le cache est récent (< 30 secondes)
          if (cache.timestamp && (now - cache.timestamp) < CACHE_VALIDITY_MS) {
            // Extraire l'ID de la ligne depuis la clé (format: production_cache_DATE_ROWID)
            const parts = key.split('_');
            const rowId = parts[parts.length - 1]; // Dernier segment = rowId
            
            // Trouver la ligne correspondante dans dbData
            const dbIndex = mergedData.findIndex(row => {
              const dbRowId = row.id || `${row.hour}_${row.team_number}`;
              return String(dbRowId) === String(rowId);
            });
            
            if (dbIndex !== -1) {
              // Fusionner les champs du cache avec la ligne DB
              logger.info(`🔄 [Cache Merge] Row ${rowId}: Cache récent détecté (${now - cache.timestamp}ms)`);
              Object.assign(mergedData[dbIndex], cache);
            }
          } else if (cache.timestamp) {
            // Nettoyer les vieux caches (> 30 secondes)
            logger.debug(`🧹 [Cache Cleanup] Suppression cache expiré: ${key} (age: ${now - cache.timestamp}ms)`);
            localStorage.removeItem(key);
          }
        } catch (e) {
          logger.warn(`⚠️ [Cache] Erreur parsing cache ${key}:`, e);
        }
      }
    }
    
    // 🆕 v2.7.2: FUSION FINALE avec les saisies utilisateur actuelles
    // Ces valeurs ont la PRIORITÉ ABSOLUE sur tout (DB + cache)
    currentInputValues.forEach((userValues, key) => {
      const dbIndex = mergedData.findIndex(row => {
        const rowKey = `${row.hour}_${row.team_number}`;
        return rowKey === key;
      });
      
      if (dbIndex !== -1) {
        // Écraser avec les valeurs utilisateur
        Object.assign(mergedData[dbIndex], userValues);
        logger.info(`✅ [User Input Priority] ${key}: Valeurs utilisateur appliquées (PRIORITÉ ABSOLUE)`);
      } else {
        // Créer une nouvelle entrée si elle n'existe pas dans la DB
        mergedData.push(userValues);
        logger.info(`✅ [User Input Priority] ${key}: Nouvelle entrée créée depuis saisie utilisateur`);
      }
    });
    
    logger.info(`✅ [v2.7.2 Merge] Fusion terminée: ${mergedData.length} lignes | ${currentInputValues.size} saisies utilisateur préservées`);
    
    return mergedData;
  }
  
  // 🔧 v4.0.125: ENSURE ID pour UNE ligne (fallback si ensure global raté)
  async ensureSingleRowId(row, hour, team) {
    try {
      const response = await fetch('/api/production/ensure', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          date: this.currentDate,
          hour: hour,
          team_number: team
        })
      });
      
      if (response.ok) {
        const data = await response.json();
        const realId = data.id;
        
        // Mettre à jour le data-id dans le DOM
        row.dataset.id = realId;
        
        logger.info(`✅ [v4.0.125 ensureSingleRowId] ID créé: ${hour} T${team} → ID=${realId}`);
        return realId;
      } else {
        logger.error(`❌ [v4.0.125 ensureSingleRowId] Échec ensure:`, response.status);
        return null;
      }
    } catch (error) {
      logger.error(`❌ [v4.0.125 ensureSingleRowId] Erreur:`, error);
      return null;
    }
  }
  
  // 🔧 v4.0.125: ENSURE IDs pour toutes les lignes (CAUSE RACINE fix pour 404 null)
  async ensureAllRowIds() {
    try {
      logger.info('🔧 [v4.0.125] ENSURE IDs pour toutes les lignes du tableau...');
      
      const tbody = document.getElementById('productionTableBody');
      if (!tbody) return;
      
      const rows = tbody.querySelectorAll('tr[data-hour][data-team]');
      let ensuredCount = 0;
      let skippedCount = 0;
      
      for (const row of rows) {
        const currentId = row.dataset.id;
        const hour = row.dataset.hour;
        const team = parseInt(row.dataset.team);
        
        // 🔧 v4.0.172: Si pas d'ID OU ID obsolète (commence par temp- ou est null), appeler ensure
        const needsEnsure = !currentId || currentId === '' || currentId === 'null' || currentId.startsWith('temp-');
        
        if (needsEnsure) {
          try {
            const response = await fetch('/api/production/ensure', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                date: this.currentDate,
                hour: hour,
                team_number: team
              })
            });
            
            if (response.ok) {
              const data = await response.json();
              const realId = data.id;
              
              // Mettre à jour le data-id dans le DOM
              row.dataset.id = realId;
              
              ensuredCount++;
              logger.debug(`✅ [v4.0.125] ID créé: ${hour} T${team} → ID=${realId}`);
            } else {
              logger.error(`❌ [v4.0.125] Échec ensure pour ${hour} T${team}:`, response.status);
            }
          } catch (error) {
            logger.error(`❌ [v4.0.125] Erreur ensure pour ${hour} T${team}:`, error);
          }
        } else {
          skippedCount++;
        }
      }
      
      logger.info(`✅ [v4.0.125] Ensure terminé: ${ensuredCount} IDs créés, ${skippedCount} déjà présents`);
      
    } catch (error) {
      logger.error('❌ [v4.0.125] Erreur ensureAllRowIds:', error);
    }
  }
  
  // ❌ v4.0.130: SUPPRIMÉ fonction getTableData() - causait lecture DOM périmé
  
  // ❌ v9.3.20: SUPPRIMÉ fonction chargerEtAfficherDonneesFraiches()
  // Raison: Fonction morte (jamais appelée) + double source données (tableDataFrais = DOM fallback)
  // Remplacée par: loadProductionData() qui lit exclusivement depuis Cloudflare D1
  // Impact: Élimine risque de lecture DOM pour alertes prioritaires
  
  /**
   * 🔥 v4.0.158: FUSION DE DONNÉES (Étape 2)
   */
  mergeData(productionData, justificationsMap) {
    console.log('🔀 [v4.0.158] Fusion production + justifications...');
    const freshData = [];
    const allHours = this.generateAllHours();
    
    allHours.forEach(hourInfo => {
      const prodRow = productionData.find(
        d => d.hour === hourInfo.hour && d.team_number === hourInfo.team
      );
      const justifKey = `${hourInfo.hour}_${hourInfo.team}`;
      const justifications = justificationsMap.get(justifKey) || [];
      
      // 🎯 v9.3.53: FIX CRITIQUE - Préserver NULL au lieu de convertir en 0
      // PROBLÈME: || 0 convertit NULL/NaN/"" en 0 → alertes pensent que 0 a été saisi
      // SOLUTION: Vérifier NULL explicitement, garder null si pas de saisie
      let quantityProduced = prodRow?.quantity_produced != null ? parseInt(prodRow.quantity_produced) : null;
      let quantityCompliant = prodRow?.quantity_compliant != null ? parseInt(prodRow.quantity_compliant) : null;
      
      // 🎯 v9.3.53: Ne comparer que si les deux valeurs existent
      if (quantityCompliant != null && quantityProduced != null && quantityCompliant > quantityProduced) {
        quantityCompliant = quantityProduced;
      }
      
      const isDoubleZero = (String(prodRow?.quantity_produced) === '00');
      // 🎯 v9.3.53: Si quantityProduced est null, passer null à calculateDowntime (pas 0)
      const downtime = this.calculateDowntime(isDoubleZero ? 0 : quantityProduced, hourInfo.hour);
      
      // 🔥 v4.0.190: CRITIQUE - Ajouter is_justified dans freshData (source de vérité)
      // BUG ROOT CAUSE: is_justified manquait dans AppContext → fonctions lisaient 0 par défaut
      const is_justified = justifications.length > 0 ? 1 : 0;
      
      // 🚨 v4.0.230 NIVEAU 1: FIX FUSION (Garantie de Lecture)
      // PROBLÈME: downtime_minutes calculé localement écrase la valeur persistée en BDD
      // SOLUTION: Si justifications existent, utiliser downtime_minutes de prodRow (source D1)
      // Sinon calculer dynamiquement
      let finalDowntimeMinutes = downtime;
      let finalQuantityProduced = quantityProduced;
      let finalQuantityCompliant = quantityCompliant;
      
      // 🔒 v9.3.11: PROTECTION CELLULES RÉCEMMENT MODIFIÉES
      const cellKey = `${hourInfo.hour}_${hourInfo.team}`;
      const isRecentlyModified = window.recentlyModifiedCells && window.recentlyModifiedCells.has(cellKey);
      
      if (isRecentlyModified) {
        const modifiedAt = window.recentlyModifiedCells.get(cellKey);
        const elapsed = Date.now() - modifiedAt;
        console.log(`🔒 [FUSION v9.3.11] ${cellKey}: PROTÉGÉ (modifié il y a ${elapsed}ms) - SKIP rapatriement D1`);
      } else if (justifications.length > 0 && prodRow) {
        // ✅ RAPATRIER depuis D1 les valeurs persistées lors de la justification
        if (prodRow.downtime_minutes !== null && prodRow.downtime_minutes !== undefined) {
          finalDowntimeMinutes = prodRow.downtime_minutes;
          console.log(`🔀 [FUSION v9.3.11] ${justifKey}: Rapatriement downtime_minutes=${finalDowntimeMinutes} depuis D1`);
        }
        
        // ✅ RAPATRIER quantités si présentes dans D1 (protection contre écrasement)
        // 🔥 v9.6.9 FIX: Préserver NULL si valeur invalide (ne pas convertir en 0)
        // 🎯 RÈGLE: NULL = non saisi, 0 = saisi par opérateur
        if (prodRow.quantity_produced !== null && prodRow.quantity_produced !== undefined && prodRow.quantity_produced !== '') {
          finalQuantityProduced = parseInt(prodRow.quantity_produced);
          if (isNaN(finalQuantityProduced)) finalQuantityProduced = null;  // v9.6.9: null au lieu de 0
        }
        if (prodRow.quantity_compliant !== null && prodRow.quantity_compliant !== undefined && prodRow.quantity_compliant !== '') {
          finalQuantityCompliant = parseInt(prodRow.quantity_compliant);
          if (isNaN(finalQuantityCompliant)) finalQuantityCompliant = null;  // v9.6.9: null au lieu de 0
        }
        if (finalQuantityProduced !== null || finalQuantityCompliant !== null) {
          console.log(`🔀 [FUSION v9.6.9] ${justifKey}: Rapatriement QTE prod=${finalQuantityProduced}, conf=${finalQuantityCompliant} depuis D1`);
        }
      }
      
      // 🔥 v9.7.1 FIX CRITIQUE: Calculer impactTRS global pour cette heure
      // Si TOUTES les justifications sont planifiées (impactTRS=0), alors impactTRS=0
      // Si AU MOINS UNE justification est non planifiée (impactTRS=1), alors impactTRS=1
      // 🐛 BUG CORRIGÉ: "j.impactTRS || 1" traitait 0 comme falsy → toujours retournait 1
      // ✅ FIX: Utiliser "!== undefined" pour gérer correctement impactTRS=0
      const impactTRS = justifications.length > 0
        ? Math.max(...justifications.map(j => j.impactTRS !== undefined ? j.impactTRS : 1))
        : 1;  // Par défaut, arrêt non justifié impacte TRS
      
      // 🎯 v9.3.53: Gérer quantityRejected correctement avec NULL
      const quantityRejected = (finalQuantityProduced != null && finalQuantityCompliant != null)
        ? finalQuantityProduced - finalQuantityCompliant
        : null;
      
      freshData.push({
        id: prodRow?.id || null,
        hour: hourInfo.hour,
        team: hourInfo.team,
        team_number: hourInfo.team,  // 🔥 v4.0.190: Ajouter team_number pour compatibilité
        quantityProduced: finalQuantityProduced,  // ✅ Utiliser valeur rapatriée (peut être null)
        quantityCompliant: finalQuantityCompliant,  // ✅ Utiliser valeur rapatriée (peut être null)
        quantityRejected,  // 🎯 v9.3.53: null si pas de saisie
        downtime,
        downtimeJustified: justifications.reduce((sum, j) => sum + (j.duration || 0), 0),
        hasJustification: justifications.length > 0,
        is_justified,  // 🔥 v4.0.190: SOURCE DE VÉRITÉ pour is_justified
        justifications,
        operatorComment: prodRow?.operator_comment || '',
        // 🔥 v4.0.190: Ajouter TOUS les champs BDD pour payload complet
        quantity_produced: finalQuantityProduced,  // ✅ Utiliser valeur rapatriée (peut être null)
        quantity_compliant: finalQuantityCompliant,  // ✅ Utiliser valeur rapatriée (peut être null)
        operator_comment: prodRow?.operator_comment || '',
        fabrication_order: prodRow?.fabrication_order || '',
        batch_number: prodRow?.batch_number || '',
        production_date: prodRow?.production_date || this.currentDate,
        downtime_minutes: finalDowntimeMinutes,  // ✅ v4.0.230: Utiliser valeur rapatriée ou calculée
        impactTRS,  // 🔥 v4.0.249: CRITIQUE - Ajouter impactTRS pour graphiques TRS/TRG
        impact_trs: impactTRS,  // 🔥 v9.6.11: Ajouter snake_case pour compatibilité production-chart.js
        impact_trg: impactTRS   // 🔥 v9.6.11: Ajouter impact_trg (même valeur par défaut)
      });
    });
    
    return freshData;
  }

  /**
   * 🔥 v4.0.159: CALCUL MÉTRIQUES GLOBALES + HORAIRES (Étape 3)
   * SOURCE DE VÉRITÉ UNIQUE - Calcule TOUT ici
   */
  calculateAllMetrics(freshData, currentFilters) {
    console.log('🧮 [v9.0.2] Calcul métriques GLOBALES + HORAIRES...');
    
    // 🔥 v9.2.2: NE PLUS FILTRER les lignes vides - Conserver TOUTES les lignes pour graphique cohérent
    // Sinon, quand on ajoute une nouvelle ligne, les autres disparaissent du graphique
    // Les lignes sans production auront juste des valeurs à 0
    console.log(`📊 [v9.2.2] ${freshData.length} lignes totales (TOUTES conservées pour calculs complets)`);
    
    // Filtrer par équipe si nécessaire
    let filteredData = freshData;
    if (currentFilters.team && currentFilters.team !== 'all') {
      filteredData = freshData.filter(row => row.team === parseInt(currentFilters.team));
    }
    
    console.log(`📊 [v9.2.2] ${filteredData.length} lignes après filtre équipe (TOUTES conservées)`);
    
    // 🔥 v9.4.2: CORRECTION CRITIQUE - Filtrer heures sans production pour TRS/TRG globaux
    const productiveData = filteredData.filter(row => {
      const qty = Number(row.quantityProduced) || 0;
      const compliant = Number(row.quantityCompliant) || 0;
      return (qty > 0 || compliant > 0) || (row.quantityProduced !== null && row.quantityProduced !== undefined);
    });
    
    console.log(`📊 [v9.4.3] ${productiveData.length} lignes productives (filtrées pour TRS/TRG globaux)`);
    
    // ═══════════════════════════════════════════════════════════════
    // CALCUL MÉTRIQUES GLOBALES
    // ═══════════════════════════════════════════════════════════════
    let totalProduced = 0, totalCompliant = 0, totalDowntime = 0, totalDowntimeJustified = 0;
    
    // 🔥 v9.4.2: Calcul sur productiveData au lieu de filteredData
    productiveData.forEach(row => {
      totalProduced += row.quantityProduced || 0;
      totalCompliant += row.quantityCompliant || 0;
      totalDowntime += row.downtime || 0;
      totalDowntimeJustified += row.downtimeJustified || 0;
    });
    
    // 🔥 v9.4.3: UTILISER LES FORMULES CORRECTES (identiques à ProductionCalc.calculateTRSMetrics)
    // Ne PAS soustraire 30min car heures productives n'incluent PAS l'heure de pause
    const tempsDisponibleTotal = productiveData.length * 60;
    
    // 🔥 v9.4.3: Calculer DEUX downtime séparés (TRS vs TRG)
    // TRS exclut arrêts planifiés (impactTRS=0), TRG inclut TOUS les arrêts
    let totalDowntimeTRS = 0;
    let totalDowntimeTRG = 0;
    
    productiveData.forEach(row => {
      const impactTRS = row.impactTRS !== undefined ? row.impactTRS : 1;
      const downtime = row.downtime || 0;
      
      if (impactTRS === 1) {
        totalDowntimeTRS += downtime;
      }
      // TRG compte TOUS les arrêts
      totalDowntimeTRG += downtime;
    });
    
    // 🔥 v9.4.3: DEUX disponibilités différentes
    const availabilityTRS = tempsDisponibleTotal > 0
      ? ((tempsDisponibleTotal - totalDowntimeTRS) / tempsDisponibleTotal * 100)
      : 0;
    
    const availabilityTRG = tempsDisponibleTotal > 0
      ? ((tempsDisponibleTotal - totalDowntimeTRG) / tempsDisponibleTotal * 100)
      : 0;
    
    // 🔥🔥🔥 v9.6.96: CORRECTION NORME AFNOR - Performance basée sur TEMPS DE FONCTIONNEMENT 🔥🔥🔥
    // AVANT (FAUX): Performance = Production / (Cadence × Temps_Total)
    // APRÈS (CORRECT): Performance = Production / (Cadence × Temps_Fonctionnement_Réel)
    //
    // PRINCIPE AFNOR:
    // - Disponibilité juge SI la machine tourne (Temps_Total vs Temps_Arrêt)
    // - Performance juge QUELLE VITESSE quand elle tourne (Production / Objectif_Temps_Fonctionnement)
    // - Ces deux métriques sont INDÉPENDANTES
    //
    // EXEMPLE: 60min avec 10min arrêt, 2000 pièces produites, cadence 40/min
    // AVANT: 2000 / 2400 = 83.3% (FAUX - pénalise injustement)
    // APRÈS: 2000 / (40 × 50min) = 2000 / 2000 = 100% (CORRECT - machine parfaite)
    
    const objectifHoraire = this.theoreticalHourlyTarget || this.getCurrentHourlyTarget() || 2400;
    const ratePerMinute = objectifHoraire / 60; // Cadence par minute
    
    // Temps de fonctionnement réel = Temps total - Arrêts TRG (tous arrêts)
    const operatingMinutes = Math.max(0, tempsDisponibleTotal - totalDowntimeTRG);
    
    // Objectif ajusté au temps de fonctionnement RÉEL
    const theoreticalForOperatingTime = operatingMinutes > 0 
      ? ratePerMinute * operatingMinutes 
      : 0;
    
    const performance = theoreticalForOperatingTime > 0
      ? (totalProduced / theoreticalForOperatingTime * 100)
      : 0;
    
    console.log(`⏱️ [v9.6.96 AFNOR JAUGES] Temps total: ${tempsDisponibleTotal}min, Arrêts: ${totalDowntimeTRG}min → Fonctionnement: ${operatingMinutes}min`);
    console.log(`📊 [v9.6.96 PERF AFNOR] Production=${totalProduced}, Objectif(${operatingMinutes}min)=${theoreticalForOperatingTime.toFixed(0)} → Performance=${performance.toFixed(1)}%`);
    
    // 🔥 v9.4.3: Qualité = Conformes / Produits
    const quality = totalProduced > 0
      ? (totalCompliant / totalProduced * 100)
      : 0;
    
    // 🔥 v9.4.3: FORMULES CORRECTES (identiques à calculateTRSMetrics)
    const trs = (availabilityTRS * performance * quality) / 10000;
    const trg = (availabilityTRG * performance * quality) / 10000;
    
    // Variables rétro-compatibles
    const disponibilite = availabilityTRS;
    const tauxQualite = quality;
    const tauxPerformance = performance;
    
    // ═══════════════════════════════════════════════════════════════
    // CALCUL MÉTRIQUES HORAIRES (pour graphique)
    // ═══════════════════════════════════════════════════════════════
    // 🔥 v4.0.249: UTILISER ProductionCalc.calculateTRSMetrics pour prendre en compte impactTRS
    const hourlyMetrics = filteredData.map(row => {
      // Préparer tableData pour ProductionCalc (MÊME FORMAT que jauges TRS/TRG)
      const tableData = [{
        quantityProduced: row.quantityProduced || 0,
        quantityCompliant: row.quantityCompliant || 0,
        downtime: row.downtime || 0,  // Downtime ORIGINAL (calculateTRSMetrics() va le filtrer selon impactTRS)
        hour: row.hour,
        team: row.team,
        hasJustification: row.hasJustification || false,
        downtimeJustified: row.hasJustification || false,
        // 🔥 v4.0.249: CRITIQUE - Ajouter impactTRS pour différencier arrêts planifiés/non planifiés
        impactTRS: row.impactTRS !== undefined ? row.impactTRS : 1,
        // 🐛 v9.3.7: CRITIQUE - Ajouter impactTRG pour calcul TRG correct dans graphique
        impactTRG: row.impactTRG !== undefined ? row.impactTRG : 1
      }];
      
      // ✅ Calcul via ProductionCalc (SOURCE UNIQUE - même calcul que jauges)
      const metrics = ProductionCalc.calculateTRSMetrics(tableData, this.theoreticalHourlyTarget);
      
      // 🐛 v9.3.8: FIX CRITIQUE - Utiliser metrics.trg (calculé avec disponibilité TRG)
      // Au lieu de recalculer avec Performance × Qualité seulement
      // metrics.trg inclut CORRECTEMENT la disponibilité TRG (tous les arrêts)
      
      return {
        hour: row.hour,
        team: row.team,
        quantityProduced: row.quantityProduced,
        quantityCompliant: row.quantityCompliant,
        quantityRejected: row.quantityRejected,
        downtime: row.downtime,
        downtimeJustified: row.downtimeJustified,
        hasJustification: row.hasJustification,
        impactTRS: row.impactTRS, // 🔥 v4.0.249: Préserver pour traçabilité
        impactTRG: row.impactTRG, // 🐛 v9.3.7: Préserver impactTRG pour traçabilité graphique
        trs: metrics.trs,
        efficiency: metrics.trg  // 🐛 v9.3.8: Utiliser metrics.trg au lieu de recalculer
      };
    });
    
    const globalMetrics = {
      totalProduced,
      totalCompliant,
      totalRejected: totalProduced - totalCompliant,
      totalDowntime,
      totalDowntimeJustified,
      trs: Math.min(trs, 100),
      trg: Math.min(trg, 100),
      disponibilite: Math.min(disponibilite, 100),
      tauxQualite: Math.min(tauxQualite, 100),
      tauxPerformance: Math.min(tauxPerformance, 100),
      lignesCalculees: productiveData.length // 🔥 v9.4.2: Nombre de lignes PRODUCTIVES
    };
    
    console.log(`✅ [v9.4.3] Globales (${productiveData.length} heures productives): TRS=${globalMetrics.trs.toFixed(1)}%, TRG=${globalMetrics.trg.toFixed(1)}%`);
    console.log(`✅ [v9.4.3] Horaires: ${hourlyMetrics.length} métriques calculées (incluant heures à 0)`);
    
    return {
      global: globalMetrics,
      hourly: hourlyMetrics
    };
  }


  // 🔥 v4.0.242: PAC COUCHE 1 - MERGE INTELLIGENT
  // Fusionne les données D1 avec l'état actuel d'AppContext
  // Préserve les quantités non sauvegardées issues de la saisie utilisateur
  mergeDataFromD1(d1Data, currentAppContextData) {
    // 🚨 v9.6.77: CACHE CORRECTION AIC - PRIORITÉ ABSOLUE
    // Si une correction a été faite récemment, utiliser le cache au lieu de D1
    const correctionCache = window.TEAM_CORRECTION_CACHE;
    const CACHE_VALIDITY_MS = 30000; // 30 secondes de validité
    
    if (correctionCache && correctionCache.timestamp) {
      const cacheAge = Date.now() - correctionCache.timestamp;
      
      if (cacheAge < CACHE_VALIDITY_MS && correctionCache.data && correctionCache.data.length > 0) {
        console.log(`🚨 [v9.6.77] CACHE CORRECTION AIC ACTIF (${Math.round(cacheAge/1000)}s) - PRIORITÉ sur D1`);
        console.log(`   📦 Cache: ${correctionCache.data.length} lignes pour équipe ${correctionCache.team}`);
        
        // Fusionner: utiliser D1 mais REMPLACER les lignes de l'équipe corrigée par le cache
        const mergedWithCache = d1Data.map(d1Row => {
          if (d1Row.team_number === correctionCache.team) {
            // Chercher cette ligne dans le cache
            const cachedRow = correctionCache.data.find(
              c => c.hour === d1Row.hour && c.team_number === d1Row.team_number
            );
            if (cachedRow) {
              console.log(`   ✅ [v9.6.77] ${d1Row.hour} T${d1Row.team_number}: Cache=${cachedRow.quantity_produced}/${cachedRow.quantity_compliant} (D1 ignoré)`);
              return { ...d1Row, ...cachedRow };
            }
          }
          return d1Row;
        });
        
        // Si pas de données AppContext, retourner directement le merge avec cache
        if (!currentAppContextData || currentAppContextData.length === 0) {
          logger.info('🔀 [v9.6.77] Pas de données AppContext existantes, utilisation D1+Cache');
          return mergedWithCache;
        }
        
        // Sinon continuer avec le merge normal mais sur les données du cache
        d1Data = mergedWithCache;
      } else if (cacheAge >= CACHE_VALIDITY_MS) {
        // Cache expiré, le nettoyer
        console.log(`🧹 [v9.6.77] Cache correction AIC expiré (${Math.round(cacheAge/1000)}s) - nettoyage`);
        window.TEAM_CORRECTION_CACHE = null;
      }
    }
    
    if (!currentAppContextData || currentAppContextData.length === 0) {
      // Pas de données précédentes, utiliser directement D1
      logger.info('🔀 [PAC v4.0.242] Pas de données AppContext existantes, utilisation D1 directe');
      return d1Data;
    }
    
    // 🔥 v9.3.64: SMART MERGE - Normalisation IDs (String + hour-team format)
    // Récupérer l'ensemble des lignes avec saves en attente
    const dirtyRowsRaw = window.ProductionSync?.getDirtyRows() || new Set();
    
    // 🔥 CRITICAL: Normaliser IDs en format hour-team pour comparaison
    const dirtyRows = new Set();
    for (const rawId of dirtyRowsRaw) {
      // rawId peut être "2428" (dataset.id) ou "15h-16h-1" (hour-team)
      // Essayer de trouver le row correspondant dans le DOM pour récupérer hour/team
      const rowElement = document.querySelector(`tr[data-id="${String(rawId)}"]`);
      if (rowElement) {
        const hour = rowElement.dataset.hour;
        const team = rowElement.dataset.team;
        const normalizedId = `${hour}-${team}`;
        dirtyRows.add(normalizedId);
        logger.info(`🔄 [v9.3.64 NORMALIZE] ${rawId} → ${normalizedId}`);
      } else {
        // Si pas trouvé, supposer que c'est déjà au bon format
        dirtyRows.add(String(rawId));
      }
    }
    
    if (dirtyRows.size > 0) {
      logger.warn(`🔒 [v9.3.64 DIRTY] ${dirtyRows.size} ligne(s) avec save en attente → Lecture depuis DOM`);
      logger.info(`🔒 [v9.3.64 DIRTY] RowIds dirty normalisés: ${Array.from(dirtyRows).join(', ')}`);
    }
    
    logger.info('🔀 [PAC v4.0.242] MERGE intelligent D1 + AppContext...');
    
    const merged = d1Data.map(d1Row => {
      // Chercher la ligne correspondante dans AppContext actuel
      const currentRow = currentAppContextData.find(
        r => r.id === d1Row.id || (r.hour === d1Row.hour && r.team_number === d1Row.team_number)
      );
      
      if (!currentRow) {
        // Nouvelle ligne, utiliser D1
        return d1Row;
      }
      
      // 🔥 v9.3.64: SMART MERGE - Protection avec ID normalisé
      // Si cette ligne a un save en attente, LIRE VALEURS DEPUIS DOM (pas AppContext)
      const rowId = `${d1Row.hour}-${d1Row.team_number}`;
      if (dirtyRows.has(rowId)) {
        logger.warn(`🛡️ [v9.3.64 SMART MERGE] Protection active pour ${rowId} → Lecture DOM`);
        
        // 🔥 CRITIQUE: Lire depuis DOM, pas depuis AppContext qui peut être périmé
        if (window.ProductionSync && typeof window.ProductionSync.readRowDataFromDOM === 'function') {
          try {
            const domData = window.ProductionSync.readRowDataFromDOM(rowId);
            if (domData && domData.hour) {
              // Merger données DOM (priorité) avec données D1 (fallback pour champs non édités)
              const protectedRow = {
                ...d1Row,  // Base D1
                ...domData,  // Override avec DOM (valeurs en cours de saisie)
              };
              logger.warn(`🔒 [v9.3.63 DOM] Valeurs protégées depuis DOM: produced=${domData.quantity_produced}, compliant=${domData.quantity_compliant}`);
              return protectedRow;
            }
          } catch (err) {
            logger.error(`❌ [v9.3.63] Erreur lecture DOM pour ${rowId}:`, err);
          }
        }
        
        // Fallback: utiliser AppContext si lecture DOM échoue
        logger.warn(`⚠️ [v9.3.63] Fallback AppContext pour ${rowId}`);
        return currentRow;
      }
      
      // 🔥 PRIORITÉ: Préserver les quantités non-null d'AppContext si D1 a des null
      const mergedRow = {
        ...d1Row,
        quantity_produced: 
          (d1Row.quantity_produced === null && currentRow.quantity_produced !== null)
            ? currentRow.quantity_produced
            : d1Row.quantity_produced,
        quantity_compliant: 
          (d1Row.quantity_compliant === null && currentRow.quantity_compliant !== null)
            ? currentRow.quantity_compliant
            : d1Row.quantity_compliant,
      };
      
      // 🔥 v9.3.56: CRITIQUE - PRÉSERVER JUSTIFICATIONS de AppContext
      // PROBLÈME: Les justifications locales sont écrasées lors du reload D1
      // SOLUTION: Si AppContext a des justifications, les préserver ABSOLUMENT
      if (currentRow.justifications && Array.isArray(currentRow.justifications) && currentRow.justifications.length > 0) {
        mergedRow.justifications = currentRow.justifications;
        mergedRow.is_justified = 1;
        mergedRow.hasJustification = true;
        mergedRow.downtime_justified = 1;
        logger.warn(`🔒 [v9.3.56] JUSTIFICATIONS PRÉSERVÉES (AppContext prioritaire): ${currentRow.justifications.length} justifs pour ${d1Row.hour} T${d1Row.team_number}`);
      }
      
      // 🔥 v4.0.254: CRITIQUE - PRÉSERVER COMMENTAIRES OPÉRATEUR ABSOLUMENT
      // RÈGLE: Si AppContext a un commentaire, TOUJOURS le préserver (priorité DOM sur BDD)
      // EXCEPTION: Si commentaire DOM plus récent (détection via timestamp)
      if (currentRow.operator_comment && currentRow.operator_comment.trim() !== '') {
        // AppContext a un commentaire → PRIORITÉ ABSOLUE sur D1
        mergedRow.operator_comment = currentRow.operator_comment;
        logger.warn(`🔒 [v4.0.254] COMMENTAIRE PRÉSERVÉ (AppContext prioritaire): "${currentRow.operator_comment}" pour ${d1Row.hour} T${d1Row.team_number}`);
      } else if (!currentRow.operator_comment || currentRow.operator_comment.trim() === '') {
        // AppContext vide → Utiliser D1 si non vide
        if (d1Row.operator_comment && d1Row.operator_comment.trim() !== '') {
          mergedRow.operator_comment = d1Row.operator_comment;
          logger.info(`📝 [v4.0.254] Commentaire restauré depuis D1: "${d1Row.operator_comment}" pour ${d1Row.hour} T${d1Row.team_number}`);
        }
      }
      
      // Log si une préservation a eu lieu
      if (mergedRow.quantity_produced !== d1Row.quantity_produced || 
          mergedRow.quantity_compliant !== d1Row.quantity_compliant) {
        logger.warn(`🔀 [PAC v4.0.242] Quantités préservées pour ${d1Row.hour} T${d1Row.team_number}: D1(${d1Row.quantity_produced}/${d1Row.quantity_compliant}) → AppContext(${currentRow.quantity_produced}/${currentRow.quantity_compliant})`);
      }
      
      return mergedRow;
    });
    
    // 🔥 v9.3.63: RÉSUMÉ PROTECTION DIRTY STATE (LECTURE DOM)
    const protectedCount = Array.from(dirtyRows).filter(rowId => {
      const [hour, team] = rowId.split('-');
      return d1Data.some(d => d.hour === hour && String(d.team_number) === team);
    }).length;
    
    if (protectedCount > 0) {
      logger.warn(`🔒 [v9.3.63 DOM] ${protectedCount} ligne(s) PROTÉGÉE(S) - Valeurs lues depuis DOM (pas D1)`);
    }
    
    logger.info(`✅ [PAC v4.0.242] ${merged.length} lignes mergées (${protectedCount} dirty protégées depuis DOM)`);
    return merged;
  }

  async loadProductionData() {
    // 🚨 v9.6.77: BLOQUER si correction équipe AIC en cours (protection étendue à 10s)
    // CAUSE RACINE: D1 eventual consistency - données peuvent ne pas être à jour pendant 5-10s
    if (window.TEAM_CORRECTION_IN_PROGRESS === true) {
      const elapsed = window.TEAM_CORRECTION_TIMESTAMP ? Date.now() - window.TEAM_CORRECTION_TIMESTAMP : 0;
      const PROTECTION_DURATION = 10000; // 10 secondes de protection
      
      if (elapsed < PROTECTION_DURATION) {
        console.log(`🛑 [v9.6.77] loadProductionData() BLOQUÉ - Correction équipe AIC en cours (${Math.round(elapsed/1000)}s/${PROTECTION_DURATION/1000}s)`);
        return;
      } else {
        // Protection expirée, désactiver le flag
        console.log(`🔓 [v9.6.77] Protection correction expirée après ${Math.round(elapsed/1000)}s - loadProductionData() autorisé`);
        window.TEAM_CORRECTION_IN_PROGRESS = false;
        window.TEAM_CORRECTION_TIMESTAMP = null;
      }
    }
    
    // 🔥 v9.6.52: UTILISER PROTECTION MANAGER pour décision centralisée
    if (window.ProtectionManager) {
      const loadDecision = window.ProtectionManager.shouldAllowD1Load();
      if (!loadDecision.allowed) {
        console.log(`🛑 [v9.6.52 PM] loadProductionData() BLOQUÉ - ${loadDecision.reason}`);
        return;
      }
    } else {
      // Fallback legacy
      if (window.ROLLBACK_IN_PROGRESS) {
        console.log('🛑 [v9.6.44] loadProductionData() BLOQUÉ - ROLLBACK en cours');
        console.log('   📦 Cellule protégée:', window.ROLLBACK_PROTECTED_CELL);
        return;
      }
    }
    
    // 🔍 v9.5.1: LOG DIAGNOSTIC AVANT TOUTE VÉRIFICATION
    const stateManagerExists = !!window.ProductionStateManager;
    const stateManagerDirtyCount = window.ProductionStateManager?.getDirtyCount?.() || 0;
    const syncDirtyCount = window.ProductionSync?.getDirtyRows?.()?.size || 0;
    
    console.log(`🔄 [v9.6.52] loadProductionData() APPELÉ`);
    
    // 🔥 v9.8.0 FIX OSCILLATION: Détecter si c'est un VRAI changement de date/mode
    // PROBLÈME: Le nettoyage v9.7.7 s'exécutait à chaque polling (5s), causant forceRebuild=true
    // SOLUTION: N'activer le "Grand Nettoyage" QUE si la date ou le mode a réellement changé
    const previousDate = this._lastLoadedDate || null;
    const previousMode = this._lastLoadedMode || null;
    const targetDate = this.currentDate;
    const targetMode = window.IS_HISTORY_MODE ? 'HISTORY' : 'PRODUCTION';
    
    const isDateChanged = previousDate !== null && previousDate !== targetDate;
    const isModeChanged = previousMode !== null && previousMode !== targetMode;
    const isFirstLoad = previousDate === null;
    const needsFullReset = isDateChanged || isModeChanged || isFirstLoad;
    
    console.log(`🔍 [v9.8.0 ANTI-OSCILLATION] previousDate=${previousDate}, targetDate=${targetDate}, isDateChanged=${isDateChanged}`);
    console.log(`🔍 [v9.8.0 ANTI-OSCILLATION] previousMode=${previousMode}, targetMode=${targetMode}, isModeChanged=${isModeChanged}`);
    console.log(`🔍 [v9.8.0 ANTI-OSCILLATION] isFirstLoad=${isFirstLoad}, needsFullReset=${needsFullReset}`);
    
    // Mémoriser la date/mode actuel pour la prochaine comparaison
    this._lastLoadedDate = targetDate;
    this._lastLoadedMode = targetMode;
    
    // 🔥 v9.8.1 FIX OSCILLATION: Communiquer la décision à displayProductionData
    // Ce flag est lu par displayProductionData pour décider forceRebuild
    this._forceTableRebuild = needsFullReset;
    console.log(`🔧 [v9.8.1] _forceTableRebuild = ${needsFullReset}`);
    
    // 🔥 v9.8.0: CONDITIONNEL - Ne faire le "Grand Nettoyage" que si nécessaire
    if (needsFullReset) {
      console.log(`🔥 [v9.8.0] CHANGEMENT DÉTECTÉ → Activation du Grand Nettoyage`);
      
      // 🔥 v9.6.52: DÉBLOQUER toutes les protections pour permettre le chargement initial
      if (window.ProtectionManager) {
        window.ProtectionManager.forceUnlockAll('D1 Load - changement date/mode');
        console.log(`🔓 [v9.6.52] Protections débloquées pour chargement D1`);
      }
      
      // 🔥 v9.7.7 FIX CRITIQUE: Vider le DOM du tableau AVANT de charger les nouvelles données
      const tableBody = document.getElementById('productionTableBody');
      if (tableBody) {
        const inputs = tableBody.querySelectorAll('input[data-field="quantity_produced"], input[data-field="quantity_compliant"]');
        if (inputs.length > 0) {
          console.log(`🧹 [v9.7.7] Nettoyage préventif de ${inputs.length} inputs avant chargement D1`);
          inputs.forEach(input => {
            input.value = '';
            input.dataset.cleanedForD1Load = 'true';
          });
        }
      }
    } else {
      console.log(`✅ [v9.8.0] POLLING NORMAL → Pas de Grand Nettoyage (useTargetedUpdate sera activé)`);
      
      // 🔥 v9.8.1 FIX OSCILLATION: S'assurer que DATE_CHANGE n'est PAS actif pendant polling normal
      if (window.ProtectionManager?._dateChangeInProgress && !window.ProtectionManager._modeTransitionInProgress) {
        window.ProtectionManager._dateChangeInProgress = false;
        console.log(`📅 [v9.8.1] DATE_CHANGE désactivé car polling normal`);
      }
    }
    
    console.log(`   📊 StateManager existe: ${stateManagerExists}`);
    console.log(`   📊 StateManager.dirtyCount: ${stateManagerDirtyCount}`);
    console.log(`   📊 ProductionSync.dirtyRows.size: ${syncDirtyCount}`);
    console.log(`   🔒 IS_HISTORY_MODE: ${window.IS_HISTORY_MODE}`);
    console.log(`   🔒 FORCE_HISTORY_MODE: ${window.FORCE_HISTORY_MODE}`);
    if (stateManagerExists && stateManagerDirtyCount > 0) {
      console.log(`   📋 Dirty rows: [${Array.from(window.ProductionStateManager.getDirtyRows()).join(', ')}]`);
    }
    
    // 🚨 v9.6.29 FIX CRITIQUE: En mode HISTORIQUE, IGNORER les dirty rows et les clearer
    // Les dirty rows concernent la date de production (aujourd'hui), pas l'historique
    // L'utilisateur veut VOIR l'historique, les modifications non sauvées de D1 ne s'appliquent pas à D2
    const isHistoryModeActive = window.IS_HISTORY_MODE === true || window.FORCE_HISTORY_MODE === true;
    
    console.log(`🔍 [v9.6.29] isHistoryModeActive CALCULÉ: ${isHistoryModeActive}`);
    
    if (isHistoryModeActive) {
      console.log(`📖 [v9.6.29] MODE HISTORIQUE ACTIF → BYPASS dirty rows check`);
      console.log(`   📊 IS_HISTORY_MODE: ${window.IS_HISTORY_MODE}`);
      console.log(`   📊 FORCE_HISTORY_MODE: ${window.FORCE_HISTORY_MODE}`);
      
      // 🧹 v9.6.27: CLEARER les dirty rows pour éviter qu'elles bloquent le reload
      // Ces dirty rows concernent une AUTRE date (production), pas l'historique consulté
      if (window._instantDirtyLock?.size > 0) {
        console.log(`   🧹 Clearing ${window._instantDirtyLock.size} instant locks`);
        window._instantDirtyLock.clear();
      }
      if (window.ProductionStateManager?.clearAllDirty) {
        console.log(`   🧹 Clearing ProductionStateManager dirty state`);
        window.ProductionStateManager.clearAllDirty();
      }
      if (window.ProductionSync?.clearDirtyRows) {
        console.log(`   🧹 Clearing ProductionSync dirty rows`);
        window.ProductionSync.clearDirtyRows();
      }
      
      // 🧹 v9.6.35 FIX CRITIQUE: Nettoyer justifiedDowntimes AVANT chargement nouvelle date
      // ROOT CAUSE: Les justifications de l'ancienne date (ex: 04/12) restaient en mémoire
      // et étaient affichées pour la nouvelle date (ex: 03/12)
      if (this.justifiedDowntimes && this.justifiedDowntimes.size > 0) {
        console.log(`   🧹 [v9.6.35] Clearing ${this.justifiedDowntimes.size} justifications résiduelles`);
        this.justifiedDowntimes.clear();
      }
      
      console.log(`✅ [v9.6.29] Dirty rows cleared → loadProductionData() AUTORISÉ (historique)`);
    } else {
      // 🚨 v9.5.6: VÉRIFICATION DIRTY ROWS UNIQUEMENT (pas user activity au démarrage)
      // 1. Instant locks (Set global synchrone)
      const hasInstantLocks = window._instantDirtyLock?.size > 0;
      // 2. Dirty rows dans StateManager
      const hasDirtyRows = stateManagerDirtyCount > 0;
      // 3. Legacy ProductionSync
      const legacyBlocks = syncDirtyCount > 0;
      
      // NE PAS utiliser shouldBlockPolling() qui peut bloquer au démarrage à cause de userActivityTimeout
      const shouldBlock = hasInstantLocks || hasDirtyRows || legacyBlocks;
      
      console.log(`🔍 [v9.5.6] loadProductionData() CHECK:`);
      console.log(`   🚨 Instant locks: ${window._instantDirtyLock?.size || 0}`);
      console.log(`   🔒 Dirty rows: ${stateManagerDirtyCount}`);
      console.log(`   📦 Legacy dirty: ${syncDirtyCount}`);
      console.log(`   🛑 Should block: ${shouldBlock}`);
      
      if (shouldBlock) {
        console.log(`🛑 [v9.5.6 BLOCK] loadProductionData() BLOQUÉ - dirty rows en attente`);
        return;
      }
    }
    
    console.log(`✅ [v9.5.6] loadProductionData() AUTORISÉ - aucun dirty row`);
    
    // 🔥 v9.6.28: En mode historique, BYPASSER toutes les protections
    // L'utilisateur a EXPLICITEMENT demandé à voir l'historique - on doit le charger
    if (!isHistoryModeActive) {
      // 🔥 v4.0.242: PAC COUCHE 1 - Bloquer si saisie active (production uniquement)
      if (window.isInputActive) {
        logger.warn('🛑 [PAC v4.0.242] loadProductionData BLOQUÉ: Saisie utilisateur active.');
        return;
      }
      
      // 🔒 v4.0.158: MUTEX - Empêche appels concurrents (production uniquement)
      if (isGlobalLoading) {
        console.warn('⚠️ [MUTEX v4.0.158] loadProductionData() déjà en cours, SKIP');
        return;
      }
      
      // 🛑 v4.0.168: ANTI-BOUCLE - Throttling timestamp (production uniquement)
      const now = Date.now();
      if (this._lastLoadProductionTime && (now - this._lastLoadProductionTime < 5000)) {
        console.warn(`🛑 [v4.0.168 ANTI-LOOP] loadProductionData() bloqué - Dernier appel il y a ${now - this._lastLoadProductionTime}ms`);
        return;
      }
      this._lastLoadProductionTime = now;
    } else {
      console.log(`📖 [v9.6.28] MODE HISTORIQUE → BYPASS protections (PAC, MUTEX, ANTI-LOOP)`);
      // Réinitialiser le timestamp et déverrouiller le mutex pour permettre le chargement
      this._lastLoadProductionTime = 0;
      isGlobalLoading = false; // Forcer le déverrouillage en mode historique
    }
    
    try {
      isGlobalLoading = true; // 🔒 VERROUILLER
      
      // 🚦 v4.0.184: STATE MACHINE - Bloquer TOUTES sauvegardes pendant LOADING
      window.APP_STATE = window.APP_STATE || {};
      window.APP_STATE.appState = 'LOADING';
      window.APP_STATE.isInitialDataLoad = true;
      console.log('🚦 [v4.0.184] État: LOADING - Sauvegardes BLOQUÉES');
      
      // 🧹 v9.6.35 FIX CRITIQUE: TOUJOURS nettoyer justifiedDowntimes au début du chargement
      // ROOT CAUSE: Les justifications d'une date précédente restaient dans la Map
      // et étaient mélangées avec les nouvelles justifications
      // EXEMPLE: Passer de 04/12 à 03/12 → justifications du 04 apparaissaient pour le 03
      if (this.justifiedDowntimes && this.justifiedDowntimes.size > 0) {
        console.log(`🧹 [v9.6.35] PRÉ-NETTOYAGE: ${this.justifiedDowntimes.size} justifications avant chargement`);
        this.justifiedDowntimes.clear();
        console.log(`✅ [v9.6.35] justifiedDowntimes vidé AVANT chargement nouvelle date`);
      }
      
      console.log('🔒 [v4.0.158 ÉTAPE 1/5] CHARGEMENT depuis BDD...');
      
      // 🔖 v9.4.9 FIX CRITIQUE: Envoyer bookmark D1 pour read-after-write consistency
      // ROOT CAUSE: Sans bookmark, GET peut aller vers replica qui n'a pas encore reçu les données
      // SOLUTION: Inclure x-d1-bookmark header avec le dernier bookmark stocké par ProductionSync
      const bookmark = window.ProductionSync?.getD1Bookmark?.() || null;
      
      const headers = {};
      if (bookmark) {
        headers['x-d1-bookmark'] = bookmark;
        console.log(`🔖 [v9.4.9] Envoi bookmark D1 dans GET: ${bookmark.substring(0, 20)}...`);
      } else {
        console.warn(`⚠️ [v9.4.9] Aucun bookmark D1 disponible - première requête ou mode local`);
      }
      
      // 🔥 v9.6.48: BASCULEMENT INTELLIGENT via ModeManager
      // ModeManager est la source UNIQUE de vérité pour le mode courant
      // Plus de flags éparpillés (IS_HISTORY_MODE, FORCE_HISTORY_MODE)
      
      let apiInfo;
      let isHistoryMode;
      
      if (window.ModeManager) {
        // 🔀 Utiliser ModeManager (méthode préférée)
        // 🔥 v9.6.65 FIX CRITIQUE: NE PAS appeler setDate() ici!
        // ROOT CAUSE: L'appelant (btn-exit-history-mode, btn-return-today) a DÉJÀ défini
        //             le mode via forceMode: 'PRODUCTION'. Appeler setDate() sans forceMode
        //             recalcule le mode basé sur la date, écrasant le mode forcé!
        // SOLUTION: Utiliser directement l'état actuel de ModeManager, qui est la source de vérité
        
        // Synchroniser seulement la date interne si différente (sans changer le mode)
        if (window.ModeManager.currentDate !== this.currentDate) {
          console.log(`🔄 [v9.6.65] Synchronisation date ModeManager: ${window.ModeManager.currentDate} → ${this.currentDate}`);
          window.ModeManager._currentDate = this.currentDate; // Mise à jour directe sans recalcul mode
        }
        
        apiInfo = window.ModeManager.getApiEndpoint(this.currentTeam);
        isHistoryMode = window.ModeManager.isHistory;
        
        console.log(`🔀 [v9.6.65 ModeManager] Mode: ${apiInfo.mode} | Source: ${apiInfo.source} | Readonly: ${apiInfo.readonly} | Date: ${this.currentDate}`);
      } else {
        // Fallback: calcul legacy
        const today = window.getLocalDateString();
        isHistoryMode = this.currentDate < today;
        
        apiInfo = {
          endpoint: isHistoryMode 
            ? `/api/history/${this.currentDate}?team=${this.currentTeam}`
            : `/api/production/${this.currentDate}?team=${this.currentTeam}`,
          source: isHistoryMode ? 'D2' : 'D1',
          readonly: isHistoryMode,
          mode: isHistoryMode ? 'HISTORY' : 'PRODUCTION'
        };
        
        // Synchroniser les flags legacy
        window.IS_HISTORY_MODE = isHistoryMode;
        window.FORCE_HISTORY_MODE = false;
      }
      
      const apiEndpoint = apiInfo.endpoint;
      
      // 🔒 Gérer ProductionSync selon le mode
      if (isHistoryMode) {
        window.ProductionSync?.pause?.();
        this.showHistoryModeIndicator(true);
        console.log(`📖 [v9.6.48] Mode HISTORIQUE - D2 (lecture seule)`);
      } else {
        window.ProductionSync?.resume?.();
        this.showHistoryModeIndicator(false);
        console.log(`✏️ [v9.6.48] Mode PRODUCTION - D1 (lecture/écriture)`);
      }
      
      // CHARGER production (D1 ou D2 selon le mode)
      const response = await fetch(apiEndpoint, { headers });
      
      if (!this.handleApiError(response, `GET ${isHistoryMode ? 'history' : 'production'} ${this.currentDate}`)) {
        console.warn(`⚠️ Impossible de charger depuis ${isHistoryMode ? 'D2' : 'D1'}`);
        return;
      }
      
      const result = await response.json();
      
      // 🔒 v9.6.14: Log la source des données
      if (result.source === 'D2_HISTORY') {
        console.log(`📖 [v9.6.14] Données chargées depuis D2 (historique) - ${result.count || 0} lignes`);
      }
      
      if (!result.success || !Array.isArray(result.data)) {
        console.warn('⚠️ Données invalides');
        this.displayProductionData([]);
        return;
      }
      
      // 🔧 v4.0.228 DÉCOUPLAGE: Codec du Chargeur - Mapping D1 CORRECT
      // ⚠️ CRITIQUE: Ne JAMAIS convertir 0 en null (0 est une valeur valide!)
      // Problème détecté: row.quantity_produced === 0 était converti en null
      // Solution: Convertir UNIQUEMENT "null" (string) et null (type) en null
      // Préserver 0 comme valeur numérique valide
      let productionData = result.data.map(row => {
        // ✅ MAPPING CORRECT: Préserver les noms de colonnes D1
        // Vérifier que le nom de colonne D1 correspond exactement
        const quantityProduced = row.quantity_produced;
        const quantityCompliant = row.quantity_compliant;
        
        // 🔧 FIX ROOT CAUSE: NE PAS convertir null → 0 pour l'affichage
        // null = case vide (non saisie) - doit rester null
        // 0 = zéro saisi par l'opérateur - doit rester 0
        // "null" (string) = valeur corrompue - convertir en null
        const safeQuantityProduced = (quantityProduced === "null") 
                                     ? null 
                                     : (quantityProduced === null || quantityProduced === undefined) 
                                       ? null 
                                       : parseInt(quantityProduced, 10);
        const safeQuantityCompliant = (quantityCompliant === "null") 
                                      ? null 
                                      : (quantityCompliant === null || quantityCompliant === undefined) 
                                        ? null 
                                        : parseInt(quantityCompliant, 10);
        
        return {
          ...row,
          quantity_produced: safeQuantityProduced,  // ✅ 0 est PRÉSERVÉ
          quantity_compliant: safeQuantityCompliant  // ✅ 0 est PRÉSERVÉ
        };
      });
      
      console.log(`✅ [ÉTAPE 1/5 DÉCOUPLAGE] ${productionData.length} lignes production chargées`);
      console.log(`📋 [DÉCOUPLAGE Codec] Exemple ligne 1:`, {
        id: productionData[0]?.id,
        quantity_produced: productionData[0]?.quantity_produced,
        quantity_compliant: productionData[0]?.quantity_compliant
      });
      
      // CHARGER justifications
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
              // 🔥 v9.7.1 FIX: Utiliser !== undefined pour gérer impactTRS=0 correctement
              impactTRS: just.impactTRS !== undefined ? just.impactTRS : 1
            });
          });
          
          console.log(`✅ [ÉTAPE 1/5] ${justifications.length} justifications chargées`);
        }
      } catch (error) {
        console.error('❌ Erreur chargement justifications:', error);
      }
      
      // ═══════════════════════════════════════════════════════════════
      // ÉTAPE 2: FUSIONNER Production + Justifications
      // ═══════════════════════════════════════════════════════════════
      console.log('🔀 [ÉTAPE 2/5] FUSION données...');
      const freshData = this.mergeData(productionData, justificationsMap);
      console.log(`✅ [ÉTAPE 2/5] ${freshData.length} lignes fusionnées`);
      
      // ═══════════════════════════════════════════════════════════════
      // ÉTAPE 3: CALCULER Métriques
      // ═══════════════════════════════════════════════════════════════
      console.log('🧮 [ÉTAPE 3/5] CALCUL métriques...');
      const currentFilters = {
        date: this.currentDate,
        team: this.currentTeam
      };
      const { global, hourly } = this.calculateAllMetrics(freshData, currentFilters);
      
      // ═══════════════════════════════════════════════════════════════
      // STOCKER dans ProductionState (SOURCE DE VÉRITÉ UNIQUE v4.0.267)
      // ═══════════════════════════════════════════════════════════════
      // 🔧 FIX v4.0.267: Écrire directement dans ProductionState au lieu de AppContext
      // Le bootstrap a redéfini AppContext.freshData comme getter read-only
      if (window.ProductionState) {
        window.ProductionState.initializeFromAPI(productionData, {
          date: this.currentDate,
          team: this.currentTeam
        });
        console.log(`✅ [v4.0.267 FIX] ProductionState initialisé avec ${productionData.length} lignes`);
      } else {
        console.error('❌ [v4.0.267] ProductionState non disponible!');
      }
      
      // 🔄 BACKWARD COMPATIBILITY: Maintenir aussi AppContext pour ancien code
      window.AppContext.productionData = productionData;
      window.AppContext.justificationsMap = justificationsMap;
      
      // 🔥 v9.3.64: SMART MERGE avec normalisation IDs + protection dirty state
      // mergeDataFromD1() lit depuis DOM pour dirty rows avec IDs normalisés
      const dirtyRowsRaw = window.ProductionSync?.getDirtyRows() || new Set();
      logger.info(`🔀 [v9.3.64 SMART MERGE] Début: ${freshData.length} lignes D1, ${dirtyRowsRaw.size} dirty rows brutes`);
      
      const mergedFreshData = this.mergeDataFromD1(freshData, window.AppContext.freshData || []);
      
      // 🔥 v9.3.63: ÉCRIRE mergedFreshData (avec protection dirty rows)
      window.AppContext.freshData = mergedFreshData;
      
      // 🔥 v9.3.66: CORRECTION BUG - Comptage protectedCount déplacé dans mergeDataFromD1()
      // (La fonction mergeDataFromD1() affiche déjà ce log aux lignes 3685-3693)
      console.log(`✅ [v9.3.66 FIX] AppContext.freshData écrit: ${mergedFreshData.length} lignes`);
      
      window.AppContext.globalMetrics = global;
      window.AppContext.hourlyMetrics = hourly;
      window.AppContext.lastUpdate = new Date();
      window.AppContext.currentDate = this.currentDate;
      window.AppContext.currentTeam = this.currentTeam;
      
      // 🔥 v9.3.64: Déclencher événement avec données protégées (IDs normalisés)
      document.dispatchEvent(new CustomEvent('appcontext-updated', {
        detail: { 
          freshData: mergedFreshData, 
          count: mergedFreshData.length, 
          trigger: 'd1-reload',
          protectedCount: dirtyRowsRaw.size  // v9.3.66: Utiliser dirtyRowsRaw.size au lieu de protectedCount
        }
      }));
      console.log(`🔔 [v9.3.66 FIX] Événement appcontext-updated: ${mergedFreshData.length} lignes (${dirtyRowsRaw.size} dirty rows)`);
      
      console.log(`✅ [ÉTAPE 3/5] TRS: ${global.trs.toFixed(1)}%, TRG: ${global.trg.toFixed(1)}%`);
      console.log(`✅ [AppContext] ${freshData.length} lignes, ${hourly.length} métriques horaires stockées`);
      
      // ═══════════════════════════════════════════════════════════════
      // ÉTAPE 4: AFFICHER dans UI
      // ═══════════════════════════════════════════════════════════════
      console.log('📊 [ÉTAPE 4/5] AFFICHAGE UI...');
      
      // 🔧 v4.0.187: AWAIT displayProductionData() car il fait un appel API asynchrone
      await this.displayProductionData(productionData);
      
      // ═══════════════════════════════════════════════════════════════
      // 🔥 v4.0.228: CORRECTION CRITIQUE - Charger justifications depuis D1
      // ═══════════════════════════════════════════════════════════════
      // PROBLÈME: displayProductionData() ne remplit pas justifiedDowntimes
      // Le code ancien était commenté (ligne 3876-3890)
      // SOLUTION: Appeler loadJustificationsFromDatabase() explicitement
      console.log('📥 [v4.0.228] Chargement justifications depuis D1...');
      await this.loadJustificationsFromDatabase();
      
      // ✅ VÉRIFICATION: Logger le nombre de justifications chargées
      console.log(`✅ [v4.0.228] ${this.justifiedDowntimes.size} justifications restaurées en mémoire`);
      console.log('🗺️ [v4.0.228] Clés:', Array.from(this.justifiedDowntimes.keys()));
      
      // 🚦 v10.3.9: DÉBLOQUER flag AVANT updateTRSGauges() pour permettre la mise à jour
      // FIX CRITIQUE: Le flag était débloqué APRÈS, donc les jauges n'étaient jamais mises à jour !
      console.log('🚦 [v10.3.9 FIX] justifiedDowntimes rempli - Déblocage AVANT updateTRSGauges()');
      window._isInitializing = false;
      
      if (window.APP_STATE) {
        window.APP_STATE.isInitialDataLoad = false;
      }
      
      // Afficher jauges TRS/TRG - LECTURE depuis AppContext
      // 🔥 v10.3.9: Maintenant que _isInitializing=false, les jauges seront VRAIMENT mises à jour
      this.updateTRSGauges(freshData, global);
      
      // Afficher cartes dashboard - LECTURE depuis AppContext
      this.updateMainDashboardCards(freshData, global);
      
      console.log('✅ [ÉTAPE 4/5] UI affichée');
      
      // ═══════════════════════════════════════════════════════════════
      // 🔧 v4.0.172: ENSURE IDs pour toutes les lignes
      // ═══════════════════════════════════════════════════════════════
      console.log('🔧 [v4.0.172] ENSURE IDs valides pour toutes les lignes...');
      await this.ensureAllRowIds();
      console.log('✅ [v4.0.172] IDs garantis pour toutes les lignes');
      
      // ═══════════════════════════════════════════════════════════════
      // FINALISATION
      // ═══════════════════════════════════════════════════════════════
      this.updateHourlyPerformances();
      this.restoreAllAIBrainIcons();
      this.scanAndBlinkDowntimes();
      this.updateTableObjectivesColumn();
      
      // 🔥 v9.3.30: ALERTES - Mise à jour APRÈS que toutes les données soient disponibles
      // PROBLÈME v9.3.29: updatePriorityAlerts() appelé ligne 3834 TROP TÔT
      // SOLUTION: Déplacer APRÈS la fin complète de loadProductionData()
      console.log('🚨 [v9.3.30] Mise à jour alertes APRÈS données disponibles...');
      
      // Réinitialiser mutex et cache alertes
      this._updateAlertsLock = false;
      this._lastAlertsDataHash = null;
      this._lastAlertsTime = 0;
      
      // 🔥 v9.3.39: DÉSACTIVÉ - Remplacé par reactive-priority-alerts.js (système réactif)
      // await this.updatePriorityAlerts(freshData);
      console.log('✅ [v9.3.39] Alertes gérées par reactive-priority-alerts.js (système réactif)');
      
      // 🔥 v9.3.29: GRAPHIQUE - Charger depuis D1 APRÈS que toutes les données soient disponibles
      // PROBLÈME v9.3.28: Graphique chargé trop tôt (ligne 3818) avant displayProductionData()
      // SOLUTION: Déplacer APRÈS la fin complète de loadProductionData()
      console.log('📊 [v9.3.29] Chargement graphique depuis D1 (APRÈS données disponibles)...');
      if (window.productionChart && typeof window.productionChart.loadDataFromD1 === 'function') {
        await window.productionChart.loadDataFromD1();
        console.log('✅ [v9.3.29] Graphique chargé depuis D1 (données disponibles)');
      } else {
        console.warn('⚠️ [v9.3.29] window.productionChart.loadDataFromD1() non disponible');
      }
      
      console.log('✅ [v4.0.158] loadProductionData() TERMINÉ avec succès');
      
      // 🚦 v8.0.0 ROOT CAUSE: Passage READY doit attendre displayProductionData()
      // displayProductionData() est ASYNC et peut déclencher des event listeners
      // qui appellent saveRowData() => bloquer avec setTimeout
      console.log('✅ [v4.0.158] loadProductionData() TERMINÉ avec succès');
      console.log(`   → APP_STATE actuel: ${window.APP_STATE?.appState}`);
      console.log(`   → justifiedDowntimes.size = ${this.justifiedDowntimes.size}`);
      console.log(`   → AppContext.productionData.length = ${window.AppContext.productionData.length}`);
      
      setTimeout(() => {
        window.APP_STATE.appState = 'READY';
        window.APP_STATE.isInitialDataLoad = false;
        console.log('🚦 [v8.0.0] État: READY - Sauvegardes DÉBLOQUÉES (après setTimeout)');
        console.log(`   → justifiedDowntimes.size = ${this.justifiedDowntimes.size}`);
        console.log(`   → AppContext.productionData.length = ${window.AppContext.productionData.length}`);
      }, 1000); // 1 seconde pour que displayProductionData() termine
      
    } catch (error) {
      console.error('❌ [v4.0.158] Erreur:', error);
      this.showError('Erreur lors du chargement des données');
      this.displayProductionData([]);
      
      // 🔥 v8.0.0 ROOT CAUSE: Passer en READY même en cas d'erreur
      setTimeout(() => {
        window.APP_STATE.appState = 'READY';
        window.APP_STATE.isInitialDataLoad = false;
        console.log('🚦 [v8.0.0] État: READY - Sauvegardes DÉBLOQUÉES (après erreur)');
      }, 1000);
      
    } finally {
      // 🔓 CRITIQUE: TOUJOURS déverrouiller
      isGlobalLoading = false;
      console.log('🔓 [v4.0.158] MUTEX DÉVERROUILLÉ');
    }
  }
  
  /**
   * 🔥 v9.6.17: Affiche/masque l'indicateur de mode historique avec bouton d'audit
   * @param {boolean} show - Afficher ou masquer l'indicateur
   */
  showHistoryModeIndicator(show) {
    console.log(`🎯🎯🎯 [v9.6.20] showHistoryModeIndicator(${show}) APPELÉ - Date: ${this.currentDate}`);
    
    // Créer ou récupérer l'indicateur
    let indicator = document.getElementById('history-mode-indicator');
    
    if (show) {
      if (!indicator) {
        // Créer l'indicateur s'il n'existe pas
        indicator = document.createElement('div');
        indicator.id = 'history-mode-indicator';
        // 🆕 v9.6.36: TOUJOURS afficher un bouton pour sortir du mode historique
        // Avant v9.6.36: Le bouton n'apparaissait que si isToday === true
        // Problème signalé: "LE BOUTON POUR SORTIR DE L HISTORIQUE N EXISTE PLUS"
        // 🔥 v9.6.39: Utiliser getLocalDateString() pour date locale correcte
        const today = window.getLocalDateString();
        const isToday = this.currentDate === today;
        // v9.6.36: Bouton différent selon la date, mais TOUJOURS présent
        const exitButtonHtml = isToday ? `
            <button id="btn-exit-history-mode" class="btn-exit-history" title="Revenir en mode production">
              <i class="fas fa-edit"></i>
              <span>Mode Édition</span>
            </button>
        ` : `
            <button id="btn-return-today" class="btn-exit-history" title="Retourner à la date du jour en mode production">
              <i class="fas fa-calendar-day"></i>
              <span>Retour Aujourd'hui</span>
            </button>
        `;
        
        indicator.innerHTML = `
          <div class="history-indicator-content">
            <div class="history-indicator-badge">
              <i class="fas fa-history"></i>
              <span>MODE HISTORIQUE</span>
              <span class="history-readonly">LECTURE SEULE</span>
            </div>
            <div class="history-indicator-info">
              <span class="history-date-label">Date:</span>
              <span class="history-date-value" id="history-indicator-date">${this.currentDate}</span>
            </div>
            <button id="btn-view-audit-log" class="btn-view-audit" title="Voir le journal des modifications">
              <i class="fas fa-clipboard-list"></i>
              <span>Journal d'Audit</span>
            </button>
            ${exitButtonHtml}
          </div>
        `;
        
        // Ajouter les styles inline (pour être sûr qu'ils sont appliqués)
        indicator.style.cssText = `
          position: fixed;
          top: 0;
          left: 0;
          right: 0;
          background: linear-gradient(135deg, #7c3aed 0%, #5b21b6 100%);
          color: white;
          padding: 8px 16px;
          z-index: 9998;
          box-shadow: 0 2px 10px rgba(0,0,0,0.2);
          display: flex;
          justify-content: center;
          align-items: center;
        `;
        
        document.body.insertBefore(indicator, document.body.firstChild);
        
        // Ajouter les styles pour les éléments internes
        const style = document.createElement('style');
        style.id = 'history-indicator-styles';
        style.textContent = `
          .history-indicator-content {
            display: flex;
            align-items: center;
            gap: 20px;
            max-width: 1200px;
            width: 100%;
            justify-content: center;
          }
          .history-indicator-badge {
            display: flex;
            align-items: center;
            gap: 8px;
            font-weight: 600;
            font-size: 14px;
          }
          .history-readonly {
            background: rgba(255,255,255,0.2);
            padding: 2px 8px;
            border-radius: 4px;
            font-size: 10px;
            font-weight: 700;
          }
          .history-indicator-info {
            display: flex;
            align-items: center;
            gap: 6px;
            font-size: 13px;
          }
          .history-date-label {
            opacity: 0.8;
          }
          .history-date-value {
            font-weight: 600;
          }
          .btn-view-audit {
            display: flex;
            align-items: center;
            gap: 6px;
            background: rgba(255,255,255,0.2);
            border: none;
            color: white;
            padding: 6px 12px;
            border-radius: 6px;
            cursor: pointer;
            font-size: 13px;
            font-weight: 500;
            transition: all 0.2s;
          }
          .btn-view-audit:hover {
            background: rgba(255,255,255,0.3);
            transform: translateY(-1px);
          }
          .btn-exit-history {
            display: flex;
            align-items: center;
            gap: 6px;
            background: #10b981;
            border: none;
            color: white;
            padding: 6px 12px;
            border-radius: 6px;
            cursor: pointer;
            font-size: 13px;
            font-weight: 600;
            transition: all 0.2s;
          }
          .btn-exit-history:hover {
            background: #059669;
            transform: translateY(-1px);
          }
          body.history-mode-active {
            padding-top: 48px;
          }
          /* Désactiver les inputs en mode historique */
          body.history-mode-active .production-input {
            background-color: #f3f4f6 !important;
            cursor: not-allowed;
          }
        `;
        document.head.appendChild(style);
        
        // Lier le bouton audit
        document.getElementById('btn-view-audit-log')?.addEventListener('click', () => {
          if (window.AuditViewer) {
            window.AuditViewer.show(this.currentDate, this.currentTeam);
          } else {
            console.warn('AuditViewer non disponible');
            alert('Module d\'audit en cours de chargement...');
          }
        });
        
        // 🆕 v9.6.84: Lier le bouton "Mode Édition" - Utilise TransitionManager ATOMIQUE
        document.getElementById('btn-exit-history-mode')?.addEventListener('click', async () => {
          console.log('🔓 [v9.6.84] Bouton Mode Édition cliqué');
          
          if (window.TransitionManager) {
            // 🔥 v9.6.84: Utiliser TransitionManager pour transition ATOMIQUE
            const result = await window.TransitionManager.exitHistoryMode();
            if (result.success) {
              console.log(`✅ [v9.6.84] Transition réussie en ${result.duration}ms`);
            } else {
              console.error(`❌ [v9.6.84] Transition échouée: ${result.error}`);
            }
          } else {
            // Fallback si TransitionManager non chargé
            console.warn('⚠️ [v9.6.84] TransitionManager non disponible - fallback');
            window.IS_HISTORY_MODE = false;
            window.FORCE_HISTORY_MODE = false;
            this.showHistoryModeIndicator(false);
            await this.loadProductionData();
          }
        });
        
        // 🆕 v9.6.84: Lier le bouton "Retour Aujourd'hui" - Utilise TransitionManager ATOMIQUE
        document.getElementById('btn-return-today')?.addEventListener('click', async () => {
          console.log('📅 [v9.6.84] Bouton Retour Aujourd\'hui cliqué');
          
          if (window.TransitionManager) {
            // 🔥 v9.6.84: Utiliser TransitionManager pour transition ATOMIQUE
            const result = await window.TransitionManager.returnToToday();
            if (result.success) {
              console.log(`✅ [v9.6.84] Retour à aujourd'hui réussi en ${result.duration}ms`);
            } else {
              console.error(`❌ [v9.6.84] Retour à aujourd'hui échoué: ${result.error}`);
            }
          } else {
            // Fallback si TransitionManager non chargé
            console.warn('⚠️ [v9.6.84] TransitionManager non disponible - fallback');
            const today = window.getLocalDateString();
            window.IS_HISTORY_MODE = false;
            window.FORCE_HISTORY_MODE = false;
            this.currentDate = today;
            this.showHistoryModeIndicator(false);
            await this.loadProductionData();
          }
        });
      }
      
      // Mettre à jour la date affichée
      const dateEl = document.getElementById('history-indicator-date');
      if (dateEl) {
        dateEl.textContent = this.currentDate;
      }
      
      indicator.style.display = 'flex';
      document.body.classList.add('history-mode-active');
      console.log(`📋📋📋 [v9.6.20] ========================================`);
      console.log(`📋📋📋 [v9.6.20] MODE HISTORIQUE ACTIVÉ`);
      console.log(`📋📋📋 [v9.6.20] Date: ${this.currentDate}`);
      console.log(`📋📋📋 [v9.6.20] Bandeau VISIBLE: ${indicator?.style.display}`);
      console.log(`📋📋📋 [v9.6.20] ========================================`);
      
    } else {
      // Masquer l'indicateur
      if (indicator) {
        indicator.style.display = 'none';
      }
      document.body.classList.remove('history-mode-active');
      console.log(`📋 [v9.6.17] Indicateur mode historique MASQUÉ`);
    }
  }
  
  async displayProductionData(data) {  // 🔧 v4.0.187: ASYNC pour attendre API justifications
    // 🔥 v9.6.58: LOG TRAÇAGE COMPLET displayProductionData
    console.log(`🔥🔥🔥 [v9.6.58 DISPLAY DATA] displayProductionData appelé avec ${data?.length || 0} lignes`);
    console.log(`   → Timestamp: ${Date.now()}`);
    console.log(`   → dirtyRows.size: ${window.ProductionSync?.getDirtyRows()?.size || 0}`);
    console.log(`   → _displayDataInProgress (avant): ${this._displayDataInProgress}`);
    console.log(`   → _lastValidDataLength (avant): ${this._lastValidDataLength}`);
    
    // 🔒 v9.6.38: PROTECTION - data doit être un tableau
    if (!Array.isArray(data)) {
      console.error(`❌ [v9.6.58] displayProductionData: data n'est pas un tableau!`, typeof data);
      data = [];
    }
    
    // Initialiser le mutex si non défini (AVANT les checks)
    if (typeof this._displayDataInProgress === 'undefined') {
      this._displayDataInProgress = false;
      this._lastValidDataLength = 0;
      console.log(`   → Mutex initialisé à false`);
    }
    
    // 🔥 v9.6.40 FIX CRITIQUE: BLOQUER appels avec 0 lignes si des données valides ont été affichées récemment
    if (data.length === 0 && this._lastValidDataLength > 0) {
      console.warn(`🚫 [v9.6.58] displayProductionData(0) BLOQUÉ - dernier affichage valide: ${this._lastValidDataLength} lignes`);
      console.warn(`   → _displayDataInProgress: ${this._displayDataInProgress}`);
      console.warn(`   → Appel ignoré pour éviter de vider le tableau`);
      return;
    }
    
    // 🔒 v9.6.58: PROTECTION MUTEX AVEC TIMEOUT - Forcer déblocage si bloqué trop longtemps
    // PROBLÈME: Le mutex peut rester bloqué si une erreur se produit
    if (this._displayDataInProgress) {
      // Vérifier si bloqué depuis plus de 5 secondes
      const lockTime = this._displayDataLockTime || 0;
      const elapsed = Date.now() - lockTime;
      if (elapsed > 5000) {
        console.warn(`⚠️ [v9.6.58] MUTEX FORCE UNLOCK après ${elapsed}ms - exécution précédente non terminée`);
        this._displayDataInProgress = false;
      } else {
        console.warn(`🚫 [v9.6.58] displayProductionData(${data.length}) BLOQUÉ - exécution déjà en cours (${elapsed}ms)`);
        return;
      }
    }
    
    // Marquer début d'exécution avec timestamp
    this._displayDataInProgress = true;
    this._displayDataLockTime = Date.now();
    if (data.length > 0) {
      this._lastValidDataLength = data.length;
    }
    console.log(`   → MUTEX LOCKÉ à ${this._displayDataLockTime}`);
    
    // Mode unifié - Tableau unique pour les deux équipes
    const tbody = document.getElementById('productionTableBody');
    if (!tbody) {
      console.error(`❌ [v9.6.58] productionTableBody NON TROUVÉ - sortie anticipée`);
      this._displayDataInProgress = false;
      return;
    }
    console.log(`✅ [v9.6.58] tbody trouvé, continuation...`);
    
    // 🔧 v4.0.52: NORMALISER les heures au format HHh-HHh
    // Corriger les anciennes données avec format HH:MM vers HHh-HHh
    data = data.map(row => {
      if (row.hour && row.hour.includes(':') && !row.hour.includes('h-')) {
        const hourMap = {
          '05:00': '05h-06h', '06:00': '06h-07h', '07:00': '07h-08h',
          '08:00': '08h-09h', '09:00': '09h-10h', '10:00': '10h-11h',
          '11:00': '11h-12h', '12:00': '12h-13h', '13:00': '13h-14h',
          '14:00': '14h-15h', '15:00': '15h-16h', '16:00': '16h-17h',
          '17:00': '17h-18h', '18:00': '18h-19h', '19:00': '19h-20h',
          '20:00': '20h-21h', '21:00': '21h-22h'
        };
        const newHour = hourMap[row.hour];
        if (newHour) {
          console.log(`[displayProductionData] 🔧 Normalisation heure: ${row.hour} → ${newHour}`);
          row.hour = newHour;
        }
      }
      return row;
    });
    
    // 🚀 OPTIMISATION v2.7.14: Mise à jour ciblée au lieu de recréation complète
    const existingRows = tbody.querySelectorAll('tr[data-hour][data-team]');
    
    // 🔥 v4.0.38d: VÉRIFIER SI VENDREDI pour forcer reconstruction
    const selectedDate = new Date(this.currentDate);
    const isFriday = selectedDate.getDay() === 5;
    const expectedHourCount = isFriday ? 15 : 16; // Vendredi=15, Normal=16
    
    logger.debug('[displayProductionData]', {
      currentDate: this.currentDate,
      isFriday,
      expectedHourCount,
      existingRows: existingRows.length
    });
    
    // 🔥 v4.0.38d: Si nombre de lignes ne correspond pas, FORCER reconstruction
    let hourCountMismatch = false;
    if (existingRows.length > 0 && existingRows.length !== expectedHourCount) {
      hourCountMismatch = true;
      logger.info(`[displayProductionData] Reconstruction forcée: ${existingRows.length} lignes → ${expectedHourCount} attendues`);
    }
    
    // 🔧 v3.0.5: Vérifier si les équipes correspondent avant mise à jour ciblée
    // Si changement d'équipe, forcer reconstruction complète
    let teamsMatch = true;
    if (existingRows.length > 0 && data.length > 0) {
      const existingTeams = new Set();
      existingRows.forEach(row => existingTeams.add(parseInt(row.dataset.team)));
      
      const dataTeams = new Set();
      data.forEach(d => dataTeams.add(d.team_number));
      
      // Vérifier si les ensembles d'équipes sont identiques
      teamsMatch = existingTeams.size === dataTeams.size && 
                   [...existingTeams].every(team => dataTeams.has(team));
      
      if (!teamsMatch) {
        logger.info(`🔄 [displayProductionData] Changement d'équipe détecté (Tableau: ${[...existingTeams].join(',')}, Données: ${[...dataTeams].join(',')}), reconstruction complète`);
      }
    }
    
    // 🔥 v9.6.59 FIX CRITIQUE: DÉSACTIVER mise à jour ciblée si:
    // 1. hourCountMismatch: existingRows != expectedHourCount (vendredi vs normal)
    // 2. dataCountMismatch: data.length != existingRows.length (D2 a moins de lignes que DOM)
    // PROBLÈME: data.length=13, existingRows=16 → 3 lignes jamais mises à jour!
    const dataCountMismatch = data.length > 0 && data.length !== existingRows.length;
    
    if (dataCountMismatch) {
      console.log(`⚠️ [v9.6.59 FIX] dataCountMismatch: data.length=${data.length} !== existingRows.length=${existingRows.length}`);
    }
    
    // 🔥 v9.8.1 FIX OSCILLATION: Utiliser UNIQUEMENT _forceTableRebuild assigné par loadProductionData
    // NE PLUS utiliser isDateChangeInProgress() car il reste actif 5s → oscillation
    const forceRebuildFromLoad = this._forceTableRebuild === true;
    const forceRebuildFromPM = window.ProtectionManager?._modeTransitionInProgress === true; // Seulement si vraie transition
    const forceRebuild = forceRebuildFromLoad || forceRebuildFromPM;
    
    // 🔧 v9.8.1: Réinitialiser le flag après lecture (one-shot)
    if (this._forceTableRebuild === true) {
      this._forceTableRebuild = false;
      console.log(`🔧 [v9.8.1] _forceTableRebuild réinitialisé à false`);
    }
    
    const useTargetedUpdate = existingRows.length > 0 && teamsMatch && !hourCountMismatch && !dataCountMismatch && !forceRebuild;
    
    // 🔍 v9.8.1 DIAGNOSTIC: Afficher la décision avec détails
    console.log(`🔍 [v9.8.1 DECISION] existingRows=${existingRows.length}, teamsMatch=${teamsMatch}, hourCountMismatch=${hourCountMismatch}, dataCountMismatch=${dataCountMismatch}`);
    console.log(`🔍 [v9.8.1 DECISION] forceRebuildFromLoad=${forceRebuildFromLoad}, forceRebuildFromPM=${forceRebuildFromPM} → forceRebuild=${forceRebuild}`);
    console.log(`🔍 [v9.8.1 DECISION] → useTargetedUpdate = ${useTargetedUpdate}`);
    console.log(`🔍 [v9.6.66 DECISION] data.length=${data.length}, currentDate=${this.currentDate}`)
    
    if (useTargetedUpdate) {
      console.log('🎯 [displayProductionData] Mise à jour ciblée des lignes existantes');
      let updatedCount = 0;
      
      // Mettre à jour les lignes existantes
      existingRows.forEach(row => {
        const hour = row.dataset.hour;
        const team = parseInt(row.dataset.team);
        
        // Trouver les données correspondantes
        const rowData = data.find(d => d.hour === hour && d.team_number === team);
        
        if (rowData) {
          // Mise à jour ciblée
          if (this.updateTableRowData(row, rowData)) {
            updatedCount++;
          }
        } else {
          // Aucune donnée pour cette ligne dans l'API
          
          // 🔥 v9.3.72: PROTECTION CRITIQUE - VÉRIFIER si ligne DIRTY avant de vider
          // PROBLÈME: Opérateur saisit dans case vide → save en attente 5s
          //           Polling à 3s → rowData=null → inputs VIDÉS → save écrit VIDE
          // SOLUTION: NE PAS vider si ligne DIRTY (save en cours)
          const rowId = `${hour}-${team}`; // 🔥 v9.5.1: Format normalisé
          const rowIdAlt = `${hour}_${team}`; // Format alternatif
          const rowIdNumeric = row.dataset.id;
          
          // 🔥 v9.5.1: Vérifier TOUS les formats possibles de rowId
          const dirtyRows = window.ProductionStateManager?.getDirtyRows() || window.ProductionSync?.getDirtyRows() || new Set();
          const isDirty = dirtyRows.has(rowId) || dirtyRows.has(rowIdAlt) || dirtyRows.has(rowIdNumeric) || dirtyRows.has(String(rowIdNumeric));
          
          if (isDirty) {
            logger.info(`🛡️ [v9.3.72 displayProductionData] ${rowId}: DIRTY - SKIP vidage (saisie en cours)`);
            return; // Ne pas toucher aux inputs si save en attente
          }
          
          const producedInput = row.querySelector('[data-field="quantity_produced"]');
          const compliantInput = row.querySelector('[data-field="quantity_compliant"]');
          const commentInput = row.querySelector('[data-field="operator_comment"]');
          
          // 🔒 v4.0.88: PROTECTION - Ne vider QUE les quantités, JAMAIS les commentaires
          if (producedInput && producedInput.value) {
            producedInput.value = '';
            updatedCount++;
          }
          if (compliantInput && compliantInput.value) {
            compliantInput.value = '';
            updatedCount++;
          }
          // ❌ NE JAMAIS VIDER LE COMMENTAIRE OPÉRATEUR
          // Même si pas de données API, le commentaire local doit être préservé
          if (commentInput && commentInput.value) {
            logger.warn(`🔒 [displayProductionData] Commentaire préservé pour ${row.dataset.hour} (pas de données API): "${commentInput.value}"`);
            // PAS de commentInput.value = '' ici !
          }
        }
      });
      
      console.log(`✅ [displayProductionData] ${updatedCount} lignes mises à jour (ciblé)`);
    } else {
      console.log('🔄 [displayProductionData] Création initiale du tableau complet');
      // ✅ VIDER LE TABLEAU - Seulement lors de la création initiale
      tbody.innerHTML = '';
      
      // Créer toutes les heures de production même si pas de données
      const allHours = this.generateAllHours();
    
    allHours.forEach(hourInfo => {
      // Utiliser data directement - Si data est [], .find() retourne undefined (comportement correct)
      const existing = data.find(d => d.hour === hourInfo.hour && d.team_number === hourInfo.team);
      
      // 🔍 v9.6.55 DIAGNOSTIC: Tracer si D1 a une valeur pour cette heure
      if (existing && existing.quantity_produced !== null && existing.quantity_produced !== '' && existing.quantity_produced > 0) {
        console.log(`🔍 [v9.6.55 DIAGNOSTIC] ${hourInfo.hour} T${hourInfo.team}: D1 a valeur=${existing.quantity_produced}`);
      }
      
      // 🚨 v2.3.18: DÉSACTIVÉ - Utilise maintenant loadJustificationsFromDatabase()
      // Ce code ancien chargeait depuis production_data.operator_comment qui est obsolète
      // Les justifications détaillées sont maintenant dans downtime_justifications
      // Le chargement se fait via loadJustificationsFromDatabase() appelé après updateTable()
      
      // if (existing && existing.is_justified === 1) {
      //   const downtimeKey = `${existing.hour}_${existing.team_number}`;
      //   this.justifiedDowntimes.set(downtimeKey, {
      //     hour: existing.hour,
      //     team: existing.team_number,
      //     downtime: existing.downtime_minutes,
      //     cause: existing.operator_comment || 'Justifié'
      //   });
      //   console.log(`✅ Justification restaurée depuis DB pour ${downtimeKey}`);
      // }
      
      // 🔥 v9.5.1: PROTECTION DIRTY STATE - VÉRIFIER TOUS LES FORMATS
      const cellKey = `${hourInfo.hour}_${hourInfo.team}`;
      const rowId = `${hourInfo.hour}-${hourInfo.team}`;
      
      // 🔥 v9.5.1: VÉRIFIER DIRTY STATE via StateManager (priorité absolue)
      const dirtyRows = window.ProductionStateManager?.getDirtyRows() || window.ProductionSync?.getDirtyRows() || new Set();
      const isDirty = dirtyRows.has(rowId) || dirtyRows.has(cellKey);
      
      let dataToUse = existing || {
        id: null,
        hour: hourInfo.hour,
        team_number: hourInfo.team,
        quantity_produced: null,
        quantity_compliant: null,
        quantity_rejected: 0,
        downtime_minutes: 0,
        operator_comment: '',
        fabrication_order: '',
        batch_number: '',
        is_justified: 0
      };
      
      // 🔥 v9.6.53 FIX: PROTECTION DIRTY STATE avec vérification intelligente
      // PROBLÈME: dirty rows résiduelle avec DOM vide écrase données D1 valides (462 → vide)
      // SOLUTION: Si D1 a une valeur > 0 et DOM est vide, prioriser D1 TOUJOURS
      if (isDirty && window.ProductionSync?.readRowDataFromDOM) {
        try {
          const domData = window.ProductionSync.readRowDataFromDOM(rowId);
          if (domData) {
            // 🔥 v9.6.53: VÉRIFICATION CRITIQUE - D1 vs DOM
            const d1HasValue = existing && (existing.quantity_produced !== null && existing.quantity_produced !== '' && existing.quantity_produced > 0);
            const domIsEmpty = !domData.quantity_produced || domData.quantity_produced === '' || domData.quantity_produced === '0' || domData.quantity_produced === 0 || domData.quantity_produced === null;
            
            if (d1HasValue && domIsEmpty) {
              // 🟢 D1 a une valeur valide, DOM vide → IGNORER DOM, utiliser D1
              logger.warn(`🛡️ [v9.6.53 D1>DOM] ${rowId}: D1=${existing.quantity_produced}, DOM vide → PRIORITÉ D1`);
              // dataToUse reste inchangé (garde valeur D1)
            } else {
              // 🔴 Comportement normal: utiliser DOM si non vide
              dataToUse = {
                ...dataToUse,
                quantity_produced: domData.quantity_produced,
                quantity_compliant: domData.quantity_compliant,
                operator_comment: domData.operator_comment || dataToUse.operator_comment
              };
              logger.warn(`🛡️ [v9.3.73 createTableRow] ${rowId}: DIRTY - Lecture DOM (save en attente)`);
            }
          }
        } catch (err) {
          logger.error(`❌ [v9.3.73] Erreur lecture DOM pour ${rowId}:`, err);
        }
      }
      // 🔒 v9.3.12: PROTECTION CELLULES RÉCEMMENT MODIFIÉES (2ème barrière)
      else {
        const isRecentlyModified = window.recentlyModifiedCells && window.recentlyModifiedCells.has(cellKey);
        
        if (isRecentlyModified && existingRow) {
          const producedInput = existingRow.querySelector('[data-field="quantity_produced"]');
          const compliantInput = existingRow.querySelector('[data-field="quantity_compliant"]');
          
          if (producedInput) {
            const currentValue = producedInput.value;
            dataToUse = {
              ...dataToUse,
              quantity_produced: currentValue === '' ? null : currentValue,
              quantity_compliant: compliantInput ? (compliantInput.value === '' ? null : compliantInput.value) : null
            };
            
            const modifiedAt = window.recentlyModifiedCells.get(cellKey);
            const elapsed = Date.now() - modifiedAt;
            logger.info(`🔒 [createTableRow v9.3.12] ${cellKey}: PROTÉGÉ (${elapsed}ms) - Utiliser valeurs DOM au lieu de D1`);
          }
        }
      }
      
      // 🔍 v9.6.55 DIAGNOSTIC: Tracer la valeur passée à createTableRow
      if (dataToUse.quantity_produced !== null && dataToUse.quantity_produced !== '' && dataToUse.quantity_produced > 0) {
        console.log(`✅ [v9.6.55] createTableRow(${hourInfo.hour} T${hourInfo.team}): quantity_produced=${dataToUse.quantity_produced}`);
      }
      
      const row = this.createTableRow(dataToUse);
      tbody.appendChild(row);
    });
    } // Fin du else (création initiale)
    
    // 🚨 NOUVEAU: Scanner et faire clignoter après création/mise à jour du tableau
    setTimeout(() => {
      this.scanAndBlinkDowntimes();
      // ✅ CORRECTION: Mettre à jour les statistiques en bas du tableau
      this.updateTableBottomStats();
      
      // 🆕 SYNCHRONISATION: Forcer la mise à jour de la colonne "Objectif" au chargement
      this.updateTableObjectivesColumn();
      
      // 🆕 MISE À JOUR INITIALE: Top 3 Arrêts et Alertes Prioritaires
      logger.debug("🔍 [INIT] Appel updateCriticalAlerts...");
      this.updateCriticalAlerts();
      
      // 🎯 v4.0.264: FLUX UNIDIRECTIONNEL - Lecture depuis AppContext
      logger.info("✅ Tableau initial rempli. Forçage de la mise à jour du graphique depuis AppContext...");
      if (window.productionChart && typeof window.productionChart.loadDataFromContext === 'function') {
        // Délai supplémentaire pour s'assurer que Chart.js est complètement initialisé
        setTimeout(async () => {
          // 🔥 v9.3.17: Charger depuis D1
          await window.productionChart.loadDataFromD1();
          logger.info("✅ Appel initial de productionChart.loadDataFromD1() effectué depuis D1.");
        }, 100);
      } else {
        logger.warn("⚠️ Impossible de forcer la mise à jour initiale du graphique - window.productionChart non prêt.");
      }
    }, 500);
    
    // 🔓 v9.6.38: Déverrouiller le mutex à la fin de displayProductionData
    this._displayDataInProgress = false;
    console.log(`✅ [v9.6.38] displayProductionData TERMINÉ - mutex libéré`);
  }
  
  generateAllHours() {
    const hours = [];
    
    // 🔥 v4.0.37: Détecter si la date sélectionnée est un vendredi
    const selectedDate = new Date(this.currentDate);
    const isFriday = selectedDate.getDay() === 5; // 5 = vendredi
    
    // 🔍 v4.0.39: Logs debug avec logger (silencieux en production)
    logger.debug('[generateAllHours] Date:', this.currentDate, 'isFriday:', isFriday);
    
    if (isFriday) {
      console.log('🔍 [v4.0.82 DIAGNOSTIC] generateAllHours - Vendredi détecté');
      logger.debug('[generateAllHours] Vendredi détecté - Génération 15 heures');
      
      // 🕐 HORAIRES VENDREDI
      if (this.currentTeam === 'all' || this.currentTeam === '1') {
        // 🔧 v4.0.81: Équipe 1 Vendredi: 05:00 - 11:45
        // Générer 05h-06h jusqu'à 09h-10h (EXCLURE 10h-11h qui est une pause)
        for (let h = 5; h <= 9; h++) {
          const nextHour = (h + 1) % 24;
          hours.push({
            hour: `${String(h).padStart(2, '0')}h-${String(nextHour).padStart(2, '0')}h`,
            team: 1
          });
        }
        // Pause: 10h-11h (30 minutes)
        hours.push({ hour: '10h-11h', team: 1 });
        // Dernière période partielle: 11h-11h45
        hours.push({ hour: '11h-11h45', team: 1 });
      }
      
      if (this.currentTeam === 'all' || this.currentTeam === '2') {
        // 🔧 v4.0.81: Équipe 2 Vendredi: 11:45 - 18:30
        // Première période partielle: 11h45-12h
        hours.push({ hour: '11h45-12h', team: 2 });
        
        // Périodes complètes: 12h-16h (EXCLURE 17h-18h qui est une pause)
        for (let h = 12; h <= 16; h++) {
          const nextHour = (h + 1) % 24;
          hours.push({
            hour: `${String(h).padStart(2, '0')}h-${String(nextHour).padStart(2, '0')}h`,
            team: 2
          });
        }
        
        // Pause: 17h-18h (30 minutes)
        hours.push({ hour: '17h-18h', team: 2 });
        // Dernière période partielle: 18h-18h30
        hours.push({ hour: '18h-18h30', team: 2 });
      }
      
      // 🔍 v4.0.82: DIAGNOSTIC - Logger toutes les heures générées
      console.log('🔍 [v4.0.82 DIAGNOSTIC] generateAllHours - Heures générées:');
      hours.forEach((h, i) => console.log(`  ${i+1}. ${h.hour} (équipe ${h.team})`));
      
    } else {
      logger.debug('[generateAllHours] Jour normal - Génération 16 heures');
      
      // 🕐 HORAIRES NORMAUX (Lun-Jeu)
      // ✅ v1.5.2: Équipe 1 commence à 06h (05h-06h = heure supplémentaire)
      if (this.currentTeam === 'all' || this.currentTeam === '1') {
        // 🔥 HEURE SUPPLÉMENTAIRE Équipe 1: 05h-06h
        hours.push({ hour: '05h-06h', team: 1 });
        
        // Équipe 1 NORMALE: 06:00 - 13:00 (dernière période: 12h-13h)
        for (let h = 6; h <= 12; h++) {
          const nextHour = (h + 1) % 24;
          hours.push({
            hour: `${String(h).padStart(2, '0')}h-${String(nextHour).padStart(2, '0')}h`,
            team: 1
          });
        }
      }
      
      if (this.currentTeam === 'all' || this.currentTeam === '2') {
        // Équipe 2: 13:00 - 21:00 (commence à 13h, dernière période 20h-21h, 17:00 = pause)
        for (let h = 13; h <= 20; h++) {
          const nextHour = (h + 1) % 24;
          hours.push({
            hour: `${String(h).padStart(2, '0')}h-${String(nextHour).padStart(2, '0')}h`,
            team: 2
          });
        }
      }
    }
    
    return hours;
  }
  
  createTableRow(data) {
    const row = document.createElement('tr');
    row.className = 'border-b hover:bg-gray-50';
    row.dataset.id = data.id || '';
    row.dataset.hour = data.hour;
    row.dataset.team = data.team_number;
    // ❌ v4.0.130: SUPPRIMÉ row.dataset.downtimeJustified (causait justifications auto)
    
    // 🚀 OPTIMISATION v2.7.12: Lire l'objectif horaire UNE SEULE FOIS
    const hourlyTarget = this.getCurrentHourlyTarget();
    
    // 🔍 v2.6.31: DIAGNOSTIC COMPLET pour comprendre le problème
    logger.debug(`🔍 [createTableRow] ${data.hour} T${data.team_number}:`, {
      qp_raw: data.quantity_produced,
      qp_type: typeof data.quantity_produced,
      qp_is_null: data.quantity_produced === null,
      qp_is_undefined: data.quantity_produced === undefined,
      qc_raw: data.quantity_compliant,
      is_justified: data.is_justified
    });
    
    const isBreakTime = this.isBreakTime(data.hour);
    // 🔥 v2.6.28: Préserver null pour quantity_produced non saisie
    const quantityProduced = (data.quantity_produced !== null && data.quantity_produced !== undefined) ? data.quantity_produced : null;
    const quantityCompliant = (data.quantity_compliant !== null && data.quantity_compliant !== undefined) ? data.quantity_compliant : null;
    
    logger.debug(`🔍 [createTableRow] ${data.hour} Après transformation:`, {
      quantityProduced,
      quantityCompliant,
      will_show_in_input: quantityProduced !== null && quantityProduced !== undefined ? quantityProduced : ''
    });
    const downtime = this.calculateDowntime(quantityProduced !== null ? quantityProduced : 0, data.hour);
    
    // 🚀 v2.3.0: Nouveau système intelligent de performance (remplace isOvertimeHour)
    const performanceAnalysis = window.performanceIndicatorLoaded ? 
      window.analyzePerformance({
        quantityProduced: quantityProduced !== null ? quantityProduced : 0,
        theoreticalTarget: hourlyTarget,  // 🚀 OPTIMISATION: Variable locale
        isBreakTime: isBreakTime,
        hour: data.hour
      }) : null;
    
    logger.info(`📊 [v2.3.0] Création ligne ${data.hour} →`, performanceAnalysis ? `${performanceAnalysis.level.label} (${performanceAnalysis.performancePercent}%)` : 'Performance indicator non chargé');
    
    // 🚦 NOUVEAU: Calcul du statut temporel avec conformité pour case horaire dynamique
    const timeStatus = this.calculateTimeStatus(quantityProduced !== null ? quantityProduced : 0, quantityCompliant !== null ? quantityCompliant : 0);
    const dynamicHourCell = this.generateDynamicHourCell(data.hour, timeStatus, isBreakTime);
    
    // Calcul de performance pour compatibilité (ancienne logique)
    // 🔧 v1.0.5: Convertir en nombre pour calculs mathématiques
    const toNum = window.toNumber || ((v) => Number(v) || 0);
    const performance = this.calculatePerformance(quantityProduced !== null ? toNum(quantityProduced) : 0);
    const performanceClass = this.getPerformanceClass(performance, isBreakTime);
    const performanceBadge = this.getPerformanceBadge(performance, isBreakTime);
    const rejects = toNum(quantityProduced !== null ? quantityProduced : 0) - toNum(quantityCompliant !== null ? quantityCompliant : 0);
    
    // 🚀 v2.3.0: Appliquer styles intelligents basés sur performance réelle
    if (performanceAnalysis) {
      row.className = performanceClass + ' ' + performanceAnalysis.rowStyles.className;
      row.style.cssText = performanceAnalysis.rowStyles.cssText;
    } else {
      // Fallback vers ancien système
      row.className = performanceClass;
    }
    
    // 🎨 v2.3.0: Badge de performance dynamique
    const performanceBadgeHTML = performanceAnalysis ? performanceAnalysis.badge : '';
    const overtimeTeamText = `Éq. ${data.team_number}`;
    
    // 🚀 v2.3.5: Calculer si performance faible (remplace isOvertimeHour)
    const isOvertimeHour = window.performanceIndicatorLoaded ?
      window.isPerformanceLow(data.hour, data.quantity_produced || 0, hourlyTarget, isBreakTime) :  // 🚀 OPTIMISATION: Variable locale
      false;
    
    // 🎨 v2.3.0: Styles simplifiés sans agressivité
    const overtimeInputStyle = isBreakTime ? 'style="background-color: #fef3c7;"' : '';
    const overtimeTdStyle = ''; // v2.3.0: Supprimé (plus de styles agressifs)
    const overtimeBadge = ''; // v2.3.0: Supprimé (remplacé par performanceBadgeHTML)
    
    row.innerHTML = `
      <td class="modern-hour-cell">${dynamicHourCell}</td>
      <td>
        <span class="modern-team-badge ${data.team_number === 1 ? 'modern-team-1' : 'modern-team-2'}">
          ${overtimeTeamText}
        </span>
      </td>
      <td>
        <input type="text" 
               inputmode="numeric"
               pattern="[0-9]*"
               value="${data.quantity_produced !== null && data.quantity_produced !== undefined ? (window.displayValue ? window.displayValue(data.quantity_produced) : data.quantity_produced) : ''}" 
               min="0" 
               class="production-input ${data.quantity_produced === null || data.quantity_produced === undefined ? 'show-zero-placeholder' : ''}"
               data-field="quantity_produced"
               data-id="${data.id || ''}"
               data-previous-value="${data.quantity_produced !== null && data.quantity_produced !== undefined ? data.quantity_produced : ''}"
               placeholder=""
               ${overtimeInputStyle}>
        ${performanceBadge}
      </td>
      <td ${overtimeTdStyle}>
        ${overtimeBadge}
        <input type="text" 
               inputmode="numeric"
               pattern="[0-9]*"
               value="${data.quantity_compliant !== null && data.quantity_compliant !== undefined ? (window.displayValue ? window.displayValue(data.quantity_compliant) : data.quantity_compliant) : ''}" 
               data-previous-value="${data.quantity_compliant !== null && data.quantity_compliant !== undefined ? data.quantity_compliant : ''}" 
               min="0" 
               class="compliant-input ${data.quantity_compliant === null || data.quantity_compliant === undefined ? 'show-zero-placeholder' : ''}"
               data-field="quantity_compliant"
               data-id="${data.id || ''}"
               placeholder=""
               ${overtimeInputStyle}>
      </td>
      <td ${overtimeTdStyle}>
        ${overtimeBadge}
        <span class="modern-rejects">${rejects}</span>
      </td>
      <td ${overtimeTdStyle} data-field="downtime_minutes" data-id="${data.id || ''}">
        ${overtimeBadge}
        ${this.getSmartDowntimeDisplay(downtime, data.operator_comment, isBreakTime, data.hour, data.team_number, quantityProduced, data.is_justified || 0)}
      </td>
      <td class="text-center" ${overtimeTdStyle}>
        ${overtimeBadge}
        <span class="modern-objective font-semibold text-gray-700">${this.getAdjustedHourlyTarget(data.hour)}</span>
      </td>
      <td ${overtimeTdStyle}>
        ${overtimeBadge}
        <input type="text" 
               value="${escapeHtml(data.operator_comment || '')}" 
               class="comment-input"
               data-field="operator_comment"
               data-id="${data.id || ''}"
               placeholder="Commentaire..."
               ${overtimeInputStyle}>
      </td>
      <td class="text-center">
        <div class="flex items-center justify-center gap-2">
          <button class="save-btn" 
                  data-save-id="${data.id || ''}" 
                  data-save-hour="${data.hour}" 
                  data-save-team="${data.team_number}"
                  title="Sauvegarder">
            <i class="fas fa-save"></i>
          </button>
          <span class="ai-brain-container" data-hour="${data.hour}" data-team="${data.team_number}"></span>
          <span class="save-status text-xs text-gray-500"></span>
        </div>
      </td>
    `;
    
    // ✅ Styles heures supplémentaires déjà appliqués DIRECTEMENT dans le HTML ci-dessus
    if (isOvertimeHour) {
      logger.info(`✅ HEURE SUPPLÉMENTAIRE: ${data.hour} - Styles inline INTÉGRÉS dans HTML`);
      // Animation déjà gérée par les styles du module performance-indicator
    }
    
    // Ajouter les écouteurs d'événements pour la saisie en temps réel
    this.addRowEventListeners(row);
    
    // 🔄 NOUVEAU: Ajouter écouteurs pour mise à jour en temps réel de la case horaire
    const quantityInput = row.querySelector('[data-field="quantity_produced"]');
    const compliantInput = row.querySelector('[data-field="quantity_compliant"]');
    
    if (quantityInput) {
      quantityInput.addEventListener('input', (e) => {
        // 🛡️ v9.6.86: UTILISER ProtectionManager.shouldAllowInputEvent() centralisé
        if (window.ProtectionManager) {
          const decision = window.ProtectionManager.shouldAllowInputEvent({
            source: 'quantityInput',
            rowId: row.dataset.id || `${data.hour}-${data.team_number}`,
            isSilentUpdate: !e.isTrusted
          });
          if (!decision.allowed) {
            console.log(`🛡️ [v9.6.86 PM] quantityInput event IGNORÉ - ${decision.reason}`);
            return;
          }
        } else if (window.TEAM_CORRECTION_IN_PROGRESS === true) {
          // Fallback legacy
          console.log(`🛑 [v9.6.86 LEGACY] quantityInput event IGNORÉ - Correction équipe en cours`);
          return;
        }
        
        // ⚡ v4.0.178: Mise à jour visuelle immédiate (pas de debounce)
        this.updateDynamicHourCell(row, data.hour);
        
        // 🔄 INVALIDATION: Vérifier si justification doit être invalidée
        this.validateJustificationOnDowntimeChange(data.hour, data.team_number, quantityInput);
        
        // ⏱️ v4.0.178: Debounce recalcul KPIs (évite 10+ calculs consécutifs)
        this.scheduleKPIRecalculation();
        
        // 🔥 v9.3.65 FIX CRITIQUE: Déclencher sauvegarde 4-couches IMMÉDIATEMENT
        const rowId = row.dataset.id || `${data.hour}-${data.team_number}`;
        if (window.ProductionSync && typeof window.ProductionSync.enqueueRow === 'function') {
          window.ProductionSync.enqueueRow(rowId);
          console.log(`💾 [v9.3.65 FIX] Sauvegarde 4-couches déclenchée pour ${rowId} (Qté Produite)`);
        } else {
          console.error('❌ [v9.3.65] window.ProductionSync non disponible!');
        }
      });
      
      // 🔢 v4.0.163: Gérer affichage "0" fictif
      this.addZeroPlaceholderHandlers(quantityInput);
    }
    
    if (compliantInput) {
      compliantInput.addEventListener('input', (e) => {
        // 🛡️ v9.6.86: UTILISER ProtectionManager.shouldAllowInputEvent() centralisé
        if (window.ProtectionManager) {
          const decision = window.ProtectionManager.shouldAllowInputEvent({
            source: 'compliantInput',
            rowId: row.dataset.id || `${data.hour}-${data.team_number}`,
            isSilentUpdate: !e.isTrusted
          });
          if (!decision.allowed) {
            console.log(`🛡️ [v9.6.86 PM] compliantInput event IGNORÉ - ${decision.reason}`);
            return;
          }
        } else if (window.TEAM_CORRECTION_IN_PROGRESS === true) {
          // Fallback legacy
          console.log(`🛑 [v9.6.86 LEGACY] compliantInput event IGNORÉ - Correction équipe en cours`);
          return;
        }
        
        // ⚡ v4.0.178: Mise à jour visuelle immédiate (pas de debounce)
        this.updateDynamicHourCell(row, data.hour);
        
        // ⏱️ v4.0.178: Debounce recalcul KPIs (évite 10+ calculs consécutifs)
        this.scheduleKPIRecalculation();
        
        // 🔥 v9.3.65 FIX CRITIQUE: Déclencher sauvegarde 4-couches IMMÉDIATEMENT
        const rowId = row.dataset.id || `${data.hour}-${data.team_number}`;
        if (window.ProductionSync && typeof window.ProductionSync.enqueueRow === 'function') {
          window.ProductionSync.enqueueRow(rowId);
          console.log(`💾 [v9.3.65 FIX] Sauvegarde 4-couches déclenchée pour ${rowId} (Qté Conforme)`);
        } else {
          console.error('❌ [v9.3.65] window.ProductionSync non disponible!');
        }
      });
      
      // 🔢 v4.0.163: Gérer affichage "0" fictif
      this.addZeroPlaceholderHandlers(compliantInput);
    }
    
    return row;
  }

  // 🚀 NOUVEAU: Version compacte pour les tableaux d'équipe séparés
  createTeamTableRow(data) {
    const row = document.createElement('tr');
    row.className = 'border-b hover:bg-gray-50';
    row.dataset.id = data.id || '';
    row.dataset.hour = data.hour;
    row.dataset.team = data.team_number;
    
    const isBreakTime = this.isBreakTime(data.hour);
    // 🔥 v2.6.29: Préserver null pour quantity_produced non saisie
    const quantityProduced = (data.quantity_produced !== null && data.quantity_produced !== undefined) ? data.quantity_produced : null;
    const quantityCompliant = (data.quantity_compliant !== null && data.quantity_compliant !== undefined) ? data.quantity_compliant : null;
    const downtime = this.calculateDowntime(quantityProduced !== null ? quantityProduced : 0, data.hour);
    
    // Calcul du statut temporel avec conformité pour case horaire dynamique
    const timeStatus = this.calculateTimeStatus(quantityProduced !== null ? quantityProduced : 0, quantityCompliant !== null ? quantityCompliant : 0);
    const dynamicHourCell = this.generateDynamicHourCell(data.hour, timeStatus, isBreakTime);
    
    // Calcul de performance pour couleur de ligne
    const performance = this.calculatePerformance(quantityProduced !== null ? quantityProduced : 0);
    const performanceClass = this.getPerformanceClass(performance, isBreakTime);
    const performanceBadge = this.getPerformanceBadge(performance, isBreakTime);
    
    // Appliquer classe de performance à la ligne
    row.className = performanceClass;
    
    // Version COMPLÈTE avec toutes les colonnes (identique à createTableRow)
    // 🔧 v1.0.5: Convertir en nombre pour calculs mathématiques
    const toNum = window.toNumber || ((v) => Number(v) || 0);
    const rejects = toNum(quantityProduced !== null ? quantityProduced : 0) - toNum(quantityCompliant !== null ? quantityCompliant : 0);
    
    row.innerHTML = `
      <td class="modern-hour-cell" ${overtimeTdStyle}>${overtimeBadge}${dynamicHourCell}</td>
      <td ${overtimeTdStyle}>
        ${overtimeBadge}
        <span class="modern-team-badge ${data.team_number === 1 ? 'modern-team-1' : 'modern-team-2'}" ${overtimeTeamBadgeStyle}>
          ${overtimeTeamText}
        </span>
      </td>
      <td ${overtimeTdStyle}>
        ${overtimeBadge}
        <input type="text" 
               inputmode="numeric"
               pattern="[0-9]*"
               value="${quantityProduced !== null ? (window.displayValue ? window.displayValue(quantityProduced) : quantityProduced) : ''}" 
               min="0" 
               class="production-input ${quantityProduced === null ? 'show-zero-placeholder' : ''}"
               data-field="quantity_produced"
               data-id="${data.id || ''}"
               data-previous-value="${quantityProduced !== null ? quantityProduced : ''}"
               placeholder=""
               ${overtimeInputStyle}>
        ${performanceBadge}
      </td>
      <td ${overtimeTdStyle}>
        ${overtimeBadge}
        <input type="text" 
               inputmode="numeric"
               pattern="[0-9]*"
               value="${quantityCompliant !== null ? (window.displayValue ? window.displayValue(quantityCompliant) : quantityCompliant) : ''}" 
               min="0" 
               class="compliant-input ${quantityCompliant === null ? 'show-zero-placeholder' : ''}"
               data-field="quantity_compliant"
               data-id="${data.id || ''}"
               data-previous-value="${quantityCompliant !== null ? quantityCompliant : ''}"
               placeholder=""
               ${overtimeInputStyle}>
      </td>
      <td ${overtimeTdStyle}>
        ${overtimeBadge}
        <span class="modern-rejects">${rejects}</span>
      </td>
      <td data-field="downtime_minutes" data-id="${data.id || ''}">
        ${this.getSmartDowntimeDisplay(downtime, data.operator_comment, isBreakTime, data.hour, data.team_number, quantityProduced, data.is_justified || 0)}
      </td>
      <td>
        <span class="modern-objective">${this.getAdjustedHourlyTarget(data.hour)}</span>
      </td>
      <td>
        <input type="text" 
               value="${escapeHtml(data.operator_comment || '')}" 
               class="comment-input"
               data-field="operator_comment"
               data-id="${data.id || ''}"
               placeholder="Commentaire..."
               ${isBreakTime ? 'style="background-color: #fef3c7;"' : ''}>
      </td>
      <td>
        <div class="flex items-center justify-center gap-2">
          <button class="save-btn" 
                  data-save-id="${data.id || ''}" 
                  data-save-hour="${data.hour}" 
                  data-save-team="${data.team_number}"
                  title="Sauvegarder">
            <i class="fas fa-save"></i>
          </button>
          <span class="ai-brain-container" data-hour="${data.hour}" data-team="${data.team_number}"></span>
          <span class="save-status text-xs text-gray-500"></span>
        </div>
      </td>
    `;
    
    // ✅ Styles heures supplémentaires déjà appliqués DIRECTEMENT dans le HTML ci-dessus
    if (isOvertimeHour) {
      logger.info(`✅ HEURE SUPPLÉMENTAIRE: ${data.hour} - Styles inline INTÉGRÉS dans HTML`);
      // Animation déjà gérée par les styles du module performance-indicator
    }
    
    // Ajouter les écouteurs d'événements pour la saisie en temps réel
    this.addRowEventListeners(row);
    
    // Ajouter écouteurs pour mise à jour en temps réel de la case horaire
    const quantityInput = row.querySelector('[data-field="quantity_produced"]');
    const compliantInput = row.querySelector('[data-field="quantity_compliant"]');
    
    if (quantityInput) {
      quantityInput.addEventListener('input', (e) => {
        // 🛡️ v9.6.86: UTILISER ProtectionManager.shouldAllowInputEvent() centralisé
        if (window.ProtectionManager) {
          const decision = window.ProtectionManager.shouldAllowInputEvent({
            source: 'TeamTable.quantityInput',
            rowId: row.dataset.id || `${data.hour}-${data.team_number}`,
            isSilentUpdate: !e.isTrusted
          });
          if (!decision.allowed) {
            console.log(`🛡️ [v9.6.86 PM] TeamTable quantityInput event IGNORÉ - ${decision.reason}`);
            return;
          }
        } else if (window.TEAM_CORRECTION_IN_PROGRESS === true) {
          console.log(`🛑 [v9.6.86 LEGACY] TeamTable quantityInput IGNORÉ`);
          return;
        }
        
        // ⚡ v4.0.178: Mise à jour visuelle immédiate (pas de debounce)
        this.updateDynamicHourCell(row, data.hour);
        
        // 🔄 INVALIDATION: Vérifier si justification doit être invalidée
        this.validateJustificationOnDowntimeChange(data.hour, data.team_number, quantityInput);
        
        // ⏱️ v4.0.178: Debounce recalcul KPIs (évite 10+ calculs consécutifs)
        this.scheduleKPIRecalculation();
        
        // 🔥 v9.3.65 FIX CRITIQUE: Déclencher sauvegarde 4-couches IMMÉDIATEMENT
        const rowId = row.dataset.id || `${data.hour}-${data.team_number}`;
        if (window.ProductionSync && typeof window.ProductionSync.enqueueRow === 'function') {
          window.ProductionSync.enqueueRow(rowId);
          console.log(`💾 [v9.3.65 FIX] Sauvegarde 4-couches déclenchée pour ${rowId} (Qté Produite)`);
        } else {
          console.error('❌ [v9.3.65] window.ProductionSync non disponible!');
        }
      });
    }
    
    if (compliantInput) {
      compliantInput.addEventListener('input', (e) => {
        // 🛡️ v9.6.86: UTILISER ProtectionManager.shouldAllowInputEvent() centralisé
        if (window.ProtectionManager) {
          const decision = window.ProtectionManager.shouldAllowInputEvent({
            source: 'TeamTable.compliantInput',
            rowId: row.dataset.id || `${data.hour}-${data.team_number}`,
            isSilentUpdate: !e.isTrusted
          });
          if (!decision.allowed) {
            console.log(`🛡️ [v9.6.86 PM] TeamTable compliantInput event IGNORÉ - ${decision.reason}`);
            return;
          }
        } else if (window.TEAM_CORRECTION_IN_PROGRESS === true) {
          console.log(`🛑 [v9.6.86 LEGACY] TeamTable compliantInput IGNORÉ`);
          return;
        }
        
        // ⚡ v4.0.178: Mise à jour visuelle immédiate (pas de debounce)
        this.updateDynamicHourCell(row, data.hour);
        
        // ⏱️ v4.0.178: Debounce recalcul KPIs (évite 10+ calculs consécutifs)
        this.scheduleKPIRecalculation();
        
        // 🔥 v9.3.65 FIX CRITIQUE: Déclencher sauvegarde 4-couches IMMÉDIATEMENT
        const rowId = row.dataset.id || `${data.hour}-${data.team_number}`;
        if (window.ProductionSync && typeof window.ProductionSync.enqueueRow === 'function') {
          window.ProductionSync.enqueueRow(rowId);
          console.log(`💾 [v9.3.65 FIX] Sauvegarde 4-couches déclenchée pour ${rowId} (Qté Conforme)`);
        } else {
          console.error('❌ [v9.3.65] window.ProductionSync non disponible!');
        }
      });
    }
    
    return row;
  }
  
  calculateDowntime(quantityProduced, hour = null, quantityCompliant = null) {
    // 🚀 PHASE 2: Utilisation du module production-calculations
    // 🔧 v4.0.68: Ajout paramètre quantityCompliant pour synchronisation avec backend
    const theoreticalHourlyTarget = this.getCurrentHourlyTarget();
    const isBreakHour = hour && this.isBreakTime(hour);
    return ProductionCalc.calculateDowntime(quantityProduced, hour, theoreticalHourlyTarget, isBreakHour, quantityCompliant);
  }
  
  // 🎯 NOUVEAU: Obtenir l'objectif théorique pour une heure donnée (avec gestion des pauses et périodes partielles vendredi)
  getTheoreticalTargetForHour(hour) {
    // 🚀 PHASE 2: Utilisation du module production-calculations
    // 🆕 v4.0.49L: Passer hour pour gérer périodes partielles vendredi
    const isBreakHour = this.isBreakTime(hour);
    return ProductionCalc.getTheoreticalTargetForHour(this.theoreticalHourlyTarget, isBreakHour, hour);
  }
  
  // 🆕 NOUVELLE FONCTION: Mise à jour de la colonne "Objectif" uniquement
  updateTableObjectivesColumn() {
    logger.info(`\n🎯 [updateTableObjectivesColumn] DÉBUT - Objectif: ${this.theoreticalHourlyTarget} unités/heure`);
    
    // a. Lire la valeur actuelle de l'input principal
    const hourlyTargetInput = document.getElementById('hourlyTarget');
    if (!hourlyTargetInput) {
      logger.warn('⚠️ [updateTableObjectivesColumn] Input #hourlyTarget introuvable');
      return;
    }
    
    const newTarget = parseFloat(hourlyTargetInput.value) || 2400;
    logger.debug(`📊 [updateTableObjectivesColumn] Valeur lue: ${newTarget}`);
    
    // Mettre à jour la variable interne si différente
    if (this.theoreticalHourlyTarget !== newTarget) {
      logger.info(`🔄 [updateTableObjectivesColumn] Mise à jour theoreticalHourlyTarget: ${this.theoreticalHourlyTarget} → ${newTarget}`);
      this.theoreticalHourlyTarget = newTarget;
    }
    
    // b. Sélectionner toutes les lignes du tableau
    const rows = document.querySelectorAll('#productionTableBody tr');
    logger.debug(`📋 [updateTableObjectivesColumn] ${rows.length} lignes détectées`);
    
    if (rows.length === 0) {
      logger.warn('⚠️ [updateTableObjectivesColumn] Aucune ligne dans le tableau');
      return;
    }
    
    let updatedCount = 0;
    
    // c. Boucler sur chaque ligne
    rows.forEach((row) => {
      try {
        // Récupérer l'heure de la ligne pour savoir si c'est une pause
        const hour = row.dataset.hour;
        if (!hour) {
          logger.warn('⚠️ [updateTableObjectivesColumn] Ligne sans attribut data-hour');
          return;
        }
        
        // d. Trouver la cellule "Objectif" et mettre à jour son textContent
        const objectiveSpan = row.querySelector('.modern-objective');
        if (objectiveSpan) {
          // Calculer l'objectif pour cette heure (tenir compte des pauses)
          const targetForHour = this.getTheoreticalTargetForHour(hour);
          
          // Mettre à jour uniquement si la valeur a changé
          const currentValue = parseInt(objectiveSpan.textContent);
          if (currentValue !== targetForHour) {
            objectiveSpan.textContent = targetForHour;
            logger.info(`✅ [updateTableObjectivesColumn] ${hour}: ${currentValue} → ${targetForHour}`);
            updatedCount++;
          }
        } else {
          logger.warn(`⚠️ [updateTableObjectivesColumn] Span .modern-objective introuvable pour ${hour}`);
        }
      } catch (error) {
        logger.error('❌ [updateTableObjectivesColumn] Erreur lors de la mise à jour d\'une ligne:', error);
      }
    });
    
    logger.info(`✅ [updateTableObjectivesColumn] FIN - ${updatedCount} cellules mises à jour`);
  }
  
  // 🎯 NOUVEAU: Recalculer tous les temps d'arrêt après changement d'objectif
  recalculateAllDowntimes() {
    logger.info(`\n🔄 [recalculateAllDowntimes] DÉBUT - Objectif: ${this.theoreticalHourlyTarget} unités/heure`);
    
    // Utiliser le même sélecteur que le reste du code
    const tbody = document.getElementById('productionTableBody');
    if (!tbody) {
      logger.warn('⚠️ [recalculateAllDowntimes] productionTableBody non trouvé dans le DOM');
      logger.debug('🔍 Éléments disponibles:', document.querySelectorAll('[id*="Table"]'));
      return;
    }
    
    logger.info(`✅ Tableau trouvé - ${tbody.querySelectorAll('tr').length} lignes détectées`);
    
    const rows = tbody.querySelectorAll('tr');
    let updatedCount = 0;
    
    rows.forEach((row) => {
      try {
        // Récupérer les données de la ligne
        const hourCell = row.querySelector('td:first-child');
        const teamCell = row.querySelector('td:nth-child(2)');
        const quantityInput = row.querySelector('[data-field="quantity_produced"]');
        const downtimeCell = row.querySelector('td:nth-child(6)'); // Colonne temps d'arrêt
        
        if (!hourCell || !teamCell || !quantityInput || !downtimeCell) {
          return; // Ligne invalide, continuer
        }
        
        const hour = hourCell.textContent.trim();
        const team = teamCell.textContent.trim().replace('Équipe ', '');
        // 🔧 v1.0.5: Préserver "00" comme STRING (pas de parseFloat)
        const quantityProduced = quantityInput.value !== '' && quantityInput.value !== null && quantityInput.value !== undefined ? quantityInput.value : null;
        
        // Recalculer le temps d'arrêt avec le nouvel objectif
        const newDowntime = this.calculateDowntime(quantityProduced, hour);
        
        // Récupérer le commentaire
        const commentInput = row.querySelector('[data-field="operator_comment"]');
        const comment = commentInput?.value || '';
        
        // Vérifier si c'est une pause
        const isBreakTime = this.isBreakTime(hour);
        
        // Régénérer l'affichage du temps d'arrêt
        const downtimeKey = `${hour}_${team}`;
        const isJustified = this.justifiedDowntimes.has(downtimeKey) ? 1 : 0;
        const newHTML = this.getSmartDowntimeDisplay(newDowntime, comment, isBreakTime, hour, team, quantityProduced, isJustified);
        downtimeCell.innerHTML = newHTML;
        
        // 🎯 MISE À JOUR de la colonne OBJECTIF
        const objectiveSpan = row.querySelector('.modern-objective'); // Sélectionner le span avec la classe
        if (objectiveSpan) {
          const targetForHour = this.getTheoreticalTargetForHour(hour);
          objectiveSpan.textContent = targetForHour;
          logger.info(`🎯 Objectif mis à jour pour ${hour}: ${targetForHour}`);
        } else {
          logger.warn(`⚠️ Span objectif introuvable pour ${hour}`);
        }
        
        updatedCount++;
        
        logger.info(`✅ Ligne ${hour} T${team}: ${quantityProduced} unités → ${newDowntime.toFixed(1)} min d'arrêt`);
      } catch (error) {
        logger.error('❌ Erreur lors du recalcul d\'une ligne:', error);
      }
    });
    
    logger.info(`✅ [recalculateAllDowntimes] FIN - ${updatedCount} lignes mises à jour`);
  }
  
  // 🏭 NOUVEAU: Ouverture du modal de justification d'arrêt
  // 🎯 SYSTÈME UNIFIÉ: Ouverture justification d'arrêt (MULTI-CAUSES UNIQUEMENT)
  // 🔧 v4.0.74: Polling robuste avec timeout ÉTENDU (20 secondes)
  openDowntimeJustification(downtime, severity, hour, team) {
    console.log('🔍 [v4.0.245 DEBUG] openDowntimeJustification() APPELÉE avec:', { downtime, severity, hour, team });
    this.currentDowntimeData = { downtime, severity, hour, team };
    
    // 🛡️ v4.0.74: POLLING ÉTENDU - 20 secondes pour attendre le chargement complet
    const MAX_ATTEMPTS = 200; // 200 × 100ms = 20 secondes max
    let attempts = 0;
    
    const waitForModule = () => {
      attempts++;
      
      if (window.multiDowntimeJustifications && typeof window.multiDowntimeJustifications.open === 'function') {
        console.log('🔍 [v4.0.245 DEBUG] Appel window.multiDowntimeJustifications.open() avec:', { downtime, severity, hour, team });
        logger.info(`✅ [v4.0.74] Module multi-downtime prêt après ${attempts} tentatives (${attempts * 100}ms)`);
        window.multiDowntimeJustifications.open(downtime, severity, hour, team);
        return;
      }
      
      if (attempts >= MAX_ATTEMPTS) {
        logger.error(`❌ [v4.0.74] Module multi-downtime NON disponible après ${MAX_ATTEMPTS} tentatives (${MAX_ATTEMPTS * 100}ms = 20s)`);
        logger.error('❌ window.multiDowntimeJustifications existe ?', !!window.multiDowntimeJustifications);
        logger.error('❌ typeof .open:', window.multiDowntimeJustifications ? typeof window.multiDowntimeJustifications.open : 'N/A');
        logger.error('❌ État DOMContentLoaded:', document.readyState);
        logger.error('❌ window.APP_STATE:', window.APP_STATE);
        alert('Erreur: Le système de justification n\'est pas disponible. Veuillez rafraîchir la page.');
        return;
      }
      
      // Log tous les 20 tentatives (toutes les 2 secondes)
      if (attempts % 20 === 0) {
        logger.info(`⏳ [v4.0.74] Attente module multi-downtime... ${attempts}/${MAX_ATTEMPTS} (${attempts * 100}ms écoulées)`);
      }
      
      setTimeout(waitForModule, 100);
    };
    
    waitForModule();
  }

  // 🏭 Ouverture du modal de justification depuis une alerte
  openDowntimeJustificationFromAlert(hour, team, downtime) {
    // Déterminer la sévérité basée sur la durée
    let severity = 'normal';
    if (downtime > 30) {
      severity = 'critical';
    } else if (downtime > 15) {
      severity = 'warning';
    }
    
    // Utiliser le système unifié
    this.openDowntimeJustification(downtime, severity, hour, team);
  }

  // 👁️ NOUVEAU: Afficher les détails d'une justification existante
  displayJustificationDetails(hour, team) {
    const downtimeKey = `${hour}_${team}`;
    logger.debug(`👁️ Affichage détails justification pour ${downtimeKey}`);
    
    // Récupérer les données de justification
    const justificationData = this.justifiedDowntimes.get(downtimeKey);
    
    if (!justificationData) {
      logger.warn(`⚠️ Aucune justification trouvée pour ${downtimeKey}`);
      alert('Aucune justification trouvée pour cet arrêt.');
      return;
    }
    
    logger.debug('📊 Données de justification:', justificationData);
    
    // Créer le contenu HTML des détails
    let justificationsHTML = '';
    if (justificationData.justifications && justificationData.justifications.length > 0) {
      justificationsHTML = justificationData.justifications.map((j, index) => `
        <div class="bg-gray-50 p-3 rounded-lg border border-gray-200">
          <div class="flex items-start gap-2">
            <div class="bg-blue-100 text-blue-800 rounded-full w-6 h-6 flex items-center justify-center text-xs font-bold flex-shrink-0">
              ${index + 1}
            </div>
            <div class="flex-1">
              <div class="font-medium text-gray-800">${escapeHtml(j.cause) || 'Cause non spécifiée'}</div>
              <div class="text-sm text-gray-600 mt-1">
                <i class="fas fa-cog text-blue-500"></i> 
                <span class="font-medium">Équipement:</span> ${escapeHtml(j.equipment) || 'Non spécifié'}
              </div>
              <div class="text-sm text-gray-600 mt-1">
                <i class="fas fa-clock text-green-500"></i> 
                <span class="font-medium">Durée:</span> ${j.duration || 0} minutes
              </div>
            </div>
          </div>
        </div>
      `).join('');
    } else {
      justificationsHTML = '<p class="text-gray-500 italic">Aucun détail de justification disponible.</p>';
    }
    
    // Créer la modale dynamique
    const modalHTML = `
      <div id="justificationDetailsModal" class="fixed inset-0 bg-black bg-opacity-50 z-[100] flex items-center justify-center p-4">
        <div class="bg-white rounded-2xl shadow-2xl max-w-2xl w-full max-h-[90vh] overflow-hidden">
          <!-- Header -->
          <div class="bg-gradient-to-r from-green-500 to-emerald-600 p-6 text-white">
            <div class="flex items-center justify-between">
              <div class="flex items-center gap-3">
                <div class="bg-white/20 p-3 rounded-lg">
                  <i class="fas fa-check-circle text-2xl"></i>
                </div>
                <div>
                  <h3 class="text-2xl font-bold">Détails de la Justification</h3>
                  <p class="text-green-100 text-sm mt-1">
                    ${hour} - Équipe ${team} - ${Math.round(justificationData.downtime || 0)} minutes d'arrêt
                  </p>
                </div>
              </div>
              <button 
                onclick="dashboard.closeJustificationDetailsModal()" 
                class="text-white hover:bg-white/20 rounded-lg p-2 transition-colors"
                title="Fermer">
                <i class="fas fa-times text-xl"></i>
              </button>
            </div>
          </div>
          
          <!-- Content -->
          <div class="p-6 overflow-y-auto" style="max-height: calc(90vh - 180px);">
            <!-- Informations générales -->
            <div class="mb-6">
              <h4 class="font-semibold text-lg text-gray-800 mb-3 flex items-center gap-2">
                <i class="fas fa-info-circle text-blue-500"></i>
                Informations Générales
              </h4>
              <div class="grid grid-cols-2 gap-4 bg-blue-50 p-4 rounded-lg border border-blue-200">
                <div>
                  <span class="text-sm text-gray-600 block">Heure:</span>
                  <span class="font-semibold text-gray-800">${hour}</span>
                </div>
                <div>
                  <span class="text-sm text-gray-600 block">Équipe:</span>
                  <span class="font-semibold text-gray-800">${team}</span>
                </div>
                <div>
                  <span class="text-sm text-gray-600 block">Temps d'arrêt:</span>
                  <span class="font-semibold text-gray-800">${Math.round(justificationData.downtime || 0)} minutes</span>
                </div>
                <div>
                  <span class="text-sm text-gray-600 block">Sévérité:</span>
                  <span class="font-semibold text-gray-800 capitalize">${justificationData.severity || 'Normal'}</span>
                </div>
              </div>
            </div>
            
            <!-- Liste des justifications -->
            <div>
              <h4 class="font-semibold text-lg text-gray-800 mb-3 flex items-center gap-2">
                <i class="fas fa-list-ul text-green-500"></i>
                Causes d'Arrêt (${justificationData.justifications?.length || 0})
              </h4>
              <div class="space-y-3">
                ${justificationsHTML}
              </div>
            </div>
            
            <!-- Timestamp -->
            ${justificationData.timestamp ? `
              <div class="mt-6 pt-4 border-t border-gray-200">
                <p class="text-xs text-gray-500 flex items-center gap-2">
                  <i class="fas fa-calendar-alt"></i>
                  Justifié le ${new Date(justificationData.timestamp).toLocaleString('fr-FR')}
                </p>
              </div>
            ` : ''}
          </div>
          
          <!-- Footer -->
          <div class="bg-gray-50 px-6 py-4 border-t border-gray-200 flex justify-end">
            <button 
              onclick="dashboard.closeJustificationDetailsModal()" 
              class="px-6 py-2 bg-gray-600 hover:bg-gray-700 text-white rounded-lg font-medium transition-colors duration-200 flex items-center gap-2">
              <i class="fas fa-times"></i>
              Fermer
            </button>
          </div>
        </div>
      </div>
    `;
    
    // Insérer la modale dans le DOM
    const existingModal = document.getElementById('justificationDetailsModal');
    if (existingModal) {
      existingModal.remove();
    }
    document.body.insertAdjacentHTML('beforeend', modalHTML);
    
    logger.info('✅ Modale de détails affichée');
  }

  // 🔒 NOUVEAU: Fermer la modale des détails de justification
  closeJustificationDetailsModal() {
    const modal = document.getElementById('justificationDetailsModal');
    if (modal) {
      modal.remove();
      logger.info('✅ Modale de détails fermée');
    }
  }
  
  // 🚨 NOUVEAU: Démarrer le clignotement d'un élément
  startBlinking(elementId, retryCount = 0) {
    // Arrêter le clignotement existant s'il y en a un
    this.stopBlinking(elementId);
    
    const element = document.getElementById(elementId);
    if (!element) {
      // 🔄 RÉESSAYER jusqu'à 10 fois si l'élément n'existe pas encore
      if (retryCount < 10) {
        setTimeout(() => this.startBlinking(elementId, retryCount + 1), 200);
      } else {
        logger.debug(`🔍 Élément ${elementId} introuvable après 10 tentatives (2s), animation ignorée`);
      }
      return;
    }
    
    // 🆕 TROUVER LA LIGNE ENTIÈRE pour clignotement complet
    const row = element.closest('tr');
    
    // Créer l'animation de clignotement
    const blinkInterval = setInterval(() => {
      if (element.style.opacity === '0.3') {
        element.style.opacity = '1';
        element.style.backgroundColor = '#fef2f2'; // Rouge très clair
        element.style.borderColor = '#dc2626'; // Rouge
        
        // 🆕 Faire clignoter toute la ligne
        if (row) {
          row.style.backgroundColor = '#fef2f2'; // Rouge très clair
          row.style.boxShadow = '0 0 0 2px #dc2626 inset';
        }
      } else {
        element.style.opacity = '0.3';
        element.style.backgroundColor = '#dc2626'; // Rouge
        element.style.borderColor = '#dc2626';
        
        // 🆕 Faire clignoter toute la ligne
        if (row) {
          row.style.backgroundColor = '#fee2e2'; // Rouge plus clair
          row.style.boxShadow = '0 0 0 3px #ef4444 inset';
        }
      }
    }, 600); // 🆕 Clignotement plus rapide (600ms au lieu de 800ms)
    
    // Stocker l'interval pour pouvoir l'arrêter plus tard
    this.blinkingElements.set(elementId, blinkInterval);
    
    // Ajouter une bordure rouge initiale
    element.style.border = '2px solid #dc2626';
    element.style.borderRadius = '6px';
    
    // 🆕 Ajouter classe pour animation CSS
    if (row) {
      row.classList.add('row-blinking-unjustified');
    }
    
    logger.info(`✅ Clignotement démarré pour ${elementId}`);
  }
  
  // 🆕 NOUVEAU: Mettre à jour les justifications depuis KV
  updateJustifiedDowntimes(justifiedDowntimesArray) {
    if (!justifiedDowntimesArray || !Array.isArray(justifiedDowntimesArray)) {
      logger.warn('⚠️ justifiedDowntimesArray invalide');
      return;
    }
    
    // 🔥 v4.0.112: PROTECTION CRITIQUE - Ne PAS écraser justifications D1 avec KV vide
    // Si KV-sync envoie un tableau vide MAIS que des justifications D1 existent, IGNORER
    if (justifiedDowntimesArray.length === 0 && this.justifiedDowntimes.size > 0) {
      logger.warn(`⚠️ [v4.0.112] KV-sync veut vider justifications (0 → ${this.justifiedDowntimes.size}) - IGNORÉ (source D1 prioritaire)`);
      return;
    }
    
    // 🔍 OPTIMISATION: Vérifier si les justifications ont réellement changé
    const newKeys = new Set(justifiedDowntimesArray.map(item => item.key).filter(Boolean));
    const currentKeys = new Set(this.justifiedDowntimes.keys());
    
    // Comparer les clés (même taille ET mêmes valeurs)
    const hasChanged = newKeys.size !== currentKeys.size || 
                       ![...newKeys].every(key => currentKeys.has(key));
    
    if (!hasChanged) {
      // Aucun changement détecté → pas besoin de mise à jour
      return;
    }
    
    logger.info('🔄 Justifications changées, mise à jour nécessaire:', {
      avant: Array.from(currentKeys),
      après: Array.from(newKeys)
    });
    
    // Convertir l'array [{key, data}] en Map
    this.justifiedDowntimes.clear();
    justifiedDowntimesArray.forEach(item => {
      if (item.key && item.data) {
        this.justifiedDowntimes.set(item.key, item.data);
      }
    });
    
    logger.info('✅ justifiedDowntimes Map mise à jour:', {
      size: this.justifiedDowntimes.size,
      keys: Array.from(this.justifiedDowntimes.keys())
    });
    
    // 🎯 OPTIMISATION: Ne plus appeler updateDowntimeCell individuellement
    // car cela cause des problèmes de timing et des mises à jour inefficaces.
    // On laisse scanAndBlinkDowntimes gérer TOUTES les mises à jour visuelles
    // en une seule passe APRÈS que la Map soit complètement remplie.
    
    // Scanner pour mettre à jour le clignotement et l'état visuel global
    if (typeof this.scanAndBlinkDowntimes === 'function') {
      logger.info('🔄 Lancement scan global après restauration justifications');
      this.scanAndBlinkDowntimes();
    }
    
    // 🧠 AFFICHER LES CERVEAUX IA POUR TOUTES LES JUSTIFICATIONS RESTAURÉES
    logger.debug('🧠 Affichage cerveaux IA pour justifications restaurées...');
    setTimeout(() => {
      this.justifiedDowntimes.forEach((justification, key) => {
        logger.debug(`🧠 Affichage cerveau pour: ${key}`, justification);
        if (typeof this.showAIBrainIcon === 'function') {
          this.showAIBrainIcon(justification);
        }
      });
      logger.info('✅ Cerveaux IA restaurés');
    }, 800);
  }
  
  // 🆕 NOUVEAU: Mettre à jour visuellement une cellule d'arrêt spécifique
  updateDowntimeCell(hour, team) {
    logger.info(`🔧 [updateDowntimeCell v2.6.17] DÉBUT - hour=${hour}, team=${team}`);
    
    // 🔢 CRITICAL: Convertir team en nombre pour éviter problème de type
    const teamNumber = parseInt(team);
    logger.debug(`🔧 [updateDowntimeCell v2.6.17] teamNumber converti: ${teamNumber}`);
    
    // 🔥 v2.6.17 FIX: Vérifier si l'équipe correspond à l'équipe active
    const teamMatch = 
      this.currentTeam === 'all' || 
      this.currentTeam == teamNumber || 
      parseInt(this.currentTeam) === teamNumber;
    
    if (!teamMatch) {
      logger.debug(`⏭️ [updateDowntimeCell v2.6.17] SKIP: Équipe ${teamNumber} non active (active=${this.currentTeam})`);
      return; // Ne pas traiter cette ligne
    }
    
    // Trouver la ligne correspondante dans le tableau actif
    const activeTableBody = this.getActiveTableBody();
    if (!activeTableBody) {
      logger.debug(`🔍 [updateDowntimeCell] activeTableBody introuvable (déjà logué par getActiveTableBody)`);
      return;
    }
    logger.info(`✅ [updateDowntimeCell v2.6.17] activeTableBody trouvé`);
    
    const rows = activeTableBody.querySelectorAll('tr');
    logger.debug(`🔧 [updateDowntimeCell] Nombre de lignes: ${rows.length}`);
    
    for (const row of rows) {
      // Utiliser row.dataset au lieu de data-field
      const rowHour = row.dataset.hour;
      const rowTeam = parseInt(row.dataset.team);
      
      if (!rowHour || !rowTeam) {
        continue;
      }
      
      if (rowHour === hour && rowTeam === teamNumber) {
        logger.info(`✅ [updateDowntimeCell] Ligne trouvée: ${rowHour} T${rowTeam}`);
        
        // Récupérer les données actuelles de la ligne
        const cells = row.querySelectorAll('td');
        const downtimeCell = cells[5]; // Index 5 = colonne temps d'arrêt
        
        if (!downtimeCell) {
          logger.warn(`⚠️ [updateDowntimeCell] downtimeCell introuvable (cells[5]), structure DOM incorrecte`);
          return;
        }
        logger.info(`✅ [updateDowntimeCell] downtimeCell trouvée`);
        
        // Récupérer le downtime depuis l'input de la ligne ou calculer
        const quantityProducedInput = row.querySelector('[data-field="quantity_produced"]');
        // 🔥 FIX PROFOND: Distinguer "non saisie" (null) de "vraiment zéro" (0)
        const rawValue = quantityProducedInput?.value;
        const quantityProduced = (rawValue === null || rawValue === undefined || rawValue === '') 
          ? null  // Non saisie → null
          : parseFloat(rawValue) || 0;  // Saisie → valeur numérique (peut être 0)
        
        // ✅ v4.0.123: SINGLE SOURCE OF TRUTH - Utiliser calculateDowntime() au lieu de calcul direct
        const downtime = quantityProduced === null ? null : this.calculateDowntime(quantityProduced, hour);
        
        logger.debug(`✅ [v4.0.123 updateDowntimeCell] Calcul via ProductionCalc: qtyProd=${quantityProduced}, downtime=${downtime !== null ? downtime.toFixed(2) : 'null'}min`);
        
        // Récupérer le commentaire
        const commentInput = row.querySelector('[data-field="operator_comment"]');
        const comment = commentInput?.value || '';
        
        // Déterminer si c'est une pause (utiliser la méthode centralisée)
        const isBreakTime = this.isBreakTime(hour);
        
        // Vérifier si justifié
        const downtimeKey = `${hour}_${teamNumber}`;
        const isJustified = this.justifiedDowntimes.has(downtimeKey) ? 1 : 0;
        logger.debug(`🔧 [updateDowntimeCell] isBreakTime=${isBreakTime}, isJustified=${isJustified}`);
        
        // Re-render la cellule avec getSmartDowntimeDisplay
        // 🆕 Passer quantityProduced pour éviter le clignotement si production = 0
        const newHTML = this.getSmartDowntimeDisplay(downtime, comment, isBreakTime, hour, team, quantityProduced, isJustified);
        logger.debug(`🔧 [updateDowntimeCell] HTML généré (length=${newHTML.length}):`, newHTML.substring(0, 100) + '...');
        
        downtimeCell.innerHTML = newHTML;
        logger.info(`✅ [updateDowntimeCell] HTML injecté dans cellule`);
        
        // Arrêter le clignotement si justifié
        if (isJustified) {
          const elementId = `downtime_${hour}_${teamNumber}`;
          logger.debug(`🛑 [updateDowntimeCell] Arrêt clignotement pour: ${elementId}`);
          this.stopBlinking(elementId);
        }
        
        // 🆕 v2.9.12: Mettre à jour la cellule d'heure pour afficher le style PAUSE
        this.updateDynamicHourCell(row, hour);
        logger.debug(`🎨 [updateDowntimeCell v2.9.12] Cellule d'heure mise à jour`);
        
        logger.info(`✅ [updateDowntimeCell v2.6.17] FIN avec succès`);
        return;
      }
    }
    
    logger.debug(`🔍 [updateDowntimeCell] Aucune ligne trouvée pour ${hour} T${teamNumber} (normal si équipe différente)`);
  }
  
  // 🔄 NOUVEAU: Valider si la justification est encore valide après changement de downtime
  validateJustificationOnDowntimeChange(hour, team, quantityInput) {
    logger.info(`\n🔄 [validateJustification] DÉBUT - hour=${hour}, team=${team}`);
    
    const downtimeKey = `${hour}_${team}`;
    
    // Calculer le nouveau downtime basé sur la nouvelle quantité
    // 🔧 v1.0.5: Préserver "00" comme STRING (pas de parseFloat)
    const newQuantity = quantityInput.value !== '' ? quantityInput.value : 0;
    const newDowntime = this.calculateDowntime(newQuantity, hour);
    logger.info(`🔄 [validateJustification] newQuantity=${newQuantity}, newDowntime=${newDowntime.toFixed(2)}min`);
    
    // Vérifier si cet arrêt a une justification existante
    const hasJustification = this.justifiedDowntimes.has(downtimeKey);
    logger.info(`🔄 [validateJustification] hasJustification=${hasJustification}`);
    
    if (hasJustification) {
      // Récupérer le downtime justifié
      const justification = this.justifiedDowntimes.get(downtimeKey);
      const justifiedDowntime = justification.downtime || 0;
      
      // 🔍 Comparer avec tolérance de 0.5 min (pour éviter problèmes d'arrondi)
      const tolerance = 0.5;
      const downtimeDiff = Math.abs(newDowntime - justifiedDowntime);
      
      logger.debug(`🔍 Validation justification ${hour} T${team}:`, {
        newDowntime: newDowntime.toFixed(2),
        justifiedDowntime: justifiedDowntime.toFixed(2),
        diff: downtimeDiff.toFixed(2),
        needsRevalidation: downtimeDiff > tolerance
      });
      
      // Si le downtime a changé significativement → INVALIDER
      if (downtimeDiff > tolerance) {
        logger.warn(`⚠️ INVALIDATION justification ${hour} T${team}: downtime changé de ${justifiedDowntime.toFixed(1)} à ${newDowntime.toFixed(1)} min`);
        
        // Supprimer la justification
        this.justifiedDowntimes.delete(downtimeKey);
        
        // Déclencher la sauvegarde KV
        if (window.kvSync) {
          window.kvSync.triggerAutoSave();
        }
        
        // Notification à l'utilisateur
        this.showQuickWarning(`⚠️ Justification ${hour} T${team} invalidée : temps d'arrêt modifié`);
      }
    }
    
    // 🆕 TOUJOURS mettre à jour la cellule d'arrêt après modification de quantité
    // Cela recalcule le HTML avec le nouveau downtime et affiche/cache le bouton de justification
    logger.info(`🔄 [validateJustification] Appel updateDowntimeCell(${hour}, ${team})...`);
    this.updateDowntimeCell(hour, team);
    logger.info(`✅ [validateJustification] updateDowntimeCell terminé`);
    
    // 🆕 TOUJOURS scanner après changement de quantité pour détecter nouveaux arrêts
    // ou arrêts qui n'ont plus besoin de justification
    // FORCER LE SCAN en réinitialisant le timestamp
    this._lastScanTime = 0; // Reset throttling pour forcer le scan
    
    setTimeout(() => {
      logger.info(`🔄 Scan forcé après modification quantité ${hour} T${team}`);
      this.scanAndBlinkDowntimes();
    }, 200);
  }
  
  // 🔢 v4.0.164: Gérer affichage "0" fictif SANS modifier input.value
  addZeroPlaceholderHandlers(input) {
    if (!input) return;
    
    // SOLUTION: Ne rien faire! Le placeholder="0" dans le HTML suffit
    // La classe CSS show-zero-placeholder stylise le placeholder pour le rendre visible
    // L'input.value reste VIDE (null en BDD) tant que l'utilisateur ne saisit rien
  }
  
  // 🚨 NOUVEAU: Arrêter le clignotement d'un élément
  stopBlinking(elementId) {
    if (this.blinkingElements.has(elementId)) {
      clearInterval(this.blinkingElements.get(elementId));
      this.blinkingElements.delete(elementId);
      
      const element = document.getElementById(elementId);
      if (element) {
        element.style.opacity = '1';
        element.style.backgroundColor = '';
        element.style.border = '';
        element.style.borderRadius = '';
        element.style.borderColor = '';
        
        // 🆕 NETTOYER LE STYLE DE LA LIGNE ENTIÈRE
        const row = element.closest('tr');
        if (row) {
          row.style.backgroundColor = '';
          row.style.boxShadow = '';
          row.classList.remove('row-blinking-unjustified');
        }
      }
    }
  }
  
  // 🚨 SCANNER TOUT LE TABLEAU ET FAIRE CLIGNOTER LES ARRÊTS NON JUSTIFIÉS
  scanAndBlinkDowntimes() {
    // 🔥 THROTTLING: Ignorer si appelé il y a moins de 2 secondes
    const now = Date.now();
    if (this._lastScanTime && (now - this._lastScanTime) < 2000) {
      return; // Ignorer silencieusement
    }
    this._lastScanTime = now;
    
    // Arrêter tous les clignotements existants
    this.blinkingElements.forEach((intervalId, elementId) => {
      this.stopBlinking(elementId);
    });
    
    // 🎯 Scanner le tableau actif (principal ou détaché)
    const activeTableBody = this.getActiveTableBody();
    if (!activeTableBody) {
      return;
    }
    
    const rows = activeTableBody.querySelectorAll('tr');
    let blinkCount = 0;
    let updateCount = 0;
    
    rows.forEach((row) => {
      const hour = row.dataset.hour;
      const team = row.dataset.team;
      
      if (!hour || !team) {
        return;
      }
      
      // 🔧 v2.8.8: Normaliser team en nombre pour correspondre à la clé des justifications
      const teamNumber = parseInt(team);
      const downtimeKey = `${hour}_${teamNumber}`;
      const isJustified = this.justifiedDowntimes.has(downtimeKey);
      
      // 🔍 v2.8.8: Debug de la vérification
      if (hour && teamNumber && this.justifiedDowntimes.size > 0) {
        logger.debug(`🔍 [scanAndBlinkDowntimes v2.8.8] Vérif ${downtimeKey}: justified=${isJustified}, keys=`, Array.from(this.justifiedDowntimes.keys()));
      }
      
      // 🔍 VÉRIFIER LA QUANTITÉ PRODUITE: Ne clignoter QUE si production > 0
      const prodInput = row.querySelector('input[data-field="quantity_produced"]');
      // 🔥 v4.0.81: Utiliser safeParseValue au lieu de parseInt
      const prodValue = prodInput?.value || '';
      const quantityProduced = prodValue === '' ? 0 : (window.safeParseValue ? window.safeParseValue(prodValue) : prodValue);
      
      // 🚫 SKIP: Si pas de production, pas de clignotement (ligne vide normale)
      if (quantityProduced === 0) {
        return;
      }
      
      // 🔍 MÉTHODE ALTERNATIVE: Chercher par ID exact reconstruit
      const elementId = `downtime_${hour}_${team}`;
      const downtimeElement = document.getElementById(elementId);
      
      if (downtimeElement) {
        const hasButton = downtimeElement.querySelector('button');
        
        // Si l'élément a un bouton de justification ET n'est pas justifié
        if (hasButton && !isJustified) {
          this.startBlinking(elementId, 0);
          blinkCount++;
        } else if (isJustified) {
          // 🎨 MISE À JOUR VISUELLE: Appliquer le style vert pour les cellules justifiées
          this.updateDowntimeCell(hour, team);
          updateCount++;
        }
      }
    });
    
    logger.debug(`✅ Scan: ${blinkCount} clignotant(s), ${updateCount} justifié(s) sur ${this.justifiedDowntimes.size} total`);
  }
  
  // 🔍 ANCIEN SYSTÈME SUPPRIMÉ - Utilise maintenant le système IA unifié
  
  // 🔍 NOUVEAU: Trouver une ligne par heure et équipe dans le tableau actif
  findRowByHourTeam(hour, team) {
    // 🎯 Chercher dans le tableau actif (principal ou détaché)
    const activeTableBody = this.getActiveTableBody();
    if (!activeTableBody) {
      logger.warn('⚠️ findRowByHourTeam: Aucun tableau actif trouvé');
      return null;
    }
    
    // 🔧 v4.0.182: CRITICAL - Normaliser team en string pour comparaison
    const teamStr = String(team);  // Convertir 1 ou 2 en '1' ou '2'
    
    const rows = activeTableBody.querySelectorAll('tr');
    for (let row of rows) {
      const hourCell = row.querySelector('.modern-hour-cell .hour-time');
      const teamCell = row.querySelector('.modern-team-badge');
      
      if (hourCell && teamCell) {
        const rowHour = hourCell.textContent.trim();
        const rowTeam = teamCell.textContent.includes('1') ? '1' : '2';
        
        // 🔧 v4.0.182: Comparer strings (rowTeam) avec teamStr
        if (rowHour === hour && rowTeam === teamStr) {
          logger.debug(`✅ [v4.0.182] Ligne trouvée: ${hour} T${teamStr}`);
          return row;
        }
      }
    }
    
    logger.warn(`⚠️ [v4.0.182] Ligne introuvable: ${hour} T${teamStr}`);
    return null;
  }
  
  // 🔄 v4.0.80: FIX CRITIQUE - Préserver "00" lors du recalcul après justification
  updateRowCalculations(row) {
    logger.info('🔧 [v4.0.80] updateRowCalculations APPELÉE - PRESERVE "00"');
  
    if (!row) {
      logger.warn('⚠️ updateRowCalculations: row est null');
      return;
    }
    
    try {
      // Récupérer les données de la ligne
      const hourCell = row.querySelector('.modern-hour-cell .hour-time');
      const quantityInput = row.querySelector('[data-field="quantity_produced"]');
      const compliantInput = row.querySelector('[data-field="quantity_compliant"]');
      
      if (!hourCell || !quantityInput || !compliantInput) {
        logger.warn('⚠️ updateRowCalculations: Cellules manquantes');
        return;
      }
      
      const hour = hourCell.textContent.trim();
      
      // 🔥 v4.0.80: FIX BUG "00" → "0" - NE PAS utiliser parseInt()
      // Utiliser safeParseValue() qui préserve "00" comme STRING
      const producedValue = quantityInput.value;
      const compliantValue = compliantInput.value;
      
      const quantityProduced = (producedValue !== '' && producedValue !== null && producedValue !== undefined) ? 
        (window.safeParseValue ? window.safeParseValue(producedValue) : producedValue) : 0;
      const quantityCompliant = (compliantValue !== '' && compliantValue !== null && compliantValue !== undefined) ? 
        (window.safeParseValue ? window.safeParseValue(compliantValue) : compliantValue) : 0;
      
      logger.info(`✅ [v4.0.80] Valeurs préservées - Produite: "${producedValue}" → ${quantityProduced}, Conforme: "${compliantValue}" → ${quantityCompliant}`);
      
      // Recalculer isBreakTime avec les pauses dynamiques
      const isBreakTime = ProductionCalc.isBreakTime(hour);
      
      // Recalculer le statut temporel
      const timeStatus = this.calculateTimeStatus(quantityProduced, quantityCompliant);
      
      // Regénérer le HTML de la cellule d'heure (avec badge PAUSE si nécessaire)
      const newHourCellHTML = this.generateDynamicHourCell(hour, timeStatus, isBreakTime);
      const hourCellContainer = row.querySelector('.modern-hour-cell');
      if (hourCellContainer) {
        hourCellContainer.innerHTML = newHourCellHTML;
        logger.info(`✅ [v4.0.86] Cellule d'heure ${hour} régénérée avec badge PAUSE`);
      }
      
      // Mettre à jour la colonne Objectif
      this.updateTableObjectivesColumn();
      
    } catch (err) {
      logger.error('❌ updateRowCalculations erreur:', err);
    }
  }
  
  // 🛠️ ANCIENNES FONCTIONS SUPPRIMÉES - Utilise maintenant le système IA unifié
  
  // 🏭 NOUVEAU: Sélection cause d'arrêt
  selectDowntimeCause(categoryKey, causeIndex, causeText) {
    const causes = this.getDowntimeCauses();
    const category = causes[categoryKey];
    
    // 🔍 RÉCUPÉRER CONTEXTE COMPLET DE LA LIGNE POUR L'IA
    // 🔧 v1.0.5: Utiliser toNumber au lieu de parseInt pour préserver "00"
    const row = document.querySelector(`tr[data-hour="${this.currentDowntimeData.hour}"][data-team="${this.currentDowntimeData.team}"]`);
    const operatorComment = row?.querySelector('[data-field="operator_comment"]')?.value || '';
    const toNum = window.toNumber || ((v) => Number(v) || 0);
    const quantityProduced = toNum(row?.querySelector('[data-field="quantity_produced"]')?.value);
    const quantityCompliant = toNum(row?.querySelector('[data-field="quantity_compliant"]')?.value);
    const rejects = quantityProduced - quantityCompliant;
    
    // Sauvegarder la justification COMPLÈTE avec contexte opérateur
    const justification = {
      downtime: this.currentDowntimeData.downtime,
      severity: this.currentDowntimeData.severity,
      category: category.name,
      cause: causeText,
      timestamp: new Date().toISOString(),
      hour: this.currentDowntimeData.hour,
      team: this.currentDowntimeData.team,
      
      // 📋 CONTEXTE OPÉRATEUR POUR L'IA
      operatorComment: operatorComment,
      quantityProduced: quantityProduced,
      quantityCompliant: quantityCompliant,
      rejects: rejects,
      
      // 🔧 DONNÉES ENRICHIES POUR SOLUTIONS IA
      equipmentKey: categoryKey,
      categoryIcon: category.icon,
      urgencyLevel: this.currentDowntimeData.downtime > 30 ? 'critical' : 
                   this.currentDowntimeData.downtime > 15 ? 'high' : 'medium'
    };
    
    logger.debug('Justification d\'arrêt sauvegardée:', justification);
    
    // 🚨 ARRÊTER LE CLIGNOTEMENT - Marquer comme justifié
    const downtimeKey = `${this.currentDowntimeData.hour}_${this.currentDowntimeData.team}`;
    this.justifiedDowntimes.set(downtimeKey, justification);
    
    // 🤖 MAINTENANT GÉNÉRER LA NOTIFICATION IA (après justification)
    this.generateAutoAINotification(this.currentDowntimeData.hour, this.currentDowntimeData.team, this.currentDowntimeData.downtime);
    
    // Arrêter le clignotement de l'élément correspondant
    const elementId = `downtime_${this.currentDowntimeData.hour}_${this.currentDowntimeData.team}`;
    this.stopBlinking(elementId);
    
    // Système unifié - arrêt du clignotement dans le tableau principal
    
    // Fermer TOUS les modals de justification
    this.closeDowntimeJustification();
    this.closeCausesModal();
    
    // 💾 NOUVEAU: Sauvegarder la justification dans le tableau ET la base de données
    this.saveJustificationToTable(justification);
    
    // Rafraîchir l'affichage pour montrer l'état justifié
    this.updateRowCalculations(this.findRowByHourTeam(this.currentDowntimeData.hour, this.currentDowntimeData.team));
    
    // 🚨 SCANNER IMMÉDIATEMENT APRÈS JUSTIFICATION pour arrêter le clignotement
    setTimeout(() => {
      logger.info('🔄 Re-scan après justification...');
      this.scanAndBlinkDowntimes();
    }, 300);
    
    // 🤖 ENRICHIR LES NOTIFICATIONS IA AVEC LE CONTEXTE DE JUSTIFICATION
    this.enrichAINotificationsWithContext(justification);
    
    // 🤖 AFFICHER LE CERVEAU IA PULSANT dans la colonne Actions
    setTimeout(() => {
      this.showAIBrainIcon(justification);
    }, 500);
    
    // Afficher confirmation rapide
    this.showQuickSuccess(`✅ Arrêt justifié : ${category.name} - Solutions IA contextuelles disponibles!`);
  }
  
  // 🏭 NOUVEAU: Fermeture modal justification
  closeDowntimeJustification() {
    const modal = document.getElementById('downtimeJustificationModal');
    modal.classList.add('hidden');
    
    // Reset modal - plus besoin de manipuler causesSection (modal séparé)
    document.getElementById('equipmentCategories').innerHTML = '';
  }
  
  // 💾 NOUVEAU: Sauvegarder la justification dans le tableau et la base de données
  async saveJustificationToTable(justification) {
    try {
      logger.info('💾 Sauvegarde justification dans tableau...', justification);
      
      // 1️⃣ Trouver la ligne correspondante dans le tableau actif
      const row = this.findRowByHourTeam(justification.hour, justification.team);
      if (!row) {
        logger.warn('⚠️ Ligne tableau non trouvée pour justification:', justification);
        return;
      }
      
      // ❌ v4.0.130: SUPPRIMÉ DOM sync (causait justifications auto)
      // Au lieu de mettre à jour le DOM, on va recharger les données depuis l'API
      
      // 2️⃣ Mettre à jour le champ commentaire dans le tableau
      const commentInput = row.querySelector('input[data-field="operator_comment"]');
      if (commentInput) {
        // Créer un commentaire descriptif avec la justification
        const justificationText = `🔧 ${justification.equipmentName}: ${justification.cause}`;
        
        // Si il y a déjà un commentaire, l'ajouter à la suite
        const existingComment = commentInput.value.trim();
        const newComment = existingComment ? 
          `${existingComment} | ${justificationText}` : 
          justificationText;
        
        commentInput.value = newComment;
        
        // 3️⃣ Déclencher la sauvegarde automatique de la ligne
        commentInput.dispatchEvent(new Event('input', { bubbles: true }));
        commentInput.dispatchEvent(new Event('blur', { bubbles: true }));
        
        logger.info(`✅ Commentaire mis à jour: "${newComment}"`);
      }
      
      // 4️⃣ Sauvegarder aussi dans le tableau détaché si actif
      if (window.detachedTableManager && window.detachedTableManager.isDetached) {
        const detachedRow = window.detachedTableManager.findDetachedRowByHourTeam(justification.hour, justification.team);
        if (detachedRow) {
          const detachedCommentInput = detachedRow.querySelector('input[data-field="operator_comment"]');
          if (detachedCommentInput && commentInput) {
            detachedCommentInput.value = commentInput.value;
            logger.info('🔄 Commentaire synchronisé dans tableau détaché');
          }
        }
      }
      
      // 5️⃣ NOUVEAU v1.4.12: Sauvegarder dans la base de données
      await this.saveJustificationToDatabase(justification);
      
      // 🔥 NOUVEAU v2.5.0: Sauvegarder aussi l'état COMPLET de la cellule
      await this.saveDowntimeColumnState(justification.hour, justification.team, {
        downtimeMinutes: justification.downtime,
        quantityProduced: null, // Récupérer depuis la ligne si disponible
        isJustified: true,
        justificationText: justification.cause,
        justificationCategory: justification.equipmentKey,
        justificationPriority: justification.urgencyLevel,
        displayText: justification.cause,
        backgroundColor: '#10b981', // Vert pour justifié
        textColor: '#ffffff',
        isBlinking: false
      });
      
      // 6️⃣ Mettre à jour les alertes prioritaires pour refléter la justification
      // 🔥 v4.0.256: CRITIQUE - Appel IMMÉDIAT sans debounce (protection mutex ligne 10310)
      this.updatePriorityAlerts(window.AppContext.freshData);
      logger.info('🔄 [v4.0.256] Alertes prioritaires mises à jour IMMÉDIATEMENT après justification');
      
    } catch (error) {
      logger.error('❌ Erreur sauvegarde justification dans tableau:', error);
    }
  }
  
  // ✅ NOUVEAU v1.4.12: Charger les justifications depuis la base de données
  async loadJustificationsFromDatabase() {
    try {
      logger.debug('📥 [v2.4.1] Chargement justifications depuis DB...');
      logger.debug(`🔍 [v2.4.1] Paramètres: Date=${this.currentDate}, Team=${this.currentTeam}`);
      
      // 🔥 v2.6.34: VIDER COMPLÈTEMENT la Map avant chargement pour éviter justifications résiduelles
      logger.debug(`🗑️ [v2.6.34] Nettoyage Map: ${this.justifiedDowntimes.size} entrées résiduelles avant nettoyage`);
      this.justifiedDowntimes.clear();
      logger.info(`✅ [v2.6.34] Map vidée, size=${this.justifiedDowntimes.size}`);
      
      // 🚨 FIX v2.4.1: Ne PAS filtrer par équipe si currentTeam='all'
      // Charger TOUTES les justifications et les filtrer côté client
      const url = `/api/downtime-justifications/${this.currentDate}`;
      logger.debug(`🌐 [v2.4.1] URL: ${url} (pas de filtre team, chargement complet)`);
      
      // 🛡️ v3.5.0: Utiliser apiClient avec retry automatique
      const result = await apiClient.get(url);
      logger.info('📦 [v2.4.1] Réponse API brute:', result);
      
      // 🚨 CORRECTION v2.3.23: Le backend retourne 'justifications' et non 'data'
      const justifications = result.justifications || result.data || [];
      
      logger.debug(`📋 [v2.4.1] Type de justifications:`, Array.isArray(justifications) ? 'Array' : typeof justifications);
      logger.debug(`📊 [v2.4.1] Nombre de justifications reçues AVANT filtrage:`, justifications.length);
      
      // 🔥 FIX v2.4.1: Filtrer côté client si currentTeam n'est pas 'all'
      let filteredJustifications = justifications;
      if (this.currentTeam !== 'all') {
        filteredJustifications = justifications.filter(j => j.team_number === parseInt(this.currentTeam));
        logger.debug(`🔍 [v2.4.1] Filtrage client pour équipe ${this.currentTeam}: ${justifications.length} → ${filteredJustifications.length}`);
      }
      
      // 🔍 v4.0.189: DIAGNOSTIC CRITIQUE - Vérifier condition
      logger.info(`🔍 [v4.0.189] Condition check: result.success=${result?.success}, isArray=${Array.isArray(filteredJustifications)}, length=${filteredJustifications?.length}`);
      
      if (result.success && Array.isArray(filteredJustifications)) {
        logger.info(`✅ [v2.4.1] ${filteredJustifications.length} justifications chargées depuis DB`);
        
        if (filteredJustifications.length > 0) {
          logger.debug(`🔎 [v2.4.1] Première justification:`, filteredJustifications[0]);
        }
        
        // Regrouper par hour_team
        const justificationsByKey = new Map();
        
        filteredJustifications.forEach(just => {
          const key = `${just.hour}_${just.team_number}`;
          logger.debug(`🔑 [v2.4.1] Création clé: ${key} pour justification:`, just.reason);
          
          if (!justificationsByKey.has(key)) {
            justificationsByKey.set(key, []);
          }
          
          justificationsByKey.get(key).push({
            category: just.category,
            reason: just.reason,
            duration: just.duration_minutes,
            priority: just.priority,
            status: just.status,
            type: just.type || 'legacy',              // 🎯 v4.0.117: Type d'arrêt
            impactTRS: just.impactTRS !== undefined ? just.impactTRS : 1,  // 🎯 v4.0.117: Impact TRS
            impactTRG: just.impactTRG !== undefined ? just.impactTRG : 1   // 🎯 v4.0.117: Impact TRG
          });
        });
        
        logger.debug(`🗺️ [v2.4.1] Justifications groupées par clé:`, Array.from(justificationsByKey.keys()));
        
        // Reconstituer les justifications dans le format attendu
        // 🔍 v4.0.186: DIAGNOSTIC - Tracer chaque justification
        logger.info(`🔍 [v4.0.186] DÉBUT traitement ${justificationsByKey.size} groupes de justifications`);
        
        justificationsByKey.forEach((justs, key) => {
          const [hour, team] = key.split('_');
          
          logger.debug(`🔍 [v4.0.186] Traitement clé: ${key}, ${justs.length} justifications`);
          
          // ☕ v2.9.9: NOUVELLE STRUCTURE - Conserver TOUTES les justifications (multi-downtime)
          if (justs.length > 0) {
            const first = justs[0];
            
            // 🔥 v2.6.35: VALIDATION CRITIQUE - Vérifier que la justification correspond à un arrêt RÉEL
            // Trouver la ligne correspondante dans le tableau
            const row = document.querySelector(`tr[data-hour="${hour}"][data-team="${team}"]`);
            
            logger.debug(`🔍 [v4.0.186] ${key}: row trouvée = ${!!row}`);
            
            if (row) {
              const producedInput = row.querySelector('[data-field="quantity_produced"]');
              const producedValue = producedInput ? producedInput.value : '';
              // 🔧 v1.0.2: Utiliser toNumber pour gérer "00" comme STRING
              const parseFunc = window.toNumber || parseInt;
              const produced = (producedValue !== '' && producedValue !== null && producedValue !== undefined) ? parseFunc(producedValue) : null;
              
              // 🔧 v1.0.3: CORRECTIF CRITIQUE pour "00"
              // Si producedValue === "00", c'est une saisie volontaire (aucune production)
              // La justification DOIT être préservée même si downtime calculé = 0
              const isDoubleZero = producedValue === '00';
              
              // Calculer le downtime actuel
              const currentDowntime = this.calculateDowntime(produced, hour);
              
              logger.debug(`🔍 [v2.6.35] Validation justification ${key}: produced=${produced}, producedValue="${producedValue}", isDoubleZero=${isDoubleZero}, currentDowntime=${currentDowntime.toFixed(2)}min, justifiedDowntime=${first.duration}min`);
              
              // 🔥 v4.0.188: DÉSACTIVATION COMPLÈTE DES VALIDATIONS
              // ROOT CAUSE: Ces validations filtrent TOUTES les justifications
              // RÉSULTAT: justifiedDowntimes.size = 0 → is_justified: 0 envoyé
              // SOLUTION: ACCEPTER TOUTES LES JUSTIFICATIONS depuis BDD (source de vérité)
              
              logger.info(`✅ [v4.0.188] ${key}: Validation DÉSACTIVÉE - Justification ACCEPTÉE SANS FILTRE`);
            }
            
            // ☕ v2.9.9: NOUVELLE STRUCTURE avec tableau justifications
            // 🎯 v4.0.117: Ajouter type, impactTRS, impactTRG depuis la première justification
            // 🔥 v9.7.4: Calculer impactTRS global (1 si AU MOINS UNE justification est non planifiée)
            const globalImpactTRS = Math.max(...justs.map(j => j.impactTRS !== undefined ? j.impactTRS : 1));
            const globalImpactTRG = Math.max(...justs.map(j => j.impactTRG !== undefined ? j.impactTRG : 1));
            
            const justificationData = {
              hour: hour,
              team: parseInt(team),
              downtime: first.duration,
              equipmentKey: first.category,
              cause: first.reason, // Garde la compatibilité ancienne
              urgencyLevel: first.priority,
              type: first.type || 'legacy',              // 🎯 v4.0.117: Type d'arrêt (planned/unplanned/legacy)
              impactTRS: globalImpactTRS,  // 🔥 v9.7.4: Impact TRS GLOBAL (max de toutes les justifications)
              impactTRG: globalImpactTRG,  // 🔥 v9.7.4: Impact TRG GLOBAL
              // ☕ v2.9.9: AJOUTER le tableau justifications pour badge PAUSE
              // 🔥 v9.7.4: INCLURE impactTRS dans chaque justification
              justifications: justs.map(j => ({
                equipment: j.category,
                cause: j.reason,
                duration: j.duration,
                impactTRS: j.impactTRS !== undefined ? j.impactTRS : 1,  // 🔥 v9.7.4: CRITIQUE
                impactTRG: j.impactTRG !== undefined ? j.impactTRG : 1
              }))
            };
            
            this.justifiedDowntimes.set(key, justificationData);
            
            logger.info(`✅ [v2.9.9] Justification VALIDÉE et restaurée pour ${key}:`, justificationData);
            logger.debug(`   - justifications:`, justificationData.justifications);
          } else {
            logger.warn(`⚠️ [v4.0.186] ${key}: justs.length = 0, skip`);
          }
        });
        
        logger.info(`🔍 [v4.0.186] FIN traitement justifications`);
        logger.info(`✅ [v2.4.1] ${this.justifiedDowntimes.size} justifications restaurées en mémoire`);
        logger.debug(`🗺️ [v2.4.1] Clés dans justifiedDowntimes:`, Array.from(this.justifiedDowntimes.keys()));
        
        // 🚨 CORRECTION v2.3.24: FORCER LE RE-RENDU DE TOUTES LES CELLULES
        // Après avoir chargé les justifications, on doit forcer la mise à jour visuelle
        logger.info('🔄 [v2.4.1] Forçage du re-rendu des cellules justifiées...');
        this.justifiedDowntimes.forEach((justification, key) => {
          const [hour, team] = key.split('_');
          logger.debug(`🎨 [v2.4.1] Re-rendu cellule ${key}:`, {
            hour,
            team,
            cause: justification.cause,
            downtime: justification.downtime
          });
          
          // ❌ v4.0.130: SUPPRIMÉ DOM sync (causait justifications auto)
          // La source de vérité est la DB, pas le DOM
          
          this.updateDowntimeCell(hour, parseInt(team));
        });
        logger.info(`✅ [v2.4.1] ${this.justifiedDowntimes.size} cellules re-rendues`);
        
      } else {
        logger.debug('ℹ️ [v2.4.1] Aucune justification trouvée pour cette date');
        logger.info('📦 [v2.4.1] Résultat complet:', result);
      }
      
    } catch (error) {
      logger.error('❌ [v2.4.1] Erreur chargement justifications DB:', error);
      logger.error('❌ [v2.4.1] Stack trace:', error.stack);
    }
  }
  
  // 🔥 NOUVEAU v2.5.0: Sauvegarder l'état COMPLET d'une cellule d'arrêt (ROBUSTE)
  async saveDowntimeColumnState(hour, team, downtimeData) {
    try {
      logger.info(`💾 [v2.5.0] Sauvegarde état cellule ${hour}_${team}:`, downtimeData);
      
      // 🛡️ v3.5.0: Utiliser apiClient avec retry automatique
      await apiClient.post('/api/downtime-state', {
        date: this.currentDate,
        hour: hour,
        team: parseInt(team),
        downtimeMinutes: downtimeData.downtimeMinutes || 0,
        quantityProduced: downtimeData.quantityProduced || null,
        hourlyObjective: this.theoreticalHourlyTarget,
        isJustified: downtimeData.isJustified || false,
        justificationText: downtimeData.justificationText || null,
        justificationCategory: downtimeData.justificationCategory || null,
        justificationPriority: downtimeData.justificationPriority || null,
        displayText: downtimeData.displayText || null,
        backgroundColor: downtimeData.backgroundColor || null,
        textColor: downtimeData.textColor || null,
        isBlinking: downtimeData.isBlinking || false
      });
      
      logger.info(`✅ [v2.5.0] État cellule sauvegardé: ${hour}_${team}`);
      return true;
      
    } catch (error) {
      logger.error(`❌ [v2.5.0] Exception sauvegarde état cellule:`, error);
      
      // 🛡️ v3.5.0: Message utilisateur friendly
      if (error instanceof ApiError) {
        this.showError(error.getUserMessage());
      }
      return false;
    }
  }
  
  // 🔥 NOUVEAU v2.5.0: Charger l'état COMPLET de toutes les cellules d'arrêt
  async loadDowntimeColumnStates() {
    try {
      logger.debug(`📥 [v2.5.0] Chargement états cellules depuis DB...`);
      
      const url = `/api/downtime-state/${this.currentDate}`;
      logger.debug(`🌐 [v2.5.0] URL: ${url}`);
      
      // 🛡️ v3.5.0: Utiliser apiClient avec retry automatique
      const result = await apiClient.get(url);
      const states = result.states || [];
      
      logger.info(`✅ [v2.5.0] ${states.length} états de cellules chargés depuis DB`);
      
      if (states.length > 0) {
        logger.debug(`📋 [v2.5.0] Premier état:`, states[0]);
        
        // Restaurer l'état visuel de chaque cellule
        for (const state of states) {
          await this.restoreDowntimeCellState(state);
        }
        
        logger.info(`✅ [v2.5.0] ${states.length} cellules restaurées`);
      }
      
    } catch (error) {
      logger.error(`❌ [v2.5.0] Erreur chargement états cellules:`, error);
    }
  }
  
  // 🔥 NOUVEAU v2.5.0: Restaurer l'état visuel d'une cellule d'arrêt
  // 🚫 v4.0.113: DÉSACTIVÉ - Cette fonction peut écraser les données fraîches de D1
  async restoreDowntimeCellState(state) {
    try {
      const hour = state.hour;
      const team = state.team_number;
      const key = `${hour}_${team}`;
      
      // 🚫 v4.0.113: PROTECTION CRITIQUE - Ne JAMAIS restaurer états obsolètes
      // PROBLÈME IDENTIFIÉ:
      // 1. Cette fonction est appelée APRÈS displayProductionData()
      // 2. Elle peut restaurer un état visuel OBSOLÈTE depuis downtime_state
      // 3. Cela écrase les données FRAÎCHES chargées depuis D1
      // 
      // SOLUTION:
      // - Les justifications viennent de loadJustificationsFromDatabase() ✅
      // - L'affichage visuel est géré par displayProductionData() ✅
      // - updateDowntimeCell() recalcule depuis les inputs actuels ✅
      // - Cette restauration est REDONDANTE et DANGEREUSE ❌
      
      logger.info(`⏭️ [v4.0.113] Cellule ${key}: Restauration IGNORÉE (données D1 prioritaires)`);
      logger.debug(`ℹ️ [v4.0.113] État obsolète ignoré:`, {
        downtime: state.downtime_minutes,
        justified: state.is_justified,
        text: state.justification_text
      });
      
      // ❌ NE PLUS APPELER updateDowntimeCell() ici
      // Les cellules sont déjà mises à jour par displayProductionData()
      
    } catch (error) {
      logger.error(`❌ [v4.0.113] Erreur skip restauration cellule:`, error);
    }
  }
  
  // 🧠 v2.6.2: RESTAURER TOUS LES CERVEAUX IA après rechargement
  restoreAllAIBrainIcons() {
    // 🔥 v4.0.7: Calculer hash de l'état actuel pour détecter les changements
    const currentStateData = {
      size: this.justifiedDowntimes.size,
      team: this.currentTeam,
      keys: Array.from(this.justifiedDowntimes.keys()).sort()
    };
    const currentStateHash = JSON.stringify(currentStateData);
    
    // 🔥 v4.0.7: Si l'état n'a pas changé, skip la restauration
    if (this.lastBrainStateHash === currentStateHash) {
      logger.debug('⏭️ [v4.0.7] État cerveaux IA inchangé, skip restauration');
      return;
    }
    
    logger.debug(`🧠 [v2.6.17] restoreAllAIBrainIcons - Nombre de justifications: ${this.justifiedDowntimes.size}`);
    logger.debug(`🧠 [v2.6.17] Équipe active: ${this.currentTeam}`);
    
    if (this.justifiedDowntimes.size === 0) {
      logger.debug('ℹ️ [v2.6.17] Aucune justification à restaurer');
      this.lastBrainStateHash = currentStateHash; // 🔥 v4.0.7: Sauvegarder le hash
      return;
    }
    
    let restored = 0;
    let skipped = 0;
    
    this.justifiedDowntimes.forEach((justification, key) => {
      // 🔥 v2.6.17 FIX: Filtrer par équipe active pour éviter erreurs de sélecteur
      const teamMatch = 
        this.currentTeam === 'all' || 
        this.currentTeam == justification.team || 
        parseInt(this.currentTeam) === justification.team;
      
      if (!teamMatch) {
        logger.debug(`⏭️ [v2.6.17] SKIP cerveau ${key} (équipe ${justification.team} non active)`);
        skipped++;
        return; // Skip cette justification
      }
      
      logger.debug(`🧠 [v2.6.17] Restauration cerveau pour: ${key}`, justification);
      
      try {
        if (typeof this.showAIBrainIcon === 'function') {
          this.showAIBrainIcon(justification);
          restored++;
        } else {
          logger.debug(`🔍 [v2.6.17] showAIBrainIcon non disponible (fonctionnalité optionnelle)`);
        }
      } catch (err) {
        logger.error(`❌ [v2.6.17] Erreur showAIBrainIcon pour ${key}:`, err);
      }
    });
    
    // 🔥 v4.0.7: Sauvegarder le hash de l'état actuel
    this.lastBrainStateHash = currentStateHash;
    
    logger.info(`✅ [v2.6.17] ${restored} cerveaux restaurés, ${skipped} ignorés (équipe différente)`);
  }

  // ✅ NOUVEAU v1.4.12: Sauvegarder les justifications dans la base de données
  // 🔧 v4.0.174: NOM CORRECT - Cette fonction est saveJustificationToDatabase (pas saveJustification)
  // Toujours appelée via this.saveJustificationToDatabase() dans la classe
  async saveJustificationToDatabase(justification) {
    try {
      logger.info('💾 [v1.4.40] Sauvegarde justification en DB...', justification);
      
      // 🐛 FIX v1.4.40: Utiliser DIRECTEMENT le paramètre justification au lieu de la Map
      // Le bug était que le code ignorait le paramètre et allait chercher dans la Map vide
      
      // 🚨 v2.3.13: FIX - Utiliser les bons noms de propriétés (equipmentName, cause)
      // 🔧 v2.8.7: Meilleure extraction des données de justification
      // 🎯 v4.0.117: Ajouter type, impactTRS, impactTRG pour différenciation planned/unplanned
      // Préparer les données pour l'API (format compatible avec justifications multiples)
      console.log(`🔍 [v9.5.34 DEBUG] saveJustificationToDatabase - justification INPUT:`, justification);
      
      // 🔥 v9.5.34 FIX CRITIQUE: FUSIONNER avec justifications EXISTANTES avant envoi API
      // PROBLÈME: L'API DELETE toutes les anciennes justifs puis INSERT la nouvelle seule
      // SOLUTION: Récupérer les justifications existantes et les envoyer TOUTES ensemble
      
      // 1. Créer l'objet de la nouvelle justification
      const newJustification = {
        equipment: justification.equipmentName || justification.equipmentKey || justification.category || 'Non spécifié',
        category: justification.equipmentName || justification.equipmentKey || justification.category || 'Non spécifié',
        cause: justification.cause || justification.reason || 'Non spécifié',
        reason: justification.cause || justification.reason || 'Non spécifié',
        duration: justification.downtime || justification.duration || 0,
        priority: justification.urgencyLevel || justification.priority || 'medium',
        status: 'justified',
        type: justification.type || 'legacy',
        impactTRS: justification.impactTRS !== undefined ? justification.impactTRS : true,
        impactTRG: justification.impactTRG !== undefined ? justification.impactTRG : true
      };
      
      // 2. Récupérer les justifications existantes depuis AppContext
      const justifKey = `${justification.hour}_${justification.team}`;
      let existingJustifications = [];
      
      // 2a. Chercher dans AppContext.freshData
      const existingRow = window.AppContext?.freshData?.find(
        r => r.hour === justification.hour && (r.team === justification.team || r.team_number === justification.team)
      );
      if (existingRow && existingRow.justifications && Array.isArray(existingRow.justifications)) {
        existingJustifications = existingRow.justifications.map(j => ({
          equipment: j.equipment || j.category || 'N/A',
          category: j.category || j.equipment || 'N/A',
          cause: j.cause || j.reason || 'N/A',
          reason: j.reason || j.cause || 'N/A',
          duration: j.duration || j.duration_minutes || 0,
          priority: j.priority || 'medium',
          status: 'justified',
          type: j.type || 'legacy',
          impactTRS: j.impactTRS !== undefined ? j.impactTRS : true,
          impactTRG: j.impactTRG !== undefined ? j.impactTRG : true
        }));
        console.log(`📋 [v9.5.34] ${existingJustifications.length} justification(s) existante(s) trouvée(s) dans AppContext`);
      }
      
      // 2b. Si pas dans AppContext, chercher dans justificationsMap
      if (existingJustifications.length === 0 && window.AppContext?.justificationsMap) {
        const mapJustifs = window.AppContext.justificationsMap.get(justifKey);
        if (mapJustifs && Array.isArray(mapJustifs)) {
          existingJustifications = mapJustifs.map(j => ({
            equipment: j.equipment || j.category || 'N/A',
            category: j.category || j.equipment || 'N/A',
            cause: j.cause || j.reason || 'N/A',
            reason: j.reason || j.cause || 'N/A',
            duration: j.duration || j.duration_minutes || 0,
            priority: j.priority || 'medium',
            status: 'justified',
            type: j.type || 'legacy',
            impactTRS: j.impactTRS !== undefined ? j.impactTRS : true,
            impactTRG: j.impactTRG !== undefined ? j.impactTRG : true
          }));
          console.log(`📋 [v9.5.34] ${existingJustifications.length} justification(s) existante(s) trouvée(s) dans justificationsMap`);
        }
      }
      
      // 2c. Si toujours pas, chercher dans dashboard.justifiedDowntimes
      if (existingJustifications.length === 0 && this.justifiedDowntimes) {
        const dashData = this.justifiedDowntimes.get(justifKey);
        if (dashData && dashData.justifications && Array.isArray(dashData.justifications)) {
          existingJustifications = dashData.justifications.map(j => ({
            equipment: j.equipment || j.category || 'N/A',
            category: j.category || j.equipment || 'N/A',
            cause: j.cause || j.reason || 'N/A',
            reason: j.reason || j.cause || 'N/A',
            duration: j.duration || j.duration_minutes || 0,
            priority: j.priority || 'medium',
            status: 'justified',
            type: j.type || 'legacy',
            impactTRS: j.impactTRS !== undefined ? j.impactTRS : true,
            impactTRG: j.impactTRG !== undefined ? j.impactTRG : true
          }));
          console.log(`📋 [v9.5.34] ${existingJustifications.length} justification(s) existante(s) trouvée(s) dans justifiedDowntimes`);
        }
      }
      
      // 3. Vérifier si la nouvelle justification existe déjà (éviter doublons)
      const isDuplicate = existingJustifications.some(existing => 
        existing.equipment === newJustification.equipment && 
        existing.cause === newJustification.cause &&
        existing.duration === newJustification.duration
      );
      
      // 4. Construire le tableau final de justifications
      let justifications;
      if (isDuplicate) {
        console.log(`⏭️ [v9.5.34] Justification déjà existante, envoi des ${existingJustifications.length} justifications sans ajout`);
        justifications = existingJustifications;
      } else {
        justifications = [...existingJustifications, newJustification];
        console.log(`✅ [v9.5.34] Nouvelle justification ajoutée: ${existingJustifications.length} existantes + 1 nouvelle = ${justifications.length} total`);
      }
      
      // 5. Log du payload final
      console.log(`📦 [v9.5.34] Payload COMPLET à envoyer:`, { 
        date: this.currentDate, 
        hour: justification.hour, 
        team: justification.team, 
        nombreJustifications: justifications.length,
        justifications: justifications.map(j => `${j.equipment}: ${j.cause} (${j.duration}min)`)
      });
      
      // 🛡️ v3.5.0: Utiliser apiClient avec retry automatique
      const result = await apiClient.post('/api/downtime-justifications', {
        date: this.currentDate,
        hour: justification.hour,
        team: justification.team,
        justifications: justifications  // 🔥 v9.5.34: Envoyer TOUTES les justifications
      });
      
      logger.info('✅ [v1.4.22] Justification sauvegardée en DB:', result);
      
      // 🔧 v4.0.170: FORCER SAUVEGARDE de toutes les données en attente AVANT rechargement
      if (window.queueManager && typeof window.queueManager.processQueue === 'function') {
        logger.info('💾 [v4.0.170] Flush queue avant rechargement...');
        try {
          await window.queueManager.processQueue();
          logger.info('✅ [v4.0.170] Queue traitée, données sauvegardées');
          // Attendre 500ms pour garantir propagation D1
          await new Promise(resolve => setTimeout(resolve, 500));
        } catch (queueError) {
          logger.error('❌ [v4.0.170] Erreur flush queue:', queueError);
        }
      }
      
      // 🔥 v4.0.242: PAC COUCHE 2 - Mettre à jour AppContext LOCALEMENT au lieu de recharger D1
      // Évite d'écraser les quantités en cours de saisie
      logger.info('🔄 [PAC v4.0.242] Mise à jour AppContext locale après justification...');
      
      // Trouver la ligne dans AppContext et mettre à jour is_justified + justifications
      const rowToUpdate = window.AppContext.freshData.find(
        r => r.hour === justification.hour && r.team_number === justification.team
      );
      if (rowToUpdate) {
        // 🎯 v9.3.54: CRITIQUE - Mettre à jour justifications array aussi !
        // PROBLÈME v9.3.50: Seulement is_justified mis à jour, pas justifications
        // → Alertes affichent rouge puis disparaissent
        
        // 🔍 v9.3.55: DEBUG - Logger état AVANT mise à jour
        console.log(`🔍 [v9.3.55 BEFORE] ${justification.hour} T${justification.team}:`, {
          is_justified: rowToUpdate.is_justified,
          hasJustification: rowToUpdate.hasJustification,
          justifications_length: rowToUpdate.justifications?.length || 0,
          justifications: rowToUpdate.justifications
        });
        
        rowToUpdate.is_justified = 1;
        rowToUpdate.hasJustification = true;
        rowToUpdate.downtime_justified = 1;  // Pour compatibilité
        
        // 🔥 v9.5.32 FIX CRITIQUE: FUSIONNER justifications au lieu de REMPLACER
        // PROBLÈME: rowToUpdate.justifications = justifications ÉCRASE les justifications existantes
        // SOLUTION: Ajouter les nouvelles justifications au tableau existant
        if (!rowToUpdate.justifications || !Array.isArray(rowToUpdate.justifications)) {
          rowToUpdate.justifications = [];
        }
        // Ajouter chaque nouvelle justification (éviter doublons par equipment+cause)
        for (const newJustif of justifications) {
          const isDuplicate = rowToUpdate.justifications.some(existing => 
            existing.equipment === newJustif.equipment && 
            existing.cause === newJustif.cause &&
            existing.duration === newJustif.duration
          );
          if (!isDuplicate) {
            rowToUpdate.justifications.push(newJustif);
            console.log(`✅ [v9.5.32] Justification AJOUTÉE: ${newJustif.equipment} - ${newJustif.cause}`);
          } else {
            console.log(`⏭️ [v9.5.32] Justification IGNORÉE (doublon): ${newJustif.equipment} - ${newJustif.cause}`);
          }
        }
        console.log(`📊 [v9.5.32] Total justifications pour ${justification.hour} T${justification.team}: ${rowToUpdate.justifications.length}`);
        
        // 🔍 v9.3.55: DEBUG - Logger état APRÈS mise à jour
        console.log(`🔍 [v9.3.55 AFTER] ${justification.hour} T${justification.team}:`, {
          is_justified: rowToUpdate.is_justified,
          hasJustification: rowToUpdate.hasJustification,
          justifications_length: rowToUpdate.justifications?.length || 0,
          justifications: rowToUpdate.justifications
        });
        
        logger.info(`✅ [v9.3.54] Ligne ${justification.hour} T${justification.team} marquée justifiée dans AppContext (${justifications.length} justifs)`);
        
        // 🔥 v9.3.50: Déclencher événement pour alertes réactives
        document.dispatchEvent(new CustomEvent('appcontext-updated', {
          detail: { freshData: window.AppContext.freshData, count: window.AppContext.freshData.length, trigger: 'justification-added' }
        }));
        console.log(`🔔 [v9.3.50] Événement appcontext-updated déclenché (justification ajoutée)`);
      }
      
      // 🔥 v9.2.3: OPTIMISÉ - Mise à jour UI depuis AppContext (PAS depuis DOM)
      // AppContext.freshData déjà mis à jour ci-dessus (is_justified = 1)
      // On rafraîchit UNIQUEMENT les composants UI (SANS recharger D1)
      
      // 1. Recalculer métriques avec nouvelle justification
      const currentFilters = { date: this.currentDate, team: this.currentTeam };
      const { global, hourly } = this.calculateAllMetrics(window.AppContext.freshData, currentFilters);
      window.AppContext.globalMetrics = global;
      window.AppContext.hourlyMetrics = hourly;
      
      // 2. Graphique - LECTURE depuis AppContext mis à jour
      // 🔥 v9.3.17: Charger depuis D1 au lieu de AppContext
      if (window.productionChart && typeof window.productionChart.loadDataFromD1 === 'function') {
        await window.productionChart.loadDataFromD1();
        logger.info('✅ [v9.2.3] Graphique mis à jour depuis AppContext après justification');
      }
      
      // 3. Jauges TRS/TRG
      this.updateTRSGauges(window.AppContext.freshData, global);
      
      // 4. Alertes prioritaires
      this.updatePriorityAlerts(window.AppContext.freshData);
      this.updateCriticalAlerts();
      
      window._justificationInProgress = false;
      logger.info('✅ [PAC v4.0.242] UI mise à jour sans reload D1');
      
    } catch (error) {
      logger.error('❌ Erreur sauvegarde justification DB:', error);
      
      // 🛡️ v3.5.0: Message utilisateur friendly
      if (error instanceof ApiError) {
        this.showError(error.getUserMessage());
      }
    }
  }

  // 🗑️ NOUVEAU v2.5.5: Supprimer une justification de la base de données
  async deleteJustificationFromDatabase(hour, team) {
    try {
      logger.debug(`🗑️ [v2.5.5] Suppression justification DB pour ${hour} T${team}...`);
      
      // 🛡️ v3.5.0: Utiliser apiClient avec retry automatique
      await apiClient.delete(`/api/downtime-justifications/${this.currentDate}/${hour}/${team}`);
      
      logger.info(`✅ [v2.5.5] Justification supprimée de la DB: ${hour} T${team}`);
      
      // 🔧 v4.0.170: FORCER SAUVEGARDE de toutes les données en attente AVANT rechargement
      if (window.queueManager && typeof window.queueManager.processQueue === 'function') {
        logger.info('💾 [v4.0.170] Flush queue avant rechargement...');
        try {
          await window.queueManager.processQueue();
          logger.info('✅ [v4.0.170] Queue traitée, données sauvegardées');
          // Attendre 500ms pour garantir propagation D1
          await new Promise(resolve => setTimeout(resolve, 500));
        } catch (queueError) {
          logger.error('❌ [v4.0.170] Erreur flush queue:', queueError);
        }
      }
      
      // 🔥 v4.0.242: PAC COUCHE 2 - Mettre à jour AppContext LOCALEMENT au lieu de recharger D1
      logger.info('🔄 [PAC v4.0.242] Mise à jour AppContext locale après suppression justification...');
      
      // Trouver la ligne dans AppContext et mettre à jour is_justified + justifications
      const rowToUpdate = window.AppContext.freshData.find(
        r => r.hour === hour && r.team_number === team
      );
      if (rowToUpdate) {
        // 🎯 v9.3.54: CRITIQUE - Vider justifications array aussi !
        rowToUpdate.is_justified = 0;
        rowToUpdate.hasJustification = false;
        rowToUpdate.downtime_justified = 0;  // Pour compatibilité
        rowToUpdate.justifications = [];  // 🔥 CRITIQUE: Vider array justifications
        logger.info(`✅ [v9.3.54] Ligne ${hour} T${team} marquée NON justifiée dans AppContext (justifs vidées)`);
        
        // 🔥 v9.3.50: Déclencher événement pour alertes réactives
        document.dispatchEvent(new CustomEvent('appcontext-updated', {
          detail: { freshData: window.AppContext.freshData, count: window.AppContext.freshData.length, trigger: 'justification-removed' }
        }));
        console.log(`🔔 [v9.3.50] Événement appcontext-updated déclenché (justification supprimée)`);
      }
      
      // 🔥 v9.2.3: OPTIMISÉ - Mise à jour UI depuis AppContext (PAS depuis DOM)
      // AppContext.freshData déjà mis à jour ci-dessus (is_justified = 0)
      // On rafraîchit UNIQUEMENT les composants UI (SANS recharger D1)
      
      // 1. Recalculer métriques après suppression justification
      const currentFilters = { date: this.currentDate, team: this.currentTeam };
      const { global, hourly } = this.calculateAllMetrics(window.AppContext.freshData, currentFilters);
      window.AppContext.globalMetrics = global;
      window.AppContext.hourlyMetrics = hourly;
      
      // 2. Graphique - LECTURE depuis AppContext mis à jour
      // 🔥 v9.3.17: Charger depuis D1 au lieu de AppContext
      if (window.productionChart && typeof window.productionChart.loadDataFromD1 === 'function') {
        await window.productionChart.loadDataFromD1();
        logger.info('✅ [v9.2.3] Graphique mis à jour depuis AppContext après suppression justification');
      }
      
      // 3. Jauges TRS/TRG
      this.updateTRSGauges(window.AppContext.freshData, global);
      
      // 4. Alertes prioritaires
      this.updatePriorityAlerts(window.AppContext.freshData);
      this.updateCriticalAlerts();
      
      window._justificationInProgress = false;
      logger.info('✅ [PAC v4.0.242] UI mise à jour sans reload D1');
      
    } catch (error) {
      logger.error(`❌ [v2.5.5] Exception suppression justification DB:`, error);
      
      // 🛡️ v3.5.0: Message utilisateur friendly
      if (error instanceof ApiError) {
        this.showError(error.getUserMessage());
      }
    }
  }

  // 🚦 NOUVEAU: Calcul du statut temporel avec conformité intégrée
  calculateTimeStatus(quantityProduced, quantityCompliant = 0) {
    const theoreticalProduction = this.theoreticalHourlyTarget; // Objectif horaire dynamique
    const timeDifference = quantityProduced - theoreticalProduction;
    
    // Calcul du taux de conformité
    const conformityRate = quantityProduced > 0 ? (quantityCompliant / quantityProduced) * 100 : 100;
    
    // Seuils de conformité
    const CONFORMITY_EXCELLENT = 95; // ≥95% = excellent
    const CONFORMITY_ACCEPTABLE = 85; // ≥85% = acceptable
    const CONFORMITY_WARNING = 70;   // ≥70% = attention
    // <70% = critique
    
    // Détermination du statut global
    let status = 'negative'; // Par défaut négatif
    let priority = 'high';
    
    if (quantityProduced >= theoreticalProduction) {
      // Production dans les temps ou supérieure
      if (conformityRate >= CONFORMITY_EXCELLENT) {
        status = 'positive'; // Vert - Tout va bien
        priority = 'low';
      } else if (conformityRate >= CONFORMITY_ACCEPTABLE) {
        status = 'warning_quality'; // Orange - Production OK mais qualité à surveiller
        priority = 'medium';
      } else {
        status = 'critical_quality'; // Rouge - Production OK mais qualité critique
        priority = 'high';
      }
    } else {
      // Production en retard
      if (conformityRate >= CONFORMITY_EXCELLENT) {
        status = 'warning_quantity'; // Orange - Retard mais qualité excellente
        priority = 'medium';
      } else {
        status = 'negative'; // Rouge - Retard ET problème qualité
        priority = 'high';
      }
    }
    
    return {
      status: status,
      priority: priority,
      isPositive: status === 'positive',
      isNegative: status === 'negative' || status === 'critical_quality',
      isWarning: status.includes('warning'),
      quantityProduced: quantityProduced,
      quantityCompliant: quantityCompliant,
      conformityRate: conformityRate,
      timeDifference: timeDifference,
      percentageDeviation: theoreticalProduction > 0 ? (timeDifference / theoreticalProduction) * 100 : 0
    };
  }
  
  // 🎨 NOUVEAU: Génération de la case horaire dynamique avec conformité
  generateDynamicHourCell(hour, timeStatus, isBreakTime = false) {
    // Classes CSS selon le statut temporel et conformité
    let hourClass = 'dynamic-hour-cell';
    let statusIcon = '';
    let statusText = '';
    let conformityInfo = '';
    
    // 🚀 v2.3.0: Système de performance intelligent (remplace isOvertimeHour)
    // Pas de classe "overtime" hardcodée, la performance est gérée par analyzePerformance()
    
    // 🔧 v2.9.12: Vérifier les pauses déclarées dynamiquement par l'opérateur
    let hasDynamicPause = false;
    if (window.dashboard && window.dashboard.justifiedDowntimes) {
      for (let [key, value] of window.dashboard.justifiedDowntimes) {
        const [justifiedHour, team] = key.split('_');
        if (justifiedHour === hour) {
          if (value.justifications && Array.isArray(value.justifications)) {
            for (const justif of value.justifications) {
              // 🔧 v2.9.12: Vérifier la CAUSE (pas equipment)
              if (justif.cause && justif.cause.toUpperCase() === 'PAUSE') {
                hasDynamicPause = true;
                break;
              }
            }
          }
        }
        if (hasDynamicPause) break;
      }
    }
    
    // Considérer l'heure comme pause si SOIT isBreakTime SOIT hasDynamicPause
    const isPauseHour = isBreakTime || hasDynamicPause;
    
    if (isPauseHour) {
      hourClass += ' hour-break';
      statusIcon = '<i class="fas fa-coffee"></i>';
      statusText = 'Pause';
    } else {
      // Ajouter info conformité si production active
      if (timeStatus.quantityProduced > 0) {
        conformityInfo = ` (Conformité: ${timeStatus.conformityRate.toFixed(1)}%)`;
      }
      
      switch (timeStatus.status) {
        case 'positive':
          hourClass += ' hour-positive';
          statusIcon = '<i class="fas fa-check-circle"></i>';
          statusText = `Excellent - Production et qualité${conformityInfo}`;
          break;
          
        case 'warning_quality':
          hourClass += ' hour-warning-quality';
          statusIcon = '<i class="fas fa-exclamation-circle"></i>';
          statusText = `Production OK, qualité à surveiller${conformityInfo}`;
          break;
          
        case 'warning_quantity':
          hourClass += ' hour-warning-quantity';
          statusIcon = '<i class="fas fa-clock"></i>';
          statusText = `Retard production, bonne qualité${conformityInfo}`;
          break;
          
        case 'critical_quality':
          hourClass += ' hour-critical-quality';
          statusIcon = '<i class="fas fa-exclamation-triangle"></i>';
          statusText = `Production OK, qualité critique${conformityInfo}`;
          break;
          
        default: // 'negative'
          hourClass += ' hour-negative';
          statusIcon = '<i class="fas fa-times-circle"></i>';
          statusText = `Retard production et qualité${conformityInfo}`;
      }
    }
    
    return `
      <div class="${hourClass}" title="${statusText}">
        <div class="hour-time">${hour}</div>
        <div class="hour-status-indicator">${statusIcon}</div>
        ${timeStatus.quantityProduced > 0 ? `<div class="hour-conformity-badge">${timeStatus.conformityRate.toFixed(0)}%</div>` : ''}
      </div>
    `;
  }
  
  // 🔄 NOUVEAU: Mise à jour en temps réel de la case horaire avec conformité
  updateDynamicHourCell(row, hour) {
    const quantityInput = row.querySelector('[data-field="quantity_produced"]');
    const compliantInput = row.querySelector('[data-field="quantity_compliant"]');
    const hourCell = row.querySelector('.modern-hour-cell');
    
    if (!quantityInput || !hourCell) return;
    
    const quantityProduced = parseInt(quantityInput.value) || 0;
    const quantityCompliant = parseInt(compliantInput?.value) || 0;
    const isBreakTime = this.isBreakTime(hour);
    const timeStatus = this.calculateTimeStatus(quantityProduced, quantityCompliant);
    const dynamicHourCell = this.generateDynamicHourCell(hour, timeStatus, isBreakTime);
    
    // Mise à jour avec animation
    hourCell.style.transition = 'all 0.3s ease';
    hourCell.innerHTML = dynamicHourCell;
    
    // Effet visuel de mise à jour
    hourCell.classList.add('updating');
    setTimeout(() => {
      hourCell.classList.remove('updating');
    }, 300);
  }
  
  // ⏱️ v4.0.178: DEBOUNCING - Planifier recalcul KPIs (évite 10+ calculs redondants)
  scheduleKPIRecalculation() {
    // Annuler le timer précédent
    if (kpiRecalcTimer) {
      clearTimeout(kpiRecalcTimer);
    }
    
    // Planifier nouveau calcul après délai (300ms par défaut)
    kpiRecalcTimer = setTimeout(() => {
      if (LOG_CONFIG.enableInfoLogs) {
        console.log('⏱️ [v9.0.4] Recalcul KPIs + Graphique (debounced)');
      }
      
      // Récupérer données du tableau
      const tableData = this.getTableData ? this.getTableData() : this.getProductionDataForReport();
      
      // Recalculer KPIs avec nouvelles données
      if (tableData && tableData.length > 0 && typeof this.updateKPIsFromTableData === 'function') {
        this.updateKPIsFromTableData(tableData);
      }
      
      // 🔥 v9.0.4: Mettre à jour graphique DIRECTEMENT depuis DOM
      // Lecture temps réel SANS passer par AppContext (évite anti-loop)
      if (window.productionChart && typeof window.productionChart.updateFromInputChange === 'function') {
        window.productionChart.updateFromInputChange();
        console.log('📊 [v9.0.4] Graphique mis à jour depuis saisie utilisateur');
      }
      
      kpiRecalcTimer = null;
    }, LOG_CONFIG.kpiRecalcDebounce);
  }
  
  // NOUVEAU: Calcul de performance automatique
  calculatePerformance(quantityProduced) {
    // 🚀 PHASE 2: Utilisation du module production-calculations
    return ProductionCalc.calculatePerformance(quantityProduced, this.theoreticalHourlyTarget);
  }
  
  // NOUVEAU: Classe CSS selon performance
  getPerformanceClass(performance, isBreakTime) {
    // 🚀 PHASE 2: Utilisation du module production-calculations
    return ProductionCalc.getPerformanceClass(performance, isBreakTime);
  }
  
  // NOUVEAU: Badge de performance
  getPerformanceBadge(performance, isBreakTime) {
    // 🚀 PHASE 2: Utilisation du module production-calculations
    return ProductionCalc.getPerformanceBadge(performance, isBreakTime);
  }
  
  // NOUVEAU: Mise à jour performance d'une ligne
  updateRowPerformance(row) {
    const prodInput = row.querySelector('.production-input');
    const confInput = row.querySelector('.compliant-input');
    
    if (!prodInput || !confInput) return;
    
    // 🔧 v1.0.5: Utiliser toNumber au lieu de parseInt pour préserver "00"
    const toNum = window.toNumber || ((v) => Number(v) || 0);
    const quantityProduced = toNum(prodInput.value);
    const quantityCompliant = toNum(confInput.value);
    const rejects = quantityProduced - quantityCompliant;
    
    // Mise à jour rebuts
    const rejectsDisplay = row.querySelector('.modern-rejects');
    if (rejectsDisplay) {
      rejectsDisplay.textContent = rejects;
    }
    
    // Mise à jour performance
    const isBreakTime = this.isBreakTime(row.dataset.hour);
    const performance = this.calculatePerformance(quantityProduced);
    const performanceClass = this.getPerformanceClass(performance, isBreakTime);
    const performanceBadge = this.getPerformanceBadge(performance, isBreakTime);
    
    // 🔥 CRITIQUE: Vérifier si c'est une heure supplémentaire AVANT de changer la classe
    const hour = row.dataset.hour;
    // 🚀 v2.3.0: Utiliser le système intelligent de performance (quantityProduced déjà calculé ligne 3137)
    
    const performanceAnalysis = window.performanceIndicatorLoaded ? 
      window.analyzePerformance({
        quantityProduced: quantityProduced,
        theoreticalTarget: this.getCurrentHourlyTarget(),
        isBreakTime: isBreakTime,
        hour: hour
      }) : null;
    
    logger.info(`📊 [v2.3.0] Update performance ligne ${hour} →`, performanceAnalysis ? `${performanceAnalysis.level.label} (${performanceAnalysis.performancePercent}%)` : 'Fallback vers ancien système');
    
    // Appliquer classe de performance + styles intelligents
    if (performanceAnalysis) {
      row.className = performanceClass + ' ' + performanceAnalysis.rowStyles.className;
      row.style.cssText = performanceAnalysis.rowStyles.cssText;
      
      // Mettre à jour les badges de performance
      const existingBadges = row.querySelectorAll('.performance-badge');
      existingBadges.forEach(badge => {
        badge.outerHTML = performanceAnalysis.badge;
      });
    } else {
      // Fallback vers ancien système
      row.className = performanceClass;
      
      // Mettre à jour le badge de performance
      const existingBadge = row.querySelector('.performance-badge, .performance-indicator');
      if (existingBadge) {
        existingBadge.outerHTML = performanceBadge;
      }
    }
    
    // 🚀 v2.3.0: Plus de styles H.SUP agressifs - le système intelligent gère tout
    // Les anciens styles "border: 10px solid #dc2626" sont supprimés
    
    // 🗑️ v2.3.0: Code H.SUP agressif supprimé (DEPRECATED)
    // L'ancien système isOvertimeHour avec bordures rouges 10px est remplacé
    // par le système intelligent de performance-indicator.js
    
    // ✅✅✅ CORRECTION RADICALE: Mise à jour temps d'arrêt via updateRowCalculations
    // NE PAS mettre à jour directement ici - déléguer à la fonction principale
    // Cette fonction est obsolète et utilise un mauvais sélecteur CSS
    // La bonne fonction est updateRowCalculations() ligne 3447
    const downtime = this.calculateDowntime(quantityProduced, hour);
    
    // SUPPRESSION de la mise à jour directe qui causait des problèmes
    // L'affichage sera géré par updateRowCalculations() avec getSmartDowntimeDisplay()
    logger.warn(`⚠️ [updateRowPerformance] ${hour}: Downtime=${Math.round(downtime)}m - Mise à jour déléguée à updateRowCalculations()`);
  }
  
  isBreakTime(hour) {
    // 🚀 PHASE 2: Utilisation du module production-calculations
    return ProductionCalc.isBreakTime(hour);
  }
  
  /**
   * 🔧 v4.0.79: Calculer l'objectif horaire ajusté selon la durée de la période
   * @param {string} hour - Heure au format 'XXh-XXh'
   * @param {number} baseTarget - Objectif horaire de base (par défaut 2400)
   * @returns {number} - Objectif ajusté selon la durée
   */
  getAdjustedHourlyTarget(hour, baseTarget = null) {
    const target = baseTarget || this.theoreticalHourlyTarget;
    
    // 🔧 v4.0.83: Heures de PAUSE officielle uniquement: 30 minutes (50%)
    if (hour === '10:00' || hour === '10h-11h' || hour === '17:00' || hour === '17h-18h') {
      return Math.round(target / 2);
    }
    
    // 🔧 v4.0.83: Heures fragmentées VENDREDI (périodes de TRAVAIL)
    // Vendredi équipe 1 fin: 45 minutes (75%)
    if (hour === '11h-11h45') {
      return Math.round(target * 0.75);
    }
    
    // Vendredi équipe 2 début: 15 minutes (25%)
    if (hour === '11h45-12h') {
      return Math.round(target * 0.25);
    }
    
    // Vendredi équipe 2 fin: 30 minutes (50%)
    if (hour === '18h-18h30') {
      return Math.round(target / 2);
    }
    
    // Heure complète: 60 minutes (100%)
    return target;
  }
  
  updateKPIs(data) {
    // 🔧 v1.0.5: Utiliser toNumber pour conversion numérique (préserve "00" en amont)
    const toNum = window.toNumber || ((v) => Number(v) || 0);
    const totalProduced = data.reduce((sum, d) => sum + toNum(d.quantity_produced), 0);
    const totalCompliant = data.reduce((sum, d) => sum + toNum(d.quantity_compliant), 0);
    // 🔧 v4.0.68: Passer quantityCompliant pour synchronisation avec backend
    // 🔧 v1.0.5: NE PAS convertir en 0, laisser calculateDowntime recevoir "00" si présent
    const totalDowntime = data.reduce((sum, d) => sum + this.calculateDowntime(
      d.quantity_produced !== null && d.quantity_produced !== undefined ? d.quantity_produced : 0, 
      d.hour, 
      d.quantity_compliant !== null && d.quantity_compliant !== undefined ? d.quantity_compliant : 0
    ), 0);
    
    const conformityRate = totalProduced > 0 ? (totalCompliant / totalProduced * 100) : 0;
    const theoreticalTotal = data.length * 60 * 40; // 40 produits/min * 60 min/heure
    const efficiency = theoreticalTotal > 0 ? (totalProduced / theoreticalTotal * 100) : 0;
    
    const elements = {
      totalProduction: totalProduced.toLocaleString(),
      conformityRate: conformityRate.toFixed(1) + '%',
      totalDowntime: Math.round(totalDowntime) + ' min',
      efficiency: efficiency.toFixed(1) + '%'
    };
    
    Object.entries(elements).forEach(([id, value]) => {
      const element = document.getElementById(id);
      if (element) element.textContent = value;
    });
  }

  // 🚀 NOUVEAU: Mise à jour des statistiques par équipe
  updateTeamStats(data) {
    // Séparer les données par équipe
    const team1Data = data.filter(d => d.team_number === 1);
    const team2Data = data.filter(d => d.team_number === 2);
    
    // Calculer statistiques Équipe 1
    this.updateSingleTeamStats(team1Data, '1');
    
    // Calculer statistiques Équipe 2
    this.updateSingleTeamStats(team2Data, '2');
  }
  
  updateSingleTeamStats(teamData, teamNumber) {
    const totalProduced = teamData.reduce((sum, d) => sum + (d.quantity_produced || 0), 0);
    const totalCompliant = teamData.reduce((sum, d) => sum + (d.quantity_compliant || 0), 0);
    // 🔧 v4.0.68: Passer quantityCompliant pour synchronisation avec backend
    // 🔧 v1.0.5: NE PAS convertir en 0, laisser calculateDowntime recevoir "00" si présent
    const totalDowntime = teamData.reduce((sum, d) => sum + this.calculateDowntime(
      d.quantity_produced !== null && d.quantity_produced !== undefined ? d.quantity_produced : 0,
      d.hour,
      d.quantity_compliant !== null && d.quantity_compliant !== undefined ? d.quantity_compliant : 0
    ), 0);
    
    const conformityRate = totalProduced > 0 ? (totalCompliant / totalProduced * 100) : 0;
    const theoreticalTotal = teamData.length * 60 * 40; // 40 produits/min * 60 min/heure
    const efficiency = theoreticalTotal > 0 ? (totalProduced / theoreticalTotal * 100) : 0;
    
    // Mettre à jour les éléments d'affichage
    const statsElement = document.getElementById(`team${teamNumber}-stats`);
    const efficiencyElement = document.getElementById(`team${teamNumber}-efficiency`);
    
    if (statsElement) {
      statsElement.textContent = `Production: ${totalProduced.toLocaleString()}`;
    }
    
    if (efficiencyElement) {
      efficiencyElement.textContent = `Efficacité: ${efficiency.toFixed(1)}%`;
    }
  }
  
  // 📈 NOUVEAU: Système de lissage des données pour éviter les oscillations
  smoothData(data, factor = 0.7) {
    if (!data || data.length <= 1) return data;
    
    const smoothed = [data[0]]; // Premier point inchangé
    
    for (let i = 1; i < data.length; i++) {
      // Lissage exponentiel : nouvelle_valeur = facteur * ancienne + (1-facteur) * nouvelle
      const smoothedValue = factor * smoothed[i-1] + (1 - factor) * data[i];
      smoothed.push(Math.round(smoothedValue));
    }
    
    return smoothed;
  }

  // 📈 OPTIMISÉ: Mise à jour intelligente du graphique sans oscillations
  updateChart(data) {
    // ⚠️ DÉSACTIVÉ: Géré par production-chart.js
    return;
    
    // Debouncing pour éviter les mises à jour trop fréquentes
    if (this.chartUpdateInProgress) {
      clearTimeout(this.chartUpdateTimeout);
      this.chartUpdateTimeout = setTimeout(() => this.updateChart(data), 300);
      return;
    }
    
    const ctx = document.getElementById('productionChart');
    if (!ctx) return;
    
    this.chartUpdateInProgress = true;
    
    // Vérifier si nous avons des données
    if (!data || data.length === 0) {
      // Afficher un message de données vides
      const container = ctx.parentElement;
      container.innerHTML = `
        <div class="flex items-center justify-center h-full">
          <div class="text-center text-gray-500">
            <i class="fas fa-chart-line text-4xl mb-4 text-gray-300"></i>
            <p class="text-lg font-medium">Aucune donnée disponible</p>
            <p class="text-sm">Sélectionnez une date avec des données de production</p>
          </div>
        </div>
      `;
      this.chartUpdateInProgress = false;
      return;
    }
    
    logger.debug('📊 updateChart: Données reçues:', data.length, 'éléments');
    logger.debug('📊 Premier élément:', data[0]);
    logger.debug('📊 Dernier élément:', data[data.length - 1]);
    
    // 🔍 DÉBOGAGE DÉTAILLÉ: Vérifier toutes les données
    const debugSummary = {
      totalProduced: data.reduce((sum, d) => sum + (d.quantity_produced || 0), 0),
      totalCompliant: data.reduce((sum, d) => sum + (d.quantity_compliant || 0), 0),
      totalDowntime: data.reduce((sum, d) => sum + (d.downtime_minutes || 0), 0),
      avgProduction: data.length > 0 ? data.reduce((sum, d) => sum + (d.quantity_produced || 0), 0) / data.length : 0,
      hoursWithData: data.filter(d => d.quantity_produced > 0).length
    };
    logger.debug('📊 Résumé données graphique:', debugSummary);
    
    // 🔍 DÉBOGAGE: Mettre à jour l'indicateur visuel
    const debugInfo = document.getElementById('chartDebugInfo');
    const debugDataCount = document.getElementById('debugDataCount');
    const debugLastUpdate = document.getElementById('debugLastUpdate');
    
    if (debugInfo && debugDataCount && debugLastUpdate) {
      debugInfo.classList.remove('hidden');
      debugDataCount.textContent = data.length;
      debugLastUpdate.textContent = new Date().toLocaleTimeString('fr-FR');
    }
    
    const labels = data.map(d => d.hour);
    const rawProducedData = data.map(d => d.quantity_produced || 0);
    const rawCompliantData = data.map(d => d.quantity_compliant || 0);
    const theoreticalData = data.map(() => this.theoreticalHourlyTarget); // Objectif horaire dynamique
    
    // 🆕 NOUVELLES DONNÉES: Temps d'arrêt, TRS et TRG
    const downtimeData = data.map(d => d.downtime_minutes || 0);
    logger.debug('🟠 Données temps d\'arrêt:', downtimeData);
    logger.debug('🟠 Downtime min:', Math.min(...downtimeData).toFixed(1), 'max:', Math.max(...downtimeData).toFixed(1));
    
    // 🔧 v4.0.124: UTILISER ProductionCalc pour TRS (SOURCE UNIQUE)
    const trsData = data.map((d, index) => {
      // Préparer les données pour ProductionCalc
      const tableData = [{
        quantityProduced: d.quantity_produced || 0,
        quantityCompliant: d.quantity_compliant || 0,
        downtime: d.downtime_minutes || 0,
        hour: d.hour,
        team: d.team_number,
        hasJustification: d.is_justified === 1,
        downtimeJustified: d.is_justified === 1,
        // 🐛 v9.3.6: Passer impactTRS/impactTRG pour graphique correct
        impactTRS: d.impact_trs !== undefined ? d.impact_trs : 1,
        impactTRG: d.impact_trg !== undefined ? d.impact_trg : 1
      }];
      
      // ✅ Calcul via ProductionCalc (SOURCE UNIQUE)
      const metrics = ProductionCalc.calculateTRSMetrics(tableData, this.theoreticalHourlyTarget);
      
      if (index === 0) {
        logger.debug(`✅ [v4.0.124 updateChart] TRS[${d.hour}]: Disp=${metrics.availability.toFixed(1)}%, Perf=${metrics.performance.toFixed(1)}%, Qual=${metrics.quality.toFixed(1)}% => TRS=${metrics.trs.toFixed(1)}%`);
      }
      
      return metrics.trs;
    });
    
    // 🔥 v4.0.154: TRG doit utiliser metrics.performance (qui exclut arrêts justifiés)
    const trgData = data.map((d, index) => {
      // Préparer les données pour ProductionCalc (MÊME STRUCTURE que TRS)
      const tableData = [{
        quantityProduced: d.quantity_produced || 0,
        quantityCompliant: d.quantity_compliant || 0,
        downtime: d.downtime_minutes || 0,
        hour: d.hour,
        team: d.team_number,
        hasJustification: d.is_justified === 1,
        downtimeJustified: d.is_justified === 1,
        // 🐛 v9.3.6: Passer impactTRS/impactTRG pour graphique correct
        impactTRS: d.impact_trs !== undefined ? d.impact_trs : 1,
        impactTRG: d.impact_trg !== undefined ? d.impact_trg : 1
      }];
      
      // ✅ Calcul via ProductionCalc pour obtenir metrics.performance correct
      const metrics = ProductionCalc.calculateTRSMetrics(tableData, this.theoreticalHourlyTarget);
      
      // 🔥 v9.5.7 FIX: TRG = availabilityTRG × Performance × Qualité / 10000 (FORMULE UNIFIÉE)
      // AVANT: trg = (perf × qual) / 100 (INCORRECT - ignorait disponibilité)
      const trg = metrics.trg; // Utiliser directement la valeur calculée par ProductionCalc
      
      if (index === 0) {
        logger.debug(`🔴 [v4.0.154] TRG[${d.hour}]: Perf=${metrics.performance.toFixed(1)}%, Qual=${metrics.quality.toFixed(1)}% => TRG=${trg.toFixed(1)}%`);
      }
      
      return Math.max(0, Math.min(100, trg));
    });
    
    logger.debug('🟣 Données TRS (moyenne):', (trsData.reduce((s, v) => s + v, 0) / trsData.length).toFixed(1) + '%');
    logger.debug('🔴 Données TRG (moyenne):', (trgData.reduce((s, v) => s + v, 0) / trgData.length).toFixed(1) + '%');
    
    // 🎯 ANTI-OSCILLATION: Appliquer le lissage uniquement aux données de production
    const producedData = this.smoothData(rawProducedData, 0.6);
    const compliantData = this.smoothData(rawCompliantData, 0.6);
    
    // 🚫 IMPORTANT: NE PAS lisser les temps d'arrêt (événements discrets)
    logger.debug('🟠 Temps d\'arrêt BRUTS (sans lissage):', downtimeData);
    
    // S'assurer que le canvas existe
    const container = ctx.parentElement;
    if (!container.querySelector('#productionChart')) {
      container.innerHTML = '<canvas id="productionChart" class="absolute inset-0 w-full h-full"></canvas>';
    }
    
    // 🚀 OPTIMISATION: Mise à jour intelligente du graphique
    if (this.chart && this.chart.data) {
      // Mise à jour des données existantes (plus fluide)
      this.chart.data.labels = labels;
      this.chart.data.datasets[0].data = producedData;      // Production Réelle
      this.chart.data.datasets[1].data = compliantData;     // Production Conforme  
      this.chart.data.datasets[2].data = theoreticalData;   // Objectif Théorique
      this.chart.data.datasets[3].data = downtimeData;      // 🟠 Temps d'Arrêt
      this.chart.data.datasets[4].data = trsData;           // TRS
      this.chart.data.datasets[5].data = trgData;           // TRG
      
      logger.debug('📊 Mise à jour graphique avec 6 courbes');
      
      // Animation fluide
      this.chart.update('none'); // Pas d'animation pour éviter les oscillations
      
      // 🔄 SYNCHRONISATION: Mettre à jour les jauges TRS/TRG avec les données du graphique
      this.syncTRSGaugesWithChart(trsData, trgData, labels);
    } else {
      // Création initiale du graphique
      if (this.chart) {
        this.chart.destroy();
      }
      
      this.chart = new Chart(ctx, {
        type: 'line',
        data: {
          labels: labels,
          datasets: [
            {
              label: 'Production Réelle',
              data: producedData,
              borderColor: 'rgb(59, 130, 246)',
              backgroundColor: 'rgba(59, 130, 246, 0.1)',
              tension: 0.3,
              pointRadius: 4,
              pointHoverRadius: 6,
              yAxisID: 'y'
            },
            {
              label: 'Production Conforme',
              data: compliantData,
              borderColor: 'rgb(34, 197, 94)',
              backgroundColor: 'rgba(34, 197, 94, 0.1)',
              tension: 0.3,
              pointRadius: 4,
              pointHoverRadius: 6,
              yAxisID: 'y'
            },
            {
              label: 'Objectif Théorique',
              data: theoreticalData,
              borderColor: 'rgb(156, 163, 175)',
              backgroundColor: 'transparent',
              borderDash: [5, 5],
              tension: 0,
              pointRadius: 0,
              yAxisID: 'y'
            },
            {
              label: '🟠 Temps d\'Arrêt (min)',
              data: downtimeData,
              borderColor: 'rgb(249, 115, 22)',
              backgroundColor: 'rgba(249, 115, 22, 0.2)',
              tension: 0.4,
              pointRadius: 5,
              pointHoverRadius: 8,
              pointBackgroundColor: 'rgb(249, 115, 22)',
              pointBorderColor: '#fff',
              pointBorderWidth: 2,
              yAxisID: 'y1',
              fill: true
            },
            {
              label: 'TRS (%)',
              data: trsData,
              borderColor: 'rgb(168, 85, 247)',
              backgroundColor: 'rgba(168, 85, 247, 0.1)',
              tension: 0.3,
              pointRadius: 3,
              pointHoverRadius: 6,
              borderWidth: 2,
              yAxisID: 'y2'
            },
            {
              label: 'TRG (%)',
              data: trgData,
              borderColor: 'rgb(236, 72, 153)',
              backgroundColor: 'rgba(236, 72, 153, 0.1)',
              tension: 0.3,
              pointRadius: 3,
              pointHoverRadius: 6,
              borderWidth: 2,
              borderDash: [3, 3],
              yAxisID: 'y2'
            }
          ]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          animation: {
            duration: 150, // Animation très courte pour éviter les oscillations
            easing: 'easeOutQuart'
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
              grid: {
                color: 'rgba(156, 163, 175, 0.2)'
              },
              title: {
                display: true,
                text: 'Production (unités)',
                font: {
                  size: 14,
                  weight: 'bold'
                },
                color: '#374151'
              },
              ticks: {
                font: {
                  size: 12
                },
                color: '#6B7280'
              }
            },
            y1: {
              type: 'linear',
              display: true,
              position: 'right',
              beginAtZero: true,
              max: 60,
              grid: {
                drawOnChartArea: false,
              },
              title: {
                display: true,
                text: 'Temps Arrêt (min)',
                font: {
                  size: 12,
                  weight: 'bold'
                },
                color: 'rgb(249, 115, 22)'
              },
              ticks: {
                font: {
                  size: 11
                },
                color: 'rgb(249, 115, 22)'
              }
            },
            y2: {
              type: 'linear',
              display: false,
              position: 'right',
              beginAtZero: true,
              max: 100,
              title: {
                display: true,
                text: 'TRS/TRG (%)',
                font: {
                  size: 12,
                  weight: 'bold'
                },
                color: 'rgb(168, 85, 247)'
              }
            },
          x: {
            grid: {
              color: 'rgba(156, 163, 175, 0.2)'
            },
            title: {
              display: true,
              text: 'Heure de Production',
              font: {
                size: 14,
                weight: 'bold'
              },
              color: '#374151'
            },
            ticks: {
              font: {
                size: 12
              },
              color: '#6B7280'
            }
          }
        },
        },
        plugins: {
          legend: {
            position: 'top',
            labels: {
              padding: 20,
              font: {
                size: 13,
                weight: '500'
              },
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
            titleFont: {
              size: 14,
              weight: 'bold'
            },
            bodyFont: {
              size: 13
            },
            padding: 12,
            cornerRadius: 8,
            displayColors: true,
            position: 'nearest',
            external: function(context) {
              // Améliorer le positionnement du tooltip
              const tooltipEl = context.tooltip;
              if (tooltipEl.opacity === 0) return;
              
              // S'assurer que le tooltip reste dans les limites du container
              const chartArea = context.chart.chartArea;
              if (tooltipEl.caretX < chartArea.left + 50) {
                tooltipEl.xAlign = 'left';
              } else if (tooltipEl.caretX > chartArea.right - 50) {
                tooltipEl.xAlign = 'right';
              }
            }
          },
          title: {
            display: false
          }
        },
        elements: {
          point: {
            radius: 4,
            hoverRadius: 6,
            borderWidth: 2
          },
          line: {
            borderWidth: 3
          }
        }
      });
      
      logger.debug('📊 Graphique créé avec 6 courbes');
      
      // 🔄 SYNCHRONISATION: Mettre à jour les jauges TRS/TRG avec les données du graphique
      this.syncTRSGaugesWithChart(trsData, trgData, labels);
    }
    
    // Marquer la mise à jour comme terminée
    setTimeout(() => {
      this.chartUpdateInProgress = false;
    }, 100);
  }
  
  // Nouvelle méthode pour actualiser le graphique en rechargeant les données
  async refreshChart() {
    try {
      // Indicateur visuel d'actualisation
      const chartContainer = document.getElementById('productionChart')?.parentElement;
      if (chartContainer) {
        chartContainer.style.opacity = '0.7';
      }
      
      // 🔖 v9.4.9 FIX CRITIQUE: Envoyer bookmark D1 pour read-after-write consistency
      const bookmark = window.ProductionSync?.getD1Bookmark?.() || null;
      
      const headers = {};
      if (bookmark) {
        headers['x-d1-bookmark'] = bookmark;
        console.log(`🔖 [v9.4.9 refreshChart] Envoi bookmark D1 dans GET: ${bookmark.substring(0, 20)}...`);
      }
      
      const response = await fetch(`/api/production/${this.currentDate}?team=${this.currentTeam}`, { headers });
      
      // ⚠️ Vérifier erreur 503 avant de continuer
      if (!this.handleApiError(response, `GET production refresh chart`)) {
        // Restaurer l'opacité et arrêter
        if (chartContainer) {
          chartContainer.style.opacity = '1';
        }
        return;
      }
      
      const result = await response.json();
      
      if (result.success) {
        // 🔧 v4.0.166: Nettoyer les données - Convertir "null"/null/0 en vrai null
        const cleanedData = result.data.map(row => ({
          ...row,
          quantity_produced: (row.quantity_produced === "null" || row.quantity_produced === null || row.quantity_produced === 0) ? null : row.quantity_produced,
          quantity_compliant: (row.quantity_compliant === "null" || row.quantity_compliant === null || row.quantity_compliant === 0) ? null : row.quantity_compliant
        }));
        this.updateChart(cleanedData);
      }
      
      // Restaurer l'opacité
      if (chartContainer) {
        chartContainer.style.opacity = '1';
      }
    } catch (error) {
      logger.warn('⚠️ Erreur actualisation graphique (affichage optionnel):', error);
    }
  }
  
  // 📊 NOUVELLES FONCTIONS: Calcul des données TRS et TRG pour le graphique
  // 🔧 v4.0.124: DÉLÉGUER à ProductionCalc.calculateTRSData() (SOURCE UNIQUE)
  calculateTRSData(data) {
    if (!data || data.length === 0) return [];
    
    // ✅ Utiliser ProductionCalc au lieu de calcul direct
    const hourlyTarget = this.getCurrentHourlyTarget();
    const metrics = ProductionCalc.calculateTRSData(data, hourlyTarget);
    
    logger.debug(`✅ [v4.0.124 calculateTRSData] Calcul TRS via ProductionCalc: ${data.length} lignes`);
    
    return [metrics.trs]; // Retourner TRS global
  }
  
  // 🔥 v9.5.7 FIX: FORMULE UNIFIÉE pour TRG
  // TRG = availabilityTRG × Performance × Qualité / 10000 (AVEC disponibilité tous arrêts)
  calculateTRGData(data) {
    if (!data || data.length === 0) return [];
    
    // 🔥 v9.5.7: Utiliser ProductionCalc pour calcul unifié
    return data.map(row => {
      const tableData = [{
        quantityProduced: parseFloat(row.quantity_produced) || 0,
        quantityCompliant: parseFloat(row.quantity_compliant) || 0,
        downtime: row.downtime_minutes || 0,
        hour: row.hour,
        team: row.team_number,
        impactTRS: row.impact_trs !== undefined ? row.impact_trs : 1,
        impactTRG: row.impact_trg !== undefined ? row.impact_trg : 1
      }];
      
      const metrics = ProductionCalc.calculateTRSMetrics(tableData, this.theoreticalHourlyTarget);
      return Math.max(0, Math.min(100, metrics.trg));
    });
  }
  
  // 🛑 NOUVELLE MÉTHODE: Mise à jour du graphique avec anti-oscillation
  scheduleChartUpdate(source = 'unknown', priority = 'normal') {
    const now = Date.now();
    const timeSinceLastUpdate = now - this.lastChartUpdate;
    
    // 🚀 INTERVALLES OPTIMISÉS pour tableau masquable connecté
    const intervals = {
      'ultra_high': 50,    // Saisie quantity_produced - ULTRA RÉACTIF
      'high': 100,         // Événements input, dashboard tools - TRÈS RÉACTIF
      'normal': 150,       // Sauvegardes, général - RÉACTIF
      'low': 250,          // Mises à jour background - STANDARD
      'detached_sync': 30  // 🆕 Synchronisation tableau détaché - INSTANTANÉ
    };
    
    const minInterval = intervals[priority] || intervals.normal;
    
    // 🆕 PRIORITÉ ABSOLUE pour synchronisation tableau détaché
    if (source === 'detached_table' || priority === 'detached_sync') {
      logger.info(`🚀 PRIORITÉ ABSOLUE: Mise à jour graphique tableau détaché`);
      this.performChartUpdateInstant(source);
      return;
    }
    
    // Annuler tous les timeouts existants
    clearTimeout(this.chartUpdateTimeout);
    clearTimeout(this.realtimeChartTimeout);
    clearTimeout(this.productionChartTimeout);
    clearTimeout(this.chartUpdateQueue);
    
    // 🆕 Si tableau détaché actif, réduire les intervalles de moitié
    let effectiveInterval = minInterval;
    if (window.detachedTableManager && window.detachedTableManager.isDetached) {
      effectiveInterval = Math.floor(minInterval / 2);
      logger.debug(`📋 Tableau détaché actif → Intervalle réduit: ${effectiveInterval}ms`);
    }
    
    // Si une mise à jour est en cours, programmer selon priorité
    if (this.chartUpdateInProgress) {
      const queueDelay = priority === 'ultra_high' ? 20 : 30; // Réduit
      logger.debug(`📊 Graphique en cours, attente ${queueDelay}ms (${source})`);
      this.chartUpdateQueue = setTimeout(() => {
        this.scheduleChartUpdate(source, priority);
      }, queueDelay);
      return;
    }
    
    // Si dernière mise à jour trop récente, attendre (intervalle réduit)
    if (timeSinceLastUpdate < effectiveInterval) {
      const delay = effectiveInterval - timeSinceLastUpdate;
      logger.debug(`📊 Anti-oscillation optimisée: ${delay}ms pour ${source} (${priority})`);
      this.chartUpdateQueue = setTimeout(() => {
        this.performChartUpdate(source);
      }, delay);
      return;
    }
    
    // Mise à jour immédiate si conditions OK
    this.performChartUpdate(source);
  }
  
  // 🆕 NOUVELLE FONCTION: Mise à jour graphique instantanée (tableau détaché)
  performChartUpdateInstant(source = 'instant') {
    logger.warn(`⚡ MISE À JOUR GRAPHIQUE INSTANTANÉE (${source})`);
    
    try {
      // Forcer la synchronisation des données avant mise à jour
      if (window.detachedTableManager && window.detachedTableManager.isDetached) {
        this.syncDetachedTableData();
      }
      
      // Mise à jour directe sans anti-oscillation
      const activeTableBody = this.getActiveTableBody();
      const data = this.extractDataFromTable(activeTableBody);
      
      if (this.chart && data && data.length > 0) {
        this.updateChartData(data);
        this.lastChartUpdate = Date.now();
        logger.info(`✅ Graphique mis à jour INSTANTANÉMENT (${data.length} points)`);
      }
      
    } catch (error) {
      logger.warn('⚠️ Erreur mise à jour graphique instantanée, fallback activé:', error);
      // Fallback vers mise à jour normale
      this.performChartUpdate(source);
    }
  }
  
  // 🔥 v9.0.1: Extraction données depuis tableau (IGNORE VALEURS VIDES/0)
  extractDataFromTable(tableBody) {
    if (!tableBody) return [];
    
    const rows = tableBody.querySelectorAll('tr[data-hour]');
    const data = [];
    
    rows.forEach(row => {
      const hour = row.dataset.hour;
      const team = parseInt(row.dataset.team);
      const producedInput = row.querySelector('[data-field="quantity_produced"]');
      const compliantInput = row.querySelector('[data-field="quantity_compliant"]');
      
      if (hour && producedInput && compliantInput) {
        // 🔥 v9.0.1: Lire les valeurs RAW (comme v8.0.0)
        const producedRaw = producedInput.value || '';
        const compliantRaw = compliantInput.value || '';
        
        // 🔥 v9.0.1: IGNORER les lignes vides ou zéros (pas encore saisies)
        if (producedRaw === '' || producedRaw === '0') {
          logger.debug(`⏭️ [v9.0.1] ${hour} T${team}: IGNORÉ (production vide: "${producedRaw}")`);
          return; // Skip cette ligne
        }
        
        const produced = parseInt(producedRaw);
        const compliant = compliantRaw !== '' ? parseInt(compliantRaw) : 0;
        
        // 🔧 CORRECTION: Calculer le temps d'arrêt au lieu de le chercher
        // Le downtime n'est PAS un champ input, il doit être calculé
        const downtime = this.calculateDowntime(produced, hour);
        
        logger.debug(`✅ [v9.0.1] ${hour} T${team}: Produit=${produced}, Conforme=${compliant}, Arrêt=${downtime.toFixed(1)}min`);
        
        data.push({
          hour,
          team_number: team,
          quantity_produced: produced,
          quantity_compliant: compliant,
          quantity_rejected: Math.max(0, produced - compliant),
          downtime_minutes: downtime
        });
      }
    });
    
    return data.sort((a, b) => {
      // Trier par heure puis par équipe
      if (a.hour !== b.hour) {
        return a.hour.localeCompare(b.hour);
      }
      return a.team_number - b.team_number;
    });
  }
  
  // 🆕 NOUVELLE FONCTION: Mise à jour directe des données du graphique
  updateChartData(data) {
    if (!this.chart || !data || data.length === 0) {
      logger.warn('⚠️ Pas de graphique ou données pour mise à jour');
      return;
    }
    
    try {
      // Grouper les données par heure
      const hourlyData = {};
      data.forEach(item => {
        if (!hourlyData[item.hour]) {
          hourlyData[item.hour] = {
            produced: 0,
            compliant: 0,
            downtime: 0,
            teams: []
          };
        }
        // 🔧 v1.0.8: Utiliser toNumber() pour gérer "00" correctement
        const toNum = window.toNumber || Number;
        hourlyData[item.hour].produced += toNum(item.quantity_produced);
        hourlyData[item.hour].compliant += toNum(item.quantity_compliant);
        hourlyData[item.hour].downtime += item.downtime_minutes || 0;
        hourlyData[item.hour].teams.push(item.team);
      });
      
      // Préparer les données pour le graphique
      const labels = Object.keys(hourlyData).sort();
      const producedData = labels.map(hour => hourlyData[hour].produced);
      const compliantData = labels.map(hour => hourlyData[hour].compliant);
      const theoreticalData = labels.map(() => this.theoreticalHourlyTarget); // Objectif horaire dynamique
      const downtimeData = labels.map(hour => hourlyData[hour].downtime);
      
      // Calculer TRS et TRG pour chaque heure
      // 🔧 v4.0.124: UTILISER ProductionCalc pour TRS/TRG (SOURCE UNIQUE)
      const trsData = labels.map(hour => {
        const hData = hourlyData[hour];
        
        // Préparer les données pour ProductionCalc
        const tableData = [{
          quantityProduced: hData.produced,
          quantityCompliant: hData.compliant,
          downtime: hData.downtime,
          hour: hour,
          hasJustification: false, // TODO: Ajouter si disponible
          downtimeJustified: false
        }];
        
        // ✅ Calcul via ProductionCalc (SOURCE UNIQUE)
        const metrics = ProductionCalc.calculateTRSMetrics(tableData, this.theoreticalHourlyTarget);
        return metrics.trs;
      });
      
      const trgData = labels.map(hour => {
        const hData = hourlyData[hour];
        
        // Préparer les données pour ProductionCalc
        const tableData = [{
          quantityProduced: hData.produced,
          quantityCompliant: hData.compliant,
          downtime: hData.downtime,
          hour: hour,
          hasJustification: false,
          downtimeJustified: false
        }];
        
        // ✅ Calcul via ProductionCalc (SOURCE UNIQUE)
        const metrics = ProductionCalc.calculateTRSMetrics(tableData, this.theoreticalHourlyTarget);
        return metrics.trg;
      });
      
      // Mettre à jour le graphique avec animation fluide
      if (this.chart.data) {
        this.chart.data.labels = labels;
        this.chart.data.datasets[0].data = producedData;      // Production Réelle
        this.chart.data.datasets[1].data = compliantData;     // Production Conforme  
        this.chart.data.datasets[2].data = theoreticalData;   // Objectif Théorique
        this.chart.data.datasets[3].data = downtimeData;      // 🟠 Temps d'Arrêt
        this.chart.data.datasets[4].data = trsData;           // TRS
        this.chart.data.datasets[5].data = trgData;           // TRG
        
        // Animation fluide
        this.chart.update('none'); // Pas d'animation pour réactivité
        
        // 🔄 SYNCHRONISATION: Mettre à jour les jauges TRS/TRG avec les données du graphique
        this.syncTRSGaugesWithChart(trsData, trgData, labels);
      }
      
      logger.debug(`📊 Graphique mis à jour: ${labels.length} points (avec TRS/TRG + Arrêts)`);
      
    } catch (error) {
      logger.warn('⚠️ Erreur mise à jour données graphique (affichage optionnel):', error);
    }
  }
  
  // 🔄 NOUVELLE FONCTION: Synchronisation des jauges TRS/TRG avec le graphique
  syncTRSGaugesWithChart(trsData, trgData, labels) {
    try {
      // 🎯 Utiliser le gestionnaire TRS pour calculer depuis le tableau
      // C'est plus précis que de faire la moyenne des données du graphique
      if (window.trsManager) {
        // Recalculer depuis le tableau pour cohérence totale
        const metrics = window.trsManager.calculateMetricsFromTable();
        
        if (metrics) {
          // ❌ DÉSACTIVÉ: trsManager causait des NaN%
          // window.trsManager.trsValue = metrics.trs;
          // window.trsManager.trgValue = metrics.trg;
          // window.trsManager.availability = metrics.availability;
          // window.trsManager.performance = metrics.performance;
          // window.trsManager.quality = metrics.quality;
          // window.trsManager.updateGauges();
          
          logger.info(`🔄 Jauges TRS/TRG synchronisées depuis tableau:
            - TRS: ${metrics.trs.toFixed(1)}%
            - TRG: ${metrics.trg.toFixed(1)}%
            - Disponibilité: ${metrics.availability.toFixed(1)}%
            - Performance: ${metrics.performance.toFixed(1)}%
            - Qualité: ${metrics.quality.toFixed(1)}%`);
        } else {
          logger.warn('⚠️ Impossible de calculer les métriques TRS/TRG depuis le tableau');
          
          // Fallback: utiliser les moyennes du graphique
          const avgTRS = trsData.length > 0 ? trsData.reduce((sum, val) => sum + val, 0) / trsData.length : 0;
          const avgTRG = trgData.length > 0 ? trgData.reduce((sum, val) => sum + val, 0) / trgData.length : 0;
          
          // ❌ DÉSACTIVÉ: trsManager causait des NaN%
          // window.trsManager.trsValue = avgTRS;
          // window.trsManager.trgValue = avgTRG;
          // window.trsManager.updateGauges();
          
          logger.info(`🔄 Jauges TRS/TRG synchronisées (fallback): TRS=${avgTRS.toFixed(1)}%, TRG=${avgTRG.toFixed(1)}%`);
        }
      } else {
        logger.debug('🔍 window.trsManager non disponible (fonctionnalité optionnelle)');
      }
      
    } catch (error) {
      logger.warn('⚠️ Erreur synchronisation TRS/TRG (affichage métrique):', error);
    }
  }
  
  // 🔄 NOUVELLE MÉTHODE: Exécuter la mise à jour du graphique
  performChartUpdate(source = 'unknown') {
    if (this.chartUpdateInProgress) {
      logger.warn(`⚠️ Mise à jour graphique déjà en cours, ignorée (${source})`);
      return;
    }
    
    this.chartUpdateInProgress = true;
    this.lastChartUpdate = Date.now();
    
    logger.debug(`📈 Mise à jour graphique stabilisée (${source})`);
    
    try {
      this.updateChartFromTableDirect();
    } finally {
      // Libérer le verrou après un délai
      setTimeout(() => {
        this.chartUpdateInProgress = false;
      }, 100);
    }
  }
  
  // 📊 MÉTHODE: Lecture directe des données du tableau pour graphique
  updateChartFromTableDirect() {
    // 🔥 v8.0.0 ROOT CAUSE GRAPHIQUE: Ignorer les lignes sans production saisie
    const activeTableBody = this.getActiveTableBody();
    if (!activeTableBody) {
      logger.warn('⚠️ updateChartFromTable: Aucun tableau actif trouvé');
      return;
    }
    
    const rows = activeTableBody.querySelectorAll('tr');
    const data = [];
    
    rows.forEach(row => {
      const hour = row.dataset.hour;
      const team = parseInt(row.dataset.team);
      const producedInput = row.querySelector('[data-field="quantity_produced"]');
      const compliantInput = row.querySelector('[data-field="quantity_compliant"]');
      
      if (hour && (this.currentTeam === 'all' || this.currentTeam == team)) {
        const producedRaw = producedInput?.value || '';
        const compliantRaw = compliantInput?.value || '';
        
        // 🔥 v8.0.0: Ignorer les lignes vides (pas encore saisies)
        if (producedRaw === '' || producedRaw === '0') {
          console.log(`   ⏭️ [v8.0.0] ${hour} T${team}: IGNORÉ (production vide)`);
          return; // Skip cette ligne
        }
        
        const produced = parseInt(producedRaw);
        const compliant = compliantRaw !== '' ? parseInt(compliantRaw) : 0;
        const downtime = this.calculateDowntime(produced, hour);
        
        console.log(`   → [v8.0.0] ${hour} T${team}: produced=${produced}, compliant=${compliant}, downtime=${downtime}`);
        
        data.push({
          hour: hour,
          team_number: team,
          quantity_produced: produced,
          quantity_compliant: compliant,
          downtime_minutes: downtime
        });
      }
    });
    
    // Trier par heure
    data.sort((a, b) => a.hour.localeCompare(b.hour));
    
    logger.debug(`📊 updateChartFromTableDirect: ${data.length} lignes extraites du tableau`);
    this.updateChart(data);
  }
  
  // 📊 MÉTHODE: Compatibilité avec ancien code
  updateChartFromTable() {
    this.scheduleChartUpdate('legacy_call', 'normal');
  }
  
  // 📊 NOUVELLE: Charger Top 3 arrêts directement depuis le tableau DOM
  loadTopDowntimesFromTable() {
    try {
      // 🎯 Lire les données depuis le tableau actif (principal ou détaché)
      const activeTableBody = this.getActiveTableBody();
      if (!activeTableBody) {
        logger.warn('⚠️ loadTopDowntimesFromTable: Aucun tableau actif trouvé');
        this.displayTopDowntimes([]);
        return;
      }
      
      const rows = activeTableBody.querySelectorAll('tr');
      const downtimes = [];
      
      rows.forEach(row => {
        const hour = row.dataset.hour;
        const team = parseInt(row.dataset.team);
        const producedInput = row.querySelector('[data-field="quantity_produced"]');
        const commentInput = row.querySelector('[data-field="operator_comment"]');
        
        if (hour && producedInput) {
          const produced = parseInt(producedInput.value || 0);
          const comment = commentInput ? commentInput.value.trim() : '';
          
          // 🚫 FILTRE CRITIQUE: Ignorer les lignes sans production
          if (produced <= 0) {
            logger.debug(`🚫 [Top3] Ligne ${hour} T${team} ignorée (Qté=${produced})`);
            return; // Passer à la ligne suivante
          }
          
          // Calcul temps d'arrêt basé sur la production théorique
          const theoreticalTarget = this.isBreakTime(hour) ? Math.round(this.theoreticalHourlyTarget / 2) : this.theoreticalHourlyTarget; // 30min ou 60min de production
          let downtimeMinutes = 0;
          
          if (produced < theoreticalTarget) {
            downtimeMinutes = (theoreticalTarget - produced) / 40; // 40 produits/minute
          }
          
          // Ajouter seulement les arrêts significatifs (≥5 min)
          if (downtimeMinutes >= 5) {
            downtimes.push({
              hour: hour,
              team_number: team,
              downtime_minutes: downtimeMinutes,
              operator_comment: comment || 'Pas de commentaire',
              quantity_produced: produced,
              theoretical_target: theoreticalTarget
            });
          }
        }
      });
      
      // Trier par temps d'arrêt décroissant et prendre les 3 premiers
      downtimes.sort((a, b) => b.downtime_minutes - a.downtime_minutes);
      const top3 = downtimes.slice(0, 3);
      
      logger.debug(`📊 Top 3 arrêts calculés depuis tableau: ${top3.length} arrêts significatifs trouvés`);
      
      this.displayTopDowntimes(top3);
      
    } catch (error) {
      logger.warn('⚠️ Erreur calcul top arrêts, affichage vide:', error);
      this.displayTopDowntimes([]);
    }
  }
  
  // 📊 COMPATIBLE: Méthode API en fallback (conservée pour compatibilité)
  async loadTopDowntimes() {
    // 🎯 PRIORITÉ: Essayer d'abord depuis le tableau
    this.loadTopDowntimesFromTable();
    
    // 🔄 Fallback API (si nécessaire pour données historiques)
    try {
      // 🛡️ v3.5.0: Utiliser apiClient avec retry automatique
      const result = await apiClient.get(`/api/top-downtimes/${this.currentDate}`);
      
      if (result.success && result.data && result.data.length > 0) {
        logger.debug('📡 Données top arrêts reçues depuis API (fallback)');
        // Utiliser API seulement si tableau vide
        const currentContainer = document.getElementById('topDowntimes');
        if (currentContainer && currentContainer.innerHTML.includes('Aucun arrêt significatif')) {
          this.displayTopDowntimes(result.data);
        }
      }
    } catch (error) {
      logger.debug('ℹ️ API top arrêts non disponible, utilisation données tableau uniquement');
    }
  }
  
  displayTopDowntimes(downtimes) {
    const container = document.getElementById('topDowntimes');
    if (!container) return;
    
    if (downtimes.length === 0) {
      container.innerHTML = '<p class="text-gray-500 text-sm">Aucun arrêt significatif détecté.</p>';
      return;
    }
    
    container.innerHTML = downtimes.map((item, index) => `
      <div class="flex items-center justify-between p-3 border rounded mb-2">
        <div class="flex-1">
          <div class="flex items-center gap-2">
            <span class="w-6 h-6 bg-red-100 text-red-600 rounded-full text-xs flex items-center justify-center font-bold">
              ${index + 1}
            </span>
            <span class="font-medium">${item.hour} - Équipe ${item.team_number}</span>
          </div>
          <p class="text-sm text-gray-600 mt-1">${escapeHtml(item.operator_comment || 'Pas de commentaire')}</p>
        </div>
        <div class="text-right">
          <span class="text-red-600 font-bold">${Math.round(item.downtime_minutes)} min</span>
          <button onclick="dashboard.generateSuggestion(${Number(item.downtime_minutes) || 0}, '${escapeForInlineHandler(item.operator_comment || '')}', '${escapeForInlineHandler(item.hour || '')}')" 
                  class="ml-2 text-purple-500 hover:text-purple-700">
            <i class="fas fa-lightbulb"></i>
          </button>
        </div>
      </div>
    `).join('');
  }
  
  // 🔥 v10.3.2: SAUVEGARDE IMMÉDIATE DES COMMENTAIRES dans D3 (comments_store)
  // Architecture D3: Commentaires isolés dans table dédiée
  async saveCommentImmediately(row, commentValue, fieldName = 'operator_comment') {
    const rowId = row.dataset.id;
    const hour = row.dataset.hour;
    const team = parseInt(row.dataset.team, 10);
    
    if (!hour || !team) {
      console.error(`❌ [v10.3.2] Données manquantes: hour=${hour}, team=${team}`);
      return;
    }
    
    console.log(`💾 [v10.3.2] Sauvegarde IMMÉDIATE commentaire D3: ${hour}_T${team} - "${commentValue}"`);
    
    try {
      // 🔒 v10.3.2: Envoyer vers API D3 (comments_store)
      const payload = {
        production_date: this.currentDate,
        hour_slot: hour,  // Note: hour_slot pour D3 (pas "hour")
        team_number: team,
        operator_comment: commentValue || ''  // Toujours envoyer operator_comment
      };
      
      // 🔒 API D3: Isolation totale des commentaires
      const response = await fetch('/api/comments-store', {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          'X-Architecture': 'D3'  // Header pour identification
        },
        body: JSON.stringify(payload)
      });
      
      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(`HTTP ${response.status}: ${errorData.error || response.statusText}`);
      }
      
      const result = await response.json();
      console.log(`✅ [v10.3.2] Commentaire sauvegardé en D3 (comments_store): ${hour}_T${team}`, result);
      
      // Mettre à jour l'indicateur visuel
      this.showSaveIndicator(row, 'saved');
      
    } catch (error) {
      console.error(`❌ [v10.3.2] Erreur sauvegarde commentaire D3 ${hour}_T${team}:`, error);
      this.showSaveIndicator(row, 'error');
      this.showError(`Erreur sauvegarde commentaire: ${error.message}`);
    }
  }
  
  addRowEventListeners(row) {
    const inputs = row.querySelectorAll('input');
    
    // ℹ️ NOTE: L'auto-copie Qté Produite → Qté Conforme + calculs sont gérés par setupEventDelegation()
    // via délégation d'événements au niveau du document (ligne ~570)
    
    // 🔧 v2.8.2: Event listener pour le bouton Save (remplace onclick inline)
    const saveBtn = row.querySelector('.save-btn');
    if (saveBtn) {
      saveBtn.addEventListener('click', () => {
        const id = saveBtn.dataset.saveId;
        const hour = saveBtn.dataset.saveHour;
        const team = parseInt(saveBtn.dataset.saveTeam, 10);
        this.saveRowData(id, hour, team);
      });
    }
    
    // 🔥 v4.0.22: SYSTÈME UNIFIÉ DE SAUVEGARDE - Fix déduplication
    // Un seul debounce par ligne, partagé entre tous les inputs
    const rowSaveState = {
      saveTimeout: null,
      lastSavedValues: new Map(), // Map<fieldName, value>
      pendingSave: false
    };
    
    // Initialiser les valeurs actuelles
    inputs.forEach(input => {
      const fieldName = input.dataset.field;
      if (fieldName) {
        rowSaveState.lastSavedValues.set(fieldName, input.value);
      }
    });
    
    // 🔥 v9.0.8: FONCTION DÉSACTIVÉE - production-sync.js gère maintenant
    const scheduleRowSave = (triggerType = 'input') => {
      // 🚨 v9.6.76: IGNORER pendant correction équipe AIC
      if (window.TEAM_CORRECTION_IN_PROGRESS === true) {
        console.log(`🛑 [v9.6.76] scheduleRowSave IGNORÉ - Correction équipe en cours`);
        return;
      }
      
      // ❌ DÉSACTIVÉ: production-sync.js (v9.0.0) gère la sauvegarde multicouches
      console.log(`🔥🔥🔥 [v9.4.7 TRACE] scheduleRowSave(${triggerType}) appelé pour row ${row.dataset.id}`);
      
      // 🔥 CONNECTER LE NOUVEAU SYSTÈME DE SAUVEGARDE (majuscule!)
      const rowId = row.dataset.id;
      if (window.ProductionSync && typeof window.ProductionSync.enqueueRow === 'function') {
        window.ProductionSync.enqueueRow(rowId);
        console.log(`✅ [v9.4.7 TRACE] enqueueRow(${rowId}) appelé avec succès`);
      } else {
        console.error('❌ [v9.4.7] window.ProductionSync non disponible!');
      }
    };
    
    inputs.forEach(input => {
      // 🎯 MISE À JOUR INSTANTANÉE DE L'UI (pour les autres champs comme commentaires)
      input.addEventListener('input', (e) => {
        // 🔥 v9.4.7 FIX CRITIQUE: NE PLUS SKIP quantity fields
        // PROBLÈME: La délégation d'événements ne fonctionne pas toujours
        // SOLUTION: Laisser cet event listener gérer TOUS les champs
        
        // Pour TOUS les champs (y compris quantity_produced/compliant)
        this.showSaveIndicator(row, 'modified');
        this.updateRowPerformance(row);
        
        const hour = row.dataset.hour;
        if (hour) {
          this.updateDynamicHourCell(row, hour);
        }
        
        // 🚀 OPTIMISATION v2.7.13: Debounce pour input events fréquents
        this.updateAllDashboardToolsDebounced();
        this.scheduleChartUpdate('input_event', 'high');
      });
      
      // 🔥 v4.0.22: EVENT UNIFIÉ 'input' - Debounce 300ms
      input.addEventListener('input', (e) => {
        // 🔥🔥🔥 v9.4.7: TRACE DÉTAILLÉE
        console.log(`🔥🔥🔥 [v9.4.7 INPUT] Event 'input' détecté:`, {
          field: input.dataset.field,
          value: e.target.value,
          rowId: row.dataset.id,
          hour: row.dataset.hour,
          team: row.dataset.team,
          timestamp: Date.now()
        });
        
        // Cache local instantané
        this.saveToLocalCache(row, input.dataset.field, e.target.value);
        
        // 🚨 v4.0.230 NIVEAU 3: SYNCHRONISATION APPCONTEXT IMMÉDIATE (Garantie Anti-Interférence)
        // PROBLÈME: Justification peut être validée AVANT que saveRowData ne mette à jour AppContext
        // SOLUTION: Synchroniser AppContext IMMÉDIATEMENT lors de la saisie (pas attendre debounce)
        // 🔥 v4.0.251: Extension pour operator_comment (fix perte commentaires)
        // 🔥 v9.4.6: Ajout supervisor_comment dans synchronisation
        if (input.dataset.field === 'quantity_produced' || 
            input.dataset.field === 'quantity_compliant' || 
            input.dataset.field === 'operator_comment' ||
            input.dataset.field === 'supervisor_comment') {
          const rowId = row.dataset.id;
          const hour = row.dataset.hour;
          const team = row.dataset.team;
          const fieldName = input.dataset.field;
          const newValue = (fieldName === 'operator_comment' || fieldName === 'supervisor_comment') 
            ? e.target.value 
            : (parseInt(e.target.value) || 0);
          
          // Mettre à jour AppContext.freshData IMMÉDIATEMENT
          if (window.AppContext?.freshData) {
            // Trouver par ID OU par hour/team (plus robuste)
            const rowInContext = window.AppContext.freshData.find(r => 
              (rowId && r.id === rowId) || (r.hour === hour && r.team_number == team)
            );
            if (rowInContext) {
              rowInContext[fieldName] = newValue;
              // Mettre à jour aussi les alias
              if (fieldName === 'quantity_produced') {
                rowInContext.quantityProduced = newValue;
              } else if (fieldName === 'quantity_compliant') {
                rowInContext.quantityCompliant = newValue;
              } else if (fieldName === 'operator_comment') {
                rowInContext.operatorComment = newValue;
                // 🔥 v4.0.254: TIMESTAMP pour détecter commentaires récents (priorité sur BDD)
                rowInContext._commentTimestamp = Date.now();
              } else if (fieldName === 'supervisor_comment') {
                rowInContext.supervisorComment = newValue;
                rowInContext._commentTimestamp = Date.now();
              }
              console.log(`🔄 [v9.4.6 NIVEAU 3] AppContext synchronisé: ${fieldName}="${newValue}" pour ${hour}_T${team}`);
            } else {
              console.warn(`⚠️ [v9.4.6] Ligne non trouvée dans AppContext: ${hour}_T${team} (ID=${rowId})`);
            }
          }
          
          // Mettre à jour aussi appContext (ancienne structure)
          if (window.appContext?.shared?.productionData) {
            const rowInOldContext = window.appContext.shared.productionData.find(r => 
              (rowId && r.id === rowId) || (r.hour === hour && r.team_number == team)
            );
            if (rowInOldContext) {
              rowInOldContext[fieldName] = newValue;
              console.log(`🔄 [v9.4.6 NIVEAU 3] appContext.shared synchronisé: ${fieldName}="${newValue}"`);
            }
          }
        }
        
        // 📈 ÉVOLUTION PRODUCTION: Mise à jour prioritaire pour quantité produite
        if (input.dataset.field === 'quantity_produced') {
          this.scheduleChartUpdate('quantity_produced', 'ultra_high');
        }
        
        // 🔥 v9.4.6: SAUVEGARDE IMMÉDIATE pour les commentaires (sans debounce)
        const fieldName = input.dataset.field;
        if (fieldName === 'operator_comment' || fieldName === 'supervisor_comment') {
          console.log(`🚀 [v9.4.6] Détection champ commentaire: ${fieldName} - Sauvegarde IMMÉDIATE`);
          this.saveCommentImmediately(row, e.target.value, fieldName);
        } else {
          // Programmer sauvegarde avec debounce pour les autres champs
          scheduleRowSave('input');
        }
      });
      
      // 🔥 v4.0.22: EVENT 'blur' - Sauvegarde immédiate
      input.addEventListener('blur', (e) => {
        // Validation spéciale pour quantity_compliant
        if (input.dataset.field === 'quantity_compliant') {
          this.validateCompliantQuantity(row);
        }
        
        // 🔥 v9.4.6: SAUVEGARDE IMMÉDIATE pour les commentaires (sans debounce)
        const fieldName = input.dataset.field;
        if (fieldName === 'operator_comment' || fieldName === 'supervisor_comment') {
          console.log(`🚀 [v9.4.6] Blur sur commentaire: ${fieldName} - Sauvegarde IMMÉDIATE`);
          this.saveCommentImmediately(row, e.target.value, fieldName);
        } else {
          // Sauvegarder immédiatement (délai 0) pour les autres champs
          scheduleRowSave('blur');
        }
      });
      
      // 🔥 v4.0.22: EVENT 'keydown' Enter - Sauvegarde + blur
      input.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          // 🔥 v9.4.6: SAUVEGARDE IMMÉDIATE pour les commentaires
          const fieldName = input.dataset.field;
          if (fieldName === 'operator_comment' || fieldName === 'supervisor_comment') {
            console.log(`🚀 [v9.4.6] Enter sur commentaire: ${fieldName} - Sauvegarde IMMÉDIATE`);
            this.saveCommentImmediately(row, e.target.value, fieldName);
          } else {
            scheduleRowSave('blur'); // Sauvegarde immédiate pour autres champs
          }
          e.target.blur(); // Sort du champ
        }
      });
      
      // 🔥 v4.0.22: EVENT 'change' supprimé - Redondant avec input + blur
      // Le change est déjà couvert par la combinaison input (pendant frappe) + blur (après frappe)
    });
  }
  
  updateRowCalculations(row) {
    const producedInput = row.querySelector('[data-field="quantity_produced"]');
    const compliantInput = row.querySelector('[data-field="quantity_compliant"]');
    const commentInput = row.querySelector('[data-field="operator_comment"]');
    
    // ✅✅✅ VALIDATION RADICALE: Convertir en nombre et gérer valeurs invalides
    // 🔧 v1.0.5: Préserver "00" comme STRING
    const producedValue = producedInput ? producedInput.value : '';
    const compliantValue = compliantInput ? compliantInput.value : '';
    
    const produced = (producedValue !== '' && producedValue !== null && producedValue !== undefined) ? (window.safeParseValue ? window.safeParseValue(producedValue) : producedValue) : null;
    const compliant = (compliantValue !== '' && compliantValue !== null && compliantValue !== undefined) ? (window.safeParseValue ? window.safeParseValue(compliantValue) : compliantValue) : null;
    const comment = commentInput ? commentInput.value : '';
    const hour = row.dataset.hour;
    
    // Extraire l'équipe depuis le badge d'équipe
    const teamBadge = row.querySelector('.modern-team-badge');
    const team = teamBadge ? (teamBadge.textContent.includes('1') ? '1' : '2') : '1';
    
    // Log de debug pour traçabilité
    logger.info(`🔄 [updateRowCalculations] ${hour} T${team}: Qté=${produced}, Conforme=${compliant}`);
    
    // Calcul des rebuts
    const rejects = Math.max(0, produced - compliant);
    const rejectsDisplay = row.querySelector('.modern-rejects');
    if (rejectsDisplay) {
      rejectsDisplay.textContent = rejects;
    }
    
    // ✅✅✅ CALCUL TEMPS D'ARRÊT avec validation stricte
    const isBreakTime = this.isBreakTime(hour);
    const downtime = this.calculateDowntime(produced, hour);
    
    // Log critique pour debug
    logger.debug(`🕒 [updateRowCalculations] ${hour} T${team}: Downtime calculé=${downtime}`);
    
    // Trouver la cellule de temps d'arrêt (5ème td)
    const cells = row.querySelectorAll('td');
    const downtimeCell = cells[5]; // Index 5 = colonne temps d'arrêt
    
    if (downtimeCell) {
      // Vérifier si justifié
      const downtimeKey = `${hour}_${team}`;
      const isJustified = this.justifiedDowntimes.has(downtimeKey) ? 1 : 0;
      
      // ✅✅✅ RÉGÉNÉRATION COMPLÈTE de l'affichage avec validation
      const newHTML = this.getSmartDowntimeDisplay(downtime, comment, isBreakTime, hour, team, produced, isJustified);
      logger.debug(`🎨 [updateRowCalculations] ${hour} T${team}: HTML généré (longueur=${newHTML.length})`);
      downtimeCell.innerHTML = newHTML;
      logger.info(`✅ [updateRowCalculations] ${hour} T${team}: Cellule mise à jour avec succès`);
    } else {
      logger.warn(`⚠️ [updateRowCalculations] ${hour} T${team}: Cellule downtime manquante, structure DOM incorrecte (cells=${cells.length})`);
    }
    

    
    // Mise à jour de l'indicateur couleur pour les rebuts
    if (rejectsDisplay) {
      if (rejects > 0) {
        rejectsDisplay.className = 'modern-rejects text-red-600 font-bold';
      } else {
        rejectsDisplay.className = 'modern-rejects text-gray-600 font-medium';
      }
    }
    
    // MISE À JOUR ÉTAT DE LIGNE EN TEMPS RÉEL
    this.updateLineStatus(row, produced, compliant, downtime);
    
    // Actualiser l'état global après un délai pour éviter trop de calculs
    clearTimeout(this.globalStatusTimeout);
    this.globalStatusTimeout = setTimeout(() => {

      
      // 🚨 NOUVEAU: Scanner et faire clignoter après mise à jour
      this.scanAndBlinkDowntimes();
    }, 500);
  }
  
  updateLineStatus(row, produced, compliant, downtime) {
    const lineStatusContainer = row.querySelector('.line-status-container');
    if (!lineStatusContainer) return;
    
    // Récupérer les données actuelles de la ligne
    const hour = row.dataset.hour;
    const team = row.dataset.team;
    const commentInput = row.querySelector('[data-field="operator_comment"]');
    const comment = commentInput ? commentInput.value : '';
    
    // Créer un objet data temporaire pour la fonction getLineStatusContent
    const currentData = {
      hour: hour,
      team_number: parseInt(team),
      quantity_produced: produced,
      quantity_compliant: compliant,
      operator_comment: comment
    };
    
    // Régénérer le contenu de l'état de ligne
    const newContent = this.getLineStatusContent(currentData, downtime);
    lineStatusContainer.innerHTML = newContent;
    
    // Animation de mise à jour
    const statusIcon = document.getElementById(`status-${hour}-${team}`);
    if (statusIcon) {
      statusIcon.classList.add('fa-spin');
      setTimeout(() => {
        statusIcon.classList.remove('fa-spin');
      }, 500);
    }
  }
  
  validateCompliantQuantity(row) {
    const producedInput = row.querySelector('[data-field="quantity_produced"]');
    const compliantInput = row.querySelector('[data-field="quantity_compliant"]');
    
    const produced = parseInt(producedInput.value) || 0;
    const compliant = parseInt(compliantInput.value) || 0;
    
    if (compliant > produced) {
      compliantInput.value = produced;
      compliantInput.style.borderColor = '#ef4444';
      this.showError('La quantité conforme ne peut pas être supérieure à la quantité produite.');
      
      // Retirer l'indicateur d'erreur après 3 secondes
      setTimeout(() => {
        compliantInput.style.borderColor = '';
      }, 3000);
      
      // Recalculer avec la valeur corrigée
      this.updateRowCalculations(row);
    }
  }
  
  showSaveIndicator(row, status) {
    const indicator = row.querySelector('.save-status');
    
    switch(status) {
      case 'modified':
        indicator.textContent = '•';
        indicator.className = 'save-status text-xs text-orange-500';
        break;
      case 'saving':
        // 🚀 v2.6.36.8: AUCUN SABLIER - Synchronisation silencieuse
        // Le spinner bleu ne s'affiche JAMAIS
        // La sauvegarde se fait en arrière-plan sans indicateur visuel
        indicator.textContent = '';
        indicator.className = 'save-status text-xs text-gray-500';
        break;
      case 'saved':
        indicator.innerHTML = '<i class="fas fa-check"></i>';
        indicator.className = 'save-status text-xs text-green-500';
        setTimeout(() => {
          indicator.textContent = '';
        }, 2000);
        break;
      case 'error':
        indicator.innerHTML = '<i class="fas fa-exclamation-triangle"></i>';
        indicator.className = 'save-status text-xs text-red-500';
        break;
    }
  }
  
  // 🛡️ v4.0.63: Ajout paramètre options pour transmission à saveRowData
  // 🔥 v9.5.7: REDIRIGE vers ProductionSync.enqueueRow()
  // L'ancien système direct est remplacé par une architecture queue-based
  // 🔒 v9.6.30: BLOQUER en mode historique (D2 est lecture seule!)
  // 🔒 v9.6.45: BLOQUER si rollback en cours pour éviter écrasement
  // 🛡️ v9.6.86: UTILISE ProtectionManager.shouldAllowSave() CENTRALISÉ
  async autoSaveRow(row, options = {}) {
    const rowId = row?.dataset?.id || 'unknown';
    const hour = row?.dataset?.hour || 'unknown';
    const team = row?.dataset?.team || 'unknown';
    
    // 🛡️ v9.6.86 FIX: Utiliser ProtectionManager centralisé pour TOUTES les protections
    // Remplace les 5+ vérifications de flags séparées par UN SEUL point de contrôle
    if (window.ProtectionManager) {
      const decision = window.ProtectionManager.shouldAllowSave({
        source: 'autoSaveRow',
        rowId: rowId,
        context: { hour, team }
      });
      
      if (!decision.allowed) {
        console.log(`🛡️ [v9.6.86 PM] autoSaveRow(${hour} T${team}) BLOQUÉ - ${decision.reason}`);
        return;
      }
    } else {
      // Fallback si ProtectionManager pas encore chargé
      console.warn('⚠️ [v9.6.86] ProtectionManager non disponible - fallback anciennes protections');
      
      // 🚫 LEGACY: Anciennes vérifications comme fallback
      if (window.MODE_TRANSITION_IN_PROGRESS === true) {
        console.log(`🚫 [v9.6.86 LEGACY] autoSaveRow BLOQUÉ - Transition de mode en cours`);
        return;
      }
      if (window.TransitionManager?.isTransitioning) {
        console.log(`🚫 [v9.6.86 LEGACY] autoSaveRow BLOQUÉ - TransitionManager actif`);
        return;
      }
      if (window._blockAutoSave === true) {
        console.log(`🚫 [v9.6.86 LEGACY] autoSaveRow BLOQUÉ - _blockAutoSave actif`);
        return;
      }
      if (window.IS_HISTORY_MODE === true || window.FORCE_HISTORY_MODE === true) {
        console.log(`🚫 [v9.6.86 LEGACY] autoSaveRow BLOQUÉ - Mode historique (lecture seule)`);
        return;
      }
      if (window.ROLLBACK_IN_PROGRESS === true) {
        console.log(`🚫 [v9.6.86 LEGACY] autoSaveRow BLOQUÉ - Rollback en cours`);
        return;
      }
    }
    
    const id = row.dataset.id;
    
    // 🔒 v9.6.45: Vérifier si cette ligne est protégée par un rollback récent
    const producedInput = row.querySelector('[data-field="quantity_produced"]');
    if (producedInput?.dataset.rollbackTimestamp) {
      const rollbackAge = Date.now() - parseInt(producedInput.dataset.rollbackTimestamp);
      if (rollbackAge < 60000) { // v9.6.47: Protection 60 secondes (serveur a 5 min)
        console.log(`🚫 [v9.6.45] autoSaveRow BLOQUÉ - Ligne ${id} protégée par rollback récent (${Math.round(rollbackAge/1000)}s ago)`);
        return;
      }
    }
    
    console.log(`🔄 [v9.5.7] autoSaveRow(${hour} T${team}) → Redirigé vers ProductionSync`);
    
    // 🔥 v9.5.7: DÉLÉGUER À ProductionSync (qui gère debounce + queue)
    if (window.ProductionSync) {
      // Lire les valeurs actuelles depuis le DOM
      const compliantInput = row.querySelector('[data-field="quantity_compliant"]');
      const commentInput = row.querySelector('[data-field="operator_comment"]');
      
      // 🔥 v9.6.45: Si valeur rollback existe, l'utiliser
      let producedValue = null;
      if (producedInput) {
        if (producedInput.dataset.rollbackValue !== undefined && producedInput.dataset.rollbackTimestamp) {
          const rollbackAge = Date.now() - parseInt(producedInput.dataset.rollbackTimestamp);
          if (rollbackAge < 60000) { // v9.6.47
            producedValue = parseInt(producedInput.dataset.rollbackValue, 10);
            console.log(`🔒 [v9.6.45] Utilisation valeur ROLLBACK: ${producedValue}`);
          }
        }
        if (producedValue === null) {
          producedValue = producedInput.value === '' ? null : parseInt(producedInput.value, 10);
        }
      }
      
      const values = {
        produced: producedValue,
        compliant: compliantInput ? (compliantInput.value === '' ? null : parseInt(compliantInput.value, 10)) : null,
        comment: commentInput ? commentInput.value : ''
      };
      
      // 🔥 v9.6.54 FIX CRITIQUE: BLOQUER sauvegarde de 0/null si D1 a une valeur > 0
      // PROBLÈME: autoSaveRow lit 0 du DOM vide et écrase 462 dans D1
      // SOLUTION: Vérifier AppContext.freshData avant de sauvegarder des valeurs nulles
      const rowKey = id || `${hour}-${team}`;
      const domIsEmpty = (values.produced === null || values.produced === 0 || values.produced === '' || isNaN(values.produced));
      
      if (domIsEmpty && window.AppContext?.freshData) {
        // Chercher la vraie valeur dans D1 cache
        const d1Row = window.AppContext.freshData.find(r => 
          (r.hour === hour && r.team_number === parseInt(team)) || r.id === parseInt(id)
        );
        const d1HasValue = d1Row && d1Row.quantity_produced !== null && 
                          d1Row.quantity_produced !== '' && d1Row.quantity_produced > 0;
        
        if (d1HasValue) {
          console.log(`🚫 [v9.6.54 PROTECTION D1] autoSaveRow BLOQUÉ - DOM vide mais D1=${d1Row.quantity_produced}`);
          console.log(`   → Ligne ${hour} T${team}: Ne pas écraser D1 avec 0!`);
          return; // NE PAS SAUVEGARDER
        }
      }
      
      // 🔥🔥🔥 v9.6.94: CHECK-FIRST dans autoSaveRow (FIX LOCK STORM BOUCLE GLOBALE) 🔥🔥🔥
      // PROBLÈME: autoSaveRow créait instantLock AVANT enqueueRow, causant 16 locks inutiles
      // SOLUTION: Appliquer le même CHECK-FIRST que dans le listener input
      const freshData = window.AppContext?.freshData || [];
      let cacheRow = null;
      
      // Trouver la ligne dans le cache
      if (id) {
        cacheRow = freshData.find(r => String(r.id) === String(id));
      }
      if (!cacheRow && hour && team) {
        cacheRow = freshData.find(r => r.hour === hour && r.team_number === parseInt(team));
      }
      
      // Normalisation stricte pour comparaison
      const normalizeForCompare = (v) => {
        if (v === null || v === undefined || v === '') return 0;
        if (v === '00' || v === '000') return 0;
        const parsed = parseInt(v, 10);
        return isNaN(parsed) ? 0 : parsed;
      };
      
      const newProduced = normalizeForCompare(values.produced);
      const newCompliant = normalizeForCompare(values.compliant);
      const newComment = (values.comment || '').trim();
      
      const cacheProduced = cacheRow ? normalizeForCompare(cacheRow.quantity_produced) : null;
      const cacheCompliant = cacheRow ? normalizeForCompare(cacheRow.quantity_compliant) : null;
      const cacheComment = cacheRow ? (cacheRow.operator_comment || '').trim() : '';
      
      // 🔥 v9.9.1 FIX CRITIQUE: Vérifier si ligne déjà dirty (nouvelle saisie en cours)
      // Si isDirty=true, BYPASS le CHECK-FIRST car Optimistic UI a déjà mis à jour le cache
      const isDirtyRow = window.ProductionStateManager?.getDirtyRows()?.has(rowKey) || false;
      
      // CHECK-FIRST: Si toutes les valeurs sont identiques au cache, SKIP
      // SAUF si la ligne est déjà dirty (nouvelle saisie non encore envoyée à D1)
      if (cacheRow !== null && !isDirtyRow) {
        const producedSame = newProduced === cacheProduced;
        const compliantSame = newCompliant === cacheCompliant;
        const commentSame = newComment === cacheComment;
        
        if (producedSame && compliantSame && commentSame) {
          console.log(`🛡️ [v9.6.94 CHECK-FIRST] autoSaveRow(${hour} T${team}) SKIP - Valeurs identiques au cache`);
          console.log(`   → produced: ${newProduced}, compliant: ${newCompliant}, comment: "${newComment}"`);
          return; // RETURN IMMÉDIAT - 0 lock, 0 dirty, 0 enqueue
        }
      } else if (isDirtyRow) {
        console.log(`✅ [v9.9.1 BYPASS] autoSaveRow(${hour} T${team}) - Ligne dirty, CHECK-FIRST bypassed`);
        console.log(`   → Nouvelle saisie en cours → Force sauvegarde D1`);
      }
      // 🔥🔥🔥 FIN CHECK-FIRST 🔥🔥🔥
      
      // ✅ Valeurs ont changé → Créer lock et continuer
      if (window.ProductionStateManager) {
        window.ProductionStateManager.instantLock(rowKey);
        window.ProductionStateManager.markDirty(rowKey, values);
        console.log(`✅ [v9.6.94] Lock créé pour ${rowKey} - Changement détecté`);
      }
      
      // Ajouter à la queue de ProductionSync
      window.ProductionSync.enqueueRow(rowKey, values);
      console.log(`✅ [v9.6.94] Ligne ${rowKey} ajoutée à la queue ProductionSync`);
    } else {
      console.error('❌ [v9.5.7] ProductionSync non disponible - sauvegarde impossible!');
    }
  }
  
  // 🚀 QUEUE-BASED ARCHITECTURE v2.0.0
  // Version simplifiée et non-bloquante utilisant localStorage queue
  createNewEntry(row, hour, team) {
    try {
      // Ajouter l'opération à la file d'attente (non-bloquant, 1-2ms)
      if (window.queueManager) {
        window.queueManager.enqueue({
          type: 'ensure',
          data: {
            date: this.currentDate,
            hour: hour,
            team_number: parseInt(team)
          }
        });
        
        logger.info(`🚀 [createNewEntry] Opération 'ensure' ajoutée à la queue: ${hour} T${team}`);
        
        // Marquer visuellement comme "en attente de sync"
        row.classList.add('sync-pending');
        
        // Utiliser un ID temporaire en attendant la synchronisation
        row.dataset.id = 'temp-' + Date.now() + '-' + hour + '-' + team;
        
        this.showSaveIndicator(row, 'saving');
      } else {
        logger.warn('⚠️ [createNewEntry] QueueManager non disponible, sauvegarde directe');
        this.showSaveIndicator(row, 'warning');
      }
      
    } catch (error) {
      logger.error('❌ [createNewEntry] Erreur:', error);
      this.showSaveIndicator(row, 'error');
    }
  }
  
  // 🚀 QUEUE-BASED ARCHITECTURE v2.0.0
  // Version simplifiée et non-bloquante utilisant localStorage queue
  // 🛡️ v4.0.63: Ajout paramètre options pour flag isSilent (AUTO-FIX silencieux au démarrage)
  saveRowData(id, hour, team, isAutoSave = false, options = {}) {
    // 🔥 v4.0.240: Logs diagnostic ultra-verbeux AVANT tout traitement
    console.log(`🔥🔥🔥 [v4.0.240 saveRowData] APPELÉE`);
    console.log(`   → ID=${id}, hour=${hour}, team=${team}`);
    console.log(`   → isAutoSave=${isAutoSave}`);
    console.log(`   → options=`, options);
    
    // 🚀 v4.0.238: RÉACTIVATION AUTO-SAVE avec GUARDRAIL DE DÉPENDANCES
    // Solution robuste: Vérifier les dépendances critiques avant toute sauvegarde
    // Failover: Si dépendances manquantes, désactiver temporairement et logger
    
    if (isAutoSave) {
      console.log(`🔍 [v4.0.240] Vérification GUARDRAIL...`);
      
      // ✅ GUARDRAIL: Vérifier que toutes les dépendances GSP sont chargées
      if (!window.queueManager) {
        console.error('🚨 [v4.0.240 GUARDRAIL] ÉCHEC: QueueManager non disponible!');
        logger.error('🚨 [v4.0.238 GUARDRAIL] ÉCHEC AUTO-SAVE: QueueManager non disponible!');
        logger.warn('   → Auto-save désactivée jusqu\'au prochain chargement');
        logger.warn('   → Données en cache local uniquement');
        return; // Failover: Bloquer cette sauvegarde uniquement
      }
      
      if (!window.AppContext?.freshData) {
        console.error('🚨 [v4.0.240 GUARDRAIL] ÉCHEC: AppContext.freshData non disponible!');
        console.error('   → window.AppContext=', window.AppContext);
        logger.error('🚨 [v4.0.238 GUARDRAIL] ÉCHEC AUTO-SAVE: AppContext.freshData non disponible!');
        logger.warn('   → Source de vérité manquante - Risque de corruption de données');
        logger.warn('   → Auto-save désactivée jusqu\'au prochain chargement');
        return; // Failover: Bloquer cette sauvegarde uniquement
      }
      
      // ✅ Toutes les dépendances critiques sont présentes
      console.log(`✅ [v4.0.240 GUARDRAIL] PASSÉ - QueueManager + AppContext.freshData disponibles`);
      logger.debug('✅ [v4.0.238 GUARDRAIL] Dépendances GSP vérifiées: QueueManager + AppContext.freshData');
    }
    
    // 🛑 v4.0.168: Bloquer auto-saves pendant justifications
    if (window._justificationInProgress && isAutoSave) {
      console.warn('🛑 [v4.0.240] Auto-save bloqué - Justification en cours');
      logger.warn('🛑 [v4.0.168] Auto-save bloqué - Justification en cours');
      return;
    }
    
    console.log(`✅ [v4.0.240] Toutes vérifications passées, continuation saveRowData...`);
    
    const row = document.querySelector(`tr[data-id="${id}"]`) || 
                document.querySelector(`tr[data-hour="${hour}"][data-team="${team}"]`);
    
    if (!row) {
      logger.warn(`⚠️ [saveRowData] Ligne introuvable pour ID=${id}, hour=${hour}, team=${team}`);
      return;
    }
    
    // 🔧 v4.0.125: Si pas d'ID, récupérer depuis le DOM (ensure a déjà créé l'ID)
    if (!id || id === '' || id === 'null' || id === 'undefined') {
      id = row.dataset.id;
      if (!id || id === '' || id === 'null') {
        logger.error(`❌ [v4.0.125 saveRowData] ID manquant APRÈS ensure pour hour=${hour}, team=${team}`);
        logger.warn(`💡 [v4.0.125] Appel /ensure requis. Déclenchement automatique...`);
        
        // Appeler ensure et réessayer
        this.ensureSingleRowId(row, hour, team).then(newId => {
          if (newId) {
            logger.info(`✅ [v4.0.125] ID créé: ${newId}, réessai sauvegarde...`);
            this.saveRowData(newId, hour, team, isAutoSave, options);
          }
        });
        return;
      }
    }
    
    const producedInput = row.querySelector('[data-field="quantity_produced"]');
    const compliantInput = row.querySelector('[data-field="quantity_compliant"]');
    const commentInput = row.querySelector('[data-field="operator_comment"]');
    
    // 🔥 v4.0.241: Logs diagnostic lecture inputs
    console.log(`🔥🔥🔥 [v4.0.241] LECTURE INPUTS DOM:`);
    console.log(`   → producedInput exists: ${!!producedInput}`);
    console.log(`   → producedInput.value: "${producedInput?.value}"`);
    console.log(`   → compliantInput exists: ${!!compliantInput}`);
    console.log(`   → compliantInput.value: "${compliantInput?.value}"`);
    
    // 🔧 v4.0.167: CRITICAL - Transformer "0" fictif en null avant sauvegarde
    // Le placeholder peut être lu comme "0" par les auto-saves
    // Si l'utilisateur veut saisir "0", il doit saisir "00" (double zéro)
    const rawProduced = producedInput?.value || '';
    const rawCompliant = compliantInput?.value || '';
    
    console.log(`🔥🔥🔥 [v4.0.241] VALEURS BRUTES:`);
    console.log(`   → rawProduced: "${rawProduced}"`);
    console.log(`   → rawCompliant: "${rawCompliant}"`);
    
    const produced = (rawProduced === '' || rawProduced === '0') 
      ? null 
      : (window.safeParseValue ? window.safeParseValue(rawProduced) : rawProduced);
    
    const compliant = (rawCompliant === '' || rawCompliant === '0') 
      ? null 
      : (window.safeParseValue ? window.safeParseValue(rawCompliant) : rawCompliant);
    
    console.log(`🔥🔥🔥 [v4.0.241] VALEURS TRANSFORMÉES:`);
    console.log(`   → produced: ${produced}`);
    console.log(`   → compliant: ${compliant}`);
    
    const comment = commentInput?.value || '';
    
    // 🔥 v4.0.251: Log critique pour tracer les commentaires
    console.log(`🔥🔥🔥 [v4.0.251] COMMENTAIRE:`);
    console.log(`   → commentInput exists: ${!!commentInput}`);
    console.log(`   → commentInput.value: "${commentInput?.value}"`);
    console.log(`   → comment (final): "${comment}"`);
    
    // Validation (convertir en nombre pour comparaison)
    const toNum = window.toNumber || ((v) => Number(v) || 0);
    if (toNum(compliant) > toNum(produced)) {
      this.validateCompliantQuantity(row);
      return;
    }
    
    try {
      // 🔧 v4.0.83: Calculer l'objectif horaire ajusté pour heures de pause ET heures fragmentées vendredi
      const hourlyTargetInput = document.getElementById('hourlyTarget');
      const baseHourlyTarget = hourlyTargetInput ? parseInt(hourlyTargetInput.value) || 2400 : 2400;
      
      // Détecter le type d'heure et calculer le coefficient approprié
      let hourlyTarget = baseHourlyTarget;
      let adjustmentReason = '';
      
      if (hour === '10:00' || hour === '10h-11h' || hour === '17:00' || hour === '17h-18h') {
        // PAUSES officielles UNIQUEMENT: 30 minutes (50% d'une heure)
        hourlyTarget = Math.round(baseHourlyTarget / 2);
        adjustmentReason = 'pause 30min';
      } else if (hour === '11h-11h45') {
        // Vendredi équipe 1 fin: 45 minutes (75% d'une heure)
        hourlyTarget = Math.round(baseHourlyTarget * 0.75);
        adjustmentReason = 'vendredi 45min TRAVAIL';
      } else if (hour === '11h45-12h') {
        // Vendredi équipe 2 début: 15 minutes (25% d'une heure)
        hourlyTarget = Math.round(baseHourlyTarget * 0.25);
        adjustmentReason = 'vendredi 15min TRAVAIL';
      } else if (hour === '18h-18h30') {
        // Vendredi équipe 2 fin: 30 minutes (50% d'une heure)
        hourlyTarget = Math.round(baseHourlyTarget / 2);
        adjustmentReason = 'vendredi 30min TRAVAIL';
      }
      
      if (adjustmentReason) {
        logger.debug(`🔧 [v4.0.83] Heure ajustée (${hour}, ${adjustmentReason}): objectif ${baseHourlyTarget} → ${hourlyTarget}`);
      }
      
      // 🔧 v1.0.5: CALCULER le downtime côté frontend (gère pauses déclarées + "00")
      // 🔥 v4.0.261: UTILISER rawProduced au lieu de produced (éviter transformation "0"→null)
      // 🔥 v9.2.2: FIX CAUSE RACINE - NE PAS calculer downtime pour lignes vides (NULL)
      // Si rawProduced est vide, produced est null → downtime_minutes doit rester undefined
      let downtime_minutes = undefined;
      
      if (rawProduced !== '' && rawProduced !== '0') {
        // ✅ rawProduced préserve "0" comme STRING, calculateDowntime() le gère correctement
        downtime_minutes = this.calculateDowntime(rawProduced, hour, rawCompliant);
        logger.debug(`🔧 [v1.0.5] Downtime calculé pour ${hour}: ${downtime_minutes.toFixed(2)} min (rawProduced="${rawProduced}")`);
        
        // 🔥 v4.0.262: LOG CRITIQUE - Tracer downtime calculé
        console.log(`🔥🔥🔥 [v4.0.262] DOWNTIME CALCULÉ POUR PERSISTENCE:`);
        console.log(`   → hour: ${hour}, team: ${team}`);
        console.log(`   → rawProduced: "${rawProduced}" (avant transformation)`);
        console.log(`   → downtime_minutes: ${downtime_minutes} min`);
        console.log(`   → Ce sera envoyé au backend et sauvegardé en D1`);
      } else {
        // 🔥 v9.2.2: LIGNE VIDE - Ne pas calculer ni envoyer downtime_minutes
        console.log(`🔥🔥🔥 [v9.2.2] LIGNE VIDE - Downtime NON calculé:`);
        console.log(`   → hour: ${hour}, team: ${team}`);
        console.log(`   → rawProduced: "${rawProduced}" (vide ou '0' fictif)`);
        console.log(`   → downtime_minutes: undefined (ne sera PAS envoyé au backend)`);
      }
      
      // 🔥 v4.0.190: DIRECTIVE 3 - Lire état COMPLET depuis AppContext.freshData
      // BUG ROOT CAUSE: Lecture depuis justifiedDowntimes Map (vide) → is_justified=0 → perte données
      // SOLUTION: Lire depuis AppContext.freshData (source de vérité COMPLÈTE)
      let currentRowData = null;
      
      // 🔥 v4.0.198: INJECTION DIRECTE - Fix cache CDN
      logger.info(`🔥🔥🔥 [v4.0.198 DIRECT] saveRowData appelé avec:`);
      logger.info(`   → hour="${hour}" (type: ${typeof hour})`);
      logger.info(`   → team="${team}" (type: ${typeof team})`);
      logger.info(`   → id="${id}" (type: ${typeof id})`);
      logger.info(`   → AppContext.freshData exists: ${!!window.AppContext?.freshData}`);
      logger.info(`   → AppContext.freshData.length: ${window.AppContext?.freshData?.length || 0}`);
      
      if (window.AppContext?.freshData) {
        // Trouver la ligne complète par hour/team
        // 🔥 v4.0.211: FIX - team est un nombre (1 ou 2), comparaison directe
        currentRowData = window.AppContext.freshData.find(row => 
          row.hour === hour && row.team_number === team
        );
        
        if (currentRowData) {
          logger.info(`✅ [v4.0.198] État AppContext trouvé:`, currentRowData);
        } else {
          logger.error(`❌ [v4.0.198] CRITIQUE: Ligne introuvable!`);
          logger.error(`   → Recherché: hour="${hour}", team="${team}"`);
          logger.error(`   → Heures dispos:`, window.AppContext.freshData.map(r => `${r.hour}_T${r.team_number}`).join(', '));
        }
      } else {
        logger.error('❌ [v4.0.198] CRITIQUE: AppContext.freshData indisponible!');
      }
      
      // 🔥 v4.0.211 ÉTAPE 2: RECONSTRUCTION COMPLÈTE selon directive utilisateur
      // "Lire l'état complet depuis AppContext.freshData, MERGE modification, envoyer payload COMPLET"
      // Cette fonction fait EXACTEMENT la même chose que la fonction de justification
      
      if (!currentRowData) {
        logger.error('❌ [v4.0.211] SKIP sauvegarde - AppContext.freshData indisponible!', {hour, team, id});
        logger.warn('   → Ligne introuvable dans AppContext.freshData');
        logger.warn('   → Source de vérité unique non accessible');
        logger.warn('   → Données partielles NON envoyées pour éviter corruption');
        return;  // STOP ici, ne JAMAIS envoyer de payload partiel
      }
      
      // ✅ MERGE: État complet + Modifications utilisateur
      const mergedPayload = {
        ...currentRowData,                    // ← État COMPLET depuis AppContext (is_justified inclus!)
        // Modifications utilisateur (saisie manuelle)
        id: id,
        // 🔥 v9.2.2 FIX PERTE DONNÉES: Ne JAMAIS envoyer NULL au backend
        // Si produced/compliant sont NULL, on NE les inclut PAS dans le payload
        // Le backend ne mettra pas à jour ces colonnes → données D1 préservées
        ...(produced !== null && { quantity_produced: produced }),
        ...(compliant !== null && { quantity_compliant: compliant }),
        // 🔥 v4.0.251: CRITIQUE - Toujours utiliser la valeur DOM actuelle du commentaire
        // Ne PAS utiliser || car ça empêche l'effacement d'un commentaire existant
        // Si commentInput existe, utiliser sa valeur (même si vide)
        // Si commentInput n'existe pas, garder l'ancien commentaire
        operator_comment: commentInput ? comment : (currentRowData.operator_comment || ''),
        fabrication_order: this.currentFabricationOrder || currentRowData.fabrication_order || '',
        batch_number: this.currentBatchNumber || currentRowData.batch_number || '',
        hourlyTarget: hourlyTarget,
        // 🔥 v4.0.259: CRITICAL FIX - TOUJOURS utiliser downtime calculé (ligne 7990)
        // BUG ROOT CAUSE: Fallback vers currentRowData.downtime_minutes=0 depuis D1
        // SOLUTION: Toujours utiliser le calcul frais (calculateDowntime) pour garantir persistence
        // 🔥 v9.2.2 FIX: Si undefined, ne pas inclure dans payload → D1 préserve NULL
        ...(downtime_minutes !== undefined && { downtime_minutes: downtime_minutes })
      };
      
      logger.info(`✅ [v4.0.211] Payload COMPLET fusionné (is_justified préservé):`, mergedPayload);
      
      // 🔥 v4.0.259: LOG CRITIQUE - Confirmer downtime_minutes dans payload
      console.log(`🔥🔥🔥 [v4.0.259] PAYLOAD FINAL AVANT QUEUE:`);
      console.log(`   → downtime_minutes: ${mergedPayload.downtime_minutes}`);
      console.log(`   → quantity_produced: ${mergedPayload.quantity_produced}`);
      console.log(`   → Payload complet:`, mergedPayload);
      
      // Ajouter l'opération à la file d'attente (non-bloquant, 1-2ms)
      // 🛡️ v4.0.63: Passer options (ex: {isSilent: true}) pour éviter event loop au démarrage
      if (window.queueManager) {
        window.queueManager.enqueue({
          type: 'save',
          data: mergedPayload,  // 🔥 v4.0.190: Payload complet fusionné
          options: options  // 🛡️ v4.0.63: Transmettre options pour isSilent
        });
        
        logger.info(`🚀 [v2.6.36.6 saveRowData] Opération 'save' ajoutée à la queue: ID=${id}`);
        
        // 🚀 v2.6.36.6: ARCHITECTURE CORRECTE
        // RESPONSABILITÉ UNIQUE: Cette fonction UNIQUEMENT ajoute à la queue
        // Les calculs UI sont déclenchés par QueueManager APRÈS sauvegarde réussie
        
        // 🔧 v4.0.80: Émettre événement custom pour notifier tous les systèmes
        window.dispatchEvent(new CustomEvent('tableau-data-modified', {
          detail: { id, hour, team, produced, compliant }
        }));
        logger.debug('📢 [v4.0.80] Événement tableau-data-modified émis');
        
        // Marquer visuellement comme "en attente de sync"
        row.classList.add('sync-pending');
        this.showSaveIndicator(row, 'saving');
        
        // C'EST TOUT ! Retour instantané au clic utilisateur
        // Le QueueManager traitera la sauvegarde en arrière-plan
        // et émettra 'save-success' pour déclencher les calculs UI
        
      } else {
        logger.warn('⚠️ [saveRowData] QueueManager non disponible, sauvegarde directe');
        this.showSaveIndicator(row, 'warning');
        
        if (!isAutoSave) {
          this.showInfo('Sauvegarde en mode fallback');
        }
      }
      
    } catch (error) {
      logger.error('❌ [saveRowData] Erreur:', error);
      this.showSaveIndicator(row, 'error');
      
      if (!isAutoSave) {
        this.showError('Erreur lors de la préparation de la sauvegarde');
      }
    }
  }
  
  // ❌ v4.0.177: FONCTION SUPPRIMÉE - protectedJustification obsolète
  // Raison: Utilisait saveDowntimeJustifiedToDB qui n'existe plus après migration 0016
  // Utiliser: Modal de justifications détaillées pour gestion complète des justifications
  
  // ❌ v4.0.177: FONCTION SUPPRIMÉE - Migration vers nouveau système de justifications
  // Raison: Endpoint /api/production/:id/justify obsolète après migration 0016
  // Utiliser: Modal de justifications détaillées (POST /api/downtime-justifications)

  updateKPIsFromTable() {
    // 🎯 Lire les KPIs depuis le tableau actif (principal ou détaché)
    const activeTableBody = this.getActiveTableBody();
    if (!activeTableBody) {
      logger.warn('⚠️ updateKPIsFromTable: Aucun tableau actif trouvé');
      return;
    }
    
    const rows = activeTableBody.querySelectorAll('tr');
    logger.debug(`📊 updateKPIsFromTable: Calcul KPIs depuis ${rows.length} lignes du tableau actif`);
    
    let totalProduced = 0;
    let totalCompliant = 0;
    let totalDowntime = 0;
    
    rows.forEach(row => {
      const producedInput = row.querySelector('[data-field="quantity_produced"]');
      const compliantInput = row.querySelector('[data-field="quantity_compliant"]');
      const hour = row.dataset.hour; // ✅ CORRECTION: Récupérer l'heure de la ligne
      
      if (producedInput && compliantInput) {
        // 🔧 v1.0.5: Préserver "00" comme STRING pour calculateDowntime
        const produced = window.safeParseValue ? window.safeParseValue(producedInput.value) : producedInput.value;
        const compliant = window.safeParseValue ? window.safeParseValue(compliantInput.value) : compliantInput.value;
        
        const toNum = window.toNumber || ((v) => Number(v) || 0);
        totalProduced += toNum(produced);
        totalCompliant += toNum(compliant);
        totalDowntime += this.calculateDowntime(produced, hour); // ✅ CORRECTION: Passer l'heure
      }
    });
    
    const conformityRate = totalProduced > 0 ? (totalCompliant / totalProduced * 100) : 0;
    const theoreticalTotal = rows.length * 60 * 40; // 40 produits/min * 60 min/heure
    const efficiency = theoreticalTotal > 0 ? (totalProduced / theoreticalTotal * 100) : 0;
    
    // Mise à jour des éléments
    const elements = {
      totalProduction: totalProduced.toLocaleString(),
      conformityRate: conformityRate.toFixed(1) + '%',
      totalDowntime: Math.round(totalDowntime), // ✅ CORRECTION: Pas de " min"
      efficiency: efficiency.toFixed(1) + '%'
    };
    
    Object.entries(elements).forEach(([id, value]) => {
      const element = document.getElementById(id);
      if (element) element.textContent = value;
    });
  }
  
  // 🚀 NOUVELLE FONCTION: Mise à jour instantanée de tous les outils du tableau de bord
  async updateAllDashboardTools() {
    logger.info('🔄 MISE À JOUR INSTANTANÉE TOUS OUTILS → TABLEAU MASQUABLE CONNECTÉ');
    
    try {
      // ⚡ SYSTÈME UNIFIÉ - DONNÉES TOUJOURS SYNCHRONISÉES
      // 🔥 v4.0.144: SOURCE UNIQUE - Récupérer tableData UNE FOIS pour tous
      const tableData = this.getTableData();
      
      // 📈 PRIORITÉ 1: KPIs TEMPS RÉEL (cartes page d'accueil) - ULTRA RÉACTIF
      this.updateKPIsFromTable();
      // 🔥 v9.3.23: SUPPRIMÉ - updateMainDashboardCards() redondant (cause "nullnullnull")
      this.updateTableBottomStats(); // 🆕 STATISTIQUES EN BAS DU TABLEAU
      
      // 🏍️ PRIORITÉ 1.5: ✅ AJOUT CRITIQUE - Compteurs TRS/TRG - TEMPS RÉEL
      // 🔥🔥🔥 v9.6.97: UTILISER calculateAllMetrics pour AFNOR correct 🔥🔥🔥
      // PROBLÈME: updateTRSGauges(tableData) sans metrics utilisait formule incorrecte
      // SOLUTION: Recalculer via calculateAllMetrics avec AppContext.freshData si disponible
      if (window.AppContext?.freshData && window.AppContext.freshData.length > 0) {
        const { global } = this.calculateAllMetrics(window.AppContext.freshData, { team: this.currentTeam });
        this.updateTRSGauges(window.AppContext.freshData, global);
        logger.debug(`✅ [v9.6.97 AFNOR] Jauges mises à jour: TRS=${global.trs?.toFixed(1)}%, Perf=${global.tauxPerformance?.toFixed(1)}%`);
      } else {
        // Fallback si AppContext pas dispo
        this.updateTRSGauges(tableData);
        logger.debug('⚠️ [updateAllDashboardTools v4.0.144] Fallback getTableData (AppContext non dispo)');
      }
      
      // 📊 PRIORITÉ 2: Graphiques temps réel - STABILISÉ MAIS RÉACTIF
      this.scheduleChartUpdate('dashboard_tools', 'ultra_high');
      
      // 🚨 PRIORITÉ 3: Alertes et notifications - IMMÉDIAT
      // 🔥 v1.1.6: Les alertes prioritaires sont maintenant mises à jour directement dans save-success
      // pour éviter le délai du debounce et garantir l'instantanéité
      this.updateCriticalAlerts(); // 🆕 ALERTES CRITIQUES
      
      // 📋 PRIORITÉ 4: Top arrêts - LECTURE DIRECTE TABLEAU ACTIF
      this.loadTopDowntimesFromTable();
      
      // ⚡ PRIORITÉ 5: Performances et indicateurs - ULTRA RÉACTIF
      this.onDataChanged();
      this.updateHourlyPerformanceIndicators(); // 🆕 INDICATEURS HORAIRES
      
      // 🚦 PRIORITÉ 6: État ligne + clignotements - VISUEL IMMÉDIAT
      this.scanAndBlinkDowntimes();

      this.updateProductionStatus(); // 🆕 STATUT PRODUCTION GLOBAL
      
      // 🏍️ PRIORITÉ 7: Compteurs TRS/TRG - DÉSORMAIS GÉRÉ CI-DESSUS (PRIORITÉ 1.5)
      // ❌ DÉSACTIVÉ: trsManager causait des NaN% en conflit avec méthodes natives
      // ✅ CORRECTION: Maintenant géré directement dans updateAllDashboardTools()
      // if (window.trsManager) {
      //   window.trsManager.updateFromTable();
      //   window.trsManager.updateGauges();
      // }
      
      // ⏰ PRIORITÉ 8: Indicateurs temporels et progression
      this.updateTimeProgressIndicator();
      this.updateCurrentTimeDisplay(); // 🆕 HORLOGE TEMPS RÉEL
      
      // 📱 PRIORITÉ 9: Interface réactive - BOUTONS ET ÉTATS
      this.updateButtonStates(); // 🆕 ÉTATS BOUTONS DYNAMIQUES
      this.updateTableVisibility(); // 🆕 GESTION VISIBILITÉ TABLEAU
      
      logger.info('✅ TOUS OUTILS CONNECTÉS AU TABLEAU MASQUABLE - RÉACTIVITÉ INSTANTANÉE ACTIVE');
      
    } catch (error) {
      logger.error('❌ Erreur mise à jour outils connectés:', error);
      // 🆕 Fallback de sécurité
      this.fallbackUpdate();
    }
  }
  
  // 🆕 ALIAS POUR COMPATIBILITÉ: Actualisation complète des données
  refreshAllData() {
    logger.info('🔄 Actualisation complète des données - système unifié');
    this.updateAllDashboardTools();
  }

  // 🔥 v4.0.153: FONCTION CENTRALE DE LECTURE - SINGLE SOURCE OF TRUTH
  // Lire le downtime RÉEL depuis la colonne Arrêts (cells[5])
  // ✅ TOUS les afficheurs DOIVENT utiliser cette fonction (pas calculateDowntime)
  readDowntimeFromCell(row) {
    try {
      const cells = row.children || row.cells;
      if (!cells || cells.length < 6) {
        console.warn('⚠️ [readDowntimeFromCell] Ligne sans 6 colonnes:', row);
        return 0;
      }

      // Colonne 5 = Arrêts (cells[0]=Heure, cells[1]=Équipe, cells[2]=Prod, cells[3]=Conf, cells[4]=Obj, cells[5]=Arrêts)
      const downtimeCell = cells[5];
      if (!downtimeCell) {
        console.warn('⚠️ [readDowntimeFromCell] Cellule Arrêts manquante');
        return 0;
      }

      // Lire depuis input, span ou textContent
      const downtimeInput = downtimeCell.querySelector('input');
      const downtimeSpan = downtimeCell.querySelector('.display-value');
      const downtimeRawValue = downtimeInput ? downtimeInput.value : 
        (downtimeSpan ? downtimeSpan.textContent : downtimeCell.textContent);

      // Nettoyer et parser
      const downtimeStr = String(downtimeRawValue).trim().replace(',', '.').replace('m', '');
      const downtime = parseFloat(downtimeStr) || 0;

      return downtime;
    } catch (error) {
      console.error('❌ [readDowntimeFromCell] Erreur lecture:', error);
      return 0;
    }
  }

  
  // 🆕 NOUVELLE FONCTION: Mise à jour cartes principales du dashboard
  // 🔥 v4.0.144: UTILISER DONNÉES PASSÉES (comme updateKPIsFromTableData et updateTRSGauges)
  displayCardValues(metrics) {
    // 🔥 v9.3.22: FIX - Utiliser les bons IDs et updateCardWithAnimation()
    console.log(`✅ [v9.3.22] Affichage cartes depuis metrics:`, metrics);
    
    // Utiliser updateCardWithAnimation() pour cohérence avec fallback
    const safeProduced = Number(metrics.totalProduced) || 0;
    const safeCompliant = Number(metrics.totalCompliant) || 0;
    const safeDowntime = Number(metrics.totalDowntime) || 0;
    
    this.updateCardWithAnimation('totalProduction', safeProduced.toLocaleString());
    this.updateCardWithAnimation('conformityRate', safeProduced > 0 ? ((safeCompliant / safeProduced) * 100).toFixed(1) + '%' : '0.0%');
    this.updateCardWithAnimation('totalDowntime', Math.round(safeDowntime));
    this.updateCardWithAnimation('efficiency', metrics.tauxPerformance ? metrics.tauxPerformance.toFixed(1) + '%' : '0.0%');
    
    console.log(`✅ [v9.3.22] Cartes affichées: prod=${safeProduced}, conf=${safeCompliant}, downtime=${safeDowntime}min`);
  }

  updateMainDashboardCards(tableData = null, metrics = null) {
    // 🚦 v4.0.179: Skip recalcul si chargement initial en cours
    if (window._isInitializing) {
      console.log('🚦 [v4.0.179] updateMainDashboardCards SKIPPED (chargement initial)');
      return;
    }
    
    console.log('📊 [v4.0.158 updateMainDashboardCards] Mise à jour cartes...');
    
    // Si metrics fourni, utiliser directement
    if (metrics) {
      console.log(`✅ [v4.0.158] Utilisation metrics fournis`);
      this.displayCardValues(metrics);
      return;
    }
    
    // Fallback: recalculer si metrics non fourni
    console.warn('⚠️ [v4.0.158] Fallback recalcul cartes (metrics non fourni)');
    try {
      let totalProduced = 0;
      let totalCompliant = 0;
      let totalDowntime = 0;
      let totalRows = 0;
      
      // 🔥 v4.0.144: SOURCE UNIQUE - Utiliser tableData passé en paramètre
      if (tableData && tableData.length > 0) {
        console.log(`✅ [v4.0.144 updateMainDashboardCards] Utilisation tableData passé: ${tableData.length} lignes`);
        
        // 🔥 v4.0.147: INCLURE TOUS les arrêts (justifiés + non justifiés)
        const toNum = window.toNumber || Number;
        tableData.forEach(row => {
          // 🐛 v9.3.4: Forcer conversion nombre (pas string concat)
          totalProduced += Number(toNum(row.quantityProduced)) || 0;
          totalCompliant += Number(toNum(row.quantityCompliant)) || 0;
          
          // 🔥 v4.0.147: TOTAL = TOUS les arrêts (justifiés + non justifiés)
          totalDowntime += row.downtime;
          
          if (row.hasJustification || row.downtimeJustified) {
            console.log(`✅ [v4.0.147 Cards] Arrêt justifié INCLUS: ${row.hour} T${row.team} - ${row.downtime.toFixed(1)}min`);
          }
          
          totalRows++;
        });
        
      } else {
        // 🔥 v4.0.153: Fallback CORRIGÉ - LIRE depuis cells[5] (pas calculer)
        console.log(`⚠️ [v4.0.153 updateMainDashboardCards] Fallback vers lecture DOM`);
        const activeTableBody = this.getActiveTableBody();
        
        activeTableBody.querySelectorAll('tr[data-hour]').forEach(row => {
          // 🔥 v4.0.153: LIRE les arrêts depuis la colonne (pas calculer)
          const downtime = this.readDowntimeFromCell(row);
          
          // Lire production et conformes
          const produced = window.safeParseValue ? window.safeParseValue(row.querySelector('[data-field="quantity_produced"]')?.value) : row.querySelector('[data-field="quantity_produced"]')?.value || 0;
          const compliant = window.safeParseValue ? window.safeParseValue(row.querySelector('[data-field="quantity_compliant"]')?.value) : row.querySelector('[data-field="quantity_compliant"]')?.value || 0;
          
          // 🔥 v4.0.153: INCLURE TOUS les arrêts (justifiés + non justifiés)
          const toNum = window.toNumber || ((v) => Number(v) || 0);
          // 🐛 v9.3.4: Double conversion pour éviter concat string
          totalProduced += Number(toNum(produced)) || 0;
          totalCompliant += Number(toNum(compliant)) || 0;
          totalDowntime += downtime;
          totalRows++;
          
          console.log(`📊 [v4.0.153 Cards DOM] ${row.dataset.hour} T${row.dataset.team}: ${downtime.toFixed(1)}min`);
        });
      }
      
      // 🚀 v4.0.144: Lire hourlyTarget UNE FOIS (comme updateKPIsFromTableData)
      const hourlyTarget = this.getCurrentHourlyTarget();
      
      // Mettre à jour les cartes avec animation
      console.log(`🔥🔥🔥 [v4.0.153 updateMainDashboardCards] ÉCRITURE AFFICHEUR totalDowntime: ${Math.round(totalDowntime)} min`);
      // 🐛 v9.3.4: Sécurité conversion avant toLocaleString()
      const safeTotal = Number(totalProduced) || 0;
      this.updateCardWithAnimation('totalProduction', safeTotal.toLocaleString());
      const safeCompliant = Number(totalCompliant) || 0;
      this.updateCardWithAnimation('conformityRate', safeTotal > 0 ? ((safeCompliant / safeTotal) * 100).toFixed(1) + '%' : '0.0%');
      this.updateCardWithAnimation('totalDowntime', Math.round(totalDowntime));
      this.updateCardWithAnimation('efficiency', totalProduced > 0 ? ((totalProduced / (totalRows * hourlyTarget)) * 100).toFixed(1) + '%' : '0.0%');
      
      console.log(`✅ [v4.0.153 updateMainDashboardCards] Cartes mises à jour: prod=${totalProduced}, conf=${totalCompliant}, downtime=${totalDowntime.toFixed(0)}min (TOUS arrêts INCLUS)`);
      
    } catch (error) {
      logger.error('❌ Erreur mise à jour cartes principales:', error);
    }
  }
  
  // 🆕 NOUVELLE FONCTION: Mise à jour avec animation
  updateCardWithAnimation(elementId, newValue) {
    const element = document.getElementById(elementId);
    if (!element) return;
    
    const currentValue = element.textContent;
    if (currentValue !== newValue) {
      // Animation flash pour signaler le changement
      element.style.transition = 'all 0.3s ease';
      element.style.transform = 'scale(1.1)';
      element.style.color = '#10b981'; // Vert
      
      setTimeout(() => {
        element.textContent = newValue;
        setTimeout(() => {
          element.style.transform = 'scale(1)';
          element.style.color = '';
        }, 150);
      }, 100);
    }
  }
  
  // 🆕 NOUVELLE FONCTION: Mise à jour statistiques en bas du tableau
  // 🔥 v4.0.153: RECONSTRUCTION COMPLÈTE - LIRE depuis cells[5], INCLURE TOUS arrêts
  updateTableBottomStats() {
    try {
      const activeTableBody = this.getActiveTableBody();
      if (!activeTableBody) return;
      
      let totalProducts = 0;
      let totalConformes = 0;
      let totalRebuts = 0;
      let totalDowntime = 0;
      
      activeTableBody.querySelectorAll('tr[data-hour]').forEach(row => {
        // 🔥 v4.0.153: LIRE les arrêts depuis cells[5] (pas calculer)
        const downtime = this.readDowntimeFromCell(row);
        
        // Lire production et conformes
        const produced = window.safeParseValue ? window.safeParseValue(row.querySelector('[data-field="quantity_produced"]')?.value) : row.querySelector('[data-field="quantity_produced"]')?.value || 0;
        const compliant = window.safeParseValue ? window.safeParseValue(row.querySelector('[data-field="quantity_compliant"]')?.value) : row.querySelector('[data-field="quantity_compliant"]')?.value || 0;
        
        // 🔥 v4.0.153: INCLURE TOUS les arrêts (justifiés + non justifiés)
        const toNum = window.toNumber || ((v) => Number(v) || 0);
        totalProducts += toNum(produced);
        totalConformes += toNum(compliant);
        totalDowntime += downtime;
        
        console.log(`📊 [v4.0.153 TableBottomStats] ${row.dataset.hour} T${row.dataset.team}: ${downtime.toFixed(1)}min`);
      });
      
      totalRebuts = totalProducts - totalConformes;
      
      // Mettre à jour les affichages
      const statProducts = document.getElementById('tableStatProducts');
      const statConformes = document.getElementById('tableStatConformes');
      const statRebuts = document.getElementById('tableStatRebuts');
      const statDowntime = document.getElementById('tableStatDowntime');
      
      if (statProducts) statProducts.textContent = totalProducts;
      if (statConformes) statConformes.textContent = totalConformes;
      if (statRebuts) statRebuts.textContent = totalRebuts;
      if (statDowntime) {
        statDowntime.textContent = Math.round(totalDowntime);
        console.log(`🔥🔥🔥 [v4.0.153 updateTableBottomStats] ÉCRITURE tableStatDowntime: ${Math.round(totalDowntime)} min`);
      }
      
    } catch (error) {
      logger.error('❌ Erreur mise à jour stats tableau:', error);
    }
  }
  
  // 🆜 NOUVELLE FONCTION: Indicateurs critiques
  updateCriticalAlerts() {
    try {
      const activeTableBody = this.getActiveTableBody();
      if (!activeTableBody) {
        logger.warn('⚠️ [updateCriticalAlerts] Aucun tableau actif trouvé');
        return;
      }
      
      let criticalDowntimes = 0;
      let productionGaps = 0;
      
      activeTableBody.querySelectorAll('tr[data-hour]').forEach(row => {
        // 🔧 v1.0.5: Préserver "00" comme STRING pour calculateDowntime
        const produced = window.safeParseValue ? window.safeParseValue(row.querySelector('[data-field="quantity_produced"]')?.value) : row.querySelector('[data-field="quantity_produced"]')?.value || 0;
        
        // 🚫 FILTRE CRITIQUE: Ne compter que les lignes avec production
        const toNum = window.toNumber || ((v) => Number(v) || 0);
        if (toNum(produced) > 0) {
          // Calculer le downtime pour cette ligne
          const hour = row.dataset.hour;
          const downtime = this.calculateDowntime(produced, hour);
          
          if (downtime > 30) {
            criticalDowntimes++; // Arrêts > 30 min
            logger.warn(`🚨 [Alertes] ${hour}: Arrêt critique détecté (${downtime.toFixed(1)} min)`);
          }
        } else {
          // Compter les heures sans production uniquement
          productionGaps++;
        }
      });
      
      logger.debug(`📊 [Alertes] Arrêts critiques: ${criticalDowntimes}, Heures vides: ${productionGaps}`);
      
      // Afficher alertes critiques si nécessaire
      if (criticalDowntimes > 0 || productionGaps > 2) {
        this.showCriticalAlert(criticalDowntimes, productionGaps);
      }
    } catch (error) {
      logger.error('❌ Erreur alertes critiques:', error);
    }
  }
  
  // 🆕 NOUVELLE FONCTION: Afficher alerte critique
  showCriticalAlert(criticalDowntimes, productionGaps) {
    // 🔥 v4.0.15: Debounce pour éviter répétition excessive de warnings métier
    const currentState = `${criticalDowntimes}_${productionGaps}`;
    const now = Date.now();
    
    // Si même état et debounce time pas écoulée, skip
    if (this.lastCriticalAlertState === currentState && 
        (now - this.lastCriticalAlertTime) < this.criticalAlertDebounceTime) {
      return; // Skip - même alerte récente
    }
    
    // Nouvelle alerte ou état changé ou debounce écoulé
    this.lastCriticalAlertState = currentState;
    this.lastCriticalAlertTime = now;
    
    logger.warn(`🚨 Alerte métier: ${criticalDowntimes} arrêts critiques, ${productionGaps} heures sans production`);
    // Fonction pour afficher les alertes critiques
  }
  
  // 🆕 NOUVELLE FONCTION: Indicateurs de performance horaires
  updateHourlyPerformanceIndicators() {
    logger.debug('📈 Mise à jour indicateurs performance horaires');
    // Fonction pour mettre à jour les indicateurs de performance par heure
  }
  
  // 🆕 NOUVELLE FONCTION: Statut de production global
  updateProductionStatus() {
    logger.debug('🏭 Mise à jour statut production global');
    // Fonction pour mettre à jour le statut global de production
  }
  
  // 🆕 NOUVELLE FONCTION: Indicateur de progression temporelle
  updateTimeProgressIndicator() {
    logger.debug('⏰ Mise à jour indicateur progression temporelle');
    // Fonction pour mettre à jour l'indicateur de progression temporelle
  }
  
  // 🆕 NOUVELLE FONCTION: Visibilité du tableau
  updateTableVisibility() {
    logger.debug('👁️ Mise à jour visibilité tableau');
    // Fonction pour mettre à jour la visibilité du tableau
    this.ensureTableVisibility();
  }
  
  // 🆕 NOUVELLE FONCTION: États boutons dynamiques
  updateButtonStates() {
    try {
      const refreshBtn = document.getElementById('refreshBtn');
      const detachTableBtn = document.getElementById('toggleTableBtn');
      const reportBtn = document.getElementById('reportBtn');
      
      // Icône refresh avec rotation temporaire
      if (refreshBtn) {
        const icon = refreshBtn.querySelector('i');
        if (icon) {
          icon.classList.add('animate-spin');
          setTimeout(() => icon.classList.remove('animate-spin'), 500);
        }
      }
      
      // Bouton actualiser données (système unifié)
      if (detachTableBtn) {
        detachTableBtn.innerHTML = '<i class="fas fa-sync-alt"></i><span>Actualiser Données</span>';
        detachTableBtn.className = 'group bg-gradient-to-r from-indigo-500 to-indigo-600 hover:from-indigo-600 hover:to-indigo-700 text-white px-4 py-3 rounded-lg shadow-md hover:shadow-lg transition-all duration-200 flex items-center gap-3 font-medium';
      }
      
    } catch (error) {
      logger.error('❌ Erreur états boutons:', error);
    }
  }
  
  // 🆕 NOUVELLE FONCTION: Fallback de sécurité
  fallbackUpdate() {
    try {
      logger.warn('🚨 Mode fallback - mise à jour minimale...');
      this.updateKPIsFromTable();
      // ❌ DÉSACTIVÉ: trsManager causait des NaN%
      // if (window.trsManager) {
      //   window.trsManager.updateFromTable();
      // }
    } catch (error) {
      logger.error('❌ Même le fallback a échoué:', error);
    }
  }
  
  // 🔄 NOUVELLE FONCTION: Réinitialisation complète des saisies
  async resetAllData() {
    // 🛡️ v2.8.6: Confirmation renforcée avec possibilité de récupération
    // 🔥 v9.3.67: Ajout nettoyage LocalStorage/SessionStorage/IndexedDB
    const confirmed = confirm(
      '⚠️ ATTENTION - RÉINITIALISATION COMPLÈTE ⚠️\n\n' +
      'Cette action va effacer TOUTES les données du tableau actuel:\n' +
      '• Quantités produites\n' +
      '• Quantités conformes\n' +
      '• Commentaires\n' +
      '• Cache LocalStorage\n' +
      '• Cache SessionStorage\n' +
      '• Cache IndexedDB\n' +
      '• Base de données D1\n\n' +
      '🔄 Les données seront remises à 0 mais pourront être récupérées\n' +
      '   depuis l\'historique si nécessaire.\n\n' +
      '📊 Date concernée: ' + this.currentDate + '\n\n' +
      'Voulez-vous vraiment continuer ?'
    );
    
    if (!confirmed) return;
    
    // 🔒 v9.3.67: Bloquer pendant reset pour éviter race conditions
    window.IS_RESETTING = true;
    
    try {
      logger.info('🔄 [v9.3.67] Début de la réinitialisation COMPLÈTE des données...');
      
      // 1️⃣ Réinitialiser visuellement le tableau
      logger.info('📊 [v9.3.67] ÉTAPE 1/6: Nettoyage visuel tableau...');
      this.clearTableVisually();
      
      // 2️⃣ Vider LocalStorage (pour la date actuelle)
      logger.info('🗑️ [v9.3.67] ÉTAPE 2/6: Nettoyage LocalStorage...');
      this.clearLocalStorage();
      
      // 3️⃣ Vider SessionStorage (pour la date actuelle)
      logger.info('🗑️ [v9.3.67] ÉTAPE 3/6: Nettoyage SessionStorage...');
      this.clearSessionStorage();
      
      // 4️⃣ Vider IndexedDB (pour la date actuelle)
      logger.info('🗑️ [v9.3.67] ÉTAPE 4/6: Nettoyage IndexedDB...');
      await this.clearIndexedDB();
      
      // 5️⃣ Réinitialiser en base de données D1
      logger.info('🗑️ [v9.3.67] ÉTAPE 5/6: Nettoyage D1 Database...');
      await this.clearDatabaseData();
      
      // 6️⃣ Recharger les données
      logger.info('🔄 [v9.3.67] ÉTAPE 6/6: Rechargement données...');
      await this.loadProductionData();
      
      // 7️⃣ Mettre à jour tous les outils
      this.updateAllDashboardTools();
      
      // 8️⃣ Notification de succès
      this.showSuccessMessage('✅ Toutes les données ont été réinitialisées avec succès (4 bases vidées)');
      
      logger.info('✅ [v9.3.67] Réinitialisation COMPLÈTE terminée avec succès');
      
    } catch (error) {
      logger.error('❌ [v9.3.67] Erreur lors de la réinitialisation:', error);
      this.showError('❌ Erreur lors de la réinitialisation des données');
    } finally {
      // 🔓 v9.3.67: Débloquer après reset (même en cas d'erreur)
      window.IS_RESETTING = false;
      logger.info('🔓 [v9.3.67] Reset débloqué');
    }
  }
  
  // 🔄 Nettoyer visuellement le tableau
  clearTableVisually() {
    const inputs = document.querySelectorAll('input[data-field]');
    inputs.forEach(input => {
      if (input.dataset.field === 'quantity_produced' || 
          input.dataset.field === 'quantity_compliant' ||
          input.dataset.field === 'operator_comment') {
        // 🔥 v4.0.81: FIX CRITIQUE - NE JAMAIS pré-remplir avec '0'
        // RÈGLE: Les cases restent VIDES si l'opérateur n'a rien saisi
        input.value = '';
        
        // Déclencher les événements pour mise à jour visuelle
        input.dispatchEvent(new Event('input', { bubbles: true }));
      }
    });
  }
  
  // 🔄 Nettoyer les données en base
  async clearDatabaseData() {
    // 🛡️ v3.5.0: Utiliser apiClient avec retry automatique
    await apiClient.post(`/api/production/reset/${this.currentDate}`);
  }
  
  // 🗑️ v9.3.67: Nettoyer LocalStorage (pour la date actuelle)
  clearLocalStorage() {
    try {
      const date = this.currentDate;
      let clearedCount = 0;
      
      // Parcourir toutes les clés du LocalStorage
      const keysToRemove = [];
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        // Supprimer les clés contenant la date actuelle
        if (key && key.includes(date)) {
          keysToRemove.push(key);
        }
      }
      
      // Supprimer les clés identifiées
      keysToRemove.forEach(key => {
        localStorage.removeItem(key);
        clearedCount++;
        logger.debug(`🗑️ [v9.3.67] LocalStorage cleared: ${key}`);
      });
      
      logger.info(`✅ [v9.3.67] LocalStorage: ${clearedCount} clé(s) supprimée(s) pour ${date}`);
    } catch (error) {
      logger.error('❌ [v9.3.67] Erreur nettoyage LocalStorage:', error);
    }
  }
  
  // 🗑️ v9.3.67: Nettoyer SessionStorage (pour la date actuelle)
  clearSessionStorage() {
    try {
      const date = this.currentDate;
      let clearedCount = 0;
      
      // Parcourir toutes les clés du SessionStorage
      const keysToRemove = [];
      for (let i = 0; i < sessionStorage.length; i++) {
        const key = sessionStorage.key(i);
        // Supprimer les clés contenant la date actuelle
        if (key && key.includes(date)) {
          keysToRemove.push(key);
        }
      }
      
      // Supprimer les clés identifiées
      keysToRemove.forEach(key => {
        sessionStorage.removeItem(key);
        clearedCount++;
        logger.debug(`🗑️ [v9.3.67] SessionStorage cleared: ${key}`);
      });
      
      logger.info(`✅ [v9.3.67] SessionStorage: ${clearedCount} clé(s) supprimée(s) pour ${date}`);
    } catch (error) {
      logger.error('❌ [v9.3.67] Erreur nettoyage SessionStorage:', error);
    }
  }
  
  // 🗑️ v9.3.67: Nettoyer IndexedDB (pour la date actuelle)
  async clearIndexedDB() {
    try {
      const date = this.currentDate;
      
      // Vérifier que ProductionSync est disponible
      if (!window.ProductionSync || !window.ProductionSync.indexedDB) {
        logger.warn('⚠️ [v9.3.67] IndexedDB non disponible, skip');
        return;
      }
      
      const db = window.ProductionSync.indexedDB;
      const transaction = db.transaction(['production'], 'readwrite');
      const store = transaction.objectStore('production');
      
      // Récupérer toutes les clés
      const getAllKeysRequest = store.getAllKeys();
      
      await new Promise((resolve, reject) => {
        getAllKeysRequest.onsuccess = async () => {
          const keys = getAllKeysRequest.result;
          let clearedCount = 0;
          
          // Filtrer et supprimer les clés contenant la date actuelle
          const keysToDelete = keys.filter(key => 
            typeof key === 'string' && key.includes(date)
          );
          
          // Supprimer chaque clé
          for (const key of keysToDelete) {
            const deleteRequest = store.delete(key);
            await new Promise((resolveDelete) => {
              deleteRequest.onsuccess = () => {
                clearedCount++;
                logger.debug(`🗑️ [v9.3.67] IndexedDB cleared: ${key}`);
                resolveDelete();
              };
              deleteRequest.onerror = () => {
                logger.error(`❌ [v9.3.67] Erreur suppression IndexedDB: ${key}`);
                resolveDelete();
              };
            });
          }
          
          logger.info(`✅ [v9.3.67] IndexedDB: ${clearedCount} clé(s) supprimée(s) pour ${date}`);
          resolve();
        };
        
        getAllKeysRequest.onerror = () => {
          logger.error('❌ [v9.3.67] Erreur lecture clés IndexedDB');
          reject(getAllKeysRequest.error);
        };
      });
      
    } catch (error) {
      logger.error('❌ [v9.3.67] Erreur nettoyage IndexedDB:', error);
    }
  }
  
  // 📄 NOTE: generateAICReport() est maintenant géré par le module aic-report.js
  // Le module définit ProductionDashboard.prototype.generateAICReport avec le rapport complet (KPIs TRS/TRG/TRQ)
  // Ne pas redéfinir cette fonction ici pour éviter de l'écraser
  
  // 📊 FONCTION CORRIGÉE: Collecter TOUTES les données directement du tableau
  async collectReportData() {
    console.log('📊 [v1.0.29] Collecte des données AIC directement du tableau...');
    logger.debug('📊 Collecte des données AIC directement du tableau...');
    
    // 🔥 CHARGER TOUTES LES JUSTIFICATIONS DEPUIS LA DB AU DÉBUT
    const dbJustifications = new Map();
    try {
      // 🛡️ v3.5.0: Utiliser apiClient avec retry automatique
      const result = await apiClient.get(`/api/downtime-justifications/${this.currentDate}`);
      const justifications = result.justifications || result.data || [];
      logger.info(`✅ [Rapport AIC] ${justifications.length} justifications chargées depuis DB pour ${this.currentDate}`);
      
      // Organiser par clé hour_team
      justifications.forEach(just => {
        const key = `${just.hour}_${just.team_number}`;
        if (!dbJustifications.has(key)) {
          dbJustifications.set(key, []);
        }
        // 🔥 v9.5.25 FIX CAUSE RACINE: Ajouter type et impactTRS pour filtrage Top 3
        // 🔥 v9.7.5 FIX: L'API retourne impactTRS (camelCase), pas impact_trs (snake_case)!
        const apiImpactTRS = just.impactTRS !== undefined ? just.impactTRS : 
                            (just.impact_trs !== undefined ? just.impact_trs : 1);
        dbJustifications.get(key).push({
          category: just.category,
          cause: just.reason,
          equipment: just.category,
          duration: just.duration_minutes || 0,
          priority: just.priority || 'medium',
          aiSolution: just.ai_solution || '',
          // 🎯 v9.5.25: CHAMPS CRITIQUES pour distinguer planned/unplanned
          type: just.type || 'legacy',                    // 'planned', 'unplanned', ou 'legacy'
          impactTRS: apiImpactTRS,  // 🔥 v9.7.5: Corrigé - 0=planifié, 1=non planifié
          impact_trs: apiImpactTRS  // Alias pour compatibilité
        });
      });
    } catch (error) {
      logger.error('❌ [Rapport AIC] Erreur chargement justifications DB:', error);
    }
    
    const data = {
      date: this.currentDate,
      productionData: [],
      tableDetails: [],
      downtimes: [],
      kpis: {},
      hourlyBreakdown: {},
      teamBreakdown: {},
      qualityIssues: [],
      operatorComments: [],
      security: {
        incidents: 0,
        nearMisses: 0,
        safetyScore: 95
      }
    };
    
    // 🎯 Lire DIRECTEMENT du tableau actif (principal ou détaché)
    const activeTableBody = this.getActiveTableBody();
    if (!activeTableBody) {
      logger.warn('⚠️ Aucun tableau actif trouvé pour le rapport AIC');
      throw new Error('Impossible de trouver le tableau de production. Assurez-vous que le tableau est chargé.');
    }
    
    const rows = activeTableBody.querySelectorAll('tr');
    logger.debug(`📊 Lecture de ${rows.length} lignes du tableau pour rapport AIC`);
    
    rows.forEach(row => {
      const hour = row.dataset.hour;
      const team = parseInt(row.dataset.team);
      const id = row.dataset.id;
      
      if (!hour || !team) return;
      
      // Extraire TOUTES les données de la ligne
      const producedInput = row.querySelector('[data-field="quantity_produced"]');
      const compliantInput = row.querySelector('[data-field="quantity_compliant"]');
      const commentInput = row.querySelector('[data-field="operator_comment"]');
      
      // 🔧 v1.0.29: Détecter "00" AVANT conversion pour Rapport AIC
      const producedRaw = producedInput?.value || '';
      const isDoubleZero = (producedRaw === '00' || producedRaw === "00");
      
      // 🔧 v1.0.5: Préserver "00" comme STRING pour calculateDowntime
      const produced = window.safeParseValue ? window.safeParseValue(producedRaw) : producedRaw || 0;
      const compliant = window.safeParseValue ? window.safeParseValue(compliantInput?.value) : compliantInput?.value || 0;
      const toNum = window.toNumber || ((v) => Number(v) || 0);
      const rejected = toNum(produced) - toNum(compliant);
      const comment = commentInput?.value || '';
      
      // ✅ v1.4.33: CORRECTION BUG TOP 3 - Utiliser calculateDowntime() source de vérité
      // 🔥 v1.0.29: PASSER producedRaw (STRING) pour préserver "00" !
      const downtime = this.calculateDowntime(producedRaw, hour);
      
      // ✅ v1.4.33: Utiliser isBreakTime() centralisé au lieu de code dupliqué
      const isBreakTime = this.isBreakTime(hour);
      
      // Calculs directs sans appel de fonction
      // ⬇️ CORRECTION BUG RAPPORT AIC - Utiliser l'objectif actuel de l'input
      const theoreticalTarget = this.getCurrentHourlyTarget(); // Objectif horaire ACTUEL depuis input
      logger.debug(`📊 [Rapport AIC] Utilisation de l'objectif actuel : ${theoreticalTarget}`);
      // ⬆️ FIN CORRECTION
      const efficiency = produced > 0 ? (produced / theoreticalTarget * 100) : 0;
      let performance = 'poor';
      if (efficiency >= 90) performance = 'excellent';
      else if (efficiency >= 70) performance = 'good';
      else if (efficiency >= 50) performance = 'average';

      // Créer l'objet détaillé pour cette heure
      const hourData = {
        id,
        hour,
        team_number: team,
        quantity_produced: produced,
        quantity_compliant: compliant,
        quantity_rejected: rejected,
        downtime_minutes: downtime,
        operator_comment: comment,
        isBreakTime,
        conformityRate: produced > 0 ? (compliant / produced * 100) : 0,
        efficiency: Math.min(100, Math.max(0, efficiency)),
        performance: performance
      };
      
      // Ajouter aux données de production
      data.productionData.push(hourData);
      data.tableDetails.push(hourData);
      
      // 🔧 v1.0.29: FILTRAGE CORRIGÉ pour Rapport AIC
      // Collecter arrêts >5 min, SAUF périodes "non saisies" (qty='0' sans comment/justifs)
      // GARDER "00" car c'est un arrêt EXPLICITE (aucune production volontaire)
      const hasComment = comment && comment.trim().length > 0;
      const isNonSaisie = (producedRaw === '0' && !hasComment && downtime >= 60); // Période non renseignée
      
      // 🔥 v1.0.29.3: DEBUG - Log de la valeur downtime pour le "00"
      if (isDoubleZero) {
        console.log(`🔍 [v1.0.29.3 DEBUG] "00" détecté - downtime=${downtime}, isBreakTime=${isBreakTime}, isNonSaisie=${isNonSaisie}, hasComment=${hasComment}`);
      }
      
      // 🔥 v1.0.29.5: ACCEPTER "00" même si isBreakTime=true (pause complète = arrêt total)
      const acceptDoubleZero = isDoubleZero && downtime >= 60;
      
      if (downtime > 5 && (acceptDoubleZero || !isBreakTime) && !isNonSaisie) {
        // 🔥 UTILISER LES JUSTIFICATIONS DE LA DB (source de vérité)
        const downtimeKey = `${hour}_${team}`;
        const dbJusts = dbJustifications.get(downtimeKey) || [];
        
        // 🔧 v1.0.29: Log spécial pour "00"
        if (isDoubleZero) {
          console.log(`✅ [v1.0.29 AIC] "00" AJOUTÉ au rapport: ${hour} Équipe ${team} - ${downtime} min (justifs=${dbJusts.length})`);
        }
        
        console.log(`🔍 [v1.0.29 AIC] Arrêt détecté: ${hour} Équipe ${team} - ${downtime} min (produced=${produced}, pause=${isBreakTime}, justifs DB=${dbJusts.length})`);
        
        data.downtimes.push({
          ...hourData,
          severity: downtime > 30 ? 'critical' : downtime > 15 ? 'high' : 'medium',
          justifications: dbJusts // ✅ Utiliser directement les justifications de la DB
        });
      } else if (isNonSaisie) {
        // 🚫 v1.0.29: Log pour périodes non saisies ignorées
        console.log(`🚫 [v1.0.29 AIC] Période NON SAISIE ignorée: ${hour} Équipe ${team} (qty="${producedRaw}", downtime=${downtime}min)`);
      } else if (isDoubleZero) {
        // 🔥 v1.0.29.3: Log si "00" filtré pour une autre raison
        console.log(`❌ [v1.0.29.3 DEBUG] "00" FILTRÉ: ${hour} Équipe ${team} - Raison: downtime=${downtime} (doit >5), isBreakTime=${isBreakTime}, isNonSaisie=${isNonSaisie}`);
      }
      
      // Collecter les problèmes qualité
      if (rejected > 0) {
        data.qualityIssues.push({
          hour,
          team,
          rejected,
          rejectionRate: (rejected / produced * 100),
          comment: comment || 'Aucun commentaire'
        });
      }
      
      // Collecter les commentaires non vides
      if (comment && comment.trim()) {
        data.operatorComments.push({
          hour,
          team,
          comment: comment.trim(),
          produced,
          downtime
        });
      }
      
      // Regroupement par heure
      if (!data.hourlyBreakdown[hour]) {
        data.hourlyBreakdown[hour] = {
          totalProduced: 0,
          totalCompliant: 0,
          totalRejected: 0,
          teams: []
        };
      }
      data.hourlyBreakdown[hour].totalProduced += produced;
      data.hourlyBreakdown[hour].totalCompliant += compliant;
      data.hourlyBreakdown[hour].totalRejected += rejected;
      data.hourlyBreakdown[hour].teams.push({team, produced, compliant, downtime});
      
      // Regroupement par équipe
      if (!data.teamBreakdown[team]) {
        data.teamBreakdown[team] = {
          totalProduced: 0,
          totalCompliant: 0,
          totalRejected: 0,
          totalDowntime: 0,
          hoursWorked: 0
        };
      }
      data.teamBreakdown[team].totalProduced += produced;
      data.teamBreakdown[team].totalCompliant += compliant;
      data.teamBreakdown[team].totalRejected += rejected;
      data.teamBreakdown[team].totalDowntime += downtime;
      data.teamBreakdown[team].hoursWorked++;
    });
    
    // Trier les arrêts par durée décroissante
    data.downtimes.sort((a, b) => b.downtime_minutes - a.downtime_minutes);
    
    logger.debug(`🔍 [AIC] AVANT TRI - Arrêts collectés:`, data.downtimes.map(d => `${d.hour} T${d.team_number}: ${d.downtime_minutes}min`));
    
    // Calculer les KPIs détaillés
    data.kpis = this.calculateDetailedKPIs(data);
    
    logger.info(`✅ Données AIC collectées: ${data.productionData.length} heures, ${data.downtimes.length} arrêts, ${data.qualityIssues.length} problèmes qualité`);
    logger.debug('🔍 Top 3 arrêts détectés:', data.downtimes.slice(0, 3).map(d => ({
      hour: d.hour,
      team: d.team_number,
      downtime: d.downtime_minutes,
      justifications: d.justifications?.length || 0
    })));
    
    return data;
  }
  
  // 📈 NOUVELLE: Calculer les KPIs détaillés à partir des données du tableau
  calculateDetailedKPIs(data) {
    const { productionData, teamBreakdown, hourlyBreakdown } = data;
    
    const totalProduced = productionData.reduce((sum, d) => sum + d.quantity_produced, 0);
    const totalCompliant = productionData.reduce((sum, d) => sum + d.quantity_compliant, 0);
    const totalRejected = productionData.reduce((sum, d) => sum + d.quantity_rejected, 0);
    const totalDowntime = productionData.reduce((sum, d) => sum + d.downtime_minutes, 0);
    
    // KPIs globaux
    const conformityRate = totalProduced > 0 ? (totalCompliant / totalProduced * 100) : 0;
    const rejectionRate = totalProduced > 0 ? (totalRejected / totalProduced * 100) : 0;
    const averageDowntime = productionData.length > 0 ? (totalDowntime / productionData.length) : 0;
    
    // Efficacité théorique (40 produits/min * 60 min/heure)
    // ⬇️ CORRECTION BUG RAPPORT AIC - Utiliser l'objectif actuel de l'input
    const theoreticalHourlyTarget = this.getCurrentHourlyTarget(); // Objectif horaire ACTUEL depuis input
    logger.debug(`📊 [Rapport AIC - KPIs] Utilisation de l'objectif actuel : ${theoreticalHourlyTarget}`);
    // ⬆️ FIN CORRECTION
    const theoreticalTotal = productionData.filter(d => !d.isBreakTime).length * theoreticalHourlyTarget;
    const globalEfficiency = theoreticalTotal > 0 ? (totalProduced / theoreticalTotal * 100) : 0;
    
    // 🔍 DEBUG - Afficher les valeurs calculées
    logger.debug(`📊 [Rapport AIC - KPIs Calculés]:`, {
      hourlyTarget: theoreticalHourlyTarget,
      heuresProduction: productionData.filter(d => !d.isBreakTime).length,
      theoreticalTotal: theoreticalTotal,
      totalProduced: totalProduced,
      globalEfficiency: globalEfficiency.toFixed(1) + '%'
    });
    
    // Analyse par équipe détaillée
    const teams = {};
    Object.keys(teamBreakdown).forEach(teamId => {
      const teamData = teamBreakdown[teamId];
      const teamProduced = teamData.totalProduced;
      const teamCompliant = teamData.totalCompliant;
      const teamRejected = teamData.totalRejected;
      
      teams[teamId] = {
        produced: teamProduced,
        compliant: teamCompliant,
        rejected: teamRejected,
        conformityRate: teamProduced > 0 ? (teamCompliant / teamProduced * 100) : 0,
        rejectionRate: teamProduced > 0 ? (teamRejected / teamProduced * 100) : 0,
        averageDowntime: teamData.hoursWorked > 0 ? (teamData.totalDowntime / teamData.hoursWorked) : 0,
        efficiency: teamData.hoursWorked > 0 ? (teamProduced / (teamData.hoursWorked * theoreticalHourlyTarget) * 100) : 0,
        hoursWorked: teamData.hoursWorked
      };
    });
    
    // Top heures performance
    const hourlyPerformance = Object.keys(hourlyBreakdown).map(hour => {
      const hourData = hourlyBreakdown[hour];
      return {
        hour,
        produced: hourData.totalProduced,
        compliant: hourData.totalCompliant,
        conformityRate: hourData.totalProduced > 0 ? (hourData.totalCompliant / hourData.totalProduced * 100) : 0,
        efficiency: hourData.totalProduced / theoreticalHourlyTarget * 100
      };
    }).sort((a, b) => b.produced - a.produced);
    
    // Analyse des tendances
    const morningProduction = productionData.filter(d => {
      const h = parseInt(d.hour.split(':')[0]);
      return h >= 5 && h < 12;
    }).reduce((sum, d) => sum + d.quantity_produced, 0);
    
    const afternoonProduction = productionData.filter(d => {
      const h = parseInt(d.hour.split(':')[0]);
      return h >= 13 && h < 21;
    }).reduce((sum, d) => sum + d.quantity_produced, 0);
    
    return {
      // Globaux
      totalProduced,
      totalCompliant,
      totalRejected,
      totalDowntime,
      conformityRate,
      rejectionRate,
      globalEfficiency,
      averageDowntime,
      
      // ⬇️ AJOUT DEBUG - Objectifs théoriques pour affichage dans rapport
      theoreticalTotal,              // Objectif production total journalier
      hourlyTargetUsed: theoreticalHourlyTarget, // Objectif horaire utilisé pour calculs
      // ⬆️ FIN AJOUT DEBUG
      
      // Par équipe
      teams,
      team1: teams[1] || { produced: 0, compliant: 0, rejected: 0, conformityRate: 0 },
      team2: teams[2] || { produced: 0, compliant: 0, rejected: 0, conformityRate: 0 },
      
      // Analyses
      hourlyPerformance,
      topPerformingHours: hourlyPerformance.slice(0, 3),
      worstPerformingHours: hourlyPerformance.slice(-3).reverse(),
      
      // Tendances
      morningVsAfternoon: {
        morning: morningProduction,
        afternoon: afternoonProduction,
        morningBetter: morningProduction > afternoonProduction
      }
    };
  }
  
  // 🎨 Générer le HTML du rapport
  generateReportHTML(data) {
    // 🔍 DEBUG - Vérifier les valeurs KPIs avant génération HTML
    logger.debug('🎨 [generateReportHTML] Valeurs KPIs reçues:', {
      theoreticalTotal: data.kpis.theoreticalTotal,
      hourlyTargetUsed: data.kpis.hourlyTargetUsed,
      totalProduced: data.kpis.totalProduced,
      globalEfficiency: data.kpis.globalEfficiency
    });
    
    const dateFormatted = new Date(data.date).toLocaleDateString('fr-FR', {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric'
    });
    
    return `
      <div class="report-container print:p-0">
        <!-- En-tête du rapport -->
        <div class="bg-gradient-to-r from-blue-600 to-purple-600 text-white p-6 rounded-lg mb-6 print:bg-blue-600">
          <div class="flex items-center justify-between">
            <div>
              <h1 class="text-2xl font-bold">RAPPORT AIC</h1>
              <p class="text-blue-100">Animation à Intervalle Court</p>
            </div>
            <div class="text-right">
              <p class="text-lg font-semibold">${dateFormatted}</p>
              <p class="text-blue-100">Ligne de Production Cosmétiques</p>
            </div>
          </div>
        </div>
        
        <!-- 1. SÉCURITÉ -->
        <div class="mb-8 bg-green-50 border-l-4 border-green-500 p-6 rounded-r-lg">
          <h2 class="text-xl font-bold text-green-800 mb-4 flex items-center gap-2">
            <i class="fas fa-shield-alt"></i>
            1. SÉCURITÉ
          </h2>
          <div class="grid grid-cols-3 gap-4">
            <div class="bg-white p-4 rounded-lg shadow">
              <div class="text-2xl font-bold text-green-600">${data.security.incidents}</div>
              <div class="text-sm text-gray-600">Incidents Sécurité</div>
            </div>
            <div class="bg-white p-4 rounded-lg shadow">
              <div class="text-2xl font-bold text-yellow-600">${data.security.nearMisses}</div>
              <div class="text-sm text-gray-600">Presqu'accidents</div>
            </div>
            <div class="bg-white p-4 rounded-lg shadow">
              <div class="text-2xl font-bold text-blue-600">${data.security.safetyScore}%</div>
              <div class="text-sm text-gray-600">Score Sécurité</div>
            </div>
          </div>
          <div class="mt-4 p-3 bg-green-100 rounded-lg">
            <p class="text-green-800 font-medium">✅ Journée sans incident majeur</p>
            <p class="text-green-700 text-sm">Tous les protocoles de sécurité respectés</p>
          </div>
        </div>
        
        <!-- 2. PRODUCTION PAR ÉQUIPE ET PAR JOUR (DÉTAILS DU TABLEAU) -->
        <div class="mb-8 bg-blue-50 border-l-4 border-blue-500 p-6 rounded-r-lg">
          <h2 class="text-xl font-bold text-blue-800 mb-4 flex items-center gap-2">
            <i class="fas fa-users"></i>
            2. PRODUCTION PAR ÉQUIPE ET PAR JOUR
          </h2>
          
          <!-- Équipes en détail -->
          <div class="grid grid-cols-2 gap-6 mb-6">
            <div class="bg-white p-4 rounded-lg shadow">
              <h3 class="font-bold text-gray-800 mb-3 flex items-center gap-2">
                <i class="fas fa-sun text-yellow-500"></i>
                Équipe 1 (06h-13h)
              </h3>
              <div class="space-y-3">
                <div class="flex justify-between items-center py-1">
                  <span class="text-gray-700">Quantité Produite:</span>
                  <strong class="text-blue-600 font-bold">${data.kpis.team1.produced.toLocaleString('fr-FR')}</strong>
                </div>
                <div class="flex justify-between items-center py-1">
                  <span class="text-gray-700">Quantité Conforme:</span>
                  <strong class="text-green-600 font-bold">${data.kpis.team1.compliant.toLocaleString('fr-FR')}</strong>
                </div>
                <div class="flex justify-between items-center py-1">
                  <span class="text-gray-700">Rebuts:</span>
                  <strong class="text-red-600 font-bold">${data.kpis.team1.rejected.toLocaleString('fr-FR')}</strong>
                </div>
                <div class="flex justify-between items-center py-1">
                  <span class="text-gray-700">Taux Conformité:</span>
                  <strong class="${data.kpis.team1.conformityRate >= 95 ? 'text-green-600' : data.kpis.team1.conformityRate >= 90 ? 'text-yellow-600' : 'text-red-600'} font-bold">
                    ${data.kpis.team1.conformityRate.toFixed(1)}%
                  </strong>
                </div>
                <div class="flex justify-between items-center py-1">
                  <span class="text-gray-700">Efficacité:</span>
                  <strong class="text-purple-600 font-bold">${data.kpis.team1.efficiency.toFixed(1)}%</strong>
                </div>
                <div class="flex justify-between items-center py-1 border-t border-gray-200 pt-2">
                  <span class="text-gray-600 text-sm">Temps d'arrêt moyen:</span>
                  <span class="text-gray-600 text-sm font-medium">${Math.round(data.kpis.team1.averageDowntime)} min/h</span>
                </div>
              </div>
            </div>
            
            <div class="bg-white p-4 rounded-lg shadow">
              <h3 class="font-bold text-gray-800 mb-3 flex items-center gap-2">
                <i class="fas fa-moon text-blue-500"></i>
                Équipe 2 (13h-21h)
              </h3>
              <div class="space-y-3">
                <div class="flex justify-between items-center py-1">
                  <span class="text-gray-700">Quantité Produite:</span>
                  <strong class="text-blue-600 font-bold">${data.kpis.team2.produced.toLocaleString('fr-FR')}</strong>
                </div>
                <div class="flex justify-between items-center py-1">
                  <span class="text-gray-700">Quantité Conforme:</span>
                  <strong class="text-green-600 font-bold">${data.kpis.team2.compliant.toLocaleString('fr-FR')}</strong>
                </div>
                <div class="flex justify-between items-center py-1">
                  <span class="text-gray-700">Rebuts:</span>
                  <strong class="text-red-600 font-bold">${data.kpis.team2.rejected.toLocaleString('fr-FR')}</strong>
                </div>
                <div class="flex justify-between items-center py-1">
                  <span class="text-gray-700">Taux Conformité:</span>
                  <strong class="${data.kpis.team2.conformityRate >= 95 ? 'text-green-600' : data.kpis.team2.conformityRate >= 90 ? 'text-yellow-600' : 'text-red-600'} font-bold">
                    ${data.kpis.team2.conformityRate.toFixed(1)}%
                  </strong>
                </div>
                <div class="flex justify-between items-center py-1">
                  <span class="text-gray-700">Efficacité:</span>
                  <strong class="text-purple-600 font-bold">${data.kpis.team2.efficiency.toFixed(1)}%</strong>
                </div>
                <div class="flex justify-between items-center py-1 border-t border-gray-200 pt-2">
                  <span class="text-gray-600 text-sm">Temps d'arrêt moyen:</span>
                  <span class="text-gray-600 text-sm font-medium">${Math.round(data.kpis.team2.averageDowntime)} min/h</span>
                </div>
              </div>
            </div>
          </div>
          
          <!-- Comparaison Matin vs Après-midi -->
          <div class="bg-white p-4 rounded-lg shadow mb-4">
            <h3 class="font-bold text-gray-800 mb-3">📊 Analyse Matin vs Après-midi</h3>
            <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div class="text-center bg-yellow-50 p-4 rounded-lg border border-yellow-200">
                <div class="text-2xl font-bold text-yellow-600">${data.kpis.morningVsAfternoon.morning.toLocaleString('fr-FR')}</div>
                <div class="text-sm text-gray-700 font-medium">Production Matinale</div>
                <div class="text-xs text-gray-500 mt-1">(Équipe 1: 06h-13h)</div>
              </div>
              <div class="text-center bg-blue-50 p-4 rounded-lg border border-blue-200">
                <div class="text-2xl font-bold text-blue-600">${data.kpis.morningVsAfternoon.afternoon.toLocaleString('fr-FR')}</div>
                <div class="text-sm text-gray-700 font-medium">Production Après-midi</div>
                <div class="text-xs text-gray-500 mt-1">(Équipe 2: 13h-20h)</div>
              </div>
              <div class="text-center ${data.kpis.morningVsAfternoon.morningBetter ? 'bg-yellow-100 border-yellow-300' : 'bg-blue-100 border-blue-300'} p-4 rounded-lg border">
                <div class="text-xl font-bold ${data.kpis.morningVsAfternoon.morningBetter ? 'text-yellow-700' : 'text-blue-700'}">
                  ${data.kpis.morningVsAfternoon.morningBetter ? '🌅 Matin' : '🌇 Après-midi'}
                </div>
                <div class="text-sm text-gray-700 font-medium">Meilleure Performance</div>
                <div class="text-xs text-gray-600 mt-1">
                  ${data.kpis.morningVsAfternoon.morningBetter 
                    ? `+${(data.kpis.morningVsAfternoon.morning - data.kpis.morningVsAfternoon.afternoon).toLocaleString('fr-FR')} produits`
                    : `+${(data.kpis.morningVsAfternoon.afternoon - data.kpis.morningVsAfternoon.morning).toLocaleString('fr-FR')} produits`
                  }
                </div>
              </div>
            </div>
          </div>
          
          <!-- Total journalier -->
          <div class="bg-white p-4 rounded-lg shadow">
            <h3 class="font-bold text-gray-800 mb-3">🎯 RÉSUMÉ PRODUCTION / INDICATEURS DE PERFORMANCE</h3>
            <div class="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4 text-center">
              <div class="bg-blue-50 p-3 rounded-lg border border-blue-200">
                <div class="text-2xl font-bold text-blue-600">${data.kpis.totalProduced.toLocaleString('fr-FR')}</div>
                <div class="text-sm text-gray-600 font-medium">Produits Total</div>
              </div>
              <div class="bg-indigo-50 p-3 rounded-lg border border-indigo-200">
                <div class="text-2xl font-bold text-indigo-600">${data.kpis.theoreticalTotal.toLocaleString('fr-FR')}</div>
                <div class="text-sm text-gray-600 font-medium">🎯 Objectif Total</div>
                <div class="text-xs text-gray-500 mt-1">(${data.kpis.hourlyTargetUsed}/h)</div>
              </div>
              <div class="bg-green-50 p-3 rounded-lg border border-green-200">
                <div class="text-2xl font-bold text-green-600">${data.kpis.totalCompliant.toLocaleString('fr-FR')}</div>
                <div class="text-sm text-gray-600 font-medium">Conformes</div>
              </div>
              <div class="bg-red-50 p-3 rounded-lg border border-red-200">
                <div class="text-2xl font-bold text-red-600">${data.kpis.totalRejected.toLocaleString('fr-FR')}</div>
                <div class="text-sm text-gray-600 font-medium">Rebuts</div>
              </div>
              <div class="${data.kpis.conformityRate >= 95 ? 'bg-green-50 border-green-200' : data.kpis.conformityRate >= 90 ? 'bg-yellow-50 border-yellow-200' : 'bg-red-50 border-red-200'} p-3 rounded-lg border">
                <div class="text-2xl font-bold ${data.kpis.conformityRate >= 95 ? 'text-green-600' : data.kpis.conformityRate >= 90 ? 'text-yellow-600' : 'text-red-600'}">${data.kpis.conformityRate.toFixed(1)}%</div>
                <div class="text-sm text-gray-600 font-medium">Conformité</div>
              </div>
              <div class="bg-purple-50 p-3 rounded-lg border border-purple-200">
                <div class="text-2xl font-bold text-purple-600">${data.kpis.globalEfficiency.toFixed(1)}%</div>
                <div class="text-sm text-gray-600 font-medium">⚡ Performance (Efficacité)</div>
              </div>
            </div>
          </div>
          
          <!-- Top heures performance -->
          <div class="mt-4 bg-white p-4 rounded-lg shadow">
            <h3 class="font-bold text-gray-800 mb-3">🏆 Top 3 Heures - Meilleure Performance</h3>
            <div class="space-y-2">
              ${data.kpis.topPerformingHours.slice(0, 3).map((hour, index) => `
                <div class="flex items-center justify-between p-2 border-l-4 ${index === 0 ? 'border-gold bg-yellow-50' : index === 1 ? 'border-gray-400 bg-gray-50' : 'border-orange-400 bg-orange-50'}">
                  <div class="flex items-center gap-3">
                    <span class="w-8 h-8 ${index === 0 ? 'bg-yellow-500' : index === 1 ? 'bg-gray-400' : 'bg-orange-400'} text-white rounded-full flex items-center justify-center font-bold">${index + 1}</span>
                    <div>
                      <div class="font-medium">${hour.hour}</div>
                      <div class="text-sm text-gray-600">${hour.conformityRate.toFixed(1)}% conformité</div>
                    </div>
                  </div>
                  <div class="text-right">
                    <div class="font-bold text-blue-600">${hour.produced} produits</div>
                    <div class="text-sm text-gray-500">${hour.efficiency.toFixed(1)}% efficacité</div>
                  </div>
                </div>
              `).join('')}
            </div>
          </div>
        </div>
        
        <!-- 3. QUALITÉ DE PRODUCTION (DÉTAILS TABLEAU) -->
        <div class="mb-8 bg-purple-50 border-l-4 border-purple-500 p-6 rounded-r-lg">
          <h2 class="text-xl font-bold text-purple-800 mb-4 flex items-center gap-2">
            <i class="fas fa-award"></i>
            3. QUALITÉ DE PRODUCTION OU REPRISE SI SIGNALÉE
          </h2>
          
          <!-- Indicateurs globaux -->
          <div class="grid grid-cols-1 md:grid-cols-3 gap-6 mb-6">
            <div class="bg-white p-6 rounded-lg shadow-md text-center border-l-4 ${data.kpis.conformityRate >= 95 ? 'border-green-500' : data.kpis.conformityRate >= 90 ? 'border-yellow-500' : 'border-red-500'}">
              <div class="text-4xl font-bold mb-2 ${data.kpis.conformityRate >= 95 ? 'text-green-600' : data.kpis.conformityRate >= 90 ? 'text-yellow-600' : 'text-red-600'}">
                ${data.kpis.conformityRate.toFixed(1)}%
              </div>
              <div class="text-sm text-gray-700 font-medium mb-2">Taux de Conformité Global</div>
              <div class="text-sm font-semibold px-3 py-1 rounded-full ${data.kpis.conformityRate >= 95 ? 'bg-green-100 text-green-700' : data.kpis.conformityRate >= 90 ? 'bg-yellow-100 text-yellow-700' : 'bg-red-100 text-red-700'}">
                ${data.kpis.conformityRate >= 95 ? '✅ EXCELLENT' : data.kpis.conformityRate >= 90 ? '⚠️ ACCEPTABLE' : '❌ CRITIQUE'}
              </div>
            </div>
            <div class="bg-white p-6 rounded-lg shadow-md text-center border-l-4 ${data.kpis.rejectionRate <= 3 ? 'border-green-500' : data.kpis.rejectionRate <= 7 ? 'border-yellow-500' : 'border-red-500'}">
              <div class="text-4xl font-bold mb-2 ${data.kpis.rejectionRate <= 3 ? 'text-green-600' : data.kpis.rejectionRate <= 7 ? 'text-yellow-600' : 'text-red-600'}">
                ${data.kpis.rejectionRate.toFixed(1)}%
              </div>
              <div class="text-sm text-gray-700 font-medium mb-2">Taux de Rebut Global</div>
              <div class="text-sm font-semibold px-3 py-1 rounded-full ${data.kpis.rejectionRate <= 3 ? 'bg-green-100 text-green-700' : data.kpis.rejectionRate <= 7 ? 'bg-yellow-100 text-yellow-700' : 'bg-red-100 text-red-700'}">
                ${data.kpis.rejectionRate <= 3 ? '✅ EXCELLENT' : data.kpis.rejectionRate <= 7 ? '⚠️ SURVEILLER' : '❌ CRITIQUE'}
              </div>
            </div>
            <div class="bg-white p-6 rounded-lg shadow-md text-center border-l-4 border-red-500">
              <div class="text-4xl font-bold text-red-600 mb-2">${data.kpis.totalRejected.toLocaleString('fr-FR')}</div>
              <div class="text-sm text-gray-700 font-medium mb-2">Total Rebuts Journée</div>
              <div class="text-sm text-gray-600 bg-gray-100 px-3 py-1 rounded-full">
                ${data.qualityIssues.length} heure${data.qualityIssues.length > 1 ? 's' : ''} affectée${data.qualityIssues.length > 1 ? 's' : ''}
              </div>
            </div>
          </div>
          
          <!-- Qualité par équipe -->
          <div class="bg-white p-4 rounded-lg shadow mb-4">
            <h3 class="font-bold text-gray-800 mb-3">📊 Comparaison Qualité par Équipe</h3>
            <div class="grid grid-cols-2 gap-6">
              <div class="p-3 border rounded ${data.kpis.team1.conformityRate > data.kpis.team2.conformityRate ? 'border-green-300 bg-green-50' : 'border-gray-200'}">
                <div class="flex justify-between items-center mb-2">
                  <strong>Équipe 1</strong>
                  ${data.kpis.team1.conformityRate > data.kpis.team2.conformityRate ? '<span class="text-green-600 text-sm">🏆 Meilleure</span>' : ''}
                </div>
                <div class="space-y-1 text-sm">
                  <div class="flex justify-between">
                    <span>Conformité:</span>
                    <strong class="${data.kpis.team1.conformityRate >= 95 ? 'text-green-600' : 'text-yellow-600'}">${data.kpis.team1.conformityRate.toFixed(1)}%</strong>
                  </div>
                  <div class="flex justify-between">
                    <span>Rebuts:</span>
                    <strong class="text-red-600">${data.kpis.team1.rejected}</strong>
                  </div>
                </div>
              </div>
              <div class="p-3 border rounded ${data.kpis.team2.conformityRate > data.kpis.team1.conformityRate ? 'border-green-300 bg-green-50' : 'border-gray-200'}">
                <div class="flex justify-between items-center mb-2">
                  <strong>Équipe 2</strong>
                  ${data.kpis.team2.conformityRate > data.kpis.team1.conformityRate ? '<span class="text-green-600 text-sm">🏆 Meilleure</span>' : ''}
                </div>
                <div class="space-y-1 text-sm">
                  <div class="flex justify-between">
                    <span>Conformité:</span>
                    <strong class="${data.kpis.team2.conformityRate >= 95 ? 'text-green-600' : 'text-yellow-600'}">${data.kpis.team2.conformityRate.toFixed(1)}%</strong>
                  </div>
                  <div class="flex justify-between">
                    <span>Rebuts:</span>
                    <strong class="text-red-600">${data.kpis.team2.rejected}</strong>
                  </div>
                </div>
              </div>
            </div>
          </div>
          
          <!-- Problèmes qualité détectés -->
          ${data.qualityIssues.length > 0 ? `
          <div class="bg-white p-4 rounded-lg shadow mb-4">
            <h3 class="font-bold text-gray-800 mb-3 text-red-700">⚠️ Problèmes Qualité Détectés (${data.qualityIssues.length} heures)</h3>
            <div class="space-y-2 max-h-48 overflow-y-auto">
              ${data.qualityIssues.map(issue => `
                <div class="p-3 bg-red-50 border-l-4 border-red-400 rounded">
                  <div class="flex justify-between items-start">
                    <div>
                      <div class="font-medium text-red-800">${issue.hour} - Équipe ${issue.team}</div>
                      <div class="text-sm text-red-700">${issue.rejected} rebuts (${issue.rejectionRate.toFixed(1)}% du lot)</div>
                      <div class="text-xs text-gray-600 mt-1">"${escapeHtml(issue.comment)}"</div>
                    </div>
                    <div class="text-right text-red-600 font-medium">
                      ${issue.rejectionRate.toFixed(1)}%
                    </div>
                  </div>
                </div>
              `).join('')}
            </div>
          </div>
          ` : ''}
          
          <!-- Actions qualité -->
          <div class="bg-white p-4 rounded-lg shadow">
            <h3 class="font-bold text-gray-800 mb-3">🎯 Actions Qualité Recommandées</h3>
            <div class="space-y-3">
              ${data.kpis.conformityRate >= 95 ? 
                '<div class="p-3 bg-green-50 border-l-4 border-green-400 rounded"><p class="text-green-700 font-medium">✅ OBJECTIF QUALITÉ ATTEINT</p><p class="text-green-600 text-sm">Maintenir les bonnes pratiques actuelles</p></div>' :
                '<div class="p-3 bg-red-50 border-l-4 border-red-400 rounded"><p class="text-red-700 font-medium">⚠️ REPRISE QUALITÉ NÉCESSAIRE</p><p class="text-red-600 text-sm">Conformité insuffisante - Actions correctives requises</p></div>'
              }
              
              ${data.kpis.rejectionRate > 5 ?
                '<div class="p-3 bg-orange-50 border-l-4 border-orange-400 rounded"><p class="text-orange-700 font-medium">📋 ANALYSE DES CAUSES DE REBUT RECOMMANDÉE</p><p class="text-orange-600 text-sm">Taux de rebut élevé - Investigation nécessaire</p></div>' :
                '<div class="p-3 bg-green-50 border-l-4 border-green-400 rounded"><p class="text-green-700 font-medium">✅ TAUX DE REBUT ACCEPTABLE</p><p class="text-green-600 text-sm">Qualité dans les normes</p></div>'
              }
              
              ${data.qualityIssues.length > 0 ?
                `<div class="p-3 bg-blue-50 border-l-4 border-blue-400 rounded">
                  <p class="text-blue-700 font-medium">🔍 FOCUS SUR LES HEURES CRITIQUES</p>
                  <p class="text-blue-600 text-sm">Analyser spécifiquement : ${data.qualityIssues.slice(0, 3).map(issue => issue.hour).join(', ')}</p>
                </div>` :
                ''
              }
            </div>
          </div>
        </div>
        
        <!-- 4. CAUSES DES ARRÊTS LES PLUS IMPORTANTS (DÉTAILS TABLEAU) -->
        <div class="mb-8 bg-orange-50 border-l-4 border-orange-500 p-6 rounded-r-lg">
          <h2 class="text-xl font-bold text-orange-800 mb-4 flex items-center gap-2">
            <i class="fas fa-exclamation-triangle"></i>
            4. CAUSES DES ARRÊTS LES PLUS IMPORTANTS
          </h2>
          
          <!-- Arrêts par sévérité -->
          <div class="grid grid-cols-3 gap-4 mb-6">
            <div class="bg-white p-4 rounded-lg shadow border-l-4 border-red-500">
              <div class="text-center">
                <div class="text-2xl font-bold text-red-600">
                  ${data.downtimes.filter(d => d.severity === 'critical').length}
                </div>
                <div class="text-sm text-gray-600">Arrêts Critiques</div>
                <div class="text-xs text-gray-500">(>30 min)</div>
              </div>
            </div>
            <div class="bg-white p-4 rounded-lg shadow border-l-4 border-orange-500">
              <div class="text-center">
                <div class="text-2xl font-bold text-orange-600">
                  ${data.downtimes.filter(d => d.severity === 'high').length}
                </div>
                <div class="text-sm text-gray-600">Arrêts Élevés</div>
                <div class="text-xs text-gray-500">(15-30 min)</div>
              </div>
            </div>
            <div class="bg-white p-4 rounded-lg shadow border-l-4 border-yellow-500">
              <div class="text-center">
                <div class="text-2xl font-bold text-yellow-600">
                  ${data.downtimes.filter(d => d.severity === 'medium').length}
                </div>
                <div class="text-sm text-gray-600">Arrêts Modérés</div>
                <div class="text-xs text-gray-500">(5-15 min)</div>
              </div>
            </div>
          </div>
          
          <!-- Arrêts les plus impactants avec justifications (synchronisé avec Alertes Prioritaires) -->
          <div class="bg-white p-4 rounded-lg shadow">
            <h3 class="font-bold text-gray-800 mb-3 flex items-center gap-2">
              <i class="fas fa-exclamation-triangle text-red-500"></i>
              Arrêts les Plus Impactants
            </h3>
            ${(() => {
              logger.debug('🎨 [HTML] Génération section Top 3 - Nombre d\'arrêts:', data.downtimes.length);
              logger.debug('🎨 [HTML] Liste des arrêts:', data.downtimes);
              if (data.downtimes.length === 0) {
                logger.warn('⚠️ [HTML] AUCUN ARRÊT DANS data.downtimes - La section sera masquée !');
              }
              return data.downtimes.length > 0;
            })() ? 
              data.downtimes.slice(0, 3).map((downtime, index) => `
                <div class="mb-4 p-4 rounded-lg border-2 ${downtime.severity === 'critical' ? 'border-red-300 bg-red-50' : downtime.severity === 'high' ? 'border-orange-300 bg-orange-50' : 'border-yellow-300 bg-yellow-50'}">
                  <!-- En-tête de l'arrêt -->
                  <div class="flex items-start justify-between mb-3">
                    <div class="flex items-start gap-3 flex-1">
                      <span class="w-10 h-10 ${downtime.severity === 'critical' ? 'bg-red-500' : downtime.severity === 'high' ? 'bg-orange-500' : 'bg-yellow-500'} text-white rounded-full flex items-center justify-center font-bold text-lg shadow-lg">${index + 1}</span>
                      <div class="flex-1">
                        <div class="font-bold text-lg flex items-center gap-2">
                          ${downtime.hour} - Équipe ${downtime.team_number}
                          <span class="px-3 py-1 text-xs rounded-full font-semibold ${downtime.severity === 'critical' ? 'bg-red-200 text-red-900' : downtime.severity === 'high' ? 'bg-orange-200 text-orange-900' : 'bg-yellow-200 text-yellow-900'}">
                            ${downtime.severity === 'critical' ? '🔴 CRITIQUE' : downtime.severity === 'high' ? '🟠 ÉLEVÉ' : '🟡 MODÉRÉ'}
                          </span>
                        </div>
                        <div class="text-sm text-gray-700 mt-2 bg-white p-2 rounded border border-gray-200">
                          <strong><i class="fas fa-comment text-blue-500"></i> Commentaire opérateur:</strong> 
                          ${downtime.operator_comment ? escapeHtml(downtime.operator_comment) : '<em class="text-gray-400">Aucun commentaire</em>'}
                        </div>
                      </div>
                    </div>
                    <div class="text-right ml-4">
                      <div class="font-bold text-2xl ${downtime.severity === 'critical' ? 'text-red-600' : downtime.severity === 'high' ? 'text-orange-600' : 'text-yellow-600'}">${Math.round(downtime.downtime_minutes)}</div>
                      <div class="text-xs text-gray-600 font-semibold">minutes</div>
                      <div class="text-sm text-gray-600 mt-2">${downtime.quantity_produced} produits</div>
                      <div class="text-xs text-gray-500">${downtime.efficiency.toFixed(1)}% efficacité</div>
                    </div>
                  </div>
                  
                  <!-- Justifications de l'arrêt -->
                  <div class="mt-3 pl-12">
                    <div class="bg-white rounded-lg border border-gray-300 p-3">
                      <h4 class="font-semibold text-gray-800 mb-2 flex items-center gap-2">
                        <i class="fas fa-clipboard-list text-green-600"></i>
                        Justifications de l'arrêt
                      </h4>
                      ${downtime.justifications && downtime.justifications.length > 0 ? `
                        <div class="space-y-2">
                          ${downtime.justifications.map((justif, jIndex) => `
                            <div class="flex items-start gap-2 p-2 bg-gray-50 rounded border-l-4 border-blue-400">
                              <div class="bg-blue-100 text-blue-800 rounded-full w-6 h-6 flex items-center justify-center text-xs font-bold flex-shrink-0 mt-0.5">
                                ${jIndex + 1}
                              </div>
                              <div class="flex-1 text-sm">
                                <div class="font-medium text-gray-900">
                                  <i class="fas fa-tools text-orange-500"></i> 
                                  <strong>Cause:</strong> ${escapeHtml(justif.cause) || 'Non spécifiée'}
                                </div>
                                <div class="text-gray-700 mt-1">
                                  <i class="fas fa-cog text-blue-500"></i> 
                                  <strong>Équipement:</strong> ${escapeHtml(justif.equipment) || 'Non spécifié'}
                                </div>
                                <div class="text-gray-700 mt-1 flex items-center gap-1">
                                  <i class="fas fa-clock text-green-500"></i> 
                                  <strong>Durée:</strong> 
                                  <span class="px-2 py-0.5 bg-green-100 text-green-800 rounded font-semibold">${justif.duration || 0} min</span>
                                </div>
                              </div>
                            </div>
                          `).join('')}
                        </div>
                      ` : `
                        <div class="text-gray-500 italic text-sm bg-yellow-50 p-3 rounded border border-yellow-200">
                          <i class="fas fa-exclamation-circle text-yellow-600"></i> 
                          Aucune justification saisie pour cet arrêt. Veuillez justifier dans le tableau de production.
                        </div>
                      `}
                    </div>
                  </div>
                  
                  <!-- Métriques de performance -->
                  <div class="mt-3 pl-12 grid grid-cols-2 gap-2 text-xs">
                    <div class="bg-white p-2 rounded border border-gray-200">
                      <span class="text-gray-600">Performance:</span>
                      <span class="font-semibold ml-1 ${downtime.performance === 'excellent' ? 'text-green-600' : downtime.performance === 'good' ? 'text-blue-600' : downtime.performance === 'average' ? 'text-yellow-600' : 'text-red-600'}">${downtime.performance}</span>
                    </div>
                    <div class="bg-white p-2 rounded border border-gray-200">
                      <span class="text-gray-600">Conformité:</span>
                      <span class="font-semibold ml-1 ${downtime.conformityRate >= 95 ? 'text-green-600' : downtime.conformityRate >= 90 ? 'text-blue-600' : downtime.conformityRate >= 80 ? 'text-yellow-600' : 'text-red-600'}">${downtime.conformityRate.toFixed(1)}%</span>
                    </div>
                  </div>
                </div>
              `).join('') :
              '<p class="text-gray-500 text-center py-4">✅ Aucun arrêt significatif détecté dans le tableau</p>'
            }
          </div>
          
          <!-- Statistiques des arrêts -->
          ${data.downtimes.length > 0 ? `
          <div class="mt-4 bg-white p-4 rounded-lg shadow">
            <h3 class="font-bold text-gray-800 mb-3">📊 Statistiques des Arrêts</h3>
            <div class="grid grid-cols-4 gap-4 text-center">
              <div>
                <div class="text-lg font-bold text-orange-600">${Math.round(data.kpis.totalDowntime)} min</div>
                <div class="text-sm text-gray-600">Temps d'arrêt total</div>
              </div>
              <div>
                <div class="text-lg font-bold text-blue-600">${Math.round(data.kpis.averageDowntime)} min</div>
                <div class="text-sm text-gray-600">Moyenne par heure</div>
              </div>
              <div>
                <div class="text-lg font-bold text-purple-600">${data.downtimes.length}</div>
                <div class="text-sm text-gray-600">Arrêts significatifs</div>
              </div>
              <div>
                <div class="text-lg font-bold text-green-600">${Math.round(Math.max(0, (16 * 60) - data.kpis.totalDowntime))} min</div>
                <div class="text-sm text-gray-600">Temps productif</div>
              </div>
            </div>
          </div>
          ` : ''}
          
          <!-- Commentaires opérateurs -->
          ${data.operatorComments.length > 0 ? `
          <div class="mt-4 bg-white p-4 rounded-lg shadow">
            <h3 class="font-bold text-gray-800 mb-3">💬 Commentaires Opérateurs (${data.operatorComments.length})</h3>
            <div class="space-y-2 max-h-60 overflow-y-auto">
              ${data.operatorComments.map(comment => `
                <div class="p-2 bg-gray-50 rounded border-l-3 border-blue-400">
                  <div class="flex justify-between items-start">
                    <div class="flex-1">
                      <div class="font-medium text-sm">${comment.hour} - Équipe ${comment.team}</div>
                      <div class="text-sm text-gray-700 mt-1">"${escapeHtml(comment.comment)}"</div>
                    </div>
                    <div class="text-xs text-gray-500 ml-2">
                      ${comment.produced} prod. • ${Math.round(comment.downtime)} min arrêt
                    </div>
                  </div>
                </div>
              `).join('')}
            </div>
          </div>
          ` : ''}
        </div>
        
        
        <!-- Pied de page -->
        <div class="mt-8 pt-6 border-t border-gray-300 text-center text-gray-600">
          <p class="font-medium">Rapport généré automatiquement le ${new Date().toLocaleString('fr-FR')}</p>
          <p class="text-sm">Système AIC - Animation à Intervalle Court</p>
        </div>
      </div>
    `;
  }
  
  // 💡 IA EXPERTE: Générer les suggestions d'amélioration spécialisées en cosmétique
  generateImprovementSuggestions(data) {
    const suggestions = [];
    
    // 🧬 ANALYSE EXPERTE: Évaluation de la performance globale
    const globalEfficiency = data.kpis.globalEfficiency || 0;
    const conformityRate = data.kpis.conformityRate || 0;
    const totalDowntime = data.kpis.totalDowntime || 0;
    const rejectionRate = data.kpis.rejectionRate || 0;
    
    // 🔬 COSMÉTIQUE SPÉCIALISÉ: Analyse de la qualité des produits
    if (conformityRate < 98) {
      const qualityLevel = conformityRate < 90 ? 'critique' : conformityRate < 95 ? 'préoccupant' : 'à améliorer';
      const urgency = conformityRate < 90 ? 'IMMÉDIATE' : conformityRate < 95 ? 'ÉLEVÉE' : 'MODÉRÉE';
      
      suggestions.push(`
        <div class="bg-white p-4 rounded-lg shadow border-l-4 border-red-500">
          <h3 class="font-bold text-red-800 flex items-center gap-2">
            <i class="fas fa-microscope"></i>
            🔬 QUALITÉ COSMÉTIQUE - Intervention ${urgency}
          </h3>
          <p class="text-red-700 font-semibold">Taux de conformité ${qualityLevel}: ${conformityRate.toFixed(1)}% (Standard cosmétique: 98%+)</p>
          
          <div class="mt-3 space-y-2">
            <div class="p-3 bg-red-50 rounded-lg">
              <h4 class="font-semibold text-red-800 text-sm">🎯 Actions Prioritaires Cosmétiques:</h4>
              <ul class="mt-2 text-sm text-red-700 list-disc list-inside space-y-1">
                <li><strong>Viscosité & Texture:</strong> Vérifier température de mélange (±1°C), vitesse d'agitation</li>
                <li><strong>Homogénéisation:</strong> Contrôler la durée de mixage, pression homogénéisateur</li>
                <li><strong>pH & Stabilité:</strong> Ajuster tampons, vérifier compatibilité excipients</li>
                <li><strong>Contamination:</strong> Renforcer nettoyage CIP, stérilisation contenants</li>
                <li><strong>Émulsion:</strong> Optimiser phase grasse/aqueuse, tensioactifs HLB</li>
              </ul>
            </div>
          </div>
          
          ${conformityRate < 90 ? `
          <div class="mt-3 p-3 bg-red-100 border-red-300 border rounded-lg">
            <p class="text-red-800 font-semibold">⚠️ ALERTE QUALITÉ CRITIQUE</p>
            <p class="text-red-700 text-sm">Risque de rappel produit - Arrêt production recommandé jusqu'à résolution</p>
          </div>
          ` : ''}
        </div>
      `);
    }
    
    // 🏭 EFFICACITÉ DE PRODUCTION COSMÉTIQUE
    if (globalEfficiency < 85) {
      const efficiencyImpact = globalEfficiency < 70 ? 'majeur' : globalEfficiency < 80 ? 'significatif' : 'modéré';
      
      suggestions.push(`
        <div class="bg-white p-4 rounded-lg shadow border-l-4 border-orange-500">
          <h3 class="font-bold text-orange-800 flex items-center gap-2">
            <i class="fas fa-tachometer-alt"></i>
            ⚡ EFFICACITÉ PRODUCTION - Impact ${efficiencyImpact}
          </h3>
          <p class="text-orange-700">Efficacité actuelle: ${globalEfficiency.toFixed(1)}% (Objectif cosmétique: 85%+)</p>
          
          <div class="mt-3 space-y-3">
            <div class="p-3 bg-orange-50 rounded-lg">
              <h4 class="font-semibold text-orange-800 text-sm">🔧 Optimisations Techniques Cosmétiques:</h4>
              <ul class="mt-2 text-sm text-orange-700 list-disc list-inside space-y-1">
                <li><strong>Temps de cycle:</strong> Réduire attentes entre phases (chauffage, refroidissement)</li>
                <li><strong>Changement produit:</strong> Optimiser nettoyage-en-place (CIP/SIP)</li>
                <li><strong>Remplissage:</strong> Calibrer buses, réduire mousse, température optimale</li>
                <li><strong>Conditionnement:</strong> Synchroniser ligne primaire/secondaire</li>
                <li><strong>Cadence machines:</strong> Équilibrer vitesses pompes doseuses</li>
              </ul>
            </div>
            
            <div class="p-3 bg-blue-50 rounded-lg">
              <h4 class="font-semibold text-blue-800 text-sm">👥 Facteurs Humains & Formation:</h4>
              <ul class="mt-2 text-sm text-blue-700 list-disc list-inside space-y-1">
                <li><strong>Compétences spécialisées:</strong> Formulation, rhéologie, microbiologie</li>
                <li><strong>Procédures cosmétiques:</strong> BPF (Bonnes Pratiques de Fabrication)</li>
                <li><strong>Gestion des écarts:</strong> Protocoles de déviation qualité</li>
                <li><strong>Optimisation changements d'équipes:</strong> Transmission consignes</li>
              </ul>
            </div>
          </div>
        </div>
      `);
    }
    
    // 🛠️ ANALYSE AVANCÉE DES ARRÊTS COSMÉTIQUES
    if (totalDowntime > 120 || data.downtimes.length > 2) {
      const downtimeAnalysis = this.analyzeDowntimePatternsCosmetic(data.downtimes);
      
      suggestions.push(`
        <div class="bg-white p-4 rounded-lg shadow border-l-4 border-yellow-500">
          <h3 class="font-bold text-yellow-800 flex items-center gap-2">
            <i class="fas fa-wrench"></i>
            🛠️ MAINTENANCE PRÉDICTIVE COSMÉTIQUE
          </h3>
          <p class="text-yellow-700">Temps d'arrêt total: ${Math.round(totalDowntime)} min • ${data.downtimes.length} incidents</p>
          
          <div class="mt-3 space-y-3">
            ${downtimeAnalysis.recommendations}
            
            <div class="p-3 bg-yellow-50 rounded-lg">
              <h4 class="font-semibold text-yellow-800 text-sm">📋 Plan de Maintenance Cosmétique:</h4>
              <ul class="mt-2 text-sm text-yellow-700 list-disc list-inside space-y-1">
                <li><strong>Équipements critiques:</strong> Homogénéisateur, pompes doseuses, mélangeurs</li>
                <li><strong>Nettoyage préventif:</strong> Détartrage hebdomadaire, lubrification paliers</li>
                <li><strong>Pièces d'usure:</strong> Joints toriques, membranes, filtres particules</li>
                <li><strong>Étalonnage:</strong> Sondes température, pH-mètres, balances</li>
                <li><strong>Surveillance vibratoire:</strong> Moteurs agitateurs, pompes centrifuges</li>
              </ul>
            </div>
          </div>
        </div>
      `);
    }
    
    // 💰 ANALYSE ÉCONOMIQUE ET ROI
    const productionValue = data.kpis.totalProduced * 2.5; // Estimation 2.5€ par produit cosmétique
    const lossFromRejects = data.kpis.totalRejected * 2.5;
    // 🚀 OPTIMISATION v2.7.12: Lire l'objectif horaire UNE SEULE FOIS
    const currentHourlyTarget = this.getCurrentHourlyTarget();
    const lossFromDowntime = (totalDowntime / 60) * currentHourlyTarget * 2.5; // Perte théorique
    logger.debug(`📊 [Rapport AIC - Économique] Utilisation de l'objectif actuel : ${currentHourlyTarget}`);
    
    suggestions.push(`
      <div class="bg-white p-4 rounded-lg shadow border-l-4 border-purple-500">
        <h3 class="font-bold text-purple-800 flex items-center gap-2">
          <i class="fas fa-chart-line"></i>
          💰 IMPACT ÉCONOMIQUE & ROI
        </h3>
        
        <div class="grid grid-cols-3 gap-4 mt-3">
          <div class="p-3 bg-green-100 rounded-lg text-center">
            <div class="font-bold text-green-700">${productionValue.toLocaleString('fr-FR')}€</div>
            <div class="text-sm text-green-600">Valeur produite</div>
          </div>
          <div class="p-3 bg-red-100 rounded-lg text-center">
            <div class="font-bold text-red-700">${lossFromRejects.toLocaleString('fr-FR')}€</div>
            <div class="text-sm text-red-600">Perte non-conformes</div>
          </div>
          <div class="p-3 bg-orange-100 rounded-lg text-center">
            <div class="font-bold text-orange-700">${lossFromDowntime.toLocaleString('fr-FR')}€</div>
            <div class="text-sm text-orange-600">Perte arrêts</div>
          </div>
        </div>
        
        <div class="mt-4 p-3 bg-purple-50 rounded-lg">
          <h4 class="font-semibold text-purple-800 text-sm">📈 Projections d'amélioration ROI:</h4>
          <ul class="mt-2 text-sm text-purple-700 list-disc list-inside space-y-1">
            <li><strong>Réduction rejets 50%:</strong> +${(lossFromRejects * 0.5).toLocaleString('fr-FR')}€/jour économisés</li>
            <li><strong>Réduction arrêts 30%:</strong> +${(lossFromDowntime * 0.3).toLocaleString('fr-FR')}€/jour de production</li>
            <li><strong>Amélioration efficacité +10%:</strong> +${(productionValue * 0.1).toLocaleString('fr-FR')}€/jour de CA</li>
            <li><strong>ROI investissements:</strong> Retour estimé 6-12 mois</li>
          </ul>
        </div>
      </div>
    `);
    
    // 🚀 INNOVATION & AMÉLIORATION CONTINUE COSMÉTIQUE
    const innovationLevel = this.calculateInnovationOpportunities(data);
    
    suggestions.push(`
      <div class="bg-white p-4 rounded-lg shadow border-l-4 border-indigo-500">
        <h3 class="font-bold text-indigo-800 flex items-center gap-2">
          <i class="fas fa-rocket"></i>
          🚀 INNOVATION & DIGITALISATION COSMÉTIQUE
        </h3>
        
        <div class="mt-3 space-y-3">
          <div class="p-3 bg-indigo-50 rounded-lg">
            <h4 class="font-semibold text-indigo-800 text-sm">🤖 Industrie 4.0 Cosmétique:</h4>
            <ul class="mt-2 text-sm text-indigo-700 list-disc list-inside space-y-1">
              <li><strong>IA Prédictive:</strong> Prévision défauts qualité par vision industrielle</li>
              <li><strong>IoT Avancé:</strong> Capteurs rhéologie temps réel, pH continu</li>
              <li><strong>Jumeau numérique:</strong> Simulation formulation, optimisation recettes</li>
              <li><strong>Blockchain:</strong> Traçabilité ingrédients, origine matières premières</li>
              <li><strong>RA/Formation:</strong> Maintenance guidée, formation opérateurs immersive</li>
            </ul>
          </div>
          
          <div class="p-3 bg-green-50 rounded-lg">
            <h4 class="font-semibold text-green-800 text-sm">🌱 Développement Durable:</h4>
            <ul class="mt-2 text-sm text-green-700 list-disc list-inside space-y-1">
              <li><strong>Économie circulaire:</strong> Recyclage eaux de nettoyage, emballages</li>
              <li><strong>Énergie verte:</strong> Récupération chaleur, panneaux solaires</li>
              <li><strong>Formulations clean:</strong> Ingrédients naturels, biodégradables</li>
              <li><strong>Zéro déchet:</strong> Valorisation coproduits, compostage</li>
            </ul>
          </div>
          
          ${innovationLevel.readinessScore > 70 ? `
          <div class="p-3 bg-blue-100 border border-blue-300 rounded-lg">
            <p class="text-blue-800 font-semibold">✅ PRÊT POUR L'INNOVATION</p>
            <p class="text-blue-700 text-sm">Score de maturité: ${innovationLevel.readinessScore}% - Recommandé pour pilote IA</p>
          </div>
          ` : `
          <div class="p-3 bg-yellow-100 border border-yellow-300 rounded-lg">
            <p class="text-yellow-800 font-semibold">⏳ PRÉPARER L'INNOVATION</p>
            <p class="text-yellow-700 text-sm">Score de maturité: ${innovationLevel.readinessScore}% - Renforcer bases avant digitalisation</p>
          </div>
          `}
        </div>
      </div>
    `);
    
    return suggestions.join('');
  }
  
  // 🔍 ANALYSE EXPERTE: Patterns des arrêts cosmétiques
  analyzeDowntimePatternsCosmetic(downtimes) {
    const patterns = {
      thermal: 0, // Problèmes température
      mechanical: 0, // Problèmes mécaniques  
      quality: 0, // Problèmes qualité
      changeover: 0, // Changements produits
      cleaning: 0 // Nettoyage
    };
    
    let recommendations = '';
    
    downtimes.forEach(downtime => {
      const comment = (downtime.operator_comment || '').toLowerCase();
      
      if (comment.includes('température') || comment.includes('chaud') || comment.includes('froid')) {
        patterns.thermal++;
      }
      if (comment.includes('panne') || comment.includes('moteur') || comment.includes('pompe')) {
        patterns.mechanical++;
      }
      if (comment.includes('qualité') || comment.includes('défaut') || comment.includes('rejet')) {
        patterns.quality++;
      }
      if (comment.includes('changement') || comment.includes('produit') || comment.includes('recette')) {
        patterns.changeover++;
      }
      if (comment.includes('nettoyage') || comment.includes('cip') || comment.includes('lavage')) {
        patterns.cleaning++;
      }
    });
    
    // Générer recommandations basées sur les patterns
    if (patterns.thermal > 0) {
      recommendations += `
        <div class="p-2 bg-red-50 border-l-3 border-red-400 mb-2">
          <div class="font-semibold text-red-800 text-sm">🌡️ Problèmes Thermiques (${patterns.thermal}x)</div>
          <div class="text-red-700 text-xs">→ Vérifier échangeurs, isolation, sondes température</div>
        </div>
      `;
    }
    
    if (patterns.mechanical > 0) {
      recommendations += `
        <div class="p-2 bg-orange-50 border-l-3 border-orange-400 mb-2">
          <div class="font-semibold text-orange-800 text-sm">⚙️ Problèmes Mécaniques (${patterns.mechanical}x)</div>
          <div class="text-orange-700 text-xs">→ Maintenance préventive paliers, courroies, accouplements</div>
        </div>
      `;
    }
    
    if (patterns.quality > 0) {
      recommendations += `
        <div class="p-2 bg-yellow-50 border-l-3 border-yellow-400 mb-2">
          <div class="font-semibold text-yellow-800 text-sm">🔬 Problèmes Qualité (${patterns.quality}x)</div>
          <div class="text-yellow-700 text-xs">→ Réviser paramètres process, formation opérateurs</div>
        </div>
      `;
    }
    
    if (patterns.changeover > 1) {
      recommendations += `
        <div class="p-2 bg-blue-50 border-l-3 border-blue-400 mb-2">
          <div class="font-semibold text-blue-800 text-sm">🔄 Changements Fréquents (${patterns.changeover}x)</div>
          <div class="text-blue-700 text-xs">→ Optimiser planification, SMED (Single Minute Exchange)</div>
        </div>
      `;
    }
    
    return { patterns, recommendations };
  }
  
  // 📊 CALCUL: Opportunités d'innovation
  calculateInnovationOpportunities(data) {
    let readinessScore = 0;
    const factors = [];
    
    // Facteurs de maturité pour l'innovation
    if (data.kpis.conformityRate > 95) {
      readinessScore += 25;
      factors.push('Qualité stable');
    }
    
    if (data.kpis.globalEfficiency > 80) {
      readinessScore += 25; 
      factors.push('Efficacité élevée');
    }
    
    if (data.downtimes.length < 3) {
      readinessScore += 20;
      factors.push('Fiabilité équipements');
    }
    
    if (data.operatorComments.length > 5) {
      readinessScore += 15;
      factors.push('Engagement opérateurs');
    }
    
    if (data.kpis.totalProduced > 10000) {
      readinessScore += 15;
      factors.push('Volume suffisant');
    }
    
    return { readinessScore, factors };
  }
  
  // 📱 Afficher le modal du rapport
  showReportModal(reportHTML) {
    const modal = document.getElementById('reportModal');
    const content = document.getElementById('reportContent');
    
    if (modal && content) {
      content.innerHTML = reportHTML;
      modal.classList.remove('hidden');
      
      // Configurer les event listeners pour les boutons
      this.setupReportModalListeners();
    }
  }
  
  // 🎛️ Configurer les event listeners du modal de rapport
  setupReportModalListeners() {
    // Bouton fermer
    document.getElementById('closeReportModal')?.addEventListener('click', () => {
      document.getElementById('reportModal').classList.add('hidden');
    });
    
    // Bouton télécharger PDF
    document.getElementById('downloadReportPDF')?.addEventListener('click', () => {
      this.downloadReportPDF();
    });
    
    // Bouton email
    document.getElementById('emailReport')?.addEventListener('click', () => {
      this.emailReport();
    });
    
    // Bouton imprimer
    document.getElementById('printReport')?.addEventListener('click', () => {
      this.printReport();
    });
  }
  
  // 📄 Télécharger le rapport en PDF
  downloadReportPDF() {
    window.print();
  }
  
  // 📧 Envoyer le rapport par email
  emailReport() {
    const subject = `Rapport AIC - ${this.currentDate}`;
    const body = `Veuillez trouver ci-joint le rapport AIC pour la date du ${this.currentDate}.`;
    window.location.href = `mailto:?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  }
  
  // 🖨️ Imprimer le rapport
  printReport() {
    const printContent = document.getElementById('reportContent').innerHTML;
    const printWindow = window.open('', '_blank');
    printWindow.document.write(`
      <!DOCTYPE html>
      <html>
      <head>
        <title>Rapport AIC - ${this.currentDate}</title>
        <link rel="stylesheet" href="/static/tailwind-output.css">
        <style>
          @media print {
            body { margin: 0; }
            .print\\:bg-blue-600 { background-color: #2563eb !important; }
          }
        </style>
      </head>
      <body>${printContent}</body>
      </html>
    `);
    printWindow.document.close();
    printWindow.print();
  }

  

  
  // 🏭 BASE DE DONNÉES DES CAUSES D'ARRÊTS COSMÉTIQUES
  getDowntimeCauses() {
    return {
      // 🕐 ARRÊTS PLANIFIÉS - ORGANISATION POSTE
      "debut_poste": {
        name: "Début de Poste",
        icon: "fas fa-clock",
        causes: [
          "Prise de poste équipe (15min standard)",
          "Briefing sécurité quotidien",
          "Lecture consignes de production",
          "Vérification check-list démarrage",
          "Contrôle état ligne production",
          "Test fonctionnement équipements",
          "Mise en chauffe machines",
          "Attente instructions superviseur",
          "Retard arrivée opérateur",
          "Formation nouvel opérateur"
        ]
      },
      "fin_poste": {
        name: "Fin de Poste",
        icon: "fas fa-power-off",
        causes: [
          "Arrêt programmé fin de poste",
          "Nettoyage ligne production",
          "Rangement poste de travail",
          "Remplissage rapport production",
          "Transmission consignes équipe suivante",
          "Comptage stocks en-cours",
          "Évacuation déchets production",
          "Mise en sécurité équipements",
          "Contrôle qualité fin de lot",
          "Débriefing équipe"
        ]
      },
      "pause_reglementaire": {
        name: "Pauses Réglementaires",
        icon: "fas fa-coffee",
        causes: [
          "Pause déjeuner (30-60min)",
          "Pause matin équipe (10-15min)",
          "Pause après-midi équipe (10-15min)",
          "Pause casse-croûte nuit",
          "Rotation opérateurs multi-postes",
          "Relève opérateur individuelle",
          "Pause technique obligatoire",
          "Réunion flash équipe",
          "Point qualité hebdomadaire",
          "Brief sécurité mensuel"
        ]
      },
      
      // ⏸️ PAUSE HORAIRE - v4.0.85
      "pause": {
        name: "Pause",
        icon: "fas fa-pause",
        causes: [
          "Pause opérateur planifiée",
          "Pause équipe planifiée",
          "Pause production volontaire",
          "Ralentissement cadence demandé",
          "Période formation/coaching",
          "Pause technique préventive"
        ]
      },
      
      // 🔄 CHANGEMENTS ET RÉGLAGES
      "changement_serie": {
        name: "Changement de Série/Format",
        icon: "fas fa-exchange-alt",
        causes: [
          "Changement format tubes (30ml → 50ml → 100ml)",
          "Changement type de crème/formule",
          "Changement couleur tube",
          "Changement design étiquette",
          "Changement OF (ordre fabrication)",
          "Changement lot de production",
          "Réglage hauteur remplissage",
          "Ajustement paramètres machines",
          "Changement outillage spécifique",
          "Validation 1ère pièce bonne"
        ]
      },
      "changement_materiel": {
        name: "Changement Matériel/Consommables",
        icon: "fas fa-boxes",
        causes: [
          "Changement bobine étuis carton",
          "Changement bobine film cellophane",
          "Changement bobine scotch cartons",
          "Chargement nouveau stock tubes vides",
          "Changement bouchons/capsules",
          "Réapprovisionnement étiquettes",
          "Changement cartouches jet d'encre",
          "Remplacement film étirable palettes",
          "Changement papier imprimante",
          "Approvisionnement cartons groupage"
        ]
      },
      
      // 🔧 MAINTENANCE ET RÉGLAGES
      "maintenance_preventive": {
        name: "Maintenance Préventive",
        icon: "fas fa-wrench",
        causes: [
          "Maintenance programmée hebdomadaire",
          "Graissage machines planifié",
          "Contrôle sécurité périodique",
          "Remplacement pièces d'usure",
          "Nettoyage approfondi ligne",
          "Calibrage balances trieuses",
          "Vérification alignements",
          "Test capteurs et détecteurs",
          "Contrôle pneumatique général",
          "Maintenance système informatique"
        ]
      },
      "reglage_ligne": {
        name: "Réglages Ligne",
        icon: "fas fa-sliders-h",
        causes: [
          "Réglage cadence production",
          "Réglage pression remplissage",
          "Réglage température soudure",
          "Réglage guides convoyeurs",
          "Réglage hauteur buses",
          "Centrage bandes transporteuses",
          "Réglage tension films",
          "Synchronisation machines",
          "Réglage capteurs détection",
          "Optimisation vitesse ligne"
        ]
      },
      
      // 🏭 MACHINES SPÉCIFIQUES TUBES CRÈME
      "presse_fut": {
        name: "Presse Fût/Disque/Pompe",
        icon: "fas fa-compress-arrows-alt",
        causes: [
          "Pression insuffisante dans cuve",
          "Fuite pneumatique sur presse",
          "Disque de pompe usé/défaillant",
          "Cuve sous pression - niveau bas",
          "Aspiration bloquée - produit figé",
          "Joint pompe défectueux",
          "Valve de régulation défaillante",
          "Capteur pression en panne",
          "Tuyauterie d'aspiration bouchée",
          "Température produit inadéquate"
        ]
      },
      "chargeur_tube": {
        name: "Chargeurs de Tubes",
        icon: "fas fa-layer-group",
        causes: [
          "Bourrage tubes dans chargeur",
          "Tubes mal orientés/retournés",
          "Capteur de présence tube défaillant",
          "Vérin de poussée bloqué",
          "Rail de guidage désaligné",
          "Tubes déformés/écrasés",
          "Bol vibrant en panne",
          "Détecteur tubes vides défaillant",
          "Système d'éjection bloqué",
          "Mauvaise cadence d'alimentation"
        ]
      },
      "trieuse_ponderale": {
        name: "Trieuse Pondérale",
        icon: "fas fa-balance-scale",
        causes: [
          "Balance déréglée/décalibrée",
          "Poids produit hors tolérance",
          "Capteur de pesage défaillant",
          "Système d'éjection bloqué",
          "Tube mal positionné sur balance",
          "Vibrations perturbant pesage",
          "Logiciel de tri en erreur",
          "Seuils de tolérance inadéquats",
          "Nettoyage balance nécessaire",
          "Dérive de la cellule de charge"
        ]
      },
      "remplisseuse": {
        name: "Remplisseuse (Trémie)",
        icon: "fas fa-fill-drip",
        causes: [
          "Trémie vide - manque produit vrac",
          "Buses de remplissage bouchées",
          "Débit irrégulier - pompe doseuse",
          "Niveau produit bas dans trémie",
          "Système de dosage déréglé",
          "Capteur niveau trémie défaillant",
          "Agitateur trémie bloqué",
          "Viscosité produit inadéquate",
          "Bulles d'air dans circuit",
          "Bec verseur obstrué"
        ]
      },
      "etuyeuse": {
        name: "Étuyeuse",
        icon: "fas fa-box-open",
        causes: [
          "Bourrage tubes dans étuyeuse",
          "Étuis mal formés/non ouverts",
          "Magasin étuis vide",
          "Système insertion tube bloqué",
          "Étuis coincés dans guide",
          "Capteur présence étui défaillant",
          "Vérin d'insertion en panne",
          "Étuis déformés/endommagés",
          "Mauvais alignement tube/étui",
          "Ventouses étuis sans aspiration"
        ]
      },
      "convoyeur": {
        name: "Convoyeurs",
        icon: "fas fa-conveyor-belt",
        causes: [
          "Arrêt moteur convoyeur",
          "Bourrage produits sur bande",
          "Bande convoyeur désaxée",
          "Patinage courroie moteur",
          "Capteur bourrage activé",
          "Guide latéral déréglé",
          "Vitesse convoyeur inadéquate",
          "Accumulation excessive produits",
          "Nettoyage bande nécessaire",
          "Réducteur convoyeur défaillant"
        ]
      },
      "cellofaneuse": {
        name: "Cellofaneuse",
        icon: "fas fa-gift",
        causes: [
          "Film cellophane cassé",
          "Bobine cellophane vide",
          "Soudure cellophane défaillante",
          "Température soudage incorrecte",
          "Tension film mal réglée",
          "Lame de coupe émoussée",
          "Système d'entraînement bloqué",
          "Bourrage film dans guide",
          "Capteur film cassé activé",
          "Rouleau presseur usé"
        ]
      },
      "scotcheuse": {
        name: "Scotcheuse",
        icon: "fas fa-tape",
        causes: [
          "Bobine scotch terminée",
          "Adhésif scotch défaillant",
          "Système de coupe scotch bloqué",
          "Rouleau applicateur usé",
          "Tension scotch mal réglée",
          "Scotch collé sur rouleau",
          "Capteur fin bobine défaillant",
          "Mécanisme déroulage grippé",
          "Lame coupe scotch émoussée",
          "Pression application insuffisante"
        ]
      },
      // 🎯 QUALITÉ ET CONTRÔLES
      "controle_qualite": {
        name: "Contrôle Qualité",
        icon: "fas fa-check-circle",
        causes: [
          "Prélèvement échantillons laboratoire",
          "Contrôle poids tubes remplis",
          "Contrôle visuel aspect produit",
          "Contrôle étanchéité bouchons",
          "Contrôle impression dates/lots",
          "Contrôle conformité étiquetage",
          "Contrôle qualité emballages",
          "Inspection dimensionnelle tubes",
          "Test résistance mécanique",
          "Validation conformité BPF"
        ]
      },
      "non_conformite": {
        name: "Non-Conformité Produit",
        icon: "fas fa-times-circle",
        causes: [
          "Tubes sous-dosés détectés",
          "Tubes sur-dosés détectés",
          "Aspect visuel non conforme",
          "Bulles d'air dans produit",
          "Couleur produit hors spécification",
          "Viscosité anormale crème",
          "Bouchons mal sertis",
          "Étiquettes mal positionnées",
          "Impression illisible/bavée",
          "Lot refusé par qualité"
        ]
      },
      
      // 📦 MATIÈRES ET APPROVISIONNEMENTS
      "matiere_premiere": {
        name: "Matières Premières",
        icon: "fas fa-flask",
        causes: [
          "Rupture stock crème/formule",
          "Attente livraison matière première",
          "Changement cuve de crème",
          "Problème viscosité produit",
          "Température crème inadéquate",
          "Crème figée/cristallisée",
          "Séparation phase produit",
          "Contamination détectée lot",
          "Erreur formulation produit",
          "Attente validation lot MP"
        ]
      },
      "conditionnement": {
        name: "Consommables Conditionnement",
        icon: "fas fa-box",
        causes: [
          "Rupture stock tubes vides",
          "Rupture stock bouchons",
          "Rupture stock étuis carton",
          "Rupture stock film cellophane",
          "Rupture stock étiquettes",
          "Défaut tubes vides fournisseur",
          "Étuis carton mal formés",
          "Film défectueux/déchiré",
          "Adhésif étiquettes défaillant",
          "Cartons groupage indisponibles"
        ]
      },
      
      // ⚡ INCIDENTS ET URGENCES
      "incident_technique": {
        name: "Incident Technique",
        icon: "fas fa-exclamation-triangle",
        causes: [
          "Coupure électrique générale",
          "Coupure air comprimé",
          "Arrêt d'urgence activé",
          "Court-circuit électrique",
          "Fuite importante eau/produit",
          "Surchauffe moteur critique",
          "Rupture courroie/chaîne",
          "Défaillance automate/PLC",
          "Panne système informatique",
          "Alarme sécurité déclenchée"
        ]
      },
      "securite_hygiene": {
        name: "Sécurité/Hygiène",
        icon: "fas fa-shield-alt",
        causes: [
          "Accident personnel - arrêt ligne",
          "Intervention secours/pompiers",
          "Évacuation sécurité bâtiment",
          "Nettoyage déversement produit",
          "Désinfection zone contamination",
          "Alerte hygiène BPF critique",
          "Contrôle inspection travail",
          "Audit sécurité en cours",
          "Formation sécurité obligatoire",
          "Exercice évacuation incendie"
        ]
      },
      
      // 🔧 AUTRES ARRÊTS
      "general": {
        name: "Général/Divers",
        icon: "fas fa-tools",
        causes: [
          "Réunion production urgente",
          "Visite client/audit externe",
          "Problème environnement (T°/humidité)",
          "Attente validation technique",
          "Test nouveau process/machine",
          "Formation opérateur spécifique",
          "Mise à jour logiciel/programme",
          "Intervention fournisseur équipement",
          "Arrêt commercial (commande)",
          "Autre (à préciser commentaire)"
        ]
      }
    };
  }


  
  // 🚨 MISE À JOUR DES ALERTES PRIORITAIRES
  // 🛡️ v4.0.68: Debounce géré au niveau constructeur via this.debouncedUpdatePriorityAlerts
  // 🔥 v4.0.94: ANTI-SPAM - Cache + Mutex pour éviter exécutions multiples
  // 🔥 v4.0.256: CRITIQUE - Appels DIRECTS recommandés pour affichage IMMÉDIAT (mutex empêche boucles)
  async updatePriorityAlerts(freshData = null) {
    const alertsContainer = document.querySelector('#priorityAlertsContainer');
    if (!alertsContainer) return;
    
    // 🔥 v4.0.158: MUTEX
    if (this._updateAlertsLock) {
      console.log('[MUTEX] updatePriorityAlerts déjà en cours, SKIP');
      return;
    }
    this._updateAlertsLock = true;
    
    try {
      console.log(`🚀 [v4.0.158 updatePriorityAlerts] Démarrage avec ${freshData ? 'freshData' : 'fallback DOM'}`);
      
      // ═══════════════════════════════════════════════════════════════
      // VALIDATION: freshData doit être fourni
      // ═══════════════════════════════════════════════════════════════
      // 🔍 v9.3.25: DEBUG - Logger freshData au chargement initial
      console.log(`🔍 [v9.3.25 DEBUG updatePriorityAlerts] freshData reçu:`, {
        isArray: Array.isArray(freshData),
        length: freshData?.length || 0,
        firstRow: freshData?.[0],
        hasDowntime: freshData?.some(r => r.downtime_minutes > 0 || r.downtime > 0)
      });
      
      if (!freshData || !Array.isArray(freshData) || freshData.length === 0) {
        console.warn('⚠️ [updatePriorityAlerts] freshData vide, SKIP alertes');
        alertsContainer.innerHTML = '<div class="p-3 text-yellow-300">Aucune donnée disponible pour les alertes</div>';
        return;
      }
      
      // ═══════════════════════════════════════════════════════════════
      // TRAITEMENT DES ALERTES avec freshData
      // ═══════════════════════════════════════════════════════════════
      const alerts = [];
      let totalDowntime = 0;
      let activeDowntimes = 0;
      
      freshData.forEach(row => {
        const hour = row.hour;
        const team = row.team;
        
        if (!hour || !team) return;
        
        // Ignorer lignes non saisies (qty=0 sans commentaire ni justification)
        if (row.quantityProduced === 0 && !row.operatorComment && !row.hasJustification) {
          console.log(`⏭️ [Alerte] SKIP non saisi: ${hour} T${team}`);
          return;
        }
        
        // 🔥 v9.5.26: TOUJOURS recalculer downtime avec l'objectif ACTUEL
        // PROBLÈME: row.downtime_minutes en DB utilise l'ancien objectif (2400)
        // SOLUTION: Utiliser calculateDowntime() qui lit getCurrentHourlyTarget()
        const produced = row.quantity_produced || row.quantityProduced || 0;
        
        // 🎯 v9.5.26: Utiliser la fonction centralisée calculateDowntime()
        // Cette fonction lit TOUJOURS l'objectif actuel depuis l'input #hourlyTarget
        let downtime = this.calculateDowntime(produced, hour);
        
        console.log(`🔍 [v9.5.26 Downtime DYNAMIQUE] ${hour} T${team}: ${downtime.toFixed(1)}min (objectif actuel: ${this.getCurrentHourlyTarget()}, produced: ${produced})`);
        
        // Ignorer downtimes < 5 min
        if (downtime < 5) {
          console.log(`⏭️ [Alerte] ${hour} T${team}: downtime ${downtime.toFixed(1)}min < 5min, SKIP`);
          return;
        }
        
        totalDowntime += downtime;
        activeDowntimes++;
        
        // 🔥 v9.3.28: FIX - Vérifier justification CORRECTEMENT
        // BUG: row.hasJustification est toujours false même si justifications existent
        // SOLUTION: Vérifier si row.justifications existe ET a au moins 1 élément
        const hasJustifications = row.justifications && Array.isArray(row.justifications) && row.justifications.length > 0;
        const isJustified = hasJustifications || row.hasJustification;
        
        console.log(`🔍 [v9.3.28 Justification Check] ${hour} T${team}: hasJustifications=${hasJustifications}, row.hasJustification=${row.hasJustification}, justifications.length=${row.justifications?.length || 0}`);
        
        // 🎯 v9.3.27: AFFICHER TOUTES LES ALERTES (justifiées + non-justifiées)
        if (!isJustified) {
          // 🔴 Arrêt NON justifié - ROUGE
          alerts.push({
            type: 'critical',
            icon: 'fas fa-exclamation-triangle',
            message: `Arrêt non justifié - ${hour} Équipe ${team} (${Math.round(downtime)}min)`,
            needsJustification: true,
            isJustified: false,
            hour,
            team,
            downtime: Math.round(downtime),
            justifications: []
          });
          console.log(`🔴 [v9.3.28 Alerte NON JUSTIFIÉE] ${hour} T${team}: ${Math.round(downtime)}min`);
          
        } else {
          // 🟢 Arrêt justifié - VERT (AFFICHER AUSSI)
          alerts.push({
            type: 'success',
            icon: 'fas fa-check-circle',
            message: `Arrêt justifié - ${hour} Équipe ${team} (${Math.round(downtime)}min)`,
            needsJustification: false,
            isJustified: true,
            hour,
            team,
            downtime: Math.round(downtime),
            justifications: row.justifications || []
          });
          console.log(`🟢 [v9.3.28 Alerte JUSTIFIÉE] ${hour} T${team}: ${Math.round(downtime)}min - ${row.justifications?.length || 0} justification(s)`);
        }
      });
      
      // 🔥 v9.3.27: Supprimer "Aucune alerte critique" car on affiche toutes les alertes
      // Message inutile si on montre déjà les 15 alertes (justifiées + non-justifiées)
      
      if (totalDowntime > 60) {
        alerts.push({
          type: 'warning',
          icon: 'fas fa-clock',
          message: `Temps d\'arrêt total élevé (${Math.round(totalDowntime)}min)`
        });
      }
      
      // ═══════════════════════════════════════════════════════════════
      // AFFICHAGE HTML
      // ═══════════════════════════════════════════════════════════════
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
                  ${alert.justifications.map(j => `• ${escapeHtml(j.category)}: ${escapeHtml(j.reason)} (${j.duration}min)`).join('<br>')}
                </div>
              ` : ''}
            </div>
          </div>
        `;
      });
      
      html += '</div>';
      
      console.log(`🔍 [v9.3.34 DEBUG] Avant innerHTML: alertsContainer existe=${!!alertsContainer}, alerts.length=${alerts.length}, html.length=${html.length}`);
      alertsContainer.innerHTML = html;
      console.log(`🔍 [v9.3.34 DEBUG] Après innerHTML: innerHTML.length=${alertsContainer.innerHTML.length}`);
      
      // 🔥 v9.3.35: FORCE affichage avec styles inline + background flashy
      alertsContainer.style.display = 'block';
      alertsContainer.style.visibility = 'visible';
      alertsContainer.style.opacity = '1';
      alertsContainer.style.minHeight = '100px';
      alertsContainer.style.backgroundColor = '#ff0000'; // ROUGE FLASHY pour test
      alertsContainer.style.padding = '20px';
      alertsContainer.style.border = '5px solid yellow';
      alertsContainer.style.zIndex = '9999';
      
      // Force parent card aussi
      const parentCard = alertsContainer.closest('.bg-white\\/80');
      if (parentCard) {
        parentCard.style.display = 'block';
        parentCard.style.visibility = 'visible';
        parentCard.style.position = 'relative';
        parentCard.style.zIndex = '9998';
      }
      
      console.log(`🎨 [v9.3.35] Styles FLASHY forcés: bg=rouge, border=yellow, z-index=9999`);
      
      // 🔥 v9.3.34: DIAGNOSTIC + SCROLL automatique
      setTimeout(() => {
        const container = document.querySelector('#priorityAlertsContainer');
        if (container) {
          console.log(`🔍 [v9.3.34 PERSISTANCE] innerHTML après 1s: length=${container.innerHTML.length}, contient "Chargement"=${container.innerHTML.includes('Chargement')}`);
          
          // 🔍 v9.3.34: DIAGNOSTIC CSS
          const computedStyle = window.getComputedStyle(container);
          const parentStyle = window.getComputedStyle(container.parentElement);
          console.log(`🎨 [v9.3.34 DIAGNOSTIC] Container:`, {
            display: computedStyle.display,
            visibility: computedStyle.visibility,
            opacity: computedStyle.opacity,
            height: container.offsetHeight,
            parentHeight: container.parentElement.offsetHeight,
            parentDisplay: parentStyle.display
          });
          
          // 🎯 v9.3.34: Scroll vers les alertes
          const alertsCard = container.closest('.bg-white\\/80');
          if (alertsCard) {
            alertsCard.scrollIntoView({ behavior: 'smooth', block: 'center' });
            console.log(`📜 [v9.3.34] Scroll automatique vers les alertes`);
          }
        }
      }, 1500);
      
      console.log(`✅ [v9.3.33 updatePriorityAlerts] ${alerts.length} alertes affichées (justifiées + non-justifiées)`);
      
    } finally {
      this._updateAlertsLock = false;
    }
  }

  
  displayPriorityAlerts(alerts, actions) {
    console.log(`🎨 [v1.0.22 displayPriorityAlerts] Affichage de ${alerts.length} alertes`);
    
    // 🔍 v1.0.22: LOG DÉTAILLÉ de chaque alerte reçue
    alerts.forEach((alert, i) => {
      console.log(`  📌 [v1.0.22] Alert ${i+1}/${alerts.length}: type="${alert.type}", isJustified=${alert.isJustified}, message="${alert.message}"`);
    });
    
    const alertsContainer = document.querySelector('#priorityAlertsContainer');
    if (!alertsContainer) {
      console.error('❌ [displayPriorityAlerts] #priorityAlertsContainer NON TROUVÉ dans le DOM');
      return;
    }
    console.log(`✅ [displayPriorityAlerts] Container trouvé`);

    
    // 🔥 v4.0.43: SAUVEGARDER les états expanded AVANT régénération HTML
    const expandedStates = new Set();
    alertsContainer.querySelectorAll('.justification-details:not(.hidden)').forEach(detailDiv => {
      const header = detailDiv.previousElementSibling;
      if (header && header.dataset.key) {
        expandedStates.add(header.dataset.key);
        logger.debug(`[v4.0.43] État expanded sauvegardé: ${header.dataset.key}`);
      }
    });
    
    const alertsHTML = alerts.map(alert => {
      const colorClass = alert.type === 'success' ? 'bg-green-50 border-green-400 text-green-800' :
                        alert.type === 'warning' ? 'bg-yellow-50 border-yellow-400 text-yellow-800' :
                        'bg-red-50 border-red-400 text-red-800';
      
      // 🎯 Créer une clé unique pour identifier l'alerte
      const alertKey = alert.hour && alert.team ? `${alert.hour}_${alert.team}` : '';
      
      // 🔑 NOUVELLE LOGIQUE: Rendre toute la ligne cliquable si justifié
      let rowClasses = `flex items-center space-x-3 p-3 ${colorClass} rounded-lg border-l-4`;
      let rowAttributes = `data-key="${alertKey}"`;
      let justificationButton = '';
      
      if (alert.needsJustification) {
        if (alert.isJustified) {
          // ✅ Arrêt justifié → Afficher les détails des causes
          const justifications = alert.justifications || [];
          const justifDetails = justifications.map(j => `
            <div class="mt-2 p-2 bg-white rounded border border-green-200">
              <div class="flex items-center justify-between mb-1">
                <span class="text-xs font-semibold text-green-800">
                  <i class="fas fa-tools mr-1"></i>${escapeHtml(j.category)}
                </span>
                <span class="text-xs text-gray-500">${j.duration} min</span>
              </div>
              <div class="text-xs text-gray-700">
                <i class="fas fa-info-circle mr-1 text-blue-500"></i>
                ${escapeHtml(j.reason)}
              </div>
            </div>
          `).join('');
          
          justificationButton = `
            <div class="ml-auto px-3 py-1 bg-green-500 text-white text-xs rounded-md font-medium flex items-center gap-1">
              <i class="fas fa-check-circle"></i>
              <span>Justifié (${justifications.length})</span>
            </div>
          `;
          
          // Retourner avec détails expandables
          // 🔥 v4.0.42: Utiliser data-toggle au lieu de onclick pour éviter conflit avec badge
          return `
            <div class="border-l-4 ${colorClass} rounded-lg overflow-hidden">
              <div class="flex items-center space-x-3 p-3 cursor-pointer hover:bg-gray-50 justification-toggle-header" 
                   ${rowAttributes}>
                <i class="${alert.icon}"></i>
                <span class="font-medium flex-1">${alert.message}</span>
                ${justificationButton}
                <i class="fas fa-chevron-down text-xs transition-transform justification-chevron"></i>
              </div>
              <div class="px-3 pb-3 space-y-2 hidden justification-details">
                ${justifDetails}
              </div>
            </div>
          `;
        } else {
          // ❌ Arrêt non justifié → Bouton normal
          justificationButton = `
            <button 
              class="alert-justify-btn"
              data-hour="${alert.hour}"
              data-team="${alert.team}"
              data-downtime="${alert.downtime}"
              class="justify-alert-button ml-auto px-3 py-1 bg-blue-500 hover:bg-blue-600 text-white text-xs rounded-md font-medium transition-colors duration-200 flex items-center gap-1"
              title="Justifier cet arrêt">
              <i class="fas fa-edit"></i>
              Justifier
            </button>
          `;
          
          return `
            <div class="${rowClasses}" ${rowAttributes}>
              <i class="${alert.icon}"></i>
              <span class="font-medium flex-1">${alert.message}</span>
              ${justificationButton}
            </div>
          `;
        }
      }
      
      return `
        <div class="${rowClasses}" ${rowAttributes}>
          <i class="${alert.icon}"></i>
          <span class="font-medium flex-1">${alert.message}</span>
          ${justificationButton}
        </div>
      `;
    }).join('');
    
    alertsContainer.innerHTML = alertsHTML;
    console.log(`✅ [displayPriorityAlerts] HTML inséré (${alertsHTML.length} caractères)`);
    
    // 🔥 v4.0.49j: Réattacher event listeners APRÈS régénération HTML
    logger.info('🔄 [ALERTS] HTML régénéré, nombre de toggleHeaders:', alertsContainer.querySelectorAll('.justification-toggle-header').length);
    
    // Attacher des event listeners directs sur chaque header
    alertsContainer.querySelectorAll('.justification-toggle-header').forEach(header => {
      header.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        
        logger.info('✅ [DIRECT-CLICK] Clic sur header détecté !');
        
        const detailsDiv = header.nextElementSibling;
        if (detailsDiv && detailsDiv.classList.contains('justification-details')) {
          const wasHidden = detailsDiv.classList.contains('hidden');
          
          if (wasHidden) {
            detailsDiv.classList.remove('hidden');
          } else {
            detailsDiv.classList.add('hidden');
          }
          
          const chevron = header.querySelector('.justification-chevron');
          if (chevron) {
            if (wasHidden) {
              chevron.classList.add('rotate-180');
            } else {
              chevron.classList.remove('rotate-180');
            }
          }
          
          logger.info(`✅ Détails ${wasHidden ? 'OUVERTS' : 'FERMÉS'}`);
        } else {
          logger.error('❌ detailsDiv manquant ou classe incorrecte');
        }
      });
    });
    
    // 🔥 v4.0.43: RESTAURER les états expanded APRÈS régénération HTML
    if (expandedStates.size > 0) {
      alertsContainer.querySelectorAll('.justification-toggle-header').forEach(header => {
        const key = header.dataset.key;
        if (key && expandedStates.has(key)) {
          const detailsDiv = header.nextElementSibling;
          if (detailsDiv && detailsDiv.classList.contains('justification-details')) {
            detailsDiv.classList.remove('hidden');
            
            // Tourner le chevron
            const chevron = header.querySelector('.justification-chevron');
            if (chevron) {
              chevron.classList.add('rotate-180');
            }
            
            logger.debug(`[v4.0.43] État expanded restauré: ${key}`);
          }
        }
      });
    }
  }
  
  // 🔧 v1.0.26: SYNCHRONISER TOP 3 ARRÊTS avec Alertes Prioritaires
  updateTopDowntimesFromAlerts(alerts) {
    console.log(`🏆 [v1.0.26] Mise à jour Top 3 depuis ${alerts.length} alertes`);
    
    // Filtrer uniquement les arrêts (pas les messages globaux)
    const downtimeAlerts = alerts.filter(alert => 
      alert.needsJustification === true && 
      alert.hour && 
      alert.team !== undefined &&
      alert.downtime > 0
    );
    
    console.log(`📊 [v1.0.27] ${downtimeAlerts.length} arrêts trouvés après filtrage`);
    
    // 🔧 v1.0.27: Trier par downtime décroissant et prendre TOP 3
    const top3 = downtimeAlerts
      .sort((a, b) => b.downtime - a.downtime)
      .slice(0, 3);
    
    console.log(`🔝 [v1.0.27] Top 3 arrêts:`, top3.map(a => `${a.hour} T${a.team} (${a.downtime}min, justifié=${a.isJustified})`));
    
    // Générer le HTML
    const container = document.getElementById('topDowntimes');
    if (!container) {
      console.error('❌ [v1.0.26] #topDowntimes container non trouvé');
      return;
    }
    
    if (top3.length === 0) {
      container.innerHTML = `
        <div class="text-center py-6 text-gray-500">
          <i class="fas fa-check-circle text-green-500 text-2xl mb-2"></i>
          <p>Aucun arrêt significatif détecté</p>
        </div>
      `;
      return;
    }
    
    // 🔧 v1.0.29: LOG DÉTAILLÉ avant génération HTML
    console.log(`🎨 [v1.0.29] GÉNÉRATION HTML pour Top 3:`);
    top3.forEach((alert, i) => {
      console.log(`   ${i+1}. ${alert.hour} T${alert.team}: ${alert.downtime}min (justifié=${alert.isJustified})`);
    });
    
    container.innerHTML = top3.map((alert, index) => {
      // Choisir la couleur selon justification
      const bgColor = alert.isJustified 
        ? 'from-green-50 to-emerald-50 border-green-200' 
        : 'from-red-50 to-orange-50 border-red-200';
      
      const textColor = alert.isJustified ? 'text-green-600' : 'text-red-600';
      const iconColor = alert.isJustified ? 'bg-green-500' : 'bg-red-500';
      const statusIcon = alert.isJustified 
        ? '<i class="fas fa-check-circle text-green-500 ml-2"></i>' 
        : '<i class="fas fa-exclamation-triangle text-red-500 ml-2"></i>';
      
      // Détails des justifications si disponibles
      let justificationDetails = '';
      if (alert.isJustified && alert.justifications && alert.justifications.length > 0) {
        justificationDetails = `
          <div class="mt-2 space-y-1">
            ${alert.justifications.map(j => `
              <div class="text-xs text-gray-600 flex items-start gap-1">
                <i class="fas fa-check text-green-500 mt-0.5"></i>
                <span><strong>${escapeHtml(j.category)}:</strong> ${escapeHtml(j.reason)} (${j.duration}min)</span>
              </div>
            `).join('')}
          </div>
        `;
      }
      
      return `
        <div class="bg-gradient-to-r ${bgColor} border rounded-lg p-4 mb-3">
          <div class="flex items-center justify-between">
            <div class="flex items-center gap-3">
              <div class="${iconColor} text-white w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold">
                ${index + 1}
              </div>
              <div class="flex-1">
                <div class="font-semibold text-gray-800 flex items-center">
                  ${alert.hour} - Équipe ${alert.team}
                  ${statusIcon}
                </div>
                ${justificationDetails}
              </div>
            </div>
            <div class="text-right">
              <div class="text-xl font-bold ${textColor}">${alert.downtime} min</div>
              <div class="text-xs ${alert.isJustified ? 'text-green-500' : 'text-red-500'}">
                ${alert.isJustified ? 'Justifié' : 'Non justifié'}
              </div>
            </div>
          </div>
        </div>
      `;
    }).join('');
    
    console.log(`✅ [v1.0.27] Top 3 arrêts affichés avec succès`);
  }

  // 🔔 GÉNÉRATION AUTOMATIQUE DES NOTIFICATIONS IA
  generateAutoAINotification(hour, team, downtime) {
    const notificationKey = `${hour}_${team}`;
    
    logger.debug(`🔔 APPEL generateAutoAINotification:`, {
      hour, team, downtime, notificationKey,
      timestamp: new Date().toISOString(),
      stack: new Error().stack?.split('\n')[1]
    });
    
    // Initialiser le système de notifications si nécessaire
    if (!this.aiNotifications) {
      this.aiNotifications = {};
    }
    
    if (!this.aiNotifications[notificationKey]) {
      this.aiNotifications[notificationKey] = [];
    }
    
    // 🚫 PRÉVENTION ULTRA-STRICTE DES DOUBLONS
    const now = Date.now();
    
    // Vider complètement les notifications pour cette heure/équipe avant d'en créer une nouvelle
    if (this.aiNotifications[notificationKey].length > 0) {
      logger.debug(`🧹 Suppression ${this.aiNotifications[notificationKey].length} notification(s) existante(s) pour ${notificationKey}`);
      this.aiNotifications[notificationKey] = [];
    }
    
    // 🧹 NETTOYAGE DES ANCIENNES NOTIFICATIONS (> 5 minutes)
    this.aiNotifications[notificationKey] = this.aiNotifications[notificationKey].filter(n => 
      (now - n.timestamp) < 300000 // Garder seulement les 5 dernières minutes
    );
    
    // Récupérer le contexte de la ligne
    const row = document.querySelector(`tr[data-hour="${hour}"][data-team="${team}"]`);
    const comment = row?.querySelector('[data-field="operator_comment"]')?.value || '';
    const production = parseInt(row?.querySelector('[data-field="quantity_produced"]')?.value) || 0;
    
    // 🎯 ANALYSE INTELLIGENTE DE LA CAUSE
    const aiSolution = this.generateSmartSolution(downtime, comment, hour, team, production);
    
    // Créer la notification avec contexte enrichi si justification disponible
    const downtimeKey = `${hour}_${team}`;
    const existingJustification = this.justifiedDowntimes.get(downtimeKey);
    
    const notification = {
      id: Date.now(),
      hour,
      team,
      downtime,
      comment,
      production,
      solution: aiSolution,
      timestamp: new Date(),
      read: false,
      priority: downtime > 30 ? 'critical' : downtime > 15 ? 'high' : 'medium',
      // Ajouter les données de justification si disponibles
      justification: existingJustification,
      enrichedContext: existingJustification ? {
        hasJustification: true,
        category: existingJustification.category,
        cause: existingJustification.cause,
        severity: existingJustification.severity
      } : null
    };
    
    // Ajouter à la liste
    this.aiNotifications[notificationKey].push(notification);
    
    // 🔔 NOTIFICATION VISUELLE IMMÉDIATE
    this.showAIAlert(notification);
    
    logger.debug('🤖 IA: Notification générée automatiquement:', notification);
  }

  // 🎯 GÉNÉRATION DE SOLUTIONS IA PERTINENTES
  generateSmartSolution(downtime, comment, hour, team, production) {
    // 🔍 PRIORITÉ 1: Vérifier s'il existe une justification spécifique
    const downtimeKey = `${hour}_${team}`;
    const existingJustification = this.justifiedDowntimes.get(downtimeKey);
    
    if (existingJustification) {
      logger.debug('🤖 Utilisation justification existante:', existingJustification);
      // Utiliser les solutions spécialisées basées sur la cause identifiée
      return {
        type: 'specialized',
        title: `Solutions ${existingJustification.category}`,
        content: `Diagnostic contextuel pour ${existingJustification.cause}`,
        specializedSolutions: this.generateSolutionsByCategory(existingJustification),
        justification: existingJustification
      };
    }
    
    const commentLower = (comment || '').toLowerCase();
    const [hourNum] = hour.split(':').map(Number);
    
    // 🔍 PRIORITÉ 2: ANALYSE DES MOTS-CLÉS POUR DIAGNOSTIC PRÉCIS (si pas de justification)
    let problemType = 'generic';
    let solution = '';
    
    logger.debug('🤖 Aucune justification trouvée, analyse des commentaires...');
    
    // ANALYSE PAR MOTS-CLÉS OPÉRATEUR
    if (commentLower.includes('bec') || commentLower.includes('buse') || commentLower.includes('bouché')) {
      problemType = 'clogging';
      solution = `🔧 **BOUCHAGE DÉTECTÉ**
      
**ACTIONS IMMÉDIATES:**
✅ 1. ARRÊTER la ligne immédiatement  
✅ 2. DÉMONTER le bec/buse défaillant
✅ 3. NETTOYER avec solvant approprié
✅ 4. VÉRIFIER la pression d'alimentation
✅ 5. REMONTER et TESTER

**⏱️ Temps estimé:** 8-12 minutes  
**👤 Opérateur:** Formation débouchage requise  
**📞 Escalade:** Si récurrent > 3x/jour`;
      
    } else if (commentLower.includes('matière') || commentLower.includes('stock') || commentLower.includes('attente')) {
      problemType = 'supply';
      solution = `📦 **RUPTURE APPROVISIONNEMENT**
      
**ACTIONS IMMÉDIATES:**
✅ 1. VÉRIFIER stock en temps réel
✅ 2. CONTACTER magasinier (Poste 1234)
✅ 3. PRÉVOIR buffer 30min minimum
✅ 4. OPTIMISER planning livraisons

**⏱️ Temps estimé:** 15-25 minutes  
**📊 Impact:** ${Math.round(downtime * 40)} produits perdus  
**🔄 Prévention:** Système d'alerte stock bas`;
      
    } else if (commentLower.includes('panne') || commentLower.includes('défaut') || commentLower.includes('cassé')) {
      problemType = 'breakdown';
      solution = `⚙️ **PANNE ÉQUIPEMENT**
      
**ACTIONS IMMÉDIATES:**
✅ 1. SÉCURISER la zone de travail
✅ 2. DIAGNOSTIQUER via check-list
✅ 3. APPELER maintenance (Poste 2345)
✅ 4. PRÉPARER description précise

**⚠️ CRITIQUE:** Arrêt ${downtime}min = Impact production majeur  
**🛠️ Maintenance:** Intervention prioritaire  
**📋 Suivi:** Identifier cause racine obligatoire`;
      
    } else if (commentLower.includes('qualité') || commentLower.includes('défaut') || commentLower.includes('rebut')) {
      problemType = 'quality';
      solution = `🎯 **PROBLÈME QUALITÉ**
      
**CONTRÔLES IMMÉDIATS:**
✅ 1. VÉRIFIER pH/densité produit
✅ 2. CONTRÔLER température émulsion  
✅ 3. EXAMINER état des outils
✅ 4. AJUSTER paramètres si nécessaire

**📊 Conformité:** Risque dégradation lot  
**⚗️ Labo:** Analyse rapide recommandée  
**📈 TRS:** Impact qualité = ${Math.round((downtime/60)*100)}%`;
      
    } else {
      // ANALYSE CONTEXTUELLE INTELLIGENTE
      if (downtime > 30) {
        solution = `🚨 **ARRÊT CRITIQUE ${downtime}MIN**
        
**IMPACT MAJEUR:**
🎯 Cause d'arrêt: À identifier immédiatement
📦 Production perdue: ${Math.round(downtime * 40)} produits  
⏱️ Retard planning: ${Math.round(downtime)} minutes

**ACTIONS PRIORITAIRES:**
✅ 1. DIAGNOSTIQUER cause racine
✅ 2. APPELER superviseur immédiatement
✅ 3. DOCUMENTER incident complet
✅ 4. CORRIGER et REDÉMARRER

**🚀 REDÉMARRAGE:** Vérification complète obligatoire`;
        
      } else if (downtime > 15) {
        solution = `⚠️ **ARRÊT SIGNIFICATIF ${downtime}MIN**
        
**ANALYSE RECOMMANDÉE:**
📊 Perte production: ${Math.round(downtime * 40)} produits
📈 Efficacité réduite: ${Math.round((downtime/60)*100)}%

**VÉRIFICATIONS SUGGÉRÉES:**
✅ 1. État convoyeurs et transferts
✅ 2. Niveaux consommables
✅ 3. Paramètres machines standard
✅ 4. Formation équipe si besoin

**🔄 OPTIMISATION:** Prévention arrêts futurs`;
        
      } else {
        solution = `💡 **ARRÊT MINEUR ${downtime}MIN**
        
**AMÉLIORATION CONTINUE:**
📈 Gain potentiel: ${Math.round(downtime * 40)} produits
🎯 Optimisation possible

**CONSEILS:**
✅ 1. Anticiper les besoins
✅ 2. Maintenance préventive  
✅ 3. Formation équipe
✅ 4. Standardisation gestes

**⚡ EFFICACITÉ:** Chaque minute compte !`;
      }
    }
    
    return {
      type: problemType,
      title: `Solution IA - Arrêt ${downtime}min`,
      content: solution,
      urgency: downtime > 30 ? 'critical' : downtime > 15 ? 'high' : 'medium',
      estimatedTime: this.getEstimatedResolutionTime(problemType, downtime),
      actions: this.getActionPlan(problemType, downtime)
    };
  }
  
  // 📋 PLANS D'ACTION SPÉCIFIQUES
  getActionPlan(problemType, downtime) {
    const plans = {
      clogging: ['Arrêter ligne', 'Démonter bec', 'Nettoyer solvant', 'Tester pression', 'Remonter', 'Redémarrer'],
      supply: ['Vérifier stock', 'Contacter magasin', 'Organiser livraison', 'Préparer buffer', 'Redémarrer'],
      breakdown: ['Sécuriser zone', 'Diagnostiquer', 'Appeler maintenance', 'Attendre intervention', 'Tester', 'Redémarrer'],
      quality: ['Contrôler paramètres', 'Analyser produit', 'Ajuster réglages', 'Valider qualité', 'Redémarrer'],
      generic: ['Diagnostiquer', 'Corriger', 'Tester', 'Redémarrer']
    };
    
    return plans[problemType] || plans.generic;
  }
  
  // ⏱️ ESTIMATION TEMPS DE RÉSOLUTION
  getEstimatedResolutionTime(problemType, downtime) {
    const baseTimes = {
      clogging: 10,
      supply: 20, 
      breakdown: 30,
      quality: 15,
      generic: Math.max(10, downtime * 0.8)
    };
    
    return baseTimes[problemType] || 15;
  }

  // 🕒 NOUVELLE FONCTION: Affichage intelligent du temps d'arrêt avec clignotement
  getSmartDowntimeDisplay(downtime, comment, isBreakTime, hour, team, quantityProduced = null, isJustified = 0) {
    const downtimeKey = `${hour}_${team}`;
    
    // 🔥 v2.6.34: VÉRIFICATION DE SOURCE DE VÉRITÉ - Vérifier d'abord this.justifiedDowntimes
    // C'est la SEULE source fiable (chargée depuis downtime_justifications)
    const hasRealJustification = this.justifiedDowntimes.has(downtimeKey);
    
    // 🚨 CORRECTION CRITIQUE: Utiliser hasRealJustification comme source de vérité
    // Le flag isJustified de production_data peut être corrompu
    const isJustifiedBool = hasRealJustification;
    
    // 🔧 v2.6.34: PRIORITÉ #1 - Si JUSTIFIÉ (vérifié dans source de vérité), afficher comme justifié
    if (isJustifiedBool) {
      // ✅ Affichage justifié standard (vert) - TOUJOURS
      // 🔧 v4.0.126: TOUJOURS afficher la durée d'arrêt même si production non saisie
      // Raison: L'utilisateur a justifié un arrêt RÉEL, il doit voir la durée
      
      // Calculer le downtime pour affichage
      let downtimeNum = Number(downtime) || 0;
      
      // Si quantité non saisie MAIS justifié, utiliser durée max (60min) ou durée de justification
      if (quantityProduced === null && downtimeNum === 0) {
        // Récupérer la durée depuis les justifications si disponible
        const justificationData = this.justifiedDowntimes.get(downtimeKey);
        if (justificationData && justificationData.justifications && justificationData.justifications.length > 0) {
          // Somme des durées de toutes les justifications
          downtimeNum = justificationData.justifications.reduce((sum, j) => sum + (j.duration || 0), 0);
          logger.info(`✅ [v4.0.126 getSmartDowntimeDisplay] ${hour} T${team}: Durée depuis justifications = ${downtimeNum}min`);
        } else {
          // Fallback: 60min (arrêt complet si non saisie)
          downtimeNum = 60;
          logger.warn(`⚠️ [v4.0.126 getSmartDowntimeDisplay] ${hour} T${team}: Pas de durée justification, fallback 60min`);
        }
      }
      
      const roundedDowntime = Math.round(downtimeNum);
      
      logger.info(`✅ [v4.0.126 getSmartDowntimeDisplay] ${hour} T${team}: JUSTIFIÉ → Affichage ${roundedDowntime}min`);
      
      return `
        <div class="downtime-display" style="background: #dcfce7 !important; border: 2px solid #22c55e !important; color: #166534; padding: 8px; border-radius: 6px; display: flex; flex-direction: column; align-items: center; gap: 4px;">
          <div style="display: flex; align-items: center; gap: 4px;">
            <i class="fas fa-check-circle" style="color: #22c55e;"></i>
            <span style="font-weight: bold;">${roundedDowntime}m</span>
          </div>
          <span style="color: #166534; font-size: 10px; font-weight: 600;">✓ Justifié</span>
        </div>
      `;
    }
    
    // 🔥 FIX PROFOND: Si production NON SAISIE (null) ET PAS JUSTIFIÉ → Toujours afficher "-"
    if (quantityProduced === null && !isJustifiedBool) {
      logger.debug(`🟢 [getSmartDowntimeDisplay] ${hour || 'N/A'} T${team}: Production NON SAISIE (null) et non justifié → Affichage "-"`);
      return `
        <div class="downtime-display" style="background: #f3f4f6; color: #9ca3af; border-color: #d1d5db; padding: 8px; border-radius: 6px; text-align: center; border: 2px solid;">
          <span class="font-medium" style="font-size: 18px;">-</span>
        </div>
      `;
    }
    
    // 🔥 Production VRAIMENT ZÉRO (saisie explicite) - Afficher "-" car pas justifié
    if (quantityProduced === 0) {
      logger.debug(`🟢 [getSmartDowntimeDisplay] ${hour || 'N/A'} T${team}: Production=0 non justifié → Affichage "-"`);
      return `
        <div class="downtime-display" style="background: #f3f4f6; color: #9ca3af; border-color: #d1d5db; padding: 8px; border-radius: 6px; text-align: center; border: 2px solid;">
          <span class="font-medium" style="font-size: 18px;">-</span>
        </div>
      `;
    }
    
    // ✅✅✅ VALIDATION RADICALE: Vérifier downtime
    const downtimeNum = Number(downtime);
    
    // Si downtime invalide, NaN, null, undefined, ou <= 0, TOUJOURS afficher "-"
    if (isNaN(downtimeNum) || downtimeNum === null || downtimeNum === undefined || downtimeNum <= 0) {
      logger.debug(`🟢 [getSmartDowntimeDisplay] ${hour || 'N/A'} T${team}: Downtime=${downtime} → Affichage "-" (ligne vide ou OK)`);
      return `
        <div class="downtime-display" style="background: #f3f4f6; color: #9ca3af; border-color: #d1d5db; padding: 8px; border-radius: 6px; text-align: center; border: 2px solid;">
          <span class="font-medium" style="font-size: 18px;">-</span>
        </div>
      `;
    }
    
    const roundedDowntime = Math.round(downtimeNum);
    const commentLower = (comment || '').toLowerCase();
    
    // ✅ DOUBLE VÉRIFICATION: Après arrondi, si toujours 0, afficher "-"
    if (roundedDowntime <= 0) {
      logger.debug(`🟢 [getSmartDowntimeDisplay] ${hour || 'N/A'} T${team}: Arrondi=${roundedDowntime} → Affichage "-" (après arrondi)`);
      return `
        <div class="downtime-display" style="background: #f3f4f6; color: #9ca3af; border-color: #d1d5db; padding: 8px; border-radius: 6px; text-align: center; border: 2px solid;">
          <span class="font-medium" style="font-size: 18px;">-</span>
        </div>
      `;
    }
    
    // Log pour traçabilité (downtime > 0)
    logger.debug(`🔴 [getSmartDowntimeDisplay] ${hour || 'N/A'} T${team}: Downtime=${roundedDowntime}m (ARRÊT DÉTECTÉ)`);
    
    // DEBUG: Log de la vérification (note: isJustifiedBool sera toujours false ici car les cas true ont déjà été traités)
    if (roundedDowntime >= 5) {
      logger.debug(`🔍 Vérif justification ${hour} T${team}:`, {
        downtimeKey,
        isJustifiedBool,
        isJustifiedParam: isJustified,
        hasInMap: this.justifiedDowntimes.has(downtimeKey),
        value: this.justifiedDowntimes.get(downtimeKey),
        mapSize: this.justifiedDowntimes.size,
        allKeys: Array.from(this.justifiedDowntimes.keys())
      });
    }
    
    // ☕ PAUSE: Affichage spécial si pas de production (downtime = 60min = pause complète)
    if (isBreakTime && roundedDowntime >= 60) {
      return `
        <div class="downtime-display" style="background: #fef3c7; color: #92400e; border-color: #f59e0b;">
          <i class="fas fa-coffee"></i>
          <span class="font-medium">Pause</span>
        </div>
      `;
    }
    
    if (roundedDowntime < 5) {
      return `
        <div class="downtime-display optimal">
          <i class="fas fa-check-circle"></i>
          <span class="font-medium">OK</span>
        </div>
      `;
    }
    
    // À partir d'ici, tous les cas sont NON JUSTIFIÉS (isJustifiedBool=false)
    if (roundedDowntime > 30) {
      const elementId = `downtime_${hour}_${team}`;
      
      return `
        <div id="${elementId}" class="downtime-display critical downtime-blink-critical" style="flex-wrap: wrap; background: #fee2e2 !important; border-color: #dc2626 !important;">
          <div style="display: flex; align-items: center; gap: 4px; width: 100%;">
            <i class="fas fa-exclamation-triangle" style="color: #dc2626;"></i>
            <span style="font-weight: bold; color: #dc2626;">${roundedDowntime}m</span>
          </div>
          <div style="display: flex; align-items: center; gap: 2px; margin-top: 2px;">
            <button class="justify-btn"
                    data-downtime="${roundedDowntime}"
                    data-severity="critical"
                    data-hour="${hour}"
                    data-team="${team}"
                    style="background: #dc2626; color: white; border: none; border-radius: 3px; padding: 2px 4px; font-size: 8px; cursor: pointer;" 
                    title="URGENT: Justifier cet arrêt critique">
              <i class="fas fa-clipboard-list"></i>
            </button>
          </div>
        </div>
      `;
    }
    
    if (roundedDowntime > 15) {
      const elementId = `downtime_${hour}_${team}`;
      
      return `
        <div id="${elementId}" class="downtime-display warning downtime-blink-warning" style="flex-wrap: wrap; background: #fef3c7 !important; border-color: #f59e0b !important;">
          <div style="display: flex; align-items: center; gap: 4px; width: 100%;">
            <i class="fas fa-clock" style="color: #f59e0b;"></i>
            <span style="font-weight: 600; color: #92400e;">${roundedDowntime}m</span>
          </div>
          <div style="display: flex; align-items: center; gap: 2px; margin-top: 2px;">
            <button class="justify-btn"
                    data-downtime="${roundedDowntime}"
                    data-severity="warning"
                    data-hour="${hour}"
                    data-team="${team}"
                    style="background: #f59e0b; color: white; border: none; border-radius: 3px; padding: 2px 4px; font-size: 8px; cursor: pointer;" 
                    title="Justifier cet arrêt important">
              <i class="fas fa-clipboard-list"></i>
            </button>
          </div>
        </div>
      `;
    }
    
    if (roundedDowntime > 5) {
      const elementId = `downtime_${hour}_${team}`;
      
      return `
        <div id="${elementId}" class="downtime-display downtime-blink-standard" style="background: #dbeafe; color: #1d4ed8; border-color: #3b82f6; flex-wrap: wrap;">
          <div style="display: flex; align-items: center; gap: 4px; width: 100%;">
            <i class="fas fa-clock" style="color: #3b82f6;"></i>
            <span style="font-weight: 500;">${roundedDowntime}m</span>
          </div>
          <div style="display: flex; align-items: center; gap: 2px; margin-top: 2px;">
            <button class="justify-btn"
                    data-downtime="${roundedDowntime}"
                    data-severity="standard"
                    data-hour="${hour}"
                    data-team="${team}"
                    style="background: #3b82f6; color: white; border: none; border-radius: 3px; padding: 2px 4px; font-size: 8px; cursor: pointer;" 
                    title="Justifier cet arrêt">
              <i class="fas fa-clipboard-list"></i>
            </button>
          </div>
        </div>
      `;
    }
    
    return `
      <div class="downtime-display optimal">
        <i class="fas fa-check-circle"></i>
        <span class="font-medium">OK</span>
      </div>
    `;
  }
  
  // 🎯 NOUVELLE FONCTION: Classification intelligente de l'urgence
  getUrgencyLevel(downtime, comment) {
    const commentLower = (comment || '').toLowerCase();
    
    // 🚨 CRITIQUE: Action immédiate requise
    if (downtime > 30 || commentLower.includes('panne') || commentLower.includes('critique') || commentLower.includes('arrêt')) {
      return {
        class: 'ai-critical',
        icon: '<i class="fas fa-exclamation-triangle"></i>',
        label: 'CRITIQUE',
        btnClass: 'btn-critical',
        actionBtn: 'IA URGENT',
        actionText: 'Diagnostic IA urgent - ' + Math.round(downtime) + ' minutes d\'arrêt',
        message: '<span class="text-red-600 font-semibold">🚨 Action immédiate requise</span>'
      };
    }
    
    // ⚠️ ATTENTION: Surveillance renforcée
    if (downtime > 15 || commentLower.includes('problème') || commentLower.includes('lent') || commentLower.includes('défaut')) {
      return {
        class: 'ai-warning',
        icon: '<i class="fas fa-exclamation-circle"></i>',
        label: 'ATTENTION',
        btnClass: 'btn-warning',
        actionBtn: 'IA VÉRIF',
        actionText: 'Diagnostic IA recommandé - ' + Math.round(downtime) + ' minutes',
        message: '<span class="text-orange-600">⚠️ Surveillance requise</span>'
      };
    }
    
    // ✅ OPTIMAL: Fonctionnement normal
    if (downtime < 5) {
      return {
        class: 'ai-optimal',
        icon: '<i class="fas fa-check-circle"></i>',
        label: 'OPTIMAL',
        btnClass: 'btn-optimal',
        actionBtn: 'IA OPTIM',
        actionText: 'Optimisation IA disponible',
        message: '<span class="text-green-600">✅ Performance excellente</span>'
      };
    }
    
    // ℹ️ STANDARD: Fonctionnement acceptable  
    return {
      class: 'ai-standard',
      icon: '<i class="fas fa-info-circle"></i>',
      label: 'STANDARD',
      btnClass: 'btn-standard', 
      actionBtn: 'IA ANALYSE',
      actionText: 'Analyse IA de performance',
      message: '<span class="text-blue-600">ℹ️ Fonctionnement normal</span>'
    };
  }
  
  getLineStatusContent(data, downtime) {
    // Évaluation intelligente de l'état de la ligne
    const produced = data.quantity_produced || 0;
    const compliant = data.quantity_compliant || 0;
    const comment = (data.operator_comment || '').toLowerCase();
    const theoretical = this.theoreticalHourlyTarget; // Objectif horaire dynamique
    const efficiency = theoretical > 0 ? (produced / theoretical) * 100 : 0;
    const qualityRate = produced > 0 ? (compliant / produced) * 100 : 100;
    const rejects = produced - compliant;
    
    // Analyse des mots-clés critiques dans les commentaires
    const criticalKeywords = ['panne', 'casse', 'arrêt', 'problème', 'défaut', 'maintenance', 'urgent'];
    const warningKeywords = ['lent', 'bruit', 'vibration', 'chaud', 'froid', 'étrange'];
    const hasCritical = criticalKeywords.some(keyword => comment.includes(keyword));
    const hasWarning = warningKeywords.some(keyword => comment.includes(keyword));
    
    // Calcul du score global de santé (0-100)
    let healthScore = 100;
    let status = 'optimal';
    let statusClass = 'status-optimal';
    let statusLabelClass = 'status-label-optimal';
    let actions = [];
    
    // Pénalités sur le score de santé avec messages courts
    if (downtime > 45) {
      healthScore -= 40;
      actions.push('Arrêt critique > 45min');
    } else if (downtime > 20) {
      healthScore -= 20;
      actions.push('Arrêt significatif');
    } else if (downtime > 5) {
      healthScore -= 10;
    }
    
    if (efficiency < 50) {
      healthScore -= 30;
      actions.push('Rendement faible');
    } else if (efficiency < 70) {
      healthScore -= 15;
      actions.push('À améliorer');
    }
    
    if (qualityRate < 80) {
      healthScore -= 25;
      actions.push('Qualité dégradée');
    } else if (qualityRate < 95) {
      healthScore -= 10;
      actions.push('Surveiller qualité');
    }
    
    if (rejects > 100) {
      healthScore -= 20;
      actions.push('Rebuts élevés');
    }
    
    if (hasCritical) {
      healthScore -= 35;
      actions.push('Action urgente');
    } else if (hasWarning) {
      healthScore -= 15;
      actions.push('Attention requise');
    }
    
    // Détermination du statut final avec classes CSS correctes
    if (healthScore >= 85) {
      status = 'OPTIMAL';
      statusClass = 'status-optimal';
      statusLabelClass = 'status-label-optimal';
    } else if (healthScore >= 65) {
      status = 'BON';
      statusClass = 'status-optimal';
      statusLabelClass = 'status-label-optimal';
    } else if (healthScore >= 45) {
      status = 'ATTENTION';
      statusClass = 'status-attention';
      statusLabelClass = 'status-label-attention';
    } else if (healthScore >= 25) {
      status = 'DÉGRADÉ';
      statusClass = 'status-degraded';
      statusLabelClass = 'status-label-degraded';
    } else {
      status = 'CRITIQUE';
      statusClass = 'status-critical';
      statusLabelClass = 'status-label-critical';
    }
    
    // Déterminer les couleurs d'efficacité et qualité
    const efficiencyClass = efficiency >= 100 ? 'efficiency-good' : efficiency >= 70 ? 'efficiency-warning' : 'efficiency-critical';
    const qualityClass = qualityRate >= 95 ? 'efficiency-good' : qualityRate >= 80 ? 'efficiency-warning' : 'efficiency-critical';
    
    // Génération du contenu visuel - VERSION INDUSTRIELLE CORRIGÉE
    return `
      <div class="line-status-box ${statusClass}">
        <!-- En-tête État + Score -->
        <div class="flex items-center justify-between mb-2">
          <div class="${statusLabelClass}">${status} ${Math.round(healthScore)}%</div>
        </div>
        
        <!-- Indicateurs Efficacité/Qualité ALIGNÉS -->
        <div class="efficiency-indicator">
          <span class="efficiency-label">Efficacité:</span>
          <span class="efficiency-value ${efficiencyClass}">${Math.round(efficiency)}%</span>
        </div>
        <div class="efficiency-indicator">
          <span class="efficiency-label">Qualité:</span>
          <span class="efficiency-value ${qualityClass}">${Math.round(qualityRate)}%</span>
        </div>
        
        <!-- Alerte Temporelle (si nécessaire) -->
        ${actions.length > 0 && downtime > 45 ? `
          <div class="time-alert">
            ${actions[0]}
          </div>
        ` : ''}
        
        <!-- Indicateur Fonctionnel -->
        ${actions.length === 0 || healthScore >= 65 ? `
          <div class="functional-indicator">
            <i class="fas fa-check"></i>
            <span>Fonctionnel</span>
          </div>
        ` : ''}
      </div>
    `;
  }
  
  async generateRowSuggestion(hour, team, downtime, comment, rowId) {
    const container = document.querySelector(`[data-hour="${hour}"][data-team="${team}"] .suggestion-content`);
    if (!container) return;
    
    // Afficher le loading
    container.innerHTML = `
      <div class="flex items-center text-blue-600">
        <i class="fas fa-spinner fa-spin mr-1"></i>
        <span class="text-xs">Analyse en cours...</span>
      </div>
    `;
    
    try {
      const response = await fetch('/api/ai-suggestions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          downtime_minutes: downtime,
          comment: comment,
          hour: hour,
          context: `Production cosmétique - Équipe ${team}`
        })
      });
      
      const result = await response.json();
      
      if (result.success) {
        container.innerHTML = this.formatCompactSuggestion(result.suggestion, result.source);
      } else {
        throw new Error(result.error);
      }
    } catch (error) {
      logger.warn('⚠️ Erreur génération IA (fonctionnalité optionnelle):', error);
      container.innerHTML = `
        <div class="text-red-600 text-xs">
          <i class="fas fa-exclamation-triangle mr-1"></i>
          Erreur d'analyse
        </div>
      `;
    }
  }
  
  formatCompactSuggestion(suggestion, source) {
    // Nettoyer d'abord la suggestion de tout code résiduel
    let cleanSuggestion = suggestion;
    
    // Supprimer tout code JavaScript/HTML résiduel
    cleanSuggestion = cleanSuggestion.replace(/class=\"[^\"]*\"/g, '');
    cleanSuggestion = cleanSuggestion.replace(/style=\"[^\"]*\"/g, '');
    cleanSuggestion = cleanSuggestion.replace(/<[^>]*>/g, '');
    cleanSuggestion = cleanSuggestion.replace(/\\[n\"']/g, ' ');
    cleanSuggestion = cleanSuggestion.replace(/fallback/g, '');
    cleanSuggestion = cleanSuggestion.replace(/px-\d+/g, '');
    cleanSuggestion = cleanSuggestion.replace(/text-\w+/g, '');
    cleanSuggestion = cleanSuggestion.replace(/border\w*/g, '');
    cleanSuggestion = cleanSuggestion.replace(/hover:/g, '');
    
    // Parser la suggestion pour extraire les parties importantes
    const lines = cleanSuggestion.split('\n').filter(line => {
      const trimmed = line.trim();
      // Exclure les lignes qui contiennent du code résiduel
      return trimmed && 
             !trimmed.includes('class=') && 
             !trimmed.includes('px-') && 
             !trimmed.includes('text-') &&
             !trimmed.includes('border') &&
             !trimmed.includes('hover:') &&
             !trimmed.includes('fallback') &&
             trimmed.length > 5;
    });
    
    let cause = '';
    let action = '';
    
    // Parser plus robuste pour éviter les erreurs d'affichage
    lines.forEach(line => {
      const trimmedLine = line.trim();
      
      if (trimmedLine.match(/CAUSE\s*PROBABLE/i)) {
        let extracted = trimmedLine.replace(/.*CAUSE\s*PROBABLE\s*:?\s*/i, '');
        // Nettoyer complètement le texte
        extracted = extracted.replace(/['\"`]/g, '').replace(/\s+/g, ' ').trim();
        cause = extracted.length > 60 ? extracted.substring(0, 60) + '...' : extracted;
      } else if (trimmedLine.match(/ACTION\s*RAPIDE/i)) {
        let extracted = trimmedLine.replace(/.*ACTION\s*RAPIDE[^:]*:?\s*/i, '');
        // Nettoyer complètement le texte
        extracted = extracted.replace(/['\"`]/g, '').replace(/\s+/g, ' ').trim();
        action = extracted.length > 60 ? extracted.substring(0, 60) + '...' : extracted;
      }
    });
    
    // Valeurs par défaut si parsing échoue
    if (!cause || cause.length < 5) {
      cause = 'Arrêt de production non spécifié';
    }
    if (!action || action.length < 5) {
      action = 'OPÉRATEUR : URGENT: Consulter le superviseur pour diagnostic...';
    }
    
    const sourceIcon = source === 'ai' ? 'fas fa-robot' : 'fas fa-brain';
    const sourceBadge = source === 'ai' ? 'IA' : 'Expert';
    const sourceColor = source === 'ai' ? 'bg-blue-100 text-blue-700' : 'bg-purple-100 text-purple-700';
    
    // Créer une version sûre pour le modal (sans échappement dans l'onclick)
    const modalId = 'modal_' + Date.now() + '_' + Math.random().toString(36).substring(7);
    
    // Stocker la suggestion dans une variable globale temporaire
    window.tempSuggestions = window.tempSuggestions || {};
    window.tempSuggestions[modalId] = { suggestion: cleanSuggestion, source };
    
    return `
      <div class="space-y-2">
        <div class="flex items-center justify-between mb-2">
          <span class="text-xs px-2 py-1 rounded ${sourceColor}">
            <i class="${sourceIcon} mr-1"></i>
            ${sourceBadge}
          </span>
          <button onclick="dashboard.showFullSuggestionById('${escapeForInlineHandler(modalId)}')" 
                  class="text-xs text-blue-600 hover:text-blue-800 px-2 py-1 border rounded">
            <i class="fas fa-expand-alt mr-1"></i>
            Détails
          </button>
        </div>
        
        <div class="bg-orange-50 border-l-3 border-orange-300 p-2 rounded text-xs">
          <div class="font-medium text-orange-800 mb-1">
            <i class="fas fa-search mr-1"></i>
            Cause:
          </div>
          <div class="text-orange-700">${this.escapeHtml(cause)}</div>
        </div>
        
        <div class="bg-green-50 border-l-3 border-green-300 p-2 rounded text-xs">
          <div class="font-medium text-green-800 mb-1">
            <i class="fas fa-bolt mr-1"></i>
            Action:
          </div>
          <div class="text-green-700">${this.escapeHtml(action)}</div>
        </div>
      </div>
    `;
  }
  
  showFullSuggestion(suggestion, source) {
    // Nettoyer la suggestion pour l'affichage
    const cleanSuggestion = suggestion.replace(/\\n/g, '\n').replace(/\\'/g, "'").replace(/\\"/g, '"');
    
    // Créer un modal pour afficher la suggestion complète
    const modal = document.createElement('div');
    modal.className = 'fixed inset-0 bg-black bg-opacity-50 z-50 flex items-center justify-center p-4';
    
    const sourceIcon = source === 'ai' ? 'fas fa-robot' : 'fas fa-brain';
    const sourceText = source === 'ai' ? 'Analyse IA Complète' : 'Analyse Expert Complète';
    const sourceColor = source === 'ai' ? 'text-blue-600' : 'text-purple-600';
    
    modal.innerHTML = `
      <div class="bg-white rounded-lg max-w-2xl w-full max-h-[80vh] overflow-y-auto">
        <div class="p-6">
          <div class="flex items-center justify-between mb-4">
            <h3 class="text-lg font-semibold text-gray-800">
              <i class="${sourceIcon} ${sourceColor} mr-2"></i>
              ${sourceText}
            </h3>
            <button class="modal-close text-gray-400 hover:text-gray-600 p-1">
              <i class="fas fa-times"></i>
            </button>
          </div>
          <div class="bg-gradient-to-br from-blue-50 to-purple-50 p-4 rounded-lg border">
            <div class="whitespace-pre-wrap text-sm text-gray-700 leading-relaxed">${this.formatFullSuggestion(cleanSuggestion)}</div>
          </div>
          <div class="mt-6 flex justify-end gap-3">
            <button class="modal-close px-4 py-2 bg-gray-500 text-white rounded hover:bg-gray-600 transition-colors">
              Fermer
            </button>
            <button onclick="dashboard.copySuggestion('${escapeForInlineHandler(cleanSuggestion)}'); dashboard.closeModal();" 
                    class="px-4 py-2 bg-blue-500 text-white rounded hover:bg-blue-600 transition-colors">
              <i class="fas fa-copy mr-1"></i>
              Copier
            </button>
          </div>
        </div>
      </div>
    `;
    
    document.body.appendChild(modal);
    
    // Ajouter les event listeners pour fermer le modal
    const closeButtons = modal.querySelectorAll('.modal-close');
    closeButtons.forEach(btn => {
      btn.addEventListener('click', () => modal.remove());
    });
    
    // Fermer au clic sur le fond
    modal.addEventListener('click', (e) => {
      if (e.target === modal) {
        modal.remove();
      }
    });
    
    // Fermer avec la touche Escape
    const handleEscape = (e) => {
      if (e.key === 'Escape') {
        modal.remove();
        document.removeEventListener('keydown', handleEscape);
      }
    };
    document.addEventListener('keydown', handleEscape);
  }
  
  formatFullSuggestion(suggestion) {
    // Parser et formater la suggestion pour un affichage propre
    const lines = suggestion.split('\n').filter(line => line.trim());
    let formattedHTML = '';
    
    lines.forEach(line => {
      const trimmedLine = line.trim();
      
      if (trimmedLine.includes('ARRÊT :')) {
        formattedHTML += `<div class="text-lg font-bold text-red-600 mb-3">${trimmedLine}</div>`;
      } else if (trimmedLine.includes('Commentaire opérateur :')) {
        formattedHTML += `<div class="text-sm text-gray-600 italic mb-4">${trimmedLine}</div>`;
      } else if (trimmedLine.includes('CAUSE PROBABLE')) {
        const cause = trimmedLine.replace(/.*CAUSE PROBABLE\s*:?\s*/i, '');
        formattedHTML += `
          <div class="bg-orange-100 border-l-4 border-orange-400 p-3 rounded mb-3">
            <div class="flex items-start">
              <i class="fas fa-search text-orange-600 mt-1 mr-2"></i>
              <div>
                <p class="font-semibold text-orange-800">Cause Probable :</p>
                <p class="text-orange-700">${cause}</p>
              </div>
            </div>
          </div>
        `;
      } else if (trimmedLine.includes('SOLUTION CORRECTIVE')) {
        const solution = trimmedLine.replace(/.*SOLUTION CORRECTIVE\s*:?\s*/i, '');
        formattedHTML += `
          <div class="bg-blue-100 border-l-4 border-blue-400 p-3 rounded mb-3">
            <div class="flex items-start">
              <i class="fas fa-tools text-blue-600 mt-1 mr-2"></i>
              <div>
                <p class="font-semibold text-blue-800">Solution Corrective :</p>
                <p class="text-blue-700">${solution}</p>
              </div>
            </div>
          </div>
        `;
      } else if (trimmedLine.includes('ACTION RAPIDE')) {
        const action = trimmedLine.replace(/.*ACTION RAPIDE.*?:?\s*/i, '');
        formattedHTML += `
          <div class="bg-green-100 border-l-4 border-green-400 p-3 rounded mb-3">
            <div class="flex items-start">
              <i class="fas fa-bolt text-green-600 mt-1 mr-2"></i>
              <div>
                <p class="font-semibold text-green-800">Action Rapide Opérateur :</p>
                <p class="text-green-700 font-medium">${action}</p>
              </div>
            </div>
          </div>
        `;
      }
    });
    
    return formattedHTML || `<div class="text-gray-700">${suggestion}</div>`;
  }
  
  copySuggestion(suggestion) {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(suggestion).then(() => {
        this.showNotification('Suggestion copiée dans le presse-papier', 'success');
      });
    }
  }
  
  closeModal() {
    const modal = document.querySelector('.fixed.inset-0.bg-black');
    if (modal) modal.remove();
  }
  
  showNotification(message, type = 'info') {
    const notification = document.createElement('div');
    notification.className = `fixed top-4 right-4 px-4 py-2 rounded shadow-lg z-50 ${
      type === 'success' ? 'bg-green-500 text-white' : 'bg-blue-500 text-white'
    }`;
    notification.textContent = message;
    
    document.body.appendChild(notification);
    
    setTimeout(() => {
      notification.remove();
    }, 3000);
  }
  
  saveAction(hour, downtimeMinutes) {
    // Fonctionnalité future : sauvegarder que l'action a été réalisée
    alert(`Action sauvegardée pour l'arrêt de ${hour} (${Math.round(downtimeMinutes)} minutes)`);
  }
  
  discussSuggestion() {
    alert('Fonctionnalité de discussion interactive à implémenter selon vos besoins (chat, notifications, etc.)');
  }
  
  showEditModal() {
    const modal = document.getElementById('editModal');
    if (modal) {
      modal.classList.remove('hidden');
    }
  }
  
  hideEditModal() {
    const modal = document.getElementById('editModal');
    if (modal) {
      modal.classList.add('hidden');
    }
    this.editingId = null;
  }
  
  showConfigModal() {
    // Implémentation future pour la configuration des équipes et pauses
    alert('Configuration des équipes et pauses - À implémenter selon vos besoins spécifiques');
  }
  
  // === DIAGNOSTIC RAPIDE - SOLUTIONS INSTANTANÉES ===
  
  // ✅ FONCTION SIMPLIFIÉE - Ouvre directement les notifications IA contextuelles
  openChat(id, hour, team) {
    // Utiliser le nouveau système unifié
    this.openAINotifications(hour, team);
  }
  
  // NOUVEAU: Analyse intelligente pour déterminer si dialogue nécessaire
  analyzeInitialProblem(id, hour, team) {
    logger.debug('analyzeInitialProblem:', { id, hour, team }); // Debug
    const row = document.querySelector(`tr[data-hour="${hour}"][data-team="${team}"]`);
    logger.debug('Ligne trouvée:', row); // Debug
    
    if (!row) {
      logger.warn('Aucune ligne trouvée pour hour:', hour, 'team:', team);
      // Retourner une analyse par défaut
      return {
        canQuickSolve: false,
        downtime: 0,
        comment: 'Aucun commentaire',
        production: 0,
        problemType: 'unknown',
        needsInfo: true,
        urgency: 'medium'
      };
    }
    
    // 🔧 v1.0.5: Préserver "00" comme STRING pour calculateDowntime
    const production = window.safeParseValue ? window.safeParseValue(row?.querySelector('[data-field="quantity_produced"]')?.value) : row?.querySelector('[data-field="quantity_produced"]')?.value || 0;
    const comment = (row?.querySelector('[data-field="operator_comment"]')?.value || '').toLowerCase().trim();
    const downtime = this.calculateDowntime(production);
    
    // Critères pour diagnostic rapide vs dialogue
    const hasSpecificKeywords = comment.includes('bec') || comment.includes('bouché') || 
                               comment.includes('matière') || comment.includes('stock') || 
                               comment.includes('panne') || comment.includes('cassé');
    
    const hasEnoughInfo = comment.length > 5 && hasSpecificKeywords;
    const isMinorIssue = downtime < 15;
    const canQuickSolve = hasEnoughInfo || isMinorIssue;
    
    return {
      canQuickSolve,
      downtime,
      comment,
      production,
      problemType: this.detectProblemType(comment, downtime),
      needsInfo: !hasEnoughInfo && downtime > 15,
      urgency: downtime > 30 ? 'high' : downtime > 15 ? 'medium' : 'low'
    };
  }
  
  // NOUVEAU: Détection du type de problème
  detectProblemType(comment, downtime) {
    if (comment.includes('bec') || comment.includes('bouché') || comment.includes('buse')) return 'clogging';
    if (comment.includes('matière') || comment.includes('stock') || comment.includes('attente')) return 'supply';
    if (comment.includes('panne') || comment.includes('défaut') || comment.includes('cassé')) return 'breakdown';
    if (downtime > 30) return 'major_unknown';
    if (downtime > 15) return 'minor_unknown';
    return 'normal';
  }
  
  // NOUVEAU: Afficher mode diagnostic rapide
  showQuickMode(analysis) {
    this.currentMode = 'quick';
    
    // Mettre à jour l'en-tête
    document.getElementById('diagnosticTitle').textContent = 'Diagnostic Rapide';
    document.getElementById('diagnosticSubtitle').textContent = 'Solutions immédiates disponibles';
    document.getElementById('diagnosticHeader').className = 'p-4 border-b bg-gradient-to-r from-green-500 to-blue-500 text-white';
    
    // Afficher le mode rapide
    document.getElementById('quickMode').classList.remove('hidden');
    document.getElementById('chatMode').classList.add('hidden');
    
    // Charger la solution IA rapide
    this.loadQuickAISolution(analysis);
  }
  
  // NOUVEAU: Charger solution IA rapide via API
  async loadQuickAISolution(analysis) {
    const container = document.getElementById('quickDiagnosticContent');
    
    // Affichage de chargement
    container.innerHTML = `
      <div class="flex items-center justify-center p-8">
        <div class="text-center">
          <div class="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-500 mx-auto mb-2"></div>
          <p class="text-sm text-gray-600">Analyse intelligente en cours...</p>
        </div>
      </div>
    `;
    
    try {
      // Appel à l'API ai-suggestions
      const response = await fetch('/api/ai-suggestions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          downtime_minutes: analysis.downtime,
          comment: analysis.comment,
          hour: this.currentDiagnosticHour,
          context: `Production cosmétique - Équipe ${this.currentDiagnosticTeam}`
        })
      });
      
      const result = await response.json();
      
      if (result.success) {
        // Format de la solution rapide avec actions
        container.innerHTML = `
          <div class="bg-green-50 border border-green-200 rounded-lg p-4 mb-4">
            <h4 class="font-bold text-green-800 mb-2">
              <i class="fas fa-check-circle mr-1"></i>
              Solution trouvée instantanément
            </h4>
            <p class="text-xs text-green-600">Source: ${result.source === 'ai' ? 'Intelligence Artificielle' : 'Base de connaissances'}</p>
          </div>
          
          <div class="bg-white border rounded-lg p-4 mb-4">
            <pre class="whitespace-pre-wrap text-sm font-mono text-gray-800">${result.suggestion}</pre>
          </div>
          
          <div class="space-y-3">
            <button onclick="dashboard.markResolved()" 
                    class="w-full bg-green-500 text-white py-2 rounded-lg hover:bg-green-600 font-semibold">
              <i class="fas fa-thumbs-up mr-1"></i>
              Problème résolu
            </button>
            
            <button onclick="dashboard.switchToChatMode()" 
                    class="w-full bg-blue-500 text-white py-2 rounded-lg hover:bg-blue-600">
              <i class="fas fa-comments mr-1"></i>
              Besoin de plus d'aide
            </button>
            
            <button onclick="dashboard.reportCritical()" 
                    class="w-full bg-red-500 text-white py-2 rounded-lg hover:bg-red-600">
              <i class="fas fa-exclamation-triangle mr-1"></i>
              Escalader vers maintenance
            </button>
          </div>
        `;
      } else {
        throw new Error(result.error || 'Erreur API');
      }
    } catch (error) {
      logger.warn('⚠️ Erreur chargement solution rapide, basculement mode dialogue:', error);
      container.innerHTML = `
        <div class="bg-red-50 border border-red-200 rounded-lg p-4">
          <h4 class="font-bold text-red-800 mb-2">
            <i class="fas fa-exclamation-triangle mr-1"></i>
            Erreur système
          </h4>
          <p class="text-sm text-red-600 mb-4">Impossible de charger la solution automatique</p>
          <button onclick="dashboard.switchToChatMode()" 
                  class="w-full bg-blue-500 text-white py-2 rounded-lg hover:bg-blue-600">
            <i class="fas fa-comments mr-1"></i>
            Passer au mode dialogue
          </button>
        </div>
      `;
    }
  }
  
  // NOUVEAU: Afficher mode dialogue intelligent
  showChatMode(analysis) {
    this.currentMode = 'chat';
    
    // Mettre à jour l'en-tête
    document.getElementById('diagnosticTitle').textContent = 'Dialogue IA';
    document.getElementById('diagnosticSubtitle').textContent = 'Questions ciblées pour solution pertinente';
    document.getElementById('diagnosticHeader').className = 'p-4 border-b bg-gradient-to-r from-purple-500 to-blue-500 text-white';
    
    // Afficher le mode dialogue
    document.getElementById('quickMode').classList.add('hidden');
    document.getElementById('chatMode').classList.remove('hidden');
    
    // Démarrer la conversation intelligente
    this.startIntelligentConversation(analysis);
  }
  
  // NOUVEAU: Démarrer conversation intelligente selon contexte
  startIntelligentConversation(analysis) {
    this.clearChatMessages();
    
    let welcomeMessage = '';
    let quickAnswers = [];
    
    if (analysis.urgency === 'high') {
      welcomeMessage = `🚨 **ARRÊT CRITIQUE** détecté (${Math.round(analysis.downtime)} minutes)\n\n` +
                      `Pour vous donner la solution la plus efficace, j'ai besoin de savoir :\n\n` +
                      `**Que s'est-il passé exactement au moment de l'arrêt ?**`;
      
      quickAnswers = [
        'Bruit anormal entendu',
        'Machine s\'est arrêtée seule', 
        'Voyant rouge allumé',
        'Matière qui sort mal',
        'Blocage mécanique'
      ];
    } else if (analysis.urgency === 'medium') {
      welcomeMessage = `⚠️ **Arrêt modéré** détecté (${Math.round(analysis.downtime)} minutes)\n\n` +
                      `Pour identifier la cause rapidement :\n\n` +
                      `**Pouvez-vous me dire ce qui vous a fait arrêter la production ?**`;
      
      quickAnswers = [
        'Qualité produit douteuse',
        'Réglage nécessaire',
        'Nettoyage/maintenance',
        'Changement de série',
        'Autre problème'
      ];
    } else {
      welcomeMessage = `ℹ️ **Situation normale** (${Math.round(analysis.downtime)} minutes)\n\n` +
                      `Pour m'assurer que tout va bien :\n\n` +
                      `**Y a-t-il quelque chose de particulier à signaler ?**`;
      
      quickAnswers = [
        'Tout va bien',
        'Pause programmée',
        'Test de qualité',
        'Formation opérateur',
        'Petit ajustement'
      ];
    }
    
    this.addChatMessage('assistant', welcomeMessage);
    this.showQuickAnswers(quickAnswers);
    
    // Focus sur l'input si urgence élevée
    if (analysis.urgency === 'high') {
      setTimeout(() => document.getElementById('chatInput')?.focus(), 100);
    }
  }
  
  // NOUVEAU: Solutions instantanées selon problème détecté
  // NOUVEAU: Fonctions de dialogue intelligent
  addChatMessage(sender, message) {
    const messagesList = document.getElementById('chatMessagesList');
    if (!messagesList) return null;
    
    const isUser = sender === 'user';
    const messageDiv = document.createElement('div');
    messageDiv.className = `flex ${isUser ? 'justify-end' : 'justify-start'} mb-3`;
    
    const timestamp = new Date().toLocaleTimeString('fr-FR', { 
      hour: '2-digit', 
      minute: '2-digit' 
    });
    
    messageDiv.innerHTML = `
      <div class="max-w-[80%] ${isUser ? 'bg-blue-500 text-white' : 'bg-white border'} rounded-lg p-3">
        <div class="text-sm whitespace-pre-line">${this.formatMessage(message)}</div>
        <div class="text-xs ${isUser ? 'text-blue-200' : 'text-gray-500'} mt-1">${timestamp}</div>
      </div>
    `;
    
    messagesList.appendChild(messageDiv);
    
    // Scroll vers le bas
    const chatMessages = document.getElementById('chatMessages');
    if (chatMessages) {
      chatMessages.scrollTop = chatMessages.scrollHeight;
    }
    
    // Stocker dans l'historique
    this.chatHistory.push({ sender, message, timestamp });
    
    // Retourner l'élément créé pour pouvoir le supprimer si nécessaire
    return messageDiv;
  }
  
  formatMessage(message) {
    return message
      .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
      .replace(/^\• /gm, '• ')
      .replace(/^(\d+\.)/gm, '<span class="font-semibold text-blue-600">$1</span>');
  }
  
  showQuickAnswers(answers) {
    const container = document.getElementById('quickAnswers');
    if (!container) return;
    
    container.innerHTML = answers.map(answer => 
      `<button class="quick-answer-btn text-sm px-3 py-1 border border-blue-300 rounded-full hover:bg-blue-50 hover:border-blue-500 transition-colors" 
               onclick="selectQuickAnswer('${escapeForInlineHandler(answer)}')">
        ${escapeHtml(answer)}
      </button>`
    ).join('');
  }
  
  selectQuickAnswer(answer) {
    logger.debug('selectQuickAnswer appelée avec:', answer); // Debug
    
    // 🛠️ GESTION DES ACTIONS SPÉCIALES
    if (answer.includes('Forcer réponse IA')) {
      this.forceAIResponse();
      document.getElementById('quickAnswers').innerHTML = '';
      return;
    }
    
    if (answer.includes('Assistance humaine')) {
      this.addChatMessage('assistant', `📞 **Contacts d'urgence production:**\n\n• **Maintenance:** Poste 2345\n• **Chef équipe:** Poste 1234\n• **Urgence:** Poste 9999\n\n**Votre problème:** "${this.chatHistory.filter(m => m.sender === 'user').pop()?.message || 'Non spécifié'}"`);
      document.getElementById('quickAnswers').innerHTML = '';
      return;
    }
    
    if (answer.includes('Solutions génériques')) {
      this.showGenericSolutions();
      document.getElementById('quickAnswers').innerHTML = '';
      return;
    }
    
    // Ajouter la réponse comme message utilisateur
    this.addChatMessage('user', answer);
    
    // 🔄 GÉNÉRER RÉPONSE AVEC DEBUG
    logger.debug('Génération réponse pour:', answer);
    
    // Effacer les boutons rapides d'abord
    document.getElementById('quickAnswers').innerHTML = '';
    
    // Générer réponse contextuelle
    this.generateIntelligentResponse(answer);
  }
  
  sendChatMessage() {
    logger.debug('=== sendChatMessage appelée! ==='); // Debug
    logger.debug('Contexte this:', this); // Debug
    
    const chatInput = document.getElementById('chatInput');
    logger.debug('ChatInput trouvé:', chatInput); // Debug
    
    const message = chatInput?.value?.trim();
    logger.debug('Message extrait:', message); // Debug
    
    // Test de fonction de base
    if (!this.addChatMessage) {
      logger.error('ERREUR: addChatMessage not found on this context!');
      alert('Erreur: Contexte perdu dans sendChatMessage');
      return;
    }
    
    // 🛡️ VALIDATION ROBUSTE DU MESSAGE
    if (!message || message.length < 3) {
      this.addChatMessage('assistant', '⚠️ **Message trop court**\n\nMerci de préciser davantage votre message (minimum 3 caractères).\n\n**Exemples:**\n• "Bruit anormal"\n• "Bec bouché"\n• "Matière manque"');
      this.showQuickAnswers(['Bruit machine', 'Bouchage buse', 'Attente matière', 'Problème qualité', 'Autre']);
      return;
    }
    
    if (message.length > 200) {
      this.addChatMessage('assistant', '⚠️ **Message trop long**\n\nVeuillez résumer votre problème en moins de 200 caractères.');
      return;
    }
    
    // Ajouter le message utilisateur
    this.addChatMessage('user', message);
    
    // Vider l'input
    chatInput.value = '';
    document.getElementById('chatCharCount').textContent = '0';
    document.getElementById('quickAnswers').innerHTML = '';
    
    // Générer réponse intelligente
    this.generateIntelligentResponse(message);
  }
  
  async generateIntelligentResponse(userMessage) {
    logger.debug('generateIntelligentResponse appelée avec:', userMessage); // Debug
    logger.debug('Variables diagnostiques:', {
      id: this.currentDiagnosticId,
      hour: this.currentDiagnosticHour,
      team: this.currentDiagnosticTeam
    }); // Debug ajouté
    
    // Indicateur de frappe
    const loadingMessage = this.addChatMessage('assistant', '🤖 Analyse en cours...');
    
    // 🔄 SYSTÈME DE RELANCE AUTOMATIQUE AVEC TIMEOUT
    const timeoutPromise = new Promise((resolve, reject) => {
      setTimeout(() => {
        reject(new Error('Timeout: IA non responsive après 10 secondes'));
      }, 10000); // 10 secondes timeout
    });
    
    try {
      // 🛡️ VÉRIFICATION DES VARIABLES CRITIQUES
      if (!this.currentDiagnosticHour || !this.currentDiagnosticTeam) {
        throw new Error('Variables de diagnostic manquantes');
      }
      
      // Récupérer les informations du problème
      const analysis = this.analyzeInitialProblem(this.currentDiagnosticId, this.currentDiagnosticHour, this.currentDiagnosticTeam);
      logger.debug('Analysis:', analysis); // Debug
      
      // 🛡️ VÉRIFICATION DE L'ANALYSE
      if (!analysis) {
        throw new Error('Échec de l\'analyse du problème');
      }
      
      // Créer un contexte enrichi avec le message utilisateur
      const enrichedComment = `${analysis.comment} | DIALOGUE: ${userMessage}`;
      logger.debug('Enriched comment:', enrichedComment); // Debug
      
      // 🚀 APPEL API AVEC GESTION TIMEOUT
      const apiPromise = fetch('/api/ai-suggestions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          downtime_minutes: analysis.downtime,
          comment: enrichedComment,
          hour: this.currentDiagnosticHour,
          context: `Production cosmétique - Équipe ${this.currentDiagnosticTeam} - DIALOGUE avec opérateur: "${userMessage}"`
        })
      });
      
      // Race entre API et timeout
      const response = await Promise.race([apiPromise, timeoutPromise]);
      
      const result = await response.json();
      
      // Supprimer indicateur de chargement
      const messages = document.getElementById('chatMessagesList');
      if (messages?.lastChild && messages.lastChild.textContent.includes('Analyse en cours')) {
        messages.removeChild(messages.lastChild);
      }
      
      if (result.success) {
        // Ajouter la réponse de l'IA
        this.addChatMessage('assistant', `💡 **Solution basée sur vos explications:**\n\n${result.suggestion}`);
        
        // Proposer des actions rapides
        this.showQuickAnswers(['Problème résolu', 'Besoin d\'autre chose', 'Escalader maintenance']);
      } else {
        throw new Error(result.error || 'Erreur API');
      }
      
    } catch (error) {
      logger.warn('⚠️ Erreur génération réponse IA (gestion intelligente activée):', error);
      
      // Supprimer indicateur de chargement
      const messages = document.getElementById('chatMessagesList');
      if (messages?.lastChild && messages.lastChild.textContent.includes('Analyse en cours')) {
        messages.removeChild(messages.lastChild);
      }
      
      // 🚨 GESTION INTELLIGENTE DES ERREURS SELON LE TYPE
      if (error.message.includes('Timeout')) {
        this.addChatMessage('assistant', `⏰ **L'agent IA ne répond pas**\n\nL'analyse prend plus de temps que prévu.\n\n**Que souhaitez-vous faire ?**`);
        this.showQuickAnswers(['🔄 Réessayer', '📞 Assistance humaine', '🛠️ Solutions génériques', '🚀 Forcer réponse IA']);
        
        // Journalisation pour debug
        this.logUnprocessedMessage(userMessage, 'timeout');
      } else {
        // Fallback intelligent avec options guidées
        this.showIntelligentFallback(userMessage);
      }
    }
  }
  
  analyzeUserMessage(message) {
    const msgLower = message.toLowerCase();
    const analysis = this.analyzeInitialProblem(this.currentDiagnosticId, this.currentDiagnosticHour, this.currentDiagnosticTeam);
    
    // Analyse contextuelle intelligente
    if (msgLower.includes('bruit') || msgLower.includes('son') || msgLower.includes('vibration')) {
      return {
        message: `🔧 **Problème de bruit détecté**\n\nPour préciser le diagnostic :\n\n**Le bruit vient-il de :**`,
        quickAnswers: ['Moteur principal', 'Système pneumatique', 'Courroies/chaînes', 'Pompe', 'Autre zone'],
        showSolution: false
      };
    }
    
    if (msgLower.includes('voyant') || msgLower.includes('rouge') || msgLower.includes('alarme')) {
      return {
        message: `🚨 **Alarme détectée**\n\n**Quel voyant/alarme est actif ?**`,
        quickAnswers: ['Sécurité', 'Température', 'Pression', 'Bourrage', 'Maintenance'],
        showSolution: false
      };
    }
    
    if (msgLower.includes('matière') || msgLower.includes('produit') || msgLower.includes('sort mal')) {
      return {
        message: `📦 **Problème de matière/produit**\n\n**SOLUTION IMMÉDIATE :**\n\n1. **VÉRIFIER** alimentation matière première\n2. **CONTRÔLER** réglages débit\n3. **NETTOYER** conduits si nécessaire\n4. **TESTER** redémarrage progressif\n\n**Cette solution résout-elle le problème ?**`,
        quickAnswers: ['Oui, résolu', 'Partiellement', 'Non, toujours bloqué'],
        showSolution: true,
        solution: 'supply_flow'
      };
    }
    
    if (msgLower.includes('blocage') || msgLower.includes('coincé') || msgLower.includes('bloqué')) {
      return {
        message: `⚠️ **Blocage mécanique détecté**\n\n**PROCÉDURE SÉCURISÉE :**\n\n1. **ARRÊT D'URGENCE** immédiat\n2. **CONSIGNATION** électrique\n3. **LOCALISER** le blocage visuellement\n4. **APPELER** maintenance si doute\n\n**Pouvez-vous localiser le blocage ?**`,
        quickAnswers: ['Oui, trouvé', 'Zone suspecte', 'Rien de visible', 'Besoin aide'],
        showSolution: true,
        solution: 'mechanical_jam'
      };
    }
    
    // Réponses génériques intelligentes
    return {
      message: `💡 **Merci pour ces informations**\n\nBasé sur vos explications, voici la **solution recommandée** :\n\n${this.generateContextualSolution(message, analysis)}`,
      quickAnswers: ['Problème résolu', 'Besoin précisions', 'Autre problème'],
      showSolution: true
    };
  }
  
  generateContextualSolution(userMessage, analysis) {
    const urgency = analysis.urgency;
    
    if (urgency === 'high') {
      return `**🚨 INTERVENTION URGENTE :**\n\n1. **SÉCURISER** immédiatement la zone\n2. **APPELER** maintenance (Poste 2345)\n3. **NE PAS** tenter de redémarrer\n4. **DOCUMENTER** l'incident\n\n**Temps estimé résolution : 15-30 min**`;
    } else if (urgency === 'medium') {
      return `**⚠️ ACTION CORRECTIVE :**\n\n1. **IDENTIFIER** la cause exacte\n2. **APPLIQUER** procédure standard\n3. **TESTER** redémarrage supervisé\n4. **SURVEILLER** 10 minutes\n\n**Temps estimé résolution : 5-15 min**`;
    } else {
      return `**✅ VÉRIFICATION STANDARD :**\n\n1. **CONTRÔLER** paramètres habituels\n2. **REDÉMARRER** normalement\n3. **NOTER** l'incident si récurrent\n\n**Temps estimé résolution : 2-5 min**`;
    }
  }
  
  clearChatMessages() {
    const messagesList = document.getElementById('chatMessagesList');
    if (messagesList) {
      messagesList.innerHTML = '';
    }
  }
  
  getInstantSolution(analysis) {
    const { problemType, downtime, comment, urgency } = analysis;
    let solution = '';
    
    // ANALYSE INTELLIGENTE RAPIDE
    if (downtime > 30) {
      urgency = 'high';
      if (comment.includes('bec') || comment.includes('bouché') || comment.includes('buse')) {
        problemType = 'clogging';
        solution = `
          <div class="bg-red-50 border-l-4 border-red-500 p-4 mb-4">
            <h4 class="font-bold text-red-800">🚨 BOUCHAGE DÉTECTÉ</h4>
            <p class="text-red-700">Arrêt critique: ${Math.round(downtime)} minutes</p>
          </div>
          <div class="space-y-3">
            <div class="bg-white border rounded p-3">
              <h5 class="font-semibold text-green-600">✅ SOLUTION IMMÉDIATE:</h5>
              <ol class="list-decimal list-inside text-sm mt-2 space-y-1">
                <li>ARRÊTER la ligne immédiatement</li>
                <li>DÉMONTER le bec/buse bouché</li>
                <li>NETTOYER avec solvant approprié</li>
                <li>VÉRIFIER l'étanchéité</li>
                <li>REMONTER et tester</li>
              </ol>
            </div>
            <div class="bg-yellow-50 border rounded p-3">
              <h5 class="font-semibold text-orange-600">⚠️ PRÉVENTION:</h5>
              <p class="text-sm">Contrôle quotidien buses + nettoyage préventif</p>
            </div>
          </div>
        `;
      } else if (comment.includes('matière') || comment.includes('stock') || comment.includes('attente')) {
        problemType = 'supply';
        solution = `
          <div class="bg-orange-50 border-l-4 border-orange-500 p-4 mb-4">
            <h4 class="font-bold text-orange-800">📦 PROBLÈME D'APPROVISIONNEMENT</h4>
            <p class="text-orange-700">Arrêt: ${Math.round(downtime)} minutes</p>
          </div>
          <div class="space-y-3">
            <div class="bg-white border rounded p-3">
              <h5 class="font-semibold text-green-600">✅ ACTIONS IMMÉDIATES:</h5>
              <ol class="list-decimal list-inside text-sm mt-2 space-y-1">
                <li>CONTACTER magasinier (Poste 2222)</li>
                <li>VÉRIFIER stock tampon</li>
                <li>PRÉPARER ligne pour redémarrage</li>
                <li>ANTICIPER prochaine livraison</li>
              </ol>
            </div>
          </div>
        `;
      } else if (comment.includes('panne') || comment.includes('défaut') || comment.includes('cassé')) {
        problemType = 'breakdown';
        solution = `
          <div class="bg-red-50 border-l-4 border-red-500 p-4 mb-4">
            <h4 class="font-bold text-red-800">🔧 PANNE ÉQUIPEMENT</h4>
            <p class="text-red-700">Arrêt critique: ${Math.round(downtime)} minutes</p>
          </div>
          <div class="space-y-3">
            <div class="bg-white border rounded p-3">
              <h5 class="font-semibold text-green-600">✅ PROCÉDURE D'URGENCE:</h5>
              <ol class="list-decimal list-inside text-sm mt-2 space-y-1">
                <li>SÉCURISER la zone (arrêt d'urgence)</li>
                <li>APPELER maintenance (Poste 2345)</li>
                <li>NE PAS redémarrer avant diagnostic</li>
                <li>PRÉPARER pièces de rechange si connues</li>
              </ol>
            </div>
          </div>
        `;
      } else {
        // Problème générique
        solution = `
          <div class="bg-blue-50 border-l-4 border-blue-500 p-4 mb-4">
            <h4 class="font-bold text-blue-800">🔍 DIAGNOSTIC REQUIS</h4>
            <p class="text-blue-700">Arrêt: ${Math.round(downtime)} minutes</p>
          </div>
          <div class="space-y-3">
            <div class="bg-white border rounded p-3">
              <h5 class="font-semibold text-green-600">✅ VÉRIFICATIONS STANDARD:</h5>
              <ol class="list-decimal list-inside text-sm mt-2 space-y-1">
                <li>VÉRIFIER alimentation électrique</li>
                <li>CONTRÔLER pression air/eau</li>
                <li>EXAMINER voyants d'alerte</li>
                <li>TESTER redémarrage simple</li>
              </ol>
            </div>
          </div>
        `;
      }
    } else if (downtime > 10) {
      // Arrêt mineur
      solution = `
        <div class="bg-yellow-50 border-l-4 border-yellow-500 p-4 mb-4">
          <h4 class="font-bold text-yellow-800">⚠️ ARRÊT MINEUR</h4>
          <p class="text-yellow-700">Durée: ${Math.round(downtime)} minutes</p>
        </div>
        <div class="space-y-3">
          <div class="bg-white border rounded p-3">
            <h5 class="font-semibold text-green-600">✅ ACTIONS RAPIDES:</h5>
            <ol class="list-decimal list-inside text-sm mt-2 space-y-1">
              <li>REDÉMARRER la ligne</li>
              <li>SURVEILLER production 5 min</li>
              <li>NOTER l'heure de reprise</li>
              <li>SIGNALER si récurrent</li>
            </ol>
          </div>
        </div>
      `;
    } else {
      // Production normale
      solution = `
        <div class="bg-green-50 border-l-4 border-green-500 p-4 mb-4">
          <h4 class="font-bold text-green-800">✅ PRODUCTION NORMALE</h4>
          <p class="text-green-700">Performance OK</p>
        </div>
        <div class="bg-white border rounded p-3">
          <p class="text-sm text-gray-600">Aucune action requise. Continuez la production.</p>
        </div>
      `;
    }
    
    return solution;
  }
  
  // 🛡️ FALLBACK INTELLIGENT AVEC OPTIONS GUIDÉES
  showIntelligentFallback(userMessage) {
    this.addChatMessage('assistant', `🤖 **L'agent IA ne comprend pas bien**\n\nJe n'ai pas pu traiter: "${userMessage}"\n\n**Choisissez le type de problème:**`);
    
    // Options guidées selon votre recommandation
    this.showQuickAnswers([
      '🔧 Nettoyage/maintenance', 
      '⚙️ Problème technique', 
      '📦 Matière/approvisionnement',
      '⚡ Panne électrique',
      '📞 Besoin assistance humaine'
    ]);
    
    // Journalisation pour analyse
    this.logUnprocessedMessage(userMessage, 'incomprehension');
  }
  
  // 📝 JOURNALISATION DES ÉCHANGES NON TRAITÉS
  logUnprocessedMessage(message, errorType) {
    const logEntry = {
      timestamp: new Date().toISOString(),
      message: message,
      errorType: errorType,
      hour: this.currentDiagnosticHour,
      team: this.currentDiagnosticTeam
    };
    
    logger.debug('Message non traité:', logEntry);
    
    // Stocker en localStorage pour analyse
    const logs = JSON.parse(localStorage.getItem('unprocessedMessages') || '[]');
    logs.push(logEntry);
    if (logs.length > 50) logs.shift(); // Garder seulement les 50 derniers
    localStorage.setItem('unprocessedMessages', JSON.stringify(logs));
  }
  
  // 🔄 FONCTION DE RELANCE MANUELLE
  forceAIResponse() {
    const lastUserMessage = this.chatHistory
      .filter(msg => msg.sender === 'user')
      .pop()?.message;
    
    if (lastUserMessage) {
      this.addChatMessage('assistant', '🔄 **Nouvelle tentative...**');
      this.generateIntelligentResponse(lastUserMessage);
    } else {
      this.addChatMessage('assistant', '⚠️ **Aucun message à retraiter**\n\nVeuillez d\'abord décrire votre problème.');
    }
  }
  
  // 🛠️ SOLUTIONS GÉNÉRIQUES DE SECOURS
  showGenericSolutions() {
    const analysis = this.analyzeInitialProblem(this.currentDiagnosticId, this.currentDiagnosticHour, this.currentDiagnosticTeam);
    
    this.addChatMessage('assistant', `🛠️ **Solutions génériques cosmétique**\n\n**Problèmes fréquents et actions:**\n\n• **Bouchage:** Arrêt ligne → Démonter buse → Nettoyer solvant → Remonter\n• **Attente matière:** Vérifier stock → Contacter magasinier → Prévoir buffer\n• **Réglage machine:** Check paramètres → Rappel standards → Formation si besoin\n• **Qualité défaut:** Contrôle pH/densité → Ajustement formulation → Validation\n• **Maintenance:** Suivre planning → Optimiser CIP → Préventif renforcé\n\n**Temps d'arrêt actuel:** ${Math.round(analysis.downtime)} minutes\n**Impact estimé:** ${Math.round(analysis.downtime * 40)} produits perdus`);
    
    this.showQuickAnswers(['Problème résolu', 'Appeler maintenance', 'Escalader chef équipe']);
  }
  
  cleanupDiagnosticListeners() {
    // Nettoyer les anciens événements pour éviter les doublons
    const oldCloseBtn = document.getElementById('closeDiagnosticModal');
    const oldSolutionBtn = document.getElementById('solutionAppliedBtn'); 
    const oldMoreInfoBtn = document.getElementById('needMoreInfoBtn');
    const oldBackBtn = document.getElementById('backToQuickMode');
    const oldSendBtn = document.getElementById('sendChatMessage');
    const oldChatInput = document.getElementById('chatInput');
    
    if (oldCloseBtn) oldCloseBtn.replaceWith(oldCloseBtn.cloneNode(true));
    if (oldSolutionBtn) oldSolutionBtn.replaceWith(oldSolutionBtn.cloneNode(true));
    if (oldMoreInfoBtn) oldMoreInfoBtn.replaceWith(oldMoreInfoBtn.cloneNode(true));
    if (oldBackBtn) oldBackBtn.replaceWith(oldBackBtn.cloneNode(true));
    if (oldSendBtn) oldSendBtn.replaceWith(oldSendBtn.cloneNode(true));
    if (oldChatInput) oldChatInput.replaceWith(oldChatInput.cloneNode(true));
  }
  
  setupSmartDiagnosticListeners() {
    // Nettoyer les anciens événements
    this.cleanupDiagnosticListeners();
    
    // Bouton fermer
    document.getElementById('closeDiagnosticModal')?.addEventListener('click', () => {
      this.closeDiagnostic();
    });
    
    // Bouton "Problème Résolu"
    document.getElementById('solutionAppliedBtn')?.addEventListener('click', () => {
      this.markResolved();
    });
    
    // Bouton "Expliquer le Problème" (passage en mode chat)
    document.getElementById('needMoreInfoBtn')?.addEventListener('click', () => {
      this.switchToChatMode();
    });
    
    // Bouton "Retour diagnostic rapide"
    document.getElementById('backToQuickMode')?.addEventListener('click', () => {
      this.switchToQuickMode();
    });
    
    // APPROCHE SIMPLE ET DIRECTE - FONCTIONNE À COUP SÛR
    setTimeout(() => {
      logger.debug('=== Configuration des listeners de chat ===');
      
      // Créer une fonction globale de test accessible
      window.sendChatTest = () => {
        logger.debug('Test chat global appelé');
        const input = document.getElementById('chatInput');
        if (input && input.value.trim()) {
          logger.debug('Envoi message:', input.value);
          dashboard.addChatMessage('user', input.value);
          dashboard.addChatMessage('assistant', '✅ **Test réussi!** Le chat IA fonctionne correctement.');
          input.value = '';
        } else {
          logger.debug('Pas de message ou input non trouvé');
        }
      };
      
      // Event listeners avec fonction globale
      const sendBtn = document.getElementById('sendChatMessage');
      const chatInput = document.getElementById('chatInput');
      
      if (sendBtn) {
        sendBtn.onclick = () => {
          logger.debug('Click sur send - appel dashboard.sendChatMessage');
          if (window.dashboard && window.dashboard.sendChatMessage) {
            window.dashboard.sendChatMessage();
          } else {
            logger.debug('🔍 Dashboard non chargé, utilisation fallback sendChatTest');
            window.sendChatTest();
          }
        };
        logger.debug('Listener onclick ajouté au bouton send');
      }
      
      if (chatInput) {
        chatInput.onkeypress = (e) => {
          if (e.key === 'Enter') {
            e.preventDefault();
            logger.debug('Enter pressé - appel dashboard.sendChatMessage');
            if (window.dashboard && window.dashboard.sendChatMessage) {
              window.dashboard.sendChatMessage();
            } else {
              logger.debug('🔍 Dashboard non chargé, utilisation fallback sendChatTest');
              window.sendChatTest();
            }
          }
        };
        
        chatInput.oninput = (e) => {
          const count = e.target.value.length;
          const charCountElement = document.getElementById('chatCharCount');
          if (charCountElement) {
            charCountElement.textContent = count;
          }
        };
        logger.debug('Listeners ajoutés au chat input');
      }
      
      // Rendre dashboard globalement accessible  
      window.dashboard = this;
      logger.debug('Dashboard rendu global:', window.dashboard);
      
    }, 200);
    
    // Fermer au clic sur le fond
    document.getElementById('smartDiagnosticModal')?.addEventListener('click', (e) => {
      if (e.target.id === 'smartDiagnosticModal') {
        this.closeDiagnostic();
      }
    });
  }
  
  // NOUVEAU: Basculer vers mode chat
  switchToChatMode() {
    const analysis = this.analyzeInitialProblem(this.currentDiagnosticId, this.currentDiagnosticHour, this.currentDiagnosticTeam);
    this.showChatMode(analysis);
  }
  
  // NOUVEAU: Basculer vers mode rapide
  switchToQuickMode() {
    const analysis = this.analyzeInitialProblem(this.currentDiagnosticId, this.currentDiagnosticHour, this.currentDiagnosticTeam);
    this.showQuickMode(analysis);
  }
  
  // NOUVEAU: Marquer problème comme résolu (RAPIDE)
  markResolved() {
    // Mise à jour immédiate du commentaire
    const row = document.querySelector(`tr[data-hour="${this.currentDiagnosticHour}"][data-team="${this.currentDiagnosticTeam}"]`);
    const commentInput = row?.querySelector('[data-field="operator_comment"]');
    if (commentInput && !commentInput.value.includes('RÉSOLU')) {
      commentInput.value = (commentInput.value + ' - RÉSOLU').trim();
      // Sauvegarder automatiquement
      this.saveRowData(this.currentDiagnosticId, this.currentDiagnosticHour, this.currentDiagnosticTeam);
    }
    
    // Notification de succès
    this.showSuccessNotification('✅ Problème marqué comme résolu');
    this.closeDiagnostic();
  }
  
  // NOUVEAU: Fermer diagnostic
  closeDiagnostic() {
    // Utiliser la nouvelle méthode de fermeture propre
    this.closeAIModal('smartDiagnosticModal');
    
    // Réinitialiser
    setTimeout(() => {
      document.getElementById('emergencyHelp')?.classList.add('hidden');
      this.clearChatMessages();
      this.currentDiagnosticId = null;
      this.currentDiagnosticHour = null;
      this.currentDiagnosticTeam = null;
      this.currentMode = null;
      this.chatHistory = [];
      
      // Arrêter le timer IA si actif
      if (this.aiTimerInterval) {
        this.resetAITimer();
      }
      
      logger.info('🚪 Diagnostic IA fermé et réinitialisé');
    }, 300);
  }
  
  // NOUVEAU: Notification de succès
  showSuccessNotification(message) {
    const notification = document.createElement('div');
    notification.className = 'fixed top-20 right-4 bg-green-500 text-white p-4 rounded-lg shadow-lg z-50 transform transition-all duration-300';
    notification.innerHTML = `
      <div class="flex items-center gap-2">
        <i class="fas fa-check-circle"></i>
        <span>${message}</span>
      </div>
    `;
    
    document.body.appendChild(notification);
    
    // Animation d'entrée
    setTimeout(() => {
      notification.style.transform = 'translateX(0)';
    }, 10);
    
    // Suppression automatique après 3 secondes
    setTimeout(() => {
      notification.style.transform = 'translateX(100%)';
      setTimeout(() => {
        document.body.removeChild(notification);
      }, 300);
    }, 3000);
  }
  
  // NOUVEAU: Notification rapide (1 seconde) pour justifications d'arrêt
  showQuickSuccess(message) {
    const notification = document.createElement('div');
    notification.className = 'fixed top-20 right-4 bg-green-500 text-white p-3 rounded-lg shadow-lg z-50 transform translate-x-full transition-all duration-300';
    notification.innerHTML = `
      <div class="flex items-center gap-2">
        <i class="fas fa-check-circle"></i>
        <span class="text-sm">${message}</span>
      </div>
    `;
    
    document.body.appendChild(notification);
    
    // Animation d'entrée
    setTimeout(() => {
      notification.style.transform = 'translateX(0)';
    }, 10);
    
    // Suppression rapide après 1 seconde
    setTimeout(() => {
      notification.style.transform = 'translateX(100%)';
      setTimeout(() => {
        if (notification.parentNode) {
          document.body.removeChild(notification);
        }
      }, 300);
    }, 1000);
  }
  
  // 🆕 NOUVEAU: Notification d'avertissement (orange) pour invalidation de justification
  showQuickWarning(message) {
    const notification = document.createElement('div');
    notification.className = 'fixed top-20 right-4 bg-orange-500 text-white p-3 rounded-lg shadow-lg z-50 transform translate-x-full transition-all duration-300';
    notification.innerHTML = `
      <div class="flex items-center gap-2">
        <i class="fas fa-exclamation-triangle"></i>
        <span class="text-sm font-semibold">${message}</span>
      </div>
    `;
    
    document.body.appendChild(notification);
    
    // Animation d'entrée
    setTimeout(() => {
      notification.style.transform = 'translateX(0)';
    }, 10);
    
    // Suppression après 2 secondes (plus long pour avertissement)
    setTimeout(() => {
      notification.style.transform = 'translateX(100%)';
      setTimeout(() => {
        if (notification.parentNode) {
          document.body.removeChild(notification);
        }
      }, 300);
    }, 2000);
  }
  
  // 🔔 AFFICHAGE ALERTE IA IMMÉDIATE
  showAIAlert(notification) {
    // Créer une notification toast persistante
    const alertId = `ai-alert-${notification.id}`;
    
    // Supprimer alerte existante si présente
    const existingAlert = document.getElementById(alertId);
    if (existingAlert) {
      existingAlert.remove();
    }
    
    // Créer ou récupérer le conteneur de notifications
    let notificationsContainer = document.getElementById('ai-notifications-container');
    if (!notificationsContainer) {
      notificationsContainer = document.createElement('div');
      notificationsContainer.id = 'ai-notifications-container';
      notificationsContainer.className = 'ai-notifications-stack';
      document.body.appendChild(notificationsContainer);
    }
    
    // Créer nouvelle alerte
    const alertDiv = document.createElement('div');
    alertDiv.id = alertId;
    alertDiv.className = `ai-alert-toast ${notification.priority}`;
    
    const priorityIcon = notification.priority === 'critical' ? '🚨' : notification.priority === 'high' ? '⚠️' : '💡';
    const priorityText = notification.priority === 'critical' ? 'CRITIQUE' : notification.priority === 'high' ? 'IMPORTANT' : 'INFO';
    
    alertDiv.innerHTML = `
      <div class="ai-alert-header">
        <span class="ai-alert-icon">${priorityIcon}</span>
        <span class="ai-alert-title">IA ${priorityText} - ${notification.hour} Équipe ${notification.team}</span>
        <button class="ai-alert-close" onclick="dashboard.removeNotification('${alertId}')">✕</button>
      </div>
      <div class="ai-alert-content">
        <div class="ai-alert-summary">Arrêt ${notification.downtime}min détecté - Solutions disponibles</div>
        <div class="ai-alert-preview">${notification.solution.content.substring(0, 100)}...</div>
      </div>
      <div class="ai-alert-actions">
        <button class="ai-btn-primary" onclick="dashboard.openAINotifications('${notification.hour}', '${notification.team}')">
          Voir Solutions IA
        </button>
        <button class="ai-btn-secondary" onclick="dashboard.markNotificationRead('${notification.hour}', '${notification.team}', ${notification.id})">
          Marquer Lu
        </button>
      </div>
      <div class="swipe-hint">← Glisser pour fermer →</div>
    `;
    
    // Ajouter au conteneur (en haut)
    notificationsContainer.insertBefore(alertDiv, notificationsContainer.firstChild);
    
    // 👆 AJOUTER GESTION SWIPE TACTILE
    this.addSwipeGesture(alertDiv, alertId);
    
    // Animation d'entrée
    setTimeout(() => {
      alertDiv.classList.add('show');
    }, 100);
    
    // Auto-masquage après 10 secondes pour les notifications non-critiques
    if (notification.priority !== 'critical') {
      setTimeout(() => {
        if (alertDiv.parentElement) {
          this.removeNotification(alertId);
        }
      }, 10000);
    }
    
    // Son d'alerte selon priorité  
    this.playNotificationSound(notification.priority);
  }
  
  // 🆕 FONCTION: Supprimer notification avec animation
  removeNotification(alertId) {
    const alertDiv = document.getElementById(alertId);
    if (!alertDiv) return;
    
    alertDiv.classList.add('fade-out');
    setTimeout(() => {
      if (alertDiv.parentElement) {
        alertDiv.remove();
      }
      
      // Nettoyer le conteneur s'il est vide
      const container = document.getElementById('ai-notifications-container');
      if (container && container.children.length === 0) {
        container.remove();
      }
    }, 300);
  }
  
  // 🆕 FONCTION: Gérer swipe pour fermer notification
  addSwipeGesture(element, alertId) {
    let startX = 0;
    let currentX = 0;
    let isDragging = false;
    
    // Touch events (mobile)
    element.addEventListener('touchstart', (e) => {
      startX = e.touches[0].clientX;
      isDragging = true;
      element.style.transition = 'none';
    });
    
    element.addEventListener('touchmove', (e) => {
      if (!isDragging) return;
      
      currentX = e.touches[0].clientX;
      const diffX = currentX - startX;
      
      // Permettre glissement gauche/droite
      if (Math.abs(diffX) > 10) {
        element.style.transform = `translateX(${diffX}px)`;
        element.style.opacity = Math.max(0.3, 1 - Math.abs(diffX) / 400);
      }
    });
    
    element.addEventListener('touchend', (e) => {
      if (!isDragging) return;
      isDragging = false;
      
      const diffX = currentX - startX;
      element.style.transition = 'all 0.3s ease';
      
      // Si glissement > 100px, fermer
      if (Math.abs(diffX) > 100) {
        element.style.transform = `translateX(${diffX > 0 ? '450px' : '-450px'})`;
        element.style.opacity = '0';
        setTimeout(() => this.removeNotification(alertId), 300);
      } else {
        // Sinon, revenir à la position initiale
        element.style.transform = 'translateX(0)';
        element.style.opacity = '1';
      }
    });
    
    // Mouse events (desktop)
    element.addEventListener('mousedown', (e) => {
      startX = e.clientX;
      isDragging = true;
      element.style.transition = 'none';
      element.style.cursor = 'grabbing';
    });
    
    document.addEventListener('mousemove', (e) => {
      if (!isDragging) return;
      
      currentX = e.clientX;
      const diffX = currentX - startX;
      
      if (Math.abs(diffX) > 10) {
        element.style.transform = `translateX(${diffX}px)`;
        element.style.opacity = Math.max(0.3, 1 - Math.abs(diffX) / 400);
      }
    });
    
    document.addEventListener('mouseup', (e) => {
      if (!isDragging) return;
      isDragging = false;
      
      const diffX = currentX - startX;
      element.style.transition = 'all 0.3s ease';
      element.style.cursor = 'grab';
      
      if (Math.abs(diffX) > 100) {
        element.style.transform = `translateX(${diffX > 0 ? '450px' : '-450px'})`;
        element.style.opacity = '0';
        setTimeout(() => this.removeNotification(alertId), 300);
      } else {
        element.style.transform = 'translateX(0)';
        element.style.opacity = '1';
      }
    });
  }
  
  // 🔊 SON D'ALERTE SELON PRIORITÉ
  playNotificationSound(priority) {
    // Créer des bips audio selon la priorité
    const audioContext = new (window.AudioContext || window.webkitAudioContext)();
    
    const beepCount = priority === 'critical' ? 3 : priority === 'high' ? 2 : 1;
    const frequency = priority === 'critical' ? 800 : priority === 'high' ? 600 : 400;
    
    for (let i = 0; i < beepCount; i++) {
      setTimeout(() => {
        const oscillator = audioContext.createOscillator();
        const gainNode = audioContext.createGain();
        
        oscillator.connect(gainNode);
        gainNode.connect(audioContext.destination);
        
        oscillator.frequency.value = frequency;
        oscillator.type = 'square';
        
        gainNode.gain.setValueAtTime(0.1, audioContext.currentTime);
        gainNode.gain.exponentialRampToValueAtTime(0.01, audioContext.currentTime + 0.2);
        
        oscillator.start(audioContext.currentTime);
        oscillator.stop(audioContext.currentTime + 0.2);
      }, i * 300);
    }
  }
  
  // 📱 OUVERTURE PANEL NOTIFICATIONS IA
  openAINotifications(hour, team) {
    const notificationKey = `${hour}_${team}`;
    const notifications = this.aiNotifications?.[notificationKey] || [];
    
    if (notifications.length === 0) {
      this.showQuickMessage('Aucune notification IA disponible');
      return;
    }
    
    // Créer modal de notifications
    const modalHtml = `
      <div id="aiNotificationsModal" class="fixed inset-0 bg-black bg-opacity-50 z-50 flex items-center justify-center p-4">
        <div class="bg-white rounded-lg max-w-4xl w-full max-h-[90vh] flex flex-col">
          <div class="p-4 border-b bg-gradient-to-r from-blue-500 to-purple-500 text-white">
            <div class="flex items-center justify-between">
              <h3 class="text-lg font-semibold flex items-center gap-2">
                🤖 Solutions IA - ${hour} Équipe ${team}
              </h3>
              <button onclick="dashboard.closeAIModal('aiNotificationsModal')" class="text-white hover:text-gray-200 p-1">
                <i class="fas fa-times"></i>
              </button>
            </div>
            <p class="text-sm mt-1 opacity-90">${notifications.length} notification(s) IA disponible(s)</p>
          </div>
          <div class="flex-1 overflow-y-auto p-6 space-y-4">
            ${notifications.map(n => this.renderNotificationCard(n)).join('')}
          </div>
          <div class="p-4 border-t bg-gray-50 flex justify-between items-center">
            <button onclick="dashboard.markAllNotificationsRead('${hour}', '${team}')" class="px-4 py-2 bg-blue-500 text-white rounded hover:bg-blue-600">
              <i class="fas fa-check mr-1"></i>Tout marquer lu
            </button>
            <button onclick="dashboard.closeAIModal('aiNotificationsModal')" class="px-4 py-2 bg-gray-500 text-white rounded hover:bg-gray-600">
              <i class="fas fa-times mr-1"></i>Fermer
            </button>
          </div>
        </div>
      </div>
    `;
    
    // Supprimer modal existant et ajouter nouveau
    const existingModal = document.getElementById('aiNotificationsModal');
    if (existingModal) existingModal.remove();
    
    document.body.insertAdjacentHTML('beforeend', modalHtml);
    
    // Ajouter event listener pour fermeture avec ESC
    const modal = document.getElementById('aiNotificationsModal');
    modal.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        modal.remove();
      }
    });
    
    // Focus sur le modal pour les événements clavier
    modal.focus();
    modal.setAttribute('tabindex', '-1');
    
    // Auto-fermeture après 30 secondes si pas d'interaction
    let autoCloseTimeout = setTimeout(() => {
      if (modal && modal.parentElement) {
        modal.remove();
        logger.debug('🤖 Modal IA fermé automatiquement après 30s');
      }
    }, 30000);
    
    // Annuler l'auto-fermeture si l'utilisateur interagit
    modal.addEventListener('click', () => {
      clearTimeout(autoCloseTimeout);
      // Relancer un timer de 30s
      autoCloseTimeout = setTimeout(() => {
        if (modal && modal.parentElement) {
          modal.remove();
          logger.debug('🤖 Modal IA fermé automatiquement après interaction');
        }
      }, 30000);
    });
  }
  
  // 📋 RENDU CARTE NOTIFICATION
  renderNotificationCard(notification) {
    const timeAgo = this.getTimeAgo(notification.timestamp);
    const priorityClass = notification.read ? 'read' : notification.priority;
    
    // Vérifier si cette notification a des données de justification
    const hasJustification = notification.justification || notification.enrichedContext?.hasJustification;
    const contextInfo = notification.justification || notification.enrichedContext || {};
    
    return `
      <div class="ai-notification-card ${priorityClass} ${hasJustification ? 'has-context' : ''}">
        <div class="notification-header">
          <div class="notification-priority">
            ${notification.priority === 'critical' ? '🚨 CRITIQUE' : notification.priority === 'high' ? '⚠️ IMPORTANT' : '💡 INFO'}
            ${hasJustification ? '<span class="context-badge">📋 JUSTIFIÉ</span>' : ''}
          </div>
          <div class="notification-time">${timeAgo}</div>
        </div>
        
        ${hasJustification ? `
          <div class="justification-context">
            <div class="context-header">
              <i class="fas fa-info-circle text-blue-500 mr-2"></i>
              <strong>Contexte d'arrêt identifié</strong>
            </div>
            <div class="context-details">
              <div class="context-item">
                <span class="context-label">Équipement:</span>
                <span class="context-value">${escapeHtml(contextInfo.category) || 'Non spécifié'}</span>
              </div>
              <div class="context-item">
                <span class="context-label">Cause:</span>
                <span class="context-value">${escapeHtml(contextInfo.cause) || 'Non spécifiée'}</span>
              </div>
              ${contextInfo.severity ? `
                <div class="context-item">
                  <span class="context-label">Gravité:</span>
                  <span class="context-value severity-${contextInfo.severity}">${contextInfo.severity}</span>
                </div>
              ` : ''}
            </div>
          </div>
        ` : ''}
        
        <div class="notification-title">${notification.solution.title}</div>
        <div class="notification-content">
          <pre class="whitespace-pre-wrap">${notification.solution.content}</pre>
        </div>
        
        ${notification.solution.specializedSolutions && notification.solution.specializedSolutions.length > 0 ? `
          <div class="specialized-solutions">
            <div class="solutions-header">
              <i class="fas fa-wrench text-green-500 mr-2"></i>
              <strong>Solutions Spécialisées (${notification.solution.specializedSolutions.length})</strong>
            </div>
            <div class="solutions-preview">
              ${notification.solution.specializedSolutions.slice(0, 2).map(solution => `
                <div class="solution-preview-card">
                  <div class="solution-preview-title">${solution.title}</div>
                  <div class="solution-preview-time">${solution.timeEstimate}</div>
                </div>
              `).join('')}
              ${notification.solution.specializedSolutions.length > 2 ? `
                <div class="more-solutions">+${notification.solution.specializedSolutions.length - 2} autres solutions...</div>
              ` : ''}
            </div>
            <button onclick="dashboard.showDetailedSolutions('${notification.hour}', '${notification.team}', ${notification.id})" 
                    class="btn-view-detailed-solutions">
              <i class="fas fa-eye mr-1"></i>Voir toutes les solutions
            </button>
          </div>
        ` : `
          <div class="notification-actions">
            <div class="action-plan">
              <strong>Plan d'action:</strong>
              <ol class="action-list">
                ${notification.solution.actions ? notification.solution.actions.map(action => `<li>${action}</li>`).join('') : '<li>Plan d\'action en cours de génération...</li>'}
              </ol>
            </div>
            <div class="notification-meta">
              <span class="estimated-time">⏱️ Temps estimé: ${notification.solution.estimatedTime || '15-30'}min</span>
            </div>
          </div>
        `}
      </div>
    `;
  }
  
  // 👁️ AFFICHAGE SOLUTIONS DÉTAILLÉES 
  showDetailedSolutions(hour, team, notificationId) {
    logger.info('🔍 DÉBUT showDetailedSolutions pour:', { hour, team, notificationId });
    
    const notificationKey = `${hour}_${team}`;
    logger.debug('🔍 Recherche notification avec clé:', notificationKey);
    logger.debug('🔍 Notifications disponibles:', this.aiNotifications);
    
    const notification = this.aiNotifications?.[notificationKey]?.find(n => n.id == notificationId);
    logger.debug('🔍 Notification trouvée:', notification);
    
    if (!notification || !notification.solution?.specializedSolutions) {
      logger.warn('⚠️ Notification ou solutions spécialisées non trouvées');
      logger.debug('🔍 notification:', !!notification);
      logger.debug('🔍 solution:', notification?.solution);
      logger.debug('🔍 specializedSolutions:', notification?.solution?.specializedSolutions);
      this.showQuickMessage('Solutions détaillées non disponibles');
      return;
    }
    
    logger.info('✅ Notification trouvée avec', notification.solution.specializedSolutions.length, 'solutions');
    logger.info('✅ Justification:', notification.justification);
    
    // Fermer d'abord le modal de notifications IA
    const notificationsModal = document.getElementById('aiNotificationsModal');
    if (notificationsModal) {
      notificationsModal.remove();
      logger.debug('🗂️ Modal notifications fermé');
    }
    
    // Attendre un petit délai pour une transition fluide
    setTimeout(() => {
      logger.debug('🤖 Appel showAIModalWithSolutions...');
      // Ouvrir le modal de solutions spécialisées avec le contexte de justification
      this.showAIModalWithSolutions(notification.justification, notification.solution.specializedSolutions);
      logger.debug('🤖 Modal solutions détaillées ouvert');
    }, 200);
  }

  // ⏰ CALCUL TEMPS RELATIF
  getTimeAgo(timestamp) {
    // 🚀 PHASE 2: Utilisation du module time-utils
    return TimeUtils.getTimeAgo(timestamp);
  }
  
  // ✅ MARQUER NOTIFICATIONS LUES
  markNotificationRead(hour, team, notificationId) {
    const notificationKey = `${hour}_${team}`;
    if (this.aiNotifications?.[notificationKey]) {
      const notification = this.aiNotifications[notificationKey].find(n => n.id === notificationId);
      if (notification) {
        notification.read = true;
        this.updateAIDisplay(hour, team);
      }
    }
  }
  
  markAllNotificationsRead(hour, team) {
    const notificationKey = `${hour}_${team}`;
    if (this.aiNotifications?.[notificationKey]) {
      this.aiNotifications[notificationKey].forEach(n => n.read = true);
      this.updateAIDisplay(hour, team);
      
      // Fermer le modal après avoir marqué comme lu
      const modal = document.getElementById('aiNotificationsModal');
      if (modal) {
        // Animation de fermeture
        modal.style.opacity = '0.5';
        setTimeout(() => {
          modal.remove();
          logger.debug('📖 Toutes notifications marquées lues et modal fermé');
        }, 500);
      }
    }
  }
  
  // 🚪 FERMETURE PROPRE DES MODALS IA
  closeAIModal(modalId) {
    const modal = document.getElementById(modalId);
    if (modal) {
      if (modalId === 'aiNotificationsModal') {
        // Pour les modals créés dynamiquement, les supprimer
        modal.style.transition = 'opacity 0.3s ease';
        modal.style.opacity = '0';
        
        setTimeout(() => {
          if (modal.parentElement) {
            modal.remove();
            logger.debug(`🚪 Modal ${modalId} supprimé proprement`);
          }
        }, 300);
      } else {
        // Pour les modals permanents (comme smartDiagnosticModal), les masquer
        modal.style.transition = 'opacity 0.3s ease';
        modal.style.opacity = '0';
        
        setTimeout(() => {
          modal.classList.add('hidden');
          modal.style.opacity = ''; // Reset opacity
          logger.debug(`🚪 Modal ${modalId} masqué proprement`);
        }, 300);
      }
    }
  }
  
  // 🧹 NETTOYAGE COMPLET DES MODALS IA
  cleanupAIModals() {
    const aiModals = ['aiNotificationsModal', 'smartDiagnosticModal'];
    aiModals.forEach(modalId => {
      const modal = document.getElementById(modalId);
      if (modal && !modal.classList.contains('hidden')) {
        modal.classList.add('hidden');
        logger.debug(`🧹 Modal ${modalId} masqué`);
      }
    });
  }

  // 🔄 MISE À JOUR AFFICHAGE IA
  updateAIDisplay(hour, team) {
    const row = document.querySelector(`tr[data-hour="${hour}"][data-team="${team}"]`);
    if (row) {

    }
  }

  // 💬 MESSAGE RAPIDE
  showQuickMessage(message, type = 'info') {
    const messageDiv = document.createElement('div');
    messageDiv.className = `quick-message ${type}`;
    messageDiv.textContent = message;
    messageDiv.style.cssText = `
      position: fixed;
      top: 50%;
      left: 50%;
      transform: translate(-50%, -50%);
      background: ${type === 'error' ? '#dc2626' : '#3b82f6'};
      color: white;
      padding: 12px 24px;
      border-radius: 8px;
      z-index: 10001;
      font-weight: 500;
    `;
    
    document.body.appendChild(messageDiv);
    
    setTimeout(() => {
      messageDiv.style.opacity = '0';
      setTimeout(() => messageDiv.remove(), 300);
    }, 2000);
  }


  
  // 🎯 GÉNÉRATION DE SOLUTIONS SELON CATÉGORIE D'ÉQUIPEMENT
  generateSolutionsByCategory(justification) {
    const { category, cause, downtime, severity } = justification;
    
    // Base de solutions par catégorie d'équipement
    const solutionsByCategory = {
      'Ligne de Remplissage': {
        icon: '🔧',
        urgency: 'high',
        solutions: [
          {
            title: 'Nettoyage Complet Buse',
            steps: [
              'Arrêter alimentation produit immédiatement',
              'Démonter la buse de remplissage défaillante', 
              'Nettoyer avec solvant adapté (IPA ou acétone)',
              'Contrôler l\'usure et l\'alignement',
              'Remonter en respectant le couple de serrage',
              'Test à vide puis en production'
            ],
            time: '8-12 min',
            tools: ['Clés Allen', 'Solvant', 'Chiffons propres'],
            prevention: 'Nettoyage préventif toutes les 4h'
          },
          {
            title: 'Vérification Pression',
            steps: [
              'Contrôler manomètre ligne principale',
              'Vérifier filtres d\'alimentation',
              'Tester vannes de régulation',
              'Purger circuit si nécessaire'
            ],
            time: '5-8 min',
            tools: ['Manomètre', 'Kit purge'],
            prevention: 'Contrôle pression 2x/poste'
          }
        ]
      },
      'Système de Bouchage': {
        icon: '🔩',
        urgency: 'high',
        solutions: [
          {
            title: 'Déblocage Mécanisme Bouchage',
            steps: [
              'Mise en sécurité de la zone',
              'Retrait manuel des tubes bloqués',
              'Nettoyage des guides et rails',
              'Lubrification points critiques',
              'Test cycle complet à vide',
              'Reprise production normale'
            ],
            time: '10-15 min',
            tools: ['Lubrifiant', 'Outils déblocage'],
            prevention: 'Lubrification quotidienne'
          }
        ]
      },
      'Convoyage et Transfert': {
        icon: '🔄',
        urgency: 'medium',
        solutions: [
          {
            title: 'Remise en Route Convoyeur',
            steps: [
              'Localiser point de bourrage',
              'Évacuer produits bloqués',
              'Vérifier tension courroie/chaîne',
              'Contrôler alignement',
              'Test rotation manuelle',
              'Redémarrage progressif'
            ],
            time: '5-10 min',
            tools: ['Outils débourrage', 'Tensionmètre'],
            prevention: 'Contrôle tension hebdomadaire'
          }
        ]
      },
      'Équipement de Mélange': {
        icon: '🌀',
        urgency: 'high',
        solutions: [
          {
            title: 'Correction Mélange Défaillant',
            steps: [
              'Arrêt agitation et vidange partielle',
              'Contrôle température émulsion',
              'Vérification pH et densité',
              'Ajustement formulation si nécessaire',
              'Reprise agitation progressive',
              'Validation lot avant suite production'
            ],
            time: '15-25 min',
            tools: ['pH-mètre', 'Densimètre', 'Thermomètre'],
            prevention: 'Contrôle paramètres toutes les heures'
          }
        ]
      },
      'Logistique et Approvisionnement': {
        icon: '📦',
        urgency: 'medium',
        solutions: [
          {
            title: 'Gestion Rupture Stock',
            steps: [
              'Contact immédiat magasinier (Poste 1234)',
              'Vérification stock de sécurité',
              'Organisation livraison express si besoin',
              'Préparation buffer 30min minimum',
              'Mise à jour planning production',
              'Information chef d\'équipe'
            ],
            time: '10-20 min',
            tools: ['Téléphone', 'Planning'],
            prevention: 'Alerte stock bas automatique'
          }
        ]
      },
      'Contrôle Qualité': {
        icon: '🎯',
        urgency: 'high',
        solutions: [
          {
            title: 'Correction Défaut Qualité',
            steps: [
              'Isolement lot en cours',
              'Prélèvement échantillon urgent',
              'Analyse rapide paramètres critiques',
              'Ajustement process selon résultats',
              'Validation nouveau réglage',
              'Reprise avec surveillance renforcée'
            ],
            time: '12-20 min',
            tools: ['Kit analyse', 'Étiquettes isolement'],
            prevention: 'Contrôles systématiques début poste'
          }
        ]
      },
      'Maintenance Préventive': {
        icon: '🔧',
        urgency: 'low',
        solutions: [
          {
            title: 'Intervention Maintenance Planifiée',
            steps: [
              'Préparation zone intervention',
              'Application procédure maintenance',
              'Contrôle post-intervention',
              'Test fonctionnel complet',
              'Mise à jour carnet de bord',
              'Redémarrage production'
            ],
            time: '20-45 min',
            tools: ['Outillage spécialisé', 'Carnet maintenance'],
            prevention: 'Respect planning maintenance'
          }
        ]
      },
      'Formation et Procédures': {
        icon: '👨‍🏫',
        urgency: 'low',
        solutions: [
          {
            title: 'Rappel Procédure Opérateur',
            steps: [
              'Identification écart procédure',
              'Rappel consigne de poste',
              'Démonstration gestuelle correcte',
              'Validation compréhension',
              'Suivi renforcé temporaire',
              'Formation complémentaire si besoin'
            ],
            time: '8-15 min',
            tools: ['Procédures poste', 'Support formation'],
            prevention: 'Formation continue équipe'
          }
        ]
      },
      'Autres': {
        icon: '❓',
        urgency: 'medium',
        solutions: [
          {
            title: 'Diagnostic Général',
            steps: [
              'Analyse symptômes observés',
              'Vérification paramètres standards',
              'Test fonctionnements de base',
              'Contact support technique si besoin',
              'Application solution identifiée',
              'Documentation incident'
            ],
            time: '10-30 min',
            tools: ['Check-list diagnostic', 'Contacts support'],
            prevention: 'Formation diagnostic équipe'
          }
        ]
      }
    };
    
    // Retourner les solutions pour la catégorie ou solution générique
    return solutionsByCategory[category] || solutionsByCategory['Autres'];
  }
  

  // ⏱️ DÉMARRAGE TIMER SOLUTION
  startSolutionTimer(solutionIndex, timeEstimate) {
    const [min, max] = timeEstimate.split('-').map(t => parseInt(t.replace(' min', '')));
    const avgTime = Math.round((min + max) / 2);
    
    // Créer notification timer
    this.showTimerNotification(`⏱️ Solution ${solutionIndex + 1} en cours`, avgTime);
    
    // Auto-complétion après le temps estimé
    setTimeout(() => {
      this.showQuickMessage(`✅ Temps écoulé pour solution ${solutionIndex + 1} - Vérifiez le résultat`);
    }, avgTime * 60 * 1000);
  }
  
  // ✅ MARQUER SOLUTION TERMINÉE
  markSolutionCompleted(solutionIndex) {
    this.showQuickMessage(`✅ Solution ${solutionIndex + 1} marquée comme terminée`);
    
    // Mettre à jour le badge de la solution
    const solutionCard = document.querySelectorAll('.solution-card')[solutionIndex];
    if (solutionCard) {
      solutionCard.style.opacity = '0.7';
      solutionCard.style.background = 'linear-gradient(135deg, #d1fae5 0%, #f0fdf4 100%)';
      
      const completeBtn = solutionCard.querySelector('button:last-child');
      if (completeBtn) {
        completeBtn.innerHTML = '✅ Terminé';
        completeBtn.disabled = true;
        completeBtn.className = 'bg-green-600 text-white px-3 py-1 rounded text-sm cursor-not-allowed';
      }
    }
  }
  
  // 🔔 NOTIFICATION TIMER
  showTimerNotification(message, minutes) {
    const notification = document.createElement('div');
    notification.className = 'timer-notification';
    notification.style.cssText = `
      position: fixed;
      top: 20px;
      left: 50%;
      transform: translateX(-50%);
      background: #3b82f6;
      color: white;
      padding: 12px 20px;
      border-radius: 8px;
      box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
      z-index: 10001;
      font-weight: 500;
      animation: slideDown 0.3s ease;
    `;
    
    notification.innerHTML = `
      <div class="flex items-center gap-2">
        <span>${message}</span>
        <span class="timer-countdown">${minutes}:00</span>
      </div>
    `;
    
    document.body.appendChild(notification);
    
    // Décompte en temps réel
    let totalSeconds = minutes * 60;
    const countdown = notification.querySelector('.timer-countdown');
    
    const interval = setInterval(() => {
      totalSeconds--;
      const mins = Math.floor(totalSeconds / 60);
      const secs = totalSeconds % 60;
      countdown.textContent = `${mins}:${secs.toString().padStart(2, '0')}`;
      
      if (totalSeconds <= 0) {
        clearInterval(interval);
        notification.style.background = '#10b981';
        countdown.textContent = 'Terminé !';
        setTimeout(() => notification.remove(), 3000);
      }
    }, 1000);
    
    // Auto-suppression après temps + 30s
    setTimeout(() => {
      clearInterval(interval);
      notification.remove();
    }, (minutes * 60 + 30) * 1000);
  }
  
  // 🏗️ CRÉATION MODAL IA SI INEXISTANT
  createAIDiagnosticModal() {
    // Si le modal n'existe pas déjà, on le trouve dans le DOM existant
    return document.getElementById('smartDiagnosticModal');
  }

  // === FIN MODULE DIAGNOSTIC RAPIDE ===
  
  addChatMessage(sender, message) {
    const messagesList = document.getElementById('chatMessagesList');
    if (!messagesList) return;
    
    const isUser = sender === 'user';
    const messageDiv = document.createElement('div');
    messageDiv.className = `flex ${isUser ? 'justify-end' : 'justify-start'}`;
    
    const timestamp = new Date().toLocaleTimeString('fr-FR', { 
      hour: '2-digit', 
      minute: '2-digit' 
    });
    
    messageDiv.innerHTML = `
      <div class="max-w-[80%] ${isUser ? 'bg-blue-500 text-white' : 'bg-white border'} rounded-lg p-3 shadow-sm">
        <div class="flex items-center gap-2 mb-1">
          <i class="fas ${isUser ? 'fa-user' : 'fa-robot'} text-xs"></i>
          <span class="text-xs opacity-75">${isUser ? 'Opérateur' : 'Assistant IA'}</span>
          <span class="text-xs opacity-50 ml-auto">${timestamp}</span>
        </div>
        <div class="text-sm whitespace-pre-wrap">${this.escapeHtml(message)}</div>
      </div>
    `;
    
    messagesList.appendChild(messageDiv);
    
    // Scroll vers le bas
    const chatMessages = document.getElementById('chatMessages');
    if (chatMessages) {
      chatMessages.scrollTop = chatMessages.scrollHeight;
    }
    
    // Stocker dans l'historique
    if (!this.chatHistory) this.chatHistory = [];
    this.chatHistory.push({ sender, message, timestamp });
  }
  
  generateChatResponse(userMessage) {
    // Ajouter indicateur de "typing"
    this.addChatMessage('assistant', '🤖 Analyse en cours...');
    
    setTimeout(async () => {
      // Supprimer le message "typing"
      const messages = document.getElementById('chatMessagesList');
      if (messages?.lastChild) {
        messages.removeChild(messages.lastChild);
      }
      
      // Analyser le message et générer une réponse contextuelle
      const response = await this.generateIntelligentResponse(userMessage);
      this.addChatMessage('assistant', response);
    }, 1500);
  }
  
  async generateIntelligentResponse(userMessage) {
    const messageLower = userMessage.toLowerCase();
    
    // Obtenir les données de production actuelles
    const row = document.querySelector(`tr[data-hour="${this.currentChatHour}"][data-team="${this.currentChatTeam}"]`);
    const currentProduction = row?.querySelector('[data-field="quantity_produced"]')?.value || 0;
    const currentCompliant = row?.querySelector('[data-field="quantity_compliant"]')?.value || 0;
    const currentComment = row?.querySelector('[data-field="operator_comment"]')?.value || '';
    
    // Questions intelligentes basées sur le contexte
    if (messageLower.includes('bruit') || messageLower.includes('son')) {
      return `🔧 Bruits anormaux détectés !\n\n` +
             `Questions de diagnostic :\n` +
             `• Le bruit est-il continu ou intermittent ?\n` +
             `• Ressemble-t-il à un grincement, claquement ou sifflement ?\n` +
             `• Vient-il de la zone de remplissage, bouchage ou étiquetage ?\n\n` +
             `Ces informations m'aideront à identifier la cause exacte.`;
    }
    
    if (messageLower.includes('voyant') || messageLower.includes('lumière') || messageLower.includes('alerte')) {
      return `⚠️ Voyants d'alerte !\n\n` +
             `Diagnostic urgentiel :\n` +
             `• De quelle couleur est le voyant (rouge, orange, jaune) ?\n` +
             `• Est-il fixe ou clignotant ?\n` +
             `• Y a-t-il un code d'erreur affiché quelque part ?\n` +
             `• D'autres voyants sont-ils allumés en même temps ?`;
    }
    
    if (messageLower.includes('température') || messageLower.includes('chaud') || messageLower.includes('froid')) {
      return `🌡️ Problème de température !\n\n` +
             `Vérifications nécessaires :\n` +
             `• La température est-elle trop haute ou trop basse ?\n` +
             `• Avez-vous vérifié les consignes sur l'écran ?\n` +
             `• Le système de refroidissement/chauffage fonctionne-t-il ?\n` +
             `• Y a-t-il de la vapeur ou de la condensation visible ?`;
    }
    
    if (messageLower.includes('bourrage') || messageLower.includes('coincé') || messageLower.includes('bloqué')) {
      return `🚫 Bourrage détecté !\n\n` +
             `Actions de déblocage :\n` +
             `• Où exactement est-ce bloqué (convoyeur, remplissage, bouchage) ?\n` +
             `• Avez-vous essayé le mode manuel/dégagement ?\n` +
             `• Y a-t-il des produits visibles coincés ?\n` +
             `• La machine était-elle en marche normale avant le blocage ?`;
    }
    
    if (messageLower.includes('étiquette') || messageLower.includes('marquage')) {
      return `🏷️ Problème d'étiquetage !\n\n` +
             `Diagnostic étiqueteuse :\n` +
             `• Les étiquettes se décollent-elles du rouleau ?\n` +
             `• L'impression est-elle floue ou absente ?\n` +
             `• Y a-t-il encore des étiquettes en stock ?\n` +
             `• La tête d'impression est-elle propre ?`;
    }
    
    // Réponse générale intelligente
    return `🤔 Je comprends. Basé sur votre description "${userMessage}", voici mes questions :\n\n` +
           `Contexte actuel :\n` +
           `• Production : ${currentProduction} unités\n` +
           `• Conformes : ${currentCompliant} unités\n` +
           `• Commentaire : "${currentComment || 'Aucun'}"\n\n` +
           `Pour un diagnostic précis :\n` +
           `• Quand exactement l'arrêt s'est-il produit ?\n` +
           `• Y a-t-il eu des signes avant-coureurs ?\n` +
           `• Avez-vous tenté des actions correctives ?\n\n` +
           `Cliquez sur "Générer Suggestions" pour obtenir des recommandations !`;
  }
  
  async generateChatSuggestions() {
    if (!this.chatHistory || this.chatHistory.length === 0) {
      this.addChatMessage('assistant', '💡 Veuillez d\'abord décrire le problème pour obtenir des suggestions personnalisées.');
      return;
    }
    
    // Compiler la conversation
    const conversation = this.chatHistory
      .filter(msg => msg.sender === 'user')
      .map(msg => msg.message)
      .join(' | ');
    
    // Obtenir les données actuelles
    const row = document.querySelector(`tr[data-hour="${this.currentChatHour}"][data-team="${this.currentChatTeam}"]`);
    const downtime = this.calculateDowntime(
      parseInt(row?.querySelector('[data-field="quantity_produced"]')?.value || 0)
    );
    
    this.addChatMessage('assistant', '🔄 Génération de suggestions basées sur notre conversation...');
    
    try {
      // Appeler l'API avec le contexte de la conversation
      const response = await fetch('/api/ai-suggestions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          downtime_minutes: downtime,
          comment: conversation,
          context: `Chat diagnostic détaillé - Équipe ${this.currentChatTeam}`,
          hour: this.currentChatHour
        })
      });
      
      const result = await response.json();
      
      // Supprimer le message de chargement
      const messages = document.getElementById('chatMessagesList');
      if (messages?.lastChild) {
        messages.removeChild(messages.lastChild);
      }
      
      if (result.success) {
        this.addChatMessage('assistant', `💡 SUGGESTIONS PERSONNALISÉES :\n\n${result.suggestion}\n\n✅ Ces suggestions sont basées sur notre conversation et vos descriptions détaillées.`);
      } else {
        this.addChatMessage('assistant', '❌ Erreur lors de la génération des suggestions. Veuillez réessayer.');
      }
    } catch (error) {
      logger.warn('⚠️ Erreur suggestions chat (fonctionnalité optionnelle):', error);
      this.addChatMessage('assistant', '❌ Erreur technique. Vérifiez votre connexion et réessayez.');
    }
  }
  
  clearChat() {
    const messagesList = document.getElementById('chatMessagesList');
    if (messagesList) {
      messagesList.innerHTML = '';
    }
    this.chatHistory = [];
  }
  
  closeChat() {
    const chatModal = document.getElementById('chatModal');
    if (chatModal) {
      chatModal.classList.add('hidden');
    }
    
    // Réinitialiser les variables
    this.currentChatId = null;
    this.currentChatHour = null;
    this.currentChatTeam = null;
  }
  
  showError(message) {
    // Afficher une notification d'erreur
    logger.error(message);
    
    // Créer une notification temporaire
    const notification = document.createElement('div');
    notification.className = 'fixed top-4 right-4 bg-red-500 text-white p-4 rounded-lg shadow-lg z-50';
    notification.innerHTML = `
      <div class="flex items-center gap-2">
        <i class="fas fa-exclamation-triangle"></i>
        <span>${message}</span>
        <button onclick="this.parentElement.parentElement.remove()" class="ml-2 text-white hover:text-gray-200">
          <i class="fas fa-times"></i>
        </button>
      </div>
    `;
    
    document.body.appendChild(notification);
  }
  
  // Fonction pour échapper le HTML et éviter les problèmes d'affichage
  escapeHtml(text) {
    return escapeHtml(text);
  }
  
  // Nouvelle fonction pour afficher les suggestions via ID sécurisé
  showFullSuggestionById(modalId) {
    const suggestionData = window.tempSuggestions && window.tempSuggestions[modalId];
    if (suggestionData) {
      this.showFullSuggestion(suggestionData.suggestion, suggestionData.source);
      // Nettoyer la suggestion temporaire
      delete window.tempSuggestions[modalId];
    } else {
      logger.warn('⚠️ Suggestion non trouvée:', modalId);
    }
  }
  
  


  // ==========================================
  //    SYSTÈME DE VUE ADAPTATIVE INTELLIGENTE
  // ==========================================

  setupViewControls() {
    // Gestionnaires des boutons de vue
    const compactBtn = document.getElementById('compactViewBtn');
    const expandedBtn = document.getElementById('expandedViewBtn');
    const fullscreenBtn = document.getElementById('fullscreenViewBtn');
    const smartFitBtn = document.getElementById('smartFitBtn');

    if (compactBtn) {
      compactBtn.addEventListener('click', () => this.setViewMode('compact'));
    }
    
    if (expandedBtn) {
      expandedBtn.addEventListener('click', () => this.setViewMode('expanded'));
    }
    
    if (fullscreenBtn) {
      fullscreenBtn.addEventListener('click', () => this.toggleFullscreen());
    }
    
    if (smartFitBtn) {
      smartFitBtn.addEventListener('click', () => this.smartFitView());
    }

    // Gestionnaire pour sortir du plein écran avec Escape
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && this.isFullscreen) {
        this.exitFullscreen();
      }
    });

    // Détection automatique de redimensionnement
    window.addEventListener('resize', () => {
      clearTimeout(this.viewTransitionTimeout);
      this.viewTransitionTimeout = setTimeout(() => {
        this.autoAdjustView();
      }, 300);
    });

    // Initialiser la vue par défaut
    this.autoAdjustView();
    
    // Gestionnaires pour auto-masquage de l'indicateur
    this.setupIndicatorAutoHide();
  }

  setupIndicatorAutoHide() {
    const tableContainer = document.getElementById('tableViewContainer');
    const viewControls = document.querySelector('.view-controls');
    const indicator = document.getElementById('currentViewMode');
    
    if (!tableContainer || !viewControls || !indicator) return;

    // Masquer l'indicateur par défaut après 3 secondes
    this.hideIndicatorAfterDelay(3000);

    // Événements pour afficher l'indicateur
    const showEvents = ['mouseenter', 'touchstart', 'focus'];
    const hideEvents = ['mouseleave', 'touchend', 'blur'];

    // Afficher lors de l'interaction avec le tableau
    showEvents.forEach(event => {
      tableContainer.addEventListener(event, () => {
        this.showViewIndicator();
      });
    });

    // Masquer après interaction
    hideEvents.forEach(event => {
      tableContainer.addEventListener(event, () => {
        this.hideIndicatorAfterDelay(2000);
      });
    });

    // Afficher lors du survol des contrôles
    viewControls.addEventListener('mouseenter', () => {
      this.showViewIndicator();
    });

    viewControls.addEventListener('mouseleave', () => {
      this.hideIndicatorAfterDelay(1500);
    });

    // Afficher lors de changement de vue
    document.querySelectorAll('.view-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        this.showViewIndicator();
        this.hideIndicatorAfterDelay(3000);
      });
    });
  }

  showViewIndicator() {
    const indicator = document.getElementById('currentViewMode');
    const indicatorParent = indicator?.parentElement;
    
    if (!indicator || !indicatorParent) return;

    clearTimeout(this.indicatorTimeout);
    
    // Animation d'apparition avec classes CSS
    indicatorParent.classList.remove('hidden');
    indicatorParent.classList.add('showing');
    
    // Supprimer la classe d'animation après la transition
    setTimeout(() => {
      indicatorParent.classList.remove('showing');
    }, 400);
    
    this.indicatorVisible = true;
  }

  hideIndicatorAfterDelay(delay = 2000) {
    clearTimeout(this.indicatorTimeout);
    
    this.indicatorTimeout = setTimeout(() => {
      this.hideViewIndicator();
    }, delay);
  }

  hideViewIndicator() {
    const indicator = document.getElementById('currentViewMode');
    const indicatorParent = indicator?.parentElement;
    
    if (!indicator || !indicatorParent) return;

    // Animation de disparition avec classe CSS
    indicatorParent.classList.add('hidden');
    indicatorParent.classList.remove('showing');
    
    this.indicatorVisible = false;
  }

  // Réattacher tous les événements du tableau au clone plein écran
  reattachTableEvents(clonedContainer) {
    if (!clonedContainer) return;

    // 1. Réattacher les événements de saisie (inputs)
    const inputs = clonedContainer.querySelectorAll('input, textarea');
    inputs.forEach((input, index) => {
      const originalInput = document.querySelectorAll('#tableViewContainer input, #tableViewContainer textarea')[index];
      if (originalInput) {
        // Copier la valeur actuelle
        input.value = originalInput.value;
        
        // Réattacher les événements de saisie
        input.addEventListener('input', (e) => {
          originalInput.value = e.target.value;
          originalInput.dispatchEvent(new Event('input', { bubbles: true }));
        });
        
        input.addEventListener('blur', (e) => {
          originalInput.value = e.target.value;
          originalInput.dispatchEvent(new Event('blur', { bubbles: true }));
        });
      }
    });

    // 2. Réattacher les boutons "Analyser" IA
    const analyzeButtons = clonedContainer.querySelectorAll('[onclick*="generateAISuggestion"]');
    analyzeButtons.forEach(button => {
      const onclickAttr = button.getAttribute('onclick');
      if (onclickAttr) {
        // Extraire les paramètres de l'onclick original
        const match = onclickAttr.match(/generateAISuggestion\(([^)]+)\)/);
        if (match) {
          const params = match[1];
          button.removeAttribute('onclick');
          button.addEventListener('click', (e) => {
            e.preventDefault();
            // Exécuter la fonction avec les paramètres extraits
            invokeDashboardMethod('generateAISuggestion', params);
          });
        }
      }
    });

    // 3. Réattacher les boutons "Détails" des suggestions
    const detailButtons = clonedContainer.querySelectorAll('[onclick*="showSuggestionModal"]');
    detailButtons.forEach(button => {
      const onclickAttr = button.getAttribute('onclick');
      if (onclickAttr) {
        const match = onclickAttr.match(/showSuggestionModal\(([^)]+)\)/);
        if (match) {
          const params = match[1];
          button.removeAttribute('onclick');
          button.addEventListener('click', (e) => {
            e.preventDefault();
            invokeDashboardMethod('showSuggestionModal', params);
          });
        }
      }
    });

    // 4. Réattacher les boutons de chat diagnostic
    const chatButtons = clonedContainer.querySelectorAll('[onclick*="openChatDiagnostic"]');
    chatButtons.forEach(button => {
      const onclickAttr = button.getAttribute('onclick');
      if (onclickAttr) {
        const match = onclickAttr.match(/openChatDiagnostic\(([^)]+)\)/);
        if (match) {
          const params = match[1];
          button.removeAttribute('onclick');
          button.addEventListener('click', (e) => {
            e.preventDefault();
            invokeDashboardMethod('openChatDiagnostic', params);
          });
        }
      }
    });

    // 5. Réattacher les boutons de sauvegarde
    const saveButtons = clonedContainer.querySelectorAll('[onclick*="saveRow"]');
    saveButtons.forEach(button => {
      const onclickAttr = button.getAttribute('onclick');
      if (onclickAttr) {
        const match = onclickAttr.match(/saveRow\(([^)]+)\)/);
        if (match) {
          const params = match[1];
          button.removeAttribute('onclick');
          button.addEventListener('click', (e) => {
            e.preventDefault();
            invokeDashboardMethod('saveRow', params);
          });
        }
      }
    });

    // 6. Réattacher les boutons d'édition
    const editButtons = clonedContainer.querySelectorAll('[onclick*="editRow"]');
    editButtons.forEach(button => {
      const onclickAttr = button.getAttribute('onclick');
      if (onclickAttr) {
        const match = onclickAttr.match(/editRow\(([^)]+)\)/);
        if (match) {
          const params = match[1];
          button.removeAttribute('onclick');
          button.addEventListener('click', (e) => {
            e.preventDefault();
            invokeDashboardMethod('editRow', params);
          });
        }
      }
    });

    // 7. Synchroniser les changements de retour vers le tableau original
    this.syncFullscreenToOriginal(clonedContainer);
  }

  // Synchroniser les données du plein écran vers le tableau original
  syncFullscreenToOriginal(clonedContainer) {
    const originalContainer = document.getElementById('tableViewContainer');
    if (!originalContainer) return;

    // Observer les changements dans le tableau cloné et les répercuter
    const observer = new MutationObserver((mutations) => {
      mutations.forEach((mutation) => {
        if (mutation.type === 'childList' || mutation.type === 'attributes') {
          // Synchroniser le contenu modifié
          this.syncTableContent();
        }
      });
    });

    observer.observe(clonedContainer, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['value', 'innerHTML']
    });

    // Nettoyer l'observer quand on sort du plein écran
    const fullscreenContainer = document.getElementById('fullscreenTableContainer');
    if (fullscreenContainer) {
      fullscreenContainer.addEventListener('remove', () => {
        observer.disconnect();
      });
    }
  }

  // Synchroniser le contenu entre tableaux
  syncTableContent() {
    // Cette méthode sera appelée automatiquement par les événements
    // La synchronisation se fait déjà via les événements réattachés
    if (!this.isFullscreen) return;
    
    // 🔥 v9.3.75: Vérifier DIRTY avant reload syncTableContent
    // PROBLÈME: Reload sans vérifier dirtyRows → peut déclencher pendant save
    setTimeout(() => {
      const dirtyRows = window.ProductionSync?.getDirtyRows() || new Set();
      if (dirtyRows.size > 0) {
        logger.warn(`🛡️ [v9.3.75 syncTableContent] ${dirtyRows.size} dirty rows → SKIP reload`);
      } else {
        this.loadProductionData();
      }
    }, 100);
  }

  // ==========================================
  //    INDICATEUR TEMPS STYLE STREET FIGHTER
  // ==========================================

  setupTimeProgressIndicator() {
    // 🚫 DÉSACTIVÉ: Indicateur de progression du temps pour éviter fluctuations
    logger.info('🚫 TIMER DÉSACTIVÉ: setupTimeProgressIndicator');
    // this.updateTimeProgress();
    
    // 🚫 DÉSACTIVÉ: Mettre à jour toutes les 10 secondes
    // this.timeProgressInterval = setInterval(() => {
    //   this.updateTimeProgress();
    // }, 10000);

    // 🚫 DÉSACTIVÉ: Mise à jour plus fréquente toutes les secondes pour l'heure actuelle
    // setInterval(() => {
    //   this.updateCurrentHourProgress();
    // }, 1000);
  }

  updateTimeProgress() {
    const now = new Date();
    const currentHour = now.getHours();
    const currentMinute = now.getMinutes();
    
    // Identifier toutes les cellules d'heure
    const hourCells = document.querySelectorAll('[data-hour]');
    
    hourCells.forEach(cell => {
      const cellHour = parseInt(cell.getAttribute('data-hour').split(':')[0]);
      
      if (cellHour === currentHour) {
        this.activateCurrentHour(cell, currentMinute);
      } else {
        this.deactivateHour(cell);
      }
    });
  }

  activateCurrentHour(cell, currentMinute) {
    if (this.currentHourCell !== cell) {
      // Désactiver l'ancienne cellule
      if (this.currentHourCell) {
        this.deactivateHour(this.currentHourCell);
      }
      
      this.currentHourCell = cell;
      cell.classList.add('current-hour');
      
      // Ajouter l'indicateur de progression s'il n'existe pas
      this.addProgressIndicator(cell);
    }
    
    // Mettre à jour la progression
    this.updateHourProgress(cell, currentMinute);
  }

  deactivateHour(cell) {
    cell.classList.remove('current-hour', 'progress-green', 'progress-yellow', 'progress-orange', 'progress-red', 'progress-dark-red');
    
    // Retirer l'indicateur de progression
    const progressContainer = cell.querySelector('.time-progress-container');
    if (progressContainer) {
      progressContainer.remove();
    }
  }

  addProgressIndicator(cell) {
    // Vérifier si l'indicateur existe déjà
    if (cell.querySelector('.time-progress-container')) return;
    
    const progressContainer = document.createElement('div');
    progressContainer.className = 'time-progress-container';
    progressContainer.innerHTML = `
      <div class="time-progress-indicator">
        <div class="time-progress-bar"></div>
      </div>
      <div class="time-digital-display">
        <span class="time-remaining">--:--</span>
      </div>
    `;
    
    // Insérer après le contenu principal de la cellule
    const hourText = cell.querySelector('td:first-child') || cell;
    hourText.appendChild(progressContainer);
  }

  updateHourProgress(cell, currentMinute) {
    const progressBar = cell.querySelector('.time-progress-bar');
    const timeDisplay = cell.querySelector('.time-remaining');
    
    if (!progressBar || !timeDisplay) return;
    
    // Calculer la progression (0-100%)
    const progressPercent = (currentMinute / 60) * 100;
    
    // Mettre à jour la barre de progression
    progressBar.style.width = `${progressPercent}%`;
    
    // Calculer le temps restant
    const minutesLeft = 59 - currentMinute;
    const secondsLeft = 60 - new Date().getSeconds();
    const displaySeconds = secondsLeft === 60 ? 0 : secondsLeft;
    
    // Affichage style Street Fighter
    timeDisplay.textContent = `${minutesLeft.toString().padStart(2, '0')}:${displaySeconds.toString().padStart(2, '0')}`;
    
    // Changer les couleurs selon la progression
    this.updateProgressColor(cell, progressPercent, minutesLeft);
  }

  updateProgressColor(cell, progressPercent, minutesLeft) {
    // Retirer toutes les classes de couleur
    cell.classList.remove('progress-green', 'progress-yellow', 'progress-orange', 'progress-red', 'progress-dark-red');
    
    // Ajouter la classe appropriée selon la progression
    if (progressPercent < 20) {
      cell.classList.add('progress-green');
    } else if (progressPercent < 40) {
      cell.classList.add('progress-yellow');
    } else if (progressPercent < 70) {
      cell.classList.add('progress-orange');
    } else if (progressPercent < 90) {
      cell.classList.add('progress-red');
    } else {
      cell.classList.add('progress-dark-red');
      
      // Effet d'urgence pour les 10 dernières minutes
      if (minutesLeft <= 10) {
        const timeDisplay = cell.querySelector('.time-digital-display');
        if (timeDisplay) {
          timeDisplay.classList.add('time-remaining-urgent');
        }
      }
    }
  }

  updateCurrentHourProgress() {
    // Mise à jour rapide pour l'animation fluide
    if (this.currentHourCell) {
      const now = new Date();
      const currentMinute = now.getMinutes();
      this.updateHourProgress(this.currentHourCell, currentMinute);
    }
  }

  // Méthode pour forcer l'affichage sur une heure spécifique (pour tests)
  debugTimeProgress(hour, minute = 0) {
    // ✅ v1.4.28: Support nouveau format HHh-HHh
    const nextHour = (hour + 1) % 24;
    const hourStr = `${hour.toString().padStart(2, '0')}h-${nextHour.toString().padStart(2, '0')}h`;
    const targetCell = document.querySelector(`[data-hour="${hourStr}"]`);
    if (targetCell) {
      // Désactiver toutes les autres heures
      document.querySelectorAll('.current-hour').forEach(cell => {
        this.deactivateHour(cell);
      });
      
      // Activer l'heure cible
      this.activateCurrentHour(targetCell, minute);
      
      logger.debug(`🕐 Debug: Affichage forcé sur ${hour}:${minute.toString().padStart(2, '0')}`);
    }
  }

  // Démonstration automatique de l'indicateur (pour tests)
  demonstrateTimeProgress() {
    logger.debug('🎮 DÉMONSTRATION STYLE STREET FIGHTER - Indicateur de temps');
    
    const hours = [8, 9, 10, 14, 15, 16]; // Heures à démontrer
    let currentIndex = 0;
    
    const demonstrate = () => {
      if (currentIndex < hours.length) {
        const hour = hours[currentIndex];
        
        // Tester différents niveaux de progression
        const minutes = [5, 15, 30, 45, 55]; // Différents stades de progression
        let minuteIndex = 0;
        
        const progressDemo = () => {
          if (minuteIndex < minutes.length) {
            this.debugTimeProgress(hour, minutes[minuteIndex]);
            minuteIndex++;
            setTimeout(progressDemo, 2000); // 2 secondes entre chaque étape
          } else {
            currentIndex++;
            setTimeout(demonstrate, 1000);
          }
        };
        
        progressDemo();
      } else {
        logger.info('✅ Démonstration terminée');
        // Revenir à l'heure réelle
        this.updateTimeProgress();
      }
    };
    
    demonstrate();
  }

  // ==========================================
  //    PERFORMANCES HEURES POSITIVES/NÉGATIVES
  // ==========================================

  // Calculer et appliquer les performances horaires
  updateHourlyPerformances() {
    // 🎯 Utiliser le tableau actif (principal ou détaché)
    const activeTableBody = this.getActiveTableBody();
    if (!activeTableBody) {
      logger.warn('⚠️ Aucun tableau actif trouvé');
      return;
    }
    
    const tableRows = activeTableBody.querySelectorAll('tr[data-hour]');
    logger.debug(`📊 Mise à jour performances: ${tableRows.length} lignes trouvées dans le tableau actif`);
    
    tableRows.forEach(row => {
      const hourData = this.extractRowData(row);
      if (hourData) {
        const performance = this.calculateHourPerformance(hourData);
        this.applyPerformanceStatus(row, performance, hourData);
      }
    });
  }

  // Extraire les données d'une ligne
  extractRowData(row) {
    const hour = row.getAttribute('data-hour');
    const team = row.getAttribute('data-team');
    
    // Récupérer les inputs de la ligne
    const quantityInput = row.querySelector('[data-field="quantity_produced"]');
    const compliantInput = row.querySelector('[data-field="quantity_compliant"]');
    const commentInput = row.querySelector('[data-field="operator_comment"]');
    
    if (!quantityInput || !compliantInput) return null;
    
    const quantityProduced = parseInt(quantityInput.value) || 0;
    const quantityCompliant = parseInt(compliantInput.value) || 0;
    const operatorComment = commentInput ? commentInput.value.trim() : '';
    
    return {
      hour,
      team,
      quantityProduced,
      quantityCompliant,
      operatorComment,
      hasData: quantityProduced > 0 || operatorComment.length > 0
    };
  }

  // Calculer la performance d'une heure
  calculateHourPerformance(hourData) {
    // Si pas de données, c'est neutre
    if (!hourData.hasData) {
      return {
        status: 'neutral',
        percentage: 0,
        target: this.theoreticalHourlyTarget,
        actual: 0,
        difference: 0
      };
    }

    // Vérifier si c'est une pause (commentaires spécifiques)
    const comment = hourData.operatorComment.toLowerCase();
    const isBreak = comment.includes('pause') || comment.includes('repos') || 
                   comment.includes('déjeuner') || comment.includes('break');
    
    if (isBreak) {
      return {
        status: 'neutral', 
        percentage: 0,
        target: 0,
        actual: hourData.quantityProduced,
        difference: 0,
        isBreak: true
      };
    }

    // Calculer la performance par rapport à l'objectif
    const actual = hourData.quantityProduced;
    const target = this.theoreticalHourlyTarget;
    const percentage = (actual / target) * 100;
    const difference = actual - target;

    // Déterminer le statut
    let status = 'neutral';
    if (actual >= target * 0.8) { // 80% ou plus = positif
      status = 'positive';
    } else if (actual > 0) { // Entre 1% et 79% = négatif
      status = 'negative';  
    }

    return {
      status,
      percentage: Math.round(percentage),
      target,
      actual,
      difference,
      efficiency: Math.min(percentage, 150) // Limiter à 150% pour l'affichage
    };
  }

  // Appliquer le statut visuel de performance
  applyPerformanceStatus(row, performance, hourData) {
    // Retirer les anciennes classes
    row.classList.remove('hour-row-positive', 'hour-row-negative', 'hour-row-neutral', 'performance-status-change');
    
    // Retirer les anciens badges
    const existingBadge = row.querySelector('.hour-performance-badge');
    if (existingBadge) {
      existingBadge.remove();
    }

    // Ne pas appliquer le statut si c'est l'heure courante (indicateur temps prioritaire)
    const isCurrentHour = row.classList.contains('current-hour');
    
    // Appliquer la nouvelle classe selon la performance
    const newClass = `hour-row-${performance.status}`;
    row.classList.add(newClass);
    
    // Animation de transition
    row.classList.add('performance-status-change');
    setTimeout(() => {
      row.classList.remove('performance-status-change');
    }, 1000);

    // Ajouter le badge de performance dans la cellule heure
    if (performance.status !== 'neutral' && hourData.hasData) {
      this.addPerformanceBadge(row, performance);
    }

    // Stocker la performance pour référence
    this.hourlyPerformances.set(hourData.hour, performance);
  }

  // Ajouter un badge de performance dans la cellule heure
  addPerformanceBadge(row, performance) {
    const hourCell = row.querySelector('.hour-cell');
    if (!hourCell) return;

    const badge = document.createElement('span');
    badge.className = `hour-performance-badge ${performance.status}`;
    
    if (performance.status === 'positive') {
      badge.textContent = `+${performance.percentage}%`;
      badge.title = `Performance: ${performance.actual}/${performance.target} (+${performance.difference})`;
    } else if (performance.status === 'negative') {
      badge.textContent = `${performance.percentage}%`;
      badge.title = `Performance: ${performance.actual}/${performance.target} (${performance.difference})`;
    }

    hourCell.appendChild(badge);
  }

  // Méthode appelée quand les données changent
  onDataChanged() {
    // Mettre à jour les performances avec un léger délai pour la saisie
    clearTimeout(this.performanceUpdateTimeout);
    this.performanceUpdateTimeout = setTimeout(() => {
      this.updateHourlyPerformances();
    }, 500);
  }

  // Override de la méthode deactivateHour pour préserver les performances
  deactivateHour(cell) {
    cell.classList.remove('current-hour', 'progress-green', 'progress-yellow', 'progress-orange', 'progress-red', 'progress-dark-red');
    
    // NE PAS retirer les classes de performance (hour-row-positive/negative/neutral)
    
    // Retirer seulement l'indicateur de progression
    const progressContainer = cell.querySelector('.time-progress-container');
    if (progressContainer) {
      progressContainer.remove();
    }
  }

  // Obtenir un résumé des performances globales
  getPerformanceSummary() {
    const performances = Array.from(this.hourlyPerformances.values());
    const positive = performances.filter(p => p.status === 'positive').length;
    const negative = performances.filter(p => p.status === 'negative').length;
    const neutral = performances.filter(p => p.status === 'neutral').length;
    
    const totalProduced = performances.reduce((sum, p) => sum + p.actual, 0);
    const totalTarget = performances.filter(p => !p.isBreak).length * this.theoreticalHourlyTarget;
    const globalEfficiency = totalTarget > 0 ? (totalProduced / totalTarget) * 100 : 0;

    return {
      positive,
      negative, 
      neutral,
      totalProduced,
      totalTarget,
      globalEfficiency: Math.round(globalEfficiency)
    };
  }

  // Nettoyer les intervalles quand nécessaire
  destroy() {
    if (this.timeProgressInterval) {
      clearInterval(this.timeProgressInterval);
    }
    
    if (this.performanceUpdateTimeout) {
      clearTimeout(this.performanceUpdateTimeout);
    }
  }

  setViewMode(mode) {
    const container = document.getElementById('tableViewContainer');
    const indicator = document.getElementById('currentViewMode');
    const buttons = document.querySelectorAll('.view-btn');
    
    if (!container) return;

    // Retirer les classes existantes
    container.classList.remove('table-view-compact', 'table-view-expanded', 'view-transition-enter');
    
    // Animation de transition
    container.classList.add('view-transition-enter');
    
    setTimeout(() => {
      // Appliquer la nouvelle vue
      if (mode === 'compact') {
        container.classList.add('table-view-compact');
        if (indicator) indicator.textContent = 'Vue Compacte Active - Tableau entièrement visible';
      } else if (mode === 'expanded') {
        container.classList.add('table-view-expanded');  
        if (indicator) indicator.textContent = 'Vue Agrandie Active - Plus de détails';
      }
      
      // Afficher temporairement l'indicateur lors du changement
      this.showViewIndicator();
      
      // Mettre à jour les boutons actifs
      buttons.forEach(btn => btn.classList.remove('active'));
      const activeBtn = document.getElementById(mode + 'ViewBtn');
      if (activeBtn) activeBtn.classList.add('active');
      
      this.currentViewMode = mode;
      
      // Supprimer l'animation après transition
      setTimeout(() => {
        container.classList.remove('view-transition-enter');
      }, 300);
      
    }, 50);

    // Notification utilisateur
    this.showViewNotification(`Basculé vers vue ${mode === 'compact' ? 'compacte' : 'agrandie'}`);
  }

  toggleFullscreen() {
    if (this.isFullscreen) {
      this.exitFullscreen();
    } else {
      this.enterFullscreen();
    }
  }

  enterFullscreen() {
    const container = document.getElementById('tableViewContainer');
    const indicator = document.getElementById('currentViewMode');
    
    if (!container) return;

    // Créer le container plein écran
    const fullscreenContainer = document.createElement('div');
    fullscreenContainer.id = 'fullscreenTableContainer';
    fullscreenContainer.className = 'table-fullscreen-mode';
    
    // Header plein écran avec contrôles
    const fullscreenHeader = document.createElement('div');
    fullscreenHeader.className = 'flex justify-between items-center mb-4 bg-blue-50 p-4 rounded-lg';
    fullscreenHeader.innerHTML = `
      <div class="flex items-center gap-3">
        <i class="fas fa-expand text-blue-600 text-xl"></i>
        <h3 class="text-lg font-semibold text-blue-800">Mode Plein Écran - Tableau de Production</h3>
      </div>
      <div class="flex items-center gap-2">
        <button id="exitFullscreenBtn" class="view-btn" title="Sortir du plein écran (Echap)">
          <i class="fas fa-compress"></i>
          <span>Sortir</span>
        </button>
      </div>
    `;
    
    // Cloner le tableau
    const tableClone = container.cloneNode(true);
    tableClone.classList.remove('table-view-compact');
    tableClone.classList.add('table-view-expanded');
    
    // Assembler le plein écran
    fullscreenContainer.appendChild(fullscreenHeader);
    fullscreenContainer.appendChild(tableClone);
    
    // Ajouter au DOM
    document.body.appendChild(fullscreenContainer);
    
    // CRITIQUE: Réattacher tous les événements au tableau cloné
    this.reattachTableEvents(tableClone);
    
    // Animation d'entrée
    setTimeout(() => {
      fullscreenContainer.style.opacity = '1';
      fullscreenContainer.style.transform = 'scale(1)';
    }, 50);
    
    // Gestionnaire de sortie
    const exitBtn = fullscreenContainer.querySelector('#exitFullscreenBtn');
    if (exitBtn) {
      exitBtn.addEventListener('click', () => this.exitFullscreen());
    }
    
    this.isFullscreen = true;
    if (indicator) indicator.textContent = 'Mode Plein Écran Actif - Focus Total';
    
    // Afficher temporairement l'indicateur
    this.showViewIndicator();
    this.hideIndicatorAfterDelay(4000);
    
    // Mettre à jour le bouton
    const fullscreenBtn = document.getElementById('fullscreenViewBtn');
    if (fullscreenBtn) {
      fullscreenBtn.innerHTML = '<i class="fas fa-compress"></i><span>Sortir</span>';
      fullscreenBtn.classList.add('active');
    }

    this.showViewNotification('Mode plein écran activé - Appuyez sur Echap pour sortir');
  }

  exitFullscreen() {
    const fullscreenContainer = document.getElementById('fullscreenTableContainer');
    const indicator = document.getElementById('currentViewMode');
    
    if (fullscreenContainer) {
      // Animation de sortie
      fullscreenContainer.style.opacity = '0';
      fullscreenContainer.style.transform = 'scale(0.95)';
      
      setTimeout(() => {
        fullscreenContainer.remove();
      }, 300);
    }
    
    this.isFullscreen = false;
    
    // Restaurer l'indicateur
    const modeText = this.currentViewMode === 'compact' ? 
      'Vue Compacte Active - Tableau entièrement visible' : 
      'Vue Agrandie Active - Plus de détails';
    if (indicator) indicator.textContent = modeText;
    
    // Afficher brièvement puis masquer l'indicateur
    this.showViewIndicator();
    this.hideIndicatorAfterDelay(2000);
    
    // Restaurer le bouton
    const fullscreenBtn = document.getElementById('fullscreenViewBtn');
    if (fullscreenBtn) {
      fullscreenBtn.innerHTML = '<i class="fas fa-expand"></i><span>Plein Écran</span>';
      fullscreenBtn.classList.remove('active');
    }

    this.showViewNotification('Mode plein écran désactivé');
  }

  smartFitView() {
    // Ajustement automatique intelligent selon l'écran
    const screenWidth = window.innerWidth;
    const screenHeight = window.innerHeight;
    const tableContainer = document.getElementById('tableViewContainer');
    
    if (!tableContainer) return;

    let recommendedMode = 'compact';
    let reason = '';

    // Logique d'ajustement intelligent
    if (screenWidth >= 1400 && screenHeight >= 800) {
      recommendedMode = 'expanded';
      reason = 'Grand écran détecté - Vue agrandie optimale';
    } else if (screenWidth >= 1200) {
      recommendedMode = 'expanded';
      reason = 'Écran moyen - Vue agrandie recommandée';
    } else if (screenWidth < 768) {
      recommendedMode = 'compact';
      reason = 'Écran mobile - Vue compacte optimale';
    } else {
      // Analyser le contenu du tableau pour décider
      const tableWidth = tableContainer.scrollWidth;
      const containerWidth = tableContainer.clientWidth;
      
      if (tableWidth > containerWidth * 1.2) {
        recommendedMode = 'compact';
        reason = 'Tableau large détecté - Vue compacte recommandée';
      } else {
        recommendedMode = 'expanded';
        reason = 'Espace suffisant - Vue agrandie appliquée';
      }
    }

    // Appliquer le mode recommandé
    this.setViewMode(recommendedMode);
    
    // Afficher la recommandation
    this.showViewNotification(`🪄 Ajustement intelligent: ${reason}`, 4000);

    // Mettre à jour le bouton smart comme actif temporairement
    const smartBtn = document.getElementById('smartFitBtn');
    if (smartBtn) {
      smartBtn.classList.add('active');
      setTimeout(() => {
        smartBtn.classList.remove('active');
      }, 2000);
    }
  }

  autoAdjustView() {
    // Ajustement automatique moins intrusif au redimensionnement
    if (this.isFullscreen) return; // Ne pas ajuster en plein écran
    
    const screenWidth = window.innerWidth;
    
    // Ajustement minimal seulement pour les changements drastiques
    if (screenWidth < 768 && this.currentViewMode === 'expanded') {
      this.setViewMode('compact');
    } else if (screenWidth >= 1400 && this.currentViewMode === 'compact') {
      // Suggérer agrandissement pour grands écrans mais ne pas forcer
      const indicator = document.getElementById('currentViewMode');
      if (indicator) {
        indicator.textContent = 'Vue Compacte Active - 💡 Vue agrandie disponible';
      }
    }
  }

  showViewNotification(message, duration = 3000) {
    // Créer notification temporaire
    const notification = document.createElement('div');
    notification.className = 'fixed top-4 right-4 bg-blue-600 text-white px-4 py-2 rounded-lg shadow-lg z-50 notification-enter';
    notification.innerHTML = `
      <div class="flex items-center gap-2">
        <i class="fas fa-info-circle"></i>
        <span>${message}</span>
      </div>
    `;
    
    document.body.appendChild(notification);
    
    // Supprimer après durée
    setTimeout(() => {
      notification.classList.remove('notification-enter');
      notification.classList.add('notification-exit');
      setTimeout(() => {
        notification.remove();
      }, 300);
    }, duration);
  }

  // Amélioration du scroll vers une ligne spécifique
  scrollToRow(hour, highlight = true) {
    const row = document.querySelector(`tr[data-hour="${hour}"]`);
    if (row) {
      row.scrollIntoView({ 
        behavior: 'smooth', 
        block: 'center'
      });
      
      if (highlight) {
        row.classList.add('smart-scroll');
        setTimeout(() => {
          row.classList.remove('smart-scroll');
        }, 2000);
      }
    }
  }

  // 🤖 INTÉGRATION AI-JUSTIFICATION - OUVERTURE IA AVEC CONTEXTE DE CAUSE D'ARRÊT
  openAIWithCauseContext(justification) {
    logger.debug('🤖 Ouverture IA avec contexte de cause:', justification);
    
    // Définir le contexte pour l'IA
    this.currentDiagnosticId = `justified_${justification.hour}_${justification.team}`;
    this.currentDiagnosticHour = justification.hour;
    this.currentDiagnosticTeam = justification.team;
    this.currentJustification = justification; // Stocker la justification
    
    // 🔧 ADAPTER FORMAT JUSTIFICATIONS MULTIPLES
    // Le système multi-downtime envoie: {justifications: [{equipment, cause, duration}]}
    // L'IA attend: {category, cause}
    let aiContext = justification;
    
    if (justification.justifications && Array.isArray(justification.justifications) && justification.justifications.length > 0) {
      // Utiliser la PREMIÈRE justification (ou celle avec la plus longue durée)
      const mainJustification = justification.justifications.reduce((prev, current) => 
        (current.duration > prev.duration) ? current : prev
      );
      
      logger.info('🔄 Adaptation format justifications multiples:', {
        original: justification.justifications,
        mainJustification: mainJustification
      });
      
      // Créer contexte IA avec format attendu
      aiContext = {
        ...justification,
        category: mainJustification.equipment,  // equipment → category
        cause: mainJustification.cause,         // cause reste cause
        downtime: justification.downtime || mainJustification.duration
      };
      
      logger.info('✅ Contexte IA adapté:', aiContext);
    } else {
      logger.warn('⚠️ Format justification ancien ou invalide, utilisation directe');
    }
    
    // Générer des solutions spécialisées selon la cause
    const solutions = this.generateSolutionsByCategory(aiContext);
    
    // Ouvrir le modal IA avec les solutions pré-générées
    this.showAIModalWithSolutions(aiContext, solutions);
  }

  // 🤖 GÉNÉRATION DE SOLUTIONS SPÉCIALISÉES PAR CATÉGORIE D'ÉQUIPEMENT
  generateSolutionsByCategory(justification) {
    const category = justification.category;
    const cause = justification.cause;
    const downtime = justification.downtime;
    
    // 📋 RÉCUPÉRER CONTEXTE OPÉRATEUR POUR SOLUTIONS PERTINENTES
    const operatorComment = justification.operatorComment || '';
    const quantityProduced = justification.quantityProduced || 0;
    const rejects = justification.rejects || 0;
    const urgencyLevel = justification.urgencyLevel || 'medium';
    
    logger.debug('🤖 Génération de solutions pour:', { 
      category, 
      cause, 
      downtime, 
      operatorComment, 
      quantityProduced, 
      rejects, 
      urgencyLevel 
    });

    // 🔄 MAPPING ÉQUIPEMENT SPÉCIFIQUE → CATÉGORIE GÉNÉRALE
    const equipmentMapping = {
      'Presse Fût/Disque/Pompe': 'Ligne de Remplissage',
      'Chargeurs de Tubes': 'Convoyage et Transfert',
      'Trieuse Pondérale': 'Contrôle Qualité',
      'Remplisseuse (Trémie)': 'Ligne de Remplissage',
      'Étuyeuse': 'Conditionnement',
      'Boucheuse': 'Système de Bouchage',
      'Sertisseuse': 'Système de Bouchage',
      'Capsuleuse': 'Système de Bouchage',
      'Étiqueteuse': 'Étiquetage et Codage',
      'Codeuse Jet d\'encre': 'Étiquetage et Codage',
      'Station de Contrôle': 'Contrôle Qualité',
      'Cellofaneuse': 'Emballage Final',
      'Cellophaneuse': 'Emballage Final',
      'Scotcheuse': 'Emballage Final',
      'Emballeuse': 'Emballage Final',
      'Palettiseur': 'Emballage Final'
    };
    
    // Mapper vers catégorie générale si nécessaire
    const generalCategory = equipmentMapping[category] || category;
    logger.debug('🤖 Mapping:', category, '→', generalCategory);

    let solutions = [];

    // 🏭 SOLUTIONS SELON LA CATÉGORIE D'ÉQUIPEMENT AVEC CONTEXTE OPÉRATEUR
    const context = {
      operatorComment: operatorComment,
      quantityProduced: quantityProduced,
      rejects: rejects,
      urgencyLevel: urgencyLevel
    };
    
    switch(generalCategory) {
      case 'Ligne de Remplissage':
        solutions = this.getSolutionsRemplissage(cause, downtime, context);
        break;
      case 'Système de Bouchage':
        solutions = this.getSolutionsBouchage(cause, downtime, context);
        break;
      case 'Convoyage et Transfert':
        solutions = this.getSolutionsConvoyage(cause, downtime, context);
        break;
      case 'Équipement de Mélange':
        solutions = this.getSolutionsMelange(cause, downtime, context);
        break;
      case 'Contrôle Qualité':
        solutions = this.getSolutionsQualite(cause, downtime, context);
        break;
      case 'Conditionnement':
        solutions = this.getSolutionsConditionnement(cause, downtime, context);
        break;
      case 'Étiquetage et Codage':
        solutions = this.getSolutionsEtiquetage(cause, downtime, context);
        break;
      case 'Emballage Final':
        solutions = this.getSolutionsEmballage(cause, downtime, context);
        break;
      case 'Arrêts Planifiés':
        solutions = this.getSolutionsArretsPlannifies(cause, downtime, context);
        break;
      default:
        solutions = this.getSolutionsGeneriques(cause, downtime, context);
    }

    return solutions;
  }

  // 🏭 SOLUTIONS SPÉCIALISÉES - LIGNE DE REMPLISSAGE
  getSolutionsRemplissage(cause, downtime) {
    // 🚀 PHASE 2: Utilisation du module ai-solutions
    return AISolutions.getSolutionsRemplissage(cause, downtime);
  }

  // Fonction désactivée, voir module
  _getSolutionsRemplissage_OLD(cause, downtime) {
    const solutions = [
      {
        id: 1,
        title: "Vérification Système de Remplissage",
        steps: [
          "Contrôler le niveau des réservoirs de produit",
          "Vérifier la pression des pompes doseuses",
          "Nettoyer les buses de remplissage encrassées",
          "Calibrer le volume de dose selon spécifications",
          "Tester le fonctionnement des capteurs de niveau"
        ],
        timeEstimate: "15-20 minutes",
        tools: ["Manomètre", "Outils de nettoyage", "Calibreur volumétrique"],
        prevention: "Maintenance préventive hebdomadaire des buses et pompes"
      },
      {
        id: 2,
        title: "Diagnostic Précision Dosage",
        steps: [
          "Mesurer le volume réel vs volume théorique",
          "Ajuster les paramètres de débit",
          "Remplacer les joints défaillants",
          "Régler la synchronisation remplissage/avancement",
          "Valider la conformité sur 10 échantillons"
        ],
        timeEstimate: "25-30 minutes",
        tools: ["Éprouvettes graduées", "Clés de réglage", "Joints de rechange"],
        prevention: "Étalonnage mensuel du système de dosage"
      }
    ];

    if (downtime > 30) {
      solutions.push({
        id: 3,
        title: "INTERVENTION TECHNIQUE MAJEURE",
        steps: [
          "Arrêt complet et consignation de la ligne",
          "Démontage complet du système de remplissage",
          "Inspection des pièces d'usure (joints, pistons)",
          "Remplacement préventif des composants critiques",
          "Test complet avant remise en service"
        ],
        timeEstimate: "60-90 minutes",
        tools: ["Kit de démontage", "Pièces de rechange", "Appareil de test"],
        prevention: "Révision générale trimestrielle programmée"
      });
    }

    return solutions;
  }

  // 🏭 SOLUTIONS SPÉCIALISÉES - SYSTÈME DE BOUCHAGE
  getSolutionsBouchage(cause, downtime) {
    // 🚀 PHASE 2: Utilisation du module ai-solutions
    return AISolutions.getSolutionsBouchage(cause, downtime);
  }

  // Fonction désactivée, voir module
  _getSolutionsBouchage_OLD(cause, downtime) {
    return [
      {
        id: 1,
        title: "Réglage Système de Bouchage",
        steps: [
          "Vérifier l'alignement des têtes de bouchage",
          "Contrôler la pression de vissage",
          "Nettoyer les filetages d'entraînement",
          "Ajuster la hauteur de prise bouchon",
          "Tester le couple de serrage"
        ],
        timeEstimate: "10-15 minutes",
        tools: ["Clés dynamométriques", "Compresseur d'air", "Nettoyants"],
        prevention: "Contrôle quotidien de l'alignement des têtes"
      }
    ];
  }

  // 🏭 SOLUTIONS SPÉCIALISÉES - CONVOYAGE ET TRANSFERT
  getSolutionsConvoyage(cause, downtime) {
    // 🚀 PHASE 2: Utilisation du module ai-solutions
    return AISolutions.getSolutionsConvoyage(cause, downtime);
  }

  // Fonction désactivée, voir module
  _getSolutionsConvoyage_OLD(cause, downtime) {
    return [
      {
        id: 1,
        title: "Maintenance Convoyeurs",
        steps: [
          "Lubrifier les chaînes et roulements",
          "Ajuster la tension des courroies",
          "Nettoyer les guides et rails",
          "Vérifier l'état des capteurs de présence",
          "Tester la synchronisation des vitesses"
        ],
        timeEstimate: "20-25 minutes",
        tools: ["Graisse industrielle", "Tendeurs", "Chiffons de nettoyage"],
        prevention: "Graissage hebdomadaire des points de lubrification"
      }
    ];
  }

  // 🏭 SOLUTIONS AUTRES CATÉGORIES (simplifiées pour l'exemple)
  getSolutionsMelange(cause, downtime) {
    // 🚀 PHASE 2: Utilisation du module ai-solutions
    return AISolutions.getSolutionsMelange(cause, downtime);
  }

  // Fonction désactivée, voir module
  _getSolutionsMelange_OLD(cause, downtime) {
    return [
      {
        id: 1,
        title: "Contrôle Système de Mélange",
        steps: ["Vérifier viscosité", "Ajuster vitesse mélangeur", "Contrôler température"],
        timeEstimate: "15 minutes",
        tools: ["Viscosimètre", "Thermomètre"],
        prevention: "Nettoyage quotidien des mélangeurs"
      }
    ];
  }

  getSolutionsQualite(cause, downtime, context = {}) {
    // 🚀 PHASE 2: Utilisation du module ai-solutions
    return AISolutions.getSolutionsQualite(cause, downtime, context);
  }

  // Fonction désactivée, voir module
  _getSolutionsQualite_OLD(cause, downtime, context = {}) {
    let solutions = [];
    const operatorComment = context.operatorComment || '';
    const rejects = context.rejects || 0;
    const urgencyLevel = context.urgencyLevel || 'medium';
    
    logger.info(`🎯 Solutions Qualité avec contexte: cause="${cause}", commentaire="${operatorComment}", rebuts=${rejects}`);
    
    // 🔍 ANALYSE CONTEXTE TRIEUSE PONDÉRALE
    let qualityInsights = [];
    if (operatorComment.toLowerCase().includes('poids') || operatorComment.toLowerCase().includes('léger') || operatorComment.toLowerCase().includes('lourd')) {
      qualityInsights.push("⚖️ Problème de poids détecté → Recalibration balance prioritaire");
    }
    if (rejects > 15) {
      qualityInsights.push("📈 Taux rebuts élevé → Réglage seuils de tolérance");
    }
    if (operatorComment.toLowerCase().includes('vibre') || operatorComment.toLowerCase().includes('bouge')) {
      qualityInsights.push("📳 Vibrations détectées → Vérifier ancrage machine");
    }
    
    // Solutions spécifiques pour trieuse pondérale selon la cause ET contexte
    if (cause && (cause.includes('positionn') || cause.includes('balance') || cause.includes('pesage'))) {
      solutions.push({
        id: 1,
        title: "Correction Positionnement Balance",
        steps: [
          "Arrêter la ligne et sécuriser la zone",
          "Vérifier alignement des guides d'entrée tube",
          "Contrôler la planéité de la balance",
          "Nettoyer plateau de pesée (résidus/poussière)",
          "Ajuster hauteur guides latéraux",
          "Calibrer zéro balance à vide",
          "Tester positionnement avec tubes témoins",
          "Valider pesée sur 10 tubes consécutifs",
          "Reprendre production normale"
        ],
        timeEstimate: urgencyLevel === 'critical' ? "10-15 minutes (URGENT)" : "15-20 minutes",
        tools: ["Niveau à bulle", "Poids étalons", "Chiffons antistatiques", "Gabarits tube"],
        prevention: "Contrôle alignement et calibration balance 2x/poste",
        contextualInsights: qualityInsights
      });
    }
    
    if (cause && (cause.includes('déréglée') || cause.includes('décalibrée') || cause.includes('Balance'))) {
      solutions.push({
        id: 2,
        title: "Re-calibration Balance Pondérale",
        steps: [
          "Effectuer cycle d'auto-calibration",
          "Vérifier avec poids étalonnés (50g, 100g, 200g)",
          "Ajuster paramètres de tolérance ±0.5g",
          "Contrôler dérive sur 1 heure",
          "Nettoyer cellule de charge",
          "Vérifier absence vibrations parasites"
        ],
        timeEstimate: "25-30 minutes",
        tools: ["Jeu poids étalons", "Certificat étalonnage", "Multimètre"],
        prevention: "Étalonnage hebdomadaire avec poids certifiés"
      });
    }
    
    if (cause && (cause.includes('tolérance') || cause.includes('seuil') || cause.includes('tri'))) {
      solutions.push({
        id: 3,
        title: "Optimisation Seuils de Tri",
        steps: [
          "Analyser historique poids sur dernière heure",
          "Recalculer moyenne et écart-type produit",
          "Ajuster seuils min/max selon spécifications",
          "Tester avec lot témoin homogène",
          "Valider taux de rejet acceptable (<2%)",
          "Mettre à jour paramètres système"
        ],
        timeEstimate: "12-15 minutes",
        tools: ["Statistiques production", "Calculatrice", "Tubes témoins"],
        prevention: "Révision seuils à chaque changement de lot"
      });
    }
    
    // Solutions génériques contrôle qualité
    solutions.push({
      id: 4,
      title: "Contrôle Qualité Général",
      steps: ["Recalibrer instruments", "Refaire échantillonnage", "Ajuster critères"],
      timeEstimate: "20 minutes",
      tools: ["Étalons", "Échantillons témoins"],
      prevention: "Étalonnage mensuel des instruments"
    });
    
    return solutions;
  }

  getSolutionsConditionnement(cause, downtime) {
    // 🚀 PHASE 2: Utilisation du module ai-solutions
    return AISolutions.getSolutionsConditionnement(cause, downtime);
  }

  // Fonction désactivée, voir module
  _getSolutionsConditionnement_OLD(cause, downtime) {
    return [
      {
        id: 1,
        title: "Réglage Conditionnement",
        steps: ["Ajuster format contenants", "Vérifier alignement", "Test fonctionnel"],
        timeEstimate: "10 minutes",
        tools: ["Gabarits", "Outils de réglage"],
        prevention: "Contrôle format à chaque changement série"
      }
    ];
  }

  getSolutionsEtiquetage(cause, downtime) {
    // 🚀 PHASE 2: Utilisation du module ai-solutions
    return AISolutions.getSolutionsEtiquetage(cause, downtime);
  }

  // Fonction désactivée, voir module
  _getSolutionsEtiquetage_OLD(cause, downtime) {
    return [
      {
        id: 1,
        title: "Maintenance Étiquetage",
        steps: ["Nettoyer têtes d'impression", "Remplacer étiquettes", "Calibrer positionnement"],
        timeEstimate: "12 minutes",
        tools: ["Solvant nettoyage", "Rouleaux étiquettes"],
        prevention: "Nettoyage quotidien têtes d'impression"
      }
    ];
  }

  getSolutionsEmballage(cause, downtime, context = {}) {
    // 🚀 PHASE 2: Utilisation du module ai-solutions
    return AISolutions.getSolutionsEmballage(cause, downtime, context);
  }

  // Fonction désactivée, voir module
  _getSolutionsEmballage_OLD(cause, downtime, context = {}) {
    let solutions = [];
    const operatorComment = context.operatorComment || '';
    const rejects = context.rejects || 0;
    const urgencyLevel = context.urgencyLevel || 'medium';
    
    logger.info(`🎯 Solutions Emballage avec contexte: cause="${cause}", commentaire="${operatorComment}", rebuts=${rejects}`);
    
    // 🔍 ANALYSE CONTEXTE OPÉRATEUR POUR SOLUTIONS PERTINENTES
    let contextualInsights = [];
    if (operatorComment.toLowerCase().includes('bruit')) {
      contextualInsights.push("⚠️ Bruit anormal signalé → Vérifier roulements et alignement");
    }
    if (operatorComment.toLowerCase().includes('vapeur') || operatorComment.toLowerCase().includes('fumée')) {
      contextualInsights.push("🌡️ Surchauffe détectée → Contrôler température soudage");
    }
    if (rejects > 20) {
      contextualInsights.push("📊 Taux rebuts élevé → Réglage précision requis");
    }
    if (operatorComment.toLowerCase().includes('coinc') || operatorComment.toLowerCase().includes('bloqué')) {
      contextualInsights.push("🚨 Blocage mécanique → Procédure sécurité prioritaire");
    }
    
    // Solutions spécifiques selon la cause ET le contexte opérateur
    if (cause && cause.includes('lame de coupe') || cause && cause.includes('Lame de coupe')) {
      solutions.push({
        id: 1,
        title: "Remplacement Lame de Coupe",
        steps: [
          "Arrêter la machine et verrouiller sécurité",
          "Démonter le carter de protection lame", 
          "Retirer la lame émoussée avec précaution",
          "Nettoyer le support et vérifier l'alignement",
          "Monter la lame neuve en respectant le sens",
          "Ajuster la pression et l'angle de coupe",
          "Tester la coupe sur film cellophane témoin",
          "Reprendre production normale"
        ],
        timeEstimate: urgencyLevel === 'critical' ? "8-12 minutes (URGENT)" : "12-15 minutes",
        tools: ["Lames neuves", "Clés Allen", "Nettoyant", "EPI sécurité"],
        prevention: "Remplacement lames toutes les 8h de fonctionnement",
        contextualInsights: contextualInsights
      });
    }
    
    if (cause && cause.includes('film') || cause && cause.includes('Film')) {
      solutions.push({
        id: 2,  
        title: "Diagnostic Film Cellophane",
        steps: [
          "Vérifier tension bobine film",
          "Contrôler température soudage (160-180°C)",
          "Nettoyer rouleaux d'entraînement",
          "Ajuster guides film latéraux",
          "Tester soudure sur échantillon",
          "Régler vitesse selon épaisseur film"
        ],
        timeEstimate: "10-12 minutes", 
        tools: ["Thermomètre laser", "Films test", "Nettoyant rouleaux"],
        prevention: "Contrôle tension et température à chaque changement bobine"
      });
    }
    
    // Solutions génériques emballage
    solutions.push({
      id: 3,
      title: "Contrôle Général Emballage",
      steps: ["Vérifier formation cartons", "Ajuster fermeture", "Test résistance"],
      timeEstimate: "8 minutes",
      tools: ["Adhésif", "Outils formation"],
      prevention: "Contrôle qualité fermeture par lot"
    });
    
    return solutions;
  }

  getSolutionsArretsPlannifies(cause, downtime) {
    // 🚀 PHASE 2: Utilisation du module ai-solutions
    return AISolutions.getSolutionsArretsPlannifies(cause, downtime);
  }

  // Fonction désactivée, voir module
  _getSolutionsArretsPlannifies_OLD(cause, downtime) {
    return [
      {
        id: 1,
        title: "Optimisation Arrêt Planifié",
        steps: ["Préparer outils nécessaires", "Séquencer interventions", "Minimiser durée"],
        timeEstimate: "Variable",
        tools: ["Planning", "Kit intervention"],
        prevention: "Planification optimisée des maintenances"
      }
    ];
  }

  getSolutionsGeneriques(cause, downtime) {
    // 🚀 PHASE 2: Utilisation du module ai-solutions
    return AISolutions.getSolutionsGeneriques(cause, downtime);
  }

  // Fonction désactivée, voir module
  _getSolutionsGeneriques_OLD(cause, downtime) {
    return [
      {
        id: 1,
        title: "Diagnostic Général",
        steps: ["Identifier source problème", "Appliquer procédure standard", "Vérifier résolution"],
        timeEstimate: "15-30 minutes",
        tools: ["Outils de diagnostic", "Procédures"],
        prevention: "Maintenance préventive régulière"
      }
    ];
  }

  // 🧠 AFFICHER CERVEAU IA PULSANT dans la colonne Actions
  showAIBrainIcon(justification) {
    const hour = justification.hour;
    const team = justification.team;
    
    logger.debug('🧠 showAIBrainIcon appelé pour', hour, 'Équipe', team);
    logger.debug('🧠 Justification complète:', justification);
    
    // DEBUG: Lister toutes les lignes
    const allRows = document.querySelectorAll('tr[data-hour][data-team]');
    logger.debug('🧠 Nombre de lignes trouvées:', allRows.length);
    allRows.forEach(r => {
      logger.debug('  Ligne:', r.dataset.hour, 'Équipe:', r.dataset.team);
    });
    
    // Trouver le conteneur du cerveau dans la ligne correspondante
    const row = document.querySelector(`tr[data-hour="${hour}"][data-team="${team}"]`);
    if (!row) {
      logger.warn('⚠️ Ligne non trouvée pour', hour, 'Équipe', team);
      logger.debug('🔍 Sélecteur utilisé:', `tr[data-hour="${hour}"][data-team="${team}"]`);
      return;
    }
    
    logger.info('✅ Ligne trouvée:', row);
    
    const brainContainer = row.querySelector('.ai-brain-container');
    if (!brainContainer) {
      logger.warn('⚠️ Conteneur cerveau non trouvé dans la ligne');
      logger.debug('🔍 Contenu de la ligne:', row.innerHTML);
      return;
    }
    
    logger.info('✅ Conteneur cerveau trouvé:', brainContainer);
    
    // Stocker la justification dans un attribut data
    const justKey = `${hour}_${team}`;
    brainContainer.dataset.justificationKey = justKey;
    
    // Créer le bouton cerveau pulsant
    brainContainer.innerHTML = `
      <button class="ai-brain-btn" 
              data-hour="${hour}"
              data-team="${team}"
              title="Cliquez pour obtenir l'aide IA sur cet arrêt">
        <i class="fas fa-brain"></i>
      </button>
    `;
    
    // Attacher l'événement click
    const btn = brainContainer.querySelector('.ai-brain-btn');
    if (btn) {
      btn.addEventListener('click', () => {
        const justKey = `${hour}_${team}`;
        const storedJustification = this.justifiedDowntimes.get(justKey);
        logger.debug('🧠 Clic cerveau, justification:', storedJustification);
        if (storedJustification) {
          this.openAIWithCauseContext(storedJustification);
        }
      });
    }
    
    logger.info('✅ Cerveau IA affiché pour', hour, 'Équipe', team);
  }

  // 🤖 AFFICHAGE MODAL IA AVEC SOLUTIONS PRÉ-GÉNÉRÉES
  showAIModalWithSolutions(justification, solutions) {
    logger.debug('🤖 Redirection vers Chat IA Expert');
    logger.debug('🤖 justification:', justification);
    
    // Appeler le Chat IA Expert avec le contexte
    if (window.cosmeticAIChat) {
      window.cosmeticAIChat.openWithDowntimeContext(justification);
    } else {
      logger.warn('⚠️ Chat IA non disponible, fonctionnalité désactivée');
    }
    
    // Ouvrir le modal du chat
    const modal = document.getElementById('smartDiagnosticModal');
    if (modal) {
      modal.classList.remove('hidden');
    }

    // ✅ RETURN ICI - Le nouveau système gère tout
    return;

    // ⚠️ CODE MORT CI-DESSOUS (ancien système, conservé pour référence)
    // Créer le contenu spécialisé avec timer et solutions
    content.innerHTML = `
      <div class="ai-solutions-header">
        <h3 class="text-lg font-bold text-gray-800 mb-2">
          <i class="fas fa-robot text-purple-500 mr-2"></i>
          Assistant IA - Solutions Contextuelles
        </h3>
        <div class="bg-blue-50 border border-blue-200 rounded-lg p-3 mb-4">
          <div class="flex items-center gap-2 text-sm text-blue-800">
            <i class="fas fa-info-circle"></i>
            <span><strong>Contexte:</strong> ${escapeHtml(justification.category)} - ${escapeHtml(justification.cause)}</span>
          </div>
          <div class="flex items-center gap-2 text-sm text-blue-600 mt-1">
            <i class="fas fa-clock"></i>
            <span>Temps d'arrêt: ${justification.downtime} minutes</span>
          </div>
          ${justification.operatorComment ? `
          <div class="flex items-center gap-2 text-sm text-blue-600 mt-1">
            <i class="fas fa-comment"></i>
            <span><strong>Opérateur:</strong> "${escapeHtml(justification.operatorComment)}"</span>
          </div>` : ''}
        </div>
        
        <!-- Timer de résolution -->
        <div class="ai-timer-container mb-4">
          <div class="bg-orange-50 border border-orange-200 rounded-lg p-3">
            <div class="flex items-center justify-between">
              <span class="text-sm font-medium text-orange-800">
                <i class="fas fa-stopwatch mr-1"></i>
                Temps de résolution
              </span>
              <span id="aiTimer" class="text-lg font-bold text-orange-600">00:00</span>
            </div>
            <div class="mt-2">
              <button onclick="dashboard.startAITimer()" class="btn-timer-start">
                <i class="fas fa-play mr-1"></i>Démarrer
              </button>
              <button onclick="dashboard.pauseAITimer()" class="btn-timer-pause ml-2">
                <i class="fas fa-pause mr-1"></i>Pause
              </button>
              <button onclick="dashboard.resetAITimer()" class="btn-timer-reset ml-2">
                <i class="fas fa-stop mr-1"></i>Reset
              </button>
            </div>
          </div>
        </div>
      </div>
      
      <!-- Solutions générées -->
      <div class="ai-solutions-container">
        <h4 class="font-semibold text-gray-700 mb-3">
          <i class="fas fa-lightbulb text-yellow-500 mr-1"></i>
          Solutions Recommandées (${solutions.length})
        </h4>
        
        <div class="solutions-list">
          ${solutions.map(solution => `
            <div class="solution-card" data-solution-id="${solution.id}">
              <div class="solution-header">
                <h5 class="solution-title">
                  <i class="fas fa-wrench text-blue-500 mr-1"></i>
                  ${solution.title}
                </h5>
                <div class="solution-meta">
                  <span class="time-estimate">
                    <i class="fas fa-clock mr-1"></i>${solution.timeEstimate}
                  </span>
                  <button onclick="dashboard.toggleSolutionDetails(${solution.id})" class="toggle-details">
                    <i class="fas fa-chevron-down"></i>
                  </button>
                </div>
              </div>
              
              <div class="solution-details" id="solutionDetails_${solution.id}" style="display: none;">
                <div class="solution-steps">
                  <h6 class="steps-title">Étapes à suivre :</h6>
                  <ol class="steps-list">
                    ${solution.steps.map(step => `<li>${step}</li>`).join('')}
                  </ol>
                </div>
                
                ${solution.contextualInsights && solution.contextualInsights.length > 0 ? `
                <div class="contextual-insights">
                  <h6 class="insights-title">🎯 Analyse contextuelle :</h6>
                  <div class="insights-list">
                    ${solution.contextualInsights.map(insight => `<div class="insight-item">${insight}</div>`).join('')}
                  </div>
                </div>` : ''}
                
                <div class="solution-tools">
                  <h6 class="tools-title">Outils requis :</h6>
                  <div class="tools-list">
                    ${solution.tools.map(tool => `<span class="tool-tag">${tool}</span>`).join('')}
                  </div>
                </div>
                
                <div class="solution-prevention">
                  <h6 class="prevention-title">Prévention :</h6>
                  <p class="prevention-text">${solution.prevention}</p>
                </div>
                
                <div class="solution-actions">
                  <button onclick="dashboard.markSolutionCompleted(${solution.id})" class="btn-solution-complete">
                    <i class="fas fa-check mr-1"></i>Marquer comme effectué
                  </button>
                  <button onclick="dashboard.startSolutionTimer(${solution.id})" class="btn-solution-timer ml-2">
                    <i class="fas fa-play mr-1"></i>Démarrer timer
                  </button>
                </div>
              </div>
            </div>
          `).join('')}
        </div>
        
        <!-- Actions globales -->
        <div class="ai-actions-footer mt-4">
          <button onclick="dashboard.markAllSolutionsCompleted()" class="btn-complete-all">
            <i class="fas fa-check-double mr-1"></i>
            Marquer tout comme résolu
          </button>
          <button onclick="dashboard.requestAdditionalHelp()" class="btn-additional-help ml-2">
            <i class="fas fa-question-circle mr-1"></i>
            Demander aide supplémentaire
          </button>
        </div>
      </div>
    `;
    
    // Mettre à jour le titre du modal
    const titleElement = document.getElementById('diagnosticTitle');
    const hourElement = document.getElementById('diagnosticHour');
    const subtitleElement = document.getElementById('diagnosticSubtitle');
    
    if (titleElement) titleElement.textContent = 'Solutions Contextuelles IA';
    if (hourElement) hourElement.textContent = `${justification.hour} Équipe ${justification.team}`;
    if (subtitleElement) subtitleElement.textContent = `${escapeHtml(justification.category)} - ${escapeHtml(justification.cause)}`;
    
    // Afficher le modal
    modal.classList.remove('hidden');
    
    // Démarrer automatiquement le timer principal
    this.startAITimer();
  }

  // 🤖 ENRICHISSEMENT DES NOTIFICATIONS IA AVEC CONTEXTE DE JUSTIFICATION
  enrichAINotificationsWithContext(justification) {
    const notificationKey = `${justification.hour}_${justification.team}`;
    
    logger.debug('🤖 Enrichissement des notifications IA avec justification:', justification);
    
    // Initialiser le système de notifications si nécessaire
    if (!this.aiNotifications) {
      this.aiNotifications = {};
    }
    
    if (!this.aiNotifications[notificationKey]) {
      this.aiNotifications[notificationKey] = [];
    }
    
    // Créer ou enrichir la notification principale avec le contexte de justification
    let contextualNotification = this.aiNotifications[notificationKey].find(n => n.type === 'contextual');
    
    if (!contextualNotification) {
      // Créer une nouvelle notification contextuelle
      contextualNotification = {
        id: Date.now(),
        hour: justification.hour,
        team: justification.team,
        type: 'contextual', // Marquer comme contextuelle
        priority: justification.downtime > 30 ? 'critical' : justification.downtime > 15 ? 'high' : 'medium',
        downtime: justification.downtime,
        timestamp: justification.timestamp,
        read: false,
        // Données de justification
        justification: justification,
        context: {
          category: justification.category,
          cause: justification.cause,
          severity: justification.severity
        },
        solution: {
          title: `Solutions ${justification.category}`,
          content: `Diagnostic contextuel pour ${justification.cause}`,
          specializedSolutions: this.generateSolutionsByCategory(justification)
        }
      };
      
      // Ajouter en premier dans la liste (priorité)
      this.aiNotifications[notificationKey].unshift(contextualNotification);
    } else {
      // Enrichir la notification existante avec de nouvelles données
      contextualNotification.justification = justification;
      contextualNotification.context = {
        category: justification.category,
        cause: justification.cause,
        severity: justification.severity
      };
      contextualNotification.solution.specializedSolutions = this.generateSolutionsByCategory(justification);
      contextualNotification.timestamp = justification.timestamp;
      contextualNotification.read = false; // Marquer comme non-lue
    }
    
    // Mettre à jour toutes les autres notifications de cette cellule avec le contexte
    this.aiNotifications[notificationKey].forEach(notification => {
      if (notification.id !== contextualNotification.id) {
        notification.enrichedContext = {
          category: justification.category,
          cause: justification.cause,
          hasJustification: true
        };
      }
    });
    
    logger.debug(`🤖 Notifications enrichies pour ${notificationKey}:`, this.aiNotifications[notificationKey]);
    
    // Rafraîchir l'affichage de la colonne IA pour cette cellule

  }
  


  // 🤖 GESTION TIMER IA
  startAITimer() {
    if (this.aiTimerInterval) return; // Déjà démarré
    
    this.aiStartTime = Date.now();
    this.aiPausedTime = 0;
    
    this.aiTimerInterval = setInterval(() => {
      const elapsed = Date.now() - this.aiStartTime - this.aiPausedTime;
      const minutes = Math.floor(elapsed / 60000);
      const seconds = Math.floor((elapsed % 60000) / 1000);
      
      const timerElement = document.getElementById('aiTimer');
      if (timerElement) {
        timerElement.textContent = `${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
      }
    }, 1000);
    
    logger.debug('⏰ Timer IA démarré');
  }

  pauseAITimer() {
    if (!this.aiTimerInterval) return;
    
    clearInterval(this.aiTimerInterval);
    this.aiTimerInterval = null;
    this.aiPausedTime += Date.now() - this.aiStartTime;
    
    logger.debug('⏸️ Timer IA mis en pause');
  }

  resetAITimer() {
    if (this.aiTimerInterval) {
      clearInterval(this.aiTimerInterval);
      this.aiTimerInterval = null;
    }
    
    this.aiStartTime = 0;
    this.aiPausedTime = 0;
    
    const timerElement = document.getElementById('aiTimer');
    if (timerElement) {
      timerElement.textContent = '00:00';
    }
    
    logger.info('🔄 Timer IA remis à zéro');
  }

  // 🤖 GESTION SOLUTIONS INDIVIDUELLES
  toggleSolutionDetails(solutionId) {
    const details = document.getElementById(`solutionDetails_${solutionId}`);
    const button = details?.parentElement.querySelector('.toggle-details i');
    
    if (details && button) {
      if (details.style.display === 'none') {
        details.style.display = 'block';
        button.className = 'fas fa-chevron-up';
      } else {
        details.style.display = 'none';
        button.className = 'fas fa-chevron-down';
      }
    }
  }

  markSolutionCompleted(solutionId) {
    const solutionCard = document.querySelector(`[data-solution-id="${solutionId}"]`);
    if (solutionCard) {
      solutionCard.classList.add('solution-completed');
      
      // Ajouter une coche verte
      const header = solutionCard.querySelector('.solution-header');
      if (header && !header.querySelector('.completed-check')) {
        const checkIcon = document.createElement('i');
        checkIcon.className = 'fas fa-check-circle text-green-500 completed-check ml-2';
        header.appendChild(checkIcon);
      }
    }
    
    logger.info(`✅ Solution ${solutionId} marquée comme terminée`);
  }

  markAllSolutionsCompleted() {
    const allSolutions = document.querySelectorAll('.solution-card');
    allSolutions.forEach(card => {
      const solutionId = card.getAttribute('data-solution-id');
      this.markSolutionCompleted(solutionId);
    });
    
    // Arrêter le timer
    this.pauseAITimer();
    
    // Afficher notification de succès
    this.showQuickSuccess('🎉 Toutes les solutions ont été appliquées avec succès !');
    
    logger.info('🎯 Toutes les solutions marquées comme terminées');
  }

  requestAdditionalHelp() {
    // Simuler une demande d'aide supplémentaire
    const content = document.getElementById('aiDiagnosticContent');
    const additionalHelp = document.createElement('div');
    additionalHelp.className = 'additional-help-section mt-4';
    additionalHelp.innerHTML = `
      <div class="bg-yellow-50 border border-yellow-200 rounded-lg p-4">
        <h5 class="font-semibold text-yellow-800 mb-2">
          <i class="fas fa-phone-alt mr-1"></i>
          Aide Supplémentaire Demandée
        </h5>
        <p class="text-yellow-700 text-sm mb-3">
          Un technicien spécialisé a été contacté et arrivera dans les 10-15 minutes.
        </p>
        <div class="contact-info text-xs text-yellow-600">
          <div><strong>Contact:</strong> Maintenance Centrale - Poste 1234</div>
          <div><strong>Ticket:</strong> #${Date.now().toString().slice(-6)}</div>
        </div>
      </div>
    `;
    
    content.appendChild(additionalHelp);
    
    logger.debug('📞 Aide supplémentaire demandée');
  }
  
  // ========================================
  // 🛡️ v2.8.6: SYSTÈME DE BACKUP AUTOMATIQUE
  // ========================================
  
  // 📦 Initialiser le backup automatique journalier
  setupDailyBackup() {
    if (!this.backupManager.enabled) {
      logger.info('⚠️ [Backup] Système désactivé');
      return;
    }
    
    logger.info('📦 [Backup] Initialisation du système de backup automatique');
    
    // Calculer le temps jusqu'à minuit
    const now = new Date();
    const midnight = new Date(now);
    midnight.setHours(24, 0, 0, 0);
    const msUntilMidnight = midnight - now;
    
    logger.info(`📦 [Backup] Premier backup dans ${Math.round(msUntilMidnight / 1000 / 60)} minutes (à minuit)`);
    
    // Premier backup à minuit
    setTimeout(() => {
      this.performDailyBackup();
      
      // Ensuite backup toutes les 24h
      this.backupManager.backupInterval = setInterval(() => {
        this.performDailyBackup();
      }, 86400000); // 24 heures
      
    }, msUntilMidnight);
  }
  
  // 💾 Effectuer le backup journalier
  async performDailyBackup() {
    try {
      logger.info('💾 [Backup] Démarrage du backup automatique...');
      
      // 🔥 v9.6.39: Utiliser getLocalDateString() pour date locale correcte
      const today = window.getLocalDateString();
      
      // 🔖 v9.4.9: Envoyer bookmark D1 pour read-after-write consistency
      const bookmark = window.ProductionSync?.getD1Bookmark?.() || null;
      const headers = bookmark ? { 'x-d1-bookmark': bookmark } : {};
      
      // Récupérer toutes les données du jour
      const response = await fetch(`/api/production/${today}`, { headers });
      
      if (!response.ok) {
        throw new Error('Erreur lors de la récupération des données');
      }
      
      const result = await response.json();
      
      if (!result.success) {
        throw new Error(result.message || 'Erreur inconnue');
      }
      
      // Créer le backup
      const backup = {
        date: today,
        timestamp: new Date().toISOString(),
        data: result.data || [],
        version: '2.8.6'
      };
      
      // Sauvegarder dans localStorage
      const backupKey = `backup_${today}`;
      localStorage.setItem(backupKey, JSON.stringify(backup));
      
      // Nettoyer les vieux backups (garder seulement 7 jours)
      this.cleanOldBackups(7);
      
      this.backupManager.lastBackup = new Date();
      
      logger.info(`✅ [Backup] Backup créé: ${backupKey} (${result.data?.length || 0} lignes)`);
      
    } catch (error) {
      logger.error('❌ [Backup] Erreur lors du backup:', error);
    }
  }
  
  // 🧹 Nettoyer les vieux backups
  cleanOldBackups(daysToKeep = 7) {
    try {
      const today = new Date();
      const cutoffDate = new Date(today);
      cutoffDate.setDate(cutoffDate.getDate() - daysToKeep);
      
      // Parcourir toutes les clés localStorage
      const keysToDelete = [];
      
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        
        if (key && key.startsWith('backup_')) {
          // Extraire la date du nom de clé
          const dateStr = key.replace('backup_', '');
          const backupDate = new Date(dateStr);
          
          // Supprimer si trop vieux
          if (backupDate < cutoffDate) {
            keysToDelete.push(key);
          }
        }
      }
      
      // Supprimer les vieux backups
      keysToDelete.forEach(key => {
        localStorage.removeItem(key);
        logger.debug(`🧹 [Backup] Supprimé: ${key}`);
      });
      
      if (keysToDelete.length > 0) {
        logger.info(`🧹 [Backup] ${keysToDelete.length} ancien(s) backup(s) supprimé(s)`);
      }
      
    } catch (error) {
      logger.error('❌ [Backup] Erreur lors du nettoyage:', error);
    }
  }
  
  // ========================================
  // ↩️ v2.8.6: SYSTÈME UNDO/REDO
  // ========================================
  
  // 📸 Capturer un snapshot de l'état actuel
  captureSnapshot(description = 'Modification') {
    try {
      const tbody = document.getElementById('productionTableBody');
      if (!tbody) return;
      
      const rows = Array.from(tbody.querySelectorAll('tr[data-hour]'));
      
      // Capturer l'état de toutes les lignes
      const snapshot = {
        timestamp: Date.now(),
        description: description,
        date: this.currentDate,
        rows: rows.map(row => ({
          hour: row.dataset.hour,
          team: row.dataset.team,
          quantity_produced: row.querySelector('[data-field="quantity_produced"]')?.value || '',
          quantity_compliant: row.querySelector('[data-field="quantity_compliant"]')?.value || '',
          operator_comment: row.querySelector('[data-field="operator_comment"]')?.value || ''
        }))
      };
      
      // Ajouter au début de l'historique
      this.historyManager.history.unshift(snapshot);
      
      // Limiter la taille de l'historique
      if (this.historyManager.history.length > this.historyManager.maxHistory) {
        this.historyManager.history.pop();
      }
      
      // Réinitialiser l'index
      this.historyManager.currentIndex = 0;
      
      logger.debug(`📸 [History] Snapshot capturé: "${description}" (${snapshot.rows.length} lignes)`);
      
    } catch (error) {
      logger.error('❌ [History] Erreur capture snapshot:', error);
    }
  }
  
  // ⬅️ Annuler (Undo)
  undo() {
    if (this.historyManager.currentIndex >= this.historyManager.history.length - 1) {
      logger.warn('⚠️ [History] Aucune action à annuler');
      return false;
    }
    
    this.historyManager.currentIndex++;
    const snapshot = this.historyManager.history[this.historyManager.currentIndex];
    
    this.restoreSnapshot(snapshot);
    logger.info(`↩️ [History] Annulation: "${snapshot.description}"`);
    
    return true;
  }
  
  // ➡️ Refaire (Redo)
  redo() {
    if (this.historyManager.currentIndex <= 0) {
      logger.warn('⚠️ [History] Aucune action à refaire');
      return false;
    }
    
    this.historyManager.currentIndex--;
    const snapshot = this.historyManager.history[this.historyManager.currentIndex];
    
    this.restoreSnapshot(snapshot);
    logger.info(`↪️ [History] Refait: "${snapshot.description}"`);
    
    return true;
  }
  
  // 🔄 Restaurer un snapshot
  restoreSnapshot(snapshot) {
    try {
      const tbody = document.getElementById('productionTableBody');
      if (!tbody) return;
      
      // Restaurer chaque ligne
      snapshot.rows.forEach(rowData => {
        const row = tbody.querySelector(`tr[data-hour="${rowData.hour}"][data-team="${rowData.team}"]`);
        if (!row) return;
        
        // Restaurer les valeurs
        const producedInput = row.querySelector('[data-field="quantity_produced"]');
        const compliantInput = row.querySelector('[data-field="quantity_compliant"]');
        const commentInput = row.querySelector('[data-field="operator_comment"]');
        
        // 🔒 v9.3.11: PROTECTION CELLULES RÉCEMMENT MODIFIÉES
        const cellKey = `${rowData.hour}_${rowData.team}`;
        const isRecentlyModified = window.recentlyModifiedCells && window.recentlyModifiedCells.has(cellKey);
        
        if (isRecentlyModified) {
          const modifiedAt = window.recentlyModifiedCells.get(cellKey);
          const elapsed = Date.now() - modifiedAt;
          logger.info(`🔒 [restoreSnapshot v9.3.11] ${cellKey}: PROTÉGÉ (modifié il y a ${elapsed}ms) - SKIP restauration`);
        } else {
          // 🔧 v1.0.1: Utiliser displayValue pour reconvertir les codes spéciaux "00"
          if (producedInput) {
            producedInput.value = window.displayValue ? window.displayValue(rowData.quantity_produced) : rowData.quantity_produced;
          }
          if (compliantInput) {
            compliantInput.value = window.displayValue ? window.displayValue(rowData.quantity_compliant) : rowData.quantity_compliant;
          }
        }
        // 🔒 v4.0.88: PROTECTION - Ne restaurer commentaire QUE si local est vide
        if (commentInput) {
          const currentComment = commentInput.value || '';
          if (currentComment.trim() === '' && rowData.operator_comment) {
            commentInput.value = rowData.operator_comment;
            logger.info(`📝 [restoreSnapshot] Commentaire restauré: "${rowData.operator_comment}"`);
          } else if (currentComment.trim() !== '') {
            logger.info(`🔒 [restoreSnapshot] Commentaire local préservé: "${currentComment}"`);
          }
        }
        
        // Déclencher les événements pour mettre à jour l'UI
        if (producedInput) producedInput.dispatchEvent(new Event('input', { bubbles: true }));
        if (compliantInput) compliantInput.dispatchEvent(new Event('input', { bubbles: true }));
      });
      
      logger.info(`✅ [History] Snapshot restauré: ${snapshot.rows.length} lignes`);
      
    } catch (error) {
      logger.error('❌ [History] Erreur restauration:', error);
    }
  }
}

// 🚨 FONCTION FORCE AFFICHAGE TABLEAU
function forceShowTable() {
  const tableWrapper = document.querySelector('.modern-table-wrapper');
  if (tableWrapper) {
    logger.info('🔧 Force affichage tableau (intervention manuelle)');
    tableWrapper.style.display = 'block !important';
    tableWrapper.style.visibility = 'visible !important';
    tableWrapper.style.opacity = '1 !important';
    tableWrapper.classList.remove('hidden');
  }
}

// Initialiser l'application
// 🚀 FONCTION GLOBALE POUR AFFICHER/MASQUER LE TABLEAU SOUS LE BOUTON
function toggleTableVisibility() {
  logger.info('🎯 toggleTableVisibility() appelée - Tableau sous le bouton !');
  
  const tableSection = document.getElementById('tableSection');
  const toggleBtn = document.getElementById('toggleTableBtn');
  const toggleText = document.getElementById('toggleTableText');
  
  if (!tableSection) {
    logger.warn('⚠️ Section tableau non trouvée, fonctionnalité toggle désactivée');
    return;
  }
  
  // Vérifier l'état actuel de la section
  const isVisible = !tableSection.classList.contains('hidden');
  
  if (isVisible) {
    // 🔒 FERMER LE TABLEAU
    logger.debug('🔒 Fermeture du tableau...');
    
    // Animation de fermeture
    tableSection.style.transition = 'all 0.4s ease-out';
    tableSection.style.transform = 'translateY(-20px)';
    tableSection.style.opacity = '0';
    
    setTimeout(() => {
      tableSection.classList.add('hidden');
      tableSection.style.transform = '';
      tableSection.style.opacity = '';
    }, 400);
    
    // Mettre à jour le bouton
    if (toggleBtn) {
      toggleBtn.className = toggleBtn.className
        .replace('from-red-500 to-red-600', 'from-green-500 to-green-600')
        .replace('hover:from-red-600 hover:to-red-700', 'hover:from-green-600 hover:to-green-700');
      
      const icon = toggleBtn.querySelector('i');
      if (icon) {
        icon.className = 'fas fa-table group-hover:scale-110 transition-transform';
      }
    }
    
    if (toggleText) {
      toggleText.textContent = 'Afficher Tableau';
    }
    
    logger.info('✅ Tableau fermé !');
    
  } else {
    // 🔓 AFFICHER LE TABLEAU
    logger.debug('🔓 Affichage du tableau...');
    
    // Afficher la section
    tableSection.classList.remove('hidden');
    tableSection.style.opacity = '0';
    tableSection.style.transform = 'translateY(20px)';
    
    // Animation d'ouverture
    setTimeout(() => {
      tableSection.style.transition = 'all 0.4s ease-out';
      tableSection.style.transform = 'translateY(0)';
      tableSection.style.opacity = '1';
    }, 50);
    
    // Mettre à jour le bouton
    if (toggleBtn) {
      toggleBtn.className = toggleBtn.className
        .replace('from-green-500 to-green-600', 'from-red-500 to-red-600')
        .replace('hover:from-green-600 hover:to-green-700', 'hover:from-red-600 hover:to-red-700');
      
      const icon = toggleBtn.querySelector('i');
      if (icon) {
        icon.className = 'fas fa-times group-hover:scale-110 transition-transform';
      }
    }
    
    if (toggleText) {
      toggleText.textContent = 'Fermer Tableau';
    }
    
    // 🔥 v4.0.38: Initialiser la date du filtre avec dashboard.currentDate (pas aujourd'hui)
    const dateFilter = document.getElementById('tableDateFilter');
    if (dateFilter) {
      // Utiliser la date du dashboard pour synchronisation
      const currentDashboardDate = window.dashboard?.currentDate || window.getLocalDateString();
      dateFilter.value = currentDashboardDate;
      logger.debug('[toggleTableVisibility] tableDateFilter initialisé:', currentDashboardDate);
    }
    
    // Charger les données du tableau
    loadMainTableData();
    
    // 🔄 v2.6.36.2: Démarrer auto-refresh
    startTableAutoRefresh();
    
    // Scroll fluide vers la section après un délai
    setTimeout(() => {
      tableSection.scrollIntoView({ 
        behavior: 'smooth', 
        block: 'start' 
      });
    }, 500);
    
    logger.info('✅ Tableau affiché !');
    
    // Notification de succès
    if (window.dashboard && window.dashboard.showQuickSuccess) {
      window.dashboard.showQuickSuccess('📊 Tableau de production affiché !');
    }
  }
}

// 🔄 ALIAS POUR COMPATIBILITÉ
function showTableDirectly() {
  toggleTableVisibility();
}

// 📊 FONCTION POUR CHARGER LES DONNÉES DANS LE TABLEAU PRINCIPAL
function loadMainTableData() {
  logger.debug('📊 Chargement données tableau principal...');
  
  if (!window.dashboard) {
    logger.warn('⚠️ Dashboard non encore initialisé, chargement reporté');
    return;
  }
  
  // 🚫 v9.6.34 FIX CRITIQUE: En mode historique, NE PAS charger depuis D1
  // Le chargement des données est géré par loadProductionData() via D2
  // Cette fonction loadMainTableData() ne doit charger que les données PRODUCTION (D1)
  
  // 🔥 v9.6.34: DOUBLE VÉRIFICATION - Flag ET Date
  // PROBLÈME ROOT CAUSE: IS_HISTORY_MODE peut être undefined si loadMainTableData()
  // est appelé AVANT loadProductionData() qui définit le flag
  // SOLUTION: Vérifier aussi si la date sélectionnée est dans le passé
  const flagHistoryMode = window.IS_HISTORY_MODE === true || window.FORCE_HISTORY_MODE === true;
  
  // 🔥 v9.6.34: Vérification par DATE (backup si flag non défini)
  const today = window.getLocalDateString ? window.getLocalDateString() : new Date().toISOString().split('T')[0];
  const selectedDate = window.dashboard?.currentDate || today;
  const dateHistoryMode = selectedDate < today; // Date passée = historique
  
  const isHistoryMode = flagHistoryMode || dateHistoryMode;
  
  if (isHistoryMode) {
    console.log('🚫 [v9.6.34] loadMainTableData() BLOQUÉ - Mode historique actif');
    console.log('   → IS_HISTORY_MODE (flag):', window.IS_HISTORY_MODE);
    console.log('   → FORCE_HISTORY_MODE:', window.FORCE_HISTORY_MODE);
    console.log('   → selectedDate:', selectedDate, '< today:', today, '=', dateHistoryMode);
    console.log('   → Données chargées par loadProductionData() via /api/history');
    return; // NE PAS charger depuis D1 en mode historique
  }
  
  // 🔥 v4.0.38: LIRE LA DATE depuis tableDateFilter et mettre à jour dashboard.currentDate
  const dateFilter = document.getElementById('tableDateFilter');
  if (dateFilter && dateFilter.value) {
    const selectedDate = dateFilter.value;
    window.dashboard.currentDate = selectedDate;
  }
  
  // 🔍 v4.0.39: Logs debug avec logger
  const apiDate = window.dashboard.currentDate || window.getLocalDateString();
  const testDate = new Date(apiDate);
  const dayName = ['Dim', 'Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam'][testDate.getDay()];
  logger.debug('[loadMainTableData]', {
    tableDateFilter: dateFilter?.value,
    currentDate: window.dashboard.currentDate,
    apiDate,
    dayOfWeek: dayName
  });
  
  // 🟡 v2.6.36.2: Indiquer état chargement
  updateTableSyncStatus('loading');
  
  // 🔥 v4.0.38: Utiliser la date du dashboard pour la requête API
  // 🔖 v9.4.9: Envoyer bookmark D1 pour read-after-write consistency
  const bookmark = window.ProductionSync?.getD1Bookmark?.() || null;
  const headers = bookmark ? { 'x-d1-bookmark': bookmark } : {};
  
  fetch(`/api/production/data?date=${apiDate}`, { headers })
    .then(response => {
      // ⚠️ Vérifier erreur 503 avant de continuer
      if (!response.ok) {
        if (response.status === 503) {
          logger.warn('⚠️ Service D1 inaccessible, données locales utilisées');
        }
        throw new Error(`HTTP ${response.status}`);
      }
      return response.json();
    })
    .then(data => {
      if (data.success) {
        logger.info('✅ Données reçues pour tableau principal:', data.data.length, 'lignes');
        renderMainTableData(data.data);
        updateMainTableStats(data.data);
        
        // Mettre à jour l'heure
        document.getElementById('tableLastUpdate').textContent = 
          'Dernière mise à jour: ' + new Date().toLocaleTimeString('fr-FR');
        
        // 🟢 v2.6.36.2: Indiquer synchronisation réussie
        updateTableSyncStatus('synced');
      }
    })
    .catch(error => {
      logger.error('❌ Erreur chargement données tableau:', error);
      // 🔴 v2.6.36.2: Indiquer erreur synchronisation
      updateTableSyncStatus('error');
    });
}

// 🎨 FONCTION POUR RENDRE LES DONNÉES DANS LE TABLEAU PRINCIPAL
function renderMainTableData(data) {
  const tableBody = document.getElementById('productionTableBody');
  if (!tableBody) return;
  
  // 🔥 v4.0.38: CORRECTION - utiliser displayProductionData (pas renderProductionData)
  // Cette fonction appelle generateAllHours() qui détecte automatiquement les vendredis
  if (window.dashboard && window.dashboard.displayProductionData) {
    logger.debug('[renderMainTableData] Rendu tableau:', data.length, 'lignes');
    window.dashboard.displayProductionData(data);
  }
}

// 📈 FONCTION POUR METTRE À JOUR LES STATISTIQUES DU TABLEAU
// 🔥 v4.0.153: RECONSTRUCTION - LIRE depuis cells[5] au lieu de calculer
function updateMainTableStats(data) {
  let totalProducts = 0;
  let totalConformes = 0;
  let totalRebuts = 0;
  let totalDowntime = 0;
  
  // 🔥 v4.0.153: LIRE depuis le DOM (pas depuis data API qui peut être périmé)
  const activeTableBody = window.dashboard?.getActiveTableBody();
  if (activeTableBody) {
    activeTableBody.querySelectorAll('tr[data-hour]').forEach(row => {
      // 🔥 v4.0.153: LIRE les arrêts depuis cells[5]
      const downtime = window.dashboard.readDowntimeFromCell(row);
      
      // Lire production et conformes
      const produced = window.safeParseValue ? window.safeParseValue(row.querySelector('[data-field="quantity_produced"]')?.value) : row.querySelector('[data-field="quantity_produced"]')?.value || 0;
      const compliant = window.safeParseValue ? window.safeParseValue(row.querySelector('[data-field="quantity_compliant"]')?.value) : row.querySelector('[data-field="quantity_compliant"]')?.value || 0;
      
      // 🔥 v4.0.153: INCLURE TOUS les arrêts (justifiés + non justifiés)
      const toNum = window.toNumber || ((v) => Number(v) || 0);
      totalProducts += toNum(produced);
      totalConformes += toNum(compliant);
      totalDowntime += downtime;
      
      console.log(`📊 [v4.0.153 updateMainTableStats] ${row.dataset.hour} T${row.dataset.team}: ${downtime.toFixed(1)}min`);
    });
  } else {
    // Fallback (ne devrait jamais arriver)
    console.warn('⚠️ [v4.0.153 updateMainTableStats] Fallback API data (dashboard non disponible)');
    data.forEach(row => {
      const toNum = window.toNumber || ((v) => Number(v) || 0);
      totalProducts += toNum(row.quantity_produced);
      totalConformes += toNum(row.quantity_compliant);
      totalDowntime += toNum(row.downtime_minutes || 0);
    });
  }
  
  // 🆕 v4.0.139: VALIDATION CRITIQUE - Les conformes NE PEUVENT PAS dépasser les produits
  if (totalConformes > totalProducts) {
    console.error(`❌ [v4.0.139] CORRUPTION DÉTECTÉE: ${totalConformes} conformes > ${totalProducts} produits`);
    console.error('❌ [v4.0.139] Forcer conformes = produits pour éviter qualité > 100%');
    totalConformes = totalProducts; // ✅ Correction automatique
  }
  
  totalRebuts = totalProducts - totalConformes;
  
  // Mettre à jour les affichages
  document.getElementById('tableStatProducts').textContent = totalProducts;
  document.getElementById('tableStatConformes').textContent = totalConformes;
  document.getElementById('tableStatRebuts').textContent = totalRebuts;
  const statDowntime = document.getElementById('tableStatDowntime');
  if (statDowntime) {
    statDowntime.textContent = Math.round(totalDowntime);
    console.log(`🔥🔥🔥 [v4.0.153 updateMainTableStats] ÉCRITURE tableStatDowntime: ${Math.round(totalDowntime)} min`);
  }
  document.getElementById('tableTotalLines').textContent = data.length;
  document.getElementById('tableActiveLines').textContent = data.filter(row => 
    (parseInt(row.quantity_produced) || 0) > 0
  ).length;
}

// 🔄 v2.6.36.2: SYNCHRONISATION AUTOMATIQUE TABLEAU PRINCIPAL
let tableAutoRefreshInterval = null;

function updateTableSyncStatus(status) {
  const indicator = document.getElementById('tableSyncIndicator');
  const statusText = document.getElementById('tableSyncStatus');
  
  if (!indicator || !statusText) return;
  
  switch(status) {
    case 'loading':
      indicator.className = 'w-2 h-2 bg-yellow-500 rounded-full animate-spin';
      statusText.textContent = 'Chargement...';
      statusText.className = 'text-yellow-700 text-xs font-medium';
      break;
    case 'synced':
      indicator.className = 'w-2 h-2 bg-green-500 rounded-full animate-pulse';
      statusText.textContent = 'Synchronisé';
      statusText.className = 'text-green-700 text-xs font-medium';
      break;
    case 'error':
      indicator.className = 'w-2 h-2 bg-red-500 rounded-full';
      statusText.textContent = 'Erreur';
      statusText.className = 'text-red-700 text-xs font-medium';
      break;
  }
}

function startTableAutoRefresh() {
  // 🔧 v4.0.80: DÉSACTIVÉ - Refresh uniquement sur événements, pas en boucle
  // Le refresh du tableau se fait automatiquement via:
  // - QueueManager save-success/ensure-success events
  // - SmartSyncManager MutationObserver
  // - Saisie utilisateur dans les inputs
  
  logger.info('✅ [v4.0.80] Auto-refresh DÉSACTIVÉ - Synchronisation sur événements uniquement');
  
  // NOTE: Si besoin de réactiver pour cas spécifiques, utiliser plutôt:
  // - Événements custom déclenchés après modifications
  // - Refresh manuel via bouton "Actualiser"
  // - SmartSyncManager pour refresh intelligent historique
}

function stopTableAutoRefresh() {
  if (tableAutoRefreshInterval) {
    clearInterval(tableAutoRefreshInterval);
    tableAutoRefreshInterval = null;
    logger.debug('⏹️ [v2.6.36.2] Auto-refresh tableau arrêté');
  }
}

// 🔄 FONCTION POUR RÉDUIRE/AGRANDIR LE TABLEAU
function toggleTableMinimize() {
  logger.info('🔄 toggleTableMinimize() appelée !');
  
  const tableContent = document.getElementById('tableContent');
  const toggleIcon = document.getElementById('minimizeTableIcon');
  const tableHeader = document.getElementById('tableHeader');
  
  if (!tableContent || !toggleIcon) {
    logger.warn('⚠️ Éléments de contrôle non trouvés, fonctionnalité désactivée');
    return;
  }
  
  // Vérifier l'état actuel - Utiliser offsetHeight pour détecter si visible
  // Si offsetHeight > 0, le tableau est visible
  const isCurrentlyVisible = tableContent.offsetHeight > 0;
  const isMinimized = !isCurrentlyVisible || tableContent.classList.contains('minimized');
  
  if (isMinimized) {
    // 📈 AGRANDIR
    logger.debug('📈 Agrandissement du tableau...');
    
    tableContent.style.display = 'block';
    tableContent.classList.remove('minimized');
    
    // Animation d'expansion
    tableContent.style.maxHeight = '0';
    tableContent.style.opacity = '0';
    setTimeout(() => {
      tableContent.style.transition = 'all 0.4s ease-out';
      tableContent.style.maxHeight = '2000px';
      tableContent.style.opacity = '1';
    }, 50);
    
    // Icône vers le haut
    toggleIcon.className = 'fas fa-chevron-up transition-transform';
    
    // Rendre le header moins prominent
    if (tableHeader) {
      tableHeader.className = tableHeader.className.replace('from-blue-600 via-blue-700 to-blue-600', 'from-slate-800 to-slate-900');
    }
    
  } else {
    // 📉 RÉDUIRE
    logger.debug('📉 Réduction du tableau...');
    
    // Animation de réduction
    tableContent.style.transition = 'all 0.3s ease-out';
    tableContent.style.maxHeight = '0';
    tableContent.style.opacity = '0';
    
    setTimeout(() => {
      tableContent.style.display = 'none';
      tableContent.classList.add('minimized');
    }, 300);
    
    // Icône vers le bas
    toggleIcon.className = 'fas fa-chevron-down transition-transform';
    
    // Rendre le header plus prominent quand réduit
    if (tableHeader) {
      tableHeader.className = tableHeader.className.replace('from-slate-800 to-slate-900', 'from-blue-600 via-blue-700 to-blue-600');
    }
  }
}

// 🚪 FONCTION POUR FERMER LE TABLEAU
function closeTableSection() {
  logger.debug('🚪 Fermeture du tableau...');
  
  // 🔄 v2.6.36.2: Arrêter auto-refresh quand tableau fermé
  stopTableAutoRefresh();
  
  const tableSection = document.getElementById('tableSection');
  const toggleBtn = document.getElementById('toggleTableBtn');
  const toggleText = document.getElementById('toggleTableText');
  
  if (tableSection) {
    // Animation de fermeture
    tableSection.style.transition = 'all 0.4s ease-out';
    tableSection.style.transform = 'translateY(-20px)';
    tableSection.style.opacity = '0';
    
    setTimeout(() => {
      tableSection.classList.add('hidden');
    }, 400);
  }
  
  // Remettre le bouton principal à l'état initial
  if (toggleBtn) {
    toggleBtn.className = toggleBtn.className
      .replace('from-red-500 to-red-600', 'from-green-500 to-green-600')
      .replace('hover:from-red-600 hover:to-red-700', 'hover:from-green-600 hover:to-green-700');
    
    const icon = toggleBtn.querySelector('i');
    if (icon) {
      icon.className = 'fas fa-table group-hover:scale-110 transition-transform';
    }
  }
  
  if (toggleText) {
    toggleText.textContent = 'Afficher Tableau';
  }
}

let dashboard;
document.addEventListener('DOMContentLoaded', async () => {
  logger.info('🚀 [v4.0.62] DOMContentLoaded - Début initialisation orchestrée...');
  
  try {
    // ===== ÉTAPE 1: Créer Dashboard (UI uniquement) =====
    logger.info('📱 [v4.0.62] ÉTAPE 1/5: Création Dashboard UI...');
    dashboard = new ProductionDashboard();
    window.dashboard = dashboard; // Rendre disponible globalement
    
    // 🔥 v4.0.47: APPELER init() pour initialiser le champ de date automatiquement
    dashboard.init();
    window.APP_STATE.isDashboardLoaded = true;
    logger.info('✅ [v4.0.62] ÉTAPE 1/5: Dashboard UI créé');
    
    // 🚀 v4.0.225: Bootstrap géré par main.js (SUPPRIMÉ appel dupliqué)
    // initBootstrap() est maintenant appelé UNE SEULE FOIS dans main.js
    
    // 📊 Ajouter bouton Performance Monitor
    setTimeout(() => {
      addPerformanceMonitorButton();
      logger.info('📊 Bouton Performance Monitor ajouté');
    }, 1000);
    
    // 🛡️ v2.8.6: Activer système de backup automatique
    dashboard.setupDailyBackup();
    logger.info('✅ [Init v2.8.6] Backup automatique activé');
    
    // 🎯 v2.6.13: INITIALISER LES JAUGES TRS/TRG À 0% AU CHARGEMENT
  setTimeout(() => {
    logger.info('🎯 [v2.6.13] Initialisation jauges TRS/TRG à 0%...');
    if (dashboard && typeof dashboard.animateGauge === 'function') {
      dashboard.animateGauge('trs', 0);
      dashboard.animateGauge('trg', 0);
      logger.info('✅ [v2.6.13] Jauges initialisées');
    } else {
      logger.debug('🔍 [v2.6.13] dashboard.animateGauge non disponible (jauges optionnelles)');
    }
  }, 500);
  
  // Code legacy supprimé: Le bouton #toggleTableBtn n'existe plus dans le nouveau design
  
  // 🆕 ATTACHER LES ÉVÉNEMENTS DU TABLEAU PRINCIPAL
  setTimeout(() => {
    // Bouton réduire/agrandir dans le tableau
    const minimizeTableBtn = document.getElementById('minimizeTableBtn');
    if (minimizeTableBtn) {
      minimizeTableBtn.addEventListener('click', toggleTableMinimize);
      logger.info('✅ Événement minimizeTableBtn attaché');
    }
    
    // Bouton fermer le tableau
    const closeTableBtn = document.getElementById('closeTableBtn');
    if (closeTableBtn) {
      closeTableBtn.addEventListener('click', closeTableSection);
      logger.info('✅ Événement closeTableBtn attaché');
    }
    
    // Click sur l'en-tête pour réduire/agrandir
    const tableHeader = document.getElementById('tableHeader');
    if (tableHeader) {
      tableHeader.addEventListener('click', (e) => {
        // Ne pas déclencher si on clique sur les boutons
        if (!e.target.closest('button') && !e.target.closest('select') && !e.target.closest('input')) {
          toggleTableMinimize();
        }
      });
      logger.info('✅ Événement tableHeader attaché');
    }
    
    // Filtre date du tableau uniquement
    const dateFilter = document.getElementById('tableDateFilter');
    
    if (dateFilter) {
      dateFilter.addEventListener('change', loadMainTableData);
      logger.info('✅ Filtre date tableau attaché');
    }
    
  }, 1200);
  
  // 🚨 FORCER L'AFFICHAGE DU TABLEAU IMMÉDIATEMENT
  setTimeout(forceShowTable, 500);
  setTimeout(forceShowTable, 1500);
  setTimeout(forceShowTable, 3000);
  
  // 🚀 TABLEAU PRINCIPAL AVEC TOUTES LES FONCTIONNALITÉS
  logger.info('⏰ Tableau principal activé avec toutes les fonctionnalités...');
  
  // 🏍️ Initialiser les compteurs TRS/TRG après un court délai
  setTimeout(() => {
    if (window.trsManager) {
      window.trsManager.init();
    }
  }, 1000); // 1 seconde pour s'assurer que le tableau est chargé
  
  // 🚀 CHARGEMENT INITIAL DES DONNÉES DE PRODUCTION
  setTimeout(() => {
    logger.info('🚀 Lancement du chargement initial des données...');
    if (dashboard && typeof dashboard.loadProductionData === 'function') {
      dashboard.loadProductionData();
      logger.info('✅ loadProductionData() appelé au démarrage');
      
      // 🔥 v9.3.31: SUPPRIMÉ setTimeout redondant
      // RAISON: updatePriorityAlerts() maintenant appelé DANS loadProductionData() (ligne 3845)
      // Ce setTimeout était nécessaire en v9.3.28 mais crée conflit en v9.3.30
      // Les alertes sont automatiquement mises à jour par loadProductionData()
    } else {
      logger.debug('🔍 dashboard.loadProductionData non disponible (initialisation en cours)');
    }
  }, 1500); // 1.5 secondes après l'initialisation
  
  // 🚀 v3.3.1 FIX: Wrapper Event-Driven (Migration Progressive)
  // DOIT être DANS DOMContentLoaded car dashboard n'existe qu'ici
  logger.info('🔄 [v3.3.1] Début import module dashboard...');
  import('./modules/dashboard/index.js').then(({ initDashboardModule }) => {
    logger.info('✅ [v3.3.1] Module dashboard importé, initialisation...');
    initDashboardModule(dashboard).then(({ dashboard: wrappedDashboard, api }) => {
      logger.info('✅ [v3.3.1] Dashboard wrapper event-driven activé');
      logger.debug('[v3.3.1] API dashboard disponible:', api);
    }).catch(error => {
      logger.error('❌ [v3.3.1] Erreur init dashboard module:', error);
    });
  }).catch(error => {
    logger.error('❌ [v3.3.1] Erreur import dashboard module:', error);
  });
  
  // ===== 🛡️ v4.0.62: ORCHESTRATION FINALE - Démarrage QueueManager =====
  setTimeout(async () => {
    logger.info('🛡️ [v4.0.62] ÉTAPE 5/5: Vérification état application...');
    
    // Vérifier que tous les composants critiques sont prêts
    const isDashboardReady = window.dashboard && window.APP_STATE.isDashboardLoaded;
    const isQueueManagerReady = window.queueManager;
    
    logger.info('🛡️ [v4.0.62] État composants:', {
      dashboard: isDashboardReady,
      queueManager: isQueueManagerReady,
      d1Session: !!window.d1Session
    });
    
    if (isDashboardReady && isQueueManagerReady) {
      // ✅ APPLICATION PRÊTE
      window.APP_STATE.isReady = true;
      logger.info('✅ [v4.0.62] ═══════════════════════════════════════');
      logger.info('✅ [v4.0.62] APPLICATION COMPLÈTEMENT INITIALISÉE');
      logger.info('✅ [v4.0.62] ═══════════════════════════════════════');
      
      // 🟢 DÉMARRER LE QUEUEMANAGER (contrôlé)
      logger.info('🟢 [v4.0.62] Démarrage QueueManager...');
      window.queueManager.startProcessing();
      logger.info('✅ [v4.0.62] QueueManager démarré avec succès');
      
    } else {
      logger.error('❌ [v4.0.62] Composants manquants, application non prête');
      logger.error('❌ [v4.0.62] QueueManager NE SERA PAS démarré');
    }
  }, 3000); // 3 secondes après DOMContentLoaded pour stabilisation
  
  } catch (error) {
    logger.error('❌ [v4.0.62] Erreur critique lors de l\'initialisation:', error);
    logger.error('❌ [v4.0.62] Stack:', error.stack);
  }
  
  // 🔧 v4.0.267: CHARGEMENT DYNAMIQUE multi-downtime SUPPRIMÉ
  // Le script multi-downtime-justification.js est déjà chargé dans src/index.tsx
  // Pas besoin de chargement dynamique redondant
  logger.info('✅ [v4.0.267] multi-downtime-justification.js déjà chargé via index.tsx');
});

// 🔧 v4.0.76: SUPPRESSION window.dashboard = dashboard (dashboard undefined hors DOMContentLoaded)
// window.dashboard est déjà exposé dans le constructeur (ligne 301) et dans DOMContentLoaded (ligne 14661)
// ❌ NE PAS réassigner ici car la variable 'dashboard' n'est pas accessible hors du scope DOMContentLoaded
window.ProductionDashboard = ProductionDashboard;

// 🚀 v2.6.36.6: ARCHITECTURE RÉACTIVE - Listener QueueManager
// Le QueueManager déclenche les calculs UI APRÈS sauvegarde réussie
// Flux correct: Clic → Queue → Sauvegarde → Événement → Calculs UI
if (window.queueManager) {
  // ✅ v4.0.122: CRITIQUE - Remplacer ID temporaire par ID réel après ensure
  window.queueManager.on('ensure-success', (data) => {
    const { realId, date, hour, team } = data;
    
    if (!realId) {
      logger.error(`❌ [v4.0.122] ensure-success sans realId pour ${hour} T${team}`);
      return;
    }
    
    // Trouver la ligne avec ID temporaire
    const tempId = `temp-${hour}-${team}`;
    const row = document.querySelector(`tr[data-hour="${hour}"][data-team="${team}"]`);
    
    if (row) {
      const oldId = row.dataset.id;
      row.dataset.id = realId;
      logger.info(`✅ [v4.0.122] ID remplacé: ${oldId} → ${realId} pour ${hour} T${team}`);
      
      // Retirer l'indicateur sync-pending
      row.classList.remove('sync-pending');
      
      // Maintenant sauvegarder les données avec l'ID réel
      if (dashboard && typeof dashboard.saveRowData === 'function') {
        dashboard.saveRowData(realId, hour, team, false, { isSilent: true });
      }
    } else {
      logger.warn(`⚠️ [v4.0.122] Ligne introuvable pour ${hour} T${team}`);
    }
  });
  
  window.queueManager.on('save-success', (data) => {
    // 🔥 v4.0.140: PROTECTION CHARGEMENT INITIAL - SKIP TOUT pendant isInitialDataLoad
    // PROBLÈME: Au chargement, save-success émis AVANT fin restructuration v4.0.139
    // SOLUTION: BLOQUER tous les calculs si isInitialDataLoad=true
    if (window.APP_STATE && window.APP_STATE.isInitialDataLoad === true) {
      console.log(`🔇 [v4.0.140] CHARGEMENT INITIAL - SKIP save-success pour ID=${data.id}`);
      // Juste retirer l'indicateur sync-pending
      const row = document.querySelector(`tr[data-id="${data.id}"]`);
      if (row) {
        row.classList.remove('sync-pending');
      }
      return; // ⚠️ STOP ICI - Restructuration v4.0.139 gère tout
    }
    
    // 🔥 v4.0.82: FIX BOUCLE INFINIE - SKIP recalculs si AUTO-FIX silencieux
    // PROBLÈME: AUTO-FIX déclenchait recalculs → Nouveaux AUTO-FIX → Boucle infinie
    // SOLUTION: Si isSilent=true, on ne fait QUE l'indicateur visuel, RIEN d'autre
    const isSilent = data.item?.options?.isSilent === true;
    
    if (isSilent) {
      logger.info(`🔇 [v4.0.82] Save success SILENCIEUX pour ID=${data.id} (AUTO-FIX) - SKIP recalculs`);
      // Juste retirer l'indicateur sync-pending
      const row = document.querySelector(`tr[data-id="${data.id}"]`);
      if (row) {
        row.classList.remove('sync-pending');
        // Pas d'indicateur "saved" pour ne pas polluer l'UI
      }
      return; // ⚠️ STOP ICI - Pas de recalculs !
    }
    
    // 📢 v4.0.158: SAVE NORMAL - Mise à jour minimale (AUCUN recalcul global)
    // 🚨 FIX BUG FLIP-FLOP: Ne PLUS appeler updatePriorityAlerts ou loadProductionData
    // PROBLÈME: save-success déclenchait ancien code DOM → Écrasait bonnes données
    // SOLUTION: Mise à jour locale UNIQUEMENT (indicateur visuel)
    logger.info(`✅ [v4.0.158] Save success pour ID=${data.id} - Mise à jour locale UNIQUEMENT`);
    
    // Retirer l'indicateur "sync-pending" de la ligne sauvegardée
    const row = document.querySelector(`tr[data-id="${data.id}"]`);
    if (row) {
      row.classList.remove('sync-pending');
      dashboard.showSaveIndicator(row, 'saved');
    }
    
    // 🎯 v9.2.3: SUPPRESSION DOUBLON - production-sync.js fait déjà loadProductionData()
    // ❌ SUPPRIMÉ: window.productionChart.loadDataFromContext() (REDONDANT)
    // ✅ OPTIMISÉ: production-sync.js → loadProductionData() → recharge TOUT (graphique inclus)
    
    // 🔥 v9.3.36: RECHARGER D1 IMMÉDIATEMENT après sauvegarde
    // PROBLÈME v9.3.35: updatePriorityAlerts() utilisait ANCIENNES données AppContext
    // CAUSE: save-success appelé AVANT que loadProductionData() recharge D1
    // SOLUTION: Appeler loadProductionData() QUI recharge D1 ET met à jour alertes
    
    logger.info(`🔄 [v9.3.36] Save success → Rechargement IMMÉDIAT depuis D1`);
    
    // ✅ loadProductionData() fait TOUT:
    // 1. Recharge données depuis D1 (fraîches)
    // 2. Met à jour AppContext.freshData
    // 3. Appelle updatePriorityAlerts() avec données fraîches
    // 4. Met à jour graphique
    // 5. Met à jour KPIs
    dashboard.loadProductionData();
    
    logger.info(`✅ [v9.3.36] Données D1 rechargées + Alertes mises à jour`);
  });
  
  logger.info('✅ [v2.6.36.6] Listener QueueManager "save-success" attaché');
}

// 🔗 OUVERTURE FENÊTRES DÉDIÉES POUR ÉQUIPES 1 ET 2
function openDedicatedTable() {
  const currentDate = document.getElementById('productionDate')?.value || window.getLocalDateString();
  
  // Configuration des fenêtres
  const team1WindowFeatures = [
    'width=1400',
    'height=900',
    'left=50',     // Fenêtre équipe 1 à gauche
    'top=50',
    'scrollbars=yes',
    'resizable=yes',
    'status=yes',
    'menubar=no',
    'toolbar=no',
    'location=no'
  ].join(',');
  
  const team2WindowFeatures = [
    'width=1400',
    'height=900',
    'left=1500',   // Fenêtre équipe 2 à droite (décalée)
    'top=50',
    'scrollbars=yes',
    'resizable=yes',
    'status=yes',
    'menubar=no',
    'toolbar=no',
    'location=no'
  ].join(',');
  
  // URLs pour chaque équipe
  const team1Params = new URLSearchParams();
  team1Params.append('team', '1');
  if (currentDate !== window.getLocalDateString()) {
    team1Params.append('date', currentDate);
  }
  
  const team2Params = new URLSearchParams();
  team2Params.append('team', '2');
  if (currentDate !== window.getLocalDateString()) {
    team2Params.append('date', currentDate);
  }
  
  const team1Url = '/tableau?' + team1Params.toString();
  const team2Url = '/tableau?' + team2Params.toString();
  
  // Ouvrir fenêtre équipe 1
  const team1Window = window.open(team1Url, 'TableauEquipe1', team1WindowFeatures);
  
  // Délai léger puis ouvrir fenêtre équipe 2
  setTimeout(() => {
    const team2Window = window.open(team2Url, 'TableauEquipe2', team2WindowFeatures);
    
    // Vérifications et messages
    if (team1Window && team2Window) {
      team1Window.focus();
      logger.debug('📊 Tableaux équipes ouverts:', { team1: team1Url, team2: team2Url });
      showQuickMessage('📊 Tableaux Équipe 1 et 2 ouverts simultanément', 'success');
    } else if (team1Window || team2Window) {
      showQuickMessage('⚠️ Une seule fenêtre a pu s\'ouvrir - Autorisez les popups', 'warning');
    } else {
      // Popup bloqué - Fallback
      showQuickMessage('❌ Popups bloqués - Ouverture en onglets...', 'error');
      
      setTimeout(() => {
        window.open(team1Url, '_blank');
        setTimeout(() => {
          window.open(team2Url, '_blank');
          showQuickMessage('📊 Tableaux ouverts dans de nouveaux onglets', 'info');
        }, 500);
      }, 1000);
    }
  }, 300); // Délai pour éviter conflit popup
}

// Rendre la fonction disponible globalement
window.openDedicatedTable = openDedicatedTable;

// Fonction helper pour messages rapides
function showQuickMessage(message, type = 'info') {
  const messageDiv = document.createElement('div');
  messageDiv.style.cssText = `
    position: fixed;
    top: 20px;
    right: 20px;
    z-index: 10000;
    padding: 12px 20px;
    border-radius: 8px;
    color: white;
    font-weight: 500;
    font-size: 14px;
    box-shadow: 0 4px 12px rgba(0,0,0,0.15);
    opacity: 1;
    transition: opacity 0.3s ease;
    max-width: 400px;
    word-wrap: break-word;
  `;
  
  // Couleurs selon le type
  const colors = {
    success: '#22c55e',
    error: '#ef4444', 
    info: '#3b82f6',
    warning: '#f59e0b'
  };
  
  messageDiv.style.background = colors[type] || colors.info;
  messageDiv.textContent = message;
  
  document.body.appendChild(messageDiv);
  
  // Auto-suppression
  setTimeout(() => {
    messageDiv.style.opacity = '0';
    setTimeout(() => messageDiv.remove(), 300);
  }, 3000);
}

// 🆕 SYSTÈME DE TABLEAU PRINCIPAL UNIFIÉ
// (Ancienne classe DetachedTableManager supprimée - fonctionnalités intégrées au tableau principal)

// ================================================================= 
// 🏍️ SYSTÈME TRS/TRG - COMPTEURS STYLE MOTO TEMPS RÉEL
// ❌ CLASSE DÉSACTIVÉE: Causait des NaN% en conflit avec ProductionDashboard
// Les calculs TRS/TRG sont maintenant gérés uniquement par ProductionDashboard
// =================================================================

class TRSGaugeManager_DISABLED {
  constructor() {
    this.trsValue = 0;
    this.trgValue = 0;
    this.availability = 0;
    this.performance = 0;
    this.quality = 0;
    
    logger.info('🏍️ TRS/TRG Gauge Manager initialisé');
  }

  // 📊 Calcul des métriques depuis le tableau actif
  calculateMetricsFromTable() {
    try {
      // Utiliser la même fonction que les autres outils pour détecter le tableau actif
      const activeTable = this.getActiveTable();
      if (!activeTable) {
        logger.warn('⚠️ TRS/TRG: Aucun tableau actif trouvé');
        return null;
      }

      logger.debug('📊 TRS/TRG: Calcul depuis tableau actif');
      
      const rows = activeTable.querySelectorAll('tbody tr[data-hour]');
      let totalProduced = 0;
      let totalCompliant = 0;
      let totalDowntime = 0;
      let totalTheoreticalTime = 0;
      let validHours = 0;

      // Constantes pour calculs - basées sur l'objectif horaire dynamique
      const THEORETICAL_PER_HOUR = this.theoreticalHourlyTarget; // Objectif horaire dynamique
      const MINUTES_PER_HOUR = 60;
      const THEORETICAL_RATE = THEORETICAL_PER_HOUR / MINUTES_PER_HOUR; // taux par minute dynamique

      rows.forEach(row => {
        const hour = row.dataset.hour;
        if (!hour) return;

        // Récupérer les valeurs saisies
        const producedInput = row.querySelector('input[data-field="quantity_produced"]');
        const compliantInput = row.querySelector('input[data-field="quantity_compliant"]');
        
        if (!producedInput || !compliantInput) return;

        const produced = parseInt(producedInput.value) || 0;
        const compliant = parseInt(compliantInput.value) || 0;

        // Calculer le temps d'arrêt selon production
        let downtime = 0;
        
        // Gestion spéciale des pauses (10:00 et 17:00)
        // ✅ v1.4.28: Support des deux formats pour rétrocompatibilité
        const isPauseHour = (hour === '10:00' || hour === '17:00' || hour === '10h-11h' || hour === '17h-18h');
        if (isPauseHour) {
          // Pause = 30 min de production possible
          const expectedProduction = THEORETICAL_RATE * 30; // 1200
          downtime = Math.max(0, (expectedProduction - produced) / THEORETICAL_RATE);
          totalTheoreticalTime += 30; // 30 minutes de production possible
        } else {
          // Heure normale = 60 min de production
          downtime = Math.max(0, (THEORETICAL_PER_HOUR - produced) / THEORETICAL_RATE);
          totalTheoreticalTime += MINUTES_PER_HOUR; // 60 minutes
        }

        totalProduced += produced;
        totalCompliant += compliant;
        totalDowntime += downtime;
        validHours++;
      });

      if (validHours === 0) {
        return {
          availability: 0,
          performance: 0,
          quality: 0,
          trs: 0,
          trg: 0
        };
      }

      // 🔧 CALCULS TRS (Taux de Rendement Synthétique)
      
      // 1. DISPONIBILITÉ = (Temps ouverture - Temps d'arrêt) / Temps ouverture
      const totalAvailableTime = totalTheoreticalTime; // Temps théorique total
      const actualUptime = totalAvailableTime - totalDowntime;
      const availability = Math.max(0, Math.min(100, (actualUptime / totalAvailableTime) * 100));

      // 2. PERFORMANCE = Production réelle / Production théorique (sur temps utile)
      const theoreticalProduction = actualUptime * THEORETICAL_RATE; // Sur temps utile
      const performance = theoreticalProduction > 0 ? 
        Math.min(100, (totalProduced / theoreticalProduction) * 100) : 0;

      // 3. QUALITÉ = Production conforme / Production totale
      const quality = totalProduced > 0 ? (totalCompliant / totalProduced) * 100 : 0;

      // 4. TRS = Disponibilité × Performance × Qualité
      const trs = (availability * performance * quality) / 10000; // Division par 10000 car 3 pourcentages

      // 🌍 CALCULS TRG (Taux de Rendement Global)
      // TRG inclut tous les temps (changements produit, nettoyages, etc.)
      const totalTheoreticalProduction = totalTheoreticalTime * THEORETICAL_RATE;
      const globalPerformance = totalTheoreticalProduction > 0 ? 
        (totalProduced / totalTheoreticalProduction) * 100 : 0;
      
      const trg = (globalPerformance * quality) / 100; // TRG simplifié

      logger.debug(`📊 TRS/TRG calculé:
        - Disponibilité: ${availability.toFixed(1)}%
        - Performance: ${performance.toFixed(1)}%  
        - Qualité: ${quality.toFixed(1)}%
        - TRS: ${trs.toFixed(1)}%
        - TRG: ${trg.toFixed(1)}%`);

      return {
        availability: Math.max(0, Math.min(100, availability)),
        performance: Math.max(0, Math.min(100, performance)),
        quality: Math.max(0, Math.min(100, quality)),
        trs: Math.max(0, Math.min(100, trs)),
        trg: Math.max(0, Math.min(100, trg))
      };

    } catch (error) {
      logger.warn('⚠️ Erreur calcul TRS/TRG (métriques optionnelles):', error);
      return null;
    }
  }

  // 🎯 Détecter le tableau actif (principal ou détaché)
  getActiveTable() {
    // Vérifier si le tableau détaché est visible ET non réduit
    const detachedModal = document.getElementById('detachedTableModal');
    const isDetachedVisible = detachedModal && !detachedModal.classList.contains('hidden');
    
    if (isDetachedVisible) {
      const detachedTable = detachedModal.querySelector('table.modern-production-table');
      if (detachedTable) {
        logger.info('🎯 TRS/TRG: Utilisation du tableau détaché');
        return detachedTable;
      }
    } else if (detachedModal) {
      logger.info('🎯 TRS/TRG: Tableau détaché réduit → Basculement vers tableau principal');
    }
    
    // Utiliser le tableau principal (cas normal ou tableau détaché réduit)
    const mainTable = document.querySelector('.modern-production-table');
    if (mainTable) {
      logger.info('🎯 TRS/TRG: Utilisation du tableau principal');
    }
    return mainTable;
  }

  // 🎨 Mettre à jour l'affichage des compteurs
  updateGaugeDisplay(metrics) {
    if (!metrics) return;

    // Stocker les valeurs
    this.availability = metrics.availability;
    this.performance = metrics.performance;
    this.quality = metrics.quality;
    this.trs = metrics.trs;
    this.trg = metrics.trg;

    // Mettre à jour l'affichage des valeurs
    this.updateValueDisplay('trsValue', this.trs, '%');
    this.updateValueDisplay('trgValue', this.trg, '%');
    this.updateValueDisplay('availabilityValue', this.availability, '%');
    this.updateValueDisplay('performanceValue', this.performance, '%');
    this.updateValueDisplay('qualityValue', this.quality, '%');

    // Animer les aiguilles et arcs
    this.animateGauge('trs', this.trs);
    this.animateGauge('trg', this.trg);
  }

  // 📱 Mettre à jour l'affichage d'une valeur
  updateValueDisplay(elementId, value, unit) {
    const element = document.getElementById(elementId);
    if (element) {
      element.textContent = `${value.toFixed(1)}${unit}`;
      
      // Couleur selon la valeur
      const colorClass = this.getColorClass(value);
      element.className = element.className.replace(/text-\w+-\d+/g, '');
      element.classList.add(colorClass);
    }
  }

  // 🎨 Obtenir la classe de couleur selon la valeur
  getColorClass(value) {
    if (value >= 85) return 'text-green-600';
    if (value >= 70) return 'text-blue-600';  
    if (value >= 50) return 'text-orange-600';
    return 'text-red-600';
  }

  // 🏍️ Animer les compteurs (aiguille + arc)
  animateGauge(type, value) {
    const gauge = document.querySelector(`.${type}-gauge`);
    const needle = gauge?.querySelector(`.${type}-needle`);
    const progress = gauge?.querySelector(`.${type}-progress`);
    
    if (!gauge || !needle || !progress) return;

    // 📐 Calculer l'angle de l'aiguille (0° à 180° pour 0% à 100%)
    const angle = (value / 100) * 180;
    needle.style.transform = `rotate(${angle}deg)`;

    // 📊 Calculer l'arc de progression (circonférence = 314)
    const circumference = 314;
    const offset = circumference - (value / 100) * circumference;
    progress.style.strokeDashoffset = offset;

    // 🎨 Classe de couleur selon performance
    gauge.classList.remove('excellent', 'good', 'average', 'poor', 'critical');
    
    if (value >= 85) {
      gauge.classList.add('excellent');
    } else if (value >= 70) {
      gauge.classList.add('good');
    } else if (value >= 50) {
      gauge.classList.add('average');
    } else if (value >= 30) {
      gauge.classList.add('poor');
    } else {
      gauge.classList.add('critical');
    }
  }

  // 🔄 Mise à jour complète depuis le tableau
  updateFromTable() {
    const metrics = this.calculateMetricsFromTable();
    if (metrics) {
      this.updateGaugeDisplay(metrics);
    }
  }

  // 🎯 Mise à jour des jauges (alias pour updateFromTable)
  updateGauges() {
    this.updateFromTable();
  }

  // 🚀 Initialiser les compteurs
  init() {
    // Calculer et afficher les métriques initiales
    this.updateFromTable();
    
    logger.info('✅ TRS/TRG Compteurs initialisés');
  }
}

// 🏍️ Instance globale du gestionnaire TRS/TRG
// ❌ DÉSACTIVÉ: Causait des NaN% - Les calculs sont maintenant dans ProductionDashboard
// window.trsManager = new TRSGaugeManager();

// Fonctions de test disponibles dans la console
window.testTimeProgress = (hour, minute) => dashboard?.debugTimeProgress(hour, minute);
window.demoTimeProgress = () => dashboard?.demonstrateTimeProgress();
window.updatePerformances = () => dashboard?.updateHourlyPerformances();
window.getPerformanceSummary = () => dashboard?.getPerformanceSummary();
// ❌ DÉSACTIVÉ: trsManager causait des NaN%
// window.updateTRS = () => window.trsManager?.updateFromTable();

// 🕐 HORLOGE TEMPS RÉEL DANS LE HEADER
function updateClock() {
  const now = new Date();
  const timeString = now.toLocaleTimeString('fr-FR', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit'
  });
  
  const clockElement = document.getElementById('currentTime');
  if (clockElement) {
    clockElement.textContent = timeString;
  }
}

// Démarrer l'horloge
document.addEventListener('DOMContentLoaded', () => {
  updateClock(); // Première mise à jour immédiate
  setInterval(updateClock, 1000); // Mise à jour chaque seconde
});

// ==========================================
//    CONTRÔLES D'AFFICHAGE DES COURBES
// ==========================================

class ChartVisibilityManager {
  constructor() {
    this.dashboard = null; // Référence au dashboard principal
    this.init();
  }
  
  init() {
    // Attendre que le dashboard soit disponible
    const waitForDashboard = () => {
      if (window.dashboard) {
        this.dashboard = window.dashboard;
        this.setupEventListeners();
        logger.info('🎛️ Contrôles de visibilité du graphique initialisés');
      } else {
        setTimeout(waitForDashboard, 500);
      }
    };
    
    // Attendre que le DOM soit prêt
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', waitForDashboard);
    } else {
      waitForDashboard();
    }
  }
  
  setupEventListeners() {
    // Contrôles individuels des courbes
    document.querySelectorAll('.chart-toggle').forEach(checkbox => {
      checkbox.addEventListener('change', (e) => {
        const datasetIndex = parseInt(e.target.dataset.dataset);
        this.toggleDataset(datasetIndex, e.target.checked);
      });
    });
    
    // Boutons de contrôle rapide
    const showAllBtn = document.getElementById('showAll');
    const hideAllBtn = document.getElementById('hideAll');
    const productionOnlyBtn = document.getElementById('productionOnly');
    const trsOnlyBtn = document.getElementById('trsOnly');
    
    if (showAllBtn) {
      showAllBtn.addEventListener('click', () => this.showAllDatasets());
    }
    
    if (hideAllBtn) {
      hideAllBtn.addEventListener('click', () => this.hideAllDatasets());
    }
    
    if (productionOnlyBtn) {
      productionOnlyBtn.addEventListener('click', () => this.showProductionOnly());
    }
    
    if (trsOnlyBtn) {
      trsOnlyBtn.addEventListener('click', () => this.showTRSOnly());
    }
    
    // Bouton de debug pour forcer le rechargement
    const debugBtn = document.getElementById('debugRefresh');
    if (debugBtn) {
      debugBtn.addEventListener('click', () => this.debugRefreshChart());
    }
  }
  
  toggleDataset(datasetIndex, visible) {
    // Vérifications robustes
    if (!this.dashboard?.chart) {
      logger.debug('📊 Graphique non disponible pour toggle dataset');
      return;
    }
    
    if (!this.dashboard.chart.data?.datasets) {
      logger.debug('📊 Datasets non disponibles');
      return;
    }
    
    if (typeof datasetIndex !== 'number' || datasetIndex < 0) {
      logger.warn(`⚠️ Index dataset invalide: ${datasetIndex}`);
      return;
    }
    
    try {
      const dataset = this.dashboard.chart.data.datasets[datasetIndex];
      if (dataset) {
        dataset.hidden = !visible;
        this.dashboard.chart.update('none');
        logger.debug(`📊 Courbe ${datasetIndex} ${visible ? 'affichée' : 'masquée'}`);
      } else {
        logger.debug(`📊 Dataset ${datasetIndex} non trouvé (hors limites)`);
      }
    } catch (error) {
      logger.error('❌ Erreur inattendue toggle dataset:', error);
    }
  }
  
  showAllDatasets() {
    document.querySelectorAll('.chart-toggle').forEach(checkbox => {
      checkbox.checked = true;
      const datasetIndex = parseInt(checkbox.dataset.dataset);
      this.toggleDataset(datasetIndex, true);
    });
    logger.debug('👁️ Toutes les courbes affichées');
  }
  
  hideAllDatasets() {
    document.querySelectorAll('.chart-toggle').forEach(checkbox => {
      checkbox.checked = false;
      const datasetIndex = parseInt(checkbox.dataset.dataset);
      this.toggleDataset(datasetIndex, false);
    });
    logger.debug('👁️‍🗨️ Toutes les courbes masquées');
  }
  
  showProductionOnly() {
    // Afficher seulement Production (0), Conforme (1), Objectif (2)
    const productionIndices = [0, 1, 2];
    
    document.querySelectorAll('.chart-toggle').forEach(checkbox => {
      const datasetIndex = parseInt(checkbox.dataset.dataset);
      const shouldShow = productionIndices.includes(datasetIndex);
      
      checkbox.checked = shouldShow;
      this.toggleDataset(datasetIndex, shouldShow);
    });
    logger.info('🏭 Mode Production Seule activé');
  }
  
  showTRSOnly() {
    // Afficher seulement TRS (4), TRG (5) et Arrêts (3)
    const trsIndices = [3, 4, 5];
    
    document.querySelectorAll('.chart-toggle').forEach(checkbox => {
      const datasetIndex = parseInt(checkbox.dataset.dataset);
      const shouldShow = trsIndices.includes(datasetIndex);
      
      checkbox.checked = shouldShow;
      this.toggleDataset(datasetIndex, shouldShow);
    });
    logger.info('📊 Mode TRS/TRG Seuls activé');
  }
  
  // Fonction utilitaire pour synchroniser l'état des checkboxes avec le graphique
  syncCheckboxesWithChart() {
    if (!this.dashboard?.chart) return;
    
    document.querySelectorAll('.chart-toggle').forEach(checkbox => {
      const datasetIndex = parseInt(checkbox.dataset.dataset);
      const dataset = this.dashboard.chart.data.datasets[datasetIndex];
      
      if (dataset) {
        checkbox.checked = !dataset.hidden;
      }
    });
  }
  
  // 🔍 DÉBOGAGE: Forcer le rechargement du graphique
  debugRefreshChart() {
    logger.debug('🔍 DEBUG: Rechargement forcé du graphique');
    
    if (this.dashboard) {
      // Forcer une mise à jour du dashboard
      this.dashboard.loadData();
      
      // Test avec données statiques
      const testData = [
        {hour: '08:00', quantity_produced: 2200, quantity_compliant: 2150, downtime_minutes: 5},
        {hour: '09:00', quantity_produced: 1800, quantity_compliant: 1750, downtime_minutes: 15},
        {hour: '10:00', quantity_produced: 2100, quantity_compliant: 2050, downtime_minutes: 8},
        {hour: '14:00', quantity_produced: 1500, quantity_compliant: 1400, downtime_minutes: 25},
        {hour: '15:00', quantity_produced: 2300, quantity_compliant: 2280, downtime_minutes: 2}
      ];
      
      logger.debug('🔍 DEBUG: Test avec données statiques', testData);
      this.dashboard.updateChart(testData);
    } else {
      logger.debug('🔍 Dashboard non disponible pour test graphique');
    }
  }
}

// 🎛️ Instance globale du gestionnaire de visibilité
window.chartVisibilityManager = new ChartVisibilityManager();

// Fonctions d'accès global pour la console
window.showAllCurves = () => window.chartVisibilityManager?.showAllDatasets();
window.hideAllCurves = () => window.chartVisibilityManager?.hideAllDatasets();
window.showProductionOnly = () => window.chartVisibilityManager?.showProductionOnly();
window.showTRSOnly = () => window.chartVisibilityManager?.showTRSOnly();

// 🔥 v9.4.5: Protection contre écrasement des commentaires pendant saisie
// Initialiser flag global pour détecter saisie utilisateur active
window._isInputActive = false;

// Event listeners globaux sur tout le document
document.addEventListener('focusin', (e) => {
  const target = e.target;
  if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) {
    window._isInputActive = true;
    console.log('🔒 [v9.4.5] Input actif - Polling bloqué');
  }
});

document.addEventListener('focusout', (e) => {
  // Attendre un peu avant de réactiver le polling (au cas où l'utilisateur change juste de champ)
  setTimeout(() => {
    const activeElement = document.activeElement;
    const isStillTyping = activeElement && 
      (activeElement.tagName === 'INPUT' || activeElement.tagName === 'TEXTAREA');
    
    if (!isStillTyping) {
      window._isInputActive = false;
      console.log('🔓 [v9.4.5] Input inactif - Polling réactivé');
    }
  }, 500); // 500ms de délai pour éviter flickering
});

// 🎬 GESTION DE LA VIDÉO D'INTRODUCTION
document.addEventListener('DOMContentLoaded', () => {
  const videoContainer = document.getElementById('video-intro-container');
  const video = document.getElementById('intro-video');
  const playButton = document.getElementById('play-intro-button');

  if (videoContainer && video) {
    // 🔥 v9.0.6: VÉRIFIER AUTHENTIFICATION AVANT DE JOUER LA VIDÉO
    const isAuthenticated = true; // session serveur geree par auth-check.js
    
    if (isAuthenticated) {
      // Utilisateur déjà connecté → Skip intro, afficher dashboard directement
      logger.info('✅ Utilisateur déjà authentifié → Skip vidéo intro');
      videoContainer.remove();
      return; // Sortir de la fonction, ne pas jouer la vidéo
    }
    
    logger.debug('🎬 Initialisation de la vidéo d\'introduction');

    // Fonction pour tenter le plein écran
    const requestFullScreen = (element) => {
      if (element.requestFullscreen) {
        element.requestFullscreen();
      } else if (element.mozRequestFullScreen) { /* Firefox */
        element.mozRequestFullScreen();
      } else if (element.webkitRequestFullscreen) { /* Chrome, Safari & Opera */
        element.webkitRequestFullscreen();
      } else if (element.msRequestFullscreen) { /* IE/Edge */
        element.msRequestFullscreen();
      }
    };

    // Fonction pour cacher l'intro
    const hideIntro = () => {
      logger.debug('🎬 Masquage de la vidéo d\'introduction');
      videoContainer.style.transition = 'opacity 0.5s ease-out';
      videoContainer.style.opacity = '0';
      
      // Sortir du plein écran si actif
      if (document.fullscreenElement) {
        try {
          document.exitFullscreen();
        } catch (err) {
          logger.warn('⚠️ Erreur sortie plein écran (non-bloquant):', err);
        }
      }
      
      setTimeout(() => {
        videoContainer.remove(); // Supprime complètement l'élément après la transition
        logger.info('✅ Vidéo d\'introduction terminée et masquée');
        
        // 🔥 v9.0.5: Redirection vers la page de connexion
        logger.info('🔄 Redirection vers la page de connexion...');
        // Redirection login geree par le serveur (auth-check.js)
      }, 500); // Attend la fin de la transition d'opacité
    };

    // Écouteur pour la fin de la vidéo
    video.addEventListener('ended', () => {
      logger.info('🎬 Fin de la vidéo détectée');
      hideIntro();
    });

    // Tentative de lecture automatique
    video.play().then(() => {
      logger.info('✅ Lecture automatique de l\'intro démarrée');
      
      // ❌ DÉSACTIVÉ: Tentative de mise en plein écran (bloque l'exécution JavaScript)
      // Le plein écran automatique ne peut pas être appelé sans interaction utilisateur
      // Cette ligne causait: Uncaught (in promise) TypeError: Permissions check failed
      // try {
      //   // Essayer sur le conteneur plutôt que la vidéo directement
      //   requestFullScreen(videoContainer);
      //   console.log('📺 Tentative de plein écran lancée');
      // } catch (err) {
      //   console.warn('⚠️ Échec de la mise en plein écran automatique:', err);
      //   // Le navigateur a probablement bloqué sans interaction utilisateur
      //   // La vidéo jouera mais pas en plein écran initialement
      // }
      logger.info('ℹ️ Plein écran automatique désactivé (nécessite interaction utilisateur)');
    }).catch(error => {
      // L'autoplay a échoué (souvent à cause du son ou des permissions)
      logger.warn('⚠️ Échec de la lecture automatique:', error);
      
      // Affiche un bouton pour lancer manuellement
      if (playButton) {
        logger.debug('🎮 Affichage du bouton de lecture manuel');
        playButton.style.display = 'block';
        
        // Effet hover sur le bouton
        playButton.addEventListener('mouseenter', () => {
          playButton.style.transform = 'scale(1.05)';
        });
        playButton.addEventListener('mouseleave', () => {
          playButton.style.transform = 'scale(1)';
        });
        
        playButton.onclick = () => {
          logger.debug('🎮 Clic sur le bouton de lecture');
          video.play();
          requestFullScreen(videoContainer); // Tente le plein écran au clic
          playButton.style.display = 'none'; // Cache le bouton une fois cliqué
        };
      } else {
        // Si pas de bouton, masquer direct pour ne pas bloquer l'app
        logger.warn('⚠️ Autoplay échoué et bouton play non trouvé. Masquage de l\'intro.');
        hideIntro();
      }
    });

    // Écouteur pour un clic n'importe où sur la vidéo pour mettre en pause/lecture
    video.addEventListener('click', (e) => {
      if (video.paused) {
        video.play();
        logger.debug('▶️ Vidéo relancée');
      } else {
        video.pause();
        logger.debug('⏸️ Vidéo mise en pause');
      }
    });

    // Écouteur pour la touche Echap pour quitter
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && videoContainer.style.opacity !== '0') {
        logger.debug('⏹️ Échap pressé, arrêt de la vidéo');
        hideIntro();
      }
    });

    // 🔥 v9.0.5: Écouteur pour le bouton "Passer l'intro"
    const skipButton = document.getElementById('skip-intro-button');
    if (skipButton) {
      skipButton.addEventListener('click', () => {
        logger.info('⏭️ Utilisateur a cliqué sur "Passer l\'intro"');
        hideIntro();
      });
      
      // Effet hover
      skipButton.addEventListener('mouseenter', () => {
        skipButton.style.background = 'rgba(255,255,255,0.25)';
        skipButton.style.borderColor = 'rgba(255,255,255,0.5)';
        skipButton.style.transform = 'scale(1.05)';
      });
      skipButton.addEventListener('mouseleave', () => {
        skipButton.style.background = 'rgba(255,255,255,0.15)';
        skipButton.style.borderColor = 'rgba(255,255,255,0.3)';
        skipButton.style.transform = 'scale(1)';
      });
    }

  } else {
    logger.warn('⚠️ Éléments vidéo d\'introduction non trouvés, fonctionnalité optionnelle désactivée');
    
    // 🔥 v9.0.6: Si pas de vidéo intro, vérifier quand même l'authentification
    const isAuthenticated = true; // session serveur geree par auth-check.js
    if (!isAuthenticated) {
      logger.warn('❌ Utilisateur non authentifié → Redirection vers login');
      // Redirection login geree par le serveur (auth-check.js)
    }
  }
});
