import {
  ArchiveIcon,
  BookmarkIcon,
  type LucideIcon,
  TriangleAlertIcon,
} from 'lucide-react';
import { type ReactNode, useEffect, useMemo, useState } from 'react';

import type { useMySchedule } from '@/hooks/use-my-schedule';
import type { useTimetable } from '@/hooks/use-timetable';
import type { UrlState, useUrlState } from '@/hooks/use-url-state';
import type { SearchAnalytics } from '@/lib/search-analytics';
import type { ViewMode } from '@/lib/types';

import { LessonLegend } from '@/components/CardBlock';
import { ContextBar } from '@/components/ContextBar';
import { LoadError } from '@/components/LoadError';
import { NowNextBanner } from '@/components/NowNextBanner';
import { TimetableControls } from '@/components/TimetableControls';
import { TimetableGrid } from '@/components/TimetableGrid';
import { Button } from '@/components/ui/button';
import { VersionSelect } from '@/components/VersionSelect';
import {
  findConflicts,
  isWithinRange,
  parseVersion,
  type SkopjeNow,
  versionLabel,
} from '@/lib/schedule';

import type { NamedEntity } from '../../../api/src/types';

type SchedulePageProps = {
  mySchedule: ReturnType<typeof useMySchedule>;
  now: SkopjeNow;
  onSelectEntity: (view: ViewMode, entity: NamedEntity) => void;
  searchAnalytics: SearchAnalytics;
  setUrlState: ReturnType<typeof useUrlState>[1];
  timetable: ReturnType<typeof useTimetable>;
  urlState: UrlState;
};

const WORK_DAYS = 5;
const UNDO_MS = 10_000;

const noop = () => {};

const pickPrompts: Record<ViewMode, string> = {
  class: 'Избери група',
  classroom: 'Избери просторија',
  subject: 'Избери предмет',
  teacher: 'Избери професор',
};

const countLabel = (count: number) =>
  count === 1 ? '1 термин' : `${String(count)} термини`;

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

const ScheduleControls = ({
  onSelectEntity,
  searchAnalytics,
  setUrlState,
  timetable,
  urlState,
}: Pick<
  SchedulePageProps,
  | 'onSelectEntity'
  | 'searchAnalytics'
  | 'setUrlState'
  | 'timetable'
  | 'urlState'
>) => {
  const activeEntityId = timetable.selectedEntity?.id ?? null;
  const activeVersionId = timetable.selectedVersion?.id ?? null;
  const changeVersion = (versionId: string) => {
    setUrlState({ entityId: null, versionId });
  };

  if (urlState.page === 'my') {
    return (
      <div className="rounded-xl border bg-card p-3 shadow-sm print:hidden">
        <VersionSelect
          onChange={changeVersion}
          selectedVersionId={activeVersionId}
          versions={timetable.versions}
        />
      </div>
    );
  }

  return (
    <TimetableControls
      entities={timetable.filteredEntities}
      onEntityChange={(entityId) => {
        const position = timetable.filteredEntities.findIndex(
          (candidate) => candidate.id === entityId,
        );
        const entity = timetable.filteredEntities[position];

        if (!entity) {
          return;
        }

        searchAnalytics.captureResultClick(position, entityId);
        onSelectEntity(urlState.view, entity);
      }}
      onQueryChange={(query) => {
        setUrlState({ entityId: activeEntityId, query }, { replace: true });
      }}
      onSearchClose={() => {
        if (urlState.query.length > 0) {
          setUrlState({ query: '' }, { replace: true });
        }
      }}
      onVersionChange={changeVersion}
      onViewChange={(view) => {
        setUrlState({ entityId: null, query: '', view });
      }}
      query={urlState.query}
      selectedEntity={timetable.selectedEntity}
      selectedVersionId={activeVersionId}
      versions={timetable.versions}
      view={urlState.view}
    />
  );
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
  <output className="flex items-center gap-2 rounded-xl border border-destructive/40 bg-destructive/5 p-3 text-sm print:hidden">
    <TriangleAlertIcon
      aria-hidden="true"
      className="size-4 shrink-0 text-destructive"
    />
    {count} термини се преклопуваат.
  </output>
);

type NoticeProps = {
  actionLabel: string;
  children: ReactNode;
  icon: LucideIcon;
  onAction: () => void;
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
    <Button
      onClick={onAction}
      size="sm"
      type="button"
      variant="outline"
    >
      {actionLabel}
    </Button>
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
        mySchedule.addMany(pending.ids);
      }
      setCleared(null);
    },
  };
};

const MyScheduleNotices = ({
  conflictCount,
  hasUndo,
  onUndo,
}: {
  conflictCount: number;
  hasUndo: boolean;
  onUndo: () => void;
}) => (
  <>
    {conflictCount > 0 ? <ConflictNotice count={conflictCount} /> : null}
    {hasUndo ? (
      <Notice
        actionLabel="Врати"
        icon={BookmarkIcon}
        onAction={onUndo}
      >
        Распоредот е исчистен.
      </Notice>
    ) : null}
  </>
);

// A timetable is loaded but nothing is chosen yet.
const isAwaitingPick = (timetable: ReturnType<typeof useTimetable>) =>
  timetable.timetable !== null && timetable.selectedEntity === null;

const scheduleTitle = (isMyPage: boolean, entity: NamedEntity | null) =>
  isMyPage ? 'Мој распоред' : (entity?.name ?? 'Распоред');

type VersionNoticesProps = {
  isMyPage: boolean;
  isScheduleEmpty: boolean;
  mySchedule: MySchedule;
  onOpenVersion: (versionId: string) => void;
  timetable: ReturnType<typeof useTimetable>;
};

