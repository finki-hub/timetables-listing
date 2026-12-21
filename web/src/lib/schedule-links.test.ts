import { describe, expect, it } from 'vitest';

import { findEntityByName } from './schedule';

const teachers = [
  { id: '-75', name: 'Ана Мадевска Богданова', short: '' },
  { id: '-80', name: 'Игор Мишковски', short: '' },
];
const rooms = [
  { id: '1', name: 'ЛАБ 117', short: '' },
  { id: '2', name: '112 МФ', short: '' },
  { id: '3', name: '112 МФС', short: '' },
  { id: '4', name: '223', short: '' },
  { id: '5', name: 'Б 2.1', short: '' },
];

describe('findEntityByName', () => {
  it('finds an entity by its name, whatever the case or spacing', () => {
    expect(findEntityByName(teachers, ' игор мишковски ')?.id).toBe('-80');
    expect(findEntityByName(teachers, 'Непознат')).toBeUndefined();
    expect(findEntityByName(teachers, null)).toBeUndefined();
    expect(findEntityByName(teachers, '')).toBeUndefined();
  });

  it('finds a room by its number only when one room has it', () => {
    expect(findEntityByName(rooms, '117', true)?.id).toBe('1');
    expect(findEntityByName(rooms, '223', true)?.id).toBe('4');
    expect(findEntityByName(rooms, '112', true)).toBeUndefined();
    expect(findEntityByName(rooms, '117')).toBeUndefined();
    expect(findEntityByName(rooms, '2', true)).toBeUndefined();
  });
});
