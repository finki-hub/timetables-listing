import type { Env } from '@/env.js';

const DISTINCT_ID = 'timetables-api-worker';
const SEND_TIMEOUT_MS = 5_000;

type ExceptionProperties = {
  path: string;
  route: string;
  service: string;
  type: string;
};

type RequestCompletedProperties = {
  cache_hit?: boolean | undefined;
  duration_ms: number;
  method: string;
  outcome: 'client_error' | 'ok' | 'server_error';
  result_count?: number | undefined;
  route: string;
  service: string;
  status: number;
};

type ZeroResultsProperties = {
  route: string;
  service: string;
};

// Worker events are anonymous: no person profile and no GeoIP lookup.
const sendEvent = async (
  env: Env,
  event: string,
  properties: Record<string, unknown>,
): Promise<void> => {
  if (!env.POSTHOG_KEY || !env.POSTHOG_HOST) {
    return;
  }

  try {
    await fetch(`${env.POSTHOG_HOST}/i/v0/e/`, {
      body: JSON.stringify({
        /* eslint-disable camelcase -- PostHog ingestion API requires snake_case keys. */
        api_key: env.POSTHOG_KEY,
        distinct_id: DISTINCT_ID,
        /* eslint-enable camelcase -- Re-enable after the PostHog payload keys. */
        event,
        properties: {
          ...properties,
          /* eslint-disable camelcase -- PostHog property names are snake_case. */
          $geoip_disable: true,
          $lib: 'cloudflare-worker',
          $process_person_profile: false,
          /* eslint-enable camelcase -- Re-enable after the PostHog properties. */
        },
      }),
      headers: { 'content-type': 'application/json' },
      method: 'POST',
      signal: AbortSignal.timeout(SEND_TIMEOUT_MS),
    });
  } catch {
    //
  }
};

export const captureQueryZeroResults = (
  env: Env,
  { route, service }: ZeroResultsProperties,
): Promise<void> => sendEvent(env, 'query_zero_results', { route, service });

// Only the error type and the route are sent, never the message.
export const captureException = (
  env: Env,
  { path, route, service, type }: ExceptionProperties,
): Promise<void> =>
  sendEvent(env, '$exception', {
    // Without a message or stack, group issues by error type and route.
    // eslint-disable-next-line camelcase -- PostHog property names are snake_case.
    $exception_fingerprint: `${type}:${route}`,
    // eslint-disable-next-line camelcase -- PostHog exception list property is snake_case.
    $exception_list: [
      { mechanism: { handled: false, synthetic: false }, type },
    ],
    path,
    route,
    service,
  });

export const captureRequestCompleted = (
  env: Env,
  properties: RequestCompletedProperties,
): Promise<void> => sendEvent(env, 'request_completed', properties);
