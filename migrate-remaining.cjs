const fs = require('fs');
const path = require('path');

const files = [
  'diagnostic.js',
  'manual-tools-connector.js', 
  'debug-hours.js',
  'custom-downtime-causes.js',
  'chart-detached.js',
  'realtime-sync-v2.js',
  'test-causes.js',
  'auth-check.js',
  'hourly-reminder-settings.js'
];

const PATTERNS = {
  ERROR: [/❌/, /🚨/, /Erreur/i, /Error/, /échoué/i, /failed/i, /inaccessible/i, /Impossible/i, /not found/i],
  WARN: [/⚠️/, /⚡/, /Attention/i, /Warning/i, /non supportée/i, /refusé/i, /deprecated/i, /lent/i],
  INFO: [/✅/, /🚀/, /📦/, /🎯/, /💾/, /🔄/, /Succès/i, /Success/i, /CHARGÉ/i, /activé/i, /initialisé/i, /démarrage/i],
  DEBUG: [/📊/, /🔍/, /📝/, /valeur/i, /calculé/i, /calculated/i, /totaux/i, /données/i, /data/i, /détail/i]
};

function detectLogLevel(line) {
  for (const level of ['ERROR', 'WARN', 'INFO', 'DEBUG']) {
    for (const pattern of PATTERNS[level]) {
      if (pattern.test(line)) return level.toLowerCase();
    }
  }
  return 'debug';
}

let totalChanges = 0;

files.forEach(file => {
  const filePath = path.join(__dirname, 'public', 'static', file);
  if (!fs.existsSync(filePath)) return;
  
  let content = fs.readFileSync(filePath, 'utf-8');
  const lines = content.split('\n');
  let changes = 0;
  
  const newLines = lines.map(line => {
    if (line.trim().startsWith('//') || line.trim().startsWith('*')) return line;
    
    const match = line.match(/console\.(log|warn|error)\s*\(/);
    if (match) {
      const level = detectLogLevel(line);
      const newLine = line.replace(/console\.(log|warn|error)/, `logger.${level}`);
      if (newLine !== line) changes++;
      return newLine;
    }
    return line;
  });
  
  if (changes > 0) {
    fs.writeFileSync(filePath, newLines.join('\n'), 'utf-8');
    console.log(`✅ ${file}: ${changes} remplacements`);
    totalChanges += changes;
  }
});

console.log(`\n📊 Total: ${totalChanges} remplacements dans ${files.length} fichiers`);
