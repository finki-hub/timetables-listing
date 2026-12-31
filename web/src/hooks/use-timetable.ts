import { useCallback, useEffect, useMemo, useState } from 'react';

import type { ViewMode } from '@/lib/types';

import { useCourseNames } from '@/hooks/use-course-names';
import { fetchTimetable, fetchTimetables } from '@/lib/api';
import { splitCardDays } from '@/lib/planner';
import {
  courseOptions,
  findEntityByName,
  lessonTitle,
  matchesSearch,
  normalizeSearch,
  type SearchOption,
} from '@/lib/schedule';

import type {
  NamedEntity,
  ParsedTimetable,
  TimetableCard,
  TimetableListItem,
} from '../../../api/src/types';

type LoadErrorKind = 'network' | 'server';

type LoadState = {
  error: LoadErrorKind | null;
  isListLoading: boolean;
  isTimetableLoading: boolean;
  outdatedSince: null | number;
  timetable: null | ParsedTimetable;
  timetables: TimetableListItem[];
};

type UseTimetableParams = {
  entityId: null | string;
  onVersionFallback?: (versionId: string) => void;
  preferredEntityName?: null | string;
  query: string;
  versionId: null | string;
  view: ViewMode;
};

const initialLoadState: LoadState = {
  error: null,
  isListLoading: true,
  isTimetableLoading: false,
  outdatedSince: null,
  timetable: null,
  timetables: [],
};

const noop = () => {};

const entitiesForView = (
  timetable: null | ParsedTimetable,
  view: ViewMode,
): SearchOption[] => {
  if (!timetable) {
    return [];
  }
  if (view === 'teacher') {
    return timetable.teachers;
  }
  if (view === 'classroom') {
    return timetable.classrooms;
  }
  return view === 'subject'
    ? courseOptions(timetable.subjects)
    : timetable.classes;
};

const cardsForEntity = (
  cards: TimetableCard[],
  view: ViewMode,
  selected: NamedEntity,
) =>
  cards.filter((card) => {
    if (view === 'class') {
      return card.classes.some((entity) => entity.id === selected.id);
    }

    if (view === 'teacher') {
      return card.teachers.some((entity) => entity.id === selected.id);
    }

    return view === 'subject'
      ? lessonTitle(card.subject.name) === selected.name
      : card.classrooms.some((entity) => entity.id === selected.id);
  });

const resolveEntity = ({
  entities,
  entityId,
  preferredName,
  timetable,
  view,
}: {
  entities: NamedEntity[];
  entityId: null | string;
  preferredName: null | string;
  timetable: ParsedTimetable;
  view: ViewMode;
}) => {
  if (view === 'subject') {
    const subject = timetable.subjects.find(({ id }) => id === entityId);
    const name = subject?.name ?? preferredName;
    return (
      (subject === undefined
        ? findEntityByName(entities, entityId && lessonTitle(entityId))
        : undefined) ??
      (name
        ? entities.find((course) => course.name === lessonTitle(name))
        : undefined)
    );
  }
  return (
    entities.find((entity) => entity.id === entityId) ??
    findEntityByName(entities, entityId, view === 'classroom') ??
    entities.find((entity) => entity.name === preferredName)
  );
};

const collator = new Intl.Collator('en');

// Courses are found by their shown names too. Those that are not in
// Macedonian no longer follow the order of the timetable.
const shownCourses = (
  courses: SearchOption[],
  courseName: (name: string) => string,
) => {
  const shown = courses.map((course) => ({
    course,
    name: courseName(course.name),
  }));
  return shown.every(({ course, name }) => course.name === name)
    ? courses
    : shown
        .toSorted((left, right) => collator.compare(left.name, right.name))
        .map(({ course, name }) => ({
          ...course,
          aliases: [...(course.aliases ?? []), name],
        }));
};

const useFilteredEntities = (
  entities: SearchOption[],
  query: string,
  view: ViewMode,
) => {
  const courseName = useCourseNames();
  const options = useMemo(
    () => (view === 'subject' ? shownCourses(entities, courseName) : entities),
    [courseName, entities, view],
  );
  const normalizedQuery = normalizeSearch(query);

  return useMemo(
    () =>
      normalizedQuery.length === 0
        ? options
        : options.filter((entity) => matchesSearch(entity, normalizedQuery)),
    [normalizedQuery, options],
  );
};

const defaultTimetable = (timetables: TimetableListItem[]) =>
  timetables.find((timetable) => !timetable.hidden) ?? timetables.at(0) ?? null;

// fetch rejects with a TypeError only when the request itself fails.
const loadErrorKind = (error: unknown): LoadErrorKind =>
  error instanceof TypeError ? 'network' : 'server';

