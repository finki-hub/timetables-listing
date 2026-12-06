import { describe, expect, it } from 'vitest';

import { getCanonicalUrl, updateCanonicalUrl } from './page-metadata';

describe('page metadata', () => {
  it('gives pages with their own content their own canonical URL', () => {
    expect(getCanonicalUrl('timetables')).toBe(
      'https://timetables.finki-hub.com',
    );
    expect(getCanonicalUrl('my')).toBe('https://timetables.finki-hub.com');
    expect(getCanonicalUrl('sessions')).toBe(
      'https://timetables.finki-hub.com/?page=sessions',
    );
    expect(getCanonicalUrl('rooms')).toBe(
      'https://timetables.finki-hub.com/?page=rooms',
    );
  });

  it('updates the canonical link and social URL together', () => {
    const tags = new Map<string, string>();
    const page = {
      head: {
        querySelector: (selector: string) => ({
          setAttribute: (_name: string, value: string) =>
            tags.set(selector, value),
        }),
      },
    } as unknown as Document;
    updateCanonicalUrl('sessions', page);
    expect(tags.get('link[rel="canonical"]')).toBe(
      'https://timetables.finki-hub.com/?page=sessions',
    );
    expect(tags.get('meta[property="og:url"]')).toBe(
      'https://timetables.finki-hub.com/?page=sessions',
    );
  });
});
