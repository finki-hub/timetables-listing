import { describe, expect, it } from 'vitest';

import { groupByStudyYear } from '@/lib/study-years';

const group = (name: string) => ({ id: name, name, short: name });

describe('groupByStudyYear', () => {
  it('orders years, preserving the order and names of matches in each year', () => {
    const first = group('1y-SEIS');
    const second = group('1г-КИ');
    const fourth = group('4г-ПИТ-1');
    expect(groupByStudyYear([fourth, first, second])).toEqual([
      { groups: [first, second], name: 'Прва година' },
      { groups: [fourth], name: 'Четврта година' },
    ]);
  });

  it('distinguishes legacy year labels from group numbers and keeps unknown groups', () => {
    const third = group('Група 2 - 3 година (КН)');
    const second = group('2 year - Group 1 (SEIS, KNIA)');
    const other = group('Group 1');
    expect(groupByStudyYear([third, other, second])).toEqual([
      { groups: [second], name: 'Втора година' },
      { groups: [third], name: 'Трета година' },
      { groups: [other], name: 'Други групи' },
    ]);
  });
});
