/**
 * 🔧 FIX: Fichier de redirection pour compatibilité imports incorrects
 * 
 * Certains anciens imports cherchent logger dans /static/modules/logger.js
 * Ce fichier redirige vers le vrai logger dans /static/logger.js
 * 
 * @deprecated Utiliser: import { logger } from '../logger.js'
 */

// Réexporter depuis le vrai fichier logger
export { logger } from '../logger.js';
