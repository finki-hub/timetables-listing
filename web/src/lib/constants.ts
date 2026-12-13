import type { AppPage } from '@/hooks/use-url-state';

const DEFAULT_TIMETABLES_API_URL = 'https://timetables-api.finki-hub.com';

const configuredTimetablesApiUrl =
  import.meta.env.VITE_TIMETABLES_API_URL?.trim();

export const TIMETABLES_API_URL =
  configuredTimetablesApiUrl && configuredTimetablesApiUrl.length > 0
    ? configuredTimetablesApiUrl
    : DEFAULT_TIMETABLES_API_URL;

export const DIRECTUS_URL = 'https://data.finki-hub.com';

export const dayNames = [
  'Понеделник',
  'Вторник',
  'Среда',
  'Четврток',
  'Петок',
] as const;

export const pageLabels: Record<AppPage, string> = {
  my: 'Мој распоред',
  sessions: 'Сесии',
  timetables: 'Распореди',
};
