module.exports = [
  require('@eslint/js').configs.recommended,
  require('eslint-plugin-@typescript-eslint').configs.recommended,
  {
    rules: {
      '@typescript-eslint/no-unused-vars': ['error', { 'varsIgnorePattern': '^_' }]
    }
  }
];
