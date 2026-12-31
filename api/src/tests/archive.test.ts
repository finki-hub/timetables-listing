import { afterEach, describe, expect, it, vi } from 'vitest';

import type { TimetableListItem } from '@/types.js';

import {
  archiveTimetable,
  mergeListings,
  readListing,
  readTimetable,
  withoutChangeEvents,
} from '@/archive.js';
import { loadTimetable, loadTimetableList, refreshArchive } from '@/sources.js';

type Stored = {
  customMetadata: Record<string, string>;
  etag: string;
  text: string;
  uploaded: { getTime: () => number };
};

// The part of R2Bucket the archive uses, kept in memory.
class MemoryBucket {
  readonly objects = new Map<string, Stored>();

  get(key: string) {
    const stored = this.objects.get(key);

    return Promise.resolve(
      stored === undefined
        ? null
        : {
            etag: stored.etag,
            json: () => Promise.resolve(JSON.parse(stored.text) as unknown),
            text: () => Promise.resolve(stored.text),
            uploaded: stored.uploaded,
          },
    );
  }

  head(key: string) {
    const stored = this.objects.get(key);

    return Promise.resolve(
      stored === undefined
        ? null
        : { customMetadata: stored.customMetadata, etag: stored.etag },
    );
  }

  keys(): string[] {
    return this.objects.keys().toArray();
  }

  // One page of the delimited listing the refresh reads.
  list({ delimiter, prefix }: { delimiter: string; prefix: string }) {
    const prefixes = new Set(
      this.keys()
        .filter((key) => key.startsWith(prefix))
        .map((key) => {
          const rest = key.slice(prefix.length);

          return `${prefix}${rest.slice(0, rest.indexOf(delimiter) + 1)}`;
        }),
    );

    return Promise.resolve({
      delimitedPrefixes: [...prefixes],
      objects: [],
      truncated: false,
    });
  }

  put(
    key: string,
    text: string,
    options: {
      customMetadata?: Record<string, string>;
      onlyIf?: { etagMatches: string };
    },
  ) {
    if (
      options.onlyIf !== undefined &&
      options.onlyIf.etagMatches !== this.objects.get(key)?.etag
    ) {
      return Promise.resolve(null);
    }

    const now = Date.now();

    this.objects.set(key, {
      customMetadata: options.customMetadata ?? {},
      etag: text,
      text,
      uploaded: { getTime: () => now },
    });

    return Promise.resolve(null);
  }
}

const asBucket = (bucket: MemoryBucket): R2Bucket =>
  bucket as unknown as R2Bucket;

const item = (id: string, hidden = true): TimetableListItem => ({
  dateFrom: '2026-10-10',
  hidden,
  id,
  title: `raspored-${id}`,
  year: 2_026,
});

const listing = (...entries: Array<[string, boolean]>) => ({
  r: {
    regular: {
      timetables: entries.map(([id, hidden]) => ({
        datefrom: '2026-10-10',
        hidden,
        text: `raspored-${id}`,
        // eslint-disable-next-line camelcase -- EduPage's field name.
        tt_num: id,
        year: 2_026,
      })),
    },
  },
});

// eslint-disable-next-line camelcase -- EduPage's field name.
const table = (id: string, rows: unknown[]) => ({ data_rows: rows, id });

// The smallest timetable the parser reads: one card of one lesson.
const timetablePayload = () => ({
  r: {
    dbiAccessorRes: {
      tables: [
        table('periods', [
          {
            endtime: '08:55',
            id: '0',
            name: '8',
            period: 0,
            short: '8',
            starttime: '08:10',
          },
        ]),
        table('classes', [{ id: '1', name: 'Class', short: 'Class' }]),
        table('teachers', [
          { firstname: 'Ana', id: '-1', lastname: 'T', short: 'Ana' },
        ]),
        table('subjects', [{ id: '2', name: 'Subject', short: 'Subject' }]),
        table('classrooms', [{ id: '3', name: '223', short: '223' }]),
        table('groups', [
          { classid: '1', entireclass: true, id: '4', name: 'Entire class' },
        ]),
        table('lessons', [
          {
            classids: ['1'],
            durationperiods: 2,
            groupids: ['4'],
            id: '5',
            subjectid: '2',
            teacherids: ['-1'],
          },
        ]),
        table('cards', [
          {
            classroomids: ['3'],
            days: '10000',
            id: '6',
            lessonid: '5',
            period: '0',
            weeks: '1',
          },
        ]),
      ],
    },
  },
});

