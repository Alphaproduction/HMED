// ====================================================================
// 📦 MODULE ES6: Hourly Reminder Settings
// Migration depuis hourly-reminder-settings.js
// ====================================================================
// FONCTIONNALITÉS:
// - Interface de configuration pour système d'alerte horaire
// - Configuration en temps réel (minute déclenchement, snooze, heures production)
// - Activation/désactivation son et animations
// - Tests et diagnostics
// - Dépannage automatique sauvegarde (v4.0.49)
// ====================================================================

// 🔧 Logger accessible via window.logger (chargé en mode synchrone)
const logger = window.logger;

/**
 * Afficher l'interface de réglages
 */
export function showHourlyReminderSettings() {
  if (!window.hourlyReminder) {
    alert('❌ Le système d\'alerte n\'est pas encore chargé.\n\nVeuillez patienter quelques secondes et réessayer.');
    return;
  }
  
  const reminder = window.hourlyReminder;
  const config = reminder.config;
  
  // Créer la modale de réglages si elle n'existe pas
  let settingsModal = document.getElementById('hourly-reminder-settings-modal');
  
  if (!settingsModal) {
    settingsModal = document.createElement('div');
    settingsModal.id = 'hourly-reminder-settings-modal';
    settingsModal.innerHTML = getModalHTML();
    
    // Ajouter les styles
    const styles = document.createElement('style');
    styles.textContent = getModalStyles();
    
    document.head.appendChild(styles);
    document.body.appendChild(settingsModal);
  }
  
  // Charger les valeurs actuelles
  document.getElementById('settings-trigger-minute').value = config.triggerMinute;
  document.getElementById('settings-snooze-minutes').value = config.snoozeMinutes;
  document.getElementById('settings-team1-start').value = config.productionHours.team1.start;
  document.getElementById('settings-team1-end').value = config.productionHours.team1.end;
  document.getElementById('settings-team2-start').value = config.productionHours.team2.start;
  document.getElementById('settings-team2-end').value = config.productionHours.team2.end;
  document.getElementById('settings-sound-enabled').checked = config.soundEnabled;
  document.getElementById('settings-animations-enabled').checked = config.animationsEnabled !== false; // Par défaut true
  
  // 🔥 v4.0.49: Charger l'option auto-fix depuis localStorage
  const autoFixEnabled = localStorage.getItem('autoFixSaveData') === 'true';
  document.getElementById('settings-auto-fix-enabled').checked = autoFixEnabled;
  
  // Mettre à jour le status
  const now = new Date();
  document.getElementById('settings-last-check').textContent = 
    `${now.getHours()}:${String(now.getMinutes()).padStart(2, '0')}:${String(now.getSeconds()).padStart(2, '0')}`;
  
  // Afficher la modale
  settingsModal.classList.add('show');
}

/**
 * Fermer l'interface de réglages
 */
export function closeHourlyReminderSettings() {
  const modal = document.getElementById('hourly-reminder-settings-modal');
  if (modal) {
    modal.classList.remove('show');
  }
}

/**
 * Enregistrer les réglages
 */
