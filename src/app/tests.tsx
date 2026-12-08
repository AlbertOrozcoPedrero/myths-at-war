import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { PixelButton } from '../ui/components/PixelButton';
import { SCENARIOS } from '../ui/test/scenarios';
import { COLORS, PIXEL_BORDER } from '../ui/theme';

/** The group last open, kept while the app runs, so coming back from a test lands on the same tab. */
const remembered = new Map<'group', string>();

/**
 * Test scenarios: each opens the board at a set game state and phase, then plays the move or animation to check
 * (see `src/ui/test/scenarios.ts`). A quick way to see that nothing is broken without playing a whole turn.
 * One tab per group (a row of chips that scrolls sideways), so a test is never far down a long list.
 */
export default function TestScreen() {
  const groups = [...new Set(SCENARIOS.map((s) => s.group))];
  const [group, setGroup] = useState(() => {
    const last = remembered.get('group');
    return last && groups.includes(last) ? last : groups[0];
  });
  const pick = (g: string) => {
    remembered.set('group', g);
    setGroup(g);
  };
  return (
    <SafeAreaView style={styles.root}>
      <View style={styles.header}>
        <PixelButton label="‹" small onPress={() => router.back()} />
        <Text style={styles.title}>Test</Text>
      </View>
      <View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tabs}>
          {groups.map((g) => (
            <Pressable key={g} onPress={() => pick(g)} style={[styles.tab, g === group && styles.tabOn]}>
              <Text style={[styles.tabText, g === group && styles.tabTextOn]}>
                {g} <Text style={styles.count}>{SCENARIOS.filter((s) => s.group === g).length}</Text>
              </Text>
            </Pressable>
          ))}
        </ScrollView>
      </View>
      <ScrollView key={group} contentContainerStyle={styles.body}>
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
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.bg },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12 },
  title: { color: COLORS.text, fontSize: 20, fontWeight: 'bold' },
  tabs: { paddingHorizontal: 12, paddingBottom: 10, gap: 6 },
  tab: { ...PIXEL_BORDER, borderColor: COLORS.border, paddingHorizontal: 10, paddingVertical: 6 },
  tabOn: { borderColor: COLORS.gold, backgroundColor: COLORS.panel },
  tabText: { color: COLORS.muted, fontSize: 13, fontWeight: 'bold' },
  tabTextOn: { color: COLORS.gold },
  count: { color: COLORS.muted, fontWeight: 'normal', fontSize: 11 },
  body: { padding: 16, paddingTop: 4, gap: 8 },
  row: { ...PIXEL_BORDER, borderColor: COLORS.border, backgroundColor: COLORS.panel, padding: 10, gap: 4 },
  rowPressed: { borderColor: COLORS.gold },
  name: { color: COLORS.text, fontSize: 15, fontWeight: 'bold' },
  about: { color: COLORS.muted, fontSize: 12, lineHeight: 16 },
});
