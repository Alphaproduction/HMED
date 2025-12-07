/**
 * production-calculations.js
 * Module contenant les fonctions de calcul pures pour la production
 * 
 * PRINCIPE: Fonctions pures (pas d'état, pas d'effet de bord)
 * - Prennent des paramètres en entrée
 * - Retournent un résultat
 * - Ne modifient rien en dehors d'elles-mêmes
 * 
 * AVANTAGES:
 * - Testables facilement (unit tests)
 * - Réutilisables dans d'autres contextes
 * - Pas de conflits avec d'autres parties du code
 * - Maintenabilité maximale
 */

/**
 * 🔥 v4.0.267: FONCTION UNIFIÉE calculateDowntime
 * SEULE ET UNIQUE fonction de calcul downtime (élimine duplication)
 * 
 * LOGIQUE UNIFORME:
 * 1. Ligne vide (null/undefined/"") → 0 min downtime
 * 2. "00" (convention arrêt total) → 60 min downtime
 * 3. "0" (zéro saisi) → calcul normal
 * 4. Nombre > 0 → calcul proportionnel
 * 
 * @param {number|string|null} quantityProduced - Quantité produite pendant l'heure
 * @param {string|null} hour - Heure au format "HH:00" ou "HHh-HHh" (optionnel)
 * @param {number} theoreticalHourlyTarget - Objectif horaire théorique (ex: 2400)
 * @param {boolean} isBreakHour - Si true, divise le temps de production par 2 (30 min)
 * @param {number|string|null} quantityCompliant - Quantité conforme (optionnel)
 * @returns {number} - Temps d'arrêt en minutes
 */
export function calculateDowntime(quantityProduced, hour = null, theoreticalHourlyTarget = 2400, isBreakHour = false, quantityCompliant = null) {
  // 🎯 v4.0.267: LOGIQUE UNIFIÉE - Une seule vérité
  
  // 1️⃣ LIGNE VIDE (pas de saisie utilisateur)
  // Si null/undefined/empty string → Aucune production saisie → 0 downtime
  if (quantityProduced === null || quantityProduced === undefined || quantityProduced === '') {
    return 0;  // ✅ Ligne non saisie, pas de downtime
  }
  
  // 2️⃣ CONVENTION "00" (arrêt total explicite)
  // "00" = Convention pour dire "production arrêtée complètement"
  const isDoubleZero = String(quantityProduced) === '00';
  
  if (isDoubleZero) {
    // console.log(`✅ [v4.0.267] "00" détecté → Arrêt total pour ${hour}`);
    // Retourner 60 min (ou temps ajusté si pause)
  }
  
  // 3️⃣ CONVERSION EN NOMBRE (après validation)
  // À ce stade, quantityProduced peut être:
  // - "0" (string) → Number("0") = 0
  // - 0 (number) → reste 0
  // - "123" (string) → Number("123") = 123
  // - 123 (number) → reste 123
  const qty = Number(quantityProduced) || 0;
  const compliant = Number(quantityCompliant) || 0;
  
  // Si qty > 0 ou qty=0 avec compliant > 0, continuer vers calcul normal
  
  // Calcul du taux de production théorique (unités/minute)
  const theoreticalRate = theoreticalHourlyTarget / 60;
  
  // 🔥 v1.0.29.4: CAS SPÉCIAL "00" avec pause complète
  // Si "00" (arrêt total) ET pause complète (60min) → Retourner directement 60
  if (isDoubleZero && isBreakHour && hour) {
    const pauseMinutes = getPauseMinutesForHour(hour);
    if (pauseMinutes >= 60) {
      // console.log(`🔥 [v1.0.29.4] "00" + pause complète (60min) détecté pour ${hour} → downtime=60`);
      return 60; // Arrêt total explicite
    }
  }
  
  // 🆕 v4.0.49L: Gestion des périodes partielles du vendredi
  // Temps de production effectif selon le type de période
  let productionMinutes = 60; // Par défaut: 60 minutes
  
  if (isBreakHour) {
    // 🆕 v4.0.85: Calcul basé sur les MINUTES de pause déclarées
    if (hour) {
      const pauseMinutes = getPauseMinutesForHour(hour);
      if (pauseMinutes > 0) {
        productionMinutes = Math.max(0, 60 - pauseMinutes);
      } else {
        productionMinutes = 30; // Fallback: 30 minutes si pas de pause déclarée
      }
    } else {
      productionMinutes = 30; // Fallback: 30 minutes
    }
  } else if (hour) {
    // Périodes partielles du vendredi
    if (hour === '11h-11h45') {
      productionMinutes = 45; // Vendredi Équipe 1: 11h-11h45 = 45 minutes
    } else if (hour === '11h45-12h') {
      productionMinutes = 15; // Vendredi Équipe 2: 11h45-12h = 15 minutes
    } else if (hour === '18h-18h30') {
      productionMinutes = 30; // Vendredi Équipe 2: 18h-18h30 = 30 minutes
    }
  }
  
  // Production attendue pour cette période
  const expectedProduction = productionMinutes * theoreticalRate;
  
  // Calcul du downtime (toujours >= 0)
  const downtime = Math.max(0, (expectedProduction - qty) / theoreticalRate);
  
  return downtime;
}

