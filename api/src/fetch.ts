const TIMETABLES_LIST_URL =
  'https://finki.edupage.org/timetable/server/ttviewer.js?__func=getTTViewerData';
const TIMETABLE_URL =
  'https://finki.edupage.org/timetable/server/regulartt.js?__func=regularttGetData';

// EduPage's response as received (archived verbatim) and as parsed.
export type EduPageResponse = {
  payload: unknown;
  text: string;
};

// EduPage ignores some connections and answers the next one, within two
// seconds, so a failed one is tried again before the request fails (and a
// timetable is served from the archive instead).
const EDUPAGE_ATTEMPTS = 2;
const EDUPAGE_TIMEOUT_MS = 5_000;

const postEduPage = async (
  url: string,
  args: unknown[],
  attempts = EDUPAGE_ATTEMPTS,
): Promise<Response> => {
  try {
    return await fetch(url, {
      body: JSON.stringify({ __args: args, __gsh: '00000000' }),
      headers: { 'Content-Type': 'application/json' },
      method: 'POST',
      signal: AbortSignal.timeout(EDUPAGE_TIMEOUT_MS),
    });
  } catch (error) {
    if (attempts <= 1) throw error;

    return postEduPage(url, args, attempts - 1);
  }
};

const requestEduPage = async (
  url: string,
  args: unknown[],
): Promise<EduPageResponse> => {
  const response = await postEduPage(url, args);

  if (!response.ok) {
    throw new Error(`Upstream request failed with ${String(response.status)}`);
  }

  const text = await response.text();

  return { payload: JSON.parse(text) as unknown, text };
};

export const fetchTimetableList = (): Promise<EduPageResponse> =>
  requestEduPage(TIMETABLES_LIST_URL, [null, 2_025]);

export const fetchTimetable = (id: string): Promise<EduPageResponse> =>
  requestEduPage(TIMETABLE_URL, [null, id]);
