// ====================================================================
// CORRECTION CASES VIDES - Ne pas afficher 0 par défaut
// Fix pour éviter le déclenchement incorrect du compteur d'arrêt
// ====================================================================

console.log('🛠️ Chargement correction cases vides...');

class EmptyFieldsFixer {
  constructor() {
    this.isActive = false;
    this.originalCreateTableRow = null;
    this.init();
  }

  init() {
    console.log('🛠️ Initialisation correcteur de cases vides');
    
    // Attendre que le dashboard soit prêt
    if (typeof window.dashboard !== 'undefined' && window.dashboard.createTableRow) {
      this.patchCreateTableRow();
      this.patchDowntimeLogic();
      this.fixExistingTable();
      this.isActive = true;
      console.log('✅ Correction cases vides ACTIVE');
    } else {
      // Réessayer dans 500ms
      setTimeout(() => this.init(), 500);
    }
  }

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
      
      // 🔥 APPLIQUER CLASSE + BORDURE ROUGE pour heures supplémentaires
      if (isOvertimeHour) {
        row.className = performanceClass + ' row-overtime overtime-ultra-visible';
        row.style.cssText = 'border: 10px solid #dc2626 !important; background: #fef2f2 !important; box-shadow: 0 0 20px rgba(220, 38, 38, 0.5) !important;';
      } else {
        row.className = performanceClass;
      }
      
      // 🎯 CORRECTION: Valeurs vides au lieu de 0 par défaut
      const prodValue = this.getDisplayValue(data.quantity_produced);
      const confValue = this.getDisplayValue(data.quantity_compliant);
      
      // 🔥 Variables de style pour heures supplémentaires
      const overtimeTdStyle = isOvertimeHour ? 'style="border: 3px solid #dc2626 !important; background: #fef2f2 !important; font-weight: 700 !important; font-size: 115% !important;"' : '';
      const overtimeInputStyle = isOvertimeHour ? 'style="border: 4px solid #dc2626 !important; background-color: #fee2e2 !important; font-weight: 700 !important; font-size: 115% !important;"' : (isBreakTime ? 'style="background-color: #fef3c7;"' : '');
      const overtimeBadge = isOvertimeHour ? '<span class="overtime-badge" style="display: inline-block; background: #dc2626; color: white; padding: 2px 6px; border-radius: 4px; font-size: 10px; font-weight: 700; margin-left: 4px;">⚠️ H.SUP.</span>' : '';
      const overtimeTeamBadgeStyle = isOvertimeHour ? 'style="border: 3px solid #dc2626 !important; background: #fecaca !important; font-weight: 700 !important;"' : '';
      const overtimeTeamText = isOvertimeHour ? `⚠️ Éq. ${data.team_number} [H.SUP.]` : `Éq. ${data.team_number}`;
      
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
          ${overtimeBadge}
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
          ${overtimeBadge}
          <span class="modern-rejects">${rejects}</span>
        </td>
        <td ${overtimeTdStyle}>
          ${overtimeBadge}
          ${window.dashboard.getSmartDowntimeDisplay(downtime, data.operator_comment, isBreakTime, data.hour, data.team_number)}
        </td>
        <td class="text-center" ${overtimeTdStyle}>
          ${overtimeBadge}
          <span class="modern-objective font-semibold text-gray-700">${isBreakTime ? Math.round((window.dashboard?.getCurrentHourlyTarget() || 2400) / 2) : (window.dashboard?.getCurrentHourlyTarget() || 2400)}</span>
        </td>
        <td ${overtimeTdStyle}>
          ${overtimeBadge}
          <input type="text" 
                 value="${data.operator_comment || ''}" 
                 class="comment-input"
                 data-field="operator_comment"
                 data-id="${data.id || ''}"
                 placeholder="Commentaire..."
                 ${overtimeInputStyle}>
        </td>
        <td class="text-center" ${overtimeTdStyle}>
          ${overtimeBadge}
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
    
    console.log('🔧 Fonction createTableRow patchée');
  }

  hasRealProductionData(data) {
    // Vérifier si on a des vraies données saisies par l'opérateur
    // et pas juste des valeurs par défaut de la DB
    return (data.quantity_produced > 0) || 
           (data.quantity_compliant > 0) || 
           (data.operator_comment && data.operator_comment.trim().length > 0);
  }

  getDisplayValue(value) {
    // 🎯 CORRECTION: Retourner chaîne vide pour valeurs nulles/0/undefined
    if (!value || value === 0 || value === '0') {
      return '';
    }
    return value;
  }

  attachRealDataListeners(row) {
    const inputs = row.querySelectorAll('input[type="number"]');
    
    inputs.forEach(input => {
      input.addEventListener('input', (e) => {
        const value = e.target.value;
        
        // Marquer comme ayant des données réelles dès qu'on saisit quelque chose
        if (value && value !== '0' && value.trim() !== '') {
          e.target.setAttribute('data-has-real-data', 'true');
          console.log(`✅ Donnée réelle détectée dans ${e.target.dataset.field}: ${value}`);
          
          // Déclencher recalcul du downtime
          this.recalculateDowntimeForRow(row);
        } else if (value === '' || value === '0') {
          e.target.setAttribute('data-has-real-data', 'false');
          console.log(`❌ Case vidée pour ${e.target.dataset.field}`);
          
          // Supprimer le downtime si plus de données
          this.clearDowntimeForRow(row);
        }
      });
    });
  }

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
      
      console.log(`🔄 Downtime recalculé pour ${hour}: ${downtime}min`);
    }
  }

  clearDowntimeForRow(row) {
    const hour = row.dataset.hour;
    const team = row.dataset.team;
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
      
      console.log(`🗑️ Downtime supprimé pour ${hour} (case vide)`);
    }
  }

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
      
      console.log('🔧 Fonction calculateDowntime patchée');
    }
  }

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
    
    console.log(`🔧 ${inputs.length} cases corrigées dans le tableau existant`);
  }

  // Méthode publique pour forcer la correction
  refreshTable() {
    this.fixExistingTable();
    console.log('🔄 Tableau actualisé avec correction des cases vides');
  }
}

// Initialiser la correction
let emptyFieldsFixer;

document.addEventListener('DOMContentLoaded', () => {
  console.log('🚀 DOM chargé - Initialisation correcteur cases vides');
  
  setTimeout(() => {
    emptyFieldsFixer = new EmptyFieldsFixer();
    window.emptyFieldsFixer = emptyFieldsFixer;
  }, 1000);
});

// Exposer pour accès global
window.EmptyFieldsFixer = EmptyFieldsFixer;

console.log('🛠️ Module correction cases vides chargé');