/**
 * 🔥 v9.6.95: CORRECTION NORME AFNOR - Performance basée sur temps de fonctionnement réel
 * 
 * AVANT (FAUX): Performance = Production / (Cadence × 60min)
 * APRÈS (CORRECT): Performance = Production / (Cadence × Temps_Fonctionnement)
 * 
 * EXEMPLE:
 * - Heure de 60min avec 10min d'arrêt → Temps fonctionnement = 50min
 * - Production: 2000 pièces, Cadence: 40 pièces/min
 * - AVANT: 2000 / 2400 = 83.3% (FAUX - pénalise injustement)
 * - APRÈS: 2000 / 2000 = 100% (CORRECT - machine parfaite pendant fonctionnement)
 * 
 * @param {number} quantityProduced - Quantité produite
 * @param {number} theoreticalHourlyTarget - Objectif horaire théorique (pour 60 min)
 * @param {number} operatingMinutes - Temps de fonctionnement réel en minutes (60 - downtime)
 * @returns {number} - Performance en % (0-100+)
 */
export function calculatePerformance(quantityProduced, theoreticalHourlyTarget = 2400, operatingMinutes = 60) {
  // 🛡️ Protection division par zéro
  if (quantityProduced === 0 || theoreticalHourlyTarget === 0) return 0;
  if (operatingMinutes <= 0) return 0; // Si aucun temps de fonctionnement, performance = 0
  
  // 🔥 v9.6.95 NORME AFNOR: Objectif ajusté au temps de fonctionnement RÉEL
  // Cadence par minute
  const ratePerMinute = theoreticalHourlyTarget / 60;
  // Objectif pour le temps de fonctionnement réel
  const adjustedTarget = ratePerMinute * operatingMinutes;
  
  // Performance = Production réelle / Objectif ajusté
  const performance = (quantityProduced / adjustedTarget) * 100;
  
  console.log(`📊 [v9.6.95 PERF AFNOR] Prod=${quantityProduced}, OpMin=${operatingMinutes}, Target=${adjustedTarget.toFixed(0)} → ${performance.toFixed(1)}%`);
  
  return Math.round(performance);
}

/**
 * Calcule l'objectif théorique pour une heure donnée (avec gestion des pauses et périodes partielles)
 * @param {number} theoreticalHourlyTarget - Objectif horaire normal (pour 60 minutes)
 * @param {boolean} isBreakHour - Si true, divise l'objectif par 2 (30 min)
 * @param {string|null} hour - Heure au format "HHh-HHh" pour détecter périodes partielles vendredi
 * @returns {number} - Objectif ajusté pour cette période
 */
