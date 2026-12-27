import { DIRECTUS_URL } from '@/lib/constants';
import { currentLanguage, subscribeLanguage, t } from '@/lib/i18n';
import { lessonTitle, lessonType, normalizeSearch } from '@/lib/schedule';

// The faculty names its courses in Macedonian and English only, so every
// language but Macedonian shows the English names from Directus.

type CourseNamer = (name: string) => string;

const COURSES_PATH =
  '/items/courses?fields=name,name_en,curricula.entry.name&limit=-1';

const asWritten: CourseNamer = (name) => name;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null;

// The names a course has had in the accreditations.
const accreditedNames = (curricula: unknown): unknown[] =>
  Array.isArray(curricula)
    ? curricula.map((link) =>
        isRecord(link) && isRecord(link['entry'])
          ? link['entry']['name']
          : undefined,
      )
    : [];

export const buildEnglishNames = (
  rows: unknown[],
): ReadonlyMap<string, string> => {
  const names = new Map<string, string>();
  const courses = rows.filter(isRecord);
  const add = (name: unknown, english: unknown) => {
    if (typeof name !== 'string') return;
    // The search form also evens out letter case and Latin lookalikes.
    const key = normalizeSearch(name);
    if (key !== '' && !names.has(key)) {
      names.set(key, typeof english === 'string' ? english : '');
    }
  };

  // A current name wins over another course's earlier one, even when it has
  // no English name.
  for (const course of courses) add(course['name'], course['name_en']);
  for (const course of courses) {
    const earlier = accreditedNames(course['curricula']);
    for (const name of earlier) add(name, course['name_en']);
  }
  return new Map([...names].filter(([, english]) => english !== ''));
};

export const createCourseNamer = (
  names: ReadonlyMap<string, string>,
): CourseNamer => {
  const englishOf = (title: string) => {
    const whole = names.get(normalizeSearch(title));
    if (whole !== undefined) return whole;
    // One lesson can be shared by several courses: "Математика 1 / Калкулус".
    const parts = title
      .split('/')
      .map((part) => names.get(normalizeSearch(part)));
    return parts.includes(undefined)
      ? undefined
      : [...new Set(parts)].join(' / ');
  };

  return (name) => {
    const english = englishOf(lessonTitle(name));
    if (english === undefined) return name;
    const type = lessonType(name);
    return type ? `${english} (${t.lessonTypesShort[type]})` : english;
  };
};

const state: {
  english: CourseNamer | null;
  request: null | Promise<void>;
} = { english: null, request: null };
const listeners = new Set<() => void>();

const fetchEnglishNames = async () => {
  const response = await fetch(`${DIRECTUS_URL}${COURSES_PATH}`);
  if (!response.ok) {
    throw new Error(`Request failed with ${String(response.status)}`);
  }
  const payload = (await response.json()) as unknown;
  const rows = isRecord(payload) ? payload['data'] : undefined;
  if (!Array.isArray(rows)) {
    throw new TypeError('Unexpected courses payload');
  }
  return buildEnglishNames(rows);
};

// Loads the English names once, when a language first needs them. Until then,
// and if they cannot be loaded, the names stay as the faculty wrote them.
export const loadCourseNames = async (): Promise<void> => {
  if (currentLanguage() === 'mk' || state.english !== null) return;

  state.request ??= (async () => {
    try {
      state.english = createCourseNamer(await fetchEnglishNames());
      for (const listener of listeners) listener();
    } catch {
      // The next change of language tries again.
    } finally {
      state.request = null;
    }
  })();
  await state.request;
};

export const currentCourseNamer = (): CourseNamer =>
  currentLanguage() === 'mk' ? asWritten : (state.english ?? asWritten);

export const subscribeCourseNames = (listener: () => void): (() => void) => {
  listeners.add(listener);
  const unsubscribeLanguage = subscribeLanguage(listener);

  return () => {
    listeners.delete(listener);
    unsubscribeLanguage();
  };
};

// The name of a course or lesson in the active language. Like t, it is read
// while rendering; useCourseNames re-renders when the names change.
export const courseName: CourseNamer = (name) => currentCourseNamer()(name);
