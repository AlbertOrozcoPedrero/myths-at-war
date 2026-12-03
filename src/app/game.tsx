import { useEffect } from 'react';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BackHandler, StyleSheet, Text, View } from 'react-native';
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

export default function GameScreen() {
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
    </View>
  );
}

const styles = StyleSheet.create({
  banner: { position: 'absolute', top: 0, left: 0, right: 0, paddingBottom: 6, backgroundColor: COLORS.opponent, alignItems: 'center' },
  bannerText: { color: COLORS.bg, fontWeight: 'bold', fontSize: 13 },
});
