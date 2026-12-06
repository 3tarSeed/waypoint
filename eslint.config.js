// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');

module.exports = defineConfig([
  expoConfig,
  {
    ignores: ['dist/*', '**/dist/**', 'ios/**', 'android/**', 'coverage/**'],
  },
  {
    // Supabase Edge Functions run on Deno, which loads packages from npm:, jsr: and https: addresses
    // that the Node import resolver can't follow. Everything else in these files is still linted.
    files: ['supabase/functions/**'],
    rules: {
      'import/no-unresolved': ['error', { ignore: ['^npm:', '^jsr:', '^https?://'] }],
    },
  },
]);
