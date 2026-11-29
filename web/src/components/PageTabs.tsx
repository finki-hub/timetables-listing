import type { AppPage } from '@/hooks/use-url-state';

import { SegmentedTabs } from '@/components/SegmentedTabs';

type PageTabsProps = {
  activePage: AppPage;
  onChange: (page: AppPage) => void;
  savedCount: number;
};

const pageTabs: Array<{ label: string; value: AppPage }> = [
  { label: 'Распореди', value: 'timetables' },
  { label: 'Мој распоред', value: 'my' },
  { label: 'Слободни простории', value: 'rooms' },
  { label: 'Сесии', value: 'sessions' },
];

const PageTabs = ({ activePage, onChange, savedCount }: PageTabsProps) => (
  <SegmentedTabs
    activeValue={activePage}
    ariaLabel="Страници"
    onChange={onChange}
    panelId="page-panel"
    tabs={pageTabs.map((tab) =>
      tab.value === 'my' ? { ...tab, badge: savedCount } : tab,
    )}
  />
);

export { PageTabs };
