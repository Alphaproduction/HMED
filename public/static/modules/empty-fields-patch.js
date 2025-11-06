// ====================================================================
// 📦 MODULE ES6: Empty Fields Patch
// Migration depuis empty-fields-fix.js vers architecture modulaire
// ====================================================================
// FONCTIONNALITÉS:
// - Empêche l'affichage de "0" dans les cellules vides
// - Détecte les vraies saisies utilisateur
// - Recalcule dynamiquement le downtime
// - Patche createTableRow() et calculateDowntime()
// ====================================================================

import { logger } from '../logger.js';

/**
 * Classe pour corriger l'affichage des cases vides
 * Ne pas afficher "0" par défaut dans les inputs vides
 */
export class EmptyFieldsFixer {
  constructor() {
    this.isActive = false;
    this.originalCreateTableRow = null;
    logger.debug('🛠️ EmptyFieldsFixer instancié');
  }

  /**
   * Initialise le correcteur de cases vides
   * Attend que dashboard soit disponible
   */
  init() {
    logger.debug('🛠️ Initialisation correcteur de cases vides');
    
    // Attendre que le dashboard soit prêt
    if (typeof window.dashboard !== 'undefined' && window.dashboard.createTableRow) {
      this.patchCreateTableRow();
      this.patchDowntimeLogic();
      this.fixExistingTable();
      this.isActive = true;
      logger.info('✅ Correction cases vides ACTIVE');
    } else {
      // Réessayer dans 500ms
      setTimeout(() => this.init(), 500);
    }
  }

  /**
   * Patch la fonction createTableRow du dashboard
   * pour utiliser des valeurs vides au lieu de "0"
   */
  patchCreateTableRow() {
    // Sauvegarder la fonction originale
    this.originalCreateTableRow = window.dashboard.createTableRow.bind(window.dashboard);
    
    // Remplacer par la version corrigée
    window.dashboard.createTableRow = (data) => {
      const row = document.createElement('tr');
      row.className = 'border-b hover:bg-gray-50';
      row.dataset.id = data.id || '';
      row.dataset.hour = data.hour;
      row.dataset.team = data.team_number;
      
      // 🚀 OPTIMISATION: Lire l'objectif horaire UNE SEULE FOIS
      const hourlyTarget = window.dashboard?.getCurrentHourlyTarget() || 2400;
      
      const isBreakTime = window.dashboard.isBreakTime(data.hour);
      
      // 🆕 DÉTECTION HEURES SUPPLÉMENTAIRES (05h-06h et 20h-21h)
      const isOvertimeHour = data.hour === '05h-06h' || data.hour === '20h-21h';
      
      // 🎯 CORRECTION: Calculer le downtime SEULEMENT si on a des données réelles
      const hasRealData = this.hasRealProductionData(data);
      const downtime = hasRealData ? window.dashboard.calculateDowntime(data.quantity_produced || 0, data.hour) : 0;
      
      // Statut temporel et performance
      const timeStatus = window.dashboard.calculateTimeStatus(data.quantity_produced || 0, data.quantity_compliant || 0);
      const dynamicHourCell = window.dashboard.generateDynamicHourCell(data.hour, timeStatus, isBreakTime);
      
      const performance = window.dashboard.calculatePerformance(data.quantity_produced || 0);
      const performanceClass = window.dashboard.getPerformanceClass(performance, isBreakTime);
      const performanceBadge = window.dashboard.getPerformanceBadge(performance, isBreakTime);
      const rejects = (data.quantity_produced || 0) - (data.quantity_compliant || 0);
      
      row.className = performanceClass;
      
      // 🎯 CORRECTION: Valeurs vides au lieu de 0 par défaut
      const prodValue = this.getDisplayValue(data.quantity_produced);
      const confValue = this.getDisplayValue(data.quantity_compliant);
      
      // Variables de style pour heures supplémentaires (désactivé)
      const overtimeTdStyle = '';
      const overtimeInputStyle = isBreakTime ? 'style="background-color: #fef3c7;"' : '';
      const overtimeBadge = '';
      const overtimeTeamBadgeStyle = '';
      const overtimeTeamText = `Éq. ${data.team_number}`;
      
      row.innerHTML = `
        <td class="modern-hour-cell" ${overtimeTdStyle}>${dynamicHourCell}${overtimeBadge}</td>
        <td ${overtimeTdStyle}>
          <span class="modern-team-badge ${data.team_number === 1 ? 'modern-team-1' : 'modern-team-2'}" ${overtimeTeamBadgeStyle}>
            ${overtimeTeamText}
          </span>
        </td>
        <td ${overtimeTdStyle}>
          <input type="number" 
                 value="${prodValue}" 
                 min="0" 
                 class="production-input"
                 data-field="quantity_produced"
                 data-id="${data.id || ''}"
                 data-has-real-data="${hasRealData}"
                 placeholder="0"
                 ${overtimeInputStyle}>
          ${performanceBadge}
        </td>
        <td ${overtimeTdStyle}>
          <input type="number" 
                 value="${confValue}" 
                 min="0" 
                 class="compliant-input"
                 data-field="quantity_compliant"
                 data-id="${data.id || ''}"
                 data-has-real-data="${hasRealData}"
                 placeholder="0"
                 ${overtimeInputStyle}>
        </td>
        <td ${overtimeTdStyle}>
          <span class="modern-rejects">${rejects}</span>
        </td>
        <td ${overtimeTdStyle}>
          ${window.dashboard.getSmartDowntimeDisplay(downtime, data.operator_comment, isBreakTime, data.hour, data.team_number)}
        </td>
        <td class="text-center" ${overtimeTdStyle}>
          <span class="modern-objective font-semibold text-gray-700">${isBreakTime ? Math.round(hourlyTarget / 2) : hourlyTarget}</span>
        </td>
        <td ${overtimeTdStyle}>
          <input type="text" 
                 value="${data.operator_comment || ''}" 
                 class="comment-input"
                 data-field="operator_comment"
                 data-id="${data.id || ''}"
                 placeholder="Commentaire..."
                 ${overtimeInputStyle}>
        </td>
        <td class="text-center" ${overtimeTdStyle}>
          <div class="flex items-center justify-center gap-2">
            <button onclick="dashboard.saveRowData('${data.id || ''}', '${data.hour}', ${data.team_number})" 
                    class="save-btn" title="Sauvegarder">
              <i class="fas fa-save"></i>
            </button>
            <span class="ai-brain-container" data-hour="${data.hour}" data-team="${data.team_number}"></span>
            <span class="save-status text-xs text-gray-500"></span>
          </div>
        </td>
      `;
      
      // Ajouter listeners pour détecter les vraies saisies
      this.attachRealDataListeners(row);
      
      return row;
    };
    
    logger.debug('🔧 Fonction createTableRow patchée');
  }

