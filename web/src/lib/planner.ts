import type { ViewMode } from '@/lib/types';

import { compareCards, lessonsOverlap } from '@/lib/schedule';

import type { TimetableCard } from '../../../api/src/types';

export type Planner = {
  allCards: TimetableCard[];
  saved: TimetableCard[];
  toggle: (id: string) => void;
  view: null | ViewMode;
};

export const conflictsWith = (card: TimetableCard, saved: TimetableCard[]) =>
  saved.filter((other) => other.id !== card.id && lessonsOverlap(card, other));

// EduPage gives lectures and exercises separate subject IDs.
export const alternativesFor = (
  card: TimetableCard,
  allCards: TimetableCard[],
) =>
  allCards
    .filter(
      (other) => other.subject.id === card.subject.id && other.id !== card.id,
    )
    .toSorted(compareCards);
