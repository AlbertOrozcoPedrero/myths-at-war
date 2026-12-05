import { CONFIG } from '../config';
import type { CardCatalog, CardDef, Deck } from './types';

/** Most copies of a card a deck may hold: 1 for UNIQUE cards and for GODs and GODDESSes, 2 otherwise. */
export function copyLimitOf(def: CardDef): number {
  const { maxCopies, maxUniqueCopies, oneCopyTraits } = CONFIG.deck;
  return def.unique || def.traits.some((t) => oneCopyTraits.includes(t)) ? maxUniqueCopies : maxCopies;
}

/** Traits with a deck-wide total (BATTLE: at most 2 cards, any names) that this card counts toward. */
export const limitedTraitsOf = (def: CardDef) => def.traits.filter((t) => t in CONFIG.deck.traitTotals);

/** Checks a deck against the deck-building rules (§2). Returns a list of problems; empty means legal. */
export function validateDeck(deck: Deck, catalog: CardCatalog): string[] {
  const errors: string[] = [];
  const { godsDeckSize, designDeckSize, consecutiveEras, traitTotals } = CONFIG.deck;

  const pantheon = catalog[deck.pantheon];
  if (!pantheon || pantheon.kind !== 'pantheon') {
    return [`${deck.pantheon} is not a pantheon card`];
  }
  if (pantheon.unplayable) errors.push(`${pantheon.name} isn't playable yet`);

  if (deck.gods.length !== godsDeckSize) errors.push(`Gods deck must have ${godsDeckSize} cards (has ${deck.gods.length})`);
  if (deck.design.length !== designDeckSize)
    errors.push(`Design deck must have ${designDeckSize} cards (has ${deck.design.length})`);

  const counts = new Map<string, number>();
  const eras = new Set<number>([pantheon.era]);

  const check = (defId: string, allowed: string[], deckName: string) => {
    const d = catalog[defId];
    if (!d) return errors.push(`Unknown card ${defId}`);
    if (!allowed.includes(d.kind)) return errors.push(`${d.name} can't go in the ${deckName} deck`);
    if (d.unplayable) errors.push(`${d.name} isn't playable yet`);
    counts.set(defId, (counts.get(defId) ?? 0) + 1);
    eras.add(d.era);
    if (d.requiresPantheon && d.mythology !== pantheon.mythology)
      errors.push(`${d.name} needs a ${d.mythology} pantheon`);
  };
  deck.gods.forEach((id) => check(id, ['character', 'resource', 'event'], 'gods'));
  deck.design.forEach((id) => check(id, ['equipment', 'action'], 'design'));

  for (const [defId, n] of counts) {
    const d = catalog[defId];
    const limit = copyLimitOf(d);
    if (n > limit) errors.push(`${d.name}: at most ${limit} ${limit === 1 ? 'copy' : 'copies'} (has ${n})`);
  }

  for (const [trait, limit] of Object.entries(traitTotals)) {
    const n = [...counts].reduce((sum, [id, k]) => sum + (catalog[id].traits.includes(trait) ? k : 0), 0);
    if (n > limit) errors.push(`At most ${limit} ${trait} cards in a deck (has ${n})`);
  }

  const eraList = [...eras];
  if (Math.max(...eraList) - Math.min(...eraList) >= consecutiveEras)
    errors.push(`Cards must come from ${consecutiveEras} consecutive ERAS`);

  return errors;
}
