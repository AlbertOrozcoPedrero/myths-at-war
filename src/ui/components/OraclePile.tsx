import { useEffect, useState, type ReactNode } from 'react';
import { Animated, Easing, Platform, StyleSheet, Text, View } from 'react-native';
import { CONFIG } from '../../config';
import { attackOf, costOf, maxPowerOf, type CardDef, type GameState, type Oracle } from '../../engine';
import type { OracleReveal } from '../revealPlan';
import { COLORS, PIXEL_BORDER } from '../theme';
import { CardFace } from './CardFace';
import { CardBack } from './DrawAnimation';
import { PulseGlow } from './Pulse';

interface Props {
  state: GameState;
  oracle: Oracle;
  width: number;
  height: number;
  sideColor: string;
  highlight?: boolean;
  /** Faded: you're picking a target and this isn't one. */
  dim?: boolean;
  /** This oracle's part in a reveal being played out (times from when it starts, after `delay`). */
  reveal?: { step: number; plan: OracleReveal; delay: number };
}

const native = Platform.OS !== 'web';

/**
 * One oracle: the face-up top card, drawn like every other card (ATTACK top
 * left, POWER on it top right, COST bottom left), or a face-down back; plus a
 * depth edge and how many cards are left.
 */
export function OraclePile({ state, oracle, width, height, highlight, dim, reveal }: Props) {
  const depth = Math.min(3, oracle.cards.length - 1);
  const edge = 2;
  const cardW = Math.floor(Math.min(width - depth * edge, (height - depth * edge) / CONFIG.ui.cardAspect));
  const cardH = cardW * CONFIG.ui.cardAspect;
  const topId = oracle.cards[0];
  const top = topId ? state.cards[topId] : null;
  const def = top ? state.defs[top.defId] : null;
  const live =
    topId && top && def && (def.kind === 'character' || def.kind === 'resource')
      ? { attack: def.kind === 'character' ? attackOf(state, topId) : 0, power: top.power, maxPower: def.kind === 'character' ? maxPowerOf(state, topId) : 0, cost: costOf(state, topId) }
      : undefined;

  const current =
    oracle.revealed && def ? (
      <CardFace def={def} width={cardW} live={live} glow={highlight} />
    ) : oracle.cards.length > 0 ? (
      <View>
        {highlight && <PulseGlow />}
        <CardBack width={cardW} />
      </View>
    ) : null;

  return (
    <View style={[{ width, height }, dim && { opacity: CONFIG.ui.dimOpacity }]}>
      {Array.from({ length: depth }, (_, i) => (
        <View key={i} style={[styles.edge, { width: cardW, height: cardH, left: (depth - i) * edge, top: (depth - i) * edge }]} />
      ))}
      <View style={styles.top}>
        {reveal ? (
          <Revealing key={reveal.step} plan={reveal.plan} delay={reveal.delay} width={cardW} faceDef={state.defs[state.cards[reveal.plan.top].defId]} current={current} />
        ) : (
          current
        )}
      </View>
      {oracle.cards.length > 0 && (
        <View style={styles.count}>
          <Text style={styles.countText}>{oracle.cards.length}</Text>
        </View>
      )}
    </View>
  );
}

/**
 * An oracle being revealed: its card back flips over to show the card. An event stays face-up, then
 * shows it resolved (a shine sweeps across, it glows, lifts and fades away), uncovering what's left.
 */
