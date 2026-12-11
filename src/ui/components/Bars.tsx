import { leaveGame } from '../leaveGame';
import { useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Animated, Easing, Image, Modal, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { CONFIG } from '../../config';
import { other, type GameState, type PlayerId } from '../../engine';
import { typeColor } from '../cardStyle';
import { Art } from './CardFace';
import { NumberBadge } from './NumberBadge';
import { PixelButton } from './PixelButton';
import { onReserveHit, registerReserve } from '../fx/impact';
import { useGame } from '../../store/gameStore';
import { COLORS, PIXEL_BORDER } from '../theme';

function pantheonName(state: GameState, p: PlayerId) {
  return state.defs[state.players[p].pantheonCard].name;
}

/** A player's pantheon card, small (no gem: the user's call, 2026-12-09). */
function PantheonThumb({ state, player }: { state: GameState; player: PlayerId }) {
  const def = state.defs[state.cards[state.players[player].pantheonId].defId];
  const w = CONFIG.ui.barThumbWidth;
  return (
    <View>
      <View style={[styles.thumb, { width: w, height: Math.round(w * CONFIG.ui.cardAspect), borderColor: typeColor(def) }]}>
        <Art def={def} size={w * 0.6} />
      </View>
    </View>
  );
}

const native = Platform.OS !== 'web';

/** Who goes first this turn (the active player), once the game has started. */
const goesFirst = (state: GameState, p: PlayerId) => state.phase !== 'offer' && state.phase !== 'chooseFirst' && state.active === p;

const LAUREL = require('../../../assets/ui/laurel.png');

/**
 * The laurel wreath of the player who goes first this turn (the user, 2026-12-11; it replaced a crown): gold branches
 * with a thick black outline around their reserve badge, open at the top. The picture is drawn by
 * `scripts/ui-art/laurel.mjs`; it sits behind the badge, centered on it. `size` is the badge's size.
 */
function Laurel({ size }: { size: number }) {
  const s = Math.round(size * CONFIG.ui.laurelScale);
  return <Image source={LAUREL} pointerEvents="none" style={{ position: 'absolute', left: (size - s) / 2, top: (size - s) / 2, width: s, height: s }} />;
}

interface Hit {
  id: number;
  delta: number;
  t: Animated.Value;
}
let hitId = 0;

/**
 * A reserve number; when the battle changes it, the change (-3, +2) floats off it (up, or `down` on the top bar) and
 * fades, and the number shows the new reserve right away (the board catches up when the battle step ends).
 */
function Reserve({ player, value, down, me, mythology, first }: { player: PlayerId; value: number; down?: boolean; me: PlayerId; mythology: GameState['players'][number]['mythology']; first?: boolean }) {
  const [hits, setHits] = useState<Hit[]>([]);
  // The change already shown, until the board's state reaches it.
  const [shift, setShift] = useState({ base: value, by: 0 });
  const shown = value + (shift.base === value ? shift.by : 0);
  useEffect(
    () =>
      onReserveHit((p, delta) => {
        if (p !== player) return;
        setShift((s) => ({ base: value, by: (s.base === value ? s.by : 0) + delta }));
        const hit = { id: ++hitId, delta, t: new Animated.Value(0) };
        setHits((h) => [...h, hit]);
        Animated.timing(hit.t, { toValue: 1, duration: CONFIG.ui.reserveHitMs, easing: Easing.out(Easing.cubic), useNativeDriver: native }).start(() =>
          setHits((h) => h.filter((x) => x.id !== hit.id)),
        );
      }),
    [player, value],
  );
  return (
    <View ref={(v) => registerReserve(player, v)} collapsable={false}>
      {first && <Laurel size={CONFIG.ui.barBadgeSize} />}
      <NumberBadge style={styles.inBar} value={String(shown)} size={CONFIG.ui.barBadgeSize} color={player === me ? COLORS.me : COLORS.opponent} icon={mythology} />
      {hits.map((h) => (
        <Animated.Text
          key={h.id}
          pointerEvents="none"
          style={[
            styles.hit,
            { color: h.delta < 0 ? COLORS.danger : COLORS.gold },
            {
              opacity: h.t.interpolate({ inputRange: [0, 0.1, 0.7, 1], outputRange: [0, 1, 1, 0] }),
              transform: [{ translateY: h.t.interpolate({ inputRange: [0, 1], outputRange: [0, down ? 22 : -22] }) }, { scale: h.t.interpolate({ inputRange: [0, 0.15, 1], outputRange: [0.6, 1.25, 1] }) }],
            },
          ]}
        >
          {h.delta > 0 ? `+${h.delta}` : h.delta}
        </Animated.Text>
      ))}
    </View>
  );
}

/** Opponent info, thin: their pantheon card (glowing while its ability is unused), reserve badge, name, hand and turn. */
export function TopBar({ state, me }: { state: GameState; me: PlayerId }) {
  const opp = other(me);
  const pl = state.players[opp];
  const { inspect } = useGame.getState();
  return (
    <View style={styles.bar}>
      {/* Their pantheon, reserve and name: tap any of it to read their pantheon card. */}
      <Pressable onPress={() => inspect(pl.pantheonId)} hitSlop={6} style={styles.group} accessibilityLabel={pantheonName(state, opp)}>
        <PantheonThumb state={state} player={opp} />
        <Reserve player={opp} value={pl.reserve} down me={me} mythology={pl.mythology} first={goesFirst(state, opp)} />
        <Text style={[styles.side, { color: COLORS.opponent }]} numberOfLines={1}>
          {pantheonName(state, opp)}
        </Text>
      </Pressable>
      <Text style={styles.info} numberOfLines={1}>
        hand {pl.hand.length} · turn {Math.max(1, state.turn)}
      </Text>
      <Options />
    </View>
  );
}

/** The options button (☰) and its menu: back to the game, or leave it (a test goes back to the Test list). */
function Options() {
  const [open, setOpen] = useState(false);
  const { test } = useLocalSearchParams<{ test?: string }>();
  const leave = () => {
    setOpen(false);
    // Back to the screen already under the game (the game screen closes): replacing it would pile up another
    // copy of that screen under every game, all still running.
    leaveGame(test ? 'tests' : 'menu');
  };
  return (
    <>
      <Pressable onPress={() => setOpen(true)} hitSlop={8} style={styles.options} accessibilityLabel="Options">
        <Text style={styles.optionsText}>☰</Text>
      </Pressable>
      <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)}>
        <Pressable style={styles.scrim} onPress={() => setOpen(false)} accessibilityLabel="Close options">
          <Pressable style={styles.menu} onPress={() => {}}>
            <Text style={styles.menuTitle}>Options</Text>
            <PixelButton primary label="Resume" onPress={() => setOpen(false)} />
            <PixelButton label={test ? 'Back to tests' : 'Main menu'} onPress={leave} />
          </Pressable>
        </Pressable>
      </Modal>
    </>
  );
}

