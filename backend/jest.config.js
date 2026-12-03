module.exports = {
  testEnvironment: 'node',
  setupFiles: ['<rootDir>/src/tests/setupEnv.js'],
  testMatch: ['<rootDir>/src/tests/**/*.test.js'],
  testTimeout: 30000,
  clearMocks: true,
  verbose: false
};
