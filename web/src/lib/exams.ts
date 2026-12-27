import { DIRECTUS_URL } from '@/lib/constants';
import { courseName } from '@/lib/course-names';
import { t } from '@/lib/i18n';
import { normalizeSearch } from '@/lib/schedule';

// The exams FINKI Hub imports from the Excel schedules of the exam sessions
// (Directus `exams`): a date, a time and rooms, or held by arrangement.

export type Exam = {
  byArrangement: boolean;
  courses: string[];
  date: null | string;
  ends: null | string;
  id: number;
  rooms: null | string;
  starts: null | string;
  title: string;
};

export type ExamDay = {
  // null for the exams by arrangement.
  date: null | string;
  exams: Exam[];
  label: string;
};

export type ExamSessionOption = {
  id: number;
  // The last day of the session (YYYY-MM-DD), empty when it has only exams
  // by arrangement.
  lastDate: string;
  name: string;
};

const datePattern = /^(?<year>\d{4})-(?<month>\d{2})-(?<day>\d{2})$/u;

const collator = new Intl.Collator('mk');

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null;

const text = (value: unknown): null | string =>
  typeof value === 'string' && value !== '' ? value : null;

const dataOf = (payload: unknown): unknown[] => {
  const rows = isRecord(payload) ? payload['data'] : undefined;
  if (!Array.isArray(rows)) {
    throw new TypeError('Unexpected exams payload');
  }
  return rows;
};

const getJson = async (path: string, signal?: AbortSignal) => {
  const response = await fetch(`${DIRECTUS_URL}${path}`, { signal });
  if (!response.ok) {
    throw new Error(`Request failed with ${String(response.status)}`);
  }
  return dataOf(await response.json());
};

const SESSIONS_PATH = '/items/exam_sessions?fields=id,name&limit=-1';
const LAST_DATES_PATH =
  '/items/exams?aggregate[max]=date&groupBy[]=session&limit=-1';
const EXAM_FIELDS =
  'id,title,date,starts,ends,rooms,by_arrangement,courses.course.name';

// The sessions that have exams, the newest first.
export const sessionOptions = (
  sessions: unknown[],
  lastDates: unknown[],
): ExamSessionOption[] => {
  const names = new Map<number, string>();
  for (const row of sessions) {
    if (!(isRecord(row) && typeof row['id'] === 'number')) {
      continue;
    }

    const name = text(row['name']);
    if (name !== null) {
      names.set(row['id'], name);
    }
  }
  return lastDates
    .map((row): ExamSessionOption | null => {
      if (!isRecord(row)) {
        return null;
      }
      const id = Number(row['session']);
      const name = names.get(id);
      const max = isRecord(row['max']) ? text(row['max']['date']) : null;
      return name === undefined ? null : { id, lastDate: max ?? '', name };
    })
    .filter((option) => option !== null)
    .toSorted(
      (left, right) =>
        collator.compare(right.lastDate, left.lastDate) || right.id - left.id,
    );
};

export const fetchExamSessionOptions = async (signal?: AbortSignal) => {
  const [sessions, lastDates] = await Promise.all([
    getJson(SESSIONS_PATH, signal),
    getJson(LAST_DATES_PATH, signal),
  ]);
  return sessionOptions(sessions, lastDates);
};

const linkedCourse = (link: unknown): null | string =>
  isRecord(link) && isRecord(link['course'])
    ? text(link['course']['name'])
    : null;

const courseNames = (value: unknown): string[] =>
  Array.isArray(value)
    ? [
        ...new Set(value.map(linkedCourse).filter((name) => name !== null)),
      ].toSorted(collator.compare)
    : [];

export const examOf = (row: unknown): Exam | null => {
  if (!isRecord(row)) {
    return null;
  }
  const title = text(row['title']);
  return title === null || typeof row['id'] !== 'number'
    ? null
    : {
        byArrangement: row['by_arrangement'] === true,
        courses: courseNames(row['courses']),
        date: text(row['date']),
        ends: text(row['ends']),
        id: row['id'],
        rooms: text(row['rooms']),
        starts: text(row['starts']),
        title,
      };
};

export const fetchExams = async (sessionId: number, signal?: AbortSignal) => {
  const rows = await getJson(
    `/items/exams?fields=${EXAM_FIELDS}&filter[session][_eq]=${String(sessionId)}&limit=-1`,
    signal,
  );
  return rows.map(examOf).filter((exam) => exam !== null);
};

const monthOffsets = [0, 3, 2, 5, 0, 3, 5, 1, 4, 6, 2, 4] as const;

