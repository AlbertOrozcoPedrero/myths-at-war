import { useEffect, useState, type ReactNode } from 'react';
import { Animated, Easing, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { CONFIG } from '../../config';
import { armyAttack, other, type Oracle, type PlayerId } from '../../engine';
import { useGame, type ShowStep } from '../../store/gameStore';
import { activeCards, cardActions, usableGear, choiceOptions, handTargets, isMultiPick, oracleAction } from '../interactions';
import { bannerKey } from '../phaseLabel';
import type { SceneId } from '../scenes';
import { COLORS } from '../theme';
import { CardFace } from './CardFace';
import { CardToken } from './CardToken';
import { FitGrid } from './FitGrid';
import { OraclePile } from './OraclePile';
import { PulseGlow } from './Pulse';
import { PhaseLine } from './PhaseBanner';

const LONG_PRESS_MS = 300;

/** One full-screen scene: opponent on top, you on the bottom. */
export function Scene({ scene }: { scene: SceneId }) {
  const live = useGame((s) => s.game);
  const show = useGame((s) => s.show[0]);
  // During the end-of-turn show nothing is playable; the resolution shows the armies as they fought.
  const showing = !!show;
  const state = show?.kind === 'resolution' ? show.before : live;
  const me = useGame((s) => s.me);
  const selectedHand = useGame((s) => s.selectedHand);
  const { dispatch, openMenu, inspect, selectHand, togglePick } = useGame.getState();
  const picked = useGame((s) => s.picked);
  // This phase's banner has played (it waits for the opening deal first).
  const bannerPlayed = useGame((s) => s.bannerDone === bannerKey(s.gameNo, s.game, s.show[0]));

  const opp = other(me);
  const max = CONFIG.ui.maxCardWidth[scene];
  const side = (p: PlayerId) => (p === me ? COLORS.me : COLORS.opponent);
  const active = showing ? new Set<string>() : activeCards(state, me, selectedHand);
  const options = showing ? new Set<string>() : choiceOptions(state, me);
  // While you pick a target (a choice, or equipping), everything that isn't one fades back.
  const targeting = (!!state.pending && options.size > 0) || !!selectedHand;
  const pick = (id: string) => (isMultiPick(state) ? togglePick(id) : dispatch({ type: 'choose', player: me, cards: [id] }));
  const key = (p: PlayerId) => `${scene}-${p === me ? 'me' : 'opp'}`;

  const pressCard = (id: string) => {
    if (state.pending) {
      if (options.has(id)) pick(id);
      else inspect(id);
      return;
    }
    if (selectedHand) {
      if (handTargets(state, me, selectedHand).includes(id)) dispatch({ type: 'equip', player: me, card: selectedHand, target: id });
      else selectHand(null);
      return;
    }
    if (cardActions(state, me, id).length > 0) openMenu(id);
    else inspect(id);
  };

  const pressOracle = (p: PlayerId, i: number, o: Oracle) => {
    if (o.cards[0] && options.has(o.cards[0])) return pick(o.cards[0]); // face-down tops can be picked too (Kremlin, The Crypt)
    const action = p === me ? oracleAction(state, me, i) : null;
    if (action) dispatch(action);
    else if (o.revealed && o.cards[0]) inspect(o.cards[0]);
  };

  const cards = (p: PlayerId, ids: string[], empty: string) => (
    <FitGrid
      layoutKey={key(p)}
      items={ids}
      keyOf={(id) => id}
      maxCardWidth={max}
      emptyLabel={empty}
      renderItem={(id, size) => (
        <Pressable onPress={() => pressCard(id)} onLongPress={() => inspect(id)} delayLongPress={LONG_PRESS_MS}>
          <CardToken
            state={state}
            id={id}
            sideColor={side(p)}
            highlight={active.has(id)}
            picked={picked.includes(id)}
            assigned={state.phase === 'assignment' && state.assigned.includes(id)}
            usableGear={state.pending || selectedHand || showing ? [] : usableGear(state, me, id)}
            dim={targeting && !active.has(id)}
            {...size}
          />
        </Pressable>
      )}
    />
  );

  // The oracle reveal being played out: each pile flips (and resolves its events) on its own schedule.
  const revealOf = (p: PlayerId, i: number) => {
    if (show?.kind !== 'reveal' || show.plan.player !== p) return undefined;
    const plan = show.plan.oracles.find((o) => o.oracle === i);
    return plan ? { step: show.id, plan, delay: show.startDelay } : undefined;
  };

  const oracles = (p: PlayerId) => (
    <FitGrid
      layoutKey={key(p)}
      items={state.players[p].oracles.map((o, i) => ({ o, i }))}
      keyOf={({ i }) => String(i)}
      maxCardWidth={max}
      emptyLabel="No oracles left"
      minSlots={CONFIG.setup.oracleCount}
      renderItem={({ o, i }: { o: Oracle; i: number }, size) => (
        <Pressable
          onPress={() => pressOracle(p, i, o)}
          onLongPress={() => o.revealed && o.cards[0] && inspect(o.cards[0])}
          delayLongPress={LONG_PRESS_MS}
        >
          <OraclePile
            state={state}
            oracle={o}
            sideColor={side(p)}
            reveal={revealOf(p, i)} highlight={(p === me && !showing && !!oracleAction(state, me, i)) || (!!o.cards[0] && options.has(o.cards[0]))}
            dim={targeting && !(o.cards[0] && options.has(o.cards[0]))}
            {...size}
          />
        </Pressable>
      )}
    />
  );

  let top: ReactNode;
  let bottom: ReactNode;
  let middle: ReactNode = <PhaseLine />;

  switch (scene) {
    case 'oracles':
      top = oracles(opp);
      bottom = oracles(me);
      break;
    case 'pantheon':
      if (show?.kind === 'offers' || state.phase === 'offer') {
        // Power offer: your coins at the bottom, the opponent's hidden pick at the top (revealed once both picked).
        const reveal = show?.kind === 'offers' ? show : undefined;
        // The coins wait for the opening deal and the banner, so nothing interrupts them.
        if (!reveal && !bannerPlayed) break;
        top = <OfferSide p={opp} reveal={reveal} />;
        bottom = <OfferSide p={me} reveal={reveal} />;
        break;
      }
      if (state.phase === 'chooseFirst') {
        // Who starts: each side shows its pantheon card; the chooser taps the side that plays first.
        top = <StartSide p={opp} />;
        bottom = <StartSide p={me} />;
        break;
      }
      top = cards(opp, state.players[opp].pantheon, 'No cards in play');
      bottom = cards(me, state.players[me].pantheon, 'No cards in play');
      break;
    case 'battle': {
      top = cards(opp, state.players[opp].battlefield, 'No fighters');
      bottom = cards(me, state.players[me].battlefield, 'No fighters');
      const last = showing ? null : state.lastBattle;
      const lastText = !last ? null : last.winner === null ? 'last: tie' : last.winner === me ? `last: won ${last.margin}` : `last: lost ${last.margin}`;
      // Same line as every scene (so it never jumps); the army totals sit at its ends.
      middle = (
        <PhaseLine
          left={
            <View style={styles.versus}>
              <Text style={[styles.total, { color: COLORS.opponent }]}>{armyAttack(state, opp)}</Text>
              <Text style={styles.vs}>vs</Text>
              <Text style={[styles.total, { color: COLORS.me }]}>{armyAttack(state, me)}</Text>
            </View>
          }
          right={
            <View style={styles.side}>
              {lastText && <Text style={styles.last} numberOfLines={1}>{lastText}</Text>}
              {!showing && state.battleMode && (
                <Text style={[styles.last, styles.rule]} numberOfLines={1}>
                  {state.defs[state.cards[state.battleMode.card].defId].name}
                </Text>
              )}
            </View>
          }
        />
      );
      break;
    }
  }

  return (
    <View style={styles.scene}>
      <View style={styles.half}>{top}</View>
      {middle}
      <View style={styles.half}>{bottom}</View>
    </View>
  );
}

const native = Platform.OS !== 'web';
const COIN = 58;

/**
 * One side of the POWER offer. Yours: a coin for each amount you can offer; tap one. The opponent's
 * stays face-down ("?") until both have picked, then flips over.
 */
function OfferSide({ p, reveal }: { p: PlayerId; reveal?: Extract<ShowStep, { kind: 'offers' }> }) {
  const state = useGame((s) => s.game);
  const me = useGame((s) => s.me);
  const { dispatch } = useGame.getState();
  const mine = p === me;
  const picked = reveal ? reveal.offers[p] : state.offers[p];
  const color = mine ? COLORS.me : COLORS.opponent;
  const { offerMin, offerMax } = CONFIG.setup;
  // Once both are shown, the higher offer glows: that player chooses who starts.
  const higher = reveal && reveal.offers[p] > reveal.offers[other(p)];

  let coins: ReactNode;
  let note: string;
  if (mine && picked === null) {
    coins = Array.from({ length: offerMax - offerMin + 1 }, (_, i) => offerMin + i).map((n) => (
      <Pressable key={n} onPress={() => dispatch({ type: 'offer', player: me, amount: n })} accessibilityLabel={`Offer ${n}`}>
        <Coin value={n} glow />
      </Pressable>
    ));
    note = 'Goes to your opponent’s reserve. The higher offer chooses who starts.';
  } else if (mine) {
    coins = <Coin value={picked} glow={higher} />;
    note = reveal ? `You offered ${picked}` : 'Waiting for the opponent…';
  } else if (reveal) {
    coins = <FlipCoin value={picked ?? 0} glow={higher} />;
    note = `Opponent offered ${picked}`;
  } else {
    coins = <Coin value={null} faint={picked === null} />;
    note = picked === null ? 'Opponent is choosing…' : 'Opponent has picked';
  }

  const label = <Text style={[styles.startLabel, { color }]}>{mine ? 'Your offer' : 'Opponent’s offer'}</Text>;
  return (
    <View style={styles.start}>
      {!mine && label}
      <View style={styles.coins}>{coins}</View>
      <Text style={styles.offerNote}>{note}</Text>
      {mine && label}
    </View>
  );
}

/** A round POWER coin; face-down shows "?". */
function Coin({ value, glow, faint }: { value: number | null; glow?: boolean; faint?: boolean }) {
  return (
    <View style={faint && { opacity: 0.4 }}>
      {glow && <PulseGlow radius={COIN} />}
      <View style={[styles.coin, value === null && styles.coinBack]}>
        <Text style={[styles.coinText, value === null && styles.coinBackText]}>{value ?? '?'}</Text>
      </View>
    </View>
  );
}

/** The opponent's coin turning over to show its offer. */
function FlipCoin({ value, glow }: { value: number; glow?: boolean }) {
  const [flip] = useState(() => new Animated.Value(0));
  useEffect(() => {
    const anim = Animated.sequence([
      Animated.delay(CONFIG.ui.offerPauseMs),
      Animated.timing(flip, { toValue: 1, duration: CONFIG.ui.offerFlipMs, easing: Easing.inOut(Easing.quad), useNativeDriver: native }),
    ]);
    anim.start();
    return () => anim.stop();
  }, [flip]);
  const scaleX = flip.interpolate({ inputRange: [0, 0.5, 1], outputRange: [1, 0, 1] });
  return (
    <View style={{ width: COIN, height: COIN }}>
      <Animated.View style={[StyleSheet.absoluteFill, { opacity: flip.interpolate({ inputRange: [0, 0.5, 0.501, 1], outputRange: [1, 1, 0, 0] }), transform: [{ scaleX }] }]}>
        <Coin value={null} />
      </Animated.View>
      <Animated.View style={[StyleSheet.absoluteFill, { opacity: flip.interpolate({ inputRange: [0, 0.5, 0.501, 1], outputRange: [0, 0, 1, 1] }), transform: [{ scaleX }] }]}>
        <Coin value={value} glow={glow} />
      </Animated.View>
    </View>
  );
}

/** One side of the who-starts choice: that player's pantheon card and offer. The chooser taps a side to make it play first. */
function StartSide({ p }: { p: PlayerId }) {
  const state = useGame((s) => s.game);
  const me = useGame((s) => s.me);
  const { dispatch } = useGame.getState();
  const [size, setSize] = useState({ w: 0, h: 0 });
  const mine = state.chooser === me;
  const def = state.defs[state.players[p].pantheonCard];
  const offer = state.offers[p];
  const caption = 26;
  const cardW = Math.floor(Math.min(size.w * 0.5, (size.h - caption) / CONFIG.ui.cardAspect, CONFIG.ui.startCardMaxWidth));
  const label = `${p === me ? 'You' : 'Opponent'} · offered ${offer ?? '?'}`;
  return (
    <View style={styles.start} onLayout={(e) => setSize({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}>
      {cardW > 0 && (
        <Pressable
          disabled={!mine}
          onPress={() => dispatch({ type: 'chooseFirst', player: me, goFirst: p === me })}
          accessibilityLabel={`${p === me ? 'You play' : 'Opponent plays'} first`}
          style={styles.startCard}
        >
          {p !== me && <Text style={[styles.startLabel, { color: COLORS.opponent }]}>{label}</Text>}
          <CardFace def={def} width={cardW} glow={mine} />
          {p === me && <Text style={[styles.startLabel, { color: COLORS.me }]}>{label}</Text>}
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  start: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  startCard: { alignItems: 'center', gap: 6 },
  startLabel: { fontSize: 12, fontWeight: 'bold', letterSpacing: 1 },
  coins: { flexDirection: 'row', gap: 14, marginVertical: 12 },
  coin: { width: COIN, height: COIN, borderRadius: COIN / 2, backgroundColor: COLORS.gold, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: '#000', boxShadow: '0px 2px 5px rgba(0,0,0,0.8)' },
  coinText: { color: COLORS.bg, fontSize: 26, fontWeight: 'bold' },
  coinBack: { backgroundColor: COLORS.cardBack, borderWidth: 2, borderColor: COLORS.gold },
  coinBackText: { color: COLORS.gold },
  offerNote: { color: COLORS.muted, fontSize: 12, textAlign: 'center', paddingHorizontal: 24 },
  scene: { flex: 1 },
  half: { flex: 1, padding: 10 },
  versus: { flexDirection: 'row', alignItems: 'baseline', gap: 5 },
  total: { fontSize: 18, fontWeight: 'bold' },
  vs: { color: COLORS.muted, fontSize: 11 },
  side: { maxWidth: 110, alignItems: 'flex-end' },
  rule: { color: COLORS.gold },
  last: { color: COLORS.muted, fontSize: 10 },
});
