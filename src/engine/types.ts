import type { AbilityDef, BattleMode, Duration, Effect, Cost, RuleSpec, StaticAbility } from './effects/types';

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
  | 'hindu'
  | 'sumerian'
  | 'native'
  | 'voodoo'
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
  /** Permanent internal id (e.g. `odin`): what decks, abilities and art use. Never changes. */
  id: string;
  /** Catalog code (e.g. NC0001): renumbered when cards are added, so only for showing. Test cards have none. */
  code?: string;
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
  /**
   * Structured, playable abilities, aligned with `abilities` (same index).
   * null = that printed ability isn't implemented yet.
   */
  effects?: (AbilityDef | null)[];
  /** Always-on abilities. */
  statics?: StaticAbility[];
  /** Created by an effect; vanishes when destroyed. */
  token?: boolean;
  /**
   * "Costs X POWER less for …": for equipment, when the carrier has this name
   * or trait; for characters and resources, when the owner's pantheon has this name.
   */
  discount?: { amount: number; name?: string; trait?: string };
  /** Extra printed details, for the collection and card view. */
  info?: CardInfo;
  /**
   * Printed, but its abilities aren't written as data yet: shown in the
   * collection, kept out of the deck builder and illegal in decks.
   */
  unplayable?: boolean;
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
  /** Change to the carrier's STRENGTH. */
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
  /** NEWS design cards put on this oracle for good (Kelpie Sighting). */
  news?: string[];
}

export interface PlayerState {
  pantheonCard: string;
  /** Instance id of the pantheon card (it has an ability). */
  pantheonId: string;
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
  /** Exiled cards (destierro): out of the game unless a card brings them back. May hold other players' cards. */
  exile?: string[];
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
  /** Next oracle to reveal (revealing can stop for an event's choice). */
  revealNext: number;
  /** Events waiting for "after revealing your oracles". */
  afterReveal: string[];
  /** This turn's oracle discard is used. */
  discardUsed?: boolean;
}

export interface BattleResult {
  turn: number;
  attack: [number, number];
  winner: PlayerId | null;
  margin: number;
}

/** A temporary or permanent change to a card's numbers or traits. */
export interface Modifier {
  card: string;
  attack?: number;
  maxPower?: number;
  addTraits?: string[];
  /** Every printed trait except these is gone while this lasts. */
  onlyTraits?: string[];
  /** Traits taken away while this lasts (Queimada). */
  removeTraits?: string[];
  /** Change to the card's cost (The Hunter). */
  cost?: number;
  /** The card counts as this mythology while this lasts (Transformation). */
  mythology?: Mythology;
  permanent?: boolean;
  /** Lasts until its creator's next INFLUENCE phase: the turn it was made (Loka). */
  nextInfluence?: number;
}

/** A lasting rule in play (see RuleSpec), with who made it and when. */
export interface ActiveRule {
  rule: RuleSpec;
  owner: PlayerId;
  turn: number;
  until: Duration;
}

/** One step of an ability being resolved. */
export type ResolveStep =
  | { kind: 'cost'; cost: Cost }
  /** `source`/`controller` override the ability's own (an event revealed mid-ability, a borrowed ability). */
  | { kind: 'effect'; effect: Effect; source?: string; controller?: PlayerId };

/** An ability in the middle of resolving (it may be waiting for a choice). */
export interface Resolving {
  controller: PlayerId;
  source: string;
  ability: number;
  /** Cost and effect steps still to do. */
  steps: ResolveStep[];
  /** True while choosing cost targets: nothing is paid yet, so it can be cancelled. */
  choosingCosts: boolean;
  /** Choices made so far, by name. */
  vars: Record<string, string[]>;
  /** Numbers recorded so far (chosen numbers, POWER removed). */
  nums: Record<string, number>;
  /**
   * What happens when it finishes: in alternating phases play passes to the other player;
   * `reveal` continues revealing oracles; `battle` finishes the battle; `handLimit` goes on with the reorganization.
   */
  then: 'alternate' | 'reveal' | 'battle' | 'handLimit';
  /** Gajendra: this action's character targets must include this card. */
  mustTarget?: string;
  /**
   * The game as it was before this move (JSON, without `defs`), so the player can still cancel it while choosing its
   * targets, after its costs are paid. Only for a player's own move (an action or a played card).
   */
  undo?: string;
  /** Hand, decks, oracles and the random seed at the start: once any of these change, something hidden came out. */
  hidden?: string;
  /** Set once the move can't be taken back (something hidden came out, or the opponent made a choice). */
  locked?: boolean;
}

