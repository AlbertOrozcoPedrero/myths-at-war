import { CONFIG } from '../config';
import type { CardCatalog, Deck } from './types';

/** Checks a deck against the deck-building rules (§2). Returns a list of problems; empty means legal. */
export function validateDeck(deck: Deck, catalog: CardCatalog): string[] {
  const errors: string[] = [];
  const { godsDeckSize, designDeckSize, maxCopies, maxUniqueCopies, consecutiveEras } = CONFIG.deck;

  const pantheon = catalog[deck.pantheon];
  if (!pantheon || pantheon.kind !== 'pantheon') {
    return [`${deck.pantheon} is not a pantheon card`];
  }

  if (deck.gods.length !== godsDeckSize) errors.push(`Gods deck must have ${godsDeckSize} cards (has ${deck.gods.length})`);
  if (deck.design.length !== designDeckSize)
    errors.push(`Design deck must have ${designDeckSize} cards (has ${deck.design.length})`);

  const counts = new Map<string, number>();
  const eras = new Set<number>([pantheon.era]);

  const check = (defId: string, allowed: string[], deckName: string) => {
    const d = catalog[defId];
    if (!d) return errors.push(`Unknown card ${defId}`);
    if (!allowed.includes(d.kind)) return errors.push(`${d.name} can't go in the ${deckName} deck`);
    counts.set(defId, (counts.get(defId) ?? 0) + 1);
    eras.add(d.era);
    if (d.requiresPantheon && d.mythology !== pantheon.mythology)
      errors.push(`${d.name} needs a ${d.mythology} pantheon`);
  };
  deck.gods.forEach((id) => check(id, ['character', 'resource', 'event'], 'gods'));
  deck.design.forEach((id) => check(id, ['equipment', 'action'], 'design'));

  for (const [defId, n] of counts) {
    const d = catalog[defId];
    const limit = d.unique ? maxUniqueCopies : maxCopies;
    if (n > limit) errors.push(`${d.name}: at most ${limit} ${limit === 1 ? 'copy' : 'copies'} (has ${n})`);
  }

  const eraList = [...eras];
  if (Math.max(...eraList) - Math.min(...eraList) >= consecutiveEras)
    errors.push(`Cards must come from ${consecutiveEras} consecutive ERAS`);

  return errors;
}
