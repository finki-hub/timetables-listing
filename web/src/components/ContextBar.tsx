import {
  CheckIcon,
  DownloadIcon,
  EllipsisIcon,
  LinkIcon,
  ListIcon,
  PrinterIcon,
  TableIcon,
  Trash2Icon,
  XIcon,
} from 'lucide-react';
import {
  type ReactNode,
  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react';

import { Button } from '@/components/ui/button';
import { captureEvent } from '@/lib/analytics';
import { courseName } from '@/lib/course-names';
import { t } from '@/lib/i18n';
import { buildCalendar, type DateRange } from '@/lib/schedule';

import type { TimetableCard } from '../../../api/src/types';

type ContextBarProps = {
  cards: TimetableCard[];
  isLoading: boolean;
  listView: boolean;
  onClear?: () => void;
  onListViewChange: (value: boolean) => void;
  range: DateRange | null;
  shareUrl?: string;
  title: string;
  versionId: null | string;
};

const COPIED_MS = 2_000;
const REVOKE_DELAY_MS = 1_000;

const copyLabel = (state: 'copied' | 'failed' | 'idle') =>
  ({
    copied: t.actions.copied,
    failed: t.actions.hideLink,
    idle: t.actions.share,
  })[state];

const useActionMenu = () => {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);

  const close = useCallback(() => {
    setOpen(false);
    triggerRef.current?.focus();
  }, []);

  useEffect(() => {
    if (!open) return () => {};
    // Moving to another control should leave focus there.
    const dismissOutside = (event: FocusEvent | PointerEvent) => {
      if (
        event.target instanceof Node &&
        !containerRef.current?.contains(event.target)
      ) {
        setOpen(false);
      }
    };
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') close();
    };
    document.addEventListener('focusin', dismissOutside);
    document.addEventListener('pointerdown', dismissOutside);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('focusin', dismissOutside);
      document.removeEventListener('pointerdown', dismissOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [close, open]);

  return { close, containerRef, open, setOpen, triggerRef };
};

const MoreActions = ({
  children,
  copied,
  disabled,
  menu,
}: {
  children: ReactNode;
  copied: boolean;
  disabled: boolean;
  menu: ReturnType<typeof useActionMenu>;
}) => {
  const { containerRef, open, setOpen, triggerRef } = menu;
  return (
    <div
      className="relative"
      ref={containerRef}
    >
      <button
        aria-expanded={open}
        aria-label={t.actions.more}
        className="grid size-9 place-items-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground aria-expanded:bg-muted disabled:pointer-events-none disabled:opacity-50"
        disabled={disabled}
        onClick={() => {
          setOpen(!open);
        }}
        ref={triggerRef}
        title={t.actions.more}
        type="button"
      >
        <EllipsisIcon
          aria-hidden="true"
          className="size-5"
        />
      </button>
      {copied ? (
        <output className="absolute right-0 top-full z-40 rounded-md border bg-popover px-3 py-2 text-sm shadow-sm">
          {t.actions.copied}
        </output>
      ) : null}
      <div
        className="action-menu absolute right-0 top-full z-40 mt-1 w-52 rounded-lg border bg-popover p-1 text-popover-foreground shadow-lg"
        inert={!open}
      >
        {children}
      </div>
    </div>
  );
};

const ActionButton = ({
  children,
  disabled,
  onClick,
  onClose,
  title,
}: {
  children: ReactNode;
  disabled?: boolean;
  onClick: () => void;
  onClose: () => void;
  title?: string;
}) => (
  <Button
    className="h-10 w-full justify-start text-sm hover:bg-muted hover:text-foreground"
    disabled={disabled}
    onClick={() => {
      onClose();
      onClick();
    }}
    size="sm"
    title={title}
    type="button"
    variant="ghost"
  >
    {children}
  </Button>
);

const downloadCalendar = (content: string, name: string) => {
  const url = URL.createObjectURL(
    new Blob([content], { type: 'text/calendar;charset=utf-8' }),
  );
  const link = document.createElement('a');

  link.href = url;
  link.download = `${name.replaceAll(/[\\/:*?"<>|]/gu, '-')}.ics`;
  document.body.append(link);
  link.click();
  link.remove();
  // Revoking immediately can cancel the download in some browsers.
  setTimeout(() => {
    URL.revokeObjectURL(url);
  }, REVOKE_DELAY_MS);
};

const ShareLink = ({
  onClose,
  shareUrl,
}: {
  onClose: () => void;
  shareUrl: string;
}) => (
  <div className="absolute right-0 top-full z-30 mt-1 flex w-[min(26rem,85vw)] flex-wrap items-center gap-3 rounded-lg border bg-card p-3 text-sm shadow-lg print:hidden">
    <label className="flex min-w-0 flex-1 items-center gap-2">
      <span>{t.actions.copyLink}</span>
      <input
        className="min-w-0 flex-1 rounded-md border bg-background px-3 py-2"
        onFocus={(event) => {
          event.target.select();
        }}
        readOnly
        value={shareUrl}
      />
    </label>
    <button
      aria-label={t.actions.hideLink}
      className="grid size-8 place-items-center rounded-md hover:bg-muted"
      onClick={onClose}
      type="button"
    >
      <XIcon
        aria-hidden="true"
        className="size-4"
      />
    </button>
  </div>
);

const LayoutControl = ({
  listView,
  onChange,
}: {
  listView: boolean;
  onChange: (value: boolean) => void;
}) => (
  <div className="layout-switch grid grid-cols-2 gap-0.5 rounded-md bg-muted p-0.5">
    <button
      aria-label={t.layout.table}
      aria-pressed={!listView}
      className="flex h-8 items-center justify-center gap-1.5 rounded-sm px-2 text-xs font-medium text-muted-foreground transition-[background-color,color,box-shadow] duration-100 hover:text-foreground aria-pressed:bg-background aria-pressed:text-primary aria-pressed:shadow-xs"
      onClick={() => {
        onChange(false);
      }}
      title={t.layout.table}
      type="button"
    >
      <TableIcon
        aria-hidden="true"
        className="size-4"
      />
      <span className="hidden xl:inline">{t.layout.table}</span>
    </button>
    <button
      aria-label={t.layout.list}
      aria-pressed={listView}
      className="flex h-8 items-center justify-center gap-1.5 rounded-sm px-2 text-xs font-medium text-muted-foreground transition-[background-color,color,box-shadow] duration-100 hover:text-foreground aria-pressed:bg-background aria-pressed:text-primary aria-pressed:shadow-xs"
      onClick={() => {
        onChange(true);
      }}
      title={t.layout.list}
      type="button"
    >
      <ListIcon
        aria-hidden="true"
        className="size-4"
      />
      <span className="hidden xl:inline">{t.layout.list}</span>
    </button>
  </div>
);

const ExportButton = ({
  cards,
  onClose,
  range,
  title,
  versionId,
}: Pick<ContextBarProps, 'cards' | 'range' | 'title' | 'versionId'> & {
  onClose: () => void;
}) => {
  const canExport = range !== null && versionId !== null && cards.length > 0;
  return (
    <ActionButton
      disabled={!canExport}
      onClick={() => {
        if (range === null || versionId === null) {
          return;
        }

        downloadCalendar(
          buildCalendar({
            cards: cards.map((card) => ({
              ...card,
              subject: {
                ...card.subject,
                name: courseName(card.subject.name),
              },
            })),
            name: title,
            // eslint-disable-next-line unicorn/prefer-temporal -- Temporal is not available in every supported browser.
            now: new Date(),
            range,
            versionId,
          }),
          title,
        );
        captureEvent('calendar_exported', { count: cards.length });
      }}
      onClose={onClose}
      title={
        range === null ? t.actions.downloadUnavailable : t.actions.download
      }
    >
      <DownloadIcon
        aria-hidden="true"
        className="size-4"
      />
      {t.actions.download}
    </ActionButton>
  );
};

const ContextBar = ({
  cards,
  isLoading,
  listView,
  onClear,
  onListViewChange,
  range,
  shareUrl,
  title,
  versionId,
}: ContextBarProps) => {
  const menu = useActionMenu();
  const [copyState, setCopyState] = useState<'copied' | 'failed' | 'idle'>(
    'idle',
  );
  const copyLink = async (url: string) => {
    try {
      await navigator.clipboard.writeText(url);
      setCopyState('copied');
    } catch {
      setCopyState('failed');
      return;
    }
    setTimeout(() => {
      setCopyState('idle');
    }, COPIED_MS);
  };
  const share = async (url: string) => {
    // Phones get the system share sheet; desktops copy the link.
    if (
      typeof navigator.share === 'function' &&
      matchMedia('(pointer: coarse)').matches
    ) {
      try {
        await navigator.share({ title, url });

        return;
      } catch (error) {
        // Dismissing the share sheet rejects with AbortError; nothing to do.
        if (error instanceof DOMException && error.name === 'AbortError') {
          return;
        }
      }
    }
    await copyLink(url);
  };
  return (
    <div className="relative flex shrink-0 items-center gap-2 print:hidden">
      <LayoutControl
        listView={listView}
        onChange={onListViewChange}
      />
      <MoreActions
        copied={copyState === 'copied'}
        disabled={isLoading}
        menu={menu}
      >
        <ExportButton
          cards={cards}
          onClose={menu.close}
          range={range}
          title={title}
          versionId={versionId}
        />
        <ActionButton
          disabled={cards.length === 0}
          onClick={() => {
            print();
          }}
          onClose={menu.close}
          title={t.actions.print}
        >
          <PrinterIcon
            aria-hidden="true"
            className="size-4"
          />
          {t.actions.print}
        </ActionButton>
        {shareUrl ? (
          <ActionButton
            onClick={() => {
              if (copyState === 'failed') {
                setCopyState('idle');
              } else {
                void share(shareUrl);
              }
            }}
            onClose={menu.close}
            title={
              copyState === 'idle' ? t.actions.shareAll : copyLabel(copyState)
            }
          >
            {copyState === 'copied' ? (
              <CheckIcon
                aria-hidden="true"
                className="size-4"
              />
            ) : (
              <LinkIcon
                aria-hidden="true"
                className="size-4"
              />
            )}
            {copyLabel(copyState)}
          </ActionButton>
        ) : null}
        {onClear ? (
          <ActionButton
            disabled={cards.length === 0}
            onClick={onClear}
            onClose={menu.close}
            title={t.actions.clearAll}
          >
            <Trash2Icon
              aria-hidden="true"
              className="size-4"
            />
            {t.actions.clear}
          </ActionButton>
        ) : null}
      </MoreActions>
      {copyState === 'failed' && shareUrl ? (
        <ShareLink
          onClose={() => {
            setCopyState('idle');
          }}
          shareUrl={shareUrl}
        />
      ) : null}
    </div>
  );
};

export { ContextBar };
