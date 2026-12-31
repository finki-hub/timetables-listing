import { ArchiveIcon, type LucideIcon, TriangleAlertIcon } from 'lucide-react';
import { type ReactNode, useEffect, useMemo, useState } from 'react';

import type { useMySchedule } from '@/hooks/use-my-schedule';
import type { useTimetable } from '@/hooks/use-timetable';
import type { UrlState, useUrlState } from '@/hooks/use-url-state';
import type { SearchAnalytics } from '@/lib/search-analytics';
import type { ViewMode } from '@/lib/types';

import { LessonFilter } from '@/components/CardBlock';
import { ContextBar } from '@/components/ContextBar';
import { LoadError } from '@/components/LoadError';
import { NowNextBanner } from '@/components/NowNextBanner';
import { TimetableControls } from '@/components/TimetableControls';
import { TimetableGrid } from '@/components/TimetableGrid';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { VersionSelect } from '@/components/VersionSelect';
import { courseName } from '@/lib/course-names';
import { dayLabel } from '@/lib/exams';
import { format, t } from '@/lib/i18n';
import {
  findConflicts,
  isWithinRange,
  lessonType,
  type LessonType,
  parseVersion,
  type SkopjeNow,
  skopjeNow,
} from '@/lib/schedule';
import { cn } from '@/lib/utils';

import type { NamedEntity, TimetableCard } from '../../../api/src/types';

type SchedulePageProps = {
  mySchedule: ReturnType<typeof useMySchedule>;
  now: SkopjeNow;
  onSelectEntity: (view: ViewMode, entity: NamedEntity, query?: string) => void;
  onVersionChange: (versionId: string) => void;
  searchAnalytics: SearchAnalytics;
  setUrlState: ReturnType<typeof useUrlState>[1];
  timetable: ReturnType<typeof useTimetable>;
  urlState: UrlState;
};

const WORK_DAYS = 5;
const UNDO_MS = 10_000;

const noop = () => {};

const buildShareUrl = (
  view: ViewMode,
  versionId: null | string,
  entityId: null | string,
) => {
  const url = new URL(location.origin + location.pathname);

  if (versionId) {
    url.searchParams.set('version', versionId);
  }
  if (view !== 'class') {
    url.searchParams.set('view', view);
  }
  if (entityId) {
    url.searchParams.set('entity', entityId);
  }

  return url.href;
};

const scheduleMeta = (
  version: ReturnType<typeof useTimetable>['selectedVersion'],
  now: SkopjeNow,
) => {
  const info = version ? parseVersion(version.title) : null;
  const range = info?.range ?? null;
  const isCurrentVersion = isWithinRange(now.date, range);
  const isWorkDay = now.dayIndex < WORK_DAYS;

  return {
    isCurrentVersion,
    nowMinutes: isCurrentVersion && isWorkDay ? now.minutes : null,
    range,
    todayIndex: isCurrentVersion && isWorkDay ? now.dayIndex : null,
    versionId: version?.id ?? null,
    versionText: info?.rangeLabel
      ? `${info.label}, ${info.rangeLabel}`
      : (info?.label ?? ''),
  };
};

const ConflictNotice = ({ count }: { count: number }) => (
  <output className="flex items-center gap-2 max-lg:col-span-full max-lg:row-start-2 text-xs text-destructive sm:text-sm print:hidden">
    <TriangleAlertIcon
      aria-hidden="true"
      className="size-4 shrink-0 text-destructive"
    />
    <span>
      {count} <span className="max-sm:hidden">{t.conflicts.count}</span>
      <span className="sm:hidden">{t.conflicts.countShort}</span>
    </span>
  </output>
);

type NoticeProps = {
  actionLabel?: string;
  children: ReactNode;
  icon: LucideIcon;
  onAction?: () => void;
};

