/**
 * 🔧 CORRECTIFS: Double Zéro & Persistance Justifications
 * Version: 1.0.0
 * 
 * FONCTIONNALITÉS:
 * 1. Préserver les valeurs "00" au lieu de les convertir en 0
 * 2. Sauvegarder les justifications d'arrêt dans localStorage
 * 3. Restaurer les justifications après actualisation du navigateur
 */

(function() {
  'use strict';

  const logger = window.logger || console;
  const STORAGE_KEY_PREFIX = 'downtime_justifications_';

  /**
   * 1️⃣ CORRECTIF: Préserver les valeurs "00" comme STRING
   */
  function fixDoubleZeroHandling() {
    logger.info('🔧 [FIX] Application du correctif pour préserver "00" comme STRING');

    // Observer les changements du DOM pour les inputs dynamiques
    const observeInputs = () => {
      const quantityInputs = document.querySelectorAll('input[id*="produced"], input[id*="compliant"], input[name*="quantity"]');
      
      quantityInputs.forEach(input => {
        // Éviter de ré-attacher si déjà fait
        if (input.dataset.doubleZeroFixed) return;
        input.dataset.doubleZeroFixed = 'true';
        
        // Marquer si c'est "00" lors de la saisie
        input.addEventListener('input', function(e) {
          const rawValue = e.target.value;
          
          if (rawValue === '00') {
            e.target.dataset.isDoubleZero = 'true';
          } else {
            delete e.target.dataset.isDoubleZero;
          }
        });

        // Préserver "00" lors du blur (empêcher conversion automatique)
        input.addEventListener('blur', function(e) {
          // Si marqué comme "00", s'assurer qu'il reste "00"
          if (e.target.dataset.isDoubleZero === 'true') {
            if (e.target.value === '0') {
              e.target.value = '00';
            }
          }
        });
      });
    };

    // Exécuter immédiatement
    observeInputs();

    // Observer les mutations pour les éléments dynamiques
    const observer = new MutationObserver(() => {
      observeInputs();
    });

    observer.observe(document.body, {
      childList: true,
      subtree: true
    });

    logger.info('✅ [FIX] Correctif "00" appliqué (stockage STRING)');
    logger.info('   - "00" sera stocké comme: "00" (TEXT)');
    logger.info('   - "0" sera stocké comme: "0" (TEXT)');
    logger.info('   - "" sera stocké comme: null');
  }

  /**
   * 2️⃣ FONCTION: Générer une clé de stockage unique
   */
  function getStorageKey(date, team, hour) {
    return `${STORAGE_KEY_PREFIX}${date}_team${team}_h${hour}`;
  }

  /**
   * 3️⃣ FONCTION: Sauvegarder les justifications dans localStorage
   */
  function saveJustificationsToLocalStorage(date, team, hour, justifications) {
    try {
      const key = getStorageKey(date, team, hour);
      const data = {
        date,
        team,
        hour,
        justifications,
        timestamp: new Date().toISOString()
      };
      
      localStorage.setItem(key, JSON.stringify(data));
      logger.info(`✅ [PERSISTENCE] Justifications sauvegardées: ${key}`, justifications);
      
      return true;
    } catch (error) {
      logger.error('❌ [PERSISTENCE] Erreur sauvegarde justifications:', error);
      return false;
    }
  }

  /**
   * 4️⃣ FONCTION: Charger les justifications depuis localStorage
   */
  function loadJustificationsFromLocalStorage(date, team, hour) {
    try {
      const key = getStorageKey(date, team, hour);
      const dataStr = localStorage.getItem(key);
      
      if (!dataStr) {
        logger.debug(`ℹ️ [PERSISTENCE] Aucune justification trouvée pour ${key}`);
        return null;
      }
      
      const data = JSON.parse(dataStr);
      logger.info(`✅ [PERSISTENCE] Justifications chargées: ${key}`, data.justifications);
      
      return data.justifications;
    } catch (error) {
      logger.error('❌ [PERSISTENCE] Erreur chargement justifications:', error);
      return null;
    }
  }

  /**
   * 5️⃣ FONCTION: Nettoyer les anciennes justifications (> 30 jours)
   */
  function cleanOldJustifications() {
    try {
      const now = new Date();
      const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
      let cleanedCount = 0;

      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        
        if (key && key.startsWith(STORAGE_KEY_PREFIX)) {
          const dataStr = localStorage.getItem(key);
          
          try {
            const data = JSON.parse(dataStr);
            const dataDate = new Date(data.timestamp);
            
            if (dataDate < thirtyDaysAgo) {
              localStorage.removeItem(key);
              cleanedCount++;
            }
          } catch (e) {
            // Données corrompues, supprimer
            localStorage.removeItem(key);
            cleanedCount++;
          }
        }
      }

      if (cleanedCount > 0) {
        logger.info(`🧹 [PERSISTENCE] ${cleanedCount} anciennes justifications nettoyées`);
      }
    } catch (error) {
      logger.error('❌ [PERSISTENCE] Erreur nettoyage:', error);
    }
  }

  /**
   * 6️⃣ FONCTION: Intercepter les sauvegardes de justifications
   */
  function interceptJustificationSaves() {
    // Écouter les événements personnalisés de sauvegarde
    window.addEventListener('downtimeJustificationSaved', function(e) {
      const { date, team, hour, justifications } = e.detail;
      
      if (date && team !== undefined && hour !== undefined && justifications) {
        saveJustificationsToLocalStorage(date, team, hour, justifications);
      }
    });

    logger.info('✅ [PERSISTENCE] Interception des sauvegardes configurée');
  }

  /**
   * 7️⃣ FONCTION: Restaurer les justifications après actualisation
   */
  function restoreJustificationsOnLoad() {
    // Attendre que la page soit chargée
    window.addEventListener('DOMContentLoaded', function() {
      // Récupérer la date et équipe actuelles
      const dateInput = document.querySelector('input[type="date"]');
      const teamSelect = document.querySelector('select[id*="team"], input[name="team"]');
      
      if (!dateInput || !teamSelect) {
        logger.warn('⚠️ [PERSISTENCE] Champs date/équipe non trouvés');
        return;
      }

      const currentDate = dateInput.value;
      const currentTeam = teamSelect.value;
      
      if (!currentDate || !currentTeam) {
        logger.debug('ℹ️ [PERSISTENCE] Date ou équipe non définie');
        return;
      }

      // Charger les justifications pour chaque heure (0-23)
      for (let hour = 0; hour < 24; hour++) {
        const justifications = loadJustificationsFromLocalStorage(currentDate, currentTeam, hour);
        
        if (justifications && justifications.length > 0) {
          // Émettre un événement pour que le module de justification puisse les afficher
          window.dispatchEvent(new CustomEvent('restoreJustifications', {
            detail: { date: currentDate, team: currentTeam, hour, justifications }
          }));
        }
      }
    });

    logger.info('✅ [PERSISTENCE] Restauration des justifications configurée');
  }

  /**
   * 8️⃣ FONCTION: Conserver les valeurs comme STRING (pas de conversion)
   * 
   * STRATÉGIE SIMPLE:
   * - "" (vide) → null
   * - "0" → "0" (STRING, pas INTEGER)
   * - "00" → "00" (STRING, préservé tel quel)
   * - "42" → "42" (STRING)
   */
  
  function safeParseValue(value) {
    // Si vide ou null/undefined, retourner null
    if (value === '' || value === null || value === undefined) {
      return null;
    }
    
    let str = value.toString();
    
    // 🔧 v1.0.6: Préserver "00" AVANT nettoyage
    if (str === '00') return '00';
    
    // 🔧 v4.0.72: FIX CRITIQUE - Distinguer virgule décimale vs virgule de milliers
    if (str.includes(',')) {
      // Si virgule suivie de 3 chiffres exactement → virgule de milliers
      if (/,\d{3}(?:\D|$)/.test(str)) {
        // Supprimer la virgule de milliers : "1,700" → "1700"
        str = str.replace(/,/g, '');
      } else {
        // Sinon, c'est une virgule décimale : "500,5" → "500.5"
        str = str.replace(',', '.');
      }
      
      // Si après remplacement on a ".0", nettoyer
      if (str.includes('.')) {
        const num = parseFloat(str);
        if (!isNaN(num) && Number.isFinite(num)) {
          str = String(Math.floor(num));
        }
      }
    }
    
    // Retourner la STRING propre
    return str;
  }

  /**
   * 9️⃣ FONCTION: Afficher la valeur (nettoyer les .0 sauf "00")
   * v1.0.6: Nettoie aussi les virgules de locale française
   * v4.0.72: FIX ÉQUIPE 2 - Distinguer virgule décimale vs virgule de milliers
   */
  function displayValue(dbValue) {
    if (dbValue === null || dbValue === undefined || dbValue === '') {
      return '';
    }
    
    let str = dbValue.toString();
    
    // Préserver "00" tel quel
    if (str === '00') return '00';
    
    // 🔧 v4.0.72: FIX CRITIQUE - Distinguer virgule décimale vs virgule de milliers
    // Exemples:
    // - "1,700" = 1700 (virgule de milliers, 3 chiffres après virgule)
    // - "500,5" = 500.5 (virgule décimale, 1-2 chiffres après virgule)
    // - "1,700.5" = 1700.5 (virgule milliers + point décimal)
    if (str.includes(',')) {
      // Si virgule suivie de 3 chiffres exactement → virgule de milliers
      if (/,\d{3}(?:\D|$)/.test(str)) {
        // Supprimer la virgule de milliers : "1,700" → "1700"
        str = str.replace(/,/g, '');
      } else {
        // Sinon, c'est une virgule décimale : "500,5" → "500.5"
        str = str.replace(',', '.');
      }
    }
    
    // Nettoyer les .0 : "500.0" → "500"
    if (str.includes('.')) {
      const num = parseFloat(str);
      if (!isNaN(num) && Number.isFinite(num)) {
        // Utiliser Math.floor pour enlever les décimales
        return String(Math.floor(num));
      }
    }
    
    return str;
  }

  /**
   * 🔟 FONCTION: Convertir en nombre pour les calculs
   * 
   * IMPORTANT: Cette fonction gère correctement les STRING
   * "00" → 0 (pour calculs)
   * "0" → 0
   * "42" → 42
   */
  function toNumber(value) {
    if (value === null || value === undefined || value === '') {
      return 0;
    }
    
    // Si c'est déjà un nombre, retourner tel quel
    if (typeof value === 'number') {
      return value;
    }
    
    // Convertir STRING en nombre
    const parsed = parseInt(value, 10);
    return isNaN(parsed) ? 0 : parsed;
  }
  
  /**
   * 🔟bis FONCTION: Override global de parseInt pour compatibilité
   */
  function overrideParseInt() {
    // Sauvegarder l'original
    const originalParseInt = window.parseInt;
    
    // Créer une version qui gère les edge cases
    window.safeParseIntCompat = function(value, radix) {
      // Si null/undefined/empty, retourner 0 (comportement historique)
      if (value === null || value === undefined || value === '') {
        return 0;
      }
      
      // Utiliser parseInt original
      const result = originalParseInt(value, radix);
      return isNaN(result) ? 0 : result;
    };
    
    logger.info('✅ [FIX] safeParseIntCompat créée pour compatibilité');
  }

  /**
   * 1️⃣1️⃣ FONCTION: Exposer les fonctions
   */
  function patchParseInt() {
    // Exposer les fonctions (renommage pour compatibilité)
    window.safeParseInt = safeParseValue;  // Compatibilité avec ancien nom
    window.safeParseValue = safeParseValue;
    window.displayValue = displayValue;
    window.toNumber = toNumber;
    
    // Créer override de parseInt
    overrideParseInt();

    logger.info('✅ [FIX] Fonctions safeParseValue et displayValue créées');
    logger.info('   - Stratégie: Stocker comme STRING (TEXT en base)');
    logger.info('   - toNumber() disponible pour calculs sur STRING');
  }

  /**
   * 1️⃣2️⃣ INITIALISATION
   */
  function init() {
    logger.info('🚀 [FIX] Initialisation correctifs Double Zero & Persistence...');

    // Appliquer les correctifs
    patchParseInt();  // D'abord exposer les fonctions
    fixDoubleZeroHandling();  // Puis appliquer les correctifs DOM
    interceptJustificationSaves();
    restoreJustificationsOnLoad();
    cleanOldJustifications();

    // Exposer l'API publique
    window.DowntimePersistence = {
      save: saveJustificationsToLocalStorage,
      load: loadJustificationsFromLocalStorage,
      clean: cleanOldJustifications
    };

    logger.info('✅ [FIX] Correctifs appliqués avec succès');
    logger.info('✅ [FIX] window.safeParseValue disponible');
    logger.info('   - Stockage: STRING (TEXT en base)');
    logger.info('   - "00" → "00" (préservé)');
    logger.info('   - "0" → "0" (préservé)');
    logger.info('   - "" → null');
  }

  // Initialiser quand le DOM est prêt
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

  // Exposer pour les tests
  window.DoubleZeroFix = {
    fixDoubleZeroHandling,
    patchParseInt
  };

})();
