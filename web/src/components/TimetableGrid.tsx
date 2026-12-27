import { type ReactNode, useEffect, useState } from 'react';

import type { Planner } from '@/lib/planner';

import { CardBlock, type CardNavigate } from '@/components/CardBlock';
import { AgendaSkeleton, MobileSkeleton } from '@/components/TimetableSkeleton';
import { Skeleton } from '@/components/ui/skeleton';
import { t } from '@/lib/i18n';
import { compareCards, toMinutes } from '@/lib/schedule';
import { cn } from '@/lib/utils';

import type { Period, TimetableCard } from '../../../api/src/types';

type CardActions = {
  conflictIds?: Set<string>;
  onNavigate?: CardNavigate;
  planner: Planner;
  savedIds?: Set<string>;
};

type DayLaneLayout = {
  dayIndex: number;
  positionedCards: PositionedCard[];
};

type MobileScheduleProps = CardActions & {
  cards: TimetableCard[];
  todayIndex: null | number;
};

type PeriodPositionByNumber = Map<number, number>;

type PositionedCard = {
  card: TimetableCard;
  lane: number;
  laneCount: number;
  leaving?: boolean;
};

type TimetableGridProps = CardActions & {
  cards: TimetableCard[];
  isLoading: boolean;
  listView: boolean;
  nowMinutes?: null | number;
  periods: Period[];
  todayIndex?: null | number;
};

const CARD_GAP_REM = 0.25;

const GRID_CLASS = 'grid grid-cols-[6rem_repeat(5,minmax(0,1fr))]';

// Reserve the usual 08:10–20:45 grid without inventing times for the
// selected version.
const skeletonPeriods = Array.from({ length: 13 }, (_, i) => ({
  id: `pending-${String(i)}`,
}));

const SUBJECT_COLLATOR = new Intl.Collator('mk');

const periodPositions = (periods: Period[]): PeriodPositionByNumber =>
  new Map(periods.map((period, index) => [period.period, index]));

const cardStartPosition = (
  card: TimetableCard,
  periodPositionByNumber: PeriodPositionByNumber,
) => periodPositionByNumber.get(card.periodIndex) ?? null;

const cardEndPosition = (
  card: TimetableCard,
  periodPositionByNumber: PeriodPositionByNumber,
) => {
  const startPosition = cardStartPosition(card, periodPositionByNumber);

  return startPosition === null ? null : startPosition + card.durationPeriods;
};

const cardsOverlap = (
  left: TimetableCard,
  right: TimetableCard,
  periodPositionByNumber: PeriodPositionByNumber,
) => {
  const leftStart = cardStartPosition(left, periodPositionByNumber);
  const leftEnd = cardEndPosition(left, periodPositionByNumber);
  const rightStart = cardStartPosition(right, periodPositionByNumber);
  const rightEnd = cardEndPosition(right, periodPositionByNumber);

  return (
    leftStart !== null &&
    leftEnd !== null &&
    rightStart !== null &&
    rightEnd !== null &&
    leftStart < rightEnd &&
    rightStart < leftEnd
  );
};

const firstAvailableLane = (
  lanes: TimetableCard[][],
  card: TimetableCard,
  periodPositionByNumber: PeriodPositionByNumber,
) => {
  for (const [index, laneCards] of lanes.entries()) {
    if (
      laneCards.every(
        (laneCard) => !cardsOverlap(laneCard, card, periodPositionByNumber),
      )
    ) {
      return index;
    }
  }

  return lanes.length;
};

const overlapGroups = (
  cards: TimetableCard[],
  periodPositionByNumber: PeriodPositionByNumber,
) => {
  const groups: TimetableCard[][] = [];
  let currentGroup: TimetableCard[] = [];
  let currentGroupEnd = -Infinity;

  for (const card of cards) {
    const startPosition = cardStartPosition(card, periodPositionByNumber);
    const endPosition = cardEndPosition(card, periodPositionByNumber);

    if (startPosition === null || endPosition === null) {
      continue;
    }

    if (currentGroup.length > 0 && startPosition >= currentGroupEnd) {
      groups.push(currentGroup);
      currentGroup = [];
    }

    currentGroup.push(card);
    currentGroupEnd = Math.max(currentGroupEnd, endPosition);
  }

  if (currentGroup.length > 0) {
    groups.push(currentGroup);
  }

  return groups;
};

