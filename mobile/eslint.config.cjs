const expo = require('eslint-config-expo/flat');
const prettier = require('eslint-config-prettier');
module.exports = [
  { ignores: ['.expo/**', 'android/**', 'ios/**', 'dist/**', 'coverage/**', 'expo-env.d.ts'] },
  ...expo,
  { files: ['**/*.ts', '**/*.tsx'], rules: { '@typescript-eslint/no-explicit-any': 'error' } },
  prettier,
];
