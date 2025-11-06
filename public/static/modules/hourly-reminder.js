// ====================================================================
// 📦 MODULE ES6: Hourly Reminder
// Migration depuis hourly-reminder.js
// ====================================================================
// FONCTIONNALITÉS:
// - ⏰ Rappel automatique de saisie horaire
// - 🧠 Intelligence: vérifie si données déjà saisies
// - 🎨 Design moderne avec animations intelligentes
// - 💫 Animations: pulsation, flash, shake, glow (v2.7.11)
// - 🔊 Son d'alerte optionnel
// - ⏭️ Report possible (snooze)
// ====================================================================

// 🔧 Logger accessible via window.logger
const logger = window.logger;

/**
 * Classe principale du système d'alerte horaire
 */
export class HourlyReminder {
  constructor() {
    this.checkInterval = null;
    this.lastCheckedHour = null;
    this.snoozedUntil = null;
    this.modalVisible = false;
    this.currentTeam = null;
    
    // Configuration par défaut
    const defaultConfig = {
      triggerMinute: 55,           // Déclencher à :55 minutes
      checkIntervalMs: 30000,      // Vérifier toutes les 30 secondes
      snoozeMinutes: 5,            // Report de 5 minutes
      productionHours: {
        team1: { start: 6, end: 13 },   // 06h-13h
        team2: { start: 13, end: 21 }   // 13h-21h
      },
      soundEnabled: true,          // Son d'alerte activé
      animationsEnabled: true,     // Animations intelligentes activées (v2.7.11)
      animationDuration: 600       // Durée animation (ms)
    };
    
    // Charger la config depuis localStorage (si existe)
    try {
      const savedConfig = localStorage.getItem('hourlyReminderConfig');
      if (savedConfig) {
        this.config = { ...defaultConfig, ...JSON.parse(savedConfig) };
        logger.info('📂 [HourlyReminder] Configuration chargée depuis localStorage');
      } else {
        this.config = defaultConfig;
      }
    } catch (e) {
      logger.error('⚠️ [HourlyReminder] Erreur chargement config, utilisation valeurs par défaut', e);
      this.config = defaultConfig;
    }
    
    logger.debug('🔔 [HourlyReminder v2.7.11] Initialisation avec animations intelligentes...');
  }
  
  init() {
    // Créer la modale HTML
    this.createModal();
    
    // Démarrer la vérification périodique
    this.startChecking();
    
    // Écouter les événements de saisie de données
    this.listenToDataEntry();
    
    logger.info('✅ [HourlyReminder] Système d\'alerte activé');
    logger.debug(`⏰ Déclenchement: à :${this.config.triggerMinute} minutes`);
  }
  
  createModal() {
    // Créer le conteneur de la modale si inexistant
    if (document.getElementById('hourly-reminder-modal')) return;
    
    const modalHTML = this.getModalHTML();
    
    // Insérer dans le DOM
    document.body.insertAdjacentHTML('beforeend', modalHTML);
    
    // Ajouter les styles CSS
    this.injectStyles();
  }
  
