import { t } from '@/lib/i18n';

import type {
  NamedEntity,
  TimetableCard,
  TimetableListItem,
} from '../../../api/src/types';

export type DateRange = {
  end: string;
  start: string;
};

export type LessonType = 'combined' | 'exercise' | 'lab' | 'lecture';

export type NowNext = {
  current: null | TimetableCard;
  next: null | TimetableCard;
};

export type SkopjeNow = {
  date: string;
  dayIndex: number;
  minutes: number;
};

export type VersionInfo = {
  label: string;
  range: DateRange | null;
  rangeLabel: null | string;
};

const MINUTES_PER_DAY = 1_440;
const DAYS_PER_WEEK = 7;
const ICS_LINE_BYTES = 73;

const rangePattern =
  /\((?<startDay>\d{1,2})\/(?<startMonth>\d{1,2})(?:\/(?<startYear>\d{4}))?\s*[-–]\s*(?<endDay>\d{1,2})\/(?<endMonth>\d{1,2})\/(?<endYear>\d{4})\)/u;
const slugPattern =
  /raspored-(?:za-)?(?<semester>leten|zimski)(?:-semestar)?-(?<firstYear>\d{4})-(?:\d{2})?(?<secondYear>\d{2})/u;
const lessonTypePattern = /\((?<type>п\+ав|п|ав|лаб|лв|л)\)\s*$/iu;

const legacyVersionLabel = (name: string) => {
  if (name === 'raspored-prva') {
    return `${t.versions.winter} 2020/21 · ${t.versions.firstWeek}`;
  }

  return name === 'raspored-vtora-nedela'
    ? `${t.versions.winter} 2020/21 · ${t.versions.secondWeek}`
    : null;
};

const latinByCyrillic: Record<string, string> = {
  а: 'a',
  б: 'b',
  в: 'v',
  г: 'g',
  ѓ: 'gj',
  д: 'd',
  е: 'e',
  ж: 'z',
  з: 'z',
  ѕ: 'dz',
  и: 'i',
  ј: 'j',
  к: 'k',
  ќ: 'kj',
  л: 'l',
  љ: 'lj',
  м: 'm',
  н: 'n',
  њ: 'nj',
  о: 'o',
  п: 'p',
  р: 'r',
  с: 's',
  т: 't',
  у: 'u',
  ф: 'f',
  х: 'h',
  ц: 'c',
  ч: 'c',
  џ: 'dz',
  ш: 's',
};

const pad = (value: number) => String(value).padStart(2, '0');

const isoDate = (year: number, month: number, day: number) =>
  `${String(year)}-${pad(month)}-${pad(day)}`;

export const toMinutes = (time: string) => {
  const [hours = 0, minutes = 0] = time.split(':').map(Number);

  return hours * 60 + minutes;
};

export const cardTimeLabel = (card: TimetableCard) =>
  `${card.startTime} – ${card.endTime}`;

export const compareCards = (left: TimetableCard, right: TimetableCard) =>
  left.dayIndex - right.dayIndex ||
  toMinutes(left.startTime) - toMinutes(right.startTime) ||
  toMinutes(left.endTime) - toMinutes(right.endTime);

export const normalizeSearch = (value: string) => {
  // Collapse Latin digraphs first, so transliterated Cyrillic pairs such as
  // "сх" are not mistaken for them.
  const collapsed = value
    .trim()
    .toLocaleLowerCase('mk')
    .replaceAll('zh', 'z')
    .replaceAll('ch', 'c')
    .replaceAll('sh', 's');

  return Array.from(
    collapsed,
    (character) => latinByCyrillic[character] ?? character,
  ).join('');
};

export const parseVersion = (title: string): VersionInfo => {
  const rangeMatch = rangePattern.exec(title);
  const slugMatch = slugPattern.exec(title);
  let range: DateRange | null = null;
  let rangeLabel: null | string = null;

  if (rangeMatch?.groups) {
    const {
      endDay: endDayText,
      endMonth: endMonthText,
      endYear: endYearText,
      startDay: startDayText,
      startMonth: startMonthText,
      startYear: startYearText,
    } = rangeMatch.groups;
    const startDay = Number(startDayText);
    const startMonth = Number(startMonthText);
    const endDay = Number(endDayText);
    const endMonth = Number(endMonthText);
    const endYear = Number(endYearText);
    const inferredYear = startMonth > endMonth ? endYear - 1 : endYear;
    const resolvedStartYear = startYearText
      ? Number(startYearText)
      : inferredYear;

    range = {
      end: isoDate(endYear, endMonth, endDay),
      start: isoDate(resolvedStartYear, startMonth, startDay),
    };
    rangeLabel = `${String(startDay)}.${String(startMonth)}.${String(resolvedStartYear)} – ${String(endDay)}.${String(endMonth)}.${String(endYear)}`;
  }

  if (!slugMatch?.groups) {
    return {
      label:
        legacyVersionLabel(title.replace(rangePattern, '').trim()) ??
        (title.replace(rangePattern, '').trim() || title),
      range,
      rangeLabel,
    };
  }

  const { firstYear = '', secondYear = '', semester = '' } = slugMatch.groups;
  const firstWeek = title.includes('prva-nedela')
    ? ` · ${t.versions.firstWeek}`
    : '';

  return {
    label: `${semester === 'leten' ? t.versions.summer : t.versions.winter} ${firstYear}/${secondYear}${firstWeek}`,
    range,
    rangeLabel,
  };
};