interface BottomProps {
  state: GameState;
  me: PlayerId;
  /** Your pantheon card: tap the bar's left part (card, reserve or name) to use its ability or read it. */
  pantheon: { onPress: () => void };
  /** What to do or wait for now, when it says more than the phase's name (the middle line shows that). */
  status: string | null;
}

/** Your info, thin: your pantheon card, reserve badge, name, and what's going on when there's more to say than the phase. */
export function BottomBar({ state, me, pantheon, status }: BottomProps) {
  return (
    <View style={styles.bar}>
      <Pressable onPress={pantheon.onPress} hitSlop={6} style={[styles.group, styles.grow]} accessibilityLabel={pantheonName(state, me)}>
        <PantheonThumb state={state} player={me} />
        <Reserve player={me} value={state.players[me].reserve} me={me} mythology={state.players[me].mythology} first={goesFirst(state, me)} />
        <View style={styles.who}>
          <Text style={[styles.name, { color: COLORS.me }]} numberOfLines={1}>
            {pantheonName(state, me)}
          </Text>
          {status && (
            <Text style={styles.phase} numberOfLines={1}>
              {status}
            </Text>
          )}
        </View>
      </Pressable>
    </View>
  );
}

interface ActionProps {
  main: { label: string; onPress: () => void; waiting?: boolean };
  secondary?: { label: string; onPress: () => void } | null;
}

