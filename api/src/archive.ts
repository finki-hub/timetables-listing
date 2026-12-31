import type { TimetableListItem } from '@/types.js';

import { timetableListItemSchema } from '@/schemas.js';

// The R2 archive of EduPage's raw responses, so a timetable EduPage drops or
// fails to serve can still be read and parsed again. Layout:
//   list.json                      every timetable ever listed, newest first
//   list/<sha256>.json             each distinct raw listing response
//   timetables/<id>/<sha256>.json  each distinct raw timetable response
//   timetables/<id>/latest.json    the newest of those
// Objects are only added or replaced; nothing here deletes. R2 records
// when each was uploaded. A response is stored without the change counter
// EduPage sometimes appends ("ce"), so the same timetable is stored once.

// An archived value and when EduPage last gave it, in epoch milliseconds: the
// newest copy is written again on every response, so that is its upload time.
export type Archived<T> = {
  fetchedAt: number;
  value: T;
};

const LIST_KEY = 'list.json';
const JSON_METADATA = { contentType: 'application/json' };

const latestKey = (id: string): string => `timetables/${id}/latest.json`;

const sha256 = async (text: string): Promise<string> => {
  const digest = await crypto.subtle.digest(
    'SHA-256',
    new TextEncoder().encode(text),
  );

  return [...new Uint8Array(digest)]
    .map((byte) => byte.toString(16).padStart(2, '0'))
    .join('');
};

// EduPage's response without its trailing change counter,
// `,"ce":{"ttdocs":6085303}}`, which comes and goes between identical
// responses. Cut from the text, since parsing it again costs CPU time.
const CHANGE_EVENTS = /,"ce":\{[^{}]*\}\}$/u;

export const withoutChangeEvents = (text: string): string =>
  text.replace(CHANGE_EVENTS, '}');

const putOnce = async (
  bucket: R2Bucket,
  key: string,
  text: string,
): Promise<void> => {
  if ((await bucket.head(key)) !== null) return;

  await bucket.put(key, text, { httpMetadata: JSON_METADATA });
};

// The listing EduPage gave, plus every timetable it listed before and no
// longer does; EduPage's entry wins for a timetable in both.
export const mergeListings = (
  archived: readonly TimetableListItem[],
  listed: readonly TimetableListItem[],
): TimetableListItem[] => {
  const byId = new Map(archived.map((item) => [item.id, item]));

  for (const item of listed) byId.set(item.id, item);

  return byId
    .values()
    .toArray()
    .toSorted((left, right) => Number(right.id) - Number(left.id));
};

export const readListing = async (
  bucket: R2Bucket,
): Promise<(Archived<TimetableListItem[]> & { etag: string }) | null> => {
  const object = await bucket.get(LIST_KEY);

  return object === null
    ? null
    : {
        etag: object.etag,
        fetchedAt: object.uploaded.getTime(),
        value: timetableListItemSchema.array().parse(await object.json()),
      };
};

// An unchanged copy is written again only for its upload time, so never over
// one that another request wrote meanwhile.
const unlessReplaced = (etag: string) => ({
  httpMetadata: JSON_METADATA,
  onlyIf: { etagMatches: etag },
});

// Archives a raw listing and returns the merged listing. list.json is written
// even when nothing changed, for its upload time.
export const archiveListing = async (
  bucket: R2Bucket,
  text: string,
  listed: readonly TimetableListItem[],
): Promise<TimetableListItem[]> => {
  const stable = withoutChangeEvents(text);

  await putOnce(bucket, `list/${await sha256(stable)}.json`, stable);

  const stored = await readListing(bucket);
  const archived = stored?.value ?? [];
  const merged = mergeListings(archived, listed);

  const isNew = JSON.stringify(merged) !== JSON.stringify(archived);

  await bucket.put(
    LIST_KEY,
    JSON.stringify(merged),
    stored === null || isNew
      ? { httpMetadata: JSON_METADATA }
      : unlessReplaced(stored.etag),
  );

  return merged;
};

const TIMETABLES_PREFIX = 'timetables/';

// The ids of every archived timetable, from one listing of the
// timetables/<id>/ prefixes (a page holds up to 1,000), so a refresh never
// probes each timetable on its own.
export const archivedTimetableIds = async (
  bucket: R2Bucket,
): Promise<Set<string>> => {
  const ids = new Set<string>();
  let cursor: string | undefined;

  do {
    const page = await bucket.list({
      delimiter: '/',
      prefix: TIMETABLES_PREFIX,
      ...(cursor !== undefined && { cursor }),
    });

    for (const prefix of page.delimitedPrefixes) {
      ids.add(prefix.slice(TIMETABLES_PREFIX.length, -1));
    }

    cursor = page.truncated ? page.cursor : undefined;
  } while (cursor !== undefined);

  return ids;
};

// Archives a raw timetable response; false when it matches the latest, which
// is still written again for its upload time.
export const archiveTimetable = async (
  bucket: R2Bucket,
  id: string,
  text: string,
): Promise<boolean> => {
  const stable = withoutChangeEvents(text);
  const hash = await sha256(stable);
  const latest = await bucket.head(latestKey(id));

  const customMetadata = { sha256: hash };

  if (latest?.customMetadata?.sha256 === hash) {
    await bucket.put(latestKey(id), stable, {
      ...unlessReplaced(latest.etag),
      customMetadata,
    });

    return false;
  }

  await putOnce(bucket, `timetables/${id}/${hash}.json`, stable);
  await bucket.put(latestKey(id), stable, {
    customMetadata,
    httpMetadata: JSON_METADATA,
  });

  return true;
};

// The latest archived raw response of a timetable, or null.
export const readTimetable = async (
  bucket: R2Bucket,
  id: string,
): Promise<Archived<unknown> | null> => {
  const object = await bucket.get(latestKey(id));

  return object === null
    ? null
    : { fetchedAt: object.uploaded.getTime(), value: await object.json() };
};
