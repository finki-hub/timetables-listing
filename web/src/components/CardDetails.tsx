import type { ReactNode } from 'react';

import * as Dialog from '@radix-ui/react-dialog';
import {
  BookmarkIcon,
  BookOpenIcon,
  ClockIcon,
  MapPinIcon,
  TriangleAlertIcon,
  UserIcon,
  UsersIcon,
  XIcon,
} from 'lucide-react';

import type { ViewMode } from '@/lib/types';

import { Button } from '@/components/ui/button';
import { cardTimeLabel, dayLabel } from '@/lib/schedule';
import { cn } from '@/lib/utils';

import type { NamedEntity, TimetableCard } from '../../../api/src/types';

type CardDetailsProps = {
  card: TimetableCard;
  children: ReactNode;
  hasConflict: boolean;
  isSaved: boolean;
  onNavigate?: (view: ViewMode, entity: NamedEntity) => void;
  onOpenChange: (open: boolean) => void;
  onToggleSaved?: (cardId: string) => void;
  open: boolean;
  type: LessonTypeInfo;
};

type DetailRowProps = {
  emptyText?: string;
  entities: NamedEntity[];
  icon: ReactNode;
  label: string;
  onNavigate: ((entity: NamedEntity) => void) | null;
};

type EntityNavigate = (view: ViewMode) => (entity: NamedEntity) => void;

type LessonTypeInfo = null | { badge: string; label: string };

const EntityName = ({
  entity,
  onNavigate,
}: {
  entity: NamedEntity;
  onNavigate: ((entity: NamedEntity) => void) | null;
}) =>
  onNavigate ? (
    <button
      className="min-h-9 w-full rounded-md py-1.5 text-left text-sm font-medium hover:text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      onClick={() => {
        onNavigate(entity);
      }}
      type="button"
    >
      {entity.name}
    </button>
  ) : (
    <span className="block py-1.5 text-sm font-medium">{entity.name}</span>
  );

const DetailRow = ({
  emptyText,
  entities,
  icon,
  label,
  onNavigate,
}: DetailRowProps) => {
  if (emptyText === undefined && entities.length === 0) {
    return null;
  }

  return (
    <div className="grid grid-cols-[1.25rem_minmax(0,1fr)] gap-x-2">
      <span className="mt-0.5 text-muted-foreground">{icon}</span>
      <div className="min-w-0">
        <h3 className="text-xs font-semibold text-muted-foreground">{label}</h3>
        {entities.length === 0 ? (
          <p className="py-1.5 text-sm">{emptyText}</p>
        ) : (
          <ul className="flex flex-col">
            {entities.map((entity) => (
              <li key={entity.id}>
                <EntityName
                  entity={entity}
                  onNavigate={onNavigate}
                />
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
};

const detailIconClass = 'size-4';

const DetailsHeader = ({
  card,
  type,
}: {
  card: TimetableCard;
  type: LessonTypeInfo;
}) => (
  <div className="min-w-0 pr-8">
    <Dialog.Title className="text-lg font-bold leading-snug">
      {card.subject.name}
    </Dialog.Title>
    <Dialog.Description className="mt-1 flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
      <ClockIcon
        aria-hidden="true"
        className="size-4"
      />
      <span className="tabular-nums">
        {dayLabel(card.dayIndex)}, {cardTimeLabel(card)}
      </span>
      {type ? (
        <span
          className={cn(
            'rounded px-1.5 py-px text-xs font-semibold',
            type.badge,
          )}
        >
          {type.label}
        </span>
      ) : null}
    </Dialog.Description>
  </div>
);

const DetailsActions = ({
  card,
  isSaved,
  navigate,
  onToggleSaved,
}: {
  card: TimetableCard;
  isSaved: boolean;
  navigate: EntityNavigate | null;
  onToggleSaved?: (cardId: string) => void;
}) => (
  <div className="flex flex-wrap gap-2 border-t pt-4">
    {onToggleSaved ? (
      <Button
        aria-pressed={isSaved}
        onClick={() => {
          onToggleSaved(card.id);
        }}
        type="button"
        variant={isSaved ? 'outline' : 'default'}
      >
        <BookmarkIcon
          aria-hidden="true"
          className={cn('size-4', isSaved && 'fill-primary text-primary')}
        />
        {isSaved ? 'Отстрани од мој распоред' : 'Додај во мој распоред'}
      </Button>
    ) : null}
    {navigate ? (
      <Button
        onClick={() => {
          navigate('subject')(card.subject);
        }}
        type="button"
        variant="outline"
      >
        <BookOpenIcon
          aria-hidden="true"
          className="size-4"
        />
        Распоред на предметот
      </Button>
    ) : null}
  </div>
);

// Full card details, since the grid shows short names and clips long cards.
// A bottom sheet on phones and a centred dialog on wider screens.
const CardDetails = ({
  card,
  children,
  hasConflict,
  isSaved,
  onNavigate,
  onOpenChange,
  onToggleSaved,
  open,
  type,
}: CardDetailsProps) => {
  const navigate: EntityNavigate | null = onNavigate
    ? (view) => (entity) => {
        onOpenChange(false);
        onNavigate(view, entity);
      }
    : null;

  return (
    <Dialog.Root
      onOpenChange={onOpenChange}
      open={open}
    >
      {children}
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/50 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:animate-in data-[state=open]:fade-in-0" />
        <Dialog.Content className="fixed inset-x-0 bottom-0 z-50 flex max-h-[85dvh] flex-col rounded-t-xl border bg-card text-card-foreground shadow-xl data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:slide-out-to-bottom-4 data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:slide-in-from-bottom-4 sm:inset-x-auto sm:bottom-auto sm:left-1/2 sm:top-1/2 sm:w-full sm:max-w-md sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-xl">
          {/* The header stays put while long group lists scroll below it. */}
          <div className="relative shrink-0 p-5 pb-3">
            <DetailsHeader
              card={card}
              type={type}
            />
            <Dialog.Close
              aria-label="Затвори"
              className="absolute right-3 top-3 inline-flex size-9 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <XIcon
                aria-hidden="true"
                className="size-4"
              />
            </Dialog.Close>
          </div>
          <div className="flex min-h-0 flex-col gap-4 overflow-y-auto px-5 pb-5">
            {hasConflict ? (
              <p className="flex items-center gap-2 rounded-lg border border-destructive/40 bg-destructive/5 p-2 text-sm">
                <TriangleAlertIcon
                  aria-hidden="true"
                  className="size-4 shrink-0 text-destructive"
                />
                Се преклопува со друг зачуван термин.
              </p>
            ) : null}

            <div className="grid gap-3">
              <DetailRow
                entities={card.teachers}
                icon={
                  <UserIcon
                    aria-hidden="true"
                    className={detailIconClass}
                  />
                }
                label="Професори"
                onNavigate={navigate?.('teacher') ?? null}
              />
              <DetailRow
                emptyText="Без просторија"
                entities={card.classrooms}
                icon={
                  <MapPinIcon
                    aria-hidden="true"
                    className={detailIconClass}
                  />
                }
                label="Простории"
                onNavigate={navigate?.('classroom') ?? null}
              />
              <DetailRow
                entities={card.classes}
                icon={
                  <UsersIcon
                    aria-hidden="true"
                    className={detailIconClass}
                  />
                }
                label="Групи"
                onNavigate={navigate?.('class') ?? null}
              />
            </div>

            <DetailsActions
              card={card}
              isSaved={isSaved}
              navigate={navigate}
              {...(onToggleSaved ? { onToggleSaved } : {})}
            />
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
};

export { CardDetails };
