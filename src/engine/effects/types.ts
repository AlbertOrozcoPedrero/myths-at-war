/**
 * The effect language: card abilities as data. Every card's ability is built
 * from these pieces; the engine never has card-specific code.
 *
 * An ability = when it can be used + costs (before ":") + effects (after ":").
 * Targets are either fixed (the card itself, its carrier), chosen by the
 * player from a filter, "all" cards matching a filter, or a card chosen
 * earlier in the same ability (a variable).
 */
import type { CardDef, EquipmentSlot, Mythology, TurnPhase } from '../types';

/** Whose cards, seen from the player using the ability. */
export type Who = 'you' | 'enemy' | 'any';

/**
 * `oracle` = the face-up top card of an oracle; `oracleHidden` = a face-down top card;
 * `discard` = gods discard pile; `designDiscard` = design discard pile; `hand` = your hand;
 * `exile` = a player's exile; `news` = NEWS cards lying on oracles.
 */
export type Zone = 'pantheon' | 'battlefield' | 'oracle' | 'oracleHidden' | 'discard' | 'designDiscard' | 'hand' | 'exile' | 'news';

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
  /** Carries at least this many voodoo counters. */
  minCounters?: number;
  /** Compare STRENGTH with another card (Hreidmar: less STRENGTH than him). */
  attackVs?: { ref: 'self' | 'carrier' | 'payer'; cmp: 'lt' | 'le' | 'eq' };
  /** Carries fewer equipment than this card (Ninurta). */
  fewerEquipmentThan?: 'self';
  /** STRENGTH higher than MAX POWER (Flight of Adapa). */
  attackAboveMaxPower?: boolean;
  /** Oracle tops of the player who owns the card chosen earlier under this name (Ghoul). */
  ownerOf?: string;
  /** In the confrontation: on the battlefield (either side). */
  fighting?: boolean;
  /** Has a removed (permanently silenced) ability or trait (Ogham Script, Amrita). */
  hasRemoved?: boolean;
  /** Is a token created by an effect this game (Olympian Betrayal: "created characters"). */
  created?: boolean;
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
  /** Your pantheon card (Bow of Ses). */
  | { ref: 'yourPantheon' }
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
  | { lead: CardFilter }
  /** Distinct mythologies among matching cards (Hiawatha and Deganawidah); gray doesn't count. */
  | { distinctMythologies: CardFilter }
  /** Voodoo counters on the first card of a target. */
  | { counters: Target; negate?: boolean }
  /** Cards over the player's hand limit. */
  | { overHandLimit: true };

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
  | { type: 'split'; amount: number; picks?: string[] }
  /**
   * The Creation of Man: a CONFRONTATION action's printed cost, which its player may pay from the reserve instead.
   * `inner` is the normal cost (the payer's POWER, or the ENVIRONMENT split); `from` is set once the player has chosen.
   */
  | { type: 'orReserve'; amount: number; inner: Cost; from?: 'fighter' | 'reserve' };

/** A card created by an effect (tokens vanish when destroyed). */
export interface TokenSpec {
  key: string;
  name: string;
  kind: 'equipment';
  slot: EquipmentSlot;
  attack: number;
  maxPower: number;
  traits?: string[];
  statics?: StaticAbility[];
}

/** A character created by an effect. It takes the creating card's mythology. */
export interface CharacterTokenSpec {
  key: string;
  name: string;
  attack: number;
  power: number;
  maxPower: number;
  traits?: string[];
  /** Printed cost (default 0). */
  cost?: number;
}

/**
 * Always-on abilities. They work while the card is in play (pantheon, battlefield,
 * attached to a character) or, for a pantheon card, all game.
 */
