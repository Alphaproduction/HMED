/**
 * time-utils.js
 * Module contenant les fonctions utilitaires pour la manipulation du temps
 * 
 * PRINCIPE: Fonctions pures pour la gestion des heures, dates et temps
 */

/**
 * Calcule le temps écoulé depuis un timestamp
 * @param {Date|number} timestamp - Timestamp ou objet Date
 * @returns {string} - Temps écoulé formaté (ex: "5min", "2h", "3j")
 */
export function getTimeAgo(timestamp) {
  const now = new Date();
  const diff = Math.floor((now - timestamp) / 1000);
  
  if (diff < 60) return `${diff}s`;
  if (diff < 3600) return `${Math.floor(diff / 60)}min`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h`;
  return `${Math.floor(diff / 86400)}j`;
}

/**
 * Formate une date au format ISO français (JJ/MM/AAAA)
 * @param {Date|string} date - Date à formater
 * @returns {string} - Date formatée
 */
export function formatDate(date) {
  const d = typeof date === 'string' ? new Date(date) : date;
  const day = String(d.getDate()).padStart(2, '0');
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const year = d.getFullYear();
  return `${day}/${month}/${year}`;
}

/**
 * Formate une date au format ISO pour les inputs (AAAA-MM-JJ)
 * @param {Date|string} date - Date à formater
 * @returns {string} - Date formatée pour input
 */
export function formatDateForInput(date) {
  const d = typeof date === 'string' ? new Date(date) : date;
  return d.toISOString().split('T')[0];
}

/**
 * Parse une heure au format "HH:00" ou "HHh-HHh"
 * @param {string} hour - Heure à parser
 * @returns {Object} - {start, end, format} où start et end sont des nombres
 */
export function parseHour(hour) {
  if (!hour) return null;
  
  // Format "HH:00"
  if (hour.includes(':')) {
    const hourNum = parseInt(hour.split(':')[0]);
    return {
      start: hourNum,
      end: hourNum + 1,
      format: 'HH:00'
    };
  }
  
  // Format "HHh-HHh"
  if (hour.includes('h-')) {
    const [startStr, endStr] = hour.split('h-');
    return {
      start: parseInt(startStr),
      end: parseInt(endStr.replace('h', '')),
      format: 'HHh-HHh'
    };
  }
  
  return null;
}

/**
 * Détermine si l'heure actuelle est dans la plage donnée
 * @param {string} hour - Heure au format "HH:00" ou "HHh-HHh"
 * @returns {boolean} - true si l'heure actuelle est dans la plage
 */
export function isCurrentHour(hour) {
  const now = new Date();
  const currentHour = now.getHours();
  
  const parsed = parseHour(hour);
  if (!parsed) return false;
  
  return currentHour >= parsed.start && currentHour < parsed.end;
}

/**
 * Obtient l'heure actuelle au format "HH:00"
 * @returns {string} - Heure formatée
 */
export function getCurrentHour() {
  const now = new Date();
  const hour = String(now.getHours()).padStart(2, '0');
  return `${hour}:00`;
}

/**
 * Obtient la date actuelle au format ISO (AAAA-MM-JJ)
 * @returns {string} - Date formatée
 */
export function getCurrentDate() {
  return new Date().toISOString().split('T')[0];
}

/**
 * Calcule la différence en minutes entre deux timestamps
 * @param {Date|number} start - Timestamp de début
 * @param {Date|number} end - Timestamp de fin
 * @returns {number} - Différence en minutes
 */
export function getDifferenceInMinutes(start, end) {
  const startTime = typeof start === 'number' ? start : start.getTime();
  const endTime = typeof end === 'number' ? end : end.getTime();
  return Math.floor((endTime - startTime) / 60000);
}

/**
 * Vérifie si deux dates sont le même jour
 * @param {Date|string} date1 - Première date
 * @param {Date|string} date2 - Deuxième date
 * @returns {boolean} - true si même jour
 */
export function isSameDay(date1, date2) {
  const d1 = typeof date1 === 'string' ? new Date(date1) : date1;
  const d2 = typeof date2 === 'string' ? new Date(date2) : date2;
  
  return d1.getFullYear() === d2.getFullYear() &&
         d1.getMonth() === d2.getMonth() &&
         d1.getDate() === d2.getDate();
}
