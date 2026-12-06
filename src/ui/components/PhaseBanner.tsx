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
const BANNER_SPACING = 5;
/** Side margin of the line, and the gap between its segments and the label. */
const LINE_MARGIN = 10;
const LABEL_GAP = 8;
const RULE = 2;
const NAME_LINE = 36;

/**
 * The middle line of a scene with the phase in it (──── INFLUENCE ────), which is also the phase
 * banner. One piece in two states:
 * - **line** (resting): two thin rules with the phase name small between them. Always the same
 *   height, so it sits at the same spot in every scene; the ends can hold extra info (battle totals).
 * - **banner** (expanded): a dark band across the scene, the rules become its gold top and bottom
 *   edges, the name grows big with the turn number above it.
 * When a phase starts (once cards being drawn have landed) it opens into the banner, holds, and folds
 * back into the line. Scenes all render it in the same place, so it is never rebuilt between scenes
 * and there's nothing to hand over. It never blocks taps.
 */
export function PhaseLine({ left, right }: { left?: ReactNode; right?: ReactNode }) {
  const game = useGame((s) => s.game);
  const gameNo = useGame((s) => s.gameNo);
  const show = useGame((s) => s.show[0]);
  const drawing = useGame((s) => s.drawQueue.length > 0);
  const played = useGame((s) => s.bannerDone === bannerKey(s.gameNo, s.game, s.show[0]));
  const { setBannerDone } = useGame.getState();
  const key = bannerKey(gameNo, game, show);
  // The end-of-turn steps have their own banners (cards drawn meanwhile wait for them); the reveal and
  // the offers play under their phase's.
  // It also waits for cards flying off the oracles, so the board scrolls to the new phase first.
  const waiting = (drawing && !ownBanner(show)) || show?.kind === 'deploy';
  const name = shownPhaseName(game, show).toUpperCase();
  const turnNo = show && ownBanner(show) ? show.turn : game.turn;

  // 0 = line, 1 = banner, 2 = line again. Sizes and moves run on the native driver; the font size can
  // only be animated by the JS driver, so it follows a twin value with the same timing.
  const [t] = useState(() => new Animated.Value(0));
  const [font] = useState(() => new Animated.Value(0));
  const [running, setRunning] = useState(false);
  const [width, setWidth] = useState(0);
  const [nameWidth, setNameWidth] = useState(0);
  // The ends' extra info is see-through (the board's background shows), so the rules start past it.
  const [endWidth, setEndWidth] = useState({ left: 0, right: 0 });
  const shown = useRef<string | null>(null);

  useEffect(() => {
    if (waiting || shown.current === key) return;
    shown.current = key;
    const { phaseBannerMs, phaseBannerOpenMs, phaseBannerCollapseMs } = CONFIG.ui;
    const run = (v: Animated.Value, driver: boolean) =>
      Animated.sequence([
        Animated.timing(v, { toValue: 1, duration: phaseBannerOpenMs, easing: Easing.out(Easing.cubic), useNativeDriver: driver }),
        Animated.delay(phaseBannerMs),
        Animated.timing(v, { toValue: 2, duration: phaseBannerCollapseMs, easing: Easing.inOut(Easing.cubic), useNativeDriver: driver }),
      ]);
    t.setValue(0);
    font.setValue(0);
    setRunning(true);
    const anim = Animated.parallel([run(t, native), run(font, false)]);
    anim.start(() => {
      t.setValue(0);
      font.setValue(0);
      setRunning(false);
      setBannerDone(key);
    });
  }, [key, waiting, t, font, setBannerDone]);

  const bannerH = CONFIG.ui.phaseBannerHeight;
  // Each half of a rule runs from the side margin to the middle. Resting, it stops just before the
  // label; open, the halves join into a full edge.
  const half = width / 2 - LINE_MARGIN;
  const labelHalf = nameWidth / 2 + LABEL_GAP;
  const split = half > 0 ? Math.max(0, half - labelHalf) / half : 1;
  const shrink = t.interpolate({ inputRange: [0, 0.6, 1, 1.15, 2], outputRange: [split, 1, 1, split, split] });
  const spread = (sign: 1 | -1) => t.interpolate({ inputRange: [0, 1, 1.15, 2], outputRange: [0, (sign * bannerH) / 2, (sign * bannerH) / 2, 0] });
  // The rules turn gold as they become the banner's edges, and back as they land.
  const gold = t.interpolate({ inputRange: [0, 0.6, 1.15, 2], outputRange: [0, 1, 1, 0] });
  // The ends' extra info steps aside while the banner is open.
  const ends = t.interpolate({ inputRange: [0, 0.2, 1.8, 2], outputRange: [1, 0, 0, 1] });

  const inset = (side: 'left' | 'right') => ((side === 'left' ? left : right) !== undefined && endWidth[side] > 0 ? endWidth[side] + LABEL_GAP : 0);
  const rule = (side: 'left' | 'right', sign: 1 | -1) => (
    <Animated.View
      key={`${side}${sign}`}
      style={[
        styles.rule,
        side === 'left' ? { left: LINE_MARGIN + inset(side), transformOrigin: 'left' } : { right: LINE_MARGIN + inset(side), transformOrigin: 'right' },
        { width: Math.max(0, half - inset(side)), transform: [{ translateY: spread(sign) }, { scaleX: shrink }] },
      ]}
    >
      <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: COLORS.gold, opacity: gold }]} />
    </Animated.View>
  );

  return (
    <View style={[styles.band, running && styles.bandOpen, { height: CONFIG.ui.phaseLineHeight }]} pointerEvents="box-none" onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
      {/* Measures the name at the line's size, so the rules stop just before it. */}
      <Text style={[styles.label, styles.measure]} onLayout={(e) => setNameWidth(e.nativeEvent.layout.width)}>
        {name}
      </Text>
      <Animated.View
        pointerEvents="none"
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
      {width > 0 && [rule('left', -1), rule('right', -1), rule('left', 1), rule('right', 1)]}
      {/* The name: hidden until this phase's banner has played, so the line never shows it early. */}
      <View pointerEvents="none" style={[styles.nameBox, !(played || running) && styles.hidden]}>
        <Animated.Text style={[styles.turn, { opacity: t.interpolate({ inputRange: [0, 0.6, 1, 1.15, 2], outputRange: [0, 0, 1, 0, 0] }) }]}>TURN {Math.max(1, turnNo)}</Animated.Text>
        <Animated.Text
          style={[
            styles.label,
            {
              fontSize: font.interpolate({ inputRange: [0, 1, 2], outputRange: [LABEL_FONT, BANNER_FONT, LABEL_FONT] }),
              letterSpacing: font.interpolate({ inputRange: [0, 1, 2], outputRange: [LABEL_SPACING, BANNER_SPACING, LABEL_SPACING] }),
            },
          ]}
        >
          {name}
        </Animated.Text>
      </View>
      {/* Extra info sits on top of the line's ends, so the name always stays centered. */}
      {left !== undefined && (
        <Animated.View style={[styles.end, { left: LINE_MARGIN, opacity: ends }]} onLayout={(e) => setEndWidth((w) => ({ ...w, left: e.nativeEvent.layout.width }))}>
          {left}
        </Animated.View>
      )}
      {right !== undefined && (
        <Animated.View style={[styles.end, styles.endRight, { right: LINE_MARGIN, opacity: ends }]} onLayout={(e) => setEndWidth((w) => ({ ...w, right: e.nativeEvent.layout.width }))}>
          {right}
        </Animated.View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  // Drawn over the scene's halves, so the open banner can spread over them. At rest it stays under the
  // hand's layer (zIndex 8), so a held card passes over the line; open, it's over everything.
  band: { zIndex: 7 },
  bandOpen: { zIndex: 12 },
  hidden: { opacity: 0 },
  measure: { position: 'absolute', opacity: 0, left: 0, top: 0 },
  body: { position: 'absolute', left: 0, right: 0, top: '50%', backgroundColor: 'rgba(20,17,28,0.94)' },
  rule: { position: 'absolute', top: '50%', height: RULE, marginTop: -RULE / 2, backgroundColor: COLORS.border },
  // The name's middle is exactly on the line.
  nameBox: { position: 'absolute', top: '50%', height: NAME_LINE, marginTop: -NAME_LINE / 2, left: 0, right: 0, alignItems: 'center', justifyContent: 'center' },
  turn: { position: 'absolute', bottom: NAME_LINE, color: COLORS.muted, fontSize: 12, letterSpacing: 3, fontWeight: 'bold' },
  label: { color: COLORS.gold, fontSize: LABEL_FONT, fontWeight: 'bold', letterSpacing: LABEL_SPACING },
  end: { position: 'absolute', top: 0, bottom: 0, justifyContent: 'center', paddingHorizontal: 4 },
  endRight: { alignItems: 'flex-end' },
});
