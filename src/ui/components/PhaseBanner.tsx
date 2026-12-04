import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Animated, Easing, Platform, StyleSheet, Text, View } from 'react-native';
import { CONFIG } from '../../config';
import { useGame } from '../../store/gameStore';
import { bannerKey, ownBanner, shownPhaseName } from '../phaseLabel';
import { COLORS } from '../theme';

const native = Platform.OS !== 'web';
const LABEL_FONT = 11;
const LABEL_SPACING = 2;
const BANNER_FONT = 30;
/** The banner's name is the line's label scaled up, so it shrinks exactly onto it. */
const SCALE = LABEL_FONT / BANNER_FONT;
/** Side margin of the line, and the gap between its segments and the label. */
const LINE_MARGIN = 10;
const LABEL_GAP = 8;
const RULE = 2;

/**
 * The middle line of a scene, with the phase in it: ──── INFLUENCE ────.
 * Always the same height, so it sits at the same spot in every scene; the
 * ends can hold extra info (the battle totals). Hidden while the phase banner
 * shows: the banner turns into it.
 */
export function PhaseLine({ left, right }: { left?: ReactNode; right?: ReactNode }) {
  const name = useGame((s) => shownPhaseName(s.game, s.show[0]));
  // Hidden until this phase's banner has played (and while it shows): the banner turns into it.
  const hidden = useGame((s) => s.bannerUp || s.bannerDone !== bannerKey(s.gameNo, s.game, s.show[0]));
  return (
    <View style={[styles.line, { height: CONFIG.ui.phaseLineHeight }]}>
      <View style={[styles.rule, hidden && styles.hidden]} />
      <Text style={[styles.lineText, hidden && styles.hidden]}>{name.toUpperCase()}</Text>
      <View style={[styles.rule, hidden && styles.hidden]} />
      {/* Extra info sits on top of the line's ends, so the name always stays centered. */}
      {left !== undefined && <View style={[styles.end, { left: 0 }]}>{left}</View>}
      {right !== undefined && <View style={[styles.end, styles.endRight, { right: 0 }]}>{right}</View>}
    </View>
  );
}

/**
 * A banner naming each phase as it starts (after any cards being drawn have
 * landed). It opens out of the middle line: its gold edges come out of the
 * line's two halves and join up. It holds, then collapses back: the edges split
 * around the name and slide onto the line's halves while the name shrinks into
 * the label. It never blocks taps.
 */
