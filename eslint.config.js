const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');
const prettierConfig = require('eslint-config-prettier');
const asyncTesting = require('./scripts/eslint-async-testing');

// Size limits: Code Style Guild. Never loosen them to make a change pass.
const SIZE = { skipBlankLines: true, skipComments: true };

module.exports = defineConfig([
  expoConfig,
  // Turns off any preset rule that would conflict with Prettier.
  prettierConfig,
  {
    ignores: ['dist/*', 'coverage/*'],
  },
  {
    rules: {
      'react/display-name': 'off',
      'react-hooks/exhaustive-deps': 'error',
      'max-lines': ['error', { max: 300, ...SIZE }],
      'max-lines-per-function': ['error', { max: 50, ...SIZE }],
    },
  },
  {
    files: ['**/*.{test,spec}.{js,jsx,ts,tsx}', '**/__tests__/**'],
    rules: {
      'max-lines-per-function': 'off',
    },
  },
  {
    files: ['**/*.{test,spec}.{js,jsx,ts,tsx}', '**/__tests__/**', 'testing/**'],
    plugins: { local: { rules: { 'async-testing': asyncTesting } } },
    rules: { 'local/async-testing': 'error' },
  },
]);
