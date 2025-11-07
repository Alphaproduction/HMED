/**
 * @fileoverview Downtime Categories Configuration
 * @version 4.0.117
 * @date 2025-11-07
 * 
 * Classification des arrêts en 2 catégories:
 * - PLANIFIÉS: N'impactent PAS le TRS (opérations normales prévues)
 * - NON PLANIFIÉS: Impactent le TRS (pertes réelles de productivité)
 * 
 * Cette distinction permet un calcul précis des indicateurs:
 * - TRS = Performance sans arrêts NON PLANIFIÉS uniquement
 * - TRG = Performance globale (tous arrêts exclus)
 */

// 🎯 Configuration globale des catégories d'arrêts
const DOWNTIME_CATEGORIES = {
  
  // ❌ ARRÊTS NON PLANIFIÉS - Impactent le TRS
  // Ce sont des pertes réelles de productivité (pannes, incidents, manques)
  unplanned: {
    id: 'unplanned',
    label: 'Arrêts Non Planifiés',
    labelShort: 'Non Planifiés',
    description: 'Arrêts imprévus impactant la performance TRS',
    color: '#dc2626',      // Rouge
    bgColor: '#fee2e2',    // Rouge clair
    icon: '⚠️',
    emoji: '🔴',
    impactTRS: true,       // ✅ Compte dans calcul TRS
    impactTRG: true,       // ✅ Compte dans calcul TRG
    priority: 'critical',
    
    // Sous-catégories d'arrêts non planifiés
    reasons: [
      {
        id: 'panne_machine',
        label: 'Panne machine',
        description: 'Défaillance mécanique imprévue',
        icon: '⚙️',
        severity: 'high',
        examples: ['Moteur cassé', 'Courroie rompue', 'Palier grippé']
      },
      {
        id: 'panne_electrique',
        label: 'Panne électrique',
        description: 'Coupure ou problème électrique',
        icon: '⚡',
        severity: 'high',
        examples: ['Coupure secteur', 'Court-circuit', 'Disjoncteur']
      },
      {
        id: 'panne_pneumatique',
        label: 'Panne pneumatique',
        description: 'Problème circuit air comprimé',
        icon: '💨',
        severity: 'high',
        examples: ['Fuite air', 'Compresseur HS', 'Vanne bloquée']
      },
      {
        id: 'panne_informatique',
        label: 'Panne informatique',
        description: 'Défaillance système ou automate',
        icon: '💻',
        severity: 'high',
        examples: ['Automate planté', 'Logiciel bloqué', 'Réseau coupé']
      },
      {
        id: 'casse_outil',
        label: 'Casse d\'outil',
        description: 'Outil cassé nécessitant remplacement',
        icon: '🔧',
        severity: 'medium',
        examples: ['Foret cassé', 'Lame usée', 'Poinçon brisé']
      },
      {
        id: 'defaillance_capteur',
        label: 'Défaillance capteur',
        description: 'Capteur défectueux ou déréglé',
        icon: '📡',
        severity: 'medium',
        examples: ['Capteur optique sale', 'Sonde température HS']
      },
      {
        id: 'qualite_defaut',
        label: 'Problème qualité',
        description: 'Non-conformité produit nécessitant arrêt',
        icon: '🔍',
        severity: 'high',
        examples: ['Défaut aspect', 'Hors tolérance', 'Contamination']
      },
      {
        id: 'defaut_matiere',
        label: 'Défaut matière première',
        description: 'Matière non conforme nécessitant changement',
        icon: '📦',
        severity: 'medium',
        examples: ['Matière hors spec', 'Contamination lot']
      },
      {
        id: 'attente_matiere',
        label: 'Attente matière première',
        description: 'Rupture stock matière imprévue',
        icon: '⏳',
        severity: 'high',
        examples: ['Rupture stock', 'Livraison retardée', 'Lot bloqué']
      },
      {
        id: 'attente_operateur',
        label: 'Attente opérateur',
        description: 'Opérateur absent ou indisponible',
        icon: '👤',
        severity: 'medium',
        examples: ['Absence imprévue', 'Opérateur en urgence ailleurs']
      },
      {
        id: 'manque_emballage',
        label: 'Manque d\'emballage',
        description: 'Rupture emballage ou conditionnement',
        icon: '📦',
        severity: 'medium',
        examples: ['Cartons épuisés', 'Étiquettes manquantes']
      },
      {
        id: 'manque_consommable',
        label: 'Manque de consommables',
        description: 'Rupture fournitures (colle, encre, etc.)',
        icon: '🧴',
        severity: 'low',
        examples: ['Encre épuisée', 'Colle manquante', 'Lubrifiant vide']
      },
      {
        id: 'micro_arret',
        label: 'Micro-arrêt',
        description: 'Arrêt < 5 minutes (bourrage, blocage)',
        icon: '⏱️',
        severity: 'medium',
        examples: ['Bourrage convoyeur', 'Blocage transitoire', 'Détection défaut']
      },
      {
        id: 'bourrage',
        label: 'Bourrage machine',
        description: 'Bourrage nécessitant dégagement manuel',
        icon: '🚧',
        severity: 'medium',
        examples: ['Bourrage convoyeur', 'Blocage trémie', 'Embouteillage']
      },
      {
        id: 'reglage_imprévu',
        label: 'Réglage imprévu',
        description: 'Ajustement non planifié des paramètres',
        icon: '🎛️',
        severity: 'low',
        examples: ['Recalibrage urgent', 'Ajustement paramètre']
      }
    ]
  },
  
  // ✅ ARRÊTS PLANIFIÉS - N'impactent PAS le TRS
  // Ce sont des opérations normales prévues (maintenance, changements, pauses)
  planned: {
    id: 'planned',
    label: 'Arrêts Planifiés',
    labelShort: 'Planifiés',
    description: 'Arrêts programmés ne pénalisant pas le TRS',
    color: '#16a34a',      // Vert
    bgColor: '#dcfce7',    // Vert clair
    icon: '✅',
    emoji: '🟢',
    impactTRS: false,      // ❌ Ne compte PAS dans calcul TRS
    impactTRG: true,       // ✅ Compte dans calcul TRG
    priority: 'normal',
    
    // Sous-catégories d'arrêts planifiés
    reasons: [
      {
        id: 'maintenance_preventive',
        label: 'Maintenance préventive',
        description: 'Maintenance programmée régulière',
        icon: '🔧',
        frequency: 'weekly',
        examples: ['Graissage hebdo', 'Contrôle mensuel', 'Révision trim']
      },
      {
        id: 'maintenance_curative',
        label: 'Maintenance curative planifiée',
        description: 'Réparation programmée à l\'avance',
        icon: '🛠️',
        frequency: 'as_needed',
        examples: ['Remplacement pièce usée', 'Réparation planifiée']
      },
      {
        id: 'changement_lot',
        label: 'Changement de lot',
        description: 'Changement de référence ou lot produit',
        icon: '🔄',
        frequency: 'daily',
        examples: ['Nouveau lot', 'Changement référence', 'Nouvelle formule']
      },
      {
        id: 'changement_outil',
        label: 'Changement d\'outil programmé',
        description: 'Remplacement outil selon planning',
        icon: '🔧',
        frequency: 'weekly',
        examples: ['Changement foret préventif', 'Rotation outils']
      },
      {
        id: 'changement_format',
        label: 'Changement de format',
        description: 'Réglage pour nouveau format produit',
        icon: '📏',
        frequency: 'daily',
        examples: ['Format 50ml → 100ml', 'Nouveau contenant']
      },
      {
        id: 'pause_casse_croute',
        label: 'Casse-croûte',
        description: 'Pause réglementaire 15 minutes',
        icon: '☕',
        frequency: 'daily',
        duration: 15,
        examples: ['Pause 9h', 'Pause 15h']
      },
      {
        id: 'pause_dejeuner',
        label: 'Pause déjeuner',
        description: 'Pause repas réglementaire',
        icon: '🍽️',
        frequency: 'daily',
        duration: 60,
        examples: ['Déjeuner 12h-13h']
      },
      {
        id: 'pause_legale',
        label: 'Pause légale',
        description: 'Pause obligatoire code du travail',
        icon: '⏸️',
        frequency: 'daily',
        examples: ['Pause 20 min après 6h']
      },
      {
        id: 'briefing_equipe',
        label: 'Briefing équipe',
        description: 'Réunion d\'équipe planifiée',
        icon: '👥',
        frequency: 'daily',
        duration: 10,
        examples: ['Briefing prise de poste', 'Point sécurité']
      },
      {
        id: 'controle_qualite',
        label: 'Contrôle qualité planifié',
        description: 'Inspection qualité programmée',
        icon: '✅',
        frequency: 'hourly',
        examples: ['Contrôle horaire', 'Prélèvement échantillon']
      },
      {
        id: 'etalonnage',
        label: 'Étalonnage équipement',
        description: 'Calibration instruments de mesure',
        icon: '⚖️',
        frequency: 'monthly',
        examples: ['Étalonnage balance', 'Calibration pH-mètre']
      },
      {
        id: 'nettoyage_cip',
        label: 'Nettoyage CIP',
        description: 'Nettoyage en place programmé',
        icon: '🧼',
        frequency: 'daily',
        examples: ['CIP post-production', 'Nettoyage fin journée']
      },
      {
        id: 'audit_qualite',
        label: 'Audit qualité',
        description: 'Audit ou inspection qualité',
        icon: '📋',
        frequency: 'monthly',
        examples: ['Audit interne', 'Inspection BPF']
      },
      {
        id: 'inspection_securite',
        label: 'Inspection sécurité',
        description: 'Contrôle sécurité réglementaire',
        icon: '🦺',
        frequency: 'monthly',
        examples: ['Inspection extincteurs', 'Vérification EPI']
      },
      {
        id: 'formation_operateur',
        label: 'Formation opérateur',
        description: 'Formation planifiée du personnel',
        icon: '📚',
        frequency: 'quarterly',
        examples: ['Formation BPF', 'Formation nouvelle machine']
      },
      {
        id: 'formation_qualite',
        label: 'Formation qualité',
        description: 'Formation sur procédures qualité',
        icon: '🎓',
        frequency: 'quarterly',
        examples: ['Formation ISO', 'Formation contrôles']
      },
      {
        id: 'formation_securite',
        label: 'Formation sécurité',
        description: 'Formation sécurité obligatoire',
        icon: '⚠️',
        frequency: 'yearly',
        examples: ['Formation incendie', 'Formation premiers secours']
      },
      {
        id: 'exercice_evacuation',
        label: 'Exercice évacuation',
        description: 'Exercice évacuation réglementaire',
        icon: '🚨',
        frequency: 'yearly',
        examples: ['Exercice incendie annuel']
      }
    ]
  }
};