export const versionLabel = (version: TimetableListItem) => {
  const { label, rangeLabel } = parseVersion(version.title);

  return rangeLabel ? `${label} (${rangeLabel})` : label;
};

export const skopjeNow = (timestamp: number): SkopjeNow => {
  const parts = new Intl.DateTimeFormat('en-GB', {
    day: '2-digit',
    hour: '2-digit',
    hourCycle: 'h23',
    minute: '2-digit',
    month: '2-digit',
    timeZone: 'Europe/Skopje',
    weekday: 'short',
    year: 'numeric',
  }).formatToParts(timestamp);
  const part = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((candidate) => candidate.type === type)?.value ?? '';
  const weekdays = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

  return {
    date: `${part('year')}-${part('month')}-${part('day')}`,
    dayIndex: weekdays.indexOf(part('weekday')),
    minutes: Number(part('hour')) * 60 + Number(part('minute')),
  };
};

export const isWithinRange = (date: string, range: DateRange | null) =>
  range !== null && date >= range.start && date <= range.end;

export const getNowNext = (cards: TimetableCard[], now: SkopjeNow): NowNext => {
  const sorted = cards.toSorted(compareCards);
  const nowInWeek = now.dayIndex * MINUTES_PER_DAY + now.minutes;
  const current =
    sorted.find(
      (card) =>
        card.dayIndex === now.dayIndex &&
        toMinutes(card.startTime) <= now.minutes &&
        toMinutes(card.endTime) > now.minutes,
    ) ?? null;
  const next =
    sorted.find(
      (card) =>
        card.dayIndex * MINUTES_PER_DAY + toMinutes(card.startTime) > nowInWeek,
    ) ??
    sorted.at(0) ??
    null;

  return { current, next };
};

const invalidWeekFlag = /[^01]/u;

// Only rule out a conflict for comparable week masks. Missing or
// unrecognised data should not hide a potential clash.
const shareWeek = (left: string, right: string) =>
  left.length !== right.length ||
  !left.includes('1') ||
  !right.includes('1') ||
  invalidWeekFlag.test(left + right) ||
  Array.from(left).some((flag, i) => flag === '1' && right[i] === '1');

export const lessonsOverlap = (left: TimetableCard, right: TimetableCard) =>
  left.dayIndex === right.dayIndex &&
  toMinutes(left.startTime) < toMinutes(right.endTime) &&
  toMinutes(right.startTime) < toMinutes(left.endTime) &&
  shareWeek(left.weeks, right.weeks);

export const findConflicts = (cards: TimetableCard[]) => {
  const conflicts = new Set<string>();

  for (const [index, left] of cards.entries()) {
    const laterCards = cards.slice(index + 1);

    for (const right of laterCards) {
      if (!lessonsOverlap(left, right)) {
        continue;
      }

      conflicts.add(left.id);
      conflicts.add(right.id);
    }
  }

  return conflicts;
};

export const lessonTitle = (name: string) =>
  name.replace(lessonTypePattern, '').trim() || name;

export type SearchOption = NamedEntity & { aliases?: string[] };

const roomNumber = /(?:^|\s)(?<number>\d+)(?:\s|$)/u;
const onlyDigits = /^\d+$/u;

// A link may name the entity instead of giving its id, which changes between
// timetable versions. A room may be named by its number alone ("117" for
// "ЛАБ 117") when only one room has that number.
export const findEntityByName = <T extends NamedEntity>(
  entities: readonly T[],
  value: null | string,
  isRoom = false,
): T | undefined => {
  const target = normalizeSearch(value ?? '');
  if (target === '') return undefined;
  const byName = entities.find(
    (entity) => normalizeSearch(entity.name) === target,
  );
  if (byName !== undefined || !isRoom || !onlyDigits.test(target)) {
    return byName;
  }
  const numbered = entities.filter(
    (entity) => roomNumber.exec(entity.name)?.groups?.['number'] === target,
  );
  return numbered.length === 1 ? numbered[0] : undefined;
};

export const matchesSearch = (entity: SearchOption, normalizedQuery: string) =>
  [entity.name, entity.short, ...(entity.aliases ?? [])].some((text) =>
    normalizeSearch(text).includes(normalizedQuery),
  );

// Keep a real EduPage ID for links. Several IDs can describe the same
// course, with different suffixes for lectures and exercises.
export const courseOptions = (subjects: NamedEntity[]) => {
  const courses: SearchOption[] = [];
  const aliasesByName = new Map<string, string[]>();
  for (const subject of subjects) {
    const name = lessonTitle(subject.name);
    const aliases = aliasesByName.get(name);
    if (aliases) {
      aliases.push(subject.short);
      continue;
    }
    const course = {
      ...subject,
      aliases: [subject.short],
      name,
      short: lessonTitle(subject.short),
    };
    aliasesByName.set(name, course.aliases);
    courses.push(course);
  }
  return courses;
};

