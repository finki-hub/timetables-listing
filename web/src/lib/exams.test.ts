import { describe, expect, it } from 'vitest';

import { dayLabel, type Exam, examDays, examOf, sessionOptions } from './exams';

const exam = (overrides: Partial<Exam>): Exam => ({
  byArrangement: false,
  courses: [],
  date: '2026-11-16',
  ends: '10:00',
  id: 1,
  rooms: '117',
  starts: '08:00',
  title: 'Калкулус 2',
  ...overrides,
});

const titles = (exams: Exam[]) => exams.map(({ title }) => title);

describe('exam sessions', () => {
  it('lists the sessions with exams, the latest last date first', () => {
    const options = sessionOptions(
      [
        { id: 1, name: '2025/2026 Септември' },
        { id: 43, name: '2026/2027 Зимски - Прв Колоквиум' },
        { id: 18, name: '2022/2023 Јуни' },
      ],
      [
        { max: { date: '2026-09-17' }, session: 1 },
        { max: { date: '2026-11-28' }, session: 43 },
        { max: { date: null }, session: 7 },
      ],
    );

    expect(options).toEqual([
      {
        id: 43,
        lastDate: '2026-11-28',
        name: '2026/2027 Зимски - Прв Колоквиум',
      },
      { id: 1, lastDate: '2026-09-17', name: '2025/2026 Септември' },
    ]);
  });
});

describe('exams', () => {
  it('reads an exam row with its distinct courses', () => {
    expect(
      examOf({
        by_arrangement: false, // eslint-disable-line camelcase -- a Directus field
        courses: [
          { course: { name: 'Математика 3' } },
          { course: { name: 'Веројатност и статистика' } },
          { course: null },
        ],
        date: '2026-11-16',
        ends: '10:00',
        id: 7,
        rooms: '117, 315',
        starts: '08:00',
        title: 'Веројатност и статистика и Математика 3',
      }),
    ).toEqual({
      byArrangement: false,
      courses: ['Веројатност и статистика', 'Математика 3'],
      date: '2026-11-16',
      ends: '10:00',
      id: 7,
      rooms: '117, 315',
      starts: '08:00',
      title: 'Веројатност и статистика и Математика 3',
    });
    expect(examOf({ id: 8, title: '' })).toBeNull();
    expect(examOf({ title: 'Физика' })).toBeNull();
  });

  it('names a day by its weekday and date', () => {
    expect(dayLabel('2026-11-16')).toBe('Понеделник, 16.11.2026');
    expect(dayLabel('2026-11-14')).toBe('Сабота, 14.11.2026');
    expect(dayLabel('2027-01-01')).toBe('Петок, 01.01.2027');
  });

  it('groups the exams by day and time, those by arrangement last', () => {
    const days = examDays([
      exam({
        byArrangement: true,
        date: null,
        ends: null,
        rooms: null,
        starts: null,
        title: 'Педагогија',
      }),
      exam({ starts: '12:00', title: 'Физика' }),
      exam({ ends: null, starts: null, title: 'Анализа' }),
      exam({ date: '2026-11-14', title: 'Структурно програмирање' }),
      exam({}),
    ]);

    expect(days.map((day) => [day.label, titles(day.exams)])).toEqual([
      ['Сабота, 14.11.2026', ['Структурно програмирање']],
      ['Понеделник, 16.11.2026', ['Калкулус 2', 'Физика', 'Анализа']],
      ['По договор', ['Педагогија']],
    ]);
  });

  it('finds exams by title, course or room, in Latin too', () => {
    const exams = [
      exam({
        courses: ['Дискретна математика', 'Дискретни структури'],
        title: 'Дискретна математика - ПИТ',
      }),
      exam({ rooms: 'лаб. 138', title: 'Физика' }),
    ];

    expect(
      examDays(exams, 'diskretna')[0]?.exams.map(({ title }) => title),
    ).toEqual(['Дискретна математика - ПИТ']);
    expect(
      examDays(exams, 'strukturi')[0]?.exams.map(({ title }) => title),
    ).toEqual(['Дискретна математика - ПИТ']);
    expect(examDays(exams, '138')[0]?.exams.map(({ title }) => title)).toEqual([
      'Физика',
    ]);
    expect(examDays(exams, 'нема')).toEqual([]);
  });
});
