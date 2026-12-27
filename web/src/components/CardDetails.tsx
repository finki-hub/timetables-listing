import type { ReactNode } from 'react';

import * as Dialog from '@radix-ui/react-dialog';
import {
  BookOpenIcon,
  ClockIcon,
  MapPinIcon,
  TriangleAlertIcon,
  UserIcon,
  UsersIcon,
  XIcon,
} from 'lucide-react';

import type { Planner } from '@/lib/planner';
import type { ViewMode } from '@/lib/types';

import { LessonAlternatives } from '@/components/LessonAlternatives';
import { LessonBookmark } from '@/components/LessonBookmark';
import { courseName } from '@/lib/course-names';
import { format, t } from '@/lib/i18n';
import { cardTimeLabel, dayLabel, lessonTitle } from '@/lib/schedule';
import { cn } from '@/lib/utils';

import type { NamedEntity, TimetableCard } from '../../../api/src/types';

type CardDetailsProps = {
  card: TimetableCard;
  children: ReactNode;
  conflicts: TimetableCard[];
  isSaved: boolean;
  onNavigate?: (view: ViewMode, entity: NamedEntity) => void;
  onOpenChange: (open: boolean) => void;
  open: boolean;
  planner: Planner;
  type: LessonTypeInfo;
};

type DetailRowProps = {
  emptyText?: string;
  entities: NamedEntity[];
  icon: ReactNode;
  label: string;
  onNavigate: ((entity: NamedEntity) => void) | null;
};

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
      className="min-h-8 rounded-md py-1 text-left text-sm font-medium transition-colors hover:text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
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
    <div className="grid grid-cols-[1rem_5.5rem_minmax(0,1fr)] items-start gap-x-2 max-[380px]:grid-cols-[1rem_minmax(0,1fr)]">
      <span className="mt-2 text-muted-foreground">{icon}</span>
      <h3 className="pt-1.5 text-sm text-muted-foreground max-[380px]:sr-only">
        {label}
      </h3>
      <div className="min-w-0">
        {entities.length === 0 ? (
          <p className="py-1.5 text-sm">{emptyText}</p>
        ) : (
          <ul className="flex flex-wrap gap-x-3">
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
  <div className="min-w-0">
    <Dialog.Title className="pr-20 text-lg font-bold leading-6">
      {courseName(lessonTitle(card.subject.name))}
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

const CardDetails = ({
  card,
  children,
  conflicts,
  isSaved,
  onNavigate,
  onOpenChange,
  open,
  planner,
  type,
}: CardDetailsProps) => {
  type EntityNavigate = (view: ViewMode) => (entity: NamedEntity) => void;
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
        <Dialog.Overlay className="lesson-dialog fixed inset-0 z-50 bg-black/50" />
        <Dialog.Content className="lesson-dialog fixed inset-x-0 bottom-0 z-50 flex max-h-[85dvh] flex-col rounded-t-xl border bg-card text-card-foreground shadow-xl sm:inset-0 sm:m-auto sm:h-fit sm:w-full sm:max-w-lg sm:rounded-xl">
          <div className="relative shrink-0 p-5 pb-3">
            <DetailsHeader
              card={card}
              type={type}
            />
            <LessonBookmark
              card={card}
              className="absolute top-3 right-13"
              conflicts={conflicts}
              onToggle={() => {
                if (isSaved && planner.view === null) onOpenChange(false);
                planner.toggle(card.id);
              }}
              saved={isSaved}
            />
            <Dialog.Close
              aria-label={t.lesson.close}
              className="absolute right-3 top-3 inline-flex size-9 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <XIcon
                aria-hidden="true"
                className="size-4"
              />
            </Dialog.Close>
          </div>
          <div className="flex min-h-0 flex-col gap-4 overflow-y-auto px-5 pb-5 [scrollbar-gutter:stable]">
            {conflicts.length > 0 ? (
              <p className="flex items-center gap-2 rounded-lg border border-destructive/40 bg-destructive/5 p-2 text-sm">
                <TriangleAlertIcon
                  aria-hidden="true"
                  className="size-4 shrink-0 text-destructive"
                />
                {format(t.conflicts.inMySchedule, {
                  lessons: conflicts
                    .map((other) => courseName(other.subject.name))
                    .join(', '),
                })}
              </p>
            ) : null}

            <div className="grid gap-1">
              <DetailRow
                entities={card.teachers}
                icon={
                  <UserIcon
                    aria-hidden="true"
                    className={detailIconClass}
                  />
                }
                label={t.lesson.teachers}
                onNavigate={navigate?.('teacher') ?? null}
              />
              <DetailRow
                emptyText={t.lesson.noClassroom}
                entities={card.classrooms}
                icon={
                  <MapPinIcon
                    aria-hidden="true"
                    className={detailIconClass}
                  />
                }
                label={t.lesson.classrooms}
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
                label={t.lesson.classes}
                onNavigate={navigate?.('class') ?? null}
              />
            </div>

            {navigate && planner.view !== 'subject' ? (
              <button
                className="flex min-h-8 items-center gap-2 self-start rounded-sm text-sm font-medium text-primary hover:underline"
                onClick={() => {
                  navigate('subject')(card.subject);
                }}
                type="button"
              >
                <BookOpenIcon
                  aria-hidden="true"
                  className="size-4"
                />
                {t.lesson.allForSubject}
              </button>
            ) : null}
            <LessonAlternatives
              card={card}
              planner={planner}
            />
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
};

export { CardDetails };