export type StaticAbility =
  /** Equipment: the carrier has these traits. */
  | { type: 'grantTraits'; traits: string[] }
  /** Your characters in play matching the filter get these changes. */
  | { type: 'aura'; traits?: string[]; god?: boolean; attack?: number; maxPower?: number; carriesSummon?: boolean }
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
  /** 0 STRENGTH while it is the only fighter in its army. */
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
  /** Characters with these traits (or all, with no traits) can't be controlled by another player (Camelot, Diwali). */
  | { type: 'uncontrollable'; traits?: string[] }
  /** More weapons than one (Artemis: 2, Kali: 8). */
  | { type: 'weaponSlots'; amount: number }
  /** Enters play tired (Franky). */
  | { type: 'entersTired' }
  /** Can't meditate (Enkidu). */
  | { type: 'noMeditate' }
  /** Can't be assigned to the battlefield (Hunahpu). */
  | { type: 'cannotAssign' }
  /** Equipment: destroyed when its carrier's player wins a confrontation (voodoo counter). */
  | { type: 'destroyOnWin' }
  /** Equipment: other players' actions can't remove POWER from the carrier (Shield of Perseus). */
  | { type: 'protectCarrier' }
  /** Equipment: the carrier's other equipment can't be tired or destroyed (Shield). */
  | { type: 'shieldOthers' }
  /** Equipment: its abilities only work while the carrier is in the pantheon (Javelin). */
  | { type: 'onlyFromPantheon' }
  /** Equipment: the carrier can use its abilities while tired (Amulet of Brokkr). */
  | { type: 'carrierUsesTired' }
  /** Your characters matching the filter can't be destroyed (Death of Madhu and Kaitabha). */
  | { type: 'indestructibleAura'; filter: CardFilter }
  /** Pantheon abilities have an extra cost of POWER from the player's reserve (Izanami's Curse). */
  | { type: 'pantheonAbilityTax'; amount: number }
  /** Gain POWER once a turn after putting a GOD, a mortal, a weapon and a summon into play (Ishtar's Healing). */
  | { type: 'fourKinds'; amount: number }
  /** Hand limit change (Prajapati). */
  | { type: 'handLimit'; amount: number }
  /** NEWS: resources and characters in this oracle cost more (Cerberus's Watch). */
  | { type: 'oracleCost'; amount: number }
  /** NEWS: events revealed in this oracle are discarded without effect (Kelpie Sighting). */
  | { type: 'oracleCancelsEvents' }
  /** NEWS: characters entering play from this oracle get a voodoo counter (Yoruba Tradition). */
  | { type: 'oracleVoodoo' }
  /** Garou: +STRENGTH while the starting player doesn't control it. */
  | { type: 'attackUnlessActive'; amount: number }
  /** Equipment: only characters like this can carry it (Linga: mortals; Tomahawk: WARRIORs). */
  | { type: 'equipRestriction'; traits?: string[]; mortal?: boolean }
  /** Equipment: its carrier can't be destroyed (Cloak of Light). */
  | { type: 'carrierIndestructible' }
  /** Pantheon: your characters can meditate in CONFRONTATION too (Loka). */
  | { type: 'meditateInConfrontation' }
  /** PORTAL: its owner's characters in play belong to its owner's mythology (Holi). */
  | { type: 'ownMythology' }
  /** PORTAL: its owner may pay CONFRONTATION actions from the reserve (The Creation of Man). */
  | { type: 'confrontationFromReserve' };

/**
 * Rules that last for a while (this turn, until your next influence phase, …).
 * Each is stored in GameState.rules with the player who created it.
 */
