import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { inkNudge } from '../inkCenter';
import type { Mythology } from '../../engine';
import { mix } from '../cardStyle';
import { MythIcon } from './MythIcon';

/**
 * A round number badge like the printed cards': white ring, a light-to-dark shine in the card's color, and (for a character's
 * STRENGTH) the mythology's icon behind the number. The same badge on every card, big (spotlight) or small (hand, board, collection).
 */
export function NumberBadge({ value, size, color, icon, style }: { value: string; size: number; color: string; icon?: Mythology; style?: StyleProp<ViewStyle> }) {
  const dark = mix(color, '#000000', 0.6);
  const light = mix(color, '#ffffff', 0.4);
  // Narrow enough to fit inside the ring: two digits fit, a sign or a slash takes room too ("+1", "2/3").
  const wide = value.length + (/[^0-9]/.test(value) && value.length === 2 ? 0.6 : 0);
  const fit = wide <= 2 ? 1 : wide <= 2.6 ? 0.85 : value.length === 3 ? 0.78 : 0.64;
  const font = size * 0.5 * fit;
  const ink = inkNudge(value, font, size);
  // Small badges get a thinner ring and a softer shadow, so the number keeps its room.
  const ring = Math.max(1, Math.round(size * 0.075));
  return (
    <View
      style={[
        styles.badge,
        {
          width: size, height: size, borderRadius: size / 2, borderWidth: ring,
          backgroundColor: color,
          backgroundImage: `radial-gradient(circle at 35% 30%, ${light} 0%, ${color} 45%, ${dark} 100%)`,
          boxShadow: `0px 0px 0px ${Math.max(0.5, size * 0.04)}px ${dark}, 0px ${size < 30 ? 1 : 2}px ${size < 30 ? 3 : 5}px rgba(0,0,0,0.8)`,
        },
        style,
      ]}
    >
      {icon && (
        // Clipped to the inside of the ring, so the icon never spills over the circle.
        <View style={[styles.icon, { borderRadius: size / 2 }, !value && styles.iconAlone]}>
          {/* With no number (a pantheon) the icon is the badge's content: bigger and light, like the number would be. */}
          <MythIcon mythology={icon} size={size * (value ? 0.56 : 0.62)} color={value ? dark : '#ffffff'} />
        </View>
      )}
      {/* Centered on the circle itself (a box the badge's size, one line exactly as tall), then moved by where the
          digits' ink really sits in that line (`inkNudge`): the font's line box sat them a pixel or two off. */}
      {!!value && (
        <Text
          numberOfLines={1}
          style={[
            styles.text,
            { width: size, height: size, lineHeight: size, top: -ring + ink.dy, left: ink.dx, fontSize: font, textShadowRadius: size < 30 ? 2 : 3 },
          ]}
        >
          {value}
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  badge: { position: 'absolute', alignItems: 'center', justifyContent: 'center', borderColor: '#eef2f8' },
  icon: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, alignItems: 'center', justifyContent: 'center', overflow: 'hidden', opacity: 0.85 },
  iconAlone: { opacity: 1, filter: 'drop-shadow(0px 1px 1px #000000)' },
  text: { position: 'absolute', textAlign: 'center', textAlignVertical: 'center', includeFontPadding: false, color: '#ffffff', fontWeight: 'bold', textShadowColor: '#000000', textShadowOffset: { width: 0, height: 1 } },
});
