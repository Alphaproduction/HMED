/**
 * ai-solutions.js
 * Module contenant les solutions AI pour les différents problèmes de production
 * 
 * PRINCIPE: Fonctions pures qui retournent des objets de solutions
 * - Chaque fonction prend (cause, downtime, context) en paramètres
 * - Retourne un tableau de solutions avec steps, timeEstimate, tools, prevention
 * 
 * AVANTAGES:
 * - Base de connaissances centralisée
 * - Facile à maintenir et étendre
 * - Testable unitairement
 * - Réutilisable dans différents contextes (UI, rapports, API)
 */

/**
 * Solutions pour les problèmes de remplissage
 * @param {string} cause - Cause du problème
 * @param {number} downtime - Temps d'arrêt en minutes
 * @returns {Array} - Tableau de solutions
 */
export function getSolutionsRemplissage(cause, downtime) {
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

/**
 * Solutions pour les problèmes de bouchage
 * @param {string} cause - Cause du problème
 * @param {number} downtime - Temps d'arrêt en minutes
 * @returns {Array} - Tableau de solutions
 */
export function getSolutionsBouchage(cause, downtime) {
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

/**
 * Solutions pour les problèmes de convoyage
 * @param {string} cause - Cause du problème
 * @param {number} downtime - Temps d'arrêt en minutes
 * @returns {Array} - Tableau de solutions
 */
export function getSolutionsConvoyage(cause, downtime) {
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

/**
 * Solutions pour les problèmes de mélange
 * @param {string} cause - Cause du problème
 * @param {number} downtime - Temps d'arrêt en minutes
 * @returns {Array} - Tableau de solutions
 */
export function getSolutionsMelange(cause, downtime) {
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

/**
 * Solutions pour les problèmes de qualité
 * @param {string} cause - Cause du problème
 * @param {number} downtime - Temps d'arrêt en minutes
 * @param {Object} context - Contexte additionnel {operatorComment, rejects, urgencyLevel}
 * @returns {Array} - Tableau de solutions
 */
export function getSolutionsQualite(cause, downtime, context = {}) {
  let solutions = [];
  const operatorComment = context.operatorComment || '';
  const rejects = context.rejects || 0;
  const urgencyLevel = context.urgencyLevel || 'medium';
  
  // Analyse contexte trieuse pondérale
  let qualityInsights = [];
  if (operatorComment.toLowerCase().includes('poids') || 
      operatorComment.toLowerCase().includes('léger') || 
      operatorComment.toLowerCase().includes('lourd')) {
    qualityInsights.push("⚖️ Problème de poids détecté → Recalibration balance prioritaire");
  }
  if (rejects > 15) {
    qualityInsights.push("📈 Taux rebuts élevé → Réglage seuils de tolérance");
  }
  if (operatorComment.toLowerCase().includes('vibre') || 
      operatorComment.toLowerCase().includes('bouge')) {
    qualityInsights.push("📳 Vibrations détectées → Vérifier ancrage machine");
  }
  
  // Solutions spécifiques pour trieuse pondérale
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
      title: "Recalibration Balance",
      steps: [
        "Utiliser poids étalons certifiés",
        "Effectuer calibration à vide",
        "Calibration multi-points (20g, 50g, 100g)",
        "Vérifier linéarité de la courbe",
        "Enregistrer certificat de calibration"
      ],
      timeEstimate: "10-15 minutes",
      tools: ["Poids étalons certifiés", "Fiche calibration"],
      prevention: "Calibration hebdomadaire obligatoire",
      contextualInsights: qualityInsights
    });
  }
  
  // Solution générique si aucune solution spécifique
  if (solutions.length === 0) {
    solutions.push({
      id: 1,
      title: "Contrôle Qualité Standard",
      steps: [
        "Inspecter visuellement les produits",
        "Vérifier conformité aux spécifications",
        "Ajuster paramètres si nécessaire",
        "Valider sur échantillon de 10 unités"
      ],
      timeEstimate: "10-15 minutes",
      tools: ["Instruments de mesure", "Check-list qualité"],
      prevention: "Contrôles qualité réguliers",
      contextualInsights: qualityInsights
    });
  }
  
  return solutions;
}

/**
 * Solutions pour les problèmes de conditionnement
 * @param {string} cause - Cause du problème
 * @param {number} downtime - Temps d'arrêt en minutes
 * @returns {Array} - Tableau de solutions
 */
export function getSolutionsConditionnement(cause, downtime) {
  return [
    {
      id: 1,
      title: "Maintenance Système Conditionnement",
      steps: [
        "Vérifier approvisionnement en cartons/emballages",
        "Contrôler le pliage automatique",
        "Ajuster les guides de mise en boîte",
        "Tester le système de fermeture"
      ],
      timeEstimate: "15-20 minutes",
      tools: ["Outils d'ajustement", "Stock emballages"],
      prevention: "Contrôle quotidien stock emballages"
    }
  ];
}

/**
 * Solutions pour les problèmes d'étiquetage
 * @param {string} cause - Cause du problème
 * @param {number} downtime - Temps d'arrêt en minutes
 * @returns {Array} - Tableau de solutions
 */
export function getSolutionsEtiquetage(cause, downtime) {
  return [
    {
      id: 1,
      title: "Réglage Système d'Étiquetage",
      steps: [
        "Recharger rouleau d'étiquettes",
        "Ajuster tension du dérouleur",
        "Nettoyer tête d'impression",
        "Calibrer position de dépose",
        "Tester adhérence sur 10 unités"
      ],
      timeEstimate: "10-15 minutes",
      tools: ["Rouleaux étiquettes", "Solvant nettoyage tête"],
      prevention: "Vérification stock étiquettes début de poste"
    }
  ];
}

/**
 * Solutions pour les problèmes d'emballage
 * @param {string} cause - Cause du problème
 * @param {number} downtime - Temps d'arrêt en minutes
 * @param {Object} context - Contexte additionnel
 * @returns {Array} - Tableau de solutions
 */
export function getSolutionsEmballage(cause, downtime, context = {}) {
  return [
    {
      id: 1,
      title: "Maintenance Système Emballage",
      steps: [
        "Vérifier alimentation film plastique/carton",
        "Contrôler température des soudures",
        "Ajuster pression de scellage",
        "Tester découpe et fermeture",
        "Valider étanchéité sur échantillon"
      ],
      timeEstimate: "15-20 minutes",
      tools: ["Bobines film", "Thermomètre infrarouge", "Testeur étanchéité"],
      prevention: "Contrôle température soudure début de poste"
    }
  ];
}

/**
 * Solutions pour les arrêts planifiés
 * @param {string} cause - Cause du problème
 * @param {number} downtime - Temps d'arrêt en minutes
 * @returns {Array} - Tableau de solutions
 */
export function getSolutionsArretsPlannifies(cause, downtime) {
  return [
    {
      id: 1,
      title: "Gestion Arrêts Planifiés",
      steps: [
        "Confirmer la nature de l'arrêt (pause, maintenance, changement lot)",
        "Enregistrer l'arrêt dans le système de suivi",
        "Sécuriser la ligne si nécessaire",
        "Préparer la reprise de production"
      ],
      timeEstimate: "Variable selon type d'arrêt",
      tools: ["Planning production", "Système de suivi"],
      prevention: "Planification optimisée des arrêts"
    }
  ];
}

/**
 * Solutions génériques pour problèmes non catégorisés
 * @param {string} cause - Cause du problème
 * @param {number} downtime - Temps d'arrêt en minutes
 * @returns {Array} - Tableau de solutions
 */
export function getSolutionsGeneriques(cause, downtime) {
  return [
    {
      id: 1,
      title: "Diagnostic Général",
      steps: [
        "Identifier précisément la source du problème",
        "Consulter la documentation technique",
        "Contacter le support technique si nécessaire",
        "Appliquer les procédures standards",
        "Valider la résolution avant reprise"
      ],
      timeEstimate: "15-30 minutes",
      tools: ["Documentation machine", "Contact support"],
      prevention: "Formation continue des opérateurs"
    }
  ];
}

/**
 * Fonction router qui sélectionne la bonne fonction de solutions selon la catégorie
 * @param {string} category - Catégorie du problème
 * @param {string} cause - Cause du problème
 * @param {number} downtime - Temps d'arrêt en minutes
 * @param {Object} context - Contexte additionnel
 * @returns {Array} - Tableau de solutions appropriées
 */
export function getSolutionsByCategory(category, cause, downtime, context = {}) {
  const categoryMap = {
    'Remplissage': getSolutionsRemplissage,
    'Bouchage/Capsulage': getSolutionsBouchage,
    'Convoyage/Transfert': getSolutionsConvoyage,
    'Mélange/Préparation': getSolutionsMelange,
    'Problème Qualité': getSolutionsQualite,
    'Conditionnement': getSolutionsConditionnement,
    'Étiquetage': getSolutionsEtiquetage,
    'Emballage': getSolutionsEmballage,
    'Arrêts Planifiés': getSolutionsArretsPlannifies
  };
  
  const solutionFunc = categoryMap[category] || getSolutionsGeneriques;
  return solutionFunc(cause, downtime, context);
}

/**
 * Initialisation du module AI Solutions
 * (Fonction nécessaire pour compatibilité avec main.js)
 */
export function initAISolutions() {
  console.log('✅ [AI Solutions] Module de solutions IA chargé (11 catégories disponibles)');
  return true;
}

/**
 * API publique du module AI Solutions
 * (Objet nécessaire pour compatibilité avec main.js)
 */
export const aiSolutionsAPI = {
  getSolutionsByCategory,
  getSolutionsRemplissage,
  getSolutionsBouchage,
  getSolutionsConvoyage,
  getSolutionsMelange,
  getSolutionsQualite,
  getSolutionsConditionnement,
  getSolutionsEtiquetage,
  getSolutionsEmballage,
  getSolutionsArretsPlannifies,
  getSolutionsGeneriques
};
