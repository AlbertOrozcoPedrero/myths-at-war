import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { other, type GameState, type PlayerId } from '../../engine';
import { passedPlayer } from '../interactions';
import { COLORS, PIXEL_BORDER } from '../theme';

function pantheonName(state: GameState, p: PlayerId) {
  return state.defs[state.players[p].pantheonCard].name;
}

/** Opponent info: pantheon, reserve, hand size, turn. */
export function TopBar({ state, me }: { state: GameState; me: PlayerId }) {
  const opp = other(me);
  const pl = state.players[opp];
  return (
    <View style={styles.bar}>
      <Pressable onPress={() => router.replace('/')} hitSlop={8} style={styles.leave}>
        <Text style={styles.leaveText}>✕</Text>
      </Pressable>
      <Text style={[styles.side, { color: COLORS.opponent }]} numberOfLines={1}>
        {pantheonName(state, opp)}
      </Text>
      <Text style={styles.reserve}>{pl.reserve}</Text>
      {passedPlayer(state) === opp && <Passed />}
      <Text style={styles.info}>
        hand {pl.hand.length} · turn {Math.max(1, state.turn)}
      </Text>
    </View>
  );
}

interface BottomProps {
  state: GameState;
  me: PlayerId;
  /** Your pantheon card: tap to use its ability or read it. */
  pantheon: { onPress: () => void; highlight: boolean };
  phaseLabel: string;
  main: { label: string; onPress: () => void; waiting?: boolean };
  secondary?: { label: string; onPress: () => void } | null;
}

/** Your info, the phase and the main button (plus an optional second button, e.g. Reset). */
export function BottomBar({ state, me, pantheon, phaseLabel, main, secondary }: BottomProps) {
  return (
    <View style={styles.bar}>
      <Pressable onPress={pantheon.onPress} hitSlop={6} style={[styles.pantheon, pantheon.highlight && styles.pantheonOn]}>
        <Text style={[styles.pantheonText, pantheon.highlight && styles.pantheonTextOn]}>{pantheonName(state, me)[0]}</Text>
      </Pressable>
      <Text style={styles.reserve}>{state.players[me].reserve}</Text>
      {passedPlayer(state) === me && <Passed />}
      <Text style={styles.phase} numberOfLines={1}>
        {phaseLabel}
      </Text>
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
    height: 48,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    backgroundColor: COLORS.panel,
  },
  pantheon: { ...PIXEL_BORDER, borderColor: COLORS.me, width: 30, height: 30, alignItems: 'center', justifyContent: 'center', backgroundColor: COLORS.panelHigh },
  pantheonOn: { borderColor: COLORS.gold },
  pantheonText: { color: COLORS.me, fontSize: 14, fontWeight: 'bold' },
  pantheonTextOn: { color: COLORS.gold },
  leave: { paddingHorizontal: 4 },
  leaveText: { color: COLORS.muted, fontSize: 16 },
  side: { fontSize: 13, fontWeight: 'bold', maxWidth: 120 },
  reserve: { color: COLORS.gold, fontSize: 18, fontWeight: 'bold', minWidth: 28 },
  info: { color: COLORS.muted, fontSize: 12, marginLeft: 'auto' },
  phase: { color: COLORS.text, fontSize: 12, flex: 1 },
  main: { ...PIXEL_BORDER, borderColor: COLORS.gold, paddingHorizontal: 14, paddingVertical: 8, backgroundColor: COLORS.panelHigh },
  mainPressed: { backgroundColor: COLORS.border },
  mainText: { color: COLORS.gold, fontSize: 13, fontWeight: 'bold' },
  waiting: { borderColor: COLORS.border },
  waitingText: { color: COLORS.muted, fontWeight: 'normal' },
  second: { ...PIXEL_BORDER, borderColor: COLORS.border, paddingHorizontal: 10, paddingVertical: 8 },
  secondText: { color: COLORS.text, fontSize: 12 },
});
