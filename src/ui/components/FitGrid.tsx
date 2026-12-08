import { useEffect, useState, type ReactNode } from 'react';
import { Animated, Easing, Platform, StyleSheet, Text, View, type LayoutChangeEvent } from 'react-native';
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
  /**
   * Where each item sits (0 = first place). Given, the items keep their order as children (so a card
   * being dragged is never re-mounted) and glide to their places.
   */
  slotOf?: (item: T) => number;
  /** Draw this item's slot over its neighbours (something rises out of it). */
  raised?: (item: T) => boolean;
}

/** Lays out cards with the fit rule: as big as possible, any count, never overflowing. */
export function FitGrid<T>({ layoutKey, items, maxCardWidth, renderItem, keyOf, emptyLabel = 'Empty', minSlots = 0, slotOf, raised }: Props<T>) {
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
      ) : fit.cardWidth > 0 && slotOf ? (
        <View style={{ width: cols * fit.cardWidth + (cols - 1) * gap, height: Math.ceil(items.length / cols) * (fit.cardHeight + gap) - gap }}>
          {items.map((item) => {
            const slot = slotOf(item);
            return (
              <Slot key={keyOf(item)} raised={raised?.(item)} x={(slot % cols) * (fit.cardWidth + gap)} y={Math.floor(slot / cols) * (fit.cardHeight + gap)} width={fit.cardWidth} height={fit.cardHeight}>
                {renderItem(item, { width: fit.cardWidth, height: fit.cardHeight })}
              </Slot>
            );
          })}
        </View>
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

const native = Platform.OS !== 'web';

/** One card's place in a slotted grid: it glides when its place changes. */
function Slot({ x, y, width, height, raised, children }: { x: number; y: number; width: number; height: number; raised?: boolean; children: ReactNode }) {
  const [at] = useState(() => new Animated.ValueXY({ x, y }));
  useEffect(() => {
    const anim = Animated.timing(at, { toValue: { x, y }, duration: CONFIG.ui.slotGlideMs, easing: Easing.out(Easing.cubic), useNativeDriver: native });
    anim.start();
    return () => anim.stop();
  }, [x, y, at]);
  return <Animated.View style={{ position: 'absolute', left: 0, top: 0, width, height, zIndex: raised ? 5 : 0, transform: at.getTranslateTransform() }}>{children}</Animated.View>;
}

const styles = StyleSheet.create({
  area: { flex: 1, alignItems: 'center', justifyContent: 'center', alignSelf: 'stretch' },
  empty: { color: COLORS.muted, fontSize: 12 },
});
