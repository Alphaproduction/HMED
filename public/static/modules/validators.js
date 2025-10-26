/**
 * validators.js
 * Module contenant les fonctions de validation pures
 * 
 * PRINCIPE: Fonctions pures qui valident des données
 * - Prennent des valeurs en paramètres
 * - Retournent des objets {isValid, error, correctedValue}
 * - Pas d'accès au DOM, pas d'effets de bord
 * 
 * AVANTAGES:
 * - Logique de validation centralisée
 * - Testable unitairement
 * - Réutilisable (frontend, backend, tests)
 * - Messages d'erreur cohérents
 */

/**
 * Valide que la quantité conforme ne dépasse pas la quantité produite
 * @param {number} produced - Quantité produite
 * @param {number} compliant - Quantité conforme
 * @returns {Object} - {isValid, error, correctedValue}
 */
export function validateCompliantQuantity(produced, compliant) {
  const producedNum = parseInt(produced) || 0;
  const compliantNum = parseInt(compliant) || 0;
  
  if (compliantNum > producedNum) {
    return {
      isValid: false,
      error: 'La quantité conforme ne peut pas être supérieure à la quantité produite.',
      correctedValue: producedNum
    };
  }
  
  return {
    isValid: true,
    error: null,
    correctedValue: compliantNum
  };
}

/**
 * Valide qu'une quantité est positive
 * @param {number} quantity - Quantité à valider
 * @param {string} fieldName - Nom du champ (pour message d'erreur)
 * @returns {Object} - {isValid, error}
 */
export function validatePositiveQuantity(quantity, fieldName = 'quantité') {
  const num = Number(quantity);
  
  if (isNaN(num)) {
    return {
      isValid: false,
      error: `La ${fieldName} doit être un nombre valide.`
    };
  }
  
  if (num < 0) {
    return {
      isValid: false,
      error: `La ${fieldName} ne peut pas être négative.`
    };
  }
  
  return {
    isValid: true,
    error: null
  };
}

/**
 * Valide une date au format YYYY-MM-DD
 * @param {string} date - Date à valider
 * @returns {Object} - {isValid, error}
 */
export function validateDate(date) {
  if (!date) {
    return {
      isValid: false,
      error: 'La date est requise.'
    };
  }
  
  const dateRegex = /^\d{4}-\d{2}-\d{2}$/;
  if (!dateRegex.test(date)) {
    return {
      isValid: false,
      error: 'Format de date invalide. Format attendu : YYYY-MM-DD'
    };
  }
  
  const dateObj = new Date(date);
  if (isNaN(dateObj.getTime())) {
    return {
      isValid: false,
      error: 'Date invalide.'
    };
  }
  
  return {
    isValid: true,
    error: null
  };
}

/**
 * Valide une plage de dates (start <= end)
 * @param {string} startDate - Date de début
 * @param {string} endDate - Date de fin
 * @returns {Object} - {isValid, error}
 */
export function validateDateRange(startDate, endDate) {
  const startValidation = validateDate(startDate);
  if (!startValidation.isValid) {
    return {
      isValid: false,
      error: `Date de début : ${startValidation.error}`
    };
  }
  
  const endValidation = validateDate(endDate);
  if (!endValidation.isValid) {
    return {
      isValid: false,
      error: `Date de fin : ${endValidation.error}`
    };
  }
  
  const start = new Date(startDate);
  const end = new Date(endDate);
  
  if (start > end) {
    return {
      isValid: false,
      error: 'La date de début ne peut pas être postérieure à la date de fin.'
    };
  }
  
  return {
    isValid: true,
    error: null
  };
}

/**
 * Valide un numéro d'équipe
 * @param {number|string} team - Numéro d'équipe
 * @returns {Object} - {isValid, error}
 */
export function validateTeamNumber(team) {
  const teamNum = parseInt(team);
  
  if (isNaN(teamNum)) {
    return {
      isValid: false,
      error: 'Le numéro d\'équipe doit être un nombre.'
    };
  }
  
  if (teamNum < 1 || teamNum > 5) {
    return {
      isValid: false,
      error: 'Le numéro d\'équipe doit être entre 1 et 5.'
    };
  }
  
  return {
    isValid: true,
    error: null
  };
}

/**
 * Valide un objectif horaire
 * @param {number} target - Objectif horaire
 * @returns {Object} - {isValid, error, correctedValue}
 */
export function validateHourlyTarget(target) {
  const num = Number(target);
  
  if (isNaN(num)) {
    return {
      isValid: false,
      error: 'L\'objectif horaire doit être un nombre valide.',
      correctedValue: 2400
    };
  }
  
  if (num <= 0) {
    return {
      isValid: false,
      error: 'L\'objectif horaire doit être positif.',
      correctedValue: 2400
    };
  }
  
  if (num > 10000) {
    return {
      isValid: false,
      error: 'L\'objectif horaire semble irréaliste (> 10000).',
      correctedValue: 2400
    };
  }
  
  return {
    isValid: true,
    error: null,
    correctedValue: num
  };
}

/**
 * Valide une heure au format "HH:00" ou "HHh-HHh"
 * @param {string} hour - Heure à valider
 * @returns {Object} - {isValid, error}
 */
