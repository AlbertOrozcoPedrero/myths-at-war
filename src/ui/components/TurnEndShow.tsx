import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Platform, StyleSheet, Text, View, type HostInstance } from 'react-native';
import { burst } from '../fx/registry';
import { CONFIG } from '../../config';
import { other, type GameState, type PlayerId } from '../../engine';
import { useGame } from '../../store/gameStore';
import { COLORS } from '../theme';

const native = Platform.OS !== 'web';
/** How far from the line the two totals end up when they meet. */
const MEET = 74;

/**
 * The resolution, played over the battlefield after the phase banner: each army's ATTACK pops up over it,
 * the two numbers crash together on the middle line with a flash, the winner's grows, the loser's fades,
 * and the result appears. The store times the step; this only animates it.
 */
export function TurnEndShow() {
  const show = useGame((s) => s.show[0]);
  const me = useGame((s) => s.me);
  const [height, setHeight] = useState(0);
  // 0 = hidden, 1 = over the armies, 2 = met on the line.
  const [clash] = useState(() => new Animated.Value(0));
  const [flash] = useState(() => new Animated.Value(0));
  const [result] = useState(() => new Animated.Value(0));
  const layer = useRef<HostInstance>(null);

  useEffect(() => {
    if (show?.kind !== 'resolution') return;
    const u = CONFIG.ui;
    clash.setValue(0);
    flash.setValue(0);
    result.setValue(0);
    const anim = Animated.sequence([
      Animated.delay(u.phaseBannerOpenMs + u.phaseBannerMs + u.phaseBannerCollapseMs),
      Animated.timing(clash, { toValue: 1, duration: u.clashInMs, easing: Easing.out(Easing.back(1.6)), useNativeDriver: native }),
      Animated.delay(u.clashPauseMs),
      Animated.timing(clash, { toValue: 2, duration: u.clashMs, easing: Easing.in(Easing.quad), useNativeDriver: native }),
    ]);
    // The totals meet: sparks, a flash and a shockwave over the loser's army (Skia, on the board's effects canvas).
    const impact = () =>
      layer.current?.measureInWindow((x, y, w, h) => {
        const winner = show.result.winner;
        burst({ kind: 'clash', x: x + w / 2, y: y + h / 2, toward: winner === null ? 0 : winner === me ? -1 : 1 });
      });
    const after = Animated.parallel([
        Animated.sequence([
          Animated.timing(flash, { toValue: 1, duration: 70, useNativeDriver: native }),
          Animated.timing(flash, { toValue: 0, duration: 420, useNativeDriver: native }),
        ]),
        Animated.timing(result, { toValue: 1, duration: 320, easing: Easing.out(Easing.cubic), useNativeDriver: native }),
      ]);
    anim.start(({ finished }) => {
      if (!finished) return;
      impact();
      after.start();
    });
    return () => {
      anim.stop();
      after.stop();
    };
  }, [show, me, clash, flash, result]);

  if (show?.kind !== 'resolution') return null;
  const { before, result: battle } = show;
  const opp = other(me);
  const winner = battle.winner;

  // Each total starts over its army (a quarter of the scene from the line) and ends just off the line.
  const quarter = height / 4;
  const number = (p: PlayerId) => {
    const sign = p === me ? 1 : -1;
    const won = winner === p;
    const lost = winner !== null && !won;
    return (
      <Animated.Text
        key={p}
        style={[
          styles.total,
          { color: p === me ? COLORS.me : COLORS.opponent },
          {
            opacity: Animated.add(
              clash.interpolate({ inputRange: [0, 0.4, 2], outputRange: [0, 1, 1], extrapolate: 'clamp' }),
              result.interpolate({ inputRange: [0, 1], outputRange: [0, lost ? -0.65 : winner === null ? -0.3 : 0] }),
            ),
            transform: [
              { translateY: clash.interpolate({ inputRange: [0, 1, 2], outputRange: [sign * quarter, sign * quarter, sign * MEET] }) },
              { scale: Animated.add(clash.interpolate({ inputRange: [0, 1, 2], outputRange: [0.3, 1, 1] }), result.interpolate({ inputRange: [0, 1], outputRange: [0, won ? 0.35 : lost ? -0.25 : 0] })) },
            ],
          },
        ]}
      >
        {battle.attack[p]}
      </Animated.Text>
    );
  };
  const { title, detail } = describe(before, battle.winner, battle.margin, me);

  return (
    <View ref={layer} style={styles.layer} pointerEvents="none" onLayout={(e) => setHeight(e.nativeEvent.layout.height)}>
      {height > 0 && (
        <>
          {number(opp)}
          {number(me)}
          {/* The impact: a bright streak bursts out along the line. */}
          <Animated.View style={[styles.flash, { opacity: flash, transform: [{ scaleX: flash.interpolate({ inputRange: [0, 1], outputRange: [1, 0.15] }) }] }]} />
          <Animated.View style={[styles.result, { opacity: result, transform: [{ scale: result.interpolate({ inputRange: [0, 1], outputRange: [0.85, 1] }) }] }]}>
            <Text style={[styles.title, { color: winner === null ? COLORS.text : winner === me ? COLORS.me : COLORS.opponent }]}>{title}</Text>
            {detail && <Text style={styles.detail}>{detail}</Text>}
          </Animated.View>
        </>
      )}
    </View>
  );
}

