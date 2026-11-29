import * as Dialog from '@radix-ui/react-dialog';
import {
  BookmarkIcon,
  ClockIcon,
  InfoIcon,
  MapPinIcon,
  TriangleAlertIcon,
  UserIcon,
  UsersIcon,
} from 'lucide-react';
import {
  type CSSProperties,
  type FocusEventHandler,
  type MouseEvent,
  type MouseEventHandler,
  type ReactNode,
  useState,
} from 'react';

import type { ViewMode } from '@/lib/types';

import { CardDetails } from '@/components/CardDetails';
import { cardTimeLabel, lessonType, type LessonType } from '@/lib/schedule';
import { cn } from '@/lib/utils';

import type { NamedEntity, TimetableCard } from '../../../api/src/types';

export type CardNavigate = (view: ViewMode, entity: NamedEntity) => void;

type CardBlockProps = {
  card: TimetableCard;
  className?: string;
  hasConflict?: boolean;
  isSaved?: boolean;
  onBlur?: FocusEventHandler<HTMLElement>;
  onFocus?: FocusEventHandler<HTMLElement>;
  onMouseEnter?: MouseEventHandler<HTMLElement>;
  onMouseLeave?: MouseEventHandler<HTMLElement>;
  onNavigate?: CardNavigate;
  onToggleSaved?: (cardId: string) => void;
  style?: CSSProperties;
};

const lessonStyles: Record<
  LessonType,
  { badge: string; bar: string; label: string; short: string }
> = {
  combined: {
    badge: 'bg-violet-500/15 text-violet-800 dark:text-violet-300',
    bar: 'bg-violet-500',
    label: 'Предавање + аудиториски',
    short: 'П+АВ',
  },
  exercise: {
    badge: 'bg-sky-500/15 text-sky-800 dark:text-sky-300',
    bar: 'bg-sky-500',
    label: 'Аудиториски',
    short: 'АВ',
  },
  lab: {
    badge: 'bg-amber-500/15 text-amber-800 dark:text-amber-300',
    bar: 'bg-amber-500',
    label: 'Лабораториски',
    short: 'ЛАБ',
  },
  lecture: {
    badge: 'bg-primary/10 text-green-900 dark:text-green-300',
    bar: 'bg-primary',
    label: 'Предавање',
    short: 'П',
  },
};

const lessonOrder: LessonType[] = ['lecture', 'exercise', 'combined', 'lab'];

