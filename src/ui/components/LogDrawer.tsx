import { useRef, useState } from 'react';
import { Animated, Easing, PanResponder, Platform, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions, type ScrollViewInstance } from 'react-native';
import { CONFIG } from '../../config';
import { phaseOfLine, type CardDef } from '../../engine';
import { useGame } from '../../store/gameStore';
import { typeColor } from '../cardStyle';
import { COLORS } from '../theme';
import { Art } from './CardFace';
import { logLine } from './Overlays';

const native = Platform.OS !== 'web';
/** How much each target picture tucks under the one before it (px). */
const THUMB_OVERLAP = 8;
/** The +X chip's slot to the right of the target pictures, and how far the chip tucks over the last one (px). */
const CHIP_SLOT = 24;
const CHIP_TUCK = 4;

/**
 * The play log: swipe in from the right edge of the screen to pull it out,
 * swipe it back (or tap outside) to put it away. Newest plays at the bottom.
 */
export function LogDrawer() {
  const log = useGame((s) => s.game.log);
  const logCards = useGame((s) => s.game.logCards);
  const state = useGame((s) => s.game);
  const me = useGame((s) => s.me);
  const inspectLog = useGame((s) => s.inspectLog);
  const { width } = useWindowDimensions();
  // The targets column: room for the most pictures a line shows, overlapping a little.
  // Always the same width (with the chip's slot even when empty), so the pictures line up down the log.
  const targetsWidth = CONFIG.ui.logThumbWidth + (CONFIG.ui.logThumbsMax - 1) * (CONFIG.ui.logThumbWidth - THUMB_OVERLAP) + CHIP_SLOT - CHIP_TUCK;
  const panel = Math.min(width * CONFIG.ui.logDrawerWidth, CONFIG.ui.logDrawerMaxWidth);
  // 0 = closed (off screen to the right), 1 = open.
  const [t] = useState(() => new Animated.Value(0));
  const [open, setOpen] = useState(false);
  const scroller = useRef<ScrollViewInstance>(null);

  const settle = (to: 0 | 1) => {
    setOpen(true);
    Animated.timing(t, { toValue: to, duration: 180, easing: Easing.out(Easing.cubic), useNativeDriver: native }).start(() => setOpen(to === 1));
  };

  // Drags move the panel with the finger; letting go past half opens (or closes) it.
  const drag = (fromOpen: boolean) =>
    PanResponder.create({
      onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > 8 && Math.abs(g.dx) > Math.abs(g.dy),
      onStartShouldSetPanResponder: () => !fromOpen,
      onPanResponderGrant: () => setOpen(true),
      onPanResponderMove: (_, g) => t.setValue(Math.max(0, Math.min(1, (fromOpen ? 1 : 0) - g.dx / panel))),
      onPanResponderRelease: (_, g) => {
        const at = (fromOpen ? 1 : 0) - g.dx / panel;
        settle(at > 0.5 || g.vx < -0.5 ? 1 : 0);
      },
      onPanResponderTerminate: () => settle(fromOpen ? 1 : 0),
    });
  const [edgePan] = useState(() => drag(false));
  const [panelPan] = useState(() => drag(true));

  return (
    <>
      {/* A thin strip along the right edge catches the swipe in. */}
      <View style={styles.edge} {...edgePan.panHandlers} />
      {open && (
        <Animated.View style={[styles.scrim, { opacity: t }]}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => settle(0)} accessibilityLabel="Close the play log" />
        </Animated.View>
      )}
      <Animated.View
        {...panelPan.panHandlers}
        pointerEvents={open ? 'auto' : 'none'}
        style={[styles.panel, { width: panel, transform: [{ translateX: t.interpolate({ inputRange: [0, 1], outputRange: [panel + 12, 0] }) }] }]}
      >
        <Text style={styles.title}>Play log</Text>
        <ScrollView ref={scroller} onContentSizeChange={() => scroller.current?.scrollToEnd({ animated: false })} contentContainerStyle={styles.lines}>
          {log.length === 0 && <Text style={styles.empty}>Nothing has happened yet.</Text>}
          {log.map((line, i) => {
            // A phase starting: a divider with its name.
            const phase = phaseOfLine(line);
            if (phase)
              return (
                <View key={i} style={styles.divider}>
                  <View style={styles.rule} />
                  <Text style={styles.phase}>{phase}</Text>
                  <View style={styles.rule} />
                </View>
              );
            const text = logLine(line, me);
            const mine = text.startsWith('You');
            const cards = (logCards?.[i] ?? []).filter((c) => state.defs[c.def]);
            const words = <Text style={[styles.line, mine && styles.mine, cards.length > 0 && styles.lineBeside]}>{text}</Text>;
            if (cards.length === 0) return <View key={i}>{words}</View>;
            // A line about cards: the card acting on the left, what happened, then what it acts on in a column on the right.
            // Tap the line (or a picture) to see a card.
            const [source, ...targets] = cards;
            const shown = targets.slice(0, CONFIG.ui.logThumbsMax);
            return (
              <Pressable key={i} onPress={() => inspectLog(cards, 0)} style={({ pressed }) => [styles.row, pressed && styles.rowPressed]} accessibilityRole="button">
                <Thumb def={state.defs[source.def]} />
                {words}
                <View style={[styles.targets, { width: targetsWidth }]}>
                  {shown.map((c, k) => (
                    <Pressable key={c.id} onPress={() => inspectLog(cards, k + 1)} hitSlop={2} style={k > 0 && styles.thumbNext}>
                      <Thumb def={state.defs[c.def]} />
                    </Pressable>
                  ))}
                  {/* More targets than fit: how many more, in a chip just right of the last picture (the carousel shows them all). */}
                  <View pointerEvents="none" style={styles.chipSlot}>
                    {targets.length > shown.length && (
                      <View style={styles.more}>
                        <Text style={styles.moreText}>+{targets.length - shown.length}</Text>
                      </View>
                    )}
                  </View>
                </View>
              </Pressable>
            );
          })}
        </ScrollView>
      </Animated.View>
    </>
  );
}

