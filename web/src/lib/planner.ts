import type { ViewMode } from '@/lib/types';

import { compareCards, lessonsOverlap } from '@/lib/schedule';

import type { TimetableCard } from '../../../api/src/types';

export type Planner = {
  allCards: TimetableCard[];
  saved: TimetableCard[];
  toggle: (id: string) => void;
  view: null | ViewMode;
};

// EduPage can expand one card into multiple weekdays. Keep single-day IDs
// intact and give each occurrence of a repeated ID its own bookmark and UID.
export const splitCardDays = (cards: TimetableCard[]) => {
  const seen = new Set<string>();
  const occurrences = new Map<string, string[]>();
  for (const { id } of cards) {
    if (seen.has(id)) occurrences.set(id, []);
    seen.add(id);
  }
  const dailyCards = cards.map((card) => {
    const days = occurrences.get(card.id);
    if (!days) return card;
    const id = `${card.id}:day${String(card.dayIndex)}`;
    days.push(id);
    return { ...card, id };
  });
  return { cards: dailyCards, occurrences };
};

// A previously saved multi-day ID represented all of its days.
export const expandSavedIds = (
  ids: string[],
  occurrences?: ReadonlyMap<string, string[]>,
) =>
  occurrences && occurrences.size > 0
    ? ids.flatMap((id) => occurrences.get(id) ?? [id])
    : ids;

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
