/**
 * Catalog order and catalog codes (NC0001…), worked out from the cards themselves.
 *
 * Every card has two ids:
 * - `id`, its permanent internal id (the name in snake_case when it was added). Abilities, decks, art, favorites and
 *   deck codes use it. It never changes.
 * - `code`, its catalog code: mythology letter + type letter + 4 digits, numbered in catalog order within each
 *   mythology + type. Codes are regenerated whenever cards are added (`node scripts/cards/renumber.mjs`), so nothing
 *   may store them.
 *
 * Catalog order (the user's rules, 2026-12-11): era (I, II…), then mythology (`MYTHOLOGY_ORDER`), then
 *   pantheons — kept in the order they already had (by their previous code); new ones after them, by name;
 *   gods deck — characters (gods first, then mortals; higher cost, higher STRENGTH, name), resources (lower cost,
 *     name), events (name);
 *   design deck — actions (lower cost, name), equipment (higher cost, STRENGTH, MAX POWER, name), summons (higher
 *     MAX POWER first: -1 before -2; name).
 *
 * No imports but types: `scripts/cards/renumber.mjs` runs this file directly with Node.
 */

/** The fields the order needs (a subset of `RawCard`). */
export interface OrderCard {
  id: string;
  code?: string;
  name: string;
  kind: string;
  mythology: string;
  era: number;
  traits: string[];
  cost?: number | null;
  attack?: number | null;
  maxPower?: number | null;
  supersededBy?: string;
}

/** Every mythology as written in cards.json, in catalog (and collection) order. */
export const MYTHOLOGY_ORDER = [
  'norse',
  'japanese',
  'greek',
  'egyptian',
  'aztec',
  'cthulhu',
  'celtic',
  'hindu',
  'sumerian',
  'native',
  'voodoo',
  'gray',
  'neutral',
  'unknown',
] as const;

export const MYTHOLOGY_LETTER: Record<string, string> = {
  norse: 'N',
  japanese: 'J',
  greek: 'G',
  egyptian: 'E',
  aztec: 'A',
  cthulhu: 'C',
  celtic: 'K',
  hindu: 'H',
  sumerian: 'M',
  native: 'T',
  voodoo: 'V',
  gray: 'X',
  neutral: 'U',
  unknown: 'U',
};

/** Types in catalog order within a mythology: pantheons, the gods deck, then the design deck. */
const KIND_ORDER = ['pantheon', 'character', 'resource', 'event', 'action', 'equipment', 'summon'] as const;

export const KIND_LETTER: Record<string, string> = {
  pantheon: 'T',
  character: 'C',
  resource: 'R',
  event: 'E',
  action: 'A',
  equipment: 'Q',
  summon: 'S',
};

const n = (v: number | null | undefined) => v ?? 0;
const isGod = (c: OrderCard) => c.traits.includes('GOD') || c.traits.includes('GODDESS');
/** Plain code-point order, so it's the same on every phone and in Node. */
const byText = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);
const index = (list: readonly string[], v: string) => {
  const i = list.indexOf(v);
  return i < 0 ? list.length : i;
};

/** Compares two cards of the same era, mythology and type. */
function withinType(a: OrderCard, b: OrderCard): number {
  switch (a.kind) {
    case 'pantheon':
      // Already numbered ones keep their order; new ones come after, by name.
      if (a.code && b.code) return byText(a.code, b.code);
      if (a.code || b.code) return a.code ? -1 : 1;
      return 0;
    case 'character':
      return Number(isGod(b)) - Number(isGod(a)) || n(b.cost) - n(a.cost) || n(b.attack) - n(a.attack);
    case 'resource':
    case 'action':
      return n(a.cost) - n(b.cost);
    case 'equipment':
      return n(b.cost) - n(a.cost) || n(b.attack) - n(a.attack) || n(b.maxPower) - n(a.maxPower);
    case 'summon':
      return n(b.maxPower) - n(a.maxPower);
    default:
      return 0;
  }
}

export function compareCatalog(a: OrderCard, b: OrderCard): number {
  return (
    a.era - b.era ||
    index(MYTHOLOGY_ORDER, a.mythology) - index(MYTHOLOGY_ORDER, b.mythology) ||
    index(KIND_ORDER, a.kind) - index(KIND_ORDER, b.kind) ||
    withinType(a, b) ||
    byText(a.name, b.name) ||
    byText(a.id, b.id)
  );
}

/**
 * The cards in catalog order, each with its catalog code. Older printings replaced by another card
 * (`supersededBy`) are not in the game and get no code; they go last, in their current order.
 */
export function numberCatalog<T extends OrderCard>(cards: T[]): { card: T; code?: string }[] {
  const live = cards.filter((c) => !c.supersededBy).sort(compareCatalog);
  const counters: Record<string, number> = {};
  const numbered = live.map((card) => {
    const prefix = (MYTHOLOGY_LETTER[card.mythology] ?? 'U') + (KIND_LETTER[card.kind] ?? '?');
    counters[prefix] = (counters[prefix] ?? 0) + 1;
    return { card, code: prefix + String(counters[prefix]).padStart(4, '0') };
  });
  return [...numbered, ...cards.filter((c) => c.supersededBy).map((card) => ({ card }))];
}
