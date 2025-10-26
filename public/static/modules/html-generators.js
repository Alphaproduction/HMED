/**
 * html-generators.js
 * Module contenant les générateurs HTML purs pour l'affichage
 * 
 * PRINCIPE: Fonctions pures qui génèrent du HTML
 * - Prennent des données en paramètres
 * - Retournent des chaînes HTML
 * - Pas d'accès au DOM (pas d'effets de bord)
 * 
 * AVANTAGES:
 * - HTML centralisé et cohérent
 * - Facile à tester (assertions sur strings)
 * - Réutilisable (rapports, exports)
 * - Maintenable (template literals clairs)
 */

/**
 * Génère le HTML pour la liste des principaux arrêts
 * @param {Array} topDowntimes - Tableau des arrêts [{hour, team, downtime, comment}]
 * @returns {string} - HTML généré
 */
export function generateTopDowntimesHTML(topDowntimes) {
  if (topDowntimes.length === 0) {
    return `<div class="text-center py-6 text-gray-500">
      <i class="fas fa-check-circle text-green-500 text-2xl mb-2"></i>
      <p>Aucun arrêt significatif détecté</p>
    </div>`;
  }
  
  return topDowntimes.map((downtime, index) => `
    <div class="bg-gradient-to-r from-red-50 to-orange-50 border border-red-200 rounded-lg p-4 mb-3">
      <div class="flex items-center justify-between">
        <div class="flex items-center gap-3">
          <div class="bg-red-500 text-white w-6 h-6 rounded-full flex items-center justify-center text-sm font-bold">
            ${index + 1}
          </div>
          <div>
            <div class="font-semibold text-gray-800">${downtime.hour} - Équipe ${downtime.team}</div>
            <div class="text-sm text-gray-600">${downtime.comment || 'Aucun commentaire'}</div>
          </div>
        </div>
        <div class="text-right">
          <div class="text-lg font-bold text-red-600">${downtime.downtime.toFixed(0)} min</div>
          <div class="text-xs text-red-500">Temps d'arrêt</div>
        </div>
      </div>
    </div>
  `).join('');
}

/**
 * Génère le HTML pour l'affichage intelligent du downtime
 * @param {number} downtime - Temps d'arrêt en minutes
 * @param {string} comment - Commentaire opérateur
 * @param {boolean} isBreakTime - Si c'est une pause
 * @param {string} hour - Heure
 * @param {string|number} team - Équipe
 * @param {number} quantityProduced - Quantité produite (null si inconnu)
 * @param {boolean} isJustified - Si l'arrêt est justifié
 * @returns {string} - HTML généré
 */
