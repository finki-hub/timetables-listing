import { TriangleAlertIcon } from 'lucide-react';

import { LessonBookmark } from '@/components/LessonBookmark';
import { courseName } from '@/lib/course-names';
import { format, t } from '@/lib/i18n';
import { alternativesFor, conflictsWith, type Planner } from '@/lib/planner';
import { cardTimeLabel, dayLabel } from '@/lib/schedule';

import type { TimetableCard } from '../../../api/src/types';

type SelectionProps = {
  card: TimetableCard;
  planner: Planner;
};

const slotLabel = (card: TimetableCard) =>
  `${dayLabel(card.dayIndex)} · ${cardTimeLabel(card)}`;

const groupNames = (card: TimetableCard) =>
  card.classes.map((group) => group.name).join(', ');

const Slot = ({ card }: { card: TimetableCard }) => {
  const rooms = card.classrooms.map((room) => room.short).join(', ');
  const teachers = card.teachers.map((teacher) => teacher.name).join(', ');
  return (
    <div className="min-w-0 space-y-1 text-xs text-muted-foreground">
      <p className="text-sm font-medium tabular-nums text-foreground">
        {slotLabel(card)}
      </p>
      <p>{[groupNames(card), rooms].filter(Boolean).join(' · ')}</p>
      {teachers ? <p>{teachers}</p> : null}
    </div>
  );
};

const LessonAlternatives = ({ card, planner }: SelectionProps) => {
  const others = alternativesFor(card, planner.allCards);
  if (others.length === 0) return null;
  return (
    <section className="rounded-lg border">
      <h3 className="rounded-t-lg border-b bg-muted px-3 py-2.5 text-xs font-semibold tracking-wider uppercase">
        {t.lesson.otherSlots}
      </h3>
      <ul className="divide-y px-3">
        {others.map((other) => {
          const saved = planner.saved.some((lesson) => lesson.id === other.id);
          const conflicts = conflictsWith(other, planner.saved);
          const label = `${slotLabel(other)}, ${groupNames(other)}`;
          return (
            <li
              className="flex items-center justify-between gap-2 py-3"
              key={other.id}
            >
              <Slot card={other} />
              <div className="flex shrink-0 items-center">
                <span
                  className="size-4 text-destructive"
                  title={
                    conflicts.length > 0
                      ? format(t.conflicts.withLessons, {
                          lessons: conflicts
                            .map((lesson) => courseName(lesson.subject.name))
                            .join(', '),
                        })
                      : undefined
                  }
                >
                  {conflicts.length > 0 ? (
                    <TriangleAlertIcon
                      aria-label={t.conflicts.label}
                      className="size-4"
                      role="img"
                    />
                  ) : null}
                </span>
                <LessonBookmark
                  card={other}
                  conflicts={conflicts}
                  label={label}
                  onToggle={() => {
                    planner.toggle(other.id);
                  }}
                  saved={saved}
                />
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
};

export { LessonAlternatives };
