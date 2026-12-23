const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');
const prettierConfig = require('eslint-config-prettier');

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
  // These predate the rule; each leaves the list when it is fixed. The brackets are
  // escaped because a bare [id] is a glob character class.
  {
    files: [
      'app/shopping-list/index.tsx',
      'app/markets/index.tsx',
      'app/pantry-items/index.tsx',
      'app/categories/index.tsx',
      'app/shopping-list/shop-now/\\[id\\]/index.tsx',
    ],
    rules: {
      'react-hooks/exhaustive-deps': 'off',
    },
  },
]);
