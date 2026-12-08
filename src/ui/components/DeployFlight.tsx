import { useContext, useEffect, useRef, useState } from 'react';
import { Animated, Easing, Platform, StyleSheet, View, type HostInstance } from 'react-native';
import type { Box } from '../fx/measure';
import { ClipContext, newKey, setEmitter } from '../fx/registry';
import { CONFIG } from '../../config';
import type { CardDef, GameState } from '../../engine';
import { COLORS } from '../theme';
import type { LiveNumbers } from '../cardStyle';
import { CardFace } from './CardFace';
import { LiftAndBurn } from './EventBurn';
import { eventMs } from '../revealPlan';

const native = Platform.OS !== 'web';
let nextId = 0;

interface Seen {
  id: string | null;
  def: CardDef | null;
  live?: LiveNumbers;
}

interface Props {
  state: GameState;
  /** The face-up card on top of the oracle now (null when face-down or empty). */
  cardId: string | null;
  def: CardDef | null;
  live?: LiveNumbers;
  width: number;
  /** Fly down instead of up: the opponent's oracles are above their field. */
  down?: boolean;
  /** A reveal is playing on this oracle: a resolved event burns in the reveal itself, not here. */
  revealing?: boolean;
}

function sameLive(a?: LiveNumbers, b?: LiveNumbers): boolean {
  return a === b || (!!a && !!b && a.attack === b.attack && a.power === b.power && a.maxPower === b.maxPower && a.cost === b.cost);
}

/** Whether a card is on the board now: in a pantheon or on the battlefield, or attached to a card there. */
function inPlay(state: GameState, id: string): boolean {
  return state.players.some((p) => [...p.pantheon, ...p.battlefield].some((c) => c === id || state.cards[c]?.attachments.includes(id)));
}

/** Whether a card went to a discard pile. */
function discarded(state: GameState, id: string): boolean {
  return state.players.some((p) => p.godsDiscard.includes(id) || p.designDiscard.includes(id));
}

/**
 * A card played from an oracle takes off toward its owner's field: it lifts out of the oracle, glowing,
 * then shoots toward the middle line (up for you, down for the opponent) and fades out there, as it
 * goes into the pantheon zone beyond the half's edge. It watches the oracle's top card itself, so it works for every way a card gets played, for
 * both players. A card discarded from it (by its owner or an effect) burns away where it lay, like a resolved
 * event; one that leaves any other way (exiled, taken) just goes.
 */
export function DeployFlight({ state, cardId, def, live, width, down, revealing }: Props) {
  const [seen, setSeen] = useState<Seen>({ id: cardId, def, live });
  const [flights, setFlights] = useState<{ key: number; kind: 'fly' | 'burn'; def: CardDef; live?: LiveNumbers }[]>([]);
  // Compare with the last card seen while rendering (React's way to react to a changed prop). The live
  // numbers are kept so the card flies off as it was, with its POWER.
  if (seen.id !== cardId || !sameLive(seen.live, live)) {
    setSeen({ id: cardId, def, live });
    if (seen.id && seen.def && seen.id !== cardId) {
      const kind = inPlay(state, seen.id) ? 'fly' : !revealing && discarded(state, seen.id) ? 'burn' : null;
      if (kind) setFlights((f) => [...f, { key: nextId++, kind, def: seen.def!, live: seen.live }]);
    }
  }
  if (flights.length === 0) return null;
  return (
    <>
      {flights.map((f) => {
        const onDone = () => setFlights((all) => all.filter((x) => x.key !== f.key));
        return f.kind === 'fly' ? (
          <Flight key={f.key} def={f.def} live={f.live} width={width} down={!!down} onDone={onDone} />
        ) : (
          <Burn key={f.key} def={f.def} width={width} onDone={onDone} />
        );
      })}
    </>
  );
}

