/**
 * Module Écran de Veille Automatique
 * Affiche automatiquement le graphique en plein écran après inactivité
 * Version 1.0.0
 */

export class ScreensaverManager {
  constructor(dashboard) {
    this.dashboard = dashboard;
    this.inactivityTimer = null;
    this.isScreensaverActive = false;
    this.defaultDelay = 60000; // 1 minute par défaut
    
    // Popup window reference
    this.popupWindow = null;
    this.popupCheckInterval = null;
    
    // Charger le délai configuré depuis localStorage
    this.delay = parseInt(localStorage.getItem('screensaver_delay')) || this.defaultDelay;
    
    console.log(`🖥️ [Screensaver] Initialisé avec délai: ${this.delay/1000}s (Solution Hybride)`);
    
    // Événements à surveiller pour détecter l'activité
    this.activityEvents = [
      'mousedown',
      'mousemove', 
      'keypress',
      'scroll',
      'touchstart',
      'click'
    ];
    
    this.init();
  }
  
  init() {
    // Écouter tous les événements d'activité
    this.activityEvents.forEach(event => {
      document.addEventListener(event, () => this.onActivity(), { passive: true });
    });
    
    // 🔥 COMPORTEMENT FORCÉ: Le screensaver s'active TOUJOURS après inactivité
    // Même si la page est en arrière-plan ou réduite
    // Quand l'utilisateur revient sur la page, il verra le screensaver
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden && this.isScreensaverActive) {
        // Page redevient visible avec screensaver actif
        console.log('🖥️ [Screensaver] Page redevient visible - Screensaver actif');
      }
    });
    
    // 🎯 NOUVEAU: Écouter la touche F11 pour activer le plein écran natif
    document.addEventListener('keydown', (e) => {
      // F11 pressé ET screensaver actif
      if (e.key === 'F11' && this.isScreensaverActive) {
        e.preventDefault(); // Empêcher comportement par défaut
        console.log('🔥 [Screensaver] F11 détecté - Activation plein écran natif');
        this.triggerNativeFullscreen();
      }
    });
    
    // 🎯 NOUVEAU: Détecter changement d'état plein écran
    document.addEventListener('fullscreenchange', () => {
      if (document.fullscreenElement && this.isScreensaverActive) {
        console.log('✅ [Screensaver] Plein écran natif activé par utilisateur');
        this.enhanceFullscreenOverlay();
      } else if (!document.fullscreenElement && this.isScreensaverActive) {
        console.log('⚠️ [Screensaver] Sorti du plein écran natif');
      }
    });
    
    // Démarrer le timer initial
    this.resetTimer();
    
    // Ajouter un bouton de configuration
    this.createConfigButton();
    
    console.log('✅ [Screensaver] Gestionnaire d\'inactivité activé (mode forcé + F11)');
  }
  
  onActivity() {
    // Si le screensaver est actif, le désactiver
    if (this.isScreensaverActive) {
      console.log('🖥️ [Screensaver] Activité détectée - Sortie du mode veille');
      this.exitScreensaver();
      return;
    }
    
    // Sinon, réinitialiser le timer
    this.resetTimer();
  }
  
  resetTimer() {
    // Annuler le timer existant
    if (this.inactivityTimer) {
      clearTimeout(this.inactivityTimer);
    }
    
    // Démarrer un nouveau timer
    this.inactivityTimer = setTimeout(() => {
      this.activateScreensaver();
    }, this.delay);
  }
  
  activateScreensaver() {
    console.log('🖥️ [Screensaver] Activation du mode veille - SOLUTION HYBRIDE');
    console.log(`   Page visible: ${!document.hidden}, État: ${document.visibilityState}`);
    this.isScreensaverActive = true;
    
    const chartSection = document.getElementById('chartSection');
    if (!chartSection) {
      console.warn('⚠️ [Screensaver] Section graphique non trouvée');
      return;
    }
    
    // 🚀 STRATÉGIE 1: Tenter d'ouvrir une POPUP PLEIN ÉCRAN
    console.log('🚀 [Screensaver] Tentative 1: Ouverture popup plein écran');
    const popupSuccess = this.tryPopupFullscreen(chartSection);
    
    if (popupSuccess) {
      console.log('✅ [Screensaver] Popup plein écran ouverte avec succès');
      return; // Popup fonctionne, on s'arrête là
    }
    
    // ⚠️ STRATÉGIE 2: Popup bloquée → OVERLAY CSS MAXIMAL
    console.log('⚠️ [Screensaver] Popup bloquée, passage à l\'overlay CSS maximal');
    this.createMaximalOverlay(chartSection);
    
    // 📢 STRATÉGIE 3: NOTIFICATION SYSTÈME pour suggérer F11
    console.log('📢 [Screensaver] Demande notification système F11');
    this.requestFullscreenNotification();
  }
  
  tryPopupFullscreen(chartSection) {
    try {
      // Dimensions de l'écran
      const width = window.screen.width;
      const height = window.screen.height;
      
      // Paramètres popup: Plein écran, sans barres d'outils
      const features = `
        width=${width},
        height=${height},
        left=0,
        top=0,
        fullscreen=yes,
        toolbar=no,
        location=no,
        status=no,
        menubar=no,
        scrollbars=no,
        resizable=no
      `.replace(/\s/g, '');
      
      // Ouvrir la popup
      this.popupWindow = window.open('', 'screensaver', features);
      
      if (!this.popupWindow || this.popupWindow.closed) {
        console.warn('⚠️ [Screensaver] Popup bloquée par le navigateur');
        return false;
      }
      
      // Construire le HTML de la popup
      const popupHTML = this.buildPopupHTML(chartSection);
      this.popupWindow.document.write(popupHTML);
      this.popupWindow.document.close();
      
      // Écouter la fermeture de la popup
      const checkPopupClosed = setInterval(() => {
        if (this.popupWindow.closed) {
          console.log('🖥️ [Screensaver] Popup fermée par l\'utilisateur');
          clearInterval(checkPopupClosed);
          this.exitScreensaver();
        }
      }, 500);
      
      // Stocker l'interval pour nettoyage
      this.popupCheckInterval = checkPopupClosed;
      
      return true; // Succès
      
    } catch (error) {
      console.warn('⚠️ [Screensaver] Erreur ouverture popup:', error);
      return false;
    }
  }
  
  buildPopupHTML(chartSection) {
    // Récupérer le canvas du graphique
    const originalCanvas = chartSection.querySelector('canvas');
    const canvasDataURL = originalCanvas ? originalCanvas.toDataURL() : '';
    
    return `
      <!DOCTYPE html>
      <html lang="fr">
      <head>
        <meta charset="UTF-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>Mode Veille - Production</title>
        <link href="https://cdn.jsdelivr.net/npm/@fortawesome/fontawesome-free@6.4.0/css/all.min.css" rel="stylesheet">
        <style>
          * { margin: 0; padding: 0; box-sizing: border-box; }
          body {
            background: linear-gradient(135deg, #1e293b 0%, #0f172a 100%);
            color: white;
            font-family: system-ui, -apple-system, sans-serif;
            overflow: hidden;
            width: 100vw;
            height: 100vh;
            display: flex;
            flex-direction: column;
          }
          header {
            background: rgba(0, 0, 0, 0.5);
            padding: 1.5rem 2rem;
            text-align: center;
            font-size: 1.8rem;
            font-weight: bold;
            border-bottom: 2px solid rgba(255, 255, 255, 0.1);
            backdrop-filter: blur(10px);
          }
          .content {
            flex: 1;
            display: flex;
            align-items: center;
            justify-content: center;
            padding: 2rem;
          }
          .chart-container {
            width: 90%;
            height: 90%;
            background: white;
            border-radius: 1rem;
            padding: 2rem;
            box-shadow: 0 20px 60px rgba(0,0,0,0.3);
          }
          .chart-container img {
            width: 100%;
            height: 100%;
            object-fit: contain;
          }
          .hint {
            position: fixed;
            bottom: 2rem;
            left: 50%;
            transform: translateX(-50%);
            background: rgba(0, 0, 0, 0.7);
            padding: 1rem 2rem;
            border-radius: 0.5rem;
            font-size: 1rem;
            animation: pulse 2s infinite;
          }
          @keyframes pulse {
            0%, 100% { opacity: 0.7; }
            50% { opacity: 1; }
          }
        </style>
      </head>
      <body>
        <header>
          <i class="fas fa-tv" style="margin-right: 0.5rem;"></i>
          MODE VEILLE - Surveillance Production en Temps Réel
        </header>
        <div class="content">
          <div class="chart-container">
            ${canvasDataURL ? `<img src="${canvasDataURL}" alt="Graphique Production">` : '<p>Chargement du graphique...</p>'}
          </div>
        </div>
        <div class="hint">
          <i class="fas fa-mouse-pointer" style="margin-right: 0.5rem;"></i>
          Appuyez sur une touche ou fermez cette fenêtre pour reprendre
        </div>
        <script>
          // Fermer sur pression de touche
          document.addEventListener('keydown', () => window.close());
          document.addEventListener('click', () => window.close());
        </script>
      </body>
      </html>
    `;
  }
  
  createMaximalOverlay(chartSection) {
    // Overlay CSS qui masque TOUT (y compris barres du navigateur)
    const overlay = document.createElement('div');
    overlay.id = 'screensaverOverlay';
    overlay.style.cssText = `
      position: fixed;
      top: -100px;
      left: -100px;
      width: calc(100vw + 200px);
      height: calc(100vh + 200px);
      background: linear-gradient(135deg, #1e293b 0%, #0f172a 100%);
      z-index: 2147483647;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      overflow: hidden;
      cursor: none;
    `;
    
    // Conteneur principal
    const container = document.createElement('div');
    container.style.cssText = `
      width: 95%;
      height: 95%;
      display: flex;
      flex-direction: column;
      padding: 2rem;
      margin-top: 100px;
      margin-left: 100px;
    `;
    
    // En-tête
    const header = document.createElement('div');
    header.style.cssText = `
      background: rgba(0, 0, 0, 0.6);
      color: white;
      padding: 1.5rem 2rem;
      text-align: center;
      font-size: 2rem;
      font-weight: bold;
      border-radius: 1rem 1rem 0 0;
      backdrop-filter: blur(10px);
    `;
    header.innerHTML = `
      <i class="fas fa-tv" style="margin-right: 0.5rem;"></i>
      MODE VEILLE - Surveillance Production en Temps Réel
    `;
    container.appendChild(header);
    
    // Cloner le graphique
    const chartClone = chartSection.cloneNode(true);
    chartClone.style.cssText = `
      flex: 1;
      background: white;
      border-radius: 0 0 1rem 1rem;
      padding: 2rem;
      overflow: hidden;
    `;
    container.appendChild(chartClone);
    
    // Message hint F11 - Version améliorée avec bouton
    const hint = document.createElement('div');
    hint.id = 'fullscreenHint';
    hint.style.cssText = `
      position: fixed;
      bottom: 3rem;
      left: 50%;
      transform: translateX(-50%) translateX(100px);
      background: linear-gradient(135deg, rgba(59, 130, 246, 0.95) 0%, rgba(147, 51, 234, 0.95) 100%);
      color: white;
      padding: 1.5rem 2rem;
      border-radius: 1rem;
      font-size: 1.2rem;
      animation: pulse 2s infinite;
      z-index: 10;
      box-shadow: 0 8px 32px rgba(0, 0, 0, 0.5);
      backdrop-filter: blur(10px);
      border: 2px solid rgba(255, 255, 255, 0.3);
      cursor: pointer;
      transition: all 0.3s ease;
    `;
    hint.innerHTML = `
      <div style="text-align: center;">
        <div style="font-size: 2rem; margin-bottom: 0.5rem;">
          <i class="fas fa-expand-arrows-alt"></i>
        </div>
        <div style="font-weight: bold; margin-bottom: 0.5rem;">
          🖥️ ACTIVER LE PLEIN ÉCRAN NATIF
        </div>
        <div style="font-size: 0.9rem; opacity: 0.9; margin-bottom: 1rem;">
          Cliquez ici ou appuyez sur <strong style="background: rgba(255,255,255,0.2); padding: 0.2rem 0.5rem; border-radius: 0.3rem;">F11</strong>
        </div>
        <div style="font-size: 0.8rem; opacity: 0.7;">
          Bougez la souris pour sortir du mode veille
        </div>
      </div>
    `;
    
    // Événement clic sur le hint
    hint.addEventListener('click', () => {
      console.log('🖱️ [Screensaver] Clic sur hint - Activation plein écran');
      this.triggerNativeFullscreen();
    });
    
    // Effet hover
    hint.addEventListener('mouseenter', () => {
      hint.style.transform = 'translateX(-50%) translateX(100px) scale(1.05)';
      hint.style.boxShadow = '0 12px 48px rgba(0, 0, 0, 0.7)';
    });
    
    hint.addEventListener('mouseleave', () => {
      hint.style.transform = 'translateX(-50%) translateX(100px) scale(1)';
      hint.style.boxShadow = '0 8px 32px rgba(0, 0, 0, 0.5)';
    });
    
    container.appendChild(hint);
    
    overlay.appendChild(container);
    document.body.appendChild(overlay);
    document.body.classList.add('screensaver-active');
    
    // Copier le canvas
    setTimeout(() => {
      const originalCanvas = chartSection.querySelector('canvas');
      const clonedCanvas = chartClone.querySelector('canvas');
      if (originalCanvas && clonedCanvas) {
        const ctx = clonedCanvas.getContext('2d');
        clonedCanvas.width = originalCanvas.width;
        clonedCanvas.height = originalCanvas.height;
        ctx.drawImage(originalCanvas, 0, 0);
      }
    }, 100);
    
    console.log('✅ [Screensaver] Overlay CSS maximal créé');
  }
  
  requestFullscreenNotification() {
    // Demander permission notifications
    if ('Notification' in window && Notification.permission === 'default') {
      Notification.requestPermission().then(permission => {
        if (permission === 'granted') {
          this.showF11Notification();
        }
      });
    } else if ('Notification' in window && Notification.permission === 'granted') {
      this.showF11Notification();
    }
  }
  
  showF11Notification() {
    try {
      const notification = new Notification('🖥️ Mode Veille Activé', {
        body: 'Appuyez sur F11 pour afficher en VRAI plein écran\nBougez la souris pour reprendre',
        icon: '/favicon.ico',
        tag: 'screensaver',
        requireInteraction: false,
        silent: false
      });
      
      // Fermer après 8 secondes
      setTimeout(() => notification.close(), 8000);
      
      console.log('✅ [Screensaver] Notification système affichée');
    } catch (error) {
      console.warn('⚠️ [Screensaver] Erreur notification:', error);
    }
  }
  
  triggerNativeFullscreen() {
    // Trouver l'overlay existant
    const overlay = document.getElementById('screensaverOverlay');
    if (!overlay) {
      console.warn('⚠️ [Screensaver] Overlay non trouvé');
      return;
    }
    
    console.log('🔥 [Screensaver] Demande plein écran natif pour overlay');
    
    // Essayer toutes les API Fullscreen (compatibilité multi-navigateurs)
    const requestFullscreen = overlay.requestFullscreen || 
                              overlay.webkitRequestFullscreen || 
                              overlay.mozRequestFullScreen || 
                              overlay.msRequestFullscreen;
    
    if (requestFullscreen) {
      requestFullscreen.call(overlay).then(() => {
        console.log('✅ [Screensaver] PLEIN ÉCRAN NATIF activé avec succès !');
        this.enhanceFullscreenOverlay();
      }).catch(err => {
        console.error('❌ [Screensaver] Erreur activation plein écran:', err);
        this.showFullscreenError();
      });
    } else {
      console.warn('⚠️ [Screensaver] API Fullscreen non supportée');
      this.showFullscreenError();
    }
  }
  
  enhanceFullscreenOverlay() {
    // Améliorer l'affichage en plein écran natif
    const overlay = document.getElementById('screensaverOverlay');
    if (!overlay) return;
    
    // Réajuster les styles pour le plein écran natif
    overlay.style.cssText = `
      position: fixed;
      top: 0;
      left: 0;
      width: 100vw;
      height: 100vh;
      background: linear-gradient(135deg, #1e293b 0%, #0f172a 100%);
      z-index: 2147483647;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      overflow: hidden;
      cursor: default;
    `;
    
    // Trouver et ajuster le container
    const container = overlay.querySelector('div');
    if (container) {
      container.style.cssText = `
        width: 98%;
        height: 98%;
        display: flex;
        flex-direction: column;
        padding: 1rem;
        margin: 0;
      `;
    }
    
    // Masquer le hint F11 (déjà en plein écran)
    const hint = overlay.querySelector('div[style*="position: fixed"]');
    if (hint && hint.innerHTML.includes('F11')) {
      hint.style.display = 'none';
    }
    
    // Ajouter un message de succès temporaire
    const successMsg = document.createElement('div');
    successMsg.style.cssText = `
      position: fixed;
      top: 2rem;
      left: 50%;
      transform: translateX(-50%);
      background: rgba(16, 185, 129, 0.9);
      color: white;
      padding: 1rem 2rem;
      border-radius: 0.5rem;
      font-size: 1rem;
      font-weight: bold;
      box-shadow: 0 4px 20px rgba(0,0,0,0.3);
      z-index: 10000;
      animation: slideDown 0.5s ease-out;
    `;
    successMsg.innerHTML = `
      <i class="fas fa-check-circle" style="margin-right: 0.5rem;"></i>
      PLEIN ÉCRAN NATIF ACTIVÉ !
    `;
    overlay.appendChild(successMsg);
    
    // Retirer après 3 secondes
    setTimeout(() => successMsg.remove(), 3000);
    
    console.log('✅ [Screensaver] Overlay optimisé pour plein écran natif');
  }
  
  showFullscreenError() {
    const overlay = document.getElementById('screensaverOverlay');
    if (!overlay) return;
    
    // Message d'erreur
    const errorMsg = document.createElement('div');
    errorMsg.style.cssText = `
      position: fixed;
      top: 50%;
      left: 50%;
      transform: translate(-50%, -50%);
      background: rgba(239, 68, 68, 0.95);
      color: white;
      padding: 2rem 3rem;
      border-radius: 1rem;
      font-size: 1.2rem;
      text-align: center;
      box-shadow: 0 8px 40px rgba(0,0,0,0.5);
      z-index: 10000;
      animation: shake 0.5s ease-out;
    `;
    errorMsg.innerHTML = `
      <i class="fas fa-exclamation-triangle" style="font-size: 3rem; margin-bottom: 1rem;"></i>
      <div style="font-weight: bold; margin-bottom: 0.5rem;">
        Impossible d'activer le plein écran natif
      </div>
      <div style="font-size: 0.9rem; opacity: 0.9;">
        Votre navigateur bloque cette fonctionnalité.<br>
        Utilisez les touches <strong>F11</strong> de votre clavier manuellement.
      </div>
    `;
    overlay.appendChild(errorMsg);
    
    // Retirer après 5 secondes
    setTimeout(() => errorMsg.remove(), 5000);
  }
  

  exitScreensaver() {
    console.log('🖥️ [Screensaver] Désactivation du mode veille');
    this.isScreensaverActive = false;
    
    // 1. Fermer la popup si elle existe
    if (this.popupWindow && !this.popupWindow.closed) {
      this.popupWindow.close();
      console.log('✅ [Screensaver] Popup fermée');
    }
    
    // Nettoyer l'interval de vérification popup
    if (this.popupCheckInterval) {
      clearInterval(this.popupCheckInterval);
      this.popupCheckInterval = null;
    }
    
    // 2. Sortir du plein écran natif (si utilisé)
    if (document.fullscreenElement || 
        document.webkitFullscreenElement || 
        document.mozFullScreenElement || 
        document.msFullscreenElement) {
      
      const exitFullscreen = document.exitFullscreen || 
                            document.webkitExitFullscreen || 
                            document.mozCancelFullScreen || 
                            document.msExitFullscreen;
      
      if (exitFullscreen) {
        exitFullscreen.call(document).then(() => {
          console.log('✅ [Screensaver] Sorti du plein écran natif');
        }).catch(err => {
          console.warn('⚠️ [Screensaver] Erreur sortie plein écran:', err);
        });
      }
    }
    
    // 3. Retirer l'overlay CSS
    const overlay = document.getElementById('screensaverOverlay');
    if (overlay) {
      overlay.style.opacity = '0';
      overlay.style.transition = 'opacity 0.3s ease-out';
      setTimeout(() => overlay.remove(), 300);
    }
    
    // 4. Retirer la classe du body
    document.body.classList.remove('screensaver-active');
    
    // 5. Réinitialiser le timer
    this.resetTimer();
    
    console.log('✅ [Screensaver] Mode veille complètement désactivé');
  }
  

  createConfigButton() {
    // Ajouter un bouton dans les paramètres pour configurer le délai
    setTimeout(() => {
      // Chercher le conteneur avec les boutons Plein écran et Détacher
      const chartHeader = document.querySelector('#chartSection .flex.items-center.gap-3.flex-shrink-0');
      
      if (chartHeader) {
        const configBtn = document.createElement('button');
        configBtn.id = 'screensaverConfigBtn';
        configBtn.className = 'flex items-center gap-2 bg-purple-500/20 hover:bg-purple-500/30 px-3 py-2 rounded-lg whitespace-nowrap cursor-pointer transition-all text-white';
        configBtn.innerHTML = `
          <i class="fas fa-clock text-sm flex-shrink-0"></i>
          <span class="text-sm">Veille Auto: ${this.delay/1000}s</span>
        `;
        configBtn.title = 'Configurer le délai de veille automatique';
        
        configBtn.addEventListener('click', () => this.showConfigModal());
        
        chartHeader.appendChild(configBtn);
        console.log('✅ [Screensaver] Bouton de configuration ajouté');
      } else {
        console.warn('⚠️ [Screensaver] Conteneur des boutons non trouvé');
        // Réessayer après 2 secondes
        setTimeout(() => this.createConfigButton(), 2000);
      }
    }, 2000); // Augmenter délai à 2s
  }
  
  showConfigModal() {
    // Créer une modale pour configurer le délai
    const modal = document.createElement('div');
    modal.id = 'screensaverConfigModal';
    modal.className = 'fixed inset-0 bg-black/50 flex items-center justify-center z-[10000]';
    modal.innerHTML = `
      <div class="bg-white rounded-xl shadow-2xl p-6 max-w-md w-full mx-4">
        <div class="flex items-center justify-between mb-4">
          <h3 class="text-xl font-bold text-gray-800">
            <i class="fas fa-clock text-purple-500 mr-2"></i>
            Écran de Veille Automatique
          </h3>
          <button id="closeConfigModal" class="text-gray-400 hover:text-gray-600">
            <i class="fas fa-times"></i>
          </button>
        </div>
        
        <p class="text-gray-600 mb-2 text-sm">
          Le graphique s'affichera automatiquement en <strong>PLEIN ÉCRAN</strong> après une période d'inactivité.
        </p>
        
        <div class="bg-gradient-to-r from-blue-50 to-purple-50 border border-blue-200 rounded-lg p-3 mb-4">
          <div class="flex items-start gap-2 mb-2">
            <i class="fas fa-magic text-purple-500 mt-1"></i>
            <div class="text-sm text-gray-700">
              <strong>Solution Hybride Intelligente :</strong>
              <ol class="mt-1 ml-4 text-xs space-y-1">
                <li>1️⃣ Essaie d'ouvrir une <strong>popup plein écran</strong> (meilleur résultat)</li>
                <li>2️⃣ Sinon → <strong>Overlay CSS maximal</strong> (cache tout)</li>
                <li>3️⃣ + <strong>Notification F11</strong> pour vrai plein écran natif</li>
              </ol>
            </div>
          </div>
          <button id="testFullscreenBtn" class="mt-2 w-full bg-gradient-to-r from-blue-500 to-purple-500 hover:from-blue-600 hover:to-purple-600 text-white px-3 py-2 rounded-lg text-sm font-medium transition-all shadow-md">
            <i class="fas fa-flask mr-2"></i>
            Tester la Solution Hybride
          </button>
        </div>
        
        <div class="mb-6">
          <label class="block text-sm font-medium text-gray-700 mb-2">
            Délai d'inactivité
          </label>
          <div class="grid grid-cols-2 gap-3">
            <button class="delay-option ${this.delay === 30000 ? 'active' : ''}" data-delay="30000">
              <i class="fas fa-hourglass-start"></i>
              <span>30 secondes</span>
            </button>
            <button class="delay-option ${this.delay === 60000 ? 'active' : ''}" data-delay="60000">
              <i class="fas fa-hourglass-half"></i>
              <span>1 minute</span>
            </button>
            <button class="delay-option ${this.delay === 120000 ? 'active' : ''}" data-delay="120000">
              <i class="fas fa-hourglass"></i>
              <span>2 minutes</span>
            </button>
            <button class="delay-option ${this.delay === 300000 ? 'active' : ''}" data-delay="300000">
              <i class="fas fa-hourglass-end"></i>
              <span>5 minutes</span>
            </button>
            <button class="delay-option ${this.delay === 600000 ? 'active' : ''}" data-delay="600000">
              <i class="fas fa-stopwatch"></i>
              <span>10 minutes</span>
            </button>
            <button class="delay-option ${this.delay === 0 ? 'active' : ''}" data-delay="0">
              <i class="fas fa-ban"></i>
              <span>Désactivé</span>
            </button>
          </div>
        </div>
        
        <div class="flex gap-3">
          <button id="saveConfigBtn" class="flex-1 bg-purple-500 hover:bg-purple-600 text-white px-4 py-2 rounded-lg font-medium transition-all">
            <i class="fas fa-check mr-2"></i>
            Enregistrer
          </button>
          <button id="cancelConfigBtn" class="flex-1 bg-gray-200 hover:bg-gray-300 text-gray-700 px-4 py-2 rounded-lg font-medium transition-all">
            Annuler
          </button>
        </div>
      </div>
    `;
    
    document.body.appendChild(modal);
    
    // Styles pour les options et screensaver
    const style = document.createElement('style');
    style.textContent = `
      #screensaverOverlay {
        animation: fadeIn 0.5s ease-out;
      }
      @keyframes fadeIn {
        from { opacity: 0; }
        to { opacity: 1; }
      }
      @keyframes pulse {
        0%, 100% { 
          opacity: 1;
          transform: translateX(-50%) translateX(100px) scale(1);
        }
        50% { 
          opacity: 0.8;
          transform: translateX(-50%) translateX(100px) scale(1.02);
        }
      }
      @keyframes slideDown {
        from { 
          opacity: 0;
          transform: translateX(-50%) translateY(-100px);
        }
        to { 
          opacity: 1;
          transform: translateX(-50%) translateY(0);
        }
      }
      @keyframes shake {
        0%, 100% { transform: translate(-50%, -50%) rotate(0deg); }
        25% { transform: translate(-50%, -50%) rotate(-2deg); }
        75% { transform: translate(-50%, -50%) rotate(2deg); }
      }
      body.screensaver-active {
        overflow: hidden;
      }
      .delay-option {
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 0.5rem;
        padding: 1rem;
        border: 2px solid #e5e7eb;
        border-radius: 0.5rem;
        background: white;
        cursor: pointer;
        transition: all 0.2s;
      }
      .delay-option:hover {
        border-color: #a855f7;
        background: #faf5ff;
      }
      .delay-option.active {
        border-color: #a855f7;
        background: #f3e8ff;
        font-weight: 600;
      }
      .delay-option i {
        font-size: 1.5rem;
        color: #9333ea;
      }
      .delay-option span {
        font-size: 0.875rem;
        color: #374151;
      }
      .animate-fade-in {
        animation: fadeIn 0.3s ease-out;
      }
    `;
    document.head.appendChild(style);
    
    // Gérer les clics sur les options
    let selectedDelay = this.delay;
    modal.querySelectorAll('.delay-option').forEach(btn => {
      btn.addEventListener('click', () => {
        modal.querySelectorAll('.delay-option').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        selectedDelay = parseInt(btn.dataset.delay);
      });
    });
    
    // Bouton TEST POPUP PLEIN ÉCRAN
    const testBtn = modal.querySelector('#testFullscreenBtn');
    if (testBtn) {
      testBtn.addEventListener('click', () => {
        console.log('🧪 [Screensaver] Test de la popup plein écran...');
        testBtn.innerHTML = '<i class="fas fa-spinner fa-spin mr-2"></i> Test en cours...';
        testBtn.disabled = true;
        
        // Tester l'ouverture d'une popup
        try {
          const width = window.screen.width;
          const height = window.screen.height;
          const features = `width=${width},height=${height},fullscreen=yes,toolbar=no,location=no,status=no,menubar=no,scrollbars=no`.replace(/\s/g, '');
          
          const testPopup = window.open('', 'test_screensaver', features);
          
          if (testPopup && !testPopup.closed) {
            // Succès !
            testPopup.document.write(`
              <html><head><title>Test</title><style>
                body { margin: 0; display: flex; align-items: center; justify-content: center; 
                       background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); 
                       font-family: system-ui; color: white; font-size: 2rem; }
              </style></head>
              <body>
                <div>✅ Popup Plein Écran Fonctionne !<br><small style="font-size:1rem;">Fermeture automatique dans 2 secondes...</small></div>
                <script>setTimeout(() => window.close(), 2000);</script>
              </body></html>
            `);
            testPopup.document.close();
            
            testBtn.innerHTML = '<i class="fas fa-check mr-2"></i> Popup Autorisée !';
            testBtn.className = 'mt-2 w-full bg-green-500 hover:bg-green-600 text-white px-3 py-2 rounded-lg text-sm font-medium transition-all';
            
            console.log('✅ [Screensaver] Test popup réussi');
          } else {
            throw new Error('Popup bloquée');
          }
        } catch (error) {
          // Popup bloquée
          testBtn.innerHTML = '<i class="fas fa-times mr-2"></i> Popup Bloquée - Overlay CSS sera utilisé';
          testBtn.className = 'mt-2 w-full bg-orange-500 text-white px-3 py-2 rounded-lg text-sm font-medium';
          console.warn('⚠️ [Screensaver] Popup bloquée, overlay CSS sera utilisé automatiquement');
          
          setTimeout(() => {
            testBtn.innerHTML = '<i class="fas fa-info-circle mr-2"></i> Autorisez les popups pour meilleur résultat';
            testBtn.className = 'mt-2 w-full bg-blue-500 text-white px-3 py-2 rounded-lg text-sm font-medium';
          }, 3000);
        }
        
        setTimeout(() => {
          testBtn.disabled = false;
        }, 500);
      });
    }
    
    // Boutons fermer/annuler
    modal.querySelector('#closeConfigModal').addEventListener('click', () => modal.remove());
    modal.querySelector('#cancelConfigBtn').addEventListener('click', () => modal.remove());
    
    // Bouton sauvegarder
    modal.querySelector('#saveConfigBtn').addEventListener('click', () => {
      this.setDelay(selectedDelay);
      modal.remove();
    });
    
    // Fermer au clic sur le fond
    modal.addEventListener('click', (e) => {
      if (e.target === modal) modal.remove();
    });
  }
  
  setDelay(newDelay) {
    this.delay = newDelay;
    localStorage.setItem('screensaver_delay', newDelay);
    
    // Mettre à jour le bouton
    const configBtn = document.querySelector('#screensaverConfigBtn span');
    if (configBtn) {
      if (newDelay === 0) {
        configBtn.textContent = 'Veille: Désactivée';
      } else {
        configBtn.textContent = `Veille Auto: ${newDelay/1000}s`;
      }
    }
    
    // Réinitialiser le timer avec le nouveau délai
    this.resetTimer();
    
    console.log(`✅ [Screensaver] Nouveau délai configuré: ${newDelay/1000}s`);
  }
  
  destroy() {
    // Nettoyer les événements et timers
    if (this.inactivityTimer) {
      clearTimeout(this.inactivityTimer);
    }
    this.activityEvents.forEach(event => {
      document.removeEventListener(event, this.onActivity);
    });
    console.log('🖥️ [Screensaver] Gestionnaire détruit');
  }
}
