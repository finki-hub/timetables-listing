import { ChevronDownIcon, SearchIcon, XIcon } from 'lucide-react';
import {
  Fragment,
  type KeyboardEvent,
  useEffect,
  useId,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';

import type { ViewMode } from '@/lib/types';

import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { courseName } from '@/lib/course-names';
import { t } from '@/lib/i18n';
import { groupByStudyYear } from '@/lib/study-years';
import { cn } from '@/lib/utils';

import type { NamedEntity } from '../../../api/src/types';

type EntityComboboxProps = {
  entities: NamedEntity[];
  isLoading: boolean;
  label: string;
  onQueryChange: (query: string) => void;
  onSelect: (entity: NamedEntity) => void;
  query: string;
  selectedEntity: NamedEntity | null;
  view: ViewMode;
};

const desktop = matchMedia('(min-width: 64rem)');
const subscribeToLayout = (notify: () => void) => {
  desktop.addEventListener('change', notify);
  return () => {
    desktop.removeEventListener('change', notify);
  };
};
const isDesktop = () => desktop.matches;

const useSearchShortcut = () => {
  const inputRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const focusOnSlash = (event: globalThis.KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (
        event.key !== '/' ||
        event.ctrlKey ||
        event.metaKey ||
        event.altKey ||
        target?.closest(
          'input, textarea, select, [contenteditable="true"], [role="dialog"]',
        )
      ) {
        return;
      }
      event.preventDefault();
      inputRef.current?.focus();
    };
    addEventListener('keydown', focusOnSlash);
    return () => {
      removeEventListener('keydown', focusOnSlash);
    };
  }, []);
  return inputRef;
};

// Reserve each word's selected width so the same words fit on each line.
const OptionLabel = ({ name }: { name: string }) => (
  <span className="min-w-0">
    {Array.from(name.matchAll(/\S+/gu), ({ 0: word, index }) => (
      <Fragment key={index}>
        {index > 0 ? ' ' : null}
        <span
          className="inline-block max-w-full align-top after:invisible after:block after:h-0 after:font-semibold after:content-[attr(data-word)] group-aria-selected:font-semibold"
          data-word={word}
        >
          {word}
        </span>
      </Fragment>
    ))}
  </span>
);

const entityLabel = (entity: NamedEntity, view: ViewMode) =>
  view === 'subject' ? courseName(entity.name) : entity.name;

const PickerSkeleton = ({ view }: { view: ViewMode }) => (
  <div
    aria-hidden="true"
    className="px-3"
  >
    {view === 'class' ? (
      <div className="pt-3 pb-2">
        <Skeleton className="my-1 h-2 w-24" />
      </div>
    ) : null}
    <div className={cn((view === 'class' || view === 'classroom') && 'w-1/2')}>
      {[0, 1, 2, 3].map((group) => (
        <div key={group}>
          {['w-2/5', 'w-3/5', 'w-1/2', 'w-4/5', 'w-2/3'].map((width) => (
            <div
              className="flex h-10 items-center"
              key={width}
            >
              <Skeleton className={cn('h-3', width)} />
            </div>
          ))}
        </div>
      ))}
    </div>
  </div>
);

const MobileSelection = ({
  isLoading,
  selectedEntity,
  view,
}: Pick<EntityComboboxProps, 'isLoading' | 'selectedEntity' | 'view'>) => {
  if (!isLoading && !selectedEntity) return null;
  return (
    <span className="pointer-events-none absolute inset-1 flex items-center gap-1 bg-background px-2 text-sm leading-4 font-semibold max-[375px]:text-xs lg:hidden">
      {isLoading ? (
        <span className="flex-1">
          <Skeleton className="h-3 w-3/5" />
        </span>
      ) : (
        <span className="line-clamp-2 min-w-0 flex-1 wrap-anywhere">
          {selectedEntity ? entityLabel(selectedEntity, view) : null}
        </span>
      )}
      <ChevronDownIcon
        aria-hidden="true"
        className="size-4 shrink-0"
      />
    </span>
  );
};