/** A choice the engine is waiting for. */
export interface PendingChoice {
  player: PlayerId;
  source: string;
  prompt: string;
  /** Pick cards: the valid card ids. */
  options?: string[];
  min?: number;
  max?: number;
  /** Pick one labeled option instead of cards. */
  labels?: string[];
  /** Cards only the choosing player may see (e.g. the top of their deck). */
  reveal?: string[];
  cancellable: boolean;
  /** Where the answer goes: a variable name, or a special handler. */
  into: string;
}

/** A card named in a log line: its instance and its definition when the line was written. */
export interface LogCard {
  id: string;
  def: string;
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
  /**
   * Fast assign (a game option, the user's design 2026-12-11): in ASSIGNMENT both players assign at the same time,
   * as many as they like, without taking turns; each passes once when done, and the fighters are revealed (move to
   * the battlefield) when both have. Neither sees the other's picks before that.
   */
  fastAssign?: boolean;
  /** Fast assign: who has passed (is done assigning) this phase. */
  assignDone?: PlayerId[];
  lastBattle: BattleResult | null;
  winner: PlayerId | 'draw' | null;
  log: string[];
  /** The cards each log line names, lined up with `log` (write both with `note()`). */
  logCards?: LogCard[][];
  /** Ability uses this turn, by "cardId:abilityIndex". */
  used: Record<string, number>;
  modifiers: Modifier[];
  /**
   * A character's own STRENGTH and MAX POWER (printed + effects) just before it left play, kept until the end of the
   * turn, so a card that compares with it afterwards (Death of the Firstborn, destroying it as a cost) still sees them.
   */
  lastKnown?: Record<string, { attack: number; maxPower: number }>;
  resolving: Resolving | null;
  pending: PendingChoice | null;
  /** Counter for ids of created cards (tokens). */
  nextId: number;
  /** Cards destroyed at the end of this turn (e.g. Aosaginobi's character). */
  endOfTurnDestroy: string[];
  /** Cards destroyed right after this turn's battle (Last Breath). */
  afterBattleDestroy: string[];
  /** Destroyed at the end of this turn if they went to the battlefield (Sale of the Soul). */
  destroyIfAssigned?: string[];
  /** Destroyed if they return to the pantheon this turn (Tower of Babel). */
  destroyIfReturns?: string[];
  /** Characters that can't be assigned to battle this turn (Obstacles). */
  cantAssign: string[];
  /** A BATTLE action replacing this turn's resolution (the last one played wins). */
  battleMode: { mode: BattleMode; card: string } | null;
  /** Characters that were on the battlefield this turn. */
  fought: string[];
  /** Lasting rules (no meditating, cancelled festivals…). */
  rules: ActiveRule[];
  /** Cards (or every card with a name) whose abilities don't work. */
  /** Cancelled abilities. With `index`, only that one ability of the card (Wicker Man); statics are never cancelled that way. */
  silenced: { card?: string; name?: string; index?: number; permanent: boolean }[];
  /** Characters no card or ability can choose this turn. */
  untargetable: string[];
  /** Tired fighters whose STRENGTH counts as if ready this turn. */
  readyFighters: string[];
  /** Abilities copied this turn: the card can use ability index 100+i, which is `from`'s ability `index`. */
  gained: { card: string; from: string; index: number }[];
  /** Characters whose INFLUENCE abilities are CONFRONTATION abilities this turn. */
  timingSwaps: string[];
  /** Cards whose INFLUENCE abilities are CONFRONTATION abilities for good (Lilith's Deception). */
  permanentTimingSwaps?: string[];
  /** Characters fighting for (or controlled by) another player for a while. */
  borrowed: {
    card: string;
    owner: PlayerId;
    by: PlayerId;
    /** `confrontation`: given back right after the battle (Papa Legba's House). */
    until: 'nextMove' | 'turn' | 'confrontation';
    /** Where it goes back to. */
    zone: 'pantheon' | 'battlefield';
    /** Puk: the move count when control was taken; the next move gives it back. */
    move: number;
    /** Freya's Spell: the player who took it can't destroy it. */
    noDestroy?: boolean;
  }[];
  /** Moves made this game (cards, abilities, meditating, equipping, assigning). */
  moveCount: number;