// The same timetable without a card.
const emptyTimetable = () => {
  const payload = timetablePayload();

  payload.r.dbiAccessorRes.tables = payload.r.dbiAccessorRes.tables.filter(
    (entry) => entry.id !== 'cards',
  );

  return payload;
};

const respond = (body: unknown): Promise<Response> =>
  Promise.resolve(Response.json(body));

const stubEduPage = (handler: (url: string) => Promise<Response>) => {
  vi.stubGlobal(
    'fetch',
    vi.fn((url: string) => handler(url)),
  );
};

const collect = () => {
  const tasks: Array<Promise<unknown>> = [];

  return {
    defer: (task: Promise<unknown>) => {
      tasks.push(task);
    },
    settle: () => Promise.all(tasks),
  };
};

const missing = { r: { error: 'Timetable does not exist' } };

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('Archive', () => {
  it('keeps timetables EduPage no longer lists', () => {
    const merged = mergeListings(
      [item('20'), item('28')],
      [item('31', false), { ...item('28'), title: 'renamed' }],
    );

    expect(merged.map((entry) => entry.id)).toEqual(['31', '28', '20']);
    expect(merged[1]?.title).toBe('renamed');
  });

  it('stores each distinct timetable response once', async () => {
    const bucket = new MemoryBucket();

    await expect(
      archiveTimetable(asBucket(bucket), '31', '{"a":1}'),
    ).resolves.toBe(true);
    await expect(
      archiveTimetable(asBucket(bucket), '31', '{"a":1}'),
    ).resolves.toBe(false);
    await expect(
      archiveTimetable(asBucket(bucket), '31', '{"a":2}'),
    ).resolves.toBe(true);

    expect(
      bucket.keys().filter((key) => key.startsWith('timetables/31/')),
    ).toHaveLength(3);
    await expect(readTimetable(asBucket(bucket), '31')).resolves.toMatchObject({
      value: { a: 2 },
    });
  });

  it("ignores EduPage's change counter", async () => {
    const bucket = new MemoryBucket();
    const plain = '{"r":{"x":1,"changeEvents":{"a":1}},"y":{"b":2}}';

    expect(
      withoutChangeEvents(`${plain.slice(0, -1)},"ce":{"ttdocs":6}}`),
    ).toBe(plain);
    expect(withoutChangeEvents(plain)).toBe(plain);

    await archiveTimetable(asBucket(bucket), '28', plain);
    await expect(
      archiveTimetable(
        asBucket(bucket),
        '28',
        `${plain.slice(0, -1)},"ce":{"ttdocs":7}}`,
      ),
    ).resolves.toBe(false);
    expect(
      bucket.keys().filter((key) => key.startsWith('timetables/28/')),
    ).toHaveLength(2);
  });

  it('keeps a newer copy written while an unchanged one is archived', async () => {
    const bucket = new MemoryBucket();
    const older = JSON.stringify({ r: 1 });
    const newer = JSON.stringify({ r: 2 });

    await archiveTimetable(asBucket(bucket), '31', older);

    const head = bucket.head.bind(bucket);

    vi.spyOn(bucket, 'head').mockImplementationOnce(async (key) => {
      const latest = await head(key);

      await archiveTimetable(asBucket(bucket), '31', newer);

      return latest;
    });
    await archiveTimetable(asBucket(bucket), '31', older);

    expect(bucket.objects.get('timetables/31/latest.json')?.text).toBe(newer);
  });
});

