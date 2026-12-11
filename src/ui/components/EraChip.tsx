import { StyleSheet, Text, View } from 'react-native';
import { CONFIG } from '../../config';
import { COLORS } from '../theme';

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
 * The card's ERA as a small dark pill (I, II…), centered under the top-left badge, or in the top-left corner itself
 * when the card has no badge there (events, actions, resources). Shown in the collection, the deck builder and their
 * spotlights, never in a game.
 *
 * `badge` is the top-left badge's size and `inset` its distance from the card's edges; `hasBadge` says if it is there.
 */
export function EraChip({ era, badge, inset, hasBadge }: { era: number; badge: number; inset: number; hasBadge: boolean }) {
  const height = Math.max(10, Math.round(badge * CONFIG.ui.eraChipHeight));
  const top = hasBadge ? inset + badge + Math.round(height * 0.15) : inset;
  return (
    <View pointerEvents="none" style={[styles.slot, { top, left: inset, width: badge }]}>
      <View style={[styles.chip, { height, minWidth: height * 1.3, borderRadius: height / 2, paddingHorizontal: height * 0.3 }]}>
        <Text style={[styles.text, { fontSize: height * 0.68, lineHeight: height - 2 }]}>{eraLabel(era)}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  slot: { position: 'absolute', alignItems: 'center' },
  chip: {
    alignItems: 'center', justifyContent: 'center',
    backgroundColor: 'rgba(20,17,28,0.88)', borderWidth: 1, borderColor: COLORS.gold,
    boxShadow: '0px 1px 2px rgba(0,0,0,0.7)',
  },
  text: { color: COLORS.gold, fontWeight: 'bold', letterSpacing: 0.5, includeFontPadding: false, textAlign: 'center' },
});
