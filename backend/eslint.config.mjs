import js from "@eslint/js";
import globals from "globals";
import tseslint from "typescript-eslint";
import prettier from "eslint-config-prettier";

import importPlugin from "eslint-plugin-import";
import unusedImports from "eslint-plugin-unused-imports";
import simpleImportSort from "eslint-plugin-simple-import-sort";
import promise from "eslint-plugin-promise";
import security from "eslint-plugin-security";
import sonarjs from "eslint-plugin-sonarjs";
import unicorn from "eslint-plugin-unicorn";

export default tseslint.config(
  {
    ignores: [
      "dist/**",
      "coverage/**",
      "node_modules/**",
      "*.config.js",
      "*.config.mjs",
    ],
  },

  js.configs.recommended,

  ...tseslint.configs.recommended,

  prettier,

  {
    languageOptions: {
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
      globals: {
        ...globals.node,
        ...globals.jest,
      },
    },

    plugins: {
      import: importPlugin,
      promise,
      security,
      sonarjs,
      unicorn,
      "unused-imports": unusedImports,
      "simple-import-sort": simpleImportSort,
    },

    rules: {
      /*
      ======================================================
      General
      ======================================================
      */

      "no-console": [
        "warn",
        {
          allow: ["warn", "error"],
        },
      ],

      "no-debugger": "error",

      "no-alert": "error",

      "no-var": "error",

      "prefer-const": "error",

      "eqeqeq": [
        "error",
        "always",
      ],

      "curly": [
        "error",
        "all",
      ],

      "object-shorthand": "error",

      "prefer-template": "error",

      "no-eval": "error",

      "no-implied-eval": "error",

      "no-duplicate-imports": "error",

      "no-useless-return": "error",

      "no-return-await": "error",

      "no-lonely-if": "error",

      "no-nested-ternary": "warn",

      /*
      ======================================================
      Typescript
      ======================================================
      */

      "@typescript-eslint/no-explicit-any": "warn",

      "@typescript-eslint/no-unused-vars": "off",

      "@typescript-eslint/no-empty-object-type": "warn",

      "@typescript-eslint/no-non-null-assertion": "warn",

      "@typescript-eslint/ban-ts-comment": "warn",

      "@typescript-eslint/consistent-type-imports": [
        "error",
        {
          prefer: "type-imports",
        },
      ],

      "@typescript-eslint/consistent-type-definitions": [
        "error",
        "interface",
      ],

      "@typescript-eslint/no-inferrable-types": "error",

      "@typescript-eslint/prefer-nullish-coalescing": "warn",

      "@typescript-eslint/prefer-optional-chain": "error",

      "@typescript-eslint/array-type": [
        "error",
        {
          default: "array-simple",
        },
      ],

      /*
      ======================================================
      Imports
      ======================================================
      */

      "unused-imports/no-unused-imports": "error",

      "unused-imports/no-unused-vars": [
        "warn",
        {
          vars: "all",
          varsIgnorePattern: "^_",
          argsIgnorePattern: "^_",
        },
      ],

      "simple-import-sort/imports": "error",

      "simple-import-sort/exports": "error",

      "import/first": "error",

      "import/newline-after-import": "error",

      "import/no-duplicates": "error",

      /*
      ======================================================
      Promise
      ======================================================
      */

      "promise/always-return": "off",

      "promise/no-return-wrap": "error",

      "promise/param-names": "error",

      "promise/catch-or-return": "off",

      /*
      ======================================================
      Security
      ======================================================
      */

      "security/detect-object-injection": "off",

      "security/detect-non-literal-fs-filename": "warn",

      "security/detect-child-process": "warn",

      /*
      ======================================================
      Sonar
      ======================================================
      */

      "sonarjs/no-identical-functions": "warn",

      "sonarjs/no-duplicate-string": "off",

      "sonarjs/cognitive-complexity": [
        "warn",
        15,
      ],

      /*
      ======================================================
      Unicorn
      ======================================================
      */

      "unicorn/prefer-node-protocol": "error",

      "unicorn/prefer-array-find": "error",

      "unicorn/prefer-array-some": "error",

      "unicorn/no-array-reduce": "off",

      "unicorn/prefer-ternary": "off",
    },
  },
);
