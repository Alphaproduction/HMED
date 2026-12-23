/**
 * Helper d'echappement HTML - H-MED (Lot C frontend, 2026-12-23)
 *
 * Fonction pure, sans dependance, utilisable avant insertion dans un
 * innerHTML/insertAdjacentHTML ou dans un attribut HTML entre guillemets.
 *
 * - echappe &, <, >, " et ' (les cinq caracteres dangereux en contexte HTML
 *   et en contexte attribut) ;
 * - convertit null/undefined en chaine vide ;
 * - convertit les autres valeurs avec String() ;
 * - preserve les accents, emojis et caracteres non HTML.
 *
 * Limite : ce helper echappe le HTML, pas le JavaScript. Pour un gestionnaire
 * d'evenement inline (onclick="..."), la valeur doit en plus etre echappee
 * comme chaine JavaScript (voir escapeForInlineHandler dans app.js) ou, mieux,
 * etre portee par un listener addEventListener.
 */

const HTML_ESCAPE_MAP = Object.freeze({
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
});

const HTML_ESCAPE_PATTERN = /[&<>"']/g;

/**
 * @param {unknown} value
 * @returns {string}
 */
export function escapeHtml(value) {
  if (value === null || value === undefined) {
    return '';
  }
  return String(value).replace(HTML_ESCAPE_PATTERN, (char) => HTML_ESCAPE_MAP[char]);
}

/**
 * Alias explicite pour les attributs HTML entre guillemets.
 * @param {unknown} value
 * @returns {string}
 */
export function escapeHtmlAttribute(value) {
  return escapeHtml(value);
}

export default escapeHtml;
