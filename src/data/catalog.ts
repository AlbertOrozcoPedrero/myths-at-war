/**
 * The card catalog, built from src/data/cards.json (the scanned card list).
 * This is the only place that knows the JSON format; the engine sees CardDefs.
 */
import type {
  AbilityText,
  AbilityTiming,
  CardCatalog,
  CardDef,
  CardInfo,
  EquipmentSlot,
  Mythology,
} from '../engine';
import { ABILITIES } from './abilities';
import { STATICS } from './abilities/statics';
import raw from './cards.json';

export interface RawCard {
  id: string;
  printedCode?: string;
  name: string;
  nameEs?: string;
  kind: 'pantheon' | 'character' | 'resource' | 'event' | 'equipment' | 'summon' | 'action';
  mythology: string;
  era: number;
  traits: string[];
  cost?: number | null;
  attack?: number | null;
  maxPower?: number | null;
  initialReserve?: number | null;
  timing?: string;
  effects: { timing: string; text: string; original?: string }[];
  flavor?: string;
  artist?: string;
  variant?: string;
  verify?: string;
  /** false = abilities not written as data yet (see CardDef.unplayable). */
  playable?: boolean;
}

/** Every mythology, in collection order. */
export const MYTHOLOGIES: Mythology[] = [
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
];

/** Cards whose id changed; old saved decks and deck codes are read through this. */
export const RENAMED_IDS: Record<string, string> = {
  UA001: 'MA010', // ABODE OF APSU: unknown → Sumerian
  UA005: 'HA008', // YONI: unknown → Hindu
  GQ006: 'EQ008', // CHARIOTEER: Greek → Egyptian
  UA002: 'NA014', // ANNIHILATION: unknown → Norse
  UA004: 'NA015', // WILDFIRE: unknown → Norse
  XC006: 'NC024', // THOREY: gray → Norse
};

export const currentId = (id: string) => RENAMED_IDS[id] ?? id;

/** Traits that name a mythology: the card then needs a pantheon of that mythology (§2). */
const MYTHOLOGY_TRAITS: Record<string, Mythology> = {
  NORSE: 'norse',
  JAPANESE: 'japanese',
  EGYPTIAN: 'egyptian',
  AZTEC: 'aztec',
  GREEK: 'greek',
  CELTIC: 'celtic',
  'CTHULHU MYTHOS': 'cthulhu',
  HINDU: 'hindu',
  SUMERIAN: 'sumerian',
  NATIVE: 'native',
  VOODOO: 'voodoo',
};

/** "neutral" and "unknown" cards have no readable mythology; they are treated as gray (no mythology). */
function mythologyOf(m: string): Mythology {
  return (MYTHOLOGIES as string[]).includes(m) ? (m as Mythology) : 'gray';
}

/** "Can only be equipped to a GOD." (not "…a GOD or a KING", which is an equipRestriction static). */
const GODS_ONLY = /can only be equipped to a god\b(?! or)/i;

/** Reads "Costs X POWER less for <name>." or "… for characters with the trait <TRAIT>." */
function discountOf(c: RawCard): CardDef['discount'] {
  for (const e of c.effects) {
    const m = /Costs (\d+) POWER (less|more) for (?:characters with the trait ([A-Z ]+)|(.+?))\./i.exec(e.text);
    if (!m) continue;
    const amount = Number(m[1]) * (m[2].toLowerCase() === 'more' ? -1 : 1);
    return m[3] ? { amount, trait: m[3].trim() } : { amount, name: m[4].trim() };
  }
  return undefined;
}

/**
 * A card waiting for its abilities ("playable": false in the JSON) becomes playable once every
 * printed ability has data: INFLUENCE / CONFRONTATION / event ones in ABILITIES, always-on ones
 * in STATICS (or read from the text: gods-only equipment and "costs X less").
 */
function fullyEncoded(c: RawCard): boolean {
  const effects = ABILITIES[c.id] ?? [];
  return c.effects.every((e, i) => {
    if (e.timing !== 'static') return !!effects[i] && effects[i]!.timing === e.timing;
    return !!STATICS[c.id] || GODS_ONLY.test(e.text) || /Costs \d+ POWER (less|more) for/i.test(e.text);
  });
}

export function toCardDef(c: RawCard): CardDef {
  const mythology = mythologyOf(c.mythology);
  const lock = c.traits.map((t) => MYTHOLOGY_TRAITS[t]).find(Boolean);
  const abilities: AbilityText[] = c.effects.map((e) => ({
    timing: e.timing as AbilityTiming,
    text: e.text,
    original: e.original,
  }));
  const info: CardInfo = {
    printedCode: c.printedCode,
    nameEs: c.nameEs,
    flavor: c.flavor,
    artist: c.artist,
    variant: c.variant,
    verify: c.verify,
  };
  const base = {
    id: c.id,
    name: c.name,
    era: c.era,
    mythology,
    traits: c.traits,
    unique: c.traits.includes('UNIQUE') || undefined,
    requiresPantheon: (lock !== undefined && lock === mythology) || undefined,
    abilities,
    effects: ABILITIES[c.id],
    discount: discountOf(c),
    statics: STATICS[c.id],
    info,
    unplayable: (c.playable === false && !fullyEncoded(c)) || undefined,
  };
  const n = (v: number | null | undefined) => v ?? 0;

  switch (c.kind) {
    case 'pantheon':
      return { ...base, kind: 'pantheon', startingReserve: n(c.initialReserve) };
    case 'character':
      return { ...base, kind: 'character', attack: n(c.attack), maxPower: n(c.maxPower), cost: n(c.cost) };
    case 'resource':
      return { ...base, kind: 'resource', cost: n(c.cost) };
    case 'event':
      return { ...base, kind: 'event' };
    case 'equipment':
    case 'summon': {
      const slot: EquipmentSlot = c.traits.includes('WEAPON') ? 'weapon' : c.traits.includes('ARMOR') ? 'armor' : 'other';
      return {
        ...base,
        kind: 'equipment',
        slot,
        summon: c.kind === 'summon' || undefined,
        godsOnly: c.effects.some((e) => GODS_ONLY.test(e.text)) || undefined,
        cost: n(c.cost),
        attack: n(c.attack),
        maxPower: n(c.maxPower),
      };
    }
    case 'action':
      return {
        ...base,
        kind: 'action',
        timing: c.timing === 'confrontation' ? 'confrontation' : 'influence',
        battle: c.traits.includes('BATTLE') || undefined,
        cost: n(c.cost),
      };
  }
}

const ALL_PRINTINGS: RawCard[] = (raw as { cards: RawCard[] }).cards;

/**
 * Only the newest printing of a card is in the game: a later printing has the
 * same id plus "B" (e.g. NC013 → NC013B), and replaces the original.
 */
export const RAW_CARDS: RawCard[] = ALL_PRINTINGS.filter((c) => !ALL_PRINTINGS.some((o) => o.id === `${c.id}B`));

export const CATALOG: CardCatalog = Object.fromEntries(RAW_CARDS.map((c) => [c.id, toCardDef(c)]));

/** Every card in catalog order (as printed: mythology, then type, then number). */
export const ALL_CARDS: CardDef[] = RAW_CARDS.map((c) => CATALOG[c.id]);

/** Collection type: summons are equipment in the engine but their own type for players. */
export type CardType = 'pantheon' | 'character' | 'resource' | 'event' | 'equipment' | 'summon' | 'action';

export function cardType(def: CardDef): CardType {
  return def.kind === 'equipment' && def.summon ? 'summon' : def.kind;
}