export function saveHourlyReminderSettings() {
  if (!window.hourlyReminder) return;
  
  const reminder = window.hourlyReminder;
  const config = reminder.config;
  
  // Récupérer les nouvelles valeurs
  const newTriggerMinute = parseInt(document.getElementById('settings-trigger-minute').value);
  const newSnoozeMinutes = parseInt(document.getElementById('settings-snooze-minutes').value);
  const newTeam1Start = parseInt(document.getElementById('settings-team1-start').value);
  const newTeam1End = parseInt(document.getElementById('settings-team1-end').value);
  const newTeam2Start = parseInt(document.getElementById('settings-team2-start').value);
  const newTeam2End = parseInt(document.getElementById('settings-team2-end').value);
  const newSoundEnabled = document.getElementById('settings-sound-enabled').checked;
  const newAnimationsEnabled = document.getElementById('settings-animations-enabled').checked;
  
  // 🔥 v4.0.49: Récupérer l'option auto-fix
  const newAutoFixEnabled = document.getElementById('settings-auto-fix-enabled').checked;
  
  // Valider
  if (newTriggerMinute < 0 || newTriggerMinute > 59) {
    alert('❌ Minute de déclenchement invalide (0-59)');
    return;
  }
  
  if (newSnoozeMinutes < 1 || newSnoozeMinutes > 30) {
    alert('❌ Durée snooze invalide (1-30 minutes)');
    return;
  }
  
  if (newTeam1Start < 0 || newTeam1Start > 23 || newTeam1End < 0 || newTeam1End > 23 ||
      newTeam2Start < 0 || newTeam2Start > 23 || newTeam2End < 0 || newTeam2End > 23) {
    alert('❌ Heures invalides (0-23)');
    return;
  }
  
  // Appliquer les changements
  config.triggerMinute = newTriggerMinute;
  config.snoozeMinutes = newSnoozeMinutes;
  config.productionHours.team1.start = newTeam1Start;
  config.productionHours.team1.end = newTeam1End;
  config.productionHours.team2.start = newTeam2Start;
  config.productionHours.team2.end = newTeam2End;
  config.soundEnabled = newSoundEnabled;
  config.animationsEnabled = newAnimationsEnabled;
  
  // Sauvegarder dans localStorage
  try {
    localStorage.setItem('hourlyReminderConfig', JSON.stringify(config));
    
    // 🔥 v4.0.49: Sauvegarder l'option auto-fix
    localStorage.setItem('autoFixSaveData', newAutoFixEnabled ? 'true' : 'false');
    
    logger.info('✅ Configuration sauvegardée:', config);
    logger.info(`✅ [v4.0.49] Auto-fix sauvegarde: ${newAutoFixEnabled ? 'ACTIVÉ' : 'DÉSACTIVÉ'}`);
  } catch (e) {
    logger.error('❌ Erreur sauvegarde:', e);
  }
  
  alert(`✅ Réglages enregistrés avec succès !\n\n` +
        `Les changements sont appliqués immédiatement.\n\n` +
        `${newAutoFixEnabled ? '🔧 Dépannage automatique ACTIVÉ - Les données invalides seront nettoyées automatiquement.' : ''}`);
  closeHourlyReminderSettings();
}

/**
 * Réinitialiser aux valeurs par défaut
 */
export function resetHourlyReminderSettings() {
  if (!confirm('⚠️ Réinitialiser tous les réglages aux valeurs par défaut ?\n\nCette action est irréversible.')) {
    return;
  }
  
  if (!window.hourlyReminder) return;
  
  const reminder = window.hourlyReminder;
  const config = reminder.config;
  
  // Valeurs par défaut
  config.triggerMinute = 55;
  config.snoozeMinutes = 5;
  config.productionHours.team1.start = 6;
  config.productionHours.team1.end = 13;
  config.productionHours.team2.start = 13;
  config.productionHours.team2.end = 21;
  config.soundEnabled = true;
  config.animationsEnabled = true;
  
  // Supprimer localStorage
  localStorage.removeItem('hourlyReminderConfig');
  
  // Recharger l'interface
  closeHourlyReminderSettings();
  setTimeout(() => showHourlyReminderSettings(), 100);
  
  alert('✅ Réglages réinitialisés aux valeurs par défaut.');
}

/**
 * Tester l'alerte
 */
export function testHourlyReminder() {
  if (!window.hourlyReminder) {
    alert('❌ Système d\'alerte non chargé');
    return;
  }
  
  closeHourlyReminderSettings();
  setTimeout(() => {
    window.hourlyReminder.showReminder();
  }, 300);
}

/**
 * Tester le son
 */
export function testHourlyReminderSound() {
  if (!window.hourlyReminder) {
    alert('❌ Système d\'alerte non chargé');
    return;
  }
  
  window.hourlyReminder.playAlertSound();
  
  if ('vibrate' in navigator) {
    navigator.vibrate([200, 100, 200]);
  }
  
  alert('🔊 Son d\'alerte joué !\n\n' +
        '• Fréquence: 800Hz\n' +
        '• Durée: 0.5 seconde\n' +
        '• Volume: 30%\n' +
        (('vibrate' in navigator) ? '• Vibration: Activée' : '• Vibration: Non disponible'));
}

/**
 * Afficher diagnostics
 */
