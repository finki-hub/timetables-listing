import type { AppPage } from '@/hooks/use-url-state';

export const SITE_URL = 'https://timetables.finki-hub.com';

// Pages with content of their own are indexed separately; personal and
// per-entity views share the main page's canonical URL.
const indexedPages = new Set<AppPage>(['rooms', 'sessions']);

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