function Revealing({ plan, delay, width, faceDef, current }: { plan: OracleReveal; delay: number; width: number; faceDef: CardDef; current: ReactNode }) {
  const u = CONFIG.ui;
  const [flip] = useState(() => new Animated.Value(plan.flipAt === null ? 1 : 0));
  const [done] = useState(() => new Animated.Value(0));
  const isEvent = plan.events.length > 0;

  useEffect(() => {
    const steps: Animated.CompositeAnimation[] = [];
    let at = 0;
    if (plan.flipAt !== null) {
      steps.push(Animated.delay(delay + plan.flipAt), Animated.timing(flip, { toValue: 1, duration: u.revealFlipMs, easing: Easing.inOut(Easing.quad), useNativeDriver: native }));
      at = delay + plan.flipAt + u.revealFlipMs;
    }
    const resolveAt = plan.events[0]?.resolveAt;
    if (resolveAt !== undefined) {
      steps.push(Animated.delay(Math.max(0, delay + resolveAt - at)), Animated.timing(done, { toValue: 1, duration: u.eventResolveMs, easing: Easing.out(Easing.quad), useNativeDriver: native }));
    }
    const anim = Animated.sequence(steps);
    anim.start();
    return () => anim.stop();
  }, [plan, delay, flip, done, u.revealFlipMs, u.eventResolveMs]);

  const height = width * u.cardAspect;
  // The flip: the back narrows to an edge, the face widens out of it.
  const scaleX = flip.interpolate({ inputRange: [0, 0.5, 1], outputRange: [1, 0, 1] });
  const backOpacity = flip.interpolate({ inputRange: [0, 0.5, 0.501, 1], outputRange: [1, 1, 0, 0] });
  const faceOpacity = flip.interpolate({ inputRange: [0, 0.5, 0.501, 1], outputRange: [0, 0, 1, 1] });
  return (
    <View style={{ width, height }}>
      {/* What's left once the event is gone (or the card itself, for anything but an event). */}
      {isEvent ? (
        <Animated.View style={[StyleSheet.absoluteFill, { opacity: done.interpolate({ inputRange: [0, 0.01, 1], outputRange: [0, 1, 1] }) }]}>{current}</Animated.View>
      ) : (
        <Animated.View style={[StyleSheet.absoluteFill, { opacity: faceOpacity, transform: [{ scaleX }] }]}>{current}</Animated.View>
      )}
      {isEvent && (
        <Animated.View
          style={[
            StyleSheet.absoluteFill,
            {
              opacity: Animated.multiply(faceOpacity, done.interpolate({ inputRange: [0, 0.55, 1], outputRange: [1, 1, 0] })),
              transform: [
                { scaleX },
                { translateY: done.interpolate({ inputRange: [0, 0.4, 1], outputRange: [0, 0, -height * 0.18] }) },
                { scale: done.interpolate({ inputRange: [0, 0.3, 1], outputRange: [1, 1.08, 1.02] }) },
              ],
            },
          ]}
        >
          {/* Resolved: a soft glow swells around it... */}
          <Animated.View style={[styles.resolvedGlow, { opacity: done.interpolate({ inputRange: [0, 0.3, 0.7], outputRange: [0, 1, 0] }) }]} />
          <CardFace def={faceDef} width={width} />
          {/* ...and a bright shine sweeps across it. */}
          <View style={[StyleSheet.absoluteFill, { overflow: 'hidden' }]} pointerEvents="none">
            <Animated.View
              style={[
                styles.shine,
                { width: width * 0.45, height: height * 1.6, top: -height * 0.3 },
                {
                  opacity: done.interpolate({ inputRange: [0, 0.05, 0.5, 0.6], outputRange: [0, 0.9, 0.9, 0] }),
                  transform: [{ translateX: done.interpolate({ inputRange: [0, 0.5], outputRange: [-width * 0.6, width * 1.2], extrapolate: 'clamp' }) }, { rotate: '20deg' }],
                },
              ]}
            />
          </View>
        </Animated.View>
      )}
      {plan.flipAt !== null && (
        <Animated.View style={[StyleSheet.absoluteFill, { opacity: backOpacity, transform: [{ scaleX }] }]}>
          <CardBack width={width} />
        </Animated.View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  resolvedGlow: { ...StyleSheet.absoluteFill, margin: -4, borderRadius: 4, borderWidth: 2, borderColor: COLORS.glow, boxShadow: '0px 0px 16px 6px rgba(255,236,170,0.75)' },
  shine: { position: 'absolute', left: 0, backgroundColor: 'rgba(255,255,255,0.55)' },
  edge: { position: 'absolute', ...PIXEL_BORDER, borderColor: COLORS.border, backgroundColor: COLORS.cardBack },
  top: { position: 'absolute', left: 0, top: 0 },
  count: { position: 'absolute', right: 0, bottom: 0, backgroundColor: COLORS.bg, paddingHorizontal: 3, borderWidth: 1, borderColor: COLORS.border },
  countText: { color: COLORS.muted, fontSize: 9 },
});
