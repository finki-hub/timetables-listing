import { afterEach, describe, expect, it } from 'vitest';

import { dayLabel as examDayLabel } from '@/lib/exams';
import {
  format,
  isLanguage,
  languageNames,
  setLanguage,
  translations,
} from '@/lib/i18n';
import { updatePageLanguage } from '@/lib/page-metadata';
import { dayLabel, parseVersion } from '@/lib/schedule';
import { sessionLabel } from '@/lib/sessions';

const PLACEHOLDERS = /\{\w+\}/gu;
const CYRILLIC = /\p{Script=Cyrillic}/u;

const strings = (value: unknown, path = ''): Array<[string, string]> => {
  if (typeof value === 'string') return [[path, value]];

  return typeof value === 'object' && value !== null
    ? Object.entries(value).flatMap(([key, entry]) =>
        strings(entry, `${path}.${key}`),
      )
    : [];
};

const languages = Object.keys(translations).filter(isLanguage);

describe('translations', () => {
  afterEach(() => {
    setLanguage('mk');
  });

  it.each(languages)('%s has every string and placeholder', (language) => {
    const translated = new Map(strings(translations[language]));
    const source = strings(translations.mk);

    expect([...translated.keys()]).toEqual(source.map(([path]) => path));
    for (const [path, text] of source) {
      const value = translated.get(path) ?? '';
      expect(value.trim(), path).not.toBe('');
      expect(value.match(PLACEHOLDERS), path).toEqual(text.match(PLACEHOLDERS));
      if (language !== 'mk') expect(value, path).not.toMatch(CYRILLIC);
    }
  });

  it('accepts only the available languages', () => {
    expect(Object.keys(languageNames)).toEqual(Object.keys(translations));
    expect(isLanguage('toString')).toBe(false);
    expect(isLanguage(null)).toBe(false);
  });

  it('fills placeholders and keeps unknown ones', () => {
    expect(format('{count} of {total}', { count: 2 })).toBe('2 of {total}');
  });

  it('switches the days, versions and sessions with the language', () => {
    expect(dayLabel(0)).toBe('Понеделник');
    setLanguage('en');
    expect(dayLabel(0)).toBe('Monday');
    expect(examDayLabel('2026-11-15')).toBe('Sunday, 15.11.2026');
    expect(examDayLabel('2026-11-16')).toBe('Monday, 16.11.2026');
    expect(
      parseVersion('raspored-zimski-2026-27-prva-nedela-2 (2/10 - 11/10/2026)')
        .label,
    ).toBe('Winter 2026/27 · first week');
    expect(parseVersion('raspored-prva (5/10 - 9/10/2020)').label).toBe(
      'Winter 2020/21 · first week',
    );
    expect(sessionLabel('2025/2026 Јануари')).toBe('2025/2026 January');
    expect(sessionLabel('Летен - Прв Колоквиум')).toBe(
      'Summer - First midterm',
    );
    expect(sessionLabel('2025/2026 Непозната')).toBe('2025/2026 Непозната');
  });

  it('updates the page language and description', () => {
    const tags = new Map<string, string>();
    const page = {
      documentElement: { lang: 'mk' },
      head: {
        querySelector: (selector: string) => ({
          setAttribute: (_name: string, value: string) =>
            tags.set(selector, value),
        }),
      },
    } as unknown as Document;
    updatePageLanguage('tr', page);
    expect(page.documentElement.lang).toBe('tr');
    expect(tags.get('meta[name="description"]')).toBe(
      translations.tr.app.description,
    );
    expect(tags.get('meta[property="og:locale"]')).toBe('tr_TR');
  });
});
