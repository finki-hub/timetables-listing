/* eslint-disable camelcase -- PostHog property names are snake_case. */
import { useEffect, useState } from 'react';

import { captureEvent, trimQuery } from '@/lib/analytics';

export const SEARCH_SETTLE_MS = 500;

export type SearchState = {
  // How many entities match the query.
  count: number;
  query: string;
  // False while the timetable loads, when the count means nothing.
  ready: boolean;
};

type Capture = (event: string, properties: Record<string, unknown>) => void;

// One search attempt per settled query. A data reload or a version switch only
// starts a new attempt (trigger `data_update`) when the result count changes.
export const createSearchAnalytics = (capture: Capture = captureEvent) => {
  type SettledSearch = {
    count: number;
    id: string;
    query: string;
  };

  let state: SearchState = { count: 0, query: '', ready: false };
  let settled: SettledSearch | undefined;
  let timer: ReturnType<typeof setTimeout> | undefined;

  const clearTimer = () => {
    clearTimeout(timer);
    timer = undefined;
  };

  const isSettled = () =>
    settled?.query === state.query && settled.count === state.count;

  const settle = () => {
    timer = undefined;

    const { count, query, ready } = state;

    if (!ready || query.length === 0 || isSettled()) {
      return;
    }

    const trigger = settled?.query === query ? 'data_update' : 'input';
    const id = crypto.randomUUID();

    settled = { count, id, query };

    const properties = {
      query: trimQuery(query),
      result_count: count,
      search_attempt_id: id,
      trigger,
    };

    capture('catalog_search', properties);
    if (count === 0) {
      capture('search_zero_results', properties);
    }
  };

  const update = (next: SearchState) => {
    state = { ...next, query: next.query.trim() };
    clearTimer();

    if (state.query.length === 0) {
      settled = undefined;
      return;
    }

    if (state.ready && !isSettled()) {
      timer = setTimeout(settle, SEARCH_SETTLE_MS);
    }
  };

  // A click settles a search that is still waiting for its timer.
  const getSearchAttemptId = () => {
    if (timer !== undefined) {
      clearTimer();
      settle();
    }

    return state.ready && isSettled() ? settled?.id : undefined;
  };

  const captureResultClick = (position: number, resultId: string) => {
    const searchAttemptId = getSearchAttemptId();

    capture('result_clicked', {
      position,
      result_id: resultId,
      ...(searchAttemptId && { search_attempt_id: searchAttemptId }),
    });
  };

  const dispose = () => {
    clearTimer();
    settled = undefined;
  };

  return { captureResultClick, dispose, getSearchAttemptId, update };
};

export type SearchAnalytics = ReturnType<typeof createSearchAnalytics>;

export const useSearchAnalytics = ({
  count,
  query,
  ready,
}: SearchState): SearchAnalytics => {
  const [analytics] = useState(createSearchAnalytics);

  useEffect(() => {
    analytics.update({ count, query, ready });
  }, [analytics, count, query, ready]);

  useEffect(
    () => () => {
      analytics.dispose();
    },
    [analytics],
  );

  return analytics;
};