export function getTheoreticalTargetForHour(theoreticalHourlyTarget = 2400, isBreakHour = false, hour = null) {
  // 🆕 v4.0.49L: Gestion des périodes partielles du vendredi
  if (hour) {
    // Calculer l'objectif proportionnellement au temps de travail
    if (hour === '11h-11h45') {
      return Math.round(theoreticalHourlyTarget * 45 / 60); // 45 minutes → 75% de l'objectif horaire
    } else if (hour === '11h45-12h') {
      return Math.round(theoreticalHourlyTarget * 15 / 60); // 15 minutes → 25% de l'objectif horaire
    } else if (hour === '18h-18h30') {
      return Math.round(theoreticalHourlyTarget * 30 / 60); // 30 minutes → 50% de l'objectif horaire
    }
  }
  
  // 🆕 v4.0.85: Calcul proportionnel basé sur les MINUTES de pause déclarées
  if (isBreakHour && hour) {
    const pauseMinutes = getPauseMinutesForHour(hour);
    if (pauseMinutes > 0) {
      const workMinutes = Math.max(0, 60 - pauseMinutes);
      return Math.round(theoreticalHourlyTarget * workMinutes / 60);
    }
  }
  
  // Périodes normales (fallback si pas de pause déclarée mais isBreakHour=true)
  return isBreakHour ? Math.round(theoreticalHourlyTarget / 2) : theoreticalHourlyTarget;
}

/**
 * 🆕 v4.0.85: Calcule la durée totale de PAUSE (en minutes) pour une heure donnée
 * @param {string} hour - Heure au format "HH:00" ou "HHh-HHh"
 * @returns {number} - Durée totale de pause en minutes (0 si pas de pause)
 */
export function getPauseMinutesForHour(hour) {
  let totalPauseMinutes = 0;
  
  // Parcourir les justifications pour trouver les pauses de cette heure
  if (window.dashboard && window.dashboard.justifiedDowntimes) {
    for (let [key, value] of window.dashboard.justifiedDowntimes) {
      const [justifiedHour, team] = key.split('_');
      if (justifiedHour === hour) {
        // Vérifier si au moins une justification est de type "PAUSE"
        if (value.justifications && Array.isArray(value.justifications)) {
          for (const justif of value.justifications) {
            // Vérifier si equipment contient "Pause" (catégorie PAUSE)
            if (justif.equipment && justif.equipment.toLowerCase().includes('pause')) {
              totalPauseMinutes += (justif.duration || 0);
            }
          }
        }
      }
    }
  }
  
  return totalPauseMinutes;
}

/**
 * Détermine si une heure est une pause
 * @param {string} hour - Heure au format "HH:00" ou "HHh-HHh"
 * @returns {boolean} - true si c'est une pause
 */
export function isBreakTime(hour) {
  // 🔧 v4.0.85: Détection dynamique basée sur les justifications
  // Une heure est considérée comme pause si elle a une justification de type "PAUSE"
  
  // Vérifier si l'heure a été marquée comme pause via justification
  if (window.dashboard && window.dashboard.justifiedDowntimes) {
    // Parcourir toutes les justifications
    for (let [key, value] of window.dashboard.justifiedDowntimes) {
      const [justifiedHour, team] = key.split('_');
      if (justifiedHour === hour) {
        // Vérifier si au moins une justification est de type "PAUSE"
        if (value.justifications && Array.isArray(value.justifications)) {
          for (const justif of value.justifications) {
            // Vérifier si equipment contient "Pause" (catégorie PAUSE)
            if (justif.equipment && justif.equipment.toLowerCase().includes('pause')) {
              return true;
            }
          }
        }
      }
    }
  }
  
  // 🔧 v4.0.85: Plus de pauses par défaut pré-enregistrées
  // Les pauses sont uniquement celles déclarées par l'opérateur
  return false;
}

/**
 * Calcule le taux de conformité
 * @param {number} totalCompliant - Quantité conforme
 * @param {number} totalProduced - Quantité produite
 * @returns {number} - Taux de conformité en % (0-100)
 */
export function calculateConformityRate(totalCompliant, totalProduced) {
  if (totalProduced === 0) return 0;
  return (totalCompliant / totalProduced) * 100;
}

/**
 * Calcule l'efficacité de production
 * @param {number} totalProduced - Quantité produite
 * @param {number} theoreticalTotal - Quantité théorique attendue
 * @returns {number} - Efficacité en % (0-100)
 */