export function generateSmartDowntimeDisplay(downtime, comment, isBreakTime, hour, team, quantityProduced = null, isJustified = false) {
  const downtimeNum = Number(downtime);
  
  // Si quantité produite = 0, c'est un arrêt planifié → Afficher "-"
  if (quantityProduced !== null && quantityProduced === 0) {
    return `
      <div class="downtime-display" style="background: #f3f4f6; color: #9ca3af; border-color: #d1d5db; padding: 8px; border-radius: 6px; text-align: center; border: 2px solid;">
        <span class="font-medium" style="font-size: 18px;">-</span>
      </div>
    `;
  }
  
  // Si downtime invalide ou <= 0, afficher "-"
  if (isNaN(downtimeNum) || downtimeNum === null || downtimeNum === undefined || downtimeNum <= 0) {
    return `
      <div class="downtime-display" style="background: #f3f4f6; color: #9ca3af; border-color: #d1d5db; padding: 8px; border-radius: 6px; text-align: center; border: 2px solid;">
        <span class="font-medium" style="font-size: 18px;">-</span>
      </div>
    `;
  }
  
  const roundedDowntime = Math.round(downtimeNum);
  
  // Double vérification après arrondi
  if (roundedDowntime <= 0) {
    return `
      <div class="downtime-display" style="background: #f3f4f6; color: #9ca3af; border-color: #d1d5db; padding: 8px; border-radius: 6px; text-align: center; border: 2px solid;">
        <span class="font-medium" style="font-size: 18px;">-</span>
      </div>
    `;
  }
  
  // PAUSE: Affichage spécial si pause complète (60 min)
  if (isBreakTime && roundedDowntime >= 60) {
    return `
      <div class="downtime-display" style="background: #fef3c7; color: #92400e; border-color: #f59e0b;">
        <i class="fas fa-coffee"></i>
        <span class="font-medium">Pause</span>
      </div>
    `;
  }
  
  // < 5 min : OK
  if (roundedDowntime < 5) {
    return `
      <div class="downtime-display optimal">
        <i class="fas fa-check-circle"></i>
        <span class="font-medium">OK</span>
      </div>
    `;
  }
  
  // > 30 min : CRITIQUE
  if (roundedDowntime > 30) {
    const blinkClass = isJustified ? '' : 'downtime-blink-critical';
    const elementId = `downtime_${hour}_${team}`;
    const bgColor = isJustified ? '#dcfce7' : '#fee2e2';
    const textColor = isJustified ? '#166534' : '#dc2626';
    const iconColor = isJustified ? '#22c55e' : '#dc2626';
    
    return `
      <div id="${elementId}" class="downtime-display critical ${blinkClass}" style="flex-wrap: wrap; background: ${bgColor} !important; border-color: ${iconColor} !important;">
        <div style="display: flex; align-items: center; gap: 4px; width: 100%;">
          <i class="fas ${isJustified ? 'fa-check-circle' : 'fa-exclamation-triangle'}" style="color: ${iconColor};"></i>
          <span style="font-weight: bold; color: ${textColor};">${roundedDowntime}m</span>
        </div>
        <div style="display: flex; align-items: center; gap: 2px; margin-top: 2px;">
          ${isJustified ? 
            `<span style="color: ${textColor}; font-size: 10px; font-weight: 600;">✓ Justifié</span>` :
            `<button onclick="dashboard.openDowntimeJustification('${roundedDowntime}', 'critical', '${hour}', '${team}')" 
                    style="background: #dc2626; color: white; border: none; border-radius: 3px; padding: 2px 4px; font-size: 8px; cursor: pointer;" 
                    title="URGENT: Justifier cet arrêt critique">
              <i class="fas fa-clipboard-list"></i>
            </button>`
          }
        </div>
      </div>
    `;
  }
  
  // 5-15 min : ALERTE
  if (roundedDowntime >= 5 && roundedDowntime <= 15) {
    const bgColor = isJustified ? '#dcfce7' : '#fef3c7';
    const textColor = isJustified ? '#166534' : '#92400e';
    const iconColor = isJustified ? '#22c55e' : '#f59e0b';
    
    return `
      <div class="downtime-display alert" style="background: ${bgColor} !important; border-color: ${iconColor} !important;">
        <i class="fas ${isJustified ? 'fa-check-circle' : 'fa-exclamation-circle'}" style="color: ${iconColor};"></i>
        <span style="font-weight: bold; color: ${textColor};">${roundedDowntime}m</span>
        ${isJustified ? 
          `<span style="color: ${textColor}; font-size: 9px; margin-left: 2px;">✓</span>` :
          `<button onclick="dashboard.openDowntimeJustification('${roundedDowntime}', 'alert', '${hour}', '${team}')" 
                  style="background: #f59e0b; color: white; border: none; border-radius: 2px; padding: 1px 3px; font-size: 8px; cursor: pointer; margin-left: 2px;" 
                  title="Justifier cet arrêt">
            <i class="fas fa-edit"></i>
          </button>`
        }
      </div>
    `;
  }
  
  // 16-30 min : IMPORTANT
  const bgColor = isJustified ? '#dcfce7' : '#fed7aa';
  const textColor = isJustified ? '#166534' : '#9a3412';
  const iconColor = isJustified ? '#22c55e' : '#ea580c';
  
  return `
    <div class="downtime-display important" style="background: ${bgColor} !important; border-color: ${iconColor} !important;">
      <i class="fas ${isJustified ? 'fa-check-circle' : 'fa-exclamation-triangle'}" style="color: ${iconColor};"></i>
      <span style="font-weight: bold; color: ${textColor};">${roundedDowntime}m</span>
      ${isJustified ? 
        `<span style="color: ${textColor}; font-size: 9px; margin-left: 2px;">✓</span>` :
        `<button onclick="dashboard.openDowntimeJustification('${roundedDowntime}', 'important', '${hour}', '${team}')" 
                style="background: #ea580c; color: white; border: none; border-radius: 2px; padding: 1px 3px; font-size: 8px; cursor: pointer; margin-left: 2px;" 
                title="Justifier cet arrêt important">
          <i class="fas fa-edit"></i>
        </button>`
      }
    </div>
  `;
}

/**
 * Génère le HTML pour le statut de la ligne de production
 * @param {Object} data - Données de production
 * @param {number} downtime - Temps d'arrêt
 * @returns {string} - HTML généré
 */