/**
 * The main button (Pass, Confirm, Done…) and an optional second one (Reset), on your side of the middle line at its
 * right end, where the opponent's PASSED chip shows on theirs. After you pass, your PASSED chip (same size) takes its place.
 */
export function ActionButtons({ main, secondary }: ActionProps) {
  return (
    <View style={styles.actions} pointerEvents="box-none">
      {secondary && (
        <Pressable onPress={secondary.onPress} style={({ pressed }) => [styles.second, pressed && styles.mainPressed]}>
          <Text style={styles.secondText}>{secondary.label}</Text>
        </Pressable>
      )}
      <Pressable
        onPress={main.onPress}
        disabled={main.waiting}
        style={({ pressed }) => [styles.main, main.waiting && styles.waiting, pressed && styles.mainPressed]}
      >
        <Text style={[styles.mainText, main.waiting && styles.waitingText]}>{main.label}</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    height: CONFIG.ui.barHeight,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    backgroundColor: COLORS.panel,
  },
  thumb: { borderWidth: 1.5, borderRadius: 2, overflow: 'hidden', backgroundColor: COLORS.panel },
  inBar: { position: 'relative' },
  group: { flexDirection: 'row', alignItems: 'center', gap: 8, flexShrink: 1 },
  grow: { flex: 1 },
  actions: { position: 'absolute', right: 10, top: '50%', marginTop: CONFIG.ui.passedChipGap, flexDirection: 'row', gap: 6, zIndex: 7 },
  who: { flex: 1, justifyContent: 'center' },
  name: { fontSize: 12, fontWeight: 'bold', lineHeight: 14 },
  options: { paddingHorizontal: 2 },
  optionsText: { color: COLORS.muted, fontSize: 18 },
  scrim: { flex: 1, backgroundColor: 'rgba(8,6,12,0.72)', alignItems: 'center', justifyContent: 'center' },
  menu: { ...PIXEL_BORDER, borderColor: COLORS.gold, backgroundColor: COLORS.panel, padding: 16, gap: 10, minWidth: 220 },
  menuTitle: { color: COLORS.gold, fontSize: 15, fontWeight: 'bold', textAlign: 'center', letterSpacing: 1, marginBottom: 4 },
  side: { fontSize: 12, fontWeight: 'bold', flexShrink: 1 },
  hit: { position: 'absolute', left: 2, top: 2, fontSize: 18, fontWeight: 'bold', textShadowColor: '#000', textShadowRadius: 3 },
  info: { color: COLORS.muted, fontSize: 11, marginLeft: 'auto', flexShrink: 0 },
  phase: { color: COLORS.muted, fontSize: 11, lineHeight: 13 },
  // Same box as the PASSED chips, so the button and your chip swap without a jump.
  main: { borderWidth: 1.5, borderRadius: 3, borderColor: COLORS.gold, paddingHorizontal: 6, paddingVertical: 1, backgroundColor: 'rgba(14,11,20,0.88)' },
  mainPressed: { backgroundColor: COLORS.border },
  mainText: { color: COLORS.gold, fontSize: 10, fontWeight: 'bold', letterSpacing: 1.5, textTransform: 'uppercase' },
  waiting: { borderColor: COLORS.border },
  waitingText: { color: COLORS.muted, fontWeight: 'normal' },
  second: { borderWidth: 1.5, borderRadius: 3, borderColor: COLORS.border, paddingHorizontal: 6, paddingVertical: 1, backgroundColor: 'rgba(14,11,20,0.88)' },
  secondText: { color: COLORS.text, fontSize: 10, fontWeight: 'bold', letterSpacing: 1.5, textTransform: 'uppercase' },
});