export function PhaseBanner() {
  const game = useGame((s) => s.game);
  const gameNo = useGame((s) => s.gameNo);
  const drawing = useGame((s) => s.drawQueue.length > 0);
  // The end-of-turn steps have their own banners (cards drawn meanwhile wait for them); the reveal and the offers play under their phase's.
  const show = useGame((s) => s.show[0]);
  const { setBannerUp, setBannerDone } = useGame.getState();
  const key = bannerKey(gameNo, game, show);
  const waiting = drawing && !ownBanner(show);
  const shown = useRef<string | null>(null);
  // 0 = folded into the line, 1 = open, 2 = folded into the line again.
  const [t] = useState(() => new Animated.Value(0));
  // The whole banner is hidden once the real line has taken over again.
  const [shownLayer] = useState(() => new Animated.Value(0));
  const [width, setWidth] = useState(0);
  const [nameWidth, setNameWidth] = useState(0);
  const name = shownPhaseName(game, show);
  const turnNo = show && ownBanner(show) ? show.turn : game.turn;

  useEffect(() => {
    if (waiting || shown.current === key) return;
    shown.current = key;
    t.setValue(0);
    shownLayer.setValue(1);
    setBannerUp(true);
    const { phaseBannerMs, phaseBannerOpenMs, phaseBannerCollapseMs } = CONFIG.ui;
    Animated.sequence([
      Animated.timing(t, { toValue: 1, duration: phaseBannerOpenMs, easing: Easing.out(Easing.cubic), useNativeDriver: native }),
      Animated.delay(phaseBannerMs),
      Animated.timing(t, { toValue: 2, duration: phaseBannerCollapseMs, easing: Easing.inOut(Easing.cubic), useNativeDriver: native }),
    ]).start(({ finished }) => {
      setBannerDone(key);
      if (!finished) return;
      // Bring the real line back first; the banner, now drawn exactly on top of it, goes a moment later.
      setBannerUp(false);
      setTimeout(() => shownLayer.setValue(0), CONFIG.ui.phaseBannerHandOverMs);
    });
  }, [key, waiting, t, shownLayer, setBannerUp, setBannerDone]);

  const bannerH = CONFIG.ui.phaseBannerHeight;
  // Each half of an edge runs from the side margin to the middle; the split
  // opens it back to where the line's segment ends, just before the label.
  const half = width / 2 - LINE_MARGIN;
  const labelHalf = (nameWidth * SCALE) / 2 + LABEL_GAP;
  const split = half > 0 ? Math.max(0, half - labelHalf) / half : 1;
  // How far apart the halves are: split while folded (they are the line), joined while open.
  const shrink = t.interpolate({ inputRange: [0, 0.6, 1, 1.15, 2], outputRange: [split, 1, 1, split, split] });
  const spread = (sign: 1 | -1) => t.interpolate({ inputRange: [0, 1, 1.15, 2], outputRange: [0, (sign * bannerH) / 2, (sign * bannerH) / 2, 0] });
  // The edges are gold on the banner and turn the line's color as they land.
  // Fades over the whole collapse, so there's no sudden switch.
  const gold = t.interpolate({ inputRange: [0, 0.6, 1.15, 2], outputRange: [0, 1, 1, 0] });

  const edge = (side: 'left' | 'right', sign: 1 | -1) => (
    <Animated.View
      key={`${side}${sign}`}
      style={[
        styles.edge,
        side === 'left' ? { left: LINE_MARGIN, transformOrigin: 'left' } : { right: LINE_MARGIN, transformOrigin: 'right' },
        { width: Math.max(0, half), transform: [{ translateY: spread(sign) }, { scaleX: shrink }] },
      ]}
    >
      <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: COLORS.gold, opacity: gold }]} />
    </Animated.View>
  );

  return (
    <Animated.View style={[styles.layer, { opacity: shownLayer }]} pointerEvents="none" onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
      {/* The banner's body opens and closes with its edges. */}
      <Animated.View
        style={[
          styles.body,
          {
            height: bannerH,
            marginTop: -bannerH / 2,
            opacity: t.interpolate({ inputRange: [0, 0.3, 1.5, 2], outputRange: [0, 1, 1, 0] }),
            transform: [{ scaleY: t.interpolate({ inputRange: [0, 1, 1.15, 2], outputRange: [0.02, 1, 1, 0.02] }) }],
          },
        ]}
      />
      {width > 0 && [edge('left', -1), edge('right', -1), edge('left', 1), edge('right', 1)]}
      <Animated.View
        style={[
          styles.nameBox,
          {
            opacity: t.interpolate({ inputRange: [0, 0.05], outputRange: [0, 1], extrapolateRight: 'clamp' }),
            transform: [{ scale: t.interpolate({ inputRange: [0, 1, 1.15, 2], outputRange: [SCALE, 1, 1, SCALE] }) }],
          },
        ]}
      >
        <Animated.Text style={[styles.turn, { opacity: t.interpolate({ inputRange: [0, 0.6, 1, 1.15, 2], outputRange: [0, 0, 1, 0, 0] }) }]}>
          TURN {Math.max(1, turnNo)}
        </Animated.Text>
        <Text style={styles.name} onLayout={(e) => setNameWidth(e.nativeEvent.layout.width)}>
          {name.toUpperCase()}
        </Text>
      </Animated.View>
    </Animated.View>
  );
}

const NAME_LINE = 36;

const styles = StyleSheet.create({
  line: { flexDirection: 'row', alignItems: 'center', gap: LABEL_GAP, marginHorizontal: LINE_MARGIN },
  rule: { flex: 1, height: RULE, backgroundColor: COLORS.border },
  hidden: { opacity: 0 },
  lineText: { color: COLORS.gold, fontSize: LABEL_FONT, fontWeight: 'bold', letterSpacing: LABEL_SPACING },
  end: { position: 'absolute', top: 0, bottom: 0, justifyContent: 'center', backgroundColor: COLORS.bg, paddingHorizontal: 4 },
  endRight: { alignItems: 'flex-end' },
  // Covers the scene; the line is always at its vertical middle.
  layer: { ...StyleSheet.absoluteFill, zIndex: 12 },
  body: { position: 'absolute', left: 0, right: 0, top: '50%', backgroundColor: 'rgba(20,17,28,0.94)' },
  edge: { position: 'absolute', top: '50%', height: RULE, marginTop: -RULE / 2, backgroundColor: COLORS.border },
  // The name's middle is exactly on the line, so it shrinks onto the label.
  nameBox: { position: 'absolute', top: '50%', height: NAME_LINE, marginTop: -NAME_LINE / 2, left: 0, right: 0, alignItems: 'center', justifyContent: 'center' },
  turn: { position: 'absolute', bottom: NAME_LINE, color: COLORS.muted, fontSize: 12, letterSpacing: 3, fontWeight: 'bold' },
  // The label's letters and spacing, scaled up.
  name: { color: COLORS.gold, fontSize: BANNER_FONT, lineHeight: NAME_LINE, fontWeight: 'bold', letterSpacing: LABEL_SPACING / SCALE },
});