const positionOverlapGroup = (
  cards: TimetableCard[],
  periodPositionByNumber: PeriodPositionByNumber,
): PositionedCard[] => {
  const lanes: TimetableCard[][] = [];
  const positionedCards = cards.map((card) => {
    const lane = firstAvailableLane(lanes, card, periodPositionByNumber);

    lanes[lane] = [...(lanes[lane] ?? []), card];

    return { card, lane };
  });
  const laneCount = Math.max(lanes.length, 1);

  return positionedCards.map((positionedCard) => ({
    ...positionedCard,
    laneCount,
  }));
};

const buildDayLaneLayouts = (
  cards: TimetableCard[],
  periods: Period[],
): DayLaneLayout[] => {
  const periodPositionByNumber = periodPositions(periods);

  return t.workDays.map((_, dayIndex) => {
    const dayCards = cards
      .filter(
        (card) =>
          card.dayIndex === dayIndex &&
          periodPositionByNumber.has(card.periodIndex),
      )
      .toSorted((left, right) => {
        const leftPosition = cardStartPosition(left, periodPositionByNumber);
        const rightPosition = cardStartPosition(right, periodPositionByNumber);
        const leftEnd = cardEndPosition(left, periodPositionByNumber);
        const rightEnd = cardEndPosition(right, periodPositionByNumber);

        return (
          (leftPosition ?? 0) - (rightPosition ?? 0) ||
          (rightEnd ?? 0) - (leftEnd ?? 0) ||
          SUBJECT_COLLATOR.compare(left.subject.name, right.subject.name)
        );
      });
    const positionedCards = overlapGroups(
      dayCards,
      periodPositionByNumber,
    ).flatMap((group) => positionOverlapGroup(group, periodPositionByNumber));

    return {
      dayIndex,
      positionedCards,
    };
  });
};

const EXIT_MS = 135;

// Retain the outgoing selection only while its opacity transitions to zero.
// A new selection supersedes an unfinished exit (including a quick undo).
const useOutgoing = <T,>(current: T[], key: string) => {
  const [frame, setFrame] = useState({ current, key, previous: [] as T[] });
  if (frame.key !== key) {
    setFrame({ current, key, previous: frame.current });
  }
  useEffect(() => {
    if (frame.previous.length === 0) return () => {};
    const timer = setTimeout(() => {
      setFrame((latest) => ({ ...latest, previous: [] }));
    }, EXIT_MS);
    return () => {
      clearTimeout(timer);
    };
  }, [frame.previous]);
  return frame.previous;
};

const useListSelection = (cards: TimetableCard[]) => {
  const previous = useOutgoing(
    cards,
    JSON.stringify(cards.map((card) => card.id)),
  );
  const leaving = cards.length === 0 && previous.length > 0;
  return {
    changing: previous.length > 0,
    leaving,
    lessons: leaving ? previous : cards,
  };
};

// Removed lessons stay in their original lanes, outside the new layout.
const useWeekLayouts = (cards: TimetableCard[], periods: Period[]) => {
  const current = buildDayLaneLayouts(cards, periods);
  const ids = new Set(cards.map((card) => card.id));
  const previous = useOutgoing(current, JSON.stringify([...ids]));
  if (previous.length === 0) return { changing: false, layouts: current };

  const layouts = current.map(({ dayIndex, positionedCards }) => {
    const removed =
      previous[dayIndex]?.positionedCards
        .filter(({ card }) => !ids.has(card.id))
        .map((item) => ({ ...item, leaving: true })) ?? [];
    return { dayIndex, positionedCards: [...positionedCards, ...removed] };
  });
  return { changing: true, layouts };
};

// Where the current time falls, in period rows: a whole number is the top of
// that row (breaks snap to the next period), a fraction is partway through it.
const nowRowPosition = (periods: Period[], nowMinutes: null | number) => {
  if (nowMinutes === null) {
    return null;
  }

  for (const [index, period] of periods.entries()) {
    const start = toMinutes(period.startTime);

    if (nowMinutes < start) {
      return index === 0 ? null : index;
    }

    const end = toMinutes(period.endTime);
    if (nowMinutes < end) {
      return index + (nowMinutes - start) / (end - start);
    }
  }

  return null;
};

const NowLine = ({
  position,
  rowCount,
}: {
  position: number;
  rowCount: number;
}) => (
  <div
    aria-hidden="true"
    className="pointer-events-none absolute inset-x-0 z-30 h-0.5 -translate-y-1/2 bg-destructive print:hidden"
    style={{
      top: `${String((100 * position) / rowCount)}%`,
    }}
  >
    <span className="absolute -left-1 top-1/2 size-2 -translate-y-1/2 rounded-full bg-destructive" />
  </div>
);

