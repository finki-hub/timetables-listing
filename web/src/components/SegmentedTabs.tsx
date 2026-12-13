import type { KeyboardEvent } from 'react';

import { cn } from '@/lib/utils';

type SegmentedTab<Value extends string> = {
  badge?: number;
  label: string;
  value: Value;
};

type SegmentedTabsProps<Value extends string> = {
  activeValue: Value;
  ariaLabel: string;
  onChange: (value: Value) => void;
  panelId: string;
  tabs: Array<SegmentedTab<Value>>;
  variant?: 'navigation' | 'segmented';
};

const targetIndex = (key: string, index: number, count: number) => {
  if (key === 'ArrowLeft') {
    return (index - 1 + count) % count;
  }
  if (key === 'ArrowRight') {
    return (index + 1) % count;
  }
  if (key === 'Home') {
    return 0;
  }

  return key === 'End' ? count - 1 : null;
};

// Arrow keys only move focus. Enter or Space activates the focused tab, since
// activating a tab changes the URL and can reset the current selection.
const moveTabFocus = (
  event: KeyboardEvent<HTMLButtonElement>,
  index: number,
) => {
  const tabs =
    event.currentTarget.parentElement?.querySelectorAll<HTMLElement>(
      '[role="tab"]',
    );
  const nextIndex = targetIndex(event.key, index, tabs?.length ?? 0);

  if (nextIndex === null) {
    return;
  }

  event.preventDefault();
  tabs?.item(nextIndex).focus();
};

const SegmentedTabs = <Value extends string>({
  activeValue,
  ariaLabel,
  onChange,
  panelId,
  tabs,
  variant = 'segmented',
}: SegmentedTabsProps<Value>) => {
  const navigation = variant === 'navigation';

  return (
    <div
      aria-label={ariaLabel}
      className={cn(
        'grid min-w-0',
        navigation
          ? 'grid-cols-[1fr_auto_1fr] items-center gap-2 sm:flex sm:gap-10'
          : 'view-tabs rounded-md border-4 border-transparent bg-background text-foreground/70 outline-1 -outline-offset-1 outline-input before:bg-primary/8 dark:before:bg-primary/12 print:hidden',
      )}
      role="tablist"
    >
      {tabs.map((tab, index) => {
        const isActive = activeValue === tab.value;

        return (
          <button
            aria-controls={panelId}
            aria-selected={isActive}
            className={cn(
              'inline-flex min-w-0 items-center justify-center gap-1.5 whitespace-nowrap font-medium transition-[background-color,color,box-shadow,border-color] duration-100 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-ring',
              navigation
                ? 'relative h-10 border-b-2 border-transparent pt-0.5 text-[13px] aria-selected:border-primary aria-selected:text-primary sm:text-sm md:h-14'
                : 'h-8 rounded-md text-[11px] aria-selected:text-primary min-[375px]:text-xs sm:text-sm lg:text-[11px] xl:text-xs 2xl:text-[13px]',
              navigation && !isActive && 'text-muted-foreground',
              !isActive && 'hover:text-foreground',
            )}
            id={`${panelId}-tab-${tab.value}`}
            key={tab.value}
            onClick={() => {
              onChange(tab.value);
            }}
            onKeyDown={(event) => {
              moveTabFocus(event, index);
            }}
            role="tab"
            tabIndex={isActive ? 0 : -1}
            type="button"
          >
            {tab.label}
            {tab.badge !== undefined && tab.badge > 0 ? (
              <span className="rounded-full bg-primary/10 px-1.5 text-xs tabular-nums text-primary sm:absolute sm:left-full sm:ml-1">
                {tab.badge}
              </span>
            ) : null}
          </button>
        );
      })}
    </div>
  );
};

export { SegmentedTabs };
