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

/** `discard` = your gods discard pile. */
export type Zone = 'pantheon' | 'battlefield' | 'oracle' | 'discard';

export interface CardFilter {
  who?: Who;
  /**
   * Where the card must be. Oracle means a face-up top card of an oracle.
   * Default: the battlefield for CONFRONTATION abilities, otherwise the pantheon and battlefield.
   */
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
  /** MAX POWER is at most this (The Fall of Baldr: ≤ the margin). */
  maxMaxPower?: number;
  /** Has 0 POWER. */
  drained?: boolean;
  /** Has none of these traits. */
  withoutTraits?: string[];
  /** Carries an equipment of this slot, or a summon. */
  carries?: EquipmentSlot | 'summon';
  /** POWER on it is more than half its MAX POWER (Preparation). */
  moreThanHalfMax?: boolean;
  /** Compare MAX POWER with a card chosen earlier: lt = less, le = equal or less. */
  maxPowerVs?: { var: string; cmp: 'lt' | 'le' };
  /** Not one of the cards chosen earlier under these names. */
  not?: string[];
}

export type Target =
  /** The card with the ability. */
  | { ref: 'self' }
  /** The character carrying this equipment or summon ("this character", "your summoner"). */
  | { ref: 'carrier' }
  /** The character that played this action card ("your character" on CONFRONTATION actions). */
  | { ref: 'payer' }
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
  | { type: 'select'; target: Target }
  /** Destroy a card as a cost (Hachiman: "Destroy one of your mortals: …"). */
  | { type: 'destroy'; target: Target }
  /** ENVIRONMENT cost: X POWER split as you like among your fighters, one POWER per pick. */
  | { type: 'split'; amount: number; picks?: string[] };

/** A card created by an effect (tokens vanish when destroyed). */
export interface TokenSpec {
  key: string;
  name: string;
  kind: 'equipment';
  slot: EquipmentSlot;
  attack: number;
  maxPower: number;
}

/**
 * Always-on abilities. They work while the card is in play (pantheon, battlefield,
 * attached to a character) or, for a pantheon card, all game.
 */
export type StaticAbility =
  /** Equipment: the carrier has these traits. */
  | { type: 'grantTraits'; traits: string[] }
  /** Your characters in play matching the filter get these changes. */
  | { type: 'aura'; traits?: string[]; god?: boolean; attack?: number; maxPower?: number }
  /** Your characters with these traits cost less in the oracle. */
  | { type: 'costDiscount'; traits: string[]; amount: number }
  /** Your weapons cost less to equip. */
  | { type: 'weaponDiscount'; amount: number }
  /** Can't be destroyed. */
  | { type: 'indestructible' }
  /** Can't carry weapons. */
  | { type: 'noWeapons' }
  /** Effects can't move it off the battlefield. */
  | { type: 'immovableFromBattlefield' }
  /** 0 ATTACK while it is the only fighter in its army. */
  | { type: 'aloneZeroAttack' }
  /** Distribution moves change: `you` = its owner, `all` = both players. */
  | { type: 'moves'; who: 'you' | 'all'; amount: number }
  /** Counts as having more MAX POWER for summons (equipping can't take MAX POWER below 0). */
  | { type: 'summonCapacity'; amount: number }
  /** The opponent's cards and abilities can't remove POWER from it. */
  | { type: 'protected' }
  /** Nothing can add POWER to its owner's reserve. */
  | { type: 'noReserveGain' }
  /** Its owner's reserve changes at the end of each reorganization. */
  | { type: 'reserveEachTurn'; amount: number };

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
  | { type: 'createCharacter'; token: CharacterTokenSpec; destroyAtEndOfTurn?: boolean }
  /** Destroy: to the discard (tokens vanish); a character's equipment goes with it. */
  | { type: 'destroy'; target: Target }
  /** Destroy after this turn's battle resolves (Last Breath). */
  | { type: 'destroyAfterBattle'; target: Target }
  /** Move a character from the pantheon (or your gods discard, with 0 POWER) to the battlefield. */
  | { type: 'moveToBattlefield'; target: Target }
  /** The card's abilities can be used again this turn. */
  | { type: 'resetUses'; target: Target }
  /** POWER goes up to MAX POWER. */
  | { type: 'fillPower'; target: Target }
  /** Can't be assigned to the battlefield this turn. */
  | { type: 'preventAssign'; target: Target }
  /** You become the active player for the rest of this turn. */
  | { type: 'becomeActive' }
  /** BATTLE actions: replace this turn's battle resolution. The battle winner applies it. */
  | { type: 'battleMode'; mode: BattleMode };

/**
 * Battle resolutions that replace the normal margin loss.
 * destroyUpToMargin: the winner destroys a loser's character in play with MAX POWER ≤ the margin.
 * winnerGainsMargin: the winner gains POWER equal to the margin.
 */
export type BattleMode = 'destroyUpToMargin' | 'winnerGainsMargin';

/** `reveal` = an event resolving when revealed in an oracle. */
export type AbilityTiming = 'influence' | 'confrontation' | 'reveal';

/** A usable ability, aligned with the card's printed ability text. */
export interface AbilityDef {
  timing: AbilityTiming;
  costs: Cost[];
  effects: Effect[];
  /** Default 1. */
  usesPerTurn?: number;
  /** Can be used while the card is tired. */
  whileTired?: boolean;
  /**
   * Action cards: who may play and pay for it. CONFRONTATION actions are paid by one of
   * your fighters, who is also "your character" ({ ref: 'payer' }). Default: any of your fighters.
   */
  payer?: CardFilter;
  /** Events: wait until every oracle is revealed ("After revealing your oracles…"). */
  afterReveal?: boolean;
}
