import type { AppPage } from '@/hooks/use-url-state';

import { type Language, translations } from '@/lib/i18n';

const OPEN_GRAPH_LOCALES: Record<Language, string> = {
  en: 'en_GB',
  mk: 'mk_MK',
  sq: 'sq_AL',
  tr: 'tr_TR',
};

const SITE_URL = 'https://timetables.finki-hub.com';

// Pages with content of their own are indexed separately; personal and
// per-entity views share the main page's canonical URL.
const indexedPages = new Set<AppPage>(['sessions']);

export const getCanonicalUrl = (page: AppPage): string =>
  indexedPages.has(page) ? `${SITE_URL}/?page=${page}` : SITE_URL;

export const updateCanonicalUrl = (page: AppPage, document: Document): void => {
  const url = getCanonicalUrl(page);
  document.head
    .querySelector('link[rel="canonical"]')
    ?.setAttribute('href', url);
  document.head
    .querySelector('meta[property="og:url"]')
    ?.setAttribute('content', url);
};

// Puts the document's language and description in the current language. The
// built page carries the Macedonian ones for crawlers.
export const updatePageLanguage = (
  language: Language,
  document: Document,
): void => {
  const { description, home, title } = translations[language].app;
  document.documentElement.lang = language;

  const tags = [
    ['meta[name="author"]', home],
    ['meta[name="description"]', description],
    ['meta[property="og:title"]', title],
    ['meta[property="og:description"]', description],
    ['meta[property="og:site_name"]', home],
    ['meta[property="og:locale"]', OPEN_GRAPH_LOCALES[language]],
    ['meta[property="og:image:alt"]', title],
    ['meta[name="twitter:title"]', title],
    ['meta[name="twitter:description"]', description],
  ] as const;

  for (const [selector, content] of tags) {
    document.head.querySelector(selector)?.setAttribute('content', content);
  }
};