  /**
   * Vérifie si la ligne a des vraies données saisies
   * @param {Object} data - Données de la ligne
   * @returns {boolean}
   */
  hasRealProductionData(data) {
    return (data.quantity_produced > 0) || 
           (data.quantity_compliant > 0) || 
           (data.operator_comment && data.operator_comment.trim().length > 0);
  }

  /**
   * Retourne la valeur d'affichage (vide si 0/null)
   * @param {*} value - Valeur à afficher
   * @returns {string}
   */
  getDisplayValue(value) {
    // 🎯 CORRECTION: Retourner chaîne vide pour valeurs nulles/0/undefined
    if (!value || value === 0 || value === '0') {
      return '';
    }
    return value;
  }

  /**
   * Attache les listeners pour détecter les vraies saisies
   * @param {HTMLElement} row - Ligne du tableau
   */
  attachRealDataListeners(row) {
    const inputs = row.querySelectorAll('input[type="number"]');
    
    inputs.forEach(input => {
      input.addEventListener('input', (e) => {
        const value = e.target.value;
        
        // Marquer comme ayant des données réelles dès qu'on saisit quelque chose
        if (value && value !== '0' && value.trim() !== '') {
          e.target.setAttribute('data-has-real-data', 'true');
          logger.info(`✅ Donnée réelle détectée dans ${e.target.dataset.field}: ${value}`);
          
          // Déclencher recalcul du downtime
          this.recalculateDowntimeForRow(row);
        } else if (value === '' || value === '0') {
          e.target.setAttribute('data-has-real-data', 'false');
          logger.debug(`❌ Case vidée pour ${e.target.dataset.field}`);
          
          // Supprimer le downtime si plus de données
          this.clearDowntimeForRow(row);
        }
      });
    });
  }

