import { StyleSheet, Text, View } from 'react-native';
import { CONFIG } from '../../config';
import { holdsDraws, useGame } from '../../store/gameStore';
import { COLORS, PIXEL_BORDER } from '../theme';

/** A face-down card. */
export function CardBack({ width }: { width: number }) {
  return (
    <View style={[styles.back, { width, height: width * CONFIG.ui.cardAspect }]}>
      <View style={styles.backInner}>
        <Text style={[styles.backMark, { fontSize: width * 0.28 }]}>✦</Text>
      </View>
    </View>
  );
}

/**
 * While cards are being drawn, your design deck shows at the bottom right,
 * just above the hand they slide into (HandShelf animates the cards). Never blocks taps.
 */
export function DrawAnimation() {
  const queue = useGame((s) => s.drawQueue);
  const deckSize = useGame((s) => s.game.players[s.me].designDeck.length);
  const showing = useGame((s) => holdsDraws(s.show));
  if (queue.length === 0 || showing) return null;
  return (
    <View style={[StyleSheet.absoluteFill, { zIndex: 12 }]} pointerEvents="none">
      <View style={styles.deck}>
        <CardBack width={44} />
        <Text style={styles.deckCount}>{deckSize + queue.length - 1}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  back: { ...PIXEL_BORDER, borderColor: COLORS.gold, backgroundColor: COLORS.cardBack, padding: 3 },
  backInner: { flex: 1, borderWidth: 1, borderColor: COLORS.border, alignItems: 'center', justifyContent: 'center' },
  backMark: { color: COLORS.gold, opacity: 0.7 },
  deck: { position: 'absolute', right: 12, bottom: 8, alignItems: 'center' },
  deckCount: { color: COLORS.muted, fontSize: 10, marginTop: 2 },
});