const Notice = ({
  actionLabel,
  children,
  icon: Icon,
  onAction,
}: NoticeProps) => (
  <output className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-xl border bg-muted/40 p-3 text-sm print:hidden">
    <span className="flex min-w-0 flex-1 items-center gap-2">
      <Icon
        aria-hidden="true"
        className="size-4 shrink-0 text-muted-foreground"
      />
      <span className="min-w-0">{children}</span>
    </span>
    {onAction ? (
      <Button
        onClick={onAction}
        size="sm"
        type="button"
        variant="outline"
      >
        {actionLabel}
      </Button>
    ) : null}
  </output>
);

type MySchedule = ReturnType<typeof useMySchedule>;

// Clearing is instant, so keep what was cleared for a while to offer an undo.
const useClearUndo = (mySchedule: MySchedule, versionId: null | string) => {
  const [cleared, setCleared] = useState<null | {
    ids: string[];
    versionId: string;
  }>(null);

  useEffect(() => {
    if (cleared === null) {
      return noop;
    }

    const timer = setTimeout(() => {
      setCleared(null);
    }, UNDO_MS);

    return () => {
      clearTimeout(timer);
    };
  }, [cleared]);

  const pending =
    // eslint-disable-next-line @typescript-eslint/prefer-optional-chain -- sonarjs/different-types-comparison wrongly rejects the optional chain.
    cleared !== null && cleared.versionId === versionId ? cleared : null;

  return {
    clear: () => {
      if (versionId !== null) {
        setCleared({ ids: [...mySchedule.savedIds], versionId });
      }
      mySchedule.clear();
    },
    hasUndo: pending !== null,
    undo: () => {
      if (pending) {
        mySchedule.restore(pending.ids);
      }
      setCleared(null);
    },
  };
};

const PersonalStatus = ({
  clearUndo,
  conflictCount,
}: {
  clearUndo: ReturnType<typeof useClearUndo>;
  conflictCount: number;
}) => {
  if (clearUndo.hasUndo) {
    return (
      <output className="flex items-center gap-2 max-lg:col-span-full max-lg:row-start-2 text-sm print:hidden">
        <span>{t.actions.cleared}</span>
        <Button
          onClick={clearUndo.undo}
          size="sm"
          type="button"
          variant="outline"
        >
          {t.actions.undo}
        </Button>
      </output>
    );
  }
  return conflictCount > 0 ? <ConflictNotice count={conflictCount} /> : null;
};

const ScheduleHeading = ({
  clearUndo,
  conflictCount,
  isLoading,
  isMyPage,
  title,
}: {
  clearUndo: ReturnType<typeof useClearUndo>;
  conflictCount: number;
  isLoading: boolean;
  isMyPage: boolean;
  title: string;
}) => (
  <div
    className={cn(
      'lg:flex lg:min-w-0 lg:flex-1 lg:items-center lg:gap-4',
      isMyPage ? 'contents' : 'hidden',
    )}
  >
    {isLoading && !isMyPage ? (
      <Skeleton className="h-4 w-32 max-w-full" />
    ) : (
      <h2
        className="flex h-10 min-w-0 items-center text-lg font-bold max-[375px]:text-base sm:text-xl"
        title={title}
      >
        <span className="truncate">{title}</span>
      </h2>
    )}
    {isMyPage ? (
      <PersonalStatus
        clearUndo={clearUndo}
        conflictCount={conflictCount}
      />
    ) : null}
  </div>
);

const scheduleTitle = (
  isMyPage: boolean,
  entity: NamedEntity | null,
  view: ViewMode,
) => {
  if (isMyPage) return t.pages.my;
  if (!entity) return t.schedule.title;
  return view === 'subject' ? courseName(entity.name) : entity.name;
};

const ArchiveNotice = ({
  onOpenVersion,
  timetable,
}: {
  onOpenVersion: (versionId: string) => void;
  timetable: SchedulePageProps['timetable'];
}) => {
  const current = timetable.versions.find((version) => !version.hidden);
  if (!current || !timetable.selectedVersion?.hidden) return null;
  return (
    <Notice
      actionLabel={t.actions.openCurrent}
      icon={ArchiveIcon}
      onAction={() => {
        onOpenVersion(current.id);
      }}
    >
      {t.actions.archived}
    </Notice>
  );
};

