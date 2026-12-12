import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Platform, StyleSheet, Text, View, type HostInstance } from 'react-native';
import { burst } from '../fx/registry';
import { hitReserve, measureReserve, shake, shakeX } from '../fx/impact';
import { measureTargets } from '../dropTargets';
import { CONFIG } from '../../config';
import { attackOf, other, type GameState, type Mythology, type PlayerId } from '../../engine';
import { darkNumbers, mythIconOf, typeColor } from '../cardStyle';
import { chipFont } from './CardFace';
import { NumberBadge } from './NumberBadge';
import { clashGatherMs, useGame } from '../../store/gameStore';
import { COLORS, MYTHOLOGY_COLORS } from '../theme';

const native = Platform.OS !== 'web';
/** Totals' distance from the line (px): waiting while the numbers fly in, touching at the impact, then bounced back clear of the result. */
const MEET = 30;
const REST = 74;
const GATHER = 128;
/** The army totals' badge size (px). */
const BIG = 68;

/** A character's STRENGTH flying from its card into its army's total (positions in the layer, px). */
/** The margin flying from the winner's total to a reserve on a bar (layer px). */
interface Chip {
  player: PlayerId;
  delta: number;
  from: { x: number; y: number };
  to: { x: number; y: number };
}

interface Flyer {
  key: string;
  player: PlayerId;
  value: number;
  /** The card's STRENGTH badge, copied: its top left in the layer, size, color and icon. */
  from: { x: number; y: number };
  size: number;
  color: string;
  icon?: Mythology;
  /** Black digits (a Greek character's STRENGTH, `darkNumbers()`). */
  dark?: boolean;
  delay: number;
}

/**
 * The resolution, played over the battlefield after the phase banner (under a dark veil): each army's total badge pops up at 0 near
 * the line, then a copy of each character's STRENGTH badge flies off its card and sinks into it like a drop into a bubble, left to right, both armies at once,
 * the total counting up as each lands. Then the two totals crash together on the line with sparks, the
 * loser's half shakes, a changed reserve shows how much on its bar, the winner's total grows, the loser's
 * fades, and the result appears. The store times the step (`showStepMs`); this only animates it.
 */
