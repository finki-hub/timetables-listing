import { describe, expect, it } from 'vitest';

import {
  alternativesFor,
  conflictsWith,
  expandSavedIds,
  splitCardDays,
} from '@/lib/planner';
import {
  courseOptions,
  findConflicts,
  matchesSearch,
  normalizeSearch,
} from '@/lib/schedule';

import type { TimetableCard } from '../../../api/src/types';

const lecture = { id: 'lecture', name: 'Програмирање (п)', short: 'ПР (п)' };
const exercise = { id: 'exercise', name: 'Програмирање(ав)', short: 'ПР (ав)' };

const original: TimetableCard = {
  classes: [],
  classrooms: [],
  dayIndex: 0,
  dayName: 'Monday',
  durationPeriods: 2,
  endTime: '09:45',
  groupNames: [],
  groups: [],
  id: 'a',
  lessonId: '1',
  periodIndex: 0,
  startTime: '08:10',
  subject: lecture,
  teachers: [],
  weeks: '1',
};
const alternative = {
  ...original,
  endTime: '10:45',
  id: 'b',
  startTime: '09:00',
};
const practice = { ...alternative, id: 'c', subject: exercise };

describe('personal timetable', () => {
  it('shows one course in search and only matching lesson types in other slots', () => {
    expect(courseOptions([lecture, exercise])).toMatchObject([
      { ...lecture, name: 'Програмирање', short: 'ПР' },
    ]);
    expect(
      alternativesFor(original, [original, practice, alternative]),
    ).toEqual([alternative]);
  });
  it('keeps the course link when matching another lesson abbreviation', () => {
    const options = courseOptions([
      lecture,
      { ...exercise, short: 'ВЕЖ (ав)' },
    ]);
    const results = options.filter((course) =>
      matchesSearch(course, normalizeSearch('vezh')),
    );
    expect(results.map((course) => course.id)).toEqual([lecture.id]);
  });
  it('bookmarks and checks each day separately while preserving old saves', () => {
    const wednesday = { ...original, dayIndex: 2 };
    const { cards, occurrences } = splitCardDays([
      original,
      wednesday,
      practice,
    ]);
    const [monday, midweek, single] = cards;
    if (!monday || !midweek || !single) throw new Error('Missing lesson');
    expect(monday.id).not.toBe(midweek.id);
    expect(single.id).toBe(practice.id);
    expect(expandSavedIds([original.id], occurrences)).toEqual([
      monday.id,
      midweek.id,
    ]);
    expect(expandSavedIds([midweek.id], occurrences)).toEqual([midweek.id]);
    expect(conflictsWith(midweek, [single])).toEqual([]);
    expect(conflictsWith(monday, [single])).toEqual([single]);
    expect(alternativesFor(monday, cards)).toEqual([midweek]);
  });
  it('requires a shared week for matching masks and warns for unknown schedules', () => {
    const first = { ...original, weeks: '10' };
    const second = { ...practice, weeks: '01' };
    expect(conflictsWith(first, [second])).toEqual([]);
    expect(findConflicts([first, second]).size).toBe(0);
    for (const weeks of ['11', '10', '', '1', '??', '00']) {
      expect(findConflicts([first, { ...second, weeks }])).toEqual(
        new Set([first.id, second.id]),
      );
    }
  });
  it('includes overlapping groups of the same subject as conflicts', () => {
    expect(conflictsWith(alternative, [original, practice])).toEqual([
      original,
      practice,
    ]);
  });
  it('ignores adjacent lessons, other days and the bookmarked slot itself', () => {
    const next = { ...practice, endTime: '11:45', id: 'd', startTime: '10:45' };
    const tomorrow = { ...practice, dayIndex: 1, id: 'e' };
    expect(conflictsWith(alternative, [alternative, next, tomorrow])).toEqual(
      [],
    );
  });
});
