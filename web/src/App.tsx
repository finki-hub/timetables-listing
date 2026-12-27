import { useEffect, useState } from 'react';
import { siGithub } from 'simple-icons';

import type { ViewMode } from '@/lib/types';

import { ExamScheduleCard } from '@/components/ExamScheduleCard';
import { ExamSessionsCard } from '@/components/ExamSessionsCard';
import { HubFooter } from '@/components/HubFooter';
import { LanguageSelect } from '@/components/LanguageSelect';
import { PageTabs } from '@/components/PageTabs';
import { SchedulePage } from '@/components/SchedulePage';
import { ThemeToggle } from '@/components/ThemeToggle';
import { IconLink } from '@/components/ui/icon-controls';
import { useLanguage } from '@/hooks/use-language';
import { useMySchedule } from '@/hooks/use-my-schedule';
import { useNow } from '@/hooks/use-now';
import { useTimetable } from '@/hooks/use-timetable';
import { useUrlState } from '@/hooks/use-url-state';
import { capturePageview } from '@/lib/analytics';
import { t, translations } from '@/lib/i18n';
import { updateCanonicalUrl, updatePageLanguage } from '@/lib/page-metadata';
import { readLastSelection, writeLastSelection } from '@/lib/preferences';
import { skopjeNow } from '@/lib/schedule';
import { useSearchAnalytics } from '@/lib/search-analytics';

import type { NamedEntity } from '../../api/src/types';

const GitHubIcon = () => (
  <svg
    aria-hidden="true"
    className="h-4 w-4"
    fill="currentColor"
    viewBox="0 0 24 24"
    xmlns="http://www.w3.org/2000/svg"
  >
    <path d={siGithub.path} />
  </svg>
);

const App = () => {
  // Re-renders the whole tree when the language changes.
  const [language, setLanguage] = useLanguage();
  const [urlState, setUrlState] = useUrlState();
  // Restore by name only on a fresh visit or a semester change. Back and
  // forward navigation should respect the explicit choice in the URL.
  const [preferred, setPreferred] = useState(() =>
    location.search === '' ? readLastSelection() : null,
  );
  const timetable = useTimetable({
    entityId: urlState.entityId,
    onVersionFallback: (versionId) => {
      setUrlState({ entityId: null, versionId }, { replace: true });
    },
    preferredEntityName:
      preferred?.view === urlState.view ? preferred.name : null,
    query: urlState.query,
    versionId: urlState.versionId,
    view: urlState.view,
  });
  const activeVersionId = timetable.selectedVersion?.id ?? null;
  const mySchedule = useMySchedule(
    activeVersionId,
    timetable.timetable?.occurrences,
  );
  const now = skopjeNow(useNow());

  useEffect(() => {
    if (preferred && location.search === '') {
      setUrlState({ view: preferred.view }, { replace: true });
    }
  }, [preferred, setUrlState]);

  useEffect(() => {
    updatePageLanguage(language, document);
    // The other pages put the schedule's name in the title.
    if (urlState.page === 'sessions') {
      document.title = translations[language].app.title;
    }
  }, [language, urlState.page]);

  useEffect(() => {
    updateCanonicalUrl(urlState.page, document);
    capturePageview(urlState.page);
  }, [urlState.page]);

  const searchAnalytics = useSearchAnalytics({
    count: timetable.filteredEntities.length,
    query: urlState.query,
    ready: !timetable.isLoading && timetable.timetable !== null,
    scope: urlState.view,
  });

  const selectEntity = (view: ViewMode, entity: NamedEntity, query = '') => {
    const selection = { name: entity.name, view };

    writeLastSelection(selection);
    setPreferred(null);
    setUrlState({ entityId: entity.id, page: 'timetables', query, view });
  };

  return (
    <div className="app-shell flex min-h-dvh flex-col bg-muted/40 dark:bg-background print:bg-background">
      <header className="border-b bg-background print:hidden">
        <div className="container mx-auto grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 md:grid-cols-[auto_minmax(0,1fr)_auto] lg:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] 2xl:max-w-[1480px]">
          <div className="flex h-14 min-w-0 items-center gap-3">
            <a
              className="shrink-0"
              href="https://finki-hub.com"
            >
              <img
                alt={t.app.home}
                className="block h-9 w-9 object-contain"
                src="/logo.png"
              />
            </a>
            <h1 className="min-w-0 flex-1 text-base leading-tight font-bold tracking-tight sm:text-lg">
              {t.app.title}
            </h1>
          </div>
          <div className="col-span-full row-start-2 sm:justify-self-center md:col-span-1 md:col-start-2 md:row-start-1">
            <PageTabs
              activePage={urlState.page}
              onChange={(page) => {
                setUrlState({ page, query: '' });
              }}
              savedCount={mySchedule.savedIds.size}
            />
          </div>
          <div className="ml-auto flex shrink-0 items-center gap-2">
            <IconLink
              className="max-[26rem]:hidden"
              href="https://github.com/finki-hub/timetables-listing"
              rel="noopener noreferrer"
              target="_blank"
              title={t.header.github}
            >
              <GitHubIcon />
            </IconLink>
            <LanguageSelect
              label={t.header.language}
              language={language}
              setLanguage={setLanguage}
            />
            <ThemeToggle />
          </div>
        </div>
      </header>

      <main className="container grid grid-cols-[minmax(0,1fr)] pt-3 pb-10 2xl:max-w-[1480px] print:p-0">
        <div
          aria-labelledby={`page-panel-tab-${urlState.page}`}
          className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-3"
          id="page-panel"
          role="tabpanel"
        >
          {urlState.page === 'sessions' ? <ExamScheduleCard /> : null}
          {urlState.page === 'sessions' ? <ExamSessionsCard /> : null}

          {urlState.page === 'timetables' || urlState.page === 'my' ? (
            <SchedulePage
              mySchedule={mySchedule}
              now={now}
              onSelectEntity={selectEntity}
              onVersionChange={(versionId) => {
                const selected = timetable.selectedEntity;
                setPreferred(
                  selected
                    ? { name: selected.name, view: urlState.view }
                    : null,
                );
                setUrlState({ entityId: null, versionId });
              }}
              searchAnalytics={searchAnalytics}
              setUrlState={setUrlState}
              timetable={timetable}
              urlState={urlState}
            />
          ) : null}
        </div>
      </main>

      <HubFooter />
    </div>
  );
};

export default App;
