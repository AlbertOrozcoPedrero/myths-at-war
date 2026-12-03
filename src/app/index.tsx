import { router } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { CONFIG } from '../config';
import { ALL_CARDS } from '../data/catalog';
import { PixelButton } from '../ui/components/PixelButton';
import { COLORS } from '../ui/theme';

/** Main screen. */
export default function Home() {
  return (
    <SafeAreaView style={styles.root}>
      <View style={styles.titleBox}>
        <Text style={styles.title}>MYTHS{'\n'}AT WAR</Text>
        <Text style={styles.subtitle}>Drain the enemy pantheon or reach {CONFIG.winPower} POWER</Text>
      </View>
      <View style={styles.menu}>
        <PixelButton label="Play" primary onPress={() => router.push('/play')} style={styles.item} />
        <PixelButton label="Decks" onPress={() => router.push('/decks')} style={styles.item} />
        <PixelButton label={`Collection · ${ALL_CARDS.length} cards`} onPress={() => router.push('/collection')} style={styles.item} />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.bg, padding: 24, justifyContent: 'space-around' },
  titleBox: { alignItems: 'center', gap: 12 },
  title: { color: COLORS.gold, fontSize: 44, fontWeight: 'bold', letterSpacing: 6, textAlign: 'center', lineHeight: 50 },
  subtitle: { color: COLORS.muted, fontSize: 14, textAlign: 'center' },
  menu: { gap: 14, alignSelf: 'stretch', maxWidth: 360, width: '100%', marginHorizontal: 'auto' },
  item: { paddingVertical: 16 },
});
