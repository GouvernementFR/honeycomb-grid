// Qualité et sécurité du code JavaScript (librairie, démo, scripts, tests)
import js from '@eslint/js';
import globals from 'globals';
import security from 'eslint-plugin-security';
import noUnsanitized from 'eslint-plugin-no-unsanitized';

export default [
  { ignores: ['node_modules/', 'dist/', 'docs/honeycomb-grid.standalone.js', 'test-results/', 'playwright-report/', 'tests/react/dist/'] },
  js.configs.recommended,
  security.configs.recommended,
  // insertions de HTML non assaini (innerHTML, insertAdjacentHTML, document.write…) : plugin de Mozilla
  noUnsanitized.configs.recommended,
  {
    linterOptions: { reportUnusedDisableDirectives: 'error' },
    rules: {
      eqeqeq: ['error', 'always', { null: 'ignore' }],
      'no-eval': 'error',
      'no-implied-eval': 'error',
      'no-new-func': 'error',
      'no-script-url': 'error',
      'no-unused-vars': ['error', { argsIgnorePattern: '^_', varsIgnorePattern: '^_', destructuredArrayIgnorePattern: '^_' }],
      'prefer-const': 'error',
      // Trop de faux positifs (index de tableaux). Les accès par clé externe passent par own() et des
      // objets sans prototype dans la librairie ; les tests de sécurité couvrent la pollution de prototype.
      'security/detect-object-injection': 'off',
      // Plus strict que no-unsanitized : aucun HTML, même littéral ; tout passe par textContent / createElement
      'no-restricted-properties': ['error',
        { property: 'innerHTML', message: 'Utiliser textContent ou createElement.' },
        { property: 'outerHTML', message: 'Utiliser textContent ou createElement.' },
        { property: 'insertAdjacentHTML', message: 'Utiliser createElement.' },
      ],
      'no-restricted-syntax': ['error',
        { selector: "CallExpression[callee.object.name='document'][callee.property.name='write']", message: 'document.write interdit.' },
      ],
    },
  },
  {
    files: ['src/**/*.js', 'docs/**/*.js'],
    languageOptions: { globals: { ...globals.browser } },
  },
  {
    files: ['docs/demo.js'],
    languageOptions: { sourceType: 'script' },
  },
  {
    files: ['scripts/**/*.mjs', 'tests/unit/**/*.js', 'playwright.config.js', 'eslint.config.js', 'tests/server.mjs', 'tests/global-setup.js'],
    languageOptions: { globals: { ...globals.node } },
    // chemins construits à partir de constantes du dépôt, jamais d'une entrée utilisateur
    rules: { 'security/detect-non-literal-fs-filename': 'off' },
  },
  {
    files: ['tests/browser/**/*.js'],
    // grids : grilles créées dans la page de test, lues dans page.evaluate()
    languageOptions: { globals: { ...globals.node, ...globals.browser, grids: 'readonly' } },
  },
  {
    // les tests de sécurité manipulent volontairement des URL javascript: et des motifs construits
    files: ['tests/**/*.js'],
    // et lisent des fichiers du dépôt ou de DSFR_LOCAL_DIST (variable de l'environnement de test)
    rules: { 'no-script-url': 'off', 'security/detect-non-literal-regexp': 'off', 'security/detect-non-literal-fs-filename': 'off' },
  },
];
