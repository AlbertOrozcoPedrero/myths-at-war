import { router, useIsFocused } from 'expo-router';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { CONFIG } from '../config';
import { ALL_CARDS } from '../data/catalog';
import { PixelButton } from '../ui/components/PixelButton';
import { HomeHeader } from '../ui/home/HomeHeader';
import { HOME_SHOW } from '../ui/home/homeShow';
import { COLORS } from '../ui/theme';

/**
 * Main screen: two gods face each other at the top (a random pair each time you come back to it), the title in a banner below
 * their faces, like the phase banners in a game, and the menu. A long press on the title opens the
 * main screen editor.
 */
export default function Home() {
  const window = useWindowDimensions();
  const width = Math.min(window.width, CONFIG.ui.homeMaxWidth);
  const stageH = Math.round(window.height * CONFIG.ui.homeStageShare);
  // Under another screen (the game, the decks…), the gods aren't drawn at all.
  const focused = useIsFocused();
  return (
    <View style={styles.root}>
      <View style={[styles.column, { width }]}>
        <HomeHeader width={width} height={stageH} show={HOME_SHOW} active={focused} onTitleLongPress={() => router.push('/home-editor')} />
        <SafeAreaView edges={['bottom']} style={styles.menuArea}>
          <View style={styles.menu}>
            <PixelButton label="Play" primary onPress={() => router.push('/play')} style={styles.item} />
            <PixelButton label="Decks" onPress={() => router.push('/decks')} style={styles.item} />
            <PixelButton label={`Collection · ${ALL_CARDS.length} cards`} onPress={() => router.push('/collection')} style={styles.item} />
            <PixelButton label="Test" onPress={() => router.push('/tests')} style={styles.item} />
            <PixelButton label="Settings" onPress={() => router.push('/settings')} style={styles.item} />
          </View>
        </SafeAreaView>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.bg, alignItems: 'center' },
  column: { flex: 1 },
  menuArea: { flex: 1, justifyContent: 'center', paddingHorizontal: 24 },
  menu: { gap: 14, alignSelf: 'stretch', maxWidth: 360, width: '100%', marginHorizontal: 'auto' },
  item: { paddingVertical: 16 },
});
