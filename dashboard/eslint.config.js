import js from '@eslint/js';
import eslintConfigPrettier from 'eslint-config-prettier';
import pluginVue from 'eslint-plugin-vue';
import globals from 'globals';
import { defineConfigWithVueTs, vueTsConfigs } from '@vue/eslint-config-typescript';

export default defineConfigWithVueTs(
  {
    // The two declaration files are written by Nuxt UI's build plugin.
    ignores: ['dist/**', 'node_modules/**', 'public/**', 'tests/fixtures/**', 'auto-imports.d.ts', 'components.d.ts']
  },
  js.configs.recommended,
  pluginVue.configs['flat/essential'],
  vueTsConfigs.recommended,
  {
    languageOptions: {
      globals: globals.browser
    },
    rules: {
      // A chain of branches is written as a lookup table, or as predicates joined with every or
      // some; early returns only stop invalid input at the top of a function.
      complexity: ['error', 5],
      // A value that may be missing is checked, not asserted present with `!`.
      '@typescript-eslint/no-non-null-assertion': 'error',
      // Pages are built from Nuxt UI and Tailwind: a table, a select or a button is the Nuxt UI one.
      'vue/no-restricted-html-elements': [
        'error',
        { element: ['table', 'thead', 'tbody', 'tr', 'th', 'td'], message: 'Use UTable.' },
        { element: ['select', 'option'], message: 'Use USelect or USelectMenu.' },
        { element: ['button'], message: 'Use UButton.' }
      ],
      // Every request goes through src/service/request.ts.
      'no-restricted-imports': [
        'error',
        { paths: [{ name: 'axios', message: 'Send requests through @/service/request.' }] }
      ]
    }
  },
  {
    files: ['src/service/request.ts', 'src/service/error.ts'],
    rules: { 'no-restricted-imports': 'off' }
  },
  {
    files: ['scripts/**/*.mjs', '*.config.{js,ts}'],
    languageOptions: { globals: globals.node }
  },
  eslintConfigPrettier
);
