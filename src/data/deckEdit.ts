import { CONFIG } from '../config';
import type { CardCatalog, CardDef } from '../engine';
import { copyLimitOf, limitedTraitsOf, validateDeck } from '../engine/deckRules';
import { toDeck, type DeckList } from './decks';

/** Which part of a deck a card goes in. */
export type DeckPart = 'gods' | 'design';

export function partOf(def: CardDef): DeckPart | null {
  if (def.kind === 'character' || def.kind === 'resource' || def.kind === 'event') return 'gods';
  if (def.kind === 'equipment' || def.kind === 'action') return 'design';
  return null;
}

export const partSize = (part: DeckPart) => (part === 'gods' ? CONFIG.deck.godsDeckSize : CONFIG.deck.designDeckSize);

export const countOf = (cards: Record<string, number>) => Object.values(cards).reduce((a, b) => a + b, 0);

/** Most copies of a card a deck may hold. */
export const copyLimit = copyLimitOf;

/** Whether a card can go in a deck with this pantheon at all (cards locked to another mythology can't). */
export function fitsPantheon(def: CardDef, pantheon: CardDef | undefined): boolean {
  return !def.requiresPantheon || (pantheon !== undefined && def.mythology === pantheon.mythology);
}

/** Why one more copy can't be added, or null if it can. */
export function addProblem(list: DeckList, def: CardDef, catalog: CardCatalog): string | null {
  const part = partOf(def);
  if (!part) return 'Not a deck card';
  if (!fitsPantheon(def, catalog[list.pantheon])) return `Needs a ${def.mythology} pantheon`;
  if ((list[part][def.id] ?? 0) >= copyLimit(def)) return `At most ${copyLimit(def)} ${copyLimit(def) === 1 ? 'copy' : 'copies'}`;
  for (const trait of limitedTraitsOf(def)) {
    const limit = CONFIG.deck.traitTotals[trait];
    const n = Object.entries(list[part]).reduce((sum, [id, k]) => sum + (catalog[id]?.traits.includes(trait) ? k : 0), 0);
    if (n >= limit) return `At most ${limit} ${trait} cards in a deck`;
  }
  if (countOf(list[part]) >= partSize(part)) return `The ${part} deck is full`;
  return null;
}

/** A copy of the deck with one more (delta 1) or one fewer (delta -1) of a card. Never breaks the copy or size limits. */
export function changeCount(list: DeckList, def: CardDef, delta: 1 | -1, catalog: CardCatalog): DeckList {
  const part = partOf(def);
  if (!part) return list;
  if (delta > 0 && addProblem(list, def, catalog)) return list;
  const n = (list[part][def.id] ?? 0) + delta;
  const cards = { ...list[part] };
  if (n > 0) cards[def.id] = n;
  else delete cards[def.id];
  return { ...list, [part]: cards };
}

/** A copy of the deck with a new pantheon. Cards locked to another mythology are removed. */
export function setPantheon(list: DeckList, pantheonId: string, catalog: CardCatalog): DeckList {
  const pantheon = catalog[pantheonId];
  const keep = (cards: Record<string, number>) =>
    Object.fromEntries(Object.entries(cards).filter(([id]) => catalog[id] && fitsPantheon(catalog[id], pantheon)));
  return { ...list, pantheon: pantheonId, gods: keep(list.gods), design: keep(list.design) };
}

/** Problems that make the deck illegal to play (empty = ready to play). */
export const deckProblems = (list: DeckList, catalog: CardCatalog) => validateDeck(toDeck(list), catalog);

/** A new, empty deck. `id` must be unique among saved decks. */
export const emptyDeck = (id: string, pantheon: string, name = 'New deck'): DeckList => ({ id, name, pantheon, gods: {}, design: {} });
