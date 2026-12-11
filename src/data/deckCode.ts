import type { CardCatalog } from '../engine';
import type { DeckList } from './decks';

/**
 * Deck codes: a deck written as one line of text, to share by message and
 * import on another phone. No server involved.
 *
 *   MAW2~Deck name~asgard~odin,thor*2,…~axe*2,…
 *
 * Cards are written by their permanent internal id. MAW1 codes (2026-12-11 and before) used catalog codes, which
 * are renumbered as cards are added, so they are no longer read.
 *
 * The name is URI-encoded (and ~ escaped) so it can't contain the separators.
 */
const PREFIX = 'MAW2';
const SEP = '~';

const writeCards = (cards: Record<string, number>) =>
  Object.entries(cards)
    .filter(([, n]) => n > 0)
    .map(([id, n]) => (n === 1 ? id : `${id}*${n}`))
    .join(',');

function readCards(text: string, catalog: CardCatalog): Record<string, number> | string {
  const cards: Record<string, number> = {};
  for (const part of text.split(',').filter(Boolean)) {
    const [id, n = '1'] = part.split('*');
    const count = Number(n);
    if (!catalog[id]) return `Unknown card ${id}`;
    if (!Number.isInteger(count) || count < 1 || count > 9) return `Bad count for ${id}`;
    cards[id] = (cards[id] ?? 0) + count;
  }
  return cards;
}

export function encodeDeck(list: DeckList): string {
  return [PREFIX, encodeURIComponent(list.name).replace(/~/g, '%7E'), list.pantheon, writeCards(list.gods), writeCards(list.design)].join(SEP);
}

/** Reads a deck code. Returns the deck (with the given id) or an error message. The deck may still be illegal. */
export function decodeDeck(code: string, id: string, catalog: CardCatalog): DeckList | { error: string } {
  const fields = code.trim().split(SEP);
  if (fields[0] === 'MAW1') return { error: 'That deck code is from an older version of the game' };
  if (fields[0] !== PREFIX || fields.length !== 5) return { error: 'That is not a Myths at War deck code' };
  const [, rawName, rawPantheon, godsText, designText] = fields;
  const pantheon = rawPantheon;
  if (catalog[pantheon]?.kind !== 'pantheon') return { error: `Unknown pantheon ${pantheon}` };
  let name: string;
  try {
    name = decodeURIComponent(rawName) || 'Imported deck';
  } catch {
    return { error: 'The deck name in the code is damaged' };
  }
  const gods = readCards(godsText, catalog);
  if (typeof gods === 'string') return { error: gods };
  const design = readCards(designText, catalog);
  if (typeof design === 'string') return { error: design };
  return { id, name, pantheon, gods, design };
}
