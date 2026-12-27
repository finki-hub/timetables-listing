import { DIRECTUS_URL } from '@/lib/constants';
import { t } from '@/lib/i18n';

export type ExamSession = {
  fileType: 'pdf' | 'xlsx';
  label: string;
  name: string;
  url: string;
};

export type ExamSessionYear = {
  sessions: ExamSession[];
  year: string;
};

export const OTHER_SESSIONS_GROUP = 'Останато';

const yearCollator = new Intl.Collator('en');

const yearPattern = /^\d{4}\/\d{4}$/u;

const sessionOrder = [
  'Зимски - Прв Колоквиум',
  'Зимски - Втор Колоквиум',
  'Јануари',
  'Летен - Прв Колоквиум',
  'Летен - Втор Колоквиум',
  'Јуни',
  'Септември',
];

const sessionRank = (label: string) => {
  const index = sessionOrder.indexOf(label);
  return index === -1 ? sessionOrder.length : index;
};

// A session's schedule file: its name (whose extension tells PDF from
// spreadsheet) and the session's stable link, which Directus redirects to
// the current file.
export type SessionFile = {
  filename: string;
  link: string;
};

// The session's name in the language, with its year if it has one. Unknown
// names stay as they are.
export const sessionLabel = (name: string): string => {
  const sessions = new Map(Object.entries(t.sessionNames));
  const [year = ''] = name.split(' ', 1);
  if (!yearPattern.test(year)) return sessions.get(name) ?? name;

  const session = name.slice(year.length + 1);
  return `${year} ${sessions.get(session) ?? session}`;
};

type SessionRow = SessionFile & { name: string };

const isSessionRow = (row: unknown): row is SessionRow => {
  if (typeof row !== 'object' || row === null) {
    return false;
  }
  const { filename, link, name } = row as Partial<SessionRow>;
  return (
    typeof name === 'string' &&
    typeof filename === 'string' &&
    typeof link === 'string'
  );
};

const rowsOf = (payload: unknown): SessionRow[] => {
  if (!Array.isArray(payload) || !payload.every(isSessionRow)) {
    throw new Error('Unexpected sessions payload');
  }
  return payload;
};

export const fetchExamSessions = async (
  signal?: AbortSignal,
): Promise<Record<string, SessionFile>> => {
  const response = await fetch(`${DIRECTUS_URL}/exam-sessions`, { signal });

  if (!response.ok) {
    throw new Error(`Request failed with ${response.status}`);
  }

  return Object.fromEntries(
    rowsOf(await response.json()).map(({ filename, link, name }) => [
      name,
      { filename, link },
    ]),
  );
};

export const groupSessionsByYear = (
  payload: Record<string, SessionFile>,
): ExamSessionYear[] => {
  const years = new Map<string, ExamSessionYear>();

  for (const [name, { filename, link }] of Object.entries(payload)) {
    const separatorIndex = name.indexOf(' ');
    const year = separatorIndex === -1 ? name : name.slice(0, separatorIndex);
    const isYearly = yearPattern.test(year);
    const groupKey = isYearly ? year : OTHER_SESSIONS_GROUP;

    const yearGroup = years.get(groupKey) ?? { sessions: [], year: groupKey };
    years.set(groupKey, yearGroup);
    yearGroup.sessions.push({
      fileType: filename.toLowerCase().endsWith('.pdf') ? 'pdf' : 'xlsx',
      label: isYearly ? name.slice(separatorIndex + 1) : name,
      name,
      url: `${DIRECTUS_URL}${link}`,
    });
  }

  const grouped = [...years.values()].toSorted((first, second) =>
    yearCollator.compare(second.year, first.year),
  );
  for (const yearGroup of grouped) {
    yearGroup.sessions.sort(
      (first, second) => sessionRank(first.label) - sessionRank(second.label),
    );
  }

  const otherIndex = grouped.findIndex(
    (yearGroup) => yearGroup.year === OTHER_SESSIONS_GROUP,
  );
  if (otherIndex !== -1) {
    grouped.push(...grouped.splice(otherIndex, 1));
  }

  return grouped;
};
