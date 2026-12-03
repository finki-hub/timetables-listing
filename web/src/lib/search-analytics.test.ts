/* eslint-disable camelcase -- PostHog property names are snake_case. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  createSearchAnalytics,
  SEARCH_SETTLE_MS,
} from '@/lib/search-analytics';

const UUID = /^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/u;

const setup = () => {
  type Captured = [string, Record<string, unknown>];
  const captured: Captured[] = [];
  const analytics = createSearchAnalytics((event, properties) => {
    captured.push([event, properties]);
  });
  const searches = () =>
    captured
      .filter(([event]) => event === 'catalog_search')
      .map(([, properties]) => properties);

  return { analytics, captured, searches };
};

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

describe('createSearchAnalytics', () => {
  it('captures a settled query once with an attempt id', () => {
    const { analytics, searches } = setup();

    analytics.update({ count: 10, query: 'Б', ready: true, scope: 'course' });
    vi.advanceTimersByTime(100);
    analytics.update({ count: 3, query: ' Б1 ', ready: true, scope: 'course' });
    vi.advanceTimersByTime(SEARCH_SETTLE_MS);

    const [search, ...rest] = searches();

    expect(rest).toHaveLength(0);
    expect(search).toEqual({
      query: 'Б1',
      result_count: 3,
      search_attempt_id: search?.['search_attempt_id'],
      trigger: 'input',
    });
    expect(search?.['search_attempt_id']).toMatch(UUID);
  });

  it('starts an input attempt when the scope changes', () => {
    const { analytics, searches } = setup();

    analytics.update({ count: 3, query: 'Б1', ready: true, scope: 'teacher' });
    vi.advanceTimersByTime(SEARCH_SETTLE_MS);
    analytics.update({ count: 0, query: 'Б1', ready: true, scope: 'course' });
    vi.advanceTimersByTime(SEARCH_SETTLE_MS);

    expect(searches()).toMatchObject([
      { result_count: 3, trigger: 'input' },
      { result_count: 0, trigger: 'input' },
    ]);
  });

  it('does not repeat a search when a reload keeps the result count', () => {
    const { analytics, searches } = setup();

    analytics.update({ count: 3, query: 'Б1', ready: true, scope: 'course' });
    vi.advanceTimersByTime(SEARCH_SETTLE_MS);
    analytics.update({ count: 0, query: 'Б1', ready: false, scope: 'course' });
    analytics.update({ count: 3, query: 'Б1', ready: true, scope: 'course' });
    vi.advanceTimersByTime(SEARCH_SETTLE_MS);

    expect(searches()).toHaveLength(1);
  });

  it('starts a data_update attempt when a reload changes the count', () => {
    const { analytics, captured, searches } = setup();

    analytics.update({ count: 3, query: 'Б1', ready: true, scope: 'course' });
    vi.advanceTimersByTime(SEARCH_SETTLE_MS);
    analytics.update({ count: 0, query: 'Б1', ready: false, scope: 'course' });
    vi.advanceTimersByTime(SEARCH_SETTLE_MS);
    analytics.update({ count: 0, query: 'Б1', ready: true, scope: 'course' });
    vi.advanceTimersByTime(SEARCH_SETTLE_MS);

    const [first, second] = searches();

    expect(second).toMatchObject({ result_count: 0, trigger: 'data_update' });
    expect(second?.['search_attempt_id']).not.toBe(
      first?.['search_attempt_id'],
    );
    expect(captured.at(-1)?.[0]).toBe('search_zero_results');
  });

  it('ignores counts while the timetable is loading', () => {
    const { analytics, captured } = setup();

    analytics.update({ count: 0, query: 'Б1', ready: false, scope: 'course' });
    vi.advanceTimersByTime(SEARCH_SETTLE_MS * 2);

    expect(captured).toHaveLength(0);
  });

  it('links a result click to the settled search', () => {
    const { analytics, captured, searches } = setup();

    analytics.update({ count: 3, query: 'Б1', ready: true, scope: 'course' });
    vi.advanceTimersByTime(SEARCH_SETTLE_MS);
    analytics.captureResultClick(1, '-17');

    expect(captured.at(-1)).toEqual([
      'result_clicked',
      {
        position: 1,
        result_id: '-17',
        search_attempt_id: searches()[0]?.['search_attempt_id'],
      },
    ]);
  });

  it('settles a pending search when a result is clicked', () => {
    const { analytics, captured } = setup();

    analytics.update({ count: 3, query: 'Б1', ready: true, scope: 'course' });
    analytics.captureResultClick(0, '5');

    expect(captured.map(([event]) => event)).toEqual([
      'catalog_search',
      'result_clicked',
    ]);
    expect(captured[1]?.[1]['search_attempt_id']).toBe(
      captured[0]?.[1]['search_attempt_id'],
    );
  });

  it('sends a click without a search when there is no query', () => {
    const { analytics, captured } = setup();

    analytics.update({ count: 40, query: '', ready: true, scope: 'course' });
    analytics.captureResultClick(4, '9');

    expect(captured).toEqual([
      ['result_clicked', { position: 4, result_id: '9' }],
    ]);
  });

  it('starts a new attempt when the same query is typed again', () => {
    const { analytics, searches } = setup();

    analytics.update({ count: 3, query: 'Б1', ready: true, scope: 'course' });
    vi.advanceTimersByTime(SEARCH_SETTLE_MS);
    analytics.update({ count: 40, query: '', ready: true, scope: 'course' });
    analytics.update({ count: 3, query: 'Б1', ready: true, scope: 'course' });
    vi.advanceTimersByTime(SEARCH_SETTLE_MS);

    expect(searches()).toHaveLength(2);
    expect(searches()[1]).toMatchObject({ trigger: 'input' });
  });

  it('stops after dispose', () => {
    const { analytics, captured } = setup();

    analytics.update({ count: 3, query: 'Б1', ready: true, scope: 'course' });
    analytics.dispose();
    vi.advanceTimersByTime(SEARCH_SETTLE_MS);

    expect(captured).toHaveLength(0);
  });
});
