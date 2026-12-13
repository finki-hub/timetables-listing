import type { ViewMode } from '@/lib/types';

import { EntityCombobox } from '@/components/EntityCombobox';
import { ViewTabs } from '@/components/ViewTabs';

import type { NamedEntity } from '../../../api/src/types';

type TimetableControlsProps = {
  entities: NamedEntity[];
  isLoading: boolean;
  onEntityChange: (entity: NamedEntity) => void;
  onQueryChange: (query: string) => void;
  onViewChange: (view: ViewMode) => void;
  query: string;
  selectedEntity: NamedEntity | null;
  view: ViewMode;
};

const searchPlaceholders: Record<ViewMode, string> = {
  class: 'Пребарај група',
  classroom: 'Пребарај просторија',
  subject: 'Пребарај предмет',
  teacher: 'Пребарај професор',
};

const TimetableControls = ({
  entities,
  isLoading,
  onEntityChange,
  onQueryChange,
  onViewChange,
  query,
  selectedEntity,
  view,
}: TimetableControlsProps) => (
  <aside className="contents min-h-0 min-w-0 flex-col lg:flex lg:col-start-1 lg:row-start-2 lg:rounded-xl lg:border lg:bg-background lg:shadow-xs dark:lg:bg-card print:hidden">
    <div className="col-span-full shrink-0 lg:mx-2 lg:mt-2">
      <ViewTabs
        activeView={view}
        onChange={(next) => {
          if (next !== view) onViewChange(next);
        }}
      />
    </div>
    <EntityCombobox
      entities={entities}
      isLoading={isLoading}
      key={view}
      label={searchPlaceholders[view]}
      onQueryChange={onQueryChange}
      onSelect={onEntityChange}
      query={query}
      selectedEntity={selectedEntity}
      view={view}
    />
  </aside>
);

export { TimetableControls };
