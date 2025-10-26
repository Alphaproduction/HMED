/**
 * 🎨 PERFORMANCE INDICATOR v2.3.0
 * 
 * Système intelligent de classification de performance horaire
 * Remplace le système H.SUP binaire "rouge violent" par une graduation douce
 * 
 * HISTORIQUE:
 * - v1.x : Système H.SUP hardcodé (05h-06h, 20h-21h) = rouge violent
 * - v2.3.0 : Système dynamique à 4 niveaux avec contexte
 * 
 * PRINCIPES:
 * 1. Calcul basé sur performance réelle vs objectif
 * 2. Prise en compte du contexte (pauses, arrêts planifiés)
 * 3. Graduation douce (vert → jaune → orange → rouge)
 * 4. Messages explicites et pédagogiques
 */

// ========================================
// 📊 NIVEAUX DE PERFORMANCE
// ========================================

export const PERFORMANCE_LEVELS = {
  EXCELLENT: {
    id: 'excellent',
    threshold: 100, // >= 100% de l'objectif
    color: '#10b981', // Vert
    bgColor: '#d1fae5',
    borderColor: '#10b981',
    icon: '✓',
    label: 'Excellent',
    message: 'Objectif atteint',
    severity: 0
  },
  GOOD: {
    id: 'good',
    threshold: 95, // 95-99% de l'objectif
    color: '#f59e0b', // Jaune/Ambre
    bgColor: '#fef3c7',
    borderColor: '#f59e0b',
    icon: '➜',
    label: 'Bon',
    message: 'Proche de l\'objectif',
    severity: 1
  },
  MODERATE: {
    id: 'moderate',
    threshold: 80, // 80-94% de l'objectif
    color: '#f97316', // Orange
    bgColor: '#ffedd5',
    borderColor: '#f97316',
    icon: '⚠',
    label: 'Moyen',
    message: 'Légèrement en dessous',
    severity: 2
  },
  LOW: {
    id: 'low',
    threshold: 0, // < 80% de l'objectif
    color: '#ef4444', // Rouge doux
    bgColor: '#fee2e2',
    borderColor: '#ef4444',
    icon: '⚠',
    label: 'Faible',
    message: 'Attention requise',
    severity: 3
  },
  PAUSE: {
    id: 'pause',
    threshold: null, // Special case: production = 0
    color: '#6b7280', // Gris
    bgColor: '#f3f4f6',
    borderColor: '#d1d5db',
    icon: '⏸',
    label: 'Pause',
    message: 'Arrêt planifié',
    severity: -1
  }
};

// ========================================
// 🧮 CALCUL DE PERFORMANCE
// ========================================

/**
 * Calcule le niveau de performance pour une heure donnée
 * 
 * @param {number} quantityProduced - Quantité produite
 * @param {number} theoreticalTarget - Objectif théorique horaire
 * @param {boolean} isBreakTime - Est-ce une heure de pause ?
 * @param {string} hour - Heure au format "HH:MM-HH:MM"
 * @returns {Object} Performance level object
 */
export function calculatePerformanceLevel(quantityProduced, theoreticalTarget, isBreakTime = false, hour = null) {
  const qty = Number(quantityProduced) || 0;
  const target = Number(theoreticalTarget) || 2400;
  
  // Cas spécial : Production = 0
  if (qty === 0) {
    return PERFORMANCE_LEVELS.PAUSE;
  }
  
  // Ajuster l'objectif si heure de pause (50% du temps productif)
  const adjustedTarget = isBreakTime ? target * 0.5 : target;
  
  // Calculer le pourcentage de performance
  const performancePercent = (qty / adjustedTarget) * 100;
  
  // Déterminer le niveau
  if (performancePercent >= PERFORMANCE_LEVELS.EXCELLENT.threshold) {
    return PERFORMANCE_LEVELS.EXCELLENT;
  } else if (performancePercent >= PERFORMANCE_LEVELS.GOOD.threshold) {
    return PERFORMANCE_LEVELS.GOOD;
  } else if (performancePercent >= PERFORMANCE_LEVELS.MODERATE.threshold) {
    return PERFORMANCE_LEVELS.MODERATE;
  } else {
    return PERFORMANCE_LEVELS.LOW;
  }
}

// ========================================
// 🎨 GÉNÉRATION HTML
// ========================================

/**
 * Génère le badge de performance HTML
 * 
 * @param {Object} level - Performance level object
 * @param {number} performancePercent - Performance en %
 * @returns {string} HTML badge
 */
export function generatePerformanceBadge(level, performancePercent = null) {
  const percent = performancePercent !== null ? Math.round(performancePercent) : null;
  const percentText = percent !== null ? ` ${percent}%` : '';
  
  return `
    <div class="performance-badge" style="
      display: inline-block;
      background: ${level.color};
      color: white;
      padding: 3px 8px;
      border-radius: 6px;
      font-size: 11px;
      font-weight: 700;
      margin-left: 4px;
      box-shadow: 0 2px 4px rgba(0,0,0,0.1);
    ">
      ${level.icon} ${level.label}${percentText}
    </div>
  `;
}