describe('Sources', () => {
  it('serves an archived timetable once EduPage drops it', async () => {
    const bucket = new MemoryBucket();
    const first = collect();

    stubEduPage(() => respond(timetablePayload()));

    await expect(
      loadTimetable(asBucket(bucket), '31', first.defer),
    ).resolves.toMatchObject({ source: 'edupage' });
    await first.settle();

    stubEduPage(() => respond(missing));

    const dropped = await loadTimetable(asBucket(bucket), '31', () => {});

    expect(dropped).toMatchObject({ source: 'archive' });
    expect('timetable' in dropped && dropped.timetable.teachers[0]?.name).toBe(
      'Ana T',
    );
  });

  it('serves the archive while EduPage is down', async () => {
    const bucket = new MemoryBucket();
    const first = collect();

    stubEduPage(() => respond(timetablePayload()));
    await loadTimetable(asBucket(bucket), '31', first.defer);
    await first.settle();

    stubEduPage(() => Promise.reject(new Error('offline')));

    await expect(
      loadTimetable(asBucket(bucket), '31', () => {}),
    ).resolves.toMatchObject({ source: 'archive' });
    await expect(
      loadTimetable(asBucket(bucket), '7', () => {}),
    ).rejects.toThrow('offline');
  });

  it('dates an archived copy by when EduPage last gave it', async () => {
    vi.useFakeTimers({ now: 1_000 });

    const bucket = new MemoryBucket();
    const load = async () => {
      const tasks = collect();
      const loaded = [
        await loadTimetableList(asBucket(bucket), tasks.defer),
        await loadTimetable(asBucket(bucket), '31', tasks.defer),
      ];

      await tasks.settle();

      return loaded.map((result) =>
        'fetchedAt' in result ? result.fetchedAt : null,
      );
    };

    stubEduPage((url) =>
      respond(
        url.includes('ttviewer') ? listing(['31', false]) : timetablePayload(),
      ),
    );
    await expect(load()).resolves.toEqual([1_000, 1_000]);

    vi.setSystemTime(2_000);
    await expect(load()).resolves.toEqual([2_000, 2_000]);

    vi.setSystemTime(3_000);
    stubEduPage(() => Promise.reject(new Error('offline')));
    await expect(load()).resolves.toEqual([2_000, 2_000]);
  });

  it('serves the archived copy in place of an empty timetable', async () => {
    const bucket = new MemoryBucket();
    const first = collect();

    stubEduPage(() => respond(timetablePayload()));
    await loadTimetable(asBucket(bucket), '31', first.defer);
    await first.settle();

    stubEduPage(() => respond(emptyTimetable()));

    const result = await loadTimetable(asBucket(bucket), '31', () => {});

    expect(result).toMatchObject({ source: 'archive' });
    expect('timetable' in result && result.timetable.cards).toHaveLength(1);
  });

  it('answers the upstream error when the archived copy no longer parses', async () => {
    const bucket = new MemoryBucket();

    await bucket.put('timetables/31/latest.json', '{"r":{}}', {});
    stubEduPage(() => respond(missing));

    await expect(
      loadTimetable(asBucket(bucket), '31', () => {}),
    ).resolves.toEqual({ error: 'Timetable does not exist', status: 404 });
  });

  it('serves the archived listing in place of an empty one', async () => {
    const bucket = new MemoryBucket();
    const first = collect();

    stubEduPage(() => respond(listing(['31', false])));
    await loadTimetableList(asBucket(bucket), first.defer);
    await first.settle();

    stubEduPage(() => respond(listing()));

    await expect(
      loadTimetableList(asBucket(bucket), () => {}),
    ).resolves.toMatchObject({ source: 'archive', timetables: [{ id: '31' }] });
  });

  it('never archives an empty timetable', async () => {
    const bucket = new MemoryBucket();
    const tasks = collect();

    stubEduPage(() => respond(emptyTimetable()));

    await loadTimetable(asBucket(bucket), '31', tasks.defer);
    await tasks.settle();

    expect(bucket.keys()).toEqual([]);
  });

  it('reports a timetable that was never archived', async () => {
    stubEduPage(() => respond(missing));

    await expect(
      loadTimetable(asBucket(new MemoryBucket()), '7', () => {}),
    ).resolves.toEqual({ error: 'Timetable does not exist', status: 404 });
  });

  it('merges the archived listing and falls back to it', async () => {
    const bucket = new MemoryBucket();
    const first = collect();

    stubEduPage(() => respond(listing(['31', false], ['28', true])));
    await loadTimetableList(asBucket(bucket), first.defer);
    await first.settle();

    stubEduPage(() => respond(listing(['32', false])));

    const merged = await loadTimetableList(asBucket(bucket), () => {});

    expect(merged.timetables.map((entry) => entry.id)).toEqual([
      '32',
      '31',
      '28',
    ]);

    stubEduPage(() => Promise.reject(new Error('offline')));

    const archived = await loadTimetableList(asBucket(bucket), () => {});

    expect(archived.source).toBe('archive');
    await expect(readListing(asBucket(bucket))).resolves.toMatchObject({
      value: [{ id: '31' }, { id: '28' }],
    });
  });

  it('refreshes visible timetables and backfills a few hidden ones', async () => {
    const bucket = new MemoryBucket();
    const hidden = Array.from({ length: 7 }, (_, index): [string, boolean] => [
      String(30 - index),
      true,
    ]);

    stubEduPage((url) =>
      url.includes('ttviewer')
        ? respond(listing(['31', false], ...hidden))
        : respond(timetablePayload()),
    );

    await expect(refreshArchive(asBucket(bucket))).resolves.toEqual([
      '31',
      '30',
      '29',
    ]);
    await expect(refreshArchive(asBucket(bucket))).resolves.toEqual([
      '31',
      '28',
      '27',
    ]);
  });
});

