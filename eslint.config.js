import js from '@eslint/js';
import globals from 'globals';

const LOCAL_HOST = String.raw`(localhost|127\.0\.0\.1|\[::1\])`;
const LOCAL_ORIGIN_MESSAGE =
  'Open a path such as /editor.html. Playwright resolves it against the base address of the run.';

export default [
  { ignores: ['public/vendor/', 'dist/', '.pglite/', '.worktrees/'] },
  js.configs.recommended,
  {
    rules: { 'no-unused-vars': ['error', { ignoreRestSiblings: true }] },
  },
  {
    rules: { 'max-len': ['error', { code: Infinity, comments: 120, ignoreUrls: true }] },
  },
  {
    files: ['public/js/**/*.js'],
    languageOptions: { globals: { ...globals.browser, htmlToImage: 'readonly' } },
  },
  { files: ['public/js/analytics.js'], languageOptions: { sourceType: 'script' } },
  {
    files: ['scripts/**/*.js', 'tests/**/*.js', 'server/**/*.js', 'api/**/*.js', '*.config.js'],
    languageOptions: { globals: globals.node },
  },

  {
    files: ['tests/*.spec.js', 'tests/browser-setup.js', 'scripts/og-card.js', 'scripts/preview-card.js'],
    languageOptions: { globals: { ...globals.node, ...globals.browser, htmlToImage: 'readonly' } },
  },

  {
    files: ['tests/*.spec.js', 'tests/browser-setup.js'],
    rules: {
      'no-restricted-syntax': [
        'error',

        { selector: String.raw`Literal[value=/${LOCAL_HOST}:\d/]`, message: LOCAL_ORIGIN_MESSAGE },
        { selector: String.raw`TemplateElement[value.raw=/${LOCAL_HOST}:(\d|$)/]`, message: LOCAL_ORIGIN_MESSAGE },
      ],
    },
  },
];
