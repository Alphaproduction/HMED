/**
 * 📅 DATE HELPERS
 * Utilitaires pour manipulation de dates
 * Extrait de app.js (v9.2.5 Phase 2.1)
 */

/**
 * Obtenir la date locale au format YYYY-MM-DD
 * Évite le décalage UTC causé par toISOString()
 */
export function getLocalDateString() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Parser une valeur de manière sûre
 * Gère les cas spéciaux: "", "0", "00", virgules, etc.
 */
export function safeParseValue(value) {
  // Si vide ou null/undefined, retourner null
  if (value === '' || value === null || value === undefined) {
    return null;
  }
  
  let str = value.toString();
  
  // 🔧 Préserver "00" AVANT tout traitement
  if (str === '00') return '00';
  
  // 🔧 Nettoyer les virgules (françaises ou milliers)
  if (str.includes(',')) {
    // Si virgule suivie de 3 chiffres → milliers : "1,500" → "1500"
    if (/,\d{3}/.test(str)) {
      str = str.replace(/,/g, '');
    } else {
      // Sinon virgule décimale française : "1,5" → "1.5"
      str = str.replace(',', '.');
    }
  }
  
  // 🔧 Parser en nombre
  const num = parseFloat(str);
  
  // Si NaN ou 0, retourner null (sauf "00" déjà géré)
  if (isNaN(num) || num === 0) {
    return null;
  }
  
  return num;
}

/**
 * Convertir une valeur en nombre
 * Gère le cas spécial "00" = 0
 */
export function toNumber(value) {
  if (value === '00') return 0;
  if (value === null || value === undefined || value === '') return 0;
  
  const num = typeof value === 'number' ? value : parseFloat(value);
  return isNaN(num) ? 0 : num;
}

/**
 * Formater une date pour affichage
 */
export function formatDate(dateString) {
  if (!dateString) return '';
  
  const date = new Date(dateString + 'T00:00:00');
  return date.toLocaleDateString('fr-FR', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric'
  });
}

/**
 * Vérifier si une date est un vendredi
 */
export function isFriday(dateString) {
  const date = new Date(dateString + 'T00:00:00');
  return date.getDay() === 5;
}
