import {
  base,
  browser,
  perfectionist,
  prettier,
  react,
  typescript,
} from 'eslint-config-imperium';

const config = [
  { ignores: ['dist'] },
  ...base,
  browser,
  react,
  typescript,
  prettier,
  perfectionist,
  {
    languageOptions: {
      globals: {
        // Injected by vite.config.js.
        __APP_REVISION__: 'readonly',
      },
    },
  },
  {
    rules: {
      // Older browsers lack these methods and nothing polyfills them, so the
      // page would crash.
      'e18e/prefer-get-or-insert': 'off',
      'unicorn/prefer-iterator-to-array': 'off',
    },
  },
];

export default config;
