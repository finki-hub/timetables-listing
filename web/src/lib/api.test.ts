import { describe, expect, it } from 'vitest';

import { outdatedSince } from '@/lib/api';

const HOUR = 60 * 60 * 1_000;
const NOW = 1_000 * HOUR;

describe('outdatedSince', () => {
  it('gives the time of a response over a day old', () => {
    const fetchedAt = NOW - 25 * HOUR;

    expect(outdatedSince(String(fetchedAt), NOW)).toBe(fetchedAt);
  });

  it.each([String(NOW - 23 * HOUR), null, '', 'yesterday'])(
    'says nothing for %s',
    (fetchedAt) => {
      expect(outdatedSince(fetchedAt, NOW)).toBeNull();
    },
  );
});
