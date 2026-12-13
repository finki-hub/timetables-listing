import { describe, expect, it } from 'vitest';

import { alternativesFor, conflictsWith } from '@/lib/planner';
import { courseOptions } from '@/lib/schedule';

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
    expect(courseOptions([lecture, exercise])).toEqual([
      { ...lecture, name: 'Програмирање', short: 'ПР' },
    ]);
    expect(
      alternativesFor(original, [original, practice, alternative]),
    ).toEqual([alternative]);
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
