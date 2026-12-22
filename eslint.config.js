/* eslint-env node */
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');

// Size limits: Code Style Guild. Never loosen them to make a change pass.
const SIZE = { skipBlankLines: true, skipComments: true };

module.exports = defineConfig([
  expoConfig,
  {
    ignores: ['dist/*', 'coverage/*'],
  },
  {
    rules: {
      'react/display-name': 'off',
      'react-hooks/exhaustive-deps': 'off',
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
]);
