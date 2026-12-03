/**
 * The effect language: card abilities as data. Every card's ability is built
 * from these pieces; the engine never has card-specific code.
 *
 * An ability = when it can be used + costs (before ":") + effects (after ":").
 * Targets are either fixed (the card itself, its carrier), chosen by the
 * player from a filter, "all" cards matching a filter, or a card chosen
 * earlier in the same ability (a variable).
 */
import type { CardDef, EquipmentSlot, Mythology } from '../types';

/** Whose cards, seen from the player using the ability. */
export type Who = 'you' | 'enemy' | 'any';

/**
 * `oracle` = the face-up top card of an oracle; `oracleHidden` = a face-down top card;
 * `discard` = gods discard pile; `designDiscard` = design discard pile; `hand` = your hand.
 */
export type Zone = 'pantheon' | 'battlefield' | 'oracle' | 'oracleHidden' | 'discard' | 'designDiscard' | 'hand';

export interface CardFilter {
  who?: Who;
  /**
   * Where the card must be.
   * Default: the battlefield for CONFRONTATION abilities, otherwise the pantheon and battlefield.
   */
  zones?: Zone[];
  /** Default: characters. */
  kinds?: CardDef['kind'][];
  /** Has at least one of these traits. */
  traits?: string[];
  /** Has none of these traits. */
  withoutTraits?: string[];
  /** Has this exact name. */
  name?: string;
  mythology?: Mythology;
  /** The mythology of the chooser's pantheon ("a god of your mythology"). */
  yourMythology?: boolean;
  /** GOD or GODDESS. */
  god?: boolean;
  /** Not a GOD or GODDESS. */
  mortal?: boolean;
  tired?: boolean;
  /** Created by an effect. */
  token?: boolean;
  /** Has no equipment in this slot (so a weapon can be added). */
  freeSlot?: EquipmentSlot;
  /** Carries an equipment of this slot, or a summon. */
  carries?: EquipmentSlot | 'summon';
  /** Equipment: of this slot, or a summon. */
  slot?: EquipmentSlot | 'summon';
  /** Equipment attached to this card. */
  on?: Target;
  maxCost?: Amount;
  minCost?: number;
  /** Equipment: is (or isn't) a summon. */
  summon?: boolean;
  /** A different mythology from a card chosen earlier (Panathenaea). */
  otherMythologyThan?: string;
  /** Oracle tops of a player with at least as many oracles as you (Duat). */
  holderHasAsManyOracles?: boolean;
  /** Has at least this much POWER (used for costs). */
  minPower?: number;
  /** Has at most this much POWER. */
  powerAtMost?: Amount;
  /** MAX POWER is at most this (The Fall of Baldr: ≤ the margin). */
  maxMaxPower?: Amount;
  /** Has 0 POWER. */
  drained?: boolean;
  /** POWER on it is more than half its MAX POWER (Preparation). */
  moreThanHalfMax?: boolean;
  /** Compare MAX POWER with another card: lt = less, le = equal or less, eq = equal. */
  maxPowerVs?: { var: string; cmp: 'lt' | 'le' | 'eq' } | { ref: 'self' | 'carrier' | 'payer'; cmp: 'lt' | 'le' | 'eq' };
  /** Owned by another player but controlled by its holder. */
  stolen?: boolean;
  /** Was on the battlefield earlier this turn. */
  foughtThisTurn?: boolean;
  /** Not one of the cards chosen earlier under these names (or the card using the ability: 'self'). */
  not?: string[];
  /** Has at least one usable kind of ability (for copying). */
  hasAbility?: boolean;
}

export type Target =
  /** The card with the ability. */
  | { ref: 'self' }
  /** The character carrying this equipment or summon ("this character", "your summoner"). */
  | { ref: 'carrier' }
  /** The character that played this design card ("your character" on CONFRONTATION design cards). */
  | { ref: 'payer' }
  /** The opponent's pantheon card (Mictlan, Cthulhu). */
  | { ref: 'enemyPantheon' }
  /**
   * Chosen by a player. `as` names the choice so later steps can use it ("it").
   * `min`/`max` allow picking several cards (default exactly 1).
   * `by: 'opponent'` lets the opponent choose (Basan, Death of the Firstborn).
   */
  | { choose: CardFilter; prompt: string; as?: string; min?: number; max?: number; by?: 'opponent' }
  /** Every card matching the filter. */
  | { all: CardFilter }
  /** Cards chosen earlier in the same ability. */
  | { var: string };

/** Relative player. `each` = both players, each counting for themselves. */
export type PlayerRef = 'you' | 'opponent' | 'each';

/**
 * A number on a card, or one counted during play. Counting is from the point of
 * view of the player it applies to (with `each`, every player counts their own).
 */