const initialMobileDay = (cards: TimetableCard[], todayIndex: null | number) =>
  todayIndex !== null && cards.some((card) => card.dayIndex === todayIndex)
    ? todayIndex
    : Math.max(
        t.workDays.findIndex((_, dayIndex) =>
          cards.some((card) => card.dayIndex === dayIndex),
        ),
        0,
      );

const MobileSchedule = ({
  cards,
  conflictIds,
  onNavigate,
  planner,
  savedIds,
  todayIndex,
}: MobileScheduleProps) => {
  const [selectedDay, setSelectedDay] = useState<null | number>(null);
  const activeDay = selectedDay ?? initialMobileDay(cards, todayIndex);
  const {
    changing,
    leaving,
    lessons: dayCards,
  } = useListSelection(
    cards.filter((card) => card.dayIndex === activeDay).toSorted(compareCards),
  );

  return (
    <div
      className="grid gap-3 lg:hidden print:hidden"
      data-changing={changing || undefined}
    >
      <fieldset
        aria-label={t.schedule.day}
        className="grid min-w-0 grid-cols-5 gap-1 rounded-lg bg-muted p-1"
      >
        {t.workDays.map((day, dayIndex) => {
          const count = cards.filter(
            (card) => card.dayIndex === dayIndex,
          ).length;

          return (
            <button
              aria-pressed={activeDay === dayIndex}
              className={cn(
                'flex min-h-11 flex-col items-center justify-center rounded-md text-xs font-semibold transition-[background-color,color,box-shadow] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                activeDay === dayIndex
                  ? 'bg-primary text-primary-foreground shadow-xs'
                  : 'text-muted-foreground',
              )}
              key={day}
              onClick={() => {
                setSelectedDay(dayIndex);
              }}
              title={day}
              type="button"
            >
              <span>{t.workDaysShort[dayIndex]}</span>
              <span className="text-[10px] font-medium opacity-80">
                {count}
              </span>
            </button>
          );
        })}
      </fieldset>
      <h2 className="text-base font-semibold">
        {t.workDays[activeDay]}
        {activeDay === todayIndex ? (
          <span className="ml-2 text-xs font-medium text-primary">
            {t.now.today}
          </span>
        ) : null}
      </h2>
      {dayCards.length > 0 ? (
        dayCards.map((card) => (
          <CardBlock
            card={card}
            hasConflict={conflictIds?.has(card.id)}
            isSaved={savedIds?.has(card.id)}
            key={card.id}
            leaving={leaving}
            onNavigate={onNavigate}
            planner={planner}
          />
        ))
      ) : (
        <p className="rounded-lg border border-dashed py-8 text-center text-sm text-muted-foreground">
          {t.schedule.empty}
        </p>
      )}
    </div>
  );
};

const PeriodLabel = ({
  nowMinutes,
  period,
  row,
}: {
  nowMinutes: null | number;
  period: Period | Pick<Period, 'id'>;
  row: number;
}) =>
  'startTime' in period ? (
    <div
      className={cn(
        'period-label flex min-h-0 items-center justify-center gap-1 border-b bg-muted/20 text-xs leading-none font-medium tabular-nums text-foreground/80',
        nowMinutes !== null &&
          toMinutes(period.startTime) <= nowMinutes &&
          toMinutes(period.endTime) > nowMinutes &&
          'bg-primary/10 text-primary',
      )}
      style={{ gridColumn: 1, gridRow: row }}
    >
      <time dateTime={period.startTime}>{period.startTime}</time>
      <span className="opacity-60">–</span>
      <time dateTime={period.endTime}>{period.endTime}</time>
    </div>
  ) : (
    <div
      aria-hidden="true"
      className="period-label flex min-h-0 items-center justify-center border-b bg-muted/20"
      style={{ gridColumn: 1, gridRow: row }}
    >
      <Skeleton className="h-2.5 w-[4.5rem]" />
    </div>
  );

