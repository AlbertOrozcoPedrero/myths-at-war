import { cardType, type CardType } from '../../data/catalog';
import type { AbilityTiming, CardDef, Mythology } from '../../engine';

export type SortKey = 'catalog' | 'name' | 'cost' | 'attack' | 'maxPower';
/** Cost buckets: exact cost 0–5, or 6 meaning "6 or more". */
export type CostBucket = 0 | 1 | 2 | 3 | 4 | 5 | 6;
export type AbilityFilter = AbilityTiming | 'none';

export interface CollectionFilter {
  query: string;
  mythologies: Mythology[];
  types: CardType[];
  eras: number[];
  costs: CostBucket[];
  abilities: AbilityFilter[];
  uniqueOnly: boolean;
  needsCheck: boolean;
  /** Only cards whose abilities aren't in the game yet. */
  unplayableOnly: boolean;
  sort: SortKey;
}

export const EMPTY_FILTER: CollectionFilter = {
  query: '',
  mythologies: [],
  types: [],
  eras: [],
  costs: [],
  abilities: [],
  uniqueOnly: false,
  needsCheck: false,
  unplayableOnly: false,
  sort: 'catalog',
};

/** Number of filters set in the filter sheet (not search, type chips or sort), for the "Filters · n" badge. */
export function activeFilterCount(f: CollectionFilter): number {
  return (
    f.mythologies.length + f.eras.length + f.costs.length + f.abilities.length + (f.uniqueOnly ? 1 : 0) + (f.needsCheck ? 1 : 0) + (f.unplayableOnly ? 1 : 0)
  );
}

const fold = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

/** Text the search box looks through: names (English and Spanish), traits and ability text. */
function searchable(def: CardDef): string {
  return fold(
    [def.name, def.info?.nameEs ?? '', def.info?.printedCode ?? '', def.id, ...def.traits, ...(def.abilities ?? []).map((a) => a.text)].join(' '),
  );
}

const costOf = (d: CardDef) => ('cost' in d ? d.cost : null);
const attackOf = (d: CardDef) => (d.kind === 'character' || d.kind === 'equipment' ? d.attack : null);
const maxPowerOf = (d: CardDef) => (d.kind === 'character' || d.kind === 'equipment' ? d.maxPower : null);

/**
 * Applies the collection filters. Within a group (e.g. two mythologies) a card
 * matches any of them; across groups it must match all. Every word in the
 * search must appear somewhere in the card.
 */
export function filterCards(cards: CardDef[], f: CollectionFilter): CardDef[] {
  const words = fold(f.query).split(/\s+/).filter(Boolean);
  const result = cards.filter((d) => {
    if (f.mythologies.length && !f.mythologies.includes(d.mythology)) return false;
    if (f.types.length && !f.types.includes(cardType(d))) return false;
    if (f.eras.length && !f.eras.includes(d.era)) return false;
    if (f.costs.length) {
      const c = costOf(d);
      if (c === null || !f.costs.includes(Math.min(6, Math.max(0, c)) as CostBucket)) return false;
    }
    if (f.abilities.length) {
      const timings = (d.abilities ?? []).map((a) => a.timing as AbilityFilter);
      const matches = f.abilities.some((t) => (t === 'none' ? timings.length === 0 : timings.includes(t)));
      if (!matches) return false;
    }
    if (f.uniqueOnly && !d.unique) return false;
    if (f.needsCheck && !d.info?.verify) return false;
    if (f.unplayableOnly && !d.unplayable) return false;
    if (words.length) {
      const text = searchable(d);
      if (!words.every((w) => text.includes(w))) return false;
    }
    return true;
  });

  if (f.sort === 'catalog') return result;
  const num = (v: number | null) => (v === null ? Number.POSITIVE_INFINITY : v);
  const key: Record<Exclude<SortKey, 'catalog' | 'name'>, (d: CardDef) => number> = {
    cost: (d) => num(costOf(d)),
    // Highest first; cards without the stat go last.
    attack: (d) => (attackOf(d) === null ? Number.POSITIVE_INFINITY : -attackOf(d)!),
    maxPower: (d) => (maxPowerOf(d) === null ? Number.POSITIVE_INFINITY : -maxPowerOf(d)!),
  };
  if (f.sort === 'name') return [...result].sort((a, b) => a.name.localeCompare(b.name));
  const by = key[f.sort];
  return [...result].sort((a, b) => {
    const diff = by(a) - by(b);
    return diff !== 0 && !Number.isNaN(diff) ? diff : a.name.localeCompare(b.name);
  });
}

/** A mythology as players read it (chips capitalize each word). */
export const mythologyLabel = (m: Mythology) => m.replace('-', ' ');

/** Toggles a value in a list (for filter chips). */
export function toggle<T>(list: T[], value: T): T[] {
  return list.includes(value) ? list.filter((v) => v !== value) : [...list, value];
}
