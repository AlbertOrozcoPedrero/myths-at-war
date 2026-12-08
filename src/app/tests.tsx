import { router } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { PixelButton } from '../ui/components/PixelButton';
import { SCENARIOS } from '../ui/test/scenarios';
import { COLORS, PIXEL_BORDER } from '../ui/theme';

/**
 * Test scenarios: each opens the board at a set game state and phase, then plays the move or animation to check
 * (see `src/ui/test/scenarios.ts`). A quick way to see that nothing is broken without playing a whole turn.
 */
export default function TestScreen() {
  const groups = [...new Set(SCENARIOS.map((s) => s.group))];
  return (
    <SafeAreaView style={styles.root}>
      <View style={styles.header}>
        <PixelButton label="‹" small onPress={() => router.back()} />
        <Text style={styles.title}>Test</Text>
      </View>
      <ScrollView contentContainerStyle={styles.body}>
        {groups.map((group) => (
          <View key={group} style={styles.group}>
            <Text style={styles.section}>{group}</Text>
            {SCENARIOS.filter((s) => s.group === group).map((sc) => (
              <Pressable
                key={sc.id}
                onPress={() => router.push({ pathname: '/game', params: { test: sc.id } })}
                style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}
              >
                <Text style={styles.name}>{sc.name}</Text>
                <Text style={styles.about}>{sc.about}</Text>
              </Pressable>
            ))}
          </View>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.bg },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12 },
  title: { color: COLORS.text, fontSize: 20, fontWeight: 'bold' },
  body: { padding: 16, gap: 18 },
  group: { gap: 8 },
  section: { color: COLORS.gold, fontSize: 13, fontWeight: 'bold', letterSpacing: 1 },
  row: { ...PIXEL_BORDER, borderColor: COLORS.border, backgroundColor: COLORS.panel, padding: 10, gap: 4 },
  rowPressed: { borderColor: COLORS.gold },
  name: { color: COLORS.text, fontSize: 15, fontWeight: 'bold' },
  about: { color: COLORS.muted, fontSize: 12, lineHeight: 16 },
});
