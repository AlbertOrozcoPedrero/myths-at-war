import { router } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { PixelButton } from '../ui/components/PixelButton';
import { COLORS } from '../ui/theme';
import { useSettings } from '../store/settingsStore';

/** Player settings: how ASSIGNMENT is played. */
export default function Settings() {
  const { assignMode, setAssignMode } = useSettings();
  return (
    <SafeAreaView style={styles.root}>
      <View style={styles.header}>
        <PixelButton label="‹" small onPress={() => router.back()} />
        <Text style={styles.title}>Settings</Text>
      </View>
      <View style={styles.body}>
        <Text style={styles.label}>Assignment</Text>
        <View style={styles.row}>
          <PixelButton label="Classic" selected={assignMode === 'classic'} onPress={() => setAssignMode('classic')} style={styles.option} />
          <PixelButton label="Fast assign" selected={assignMode === 'fast'} onPress={() => setAssignMode('fast')} style={styles.option} />
        </View>
        <Text style={styles.hint}>
          {assignMode === 'classic'
            ? 'Players take turns: assign one character or pass.'
            : 'Both players assign at the same time, as many as they want, then pass once. Nobody sees who is going until both have passed. Applies to new games (online, the host’s choice).'}
        </Text>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.bg },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12 },
  title: { color: COLORS.gold, fontSize: 20, fontWeight: 'bold' },
  body: { padding: 16, gap: 10, maxWidth: 420, width: '100%', alignSelf: 'center' },
  label: { color: COLORS.text, fontSize: 15, fontWeight: 'bold' },
  row: { flexDirection: 'row', gap: 10 },
  option: { flex: 1, paddingVertical: 12 },
  hint: { color: COLORS.muted, fontSize: 13, lineHeight: 18 },
  next: { marginTop: 18 },
});
