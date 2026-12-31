import { en } from './locales/en';
import { sq } from './locales/sq';
import { tr } from './locales/tr';

// Every UI string lives here and in locales/, in the dictionary shape used by
// the other FINKI Hub sites: Macedonian, English, Albanian and Turkish. The
// names of professors, rooms and groups come from the faculty and stay as
// they are; see course-names.ts for those of the courses.

const mk = {
  actions: {
    archived: 'Гледаш архивска верзија на распоредот.',
    clear: 'Исчисти распоред',
    clearAll: 'Исчисти го целиот распоред',
    cleared: 'Распоредот е исчистен.',
    copied: 'Копирано',
    copyLink: 'Копирај ја врската',
    download: 'Преземи календар',
    downloadUnavailable: 'Оваа верзија нема датумски опсег',
    hideLink: 'Сокриј врска',
    more: 'Повеќе опции',
    openCurrent: 'Отвори тековен',
    outdated:
      'Распоредот е последен пат проверен: {date}. Можно е да има понови промени.',
    print: 'Печати',
    share: 'Сподели',
    shareAll: 'Сподели го целиот распоред',
    undo: 'Врати',
  },
  app: {
    description:
      'Преглед на тековни и историски распореди на ФИНКИ по група, професор, просторија и предмет.',
    home: 'ФИНКИ Хаб',
    title: 'ФИНКИ Хаб / Распореди',
  },
  conflicts: {
    cancel: 'Откажи',
    count: 'термини се преклопуваат.',
    countShort: 'преклопени',
    inMySchedule: 'Се преклопува со {lessons} во мојот распоред.',
    label: 'Преклопување',
    saveAnyway: 'Зачувај сепак',
    title: 'Преклопување на термини',
    with: 'Се преклопува со',
    withLessons: 'Се преклопува со {lessons}',
  },
  exams: {
    byArrangement: 'По договор',
    description:
      'Датум, време и простории на секој испит од распоредот на сесијата.',
    empty: 'Нема испити што одговараат на пребарувањето.',
    noTime: 'Без термин',
    pickSession: 'Избери сесија',
    pickSessionLabel: 'Избери испитна сесија',
    search: 'Пребарај испит',
    searchPlaceholder: 'Предмет или просторија',
    title: 'Распоред на испити',
    unavailable: 'Распоредот на испити моментално не е достапен.',
  },
  footer: {
    disclaimer:
      'ФИНКИ Хаб е независна студентска организација која не е поврзана со ФИНКИ или УКИМ.',
    otherPlatforms: 'Други платформи',
    platforms: {
      chat: 'Чат',
      courses: 'Предмети',
      payments: 'Уплатници',
      recordings: 'Снимки',
      shell: 'Школка',
      theses: 'Трудови',
    },
  },
  header: {
    darkTheme: 'Префрли на темна тема',
    github: 'GitHub репозиториум',
    language: 'Јазик',
    lightTheme: 'Префрли на светла тема',
    pages: 'Страници',
  },
  layout: {
    list: 'Листа',
    table: 'Табела',
  },
  lesson: {
    add: 'Додај во мој распоред',
    allForSubject: 'Сите термини за предметот',
    classes: 'Групи',
    classrooms: 'Простории',
    close: 'Затвори',
    details: 'Детали: {lesson}',
    noClassroom: 'Без просторија',
    otherSlots: 'Други термини',
    remove: 'Отстрани од мој распоред',
    teachers: 'Професори',
  },
  lessonTypes: {
    all: 'Сите видови',
    allShort: 'Сите',
    combined: 'Предавање + аудиториски',
    exercise: 'Аудиториски',
    lab: 'Лабораториски',
    label: 'Вид на настава',
    lecture: 'Предавање',
  },
  lessonTypesShort: {
    combined: 'П+АВ',
    exercise: 'АВ',
    lab: 'ЛАБ',
    lecture: 'П',
  },
  loadError: {
    network: 'Провери ја интернет конекцијата и обиди се повторно.',
    retry: 'Обиди се повторно',
    server: 'Серверот врати неочекуван одговор. Обиди се повторно подоцна.',
    title: 'Не може да се вчитаат податоците',
  },
  now: {
    current: 'Сега:',
    next: 'Следно:',
    today: 'денес',
    until: 'до {time}',
  },
  pages: {
    my: 'Мој распоред',
    sessions: 'Сесии',
    timetables: 'Распореди',
  },
  schedule: {
    day: 'Ден',
    empty: 'Нема термини.',
    time: 'Час',
    title: 'Распоред',
  },
  search: {
    class: 'Пребарај група',
    classroom: 'Пребарај просторија',
    clear: 'Исчисти пребарување',
    empty: 'Нема совпаѓања',
    subject: 'Пребарај предмет',
    teacher: 'Пребарај професор',
  },
  // The sessions by their names in the data, without the year.
  sessionNames: {
    'Зимски - Втор Колоквиум': 'Зимски - Втор Колоквиум',
    'Зимски - Прв Колоквиум': 'Зимски - Прв Колоквиум',
    Јануари: 'Јануари',
    Јуни: 'Јуни',
    'Летен - Втор Колоквиум': 'Летен - Втор Колоквиум',
    'Летен - Прв Колоквиум': 'Летен - Прв Колоквиум',
    Септември: 'Септември',
  },
  sessions: {
    description: 'Преземи распоред за испитна сесија или колоквиумска недела.',
    other: 'Останато',
    title: 'Испитни сесии / Колоквиумски недели',
    unavailable: 'Листата на сесии моментално не е достапна.',
  },
  studyYears: {
    first: 'Прва година',
    fourth: 'Четврта година',
    other: 'Други групи',
    second: 'Втора година',
    third: 'Трета година',
  },
  versions: {
    archive: 'Архива',
    current: 'Тековни',
    firstWeek: 'прва недела',
    label: 'Избери верзија на распоред',
    placeholder: 'Избери распоред',
    saved: '{count} зачувани',
    secondWeek: 'втора недела',
    summer: 'Летен',
    winter: 'Зимски',
  },
  views: {
    class: 'Групи',
    classroom: 'Простории',
    label: 'Приказ',
    subject: 'Предмети',
    teacher: 'Професори',
  },
  weekend: ['Сабота', 'Недела'],
  workDays: ['Понеделник', 'Вторник', 'Среда', 'Четврток', 'Петок'],
  workDaysShort: ['Пон', 'Вто', 'Сре', 'Чет', 'Пет'],
};

