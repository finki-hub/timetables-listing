/* eslint-disable camelcase -- PostHog property names are snake_case. */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { Env } from '@/env.js';

const REVISION = 'a'.repeat(40);

vi.mock('@/build-revision.js', () => ({ BUILD_REVISION: REVISION }));

vi.mock('@/sources.js', () => ({
  loadTimetable: vi.fn(),
  loadTimetableList: vi.fn(() => {
    throw new TypeError('secret upstream detail');
  }),
  refreshArchive: vi.fn(),
}));

const { default: worker } = await import('@/index.js');
const { appRevision } = await import('@/analytics.js');
const { loadTimetable, loadTimetableList, refreshArchive } =
  await import('@/sources.js');

const CHROME =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36';
const UPTIME_KUMA = 'Uptime-Kuma/2.0.0';

type Sent = {
  event: string;
  properties: Record<string, unknown>;
};

const env = {
  ARCHIVE: {},
  POSTHOG_HOST: 'https://posthog.test',
  POSTHOG_KEY: 'phc_test',
} as unknown as Env;

const sent: Sent[] = [];
const pending: Array<Promise<unknown>> = [];

const request = async (
  method: string,
  userAgent?: string,
  path = '/timetables',
) => {
  const response = await worker.fetch(
    new Request(`https://timetables-api.finki-hub.com${path}`, {
      headers: userAgent === undefined ? {} : { 'user-agent': userAgent },
      method,
    }),
    env,
    {
      passThroughOnException: vi.fn(),
      waitUntil: (promise: Promise<unknown>) => {
        pending.push(promise);
      },
    } as never,
  );

  await Promise.all(pending.splice(0));

  return response;
};

const runSchedule = async () => {
  worker.scheduled({} as never, env, {
    waitUntil: (promise: Promise<unknown>) => {
      pending.push(promise);
    },
  } as never);

  await Promise.all(pending.splice(0));
};