export function validateHourFormat(hour) {
  if (!hour) {
    return {
      isValid: false,
      error: 'L\'heure est requise.'
    };
  }
  
  // Format "HH:00"
  const format1 = /^([01]?[0-9]|2[0-3]):00$/;
  // Format "HHh-HHh"
  const format2 = /^([01]?[0-9]|2[0-3])h-([01]?[0-9]|2[0-3])h$/;
  
  if (!format1.test(hour) && !format2.test(hour)) {
    return {
      isValid: false,
      error: 'Format d\'heure invalide. Formats acceptés : "HH:00" ou "HHh-HHh"'
    };
  }
  
  return {
    isValid: true,
    error: null
  };
}

/**
 * Valide un commentaire (longueur minimale/maximale)
 * @param {string} comment - Commentaire à valider
 * @param {number} minLength - Longueur minimale (optionnel)
 * @param {number} maxLength - Longueur maximale (optionnel)
 * @returns {Object} - {isValid, error}
 */
export function validateComment(comment, minLength = 0, maxLength = 500) {
  if (!comment && minLength > 0) {
    return {
      isValid: false,
      error: `Le commentaire doit contenir au moins ${minLength} caractères.`
    };
  }
  
  if (comment && comment.length > maxLength) {
    return {
      isValid: false,
      error: `Le commentaire ne peut pas dépasser ${maxLength} caractères.`
    };
  }
  
  return {
    isValid: true,
    error: null
  };
}

/**
 * Valide un numéro de lot (format alphanumérique)
 * @param {string} batchNumber - Numéro de lot
 * @returns {Object} - {isValid, error}
 */
export function validateBatchNumber(batchNumber) {
  if (!batchNumber) {
    return {
      isValid: true, // Optionnel
      error: null
    };
  }
  
  // Alphanumérique avec tirets et underscores
  const batchRegex = /^[A-Za-z0-9_-]+$/;
  
  if (!batchRegex.test(batchNumber)) {
    return {
      isValid: false,
      error: 'Le numéro de lot ne peut contenir que des lettres, chiffres, tirets et underscores.'
    };
  }
  
  if (batchNumber.length > 50) {
    return {
      isValid: false,
      error: 'Le numéro de lot ne peut pas dépasser 50 caractères.'
    };
  }
  
  return {
    isValid: true,
    error: null
  };
}

/**
 * Valide un numéro d'ordre de fabrication
 * @param {string} fabricationOrder - Numéro OF
 * @returns {Object} - {isValid, error}
 */
export function validateFabricationOrder(fabricationOrder) {
  if (!fabricationOrder) {
    return {
      isValid: true, // Optionnel
      error: null
    };
  }
  
  // Alphanumérique avec tirets
  const ofRegex = /^[A-Za-z0-9-]+$/;
  
  if (!ofRegex.test(fabricationOrder)) {
    return {
      isValid: false,
      error: 'Le numéro OF ne peut contenir que des lettres, chiffres et tirets.'
    };
  }
  
  if (fabricationOrder.length > 30) {
    return {
      isValid: false,
      error: 'Le numéro OF ne peut pas dépasser 30 caractères.'
    };
  }
  
  return {
    isValid: true,
    error: null
  };
}

/**
 * Valide un formulaire de production complet
 * @param {Object} formData - Données du formulaire
 * @returns {Object} - {isValid, errors}
 */
export function validateProductionForm(formData) {
  const errors = {};
  
  // Validation date
  const dateValidation = validateDate(formData.date);
  if (!dateValidation.isValid) {
    errors.date = dateValidation.error;
  }
  
  // Validation équipe
  const teamValidation = validateTeamNumber(formData.team);
  if (!teamValidation.isValid) {
    errors.team = teamValidation.error;
  }
  
  // Validation heure
  const hourValidation = validateHourFormat(formData.hour);
  if (!hourValidation.isValid) {
    errors.hour = hourValidation.error;
  }
  
  // Validation quantités
  const producedValidation = validatePositiveQuantity(formData.produced, 'quantité produite');
  if (!producedValidation.isValid) {
    errors.produced = producedValidation.error;
  }
  
  const compliantValidation = validateCompliantQuantity(formData.produced, formData.compliant);
  if (!compliantValidation.isValid) {
    errors.compliant = compliantValidation.error;
  }
  
  // Validation commentaire (optionnel)
  if (formData.comment) {
    const commentValidation = validateComment(formData.comment, 0, 500);
    if (!commentValidation.isValid) {
      errors.comment = commentValidation.error;
    }
  }
  
  // Validation numéros (optionnels)
  if (formData.batchNumber) {
    const batchValidation = validateBatchNumber(formData.batchNumber);
    if (!batchValidation.isValid) {
      errors.batchNumber = batchValidation.error;
    }
  }
  
  if (formData.fabricationOrder) {
    const ofValidation = validateFabricationOrder(formData.fabricationOrder);
    if (!ofValidation.isValid) {
      errors.fabricationOrder = ofValidation.error;
    }
  }
  
  return {
    isValid: Object.keys(errors).length === 0,
    errors
  };
}
