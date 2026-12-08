import { lazy, Suspense, type ReactNode } from 'react';
import { Animated, Easing, StyleSheet } from 'react-native';
import { CONFIG } from '../../config';
import { eventMs } from '../revealPlan';
import { COLORS } from '../theme';
import type { CardDef } from '../../engine';
import { loadSkia } from '../skia';
import { CardFace } from './CardFace';

/** The shader, loaded once Skia is ready (on the web its engine downloads first). */
const FireCanvas = lazy(() =>
  // A plain require, run only after loading: Skia's code must not run on the web before its engine is in.
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  loadSkia().then(() => ({ default: (require('../burn/FireCanvas') as typeof import('../burn/FireCanvas')).default })),
);

/**
 * A resolved event burning away like a photo held to a flame (`burn` 0 = whole card, 1 = gone): the
 * Skia shader in `burn/FireCanvas.tsx` draws the card and eats it along a ragged glowing front. Until
 * Skia is ready (the first time on the web), it shows the plain card.
 */
export function EventBurn({ burn, def, width, height, fire, cover, onReady }: { burn: Animated.Value; def: CardDef; width: number; height: number; fire?: string; cover?: ReactNode; onReady?: () => void }) {
  return (
    <Suspense fallback={cover ?? <CardFace def={def} width={width} />}>
      <FireCanvas def={def} width={width} height={height} burn={burn} fire={fire} cover={cover} onReady={onReady} />
    </Suspense>
  );
}

/**
 * A card going away in fire, where it lies: it lifts out glowing, like a card being played, then burns
 * away where it hangs. `done` runs 0..1 over `eventMs()` (the lift, then the glow fading); `burn` 0..1 is
 * the fire (JS driver: the burn changes sizes). Used by a resolved event in a reveal and by a card
 * discarded from an oracle.
 */
export function LiftAndBurn({ done, burn, def, width, height, fire, cover }: { done: Animated.Value; burn: Animated.Value; def: CardDef; width: number; height: number; fire?: string; cover?: ReactNode }) {
  const u = CONFIG.ui;
  // Shares of the time (0..1 of `done`): the lift, and the first half of the burn, over which the glow fades.
  const total = eventMs();
  const lifted = u.eventLiftMs / total;
  const glowGone = (u.eventBurnDelayMs + u.eventBurnMs * 0.5) / total;
  const lift = (from: number, to: number) => done.interpolate({ inputRange: [0, lifted], outputRange: [from, to], extrapolate: 'clamp', easing: Easing.out(Easing.quad) });
  return (
    <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { transform: [{ translateY: lift(0, -height * u.liftRise) }, { scale: lift(1, u.liftScale) }] }]}>
      <Animated.View style={[styles.liftGlow, { opacity: done.interpolate({ inputRange: [0, lifted, glowGone], outputRange: [0, 1, 0], extrapolate: 'clamp' }) }]} />
      <EventBurn burn={burn} def={def} width={width} height={height} fire={fire} cover={cover} />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  liftGlow: { ...StyleSheet.absoluteFill, margin: -3, borderRadius: 4, borderWidth: 2, borderColor: COLORS.glow, boxShadow: '0px 0px 16px 6px rgba(255,236,170,0.75)' },
});
