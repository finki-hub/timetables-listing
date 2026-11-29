import { DoorOpenIcon } from 'lucide-react';
import { useState } from 'react';

import { Button } from '@/components/ui/button';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { dayNames } from '@/lib/constants';
import { findFreeRooms, type SkopjeNow, toMinutes } from '@/lib/schedule';

import type {
  NamedEntity,
  ParsedTimetable,
  TimetableCard,
} from '../../../api/src/types';

type FieldProps = {
  label: string;
  onChange: (value: number) => void;
  options: Array<{ label: string; value: number }>;
  value: number;
};

type RoomFinderProps = {
  isLoading: boolean;
  now: SkopjeNow;
  onOpenRoom: (room: NamedEntity) => void;
  timetable: null | ParsedTimetable;
};

const freeRoomsLabel = (count: number) =>
  count === 1 ? '1 слободна просторија' : `${String(count)} слободни простории`;

// The next class in each room after a time, to say how long it stays free.
const nextStartsAfter = (
  cards: TimetableCard[],
  dayIndex: number,
  afterMinutes: number,
) => {
  const nextStartByRoom = new Map<string, string>();
  const later = cards
    .filter(
      (card) =>
        card.dayIndex === dayIndex && toMinutes(card.startTime) >= afterMinutes,
    )
    .toSorted(
      (left, right) => toMinutes(right.startTime) - toMinutes(left.startTime),
    );

  // Latest first, so the earliest start is written last and wins.
  for (const card of later) {
    for (const room of card.classrooms) {
      nextStartByRoom.set(room.id, card.startTime);
    }
  }

  return nextStartByRoom;
};

const Field = ({ label, onChange, options, value }: FieldProps) => (
  <div className="flex min-w-0 flex-col gap-1.5">
    <span className="text-xs font-semibold text-muted-foreground">{label}</span>
    <Select
      onValueChange={(next) => {
        onChange(Number(next));
      }}
      value={String(value)}
    >
      <SelectTrigger aria-label={label}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {options.map((option) => (
          <SelectItem
            key={option.value}
            value={String(option.value)}
          >
            {option.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  </div>
);

const RoomFinder = ({
  isLoading,
  now,
  onOpenRoom,
  timetable,
}: RoomFinderProps) => {
  const [selection, setSelection] = useState<null | {
    day: number;
    from: number;
    to: number;
  }>(null);

  if (isLoading) {
    return <Skeleton className="h-64 rounded-xl" />;
  }

  const periods = timetable?.periods ?? [];
  const currentPeriod = periods.findIndex(
    (period) => toMinutes(period.endTime) > now.minutes,
  );
  const isWorkDay = now.dayIndex < dayNames.length;
  const hasPeriodLeftToday = isWorkDay && currentPeriod !== -1;
  const nextWorkDay =
    isWorkDay && now.dayIndex + 1 < dayNames.length ? now.dayIndex + 1 : 0;
  const defaultDay = hasPeriodLeftToday ? now.dayIndex : nextWorkDay;
  const defaultPeriod = hasPeriodLeftToday ? currentPeriod : 0;
  const day = selection?.day ?? defaultDay;
  const from = Math.min(
    selection?.from ?? defaultPeriod,
    Math.max(periods.length - 1, 0),
  );
  const to = Math.max(
    Math.min(selection?.to ?? defaultPeriod, periods.length - 1),
    from,
  );
  const startPeriod = periods[from];
  const endPeriod = periods[to];

  if (!timetable || !startPeriod || !endPeriod) {
    return (
      <p className="rounded-xl border border-dashed py-10 text-center text-sm text-muted-foreground">
        Оваа верзија нема дефинирани часови.
      </p>
    );
  }

  const endMinutes = toMinutes(endPeriod.endTime);
  const lastPeriod = periods.length - 1;
  const nextStartByRoom = nextStartsAfter(timetable.cards, day, endMinutes);

  const presets = [
    {
      label: hasPeriodLeftToday ? 'Сега' : 'Прв час',
      value: { day: defaultDay, from: defaultPeriod, to: defaultPeriod },
    },
    {
      label: 'Остаток од денот',
      value: { day: defaultDay, from: defaultPeriod, to: lastPeriod },
    },
  ];

  const freeRooms = findFreeRooms({
    cards: timetable.cards,
    classrooms: timetable.classrooms,
    dayIndex: day,
    endMinutes,
    startMinutes: toMinutes(startPeriod.startTime),
  });

  return (
    <div className="grid gap-4">
      <div className="grid gap-3 rounded-xl border bg-card p-3 shadow-sm sm:grid-cols-[repeat(3,minmax(0,1fr))_auto] sm:items-end">
        <Field
          label="Ден"
          onChange={(value) => {
            setSelection({ day: value, from, to });
          }}
          options={dayNames.map((name, value) => ({ label: name, value }))}
          value={day}
        />
        <Field
          label="Од"
          onChange={(value) => {
            setSelection({ day, from: value, to: Math.max(to, value) });
          }}
          options={periods.map((period, value) => ({
            label: period.startTime,
            value,
          }))}
          value={from}
        />
        <Field
          label="До"
          onChange={(value) => {
            setSelection({ day, from: Math.min(from, value), to: value });
          }}
          options={periods.map((period, value) => ({
            label: period.endTime,
            value,
          }))}
          value={to}
        />
        <div className="flex flex-wrap gap-2">
          {presets.map((preset) => (
            <Button
              aria-pressed={
                day === preset.value.day &&
                from === preset.value.from &&
                to === preset.value.to
              }
              className="aria-pressed:border-primary aria-pressed:text-primary"
              key={preset.label}
              onClick={() => {
                setSelection(preset.value);
              }}
              type="button"
              variant="outline"
            >
              {preset.label}
            </Button>
          ))}
        </div>
      </div>
      <div>
        <h2 className="text-xl font-bold">
          {freeRoomsLabel(freeRooms.length)}
        </h2>
        <p className="text-sm text-muted-foreground">
          {dayNames[day]}, {startPeriod.startTime} – {endPeriod.endTime}. Според
          распоредот на часови, без испити и други настани.
        </p>
      </div>
      {freeRooms.length > 0 ? (
        <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
          {freeRooms.map((room) => (
            <li key={room.id}>
              <button
                className="flex min-h-12 w-full items-center gap-2 rounded-lg border bg-card p-3 text-left text-sm font-medium transition-colors hover:border-primary/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                onClick={() => {
                  onOpenRoom(room);
                }}
                type="button"
              >
                <DoorOpenIcon
                  aria-hidden="true"
                  className="size-4 shrink-0 text-primary"
                />
                <span className="min-w-0 flex-1 truncate">{room.name}</span>
                <span className="shrink-0 text-xs font-normal tabular-nums text-muted-foreground">
                  {nextStartByRoom.has(room.id)
                    ? `до ${String(nextStartByRoom.get(room.id))}`
                    : 'до крај на денот'}
                </span>
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="rounded-xl border border-dashed py-10 text-center text-sm text-muted-foreground">
          Нема слободни простории за избраниот термин.
        </p>
      )}
    </div>
  );
};

export { RoomFinder };