export function generateLineStatusContent(data, downtime) {
  const statusIcon = downtime > 30 ? 'fa-exclamation-triangle' : downtime > 15 ? 'fa-exclamation-circle' : 'fa-check-circle';
  const statusColor = downtime > 30 ? 'text-red-600' : downtime > 15 ? 'text-orange-600' : 'text-green-600';
  const statusText = downtime > 30 ? 'CRITIQUE' : downtime > 15 ? 'ALERTE' : 'NORMAL';
  
  return `
    <div class="flex items-center gap-2">
      <i class="fas ${statusIcon} ${statusColor}"></i>
      <span class="font-semibold">${statusText}</span>
      <span class="text-gray-600">- ${Math.round(downtime)}m d'arrêt</span>
    </div>
  `;
}

/**
 * Génère le HTML pour une carte KPI
 * @param {Object} kpi - Données du KPI {label, value, icon, color}
 * @returns {string} - HTML généré
 */
export function generateKPICard(kpi) {
  return `
    <div class="bg-white rounded-lg shadow p-4">
      <div class="flex items-center justify-between">
        <div>
          <p class="text-sm text-gray-600">${kpi.label}</p>
          <p class="text-2xl font-bold ${kpi.color || 'text-gray-800'}">${kpi.value}</p>
        </div>
        <i class="fas ${kpi.icon} text-3xl ${kpi.color || 'text-gray-400'}"></i>
      </div>
    </div>
  `;
}

/**
 * Génère le HTML pour une liste de solutions
 * @param {Array} solutions - Tableau de solutions
 * @returns {string} - HTML généré
 */
export function generateSolutionsHTML(solutions) {
  if (!solutions || solutions.length === 0) {
    return '<p class="text-gray-500">Aucune solution disponible</p>';
  }
  
  return solutions.map(solution => `
    <div class="solution-card bg-white border border-gray-200 rounded-lg p-4 mb-3">
      <h4 class="font-semibold text-lg text-gray-800 mb-2">${solution.title}</h4>
      <div class="mb-2">
        <p class="text-sm text-gray-600 mb-1"><strong>Temps estimé:</strong> ${solution.timeEstimate}</p>
        ${solution.tools ? `<p class="text-sm text-gray-600 mb-1"><strong>Outils:</strong> ${solution.tools.join(', ')}</p>` : ''}
      </div>
      <div class="mb-2">
        <p class="text-sm font-medium text-gray-700 mb-1">Étapes :</p>
        <ol class="list-decimal list-inside text-sm text-gray-600">
          ${solution.steps.map(step => `<li class="mb-1">${step}</li>`).join('')}
        </ol>
      </div>
      ${solution.prevention ? `
        <div class="mt-2 pt-2 border-t border-gray-200">
          <p class="text-xs text-blue-600"><i class="fas fa-shield-alt"></i> <strong>Prévention:</strong> ${solution.prevention}</p>
        </div>
      ` : ''}
      ${solution.contextualInsights && solution.contextualInsights.length > 0 ? `
        <div class="mt-2 pt-2 border-t border-gray-200 bg-blue-50 p-2 rounded">
          <p class="text-xs font-semibold text-blue-800 mb-1">Insights contextuels :</p>
          ${solution.contextualInsights.map(insight => `<p class="text-xs text-blue-700">• ${insight}</p>`).join('')}
        </div>
      ` : ''}
    </div>
  `).join('');
}

/**
 * Génère le HTML pour un badge de statut
 * @param {string} status - Statut ('success', 'warning', 'error', 'info')
 * @param {string} text - Texte du badge
 * @returns {string} - HTML généré
 */
export function generateStatusBadge(status, text) {
  const colorMap = {
    success: 'bg-green-100 text-green-800 border-green-300',
    warning: 'bg-yellow-100 text-yellow-800 border-yellow-300',
    error: 'bg-red-100 text-red-800 border-red-300',
    info: 'bg-blue-100 text-blue-800 border-blue-300'
  };
  
  const iconMap = {
    success: 'fa-check-circle',
    warning: 'fa-exclamation-triangle',
    error: 'fa-times-circle',
    info: 'fa-info-circle'
  };
  
  const colorClass = colorMap[status] || colorMap.info;
  const icon = iconMap[status] || iconMap.info;
  
  return `
    <span class="inline-flex items-center gap-1 px-2 py-1 rounded border ${colorClass}">
      <i class="fas ${icon}"></i>
      <span class="text-sm font-medium">${text}</span>
    </span>
  `;
}
