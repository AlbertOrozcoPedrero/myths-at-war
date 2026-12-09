import { Text, View } from 'react-native';
import { CONFIG } from '../../config';
import { inkNudge } from '../inkCenter';
import { COLORS } from '../theme';

/**
 * The still mark of a card you can use or pick (the user's pick, 2026-12-08; it replaced the breathing glow,
 * which cost battery, then a two-tone frame): a small gold gem in the middle of the card's top, a quarter of it
 * sticking out over the card's top edge (`usableGemOver`; the user's call to try). It's drawn over the card, so the
 * card stays exactly the size of any other. `width` is the card's width. With a `count` (abilities you can still use: the
 * card's, or on the board a character's and its equipment's together), the gem grows a little and shows the number,
 * 1 too (the user's call); without one (a card to pick or play) it's the plain gem.
 */
export function UsableMark({ width, count }: { width: number; count?: number }) {
  const base = Math.max(CONFIG.ui.usableGemMin, Math.round(width * CONFIG.ui.usableGemShare));
  const numbered = count !== undefined && count >= 1;
  const size = numbered ? Math.round(base * CONFIG.ui.usableGemCountScale) : base;
  // A square turned 45° reaches (√2 − 1) / 2 of its side above its box; then lift it so `usableGemOver` of its
  // height sticks out over the card's top edge.
  const top = (size * (Math.SQRT2 - 1)) / 2 - size * Math.SQRT2 * CONFIG.ui.usableGemOver;
  const font = size * 0.62;
  const ink = inkNudge(String(count ?? ''), font, size);
  return (
    <View pointerEvents="none" style={{ position: 'absolute', zIndex: 40, top, left: width / 2 - size / 2, width: size, height: size }}>
      <View
        style={{
          position: 'absolute',
          left: 0,
          top: 0,
          width: size,
          height: size,
          backgroundColor: COLORS.gold,
          borderWidth: Math.max(1, Math.round(size / 9)),
          borderColor: '#3a2a06',
          transform: [{ rotate: '45deg' }],
        }}
      />
      {numbered && (
        <Text
          style={{
            position: 'absolute',
            top: ink.dy,
            left: ink.dx,
            width: size,
            height: size,
            lineHeight: size,
            textAlign: 'center',
            textAlignVertical: 'center',
            includeFontPadding: false,
            fontSize: font,
            fontWeight: 'bold',
            color: '#2a1d03',
          }}
        >
          {count}
        </Text>
      )}
    </View>
  );
}
