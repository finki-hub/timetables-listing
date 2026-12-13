import { Skeleton } from '@/components/ui/skeleton';
import { dayNames } from '@/lib/constants';
import { cn } from '@/lib/utils';

const ListLessonSkeleton = ({ short = false }: { short?: boolean }) => (
  <div className="relative flex h-20 flex-col justify-between overflow-hidden rounded-md border bg-card py-3 pr-8 pl-3">
    <Skeleton className="absolute inset-y-0 left-0 w-[3px] rounded-none bg-foreground/15" />
    <div className="flex items-center gap-2">
      <Skeleton className="h-2.5 w-24" />
      <Skeleton className="h-4 w-16" />
    </div>
    <Skeleton
      className={cn('h-3 max-w-4/5 bg-foreground/15', short ? 'w-36' : 'w-56')}
    />
    <Skeleton className={cn('h-2.5 max-w-full', short ? 'w-56' : 'w-72')} />
  </div>
);

const AgendaSkeleton = () => (
  <div
    aria-hidden="true"
    className="lesson-list grid gap-4"
  >
    {dayNames.slice(0, 4).map((day, index) => (
      <div
        className="grid gap-2"
        key={day}
      >
        <div className="flex h-5 items-center">
          <Skeleton className="h-3 w-20" />
        </div>
        <ListLessonSkeleton short={index % 2 === 1} />
        {index === 1 ? null : <ListLessonSkeleton short />}
      </div>
    ))}
  </div>
);

const MobileSkeleton = () => (
  <div
    aria-hidden="true"
    className="grid min-h-[17rem] content-start gap-3 lg:hidden"
  >
    <div className="grid grid-cols-5 gap-1 rounded-lg bg-muted p-1">
      {dayNames.map((day) => (
        <div
          className="flex h-11 flex-col items-center justify-center gap-1 text-xs font-semibold text-muted-foreground"
          key={day}
        >
          {day.slice(0, 3)}
          <Skeleton className="h-2 w-3" />
        </div>
      ))}
    </div>
    <div className="flex h-6 items-center">
      <Skeleton className="h-3.5 w-24" />
    </div>
  </div>
);

export { AgendaSkeleton, MobileSkeleton };