/** A card's picture, small, in its type-colored frame. */
function Thumb({ def }: { def: CardDef }) {
  const w = CONFIG.ui.logThumbWidth;
  return (
    <View style={[styles.thumb, { width: w, height: Math.round(w * CONFIG.ui.cardAspect), borderColor: typeColor(def) }]}>
      <Art def={def} size={w * 0.6} />
    </View>
  );
}

const styles = StyleSheet.create({
  edge: { position: 'absolute', right: 0, top: 90, bottom: 110, width: 18, zIndex: 14 },
  scrim: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(8,6,12,0.6)', zIndex: 14 },
  panel: {
    position: 'absolute',
    right: 0,
    top: 0,
    bottom: 0,
    zIndex: 14,
    backgroundColor: COLORS.panel,
    borderLeftWidth: 2,
    borderColor: COLORS.gold,
    paddingTop: 48,
    paddingHorizontal: 12,
  },
  title: { color: COLORS.gold, fontSize: 14, fontWeight: 'bold', letterSpacing: 2, marginBottom: 8 },
  lines: { gap: 6, paddingBottom: 24 },
  line: { color: COLORS.muted, fontSize: 12, lineHeight: 16 },
  mine: { color: COLORS.text },
  divider: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 8, marginBottom: 2 },
  rule: { flex: 1, height: 1, backgroundColor: COLORS.gold, opacity: 0.4 },
  phase: { color: COLORS.gold, fontSize: 10, fontWeight: 'bold', letterSpacing: 2 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8, borderRadius: 3, marginHorizontal: -4, paddingHorizontal: 4, paddingVertical: 2 },
  rowPressed: { backgroundColor: 'rgba(255,255,255,0.08)' },
  lineBeside: { flex: 1 },
  targets: { flexDirection: 'row', justifyContent: 'flex-end', alignItems: 'center' },
  thumbNext: { marginLeft: -THUMB_OVERLAP },
  chipSlot: { width: CHIP_SLOT, marginLeft: -CHIP_TUCK, alignItems: 'flex-start', justifyContent: 'center' },
  more: { minWidth: 20, height: 18, paddingHorizontal: 4, borderRadius: 9, backgroundColor: '#2b2536', borderWidth: 1, borderColor: COLORS.text, alignItems: 'center', justifyContent: 'center' },
  moreText: { color: COLORS.text, fontSize: 10, fontWeight: 'bold' },
  thumb: { borderWidth: 1.5, borderRadius: 2, overflow: 'hidden', backgroundColor: COLORS.panel },
  empty: { color: COLORS.muted, fontSize: 12 },
});
