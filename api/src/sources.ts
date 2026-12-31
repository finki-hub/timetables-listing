import type { ParsedTimetable, TimetableListItem } from '@/types.js';

import {
  type Archived,
  archivedTimetableIds,
  archiveListing,
  archiveTimetable,
  mergeListings,
  readListing,
  readTimetable,
} from '@/archive.js';
import { fetchTimetable, fetchTimetableList } from '@/fetch.js';
import {
  parseTimetable,
  parseTimetableList,
  parseUpstreamError,
} from '@/parser.js';

// Runs an archive write without failing the response; on a request it is
// handed to waitUntil, in the scheduled refresh it is awaited.
export type Defer = (task: Promise<boolean>) => void;

// Where a response came from: EduPage, or the archive when EduPage failed
// or no longer has the timetable.
export type Source = 'archive' | 'edupage';

// Resolves to whether the write succeeded, which only the refresh reads.
const logged = async (task: Promise<unknown>): Promise<boolean> => {
  try {
    await task;

    return true;
  } catch (error) {
    console.error('Archive write failed', error);

    return false;
  }
};

// The archive is a fallback: a failed read counts as nothing archived.
const archivedListing = async (
  bucket: R2Bucket,
): Promise<Archived<TimetableListItem[]> | null> => {
  try {
    return await readListing(bucket);
  } catch (error) {
    console.error('Archive read failed', error);

    return null;
  }
};

export type ListResult = {
  fetchedAt: number;
  source: Source;
  timetables: TimetableListItem[];
};

export const loadTimetableList = async (
  bucket: R2Bucket,
  defer: Defer,
): Promise<ListResult> => {
  const fetchedAt = Date.now();
  let listed: TimetableListItem[];
  let text: string;

  try {
    const response = await fetchTimetableList();

    listed = parseTimetableList(response.payload);
    text = response.text;
  } catch (error) {
    const fallback = await archivedListing(bucket);

    if (fallback === null || fallback.value.length === 0) throw error;

    console.error('EduPage listing failed, serving the archive', error);

    return {
      fetchedAt: fallback.fetchedAt,
      source: 'archive',
      timetables: fallback.value,
    };
  }

  const archived = await archivedListing(bucket);

  // An empty listing is an EduPage fault, never the end of the archive.
  if (listed.length === 0) {
    return archived === null || archived.value.length === 0
      ? { fetchedAt, source: 'edupage', timetables: listed }
      : {
          fetchedAt: archived.fetchedAt,
          source: 'archive',
          timetables: archived.value,
        };
  }

  defer(logged(archiveListing(bucket, text, listed)));

  return {
    fetchedAt,
    source: 'edupage',
    timetables: mergeListings(archived?.value ?? [], listed),
  };
};

export type TimetableResult =
  | { error: string; status: 404 | 502 }
  | { fetchedAt: number; source: Source; timetable: ParsedTimetable };

const fromArchive = async (
  bucket: R2Bucket,
  id: string,
): Promise<Archived<ParsedTimetable> | null> => {
  let archived: Archived<unknown> | null;

  try {
    archived = await readTimetable(bucket, id);
  } catch (error) {
    console.error('Archive read failed', error);

    return null;
  }

  if (archived === null) return null;

  try {
    return {
      fetchedAt: archived.fetchedAt,
      value: parseTimetable(archived.value, id),
    };
  } catch (error) {
    console.error(`Archived timetable ${id} no longer parses`, error);

    return null;
  }
};

const archivedResult = ({
  fetchedAt,
  value,
}: Archived<ParsedTimetable>): TimetableResult => ({
  fetchedAt,
  source: 'archive',
  timetable: value,
});

export const loadTimetable = async (
  bucket: R2Bucket,
  id: string,
  defer: Defer,
): Promise<TimetableResult> => {
  const fetchedAt = Date.now();
  let payload: unknown;
  let text: string;

  try {
    ({ payload, text } = await fetchTimetable(id));
  } catch (error) {
    const archived = await fromArchive(bucket, id);

    if (archived === null) throw error;

    console.error(`EduPage timetable ${id} failed, serving the archive`, error);

    return archivedResult(archived);
  }

  const upstreamError = parseUpstreamError(payload);

  if (upstreamError !== null) {
    const archived = await fromArchive(bucket, id);

    if (archived !== null) return archivedResult(archived);

    const status = upstreamError.toLowerCase().includes('does not exist')
      ? 404
      : 502;

    return { error: upstreamError, status };
  }

  const timetable = parseTimetable(payload, id);

  // An empty timetable never replaces an archived one, and the archived one
  // is served in its place.
  if (timetable.cards.length === 0) {
    const archived = await fromArchive(bucket, id);

    return archived === null
      ? { fetchedAt, source: 'edupage', timetable }
      : archivedResult(archived);
  }

  defer(logged(archiveTimetable(bucket, id, text)));

  return { fetchedAt, source: 'edupage', timetable };
};

// How many timetables not yet archived one scheduled run fetches; the
// visible (current) ones are refreshed on every run besides. A run stays
// near 20 subrequests (EduPage and R2 calls), well inside the Workers
// limit of 50.
const BACKFILL_PER_RUN = 2;

class ArchiveWriteError extends Error {
  override name = 'ArchiveWriteError';
}

class ListingUnavailableError extends Error {
  override name = 'ListingUnavailableError';
}

class TimetableUnavailableError extends Error {
  override name = 'TimetableUnavailableError';
}

// The scheduled refresh: archive the listing, every visible timetable and
// a few of the timetables not archived yet. Rejects when EduPage gave no
// listing, or, once everything was tried, when a write or a timetable failed.
export const refreshArchive = async (bucket: R2Bucket): Promise<string[]> => {
  const tasks: Array<Promise<boolean>> = [];
  const defer: Defer = (task) => {
    tasks.push(task);
  };
  const { source, timetables } = await loadTimetableList(bucket, defer);

  const writes = await Promise.all(tasks);

  if (source === 'archive' || timetables.length === 0) {
    throw new ListingUnavailableError('EduPage gave no listing');
  }

  const visible = timetables.filter((item) => !item.hidden);
  const archived = await archivedTimetableIds(bucket);
  const missing = timetables
    .filter((item) => item.hidden && !archived.has(item.id))
    .slice(0, BACKFILL_PER_RUN)
    .map((item) => item.id);

  const refreshed: string[] = [];
  let unavailable = 0;

  for (const id of [...visible.map((item) => item.id), ...missing]) {
    tasks.length = 0;

    const result = await loadTimetable(bucket, id, defer);

    writes.push(...(await Promise.all(tasks)));

    if ('error' in result && result.status === 502) unavailable += 1;
    if ('timetable' in result && result.source === 'edupage') {
      refreshed.push(id);
    }
  }

  if (writes.includes(false))
    throw new ArchiveWriteError('An archive write failed');

  if (unavailable > 0)
    throw new TimetableUnavailableError('EduPage failed for a timetable');

  return refreshed;
};
