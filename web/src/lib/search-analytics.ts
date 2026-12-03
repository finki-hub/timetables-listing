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
  // What is searched (the view). A new scope starts a new search.
  scope: string;
};

type Capture = (event: string, properties: Record<string, unknown>) => void;

// One search attempt per settled query and scope. A data reload or a version
// switch only starts a new attempt (trigger `data_update`) when the result
// count changes; a new query or scope is a new search (trigger `input`).
export const createSearchAnalytics = (capture: Capture = captureEvent) => {
  type SettledSearch = {
    count: number;
    id: string;
    query: string;
    scope: string;
  };

  let state: SearchState = { count: 0, query: '', ready: false, scope: '' };
  let settled: SettledSearch | undefined;
  let timer: ReturnType<typeof setTimeout> | undefined;

  const clearTimer = () => {
    clearTimeout(timer);
    timer = undefined;
  };

  const isSameSearch = () =>
    settled?.query === state.query && settled.scope === state.scope;

  const isSettled = () => isSameSearch() && settled?.count === state.count;

  const settle = () => {
    timer = undefined;

    const { count, query, ready, scope } = state;

    if (!ready || query.length === 0 || isSettled()) {
      return;
    }

    const trigger = isSameSearch() ? 'data_update' : 'input';
    const id = crypto.randomUUID();

    settled = { count, id, query, scope };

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
  scope,
}: SearchState): SearchAnalytics => {
  const [analytics] = useState(createSearchAnalytics);

  useEffect(() => {
    analytics.update({ count, query, ready, scope });
  }, [analytics, count, query, ready, scope]);

  useEffect(
    () => () => {
      analytics.dispose();
    },
    [analytics],
  );

  return analytics;
};
