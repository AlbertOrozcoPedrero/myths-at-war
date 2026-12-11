import { cardType, type CardType } from '../../data/catalog';
import type { AbilityTiming, CardDef, Mythology } from '../../engine';

export type SortKey = 'catalog' | 'name' | 'cost' | 'attack' | 'maxPower';
/** Cost buckets: exact cost 0–5, or 6 meaning "6 or more". */
export type CostBucket = 0 | 1 | 2 | 3 | 4 | 5 | 6;
export type AbilityFilter = AbilityTiming | 'none';
/** STRENGTH or MAX POWER buckets: exact 0–5, or 6 meaning "6 or more" (cards without the stat never match). */
export type StatBucket = 0 | 1 | 2 | 3 | 4 | 5 | 6;

/** What an ability does, read from the card's effect data (any of its abilities, every branch). */
export type EffectGroup = 'draw' | 'power' | 'drain' | 'destroy' | 'tire' | 'ready' | 'move' | 'strength' | 'create' | 'cancel' | 'control' | 'equip';
export const EFFECT_GROUPS: { id: EffectGroup; label: string; types: string[] }[] = [
  { id: 'draw', label: 'Draws cards', types: ['draw'] },
  { id: 'power', label: 'Gains POWER', types: ['addPower', 'gainReserve', 'fillPower', 'distribute'] },
  { id: 'drain', label: 'Removes POWER', types: ['removePower', 'loseReserve', 'drain'] },
  { id: 'destroy', label: 'Destroys', types: ['destroy'] },
  { id: 'tire', label: 'Tires', types: ['tire'] },
  { id: 'ready', label: 'Readies', types: ['ready'] },
  { id: 'move', label: 'Moves characters', types: ['moveToPantheon', 'moveToBattlefield'] },
  { id: 'strength', label: 'Changes STRENGTH', types: ['modify', 'clearAttackChanges'] },
  { id: 'create', label: 'Creates cards', types: ['createCharacter', 'createEquipment'] },
  { id: 'cancel', label: 'Cancels abilities', types: ['silence'] },
  { id: 'control', label: 'Takes control', types: ['takeControl'] },
  { id: 'equip', label: 'Moves equipment', types: ['moveEquipment', 'searchEquip'] },
];

export interface CollectionFilter {
  query: string;
  mythologies: Mythology[];
  types: CardType[];
  eras: number[];
  costs: CostBucket[];
  abilities: AbilityFilter[];
  /** Has any of these traits (GOD, WARRIOR…). */
  traits: string[];
  strengths: StatBucket[];
  maxPowers: StatBucket[];
  /** Does any of these things (see `EFFECT_GROUPS`). */
  effects: EffectGroup[];
  uniqueOnly: boolean;
  /** Only the player's starred cards (the ids are passed to `filterCards`). */
  favoritesOnly: boolean;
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
  traits: [],
  strengths: [],
  maxPowers: [],
  effects: [],
  uniqueOnly: false,
  favoritesOnly: false,
  needsCheck: false,
  unplayableOnly: false,
  sort: 'catalog',
};

/** Number of filters set in the filter sheet (not search, type chips or sort), for the "Filters · n" badge. */
export function activeFilterCount(f: CollectionFilter): number {
  return (
    f.mythologies.length + f.eras.length + f.costs.length + f.abilities.length + f.traits.length + f.strengths.length + f.maxPowers.length + f.effects.length + (f.uniqueOnly ? 1 : 0) + (f.needsCheck ? 1 : 0) + (f.unplayableOnly ? 1 : 0)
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

/** Every effect type an ability uses, in every branch (choices, ifs, each player…). */
function effectTypes(def: CardDef): Set<string> {
  const out = new Set<string>();
  const walk = (v: unknown) => {
    if (Array.isArray(v)) v.forEach(walk);
    else if (v && typeof v === 'object') {
      const o = v as Record<string, unknown>;
      if (typeof o.type === 'string') out.add(o.type);
      for (const [k, x] of Object.entries(o)) if (k !== 'target' && k !== 'test') walk(x);
    }
  };
  for (const a of def.effects ?? []) if (a) walk(a.effects);
  return out;
}
const effectCache = new WeakMap<CardDef, Set<string>>();
const typesOf = (d: CardDef) => {
  let t = effectCache.get(d);
  if (!t) effectCache.set(d, (t = effectTypes(d)));
  return t;
};

/** The traits worth a filter chip: those on at least `min` cards, most common first. */
export function commonTraits(cards: CardDef[], min = 8): string[] {
  const n = new Map<string, number>();
  for (const d of cards) for (const t of d.traits) n.set(t, (n.get(t) ?? 0) + 1);
  return [...n].filter(([, c]) => c >= min).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([t]) => t);
}

const inBucket = (v: number | null, buckets: StatBucket[]) => v !== null && buckets.includes(Math.min(6, Math.max(0, v)) as StatBucket);

/**
 * Applies the collection filters. Within a group (e.g. two mythologies) a card
 * matches any of them; across groups it must match all. Every word in the
 * search must appear somewhere in the card.
 */
export function filterCards(cards: CardDef[], f: CollectionFilter, favorites: string[] = []): CardDef[] {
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
    if (f.traits.length && !f.traits.some((t) => d.traits.includes(t))) return false;
    if (f.strengths.length && !inBucket(attackOf(d), f.strengths)) return false;
    if (f.maxPowers.length && !inBucket(maxPowerOf(d), f.maxPowers)) return false;
    if (f.effects.length) {
      const types = typesOf(d);
      if (!f.effects.some((g) => EFFECT_GROUPS.find((x) => x.id === g)!.types.some((t) => types.has(t)))) return false;
    }
    if (f.uniqueOnly && !d.unique) return false;
    if (f.favoritesOnly && !favorites.includes(d.id)) return false;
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