/** The result in words: who won by how much, and what that does under this turn's rule. */
function describe(state: GameState, winner: PlayerId | null, margin: number, me: PlayerId): { title: string; detail: string | null } {
  if (winner === null) return { title: 'Tie', detail: 'Nothing happens' };
  const you = winner === me;
  const title = you ? `You win by ${margin}` : `You lose by ${margin}`;
  const W = you ? 'You' : 'Opponent';
  const s = you ? '' : 's';
  const mode = state.battleMode;
  const rule = mode ? `${state.defs[state.cards[mode.card].defId].name}: ` : '';
  switch (mode?.mode ?? 'normal') {
    case 'normal':
      return { title, detail: `${rule}${you ? 'Opponent loses' : 'You lose'} ${margin} POWER` };
    case 'winnerGainsMargin':
      return { title, detail: `${rule}${W} gain${s} ${margin} POWER` };
    case 'destroyUpToMargin':
      return { title, detail: `${rule}${W} destroy${you ? '' : 's'} a character with MAX POWER ≤ ${margin}` };
    case 'stealResource':
      return { title, detail: `${rule}${W} take${s} a resource with cost ≤ ${margin}` };
    case 'controlEnemy':
      return { title, detail: `${rule}${W} take${s} an enemy with MAX POWER ≤ ${Math.floor(margin / 2)}` };
    case 'silencePantheon':
      return { title, detail: `${rule}${you ? "the opponent's" : 'your'} pantheon is silenced` };
    case 'apsu':
      return { title, detail: `${rule}${W} choose${s} a reward` };
  }
}

const styles = StyleSheet.create({
  layer: { ...StyleSheet.absoluteFill, zIndex: 11, alignItems: 'center', justifyContent: 'center' },
  total: {
    position: 'absolute',
    fontSize: 52,
    lineHeight: 60,
    height: 60,
    marginTop: -30,
    top: '50%',
    fontWeight: 'bold',
    textShadowColor: 'rgba(0,0,0,0.9)',
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 6,
  },
  flash: { position: 'absolute', left: 0, right: 0, height: 4, marginTop: -2, top: '50%', backgroundColor: COLORS.glow, boxShadow: '0px 0px 14px 6px rgba(255,236,170,0.8)' },
  result: {
    position: 'absolute',
    top: '50%',
    marginTop: -28,
    height: 56,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
    paddingVertical: 6,
    backgroundColor: 'rgba(20,17,28,0.94)',
    borderTopWidth: 2,
    borderBottomWidth: 2,
    borderColor: COLORS.gold,
    left: 0,
    right: 0,
  },
  title: { fontSize: 20, fontWeight: 'bold', letterSpacing: 1 },
  detail: { color: COLORS.text, fontSize: 12, marginTop: 2, textAlign: 'center' },
});