export const lessonType = (subjectName: string): LessonType | null => {
  const suffix = lessonTypePattern
    .exec(subjectName)
    ?.groups?.['type']?.toLowerCase();

  if (suffix === 'п+ав') {
    return 'combined';
  }
  if (suffix === 'п') {
    return 'lecture';
  }
  if (suffix === 'ав') {
    return 'exercise';
  }

  return suffix ? 'lab' : null;
};

const escapeIcs = (value: string) =>
  value
    .replaceAll('\\', String.raw`\\`)
    .replaceAll(';', String.raw`\;`)
    .replaceAll(',', String.raw`\,`)
    .replaceAll('\n', String.raw`\n`);

const foldIcsLine = (line: string) => {
  const encoder = new TextEncoder();
  const chunks: string[] = [];
  let chunk = '';
  let bytes = 0;

  for (const character of line) {
    const size = encoder.encode(character).length;

    if (bytes + size > ICS_LINE_BYTES) {
      chunks.push(chunk);
      chunk = ' ';
      bytes = 1;
    }
    chunk += character;
    bytes += size;
  }
  chunks.push(chunk);

  return chunks.join('\r\n');
};

const compactDate = (date: string) => date.replaceAll('-', '');

const compactTime = (time: string) => `${time.replace(':', '')}00`;

const firstOccurrence = (range: DateRange, dayIndex: number) => {
  // eslint-disable-next-line unicorn/prefer-temporal -- Temporal is not available in every supported browser.
  const date = new Date(`${range.start}T00:00:00Z`);
  const startDayIndex = (date.getUTCDay() + DAYS_PER_WEEK - 1) % DAYS_PER_WEEK;

  date.setUTCDate(
    date.getUTCDate() +
      ((dayIndex - startDayIndex + DAYS_PER_WEEK) % DAYS_PER_WEEK),
  );

  const occurrence = date.toISOString().slice(0, 10);

  return occurrence <= range.end ? occurrence : null;
};

const icsTimezone = [
  'BEGIN:VTIMEZONE',
  'TZID:Europe/Skopje',
  'BEGIN:DAYLIGHT',
  'TZOFFSETFROM:+0100',
  'TZOFFSETTO:+0200',
  'TZNAME:CEST',
  'DTSTART:19700329T020000',
  'RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=-1SU',
  'END:DAYLIGHT',
  'BEGIN:STANDARD',
  'TZOFFSETFROM:+0200',
  'TZOFFSETTO:+0100',
  'TZNAME:CET',
  'DTSTART:19701025T030000',
  'RRULE:FREQ=YEARLY;BYMONTH=10;BYDAY=-1SU',
  'END:STANDARD',
  'END:VTIMEZONE',
];

export const buildCalendar = ({
  cards,
  name,
  now,
  range,
  versionId,
}: {
  cards: TimetableCard[];
  name: string;
  now: Date;
  range: DateRange;
  versionId: string;
}) => {
  const stamp = now.toISOString().replaceAll(/[-:]|\.\d{3}/gu, '');
  const events = cards.flatMap((card) => {
    const date = firstOccurrence(range, card.dayIndex);

    if (date === null) {
      return [];
    }

    const description = [
      card.teachers.map((teacher) => teacher.name).join(', '),
      card.classes.map((entity) => entity.name).join(', '),
    ]
      .filter((line) => line.length > 0)
      .join('\n');

    return [
      'BEGIN:VEVENT',
      `UID:${versionId}-${card.id}@timetables.finki-hub.com`,
      `DTSTAMP:${stamp}`,
      `DTSTART;TZID=Europe/Skopje:${compactDate(date)}T${compactTime(card.startTime)}`,
      `DTEND;TZID=Europe/Skopje:${compactDate(date)}T${compactTime(card.endTime)}`,
      `RRULE:FREQ=WEEKLY;UNTIL=${compactDate(range.end)}T225959Z`,
      `SUMMARY:${escapeIcs(card.subject.name)}`,
      `LOCATION:${escapeIcs(card.classrooms.map((room) => room.name).join(', '))}`,
      `DESCRIPTION:${escapeIcs(description)}`,
      'END:VEVENT',
    ];
  });

  return `${[
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//FINKI Hub//Timetables//MK',
    'CALSCALE:GREGORIAN',
    `X-WR-CALNAME:${escapeIcs(name)}`,
    'X-WR-TIMEZONE:Europe/Skopje',
    ...icsTimezone,
    ...events,
    'END:VCALENDAR',
  ]
    .map((line) => foldIcsLine(line))
    .join('\r\n')}\r\n`;
};

export const dayLabel = (dayIndex: number) => t.workDays[dayIndex] ?? '';