export function showHourlyReminderDiagnostics() {
  if (!window.hourlyReminder) {
    alert('❌ Système d\'alerte non chargé');
    return;
  }
  
  const reminder = window.hourlyReminder;
  const now = new Date();
  
  const diagnostics = `
🔍 DIAGNOSTICS SYSTÈME D'ALERTE HORAIRE

📊 Status:
  • Système: ${reminder.checkInterval ? '✅ Actif' : '❌ Inactif'}
  • Interval ID: ${reminder.checkInterval || 'Non démarré'}
  • Modal visible: ${reminder.modalVisible ? 'Oui' : 'Non'}

⏰ Configuration:
  • Minute déclenchement: ${reminder.config.triggerMinute}
  • Intervalle vérif: ${reminder.config.checkIntervalMs / 1000}s
  • Durée snooze: ${reminder.config.snoozeMinutes} min
  • Son: ${reminder.config.soundEnabled ? 'Activé' : 'Désactivé'}

👥 Heures Production:
  • Équipe 1: ${reminder.config.productionHours.team1.start}h-${reminder.config.productionHours.team1.end}h
  • Équipe 2: ${reminder.config.productionHours.team2.start}h-${reminder.config.productionHours.team2.end}h

🕐 État Actuel:
  • Heure actuelle: ${now.getHours()}h${String(now.getMinutes()).padStart(2, '0')}
  • Minute actuelle: ${now.getMinutes()}
  • Dernière heure vérifiée: ${reminder.lastCheckedHour || 'Aucune'}
  • Snooze actif: ${reminder.snoozedUntil ? 'Oui jusqu\'à ' + reminder.snoozedUntil.toLocaleTimeString() : 'Non'}
  • Équipe actuelle: ${reminder.currentTeam || 'Aucune'}

🎯 Prochaine Action:
  • ${reminder.config.triggerMinute - now.getMinutes() > 0 
      ? `Alerte dans ${reminder.config.triggerMinute - now.getMinutes()} minutes (${now.getHours()}h${String(reminder.config.triggerMinute).padStart(2, '0')})`
      : `Prochaine alerte: ${now.getHours() + 1}h${String(reminder.config.triggerMinute).padStart(2, '0')}`}
  `;
  
  alert(diagnostics);
  logger.debug('🔍 [Diagnostics]', {
    reminder,
    config: reminder.config,
    now: now.toString()
  });
}

/**
 * Diagnostics de la file de sauvegarde (v4.0.48c)
 */
export function showSaveQueueDiagnostics() {
  if (!window.queueManager) {
    alert('❌ QueueManager non disponible');
    return;
  }
  
  const queue = window.queueManager.queue || [];
  const processingItem = window.queueManager.processingItem || null;
  const isProcessing = window.queueManager.processing || false;
  
  // Analyser les données de la queue
  let nullCount = 0;
  let undefinedCount = 0;
  const problematicItems = [];
  
  queue.forEach((item, index) => {
    const data = item.data || {};
    let hasIssue = false;
    const issues = [];
    
    if (data.quantity_compliant === null) {
      nullCount++;
      hasIssue = true;
      issues.push('quantity_compliant=null');
    }
    if (data.fabrication_order === undefined) {
      undefinedCount++;
      hasIssue = true;
      issues.push('fabrication_order=undefined');
    }
    if (data.batch_number === undefined) {
      undefinedCount++;
      hasIssue = true;
      issues.push('batch_number=undefined');
    }
    
    if (hasIssue) {
      problematicItems.push({
        index,
        id: item.id,
        issues: issues.join(', ')
      });
    }
  });
  
  const diagnostics = `
🔍 DIAGNOSTICS FILE DE SAUVEGARDE

📊 Statistiques:
  • Éléments en attente: ${queue.length}
  • Traitement en cours: ${isProcessing ? 'Oui' : 'Non'}
  • ID en cours: ${processingItem ? processingItem.id : 'Aucun'}

⚠️ Problèmes Détectés:
  • Valeurs NULL: ${nullCount}
  • Valeurs UNDEFINED: ${undefinedCount}
  • Éléments problématiques: ${problematicItems.length}

${problematicItems.length > 0 ? `
🚨 Éléments à corriger:
${problematicItems.slice(0, 5).map(item => 
  `  • ID ${item.id} (position ${item.index}): ${item.issues}`
).join('\n')}
${problematicItems.length > 5 ? `\n  ... et ${problematicItems.length - 5} autre(s)` : ''}
` : '✅ Aucun problème détecté dans la file d\'attente'}

💡 Solution:
${problematicItems.length > 0 ? 
  'Cliquez sur "Réparer Maintenant" pour nettoyer automatiquement toutes les valeurs invalides.' : 
  'Votre file de sauvegarde est saine. Si vous avez des erreurs 400, elles proviennent d\'ailleurs.'}
  `;
  
  alert(diagnostics);
  logger.debug('🔍 [Save Queue Diagnostics]', {
    queueLength: queue.length,
    nullCount,
    undefinedCount,
    problematicItems
  });
}

/**
 * Réparer automatiquement la file de sauvegarde (v4.0.48c)
 */