  // ---- ERA II mechanics (optional so older saved states still load) ----
  /** Permanent change to each player's distribution moves (transfers): Boils and Sores, Gros-Bon-Ange. */
  extraMoves?: [number, number];
  /** Added to the GOD OF GODS reserve for good (Tactical Advantage). */
  winPowerBonus?: number;
  /** This turn's phases, in order (World Renewal and Ganesha change it). */
  turnOrder?: TurnPhase[];
  /** The phase order for next turn, if a card changed it (Ganesha). */
  nextTurnOrder?: TurnPhase[];
  /** How many reorganizations have been played this game (the board shows one when it goes up). */
  reorganizations?: number;
  /** The phase of the turn order being played now (the engine's `phase` can differ, e.g. during reorganization). */
  turnStep?: TurnPhase;
  /** What each assigned character pays to move to the battlefield, decided when it was assigned. */
  assignCosts?: Record<string, number>;
  /** Fighters whose STRENGTH counts even with 0 POWER this turn (Adlivun, Walking Bear). */
  drainedFighters?: string[];
  /** Fighters whose STRENGTH doesn't count in this battle (Oisin's Curse). */
  noAttack?: string[];
  /** Cards that don't ready at the next reorganization (Knight of Cornwall, Shaman's Visions). */
  noReady?: string[];
  /** Cards that can't be readied (by effects or Reorganization) until the Reorganization of the given turn (Call of the Zombie). */
  cantReadyUntil?: Record<string, number>;
  /** Characters that stay on the battlefield at the next reorganization (Esharra, Sharur). */
  stayOnBattlefield?: string[];
  /** Characters that meditated this turn (Libations). */
  meditated?: string[];
  /** Cards that are a copy of another card this turn (Soul Transfer): their printed card id. */
  copies?: { card: string; defId: string }[];
  /** What each player put into play this turn (Ishtar's Healing). */
  putIntoPlay?: [string[], string[]];
  /** Extra actions in a row for a player before play passes (Voyage of Brendan). */
  extraActions?: { player: PlayerId; left: number } | null;
}

/**
 * The phases a turn is made of, in their usual order. Assignment is the first part of
 * Confrontation (a card that moves CONFRONTATION moves both). The End of turn always comes last
 * and is not a phase: cards can't move it.
 */
export type TurnPhase = 'oracle' | 'influence' | 'assignment' | 'confrontation' | 'reorganization';

// ---------------------------------------------------------------------------
// Actions
// ---------------------------------------------------------------------------

export type Action =
  | { type: 'offer'; player: PlayerId; amount: number }
  | { type: 'chooseFirst'; player: PlayerId; goFirst: boolean }
  | { type: 'distribute'; player: PlayerId; oracle: number }
  | { type: 'resetDistribution'; player: PlayerId }
  | { type: 'confirmDistribution'; player: PlayerId }
  /** Once a turn, before moving any POWER: send a face-up oracle card with no POWER on it to your gods discard. */
  | { type: 'discardOracle'; player: PlayerId; card: string }
  | { type: 'meditate'; player: PlayerId; card: string }
  | { type: 'equip'; player: PlayerId; card: string; target: string }
  | { type: 'assign'; player: PlayerId; card: string }
  | { type: 'pass'; player: PlayerId }
  | { type: 'useAbility'; player: PlayerId; card: string; ability: number }
  /** Play a design card (kind "action") from your hand. */
  | { type: 'playCard'; player: PlayerId; card: string }
  | { type: 'choose'; player: PlayerId; cards: string[] }
  | { type: 'chooseOption'; player: PlayerId; option: number }
  | { type: 'cancel'; player: PlayerId };
