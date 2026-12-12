import { StyleSheet, Text, View } from 'react-native';
import { CONFIG } from '../../config';
import { mix } from '../cardStyle';

/** An era as printed: 1 → "I", 2 → "II"… */
export function eraLabel(era: number): string {
  const numerals: [number, string][] = [[10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']];
  let n = era;
  let out = '';
  for (const [value, text] of numerals) {
    while (n >= value) {
      out += text;
      n -= value;
    }
  }
  return out;
}

/**
 * The card's ERA as a Roman numeral (I, II…) on a small tab hanging right under the top-left badge, as if one shape with it
 * (the user's design, 2026-12-12): the badge's style (white ring, shine in the card's color: its mythology's for a
 * character or pantheon, its type's for the rest) and its digits' look (white, or black on black-digit cards), never
 * wider than the badge. Every card has a badge there (an empty one when it has nothing to show: `cardBadgeAlways`),
 * so the tab is in the same place on all of them; it starts right where the badge ends.
 * Shown in the collection, the deck builder and their spotlights, never in a game.
 *
 * `badge` is the top-left badge's size and `inset` its distance from the card's edges.
 */
export function EraChip({ era, color, dark: blackText = false, badge, inset }: { era: number; color: string; dark?: boolean; badge: number; inset: number }) {
  const text = eraLabel(era); // just the numeral (the user's call, 2026-12-12: no "ERA")
  const ring = Math.max(1, Math.round(badge * 0.075));
  const width = Math.round(badge * CONFIG.ui.eraTabWidth);
  const height = Math.max(8, Math.round(badge * CONFIG.ui.eraTabHeight));
  const inner = width - 2 * ring;
  // As big as fits in the tab: ~0.62 of the font per letter.
  const font = Math.min((height - 2 * ring) * 1.05, inner / (Math.max(text.length, 2) * 0.62));
  const dark = mix(color, '#000000', 0.6);
  const light = mix(color, '#ffffff', 0.4);
  return (
    <View
      pointerEvents="none"
      style={[
        styles.tab,
        {
          top: inset + badge, // starts right where the badge ends (the user's call)
          left: inset + (badge - width) / 2,
          width,
          height,
          borderWidth: ring,
          borderRadius: height / 2.5, // all four corners rounded alike (the user's call)
          backgroundColor: color,
          backgroundImage: `linear-gradient(180deg, ${light} 0%, ${color} 50%, ${dark} 100%)`,
          boxShadow: `0px 0px 0px ${Math.max(0.5, badge * 0.04)}px ${dark}, 0px 1px 3px rgba(0,0,0,0.8)`,
        },
      ]}
    >
      <Text numberOfLines={1} style={[styles.text, { fontSize: font, lineHeight: height - 2 * ring, width: inner }, blackText ? styles.darkText : styles.lightText]}>
        {text}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  tab: { position: 'absolute', alignItems: 'center', justifyContent: 'center', borderColor: '#eef2f8' },
  text: { fontWeight: '900', letterSpacing: 1, includeFontPadding: false, textAlign: 'center' },
  // The badges' digits (NumberBadge): white with a black shadow, or black with a soft white glow.
  lightText: { color: '#ffffff', textShadowColor: '#000000', textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 2 },
  darkText: { color: '#111111', textShadowColor: 'rgba(255,255,255,0.9)', textShadowOffset: { width: 0, height: 0 }, textShadowRadius: 3 },
});
