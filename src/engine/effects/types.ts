/**
 * The effect language: card abilities as data. Every card's ability is built
 * from these pieces; the engine never has card-specific code.
 *
 * An ability = when it can be used + costs (before ":") + effects (after ":").
 * Targets are either fixed (the card itself, its carrier), chosen by the
 * player from a filter, "all" cards matching a filter, or a card chosen
 * earlier in the same ability (a variable).
 */
import type { EquipmentSlot, Mythology } from '../types';

/** Whose cards, seen from the player using the ability. */
export type Who = 'you' | 'enemy' | 'any';

export type Zone = 'pantheon' | 'battlefield' | 'oracle';

export interface CardFilter {
  who?: Who;
  /** Where the card must be. Oracle means a face-up top card of an oracle. Default: pantheon and battlefield. */
  zones?: Zone[];
  kinds?: ('character' | 'resource' | 'equipment')[];
  /** Has at least one of these traits. */
  traits?: string[];
  mythology?: Mythology;
  /** GOD or GODDESS. */
  god?: boolean;
  /** Not a GOD or GODDESS. */
  mortal?: boolean;
  tired?: boolean;
  /** Has no equipment in this slot (so a weapon can be added). */
  freeSlot?: EquipmentSlot;
  maxCost?: number;
  /** Has at least this much POWER (used for costs). */
  minPower?: number;
}

export type Target =
  /** The card with the ability. */
  | { ref: 'self' }
  /** The character carrying this equipment or summon ("this character", "your summoner"). */
  | { ref: 'carrier' }
  /** Chosen by the player. `as` names the choice so later steps can use it ("it"). */
  | { choose: CardFilter; prompt: string; as?: string }
  /** Every card matching the filter. */
  | { all: CardFilter }
  /** A card chosen earlier in the same ability. */
  | { var: string };

/** Relative player. */
export type PlayerRef = 'you' | 'opponent';

/** What must be paid before the ":" of an ability. */
export type Cost =
  | { type: 'tire'; target: Target }
  | { type: 'removePower'; target: Target; amount: number }
  | { type: 'reserve'; amount: number }
  /** A choice made before the ":" that costs nothing by itself ("Choose your mortal in an oracle and …:"). */
  | { type: 'select'; target: Target };

/** A card created by an effect (tokens vanish when destroyed). */
export interface TokenSpec {
  key: string;
  name: string;
  kind: 'equipment';
  slot: EquipmentSlot;
  attack: number;
  maxPower: number;
}

/** A character created by an effect. It takes the creating card's mythology. */
export interface CharacterTokenSpec {
  key: string;
  name: string;
  attack: number;
  power: number;
  maxPower: number;
  traits?: string[];
}

/** What happens after the ":". */
export type Effect =
  | { type: 'gainReserve'; player: PlayerRef; amount: number }
  | { type: 'loseReserve'; player: PlayerRef; amount: number }
  | { type: 'addPower'; target: Target; amount: number }
  | { type: 'removePower'; target: Target; amount: number }
  | { type: 'ready'; target: Target; resetUses?: boolean }
  | { type: 'tire'; target: Target }
  | { type: 'draw'; amount: number }
  /** Change ATTACK / MAX POWER / traits; until end of turn unless permanent. */
  | { type: 'modify'; target: Target; attack?: number; maxPower?: number; addTraits?: string[]; permanent?: boolean }
  | { type: 'createEquipment'; token: TokenSpec; target: Target }
  /** Look at the top card of your design deck; you may put it at the bottom. */
  | { type: 'peekDesignTop' }
  /** Find a card by name in your design deck and equip it on the target, paying its cost; then shuffle. */
  | { type: 'searchEquip'; name: string; target: Target }
  /** Move a card from the top of an oracle to its owner's pantheon, keeping its POWER (no foreign penalty). */
  | { type: 'moveToPantheon'; target: Target }
  /** Create a character in your pantheon, ready. */
  | { type: 'createCharacter'; token: CharacterTokenSpec; destroyAtEndOfTurn?: boolean };

export type AbilityTiming = 'influence' | 'confrontation';

/** A usable ability, aligned with the card's printed ability text. */
export interface AbilityDef {
  timing: AbilityTiming;
  costs: Cost[];
  effects: Effect[];
  /** Default 1. */
  usesPerTurn?: number;
  /** Can be used while the card is tired. */
  whileTired?: boolean;
}
