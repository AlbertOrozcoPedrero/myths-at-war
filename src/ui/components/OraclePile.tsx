import { useLayoutEffect, useState } from 'react';
import { Animated, Easing, Platform, StyleSheet, Text, View } from 'react-native';
import { CONFIG } from '../../config';
import { attackOf, costOf, maxPowerOf, type CardDef, type GameState, type Oracle } from '../../engine';
import { eventMs, type OracleReveal } from '../revealPlan';
import { COLORS, PIXEL_BORDER } from '../theme';
import { CardFace } from './CardFace';
import { CardBack } from './CardBack';
import { DeployFlight } from './DeployFlight';
import { EventBurn } from './EventBurn';
import { PowerFloats } from './PowerFloats';
import { Glow } from '../fx/Glow';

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
  /** `waiting`: the reveal is queued behind another show step; the card stays face-down until it starts. */
  reveal?: { step: number; plan: OracleReveal; delay: number; waiting?: boolean };
  /** The opponent's oracle (top half): a card played from it flies down to their field, not up. */
  opponent?: boolean;
}

const native = Platform.OS !== 'web';

/**
 * One oracle: the face-up top card, drawn like every other card (ATTACK top
 * left, POWER on it top right, COST bottom left), or a face-down back; plus a
 * depth edge and how many cards are left.
 */
export function OraclePile({ state, oracle, width, height, highlight, dim, reveal, opponent }: Props) {
  const edge = 2;
  const maxDepth = 3;
  const depth = Math.max(0, Math.min(maxDepth, oracle.cards.length - 1));
  // Always leave room for the deepest stack, so the card is the same size however many cards are left.
  const cardW = Math.floor(Math.min(width - maxDepth * edge, (height - maxDepth * edge) / CONFIG.ui.cardAspect));
  const cardH = cardW * CONFIG.ui.cardAspect;
  const topId = oracle.cards[0];
  const top = topId ? state.cards[topId] : null;
  const def = top ? state.defs[top.defId] : null;
  const live =
    topId && top && def && (def.kind === 'character' || def.kind === 'resource')
      ? { attack: def.kind === 'character' ? attackOf(state, topId) : 0, power: top.power, maxPower: def.kind === 'character' ? maxPowerOf(state, topId) : 0, cost: costOf(state, topId) }
      : undefined;

  // The card in the oracle stays mounted in the same place at all times, so its picture never reloads
  // (no blink when the reveal ends or the glow comes and goes). The reveal and the glow are layers.
  const current =
    oracle.revealed && def ? <CardFace def={def} width={cardW} live={live} /> : oracle.cards.length > 0 ? <CardBack width={cardW} /> : null;
  const anim = useReveal(reveal);
  const plan = reveal?.plan;
  const faceDef = plan ? state.defs[state.cards[plan.top].defId] : null;
  const isEvent = !!plan && plan.events.length > 0;
  const size = { width: cardW, height: cardH };

  return (
    <View style={[{ width, height }, dim && { opacity: CONFIG.ui.dimOpacity }]}>
      {Array.from({ length: depth }, (_, i) => (
        <View key={i} style={[styles.edge, { width: cardW, height: cardH, left: (depth - i) * edge, top: (depth - i) * edge }]} />
      ))}
      {/* The slot glows, not the card. */}
      {highlight && !reveal && (
        <View pointerEvents="none" style={[styles.top, size]}>
          <Glow kind="pulse" />
        </View>
      )}
      <View style={[styles.top, size]}>
        <Animated.View style={[StyleSheet.absoluteFill, { opacity: anim.faceOpacity, transform: [{ scaleX: anim.scaleX }] }]}>
          {current}
          {isEvent && faceDef && <EventLayer anim={anim} def={faceDef} width={cardW} height={cardH} />}
        </Animated.View>
        {plan && plan.flipAt !== null && (
          <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { opacity: anim.backOpacity, transform: [{ scaleX: anim.scaleX }] }]}>
            <CardBack width={cardW} />
          </Animated.View>
        )}
      </View>
      {/* POWER placed on (or taken off) the face-up card floats up from its badge. */}
      <View pointerEvents="none" style={[styles.top, { width: cardW, height: cardH, zIndex: 30 }]}>
        <PowerFloats cardId={oracle.revealed ? topId ?? null : null} power={oracle.revealed && top ? top.power : 0} width={cardW} height={cardH} />
        {/* A card played from here flies off toward its owner's field (toward the middle line). */}
        <DeployFlight state={state} cardId={oracle.revealed ? topId ?? null : null} def={oracle.revealed ? def : null} live={live} width={cardW} down={opponent} />
      </View>
      {oracle.cards.length > 0 && (
        <View style={styles.count}>
          <Text style={styles.countText}>{oracle.cards.length}</Text>
        </View>
      )}
    </View>
  );
}

