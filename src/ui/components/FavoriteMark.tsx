import { Text, View } from 'react-native';
import { CONFIG } from '../../config';
import { COLORS } from '../theme';

/**
 * A favorite card's mark in the collection and the deck builder (the user, 2026-12-11: "like the gold gem"): a gold
 * star in the middle of the card's top, sticking out over the top edge as much as the gem does, drawn over the card
 * so it keeps its size. `width` is the card's width.
 */
export function FavoriteMark({ width }: { width: number }) {
  const size = Math.round(Math.max(CONFIG.ui.usableGemMin, width * CONFIG.ui.usableGemShare) * CONFIG.ui.favoriteStarScale);
  return (
    <View pointerEvents="none" style={{ position: 'absolute', zIndex: 40, top: -size * CONFIG.ui.usableGemOver * 1.4, left: width / 2 - size / 2, width: size, height: size }}>
      <Text
        style={{
          width: size,
          height: size,
          lineHeight: size,
          textAlign: 'center',
          includeFontPadding: false,
          fontSize: size,
          color: COLORS.gold,
          textShadowColor: '#3a2a06',
          textShadowRadius: 2,
          textShadowOffset: { width: 0, height: 0 },
        }}
      >
        ★
      </Text>
    </View>
  );
}