const AgendaDays = ({
  cards,
  conflictIds,
  onNavigate,
  planner,
  savedIds,
  todayIndex,
}: MobileScheduleProps) => (
  <>
    {t.workDays.map((name, day) => {
      const lessons = cards
        .filter((card) => card.dayIndex === day)
        .toSorted(compareCards);
      if (lessons.length === 0) return null;
      return (
        <section
          className="grid gap-2"
          key={name}
        >
          <h3
            className={cn(
              'text-sm font-semibold',
              todayIndex === day && 'text-primary',
            )}
          >
            {name}
          </h3>
          {lessons.map((card) => (
            <CardBlock
              card={card}
              hasConflict={conflictIds?.has(card.id)}
              isSaved={savedIds?.has(card.id)}
              key={card.id}
              onNavigate={onNavigate}
              planner={planner}
            />
          ))}
        </section>
      );
    })}
  </>
);

const Agenda = (props: MobileScheduleProps) => {
  const { changing, leaving, lessons } = useListSelection(props.cards);
  return lessons.length > 0 ? (
    <div
      className="lesson-list grid gap-4"
      data-changing={changing || undefined}
      inert={leaving}
    >
      <AgendaDays
        {...props}
        cards={lessons}
      />
    </div>
  ) : (
    <p className="py-4 text-sm text-muted-foreground max-lg:min-h-[50dvh] lg:flex-1">
      {t.schedule.empty}
    </p>
  );
};

const laneStyle = (lane: number, laneCount: number, active: boolean) => {
  if (active || laneCount === 1) return { left: 0, width: '100%' };

  const gap = `${String(CARD_GAP_REM)}rem`;
  const width = `(100% - ${String(laneCount - 1)} * ${gap}) / ${String(laneCount)}`;
  return {
    left: `calc((${width} + ${gap}) * ${String(lane)})`,
    width: `calc(${width})`,
  };
};

// Don't move a bookmark out from under the pointer when a short or
// overlapping lesson expands to show more details.
const shouldPreview = (element: HTMLElement, laneCount: number) =>
  (laneCount > 1 || !Object.hasOwn(element.dataset, 'fits')) &&
  !element.querySelector('.lesson-toggle:is(:hover, :focus-visible)');

// The slot keeps its original dimensions while the card inside it expands.
const WeekSlot = ({
  children,
  className,
  duration,
  periodCount,
  start,
}: {
  children: ReactNode;
  className: string;
  duration: number;
  periodCount: number;
  start: number;
}) => {
  const end = start + duration;
  const growUp = end > periodCount - 3;
  const offset = growUp ? periodCount - end : start;

  return (
    <div
      className={cn(
        'week-slot pointer-events-none absolute w-full',
        growUp ? '[&>.week-lesson]:bottom-0' : '[&>.week-lesson]:top-0',
        className,
      )}
      style={{
        [growUp ? 'bottom' : 'top']:
          `calc(${String((100 * offset) / periodCount)}% + 2px)`,
        height: `calc(${String((100 * duration) / periodCount)}% - 4px)`,
      }}
    >
      {children}
    </div>
  );
};

