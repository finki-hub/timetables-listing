import type { AppPage } from '@/hooks/use-url-state';

import { SegmentedTabs } from '@/components/SegmentedTabs';
import { t } from '@/lib/i18n';

type PageTabsProps = {
  activePage: AppPage;
  onChange: (page: AppPage) => void;
  savedCount: number;
};

const PageTabs = ({ activePage, onChange, savedCount }: PageTabsProps) => (
  <SegmentedTabs
    activeValue={activePage}
    ariaLabel={t.header.pages}
    onChange={onChange}
    panelId="page-panel"
    tabs={[
      {
        label: t.pages.timetables,
        value: 'timetables',
      },
      {
        badge: savedCount,
        label: t.pages.my,
        value: 'my',
      },
      { label: t.pages.sessions, value: 'sessions' },
    ]}
    variant="navigation"
  />
);

export { PageTabs };