export function TurnEndShow() {
  const show = useGame((s) => s.show[0]);
  const me = useGame((s) => s.me);
  const [box, setBox] = useState({ w: 0, h: 0 });
  const height = box.h;
  // 0 = hidden, 1 = waiting near the line, 2 = met on the line.
  const [clash] = useState(() => new Animated.Value(0));
  const [result] = useState(() => new Animated.Value(0));
  const [veil] = useState(() => new Animated.Value(0));
  // Each total's bubble wobble as a badge sinks into it.
  const [gulps] = useState(() => [new Animated.Value(0), new Animated.Value(0)]);
  // After the impact: the winner running over the loser into its half (0..1), then exploding there (0..1), or on a tie both cracking, then bursting under the TIE stamp.
  const [run] = useState(() => new Animated.Value(0));
  const [boom] = useState(() => new Animated.Value(0));
  const [crack] = useState(() => new Animated.Value(0));
  const [tie] = useState(() => new Animated.Value(0));
  const [chips, setChips] = useState<Chip[]>([]);
  const [flyers, setFlyers] = useState<Flyer[]>([]);
  const [sums, setSums] = useState<[number, number]>([0, 0]);
  const layer = useRef<HostInstance>(null);
  // Once the totals read the engine's numbers, a number still landing doesn't add to them again.
  const settled = useRef(false);
  // A badge sinking into a total: it swells and wobbles like a bubble swallowing a drop.
  const gulpRef = useRef((p: PlayerId) => {
    const g = gulps[p];
    g.setValue(1);
    Animated.spring(g, { toValue: 0, friction: 3, tension: 170, useNativeDriver: native }).start();
  });
  const resolution = show?.kind === 'resolution' ? show : null;

  useEffect(() => {
    if (!resolution) return;
    const u = CONFIG.ui;
    const { before, result: battle } = resolution;
    clash.setValue(0);
    result.setValue(0);
    veil.setValue(0);
    run.setValue(0);
    boom.setValue(0);
    crack.setValue(0);
    tie.setValue(0);
    gulps.forEach((g) => g.setValue(0));
    let stopped = false;
    const timers: ReturnType<typeof setTimeout>[] = [];
    const later = (ms: number, fn: () => void) => timers.push(setTimeout(() => !stopped && fn(), ms));
    const gather = clashGatherMs(before);
    // A side with no characters on the battlefield has no total: no bubble, nothing to hit.
    const present = [0, 1].map((p) => before.players[p].battlefield.length > 0);
    const banner = u.phaseBannerOpenMs + u.phaseBannerMs + u.phaseBannerCollapseMs;

    // After the banner: the totals pop up at 0, and the numbers start flying from the cards, left to right.
    later(banner, () => {
      Animated.timing(veil, { toValue: 1, duration: u.clashVeilMs, useNativeDriver: native }).start();
      Animated.timing(clash, { toValue: 1, duration: u.clashInMs, easing: Easing.out(Easing.back(1.6)), useNativeDriver: native }).start();
      const ids = [...before.players[0].battlefield, ...before.players[1].battlefield];
      const asked = Date.now();
      layer.current?.measureInWindow((lx, ly) =>
        measureTargets(ids).then((boxes) => {
          if (stopped) return;
          // Measuring takes a moment: start the flights that much sooner, so the last lands on time.
          const late = Date.now() - asked;
          const out: Flyer[] = [];
          for (const p of [0, 1] as PlayerId[]) {
            // Row by row from the top, left to right in each row.
            const army = before.players[p].battlefield
              .filter((id) => boxes.has(id))
              .sort((a, b) => {
                const ra = boxes.get(a)!;
                const rb = boxes.get(b)!;
                return Math.abs(ra.y - rb.y) > ra.height / 2 ? ra.y - rb.y : ra.x - rb.x;
              });
            army.forEach((id, i) => {
              const r = boxes.get(id)!;
              // The STRENGTH badge, where the card face draws it (`CornerChips`): the card's top left corner; the card sits at the bottom of its slot.
              const cardW = Math.min(r.width, r.height / u.cardAspect);
              const left = r.x + (r.width - cardW) / 2;
              const top = r.y + r.height - cardW * u.cardAspect;
              const inset = Math.max(1, Math.round(cardW * u.cardBadgeInset));
              const def = before.defs[before.cards[id].defId];
              out.push({
                key: `${p}-${id}`,
                player: p,
                value: attackOf(before, id),
                from: { x: left + inset - lx, y: top + inset - ly },
                size: Math.round(chipFont(cardW) * 1.9),
                color: typeColor(def),
                icon: mythIconOf(def),
                dark: darkNumbers(def),
                delay: Math.max(0, u.clashInMs + i * u.clashStepMs - late),
              });
            });
          }
          setFlyers(out);
        }),
      );
    });

    // Every number has landed: the totals read the engine's (a rule can add to them), pause, then clash.
    const meet = banner + u.clashInMs + gather + u.clashPauseMs;
    settled.current = false;
    later(meet - u.clashPauseMs, () => {
      settled.current = true;
      setSums([battle.attack[0], battle.attack[1]]);
    });
    later(meet, () =>
      Animated.timing(clash, { toValue: 2, duration: u.clashMs, easing: Easing.in(Easing.quad), useNativeDriver: native }).start(({ finished }) => {
        if (!finished || stopped) return;
        const winner = battle.winner;
        layer.current?.measureInWindow((lx, ly, lw, lh) => {
          const at = (y: number) => ({ x: lx + lw / 2, y: ly + lh / 2 + y });
          // The impact: sparks along the line (only when two totals meet there).
          if (present[0] && present[1]) burst({ kind: 'clash', ...at(0) });
          if (winner === null && !present[0] && !present[1]) {
            // Nobody on the battlefield: no totals, just TIE.
            Animated.timing(tie, { toValue: 1, duration: u.clashTieMs, easing: Easing.out(Easing.back(1.4)), useNativeDriver: native }).start();
            return;
          }
          if (winner === null) {
            // A tie: the totals bounce back, crack, then burst as TIE stamps onto the line.
            Animated.sequence([
              Animated.timing(clash, { toValue: 3, duration: u.clashBounceMs, easing: Easing.out(Easing.back(2)), useNativeDriver: native }),
              Animated.timing(crack, { toValue: 1, duration: u.clashCrackMs, easing: Easing.linear, useNativeDriver: native }),
              Animated.timing(tie, { toValue: 1, duration: u.clashTieMs, easing: Easing.out(Easing.back(1.4)), useNativeDriver: native }),
            ]).start();
            return;
          }
          // The winner runs over the loser without slowing down: the loser's total is blown apart on the spot, and
          // the winner's plows on through, counting down by the loser's STRENGTH, carrying the margin into the loser's half.
          const loser = other(winner);
          const side = loser === me ? 1 : -1;
          const into = side * GATHER;
          // An empty side has no total to blow apart: the winner's just flies on into that half.
          if (present[loser]) burst({ kind: 'shatter', ...at(side * MEET), radius: BIG / 2, orbColor: MYTHOLOGY_COLORS[before.players[loser].mythology], shardColor: loser === me ? COLORS.me : COLORS.opponent, toward: side as -1 | 1, power: 1 });
          const steps = Math.min(battle.attack[loser], 12);
          for (let k = 1; k <= steps; k++)
            later((u.clashRunMs * 0.7 * k) / steps, () => {
              const v = Math.round(battle.attack[winner] - (battle.attack[loser] * k) / steps);
              setSums((s) => (winner === 0 ? [v, s[1]] : [s[0], v]));
            });
          // Easing out from the rush's speed, so the charge never stops at the line.
          Animated.timing(run, { toValue: 1, duration: u.clashRunMs, easing: Easing.out(Easing.quad), useNativeDriver: native }).start(({ finished: ran }) => {
            if (!ran || stopped) return;
            // Other battle rules (destroy, steal…) explain themselves in words.
            if (before.battleMode && before.battleMode.mode !== 'normal') Animated.timing(result, { toValue: 1, duration: 320, easing: Easing.out(Easing.cubic), useNativeDriver: native }).start();
            later(u.clashBoomDelayMs, () => {
              // The leftover explodes in the loser's half: the half shakes and the margin flies off to the reserve it changes.
              burst({ kind: 'shatter', ...at(into), radius: BIG / 2, orbColor: MYTHOLOGY_COLORS[before.players[winner].mythology], shardColor: winner === me ? COLORS.me : COLORS.opponent, toward: side as -1 | 1, power: 0.5 });
              shake(loser === me ? 'bottom' : 'top');
              Animated.timing(boom, { toValue: 1, duration: u.clashBoomMs, easing: Easing.out(Easing.cubic), useNativeDriver: native }).start();
              const live = useGame.getState().game;
              const changed = ([0, 1] as PlayerId[]).map((p) => ({ p, delta: live.players[p].reserve - before.players[p].reserve })).filter((c) => c.delta !== 0);
              Promise.all(changed.map((c) => measureReserve(c.p))).then((rects) => {
                if (stopped) return;
                const from = { x: lw / 2, y: lh / 2 + into };
                const out: Chip[] = [];
                changed.forEach((c, k) => {
                  const r = rects[k];
                  if (r) out.push({ player: c.p, delta: c.delta, from, to: { x: r.x + r.width / 2 - lx, y: r.y + r.height / 2 - ly } });
                  else hitReserve(c.p, c.delta);
                });
                setChips(out);
              });
            });
          });
        });
      }),
    );
    // The veil lifts just before the step ends.
    later(meet + u.clashMs + u.resolutionHoldMs - u.clashVeilMs, () => Animated.timing(veil, { toValue: 0, duration: u.clashVeilMs, useNativeDriver: native }).start());
    return () => {
      stopped = true;
      timers.forEach(clearTimeout);
      clash.stopAnimation();
      result.stopAnimation();
      veil.stopAnimation();
      run.stopAnimation();
      boom.stopAnimation();
      crack.stopAnimation();
      tie.stopAnimation();
      // Cleared here, ready for the next battle.
      setFlyers([]);
      setChips([]);
      setSums([0, 0]);
    };
  }, [resolution, me, clash, result, veil, run, boom, crack, tie, gulps]);

  if (!resolution) return null;
  const { before, result: battle } = resolution;
  const opp = other(me);
  const winner = battle.winner;


  const total = (p: PlayerId) => {
    // No characters there: no bubble.
    if (before.players[p].battlefield.length === 0) return null;
    const sign = p === me ? 1 : -1;
    const lost = winner !== null && winner !== p;
    const g = gulps[p];
    const won = winner === p;
    // Nothing on the other side to hit: no swell as it crosses the line.
    const hits = before.players[other(p)].battlefield.length > 0;
    // The winner's total runs from its side of the line into the middle of the loser's half; the loser's bursts as it's hit.
    const runTo = won ? -sign * GATHER - sign * MEET : 0;
    return (
      <Animated.View
        key={p}
        style={[
          styles.total,
          {
            // Fading with the veil at the end; the loser's as it sinks into the winner's, both on a tie as they burst.
            opacity: Animated.multiply(
              Animated.multiply(veil, clash.interpolate({ inputRange: [0, 0.4, 2], outputRange: [0, 1, 1], extrapolate: 'clamp' })),
              Animated.multiply(
                Animated.multiply(
                  run.interpolate({ inputRange: [0, 0.06, 1], outputRange: [1, lost ? 0 : 1, lost ? 0 : 1] }),
                  boom.interpolate({ inputRange: [0, 0.3, 1], outputRange: [1, won ? 0.8 : 1, won ? 0 : 1] }),
                ),
                tie.interpolate({ inputRange: [0, 0.6, 1], outputRange: [1, 0, 0] }),
              ),
            ),
            transform: [
              { translateX: shakeX(crack) },
              { translateY: Animated.add(clash.interpolate({ inputRange: [0, 1, 2, 3], outputRange: [sign * GATHER, sign * GATHER, sign * MEET, sign * REST] }), run.interpolate({ inputRange: [0, 1], outputRange: [0, lost ? 0 : runTo] })) },
              {
                scale: Animated.multiply(
                  clash.interpolate({ inputRange: [0, 1, 2], outputRange: [0.3, 1, 1], extrapolate: 'clamp' }),
                  Animated.multiply(
                    Animated.multiply(
                      run.interpolate({ inputRange: [0, 0.06, 0.3, 1], outputRange: [1, lost ? 1.5 : hits ? 1.12 : 1, lost ? 1.5 : hits ? 1.05 : 1, 1] }),
                      boom.interpolate({ inputRange: [0, 1], outputRange: [1, won ? 2 : 1] }),
                    ),
                    tie.interpolate({ inputRange: [0, 1], outputRange: [1, 1.5] }),
                  ),
                ),
              },
            ],
          },
        ]}
      >
        <Animated.View
          style={[
            styles.fill,
            {
              transform: [
                { scaleX: g.interpolate({ inputRange: [0, 1], outputRange: [1, 1.26] }) },
                { scaleY: g.interpolate({ inputRange: [0, 1], outputRange: [1, 1.14] }) },
              ],
            },
          ]}
        >
          <NumberBadge value={String(sums[p])} size={BIG} color={p === me ? COLORS.me : COLORS.opponent} icon={before.players[p].mythology} />
        </Animated.View>
      </Animated.View>
    );
  };
  const detail = describe(before, battle.winner, battle.margin, me).detail;

  return (
    <View ref={layer} style={styles.layer} pointerEvents="none" onLayout={(e) => setBox({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}>
      {height > 0 && (
        <>
          <Animated.View style={[styles.veil, { opacity: veil.interpolate({ inputRange: [0, 1], outputRange: [0, CONFIG.ui.clashVeilOpacity] }) }]} />
          {total(opp)}
          {total(me)}
          {flyers.map((f) => (
            <FlyingBadge
              key={f.key}
              flyer={f}
              to={{ x: box.w / 2, y: height / 2 + (f.player === me ? 1 : -1) * GATHER }}
              onLand={() => {
                gulpRef.current(f.player);
                if (!settled.current) setSums((s) => (f.player === 0 ? [s[0] + f.value, s[1]] : [s[0], s[1] + f.value]));
              }}
            />
          ))}
          {chips.map((c) => (
            <FlyingChip key={c.player} chip={c} onLand={() => hitReserve(c.player, c.delta)} />
          ))}
          <Animated.Text
            style={[
              styles.tie,
              { opacity: Animated.multiply(veil, tie.interpolate({ inputRange: [0, 0.3, 1], outputRange: [0, 1, 1] })), transform: [{ scale: tie.interpolate({ inputRange: [0, 1], outputRange: [2.4, 1] }) }] },
            ]}
          >
            TIE
          </Animated.Text>
          {detail && (
            <Animated.View style={[styles.result, { opacity: Animated.multiply(veil, result), transform: [{ scale: result.interpolate({ inputRange: [0, 1], outputRange: [0.85, 1] }) }] }]}>
              <Text style={styles.detail}>{detail}</Text>
            </Animated.View>
          )}
        </>
      )}
    </View>
  );
}

/** The margin flying from the winner's total to the reserve it changes, landing on the bar's number. */
function FlyingChip({ chip, onLand }: { chip: Chip; onLand: () => void }) {
  const [t] = useState(() => new Animated.Value(0));
  useEffect(() => {
    const anim = Animated.timing(t, { toValue: 1, duration: CONFIG.ui.reserveFlyMs, easing: Easing.inOut(Easing.cubic), useNativeDriver: native });
    anim.start(({ finished }) => finished && onLand());
    return () => anim.stop();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [t]);
  return (
    <Animated.Text
      style={[
        styles.chip,
        { left: chip.from.x - 50, top: chip.from.y - 22, color: chip.delta < 0 ? COLORS.danger : COLORS.gold },
        {
          opacity: t.interpolate({ inputRange: [0, 0.1, 0.85, 1], outputRange: [0, 1, 1, 0] }),
          transform: [
            { translateX: t.interpolate({ inputRange: [0, 1], outputRange: [0, chip.to.x - chip.from.x] }) },
            { translateY: t.interpolate({ inputRange: [0, 1], outputRange: [0, chip.to.y - chip.from.y] }) },
            { scale: t.interpolate({ inputRange: [0, 0.15, 1], outputRange: [0.6, 1.3, 0.55] }) },
          ],
        },
      ]}
    >
      {chip.delta > 0 ? `+${chip.delta}` : chip.delta}
    </Animated.Text>
  );
}

/**
 * A copy of a card's STRENGTH badge flying into its army's total (`to` = the total's center in the layer):
 * it pops off the card, then shrinks as it sinks into the big badge.
 */
function FlyingBadge({ flyer, to, onLand }: { flyer: Flyer; to: { x: number; y: number }; onLand: () => void }) {
  const [t] = useState(() => new Animated.Value(0));
  useEffect(() => {
    const anim = Animated.sequence([Animated.delay(flyer.delay), Animated.timing(t, { toValue: 1, duration: CONFIG.ui.clashFlyMs, easing: Easing.in(Easing.quad), useNativeDriver: native })]);
    anim.start(({ finished }) => finished && onLand());
    return () => anim.stop();
    // onLand changes every render; the flight only needs to start once.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [t, flyer.delay]);
  const { size } = flyer;
  const dx = to.x - (flyer.from.x + size / 2);
  const dy = to.y - (flyer.from.y + size / 2);
  return (
    <Animated.View
      pointerEvents="none"
      style={[
        styles.flying,
        { left: flyer.from.x, top: flyer.from.y, width: size, height: size },
        {
          opacity: t.interpolate({ inputRange: [0, 0.02, 0.85, 1], outputRange: [0, 1, 1, 0] }),
          transform: [
            { translateX: t.interpolate({ inputRange: [0, 1], outputRange: [0, dx] }) },
            { translateY: t.interpolate({ inputRange: [0, 1], outputRange: [0, dy] }) },
            { scale: t.interpolate({ inputRange: [0, 0.12, 0.7, 1], outputRange: [1, 1.35, 1.1, 0.45] }) },
          ],
        },
      ]}
    >
      <NumberBadge value={String(flyer.value)} size={size} color={flyer.color} icon={flyer.icon} dark={flyer.dark} />
    </Animated.View>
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
  total: { position: 'absolute', top: '50%', marginTop: -BIG / 2, width: BIG, height: BIG },
  fill: { width: BIG, height: BIG },
  veil: { ...StyleSheet.absoluteFill, backgroundColor: '#05040a' },
  flying: { position: 'absolute', zIndex: 2 },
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
  chip: { position: 'absolute', zIndex: 3, width: 100, height: 44, lineHeight: 44, textAlign: 'center', fontSize: 34, fontWeight: 'bold', textShadowColor: '#000', textShadowRadius: 6 },
  tie: { position: 'absolute', top: '50%', marginTop: -32, height: 64, lineHeight: 64, fontSize: 54, fontWeight: 'bold', letterSpacing: 10, color: COLORS.gold, textShadowColor: '#000', textShadowRadius: 8 },
  detail: { color: COLORS.text, fontSize: 12, marginTop: 2, textAlign: 'center' },
});