export function fixSaveQueueData() {
  if (!window.queueManager) {
    alert('❌ QueueManager non disponible');
    return;
  }
  
  const queue = window.queueManager.queue || [];
  let fixedCount = 0;
  
  // Parcourir tous les éléments de la queue
  queue.forEach((item) => {
    const data = item.data || {};
    let itemFixed = false;
    
    // Nettoyer quantity_compliant
    if (data.quantity_compliant === null || data.quantity_compliant === undefined) {
      data.quantity_compliant = 0;
      itemFixed = true;
    }
    
    // Nettoyer quantity_produced
    if (data.quantity_produced === null || data.quantity_produced === undefined) {
      data.quantity_produced = 0;
      itemFixed = true;
    }
    
    // Nettoyer fabrication_order
    if (data.fabrication_order === null || data.fabrication_order === undefined) {
      data.fabrication_order = '';
      itemFixed = true;
    }
    
    // Nettoyer batch_number
    if (data.batch_number === null || data.batch_number === undefined) {
      data.batch_number = '';
      itemFixed = true;
    }
    
    // Nettoyer operator_comment
    if (data.operator_comment === null || data.operator_comment === undefined) {
      data.operator_comment = '';
      itemFixed = true;
    }
    
    // Nettoyer hourlyTarget
    if (data.hourlyTarget === null || data.hourlyTarget === undefined) {
      data.hourlyTarget = 2400;
      itemFixed = true;
    }
    
    // Nettoyer downtime_justified
    if (data.downtime_justified === null || data.downtime_justified === undefined) {
      data.downtime_justified = 0;
      itemFixed = true;
    }
    
    if (itemFixed) {
      fixedCount++;
    }
  });
  
  logger.info(`✅ [v4.0.48c] File de sauvegarde réparée: ${fixedCount} élément(s) corrigé(s)`);
  
  alert(`✅ Réparation Terminée!\n\n` +
        `🔧 ${fixedCount} élément(s) corrigé(s) dans la file de sauvegarde.\n\n` +
        `Les valeurs invalides (null/undefined) ont été remplacées par:\n` +
        `• Nombres: 0\n` +
        `• Textes: '' (vide)\n` +
        `• hourlyTarget: 2400\n\n` +
        `${fixedCount > 0 ? 
          '🚀 La prochaine tentative de sauvegarde devrait réussir!' : 
          '✅ Aucune correction nécessaire, la file était déjà propre.'}`);
  
  // Forcer le traitement immédiat de la queue
  if (fixedCount > 0 && window.queueManager.flush) {
    logger.info('🚀 [v4.0.48c] Déclenchement immédiat du traitement...');
    window.queueManager.flush();
  }
}

/**
 * HTML de la modale de réglages
 */
