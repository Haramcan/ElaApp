// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');

module.exports = defineConfig([
  expoConfig,
  {
    ignores: ['dist/*', '2512/**'],
  },
  {
    rules: {
      // TypeScript already validates imports; this rule misreads re-exported enums
      'import/namespace': 'off',
    },
  },
]);
