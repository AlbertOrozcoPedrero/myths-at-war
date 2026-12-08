import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Animated, Easing, Modal, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { CONFIG } from '../../config';
import { other, type GameState, type PlayerId } from '../../engine';
import { typeColor } from '../cardStyle';
import { Glow } from '../fx/Glow';
import { Art } from './CardFace';
import { NumberBadge } from './NumberBadge';
import { PixelButton } from './PixelButton';
import { onReserveHit, registerReserve } from '../fx/impact';
import { passedPlayer } from '../interactions';
import { useGame } from '../../store/gameStore';
import { COLORS, PIXEL_BORDER } from '../theme';

function pantheonName(state: GameState, p: PlayerId) {
  return state.defs[state.players[p].pantheonCard].name;
}

/** Whether a player's pantheon card has an ability not used yet this turn. */
function pantheonUnused(state: GameState, p: PlayerId): boolean {
  const id = state.players[p].pantheonId;
  const def = state.defs[state.cards[id].defId];
  if (!def.effects?.some(Boolean)) return false;
  return !Object.entries(state.used).some(([k, n]) => n > 0 && k.startsWith(`${id}:`));
}

/** A player's pantheon card, small: tap to use it or read it. It glows while its ability is still unused this turn. */
function PantheonThumb({ state, player, onPress }: { state: GameState; player: PlayerId; onPress: () => void }) {
  const def = state.defs[state.cards[state.players[player].pantheonId].defId];
  const w = CONFIG.ui.barThumbWidth;
  return (
    <Pressable onPress={onPress} hitSlop={6} accessibilityLabel={def.name}>
      <View style={[styles.thumb, { width: w, height: Math.round(w * CONFIG.ui.cardAspect), borderColor: typeColor(def) }]}>
        <Art def={def} size={w * 0.6} />
      </View>
      {pantheonUnused(state, player) && <Glow kind="pulse" radius={2} />}
    </Pressable>
  );
}

const native = Platform.OS !== 'web';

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
function Reserve({ player, value, down, me, mythology }: { player: PlayerId; value: number; down?: boolean; me: PlayerId; mythology: GameState['players'][number]['mythology'] }) {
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
      <PantheonThumb state={state} player={opp} onPress={() => inspect(pl.pantheonId)} />
      <Reserve player={opp} value={pl.reserve} down me={me} mythology={pl.mythology} />
      <Text style={[styles.side, { color: COLORS.opponent }]} numberOfLines={1}>
        {pantheonName(state, opp)}
      </Text>
      {passedPlayer(state) === opp && <Passed />}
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
    if (test && router.canGoBack()) router.back();
    else router.replace(test ? '/tests' : '/');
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
  /** Your pantheon card: tap to use its ability or read it. */
  pantheon: { onPress: () => void };
  phaseLabel: string;
  main: { label: string; onPress: () => void; waiting?: boolean };
  secondary?: { label: string; onPress: () => void } | null;
}

/** Your info, the phase and the main button (plus an optional second button, e.g. Reset). */
export function BottomBar({ state, me, pantheon, phaseLabel, main, secondary }: BottomProps) {
  return (
    <View style={styles.bar}>
      <PantheonThumb state={state} player={me} onPress={pantheon.onPress} />
      <Reserve player={me} value={state.players[me].reserve} me={me} mythology={state.players[me].mythology} />
      <View style={styles.who}>
        <Text style={[styles.name, { color: COLORS.me }]} numberOfLines={1}>
          {pantheonName(state, me)}
        </Text>
        <Text style={styles.phase} numberOfLines={1}>
          {phaseLabel}
        </Text>
      </View>
      {passedPlayer(state) === me && <Passed />}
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

/** This player passed (one more pass in a row ends the phase); it goes away as soon as someone acts. */
function Passed() {
  return (
    <View style={styles.passed}>
      <Text style={styles.passedText}>PASSED</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  passed: { ...PIXEL_BORDER, borderColor: COLORS.muted, paddingHorizontal: 5, paddingVertical: 1 },
  passedText: { color: COLORS.muted, fontSize: 10, fontWeight: 'bold', letterSpacing: 1 },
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
  main: { ...PIXEL_BORDER, borderColor: COLORS.gold, paddingHorizontal: 12, paddingVertical: 4, backgroundColor: COLORS.panelHigh },
  mainPressed: { backgroundColor: COLORS.border },
  mainText: { color: COLORS.gold, fontSize: 13, fontWeight: 'bold' },
  waiting: { borderColor: COLORS.border },
  waitingText: { color: COLORS.muted, fontWeight: 'normal' },
  second: { ...PIXEL_BORDER, borderColor: COLORS.border, paddingHorizontal: 10, paddingVertical: 4 },
  secondText: { color: COLORS.text, fontSize: 12 },
});
