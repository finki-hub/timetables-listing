/* eslint-disable camelcase -- PostHog property names are snake_case. */
import type { CaptureResult } from 'posthog-js';

import { describe, expect, it } from 'vitest';

import { sanitizeEvent } from '@/lib/analytics';

const UUID = '0190a1b2-c3d4-7e5f-8a9b-0c1d2e3f4a5b';
const ATTEMPT = '6f1e2d3c-4b5a-4968-8776-655443322110';
const REVISION = 'c'.repeat(40);
const TIMESTAMP = '2026-12-01T10:00:00Z';

const sdkDefaults = {
  $browser: 'Firefox',
  $browser_language: 'mk-MK',
  $current_url: 'https://rasporedi.finki-hub.com/?q=secret&view=teacher#top',
  $device_id: UUID,
  $device_type: 'Desktop',
  $host: 'rasporedi.finki-hub.com',
  $initial_referrer: 'https://example.com/?q=secret',
  $insert_id: 'abc',
  $lib: 'web',
  $lib_version: '1.455.4',
  $os: 'Windows',
  $pathname: '/',
  $raw_user_agent: 'Mozilla/5.0',
  $referrer: 'https://example.com/private',
  $screen_height: 1_080,
  $screen_width: 1_920,
  $session_id: UUID,
  $set: { email: 'someone@example.com' },
  $timezone: 'Europe/Skopje',
  $viewport_height: 900,
  $viewport_width: 1_600,
  $window_id: UUID,
  distinct_id: UUID,
  title: 'Распореди',
  token: 'phc_test',
};

const event = (
  name: string,
  properties: Record<string, unknown>,
): CaptureResult => ({
  $set_once: { $initial_current_url: 'https://example.com/?q=secret' },
  event: name,
  properties: { ...sdkDefaults, ...properties },
  // eslint-disable-next-line unicorn/prefer-temporal -- PostHog uses Date timestamps.
  timestamp: new Date(TIMESTAMP),
  uuid: UUID,
});

const safeProperties = {
  $browser: 'Firefox',
  $current_url: 'https://rasporedi.finki-hub.com/',
  $device_id: UUID,
  $device_type: 'Desktop',
  $geoip_disable: true,
  $host: 'rasporedi.finki-hub.com',
  $lib: 'web',
  $lib_version: '1.455.4',
  $os: 'Windows',
  $pathname: '/',
  $process_person_profile: false,
  $screen_height: 1_080,
  $screen_width: 1_920,
  $session_id: UUID,
  $viewport_height: 900,
  $viewport_width: 1_600,
  $window_id: UUID,
  analytics_schema_version: 2,
  app_revision: REVISION,
  distinct_id: UUID,
  service: 'timetables-listing',
  token: 'phc_test',
};

const search = {
  result_count: 0,
  search_attempt_id: ATTEMPT,
  trigger: 'input',
};

describe('sanitizeEvent', () => {
  it('keeps only allowlisted SDK properties on a pageview', () => {
    const result = sanitizeEvent(
      event('$pageview', { section: 'sessions' }),
      REVISION,
    );

    expect(result).toEqual({
      event: '$pageview',
      properties: {
        ...safeProperties,
        referrer_kind: 'direct',
        section: 'sessions',
      },
      // eslint-disable-next-line unicorn/prefer-temporal -- PostHog uses Date timestamps.
      timestamp: new Date(TIMESTAMP),
      uuid: UUID,
    });
    expect(JSON.stringify(result)).not.toContain('secret');
  });

  it('drops a pageview without a known section', () => {
    expect(sanitizeEvent(event('$pageview', {}))).toBeNull();
    expect(sanitizeEvent(event('$pageview', { section: 'secret' }))).toBeNull();
  });

  it('keeps a search without its text', () => {
    const result = sanitizeEvent(
      event('catalog_search', {
        ...search,
        query: 'secret',
        result_count: 3,
      }),
      REVISION,
    );

    expect(result?.properties).toEqual({
      ...safeProperties,
      result_count: 3,
      search_attempt_id: ATTEMPT,
      trigger: 'input',
    });
  });

  it('drops searches without an attempt id or a known trigger', () => {
    expect(sanitizeEvent(event('search_zero_results', search))).not.toBeNull();
    expect(
      sanitizeEvent(
        event('catalog_search', { ...search, search_attempt_id: 'x' }),
      ),
    ).toBeNull();
    expect(
      sanitizeEvent(event('catalog_search', { ...search, trigger: 'other' })),
    ).toBeNull();
    expect(
      sanitizeEvent(
        event('search_zero_results', { ...search, result_count: 2 }),
      ),
    ).toBeNull();
  });

  it('keeps result clicks with an optional attempt id', () => {
    const click = sanitizeEvent(
      event('result_clicked', {
        position: 2,
        result_id: '-17',
        search_attempt_id: ATTEMPT,
      }),
    );
    const unlinked = sanitizeEvent(
      event('result_clicked', { position: 0, result_id: '5' }),
    );

    expect(click?.properties).toMatchObject({
      position: 2,
      result_id: '-17',
      search_attempt_id: ATTEMPT,
    });
    expect(unlinked?.properties).not.toHaveProperty('search_attempt_id');
  });

  it('keeps only web vitals metric values', () => {
    const result = sanitizeEvent(
      event('$web_vitals', {
        $web_vitals_LCP_event: {
          $current_url: 'https://rasporedi.finki-hub.com/?q=secret',
        },
        $web_vitals_LCP_value: 1_234.5,
      }),
    );

    expect(result?.properties).toMatchObject({
      $web_vitals_LCP_value: 1_234.5,
    });
    expect(result?.properties).not.toHaveProperty('$web_vitals_LCP_event');
    expect(JSON.stringify(result)).not.toContain('secret');
  });

  it('drops unknown and malformed exception events', () => {
    expect(sanitizeEvent(event('$exception', {}))).toBeNull();
    expect(sanitizeEvent(event('$autocapture', {}))).toBeNull();
    expect(sanitizeEvent(event('$set', {}))).toBeNull();
    expect(sanitizeEvent(null)).toBeNull();
  });

  it('omits an invalid app revision', () => {
    const invalid = sanitizeEvent(
      event('$pageview', { section: 'my' }),
      'main',
    );
    const missing = sanitizeEvent(event('$pageview', { section: 'my' }), null);

    expect(invalid?.properties).not.toHaveProperty('app_revision');
    expect(missing?.properties).not.toHaveProperty('app_revision');
  });
});
