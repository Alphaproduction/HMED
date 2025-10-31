/**
 * Configuration Jest pour Tests Unitaires & Intégration
 * Phase 5 - Tests & Optimisation v3.4.0
 */

export default {
  // Environnement de test (jsdom pour simuler le navigateur)
  testEnvironment: 'jsdom',
  
  // Extensions de fichiers à traiter
  moduleFileExtensions: ['js', 'jsx', 'mjs'],
  
  // Pattern de recherche des tests
  testMatch: [
    '**/tests/unit/**/*.test.js',
    '**/tests/integration/**/*.test.js'
  ],
  
  // Transformation des modules ES6
  transform: {
    '^.+\\.m?js$': 'babel-jest'
  },
  
  // Modules à ne pas transformer
  transformIgnorePatterns: [
    'node_modules/(?!(hono)/)'
  ],
  
  // Configuration de couverture
  collectCoverageFrom: [
    'public/static/core/**/*.js',
    'public/static/modules/bootstrap/**/*.js',
    '!**/*.test.js',
    '!**/node_modules/**'
  ],
  
  // Seuils de couverture
  coverageThreshold: {
    global: {
      branches: 60,
      functions: 60,
      lines: 60,
      statements: 60
    }
  },
  
  // Répertoire de sortie de la couverture
  coverageDirectory: 'coverage',
  
  // Format des rapports
  coverageReporters: ['text', 'lcov', 'html'],
  
  // Setup files
  setupFilesAfterEnv: ['<rootDir>/tests/setup.js'],
  
  // Verbose pour logs détaillés
  verbose: true,
  
  // Timeout par test (10 secondes)
  testTimeout: 10000
};