export function calculateEfficiency(totalProduced, theoreticalTotal) {
  if (theoreticalTotal === 0) return 0;
  return (totalProduced / theoreticalTotal) * 100;
}

/**
 * Calcule les métriques TRS (Taux de Rendement Synthétique)
 * 🔥 v4.0.94: CORRECTION - Calcul du temps RÉEL (périodes partielles vendredi)
 * 🔥 v4.0.111: EXCLUSION ARRÊTS JUSTIFIÉS - Ne compte que les arrêts non planifiés
 * 🔥 v9.3.0: FIX CRITIQUE - Calcul séparé TRS (sans planifiés) vs TRG (avec tous arrêts)
 * @param {Array} tableData - Données du tableau [{quantityProduced, quantityCompliant, downtime, hour?, team?, hasJustification?, impactTRS?, impactTRG?, ...}]
 * @param {number} hourlyTarget - Objectif horaire
 * @returns {Object} - {trs, trg, availability, availabilityTRG, performance, quality}
 */
export function calculateTRSMetrics(tableData, hourlyTarget = 2400) {
  const workingHours = tableData.length;
  
  // 🔥 v9.3.0: Calculer DEUX totaux séparés:
  // 1. totalDowntimeTRS = UNIQUEMENT arrêts NON PLANIFIÉS (impactTRS=1)
  // 2. totalDowntimeTRG = TOUS les arrêts (planifiés + non planifiés)
  
  let totalDowntimeTRS = 0;   // Pour TRS (seulement impactTRS=1)
  let totalDowntimeTRG = 0;   // Pour TRG (tous les arrêts)
  
  tableData.forEach(row => {
    const impactTRS = row.impactTRS !== undefined ? row.impactTRS : 1;
    const impactTRG = row.impactTRG !== undefined ? row.impactTRG : 1;
    const downtime = row.downtime || 0;
    
    // 🔥 v9.3.0: TRS - Compter uniquement arrêts NON PLANIFIÉS
    if (impactTRS === 1) {
      totalDowntimeTRS += downtime;
      console.log(`🔴 [v9.3.9 DEBUG] Arrêt NON PLANIFIÉ (impactTRS=1): ${row.hour} T${row.team} - ${downtime}min ajouté → TotalTRS=${totalDowntimeTRS}min`);
    } else {
      console.log(`⏭️  [v9.3.9 DEBUG] Arrêt PLANIFIÉ (impactTRS=0): ${row.hour} T${row.team} - ${downtime}min IGNORÉ → TotalTRS=${totalDowntimeTRS}min`);
    }
    
    // 🔥 v9.3.0: TRG - Compter TOUS les arrêts (impactTRG devrait toujours être 1)
    if (impactTRG === 1) {
      totalDowntimeTRG += downtime;
    }
  });
  
  // 🔧 v1.0.8: Utiliser toNumber() pour gérer "00" correctement
  const toNum = window.toNumber || Number;
  const totalProduced = tableData.reduce((sum, row) => sum + toNum(row.quantityProduced), 0);
  const totalCompliant = tableData.reduce((sum, row) => sum + toNum(row.quantityCompliant), 0);
  
  // 🔥 v4.0.94: CALCUL RÉEL DU TEMPS DE PRODUCTION (périodes partielles)
  // Calculer le temps total en minutes basé sur les créneaux RÉELS
  let totalProductionMinutes = 0;
  tableData.forEach(row => {
    const hour = row.hour;
    if (!hour) {
      totalProductionMinutes += 60; // Fallback: 60 minutes
      return;
    }

    // Périodes partielles vendredi
    if (hour === '11h-11h45') {
      totalProductionMinutes += 45;
    } else if (hour === '11h45-12h') {
      totalProductionMinutes += 15;
    } else if (hour === '18h-18h30') {
      totalProductionMinutes += 30;
    } else {
      // Périodes normales: 60 minutes
      totalProductionMinutes += 60;
    }
  });
  
  // 🐛 v9.3.9: LOGS DEBUG ACTIVÉS pour diagnostiquer courbe TRS
  console.log(`📊 [v9.3.9 calculateTRSMetrics] Créneaux: ${workingHours}, Temps RÉEL: ${totalProductionMinutes}min`);
  console.log(`   🔵 Downtime TRS (non planifiés): ${totalDowntimeTRS}min`);
  console.log(`   🟢 Downtime TRG (tous arrêts): ${totalDowntimeTRG}min`);
  console.log(`   📦 Total produit: ${totalProduced}, Total conforme: ${totalCompliant}`);
  
  // 🔥 v9.3.0: Calcul DEUX disponibilités différentes
  // 1. availabilityTRS = Pour TRS (exclut arrêts planifiés)
  // 2. availabilityTRG = Pour TRG (inclut tous arrêts)
  
  const availabilityTRS = totalProductionMinutes > 0 
    ? ((totalProductionMinutes - totalDowntimeTRS) / totalProductionMinutes * 100) 
    : 0;
  
  const availabilityTRG = totalProductionMinutes > 0 
    ? ((totalProductionMinutes - totalDowntimeTRG) / totalProductionMinutes * 100) 
    : 0;
  
  // 🔥🔥🔥 v9.6.95: CORRECTION NORME AFNOR - Performance basée sur TEMPS DE FONCTIONNEMENT 🔥🔥🔥
  // AVANT (FAUX): Performance = Production / (Cadence × Temps_Total)
  // APRÈS (CORRECT): Performance = Production / (Cadence × (Temps_Total - Temps_Arrêt))
  //
  // PRINCIPE AFNOR:
  // - Disponibilité juge si la machine TOURNE (Temps_Total vs Temps_Arrêt)
  // - Performance juge si la machine TOURNE VITE quand elle tourne (vitesse réelle vs nominale)
  // - Ces deux métriques sont INDÉPENDANTES
  
  // Temps de fonctionnement réel = Temps total - Arrêts (on utilise TRG car inclut tous arrêts)
  const operatingMinutesTRS = Math.max(0, totalProductionMinutes - totalDowntimeTRS);
  const operatingMinutesTRG = Math.max(0, totalProductionMinutes - totalDowntimeTRG);
  
  console.log(`⏱️ [v9.6.95 AFNOR] Temps total: ${totalProductionMinutes}min`);
  console.log(`   🔵 Temps fonctionnement TRS (hors arrêts non planifiés): ${operatingMinutesTRS}min`);
  console.log(`   🟢 Temps fonctionnement TRG (hors tous arrêts): ${operatingMinutesTRG}min`);
  
  // 🔥 v9.6.95 NORME AFNOR: Objectif basé sur temps de FONCTIONNEMENT, pas temps total
  // Pour TRS: on utilise le temps de fonctionnement hors arrêts non planifiés
  // Pour TRG: on utilise le temps de fonctionnement hors tous arrêts
  const ratePerMinute = hourlyTarget / 60; // Cadence par minute
  
  // Objectif ajusté au temps de fonctionnement réel
  // On utilise operatingMinutesTRG car la Performance doit refléter la vitesse quand la machine TOURNE
  const theoreticalForOperatingTime = operatingMinutesTRG > 0 
    ? ratePerMinute * operatingMinutesTRG 
    : 0;
  
  const performance = theoreticalForOperatingTime > 0 
    ? (totalProduced / theoreticalForOperatingTime * 100) 
    : 0;
  
  console.log(`📊 [v9.6.95 PERF AFNOR] Production=${totalProduced}, Objectif(${operatingMinutesTRG}min)=${theoreticalForOperatingTime.toFixed(0)} → Performance=${performance.toFixed(1)}%`);
  
  // Calcul qualité (conformes / produits)
  const quality = totalProduced > 0 
    ? (totalCompliant / totalProduced * 100) 
    : 0;
  
  console.log(`📊 [v9.3.9] Disponibilité TRS: ${availabilityTRS.toFixed(1)}%, Disponibilité TRG: ${availabilityTRG.toFixed(1)}%`);
  console.log(`📊 [v9.3.9] Performance: ${performance.toFixed(1)}%, Qualité: ${quality.toFixed(1)}%`);
  
  // 🔥 v9.3.0: TRS = Disponibilité TRS × Performance × Qualité / 10000
  const trs = (availabilityTRS * performance * quality) / 10000;
  
  // 🔥 v9.3.0: TRG = Disponibilité TRG × Performance × Qualité / 10000
  // NOUVELLE FORMULE: TRG inclut AUSSI la disponibilité, mais avec TOUS les arrêts
  const trg = (availabilityTRG * performance * quality) / 10000;
  
  console.log(`✅ [v9.3.9] TRS=${trs.toFixed(1)}% (sans arrêts planifiés), TRG=${trg.toFixed(1)}% (avec tous arrêts)`);
  
  return {
    trs: Math.max(0, Math.min(100, trs)),
    trg: Math.max(0, Math.min(100, trg)),
    availability: Math.max(0, Math.min(100, availabilityTRS)),  // Pour TRS
    availabilityTRG: Math.max(0, Math.min(100, availabilityTRG)),  // 🆕 Pour TRG
    performance: Math.max(0, Math.min(100, performance)),
    quality: Math.max(0, Math.min(100, quality))
  };
}