const VersionNotices = ({
  isMyPage,
  isScheduleEmpty,
  mySchedule,
  onOpenVersion,
  timetable,
}: VersionNoticesProps) => {
  const currentVersion = timetable.versions.find((version) => !version.hidden);
  const isArchived = timetable.selectedVersion?.hidden === true;
  // Saved card ids belong to one version, so a new version starts empty;
  // point to the versions that still hold saved classes.
  const otherVersions =
    isMyPage && isScheduleEmpty
      ? timetable.versions
          .map((version) => ({
            count:
              mySchedule.otherVersionCounts.find(
                (entry) => entry.versionId === version.id,
              )?.count ?? 0,
            version,
          }))
          .filter(({ count }) => count > 0)
      : [];

  return (
    <>
      {isArchived && currentVersion ? (
        <Notice
          actionLabel="Отвори тековен"
          icon={ArchiveIcon}
          onAction={() => {
            onOpenVersion(currentVersion.id);
          }}
        >
          Гледаш архивска верзија на распоредот.
        </Notice>
      ) : null}
      {otherVersions.map(({ count, version }) => (
        <Notice
          actionLabel="Отвори"
          icon={BookmarkIcon}
          key={version.id}
          onAction={() => {
            onOpenVersion(version.id);
          }}
        >
          {countLabel(count)} зачувани во „{versionLabel(version)}“.
        </Notice>
      ))}
    </>
  );
};

const gridMode = ({
  conflictIds,
  isMyPage,
  needsPick,
  view,
}: {
  conflictIds: Set<string>;
  isMyPage: boolean;
  needsPick: boolean;
  view: ViewMode;
}) => {
  if (isMyPage) {
    return {
      conflictIds,
      emptyDescription:
        'Отвори распоред и означи термини со иконата за обележување, или додај цела група со „Додај во мој“.',
      emptyTitle: 'Твојот распоред е празен',
    };
  }

  return needsPick
    ? {
        emptyDescription:
          'Пребарај во полето погоре за да го видиш распоредот.',
        emptyTitle: pickPrompts[view],
      }
    : {};
};

// My schedule has no view tabs, so its panel is not a tabpanel.
const panelTabAttributes = (isMyPage: boolean, view: ViewMode) =>
  isMyPage
    ? {}
    : {
        'aria-labelledby': `schedule-panel-tab-${view}`,
        role: 'tabpanel',
      };

const SchedulePage = ({
  mySchedule,
  now,
  onSelectEntity,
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
  const cards = isMyPage ? myCards : timetable.visibleCards;
  const title = scheduleTitle(isMyPage, timetable.selectedEntity);
  const addAll = () => mySchedule.addMany(cards.map((card) => card.id));
  const selectedEntityId = timetable.selectedEntity?.id ?? null;
  const barActions = isMyPage
    ? { onClear: clearUndo.clear }
    : {
        onAddAll: addAll,
        // Saved classes live in this browser, so only entity views are shareable.
        shareUrl: buildShareUrl(
          urlState.view,
          meta.versionId,
          selectedEntityId,
        ),
      };
  const isReady = !timetable.isLoading && !timetable.error;
  const needsPick = !isMyPage && isAwaitingPick(timetable);

  useEffect(() => {
    document.title = `${title} · ФИНКИ Хаб / Распореди`;

    return () => {
      document.title = 'ФИНКИ Хаб / Распореди';
    };
  }, [title]);

  return (
    <>
      <ScheduleControls
        onSelectEntity={onSelectEntity}
        searchAnalytics={searchAnalytics}
        setUrlState={setUrlState}
        timetable={timetable}
        urlState={urlState}
      />

      {timetable.error ? (
        <LoadError
          message={timetable.error}
          onRetry={timetable.retry}
        />
      ) : null}

      {isReady ? (
        <VersionNotices
          isMyPage={isMyPage}
          isScheduleEmpty={myCards.length === 0 && !clearUndo.hasUndo}
          mySchedule={mySchedule}
          onOpenVersion={(versionId) => {
            setUrlState({ entityId: null, versionId });
          }}
          timetable={timetable}
        />
      ) : null}

      {isReady && !needsPick ? (
        <ContextBar
          cards={cards}
          {...barActions}
          range={meta.range}
          subtitle={`${countLabel(cards.length)} неделно · ${meta.versionText}`}
          title={title}
          versionId={meta.versionId}
        />
      ) : null}

      {isReady && meta.isCurrentVersion ? (
        <NowNextBanner
          cards={cards}
          now={now}
        />
      ) : null}

      {isMyPage ? (
        <MyScheduleNotices
          conflictCount={conflictIds.size}
          hasUndo={clearUndo.hasUndo}
          onUndo={clearUndo.undo}
        />
      ) : null}

      {isReady && cards.length > 0 ? <LessonLegend cards={cards} /> : null}

      <section
        className="min-w-0"
        id="schedule-panel"
        {...panelTabAttributes(isMyPage, urlState.view)}
      >
        {timetable.error ? null : (
          <TimetableGrid
            cards={cards}
            {...gridMode({
              conflictIds,
              isMyPage,
              needsPick,
              view: urlState.view,
            })}
            isLoading={timetable.isLoading}
            nowMinutes={meta.nowMinutes}
            onNavigate={onSelectEntity}
            onToggleSaved={mySchedule.toggle}
            periods={timetable.timetable?.periods ?? []}
            savedIds={mySchedule.savedIds}
            todayIndex={meta.todayIndex}
          />
        )}
      </section>
    </>
  );
};

export { SchedulePage };
