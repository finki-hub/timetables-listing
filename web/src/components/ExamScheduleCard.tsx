import { ClipboardListIcon, SearchIcon } from 'lucide-react';
import { useState } from 'react';

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { useExams } from '@/hooks/use-exams';
import { courseName } from '@/lib/course-names';
import { type Exam, type ExamDay, examDays, examTitle } from '@/lib/exams';
import { t } from '@/lib/i18n';
import { sessionLabel } from '@/lib/sessions';

// An exam with a day but no time is one the faculty has yet to give a slot.
const timeLabel = (exam: Exam) => {
  if (exam.starts === null) {
    return exam.byArrangement || exam.date === null
      ? t.exams.byArrangement
      : t.exams.noTime;
  }
  return exam.ends === null ? exam.starts : `${exam.starts} – ${exam.ends}`;
};

const followedByWord = /^\s*[\p{Letter}\p{Number}]/u;

// Whether the title begins with the whole name of the course: "Дискретна
// математика - ПИТ" names "Дискретна математика", "Калкулус 2" does not name
// "Калкулус".
const namesCourse = (title: string, name: string) =>
  title.startsWith(name) && !followedByWord.test(title.slice(name.length));

const ExamRow = ({ exam }: { exam: Exam }) => {
  const time = timeLabel(exam);
  const title = examTitle(exam);
  const otherCourses = exam.courses
    .filter((name) => !namesCourse(exam.title, name))
    .map(courseName)
    .filter((name) => name !== title);

  return (
    <li className="grid gap-x-4 gap-y-0.5 py-2 sm:grid-cols-[7.5rem_minmax(0,1fr)_minmax(0,14rem)]">
      <span className="text-sm font-semibold tabular-nums text-primary">
        {time}
      </span>
      <span className="min-w-0">
        <span className="block text-sm font-medium">{title}</span>
        {otherCourses.length > 0 ? (
          <span className="block text-xs text-muted-foreground">
            {otherCourses.join(' · ')}
          </span>
        ) : null}
      </span>
      {exam.rooms === null ? null : (
        <span className="text-xs text-muted-foreground sm:text-right sm:text-sm">
          {exam.rooms}
        </span>
      )}
    </li>
  );
};

const DayList = ({ days }: { days: ExamDay[] }) => (
  <div className="space-y-5">
    {days.map((day) => (
      <section key={day.label}>
        <h3 className="border-b pb-1.5 text-sm font-semibold text-muted-foreground">
          {day.label}
          <span className="ml-1.5 text-xs font-medium">
            ({day.exams.length})
          </span>
        </h3>
        <ul className="divide-y">
          {day.exams.map((exam) => (
            <ExamRow
              exam={exam}
              key={exam.id}
            />
          ))}
        </ul>
      </section>
    ))}
  </div>
);

const SKELETON_ROWS = Array.from({ length: 12 }, (_, row) => row);

// A screen tall, so that the longer list does not push the next card down.
const ExamsSkeleton = () => (
  <div
    aria-hidden="true"
    className="min-h-dvh space-y-3"
  >
    {SKELETON_ROWS.map((row) => (
      <Skeleton
        className="h-9 w-full"
        key={row}
      />
    ))}
  </div>
);

const Message = ({ children }: { children: string }) => (
  <p className="text-sm text-muted-foreground">{children}</p>
);

const ExamList = ({
  days,
  error,
  isLoading,
}: {
  days: ExamDay[];
  error: boolean;
  isLoading: boolean;
}) => {
  if (isLoading) {
    return <ExamsSkeleton />;
  }
  if (error) {
    return <Message>{t.exams.unavailable}</Message>;
  }
  if (days.length === 0) {
    return <Message>{t.exams.empty}</Message>;
  }
  return <DayList days={days} />;
};

const ExamScheduleCard = () => {
  const { exams, sessionId, sessions, setSessionId } = useExams();
  const [query, setQuery] = useState('');

  if (!sessions.isLoading && (sessions.error || sessions.value.length === 0)) {
    return null;
  }
  const days = examDays(exams.value, query);

  return (
    <Card className="overflow-hidden">
      <CardHeader className="bg-muted/30 px-4 sm:px-6">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
            <ClipboardListIcon
              aria-hidden="true"
              className="h-5 w-5"
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <CardTitle className="text-lg">{t.exams.title}</CardTitle>
            <CardDescription>{t.exams.description}</CardDescription>
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-4 px-4 pb-6 pt-4 sm:px-6">
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-[minmax(0,20rem)_minmax(0,1fr)]">
          <Select
            disabled={sessions.isLoading}
            onValueChange={(value) => {
              setSessionId(Number(value));
            }}
            value={sessionId === null ? '' : String(sessionId)}
          >
            <SelectTrigger aria-label={t.exams.pickSessionLabel}>
              <SelectValue placeholder={t.exams.pickSession} />
            </SelectTrigger>
            <SelectContent>
              {sessions.value.map((session) => (
                <SelectItem
                  key={session.id}
                  value={String(session.id)}
                >
                  {sessionLabel(session.name)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <div className="relative">
            <SearchIcon
              aria-hidden="true"
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
            />
            <Input
              aria-label={t.exams.search}
              className="pl-9"
              onChange={(event) => {
                setQuery(event.target.value);
              }}
              placeholder={t.exams.searchPlaceholder}
              type="search"
              value={query}
            />
          </div>
        </div>
        <div aria-busy={sessions.isLoading || exams.isLoading}>
          <ExamList
            days={days}
            error={exams.error}
            isLoading={sessions.isLoading || exams.isLoading}
          />
        </div>
      </CardContent>
    </Card>
  );
};

export { ExamScheduleCard };
