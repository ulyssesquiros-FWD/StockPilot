module.exports = {
  testEnvironment: 'node',
  setupFiles: ['<rootDir>/src/tests/setupEnv.js'],
  testMatch: ['<rootDir>/src/tests/**/*.test.js'],
  clearMocks: true,
  verbose: false
};