function getModalHTML() {
  return `
    <div class="hourly-settings-overlay" onclick="window.hourlyReminderSettingsAPI.close()"></div>
    <div class="hourly-settings-content">
      <div class="hourly-settings-header">
        <h2><i class="fas fa-cog"></i> Réglages Système d'Alerte Horaire</h2>
        <button onclick="window.hourlyReminderSettingsAPI.close()" class="hourly-settings-close">
          <i class="fas fa-times"></i>
        </button>
      </div>
      
      <div class="hourly-settings-body">
        
        <!-- Section Status -->
        <div class="hourly-settings-section">
          <div class="hourly-settings-section-title">
            <i class="fas fa-info-circle"></i> Status Système
          </div>
          <div class="hourly-settings-status">
            <div class="hourly-status-item">
              <span class="hourly-status-label">État:</span>
              <span class="hourly-status-value" id="settings-system-status">
                <i class="fas fa-circle text-green-500"></i> Actif
              </span>
            </div>
            <div class="hourly-status-item">
              <span class="hourly-status-label">Vérification:</span>
              <span class="hourly-status-value" id="settings-check-interval">Toutes les 30s</span>
            </div>
            <div class="hourly-status-item">
              <span class="hourly-status-label">Dernière vérif:</span>
              <span class="hourly-status-value" id="settings-last-check">-</span>
            </div>
          </div>
        </div>
        
        <!-- Section Déclenchement -->
        <div class="hourly-settings-section">
          <div class="hourly-settings-section-title">
            <i class="fas fa-clock"></i> Déclenchement
          </div>
          <div class="hourly-settings-row">
            <label for="settings-trigger-minute">Minute de déclenchement:</label>
            <div class="hourly-settings-input-group">
              <input type="number" id="settings-trigger-minute" min="0" max="59" />
              <span class="hourly-settings-suffix">minutes (ex: 55 pour 10h55)</span>
            </div>
          </div>
          <div class="hourly-settings-info">
            <i class="fas fa-lightbulb"></i>
            Exemple: 55 = alerte à 10h55, 13h55, etc.
          </div>
        </div>
        
        <!-- Section Snooze -->
        <div class="hourly-settings-section">
          <div class="hourly-settings-section-title">
            <i class="fas fa-clock"></i> Snooze (Report)
          </div>
          <div class="hourly-settings-row">
            <label for="settings-snooze-minutes">Durée du snooze:</label>
            <div class="hourly-settings-input-group">
              <input type="number" id="settings-snooze-minutes" min="1" max="30" />
              <span class="hourly-settings-suffix">minutes</span>
            </div>
          </div>
          <div class="hourly-settings-info">
            <i class="fas fa-lightbulb"></i>
            Délai avant rappel quand l'opérateur clique "Reporter"
          </div>
        </div>
        
        <!-- Section Heures Équipe 1 -->
        <div class="hourly-settings-section">
          <div class="hourly-settings-section-title">
            <i class="fas fa-users"></i> Équipe 1 - Heures de Production
          </div>
          <div class="hourly-settings-row">
            <label for="settings-team1-start">Heure début:</label>
            <div class="hourly-settings-input-group">
              <input type="number" id="settings-team1-start" min="0" max="23" />
              <span class="hourly-settings-suffix">h (0-23)</span>
            </div>
          </div>
          <div class="hourly-settings-row">
            <label for="settings-team1-end">Heure fin:</label>
            <div class="hourly-settings-input-group">
              <input type="number" id="settings-team1-end" min="0" max="23" />
              <span class="hourly-settings-suffix">h (0-23)</span>
            </div>
          </div>
        </div>
        
        <!-- Section Heures Équipe 2 -->
        <div class="hourly-settings-section">
          <div class="hourly-settings-section-title">
            <i class="fas fa-users"></i> Équipe 2 - Heures de Production
          </div>
          <div class="hourly-settings-row">
            <label for="settings-team2-start">Heure début:</label>
            <div class="hourly-settings-input-group">
              <input type="number" id="settings-team2-start" min="0" max="23" />
              <span class="hourly-settings-suffix">h (0-23)</span>
            </div>
          </div>
          <div class="hourly-settings-row">
            <label for="settings-team2-end">Heure fin:</label>
            <div class="hourly-settings-input-group">
              <input type="number" id="settings-team2-end" min="0" max="23" />
              <span class="hourly-settings-suffix">h (0-23)</span>
            </div>
          </div>
        </div>
        
        <!-- Section Son -->
        <div class="hourly-settings-section">
          <div class="hourly-settings-section-title">
            <i class="fas fa-volume-up"></i> Son et Vibration
          </div>
          <div class="hourly-settings-row">
            <label for="settings-sound-enabled">Son d'alerte:</label>
            <label class="hourly-settings-switch">
              <input type="checkbox" id="settings-sound-enabled" />
              <span class="hourly-settings-slider"></span>
            </label>
          </div>
          <div class="hourly-settings-info">
            <i class="fas fa-lightbulb"></i>
            Son de 800Hz pendant 0.5s + vibration mobile
          </div>
        </div>
        
        <!-- Section Animations (v2.7.11) -->
        <div class="hourly-settings-section">
          <div class="hourly-settings-section-title">
            <i class="fas fa-magic"></i> Animations Intelligentes <span class="hourly-new-badge">v2.7.11</span>
          </div>
          <div class="hourly-settings-row">
            <label for="settings-animations-enabled">Animations d'alerte:</label>
            <label class="hourly-settings-switch">
              <input type="checkbox" id="settings-animations-enabled" />
              <span class="hourly-settings-slider"></span>
            </label>
          </div>
          <div class="hourly-settings-animation-list">
            <div class="hourly-animation-item">
              <i class="fas fa-check-circle text-green-500"></i>
              <span>Pulsation du modal</span>
            </div>
            <div class="hourly-animation-item">
              <i class="fas fa-check-circle text-green-500"></i>
              <span>Flash de l'overlay</span>
            </div>
            <div class="hourly-animation-item">
              <i class="fas fa-check-circle text-green-500"></i>
              <span>Glow pulsant doré</span>
            </div>
            <div class="hourly-animation-item">
              <i class="fas fa-check-circle text-green-500"></i>
              <span>Shake léger</span>
            </div>
            <div class="hourly-animation-item">
              <i class="fas fa-check-circle text-green-500"></i>
              <span>Flash du titre</span>
            </div>
            <div class="hourly-animation-item">
              <i class="fas fa-check-circle text-green-500"></i>
              <span>Icône horloge pulsante</span>
            </div>
            <div class="hourly-animation-item">
              <i class="fas fa-check-circle text-green-500"></i>
              <span>Bouton principal animé</span>
            </div>
          </div>
          <div class="hourly-settings-info">
            <i class="fas fa-lightbulb"></i>
            7 animations synchronisées pour maximiser l'attention des opérateurs
          </div>
        </div>
        
        <!-- Section Tests -->
        <div class="hourly-settings-section">
          <div class="hourly-settings-section-title">
            <i class="fas fa-flask"></i> Tests et Diagnostics
          </div>
          <div class="hourly-settings-test-buttons">
            <button onclick="window.hourlyReminderSettingsAPI.test()" class="hourly-settings-btn hourly-settings-btn-primary">
              <i class="fas fa-bell"></i> Tester Alerte
            </button>
            <button onclick="window.hourlyReminderSettingsAPI.testSound()" class="hourly-settings-btn hourly-settings-btn-secondary">
              <i class="fas fa-volume-up"></i> Tester Son
            </button>
            <button onclick="window.hourlyReminderSettingsAPI.showDiagnostics()" class="hourly-settings-btn hourly-settings-btn-info">
              <i class="fas fa-stethoscope"></i> Diagnostics
            </button>
          </div>
        </div>
        
        <!-- 🔥 v4.0.49: Section Dépannage Sauvegarde -->
        <div class="hourly-settings-section">
          <div class="hourly-settings-section-title">
            <i class="fas fa-tools"></i> 🔧 Dépannage Automatique Sauvegarde <span class="hourly-new-badge">v4.0.49</span>
          </div>
          <div class="hourly-settings-info" style="margin-bottom: 15px;">
            <i class="fas fa-info-circle"></i>
            <strong>Erreur 400 Bad Request ?</strong> Activez le nettoyage automatique pour corriger les données invalides (null/undefined) avant chaque sauvegarde.
          </div>
          
          <!-- Switch Auto-Dépannage -->
          <div class="hourly-settings-row">
            <label for="settings-auto-fix-enabled">Dépannage Automatique:</label>
            <label class="hourly-settings-switch">
              <input type="checkbox" id="settings-auto-fix-enabled" />
              <span class="hourly-settings-slider"></span>
            </label>
          </div>
          <div class="hourly-settings-info" style="margin-bottom: 15px; font-size: 0.9em;">
            <i class="fas fa-magic"></i>
            <strong>Quand activé:</strong> Nettoie automatiquement toutes les données avant sauvegarde. Plus d'erreurs 400 !
          </div>
          
          <!-- Boutons Actions Manuelles -->
          <div class="hourly-settings-test-buttons">
            <button onclick="window.hourlyReminderSettingsAPI.fixQueue()" class="hourly-settings-btn hourly-settings-btn-warning">
              <i class="fas fa-wrench"></i> Réparer Maintenant
            </button>
            <button onclick="window.hourlyReminderSettingsAPI.showQueueDiagnostics()" class="hourly-settings-btn hourly-settings-btn-info">
              <i class="fas fa-clipboard-check"></i> Diagnostics
            </button>
          </div>
          <div class="hourly-settings-info" style="margin-top: 10px; font-size: 0.85em;">
            <i class="fas fa-lightbulb"></i>
            <strong>Ce qui est corrigé:</strong><br>
            • quantity_compliant: null → 0<br>
            • fabrication_order: undefined → ''<br>
            • batch_number: undefined → ''<br>
            • Toutes les valeurs null/undefined dans les champs numériques et textes
          </div>
        </div>
        
      </div>
      
      <div class="hourly-settings-footer">
        <button onclick="window.hourlyReminderSettingsAPI.save()" class="hourly-settings-btn hourly-settings-btn-success">
          <i class="fas fa-save"></i> Enregistrer
        </button>
        <button onclick="window.hourlyReminderSettingsAPI.reset()" class="hourly-settings-btn hourly-settings-btn-warning">
          <i class="fas fa-undo"></i> Réinitialiser
        </button>
        <button onclick="window.hourlyReminderSettingsAPI.close()" class="hourly-settings-btn hourly-settings-btn-default">
          <i class="fas fa-times"></i> Fermer
        </button>
      </div>
    </div>
  `;
}

