import { create } from 'zustand';

/** A box in whole pixels. */
export interface HoleBox {
  x: number;
  y: number;
  w: number;
  h: number;
}

/**
 * Where the board is on screen, while a unit fan is open. The board dims itself and lifts the real character over
 * its own dim (z-index), so the fan's dim only covers what's around the board: it leaves the board's box open.
 */
export const useFanHole = create<{ scene: HoleBox | null }>(() => ({ scene: null }));