  /**
   * Recalcule le downtime pour une ligne spécifique
   * @param {HTMLElement} row - Ligne du tableau
   */
  recalculateDowntimeForRow(row) {
    const hour = row.dataset.hour;
    const team = row.dataset.team;
    const prodInput = row.querySelector('[data-field="quantity_produced"]');
    
    if (prodInput && prodInput.getAttribute('data-has-real-data') === 'true') {
      const quantity = parseInt(prodInput.value) || 0;
      const downtime = window.dashboard.calculateDowntime(quantity, hour);
      
      // Mettre à jour l'affichage du downtime
      const downtimeCell = row.querySelector('td:nth-child(6)');
      if (downtimeCell) {
        const isBreakTime = window.dashboard.isBreakTime(hour);
        downtimeCell.innerHTML = window.dashboard.getSmartDowntimeDisplay(
          downtime, 
          '', 
          isBreakTime, 
          hour, 
          parseInt(team)
        );
      }
      
      logger.info(`🔄 Downtime recalculé pour ${hour}: ${downtime}min`);
    }
  }

  /**
   * Supprime l'affichage du downtime si la ligne est vide
   * @param {HTMLElement} row - Ligne du tableau
   */
  clearDowntimeForRow(row) {
    const hour = row.dataset.hour;
    const prodInput = row.querySelector('[data-field="quantity_produced"]');
    const confInput = row.querySelector('[data-field="quantity_compliant"]');
    
    // Vérifier si toutes les données sont vides
    const prodEmpty = !prodInput.value || prodInput.value === '0';
    const confEmpty = !confInput.value || confInput.value === '0';
    
    if (prodEmpty && confEmpty) {
      // Supprimer l'affichage du downtime
      const downtimeCell = row.querySelector('td:nth-child(6)');
      if (downtimeCell) {
        downtimeCell.innerHTML = '<span class="text-gray-400 text-sm">-</span>';
      }
      
      logger.debug(`🗑️ Downtime supprimé pour ${hour} (case vide)`);
    }
  }

  /**
   * Patch la logique de calcul du downtime
   * pour ignorer les cases vides
   */
  patchDowntimeLogic() {
    // Patcher la fonction calculateDowntime pour ignorer les cases vides
    if (window.dashboard.calculateDowntime) {
      const originalCalculateDowntime = window.dashboard.calculateDowntime.bind(window.dashboard);
      
      window.dashboard.calculateDowntime = (quantityProduced, hour) => {
        // 🎯 CORRECTION: Pas de downtime pour les cases vides
        if (!quantityProduced || quantityProduced === 0) {
          return 0;
        }
        
        return originalCalculateDowntime(quantityProduced, hour);
      };
      
      logger.debug('🔧 Fonction calculateDowntime patchée');
    }
  }

  /**
   * Corrige les cases vides dans le tableau déjà affiché
   */
  fixExistingTable() {
    // Corriger le tableau déjà affiché
    const tableBody = document.getElementById('productionTableBody');
    if (!tableBody) return;
    
    const inputs = tableBody.querySelectorAll('input[type="number"]');
    
    inputs.forEach(input => {
      // Si la valeur est 0 et qu'il n'y a pas eu de saisie réelle, vider le champ
      if (input.value === '0' && !input.hasAttribute('data-has-real-data')) {
        input.value = '';
        input.setAttribute('data-has-real-data', 'false');
      }
    });
    
    logger.debug(`🔧 ${inputs.length} cases corrigées dans le tableau existant`);
  }

  /**
   * Méthode publique pour forcer la correction du tableau
   */
  refreshTable() {
    this.fixExistingTable();
    logger.info('🔄 Tableau actualisé avec correction des cases vides');
  }
}

/**
 * Initialise et exporte l'instance du correcteur
 */
export function initEmptyFieldsPatch() {
  logger.info('🚀 Initialisation Empty Fields Patch...');
  
  const fixer = new EmptyFieldsFixer();
  
  // Attendre 1 seconde pour que le dashboard soit prêt
  setTimeout(() => {
    fixer.init();
    
    // Exposer globalement pour compatibilité
    window.emptyFieldsFixer = fixer;
    window.EmptyFieldsFixer = EmptyFieldsFixer;
  }, 1000);
  
  return fixer;
}

logger.info('📦 Module Empty Fields Patch chargé');