  getModalHTML() {
    return `
      <div id="hourly-reminder-modal" class="hourly-reminder-modal" style="display: none;">
        <div class="hourly-reminder-overlay"></div>
        <div class="hourly-reminder-content">
          <!-- Icône animée -->
          <div class="reminder-icon-container">
            <div class="reminder-icon-pulse"></div>
            <i class="fas fa-clock reminder-icon"></i>
          </div>
          
          <!-- Titre -->
          <h2 class="reminder-title">
            ⏰ Fin d'Heure Approche !
          </h2>
          
          <!-- Message -->
          <p class="reminder-message">
            Il est temps de saisir les quantités produites pour l'heure en cours.
          </p>
          
          <!-- Informations contextuelles -->
          <div class="reminder-info">
            <div class="info-item">
              <i class="fas fa-calendar-day"></i>
              <span id="reminder-date">--</span>
            </div>
            <div class="info-item">
              <i class="fas fa-clock"></i>
              <span id="reminder-hour">--h--</span>
            </div>
            <div class="info-item">
              <i class="fas fa-users"></i>
              <span id="reminder-team">Équipe --</span>
            </div>
          </div>
          
          <!-- Statistiques rapides -->
          <div class="reminder-stats">
            <div class="stat-card">
              <div class="stat-label">Objectif</div>
              <div class="stat-value" id="reminder-objective">2400</div>
            </div>
            <div class="stat-card">
              <div class="stat-label">Temps Restant</div>
              <div class="stat-value" id="reminder-time-left">5 min</div>
            </div>
          </div>
          
          <!-- Boutons d'action -->
          <div class="reminder-actions">
            <button class="reminder-btn reminder-btn-primary" onclick="window.hourlyReminder.openProductionTable()">
              <i class="fas fa-edit"></i>
              Saisir Maintenant
            </button>
            <button class="reminder-btn reminder-btn-secondary" onclick="window.hourlyReminder.snooze()">
              <i class="fas fa-clock"></i>
              Reporter 5 min
            </button>
            <button class="reminder-btn reminder-btn-tertiary" onclick="window.hourlyReminder.dismiss()">
              <i class="fas fa-times"></i>
              Fermer
            </button>
          </div>
          
          <!-- Note -->
          <p class="reminder-note">
            💡 Astuce: Saisir régulièrement permet un meilleur suivi en temps réel
          </p>
        </div>
      </div>
    `;
  }
  
  injectStyles() {
    if (document.getElementById('hourly-reminder-styles')) return;
    
    const styles = document.createElement('style');
    styles.id = 'hourly-reminder-styles';
    styles.textContent = this.getStylesCSS();
    document.head.appendChild(styles);
  }
  
