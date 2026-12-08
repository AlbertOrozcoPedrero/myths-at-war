import { useEffect, useState } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';
import { CONFIG } from '../../config';
import type { GameState } from '../../engine';
import { eventMs } from '../revealPlan';
import { COLORS, MYTHOLOGY_COLORS } from '../theme';
import { EventBurn } from './EventBurn';

/**
 * Destroyed cards burning on the board (see `destroyedBetween`), in their mythology's color.
 * - A destroyed character stays in its place as it was (`prev`, the state before), then lifts while its equipment and
 *   summons rise off it as cards, all at once, and everything burns together. Alone, it just lifts and burns.
 * - A piece of equipment or a summon destroyed off a character that stays rises off it as a card and burns.
 * Each waits (`go`) until no show is playing, so a played card's show ends first.
 */

/** The card's face inside a slot, as `CardToken` places it: full height or width, at the bottom, centered. */
function faceSize(width: number, height: number) {
  const cardH = Math.min(height, width * CONFIG.ui.cardAspect);
  const cardW = Math.floor(cardH / CONFIG.ui.cardAspect);
  return { cardW, cardH: Math.round(cardW * CONFIG.ui.cardAspect) };
}

/** The animation values of one burn: the gear rising (0..1), the lift and glow (`done`, over `eventMs()`), the fire. */
export interface BurnValues {
  rise: Animated.Value;
  done: Animated.Value;
  burn: Animated.Value;
}

export function burnValues(): BurnValues {
  return { rise: new Animated.Value(0), done: new Animated.Value(0), burn: new Animated.Value(0) };
}

