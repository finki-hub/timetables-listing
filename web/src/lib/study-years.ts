import { t } from '@/lib/i18n';

import type { NamedEntity } from '../../../api/src/types';

// EduPage uses both short codes (1г-КИ, 1y-SEIS) and longer archive
// labels where the year may come after the group number.
const studyYear =
  /(?:^|\s)(?<year>[1-4])\s*(?:г(?:одина?)?|y(?:ear)?)(?=\s|-|$)/iu;

export const groupByStudyYear = (entities: NamedEntity[]) => {
  const { first, fourth, other, second, third } = t.studyYears;
  const yearNames = [first, second, third, fourth];
  const years = [...yearNames, other].map((name) => ({
    groups: [] as NamedEntity[],
    name,
  }));

  for (const entity of entities) {
    const year = studyYear.exec(entity.name)?.groups?.['year'];
    const index = year ? Number(year) - 1 : yearNames.length;
    years[index]?.groups.push(entity);
  }

  return years.filter(({ groups }) => groups.length > 0);
};
