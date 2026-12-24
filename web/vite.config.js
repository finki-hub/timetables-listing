import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath, URL } from 'node:url';

import { buildRevision } from '../scripts/build-revision.mjs';

// Without web vitals, whose failed download must not stop the SDK.
const posthogModulePattern =
  /[/\\]node_modules[/\\]posthog-js[/\\](?!dist[/\\]web-vitals)/u;

// Cloudflare Pages serves 404.html with a 404 status for unknown paths
// instead of falling back to index.html with a 200.
const notFoundPage = {
  apply: 'build',
  name: 'not-found-page',
  writeBundle: (options, bundle) => {
    const index = bundle['index.html'];
    if (index?.type !== 'asset' || !options.dir) return;
    // eslint-disable-next-line security/detect-non-literal-fs-filename -- Vite's own output directory.
    writeFileSync(
      join(options.dir, '404.html'),
      String(index.source).replace(
        '<head>',
        '<head>\n    <meta name="robots" content="noindex" />',
      ),
    );
  },
};

export default function createConfig() {
  return {
    build: {
      rolldownOptions: {
        output: {
          codeSplitting: {
            groups: [
              {
                name: 'posthog',
                test: posthogModulePattern,
              },
            ],
          },
        },
      },
    },
    define: {
      __APP_REVISION__: JSON.stringify(buildRevision() ?? null),
    },
    plugins: [react(), tailwindcss(), notFoundPage],
    resolve: {
      alias: {
        '@': fileURLToPath(new URL('src', import.meta.url)),
      },
    },
  };
}
