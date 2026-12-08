import { useLocalSearchParams } from 'expo-router';
import { useEffect } from 'react';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BackHandler, StyleSheet, Text, View } from 'react-native';
import { CONFIG } from '../config';
import { useGame } from '../store/gameStore';
import { PixelButton } from '../ui/components/PixelButton';
import { SCENARIOS, startScenario, type Scenario } from '../ui/test/scenarios';
import { useOnline } from '../online/session';
import { Board } from '../ui/Board';
import { COLORS } from '../ui/theme';

/** Online only: a strip that says when the other phone is gone or this one is reconnecting. */
function OnlineBanner() {
  const { role, status, connected } = useOnline();
  const insets = useSafeAreaInsets();
  if (!role) return null;
  const text = !connected ? 'Connection lost · reconnecting…' : status === 'opponentAway' ? 'Opponent disconnected · waiting for them…' : null;
  if (!text) return null;
  return (
    <View style={[styles.banner, { paddingTop: insets.top + 6 }]} pointerEvents="none">
      <Text style={styles.bannerText}>{text}</Text>
    </View>
  );
}

/** A test scenario on the board: its name and note, and Replay (sets the state up again and plays it again). */
function TestBar({ scenario }: { scenario: Scenario }) {
  const insets = useSafeAreaInsets();
  const run = () => scenario.run && setTimeout(() => scenario.run!(useGame.getState().me), CONFIG.ui.testRunDelayMs);
  // The scenario's state is set up here (so the screen never shows another game, even opened from a link), and its
  // move or show plays once the board is up.
  useEffect(() => {
    startScenario(scenario);
    const t = run();
    return () => {
      if (t) clearTimeout(t);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scenario]);
  return (
    <View style={[styles.test, { top: insets.top + 94 }]} pointerEvents="box-none">
      <View style={styles.testText} pointerEvents="none">
        <Text style={styles.testName}>TEST · {scenario.name}</Text>
      </View>
      <PixelButton
        label="Replay"
        small
        onPress={() => {
          startScenario(scenario);
          run();
        }}
      />
    </View>
  );
}

export default function GameScreen() {
  const { test } = useLocalSearchParams<{ test?: string }>();
  const scenario = SCENARIOS.find((s) => s.id === test);
  // Android back gesture / button does nothing during a game; the ✕ button leaves.
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => true);
    return () => sub.remove();
  }, []);
  // Leaving the board ends an online game for this phone.
  useEffect(() => () => useOnline.getState().leave(), []);
  return (
    <View style={{ flex: 1 }}>
      <Board />
      <OnlineBanner />
      {scenario && <TestBar scenario={scenario} />}
    </View>
  );
}

const styles = StyleSheet.create({
  test: { position: 'absolute', left: 8, right: 8, flexDirection: 'row', alignItems: 'center', gap: 8, zIndex: 45 },
  testText: { flex: 1, backgroundColor: 'rgba(10,8,16,0.8)', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 3 },
  testName: { color: COLORS.gold, fontSize: 11, fontWeight: 'bold' },
  banner: { position: 'absolute', top: 0, left: 0, right: 0, paddingBottom: 6, backgroundColor: COLORS.opponent, alignItems: 'center' },
  bannerText: { color: COLORS.bg, fontWeight: 'bold', fontSize: 13 },
});
