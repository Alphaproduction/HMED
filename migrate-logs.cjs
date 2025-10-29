#!/usr/bin/env node

/**
 * 🔄 Script de Migration des Logs vers logger.js v2.8.0
 * 
 * Analyse intelligente du contexte pour déterminer le niveau approprié:
 * - ERROR: Erreurs critiques, échecs API, exceptions
 * - WARN: Avertissements, situations non critiques, dégradations
 * - INFO: Événements importants, succès d'opérations, états système
 * - DEBUG: Détails de calcul, valeurs intermédiaires, traces détaillées
 */

const fs = require('fs');
const path = require('path');

// Patterns pour détection automatique du niveau
const PATTERNS = {
  ERROR: [
    /console\.error/,
    /❌/,
    /🚨/,
    /Erreur/i,
    /Error/,
    /échoué/i,
    /failed/i,
    /inaccessible/i,
    /Impossible/i,
    /not found/i
  ],
  WARN: [
    /console\.warn/,
    /⚠️/,
    /⚡/,
    /Attention/i,
    /Warning/i,
    /non supportée/i,
    /refusé/i,
    /deprecated/i,
    /lent/i,
    /slow/i
  ],
  INFO: [
    /✅/,
    /🚀/,
    /📦/,
    /🎯/,
    /💾/,
    /🔄/,
    /Succès/i,
    /Success/i,
    /CHARGÉ/i,
    /activé/i,
    /initialisé/i,
    /démarrage/i,
    /système/i,
    /début/i,
    /fin/i
  ],
  DEBUG: [
    /📊/,
    /🔍/,
    /📝/,
    /valeur/i,
    /calculé/i,
    /calculated/i,
    /totaux/i,
    /données/i,
    /data/i,
    /détail/i,
    /trace/i
  ]
};

/**
 * Détermine le niveau de log approprié selon le contexte
 */
function detectLogLevel(line) {
  const cleanLine = line.trim();
  
  // Vérifier chaque niveau par ordre de priorité
  for (const level of ['ERROR', 'WARN', 'INFO', 'DEBUG']) {
    for (const pattern of PATTERNS[level]) {
      if (pattern.test(cleanLine)) {
        return level.toLowerCase();
      }
    }
  }
  
  // Par défaut : DEBUG pour les traces détaillées
  return 'debug';
}

/**
 * Remplace console.* par logger.*
 */
function migrateConsoleCalls(content, fileName) {
  let modified = content;
  let changeCount = 0;
  const changes = { error: 0, warn: 0, info: 0, debug: 0 };
  
  // Pattern pour capturer console.log/warn/error avec leurs arguments
  const consolePattern = /console\.(log|warn|error)\s*\(/g;
  
  // Traiter ligne par ligne pour meilleur contrôle
  const lines = modified.split('\n');
  const newLines = lines.map((line, index) => {
    let newLine = line;
    
    // Ignorer les lignes commentées
    if (line.trim().startsWith('//') || line.trim().startsWith('/*') || line.trim().startsWith('*')) {
      return line;
    }
    
    // Détecter console.*
    const match = line.match(consolePattern);
    if (match) {
      // Déterminer le niveau approprié
      const detectedLevel = detectLogLevel(line);
      
      // Remplacer console.XXX par logger.YYY
      newLine = line.replace(/console\.(log|warn|error)/, `logger.${detectedLevel}`);
      
      if (newLine !== line) {
        changeCount++;
        changes[detectedLevel]++;
        console.log(`  Ligne ${index + 1}: console.${match[0].split('.')[1]} → logger.${detectedLevel}`);
      }
    }
    
    return newLine;
  });
  
  modified = newLines.join('\n');
  
  return { content: modified, changeCount, changes };
}

/**
 * Traite un fichier
 */
function processFile(filePath) {
  console.log(`\n📄 Traitement: ${path.basename(filePath)}`);
  
  const content = fs.readFileSync(filePath, 'utf-8');
  const originalCount = (content.match(/console\.(log|warn|error)/g) || []).length;
  
  if (originalCount === 0) {
    console.log('  ⏭️  Aucun console.* trouvé');
    return { processed: false, changes: 0 };
  }
  
  console.log(`  🔍 ${originalCount} console.* détectés`);
  
  const result = migrateConsoleCalls(content, path.basename(filePath));
  
  // Sauvegarde
  fs.writeFileSync(filePath, result.content, 'utf-8');
  
  console.log(`  ✅ ${result.changeCount} remplacements effectués`);
  console.log(`     - ERROR: ${result.changes.error}`);
  console.log(`     - WARN: ${result.changes.warn}`);
  console.log(`     - INFO: ${result.changes.info}`);
  console.log(`     - DEBUG: ${result.changes.debug}`);
  
  return { processed: true, changes: result.changeCount, details: result.changes };
}

/**
 * Main
 */
function main() {
  console.log('🔄 Migration des logs vers logger.js v2.8.0\n');
  
  const staticDir = path.join(__dirname, 'public', 'static');
  const files = [
    'app.js',
    'app-v2-overtime.js',
    'multi-downtime-justification.js',
    'kpi-fixes.js',
    'kv-sync.js',
    'force-auto-copie.js',
    'main.js',
    'debug-trs.js',
    'stable-tools-connector.js',
    'hourly-reminder.js',
    'empty-fields-fix.js',
    'daily-reset.js',
    'overtime-display.js'
  ];
  
  const stats = {
    totalFiles: 0,
    processedFiles: 0,
    totalChanges: 0,
    error: 0,
    warn: 0,
    info: 0,
    debug: 0
  };
  
  for (const file of files) {
    const filePath = path.join(staticDir, file);
    
    if (!fs.existsSync(filePath)) {
      console.log(`\n⏭️  ${file} - Non trouvé, skip`);
      continue;
    }
    
    stats.totalFiles++;
    
    try {
      const result = processFile(filePath);
      if (result.processed) {
        stats.processedFiles++;
        stats.totalChanges += result.changes;
        stats.error += result.details.error || 0;
        stats.warn += result.details.warn || 0;
        stats.info += result.details.info || 0;
        stats.debug += result.details.debug || 0;
      }
    } catch (error) {
      console.error(`❌ Erreur traitement ${file}:`, error.message);
    }
  }
  
  // Rapport final
  console.log('\n' + '='.repeat(60));
  console.log('📊 RAPPORT FINAL');
  console.log('='.repeat(60));
  console.log(`Fichiers analysés:    ${stats.totalFiles}`);
  console.log(`Fichiers modifiés:    ${stats.processedFiles}`);
  console.log(`Total remplacements:  ${stats.totalChanges}`);
  console.log(`\nDistribution:`);
  console.log(`  ❌ ERROR: ${stats.error}`);
  console.log(`  ⚠️  WARN:  ${stats.warn}`);
  console.log(`  ℹ️  INFO:  ${stats.info}`);
  console.log(`  🔍 DEBUG: ${stats.debug}`);
  console.log('='.repeat(60));
  console.log('\n✅ Migration terminée avec succès!\n');
}

main();
