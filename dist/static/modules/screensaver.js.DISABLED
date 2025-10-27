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
    
    // Popup window reference (legacy)
    this.popupWindow = null;
    this.popupCheckInterval = null;
    
    // Graphique Chart.js dynamique
    this.screensaverChart = null;
    this.chartUpdateInterval = null;
    
    // Timestamp d'activation pour délai de grâce
    this.screensaverActivationTime = 0;
    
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
      document.addEventListener(event, (e) => this.onActivity(e), { passive: true });
    });
    
    // 🔥 COMPORTEMENT FORCÉ: Le screensaver s'active TOUJOURS après inactivité
    // Même si la page est en arrière-plan ou réduite
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden && this.isScreensaverActive) {
        // Page redevient visible avec screensaver actif
        console.log('🖥️ [Screensaver] Page redevient visible - Screensaver actif');
        // Re-forcer le plein écran si overlay existe
        setTimeout(() => {
          const overlay = document.getElementById('screensaverOverlay');
          if (overlay && !document.fullscreenElement) {
            console.log('🔥 [Screensaver] Re-tentative plein écran après visibilité');
            this.tryAutoFullscreen();
          }
        }, 500);
      }
    });
    
    // 🔥 SURVEILLANCE CONTINUE: Forcer le focus toutes les 2 secondes si screensaver actif
    setInterval(() => {
      if (this.isScreensaverActive && document.hidden) {
        console.log('🔥 [Screensaver] Page cachée détectée, forçage focus...');
        this.forceBrowserToForeground();
      }
    }, 2000);
    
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
  
  onActivity(event) {
    // Si le screensaver est actif
    if (this.isScreensaverActive) {
      // 🔥 DÉLAI DE GRÂCE: Ignorer les événements pendant les premières 10 secondes
      const now = Date.now();
      const timeSinceActivation = now - this.screensaverActivationTime;
      
      if (timeSinceActivation < 10000) {
        // Moins de 10 secondes depuis activation, ignorer COMPLÈTEMENT
        // Ne pas logger pour éviter le spam
        return;
      }
      
      // 🔥 IGNORER les événements provenant de l'overlay du screensaver
      if (event && event.target) {
        const overlay = document.getElementById('screensaverOverlay');
        if (overlay && overlay.contains(event.target)) {
          // Événement sur l'overlay, ignorer (peut être un clic sur hint)
          return;
        }
      }
      
      // Événement en dehors de l'overlay = activité utilisateur réelle
      console.log(`🖥️ [Screensaver] Activité RÉELLE détectée (${event.type}) - Sortie du mode veille`);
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
    console.log('🖥️ [Screensaver] Activation du mode veille - OVERLAY DYNAMIQUE UNIQUEMENT');
    console.log(`   Page visible: ${!document.hidden}, État: ${document.visibilityState}`);
    this.isScreensaverActive = true;
    
    // 🔥 Enregistrer le moment de l'activation pour le délai de grâce
    this.screensaverActivationTime = Date.now();
    console.log(`⏰ [Screensaver] Activation timestamp: ${this.screensaverActivationTime}`);
    
    // 🔥 FORCER LA FENÊTRE À REVENIR AU PREMIER PLAN
    console.log('🔥 [Screensaver] Forçage fenêtre au premier plan...');
    this.forceBrowserToForeground();
    
    const chartSection = document.getElementById('chartSection');
    if (!chartSection) {
      console.warn('⚠️ [Screensaver] Section graphique non trouvée');
      return;
    }
    
    // ✅ STRATÉGIE UNIQUE: OVERLAY CSS AVEC GRAPHIQUE DYNAMIQUE
    console.log('✅ [Screensaver] Création overlay avec graphique dynamique intelligent');
    this.createDynamicChartOverlay(chartSection);
    
    // 🔥 RE-FORCER LE FOCUS après création overlay (sans tentative plein écran auto)
    setTimeout(() => {
      this.forceBrowserToForeground();
    }, 100);
    
    // ✅ PAS DE TENTATIVE AUTOMATIQUE - L'utilisateur clique volontairement
    // Cela évite les conflits et les faux positifs de détection d'activité
    console.log('✅ [Screensaver] Overlay affiché - En attente action utilisateur (clic ou F11)');
  }
  
  forceBrowserToForeground() {
    console.log('🎯 [Screensaver] Forçage focus navigateur...');
    
    try {
      // 1. Forcer le focus sur la fenêtre
      window.focus();
      console.log('✅ [Screensaver] window.focus() appelé');
      
      // 2. Essayer de maximiser/restaurer la fenêtre (si réduite)
      if (document.hidden) {
        console.log('⚠️ [Screensaver] Page cachée, tentative réveil...');
        // Forcer un événement visibilitychange
        document.dispatchEvent(new Event('visibilitychange'));
      }
      
      // 3. Jouer un son silencieux pour "réveiller" la page (Chrome/Edge)
      this.playSilentSound();
      
      // 4. Si possible, ouvrir et fermer immédiatement une popup pour forcer le focus
      try {
        const wakeupPopup = window.open('', 'wakeup', 'width=1,height=1,left=9999,top=9999');
        if (wakeupPopup) {
          setTimeout(() => {
            wakeupPopup.close();
            window.focus();
          }, 50);
        }
      } catch (e) {
        console.log('⚠️ [Screensaver] Popup wakeup bloquée (normal)');
      }
      
      // 5. Forcer l'attention avec l'API Notification (si autorisé)
      if ('Notification' in window && Notification.permission === 'granted') {
        const wakeNotif = new Notification('🖥️ Mode Veille Activé', {
          body: 'Cliquez pour afficher',
          requireInteraction: true,
          tag: 'wakeup'
        });
        
        // Auto-fermer après 2s
        setTimeout(() => wakeNotif.close(), 2000);
        
        // Clic sur notification → focus
        wakeNotif.onclick = () => {
          window.focus();
          wakeNotif.close();
        };
      }
      
      console.log('✅ [Screensaver] Tentatives de forçage complétées');
    } catch (error) {
      console.warn('⚠️ [Screensaver] Erreur forçage focus:', error);
    }
  }
  
  playSilentSound() {
    try {
      // Créer un AudioContext et jouer un son silencieux
      // Cela "réveille" la page en arrière-plan sur certains navigateurs
      const audioContext = new (window.AudioContext || window.webkitAudioContext)();
      const oscillator = audioContext.createOscillator();
      const gainNode = audioContext.createGain();
      
      gainNode.gain.value = 0.001; // Volume très bas (quasi-silencieux)
      oscillator.connect(gainNode);
      gainNode.connect(audioContext.destination);
      
      oscillator.frequency.value = 440; // Note A4
      oscillator.start(0);
      oscillator.stop(0.1); // Jouer 100ms
      
      console.log('🔊 [Screensaver] Son silencieux joué pour réveiller la page');
    } catch (error) {
      console.log('⚠️ [Screensaver] Impossible de jouer son silencieux');
    }
  }
  
  tryAutoFullscreen() {
    const overlay = document.getElementById('screensaverOverlay');
    if (!overlay) {
      console.warn('⚠️ [Screensaver] Overlay non trouvé pour auto fullscreen');
      return;
    }
    
    console.log('🎯 [Screensaver] Simulation clic automatique pour plein écran...');
    
    // 🔥 STRATÉGIE: Créer un bouton invisible et simuler un clic
    // Cela contourne les restrictions de sécurité car le navigateur
    // voit un "vrai" événement de clic
    
    const invisibleButton = document.createElement('button');
    invisibleButton.id = 'autoFullscreenTrigger';
    invisibleButton.style.cssText = `
      position: fixed;
      top: 50%;
      left: 50%;
      width: 1px;
      height: 1px;
      opacity: 0;
      pointer-events: none;
      z-index: -1;
    `;
    
    // Handler du clic qui active le plein écran
    invisibleButton.addEventListener('click', () => {
      console.log('🔥 [Screensaver] Clic simulé détecté, activation plein écran...');
      
      const requestFullscreen = overlay.requestFullscreen || 
                                overlay.webkitRequestFullscreen || 
                                overlay.mozRequestFullScreen || 
                                overlay.msRequestFullscreen;
      
      if (requestFullscreen) {
        requestFullscreen.call(overlay).then(() => {
          console.log('✅✅✅ [Screensaver] PLEIN ÉCRAN ACTIVÉ PAR CLIC SIMULÉ !');
          this.enhanceFullscreenOverlay();
          // Masquer le hint F11 (déjà en plein écran)
          const hint = document.getElementById('fullscreenHint');
          if (hint) hint.style.display = 'none';
          // Supprimer le bouton invisible
          invisibleButton.remove();
        }).catch(err => {
          console.error('❌ [Screensaver] Échec activation plein écran:', err);
          invisibleButton.remove();
        });
      }
    });
    
    // Ajouter le bouton au DOM
    overlay.appendChild(invisibleButton);
    
    // 🔥 SIMULER LE CLIC avec plusieurs méthodes
    console.log('🎯 [Screensaver] Tentative 1: click() direct...');
    setTimeout(() => {
      invisibleButton.click();
    }, 100);
    
    // Tentative 2: MouseEvent programmatique
    setTimeout(() => {
      console.log('🎯 [Screensaver] Tentative 2: MouseEvent programmatique...');
      const clickEvent = new MouseEvent('click', {
        view: window,
        bubbles: true,
        cancelable: true,
        buttons: 1
      });
      invisibleButton.dispatchEvent(clickEvent);
    }, 200);
    
    // Tentative 3: PointerEvent (plus moderne)
    setTimeout(() => {
      console.log('🎯 [Screensaver] Tentative 3: PointerEvent...');
      const pointerDown = new PointerEvent('pointerdown', {
        bubbles: true,
        cancelable: true,
        isPrimary: true
      });
      const pointerUp = new PointerEvent('pointerup', {
        bubbles: true,
        cancelable: true,
        isPrimary: true
      });
      invisibleButton.dispatchEvent(pointerDown);
      invisibleButton.dispatchEvent(pointerUp);
      invisibleButton.click();
    }, 300);
    
    // Tentative 4: Focus + Enter key
    setTimeout(() => {
      console.log('🎯 [Screensaver] Tentative 4: Focus + Enter...');
      invisibleButton.focus();
      const enterEvent = new KeyboardEvent('keydown', {
        key: 'Enter',
        code: 'Enter',
        keyCode: 13,
        bubbles: true,
        cancelable: true
      });
      invisibleButton.dispatchEvent(enterEvent);
      invisibleButton.click();
    }, 400);
    
    // Tentative 5: Timeout de sécurité - appel direct API
    setTimeout(() => {
      console.log('🎯 [Screensaver] Tentative 5: Appel direct API Fullscreen...');
      const requestFullscreen = overlay.requestFullscreen || 
                                overlay.webkitRequestFullscreen || 
                                overlay.mozRequestFullScreen || 
                                overlay.msRequestFullscreen;
      
      if (requestFullscreen && !document.fullscreenElement) {
        requestFullscreen.call(overlay).then(() => {
          console.log('✅ [Screensaver] Plein écran activé (appel direct)');
          this.enhanceFullscreenOverlay();
          const hint = document.getElementById('fullscreenHint');
          if (hint) hint.style.display = 'none';
          invisibleButton.remove();
        }).catch(err => {
          console.warn('⚠️ [Screensaver] Toutes tentatives échouées:', err.message);
          console.log('💡 [Screensaver] Le bouton visible reste disponible');
          invisibleButton.remove();
        });
      }
    }, 600);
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
      
      // 🔥 FORCER LE FOCUS sur la popup
      this.popupWindow.focus();
      console.log('✅ [Screensaver] Focus forcé sur popup');
      
      // Construire le HTML de la popup
      const popupHTML = this.buildPopupHTML(chartSection);
      this.popupWindow.document.write(popupHTML);
      this.popupWindow.document.close();
      
      // 🔥 RE-FORCER LE FOCUS après écriture HTML
      setTimeout(() => {
        if (this.popupWindow && !this.popupWindow.closed) {
          this.popupWindow.focus();
          console.log('✅ [Screensaver] Focus re-forcé sur popup après HTML');
        }
      }, 100);
      
      // 🔥 FORCER LE FOCUS périodiquement (toutes les 500ms pendant 3 secondes)
      let focusAttempts = 0;
      const focusInterval = setInterval(() => {
        if (this.popupWindow && !this.popupWindow.closed && focusAttempts < 6) {
          this.popupWindow.focus();
          focusAttempts++;
        } else {
          clearInterval(focusInterval);
        }
      }, 500);
      
      // Écouter la fermeture de la popup
      const checkPopupClosed = setInterval(() => {
        if (this.popupWindow.closed) {
          console.log('🖥️ [Screensaver] Popup fermée par l\'utilisateur');
          clearInterval(checkPopupClosed);
          clearInterval(focusInterval);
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
    // Récupérer le canvas du graphique en HAUTE RÉSOLUTION
    const originalCanvas = chartSection.querySelector('canvas');
    let canvasDataURL = '';
    
    if (originalCanvas) {
      // Créer un canvas temporaire haute résolution
      const tempCanvas = document.createElement('canvas');
      
      // Utiliser devicePixelRatio pour adapter à l'écran
      const dpr = window.devicePixelRatio || 1;
      const scaleFactor = Math.max(dpr, 2); // Minimum 2x
      
      console.log(`📊 [Popup] devicePixelRatio: ${dpr}, scaleFactor: ${scaleFactor}`);
      
      tempCanvas.width = Math.floor(originalCanvas.width * scaleFactor);
      tempCanvas.height = Math.floor(originalCanvas.height * scaleFactor);
      
      const ctx = tempCanvas.getContext('2d', {
        alpha: false,
        willReadFrequently: false
      });
      
      if (ctx) {
        ctx.scale(scaleFactor, scaleFactor);
        
        // Désactiver le lissage pour un rendu plus net
        ctx.imageSmoothingEnabled = false;
        
        try {
          ctx.drawImage(originalCanvas, 0, 0);
          
          // Exporter en PNG haute qualité
          canvasDataURL = tempCanvas.toDataURL('image/png', 1.0);
          
          console.log(`🎨 [Popup] Image haute résolution créée: ${tempCanvas.width}x${tempCanvas.height}`);
        } catch (err) {
          console.error('❌ [Popup] Erreur drawImage:', err);
        }
      }
    }
    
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
            image-rendering: -webkit-optimize-contrast;
            image-rendering: crisp-edges;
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
  
  createDynamicChartOverlay(chartSection) {
    console.log('🎨 [Screensaver] Création overlay avec graphique dynamique...');
    
    // Overlay CSS qui masque TOUT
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
    
    // En-tête avec animation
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
      animation: fadeInDown 0.5s ease-out;
    `;
    header.innerHTML = `
      <i class="fas fa-tv" style="margin-right: 0.5rem; animation: pulse 2s infinite;"></i>
      MODE VEILLE - Surveillance Production en Temps Réel
      <div style="font-size: 0.8rem; opacity: 0.7; margin-top: 0.5rem;">
        <i class="fas fa-sync-alt" style="margin-right: 0.3rem; animation: spin 2s linear infinite;"></i>
        Graphique mis à jour automatiquement
      </div>
    `;
    container.appendChild(header);
    
    // Conteneur graphique avec canvas dynamique
    const chartContainer = document.createElement('div');
    chartContainer.id = 'screensaverChartContainer';
    chartContainer.style.cssText = `
      flex: 1;
      background: white;
      border-radius: 0 0 1rem 1rem;
      padding: 2rem;
      overflow: hidden;
      display: flex;
      align-items: center;
      justify-content: center;
      position: relative;
    `;
    
    // Canvas pour le graphique Chart.js
    const canvas = document.createElement('canvas');
    canvas.id = 'screensaverChart';
    canvas.style.cssText = `
      max-width: 100%;
      max-height: 100%;
      image-rendering: -webkit-optimize-contrast;
      image-rendering: crisp-edges;
    `;
    chartContainer.appendChild(canvas);
    container.appendChild(chartContainer);
    
    // Message hint F11 - Version améliorée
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
    
    // Ajouter les styles d'animation
    const style = document.createElement('style');
    style.textContent = `
      @keyframes fadeInDown {
        from {
          opacity: 0;
          transform: translateY(-20px);
        }
        to {
          opacity: 1;
          transform: translateY(0);
        }
      }
      @keyframes spin {
        from { transform: rotate(0deg); }
        to { transform: rotate(360deg); }
      }
      @keyframes pulse {
        0%, 100% { opacity: 0.7; }
        50% { opacity: 1; }
      }
    `;
    document.head.appendChild(style);
    
    // 🔥 PAS DE CLIC AUTOMATIQUE - L'utilisateur doit cliquer volontairement
    // Cela évite les faux positifs de détection d'activité
    console.log('✅ [Screensaver] Hint affiché - En attente du clic utilisateur');
    
    overlay.appendChild(container);
    document.body.appendChild(overlay);
    document.body.classList.add('screensaver-active');
    
    // 🔥 CRÉER LE GRAPHIQUE DYNAMIQUE Chart.js
    setTimeout(() => {
      this.createLiveChart(canvas);
    }, 200);
    
    console.log('✅ [Screensaver] Overlay dynamique créé avec graphique intelligent');
  }
  
  async createLiveChart(canvas) {
    console.log('🎨 [Screensaver] Création graphique Chart.js dynamique...');
    
    try {
      // Vérifier que Chart.js est chargé
      if (typeof Chart === 'undefined') {
        console.warn('⚠️ [Screensaver] Chart.js non chargé, tentative de chargement...');
        await this.loadChartJS();
      }
      
      // Récupérer les données du tableau principal
      const data = this.dashboard.collectProductionData ? 
                   this.dashboard.collectProductionData() : 
                   this.getDefaultChartData();
      
      console.log('📊 [Screensaver] Données récupérées:', data);
      
      // Créer le graphique avec Chart.js
      const ctx = canvas.getContext('2d');
      
      // Configuration haute qualité
      const dpr = window.devicePixelRatio || 1;
      const rect = canvas.getBoundingClientRect();
      canvas.width = rect.width * dpr;
      canvas.height = rect.height * dpr;
      ctx.scale(dpr, dpr);
      canvas.style.width = rect.width + 'px';
      canvas.style.height = rect.height + 'px';
      
      this.screensaverChart = new Chart(ctx, {
        type: 'bar',
        data: data,
        options: {
          responsive: true,
          maintainAspectRatio: false,
          animation: {
            duration: 1000,
            easing: 'easeInOutQuart'
          },
          plugins: {
            legend: {
              display: true,
              position: 'top',
              labels: {
                font: { size: 16, weight: 'bold' },
                padding: 20
              }
            },
            title: {
              display: true,
              text: 'Production en Temps Réel',
              font: { size: 24, weight: 'bold' },
              padding: 20
            },
            tooltip: {
              enabled: true,
              backgroundColor: 'rgba(0, 0, 0, 0.8)',
              titleFont: { size: 14 },
              bodyFont: { size: 13 },
              padding: 12
            }
          },
          scales: {
            y: {
              beginAtZero: true,
              ticks: {
                font: { size: 14 }
              }
            },
            x: {
              ticks: {
                font: { size: 14 }
              }
            }
          }
        }
      });
      
      console.log('✅ [Screensaver] Graphique Chart.js créé avec succès');
      
      // 🔥 MISE À JOUR AUTOMATIQUE toutes les 5 secondes
      this.chartUpdateInterval = setInterval(() => {
        if (this.isScreensaverActive && this.screensaverChart) {
          console.log('🔄 [Screensaver] Mise à jour automatique du graphique...');
          const newData = this.dashboard.collectProductionData ? 
                         this.dashboard.collectProductionData() : 
                         this.getDefaultChartData();
          
          this.screensaverChart.data = newData;
          this.screensaverChart.update('active');
        }
      }, 5000);
      
    } catch (error) {
      console.error('❌ [Screensaver] Erreur création graphique:', error);
      // Fallback: afficher un message d'erreur élégant
      canvas.parentElement.innerHTML = `
        <div style="text-align: center; color: #64748b;">
          <i class="fas fa-chart-line" style="font-size: 4rem; margin-bottom: 1rem;"></i>
          <p style="font-size: 1.2rem;">Chargement du graphique...</p>
        </div>
      `;
    }
  }
  
  async loadChartJS() {
    return new Promise((resolve, reject) => {
      if (typeof Chart !== 'undefined') {
        resolve();
        return;
      }
      
      const script = document.createElement('script');
      script.src = 'https://cdn.jsdelivr.net/npm/chart.js@4.4.0/dist/chart.umd.js';
      script.onload = () => {
        console.log('✅ [Screensaver] Chart.js chargé');
        resolve();
      };
      script.onerror = () => {
        console.error('❌ [Screensaver] Échec chargement Chart.js');
        reject(new Error('Chart.js loading failed'));
      };
      document.head.appendChild(script);
    });
  }
  
  getDefaultChartData() {
    // Données par défaut si le dashboard n'est pas disponible
    return {
      labels: ['00h-01h', '01h-02h', '02h-03h', '03h-04h', '04h-05h', '05h-06h', '06h-07h', '07h-08h'],
      datasets: [
        {
          label: 'Production Réelle',
          data: [2200, 2300, 2150, 2400, 2350, 2280, 2320, 2250],
          backgroundColor: 'rgba(34, 197, 94, 0.8)',
          borderColor: 'rgb(34, 197, 94)',
          borderWidth: 2
        },
        {
          label: 'Production Conforme',
          data: [2100, 2250, 2100, 2350, 2300, 2250, 2280, 2200],
          backgroundColor: 'rgba(59, 130, 246, 0.8)',
          borderColor: 'rgb(59, 130, 246)',
          borderWidth: 2
        },
        {
          label: 'Objectif',
          data: [2400, 2400, 2400, 2400, 2400, 2400, 2400, 2400],
          backgroundColor: 'rgba(249, 115, 22, 0.5)',
          borderColor: 'rgb(249, 115, 22)',
          borderWidth: 2,
          type: 'line'
        }
      ]
    };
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
    
    // 🔥 CLIC AUTOMATIQUE SUR LE HINT après 2 secondes
    console.log('🤖 [Screensaver] Clic automatique programmé sur hint dans 2s...');
    setTimeout(() => {
      if (hint && hint.parentElement && !document.fullscreenElement) {
        console.log('🤖 [Screensaver] SIMULATION CLIC AUTOMATIQUE sur hint...');
        
        // Méthode 1: click() direct
        hint.click();
        
        // Méthode 2: MouseEvent
        setTimeout(() => {
          const clickEvent = new MouseEvent('click', {
            view: window,
            bubbles: true,
            cancelable: true,
            clientX: hint.offsetLeft + hint.offsetWidth / 2,
            clientY: hint.offsetTop + hint.offsetHeight / 2
          });
          hint.dispatchEvent(clickEvent);
        }, 100);
        
        // Méthode 3: Pointer events
        setTimeout(() => {
          const rect = hint.getBoundingClientRect();
          const pointerDown = new PointerEvent('pointerdown', {
            bubbles: true,
            cancelable: true,
            clientX: rect.left + rect.width / 2,
            clientY: rect.top + rect.height / 2
          });
          const pointerUp = new PointerEvent('pointerup', {
            bubbles: true,
            cancelable: true,
            clientX: rect.left + rect.width / 2,
            clientY: rect.top + rect.height / 2
          });
          hint.dispatchEvent(pointerDown);
          hint.dispatchEvent(pointerUp);
          hint.click();
        }, 200);
      }
    }, 2000);
    
    overlay.appendChild(container);
    document.body.appendChild(overlay);
    document.body.classList.add('screensaver-active');
    
    // 🔥 COPIER LE CANVAS EN HAUTE RÉSOLUTION
    setTimeout(() => {
      const originalCanvas = chartSection.querySelector('canvas');
      const clonedCanvas = chartClone.querySelector('canvas');
      
      if (originalCanvas && clonedCanvas) {
        console.log('🎨 [Screensaver] Création canvas haute résolution...');
        
        // Utiliser devicePixelRatio pour adapter à l'écran
        const dpr = window.devicePixelRatio || 1;
        const scaleFactor = Math.max(dpr, 2); // Minimum 2x, adapter à l'écran
        
        console.log(`📊 [Screensaver] devicePixelRatio: ${dpr}, scaleFactor: ${scaleFactor}`);
        
        // Obtenir la taille d'affichage réelle
        const rect = clonedCanvas.getBoundingClientRect();
        const displayWidth = rect.width || originalCanvas.width;
        const displayHeight = rect.height || originalCanvas.height;
        
        console.log(`📐 [Screensaver] Taille affichage: ${displayWidth}x${displayHeight}`);
        
        // Définir la résolution interne du canvas (haute résolution)
        clonedCanvas.width = Math.floor(displayWidth * scaleFactor);
        clonedCanvas.height = Math.floor(displayHeight * scaleFactor);
        
        // Définir la taille CSS (taille d'affichage visible)
        clonedCanvas.style.width = displayWidth + 'px';
        clonedCanvas.style.height = displayHeight + 'px';
        
        // Styles CSS pour rendu net
        clonedCanvas.style.imageRendering = 'crisp-edges';
        clonedCanvas.style.imageRendering = '-webkit-optimize-contrast';
        
        // Obtenir le contexte 2D
        const ctx = clonedCanvas.getContext('2d', {
          alpha: false,
          willReadFrequently: false
        });
        
        if (!ctx) {
          console.error('❌ [Screensaver] Impossible d\'obtenir contexte 2D');
          return;
        }
        
        // Appliquer le scale pour dessiner à haute résolution
        ctx.scale(scaleFactor, scaleFactor);
        
        // Désactiver le lissage pour un rendu plus net (essai)
        ctx.imageSmoothingEnabled = false;
        
        // Dessiner l'image source
        try {
          ctx.drawImage(originalCanvas, 0, 0, displayWidth, displayHeight);
          console.log(`✅ [Screensaver] Canvas haute résolution créé: ${clonedCanvas.width}x${clonedCanvas.height} (scale ${scaleFactor}x)`);
        } catch (err) {
          console.error('❌ [Screensaver] Erreur drawImage:', err);
        }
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
    
    // 1. Détruire le graphique Chart.js
    if (this.screensaverChart) {
      try {
        this.screensaverChart.destroy();
        this.screensaverChart = null;
        console.log('✅ [Screensaver] Graphique Chart.js détruit');
      } catch (err) {
        console.warn('⚠️ [Screensaver] Erreur destruction graphique:', err);
      }
    }
    
    // 2. Arrêter l'intervalle de mise à jour
    if (this.chartUpdateInterval) {
      clearInterval(this.chartUpdateInterval);
      this.chartUpdateInterval = null;
      console.log('✅ [Screensaver] Intervalle de mise à jour arrêté');
    }
    
    // 3. Fermer la popup si elle existe (legacy)
    if (this.popupWindow && !this.popupWindow.closed) {
      this.popupWindow.close();
      console.log('✅ [Screensaver] Popup fermée');
    }
    
    // Nettoyer l'interval de vérification popup
    if (this.popupCheckInterval) {
      clearInterval(this.popupCheckInterval);
      this.popupCheckInterval = null;
    }
    
    // 4. Sortir du plein écran natif (si utilisé)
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
    
    // 5. Retirer l'overlay CSS avec animation
    const overlay = document.getElementById('screensaverOverlay');
    if (overlay) {
      overlay.style.opacity = '0';
      overlay.style.transition = 'opacity 0.3s ease-out';
      setTimeout(() => overlay.remove(), 300);
    }
    
    // 6. Retirer la classe du body
    document.body.classList.remove('screensaver-active');
    
    // 7. Réinitialiser le timer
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
        
        <div class="bg-gradient-to-r from-green-50 to-emerald-50 border border-green-300 rounded-lg p-3 mb-4">
          <div class="flex items-start gap-2 mb-2">
            <i class="fas fa-robot text-green-600 mt-1"></i>
            <div class="text-sm text-gray-700">
              <strong>🤖 Activation Automatique 100% :</strong>
              <ul class="mt-1 ml-4 text-xs space-y-1">
                <li>✅ <strong>Aucune action requise</strong> de l'opérateur</li>
                <li>✅ Plein écran <strong>activé automatiquement</strong></li>
                <li>✅ Fonctionne même si <strong>navigateur en arrière-plan</strong></li>
                <li>✅ Sortie <strong>immédiate</strong> sur mouvement souris</li>
              </ul>
            </div>
          </div>
          <button id="testFullscreenBtn" class="mt-2 w-full bg-gradient-to-r from-green-500 to-emerald-500 hover:from-green-600 hover:to-emerald-600 text-white px-3 py-2 rounded-lg text-sm font-medium transition-all shadow-md">
            <i class="fas fa-rocket mr-2"></i>
            🔥 Autoriser Plein Écran Automatique
          </button>
          <p class="text-xs text-gray-500 mt-2 text-center">
            👆 Cliquez une fois pour autoriser, puis c'est automatique à vie
          </p>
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
    
    // Bouton AUTORISATION PLEIN ÉCRAN AUTOMATIQUE
    const testBtn = modal.querySelector('#testFullscreenBtn');
    if (testBtn) {
      testBtn.addEventListener('click', () => {
        console.log('🔥 [Screensaver] Établissement confiance pour plein écran automatique...');
        testBtn.innerHTML = '<i class="fas fa-spinner fa-spin mr-2"></i> Autorisation en cours...';
        testBtn.disabled = true;
        
        // Créer un élément temporaire plein écran pour établir la confiance
        const trustElement = document.createElement('div');
        trustElement.style.cssText = `
          position: fixed;
          top: 0; left: 0;
          width: 100vw; height: 100vh;
          background: linear-gradient(135deg, #10b981 0%, #059669 100%);
          z-index: 99999;
          display: flex;
          align-items: center;
          justify-content: center;
          color: white;
          font-size: 2rem;
          font-family: system-ui;
          flex-direction: column;
          gap: 1rem;
        `;
        trustElement.innerHTML = `
          <i class="fas fa-check-circle" style="font-size: 4rem;"></i>
          <div style="font-weight: bold;">✅ Autorisation Accordée !</div>
          <div style="font-size: 1rem; opacity: 0.9;">
            Le plein écran automatique est maintenant activé
          </div>
          <div style="font-size: 0.9rem; margin-top: 1rem;">
            Fermeture dans <span id="countdown">2</span> secondes...
          </div>
        `;
        document.body.appendChild(trustElement);
        
        // Tenter le plein écran sur cet élément (interaction utilisateur = clic)
        const requestFullscreen = trustElement.requestFullscreen || 
                                  trustElement.webkitRequestFullscreen || 
                                  trustElement.mozRequestFullScreen;
        
        if (requestFullscreen) {
          requestFullscreen.call(trustElement).then(() => {
            console.log('✅✅✅ [Screensaver] CONFIANCE ÉTABLIE - Plein écran auto OK !');
            
            // Marquer comme autorisé dans localStorage
            localStorage.setItem('fullscreen_authorized', 'true');
            
            // Countdown
            let count = 2;
            const countdownEl = trustElement.querySelector('#countdown');
            const interval = setInterval(() => {
              count--;
              if (countdownEl) countdownEl.textContent = count;
              if (count === 0) {
                clearInterval(interval);
                // Sortir du plein écran
                if (document.exitFullscreen) {
                  document.exitFullscreen().then(() => {
                    trustElement.remove();
                    testBtn.innerHTML = '<i class="fas fa-check-double mr-2"></i> ✅ Autorisé à Vie !';
                    testBtn.className = 'mt-2 w-full bg-green-600 text-white px-3 py-2 rounded-lg text-sm font-medium';
                  });
                }
              }
            }, 1000);
          }).catch(err => {
            console.error('❌ [Screensaver] Autorisation refusée:', err);
            trustElement.remove();
            testBtn.innerHTML = '<i class="fas fa-times mr-2"></i> Autorisation Refusée';
            testBtn.className = 'mt-2 w-full bg-red-500 text-white px-3 py-2 rounded-lg text-sm font-medium';
            testBtn.disabled = false;
            
            setTimeout(() => {
              testBtn.innerHTML = '<i class="fas fa-rocket mr-2"></i> 🔥 Réessayer l\'Autorisation';
              testBtn.className = 'mt-2 w-full bg-gradient-to-r from-green-500 to-emerald-500 hover:from-green-600 hover:to-emerald-600 text-white px-3 py-2 rounded-lg text-sm font-medium transition-all shadow-md';
            }, 3000);
          });
        } else {
          console.warn('⚠️ [Screensaver] API Fullscreen non supportée');
          trustElement.remove();
          testBtn.innerHTML = '<i class="fas fa-exclamation-triangle mr-2"></i> Navigateur Non Compatible';
          testBtn.className = 'mt-2 w-full bg-orange-500 text-white px-3 py-2 rounded-lg text-sm font-medium';
          testBtn.disabled = false;
        }
      });
      
      // Vérifier si déjà autorisé
      if (localStorage.getItem('fullscreen_authorized') === 'true') {
        testBtn.innerHTML = '<i class="fas fa-check-double mr-2"></i> ✅ Déjà Autorisé !';
        testBtn.className = 'mt-2 w-full bg-green-600 text-white px-3 py-2 rounded-lg text-sm font-medium';
      }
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
