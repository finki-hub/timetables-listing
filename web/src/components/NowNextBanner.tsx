import { ArrowRightIcon, RadioIcon } from 'lucide-react';

import { courseName } from '@/lib/course-names';
import { format, t } from '@/lib/i18n';
import {
  dayLabel,
  getNowNext,
  type SkopjeNow,
  toMinutes,
} from '@/lib/schedule';

import type { TimetableCard } from '../../../api/src/types';

type NowNextBannerProps = {
  cards: TimetableCard[];
  now: SkopjeNow;
};

const place = (card: TimetableCard) =>
  card.classrooms.map((room) => room.short).join(', ') || t.lesson.noClassroom;

const NowNextBanner = ({ cards, now }: NowNextBannerProps) => {
  const { current, next } = getNowNext(cards, now);

  if (!current && !next) {
    return <div className="now-next hidden" />;
  }

  return (
    <div className="now-next grid gap-2 px-1 py-2 text-[13px] text-muted-foreground sm:grid-cols-2 print:hidden">
      {current ? (
        <p className="flex min-w-0 items-start gap-2 only:col-span-full">
          <RadioIcon
            aria-hidden="true"
            className="mt-0.5 size-4 shrink-0 text-primary"
          />
          <span className="min-w-0">
            <strong className="text-foreground">{t.now.current}</strong>{' '}
            {courseName(current.subject.name)},{' '}
            {format(t.now.until, { time: current.endTime })} · {place(current)}
          </span>
        </p>
      ) : null}
      {next ? (
        <p className="flex min-w-0 items-start gap-2 only:col-span-full">
          <ArrowRightIcon
            aria-hidden="true"
            className="mt-0.5 size-4 shrink-0 text-primary"
          />
          <span className="min-w-0">
            <strong className="text-foreground">{t.now.next}</strong>{' '}
            {toMinutes(next.startTime) > now.minutes &&
            next.dayIndex === now.dayIndex
              ? t.now.today
              : dayLabel(next.dayIndex)}{' '}
            {next.startTime} · {courseName(next.subject.name)} · {place(next)}
          </span>
        </p>
      ) : null}
    </div>
  );
};

export { NowNextBanner };