// The day of the week (0 for Sunday) of a Gregorian date, by Sakamoto's
// method.
const weekdayOf = (year: number, month: number, day: number): number => {
  const shifted = month < 3 ? year - 1 : year;
  return (
    (shifted +
      Math.floor(shifted / 4) -
      Math.floor(shifted / 100) +
      Math.floor(shifted / 400) +
      (monthOffsets[month - 1] ?? 0) +
      day) %
    7
  );
};

// "Monday, 16.11.2026" for 2026-11-16.
export const dayLabel = (date: string): string => {
  const groups = datePattern.exec(date)?.groups;
  if (groups === undefined) {
    return date;
  }
  const { day = '', month = '', year = '' } = groups;
  const sundayFirst = weekdayOf(Number(year), Number(month), Number(day));
  const weekday = [...t.workDays, ...t.weekend].at(sundayFirst - 1);
  return `${weekday ?? ''}, ${day}.${month}.${year}`;
};

const followedByWord = /^\s*[\p{Letter}\p{Number}]/u;

// Whether the title begins with the whole name of the course: "Дискретна
// математика - ПИТ" names "Дискретна математика", "Калкулус 2" does not name
// "Калкулус".
export const namesCourse = (title: string, name: string) =>
  title.startsWith(name) && !followedByWord.test(title.slice(name.length));

const endsInLetter = /\p{Letter}$/u;
const continuesName = /^(?:\p{Letter}|\s*\p{Number})/u;

const translateCourse = (title: string, name: string) => {
  const start = title.indexOf(name);
  if (start === -1) return title;
  const before = title.slice(0, start);
  const after = title.slice(start + name.length);
  return endsInLetter.test(before) || continuesName.test(after)
    ? title
    : before + courseName(name) + after;
};

// The part of a title before a group, rooms or a note.
const nameIn = (part: string) =>
  part.split(' - ', 1).join('').split('(', 1).join('').trim();

// The title in the active language: each course it names, without the group,
// rooms or note after it ("Дискретна математика - ПИТ").
export const examTitle = ({ courses, title }: Exam): string => {
  const whole = courseName(title);
  if (whole !== title) return whole;
  // The longest first: "Калкулус" can be a part of another course's name.
  const names = courses.toSorted((left, right) => right.length - left.length);
  let shown = title;
  for (const name of names) shown = translateCourse(shown, name);
  const parts = shown.split('/').map((part) => {
    const name = nameIn(part);
    return part.replace(name, () => courseName(name));
  });
  // Two names of one course can share an English name.
  return parts.join('/') === title
    ? title
    : parts
        .filter((part, index) =>
          parts
            .slice(index + 1)
            .every((later) => nameIn(later) !== part.trim()),
        )
        .join('/')
        .trim();
};

export const matchesExam = (exam: Exam, query: string): boolean => {
  const needle = normalizeSearch(query);
  return (
    needle === '' ||
    [
      exam.title,
      examTitle(exam),
      ...exam.courses,
      ...exam.courses.map(courseName),
      exam.rooms ?? '',
    ].some((value) => normalizeSearch(value).includes(needle))
  );
};

// The exams without a start time after the others.
const byTime = (left: Exam, right: Exam) =>
  Number(left.starts === null) - Number(right.starts === null) ||
  collator.compare(left.starts ?? '', right.starts ?? '') ||
  collator.compare(left.title, right.title);

// The exams that match the query, by day and time, those by arrangement
// last.
export const examDays = (exams: Exam[], query = ''): ExamDay[] => {
  const dated = new Map<string, Exam[]>();
  const arranged: Exam[] = [];
  for (const exam of exams) {
    if (!matchesExam(exam, query)) {
      continue;
    }
    if (exam.byArrangement || exam.date === null) {
      arranged.push(exam);
    } else {
      // Map.prototype.set and spreading, not getOrInsert and toArray, which
      // older browsers lack and which would throw while rendering.
      dated.set(exam.date, [...(dated.get(exam.date) ?? []), exam]);
    }
  }
  const days: ExamDay[] = [...dated]
    .toSorted(([left], [right]) => collator.compare(left, right))
    .map(([date, dayExams]) => ({
      date,
      exams: dayExams.toSorted(byTime),
      label: dayLabel(date),
    }));
  if (arranged.length > 0) {
    days.push({
      date: null,
      exams: arranged.toSorted(byTime),
      label: t.exams.byArrangement,
    });
  }
  return days;
};