// 🎨 Fonction utilitaire pour obtenir la configuration d'une catégorie
function getCategoryConfig(categoryType) {
  return DOWNTIME_CATEGORIES[categoryType] || null;
}

// 🎨 Fonction pour obtenir une raison spécifique
function getReasonConfig(categoryType, reasonId) {
  const category = DOWNTIME_CATEGORIES[categoryType];
  if (!category) return null;
  
  return category.reasons.find(r => r.id === reasonId) || null;
}

// 🎨 Fonction pour obtenir toutes les raisons d'une catégorie
function getCategoryReasons(categoryType) {
  const category = DOWNTIME_CATEGORIES[categoryType];
  return category ? category.reasons : [];
}

// 🎨 Fonction pour vérifier si une raison impacte le TRS
function doesImpactTRS(categoryType) {
  const category = DOWNTIME_CATEGORIES[categoryType];
  return category ? category.impactTRS : false;
}

// 🎨 Fonction pour obtenir la couleur d'une catégorie
function getCategoryColor(categoryType) {
  const category = DOWNTIME_CATEGORIES[categoryType];
  return category ? category.color : '#6b7280'; // Gris par défaut
}

// 📊 Export pour utilisation dans autres modules
if (typeof window !== 'undefined') {
  window.DOWNTIME_CATEGORIES = DOWNTIME_CATEGORIES;
  window.getCategoryConfig = getCategoryConfig;
  window.getReasonConfig = getReasonConfig;
  window.getCategoryReasons = getCategoryReasons;
  window.doesImpactTRS = doesImpactTRS;
  window.getCategoryColor = getCategoryColor;
}

// 📝 Export pour Node.js (si nécessaire)
if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    DOWNTIME_CATEGORIES,
    getCategoryConfig,
    getReasonConfig,
    getCategoryReasons,
    doesImpactTRS,
    getCategoryColor
  };
}

/**
 * 📚 Documentation d'utilisation:
 * 
 * // Obtenir config catégorie
 * const unplannedConfig = getCategoryConfig('unplanned');
 * console.log(unplannedConfig.label); // "Arrêts Non Planifiés"
 * console.log(unplannedConfig.impactTRS); // true
 * 
 * // Obtenir toutes les raisons d'une catégorie
 * const unplannedReasons = getCategoryReasons('unplanned');
 * unplannedReasons.forEach(reason => {
 *   console.log(reason.label); // "Panne machine", "Panne électrique", etc.
 * });
 * 
 * // Vérifier impact TRS
 * const impactsTRS = doesImpactTRS('unplanned'); // true
 * const plannedImpactsTRS = doesImpactTRS('planned'); // false
 * 
 * // Obtenir couleur pour badge
 * const color = getCategoryColor('unplanned'); // "#dc2626" (rouge)
 */
