import { Animated, Easing, Platform, type HostInstance } from 'react-native';
import { CONFIG } from '../../config';
import type { PlayerId } from '../../engine';

const native = Platform.OS !== 'web';

/**
 * The battle's impact, asked for by the battle show (`TurnEndShow`) and shown by other parts of the
 * board: a board half shaking (`ZoneStrip` reads `shakes`), and a reserve changing (the bars listen with
 * `onReserveHit`).
 */

/** How far each board half is shaken (0..1 through the shake). */
export const shakes = { top: new Animated.Value(0), bottom: new Animated.Value(0) };

/** Shakes one board half: a few quick jolts sideways that settle. */
export function shake(half: 'top' | 'bottom') {
  const v = shakes[half];
  v.setValue(0);
  Animated.timing(v, { toValue: 1, duration: CONFIG.ui.clashShakeMs, easing: Easing.linear, useNativeDriver: native }).start();
}

/** The sideways offset through a shake (px). */
export const shakeX = (v: Animated.Value) =>
  v.interpolate({ inputRange: [0, 0.1, 0.25, 0.4, 0.55, 0.7, 0.85, 1], outputRange: [0, -1, 0.85, -0.6, 0.45, -0.25, 0.1, 0].map((k) => k * CONFIG.ui.clashShakePx) });

type ReserveListener = (player: PlayerId, delta: number) => void;
const listeners = new Set<ReserveListener>();

/** A player's reserve changes by `delta` at the battle's impact (the bars show it floating off the number). */
export function hitReserve(player: PlayerId, delta: number) {
  listeners.forEach((fn) => fn(player, delta));
}

const reserveViews: (HostInstance | null)[] = [null, null];

/** The bars register their reserve numbers, so the battle can fly the margin to them. */
export function registerReserve(player: PlayerId, view: HostInstance | null) {
  reserveViews[player] = view;
}

/** Where a player's reserve number is on screen (null when it isn't shown). */
export function measureReserve(player: PlayerId): Promise<{ x: number; y: number; width: number; height: number } | null> {
  const v = reserveViews[player];
  if (!v) return Promise.resolve(null);
  return new Promise((done) => v.measureInWindow((x, y, width, height) => done(width > 0 ? { x, y, width, height } : null)));
}

export function onReserveHit(fn: ReserveListener): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}
