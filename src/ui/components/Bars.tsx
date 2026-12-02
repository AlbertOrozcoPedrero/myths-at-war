import { Pressable, StyleSheet, Text, View } from 'react-native';
import { other, type GameState, type PlayerId } from '../../engine';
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
      <Text style={[styles.side, { color: COLORS.opponent }]} numberOfLines={1}>
        {pantheonName(state, opp)}
      </Text>
      <Text style={styles.reserve}>{pl.reserve}</Text>
      <Text style={styles.info}>
        hand {pl.hand.length} · turn {Math.max(1, state.turn)}
      </Text>
    </View>
  );
}

interface BottomProps {
  state: GameState;
  me: PlayerId;
  phaseLabel: string;
  mainLabel: string;
  onMain: () => void;
}

/** Your info, the phase and the main button. */
export function BottomBar({ state, me, phaseLabel, mainLabel, onMain }: BottomProps) {
  return (
    <View style={styles.bar}>
      <Text style={[styles.side, { color: COLORS.me }]} numberOfLines={1}>
        {pantheonName(state, me)}
      </Text>
      <Text style={styles.reserve}>{state.players[me].reserve}</Text>
      <Text style={styles.phase} numberOfLines={1}>
        {phaseLabel}
      </Text>
      <Pressable onPress={onMain} style={({ pressed }) => [styles.main, pressed && styles.mainPressed]}>
        <Text style={styles.mainText}>{mainLabel}</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    height: 48,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    backgroundColor: COLORS.panel,
  },
  side: { fontSize: 13, fontWeight: 'bold', maxWidth: 120 },
  reserve: { color: COLORS.gold, fontSize: 18, fontWeight: 'bold', minWidth: 28 },
  info: { color: COLORS.muted, fontSize: 12, marginLeft: 'auto' },
  phase: { color: COLORS.text, fontSize: 12, flex: 1, textAlign: 'center' },
  main: { ...PIXEL_BORDER, borderColor: COLORS.gold, paddingHorizontal: 14, paddingVertical: 8, backgroundColor: COLORS.panelHigh },
  mainPressed: { backgroundColor: COLORS.border },
  mainText: { color: COLORS.gold, fontSize: 13, fontWeight: 'bold' },
});
