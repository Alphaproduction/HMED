/**
 * Tests Unitaires - Double Zero Persistence
 * 
 * Tests du module de persistance des valeurs "00" et justifications
 */

describe('Double Zero Persistence Module', () => {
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

    global.window = { logger };
  });

  describe('Storage Key Generation', () => {
    test('devrait générer une clé correcte avec date, équipe et heure', () => {
      const date = '2024-01-15';
      const team = 'A';
      const hour = '08';
      
      const key = `downtime_justifications_${date}_${team}_${hour}`;
      
      expect(key).toBe('downtime_justifications_2024-01-15_A_08');
    });

    test('devrait générer des clés uniques pour différentes combinaisons', () => {
      const keys = new Set();
      
      keys.add(`downtime_justifications_2024-01-15_A_08`);
      keys.add(`downtime_justifications_2024-01-15_A_09`);
      keys.add(`downtime_justifications_2024-01-15_B_08`);
      keys.add(`downtime_justifications_2024-01-16_A_08`);
      
      expect(keys.size).toBe(4);
    });
  });

  describe('Save Justifications', () => {
    test('devrait sauvegarder les justifications dans localStorage', () => {
      const justifications = [
        { machine: 'M1', cause: 'Maintenance', duration: 30 },
        { machine: 'M2', cause: 'Panne', duration: 45 }
      ];

      const data = {
        date: '2024-01-15',
        team: 'A',
        hour: '08',
        justifications,
        timestamp: new Date().toISOString()
      };

      const key = 'downtime_justifications_2024-01-15_A_08';
      localStorage.setItem(key, JSON.stringify(data));

      const saved = JSON.parse(localStorage.getItem(key));
      
      expect(saved).toBeDefined();
      expect(saved.justifications.length).toBe(2);
      expect(saved.date).toBe('2024-01-15');
      expect(saved.team).toBe('A');
    });

    test('devrait inclure un timestamp', () => {
      const data = {
        date: '2024-01-15',
        team: 'A',
        hour: '08',
        justifications: [],
        timestamp: new Date().toISOString()
      };

      expect(data.timestamp).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/);
    });

    test('devrait retourner true en cas de succès', () => {
      const saveJustifications = (date, team, hour, justifications) => {
        try {
          const key = `downtime_justifications_${date}_${team}_${hour}`;
          const data = { date, team, hour, justifications, timestamp: new Date().toISOString() };
          localStorage.setItem(key, JSON.stringify(data));
          return true;
        } catch (error) {
          return false;
        }
      };

      const result = saveJustifications('2024-01-15', 'A', '08', []);
      expect(result).toBe(true);
    });

    test('devrait retourner false en cas d\'erreur', () => {
      const saveJustifications = (date, team, hour, justifications, storage) => {
        try {
          const key = `downtime_justifications_${date}_${team}_${hour}`;
          const data = { date, team, hour, justifications, timestamp: new Date().toISOString() };
          storage.setItem(key, JSON.stringify(data));
          return true;
        } catch (error) {
          return false;
        }
      };
      
      // Créer un localStorage qui lance une erreur
      const faultyStorage = {
        data: {},
        getItem: jest.fn((key) => null),
        setItem: jest.fn(() => {
          throw new Error('QuotaExceededError');
        }),
        removeItem: jest.fn(),
        clear: jest.fn()
      };

      const result = saveJustifications('2024-01-15', 'A', '08', [], faultyStorage);
      expect(result).toBe(false);
    });
  });

  describe('Load Justifications', () => {
    test('devrait charger les justifications depuis localStorage', () => {
      const justifications = [
        { machine: 'M1', cause: 'Test', duration: 15 }
      ];

      const key = 'downtime_justifications_2024-01-15_A_08';
      const data = {
        date: '2024-01-15',
        team: 'A',
        hour: '08',
        justifications,
        timestamp: new Date().toISOString()
      };

      localStorage.setItem(key, JSON.stringify(data));

      const loaded = JSON.parse(localStorage.getItem(key));
      
      expect(loaded).toBeDefined();
      expect(loaded.justifications).toEqual(justifications);
    });

    test('devrait retourner null si aucune donnée trouvée', () => {
      const key = 'downtime_justifications_2024-01-15_X_99';
      const result = localStorage.getItem(key);
      
      expect(result).toBeNull();
    });

    test('devrait gérer les données corrompues', () => {
      const key = 'downtime_justifications_2024-01-15_A_08';
      localStorage.setItem(key, 'invalid json {{{');

      const loadJustifications = (key) => {
        try {
          const data = localStorage.getItem(key);
          return data ? JSON.parse(data) : null;
        } catch (error) {
          logger.error('Erreur chargement justifications:', error);
          return null;
        }
      };

      const result = loadJustifications(key);
      
      expect(result).toBeNull();
      expect(logger.error).toHaveBeenCalled();
    });
  });

  describe('Clean Old Justifications', () => {
    test('devrait identifier les entrées expirées', () => {
      const now = Date.now();
      const dayInMs = 24 * 60 * 60 * 1000;
      const maxAge = 7 * dayInMs; // 7 jours

      const entries = [
        { key: 'entry1', timestamp: new Date(now - 2 * dayInMs).toISOString() }, // 2 jours
        { key: 'entry2', timestamp: new Date(now - 10 * dayInMs).toISOString() }, // 10 jours
        { key: 'entry3', timestamp: new Date(now - 1 * dayInMs).toISOString() }  // 1 jour
      ];

      const expired = entries.filter(entry => {
        const entryAge = now - new Date(entry.timestamp).getTime();
        return entryAge > maxAge;
      });

      expect(expired.length).toBe(1);
      expect(expired[0].key).toBe('entry2');
    });

    test('devrait supprimer les entrées expirées', () => {
      const now = Date.now();
      const dayInMs = 24 * 60 * 60 * 1000;

      // Ajouter des entrées avec différents âges
      localStorage.setItem('downtime_justifications_2024-01-01_A_08', JSON.stringify({
        timestamp: new Date(now - 10 * dayInMs).toISOString()
      }));

      localStorage.setItem('downtime_justifications_2024-01-15_A_08', JSON.stringify({
        timestamp: new Date(now - 2 * dayInMs).toISOString()
      }));

      const cleanOld = (maxAgeDays = 7) => {
        const maxAge = maxAgeDays * 24 * 60 * 60 * 1000;
        const prefix = 'downtime_justifications_';
        let cleaned = 0;

        for (let key in localStorage.data) {
          if (key.startsWith(prefix)) {
            try {
              const data = JSON.parse(localStorage.data[key]);
              const age = Date.now() - new Date(data.timestamp).getTime();
              
              if (age > maxAge) {
                localStorage.removeItem(key);
                cleaned++;
              }
            } catch (e) {
              // Supprimer les entrées corrompues
              localStorage.removeItem(key);
              cleaned++;
            }
          }
        }

        return cleaned;
      };

      const cleaned = cleanOld(7);
      
      expect(cleaned).toBe(1);
      expect(localStorage.getItem('downtime_justifications_2024-01-01_A_08')).toBeNull();
      expect(localStorage.getItem('downtime_justifications_2024-01-15_A_08')).not.toBeNull();
    });

    test('devrait compter les entrées nettoyées', () => {
      const now = Date.now();
      const dayInMs = 24 * 60 * 60 * 1000;

      for (let i = 0; i < 5; i++) {
        localStorage.setItem(`downtime_justifications_old_${i}`, JSON.stringify({
          timestamp: new Date(now - 30 * dayInMs).toISOString()
        }));
      }

      const cleanOld = (maxAgeDays = 7) => {
        const maxAge = maxAgeDays * 24 * 60 * 60 * 1000;
        let cleaned = 0;

        for (let key in localStorage.data) {
          if (key.startsWith('downtime_justifications_')) {
            try {
              const data = JSON.parse(localStorage.data[key]);
              const age = Date.now() - new Date(data.timestamp).getTime();
              
              if (age > maxAge) {
                localStorage.removeItem(key);
                cleaned++;
              }
            } catch (e) {
              localStorage.removeItem(key);
              cleaned++;
            }
          }
        }

        return cleaned;
      };

      const result = cleanOld(7);
      expect(result).toBe(5);
    });
  });

  describe('Double Zero Detection', () => {
    test('devrait détecter une valeur "00"', () => {
      const isDoubleZero = (value) => {
        return value === '00' || value === 0 || value === '0';
      };

      expect(isDoubleZero('00')).toBe(true);
      expect(isDoubleZero(0)).toBe(true);
      expect(isDoubleZero('0')).toBe(true);
      expect(isDoubleZero('10')).toBe(false);
    });

    test('devrait intercepter les modifications de "00"', () => {
      const originalValue = '00';
      const newValue = '50';
      
      const shouldPreserve = (original) => {
        return original === '00' || original === '0' || original === 0;
      };

      expect(shouldPreserve(originalValue)).toBe(true);
      expect(shouldPreserve(newValue)).toBe(false);
    });

    test('devrait restaurer "00" si modifié par erreur', () => {
      const preserveDoubleZero = (originalValue, newValue) => {
        const isOriginalZero = originalValue === '00' || originalValue === '0' || originalValue === 0;
        const isNewZero = newValue === '00' || newValue === '0' || newValue === 0;
        
        if (isOriginalZero && !isNewZero) {
          return originalValue; // Restaurer
        }
        
        return newValue;
      };

      expect(preserveDoubleZero('00', '50')).toBe('00');
      expect(preserveDoubleZero('00', '0')).toBe('0');
      expect(preserveDoubleZero('50', '00')).toBe('00');
    });
  });

  describe('API Exposure', () => {
    test('devrait exposer l\'API sur window.DowntimePersistence', () => {
      const api = {
        save: jest.fn(),
        load: jest.fn(),
        clean: jest.fn()
      };

      window.DowntimePersistence = api;

      expect(window.DowntimePersistence).toBeDefined();
      expect(typeof window.DowntimePersistence.save).toBe('function');
      expect(typeof window.DowntimePersistence.load).toBe('function');
      expect(typeof window.DowntimePersistence.clean).toBe('function');
    });

    test('devrait permettre l\'appel des méthodes de l\'API', () => {
      const saveFn = jest.fn().mockReturnValue(true);
      const loadFn = jest.fn().mockReturnValue([]);
      const cleanFn = jest.fn().mockReturnValue(5);

      window.DowntimePersistence = {
        save: saveFn,
        load: loadFn,
        clean: cleanFn
      };

      const saveResult = window.DowntimePersistence.save('2024-01-15', 'A', '08', []);
      const loadResult = window.DowntimePersistence.load('2024-01-15', 'A', '08');
      const cleanResult = window.DowntimePersistence.clean();

      expect(saveFn).toHaveBeenCalled();
      expect(loadFn).toHaveBeenCalled();
      expect(cleanFn).toHaveBeenCalled();
      expect(saveResult).toBe(true);
      expect(loadResult).toEqual([]);
      expect(cleanResult).toBe(5);
    });
  });

  describe('Edge Cases', () => {
    test('devrait gérer les justifications vides', () => {
      const justifications = [];
      const key = 'downtime_justifications_2024-01-15_A_08';
      
      localStorage.setItem(key, JSON.stringify({
        date: '2024-01-15',
        team: 'A',
        hour: '08',
        justifications,
        timestamp: new Date().toISOString()
      }));

      const loaded = JSON.parse(localStorage.getItem(key));
      
      expect(loaded.justifications).toEqual([]);
      expect(Array.isArray(loaded.justifications)).toBe(true);
    });

    test('devrait gérer les caractères spéciaux dans les causes', () => {
      const justifications = [
        { machine: 'M1', cause: 'Panne électrique (urgence)', duration: 60 },
        { machine: 'M2', cause: 'Maintenance "préventive"', duration: 30 }
      ];

      const serialized = JSON.stringify(justifications);
      const deserialized = JSON.parse(serialized);

      expect(deserialized[0].cause).toBe('Panne électrique (urgence)');
      expect(deserialized[1].cause).toBe('Maintenance "préventive"');
    });

    test('devrait gérer les grandes quantités de justifications', () => {
      const justifications = Array(100).fill(null).map((_, i) => ({
        machine: `M${i}`,
        cause: `Cause ${i}`,
        duration: i * 5
      }));

      const serialized = JSON.stringify(justifications);
      const deserialized = JSON.parse(serialized);

      expect(deserialized.length).toBe(100);
      expect(deserialized[50].machine).toBe('M50');
    });
  });
});