describe('Failed refresh', () => {
  it('fails a refresh served from the archive, archiving nothing', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const bucket = new MemoryBucket();
    const first = collect();

    stubEduPage(() => respond(listing(['31', false])));
    await loadTimetableList(asBucket(bucket), first.defer);
    await first.settle();

    const before = bucket.keys();

    for (const outage of [
      () => Promise.reject(new Error('offline')),
      () => respond(listing()),
    ]) {
      stubEduPage(outage);

      await expect(refreshArchive(asBucket(bucket))).rejects.toMatchObject({
        name: 'ListingUnavailableError',
      });
    }

    expect(bucket.keys()).toEqual(before);
  });

  it.each(['list.json', 'timetables/31/latest.json'])(
    'fails a refresh that could not write %s, after the other writes',
    async (failing) => {
      vi.spyOn(console, 'error').mockImplementation(() => {});
      const bucket = new MemoryBucket();
      const put = bucket.put.bind(bucket);

      vi.spyOn(bucket, 'put').mockImplementation((key, text, options) =>
        key === failing
          ? Promise.reject(new Error('R2 is down'))
          : put(key, text, options),
      );
      stubEduPage((url) =>
        url.includes('ttviewer')
          ? respond(listing(['31', false], ['30', true]))
          : respond(timetablePayload()),
      );

      await expect(refreshArchive(asBucket(bucket))).rejects.toMatchObject({
        name: 'ArchiveWriteError',
      });
      expect(bucket.keys()).toContain('timetables/30/latest.json');
    },
  );

  it('fails a refresh with an empty listing and nothing archived', async () => {
    stubEduPage(() => respond(listing()));

    await expect(
      refreshArchive(asBucket(new MemoryBucket())),
    ).rejects.toMatchObject({ name: 'ListingUnavailableError' });
  });

  it('fails a refresh when EduPage fails for one timetable, after the others', async () => {
    const bucket = new MemoryBucket();

    let requested = 0;

    stubEduPage((url) => {
      if (url.includes('ttviewer'))
        return respond(listing(['31', false], ['32', false]));

      requested += 1;

      return respond(
        requested === 1 ? { r: { error: 'Server error' } } : timetablePayload(),
      );
    });

    await expect(refreshArchive(asBucket(bucket))).rejects.toMatchObject({
      name: 'TimetableUnavailableError',
    });
    expect(
      bucket.keys().filter((key) => key.endsWith('/latest.json')),
    ).toHaveLength(1);
  });
});
