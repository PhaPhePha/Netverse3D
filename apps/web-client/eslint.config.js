// Cau hinh ESLint (flat config) cho web-client: rule co ban cua TypeScript va React Hooks
import js from '@eslint/js';
import globals from 'globals';
import reactHooks from 'eslint-plugin-react-hooks';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  // Bo qua thu muc build va file sinh tu dong cua PWA
  { ignores: ['dist', 'dev-dist', 'node_modules'] },
  {
    files: ['src/**/*.{ts,tsx}'],
    extends: [js.configs.recommended, ...tseslint.configs.recommended],
    languageOptions: {
      ecmaVersion: 2022,
      globals: globals.browser,
    },
    plugins: {
      'react-hooks': reactHooks,
    },
    rules: {
      // Chi bat 2 rule cot loi cua hooks: thu tu goi hook va mang phu thuoc cua effect
      'react-hooks/rules-of-hooks': 'error',
      'react-hooks/exhaustive-deps': 'warn',
    },
  },
);
