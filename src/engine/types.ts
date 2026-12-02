/**
 * Core data types for the engine. Everything in GameState is plain JSON so a
 * game can be saved, sent over the network or replayed.
 */

export type PlayerId = 0 | 1;

export type Mythology =
  | 'norse'
  | 'japanese'
  | 'egyptian'
  | 'aztec'
  | 'greek'
  | 'cthulhu'
  | 'celtic'
  | 'gray';

// ---------------------------------------------------------------------------
// Card definitions (static card data)
// ---------------------------------------------------------------------------

export type AbilityTiming = 'influence' | 'confrontation' | 'reveal' | 'static';

export interface AbilityText {
  timing: AbilityTiming;
  text: string;
  /** Original Spanish wording. */
  original?: string;
}

export interface CardInfo {
  printedCode?: string;
  nameEs?: string;
  flavor?: string;
  artist?: string;
  /** Printing variant (e.g. a 2014 second printing). */
  variant?: string;
  /** Data-quality note from the card scan, if anything needs checking. */
  verify?: string;
}

interface DefBase {
  id: string;
  name: string;
  era: number;
  mythology: Mythology;
  /** Upper-case traits, e.g. GOD, MORTAL, WARRIOR, SUMMONER, DEMON, FESTIVAL. */
  traits: string[];
  /** At most 1 copy per deck. */
  unique?: boolean;
  /** The card names its mythology as a trait: only a pantheon of that mythology can use it. */
  requiresPantheon?: boolean;
  /** Printed abilities as text (shown only in the full card view). Structured effects come later. */
  abilities?: AbilityText[];
  /** Extra printed details, for the collection and card view. */
  info?: CardInfo;
}

export interface PantheonDef extends DefBase {
  kind: 'pantheon';
  startingReserve: number;
}

export interface CharacterDef extends DefBase {
  kind: 'character';
  attack: number;
  maxPower: number;
  cost: number;
}

export interface ResourceDef extends DefBase {
  kind: 'resource';
  cost: number;
}

export interface EventDef extends DefBase {
  kind: 'event';
}

export type EquipmentSlot = 'weapon' | 'armor' | 'other';

export interface EquipmentDef extends DefBase {
  kind: 'equipment';
  cost: number;
  slot: EquipmentSlot;
  /** Summons can only be carried by SUMMONER characters. */
  summon?: boolean;
  /** Only GOD characters can carry it. */
  godsOnly?: boolean;
  /** Change to the carrier's ATTACK. */
  attack: number;
  /** Change to the carrier's MAX POWER. */
  maxPower: number;
}

export type ActionTiming = 'influence' | 'confrontation';

export interface ActionDef extends DefBase {
  kind: 'action';
  timing: ActionTiming;
  /** BATTLE actions change this turn's battle resolution. */
  battle?: boolean;
  cost: number;
}

export type GodsCardDef = CharacterDef | ResourceDef | EventDef;
export type DesignCardDef = EquipmentDef | ActionDef;
export type CardDef = PantheonDef | GodsCardDef | DesignCardDef;

export type CardCatalog = Record<string, CardDef>;

export interface Deck {
  pantheon: string;
  gods: string[];
  design: string[];
}

// ---------------------------------------------------------------------------
// Game state
// ---------------------------------------------------------------------------

/** One physical card in the game. */
export interface CardInstance {
  id: string;
  defId: string;
  owner: PlayerId;
  power: number;
  tired: boolean;
  /** Equipment and summons attached to this card (instance ids). */
  attachments: string[];
}

export interface Oracle {
  /** Card instance ids, top first. */
  cards: string[];
  /** Whether the top card is face-up. */
  revealed: boolean;
}

export interface PlayerState {
  pantheonCard: string;
  mythology: Mythology;
  reserve: number;
  oracles: Oracle[];
  /** Characters and resources in play. */
  pantheon: string[];
  battlefield: string[];
  hand: string[];
  designDeck: string[];
  godsDiscard: string[];
  designDiscard: string[];
}

export type Phase =
  | 'offer'
  | 'chooseFirst'
  | 'oracle'
  | 'influence'
  | 'assignment'
  | 'confrontation'
  | 'gameOver';

export interface OracleStep {
  player: PlayerId;
  movesLeft: number;
  /** POWER placed on each oracle this step (so RESET can undo it). */
  placed: number[];
}

export interface BattleResult {
  turn: number;
  attack: [number, number];
  winner: PlayerId | null;
  margin: number;
}

export interface GameState {
  rng: number;
  defs: CardCatalog;
  cards: Record<string, CardInstance>;
  players: [PlayerState, PlayerState];
  turn: number;
  active: PlayerId;
  phase: Phase;
  offers: [number | null, number | null];
  chooser: PlayerId | null;
  oracleStep: OracleStep | null;
  /** Who acts next in alternating phases. */
  priority: PlayerId;
  /** Passes in a row in the current alternating phase. */
  passes: number;
  /** Characters chosen for battle this turn. */
  assigned: string[];
  lastBattle: BattleResult | null;
  winner: PlayerId | 'draw' | null;
  log: string[];
}

// ---------------------------------------------------------------------------
// Actions
// ---------------------------------------------------------------------------

export type Action =
  | { type: 'offer'; player: PlayerId; amount: number }
  | { type: 'chooseFirst'; player: PlayerId; goFirst: boolean }
  | { type: 'distribute'; player: PlayerId; oracle: number }
  | { type: 'resetDistribution'; player: PlayerId }
  | { type: 'confirmDistribution'; player: PlayerId }
  | { type: 'meditate'; player: PlayerId; card: string }
  | { type: 'equip'; player: PlayerId; card: string; target: string }
  | { type: 'assign'; player: PlayerId; card: string }
  | { type: 'pass'; player: PlayerId };
