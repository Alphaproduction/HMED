/**
 * Jest Configuration
 * 
 * Configuration for unit testing modules with Jest.
 * 
 * @see https://jestjs.io/docs/configuration
 */

module.exports = {
  // Test environment
  testEnvironment: 'jsdom',
  
  // Test file patterns
  testMatch: [
    '**/tests/**/*.test.js',
    '**/__tests__/**/*.js'
  ],
  
  // Coverage collection
  collectCoverageFrom: [
    'public/static/**/*.js',
    '!public/static/app.js', // Exclude monolithic app.js for now
    '!public/static/**/*.min.js'
  ],
  
  // Coverage thresholds
  coverageThreshold: {
    global: {
      branches: 80,
      functions: 80,
      lines: 80,
      statements: 80
    }
  },
  
  // Setup files
  setupFilesAfterEnv: ['<rootDir>/tests/setup.js'],
  
  // Module paths
  moduleDirectories: ['node_modules', 'public/static'],
  
  // Transform - Désactivé pour utiliser ES modules natifs
  transform: {},
  
  // Verbose output
  verbose: true,
  
  // Coverage directory
  coverageDirectory: 'coverage',
  
  // Coverage reporters
  coverageReporters: ['text', 'lcov', 'html']
};