/** One step: the card lifts and its gear rises off it at the same time, and the fire starts; `onDone` once it's gone. */
function useBurn(go: boolean, onDone: () => void, given?: BurnValues) {
  const [own] = useState(burnValues);
  const { rise, done, burn } = given ?? own;
  useEffect(() => {
    if (!go) return;
    const u = CONFIG.ui;
    const anim = Animated.parallel([
      Animated.timing(rise, { toValue: 1, duration: u.burnGearRiseMs, easing: Easing.out(Easing.cubic), useNativeDriver: false }),
      Animated.timing(done, { toValue: 1, duration: eventMs(), easing: Easing.linear, useNativeDriver: false }),
      Animated.sequence([Animated.delay(u.burnStartMs), Animated.timing(burn, { toValue: 1, duration: u.eventBurnMs, easing: Easing.linear, useNativeDriver: false })]),
    ]);
    anim.start(({ finished }) => finished && onDone());
    return () => anim.stop();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [go]);
  return { rise, done, burn };
}

/** The lift of a burning card (it rises and grows a little, like a card being played), from `done`. */
function liftOf(done: Animated.Value, cardH: number) {
  const u = CONFIG.ui;
  const lifted = u.eventLiftMs / eventMs();
  const lift = (from: number, to: number) => done.interpolate({ inputRange: [0, lifted], outputRange: [from, to], extrapolate: 'clamp', easing: Easing.out(Easing.quad) });
  return [{ translateY: lift(0, -cardH * u.liftRise) }, { scale: lift(1, u.liftScale) }];
}

/**
 * The destroyed card itself, still drawn where it was (by the board, in the same tree as when it was alive, so its
 * picture never re-mounts and blinks): it lifts with the fire and hides once the fire has the picture.
 */
export function ghostStyle(fx: BurnValues, width: number, height: number) {
  const { cardH } = faceSize(width, height);
  return { transform: liftOf(fx.done, cardH), opacity: fx.burn.interpolate({ inputRange: [0, 0.02], outputRange: [1, 0], extrapolate: 'clamp' }) };
}

/** One piece of gear as a card: from its badge at the bottom of the character up to `to` over it (`rise` 0..1), then it burns. */
function GearCard({ state, id, cardW, cardH, to, rise, burn }: { state: GameState; id: string; cardW: number; cardH: number; to: { x: number; y: number; rotate: number }; rise: Animated.Value; burn: Animated.Value }) {
  const def = state.defs[state.cards[id].defId];
  const w = Math.round(cardW * CONFIG.ui.burnGearShare);
  const h = Math.round(w * CONFIG.ui.cardAspect);
  const go = (a: number, b: number) => rise.interpolate({ inputRange: [0, 1], outputRange: [a, b] });
  // Starts small where the badges are (the bottom edge), ends full size at `to` (its center, in the card's box).
  const from = { x: cardW / 2, y: cardH };
  return (
    <Animated.View
      pointerEvents="none"
      style={[
        styles.gear,
        { width: w, height: h, opacity: rise.interpolate({ inputRange: [0, 0.15, 1], outputRange: [0, 1, 1] }) },
        {
          transform: [
            { translateX: go(from.x - w / 2, to.x - w / 2) },
            { translateY: go(from.y - h / 2, to.y - h / 2) },
            { rotate: go(0, to.rotate).interpolate({ inputRange: [-90, 90], outputRange: ['-90deg', '90deg'] }) },
            { scale: go(0.3, 1) },
          ],
        },
      ]}
    >
      <Animated.View style={[styles.glow, { opacity: burn.interpolate({ inputRange: [0, 0.4], outputRange: [1, 0], extrapolate: 'clamp' }) }]} />
      <EventBurn burn={burn} def={def} width={w} height={h} fire={MYTHOLOGY_COLORS[def.mythology]} />
    </Animated.View>
  );
}

/**
 * The fire over a destroyed card (drawn by the board as it was, see `ghostStyle`): its gear lifts off and hovers,
 * then the card lifts glowing and burns, the gear with it.
 */
export function CardBurn({ prev, id, width, height, fx, go, onDone }: { prev: GameState; id: string; width: number; height: number; fx: BurnValues; go: boolean; onDone: () => void }) {
  const card = prev.cards[id];
  const def = prev.defs[card.defId];
  const gear = card.attachments.slice(0, CONFIG.ui.burnGearMax);
  // The fire starts once it has the card's picture (the card itself hides then), or after `burnReadyWaitMs` anyway.
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setReady(true), CONFIG.ui.burnReadyWaitMs);
    return () => clearTimeout(t);
  }, []);
  const { rise, done, burn } = useBurn(go && ready, onDone, fx);
  const { cardW, cardH } = faceSize(width, height);
  const lifted = CONFIG.ui.eventLiftMs / eventMs();
  const glowGone = (CONFIG.ui.eventBurnDelayMs + CONFIG.ui.eventBurnMs * 0.5) / eventMs();
  // The gear fans out over the top half of the character.
  const spread = cardW * 0.42;
  const mid = (gear.length - 1) / 2;
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, { alignItems: 'center', justifyContent: 'flex-end' }]}>
      <View style={{ width: cardW, height: cardH }}>
        <Animated.View style={[StyleSheet.absoluteFill, { transform: liftOf(done, cardH) }]}>
          <Animated.View style={[styles.glow, { opacity: done.interpolate({ inputRange: [0, lifted, glowGone], outputRange: [0, 1, 0], extrapolate: 'clamp' }) }]} />
          {/* Mounted from the start, so the fire has the picture before it starts; until then it's see-through. */}
          <EventBurn burn={burn} def={def} width={cardW} height={cardH} fire={MYTHOLOGY_COLORS[def.mythology]} cover={<View />} onReady={() => setReady(true)} />
        </Animated.View>
        {gear.map((g, i) => (
          <GearCard key={g} state={prev} id={g} cardW={cardW} cardH={cardH} rise={rise} burn={burn} to={{ x: cardW / 2 + (i - mid) * spread, y: cardH * 0.3, rotate: (i - mid) * 9 }} />
        ))}
      </View>
    </View>
  );
}

/** A piece of gear destroyed off a character that stays: it lifts off as a card, hovers over the character, then burns. */
export function GearBurn({ prev, id, width, height, go, onDone }: { prev: GameState; id: string; width: number; height: number; go: boolean; onDone: () => void }) {
  const { rise, burn } = useBurn(go, onDone);
  const { cardW, cardH } = faceSize(width, height);
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, { alignItems: 'center', justifyContent: 'flex-end' }]}>
      <View style={{ width: cardW, height: cardH }}>
        <GearCard state={prev} id={id} cardW={cardW} cardH={cardH} rise={rise} burn={burn} to={{ x: cardW / 2, y: cardH * 0.35, rotate: -4 }} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  gear: { position: 'absolute', left: 0, top: 0, zIndex: 40 },
  glow: { ...StyleSheet.absoluteFill, margin: -3, borderRadius: 4, borderWidth: 2, borderColor: COLORS.glow, boxShadow: '0px 0px 14px 5px rgba(255,236,170,0.7)' },
});