  getStylesCSS() {
    return `
      /* Conteneur modal */
      .hourly-reminder-modal {
        position: fixed;
        top: 0;
        left: 0;
        width: 100vw;
        height: 100vh;
        z-index: 10000;
        display: flex;
        align-items: center;
        justify-content: center;
        animation: fadeIn 0.3s ease-out;
      }
      
      /* Animations du modal (uniquement si activées) */
      .hourly-reminder-modal.animations-enabled {
        animation: fadeIn 0.3s ease-out, modalPulse 2s ease-in-out infinite;
      }
      
      /* Overlay sombre */
      .hourly-reminder-overlay {
        position: absolute;
        top: 0;
        left: 0;
        width: 100%;
        height: 100%;
        background: rgba(0, 0, 0, 0.7);
        backdrop-filter: blur(4px);
      }
      
      /* Overlay avec flash (uniquement si animations activées) */
      .hourly-reminder-modal.animations-enabled .hourly-reminder-overlay {
        animation: overlayFlash 3s ease-in-out infinite;
      }
      
      /* Contenu de la modale */
      .hourly-reminder-content {
        position: relative;
        background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
        border-radius: 24px;
        padding: 40px;
        max-width: 500px;
        width: 90%;
        box-shadow: 0 20px 60px rgba(0, 0, 0, 0.4);
        animation: slideUp 0.4s ease-out;
        color: white;
        text-align: center;
      }
      
      /* Contenu avec animations intelligentes (uniquement si activées) */
      .hourly-reminder-modal.animations-enabled .hourly-reminder-content {
        box-shadow: 0 20px 60px rgba(0, 0, 0, 0.4), 0 0 0 4px rgba(251, 191, 36, 0.4);
        animation: slideUp 0.4s ease-out, contentPulseGlow 2s ease-in-out infinite, gentleShake 3s ease-in-out infinite;
        border: 3px solid rgba(251, 191, 36, 0.6);
      }
      
      /* Icône principale */
      .reminder-icon-container {
        position: relative;
        width: 100px;
        height: 100px;
        margin: 0 auto 24px;
      }
      
      .reminder-icon {
        font-size: 48px;
        color: #fbbf24;
        position: relative;
        z-index: 2;
        animation: bounce 2s infinite;
      }
      
      /* Icône avec animation intense (uniquement si animations activées) */
      .hourly-reminder-modal.animations-enabled .reminder-icon {
        animation: bounce 2s infinite, iconPulseIntense 2s ease-in-out infinite;
      }
      
      .reminder-icon-pulse {
        position: absolute;
        top: 50%;
        left: 50%;
        transform: translate(-50%, -50%);
        width: 80px;
        height: 80px;
        background: rgba(251, 191, 36, 0.3);
        border-radius: 50%;
        animation: pulse 2s infinite;
      }
      
      /* Titre */
      .reminder-title {
        font-size: 28px;
        font-weight: 800;
        margin-bottom: 16px;
        text-shadow: 2px 2px 4px rgba(0, 0, 0, 0.2);
      }
      
      /* Titre avec flash (uniquement si animations activées) */
      .hourly-reminder-modal.animations-enabled .reminder-title {
        animation: titleFlash 2s ease-in-out infinite;
      }
      
      /* Message */
      .reminder-message {
        font-size: 16px;
        margin-bottom: 24px;
        opacity: 0.95;
        line-height: 1.5;
      }
      
      /* Informations contextuelles */
      .reminder-info {
        display: flex;
        justify-content: space-around;
        gap: 16px;
        margin-bottom: 24px;
        padding: 16px;
        background: rgba(255, 255, 255, 0.1);
        border-radius: 12px;
        backdrop-filter: blur(10px);
      }
      
      .info-item {
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 8px;
      }
      
      .info-item i {
        font-size: 20px;
        color: #fbbf24;
      }
      
      .info-item span {
        font-size: 14px;
        font-weight: 600;
      }
      
      /* Statistiques */
      .reminder-stats {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 12px;
        margin-bottom: 24px;
      }
      
      .stat-card {
        background: rgba(255, 255, 255, 0.15);
        padding: 16px;
        border-radius: 12px;
        backdrop-filter: blur(10px);
      }
      
      .stat-label {
        font-size: 12px;
        opacity: 0.9;
        margin-bottom: 4px;
      }
      
      .stat-value {
        font-size: 24px;
        font-weight: 700;
      }
      
      /* Boutons d'action */
      .reminder-actions {
        display: flex;
        flex-direction: column;
        gap: 12px;
        margin-bottom: 16px;
      }
      
      .reminder-btn {
        padding: 14px 24px;
        border: none;
        border-radius: 12px;
        font-size: 16px;
        font-weight: 600;
        cursor: pointer;
        transition: all 0.3s ease;
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 8px;
      }
      
      .reminder-btn:hover {
        transform: translateY(-2px);
        box-shadow: 0 8px 16px rgba(0, 0, 0, 0.2);
      }
      
      .reminder-btn-primary {
        background: linear-gradient(135deg, #10b981 0%, #059669 100%);
        color: white;
      }
      
      /* Bouton principal avec animation (uniquement si animations activées) */
      .hourly-reminder-modal.animations-enabled .reminder-btn-primary {
        animation: buttonBreathe 2.5s ease-in-out infinite;
      }
      
      .reminder-btn-secondary {
        background: linear-gradient(135deg, #f59e0b 0%, #d97706 100%);
        color: white;
      }
      
      .reminder-btn-tertiary {
        background: rgba(255, 255, 255, 0.2);
        color: white;
        border: 1px solid rgba(255, 255, 255, 0.3);
      }
      
      /* Note */
      .reminder-note {
        font-size: 13px;
        opacity: 0.8;
        font-style: italic;
      }
      
      /* ========== ANIMATIONS ========== */
      
      @keyframes fadeIn {
        from { opacity: 0; }
        to { opacity: 1; }
      }
      
      @keyframes slideUp {
        from {
          opacity: 0;
          transform: translateY(40px);
        }
        to {
          opacity: 1;
          transform: translateY(0);
        }
      }
      
      @keyframes pulse {
        0%, 100% {
          transform: translate(-50%, -50%) scale(1);
          opacity: 0.3;
        }
        50% {
          transform: translate(-50%, -50%) scale(1.5);
          opacity: 0.1;
        }
      }
      
      @keyframes bounce {
        0%, 20%, 50%, 80%, 100% {
          transform: translateY(0);
        }
        40% {
          transform: translateY(-10px);
        }
        60% {
          transform: translateY(-5px);
        }
      }
      
      /* v2.7.11: Animations Intelligentes */
      @keyframes modalPulse {
        0%, 100% { opacity: 1; }
        50% { opacity: 0.95; }
      }
      
      @keyframes overlayFlash {
        0%, 100% { background: rgba(0, 0, 0, 0.7); }
        50% { background: rgba(0, 0, 0, 0.8); }
      }
      
      @keyframes contentPulseGlow {
        0%, 100% {
          box-shadow: 0 20px 60px rgba(0, 0, 0, 0.4), 0 0 0 4px rgba(251, 191, 36, 0.4);
        }
        50% {
          box-shadow: 0 20px 60px rgba(0, 0, 0, 0.4), 0 0 30px 8px rgba(251, 191, 36, 0.6);
        }
      }
      
      @keyframes gentleShake {
        0%, 100% { transform: translateX(0); }
        10%, 30%, 50%, 70%, 90% { transform: translateX(-2px); }
        20%, 40%, 60%, 80% { transform: translateX(2px); }
      }
      
      @keyframes titleFlash {
        0%, 100% { opacity: 1; color: white; }
        50% { opacity: 0.9; color: #fbbf24; }
      }
      
      @keyframes iconPulseIntense {
        0%, 100% { 
          transform: scale(1);
          color: #fbbf24;
        }
        50% { 
          transform: scale(1.15);
          color: #f59e0b;
        }
      }
      
      @keyframes buttonBreathe {
        0%, 100% {
          transform: scale(1);
          box-shadow: 0 4px 12px rgba(16, 185, 129, 0.4);
        }
        50% {
          transform: scale(1.05);
          box-shadow: 0 8px 24px rgba(16, 185, 129, 0.6);
        }
      }
      
      /* Responsive */
      @media (max-width: 640px) {
        .hourly-reminder-content {
          padding: 24px;
        }
        
        .reminder-title {
          font-size: 22px;
        }
        
        .reminder-stats {
          grid-template-columns: 1fr;
        }
      }
    `;
  }
  