/**
 * Styles CSS de la modale
 */
function getModalStyles() {
  return `
    .hourly-settings-overlay {
      position: fixed;
      top: 0;
      left: 0;
      width: 100vw;
      height: 100vh;
      background: rgba(0, 0, 0, 0.7);
      backdrop-filter: blur(5px);
      z-index: 9998;
    }
    
    .hourly-settings-content {
      position: fixed;
      top: 50%;
      left: 50%;
      transform: translate(-50%, -50%);
      background: white;
      border-radius: 16px;
      box-shadow: 0 20px 60px rgba(0, 0, 0, 0.3);
      z-index: 9999;
      max-width: 700px;
      width: 90%;
      max-height: 90vh;
      overflow: hidden;
      display: flex;
      flex-direction: column;
      animation: slideUpSettings 0.4s ease-out;
    }
    
    @keyframes slideUpSettings {
      from {
        opacity: 0;
        transform: translate(-50%, -40%);
      }
      to {
        opacity: 1;
        transform: translate(-50%, -50%);
      }
    }
    
    .hourly-settings-header {
      background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
      color: white;
      padding: 20px;
      display: flex;
      justify-content: space-between;
      align-items: center;
    }
    
    .hourly-settings-header h2 {
      margin: 0;
      font-size: 20px;
      font-weight: 600;
    }
    
    .hourly-settings-close {
      background: rgba(255, 255, 255, 0.2);
      border: none;
      color: white;
      width: 36px;
      height: 36px;
      border-radius: 50%;
      cursor: pointer;
      transition: background 0.3s;
    }
    
    .hourly-settings-close:hover {
      background: rgba(255, 255, 255, 0.3);
    }
    
    .hourly-settings-body {
      padding: 20px;
      overflow-y: auto;
      flex: 1;
    }
    
    .hourly-settings-section {
      margin-bottom: 24px;
      background: #f8f9fa;
      border-radius: 12px;
      padding: 16px;
    }
    
    .hourly-settings-section-title {
      font-size: 16px;
      font-weight: 600;
      color: #667eea;
      margin-bottom: 12px;
      display: flex;
      align-items: center;
      gap: 8px;
    }
    
    .hourly-settings-row {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 12px;
    }
    
    .hourly-settings-row label {
      font-weight: 500;
      color: #333;
      flex: 1;
    }
    
    .hourly-settings-input-group {
      display: flex;
      align-items: center;
      gap: 8px;
      flex: 1;
      justify-content: flex-end;
    }
    
    .hourly-settings-input-group input {
      width: 80px;
      padding: 8px 12px;
      border: 2px solid #e0e0e0;
      border-radius: 8px;
      font-size: 14px;
      font-weight: 600;
      text-align: center;
    }
    
    .hourly-settings-input-group input:focus {
      outline: none;
      border-color: #667eea;
    }
    
    .hourly-settings-suffix {
      font-size: 13px;
      color: #666;
    }
    
    .hourly-settings-info {
      background: #e3f2fd;
      color: #1976d2;
      padding: 8px 12px;
      border-radius: 8px;
      font-size: 13px;
      margin-top: 8px;
      display: flex;
      align-items: center;
      gap: 8px;
    }
    
    .hourly-settings-status {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
      gap: 12px;
    }
    
    .hourly-status-item {
      display: flex;
      flex-direction: column;
      gap: 4px;
    }
    
    .hourly-status-label {
      font-size: 12px;
      color: #666;
      font-weight: 500;
    }
    
    .hourly-status-value {
      font-size: 14px;
      font-weight: 600;
      color: #333;
    }
    
    .hourly-settings-switch {
      position: relative;
      display: inline-block;
      width: 56px;
      height: 28px;
    }
    
    .hourly-settings-switch input {
      opacity: 0;
      width: 0;
      height: 0;
    }
    
    .hourly-settings-slider {
      position: absolute;
      cursor: pointer;
      top: 0;
      left: 0;
      right: 0;
      bottom: 0;
      background-color: #ccc;
      transition: 0.4s;
      border-radius: 28px;
    }
    
    .hourly-settings-slider:before {
      position: absolute;
      content: "";
      height: 20px;
      width: 20px;
      left: 4px;
      bottom: 4px;
      background-color: white;
      transition: 0.4s;
      border-radius: 50%;
    }
    
    .hourly-settings-switch input:checked + .hourly-settings-slider {
      background-color: #667eea;
    }
    
    .hourly-settings-switch input:checked + .hourly-settings-slider:before {
      transform: translateX(28px);
    }
    
    .hourly-settings-test-buttons {
      display: flex;
      gap: 12px;
      flex-wrap: wrap;
    }
    
    .hourly-settings-btn {
      padding: 10px 20px;
      border: none;
      border-radius: 8px;
      font-size: 14px;
      font-weight: 600;
      cursor: pointer;
      transition: all 0.3s;
      display: flex;
      align-items: center;
      gap: 8px;
      flex: 1;
      min-width: 140px;
      justify-content: center;
    }
    
    .hourly-settings-btn-primary {
      background: #667eea;
      color: white;
    }
    
    .hourly-settings-btn-primary:hover {
      background: #5568d3;
      transform: translateY(-2px);
      box-shadow: 0 4px 12px rgba(102, 126, 234, 0.4);
    }
    
    .hourly-settings-btn-secondary {
      background: #f59e0b;
      color: white;
    }
    
    .hourly-settings-btn-secondary:hover {
      background: #d97706;
      transform: translateY(-2px);
      box-shadow: 0 4px 12px rgba(245, 158, 11, 0.4);
    }
    
    .hourly-settings-btn-info {
      background: #06b6d4;
      color: white;
    }
    
    .hourly-settings-btn-info:hover {
      background: #0891b2;
      transform: translateY(-2px);
      box-shadow: 0 4px 12px rgba(6, 182, 212, 0.4);
    }
    
    .hourly-settings-btn-success {
      background: #10b981;
      color: white;
    }
    
    .hourly-settings-btn-success:hover {
      background: #059669;
    }
    
    .hourly-settings-btn-warning {
      background: #f59e0b;
      color: white;
    }
    
    .hourly-settings-btn-warning:hover {
      background: #d97706;
    }
    
    .hourly-settings-btn-default {
      background: #6b7280;
      color: white;
    }
    
    .hourly-settings-btn-default:hover {
      background: #4b5563;
    }
    
    .hourly-settings-footer {
      padding: 16px 20px;
      border-top: 1px solid #e0e0e0;
      display: flex;
      gap: 12px;
      justify-content: flex-end;
    }
    
    #hourly-reminder-settings-modal {
      display: none;
    }
    
    #hourly-reminder-settings-modal.show {
      display: block;
    }
    
    /* 🆕 Styles pour section Animations v2.7.11 */
    .hourly-new-badge {
      display: inline-block;
      background: linear-gradient(135deg, #10b981 0%, #059669 100%);
      color: white;
      padding: 2px 8px;
      border-radius: 12px;
      font-size: 10px;
      font-weight: 700;
      margin-left: 8px;
      vertical-align: middle;
    }
    
    .hourly-settings-animation-list {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
      gap: 8px;
      margin: 12px 0;
    }
    
    .hourly-animation-item {
      display: flex;
      align-items: center;
      gap: 8px;
      padding: 6px 10px;
      background: white;
      border-radius: 8px;
      font-size: 13px;
      color: #333;
    }
    
    .hourly-animation-item i {
      font-size: 14px;
    }
    
    .text-green-500 {
      color: #10b981;
    }
    
    @media (max-width: 640px) {
      .hourly-settings-animation-list {
        grid-template-columns: 1fr;
      }
    }
  `;
}

