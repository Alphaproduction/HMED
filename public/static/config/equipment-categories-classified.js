/**
 * 🎯 v4.0.117 Phase 3 RECTIFIÉE - Classification Catégories d'Équipement
 * 
 * ORGANISATION: Catégories d'équipement classées par type PLANIFIÉ vs NON PLANIFIÉ
 * OBJECTIF: Calculs TRS/TRG corrects selon le type d'arrêt
 * 
 * STRUCTURE:
 * - PLANIFIED: Arrêts planifiés (maintenance, changements, pauses) → Impact TRS ✗
 * - UNPLANNED: Arrêts non planifiés (pannes, incidents, pénuries) → Impact TRS ✓
 */

window.EQUIPMENT_CATEGORIES_CLASSIFIED = {
  
  /**
   * ✅ CATÉGORIES D'ARRÊTS PLANIFIÉS
   * Ces arrêts sont des OPÉRATIONS NORMALES
   * - Ne pénalisent PAS le TRS (opérations acceptées)
   * - Pénalisent le TRG (temps non productif)
   */
  planned: {
    id: 'planned',
    label: 'Arrêts Planifiés',
    color: '#16a34a',
    icon: '✅',
    impactTRS: false,
    impactTRG: true,
    categories: [
      // 🕐 ORGANISATION POSTE
      {
        key: 'debut_poste',
        name: 'Début de Poste',
        icon: 'fas fa-clock',
        type: 'planned'
      },
      {
        key: 'fin_poste',
        name: 'Fin de Poste',
        icon: 'fas fa-power-off',
        type: 'planned'
      },
      {
        key: 'pause_reglementaire',
        name: 'Pauses Réglementaires',
        icon: 'fas fa-coffee',
        type: 'planned'
      },
      {
        key: 'pause',
        name: 'Pause',
        icon: 'fas fa-pause',
        type: 'planned'
      },
      
      // 🔄 CHANGEMENTS ET RÉGLAGES
      {
        key: 'changement_serie',
        name: 'Changement de Série/Format',
        icon: 'fas fa-exchange-alt',
        type: 'planned'
      },
      {
        key: 'changement_materiel',
        name: 'Changement Matériel/Consommables',
        icon: 'fas fa-boxes',
        type: 'planned'
      },
      
      // 🔧 MAINTENANCE ET RÉGLAGES
      {
        key: 'maintenance_preventive',
        name: 'Maintenance Préventive',
        icon: 'fas fa-wrench',
        type: 'planned'
      },
      {
        key: 'reglage_ligne',
        name: 'Réglages Ligne',
        icon: 'fas fa-sliders-h',
        type: 'planned'
      },
      
      // 🎯 QUALITÉ ET CONTRÔLES
      {
        key: 'controle_qualite',
        name: 'Contrôle Qualité',
        icon: 'fas fa-check-circle',
        type: 'planned'
      }
    ]
  },
  
  /**
   * ❌ CATÉGORIES D'ARRÊTS NON PLANIFIÉS
   * Ces arrêts sont des PERTES RÉELLES
   * - Pénalisent le TRS (pertes de production)
   * - Pénalisent le TRG (temps non productif)
   */
  unplanned: {
    id: 'unplanned',
    label: 'Arrêts Non Planifiés',
    color: '#dc2626',
    icon: '⚠️',
    impactTRS: true,
    impactTRG: true,
    categories: [
      // 🏭 MACHINES SPÉCIFIQUES TUBES CRÈME (PANNES)
      {
        key: 'presse_fut',
        name: 'Presse Fût/Disque/Pompe',
        icon: 'fas fa-compress-arrows-alt',
        type: 'unplanned'
      },
      {
        key: 'chargeur_tube',
        name: 'Chargeurs de Tubes',
        icon: 'fas fa-layer-group',
        type: 'unplanned'
      },
      {
        key: 'trieuse_ponderale',
        name: 'Trieuse Pondérale',
        icon: 'fas fa-balance-scale',
        type: 'unplanned'
      },
      {
        key: 'remplisseuse',
        name: 'Remplisseuse (Trémie)',
        icon: 'fas fa-fill-drip',
        type: 'unplanned'
      },
      {
        key: 'etuyeuse',
        name: 'Étuyeuse',
        icon: 'fas fa-box-open',
        type: 'unplanned'
      },
      {
        key: 'convoyeur',
        name: 'Convoyeurs',
        icon: 'fas fa-conveyor-belt',
        type: 'unplanned'
      },
      {
        key: 'cellofaneuse',
        name: 'Cellofaneuse',
        icon: 'fas fa-gift',
        type: 'unplanned'
      },
      {
        key: 'scotcheuse',
        name: 'Scotcheuse',
        icon: 'fas fa-tape',
        type: 'unplanned'
      },
      
      // 🔴 NON-CONFORMITÉ
      {
        key: 'non_conformite',
        name: 'Non-Conformité Produit',
        icon: 'fas fa-times-circle',
        type: 'unplanned'
      },
      
      // 📦 PÉNURIES
      {
        key: 'matiere_premiere',
        name: 'Matières Premières',
        icon: 'fas fa-flask',
        type: 'unplanned'
      },
      {
        key: 'conditionnement',
        name: 'Consommables Conditionnement',
        icon: 'fas fa-box',
        type: 'unplanned'
      },
      
      // ⚡ INCIDENTS ET URGENCES
      {
        key: 'incident_technique',
        name: 'Incident Technique',
        icon: 'fas fa-exclamation-triangle',
        type: 'unplanned'
      },
      {
        key: 'securite_hygiene',
        name: 'Sécurité/Hygiène',
        icon: 'fas fa-shield-alt',
        type: 'unplanned'
      },
      
      // 🔧 AUTRES ARRÊTS NON PLANIFIÉS
      {
        key: 'general',
        name: 'Général/Divers',
        icon: 'fas fa-tools',
        type: 'unplanned'
      }
    ]
  }
};

/**
 * 🔍 Fonction helper pour obtenir le type d'une catégorie
 */
window.getCategoryType = function(categoryKey) {
  // Chercher dans les catégories planifiées
  const plannedCategory = window.EQUIPMENT_CATEGORIES_CLASSIFIED.planned.categories
    .find(cat => cat.key === categoryKey);
  if (plannedCategory) {
    return {
      type: 'planned',
      impactTRS: false,
      impactTRG: true
    };
  }
  
  // Chercher dans les catégories non planifiées
  const unplannedCategory = window.EQUIPMENT_CATEGORIES_CLASSIFIED.unplanned.categories
    .find(cat => cat.key === categoryKey);
  if (unplannedCategory) {
    return {
      type: 'unplanned',
      impactTRS: true,
      impactTRG: true
    };
  }
  
  // Par défaut : traiter comme non planifié (sécurité)
  return {
    type: 'legacy',
    impactTRS: true,
    impactTRG: true
  };
};

console.log('✅ [v4.0.117] Equipment categories classified loaded:', {
  planned: window.EQUIPMENT_CATEGORIES_CLASSIFIED.planned.categories.length,
  unplanned: window.EQUIPMENT_CATEGORIES_CLASSIFIED.unplanned.categories.length,
  total: window.EQUIPMENT_CATEGORIES_CLASSIFIED.planned.categories.length + 
         window.EQUIPMENT_CATEGORIES_CLASSIFIED.unplanned.categories.length
});
