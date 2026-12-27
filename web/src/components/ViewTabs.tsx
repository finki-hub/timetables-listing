import type { ViewMode } from '@/lib/types';

import { SegmentedTabs } from '@/components/SegmentedTabs';
import { t } from '@/lib/i18n';

type ViewTabsProps = {
  activeView: ViewMode;
  onChange: (view: ViewMode) => void;
};

const views: ViewMode[] = ['class', 'subject', 'teacher', 'classroom'];

const ViewTabs = ({ activeView, onChange }: ViewTabsProps) => (
  <SegmentedTabs
    activeValue={activeView}
    ariaLabel={t.views.label}
    onChange={onChange}
    panelId="schedule-panel"
    tabs={views.map((value) => ({ label: t.views[value], value }))}
  />
);

export { ViewTabs };
