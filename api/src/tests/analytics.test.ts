/* eslint-disable camelcase -- PostHog property names are snake_case. */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { Env } from '@/env.js';

vi.mock('@/sources.js', () => ({
  loadTimetable: vi.fn(),
  loadTimetableList: vi.fn(() => {
    throw new TypeError('secret upstream detail');
  }),
  refreshArchive: vi.fn(),
}));

const { default: worker } = await import('@/index.js');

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

const request = async (method: string) => {
  const response = await worker.fetch(
    new Request('https://timetables-api.finki-hub.com/timetables', { method }),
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

describe('Worker analytics', () => {
  it('reports handler errors as $exception without the message', async () => {
    const response = await request('GET');

    expect(response.status).toBe(500);

    const exception = sent.find((item) => item.event === '$exception');
    const completed = sent.find((item) => item.event === 'request_completed');

    expect(exception?.properties).toMatchObject({
      $exception_list: [{ type: 'TypeError' }],
      path: '/timetables',
      route: '/timetables',
    });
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
      });
    }
  });

  it('skips analytics for OPTIONS preflights', async () => {
    const response = await request('OPTIONS');

    expect(response.status).toBe(204);
    expect(sent).toHaveLength(0);
  });
});