const TimetableGrid = ({
  cards,
  conflictIds,
  isLoading,
  listView,
  nowMinutes = null,
  onNavigate,
  periods,
  planner,
  savedIds,
  todayIndex = null,
}: TimetableGridProps) => {
  const [activeDesktopCardId, setActiveDesktopCardId] = useState<null | string>(
    null,
  );
  const [lastActiveDesktopCardId, setLastActiveDesktopCardId] = useState<
    null | string
  >(null);

  const { changing, layouts: dayLaneLayouts } = useWeekLayouts(cards, periods);

  const dayProps = {
    cards,
    conflictIds,
    onNavigate,
    planner,
    savedIds,
    todayIndex,
  };
  const rows = isLoading ? skeletonPeriods : periods;
  if (listView || rows.length === 0)
    return isLoading ? <AgendaSkeleton /> : <Agenda {...dayProps} />;

  // Keep every week on the same time axis, including unoccupied periods.
  const periodPositionByNumber = periodPositions(periods);
  const count = String(rows.length);
  const gridTemplateRows = `auto repeat(${count}, var(--period-track, 4rem))`;
  const nowPosition = nowRowPosition(periods, nowMinutes);
  const activeDesktopCard = activeDesktopCardId
    ? (cards.find((card) => card.id === activeDesktopCardId) ?? null)
    : null;

  return (
    <>
      {isLoading ? <MobileSkeleton /> : <MobileSchedule {...dayProps} />}
      <div
        className="week-grid hidden overflow-clip rounded-xl border bg-background shadow-xs dark:bg-card lg:block print:block print:overflow-visible print:border-0"
        data-changing={changing || undefined}
      >
        <div
          className={cn(GRID_CLASS, 'h-full print:h-auto')}
          style={{ gridTemplateRows }}
        >
          <div
            className="sticky top-0 z-20 flex items-center justify-center border-b bg-card px-2 py-2 text-xs font-semibold text-muted-foreground"
            style={{ gridColumn: 1, gridRow: 1 }}
          >
            {t.schedule.time}
          </div>
          {t.workDays.map((day, dayIndex) => (
            <div
              aria-current={dayIndex === todayIndex ? 'date' : undefined}
              className={cn(
                'sticky top-0 z-20 flex items-center justify-center border-b border-l px-1 py-2 text-center text-sm font-semibold',
                dayIndex === todayIndex
                  ? 'bg-primary text-primary-foreground'
                  : 'bg-card text-foreground',
              )}
              key={day}
              style={{ gridColumn: dayIndex + 2, gridRow: 1 }}
            >
              {day}
            </div>
          ))}
          {rows.map((period, periodPosition) => (
            <PeriodLabel
              key={period.id}
              nowMinutes={nowMinutes}
              period={period}
              row={periodPosition + 2}
            />
          ))}
          {rows.flatMap((period, periodPosition) =>
            t.workDays.map((day, dayIndex) => (
              <div
                className={cn(
                  'border-b border-l border-border/75',
                  dayIndex === todayIndex && 'bg-primary/4',
                )}
                key={`${day}-${period.id}`}
                style={{
                  gridColumn: dayIndex + 2,
                  gridRow: periodPosition + 2,
                }}
              />
            )),
          )}
          {!isLoading && planner.view === null && cards.length === 0 ? (
            <output className="col-start-2 -col-end-1 row-start-2 -row-end-1 z-10 place-self-center bg-background px-2 py-1 text-sm text-muted-foreground dark:bg-card print:hidden">
              {t.schedule.empty}
            </output>
          ) : null}
          {!isLoading &&
            dayLaneLayouts.map((layout) => (
              <div
                className="relative isolate mx-1"
                key={layout.dayIndex}
                style={{
                  gridColumn: layout.dayIndex + 2,
                  gridRow: `2 / span ${String(periods.length)}`,
                }}
              >
                {nowPosition !== null && layout.dayIndex === todayIndex ? (
                  <NowLine
                    position={nowPosition}
                    rowCount={periods.length}
                  />
                ) : null}
                {layout.positionedCards.map(
                  ({ card, lane, laneCount, leaving }) => {
                    const isActive =
                      !leaving && activeDesktopCardId === card.id;
                    const isDimmed =
                      activeDesktopCard !== null &&
                      activeDesktopCard.id !== card.id &&
                      activeDesktopCard.dayIndex === card.dayIndex &&
                      cardsOverlap(
                        activeDesktopCard,
                        card,
                        periodPositionByNumber,
                      );
                    const startPosition = cardStartPosition(
                      card,
                      periodPositionByNumber,
                    );

                    if (startPosition === null) {
                      return null;
                    }

                    const preview = (event: { currentTarget: HTMLElement }) => {
                      if (!shouldPreview(event.currentTarget, laneCount))
                        return;
                      setActiveDesktopCardId(card.id);
                      setLastActiveDesktopCardId(card.id);
                    };

                    return (
                      <WeekSlot
                        className={cn(
                          isActive && 'z-20',
                          !isActive &&
                            lastActiveDesktopCardId === card.id &&
                            'z-10',
                        )}
                        duration={card.durationPeriods}
                        key={card.id}
                        periodCount={periods.length}
                        start={startPosition}
                      >
                        <CardBlock
                          card={card}
                          className={cn(
                            'week-lesson pointer-events-auto absolute h-full min-h-0',
                            !isActive && 'week-event',
                            isDimmed && 'opacity-65',
                          )}
                          compact
                          hasConflict={conflictIds?.has(card.id)}
                          isSaved={savedIds?.has(card.id)}
                          leaving={leaving}
                          onBlur={() => {
                            setActiveDesktopCardId(null);
                          }}
                          onFocus={preview}
                          onMouseEnter={preview}
                          onMouseLeave={() => {
                            setActiveDesktopCardId(null);
                          }}
                          onNavigate={onNavigate}
                          planner={planner}
                          style={{
                            ...laneStyle(lane, laneCount, isActive),
                            // Reveal rows a short card would otherwise clip.
                            minHeight: isActive ? 'fit-content' : undefined,
                          }}
                        />
                      </WeekSlot>
                    );
                  },
                )}
              </div>
            ))}
        </div>
      </div>
    </>
  );
};

export { TimetableGrid };