const OutdatedNotice = ({ since }: { since: null | number }) =>
  since === null ? null : (
    <Notice icon={TriangleAlertIcon}>
      {format(t.actions.outdated, { date: dayLabel(skopjeNow(since).date) })}
    </Notice>
  );

// My schedule has no view tabs, so its panel is not a tabpanel.
const panelTabAttributes = (isMyPage: boolean, view: ViewMode) =>
  isMyPage
    ? {}
    : {
        'aria-labelledby': `schedule-panel-tab-${view}`,
        role: 'tabpanel',
      };

const useLessonFilter = (source: TimetableCard[], scope: string) => {
  const [choice, setChoice] = useState<{
    scope: string;
    type: LessonType | null;
  }>({ scope, type: null });
  const requested = choice.scope === scope ? choice.type : null;
  const matches = source.filter(
    (card) => lessonType(card.subject.name) === requested,
  );
  const filter =
    requested && matches.length > 0 && matches.length < source.length
      ? requested
      : null;
  // Once the selection is no longer applicable, adding more lessons must
  // not silently reactivate it.
  if (choice.type !== filter) setChoice({ scope, type: filter });

  return {
    cards: filter ? matches : source,
    change: (type: LessonType | null) => {
      setChoice({ scope, type });
    },
    filter,
  };
};

const ScheduleFooter = ({
  cards,
  current,
  now,
  timetable,
}: Pick<SchedulePageProps, 'now' | 'timetable'> & {
  cards: TimetableCard[];
  current: boolean;
}) => {
  if (timetable.isLoading && (current || timetable.isListLoading)) {
    return (
      <div
        aria-hidden="true"
        className="now-next hidden"
      >
        <Skeleton className="ml-1 h-2.5 w-72 max-w-2/3" />
      </div>
    );
  }
  return current && timetable.timetable ? (
    <NowNextBanner
      cards={cards}
      now={now}
    />
  ) : null;
};

