import * as Dialog from '@radix-ui/react-dialog';
import { BookmarkIcon } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { courseName } from '@/lib/course-names';
import { t } from '@/lib/i18n';
import { cardTimeLabel, dayLabel } from '@/lib/schedule';
import { cn } from '@/lib/utils';

import type { TimetableCard } from '../../../api/src/types';

type LessonBookmarkProps = {
  card: TimetableCard;
  className?: string;
  compact?: boolean;
  conflicts: TimetableCard[];
  label?: string;
  onToggle: () => void;
  saved: boolean;
};

const LessonSummary = ({ card }: { card: TimetableCard }) => (
  <span className="block space-y-1">
    <span className="block font-medium">{courseName(card.subject.name)}</span>
    <span className="block text-xs text-muted-foreground">
      {dayLabel(card.dayIndex)},{' '}
      <span className="whitespace-nowrap tabular-nums">
        {cardTimeLabel(card)}
      </span>
      {card.classes.length > 0
        ? ` · ${card.classes.map((group) => group.name).join(', ')}`
        : null}
      {card.classrooms.length > 0
        ? ` · ${card.classrooms.map((room) => room.short).join(', ')}`
        : null}
    </span>
  </span>
);

const LessonBookmark = ({
  card,
  className,
  compact,
  conflicts,
  label,
  onToggle,
  saved,
}: LessonBookmarkProps) => {
  const action = saved ? t.lesson.remove : t.lesson.add;
  const button = (
    <button
      aria-label={label ? `${action}: ${label}` : action}
      aria-pressed={saved}
      className={cn(
        'inline-flex shrink-0 items-center justify-center rounded-md text-foreground/80 transition-colors duration-100 hover:bg-foreground/5 hover:text-primary focus-visible:outline-2 focus-visible:outline-ring aria-pressed:text-primary print:hidden',
        compact ? 'size-6' : 'size-9',
        className,
      )}
      onClick={(event) => {
        if (!saved && conflicts.length > 0) {
          return;
        }

        event.preventDefault();
        onToggle();
      }}
      title={action}
      type="button"
    >
      <BookmarkIcon
        aria-hidden="true"
        className={cn(
          'pointer-events-none transition-[fill] duration-100',
          compact ? 'size-4' : 'size-5',
          saved ? 'fill-current' : 'fill-current/10',
        )}
      />
    </button>
  );

  if (conflicts.length === 0) return button;
  return (
    <Dialog.Root>
      <Dialog.Trigger asChild>{button}</Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="lesson-dialog fixed inset-0 z-50 bg-black/50" />
        <Dialog.Content className="lesson-dialog fixed inset-0 z-50 m-auto flex h-fit max-h-[85dvh] w-[min(26rem,92vw)] flex-col gap-4 rounded-xl border bg-card p-5 text-card-foreground shadow-xl">
          <Dialog.Title className="text-lg font-bold leading-6">
            {t.conflicts.title}
          </Dialog.Title>
          <div className="min-h-0 overflow-y-auto text-sm">
            <Dialog.Description className="mb-4 text-foreground">
              <LessonSummary card={card} />
            </Dialog.Description>
            <p className="text-muted-foreground">{t.conflicts.with}</p>
            <ul className="mt-1 divide-y">
              {conflicts.map((other) => (
                <li
                  className="py-2"
                  key={other.id}
                >
                  <LessonSummary card={other} />
                </li>
              ))}
            </ul>
          </div>
          <div className="flex flex-wrap justify-end gap-2">
            <Dialog.Close asChild>
              <Button
                type="button"
                variant="ghost"
              >
                {t.conflicts.cancel}
              </Button>
            </Dialog.Close>
            <Dialog.Close asChild>
              <Button
                disabled={saved}
                onClick={onToggle}
                type="button"
              >
                <BookmarkIcon
                  aria-hidden="true"
                  className="size-4"
                />
                {t.conflicts.saveAnyway}
              </Button>
            </Dialog.Close>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
};

export { LessonBookmark };