type RevealAnim = ReturnType<typeof useReveal>;

/**
 * The reveal's timing, kept by the oracle so nothing remounts: the card back flips over to show the
 * card; an event stays face-up, glows once to show it resolved, then burns away like paper. Outside a
 * reveal everything rests at "face-up, nothing burning".
 */
function useReveal(reveal: Props['reveal']) {
  const u = CONFIG.ui;
  const [flip] = useState(() => new Animated.Value(1));
  const [done] = useState(() => new Animated.Value(0));
  // The burn changes sizes, which only the JS driver can animate, so it has its own value.
  const [burn] = useState(() => new Animated.Value(0));
  const step = reveal?.step;
  const plan = reveal?.plan;
  const delay = reveal?.delay ?? 0;
  const waiting = !!reveal?.waiting;

  // Before the first frame of a reveal, so the face never shows before its back.
  useLayoutEffect(() => {
    flip.setValue(plan && plan.flipAt !== null ? 0 : 1);
    done.setValue(0);
    burn.setValue(0);
    if (!plan || waiting) return;
    const steps: Animated.CompositeAnimation[] = [];
    let at = 0;
    if (plan.flipAt !== null) {
      steps.push(Animated.delay(delay + plan.flipAt), Animated.timing(flip, { toValue: 1, duration: u.revealFlipMs, easing: Easing.inOut(Easing.quad), useNativeDriver: native }));
      at = delay + plan.flipAt + u.revealFlipMs;
    }
    const resolveAt = plan.events[0]?.resolveAt;
    const parts: Animated.CompositeAnimation[] = [Animated.sequence(steps)];
    if (resolveAt !== undefined) {
      const start = delay + resolveAt;
      steps.push(Animated.delay(Math.max(0, start - at)), Animated.timing(done, { toValue: 1, duration: eventMs(), easing: Easing.linear, useNativeDriver: native }));
      // The burn starts while the card is still lifting, spreading steadily.
      parts.push(Animated.sequence([Animated.delay(start + u.eventBurnDelayMs), Animated.timing(burn, { toValue: 1, duration: u.eventBurnMs, easing: Easing.linear, useNativeDriver: false })]));
    }
    const anim = Animated.parallel(parts);
    anim.start();
    return () => anim.stop();
  }, [step, plan, delay, waiting, flip, done, burn, u.revealFlipMs, u.eventBurnDelayMs, u.eventBurnMs]);

  return {
    done,
    burn,
    // The flip: the back narrows to an edge, the face widens out of it.
    scaleX: flip.interpolate({ inputRange: [0, 0.5, 1], outputRange: [1, 0, 1] }),
    backOpacity: flip.interpolate({ inputRange: [0, 0.5, 0.501, 1], outputRange: [1, 1, 0, 0] }),
    faceOpacity: flip.interpolate({ inputRange: [0, 0.5, 0.501, 1], outputRange: [0, 0, 1, 1] }),
  };
}

/**
 * A resolved event over the oracle's card: it lifts out glowing, like a card being played, then burns
 * away where it hangs, uncovering the oracle's next card underneath.
 */
function EventLayer({ anim, def, width, height }: { anim: RevealAnim; def: CardDef; width: number; height: number }) {
  const { done, burn } = anim;
  const u = CONFIG.ui;
  // Shares of the event's time (0..1 of `done`): the lift, and the first half of the burn, over which
  // the glow fades.
  const total = eventMs();
  const lifted = u.eventLiftMs / total;
  const glowGone = (u.eventBurnDelayMs + u.eventBurnMs * 0.5) / total;
  const lift = (from: number, to: number) => done.interpolate({ inputRange: [0, lifted], outputRange: [from, to], extrapolate: 'clamp', easing: Easing.out(Easing.quad) });
  return (
    <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { transform: [{ translateY: lift(0, -height * u.liftRise) }, { scale: lift(1, u.liftScale) }] }]}>
      <Animated.View style={[styles.liftGlow, { opacity: done.interpolate({ inputRange: [0, lifted, glowGone], outputRange: [0, 1, 0], extrapolate: 'clamp' }) }]} />
      <EventBurn burn={burn} def={def} width={width} height={height} />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  liftGlow: { ...StyleSheet.absoluteFill, margin: -3, borderRadius: 4, borderWidth: 2, borderColor: COLORS.glow, boxShadow: '0px 0px 16px 6px rgba(255,236,170,0.75)' },
  edge: { position: 'absolute', ...PIXEL_BORDER, borderColor: COLORS.border, backgroundColor: COLORS.cardBack },
  top: { position: 'absolute', left: 0, top: 0 },
  count: { position: 'absolute', right: 0, bottom: 0, backgroundColor: COLORS.bg, paddingHorizontal: 3, borderWidth: 1, borderColor: COLORS.border },
  countText: { color: COLORS.muted, fontSize: 9 },
});