// Explains the colour bars and abbreviations, which are otherwise only in a
// hover tooltip that touch users never see.
const LessonLegend = ({ cards }: { cards: TimetableCard[] }) => {
  const present = new Set(cards.map((card) => lessonType(card.subject.name)));
  const types = lessonOrder.filter((type) => present.has(type));

  if (types.length === 0) {
    return null;
  }

  return (
    <ul
      aria-label="Видови настава"
      className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground"
    >
      {types.map((type) => (
        <li
          className="flex items-center gap-1.5"
          key={type}
        >
          <span
            aria-hidden="true"
            className={cn('h-3 w-1 rounded-full', lessonStyles[type].bar)}
          />
          <span
            className={cn(
              'rounded px-1 py-px text-[10px] font-semibold',
              lessonStyles[type].badge,
            )}
          >
            {lessonStyles[type].short}
          </span>
          {lessonStyles[type].label}
        </li>
      ))}
    </ul>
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
    <span className="flex min-w-0 items-start gap-1.5">
      <span className="mt-0.5 shrink-0">{icon}</span>
      <span className="flex min-w-0 flex-wrap gap-x-1.5">
        {entities.map((entity) =>
          onNavigate ? (
            <button
              className="max-w-full truncate rounded-sm text-left pointer-coarse:py-1 hover:text-foreground hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              key={entity.id}
              onClick={() => {
                onNavigate(view, entity);
              }}
              type="button"
            >
              {entity.short}
            </button>
          ) : (
            <span
              className="truncate"
              key={entity.id}
            >
              {entity.short}
            </span>
          ),
        )}
      </span>
    </span>
  ) : null;

const iconClass = 'size-3.5';

const CardBlock = ({
  card,
  className,
  hasConflict = false,
  isSaved = false,
  onBlur,
  onFocus,
  onMouseEnter,
  onMouseLeave,
  onNavigate,
  onToggleSaved,
  style,
}: CardBlockProps) => {
  const type = lessonType(card.subject.name);
  const typeStyle = type ? lessonStyles[type] : null;
  const [isDetailsOpen, setIsDetailsOpen] = useState(false);
  // Clicking the card body opens details; its own buttons and links act alone.
  // Selecting text also ends in a click; leave that selection alone.
  const openDetails = (event: MouseEvent<HTMLElement>) => {
    if (
      getSelection()?.isCollapsed !== false &&
      !(event.target as HTMLElement).closest('button, a')
    ) {
      setIsDetailsOpen(true);
    }
  };

  return (
    <CardDetails
      card={card}
      hasConflict={hasConflict}
      isSaved={isSaved}
      onNavigate={onNavigate}
      onOpenChange={setIsDetailsOpen}
      onToggleSaved={onToggleSaved}
      open={isDetailsOpen}
      type={typeStyle}
    >
      <article
        className={cn(
          'group/card relative flex h-full min-h-24 cursor-pointer flex-col gap-1 overflow-hidden rounded-lg border bg-card p-2 pl-3 shadow-sm transition-all hover:border-primary/40 hover:shadow-md print:break-inside-avoid print:shadow-none',
          hasConflict && 'border-destructive ring-1 ring-destructive',
          className,
        )}
        onBlur={onBlur}
        onClick={openDetails}
        onFocus={onFocus}
        onMouseEnter={onMouseEnter}
        onMouseLeave={onMouseLeave}
        style={style}
      >
        <span
          aria-hidden="true"
          className={cn(
            'absolute inset-y-0 left-0 w-1',
            typeStyle?.bar ?? 'bg-muted-foreground/50',
          )}
        />
        <div className="flex items-center gap-1.5 text-[11px] font-medium text-muted-foreground">
          <ClockIcon
            aria-hidden="true"
            className="size-3 shrink-0"
          />
          <span className="whitespace-nowrap tabular-nums">
            {cardTimeLabel(card)}
          </span>
          {typeStyle ? (
            <span
              className={cn(
                'rounded px-1 py-px text-[10px] font-semibold',
                typeStyle.badge,
              )}
              title={typeStyle.label}
            >
              {typeStyle.short}
            </span>
          ) : null}
          {hasConflict ? (
            <TriangleAlertIcon
              aria-label="Преклопување"
              className="size-3.5 shrink-0 text-destructive"
              role="img"
            />
          ) : null}
          <Dialog.Trigger
            aria-label="Детали"
            className="ml-auto inline-flex size-6 shrink-0 items-center justify-center rounded-sm hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring print:hidden"
            title="Детали"
          >
            <InfoIcon
              aria-hidden="true"
              className="size-3.5"
            />
          </Dialog.Trigger>
          {onToggleSaved ? (
            <button
              aria-label={
                isSaved ? 'Отстрани од мој распоред' : 'Додај во мој распоред'
              }
              aria-pressed={isSaved}
              className="inline-flex size-6 shrink-0 items-center justify-center rounded-sm hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring print:hidden"
              onClick={() => {
                onToggleSaved(card.id);
              }}
              type="button"
            >
              <BookmarkIcon
                aria-hidden="true"
                className={cn(
                  'size-3.5',
                  isSaved && 'fill-primary text-primary',
                )}
              />
            </button>
          ) : null}
        </div>
        <h3 className="line-clamp-2 text-[13px] font-bold leading-tight text-foreground">
          {onNavigate ? (
            <button
              className="rounded-sm text-left hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              onClick={() => {
                onNavigate('subject', card.subject);
              }}
              type="button"
            >
              {card.subject.name}
            </button>
          ) : (
            card.subject.name
          )}
        </h3>
        <div className="mt-auto flex flex-col gap-0.5 text-xs text-muted-foreground">
          <EntityLinks
            entities={card.teachers}
            icon={
              <UserIcon
                aria-hidden="true"
                className={iconClass}
              />
            }
            onNavigate={onNavigate}
            view="teacher"
          />
          {card.classrooms.length > 0 ? (
            <EntityLinks
              entities={card.classrooms}
              icon={
                <MapPinIcon
                  aria-hidden="true"
                  className={iconClass}
                />
              }
              onNavigate={onNavigate}
              view="classroom"
            />
          ) : (
            <span className="flex items-center gap-1.5">
              <MapPinIcon
                aria-hidden="true"
                className={iconClass}
              />
              Без просторија
            </span>
          )}
          <EntityLinks
            entities={card.classes}
            icon={
              <UsersIcon
                aria-hidden="true"
                className={iconClass}
              />
            }
            onNavigate={onNavigate}
            view="class"
          />
        </div>
      </article>
    </CardDetails>
  );
};

export { CardBlock, LessonLegend };