/**
 * Initialiser le module
 */
export function initHourlyReminderSettings() {
  logger.info('🚀 [HourlyReminderSettings] Initialisation...');
  
  // Exposer l'API globale pour compatibilité backward
  window.showHourlyReminderSettings = showHourlyReminderSettings;
  window.closeHourlyReminderSettings = closeHourlyReminderSettings;
  window.saveHourlyReminderSettings = saveHourlyReminderSettings;
  window.resetHourlyReminderSettings = resetHourlyReminderSettings;
  window.testHourlyReminder = testHourlyReminder;
  window.testHourlyReminderSound = testHourlyReminderSound;
  window.showHourlyReminderDiagnostics = showHourlyReminderDiagnostics;
  window.showSaveQueueDiagnostics = showSaveQueueDiagnostics;
  window.fixSaveQueueData = fixSaveQueueData;
  
  // API structurée pour appels depuis modules ES6
  window.hourlyReminderSettingsAPI = {
    show: showHourlyReminderSettings,
    close: closeHourlyReminderSettings,
    save: saveHourlyReminderSettings,
    reset: resetHourlyReminderSettings,
    test: testHourlyReminder,
    testSound: testHourlyReminderSound,
    showDiagnostics: showHourlyReminderDiagnostics,
    showQueueDiagnostics: showSaveQueueDiagnostics,
    fixQueue: fixSaveQueueData
  };
  
  logger.info('✅ [HourlyReminderSettings] Module initialisé');
}

/**
 * API publique
 */
export const hourlyReminderSettingsAPI = {
  init: initHourlyReminderSettings,
  show: showHourlyReminderSettings,
  close: closeHourlyReminderSettings,
  save: saveHourlyReminderSettings,
  reset: resetHourlyReminderSettings,
  test: testHourlyReminder,
  testSound: testHourlyReminderSound,
  showDiagnostics: showHourlyReminderDiagnostics,
  showQueueDiagnostics: showSaveQueueDiagnostics,
  fixQueue: fixSaveQueueData,
  version: '2.7.11'
};
