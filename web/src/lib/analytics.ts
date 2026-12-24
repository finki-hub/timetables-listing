/* eslint-disable camelcase -- PostHog option and property names are snake_case. */
import type { CaptureResult, PostHog } from 'posthog-js';

import type { AppPage } from '@/hooks/use-url-state';

import {
  exceptionDimensions,
  observeErrors,
  pageviewReferrerKind,
} from '@/lib/browser-telemetry';

const DEFAULT_POSTHOG_HOST = 'https://eu.i.posthog.com';

// posthog-js is most of the bundle, so it is loaded in its own chunk after the
// app starts. Events captured before it arrives are queued.
const MAX_PENDING_EVENTS = 50;

const posthogKey = import.meta.env.VITE_POSTHOG_KEY?.trim() ?? '';
const configuredHost = import.meta.env.VITE_POSTHOG_HOST?.trim();
const posthogHost =
  configuredHost && configuredHost.length > 0
    ? configuredHost
    : DEFAULT_POSTHOG_HOST;

const SERVICE = 'timetables-listing';
const ANALYTICS_SCHEMA_VERSION = 2;
const MAX_STRING_LENGTH = 64;

const UUID = /^[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}$/u;
const REVISION = /^[\da-f]{40}$/u;
const QUERY_OR_HASH = /[#?]/u;

const PAGES = new Set<unknown>([
  'my',
  'sessions',
  'timetables',
] satisfies AppPage[]);
const SEARCH_TRIGGERS = new Set(['data_update', 'input']);
const WEB_VITALS = ['CLS', 'FCP', 'INP', 'LCP'];

type Properties = Record<string, unknown>;

const isCount = (value: unknown): value is number =>
  typeof value === 'number' && Number.isSafeInteger(value) && value >= 0;

const isShortString = (value: unknown): value is string =>
  typeof value === 'string' &&
  value.length > 0 &&
  value.length <= MAX_STRING_LENGTH;

const stripQueryAndHash = (value: string): string => {
  const end = value.search(QUERY_OR_HASH);

  return end === -1 ? value : value.slice(0, end);
};

const appRevision = (revision: unknown): string | undefined =>
  typeof revision === 'string' && REVISION.test(revision)
    ? revision
    : undefined;

// Never the search text, which can hold a name.
const searchDimensions = (input: Properties): null | Properties => {
  const trigger = input['trigger'];
  const attempt = input['search_attempt_id'];

  if (
    typeof trigger !== 'string' ||
    typeof attempt !== 'string' ||
    !SEARCH_TRIGGERS.has(trigger) ||
    !UUID.test(attempt) ||
    !isCount(input['result_count'])
  ) {
    return null;
  }

  return {
    result_count: input['result_count'],
    search_attempt_id: attempt,
    trigger,
  };
};

const resultClickDimensions = (input: Properties): null | Properties => {
  if (!isCount(input['position']) || !isShortString(input['result_id'])) {
    return null;
  }

  const dimensions: Properties = {
    position: input['position'],
    result_id: input['result_id'],
  };
  const attempt = input['search_attempt_id'];

  if (typeof attempt === 'string' && UUID.test(attempt)) {
    dimensions['search_attempt_id'] = attempt;
  }

  return dimensions;
};

const webVitalsDimensions = (input: Properties): null | Properties => {
  const dimensions: Properties = {};

  // Only the metric values: the `_event` objects carry URLs and DOM targets.
  for (const metric of WEB_VITALS) {
    const key = `$web_vitals_${metric}_value`;
    const value = input[key];

    if (typeof value === 'number' && Number.isFinite(value) && value >= 0) {
      dimensions[key] = value;
    }
  }

  return Object.keys(dimensions).length > 0 ? dimensions : null;
};

const eventDimensions = (
  event: string,
  input: Properties,
): null | Properties => {
  switch (event) {
    case '$exception':
      return exceptionDimensions(input, SERVICE);
    case '$pageview':
      return PAGES.has(input['section'])
        ? {
            referrer_kind: pageviewReferrerKind(input['navigation_type']),
            section: input['section'],
          }
        : null;
    case '$web_vitals':
      return webVitalsDimensions(input);
    case 'calendar_exported':
      return isCount(input['count']) ? { count: input['count'] } : null;
    case 'catalog_search':
      return searchDimensions(input);
    case 'result_clicked':
      return resultClickDimensions(input);
    case 'search_zero_results': {
      const dimensions = searchDimensions(input);

      return dimensions?.['result_count'] === 0 ? dimensions : null;
    }
    default:
      return null;
  }
};

// SDK properties worth keeping. Everything else, such as the referrer, initial
// person properties, the page title and the raw user agent, is dropped.
const SDK_IDS = ['distinct_id', '$device_id', '$session_id', '$window_id'];
const SDK_STRINGS = ['$browser', '$device_type', '$lib', '$lib_version', '$os'];
const SDK_COUNTS = [
  '$screen_height',
  '$screen_width',
  '$viewport_height',
  '$viewport_width',
];
const SDK_URLS = ['$current_url', '$host', '$pathname'];

const sdkProperties = (input: Properties): Properties => {
  const properties: Properties = {};

  for (const key of SDK_IDS) {
    const value = input[key];

    if (typeof value === 'string' && UUID.test(value)) {
      properties[key] = value;
    }
  }
  for (const key of SDK_STRINGS) {
    if (isShortString(input[key])) {
      properties[key] = input[key];
    }
  }
  for (const key of SDK_COUNTS) {
    if (isCount(input[key])) {
      properties[key] = input[key];
    }
  }
  for (const key of SDK_URLS) {
    const value = input[key];

    if (typeof value === 'string') {
      properties[key] = stripQueryAndHash(value);
    }
  }
  if (typeof input['token'] === 'string') {
    properties['token'] = input['token'];
  }

  return properties;
};

// Rebuilds every event from an allowlist, so new SDK defaults and person
// property updates ($set, $set_once) never reach PostHog.
export const sanitizeEvent = (
  event: CaptureResult | null,
  revision: unknown = __APP_REVISION__,
): CaptureResult | null => {
  if (!event || !UUID.test(event.uuid)) {
    return null;
  }

  const input = event.properties;
  const dimensions = eventDimensions(event.event, input);

  if (!dimensions) {
    return null;
  }

  const buildRevision = appRevision(revision);
  const properties: Properties = {
    ...sdkProperties(input),
    ...dimensions,
    $geoip_disable: true,
    $process_person_profile: false,
    analytics_schema_version: ANALYTICS_SCHEMA_VERSION,
    service: SERVICE,
    ...(buildRevision !== undefined && { app_revision: buildRevision }),
  };
  const timestamp =
    event.timestamp instanceof Date &&
    Number.isFinite(event.timestamp.getTime())
      ? event.timestamp
      : undefined;

  return {
    event: event.event,
    properties,
    ...(timestamp && { timestamp }),
    uuid: event.uuid,
  };
};

type PendingEvent = {
  event: string;
  properties: Properties | undefined;
  // Sent explicitly, so queued events keep the time they happened.
  timestamp?: Date;
};

const pendingEvents: PendingEvent[] = [];
const sdk: { client: null | PostHog; loading: null | Promise<void> } = {
  client: null,
  loading: null,
};

const captureSafely = (
  client: PostHog,
  { event, properties, timestamp }: PendingEvent,
) => {
  try {
    client.capture(event, properties, timestamp ? { timestamp } : undefined);
  } catch {
    // Telemetry is best-effort and must never affect app behavior.
  }
};

// Bundled because external scripts are never loaded (see below). A failure
// only loses web vitals, not the rest of the analytics.
const loadWebVitals = async () => {
  try {
    await import('posthog-js/dist/web-vitals');
  } catch {
    // Web vitals are optional.
  }
};

const loadPostHog = async () => {
  try {
    const [{ posthog }] = await Promise.all([
      import('posthog-js'),
      loadWebVitals(),
    ]);

    posthog.init(posthogKey, {
      advanced_disable_feature_flags: true,
      advanced_disable_flags: true,
      api_host: posthogHost,
      autocapture: false,
      before_send: (event) => sanitizeEvent(event),
      capture_dead_clicks: false,
      // The SDK would send messages; browser-telemetry.ts reports errors without.
      capture_exceptions: false,
      capture_heatmaps: false,
      capture_pageleave: false,
      // The pages differ only in the query, which the SDK would not notice or
      // would report on every selection; see capturePageview.
      capture_pageview: false,
      capture_performance: {
        network_timing: false,
        web_vitals: true,
        web_vitals_attribution: false,
      },
      disable_conversations: true,
      disable_external_dependency_loading: true,
      disable_session_recording: true,
      disable_surveys: true,
      disable_web_experiments: true,
      logs: { captureConsoleLogs: false },
      metrics: { network: false },
      persistence: 'memory',
      person_profiles: 'never',
      rageclick: false,
      respect_dnt: true,
      save_campaign_params: false,
      save_referrer: false,
    });
    sdk.client = posthog;

    for (const pending of pendingEvents.splice(0)) {
      captureSafely(posthog, pending);
    }
  } catch {
    // A blocked or failed chunk only disables telemetry.
    pendingEvents.length = 0;
  }
};

export const captureEvent = (event: string, properties?: Properties): void => {
  if (posthogKey.length === 0) {
    return;
  }

  if (sdk.client) {
    captureSafely(sdk.client, { event, properties });
  } else if (pendingEvents.length < MAX_PENDING_EVENTS) {
    // eslint-disable-next-line unicorn/prefer-temporal -- PostHog requires a Date timestamp.
    pendingEvents.push({ event, properties, timestamp: new Date() });
  }
};

const lastView: { page: AppPage | null } = { page: null };

// One view for the page a visit starts on and one for each page opened after.
export const capturePageview = (page: AppPage): void => {
  if (page === lastView.page) {
    return;
  }

  const isFirst = lastView.page === null;

  lastView.page = page;
  captureEvent('$pageview', {
    section: page,
    ...(!isFirst && { navigation_type: 'pushState' }),
  });
};

export const initAnalytics = (): void => {
  if (posthogKey.length === 0 || sdk.loading) {
    return;
  }

  sdk.loading = loadPostHog();
  observeErrors(captureEvent);
};