/** A discarded card burning away where it lay (the same lift and fire as a resolved event). */
function Burn({ def, width, onDone }: { def: CardDef; width: number; onDone: () => void }) {
  const u = CONFIG.ui;
  const [done] = useState(() => new Animated.Value(0));
  const [burn] = useState(() => new Animated.Value(0));
  useEffect(() => {
    const anim = Animated.parallel([
      Animated.timing(done, { toValue: 1, duration: eventMs(), easing: Easing.linear, useNativeDriver: native }),
      Animated.sequence([Animated.delay(u.eventBurnDelayMs), Animated.timing(burn, { toValue: 1, duration: u.eventBurnMs, easing: Easing.linear, useNativeDriver: false })]),
    ]);
    anim.start(({ finished }) => finished && onDone());
    return () => anim.stop();
    // onDone changes every render; the animation only needs to start once.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [done, burn]);
  const height = width * u.cardAspect;
  return (
    <View pointerEvents="none" style={[styles.flight, { width, height }]}>
      <LiftAndBurn done={done} burn={burn} def={def} width={width} height={height} />
    </View>
  );
}

function Flight({ def, live, width, down, onDone }: { def: CardDef; live?: LiveNumbers; width: number; down: boolean; onDone: () => void }) {
  const u = CONFIG.ui;
  const [t] = useState(() => new Animated.Value(0));
  useEffect(() => {
    // A short lift with a glow, then a take-off that keeps speeding up.
    const lift = u.deployFlyMs * u.deployLiftShare;
    const anim = Animated.sequence([
      Animated.timing(t, { toValue: 1, duration: lift, easing: Easing.out(Easing.quad), useNativeDriver: native }),
      Animated.timing(t, { toValue: 2, duration: u.deployFlyMs - lift, easing: Easing.in(Easing.cubic), useNativeDriver: native }),
    ]);
    anim.start(({ finished }) => finished && onDone());
    return () => anim.stop();
    // onDone changes every render; the animation only needs to start once.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [t]);
  const height = width * u.cardAspect;
  const dir = down ? 1 : -1;
  const rise = dir * height * u.deployRise;

  // Embers trail behind it as it flies (drawn by the board's effects canvas). Where it is comes from its
  // own animation (start spot + the same lift and scale as below): on phones, measuring the flying view
  // doesn't see animations run by the native driver.
  const clip = useContext(ClipContext);
  const anchor = useRef<HostInstance>(null);
  useEffect(() => {
    const key = newKey();
    let start: Box | null = null;
    let now = 0;
    const id = t.addListener(({ value }) => (now = value));
    anchor.current?.measureInWindow((x, y, w, h) => {
      start = { x, y, width: w, height: h };
      const along = (a: number, b: number, c: number) => (now <= 1 ? a + (b - a) * now : b + (c - b) * (now - 1));
      setEmitter(key, {
        dir: down ? 1 : -1,
        clip,
        where: () => {
          if (!start) return null;
          const ty = along(0, dir * height * u.liftRise, rise);
          const k = along(1, u.liftScale, 0.9);
          const cx = start.x + start.width / 2;
          const cy = start.y + start.height / 2 + ty;
          return { x: cx - (start.width * k) / 2, y: cy - (start.height * k) / 2, width: start.width * k, height: start.height * k };
        },
      });
    });
    return () => {
      t.removeListener(id);
      setEmitter(key, null);
    };
  }, [t, down, clip, dir, height, rise, u.liftRise, u.liftScale]);

  return (
    <>
    {/* Where it took off from, never moved: the embers' starting point. */}
    <View ref={anchor} collapsable={false} pointerEvents="none" style={[styles.flight, { width, height, opacity: 0 }]} />
    <Animated.View
      pointerEvents="none"
      style={[
        styles.flight,
        { width, height },
        {
          opacity: t.interpolate({ inputRange: [0, 1.45, 2], outputRange: [1, 1, 0] }), // fades out as it reaches the middle line
          transform: [
            { translateY: t.interpolate({ inputRange: [0, 1, 2], outputRange: [0, dir * height * u.liftRise, rise] }) },
            { scale: t.interpolate({ inputRange: [0, 1, 2], outputRange: [1, u.liftScale, 0.9] }) },
          ],
        },
      ]}
    >
      <Animated.View style={[styles.glow, { opacity: t.interpolate({ inputRange: [0, 0.4, 2], outputRange: [0, 1, 0.6] }) }]} />
      <CardFace def={def} width={width} live={live} />
      {/* A light that floods the card as it takes off. */}
      <Animated.View style={[StyleSheet.absoluteFill, styles.flash, { opacity: t.interpolate({ inputRange: [0, 1, 1.4, 2], outputRange: [0, 0.35, 0, 0] }) }]} />
    </Animated.View>
    </>
  );
}

const styles = StyleSheet.create({
  flight: { position: 'absolute', left: 0, top: 0, zIndex: 40 },
  glow: { ...StyleSheet.absoluteFill, margin: -3, borderRadius: 4, borderWidth: 2, borderColor: COLORS.glow, boxShadow: '0px 0px 16px 6px rgba(255,236,170,0.75)' },
  flash: { backgroundColor: '#fff', borderRadius: 2 },
});
