import { useRef, useState } from 'react';
import { Animated, Easing, PanResponder, Platform, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions, type ScrollViewInstance } from 'react-native';
import { CONFIG } from '../../config';
import { useGame } from '../../store/gameStore';
import { COLORS } from '../theme';
import { logLine } from './Overlays';

const native = Platform.OS !== 'web';

/**
 * The play log: swipe in from the right edge of the screen to pull it out,
 * swipe it back (or tap outside) to put it away. Newest plays at the bottom.
 */
export function LogDrawer() {
  const log = useGame((s) => s.game.log);
  const me = useGame((s) => s.me);
  const { width } = useWindowDimensions();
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
            const text = logLine(line, me);
            const mine = text.startsWith('You');
            return (
              <Text key={i} style={[styles.line, mine && styles.mine]}>
                {text}
              </Text>
            );
          })}
        </ScrollView>
      </Animated.View>
    </>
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
  empty: { color: COLORS.muted, fontSize: 12 },
});