export type Amount =
  | number
  | { count: CardFilter; max?: number }
  /** How many cards were chosen under a name. */
  | { countVar: string; max?: number }
  /** A stat of the first card of a target. */
  | { stat: 'power' | 'maxPower' | 'cost' | 'attack'; of: Target; max?: number; half?: boolean }
  /** POWER removed by the latest drain / removePower step of this ability. */
  | { removed: true; max?: number }
  /** A number chosen earlier with chooseNumber (`negate` for "-X"). */
  | { number: string; negate?: boolean }
  /** Oracles of the player. */
  | { oracles: true }
  /** Distinct traits among matching cards (Enlightenment). */
  | { distinctTraits: CardFilter; among: string[] }
  /** The difference between your count and the opponent's (never below 0). */
  | { lead: CardFilter };

/** What must be paid before the ":" of an ability. */
export type Cost =
  | { type: 'tire'; target: Target }
  | { type: 'removePower'; target: Target; amount: Amount }
  | { type: 'reserve'; amount: number }
  /** A choice made before the ":" that costs nothing by itself ("Choose your mortal in an oracle and …:"). */
  | { type: 'select'; target: Target }
  /** Destroy a card as a cost (Hachiman: "Destroy one of your mortals: …"). */
  | { type: 'destroy'; target: Target }
  /** Discard a card from your hand. */
  | { type: 'discard'; target: Target }
  /** Move a character to your pantheon as a cost (Mannaz, Gnomon). */
  | { type: 'moveToPantheon'; target: Target }
  /** Drain a card as a cost (Hathor, Ra); the POWER removed can be counted with { removed: true }. */
  | { type: 'drain'; target: Target }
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

