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
];

export default config;
