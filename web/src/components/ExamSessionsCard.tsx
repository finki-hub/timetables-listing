import {
  CalendarDaysIcon,
  ChevronRightIcon,
  FileSpreadsheetIcon,
  FileTextIcon,
} from 'lucide-react';

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { useExamSessions } from '@/hooks/use-exam-sessions';
import { buttonVariants } from '@/lib/button-variants';
import { t } from '@/lib/i18n';
import {
  type ExamSession,
  type ExamSessionYear,
  OTHER_SESSIONS_GROUP,
  sessionLabel,
} from '@/lib/sessions';
import { cn } from '@/lib/utils';

const fileTypeIcons = {
  pdf: FileTextIcon,
  xlsx: FileSpreadsheetIcon,
} as const;

const SessionLink = ({ session }: { session: ExamSession }) => {
  const FileIcon = fileTypeIcons[session.fileType];

  return (
    <a
      className={cn(
        buttonVariants({ size: 'sm', variant: 'outline' }),
        'h-auto gap-1.5 py-1.5',
      )}
      href={session.url}
      rel="noreferrer"
      target="_blank"
      title={`${sessionLabel(session.name)} (${session.fileType.toUpperCase()})`}
    >
      <FileIcon
        aria-hidden="true"
        className="h-3.5 w-3.5 opacity-70"
      />
      {sessionLabel(session.label)}
      <span className="text-[10px] font-semibold uppercase leading-none opacity-70">
        {session.fileType}
      </span>
    </a>
  );
};

const SessionList = ({ sessions }: { sessions: ExamSession[] }) => (
  <ul className="flex flex-wrap gap-2">
    {sessions.map((session) => (
      <li key={session.name}>
        <SessionLink session={session} />
      </li>
    ))}
  </ul>
);

const SessionsSkeleton = () => (
  <div aria-hidden="true">
    {[0, 1, 2, 3, 4, 5, 6].map((year) => (
      <div
        className={cn(year > 0 && 'mt-4 border-t pt-4')}
        key={year}
      >
        <div className="flex h-5 items-center gap-2">
          <ChevronRightIcon
            className={cn(
              'size-4 text-muted-foreground',
              year === 0 && 'rotate-90',
            )}
          />
          <Skeleton className="h-3 w-20" />
          <Skeleton className="h-2.5 w-4" />
        </div>
        {year === 0 ? (
          <div className="mt-3 pl-6">
            <div className="flex h-[30px] w-56 max-w-full items-center gap-2 rounded-md border bg-background px-3">
              <Skeleton className="size-3.5" />
              <Skeleton className="h-2.5 flex-1" />
              <Skeleton className="h-2 w-7" />
            </div>
          </div>
        ) : null}
      </div>
    ))}
  </div>
);

const SessionYears = ({ years }: { years: ExamSessionYear[] }) => (
  <div>
    {years.map((yearGroup, index) => (
      <details
        className={cn('group', index > 0 && 'mt-4 border-t pt-4')}
        key={yearGroup.year}
        open={index === 0}
      >
        <summary className="flex cursor-pointer list-none items-center gap-2 text-sm font-semibold text-muted-foreground transition-colors hover:text-foreground [&::-webkit-details-marker]:hidden">
          <ChevronRightIcon
            aria-hidden="true"
            className="h-4 w-4 transition-transform group-open:rotate-90"
          />
          {yearGroup.year === OTHER_SESSIONS_GROUP
            ? t.sessions.other
            : yearGroup.year}
          <span className="text-xs font-medium">
            ({yearGroup.sessions.length})
          </span>
        </summary>
        <div className="mt-3 pl-6">
          <SessionList sessions={yearGroup.sessions} />
        </div>
      </details>
    ))}
  </div>
);

const ExamSessionsCard = () => {
  const { error, isLoading, years } = useExamSessions();

  return (
    <Card className="overflow-hidden">
      <CardHeader className="bg-muted/30 px-4 sm:px-6">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
            <CalendarDaysIcon
              aria-hidden="true"
              className="h-5 w-5"
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <CardTitle className="text-lg">{t.sessions.title}</CardTitle>
            <CardDescription>{t.sessions.description}</CardDescription>
          </div>
        </div>
      </CardHeader>
      <CardContent
        aria-busy={isLoading}
        className="px-4 pb-6 pt-4 sm:px-6"
      >
        {isLoading ? <SessionsSkeleton /> : null}
        {!isLoading && (error || years.length === 0) ? (
          <p className="text-sm text-muted-foreground">
            {t.sessions.unavailable}
          </p>
        ) : null}
        {!isLoading && !error && years.length > 0 ? (
          <SessionYears years={years} />
        ) : null}
      </CardContent>
    </Card>
  );
};

export { ExamSessionsCard };
