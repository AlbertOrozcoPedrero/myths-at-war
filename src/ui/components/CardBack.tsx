import { StyleSheet, Text, View } from 'react-native';
import { CONFIG } from '../../config';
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

const styles = StyleSheet.create({
  back: { ...PIXEL_BORDER, borderColor: COLORS.gold, backgroundColor: COLORS.cardBack, padding: 3 },
  backInner: { flex: 1, borderWidth: 1, borderColor: COLORS.border, alignItems: 'center', justifyContent: 'center' },
  backMark: { color: COLORS.gold, opacity: 0.7 },
});
