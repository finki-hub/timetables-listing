import * as Dialog from '@radix-ui/react-dialog';
import {
  ClockIcon,
  ListFilterIcon,
  MapPinIcon,
  TriangleAlertIcon,
  UserIcon,
  UsersIcon,
} from 'lucide-react';
import {
  type CSSProperties,
  type FocusEventHandler,
  type MouseEventHandler,
  type ReactNode,
  useEffect,
  useRef,
  useState,
} from 'react';

import type { ViewMode } from '@/lib/types';

import { CardDetails } from '@/components/CardDetails';
import { LessonBookmark } from '@/components/LessonBookmark';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { courseName } from '@/lib/course-names';
import { format, t } from '@/lib/i18n';
import { conflictsWith, type Planner } from '@/lib/planner';
import {
  cardTimeLabel,
  lessonTitle,
  lessonType,
  type LessonType,
} from '@/lib/schedule';
import { cn } from '@/lib/utils';

import type { NamedEntity, TimetableCard } from '../../../api/src/types';

export type CardNavigate = (view: ViewMode, entity: NamedEntity) => void;

type CardBlockProps = {
  card: TimetableCard;
  className?: string;
  compact?: boolean;
  hasConflict?: boolean;
  isSaved?: boolean;
  leaving?: boolean;
  onBlur?: FocusEventHandler<HTMLElement>;
  onFocus?: FocusEventHandler<HTMLElement>;
  onMouseEnter?: MouseEventHandler<HTMLElement>;
  onMouseLeave?: MouseEventHandler<HTMLElement>;
  onNavigate?: CardNavigate;
  planner: Planner;
  style?: CSSProperties;
};

const lessonStyles: Record<
  LessonType,
  {
    badge: string;
    bar: string;
    hoverBorder: string;
  }
> = {
  combined: {
    badge: 'bg-violet-500/15 text-violet-800 dark:text-violet-300',
    bar: 'bg-violet-500',
    hoverBorder: 'hover:border-violet-500/60',
  },
  exercise: {
    badge: 'bg-sky-500/15 text-sky-800 dark:text-sky-300',
    bar: 'bg-sky-500',
    hoverBorder: 'hover:border-sky-500/60',
  },
  lab: {
    badge: 'bg-amber-500/15 text-amber-800 dark:text-amber-300',
    bar: 'bg-amber-500',
    hoverBorder: 'hover:border-amber-500/60',
  },
  lecture: {
    badge: 'bg-primary/10 text-green-900 dark:text-green-300',
    bar: 'bg-primary',
    hoverBorder: 'hover:border-primary/60',
  },
};

const lessonOrder: LessonType[] = ['lecture', 'exercise', 'combined', 'lab'];