/**
 * Calcule les données TRS à partir d'un tableau de données
 * 🔥 v4.0.94: Passe 'hour' pour calcul TRS précis (périodes partielles)
 * @param {Array} data - Tableau de données production
 * @param {number} hourlyTarget - Objectif horaire
 * @returns {Object} - Métriques TRS calculées
 */
export function calculateTRSData(data, hourlyTarget = 2400) {
  // 🔥 FIX PROFOND: Filtrer les lignes NON SAISIES (null/undefined/vides)
  // Ne garder que les lignes avec production réellement saisie
  const tableData = data
    .filter(row => {
      // 🔧 v4.0.68: SYNCHRONISATION avec backend SQL
      // Ignorer lignes COMPLÈTEMENT vides (quantity_produced=0 ET quantity_compliant=0)
      const qty = Number(row.quantity_produced) || 0;
      const compliant = Number(row.quantity_compliant) || 0;
      
      // Garder si au moins une valeur > 0 OU si explicitement saisie (pas null/undefined)
      return (qty > 0 || compliant > 0) || (row.quantity_produced !== null && row.quantity_produced !== undefined);
    })
    .map(row => ({
      quantityProduced: Number(row.quantity_produced) || 0,
      quantityCompliant: Number(row.quantity_compliant) || 0,
      downtime: calculateDowntime(row.quantity_produced, row.hour, hourlyTarget, isBreakTime(row.hour), row.quantity_compliant),
      hour: row.hour // 🔥 v4.0.94: PASSER hour pour calcul TRS précis
    }));
  
  return calculateTRSMetrics(tableData, hourlyTarget);
}

