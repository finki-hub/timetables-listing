import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { routePath } from 'hono/route';

import type { Env } from '@/env.js';

import {
  captureArchiveRefresh,
  captureException,
  captureQueryZeroResults,
  captureRequestCompleted,
} from '@/analytics.js';
import { classifyClient, shouldCaptureRequest } from '@/client-kind.js';
import { timetableIdParamSchema } from '@/schemas.js';
import {
  loadTimetable,
  loadTimetableList,
  refreshArchive,
  type Source,
} from '@/sources.js';
import { validate } from '@/utils.js';

const CACHE_BASE = 'https://timetables-api.finki-hub.com';
const SERVICE_NAME = 'timetables-api';
// Stands in for the route on errors of the scheduled refresh.
const REFRESH_ROUTE = 'scheduled:archive_refresh';

const toOutcome = (status: number): 'client_error' | 'ok' | 'server_error' => {
  const errorOutcome = status >= 500 ? 'server_error' : 'client_error';

  return status < 400 ? 'ok' : errorOutcome;
};
type AnalyticsVariables = {
  cacheHit: boolean | undefined;
  resultCount: number | undefined;
};

const TIMETABLE_CACHE_TTL = 3_600; // 1 hour
// An archived response is cached briefly, so EduPage is tried again soon.
const ARCHIVE_CACHE_TTL = 300; // 5 minutes

const responseHeaders = (
  source: Source,
  fetchedAt: number,
): Record<string, string> => ({
  'Cache-Control': `public, max-age=${String(
    source === 'archive' ? ARCHIVE_CACHE_TTL : TIMETABLE_CACHE_TTL,
  )}`,
  // Kept by every cache, so a reader can tell how old the data is.
  'X-Timetables-Fetched-At': String(fetchedAt),
  'X-Timetables-Source': source,
});

const app = new Hono<{ Bindings: Env; Variables: AnalyticsVariables }>()
  .onError((err, c) => {
    console.error(err);

    // Only the error type and the route are reported, never the message.
    c.executionCtx.waitUntil(
      captureException(c.env, {
        // eslint-disable-next-line camelcase -- PostHog property names are snake_case.
        client_kind: classifyClient(c.req.header('user-agent')),
        route: routePath(c),
        service: SERVICE_NAME,
        type: err.constructor.name,
      }),
    );

    return c.json({ error: 'Internal Server Error' }, 500);
  })
  .use(
    '*',
    cors({
      allowMethods: ['GET'],
      exposeHeaders: ['X-Timetables-Fetched-At'],
      origin: '*',
    }),
  )
  .use('*', async (c, next) => {
    const start = Date.now();

    // eslint-disable-next-line n/callback-return -- Post-response analytics must run after next() resolves.
    await next();

    // Handler errors never reach this point as exceptions: Hono passes them to
    // onError, which sets a 500 response, so the status is read from c.res.
    const status = c.res.status;
    const clientKind = classifyClient(c.req.header('user-agent'));

    // The last matched route: the current one is this middleware's own `/*`,
    // which is also the last when no endpoint matched.
    // eslint-disable-next-line @typescript-eslint/no-unsafe-argument -- routePath helper uses loose Context<any> signature.
    const route = routePath(c, -1);
    // An address that is not part of the API is almost always a scanner.
    const isUnknownRoute = status === 404 && route === '/*';

    if (
      isUnknownRoute ||
      !shouldCaptureRequest(c.req.method, status, clientKind)
    ) {
      return;
    }

    const cacheHit = c.get('cacheHit');
    const resultCount = c.get('resultCount');

    c.executionCtx.waitUntil(
      captureRequestCompleted(c.env, {
        // eslint-disable-next-line camelcase -- PostHog property names are snake_case.
        cache_hit: cacheHit,
        // eslint-disable-next-line camelcase -- PostHog property names are snake_case.
        client_kind: clientKind,
        // eslint-disable-next-line camelcase -- PostHog property names are snake_case.
        duration_ms: Date.now() - start,
        method: c.req.method,
        outcome: toOutcome(status),
        // eslint-disable-next-line camelcase -- PostHog property names are snake_case.
        result_count: resultCount,
        route,
        service: SERVICE_NAME,
        status,
      }),
    );
  })
  .get('/timetables', async (c) => {
    const cache = caches.default;
    const cacheKey = `${CACHE_BASE}/timetables`;
    const cachedResponse = await cache.match(cacheKey);

    if (cachedResponse) {
      c.set('cacheHit', true);

      return new Response(cachedResponse.body, cachedResponse);
    }

    const { fetchedAt, source, timetables } = await loadTimetableList(
      c.env.ARCHIVE,
      (task) => {
        c.executionCtx.waitUntil(task);
      },
    );

    c.set('cacheHit', false);
    c.set('resultCount', timetables.length);

    if (timetables.length === 0) {
      c.executionCtx.waitUntil(
        captureQueryZeroResults(c.env, {
          route: '/timetables',
          service: SERVICE_NAME,
        }),
      );
    }

    const response = Response.json(timetables, {
      headers: responseHeaders(source, fetchedAt),
    });

    c.executionCtx.waitUntil(cache.put(cacheKey, response.clone()));

    return response;
  })
  .get(
    '/timetables/:id',
    validate('param', timetableIdParamSchema),
    async (c) => {
      const { id } = c.req.valid('param');
      const cache = caches.default;
      const cacheKey = `${CACHE_BASE}/timetables/${id}`;
      const cachedResponse = await cache.match(cacheKey);

      if (cachedResponse) {
        c.set('cacheHit', true);

        return new Response(cachedResponse.body, cachedResponse);
      }

      const result = await loadTimetable(c.env.ARCHIVE, id, (task) => {
        c.executionCtx.waitUntil(task);
      });

      if ('error' in result) {
        return c.json({ error: result.error }, result.status);
      }

      const { fetchedAt, source, timetable } = result;

      c.set('cacheHit', false);
      c.set('resultCount', timetable.cards.length);

      if (timetable.cards.length === 0) {
        c.executionCtx.waitUntil(
          captureQueryZeroResults(c.env, {
            route: '/timetables/:id',
            service: SERVICE_NAME,
          }),
        );
      }

      const response = Response.json(timetable, {
        headers: responseHeaders(source, fetchedAt),
      });

      c.executionCtx.waitUntil(cache.put(cacheKey, response.clone()));

      return response;
    },
  );

const refresh = async (env: Env): Promise<void> => {
  const start = Date.now();
  let failure: string | undefined;

  try {
    console.log('Archive refreshed', await refreshArchive(env.ARCHIVE));
  } catch (error) {
    console.error('Archive refresh failed', error);
    failure = error instanceof Error ? error.constructor.name : 'Error';
  }

  // Measured before anything is sent, so it covers the refresh alone.
  const duration = Date.now() - start;

  if (failure !== undefined) {
    await captureException(env, {
      route: REFRESH_ROUTE,
      service: SERVICE_NAME,
      type: failure,
    });
  }

  await captureArchiveRefresh(env, {
    // eslint-disable-next-line camelcase -- PostHog property names are snake_case.
    duration_ms: duration,
    outcome: failure === undefined ? 'ok' : 'error',
    service: SERVICE_NAME,
  });
};

export default {
  fetch: app.fetch,
  // Hourly (wrangler.toml): archive the listing, the visible timetables and
  // a few not archived yet, so old timetables are kept even if no one
  // requests them before EduPage drops them.
  scheduled: (_controller, env, context) => {
    context.waitUntil(refresh(env));
  },
} satisfies ExportedHandler<Env>;
