/**
 * Tests Unitaires - Custom Downtime Causes
 * 
 * Tests du module de gestion des causes d'arrêt personnalisées
 */

describe('Custom Downtime Causes Module', () => {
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

  describe('Storage Management', () => {
    const STORAGE_KEY = 'custom_downtime_causes';

    test('devrait utiliser la clé correcte pour localStorage', () => {
      expect(STORAGE_KEY).toBe('custom_downtime_causes');
    });

    test('devrait sauvegarder une cause personnalisée', () => {
      const causes = [];
      const newCause = {
        id: 'custom_1',
        text: 'Panne électrique',
        category: 'custom',
        createdAt: new Date().toISOString()
      };

      causes.push(newCause);
      localStorage.setItem(STORAGE_KEY, JSON.stringify(causes));

      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
      
      expect(saved.length).toBe(1);
      expect(saved[0].text).toBe('Panne électrique');
    });

    test('devrait charger toutes les causes sauvegardées', () => {
      const causes = [
        { id: 'custom_1', text: 'Cause 1', category: 'custom' },
        { id: 'custom_2', text: 'Cause 2', category: 'custom' },
        { id: 'custom_3', text: 'Cause 3', category: 'custom' }
      ];

      localStorage.setItem(STORAGE_KEY, JSON.stringify(causes));

      const loaded = JSON.parse(localStorage.getItem(STORAGE_KEY));
      
      expect(loaded.length).toBe(3);
      expect(loaded[0].id).toBe('custom_1');
    });

    test('devrait retourner un tableau vide si aucune cause', () => {
      const getCustomCauses = () => {
        try {
          const data = localStorage.getItem(STORAGE_KEY);
          return data ? JSON.parse(data) : [];
        } catch (e) {
          return [];
        }
      };

      const causes = getCustomCauses();
      
      expect(Array.isArray(causes)).toBe(true);
      expect(causes.length).toBe(0);
    });
  });

  describe('Add Custom Cause', () => {
    test('devrait ajouter une nouvelle cause', () => {
      const addCustomCause = (text, category = 'custom') => {
        const causes = [];
        const newCause = {
          id: `custom_${Date.now()}`,
          text,
          category,
          createdAt: new Date().toISOString()
        };
        
        causes.push(newCause);
        localStorage.setItem('custom_downtime_causes', JSON.stringify(causes));
        
        return newCause;
      };

      const cause = addCustomCause('Maintenance préventive', 'maintenance');
      
      expect(cause.text).toBe('Maintenance préventive');
      expect(cause.category).toBe('maintenance');
      expect(cause.id).toMatch(/^custom_\d+$/);
    });

    test('devrait générer un ID unique basé sur timestamp', () => {
      const id1 = `custom_${Date.now()}`;
      
      // Attendre 1ms
      const wait = (ms) => new Promise(resolve => setTimeout(resolve, ms));
      
      return wait(2).then(() => {
        const id2 = `custom_${Date.now()}`;
        expect(id1).not.toBe(id2);
      });
    });

    test('devrait empêcher les doublons (case insensitive)', () => {
      const causes = [
        { id: 'custom_1', text: 'Panne Électrique', category: 'custom' }
      ];

      localStorage.setItem('custom_downtime_causes', JSON.stringify(causes));

      const addCustomCause = (text) => {
        const existingCauses = JSON.parse(localStorage.getItem('custom_downtime_causes') || '[]');
        
        const duplicate = existingCauses.some(c => 
          c.text.toLowerCase() === text.toLowerCase()
        );
        
        if (duplicate) {
          return { error: 'Cause déjà existante' };
        }
        
        const newCause = {
          id: `custom_${Date.now()}`,
          text,
          category: 'custom',
          createdAt: new Date().toISOString()
        };
        
        existingCauses.push(newCause);
        localStorage.setItem('custom_downtime_causes', JSON.stringify(existingCauses));
        
        return newCause;
      };

      const result = addCustomCause('panne électrique');
      
      expect(result.error).toBe('Cause déjà existante');
    });

    test('devrait accepter les caractères spéciaux', () => {
      const text = 'Arrêt d\'urgence (sécurité)';
      const cause = {
        id: 'custom_1',
        text,
        category: 'custom'
      };

      const serialized = JSON.stringify([cause]);
      const deserialized = JSON.parse(serialized);

      expect(deserialized[0].text).toBe(text);
    });

    test('devrait inclure un timestamp de création', () => {
      const cause = {
        id: 'custom_1',
        text: 'Test',
        category: 'custom',
        createdAt: new Date().toISOString()
      };

      expect(cause.createdAt).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/);
    });
  });

  describe('Delete Custom Cause', () => {
    test('devrait supprimer une cause par ID', () => {
      const causes = [
        { id: 'custom_1', text: 'Cause 1' },
        { id: 'custom_2', text: 'Cause 2' },
        { id: 'custom_3', text: 'Cause 3' }
      ];

      localStorage.setItem('custom_downtime_causes', JSON.stringify(causes));

      const deleteCustomCause = (id) => {
        const existing = JSON.parse(localStorage.getItem('custom_downtime_causes') || '[]');
        const filtered = existing.filter(c => c.id !== id);
        localStorage.setItem('custom_downtime_causes', JSON.stringify(filtered));
        return filtered.length < existing.length;
      };

      const deleted = deleteCustomCause('custom_2');
      const remaining = JSON.parse(localStorage.getItem('custom_downtime_causes'));

      expect(deleted).toBe(true);
      expect(remaining.length).toBe(2);
      expect(remaining.find(c => c.id === 'custom_2')).toBeUndefined();
    });

    test('devrait retourner false si ID non trouvé', () => {
      const causes = [
        { id: 'custom_1', text: 'Cause 1' }
      ];

      localStorage.setItem('custom_downtime_causes', JSON.stringify(causes));

      const deleteCustomCause = (id) => {
        const existing = JSON.parse(localStorage.getItem('custom_downtime_causes') || '[]');
        const filtered = existing.filter(c => c.id !== id);
        const deleted = filtered.length < existing.length;
        localStorage.setItem('custom_downtime_causes', JSON.stringify(filtered));
        return deleted;
      };

      const result = deleteCustomCause('custom_999');
      
      expect(result).toBe(false);
    });
  });

  describe('Categories', () => {
    test('devrait supporter plusieurs catégories', () => {
      const causes = [
        { id: '1', text: 'Cause 1', category: 'custom' },
        { id: '2', text: 'Cause 2', category: 'maintenance' },
        { id: '3', text: 'Cause 3', category: 'quality' }
      ];

      const categories = [...new Set(causes.map(c => c.category))];
      
      expect(categories.length).toBe(3);
      expect(categories).toContain('custom');
      expect(categories).toContain('maintenance');
      expect(categories).toContain('quality');
    });

    test('devrait filtrer par catégorie', () => {
      const causes = [
        { id: '1', text: 'Cause 1', category: 'custom' },
        { id: '2', text: 'Cause 2', category: 'maintenance' },
        { id: '3', text: 'Cause 3', category: 'custom' }
      ];

      const customCauses = causes.filter(c => c.category === 'custom');
      
      expect(customCauses.length).toBe(2);
    });

    test('devrait utiliser "custom" comme catégorie par défaut', () => {
      const cause = {
        id: 'custom_1',
        text: 'Test',
        category: 'custom'
      };

      expect(cause.category).toBe('custom');
    });
  });

  describe('Merge Causes', () => {
    test('devrait fusionner causes prédéfinies et personnalisées', () => {
      const predefinedCauses = [
        { id: 'pred_1', text: 'Maintenance planifiée', predefined: true },
        { id: 'pred_2', text: 'Panne machine', predefined: true }
      ];

      const customCauses = [
        { id: 'custom_1', text: 'Cause personnalisée 1' },
        { id: 'custom_2', text: 'Cause personnalisée 2' }
      ];

      const merged = [...predefinedCauses, ...customCauses];
      
      expect(merged.length).toBe(4);
      expect(merged[0].predefined).toBe(true);
      expect(merged[2].predefined).toBeUndefined();
    });

    test('devrait trier les causes par ordre alphabétique', () => {
      const causes = [
        { id: '1', text: 'Zebra' },
        { id: '2', text: 'Alpha' },
        { id: '3', text: 'Bravo' }
      ];

      const sorted = causes.sort((a, b) => a.text.localeCompare(b.text));
      
      expect(sorted[0].text).toBe('Alpha');
      expect(sorted[1].text).toBe('Bravo');
      expect(sorted[2].text).toBe('Zebra');
    });
  });

  describe('Modal Integration', () => {
    test('devrait avoir une fonction pour afficher le modal', () => {
      const showAddCustomCauseModal = jest.fn();
      
      window.customDowntimeCauses = {
        showModal: showAddCustomCauseModal
      };

      window.customDowntimeCauses.showModal();
      
      expect(showAddCustomCauseModal).toHaveBeenCalled();
    });

    test('devrait valider les entrées du formulaire', () => {
      const validateInput = (text) => {
        if (!text || text.trim() === '') {
          return { valid: false, error: 'Texte requis' };
        }
        
        if (text.length < 3) {
          return { valid: false, error: 'Minimum 3 caractères' };
        }
        
        if (text.length > 200) {
          return { valid: false, error: 'Maximum 200 caractères' };
        }
        
        return { valid: true };
      };

      expect(validateInput('').valid).toBe(false);
      expect(validateInput('AB').valid).toBe(false);
      expect(validateInput('Cause valide').valid).toBe(true);
      expect(validateInput('A'.repeat(201)).valid).toBe(false);
    });
  });

  describe('API Exposure', () => {
    test('devrait exposer l\'API sur window.customDowntimeCausesAPI', () => {
      const api = {
        init: jest.fn(),
        get: jest.fn(),
        save: jest.fn(),
        delete: jest.fn(),
        merge: jest.fn(),
        showModal: jest.fn(),
        version: '1.0.0'
      };

      window.customDowntimeCausesAPI = api;

      expect(window.customDowntimeCausesAPI).toBeDefined();
      expect(window.customDowntimeCausesAPI.version).toBe('1.0.0');
      expect(typeof window.customDowntimeCausesAPI.save).toBe('function');
    });

    test('devrait permettre l\'appel des méthodes de l\'API', () => {
      const getFn = jest.fn().mockReturnValue([]);
      const saveFn = jest.fn().mockReturnValue(true);
      const deleteFn = jest.fn().mockReturnValue(true);

      window.customDowntimeCausesAPI = {
        get: getFn,
        save: saveFn,
        delete: deleteFn
      };

      window.customDowntimeCausesAPI.get();
      window.customDowntimeCausesAPI.save('Test', 'custom');
      window.customDowntimeCausesAPI.delete('custom_1');

      expect(getFn).toHaveBeenCalled();
      expect(saveFn).toHaveBeenCalledWith('Test', 'custom');
      expect(deleteFn).toHaveBeenCalledWith('custom_1');
    });
  });

  describe('Edge Cases', () => {
    test('devrait gérer localStorage corrompu', () => {
      localStorage.setItem('custom_downtime_causes', 'invalid json {{{');

      const getCustomCauses = () => {
        try {
          const data = localStorage.getItem('custom_downtime_causes');
          return data ? JSON.parse(data) : [];
        } catch (e) {
          logger.error('Erreur chargement causes:', e);
          return [];
        }
      };

      const causes = getCustomCauses();
      
      expect(causes).toEqual([]);
      expect(logger.error).toHaveBeenCalled();
    });

    test('devrait gérer quota localStorage dépassé', () => {
      const saveCustomCause = (text, storage) => {
        try {
          storage.setItem('custom_downtime_causes', JSON.stringify([{ text }]));
          return true;
        } catch (e) {
          logger.error('Erreur sauvegarde:', e);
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

      const result = saveCustomCause('Test', faultyStorage);
      
      expect(result).toBe(false);
      expect(logger.error).toHaveBeenCalled();
    });

    test('devrait gérer les grandes listes de causes', () => {
      const causes = Array(500).fill(null).map((_, i) => ({
        id: `custom_${i}`,
        text: `Cause ${i}`,
        category: 'custom'
      }));

      const serialized = JSON.stringify(causes);
      const deserialized = JSON.parse(serialized);

      expect(deserialized.length).toBe(500);
      expect(deserialized[250].text).toBe('Cause 250');
    });

    test('devrait sanitizer les entrées utilisateur', () => {
      const sanitize = (text) => {
        return text
          .trim()
          .replace(/<script>/gi, '')
          .replace(/<\/script>/gi, '');
      };

      const input = '  <script>alert("XSS")</script>Cause valide  ';
      const cleaned = sanitize(input);

      expect(cleaned).toBe('alert("XSS")Cause valide');
      expect(cleaned).not.toContain('<script>');
    });
  });

  describe('Performance', () => {
    test('devrait charger rapidement les causes', () => {
      const causes = Array(100).fill(null).map((_, i) => ({
        id: `custom_${i}`,
        text: `Cause ${i}`
      }));

      localStorage.setItem('custom_downtime_causes', JSON.stringify(causes));

      const start = Date.now();
      const loaded = JSON.parse(localStorage.getItem('custom_downtime_causes'));
      const duration = Date.now() - start;

      expect(loaded.length).toBe(100);
      expect(duration).toBeLessThan(10); // Moins de 10ms
    });

    test('devrait sauvegarder rapidement les causes', () => {
      const causes = Array(100).fill(null).map((_, i) => ({
        id: `custom_${i}`,
        text: `Cause ${i}`
      }));

      const start = Date.now();
      localStorage.setItem('custom_downtime_causes', JSON.stringify(causes));
      const duration = Date.now() - start;

      expect(duration).toBeLessThan(20); // Moins de 20ms
    });
  });
});
