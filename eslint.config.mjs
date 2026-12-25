import parser from '@typescript-eslint/parser';
import noBrittleSelectors from './scripts/eslint/no-brittle-playwright-selectors.mjs';

export default [
  {
    files: ['apps/blocks/e2e/**/*.ts', 'apps/blocks/e2e-live/**/*.ts'],
    languageOptions: { parser },
    plugins: {
      'constructive-playwright': {
        rules: { 'no-brittle-selectors': noBrittleSelectors },
      },
    },
    rules: {
      'constructive-playwright/no-brittle-selectors': 'warn',
    },
  },
];
