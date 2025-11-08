#!/usr/bin/env node

/**
 * Script de mise à jour des justifications existantes
 * Met à jour impactTRS selon la catégorie (planned/unplanned)
 * 
 * Usage: node scripts/update-justifications-impact.js
 */

import { readFileSync } from 'fs';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

console.log('🔧 Mise à jour des justifications avec impactTRS correct...\n');

// Lire le fichier SQL
const sqlFile = join(__dirname, '../migrations/0014_update_justifications_impact.sql');
const sql = readFileSync(sqlFile, 'utf-8');

console.log('📄 Migration SQL chargée depuis:', sqlFile);
console.log('\n📝 Contenu de la migration:');
console.log('─'.repeat(80));
console.log(sql);
console.log('─'.repeat(80));

console.log('\n✅ Pour exécuter cette migration:');
console.log('\n🔹 En LOCAL (développement):');
console.log('   npx wrangler d1 execute aic-760-production --local --file=./migrations/0014_update_justifications_impact.sql\n');

console.log('🔹 En PRODUCTION:');
console.log('   npx wrangler d1 execute aic-760-production --file=./migrations/0014_update_justifications_impact.sql\n');

console.log('⚠️  ATTENTION: Vérifiez les résultats en local AVANT de déployer en production!\n');
