import { cardType } from '../data/catalog';
import type { CardDef } from '../engine';
import { COLORS, DARK_NUMBER_MYTHOLOGIES, MYTHOLOGY_COLORS, TYPE_COLORS } from './theme';

/** The frame color that tells a card's type at a glance. */
export function typeColor(def: CardDef): string {
  const type = cardType(def);
  if (type === 'character' || type === 'pantheon') return MYTHOLOGY_COLORS[def.mythology];
  return TYPE_COLORS[type];
}

/** Its badges show black digits: a character (or pantheon) of a mythology in `DARK_NUMBER_MYTHOLOGIES`. */
export function darkNumbers(def: CardDef): boolean {
  const type = cardType(def);
  return (type === 'character' || type === 'pantheon') && DARK_NUMBER_MYTHOLOGIES.includes(def.mythology);
}

/** Dark or light text, whichever reads better on a background color. */
export function textOn(color: string): string {
  const n = parseInt(color.slice(1), 16);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  return 0.299 * r + 0.587 * g + 0.114 * b > 150 ? COLORS.bg : COLORS.text;
}

/** Mixes a color toward another: 0 keeps `color`, 1 gives `toward`. */
export function mix(color: string, toward: string, amount: number): string {
  const rgb = (c: string) => { const n = parseInt(c.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
  const a = rgb(color), b = rgb(toward);
  return '#' + a.map((v, i) => Math.round(v + (b[i] - v) * amount).toString(16).padStart(2, '0')).join('');
}

/** The mythology icon a card shows in its STRENGTH corner: behind a character's STRENGTH, or alone on a pantheon (which has no STRENGTH). */
export function mythIconOf(def: CardDef): CardDef['mythology'] | undefined {
  return def.kind === 'character' || def.kind === 'pantheon' ? def.mythology : undefined;
}

/** In-game numbers that replace the printed ones. */
export interface LiveNumbers {
  attack: number;
  power: number;
  maxPower: number;
  /** COST after effects (cards waiting in an oracle). */
  cost?: number;
}

/** What goes in each corner: STRENGTH top left, POWER top right, COST bottom left. */
export interface Corners {
  attack?: string;
  power?: string;
  cost?: string;
}

const signed = (n: number) => `${n >= 0 ? '+' : ''}${n}`;

export function cornersOf(def: CardDef, live?: LiveNumbers): Corners {
  switch (def.kind) {
    case 'character':
      return {
        attack: String(live ? live.attack : def.attack),
        power: live ? `${live.power}/${live.maxPower}` : String(def.maxPower),
        cost: String(live?.cost ?? def.cost),
      };
    case 'equipment':
      return {
        attack: def.attack ? signed(def.attack) : undefined,
        power: def.maxPower ? signed(def.maxPower) : undefined,
        cost: String(def.cost),
      };
    case 'resource':
      // In an oracle, the POWER collected so far shows where POWER always goes.
      return { power: live ? String(live.power) : undefined, cost: String(live?.cost ?? def.cost) };
    case 'action':
      return { cost: String(def.cost) };
    case 'pantheon':
      return { power: String(def.startingReserve) };
    default:
      return {};
  }
}