  startChecking() {
    // Vérifier immédiatement
    this.checkTime();
    
    // Puis vérifier régulièrement
    this.checkInterval = setInterval(() => {
      this.checkTime();
    }, this.config.checkIntervalMs);
    
    logger.debug(`⏰ [HourlyReminder] Vérification démarrée (intervalle: ${this.config.checkIntervalMs}ms)`);
  }
  
  checkTime() {
    const now = new Date();
    const currentHour = now.getHours();
    const currentMinute = now.getMinutes();
    
    // Vérifier si on est en snooze
    if (this.snoozedUntil && now < this.snoozedUntil) {
      return;
    }
    
    // Vérifier si c'est le bon moment pour déclencher
    if (currentMinute !== this.config.triggerMinute) {
      return;
    }
    
    // Vérifier si on a déjà alerté pour cette heure
    if (this.lastCheckedHour === currentHour) {
      return;
    }
    
    // Déterminer l'équipe actuelle
    const team1 = this.config.productionHours.team1;
    const team2 = this.config.productionHours.team2;
    
    let isProductionTime = false;
    
    if (currentHour >= team1.start && currentHour < team1.end) {
      this.currentTeam = 1;
      isProductionTime = true;
    } else if (currentHour >= team2.start && currentHour < team2.end) {
      this.currentTeam = 2;
      isProductionTime = true;
    }
    
    // Ne déclencher que pendant les heures de production
    if (!isProductionTime) {
      return;
    }
    
    // Vérifier si les données sont déjà saisies
    this.checkIfDataEntered(currentHour, (alreadyEntered) => {
      if (alreadyEntered) {
        logger.debug(`✅ [HourlyReminder] Données déjà saisies pour ${currentHour}h, pas d'alerte`);
        this.lastCheckedHour = currentHour;
        return;
      }
      
      // Déclencher l'alerte !
      logger.info(`🔔 [HourlyReminder] ALERTE: ${currentHour}h - Équipe ${this.currentTeam}`);
      this.lastCheckedHour = currentHour;
      this.showReminder();
    });
  }
  