const SchedulePage = ({
  mySchedule,
  now,
  onSelectEntity,
  onVersionChange,
  searchAnalytics,
  setUrlState,
  timetable,
  urlState,
}: SchedulePageProps) => {
  const isMyPage = urlState.page === 'my';
  const meta = scheduleMeta(timetable.selectedVersion, now);
  const clearUndo = useClearUndo(mySchedule, meta.versionId);
  const myCards = useMemo(
    () =>
      (timetable.timetable?.cards ?? []).filter((card) =>
        mySchedule.savedIds.has(card.id),
      ),
    [mySchedule.savedIds, timetable.timetable],
  );
  const conflictIds = useMemo(() => findConflicts(myCards), [myCards]);
  const source = isMyPage ? myCards : timetable.visibleCards;
  const selectedEntityId = timetable.selectedEntity?.id ?? null;
  // A new timetable starts with no outgoing cards. Lesson filters keep
  // the same grid mounted so only their changes fade.
  const scope = JSON.stringify([
    urlState.page,
    urlState.view,
    selectedEntityId,
    meta.versionId,
  ]);
  const { cards, change, filter } = useLessonFilter(source, scope);
  const title = scheduleTitle(
    isMyPage,
    timetable.selectedEntity,
    urlState.view,
  );
  const [listView, setListView] = useState(false);
  const barActions = isMyPage
    ? { onClear: clearUndo.clear }
    : {
        shareUrl: buildShareUrl(
          urlState.view,
          meta.versionId,
          selectedEntityId,
        ),
      };

  const selectResult = (entity: NamedEntity) => {
    searchAnalytics.captureResultClick(
      timetable.filteredEntities.indexOf(entity),
      entity.id,
    );
    onSelectEntity(urlState.view, entity, urlState.query);
  };

  const siteTitle = t.app.title;
  useEffect(() => {
    document.title = `${title} · ${siteTitle}`;

    return () => {
      document.title = siteTitle;
    };
  }, [siteTitle, title]);

  return (
    <div className="schedule-layout relative grid grid-cols-[minmax(0,1fr)] gap-3 lg:grid-cols-[16.5rem_minmax(0,1fr)] lg:gap-x-5 lg:gap-y-2 xl:grid-cols-[18.5rem_minmax(0,1fr)] 2xl:grid-cols-[20rem_minmax(0,1fr)] print:block">
      <VersionSelect
        isLoading={timetable.isListLoading}
        onChange={onVersionChange}
        savedCounts={isMyPage ? mySchedule.otherVersionCounts : undefined}
        selectedVersionId={meta.versionId}
        versions={timetable.versions}
      />
      <div className="relative grid min-w-0 grid-cols-[minmax(0,1fr)_auto] items-center gap-x-2 gap-y-3 lg:contents print:hidden">
        {isMyPage ? null : (
          <TimetableControls
            entities={timetable.filteredEntities}
            isLoading={timetable.isLoading}
            onEntityChange={selectResult}
            onQueryChange={(query) => {
              setUrlState(
                { entityId: selectedEntityId, query },
                { replace: true },
              );
            }}
            onViewChange={(view) => {
              setUrlState({ entityId: null, query: '', view });
            }}
            query={urlState.query}
            selectedEntity={timetable.selectedEntity}
            view={urlState.view}
          />
        )}
        <div className="contents lg:flex lg:min-w-0 lg:items-center lg:gap-3 print:hidden">
          <ScheduleHeading
            clearUndo={clearUndo}
            conflictCount={conflictIds.size}
            isLoading={timetable.isLoading}
            isMyPage={isMyPage}
            title={title}
          />
          <div
            className={cn(
              'flex min-w-0 items-center gap-2 max-[375px]:gap-1',
              !isMyPage && 'max-lg:col-start-2 max-lg:row-start-2',
            )}
          >
            {!isMyPage && timetable.isLoading ? (
              <div
                aria-hidden="true"
                className="flex size-9 items-center justify-center rounded-md border bg-background xl:w-44"
              >
                <Skeleton className="h-3 w-4 xl:w-28" />
              </div>
            ) : (
              <LessonFilter
                cards={source}
                filter={filter}
                onChange={change}
              />
            )}
            <ContextBar
              cards={cards}
              isLoading={timetable.isLoading}
              key={JSON.stringify([title, filter, meta.versionId])}
              listView={listView}
              onListViewChange={setListView}
              range={meta.range}
              {...barActions}
              title={title}
              versionId={meta.versionId}
            />
          </div>
        </div>
      </div>
      <section
        aria-busy={timetable.isLoading}
        className={cn(
          'flex min-w-0 flex-col gap-3 lg:gap-2',
          isMyPage && 'lg:col-span-full',
        )}
        id="schedule-panel"
        {...panelTabAttributes(isMyPage, urlState.view)}
      >
        {timetable.error ? (
          <LoadError
            message={t.loadError[timetable.error]}
            onRetry={timetable.retry}
          />
        ) : null}

        <ArchiveNotice
          onOpenVersion={(versionId) => {
            setUrlState({ entityId: null, versionId });
          }}
          timetable={timetable}
        />
        <OutdatedNotice since={timetable.outdatedSince} />

        <h2 className="hidden print:block">
          {title} · {meta.versionText}
        </h2>
        {timetable.error ? null : (
          <TimetableGrid
            cards={cards}
            conflictIds={isMyPage ? conflictIds : undefined}
            isLoading={timetable.isLoading}
            key={scope}
            listView={listView}
            nowMinutes={meta.nowMinutes}
            onNavigate={onSelectEntity}
            periods={timetable.timetable?.periods ?? []}
            planner={{
              allCards: timetable.timetable?.cards ?? [],
              saved: myCards,
              toggle: mySchedule.toggle,
              view: isMyPage ? null : urlState.view,
            }}
            savedIds={mySchedule.savedIds}
            todayIndex={meta.todayIndex}
          />
        )}
        <ScheduleFooter
          cards={cards}
          current={meta.isCurrentVersion}
          now={now}
          timetable={timetable}
        />
      </section>
    </div>
  );
};

export { SchedulePage };
