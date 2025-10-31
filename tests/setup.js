/**
 * Setup Jest - Configuration globale pour tous les tests
 * Phase 5 - Tests & Optimisation v3.4.0
 */

// Simuler les APIs navigateur manquantes
global.fetch = jest.fn();
global.localStorage = {
  getItem: jest.fn(),
  setItem: jest.fn(),
  removeItem: jest.fn(),
  clear: jest.fn()
};

global.sessionStorage = {
  getItem: jest.fn(),
  setItem: jest.fn(),
  removeItem: jest.fn(),
  clear: jest.fn()
};

// Mock console pour tests propres (optionnel)
global.console = {
  ...console,
  log: jest.fn(),
  debug: jest.fn(),
  info: jest.fn(),
  warn: jest.fn(),
  error: jest.fn()
};

// Timeout global pour tests asynchrones
jest.setTimeout(10000);
