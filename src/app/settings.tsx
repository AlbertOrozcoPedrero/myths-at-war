import { router } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { PixelButton } from '../ui/components/PixelButton';
import { COLORS } from '../ui/theme';
import { useSettings, type NumberSize } from '../store/settingsStore';

const SIZES: [NumberSize, string][] = [
  ['normal', 'Normal'],
  ['large', 'Large'],
  ['larger', 'Larger'],
  ['huge', 'Huge'],
];

/** Player settings: card text, how ASSIGNMENT is played, and the size of the numbers on board cards. */
export default function Settings() {
  const { cardText, setCardText, assignMode, setAssignMode, numberSize, setNumberSize } = useSettings();
  return (
    <SafeAreaView style={styles.root}>
      <View style={styles.header}>
        <PixelButton label="‹" small onPress={() => router.back()} />
        <Text style={styles.title}>Settings</Text>
      </View>
      <View style={styles.body}>
        <Text style={styles.label}>Card text</Text>
        <View style={styles.row}>
          <PixelButton label="Legacy" selected={cardText === 'legacy'} onPress={() => setCardText('legacy')} style={styles.option} />
          <PixelButton label="Revised" selected={cardText === 'revised'} onPress={() => setCardText('revised')} style={styles.option} />
        </View>
        <Text style={styles.hint}>
          {cardText === 'legacy'
            ? 'The text as printed on the cards.'
            : 'The text written from what each card does, with the same words for the same effect. Abilities without a revised wording yet keep their printed text.'}
        </Text>

        <Text style={[styles.label, styles.next]}>Assignment</Text>
        <View style={styles.row}>
          <PixelButton label="Classic" selected={assignMode === 'classic'} onPress={() => setAssignMode('classic')} style={styles.option} />
          <PixelButton label="Fast assign" selected={assignMode === 'fast'} onPress={() => setAssignMode('fast')} style={styles.option} />
        </View>
        <Text style={styles.hint}>
          {assignMode === 'classic'
            ? 'Players take turns: assign one character or pass.'
            : 'Both players assign at the same time, as many as they want, then pass once. Nobody sees who is going until both have passed. Applies to new games (online, the host’s choice).'}
        </Text>

        <Text style={[styles.label, styles.next]}>Numbers on board cards</Text>
        <View style={styles.row}>
          {SIZES.map(([id, label]) => (
            <PixelButton key={id} label={label} small selected={numberSize === id} onPress={() => setNumberSize(id)} style={styles.option} />
          ))}
        </View>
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
