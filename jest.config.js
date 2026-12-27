const coverageThreshold = require('./coverage-thresholds.json');

module.exports = {
  preset: 'jest-expo',
  // Loads the JavaScript parts of react-native-reanimated, which have no native side in Jest.
  resolver: 'react-native-reanimated/jest/resolver.js',
  // Imports start at the project root, as `paths` in tsconfig.json.
  modulePaths: ['<rootDir>'],
  setupFiles: ['<rootDir>/jest.setup.js'],
  setupFilesAfterEnv: ['<rootDir>/jest.setup-after-env.js'],
  testPathIgnorePatterns: ['/node_modules/', '/android/', '/ios/', '/dist/', '/.expo/'],
  collectCoverageFrom: [
    '{app,components,services,utils}/**/*.{ts,tsx}',
    '!**/*.{test,spec}.{ts,tsx}',
    // UI, not /lib (guilds/stack/build.md, "Folders").
    '!utils/toastConfig.tsx',
  ],
  coverageReporters: ['text-summary', 'lcov', 'json-summary'],
  coverageThreshold,
};
