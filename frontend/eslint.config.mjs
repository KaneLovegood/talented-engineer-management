import js from '@eslint/js';
import globals from 'globals';
import tseslint from 'typescript-eslint';
import nextVitals from 'eslint-config-next/core-web-vitals';
import prettier from 'eslint-config-prettier';

import importPlugin from 'eslint-plugin-import';
import unusedImports from 'eslint-plugin-unused-imports';
import simpleImportSort from 'eslint-plugin-simple-import-sort';
import tailwind from 'eslint-plugin-tailwindcss';

export default tseslint.config(
  {
    ignores: [
      '.next',
      '.next/**',
      '.next*/**',
      'node_modules',
      'node_modules/**',
      'dist',
      'dist/**',
      'coverage/**',
      'public/**',
      '*.config.js',
      '*.config.mjs',
      '*.config.ts',
      '.storybook/**',
      'src/stories/**',
    ],
  },

  js.configs.recommended,

  ...tseslint.configs.recommended,

  ...nextVitals,

  prettier,

  {
    languageOptions: {
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
      globals: {
        ...globals.browser,
        ...globals.node,
      },
    },

    settings: {
      tailwindcss: {
        cssConfigPath: 'src/app/globals.css',
      },
    },

    plugins: {
      import: importPlugin,
      'unused-imports': unusedImports,
      'simple-import-sort': simpleImportSort,
      tailwindcss: tailwind,
    },

    rules: {
      /*
      |--------------------------------------------------------------------------
      | General
      |--------------------------------------------------------------------------
      */

      'no-console': [
        'warn',
        {
          allow: ['warn', 'error'],
        },
      ],

      'no-debugger': 'error',

      'no-alert': 'error',

      'no-var': 'error',

      'prefer-const': 'error',

      'object-shorthand': 'error',

      'prefer-template': 'error',

      eqeqeq: ['error', 'always'],

      curly: ['error', 'all'],

      'no-eval': 'error',

      'no-implied-eval': 'error',

      'no-duplicate-imports': 'error',

      'no-return-await': 'error',

      'no-unneeded-ternary': 'error',

      'no-useless-concat': 'error',

      'no-useless-return': 'error',

      'no-useless-computed-key': 'error',

      'no-nested-ternary': 'warn',

      'no-lonely-if': 'error',

      'no-empty': [
        'error',
        {
          allowEmptyCatch: true,
        },
      ],

      /*
      |--------------------------------------------------------------------------
      | Typescript
      |--------------------------------------------------------------------------
      */

      '@typescript-eslint/no-explicit-any': 'warn',

      '@typescript-eslint/no-unused-vars': 'off',

      '@typescript-eslint/no-empty-object-type': 'warn',

      '@typescript-eslint/ban-ts-comment': 'warn',

      '@typescript-eslint/no-non-null-assertion': 'warn',

      '@typescript-eslint/consistent-type-imports': [
        'error',
        {
          prefer: 'type-imports',
        },
      ],

      '@typescript-eslint/consistent-type-definitions': ['error', 'interface'],

      '@typescript-eslint/no-inferrable-types': 'error',

      '@typescript-eslint/array-type': [
        'error',
        {
          default: 'array-simple',
        },
      ],

      '@typescript-eslint/prefer-nullish-coalescing': 'warn',

      '@typescript-eslint/prefer-optional-chain': 'warn',

      /*
      |--------------------------------------------------------------------------
      | Imports
      |--------------------------------------------------------------------------
      */

      'unused-imports/no-unused-imports': 'error',

      'unused-imports/no-unused-vars': [
        'warn',
        {
          vars: 'all',
          varsIgnorePattern: '^_',
          args: 'after-used',
          argsIgnorePattern: '^_',
        },
      ],

      'simple-import-sort/imports': 'error',

      'simple-import-sort/exports': 'error',

      'import/first': 'error',

      'import/newline-after-import': 'error',

      'import/no-duplicates': 'error',

      /*
      |--------------------------------------------------------------------------
      | Tailwind
      |--------------------------------------------------------------------------
      */

      'tailwindcss/classnames-order': 'off',

      'tailwindcss/no-custom-classname': 'off',

      /*
      |--------------------------------------------------------------------------
      | React
      |--------------------------------------------------------------------------
      */

      'react-hooks/rules-of-hooks': 'error',

      'react-hooks/exhaustive-deps': 'warn',

      'react-hooks/set-state-in-effect': 'warn',

      'react-hooks/static-components': 'warn',

      'react-hooks/purity': 'warn',

      'react-hooks/refs': 'warn',

      'react-hooks/incompatible-library': 'warn',

      'react-hooks/preserve-manual-memoization': 'warn',

      'react/no-unescaped-entities': 'warn',
    },
  },
);
