import type { NamedEntity } from '../../../api/src/types';

const yearNames = [
  'Прва година',
  'Втора година',
  'Трета година',
  'Четврта година',
];

// EduPage uses both short codes (1г-КИ, 1y-SEIS) and longer archive
// labels where the year may come after the group number.
const studyYear =
  /(?:^|\s)(?<year>[1-4])\s*(?:г(?:одина?)?|y(?:ear)?)(?=\s|-|$)/iu;

export const groupByStudyYear = (entities: NamedEntity[]) => {
  const years = [...yearNames, 'Други групи'].map((name) => ({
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
