import { CalendarDaysIcon } from 'lucide-react';

import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { format, t } from '@/lib/i18n';
import { parseVersion, versionLabel } from '@/lib/schedule';

import type { TimetableListItem } from '../../../api/src/types';

type VersionSelectProps = {
  isLoading: boolean;
  onChange: (versionId: string) => void;
  savedCounts?: Array<{ count: number; versionId: string }>;
  selectedVersionId: null | string;
  versions: TimetableListItem[];
};

const VersionOptions = ({
  label,
  savedCounts,
  versions,
}: Pick<VersionSelectProps, 'savedCounts' | 'versions'> & {
  label: string;
}) =>
  versions.length > 0 ? (
    <SelectGroup>
      <SelectLabel>{label}</SelectLabel>
      {versions.map((version) => {
        const count = savedCounts?.find(
          (entry) => entry.versionId === version.id,
        )?.count;
        return (
          <SelectItem
            key={version.id}
            value={version.id}
          >
            <span
              className="block max-sm:whitespace-normal sm:truncate"
              style={{ maxWidth: 'calc(100vw - 5rem)' }}
            >
              {versionLabel(version)}
              {count === undefined
                ? null
                : ` · ${format(t.versions.saved, { count })}`}
            </span>
          </SelectItem>
        );
      })}
    </SelectGroup>
  ) : null;

const VersionSelect = ({
  isLoading,
  onChange,
  savedCounts,
  selectedVersionId,
  versions,
}: VersionSelectProps) => {
  const selected = versions.find(({ id }) => id === selectedVersionId);
  const info = selected ? parseVersion(selected.title) : null;

  return (
    <Select
      disabled={isLoading}
      onValueChange={onChange}
      value={selectedVersionId ?? ''}
    >
      <SelectTrigger
        aria-label={t.versions.label}
        className="min-w-0 gap-2 disabled:opacity-100 hover:border-primary/50 max-[23rem]:gap-1.5 max-[23rem]:px-2 lg:max-xl:gap-1.5 lg:max-xl:px-2 lg:max-xl:text-[13px] [&>span]:flex-1 [&>span]:text-left print:hidden"
        title={info?.label}
      >
        <CalendarDaysIcon
          aria-hidden="true"
          className="size-[18px] shrink-0 text-primary"
        />
        <SelectValue
          placeholder={
            isLoading ? (
              <Skeleton className="h-3 w-32 max-w-full" />
            ) : (
              t.versions.placeholder
            )
          }
        >
          <span className="font-semibold">{info?.label}</span>
          {info?.rangeLabel ? (
            <span className="sr-only">{info.rangeLabel}</span>
          ) : null}
        </SelectValue>
      </SelectTrigger>
      <SelectContent>
        <VersionOptions
          label={t.versions.current}
          savedCounts={savedCounts}
          versions={versions.filter((version) => !version.hidden)}
        />
        <VersionOptions
          label={t.versions.archive}
          savedCounts={savedCounts}
          versions={versions.filter((version) => version.hidden)}
        />
      </SelectContent>
    </Select>
  );
};

export { VersionSelect };