  checkIfDataEntered(hour, callback) {
    // Vérifier si les données ont déjà été saisies pour cette heure
    // via le dashboard
    if (!window.dashboard || !window.dashboard.currentDate || !window.dashboard.currentTeam) {
      callback(false);
      return;
    }
    
    const date = window.dashboard.currentDate;
    const team = window.dashboard.currentTeam;
    
    // Chercher la ligne correspondante dans le tableau
    const table = document.getElementById('productionTable');
    if (!table) {
      callback(false);
      return;
    }
    
    const rows = table.querySelectorAll('tbody tr');
    let found = false;
    
    rows.forEach(row => {
      const rowHour = parseInt(row.dataset.hour);
      const qtyInput = row.querySelector('input[type="number"]');
      
      if (rowHour === hour && qtyInput && qtyInput.value && qtyInput.value !== '0') {
        found = true;
      }
    });
    
    callback(found);
  }
  
  showReminder() {
    if (this.modalVisible) return;
    
    const modal = document.getElementById('hourly-reminder-modal');
    if (!modal) {
      logger.error('❌ [HourlyReminder] Modale non trouvée');
      return;
    }
    
    // Mettre à jour les informations
    this.updateModalInfo();
    
    // Appliquer les animations si activées
    if (this.config.animationsEnabled) {
      modal.classList.add('animations-enabled');
    } else {
      modal.classList.remove('animations-enabled');
    }
    
    // Afficher
    modal.style.display = 'flex';
    this.modalVisible = true;
    
    // Son d'alerte
    if (this.config.soundEnabled) {
      this.playAlertSound();
    }
    
    // Vibration mobile
    if ('vibrate' in navigator) {
      navigator.vibrate([200, 100, 200, 100, 200]);
    }
    
    logger.info('👁️ [HourlyReminder] Modale affichée');
  }
  
  updateModalInfo() {
    const now = new Date();
    const currentHour = now.getHours();
    
    // Date
    document.getElementById('reminder-date').textContent = 
      now.toLocaleDateString('fr-FR', { weekday: 'short', day: '2-digit', month: 'short' });
    
    // Heure
    document.getElementById('reminder-hour').textContent = 
      `${currentHour}h-${currentHour + 1}h`;
    
    // Équipe
    document.getElementById('reminder-team').textContent = 
      `Équipe ${this.currentTeam || '?'}`;
    
    // Objectif (peut être récupéré depuis le dashboard si disponible)
    const objective = window.dashboard?.hourlyTarget || 2400;
    document.getElementById('reminder-objective').textContent = objective;
    
    // Temps restant jusqu'à la prochaine heure
    const minutesLeft = 60 - now.getMinutes();
    document.getElementById('reminder-time-left').textContent = `${minutesLeft} min`;
  }
  