/**
 * Calcule les données TRG (similaire au TRS pour cette application)
 * @param {Array} data - Tableau de données production
 * @param {number} hourlyTarget - Objectif horaire
 * @returns {Object} - Métriques TRG calculées
 */
export function calculateTRGData(data, hourlyTarget = 2400) {
  return calculateTRSData(data, hourlyTarget);
}

/**
 * Obtient la classe CSS selon la performance
 * @param {number} performance - Performance en %
 * @param {boolean} isBreak - Si c'est une pause
 * @returns {string} - Nom de classe CSS
 */
export function getPerformanceClass(performance, isBreak = false) {
  if (isBreak) return 'break-time';
  if (performance >= 80) return 'performance-excellent';
  if (performance >= 50) return 'performance-good';
  if (performance > 0) return 'performance-poor';
  return 'performance-neutral';
}

/**
 * Obtient le badge HTML de performance
 * @param {number} performance - Performance en %
 * @param {boolean} isBreak - Si c'est une pause
 * @returns {string} - HTML du badge
 */
export function getPerformanceBadge(performance, isBreak = false) {
  if (isBreak) return '<span class="performance-indicator neutral">☕</span>';
  if (performance >= 80) return `<span class="performance-badge excellent">+${performance}%</span>`;
  if (performance >= 50) return `<span class="performance-badge good">${performance}%</span>`;
  if (performance > 0) return `<span class="performance-badge poor">${performance}%</span>`;
  return '<span class="performance-indicator neutral">-</span>';
}
