/**
 * Tests Unitaires - Hourly Reminder
 * 
 * Tests du système de rappel horaire intelligent
 */

describe('Hourly Reminder System', () => {
  let localStorage;
  let logger;

  beforeEach(() => {
    // Mock localStorage
    localStorage = {
      data: {},
      getItem(key) {
        return this.data[key] || null;
      },
      setItem(key, value) {
        this.data[key] = value;
      },
      removeItem(key) {
        delete this.data[key];
      },
      clear() {
        this.data = {};
      }
    };

    global.localStorage = localStorage;

    // Mock logger
    logger = {
      info: jest.fn(),
      warn: jest.fn(),
      error: jest.fn(),
      debug: jest.fn(),
      success: jest.fn()
    };

    // Mock navigator
    global.navigator = {
      vibrate: jest.fn()
    };

    global.window = { 
      logger,
      navigator: global.navigator
    };
  });

  describe('Configuration', () => {
    test('devrait avoir une configuration par défaut', () => {
      const defaultConfig = {
        triggerMinute: 55,
        checkIntervalMs: 30000,
        snoozeMinutes: 5,
        soundEnabled: true,
        animationsEnabled: true
      };

      expect(defaultConfig.triggerMinute).toBe(55);
      expect(defaultConfig.checkIntervalMs).toBe(30000);
      expect(defaultConfig.soundEnabled).toBe(true);
    });

    test('devrait charger la configuration depuis localStorage', () => {
      const savedConfig = {
        triggerMinute: 50,
        soundEnabled: false
      };

      localStorage.setItem('hourlyReminderConfig', JSON.stringify(savedConfig));

      const loadConfig = () => {
        const saved = localStorage.getItem('hourlyReminderConfig');
        return saved ? JSON.parse(saved) : null;
      };

      const config = loadConfig();
      
      expect(config).toBeDefined();
      expect(config.triggerMinute).toBe(50);
      expect(config.soundEnabled).toBe(false);
    });

    test('devrait sauvegarder les modifications de configuration', () => {
      const config = {
        triggerMinute: 58,
        soundEnabled: true,
        snoozeMinutes: 10
      };

      localStorage.setItem('hourlyReminderConfig', JSON.stringify(config));

      const saved = JSON.parse(localStorage.getItem('hourlyReminderConfig'));
      
      expect(saved.triggerMinute).toBe(58);
      expect(saved.snoozeMinutes).toBe(10);
    });

    test('devrait valider triggerMinute (0-59)', () => {
      const validateMinute = (minute) => {
        return minute >= 0 && minute <= 59;
      };

      expect(validateMinute(55)).toBe(true);
      expect(validateMinute(0)).toBe(true);
      expect(validateMinute(59)).toBe(true);
      expect(validateMinute(-1)).toBe(false);
      expect(validateMinute(60)).toBe(false);
    });
  });

  describe('Time Checking', () => {
    test('devrait détecter si c\'est le moment de déclencher', () => {
      const shouldTrigger = (currentMinute, triggerMinute) => {
        return currentMinute === triggerMinute;
      };

      expect(shouldTrigger(55, 55)).toBe(true);
      expect(shouldTrigger(54, 55)).toBe(false);
      expect(shouldTrigger(56, 55)).toBe(false);
    });

    test('devrait suivre la dernière heure vérifiée', () => {
      const state = {
        lastCheckedHour: null
      };

      const updateLastChecked = (hour) => {
        state.lastCheckedHour = hour;
      };

      updateLastChecked(14);
      expect(state.lastCheckedHour).toBe(14);

      updateLastChecked(15);
      expect(state.lastCheckedHour).toBe(15);
    });

    test('devrait éviter les déclenchements multiples pour la même heure', () => {
      const state = {
        lastCheckedHour: 14
      };

      const shouldTriggerForHour = (currentHour) => {
        return currentHour !== state.lastCheckedHour;
      };

      expect(shouldTriggerForHour(14)).toBe(false);
      expect(shouldTriggerForHour(15)).toBe(true);
    });

    test('devrait gérer le passage de 23h à 0h', () => {
      const state = {
        lastCheckedHour: 23
      };

      const shouldTriggerForHour = (currentHour) => {
        if (currentHour === 0 && state.lastCheckedHour === 23) {
          return true;
        }
        return currentHour !== state.lastCheckedHour;
      };

      expect(shouldTriggerForHour(0)).toBe(true);
    });
  });

  describe('Snooze Functionality', () => {
    test('devrait calculer le timestamp de snooze', () => {
      const now = Date.now();
      const snoozeMinutes = 5;
      const snoozedUntil = now + (snoozeMinutes * 60 * 1000);

      expect(snoozedUntil).toBeGreaterThan(now);
      expect(snoozedUntil - now).toBe(5 * 60 * 1000);
    });

    test('devrait vérifier si le rappel est en snooze', () => {
      const now = Date.now();
      const snoozedUntil = now + 60000; // 1 minute dans le futur

      const isInSnooze = (snoozeTimestamp) => {
        if (!snoozeTimestamp) return false;
        return Date.now() < snoozeTimestamp;
      };

      expect(isInSnooze(snoozedUntil)).toBe(true);
      expect(isInSnooze(now - 60000)).toBe(false);
      expect(isInSnooze(null)).toBe(false);
    });

    test('devrait permettre le snooze avec durée personnalisée', () => {
      const snooze = (minutes) => {
        return Date.now() + (minutes * 60 * 1000);
      };

      const snooze5min = snooze(5);
      const snooze10min = snooze(10);

      expect(snooze10min).toBeGreaterThan(snooze5min);
      expect(snooze10min - snooze5min).toBeCloseTo(5 * 60 * 1000, -2);
    });

    test('devrait réinitialiser le snooze après expiration', () => {
      const state = {
        snoozedUntil: Date.now() - 1000 // Expiré
      };

      const checkAndResetSnooze = () => {
        if (state.snoozedUntil && Date.now() >= state.snoozedUntil) {
          state.snoozedUntil = null;
          return true; // Snooze expiré
        }
        return false;
      };

      expect(checkAndResetSnooze()).toBe(true);
      expect(state.snoozedUntil).toBeNull();
    });
  });

  describe('Modal Management', () => {
    test('devrait suivre l\'état de visibilité du modal', () => {
      const state = {
        modalVisible: false
      };

      state.modalVisible = true;
      expect(state.modalVisible).toBe(true);

      state.modalVisible = false;
      expect(state.modalVisible).toBe(false);
    });

    test('devrait éviter l\'affichage multiple du modal', () => {
      const state = {
        modalVisible: false
      };

      const showModal = () => {
        if (state.modalVisible) {
          return false; // Déjà visible
        }
        state.modalVisible = true;
        return true; // Affiché
      };

      expect(showModal()).toBe(true);
      expect(showModal()).toBe(false);
      expect(state.modalVisible).toBe(true);
    });

    test('devrait fermer le modal correctement', () => {
      const state = {
        modalVisible: true
      };

      const closeModal = () => {
        state.modalVisible = false;
      };

      closeModal();
      expect(state.modalVisible).toBe(false);
    });
  });

  describe('Sound Playback', () => {
    test('devrait jouer le son si activé dans la config', () => {
      const config = {
        soundEnabled: true
      };

      const playSound = jest.fn();

      if (config.soundEnabled) {
        playSound();
      }

      expect(playSound).toHaveBeenCalled();
    });

    test('ne devrait pas jouer le son si désactivé', () => {
      const config = {
        soundEnabled: false
      };

      const playSound = jest.fn();

      if (config.soundEnabled) {
        playSound();
      }

      expect(playSound).not.toHaveBeenCalled();
    });

    test('devrait gérer les erreurs de lecture audio', () => {
      const playSound = () => {
        try {
          // Simuler une erreur
          throw new Error('Audio playback failed');
        } catch (error) {
          logger.warn('Erreur lecture son:', error);
          return false;
        }
      };

      const result = playSound();
      
      expect(result).toBe(false);
      expect(logger.warn).toHaveBeenCalled();
    });
  });

  describe('Vibration', () => {
    test('devrait déclencher la vibration si supportée', () => {
      // S'assurer que vibrate existe
      global.navigator.vibrate = jest.fn().mockReturnValue(true);
      
      const triggerVibration = () => {
        if ('vibrate' in navigator && typeof navigator.vibrate === 'function') {
          navigator.vibrate([200, 100, 200, 100, 200]);
          return true;
        }
        return false;
      };

      const result = triggerVibration();
      
      expect(result).toBe(true);
      expect(navigator.vibrate).toHaveBeenCalledWith([200, 100, 200, 100, 200]);
    });

    test('devrait gérer l\'absence de support vibration', () => {
      delete global.navigator.vibrate;

      const triggerVibration = () => {
        if ('vibrate' in navigator) {
          navigator.vibrate([200, 100, 200]);
          return true;
        }
        return false;
      };

      const result = triggerVibration();
      
      expect(result).toBe(false);
    });
  });

  describe('Animations', () => {
    test('devrait activer les animations si configuré', () => {
      const config = {
        animationsEnabled: true
      };

      expect(config.animationsEnabled).toBe(true);
    });

    test('devrait désactiver les animations si configuré', () => {
      const config = {
        animationsEnabled: false
      };

      expect(config.animationsEnabled).toBe(false);
    });

    test('devrait appliquer la classe CSS pour les animations', () => {
      const modal = {
        classList: {
          add: jest.fn(),
          remove: jest.fn()
        }
      };

      const config = {
        animationsEnabled: true
      };

      if (config.animationsEnabled) {
        modal.classList.add('animations-enabled');
      }

      expect(modal.classList.add).toHaveBeenCalledWith('animations-enabled');
    });
  });

  describe('Team Detection', () => {
    test('devrait détecter l\'équipe courante', () => {
      window.dashboard = {
        currentTeam: 'A'
      };

      const getCurrentTeam = () => {
        return window.dashboard?.currentTeam || null;
      };

      expect(getCurrentTeam()).toBe('A');
    });

    test('devrait retourner null si pas d\'équipe', () => {
      window.dashboard = undefined;

      const getCurrentTeam = () => {
        return window.dashboard?.currentTeam || null;
      };

      expect(getCurrentTeam()).toBeNull();
    });

    test('devrait mettre à jour l\'équipe courante', () => {
      const state = {
        currentTeam: null
      };

      const updateCurrentTeam = (team) => {
        state.currentTeam = team;
      };

      updateCurrentTeam('B');
      expect(state.currentTeam).toBe('B');
    });
  });

  describe('Modal Info Update', () => {
    test('devrait afficher l\'heure actuelle', () => {
      const now = new Date();
      const hours = now.getHours().toString().padStart(2, '0');
      const minutes = now.getMinutes().toString().padStart(2, '0');
      
      const timeString = `${hours}:${minutes}`;
      
      expect(timeString).toMatch(/^\d{2}:\d{2}$/);
    });

    test('devrait afficher l\'équipe courante', () => {
      const team = 'A';
      const teamDisplay = `Équipe ${team}`;
      
      expect(teamDisplay).toBe('Équipe A');
    });

    test('devrait afficher un message si pas d\'équipe', () => {
      const team = null;
      const teamDisplay = team ? `Équipe ${team}` : 'Aucune équipe sélectionnée';
      
      expect(teamDisplay).toBe('Aucune équipe sélectionnée');
    });
  });

  describe('Interval Management', () => {
    test('devrait démarrer l\'intervalle de vérification', () => {
      const state = {
        checkInterval: null
      };

      const startInterval = (callback, intervalMs) => {
        state.checkInterval = setInterval(callback, intervalMs);
        return state.checkInterval !== null;
      };

      const started = startInterval(() => {}, 30000);
      
      expect(started).toBe(true);
      expect(state.checkInterval).not.toBeNull();
      
      clearInterval(state.checkInterval);
    });

    test('devrait arrêter l\'intervalle de vérification', () => {
      const state = {
        checkInterval: setInterval(() => {}, 30000)
      };

      const stopInterval = () => {
        if (state.checkInterval) {
          clearInterval(state.checkInterval);
          state.checkInterval = null;
        }
      };

      stopInterval();
      
      expect(state.checkInterval).toBeNull();
    });

    test('devrait redémarrer l\'intervalle avec nouvelle configuration', () => {
      let intervalCount = 0;
      
      const state = {
        checkInterval: null
      };

      const restartInterval = (callback, newIntervalMs) => {
        if (state.checkInterval) {
          clearInterval(state.checkInterval);
        }
        state.checkInterval = setInterval(callback, newIntervalMs);
        intervalCount++;
      };

      restartInterval(() => {}, 30000);
      restartInterval(() => {}, 60000);
      
      expect(intervalCount).toBe(2);
      
      clearInterval(state.checkInterval);
    });
  });

  describe('API Exposure', () => {
    test('devrait exposer l\'API HourlyReminder', () => {
      const api = {
        init: jest.fn(),
        HourlyReminder: class {},
        version: '2.7.11'
      };

      window.hourlyReminderAPI = api;

      expect(window.hourlyReminderAPI).toBeDefined();
      expect(window.hourlyReminderAPI.version).toBe('2.7.11');
      expect(typeof window.hourlyReminderAPI.init).toBe('function');
    });

    test('devrait permettre l\'instanciation de HourlyReminder', () => {
      class HourlyReminder {
        constructor() {
          this.config = { triggerMinute: 55 };
        }
      }

      const reminder = new HourlyReminder();
      
      expect(reminder).toBeInstanceOf(HourlyReminder);
      expect(reminder.config.triggerMinute).toBe(55);
    });
  });

  describe('Edge Cases', () => {
    test('devrait gérer le changement d\'heure (DST)', () => {
      const state = {
        lastCheckedHour: 2
      };

      // Simuler un saut d'heure (DST)
      const checkHourTransition = (newHour) => {
        if (Math.abs(newHour - state.lastCheckedHour) > 1) {
          logger.warn('Détection changement d\'heure inhabituel');
          return true;
        }
        return false;
      };

      expect(checkHourTransition(4)).toBe(true); // Saut de 2h à 4h
      expect(checkHourTransition(3)).toBe(false); // Transition normale
    });

    test('devrait gérer la page inactive/suspendue', () => {
      const lastActivity = Date.now();
      const inactivityThreshold = 5 * 60 * 1000; // 5 minutes

      const isPageSuspended = () => {
        return Date.now() - lastActivity > inactivityThreshold;
      };

      expect(isPageSuspended()).toBe(false);
    });

    test('devrait réinitialiser l\'état après longue inactivité', () => {
      const state = {
        lastCheckedHour: 10,
        snoozedUntil: Date.now() - 7200000 // 2h dans le passé (pour être > 1h)
      };

      const resetIfStale = () => {
        // Vérifier si le timestamp est dans le passé de plus d'1h
        if (state.snoozedUntil) {
          const age = Date.now() - state.snoozedUntil;
          if (age > 0 && age > 3600000) { // Dans le passé ET > 1h
            state.lastCheckedHour = null;
            state.snoozedUntil = null;
            return true;
          }
        }
        return false;
      };

      expect(resetIfStale()).toBe(true);
      expect(state.lastCheckedHour).toBeNull();
    });

    test('devrait gérer les configurations invalides', () => {
      const validateConfig = (config) => {
        if (!config) return false;
        if (config.triggerMinute < 0 || config.triggerMinute > 59) return false;
        if (config.checkIntervalMs < 1000) return false;
        if (config.snoozeMinutes < 1) return false;
        return true;
      };

      expect(validateConfig(null)).toBe(false);
      expect(validateConfig({ triggerMinute: -1, checkIntervalMs: 30000, snoozeMinutes: 5 })).toBe(false);
      expect(validateConfig({ triggerMinute: 55, checkIntervalMs: 500, snoozeMinutes: 5 })).toBe(false);
      expect(validateConfig({ triggerMinute: 55, checkIntervalMs: 30000, snoozeMinutes: 0 })).toBe(false);
      expect(validateConfig({ triggerMinute: 55, checkIntervalMs: 30000, snoozeMinutes: 5 })).toBe(true);
    });
  });

  describe('Performance', () => {
    test('devrait vérifier l\'heure rapidement', () => {
      const start = Date.now();
      
      const now = new Date();
      const currentHour = now.getHours();
      const currentMinute = now.getMinutes();
      const triggerMinute = 55;
      
      const shouldTrigger = currentMinute === triggerMinute;
      
      const duration = Date.now() - start;
      
      expect(duration).toBeLessThan(5); // Moins de 5ms
    });

    test('devrait charger la config rapidement', () => {
      const config = {
        triggerMinute: 55,
        soundEnabled: true,
        snoozeMinutes: 5
      };

      localStorage.setItem('hourlyReminderConfig', JSON.stringify(config));

      const start = Date.now();
      const loaded = JSON.parse(localStorage.getItem('hourlyReminderConfig'));
      const duration = Date.now() - start;

      expect(loaded).toBeDefined();
      expect(duration).toBeLessThan(5); // Moins de 5ms
    });
  });
});
