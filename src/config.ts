/**
 * All tunable game values live here. Engine and UI code must read from this
 * file instead of hard-coding numbers.
 */
export const CONFIG = {
  /** Reaching this much POWER wins the game ("GOD OF GODS"). */
  winPower: 30,
  /** Number of face-down oracles each player's gods deck is dealt into. */
  oracleCount: 4,
} as const;

export type Config = typeof CONFIG;
