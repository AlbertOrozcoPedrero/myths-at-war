import { createContext } from 'react';
import type { HostInstance } from 'react-native';
import type { Box } from './measure';

/**
 * What the board's Skia effects canvas (`FxCanvas`) draws, asked for by the views that want it. Nothing
 * here imports Skia, so any component can use it before Skia has loaded (on the web it downloads first).
 *
 * - Emitters: things leaving a trail of embers (a card flying off an oracle).
 * - Bursts: one-off effects at a point on screen (the battle clash, a character meditating).
 *
 * Glows are not drawn here: each card draws its own (`Glow`), so it follows the card's animations.
 */

export interface Emitter {
  /**
   * Where it is on screen right now. The emitter works this out from its own animation: on phones,
   * measuring a view doesn't see animations run by the native driver.
   */
  where: () => Box | null;
  /** Which way it's going: embers trail behind (-1 up, 1 down). */
  dir: -1 | 1;
  /** The board half it's in (embers stay inside it). */
  clip: string | null;
}

export type Burst =
  | {
      kind: 'clash';
      /** Screen point of the impact. */
      x: number;
      y: number;
    }
  | {
      /** A character meditating: an effect around its card (screen box), in its mythology color. */
      kind: 'meditate';
      x: number;
      y: number;
      width: number;
      height: number;
      color: string;
      /** The card's face inside that box: its share of the size, and its lean (degrees; a tired card). */
      scale: number;
      tilt: number;
    }
  | {
      /**
       * A battle total blown apart like a planet hit head-on (screen point): glowing orbs in its mythology
       * color and shards of its badge fly out, mostly the way the hit pushes it (`toward`: -1 up, 1 down).
       */
      kind: 'shatter';
      x: number;
      y: number;
      /** The badge's size (px), so the debris starts on its rim. */
      radius: number;
      orbColor: string;
      shardColor: string;
      toward: -1 | 1;
      /** How big the blast is (1 = a whole army's total). */
      power: number;
    };

export const emitters = new Map<number, Emitter>();
export const clips = new Map<string, HostInstance>();
const bursts: Burst[] = [];

let nextKey = 0;
export const newKey = () => nextKey++;

type Listener = () => void;
const listeners = new Set<Listener>();
/** The canvas wakes up when something is added (it sleeps when there's nothing to draw). */
export function onFxChange(fn: Listener): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}
const changed = () => listeners.forEach((fn) => fn());

export function setEmitter(key: number, emitter: Emitter | null) {
  if (emitter) emitters.set(key, emitter);
  else emitters.delete(key);
  changed();
}

/** A board half's view (`ZoneStrip`; it never moves, so measuring it is safe). */
export function setClip(key: string, view: HostInstance | null) {
  if (view) clips.set(key, view);
  else clips.delete(key);
}

export function burst(b: Burst) {
  bursts.push(b);
  changed();
}

/** The bursts asked for since the last call. */
export function takeBursts(): Burst[] {
  return bursts.splice(0);
}

/** Which board half a view is in (set by `ZoneStrip`), so its effects stay inside it. */
export const ClipContext = createContext<string | null>(null);
