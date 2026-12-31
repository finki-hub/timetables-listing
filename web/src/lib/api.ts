import { TIMETABLES_API_URL } from '@/lib/constants';

import type {
  ApiError,
  ParsedTimetable,
  TimetableListItem,
} from '../../../api/src/types';

const trimTrailingSlashes = (url: string) => {
  let normalizedUrl = url;

  while (normalizedUrl.endsWith('/')) {
    normalizedUrl = normalizedUrl.slice(0, -1);
  }

  return normalizedUrl;
};

const API_BASE_URL = trimTrailingSlashes(TIMETABLES_API_URL);

const apiUrl = (path: string) => `${API_BASE_URL}${path}`;

const isApiError = (payload: unknown): payload is ApiError =>
  typeof payload === 'object' &&
  payload !== null &&
  'error' in payload &&
  typeof payload.error === 'string';

const parseResponse = async <Data>(response: Response): Promise<Data> => {
  const payload = (await response.json()) as unknown;

  if (isApiError(payload)) {
    throw new Error(payload.error);
  }

  if (!response.ok) {
    throw new Error(`Request failed with ${response.status}`);
  }

  return payload as Data;
};

// The API asks EduPage every hour, so a day without an answer is an outage.
const OUTDATED_MS = 24 * 60 * 60 * 1_000;

// When EduPage last gave a timetable, if that is over a day ago.
export const outdatedSince = (
  fetchedAt: null | string,
  now: number,
): null | number => {
  const time = Number(fetchedAt);

  return time > 0 && now - time > OUTDATED_MS ? time : null;
};

export const fetchTimetables = async (
  signal?: AbortSignal,
): Promise<TimetableListItem[]> => {
  const response = await fetch(apiUrl('/timetables'), { signal });

  return parseResponse<TimetableListItem[]>(response);
};

export const fetchTimetable = async (
  id: string,
  signal?: AbortSignal,
): Promise<{ outdatedSince: null | number; timetable: ParsedTimetable }> => {
  const response = await fetch(apiUrl(`/timetables/${id}`), { signal });

  return {
    outdatedSince: outdatedSince(
      response.headers.get('X-Timetables-Fetched-At'),
      Date.now(),
    ),
    timetable: await parseResponse<ParsedTimetable>(response),
  };
};
