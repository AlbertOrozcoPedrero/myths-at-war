import { useState, type ReactNode } from 'react';
import { StyleSheet, Text, View, type LayoutChangeEvent } from 'react-native';
import { CONFIG } from '../../config';
import { fitGrid } from '../fit';
import { COLORS } from '../theme';

/** Last measured size of each grid, so a scene that re-mounts lays out at once instead of popping in. */
const measured = new Map<string, { width: number; height: number }>();

interface Props<T> {
  /** Stable id of this grid's area (e.g. 'pantheon-top'). */
  layoutKey: string;
  items: T[];
  maxCardWidth: number;
  renderItem: (item: T, size: { width: number; height: number }) => ReactNode;
  keyOf: (item: T) => string;
  emptyLabel?: string;
  /** Size the cards as if there were at least this many (oracles keep their size when one runs out). */
  minSlots?: number;
}

/** Lays out cards with the fit rule: as big as possible, any count, never overflowing. */
export function FitGrid<T>({ layoutKey, items, maxCardWidth, renderItem, keyOf, emptyLabel = 'Empty', minSlots = 0 }: Props<T>) {
  const [area, setArea] = useState(() => measured.get(layoutKey) ?? { width: 0, height: 0 });
  const onLayout = (e: LayoutChangeEvent) => {
    const width = Math.round(e.nativeEvent.layout.width);
    const height = Math.round(e.nativeEvent.layout.height);
    measured.set(layoutKey, { width, height });
    if (width !== area.width || height !== area.height) setArea({ width, height });
  };
  const fit = fitGrid(area.width, area.height, Math.max(items.length, minSlots), maxCardWidth);
  const gap = CONFIG.ui.gridGap;
  // With fewer cards than slots, the row is only as wide as the cards, so it stays centered.
  const cols = Math.min(fit.cols, Math.max(1, items.length));

  return (
    <View style={styles.area} onLayout={onLayout}>
      {items.length === 0 ? (
        <Text style={styles.empty}>{emptyLabel}</Text>
      ) : fit.cardWidth > 0 ? (
        <View style={{ width: cols * fit.cardWidth + (cols - 1) * gap, flexDirection: 'row', flexWrap: 'wrap', gap }}>
          {items.map((item) => (
            <View key={keyOf(item)} style={{ width: fit.cardWidth, height: fit.cardHeight }}>
              {renderItem(item, { width: fit.cardWidth, height: fit.cardHeight })}
            </View>
          ))}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  area: { flex: 1, alignItems: 'center', justifyContent: 'center', alignSelf: 'stretch' },
  empty: { color: COLORS.muted, fontSize: 12 },
});