const LessonFilter = ({
  cards,
  filter,
  onChange,
}: {
  cards: TimetableCard[];
  filter: LessonType | null;
  onChange: (type: LessonType | null) => void;
}) => {
  const present = new Set(cards.map((card) => lessonType(card.subject.name)));
  const types = lessonOrder.filter((type) => present.has(type));
  if (present.size < 2 || types.length === 0) return null;

  const selected = filter ? lessonStyles[filter] : null;
  const label = t.lessonTypes[filter ?? 'all'];
  return (
    <Select
      onValueChange={(value) => {
        onChange(types.find((type) => type === value) ?? null);
      }}
      value={filter ?? 'all'}
    >
      <SelectTrigger
        aria-label={t.lessonTypes.label}
        className={cn(
          'size-9 shrink-0 justify-center gap-2 p-0 text-sm font-medium hover:border-primary/50 max-xl:[&>svg:last-child]:hidden xl:w-44 xl:justify-between xl:px-3 xl:[&>span]:flex-1 xl:[&>span]:text-left',
          selected && 'border-primary/40 bg-primary/10 text-primary',
        )}
        title={label}
      >
        <ListFilterIcon
          aria-hidden="true"
          className="hidden size-4 shrink-0 xl:block"
        />
        <SelectValue>
          <span className="text-[11px] xl:hidden">
            {filter ? t.lessonTypesShort[filter] : t.lessonTypes.allShort}
          </span>
          <span className="hidden xl:inline">
            {filter === 'combined' ? t.lessonTypesShort.combined : label}
          </span>
        </SelectValue>
      </SelectTrigger>
      <SelectContent>
        <SelectItem value="all">{t.lessonTypes.all}</SelectItem>
        {types.map((type) => (
          <SelectItem
            key={type}
            value={type}
          >
            <span className="flex items-center gap-2">
              <span
                aria-hidden="true"
                className={cn('size-2 rounded-full', lessonStyles[type].bar)}
              />
              {t.lessonTypes[type]}
            </span>
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
};

const EntityLinks = ({
  entities,
  icon,
  onNavigate,
  view,
}: {
  entities: NamedEntity[];
  icon: ReactNode;
  onNavigate?: CardNavigate;
  view: ViewMode;
}) =>
  entities.length > 0 ? (
    <span
      className={cn(
        'flex min-w-0 items-start gap-1.5',
        view === 'teacher' && 'order-first',
      )}
    >
      <span
        className={cn(
          'shrink-0',
          // Matches the padding that makes the names easier to tap.
          onNavigate && 'pointer-coarse:pt-1',
        )}
      >
        {icon}
      </span>
      {onNavigate ? (
        <span className="flex min-w-0 flex-wrap gap-x-1.5">
          {entities.map((entity) => (
            <button
              className="pointer-events-auto max-w-full wrap-anywhere rounded-sm text-left pointer-coarse:py-1 hover:text-foreground hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              key={entity.id}
              onClick={() => {
                onNavigate(view, entity);
              }}
              type="button"
            >
              {entity.short}
            </button>
          ))}
        </span>
      ) : (
        <span className="lesson-detail min-w-0 wrap-anywhere">
          {entities.map((entity) => entity.short).join(', ')}
        </span>
      )}
    </span>
  ) : null;

const LessonEntities = ({
  card,
  compact,
  onNavigate,
  view,
}: Pick<CardBlockProps, 'card' | 'compact' | 'onNavigate'> & {
  view: Planner['view'];
}) => (
  <div
    className={cn(
      'pointer-events-none relative flex gap-1 text-xs text-foreground/75',
      compact
        ? 'lesson-entities mt-auto flex-col justify-end gap-0.5 text-[11px] leading-[15px] @max-[144px]:[&>span]:gap-1'
        : 'flex-wrap gap-x-5 gap-y-0.5',
    )}
  >
    {view === 'classroom' ? null : (
      <EntityLinks
        entities={card.classrooms}
        icon={
          <MapPinIcon
            aria-hidden="true"
            className="size-3.5"
          />
        }
        onNavigate={onNavigate}
        view="classroom"
      />
    )}
    {view === 'teacher' && card.teachers.length === 1 ? null : (
      <EntityLinks
        entities={card.teachers}
        icon={
          <UserIcon
            aria-hidden="true"
            className="size-3.5"
          />
        }
        onNavigate={onNavigate}
        view="teacher"
      />
    )}
    {view === 'subject' ||
    (view === 'class' && card.classes.length === 1) ? null : (
      <EntityLinks
        entities={card.classes}
        icon={
          <UsersIcon
            aria-hidden="true"
            className="size-3.5"
          />
        }
        onNavigate={onNavigate}
        view="class"
      />
    )}
  </div>
);

const LessonTime = ({
  card,
  compact,
  conflict,
  type,
}: {
  card: TimetableCard;
  compact: boolean;
  conflict: boolean;
  type: LessonType | null;
}) => (
  <div
    className={cn(
      'pointer-events-none relative flex items-center gap-1.5 pr-9 text-xs font-medium tabular-nums text-foreground/75',
      compact &&
        'lesson-time h-[15px] pr-5 shrink-0 flex-wrap content-start overflow-hidden text-[11px] leading-[15px] @max-[128px]:gap-x-1 @max-[128px]:pr-4 @max-[128px]:text-[10px]',
    )}
  >
    <ClockIcon
      aria-hidden="true"
      className={cn(
        'size-3.5 shrink-0',
        compact && 'size-3 @max-[146px]:hidden',
        compact && conflict && '@max-[174px]:hidden',
      )}
    />
    <span className="shrink-0 whitespace-nowrap @max-[86px]:hidden">
      {cardTimeLabel(card)}
    </span>
    {conflict ? (
      <TriangleAlertIcon
        aria-label={t.conflicts.label}
        className="size-3.5 shrink-0 text-destructive"
        role="img"
      />
    ) : null}
    {type ? (
      <span
        className={cn(
          'rounded px-1.5 py-0.5 text-xs',
          compact && 'px-1 py-0 text-[10px] leading-[15px] @max-[128px]:px-0.5',
          lessonStyles[type].badge,
        )}
      >
        {compact ? t.lessonTypesShort[type] : t.lessonTypes[type]}
      </span>
    ) : null}
  </div>
);

const cardHeading = (card: TimetableCard, bySubject: boolean) =>
  bySubject && card.classes.length > 0
    ? card.classes.map((group) => group.short).join(', ')
    : courseName(lessonTitle(card.subject.name));

// Budget whole lines first. Only the space left after wrapping goes to
// the original 6px extra inset, 4px section gaps and 2px detail gaps.
const lessonSpacing = (spare: number, hasTime: boolean, fields: number) => {
  const insets = 2 * 6;
  const sectionGaps = (hasTime ? 4 : 0) + (fields ? 4 : 0);
  const detailGaps = Math.max(0, fields - 1) * 2;
  return Math.max(0, Math.min(1, spare / (insets + sectionGaps + detailGaps)));
};

const fitLesson = (box: HTMLDivElement, height: number) => {
  const card = box.parentElement;
  const heading = box.querySelector('h3');
  if (!card || !heading || !height) return;
  const rows = [...box.querySelectorAll<HTMLElement>('.lesson-detail')];
  const titleHeight = Number.parseFloat(getComputedStyle(heading).lineHeight);
  const detailHeight = rows[0]
    ? Number.parseFloat(getComputedStyle(rows[0]).lineHeight)
    : 0;
  const titleLines = Math.round(heading.scrollHeight / titleHeight);
  const timeHeight = box.previousElementSibling?.clientHeight ?? 0;
  const available = height - timeHeight;
  const lines = Math.max(
    1,
    Math.min(Math.floor(available / titleHeight), titleLines),
  );
  const spare = available - lines * titleHeight;
  let remaining = detailHeight ? Math.floor(spare / detailHeight) : 0;
  const wanted = rows.map((row) => Math.round(row.scrollHeight / detailHeight));
  const counts = rows.map((_, index) => Number(index < remaining));
  const visibleFields = counts.filter(Boolean).length;
  remaining -= visibleFields;
  // Give each field a line before spending leftover lines on long names.
  for (const [index, count] of counts.entries()) {
    const extra = Math.max(
      0,
      Math.min(remaining, (wanted[index] ?? 0) - count),
    );
    counts[index] = count + extra;
    remaining -= extra;
  }
  const fits =
    lines === titleLines &&
    counts.every((count, index) => count === wanted[index]);
  const free =
    spare - counts.reduce((sum, count) => sum + count * detailHeight, 0);
  const spacing = lessonSpacing(free, timeHeight > 0, visibleFields);
  card.style.setProperty('--lesson-spacing', String(spacing));
  card.toggleAttribute('data-fits', fits && timeHeight > 0);
  heading.style.setProperty('--lines', String(lines));
  for (const [index, row] of rows.entries()) {
    const count = counts[index] ?? 0;
    row.style.setProperty('--lines', String(count));
    row.parentElement?.toggleAttribute('data-no-space', count === 0);
  }
};

const CardBlock = ({
  card,
  className,
  compact = false,
  hasConflict = false,
  isSaved = false,
  leaving,
  onBlur,
  onFocus,
  onMouseEnter,
  onMouseLeave,
  onNavigate,
  planner,
  style,
}: CardBlockProps) => {
  const type = lessonType(card.subject.name);
  const typeStyle = type ? lessonStyles[type] : null;
  const [isDetailsOpen, setIsDetailsOpen] = useState(false);
  const [openedByPointer, setOpenedByPointer] = useState(false);
  const copyRef = useRef<HTMLDivElement>(null);
  const conflicts = conflictsWith(card, planner.saved);
  const heading = cardHeading(card, planner.view === 'subject');
  useEffect(() => {
    const box = copyRef.current;
    const article = box?.parentElement;
    if (!box || !article || !compact) return () => {};
    // The card's content box stays fixed as the inner gaps change.
    const observer = new ResizeObserver(([entry]) => {
      if (entry && article.matches('.week-event'))
        fitLesson(box, entry.contentRect.height);
    });
    observer.observe(article);
    return () => {
      observer.disconnect();
    };
  }, [compact, card, heading, planner.view]);

  return (
    <CardDetails
      card={card}
      conflicts={conflicts}
      isSaved={isSaved}
      onNavigate={onNavigate}
      onOpenChange={setIsDetailsOpen}
      open={isDetailsOpen}
      planner={planner}
      type={
        type && { badge: lessonStyles[type].badge, label: t.lessonTypes[type] }
      }
    >
      <article
        className={cn(
          '@container lesson-card relative flex min-w-0 flex-col gap-1 overflow-hidden rounded-md border bg-card text-left hover:border-muted-foreground/50 print:break-inside-avoid',
          compact ? 'py-0.5 pr-1.5 pl-2' : 'p-2 pl-3',
          typeStyle?.hoverBorder,
          hasConflict && 'border-destructive ring-1 ring-destructive',
          className,
        )}
        data-conflict={conflicts.length > 0 || undefined}
        inert={leaving}
        onBlur={onBlur}
        onFocus={(event) => {
          if (event.target.matches(':focus-visible:not([data-pointer-return])'))
            onFocus?.(event);
        }}
        onMouseEnter={onMouseEnter}
        onMouseLeave={onMouseLeave}
        style={style}
      >
        <span
          aria-hidden="true"
          className={cn(
            'absolute inset-y-0 left-0 w-[3px]',
            typeStyle?.bar ?? 'bg-muted-foreground/50',
          )}
        />
        <Dialog.Trigger
          aria-label={format(t.lesson.details, {
            lesson: `${courseName(card.subject.name)}, ${cardTimeLabel(card)}`,
          })}
          className={cn(
            'absolute inset-0 cursor-pointer rounded-md focus-visible:outline-none print:hidden',
            !openedByPointer &&
              'focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring',
          )}
          data-pointer-return={openedByPointer || undefined}
          onBlur={() => {
            // Escape can make restored pointer focus look like a keyboard selection.
            if (!isDetailsOpen) setOpenedByPointer(false);
          }}
          onClick={(event) => {
            setOpenedByPointer(event.detail > 0);
          }}
        />
        <LessonTime
          card={card}
          compact={compact}
          conflict={conflicts.length > 0}
          type={type}
        />
        <div
          className={
            compact
              ? 'lesson-copy pointer-events-none flex flex-col gap-1'
              : 'contents'
          }
          ref={copyRef}
        >
          <h3
            className={cn(
              'pointer-events-none relative text-sm leading-tight font-semibold tracking-normal',
              compact
                ? 'lesson-title shrink-0 text-xs leading-[14px] wrap-anywhere'
                : 'pr-9',
            )}
          >
            {heading}
          </h3>
          <LessonEntities
            card={card}
            compact={compact}
            onNavigate={compact ? undefined : onNavigate}
            view={planner.view}
          />
        </div>
        <LessonBookmark
          card={card}
          className={cn(
            'lesson-toggle absolute',
            compact ? 'right-0.5 top-0' : 'right-1 top-1',
          )}
          compact={compact}
          conflicts={conflicts}
          label={`${courseName(card.subject.name)}, ${cardTimeLabel(card)}`}
          onToggle={() => {
            planner.toggle(card.id);
          }}
          saved={isSaved}
        />
      </article>
    </CardDetails>
  );
};

export { CardBlock, LessonFilter };