beforeEach(() => {
  sent.length = 0;
  vi.spyOn(console, 'error').mockImplementation(() => {});
  vi.stubGlobal('caches', {
    default: { match: vi.fn(() => {}), put: vi.fn() },
  });
  vi.stubGlobal(
    'fetch',
    vi.fn((_url: string, init: { body: string; signal: AbortSignal }) => {
      expect(init.signal).toBeInstanceOf(AbortSignal);
      const body = JSON.parse(init.body) as {
        event: string;
        properties: Record<string, unknown>;
      };

      sent.push({ event: body.event, properties: body.properties });

      return Promise.resolve(new Response(null, { status: 200 }));
    }),
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('Scheduled archive refresh', () => {
  it('reports a successful run', async () => {
    vi.spyOn(console, 'log').mockImplementation(() => {});
    await runSchedule();

    expect(sent).toMatchObject([
      {
        event: 'archive_refresh',
        properties: { outcome: 'ok', service: 'timetables-api' },
      },
    ]);
    expect(sent[0]?.properties.duration_ms).toBeTypeOf('number');
  });

  it('reports a failed run by type only', async () => {
    vi.mocked(refreshArchive).mockRejectedValueOnce(
      new TypeError('secret upstream detail'),
    );
    await runSchedule();

    expect(sent).toMatchObject([
      {
        event: '$exception',
        properties: {
          $exception_fingerprint: 'TypeError:scheduled:archive_refresh',
          $exception_list: [{ type: 'TypeError' }],
          route: 'scheduled:archive_refresh',
        },
      },
      { event: 'archive_refresh', properties: { outcome: 'error' } },
    ]);
    expect(sent[0]?.properties).not.toHaveProperty('client_kind');
    expect(JSON.stringify(sent)).not.toContain('secret upstream detail');
  });
});

describe('Scheduled refresh duration', () => {
  it('leaves out the time spent sending analytics', async () => {
    let now = 0;

    vi.spyOn(Date, 'now').mockImplementation(() => now);
    vi.mocked(refreshArchive).mockImplementationOnce(() => {
      now += 7;

      return Promise.reject(new TypeError('failed'));
    });
    vi.stubGlobal(
      'fetch',
      vi.fn((_url: string, init: { body: string }) => {
        now += 5_000;
        sent.push(JSON.parse(init.body) as Sent);

        return Promise.resolve(new Response(null, { status: 200 }));
      }),
    );
    await runSchedule();

    expect(sent[1]?.properties.duration_ms).toBe(7);
  });
});

describe('Worker analytics', () => {
  it('reports handler errors as $exception without the message', async () => {
    const response = await request('GET');

    expect(response.status).toBe(500);

    const exception = sent.find((item) => item.event === '$exception');
    const completed = sent.find((item) => item.event === 'request_completed');

    expect(exception?.properties).toMatchObject({
      $exception_list: [{ type: 'TypeError' }],
      route: '/timetables',
    });
    expect(exception?.properties).not.toHaveProperty('path');
    expect(JSON.stringify(exception)).not.toContain('secret upstream detail');
    expect(completed?.properties).toMatchObject({
      outcome: 'server_error',
      status: 500,
    });
  });

  it('sends anonymous events and no catalog_query', async () => {
    await request('GET');

    expect(sent.length).toBeGreaterThan(0);
    expect(sent.some((item) => item.event === 'catalog_query')).toBe(false);

    for (const item of sent) {
      expect(item.properties).toMatchObject({
        $geoip_disable: true,
        $lib: 'cloudflare-worker',
        $process_person_profile: false,
        analytics_schema_version: 2,
        app_revision: REVISION,
      });
    }
  });

  it('reports the route pattern, not the request path', async () => {
    await worker.fetch(
      new Request('https://timetables-api.finki-hub.com/timetables/987654321'),
      env,
      {
        passThroughOnException: vi.fn(),
        waitUntil: (promise: Promise<unknown>) => {
          pending.push(promise);
        },
      } as never,
    );
    await Promise.all(pending.splice(0));

    const exception = sent.find((item) => item.event === '$exception');

    expect(exception?.properties).toMatchObject({ route: '/timetables/:id' });
    expect(JSON.stringify(sent)).not.toContain('987654321');
  });

  it('only accepts a full commit SHA as the app revision', () => {
    expect(appRevision(REVISION)).toBe(REVISION);
    expect(appRevision('')).toBeUndefined();
    expect(appRevision('abc123')).toBeUndefined();
    expect(appRevision('A'.repeat(40))).toBeUndefined();
    expect(
      appRevision(`${REVISION}
`),
    ).toBeUndefined();
  });

  it('skips analytics for OPTIONS preflights', async () => {
    const response = await request('OPTIONS');

    expect(response.status).toBe(204);
    expect(sent).toHaveLength(0);
  });

  it('reports the endpoint of completed requests, also of a missing timetable', async () => {
    vi.mocked(loadTimetableList).mockResolvedValueOnce({
      fetchedAt: 0,
      source: 'edupage',
      timetables: [],
    });
    vi.mocked(loadTimetable).mockResolvedValueOnce({
      error: 'Timetable does not exist',
      status: 404,
    });

    await request('GET', CHROME);
    await request('GET', CHROME, '/timetables/987654321');

    expect(
      sent.filter((item) => item.event === 'request_completed'),
    ).toMatchObject([
      { properties: { route: '/timetables', status: 200 } },
      { properties: { route: '/timetables/:id', status: 404 } },
    ]);
  });

  it('skips addresses that are not part of the API', async () => {
    const response = await request('GET', CHROME, '/wp-login.php');

    expect(response.status).toBe(404);
    expect(sent).toHaveLength(0);
  });

  it('skips successful monitor, missing User-Agent and HEAD requests', async () => {
    // Four requests each load the listing once.
    for (let index = 0; index < 4; index++) {
      vi.mocked(loadTimetableList).mockResolvedValueOnce({
        fetchedAt: 0,
        source: 'edupage',
        timetables: [],
      });
    }

    const statuses = [
      await request('GET', UPTIME_KUMA),
      await request('GET'),
      await request('HEAD', CHROME),
    ].map((response) => response.status);

    expect(statuses).toEqual([200, 200, 200]);
    expect(
      sent.filter((item) => item.event === 'request_completed'),
    ).toHaveLength(0);

    await request('GET', CHROME);

    expect(
      sent.filter((item) => item.event === 'request_completed'),
    ).toMatchObject([
      { properties: { client_kind: 'browser', outcome: 'ok', status: 200 } },
    ]);
    expect(JSON.stringify(sent)).not.toContain('Chrome/140');
  });

  it.each([
    ['monitor', UPTIME_KUMA],
    ['missing', undefined],
  ])('still reports failures from %s clients', async (kind, userAgent) => {
    const response = await request('GET', userAgent);

    expect(response.status).toBe(500);
    expect(sent.map((item) => item.event)).toHaveLength(2);
    expect(sent.map((item) => item.event)).toEqual(
      expect.arrayContaining(['$exception', 'request_completed']),
    );

    for (const item of sent) {
      expect(item.properties).toMatchObject({ client_kind: kind });
    }

    expect(JSON.stringify(sent)).not.toContain('Uptime-Kuma');
  });
});