export type Translations = Localized<typeof mk>;

type Localized<T> = T extends string
  ? string
  : { readonly [Key in keyof T]: Localized<T[Key]> };

const dictionaries = { en, mk, sq, tr } satisfies Record<string, Translations>;

export type Language = keyof typeof dictionaries;

export const DEFAULT_LANGUAGE: Language = 'mk';

export const translations: Record<Language, Translations> = dictionaries;

export const languageNames = {
  en: 'English',
  mk: 'Македонски',
  sq: 'Shqip',
  tr: 'Türkçe',
} as const satisfies Record<Language, string>;

export const isLanguage = (value: unknown): value is Language =>
  typeof value === 'string' && Object.hasOwn(translations, value);

// Shared by name with the other FINKI Hub sites.
const STORAGE_KEY = 'finki-hub-lang';

const storedLanguage = (): Language => {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);

    return isLanguage(stored) ? stored : DEFAULT_LANGUAGE;
  } catch {
    return DEFAULT_LANGUAGE;
  }
};

const state = { language: storedLanguage() };
const listeners = new Set<() => void>();

// The active dictionary. Code reads t.section.key when it renders, so
// switching the language swaps the sections in place and re-renders.
export const t: Translations = { ...translations[state.language] };

export const currentLanguage = (): Language => state.language;

export const setLanguage = (language: Language): void => {
  if (language === state.language) return;

  state.language = language;
  try {
    localStorage.setItem(STORAGE_KEY, language);
  } catch {
    // Storage can be unavailable; the language then lasts for this visit.
  }
  Object.assign(t, translations[language]);

  for (const listener of listeners) listener();
};

export const subscribeLanguage = (listener: () => void): (() => void) => {
  listeners.add(listener);

  return () => {
    listeners.delete(listener);
  };
};

const PLACEHOLDER = /\{(?<key>\w+)\}/gu;

// Replaces {name} placeholders.
export const format = (
  template: string,
  values: Record<string, number | string>,
): string =>
  template.replaceAll(PLACEHOLDER, (match, key: string) =>
    Object.hasOwn(values, key) ? String(values[key]) : match,
  );
