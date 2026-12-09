import { useEffect, useState } from 'react';
import { Animated, Easing, Platform, StyleSheet, View } from 'react-native';
import { CONFIG } from '../../config';
import { useGame } from '../../store/gameStore';
import { COLORS } from '../theme';
import { playSpeed, playTimeline } from '../playShow';
import { CardFace } from './CardFace';

const native = Platform.OS !== 'web';

/**
 * A card just played or activated (by you or the opponent), once it has resolved with every choice made: it slides in
 * from the left edge to the middle of the board's left side, pulses once with a white glow (the
 * targets' new numbers show then: `land`), stays a moment and slides back out. The board doesn't move. Times:
 * `playTimeline`. (Showing the targets is for later.)
 */
export function PlayShow() {
  const show = useGame((s) => s.show[0]);
  const me = useGame((s) => s.me);
  const defs = useGame((s) => s.game.defs);
  const step = show?.kind === 'play' ? show : null;
  const [box, setBox] = useState({ w: 0, h: 0 });
  // 0 off the left edge, 1 in place, 2 back off the edge.
  const [slide] = useState(() => new Animated.Value(0));
  const [pulse] = useState(() => new Animated.Value(0));

  useEffect(() => {
    if (!step || box.w === 0) return;
    const u = CONFIG.ui;
    const { play } = step;
    const speed = playSpeed(play, me);
    const times = playTimeline(speed);
    let stopped = false;
    slide.setValue(0);
    pulse.setValue(0);
    const anim = Animated.sequence([
      Animated.timing(slide, { toValue: 1, duration: u.playInMs * speed, easing: Easing.out(Easing.back(1.2)), useNativeDriver: native }),
      Animated.timing(pulse, { toValue: 1, duration: u.playPulseMs * speed, easing: Easing.linear, useNativeDriver: native }),
      Animated.delay(u.playStayMs * speed),
      // Out as quick as in: the same time (`playOutMs` = `playInMs`) and a fast start (a slow start felt sluggish).
      Animated.timing(slide, { toValue: 2, duration: u.playOutMs * speed, easing: Easing.out(Easing.cubic), useNativeDriver: native }),
    ]);
    // The show goes on once it has really slid out (not on a timer of the same length, which cut it short).
    anim.start(({ finished }) => finished && useGame.getState().stepDone(step.id));
    // The pulse: the targets show their new numbers.
    const t = setTimeout(() => !stopped && useGame.getState().land(play.targets.map((c) => c.id)), times.pulseAt);
    return () => {
      stopped = true;
      clearTimeout(t);
      anim.stop();
    };
  }, [step, box.w, me, slide, pulse]);

  const onLayout = (e: { nativeEvent: { layout: { width: number; height: number } } }) => setBox({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height });
  if (!step) return null;
  const def = defs[step.play.source.def];
  if (box.w === 0 || !def) return <View pointerEvents="none" style={styles.layer} onLayout={onLayout} />;
  const u = CONFIG.ui;
  const cardW = Math.min(box.w * u.playCardShare, u.playCardMax);
  const cardH = cardW * u.cardAspect;
  const x = 12;
  const out = -cardW - 24;

  return (
    <View pointerEvents="none" style={styles.layer} onLayout={onLayout}>
      <Animated.View
        style={[
          styles.card,
          { left: x, top: box.h / 2 - cardH / 2, width: cardW, height: cardH },
          {
            transform: [
              { translateX: slide.interpolate({ inputRange: [0, 1, 2], outputRange: [out - x, 0, out - x] }) },
              { scale: pulse.interpolate({ inputRange: [0, 0.35, 1], outputRange: [1, 1.1, 1] }) },
            ],
          },
        ]}
      >
        {/* A steady white glow, flaring with the pulse: white reads over any card frame (the user's call, 2026-12-09). */}
        <View style={[StyleSheet.absoluteFill, styles.glow, { boxShadow: `0px 0px 12px 3px ${COLORS.glow}` }]} />
        <Animated.View
          style={[
            StyleSheet.absoluteFill,
            styles.glow,
            { boxShadow: `0px 0px 30px 10px ${COLORS.glow}` },
            { opacity: pulse.interpolate({ inputRange: [0, 0.3, 1], outputRange: [0, 1, 0] }) },
          ]}
        />
        <CardFace def={def} width={cardW} />
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  layer: { ...StyleSheet.absoluteFill, zIndex: 11 },
  card: { position: 'absolute' },
  glow: { borderRadius: 6, borderWidth: 2, borderColor: COLORS.glow },
});