const useTimetable = ({
  entityId,
  onVersionFallback,
  preferredEntityName = null,
  query,
  versionId,
  view,
}: UseTimetableParams) => {
  const [state, setState] = useState<LoadState>(initialLoadState);
  const [listAttempt, setListAttempt] = useState(0);
  const [timetableAttempt, setTimetableAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();

    const loadTimetables = async () => {
      setState((current) => ({
        ...current,
        error: null,
        isListLoading: true,
      }));
      try {
        const timetables = await fetchTimetables(controller.signal);
        if (!controller.signal.aborted) {
          setState((current) => ({
            ...current,
            error: null,
            isListLoading: false,
            isTimetableLoading: timetables.length > 0,
            timetables,
          }));
        }
      } catch (error) {
        if (!controller.signal.aborted) {
          setState((current) => ({
            ...current,
            error: loadErrorKind(error),
            isListLoading: false,
            isTimetableLoading: false,
            timetable: null,
            timetables: [],
          }));
        }
      }
    };

    void loadTimetables();
    return () => {
      controller.abort();
    };
  }, [listAttempt]);

  const selectedVersion = useMemo<null | TimetableListItem>(() => {
    const timetables = state.timetables;
    return timetables.length === 0
      ? null
      : (timetables.find((candidate) => candidate.id === versionId) ??
          defaultTimetable(timetables));
  }, [state.timetables, versionId]);

  useEffect(() => {
    if (!versionId || !selectedVersion || selectedVersion.id === versionId) {
      return;
    }

    onVersionFallback?.(selectedVersion.id);
  }, [onVersionFallback, selectedVersion, versionId]);

  useEffect(() => {
    if (!selectedVersion) {
      setState((current) => ({
        ...current,
        isTimetableLoading: false,
        timetable: null,
      }));
      return noop;
    }

    const controller = new AbortController();
    const selectedVersionId = selectedVersion.id;

    const loadTimetable = async () => {
      setState((current) => ({
        ...current,
        error: null,
        isTimetableLoading: true,
        timetable: null,
      }));
      try {
        const loaded = await fetchTimetable(
          selectedVersionId,
          controller.signal,
        );
        if (!controller.signal.aborted) {
          setState((current) => ({
            ...current,
            error: null,
            isTimetableLoading: false,
            ...loaded,
          }));
        }
      } catch (error) {
        if (!controller.signal.aborted) {
          setState((current) => ({
            ...current,
            error: loadErrorKind(error),
            isTimetableLoading: false,
            timetable: null,
          }));
        }
      }
    };

    void loadTimetable();
    return () => {
      controller.abort();
    };
  }, [selectedVersion, timetableAttempt]);

  // The selected version changes one render before the fetch effect runs.
  // Never present the previous version's lessons under the new heading.
  const changingVersion =
    state.timetable !== null && state.timetable.id !== selectedVersion?.id;
  const activeTimetable = changingVersion ? null : state.timetable;
  const timetable = useMemo(
    () =>
      activeTimetable && {
        ...activeTimetable,
        ...splitCardDays(activeTimetable.cards),
      },
    [activeTimetable],
  );
  const entities = useMemo(
    () => entitiesForView(timetable, view),
    [timetable, view],
  );
  const filteredEntities = useFilteredEntities(entities, query, view);
  // The preview stays put while the user searches. Only explicit
  // selections are written to the user's preferences.
  const selectedEntity = useMemo(
    () =>
      timetable
        ? (resolveEntity({
            entities,
            entityId,
            preferredName: preferredEntityName,
            timetable,
            view,
          }) ??
          entities.find(
            (entity) =>
              cardsForEntity(timetable.cards, view, entity).length > 0,
          ) ??
          entities[0] ??
          null)
        : null,
    [entities, entityId, preferredEntityName, timetable, view],
  );
  const visibleCards = useMemo(
    () =>
      timetable === null || selectedEntity === null
        ? []
        : cardsForEntity(timetable.cards, view, selectedEntity),
    [selectedEntity, timetable, view],
  );

  const hasTimetables = state.timetables.length > 0;
  const retry = useCallback(() => {
    if (hasTimetables) {
      setTimetableAttempt((attempt) => attempt + 1);
    } else {
      setListAttempt((attempt) => attempt + 1);
    }
  }, [hasTimetables]);

  return {
    entities,
    error: state.error,
    filteredEntities,
    isListLoading: state.isListLoading,
    isLoading:
      state.isListLoading || state.isTimetableLoading || changingVersion,
    // Only the current timetable still changes.
    outdatedSince:
      activeTimetable?.id === defaultTimetable(state.timetables)?.id
        ? state.outdatedSince
        : null,
    retry,
    selectedEntity,
    selectedVersion,
    timetable,
    versions: state.timetables,
    visibleCards,
  };
};

export { useTimetable };