/**
 * Génère les styles de ligne (row) basés sur la performance
 * 
 * @param {Object} level - Performance level object
 * @returns {Object} { className, cssText }
 */
export function generateRowStyles(level) {
  // Pas de styles agressifs, juste une bordure subtile
  const borderWidth = level.severity >= 2 ? '3px' : '2px';
  const boxShadow = level.severity === 3 ? '0 0 10px rgba(239, 68, 68, 0.2)' : 'none';
  
  return {
    className: `performance-${level.id}`,
    cssText: `
      border-left: ${borderWidth} solid ${level.borderColor} !important;
      background: ${level.bgColor} !important;
      box-shadow: ${boxShadow} !important;
      transition: all 0.3s ease !important;
    `.trim()
  };
}

/**
 * Génère le message de performance détaillé
 * 
 * @param {Object} level - Performance level object
 * @param {number} quantityProduced - Quantité produite
 * @param {number} target - Objectif
 * @param {number} gap - Écart (qty - target)
 * @returns {string} Message détaillé
 */
export function generatePerformanceMessage(level, quantityProduced, target, gap) {
  if (level.id === 'pause') {
    return '⏸ Arrêt planifié - Aucune production';
  }
  
  const gapAbs = Math.abs(gap);
  
  if (level.id === 'excellent') {
    return `✓ Objectif atteint +${gapAbs} unités (${quantityProduced}/${target})`;
  }
  
  if (level.id === 'good') {
    return `➜ Proche de l'objectif -${gapAbs} unités (${quantityProduced}/${target})`;
  }
  
  if (level.id === 'moderate') {
    return `⚠ En dessous de l'objectif -${gapAbs} unités (${quantityProduced}/${target})`;
  }
  
  // LOW
  return `⚠ Attention : -${gapAbs} unités d'écart (${quantityProduced}/${target})`;
}

// ========================================
// 🔧 FONCTION PRINCIPALE
// ========================================

/**
 * Analyse complète de performance pour une heure
 * 
 * @param {Object} params - Paramètres
 * @param {number} params.quantityProduced - Quantité produite
 * @param {number} params.theoreticalTarget - Objectif théorique
 * @param {boolean} params.isBreakTime - Heure de pause ?
 * @param {string} params.hour - Heure (format "HH:MM-HH:MM")
 * @returns {Object} Analyse complète
 */
export function analyzePerformance(params) {
  const {
    quantityProduced,
    theoreticalTarget,
    isBreakTime = false,
    hour = null
  } = params;
  
  const qty = Number(quantityProduced) || 0;
  const target = Number(theoreticalTarget) || 2400;
  const adjustedTarget = isBreakTime ? target * 0.5 : target;
  
  const level = calculatePerformanceLevel(qty, target, isBreakTime, hour);
  const performancePercent = qty > 0 ? (qty / adjustedTarget) * 100 : 0;
  const gap = qty - adjustedTarget;
  
  const badge = generatePerformanceBadge(level, performancePercent);
  const rowStyles = generateRowStyles(level);
  const message = generatePerformanceMessage(level, qty, adjustedTarget, gap);
  
  return {
    level,
    performancePercent: Math.round(performancePercent),
    gap,
    badge,
    rowStyles,
    message,
    target: adjustedTarget,
    isBreakTime
  };
}

// ========================================
// 🔄 MIGRATION DEPUIS isOvertimeHour
// ========================================

/**
 * Remplace la logique isOvertimeHour par le nouveau système
 * DEPRECATED: Ne pas utiliser isOvertimeHour
 * 
 * @param {string} hour - Heure
 * @param {number} quantityProduced - Quantité
 * @param {number} target - Objectif
 * @param {boolean} isBreakTime - Pause ?
 * @returns {boolean} true si performance faible (équivalent ancien H.SUP)
 */
export function isPerformanceLow(hour, quantityProduced, target, isBreakTime = false) {
  const analysis = analyzePerformance({
    quantityProduced,
    theoreticalTarget: target,
    isBreakTime,
    hour
  });
  
  // LOW ou MODERATE = équivalent ancien "H.SUP"
  return analysis.level.severity >= 2;
}

// ========================================
// 📝 EXPORTS & LOGGING
// ========================================

console.log('✅ [performance-indicator.js v2.3.0] Module chargé');
console.log('📦 Fonctions disponibles :');
console.log('   - analyzePerformance(params) : Analyse complète');
console.log('   - calculatePerformanceLevel(...) : Calcul niveau');
console.log('   - generatePerformanceBadge(...) : Badge HTML');
console.log('   - generateRowStyles(...) : Styles de ligne');
console.log('   - isPerformanceLow(...) : Migration depuis isOvertimeHour');
console.log('🎨 Niveaux : EXCELLENT (vert) → GOOD (jaune) → MODERATE (orange) → LOW (rouge doux) → PAUSE (gris)');