const EntityCombobox = ({
  entities,
  isLoading,
  label,
  onQueryChange,
  onSelect,
  query,
  selectedEntity,
  view,
}: EntityComboboxProps) => {
  const id = useId();
  const inputRef = useSearchShortcut();
  const listRef = useRef<HTMLDivElement>(null);
  const [focused, setFocused] = useState(false);
  const listVisible = useSyncExternalStore(subscribeToLayout, isDesktop);
  const [highlight, setHighlight] = useState<null | string>(null);
  const sections =
    view === 'class'
      ? groupByStudyYear(entities)
      : [{ groups: entities, name: '' }];
  const options = sections.flatMap(({ groups }) => groups);
  const activeId =
    highlight ?? (focused && query ? options[0]?.id : selectedEntity?.id);

  useEffect(() => {
    const list = listRef.current;
    const item = list?.querySelector<HTMLElement>('[data-active="true"]');
    if (!list || !item) return;
    const top =
      item.getBoundingClientRect().top - list.getBoundingClientRect().top;
    if (top < 0 || top + item.offsetHeight > list.clientHeight) {
      list.scrollTop += top - list.clientHeight / 2;
    }
  }, [activeId, focused, query]);

  const choose = (entity: NamedEntity) => {
    setHighlight(null);
    inputRef.current?.blur();
    onSelect(entity);
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    const index = options.findIndex((entity) => entity.id === activeId);
    const option = options[index];
    if (event.key === 'Escape') {
      onQueryChange('');
      inputRef.current?.blur();
    } else if (option && event.key === 'Enter') {
      event.preventDefault();
      choose(option);
    } else if (
      options.length > 0 &&
      (event.key === 'ArrowDown' || event.key === 'ArrowUp')
    ) {
      event.preventDefault();
      const offset = event.key === 'ArrowDown' ? 1 : -1;
      setHighlight(
        options[(index + offset + options.length) % options.length]?.id ?? null,
      );
    }
  };

  return (
    <>
      <div className="group relative min-w-0 max-lg:col-start-1 max-lg:row-start-2 max-lg:focus-within:col-span-full max-lg:focus-within:z-30 lg:m-2">
        <SearchIcon
          aria-hidden="true"
          className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
        />
        <Input
          aria-activedescendant={
            focused && activeId ? `${id}-${activeId}` : undefined
          }
          aria-autocomplete="list"
          aria-controls={id}
          aria-expanded={listVisible || focused}
          aria-keyshortcuts="/"
          aria-label={label}
          autoComplete="off"
          className="h-11 truncate px-9 text-base lg:h-10 lg:text-sm"
          name="entity-search"
          onBlur={() => {
            setFocused(false);
            setHighlight(null);
          }}
          onChange={(event) => {
            setHighlight(null);
            onQueryChange(event.target.value);
          }}
          onFocus={() => {
            setFocused(true);
            // Resume at the selected result until the user edits the query.
            if (
              selectedEntity &&
              options.some((option) => option.id === selectedEntity.id)
            )
              setHighlight(selectedEntity.id);
          }}
          onKeyDown={handleKeyDown}
          placeholder={label}
          ref={inputRef}
          role="combobox"
          value={query}
        />
        {focused ? null : (
          <MobileSelection
            isLoading={isLoading}
            selectedEntity={selectedEntity}
            view={view}
          />
        )}
        {query ? (
          <button
            aria-label={t.search.clear}
            className="absolute top-1/2 right-1 hidden size-8 -translate-y-1/2 place-items-center rounded-md group-focus-within:grid hover:bg-muted lg:grid"
            onClick={() => {
              onQueryChange('');
              inputRef.current?.focus();
            }}
            type="button"
          >
            <XIcon
              aria-hidden="true"
              className="size-4"
            />
          </button>
        ) : (
          <kbd
            aria-hidden="true"
            className="absolute top-1/2 right-2 hidden size-5 -translate-y-1/2 place-items-center rounded border text-xs text-muted-foreground lg:grid"
          >
            /
          </kbd>
        )}
      </div>
      <div
        aria-busy={isLoading}
        aria-label={label}
        className={cn(
          'absolute inset-x-0 top-full z-30 mt-1 max-h-[45dvh] overflow-y-auto overscroll-contain rounded-lg border bg-popover p-2 shadow-lg lg:static lg:mt-0 lg:block lg:max-h-none lg:flex-1 lg:rounded-none lg:border-x-0 lg:border-b-0 lg:bg-transparent lg:shadow-none',
          !focused && 'hidden',
          isLoading && 'overflow-hidden',
        )}
        id={id}
        onMouseDown={(event) => {
          event.preventDefault();
        }}
        ref={listRef}
        role="listbox"
        tabIndex={-1}
      >
        {isLoading ? <PickerSkeleton view={view} /> : null}
        {!isLoading && query && options.length === 0 ? (
          <p className="p-3 text-center text-sm text-muted-foreground">
            {t.search.empty}
          </p>
        ) : null}
        {sections.map(({ groups, name }) => (
          <div
            aria-label={name || label}
            key={name}
            role="group"
          >
            {name ? (
              <div className="px-3 pt-3 pb-2 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                {name}
              </div>
            ) : null}
            {groups.map((entity) => (
              <button
                aria-selected={selectedEntity?.id === entity.id}
                className={cn(
                  'group flex min-h-10 w-full items-center rounded-sm px-3 py-2 text-left text-sm wrap-anywhere transition-colors hover:bg-muted focus-visible:outline-ring aria-selected:bg-primary/10 aria-selected:text-primary',
                  focused &&
                    activeId === entity.id &&
                    'ring-1 ring-primary ring-inset',
                )}
                data-active={activeId === entity.id}
                id={`${id}-${entity.id}`}
                key={entity.id}
                onClick={() => {
                  choose(entity);
                }}
                role="option"
                tabIndex={-1}
                type="button"
              >
                <OptionLabel name={entityLabel(entity, view)} />
              </button>
            ))}
          </div>
        ))}
      </div>
    </>
  );
};

export { EntityCombobox };
