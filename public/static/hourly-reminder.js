/**
 * 🔔 HOURLY REMINDER - Alerte Intelligente de Saisie Horaire
 * Version: 2.7.11
 * 
 * Rappelle automatiquement à l'opérateur de saisir les quantités
 * à la fin de chaque heure de production.
 * 
 * Fonctionnalités:
 * - ⏰ Déclenchement à 55 minutes (ex: 10h55, 13h55)
 * - 🧠 Intelligence: vérifie si données déjà saisies
 * - 🎨 Design moderne avec animations intelligentes
 * - 💫 Animations interpellantes: pulsation, flash, shake, glow
 * - 🔊 Son d'alerte optionnel
 * - ⏭️ Report possible (snooze 5min)
 * 
 * v2.7.11: Ajout animations intelligentes pour mieux interpeller les opérateurs
 *   - Pulsation du modal entier
 *   - Flash de l'overlay
 *   - Glow pulsant autour du contenu
 *   - Shake léger pour attirer l'attention
 *   - Flash du titre
 *   - Pulsation intensifiée de l'icône
 *   - Animation du bouton d'action principal
 */

class HourlyReminder {
  constructor() {
    this.checkInterval = null
    this.lastCheckedHour = null
    this.snoozedUntil = null
    this.modalVisible = false
    this.currentTeam = null
    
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
    }
    
    // Charger la config depuis localStorage (si existe)
    try {
      const savedConfig = localStorage.getItem('hourlyReminderConfig')
      if (savedConfig) {
        this.config = { ...defaultConfig, ...JSON.parse(savedConfig) }
        logger.info('📂 [HourlyReminder] Configuration chargée depuis localStorage')
      } else {
        this.config = defaultConfig
      }
    } catch (e) {
      logger.error('⚠️ [HourlyReminder] Erreur chargement config, utilisation valeurs par défaut', e)
      this.config = defaultConfig
    }
    
