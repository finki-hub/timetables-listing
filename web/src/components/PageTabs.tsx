import type { AppPage } from '@/hooks/use-url-state';

import { SegmentedTabs } from '@/components/SegmentedTabs';
import { pageLabels } from '@/lib/constants';

type PageTabsProps = {
  activePage: AppPage;
  onChange: (page: AppPage) => void;
  savedCount: number;
};

const PageTabs = ({ activePage, onChange, savedCount }: PageTabsProps) => (
  <SegmentedTabs
    activeValue={activePage}
    ariaLabel="Страници"
    onChange={onChange}
    panelId="page-panel"
    tabs={[
      {
        label: pageLabels.timetables,
        value: 'timetables',
      },
      {
        badge: savedCount,
        label: pageLabels.my,
        value: 'my',
      },
      { label: pageLabels.sessions, value: 'sessions' },
    ]}
    variant="navigation"
  />
);

export { PageTabs };