  playAlertSound() {
    try {
      const audioContext = new (window.AudioContext || window.webkitAudioContext)();
      const oscillator = audioContext.createOscillator();
      const gainNode = audioContext.createGain();
      
      oscillator.connect(gainNode);
      gainNode.connect(audioContext.destination);
      
      oscillator.frequency.value = 800; // Fréquence en Hz
      oscillator.type = 'sine';
      
      gainNode.gain.setValueAtTime(0.3, audioContext.currentTime);
      gainNode.gain.exponentialRampToValueAtTime(0.01, audioContext.currentTime + 0.5);
      
      oscillator.start(audioContext.currentTime);
      oscillator.stop(audioContext.currentTime + 0.5);
      
      logger.debug('🔊 [HourlyReminder] Son d\'alerte joué');
    } catch (e) {
      logger.warn('⚠️ [HourlyReminder] Impossible de jouer le son', e);
    }
  }
  
  openProductionTable() {
    logger.info('📊 [HourlyReminder] Ouverture tableau de production');
    
    // Fermer la modale
    this.dismiss();
    
    // Ouvrir le tableau de production
    if (window.dashboard && typeof window.dashboard.showTable === 'function') {
      window.dashboard.showTable();
    } else {
      // Fallback: cliquer sur le bouton tableau
      const tableBtn = document.querySelector('[onclick*="showTable"]');
      if (tableBtn) {
        tableBtn.click();
      }
    }
  }
  
  snooze() {
    const snoozeMinutes = this.config.snoozeMinutes;
    this.snoozedUntil = new Date(Date.now() + snoozeMinutes * 60 * 1000);
    
    logger.info(`⏰ [HourlyReminder] Snooze activé pour ${snoozeMinutes} minutes`);
    
    this.dismiss();
    this.showToast(`⏰ Rappel reporté de ${snoozeMinutes} minutes`);
  }
  
  dismiss() {
    const modal = document.getElementById('hourly-reminder-modal');
    if (modal) {
      modal.style.display = 'none';
      this.modalVisible = false;
    }
  }
  
  showToast(message) {
    const toast = document.createElement('div');
    toast.style.cssText = `
      position: fixed;
      bottom: 32px;
      right: 32px;
      background: linear-gradient(135deg, #10b981 0%, #059669 100%);
      color: white;
      padding: 16px 24px;
      border-radius: 12px;
      box-shadow: 0 8px 24px rgba(0, 0, 0, 0.2);
      z-index: 10001;
      animation: slideInRight 0.3s ease-out;
      font-size: 14px;
      font-weight: 600;
    `;
    toast.textContent = message;
    document.body.appendChild(toast);
    
    // Supprimer après 3 secondes
    setTimeout(() => {
      toast.style.animation = 'fadeOut 0.3s ease-out';
      setTimeout(() => toast.remove(), 300);
    }, 3000);
  }
  
  listenToDataEntry() {
    // Écouter les événements de sauvegarde de données
    document.addEventListener('productionDataSaved', (event) => {
      logger.info('✅ [HourlyReminder] Données saisies détectées', event.detail);
      
      // Fermer la modale si ouverte
      if (this.modalVisible) {
        this.dismiss();
        this.showToast('✅ Données enregistrées avec succès !');
      }
    });
  }
  
  destroy() {
    // Nettoyer les intervalles
    if (this.checkInterval) {
      clearInterval(this.checkInterval);
    }
    
    // Supprimer la modale
    const modal = document.getElementById('hourly-reminder-modal');
    if (modal) {
      modal.remove();
    }
    
    logger.info('🗑️ [HourlyReminder] Système désactivé');
  }
}

/**
 * Initialiser le module
 */
export function initHourlyReminder() {
  logger.info('🚀 [HourlyReminder] Démarrage système d\'alerte');
  
  // Attendre que le dashboard soit prêt
  setTimeout(() => {
    const reminder = new HourlyReminder();
    reminder.init();
    
    // Exposer globalement pour compatibilité backward
    window.hourlyReminder = reminder;
    
    logger.info('✅ [HourlyReminder] Module initialisé');
  }, 2000);
}

/**
 * API publique
 */
export const hourlyReminderAPI = {
  init: initHourlyReminder,
  HourlyReminder,
  version: '2.7.11'
};