    logger.debug('🔔 [HourlyReminder v2.7.11] Initialisation avec animations intelligentes...')
    this.init()
  }
  
  init() {
    // Créer la modale HTML
    this.createModal()
    
    // Démarrer la vérification périodique
    this.startChecking()
    
    // Écouter les événements de saisie de données
    this.listenToDataEntry()
    
    logger.info('✅ [HourlyReminder] Système d\'alerte activé')
    logger.debug(`⏰ Déclenchement: à :${this.config.triggerMinute} minutes`)
  }
  
  createModal() {
    // Créer le conteneur de la modale si inexistant
    if (document.getElementById('hourly-reminder-modal')) return
    
    const modalHTML = `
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
            <button class="reminder-btn reminder-btn-primary" onclick="hourlyReminder.openProductionTable()">
              <i class="fas fa-edit"></i>
              Saisir Maintenant
            </button>
            <button class="reminder-btn reminder-btn-secondary" onclick="hourlyReminder.snooze()">
              <i class="fas fa-clock"></i>
              Reporter 5 min
            </button>
            <button class="reminder-btn reminder-btn-tertiary" onclick="hourlyReminder.dismiss()">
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
    `
    
    // Insérer dans le DOM
    document.body.insertAdjacentHTML('beforeend', modalHTML)
    
    // Ajouter les styles CSS
    this.injectStyles()
  }
  
  injectStyles() {
    if (document.getElementById('hourly-reminder-styles')) return
    
    const styles = `
      <style id="hourly-reminder-styles">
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
        
        /* Animations de base */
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
        
        @keyframes bounce {
          0%, 100% { transform: translateY(0); }
          50% { transform: translateY(-10px); }
        }
        
        @keyframes pulse {
          0% {
            transform: translate(-50%, -50%) scale(0.8);
            opacity: 0.8;
          }
          50% {
            transform: translate(-50%, -50%) scale(1.2);
            opacity: 0.4;
          }
          100% {
            transform: translate(-50%, -50%) scale(0.8);
            opacity: 0.8;
          }
        }
        
        /* 🆕 ANIMATIONS INTELLIGENTES D'ALERTE */
        
        /* Pulsation du modal entier */
        @keyframes modalPulse {
          0%, 100% { 
            transform: scale(1);
            opacity: 1;
          }
          50% { 
            transform: scale(1.02);
            opacity: 0.95;
          }
        }
        
        /* Flash de l'overlay pour attirer l'attention */
        @keyframes overlayFlash {
          0%, 100% { 
            background: rgba(0, 0, 0, 0.7);
          }
          50% { 
            background: rgba(0, 0, 0, 0.85);
          }
        }
        
        /* Pulsation avec glow du contenu */
        @keyframes contentPulseGlow {
          0%, 100% { 
            box-shadow: 
              0 20px 60px rgba(0, 0, 0, 0.4),
              0 0 0 4px rgba(251, 191, 36, 0.4),
              0 0 20px rgba(251, 191, 36, 0.3);
            transform: scale(1);
          }
          50% { 
            box-shadow: 
              0 25px 70px rgba(0, 0, 0, 0.5),
              0 0 0 6px rgba(251, 191, 36, 0.6),
              0 0 40px rgba(251, 191, 36, 0.6);
            transform: scale(1.03);
          }
        }
        
        /* Léger shake pour interpeller */
        @keyframes gentleShake {
          0%, 100% { 
            transform: translateX(0) rotate(0deg);
          }
          10% { 
            transform: translateX(-3px) rotate(-0.5deg);
          }
          20% { 
            transform: translateX(3px) rotate(0.5deg);
          }
          30% { 
            transform: translateX(-3px) rotate(-0.5deg);
          }
          40% { 
            transform: translateX(3px) rotate(0.5deg);
          }
          50% { 
            transform: translateX(0) rotate(0deg);
          }
        }
        
        /* Flash du titre pour maximum d'attention */
        @keyframes titleFlash {
          0%, 100% { 
            color: white;
            text-shadow: 2px 2px 4px rgba(0, 0, 0, 0.2);
          }
          50% { 
            color: #fbbf24;
            text-shadow: 
              2px 2px 4px rgba(0, 0, 0, 0.2),
              0 0 15px rgba(251, 191, 36, 0.8),
              0 0 30px rgba(251, 191, 36, 0.6);
          }
        }
        
        /* Pulsation intensifiée de l'icône */
        @keyframes iconPulseIntense {
          0%, 100% { 
            transform: scale(1);
            filter: drop-shadow(0 0 8px rgba(251, 191, 36, 0.6));
          }
          25% { 
            transform: scale(1.15);
            filter: drop-shadow(0 0 15px rgba(251, 191, 36, 0.9));
          }
          50% { 
            transform: scale(1.3);
            filter: drop-shadow(0 0 20px rgba(251, 191, 36, 1));
          }
          75% { 
            transform: scale(1.15);
            filter: drop-shadow(0 0 15px rgba(251, 191, 36, 0.9));
          }
        }
        
        /* Animation du bouton d'action principal */
        @keyframes buttonBreathe {
          0%, 100% { 
            transform: scale(1);
            box-shadow: 0 4px 12px rgba(0, 0, 0, 0.2);
          }
          50% { 
            transform: scale(1.05);
            box-shadow: 
              0 6px 20px rgba(16, 185, 129, 0.5),
              0 0 15px rgba(16, 185, 129, 0.4);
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
          
          .reminder-info {
            flex-direction: column;
            gap: 12px;
          }
        }
      </style>
    `
    
    document.head.insertAdjacentHTML('beforeend', styles)
  }
  
  startChecking() {
    // Vérifier immédiatement
    this.checkTime()
    
    // Puis vérifier périodiquement
    this.checkInterval = setInterval(() => {
      this.checkTime()
    }, this.config.checkIntervalMs)
    
    logger.debug(`⏰ [HourlyReminder] Vérification toutes les ${this.config.checkIntervalMs / 1000}s`)
  }
  
  checkTime() {
    const now = new Date()
    const currentHour = now.getHours()
    const currentMinute = now.getMinutes()
    
    // Vérifier si on est en période de snooze
    if (this.snoozedUntil && now < this.snoozedUntil) {
      return
    }
    
    // Vérifier si on est à la minute déclencheur (ex: :55)
    if (currentMinute !== this.config.triggerMinute) {
      return
    }
    
    // Éviter de déclencher plusieurs fois pour la même heure
    const hourKey = `${currentHour}:${currentMinute}`
    if (this.lastCheckedHour === hourKey) {
      return
    }
    
    // Vérifier si on est dans les horaires de production
    if (!this.isProductionTime(currentHour)) {
      return
    }
    
    // Marquer comme vérifié
    this.lastCheckedHour = hourKey
    
    // Obtenir l'équipe courante
    this.currentTeam = this.getCurrentTeam(currentHour)
    
    // Vérifier si l'heure actuelle a déjà des données saisies
    this.checkIfDataEntered(currentHour, this.currentTeam)
  }
  
  isProductionTime(hour) {
    const { team1, team2 } = this.config.productionHours
    return (hour >= team1.start && hour < team1.end) || 
           (hour >= team2.start && hour < team2.end)
  }
  
  getCurrentTeam(hour) {
    const { team1 } = this.config.productionHours
    return hour >= team1.start && hour < team1.end ? 1 : 2
  }
  
  async checkIfDataEntered(hour, team) {
    try {
      // Obtenir la date actuelle (locale, pas UTC)
      const date = window.getLocalDateString ? window.getLocalDateString() : new Date().toISOString().split('T')[0]
      
      // Formater l'heure au format "10h-11h"
      const hourStr = `${String(hour).padStart(2, '0')}h-${String(hour + 1).padStart(2, '0')}h`
      
      // Vérifier dans le tableau si des données existent déjà
      const hasData = await this.hasProductionData(date, hourStr, team)
      
      if (!hasData) {
        // Aucune donnée → Afficher l'alerte
        this.showReminder(date, hourStr, team)
      } else {
        logger.info(`✅ [HourlyReminder] Données déjà saisies pour ${hourStr} Équipe ${team}`)
      }
    } catch (error) {
      logger.error('❌ [HourlyReminder] Erreur vérification données:', error)
    }
  }
  
  async hasProductionData(date, hour, team) {
    try {
      // Vérifier via l'API
      const response = await fetch(`/api/production/${date}?team=${team}`)
      const data = await response.json()
      
      if (data.success && data.data) {
        const entry = data.data.find(d => d.hour === hour && d.team_number === team)
        return entry && (entry.quantity_produced > 0 || entry.quantity_compliant > 0)
      }
      
      return false
    } catch (error) {
      logger.error('❌ Erreur vérification API:', error)
      return false
    }
  }
  
  showReminder(date, hour, team) {
    if (this.modalVisible) return
    
    // Valeurs par défaut pour le mode test (si appelé sans paramètres)
    const now = new Date()
    const currentHour = now.getHours()
    const isTestMode = !date || !hour || !team
    
    if (isTestMode) {
      date = window.getLocalDateString ? window.getLocalDateString() : now.toISOString().split('T')[0]
      hour = `${String(currentHour).padStart(2, '0')}h-${String(currentHour + 1).padStart(2, '0')}h`
      team = currentHour >= 6 && currentHour < 13 ? 1 : 2
      logger.info(`🧪 [HourlyReminder] MODE TEST activé avec valeurs par défaut`)
    }
    
    logger.debug(`🔔 [HourlyReminder] ALERTE: ${hour} Équipe ${team}`)
    
    // Mettre à jour les informations contextuelles
    document.getElementById('reminder-date').textContent = new Date(date).toLocaleDateString('fr-FR')
    document.getElementById('reminder-hour').textContent = hour
    document.getElementById('reminder-team').textContent = `Équipe ${team}`
    
    // Calculer temps restant
    const nextHour = new Date(now)
    nextHour.setMinutes(60)
    nextHour.setSeconds(0)
    const minutesLeft = Math.ceil((nextHour - now) / 60000)
    document.getElementById('reminder-time-left').textContent = `${minutesLeft} min`
    
    // Objectif horaire
    const objective = window.dashboard?.getCurrentHourlyTarget() || 2400
    document.getElementById('reminder-objective').textContent = objective
    
    // Afficher la modale
    const modal = document.getElementById('hourly-reminder-modal')
    modal.style.display = 'flex'
    this.modalVisible = true
    
    // Appliquer ou retirer les animations selon le réglage (v2.7.11)
    if (this.config.animationsEnabled) {
      modal.classList.add('animations-enabled')
      logger.info('✨ [HourlyReminder] Animations intelligentes ACTIVÉES')
    } else {
      modal.classList.remove('animations-enabled')
      logger.info('🔇 [HourlyReminder] Animations intelligentes DÉSACTIVÉES')
    }
    
    // Jouer un son d'alerte si activé
    if (this.config.soundEnabled) {
      this.playAlertSound()
    }
    
    // Vibration mobile si disponible
    if ('vibrate' in navigator) {
      navigator.vibrate([200, 100, 200])
    }
  }
  
  playAlertSound() {
    try {
      // Créer un son simple avec Web Audio API
      const audioContext = new (window.AudioContext || window.webkitAudioContext)()
      const oscillator = audioContext.createOscillator()
      const gainNode = audioContext.createGain()
      
      oscillator.connect(gainNode)
      gainNode.connect(audioContext.destination)
      
      oscillator.frequency.value = 800
      oscillator.type = 'sine'
      
      gainNode.gain.setValueAtTime(0.3, audioContext.currentTime)
      gainNode.gain.exponentialRampToValueAtTime(0.01, audioContext.currentTime + 0.5)
      
      oscillator.start(audioContext.currentTime)
      oscillator.stop(audioContext.currentTime + 0.5)
    } catch (error) {
      logger.warn('⚠️ Son d\'alerte non disponible:', error)
    }
  }
  
  openProductionTable() {
    logger.debug('📝 [HourlyReminder] Ouverture tableau de production')
    
    // Fermer la modale
    this.dismiss()
    
    // Ouvrir/dérouler le tableau de production s'il est fermé
    const tableSection = document.getElementById('tableSection')
    const tableContent = document.getElementById('tableContent')
    
    if (tableSection && tableSection.style.display === 'none') {
      tableSection.style.display = 'block'
    }
    
    if (tableContent && tableContent.style.maxHeight === '0px') {
      tableContent.style.maxHeight = '2000px'
    }
    
    // Scroller vers le tableau
    setTimeout(() => {
      tableSection?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }, 300)
  }
  
  snooze() {
    logger.debug(`⏰ [HourlyReminder] Report de ${this.config.snoozeMinutes} minutes`)
    
    // Définir l'heure de fin de snooze
    this.snoozedUntil = new Date(Date.now() + this.config.snoozeMinutes * 60000)
    
    // Fermer la modale
    this.dismiss()
    
    // Afficher notification
    this.showToast(`⏰ Rappel reporté de ${this.config.snoozeMinutes} minutes`)
  }
  
  dismiss() {
    logger.debug('✖️ [HourlyReminder] Fermeture alerte')
    
    const modal = document.getElementById('hourly-reminder-modal')
    if (modal) {
      modal.style.display = 'none'
      this.modalVisible = false
    }
  }
  
  showToast(message) {
    // Créer une notification toast simple
    const toast = document.createElement('div')
    toast.style.cssText = `
      position: fixed;
      bottom: 24px;
      right: 24px;
      background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
      color: white;
      padding: 16px 24px;
      border-radius: 12px;
      box-shadow: 0 8px 24px rgba(0, 0, 0, 0.3);
      z-index: 10001;
      animation: slideInRight 0.3s ease-out;
      font-weight: 600;
    `
    toast.textContent = message
    document.body.appendChild(toast)
    
    // Supprimer après 3 secondes
    setTimeout(() => {
      toast.style.animation = 'fadeOut 0.3s ease-out'
      setTimeout(() => toast.remove(), 300)
    }, 3000)
  }
  
  listenToDataEntry() {
    // Écouter les événements de sauvegarde de données
    document.addEventListener('productionDataSaved', (event) => {
      logger.info('✅ [HourlyReminder] Données saisies détectées', event.detail)
      
      // Fermer la modale si ouverte
      if (this.modalVisible) {
        this.dismiss()
        this.showToast('✅ Données enregistrées avec succès !')
      }
    })
  }
  
  destroy() {
    // Nettoyer les intervalles
    if (this.checkInterval) {
      clearInterval(this.checkInterval)
    }
    
    // Supprimer la modale
    const modal = document.getElementById('hourly-reminder-modal')
    if (modal) {
      modal.remove()
    }
    
    logger.info('🗑️ [HourlyReminder] Système désactivé')
  }
}

// Initialisation globale
let hourlyReminder = null

document.addEventListener('DOMContentLoaded', () => {
  logger.info('🚀 [HourlyReminder] Démarrage système d\'alerte')
  
  // Attendre que le dashboard soit prêt
  setTimeout(() => {
    hourlyReminder = new HourlyReminder()
    window.hourlyReminder = hourlyReminder
  }, 2000)
})

logger.info('✅ [HourlyReminder] Module chargé')
