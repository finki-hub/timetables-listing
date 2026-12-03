import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, test } from 'node:test';
import { pathToFileURL } from 'node:url';

import {
  buildRevision,
  revisionSource,
  writeRevision,
} from './build-revision.mjs';

const REVISION = 'b'.repeat(40);
const directory = mkdtempSync(join(tmpdir(), 'build-revision-'));

after(() => {
  rmSync(directory, { force: true, recursive: true });
});

test('accepts only a full lowercase commit SHA', () => {
  assert.equal(buildRevision(REVISION), REVISION);
  assert.equal(buildRevision(''), undefined);
  assert.equal(buildRevision('b'.repeat(39)), undefined);
  assert.equal(buildRevision('B'.repeat(40)), undefined);
  assert.equal(buildRevision(`${REVISION}'`), undefined);
});

test('matches the committed placeholder when there is no revision', () => {
  const committed = readFileSync(
    new URL('../api/src/build-revision.ts', import.meta.url),
    'utf8',
  );

  assert.equal(revisionSource(undefined), committed);
});

test('writes the revision and leaves an unchanged file alone', () => {
  const file = join(directory, 'build-revision.ts');
  const url = pathToFileURL(file);

  writeRevision(REVISION, url);
  assert.match(readFileSync(file, 'utf8'), new RegExp(`'${REVISION}'`, 'u'));

  const written = statSync(file).mtimeMs;

  writeRevision(REVISION, url);
  assert.equal(statSync(file).mtimeMs, written);
});
