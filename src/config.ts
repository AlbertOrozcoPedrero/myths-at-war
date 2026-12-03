/**
 * All tunable game values live here. Engine and UI code must read from this
 * file instead of hard-coding numbers. See docs/game-mechanics.md.
 */
export const CONFIG = {
  /** Deck building (§2). */
  deck: {
    godsDeckSize: 20,
    designDeckSize: 30,
    maxCopies: 2,
    maxUniqueCopies: 1,
    /** Cards must come from this many consecutive ERAS. */
    consecutiveEras: 2,
  },

  /** Setup (§3). */
  setup: {
    oracleCount: 4,
    openingHandSize: 5,
    /** Secret POWER offer to decide who starts; added to the opponent's reserve. */
    offerMin: 1,
    offerMax: 4,
    /** Whether the offer also comes out of the offering player's own reserve. */
    offerPaidFromReserve: false,
  },

  /**
   * Distribution MOVES per turn (§4 phase 1). Index = turn number - 1;
   * turns past the end of the list use the last entry.
   */
  distributionMoves: [
    { active: 1, other: 2 },
    { active: 3, other: 4 },
    { active: 5, other: 5 },
  ],

  /** POWER a foreign character loses when it enters the pantheon. */
  foreignPenalty: 1,

  /** Influence (§4 phase 2). */
  meditatePower: 2,
  /** Consecutive passes that end an alternating phase. */
  passesToEndPhase: 2,

  /** POWER a character pays to move to the battlefield (§4 phase 3). */
  assignmentCost: 1,

  /** A tired fighter's ATTACK is divided by this, rounded down (§4 phase 5). */
  tiredAttackDivisor: 2,

  /** Design cards each player draws during reorganization. */
  drawPerTurn: 1,

  /** Reserve POWER that wins the game during reorganization ("GOD OF GODS"). */
  winPower: 30,

  /** Board layout (docs/portrait-layout.md). Sizes are in density-independent pixels. */
  ui: {
    /** Card height ÷ width. */
    cardAspect: 1.4,
    /** A choice with more options than this shows a searchable list (Yoni names a card). */
    maxInlineOptions: 6,
    gridGap: 6,
    /** Fit rule: accept cards this fraction of the largest possible size to get fewer rows. */
    fewerRowsTolerance: 0.85,
    /** Largest card width per scene, so a few cards don't become huge. */
    maxCardWidth: { oracles: 88, pantheon: 76, battle: 88 },
    /** Minimum card width for each detail level (below medium = small). */
    detailMinWidth: { large: 60, medium: 38 },
    /** Fixed so the scene above never changes size between phases. */
    handShelfHeight: 52,
    /** Pause before each bot move, so you can follow what it does. */
    botDelayMs: 650,
    /** How long an error message stays on screen. */
    toastMs: 2200,
  },
} as const;

export type Config = typeof CONFIG;

/** Distribution moves for a player on a given turn (1-based). */
export function movesForTurn(turn: number, isActive: boolean): number {
  const table = CONFIG.distributionMoves;
  const row = table[Math.min(Math.max(turn, 1), table.length) - 1];
  return isActive ? row.active : row.other;
}