export type RuleSpec =
  /** Nobody can meditate (`card`: only that character, Etana and the Eagle). */
  | { kind: 'noMeditate'; card?: string }
  /** The card can't gain POWER (Votive Axe). */
  | { kind: 'noGain'; card?: string }
  /** This owner's equipment with one of these traits costs less to equip, every time this turn (Nidavellir). */
  | { kind: 'equipDiscount'; amount: number; traits: string[] }
  /** If this owner wins this turn's confrontation, they gain half the margin (rounded down) (Brigid). */
  | { kind: 'winHalfMargin' }
  /**
   * This owner's next INFLUENCE action is paid from the card's POWER instead of the reserve; an action that costs
   * nothing uses it up anyway (Ritual Dagger, the user's ruling 2026-12-10).
   */
  | { kind: 'payNextFromCard'; card?: string; spent?: number }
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
  /** The next event revealed is discarded without resolving (`opponent`: only an event of the rule owner's opponent, Apophis). */
  | { kind: 'nextEventCancelled'; opponent?: boolean }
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
  /** Rise of Amun: your characters assigned this turn get +1 STRENGTH and are destroyed after the battle. */
  | { kind: 'assignedBonus'; attack: number; destroyAfterBattle: boolean }
  /** Assigning matching characters costs more (or less). `foreign`: only characters of another mythology than their controller's pantheon. */
  | { kind: 'assignCost'; amount: number; filter?: CardFilter; foreign?: boolean }
  /**
   * The next `count` characters assigned (by anyone, or only this rule's owner with `own`) cost more or less.
   * `after`: it only starts once that card is assigned (Kawataro).
   */
  | { kind: 'nextAssignCost'; amount: number; count: number; filter?: CardFilter; own?: boolean; after?: string }
  /** Characters can't be assigned while their controller's reserve is below this (Peace Pipe Rite). */
  | { kind: 'assignNeedsReserve'; amount: number }
  /** Change to the margin of victory (Apkallu, Tristan). */
  | { kind: 'marginDelta'; amount: number }
  /** The next confrontation's winner gains distribution moves for good (Gros-Bon-Ange). */
  | { kind: 'winnerGainsMoves'; amount: number }
  /** Extra distribution moves this turn. */
  | { kind: 'moves'; amount: number }
  /** Abilities of these kinds of cards are CONFRONTATION abilities instead of INFLUENCE (Beltane, Lunar Calendar). */
  | { kind: 'swapKinds'; kinds: ('resource' | 'equipment')[] }
  /** Only meditating characters can gain POWER (Libations). */
  | { kind: 'gainOnlyMeditating' }
  /** The abilities of this owner's mortals can be used one more time (Hammurabi). */
  | { kind: 'extraUse'; mortal: boolean }
  /** The opponent's next action that targets characters must target this card (Gajendra). */
  | { kind: 'mustTarget'; card?: string }
  /** At the start of next turn every oracle is revealed; `discardEvents` discards revealed events without effect. */
  | { kind: 'revealAllNextTurn'; discardEvents: boolean }
  /** Confrontation actions also cost a discard (Transformation Into Gros-Bon-Ange). */
  | { kind: 'discardTax'; phase: 'confrontation' }
  /** Actions that target this card cost more: the player choosing it pays from their reserve (Djakou). */
  | { kind: 'targetTax'; amount: number; card?: string }
  /** Tire this card at the end of the influence phase (Denial of Will). */
  | { kind: 'tireAtEndOfInfluence'; card?: string }
  /** This turn, other characters' abilities can't choose the card (Akupara). Design cards, resources and equipment still can. */
  | { kind: 'shieldFromCharacters'; card?: string }
  /** This turn, the card can use its abilities while tired (Amulet of Brokkr). */
  | { kind: 'usesTired'; card?: string }
  /** Whoever wins this turn's confrontation draws, gains, and makes the loser lose reserve (Rudra's Attack, Fomorian Tyranny). */
  | { kind: 'winnerGets'; draw?: number; gain?: number; loserLoses?: number }
  /** Each player may take at most `left[player]` more actions in this phase; passing doesn't count (Lahamu and Lahmu). */
  | { kind: 'actionCap'; phase: 'influence' | 'confrontation'; left: [number, number] }
  /** Assigning this card costs more or less (Sword of the Moon). */
  | { kind: 'cardAssignCost'; amount: number; card?: string };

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
  /** Change STRENGTH / MAX POWER / traits; until end of turn unless permanent. */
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
      /** Until your next INFLUENCE phase (Loka). */
      untilYourNextInfluence?: boolean;
      /** Until the start of the next turn: same as end of turn here (POWER is trimmed first). */
    }
  /** Remove STRENGTH changes made by effects this turn: bonuses, penalties or both. */
  | { type: 'clearAttackChanges'; target: Target; which: 'bonuses' | 'penalties' | 'all' }
  /** Give one trait of a chosen card to the target, permanently (Gladiatorial Sacrifice). */
  | { type: 'copyTrait'; from: Target; target: Target }
  | { type: 'createEquipment'; token: TokenSpec; target: Target }
  /** Create characters in your pantheon, ready. */
  | { type: 'createCharacter'; token: CharacterTokenSpec; count?: Amount; destroyAtEndOfTurn?: boolean; destroyAfterBattle?: boolean; onBattlefield?: boolean; as?: string }
  /** Look at the top card of a design deck (yours unless `player`); you may put it at the bottom. */
  | { type: 'peekDesignTop'; player?: 'you' | 'opponent' }
  /** Look at the top `amount` cards of a design deck and put them back in any order (Agastya). */
  | { type: 'reorderDesignTop'; amount: number; player?: 'you' | 'opponent'; cards?: string[]; order?: string[] }
  /** Look at the top card of your design deck; if it matches, reveal it and put it in your hand. */
  | { type: 'takeDesignTopIf'; filter: CardFilter }
  /** Look at the top `amount` cards of your design deck, draw one; the others stay on top (Red Fort of Agra). */
  | { type: 'pickFromDesignTop'; amount: number }
  /** Look at the top card of a player's design deck; if it's one of these kinds, discard it (The Turtle's Back). */
  | { type: 'discardDesignTopIf'; player: 'you' | 'opponent'; kinds: CardDef['kind'][] }
  /** Search your design deck for a matching card, put it in your hand, then shuffle (Maneki Neko). */
  | { type: 'searchDesignToHand'; filter: CardFilter }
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
  /** Destroy at the end of this turn (Ecstasy); `ifAssigned`: only if it went to the battlefield this turn (Sale of the Soul). */
  | { type: 'destroyAtEndOfTurn'; target: Target; ifAssigned?: boolean }
  /** Destroy it if it returns to the pantheon this turn (Tower of Babel). */
  | { type: 'destroyIfReturns'; target: Target }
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
  /** Shuffle every card left in your oracles and deal them face down into this many new oracles, left to right (Pandora's Box). */
  | { type: 'rebuildOracles'; count: number }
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
  | { type: 'takeControl'; target: Target; until: 'permanent' | 'nextMove' | 'confrontation'; noDestroy?: boolean }
  /** Equip one of your characters with an enemy's equipment (you control it). */
  | { type: 'stealEquipment'; equipment: Target; to: Target }
  /** The receiving card gains an ability of the chosen card until end of turn. */
  | { type: 'copyAbility'; from: Target; to: Target }
  /** The receiving card's MAX POWER becomes the chosen card's until end of turn. */
  | { type: 'copyMaxPower'; from: Target; to: Target }
  /** Use an ability of another player's card as if it were yours; that card pays its cost. */
  | { type: 'borrowAbility'; from: Target; timing?: AbilityTiming; ownUse?: boolean }
  /** One of a character's INFLUENCE abilities becomes a CONFRONTATION ability this turn. */
  | { type: 'swapTiming'; target: Target; permanent?: boolean }
  /** Look at the opponent's hand. */
  | { type: 'lookAtHand' }
  /** Put a card from an oracle into its owner's discard (an event that resolved mid-ability). */
  | { type: 'discardCard'; target: Target }
  /** A basic move made after its extra costs are paid (meditate, equip, assign). */
  | { type: 'playerMove'; move: 'meditate' | 'equip' | 'assign'; card: string; target?: string }
  // ---- ERA II ----
  /** Move cards (from a discard, or a character in play) into an exile: yours, or the card owner's. */
  | { type: 'exile'; target: Target; to: 'you' | 'owner' }
  /** Put voodoo counters on characters. */
  | { type: 'voodoo'; target: Target; amount: Amount }
  /** PORTAL: this design card stays in your pantheon for good. */
  | { type: 'putIntoPlay' }
  /** NEWS: put this design card on an oracle for good (the target is that oracle's top card). */
  | { type: 'putOnOracle'; oracle: Target }
  /** Each player in turn (you first) does these effects as if they used them. */
  | { type: 'eachPlayer'; effects: Effect[] }
  /** A player discards cards of their choice from their hand. */
  | { type: 'discardChosen'; player: PlayerRef; amount: Amount }
  /** Swap two numbers of a card (Brokkr's Forge, The Hunter). Until end of turn. */
  | { type: 'swapStats'; target: Target; stats: ['attack', 'maxPower' | 'cost']; permanent?: boolean }
  /** Copy another card's STRENGTH until end of turn (Wendigo). */
  | { type: 'copyAttack'; from: Target; to: Target }
  /** Take one trait away from a card (you pick which). */
  | { type: 'removeTrait'; target: Target; permanent?: boolean }
  /** Give back removed abilities and traits (Amrita, Bow of Ses). */
  | { type: 'restore'; target: Target }
  /** Use a removed ability of one of your cards (Ogham Script). */
  | { type: 'useRemovedAbility'; from: Target }
  /** A character becomes an exact copy of another card until end of turn (Soul Transfer). */
  | { type: 'becomeCopy'; target: Target; from: Target }
  /** Change a card's mythology to another one in the game, until end of turn. */
  | { type: 'changeMythology'; target: Target }
  /** Equip an equipment from your hand or design discard on a character (paying its cost unless `free`). */
  | { type: 'equipFrom'; equipment: Target; to: Target; free?: boolean }
  /** Change distribution moves (transfers): this turn, or for good. */
  | { type: 'transfers'; player: PlayerRef; amount: number; permanent: boolean }
  /** Raise the GOD OF GODS reserve for good. */
  | { type: 'raiseWinPower'; amount: number }
  /**
   * Move a phase before or after another: this turn (only if the moved phase hasn't been played yet) or next turn.
   * CONFRONTATION means Assignment + Confrontation together.
   */
  | { type: 'phaseOrder'; move: TurnPhase; before?: TurnPhase; after?: TurnPhase; when: 'thisTurn' | 'nextTurn' }
  /** Lists of cards for this turn: STRENGTH counts while drained, STRENGTH doesn't count, won't ready, can't be readied, stays fighting. */
  | { type: 'mark'; target: Target; as: 'drainedFighter' | 'noAttack' | 'noReady' | 'cantReady' | 'stayOnBattlefield' }
  /* cantReady: can't be readied until next turn's Reorganization (Call of the Zombie). */
  /** Turn an oracle's top card face down (Brahma). */
  | { type: 'hideOracle'; target: Target }
  /** Put the bottom card of an oracle on top (Ahmose); the target is that oracle's top card. */
  | { type: 'bottomToTop'; target: Target }
  /** The next actions of this player come in a row (Voyage of Brendan). */
  | { type: 'extraActions'; amount: number };

export type Condition =
  /** The first card of the target matches the filter. */
  | { card: Target; filter: CardFilter }
  /** An amount is at least / at most n. */
  | { amount: Amount; atLeast?: number; atMost?: number }
  /** This ability's player won the last confrontation (Brigid: "if you win the confrontation"). */
  | { wonBattle: true };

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
  /** Can only be used or played while this holds (Vanaras, Pandora's Box). */
  requires?: Condition;
}
