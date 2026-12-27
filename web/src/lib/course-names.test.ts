import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  buildEnglishNames,
  courseName,
  createCourseNamer,
  loadCourseNames,
} from '@/lib/course-names';
import { examTitle, matchesExam } from '@/lib/exams';
import { setLanguage } from '@/lib/i18n';

const MATHEMATICS = 'Математика 1';
const LATIN_SUFFIX = /^Discrete mathematics \(\P{Script=Cyrillic}+\)$/u;

/* eslint-disable camelcase -- Directus field names. */
const rows = [
  {
    curricula: [{ entry: { name: 'Мрежна безбедност' } }],
    name: 'Сајбер безбедност',
    name_en: 'Cybersecurity',
  },
  {
    curricula: [{ entry: { name: 'Калкулус' } }],
    name: MATHEMATICS,
    name_en: 'Mathematics 1',
  },
  {
    // Other courses' current names are not taken over.
    curricula: [
      { entry: { name: 'Сајбер безбедност' } },
      { entry: { name: 'Без превод' } },
      { entry: null },
    ],
    name: 'Дискретна математика',
    name_en: 'Discrete mathematics',
  },
  { curricula: null, name: 'Без превод', name_en: null },
];
/* eslint-enable camelcase -- Re-enable after the Directus fixture. */

const exam = {
  byArrangement: false,
  courses: ['Дискретна математика', MATHEMATICS],
  date: null,
  ends: null,
  id: 1,
  rooms: null,
  starts: null,
  title: 'Дискретна математика - ПИТ',
};

describe('course names', () => {
  afterEach(() => {
    setLanguage('mk');
    vi.unstubAllGlobals();
  });

  it('uses the English name of current, earlier and shared names', () => {
    const name = createCourseNamer(buildEnglishNames(rows));
    setLanguage('en');
    expect(name('Сајбер безбедност')).toBe('Cybersecurity');
    expect(name('Мрежна безбедност')).toBe('Cybersecurity');
    expect(name('Дискретна математика(ав)')).toMatch(LATIN_SUFFIX);
    expect(name('Калкулус / Дискретна математика')).toBe(
      'Mathematics 1 / Discrete mathematics',
    );
    expect(name('Математика 1 / Калкулус')).toBe('Mathematics 1');
  });

  it('keeps names without an English one as written', () => {
    const name = createCourseNamer(buildEnglishNames(rows));
    for (const written of [
      'Без превод',
      'Фокус ЛАБ (п)',
      'Калкулус / Непознат',
    ]) {
      expect(name(written)).toBe(written);
    }
  });

  it('loads the names once, only for the other languages', async () => {
    const request = vi
      .fn<() => Promise<Response>>()
      .mockRejectedValueOnce(new TypeError('offline'))
      .mockResolvedValue(Response.json({ data: rows }));
    vi.stubGlobal('fetch', request);

    await loadCourseNames();
    expect(request).not.toHaveBeenCalled();

    setLanguage('sq');
    await loadCourseNames();
    expect(courseName(MATHEMATICS)).toBe(MATHEMATICS);

    await Promise.all([loadCourseNames(), loadCourseNames()]);
    await loadCourseNames();
    expect(request).toHaveBeenCalledTimes(2);
    for (const language of ['en', 'sq', 'tr'] as const) {
      setLanguage(language);
      expect(courseName(MATHEMATICS)).toBe('Mathematics 1');
    }
    expect(examTitle(exam)).toBe('Discrete mathematics - ПИТ');
    expect(
      examTitle({ ...exam, title: 'Калкулус / Без превод (223, АМФ)' }),
    ).toBe('Mathematics 1 / Без превод (223, АМФ)');
    for (const [title, shown] of [
      ['Калкулус / Математика 1 (223)', 'Mathematics 1 (223)'],
      [
        'Дискретна математика и Математика 1',
        'Discrete mathematics и Mathematics 1',
      ],
      ['Математика 12', 'Математика 12'],
      ['C / C++', 'C / C++'],
      ['C / C++ / Калкулус', 'C / C++ / Mathematics 1'],
    ] as const) {
      expect(examTitle({ ...exam, title })).toBe(shown);
    }
    expect(matchesExam(exam, 'discrete')).toBe(true);
    expect(matchesExam(exam, 'дискретна')).toBe(true);

    setLanguage('mk');
    expect(courseName(MATHEMATICS)).toBe(MATHEMATICS);
    expect(examTitle(exam)).toBe(exam.title);
  });
});
