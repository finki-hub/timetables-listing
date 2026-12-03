import { readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const REVISION = /^[a-f0-9]{40}$/u;
const TARGET = new URL('../api/src/build-revision.ts', import.meta.url);

// GitHub Actions sets GITHUB_SHA for every deploy. Anything else is ignored.
export const buildRevision = (sha = process.env.GITHUB_SHA) =>
  typeof sha === 'string' && REVISION.test(sha) ? sha : undefined;

export const revisionSource = (revision) =>
  `// Rewritten by scripts/build-revision.mjs when the Worker is deployed.\nexport const BUILD_REVISION: string | undefined = ${
    revision === undefined ? 'undefined' : `'${revision}'`
  };\n`;

// The Worker reads its revision from a source file. It is only rewritten when it
// changes, so local builds keep the committed file and `wrangler dev` does not
// rebuild in a loop.
export const writeRevision = (revision = buildRevision(), target = TARGET) => {
  const source = revisionSource(revision);

  let current;
  try {
    current = readFileSync(target, 'utf8');
  } catch {
    current = undefined;
  }

  if (current !== source) {
    writeFileSync(target, source);
  }
};

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  writeRevision();
}