/** A character created by an effect. It takes the creating card's mythology. */
export interface CharacterTokenSpec {
  key: string;
  name: string;
  attack: number;
  power: number;
  maxPower: number;
  traits?: string[];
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
  | { type: 'reserveEachTurn'; amount: number }
  /** Equipment: its carrier's printed abilities can't be used (Pulque). */
  | { type: 'silenceCarrier' }
  /** Characters with these traits can't be controlled by another player (Camelot). */
  | { type: 'uncontrollable'; traits: string[] };

/**
 * Rules that last for a while (this turn, until your next influence phase, …).
 * Each is stored in GameState.rules with the player who created it.
 */
export type RuleSpec =
  /** Nobody can meditate. */
  | { kind: 'noMeditate' }
  /** Meditating gives extra POWER. */
  | { kind: 'meditateBonus'; amount: number }
  /** Characters matching can't be destroyed. */
  | { kind: 'indestructible'; filter: CardFilter }
  /** Abilities of matching cards can't be used. `pantheon`: pantheon cards. */
  | { kind: 'noAbilities'; filter?: CardFilter; pantheon?: boolean }
  /** No player can gain POWER in their reserve during this phase. */
  | { kind: 'noReserveGain'; phase: 'influence' }
  /** Nobody can remove POWER from this rule's owner's reserve during this phase. */
  | { kind: 'reserveProtected'; phase: 'influence' }
  /** Revealed FESTIVAL events are discarded without effect. */
  | { kind: 'festivalsCancelled' }
  /** The next event revealed is discarded without resolving. */
  | { kind: 'nextEventCancelled' }
  /** Each time a player takes an action in this phase (anything except passing), they pay extra. */
  | { kind: 'actionTax'; phase: 'influence' | 'confrontation'; who: 'all' | 'opponent'; pay: 'reserve' | 'character' }
  /** Every POWER gain is at most 1. */
  | { kind: 'gainCap'; amount: number }
  /** No more cards or abilities that move characters to or from the battlefield. */
  | { kind: 'noBattlefieldMoves' }
  /** Matching characters (or one card) pay no POWER to be assigned. */
  | { kind: 'freeAssign'; filter?: CardFilter; card?: string }
  /** Your next equip this turn costs less. */
  | { kind: 'nextEquipDiscount'; amount: number }
  /** Couger: other players can't take control of your characters. */
  | { kind: 'uncontrollable' }
  /** Rise of Amun: your characters assigned this turn get +1 ATTACK and are destroyed after the battle. */
  | { kind: 'assignedBonus'; attack: number; destroyAfterBattle: boolean };

/** How long a rule or card-specific change lasts. */
export type Duration = 'turn' | 'untilYourNextInfluence' | 'permanent' | 'once';

/** What happens after the ":". */
export type Effect =
  | { type: 'gainReserve'; player: PlayerRef; amount: Amount }
  | { type: 'loseReserve'; player: PlayerRef; amount: Amount }
  | { type: 'addPower'; target: Target; amount: Amount }
  | { type: 'removePower'; target: Target; amount: Amount }
  /** Remove all POWER from a card (counted as removed). */
  | { type: 'drain'; target: Target }
  /** POWER goes up to MAX POWER. */
  | { type: 'fillPower'; target: Target }
  /** POWER above MAX POWER is removed (Yellow Sign). */
  | { type: 'trimPower'; target: Target }
  /** Move POWER between reserves and cards. */
  | { type: 'movePower'; from: 'yourReserve' | 'opponentReserve' | Target; to: 'yourReserve' | Target; amount: Amount }
  /** Give POWER one at a time: each pick adds 1 to a chosen card. */
  /** `remove`: take 1 POWER per pick instead (Rivers of Power), counted as removed. */
  | { type: 'distribute'; amount: Amount; target: Target; left?: number; remove?: boolean }
  /** Take all POWER from your characters and give it back one at a time (The Seven Scorpions). */
  | { type: 'redistribute'; filter: CardFilter }
  | { type: 'ready'; target: Target; resetUses?: boolean }
  | { type: 'tire'; target: Target }
  | { type: 'draw'; amount: Amount; player?: PlayerRef }
  /** Move a card from your hand to the design discard. */
  | { type: 'discard'; target: Target }
  /** Discard your whole hand, then draw that many minus `less`. */
  | { type: 'rehand'; less: number }
  /** Change ATTACK / MAX POWER / traits; until end of turn unless permanent. */
  | {
      type: 'modify';
      target: Target;
      attack?: Amount;
      maxPower?: Amount;
      /** Negative changes stop at 0 (Cuatepoztli, Pain and Life). */
      minZero?: boolean;
      addTraits?: string[];
      /** Remove every trait except these (Summoning the Tindalos). */
      clearTraitsExcept?: string[];
      permanent?: boolean;
      /** Until the start of the next turn: same as end of turn here (POWER is trimmed first). */
    }
  /** Remove ATTACK changes made by effects this turn: bonuses, penalties or both. */
  | { type: 'clearAttackChanges'; target: Target; which: 'bonuses' | 'penalties' | 'all' }
  /** Give one trait of a chosen card to the target, permanently (Gladiatorial Sacrifice). */
  | { type: 'copyTrait'; from: Target; target: Target }
  | { type: 'createEquipment'; token: TokenSpec; target: Target }
  /** Create characters in your pantheon, ready. */
  | { type: 'createCharacter'; token: CharacterTokenSpec; count?: Amount; destroyAtEndOfTurn?: boolean; destroyAfterBattle?: boolean }
  /** Look at the top card of your design deck; you may put it at the bottom. */
  | { type: 'peekDesignTop' }
  /** Look at the top card of your design deck; if it matches, reveal it and put it in your hand. */
  | { type: 'takeDesignTopIf'; filter: CardFilter }
  /** Find a card by name in your design deck and equip it on the target, paying its cost; then shuffle. */
  | { type: 'searchEquip'; name: string; target: Target }
  /** Move a card to its owner's pantheon (from an oracle, the battlefield or the discard, with 0 POWER from the discard). */
  | { type: 'moveToPantheon'; target: Target; payCost?: 'reserve' }
  /** Move a character from the pantheon (or your gods discard, with 0 POWER) to the battlefield. */
  | { type: 'moveToBattlefield'; target: Target; fightsAsReady?: boolean }
  /** Move another player's character to the battlefield; its owner picks the army it fights for this turn. */
  | { type: 'moveToBattlefieldOwnerPicksArmy'; target: Target }
  /** Return a card (equipment in play, or a card from the design discard) to its owner's hand. */
  | { type: 'returnToHand'; target: Target }
  /** Move an equipment to another character, ignoring its cost but following the equip rules. */
  | { type: 'moveEquipment'; equipment: Target; to: Target }
  /** Destroy: to the discard (tokens vanish); a character's equipment goes with it. */
  | { type: 'destroy'; target: Target }
  /** Destroy after this turn's battle resolves (Last Breath). */
  | { type: 'destroyAfterBattle'; target: Target }
  /** The card's abilities can be used again this turn. */
  | { type: 'resetUses'; target: Target }
  /** Can't be assigned to the battlefield this turn. */
  | { type: 'preventAssign'; target: Target }
  /** No card or ability can choose it this turn (The Cats of Ulthar). */
  | { type: 'untargetable'; target: Target }
  /** Its abilities (or one of them) don't work for a while (cancel / permanently remove). */
  | { type: 'silence'; target: Target; duration: Duration; oneAbility?: boolean }
  /** Cards with a name you pick from every card in the game don't work this turn (Yoni). */
  | { type: 'silenceName' }
  /** Add a lasting rule. */
  /** `target`: the rule is about that one card (Alhazred's Lamp's character). */
  | { type: 'rule'; rule: RuleSpec; duration: Duration; target?: Target }
  /** You become the active player for the rest of this turn. */
  | { type: 'becomeActive' }
  /** BATTLE actions: replace this turn's battle resolution. The battle winner applies it. */
  | { type: 'battleMode'; mode: BattleMode }
  /** Choose one of several labelled options; its effects happen. */
  | { type: 'choice'; prompt: string; labels: string[]; branches: Effect[][]; by?: 'opponent' }
  /** Choose a number from min to max; later steps use it as { number: into }. */
  | { type: 'chooseNumber'; prompt: string; min: number; max: Amount; into: string }
  /** Effects that only happen if a condition holds. */
  | { type: 'if'; test: Condition; then: Effect[]; else?: Effect[] }
  // ---- oracles ----
  /** Create a new oracle (face down) from cards (shuffled). */
  | { type: 'newOracle'; from: Target; each?: boolean }
  /** Split one of your oracles into two, as evenly as possible. */
  | { type: 'splitOracle'; target: Target }
  /** Discard all cards of an oracle (the target is its top card). */
  | { type: 'discardOracle'; target: Target }
  /** Discard a face-down top card of an oracle. */
  | { type: 'discardOracleTop'; target: Target }
  /** Look at an oracle's top card (only you see it); options for what to do with it. */
  | { type: 'peekOracle'; target: Target; discardEvent?: 'must' | 'may'; mayBottom?: boolean; resolveEventAsYours?: boolean }
  /** Reveal the face-down top card of an oracle (events resolve for their owner). */
  | { type: 'revealOracle'; target: Target }
  /** Put a card on top of an oracle of yours; the rest of that oracle is shuffled (Akhet). */
  | { type: 'searchOracle'; filter: CardFilter }
  /** Put a card from another player's discard under one of your oracles (Nut). */
  | { type: 'putUnderOracle'; card: Target; oracle: Target }
  /** Choose the order of one of your oracles (you put the cards back one at a time). */
  | { type: 'reorderOracle'; target: Target; order?: string[] }
  // ---- control and copy ----
  /** Take control of a card. */
  | { type: 'takeControl'; target: Target; until: 'permanent' | 'nextMove' }
  /** Equip one of your characters with an enemy's equipment (you control it). */
  | { type: 'stealEquipment'; equipment: Target; to: Target }
  /** The receiving card gains an ability of the chosen card until end of turn. */
  | { type: 'copyAbility'; from: Target; to: Target }
  /** The receiving card's MAX POWER becomes the chosen card's until end of turn. */
  | { type: 'copyMaxPower'; from: Target; to: Target }
  /** Use an ability of another player's card as if it were yours; that card pays its cost. */
  | { type: 'borrowAbility'; from: Target }
  /** One of a character's INFLUENCE abilities becomes a CONFRONTATION ability this turn. */
  | { type: 'swapTiming'; target: Target }
  /** Look at the opponent's hand. */
  | { type: 'lookAtHand' }
  /** Put a card from an oracle into its owner's discard (an event that resolved mid-ability). */
  | { type: 'discardCard'; target: Target }
  /** A basic move made after its extra costs are paid (meditate, equip, assign). */
  | { type: 'playerMove'; move: 'meditate' | 'equip' | 'assign'; card: string; target?: string };

export type Condition =
  /** The first card of the target matches the filter. */
  | { card: Target; filter: CardFilter }
  /** An amount is at least n. */
  | { amount: Amount; atLeast: number };

/**
 * Battle resolutions that replace the normal margin loss. The battle winner applies them.
 * destroyUpToMargin: destroy a loser's character in play with MAX POWER ≤ the margin.
 * winnerGainsMargin: gain POWER equal to the margin.
 * normal: the rulebook resolution (The Trojan Horse).
 * stealResource: take control of a loser's resource with cost ≤ the margin.
 * controlEnemy: take control of a loser's character with MAX POWER ≤ half the margin, permanently.
 * silencePantheon: permanently remove the ability of a pantheon.
 * apsu: move a God from your discard to your pantheon, or gain 4 POWER.
 */
export type BattleMode = 'destroyUpToMargin' | 'winnerGainsMargin' | 'normal' | 'stealResource' | 'controlEnemy' | 'silencePantheon' | 'apsu';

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
  /** Can be used while the card is in your gods discard (Bennu). */
  fromDiscard?: boolean;
  /** A character's CONFRONTATION ability that works from the pantheon (Loki, Sasuke). */
  fromPantheon?: boolean;
  /**
   * Design cards: who may play and pay for it. CONFRONTATION ones are paid by one of
   * your fighters, who is also "your character" ({ ref: 'payer' }). Default: any of your fighters.
   */
  payer?: CardFilter;
  /** Design cards: it moves characters to or from the battlefield (blocked by At the Mountains of Madness). */
  movesFighters?: boolean;
  /** Events: wait until every oracle is revealed ("After revealing your oracles…"). */
  afterReveal?: boolean;
  /** Not playable (no effect in a 1-vs-1 game). */
  unplayable?: boolean;
}
