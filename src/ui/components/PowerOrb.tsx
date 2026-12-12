import { useEffect } from 'react';
import { Animated, Easing, Image, Platform, StyleSheet, Text, View } from 'react-native';
import { CONFIG } from '../../config';
import { mix } from '../cardStyle';

const native = Platform.OS !== 'web';
const FLAME = require('../../../assets/ui/soulfire.png');
const CORE = require('../../../assets/ui/soulfire-core.png');

/**
 * One flame clock for every orb on screen (like the glows' shared beat), so a board full of characters costs one
 * animation, not one each. It runs on the phone's UI thread (native driver: it only moves a picture) and only
 * while some lit orb is on screen.
 */
const flame = new Animated.Value(0);
let users = 0;
let loop: Animated.CompositeAnimation | null = null;
function useFlame(on: boolean) {
  useEffect(() => {
    if (!on || !CONFIG.ui.powerOrbAnimated) return;
    if (users++ === 0) {
      flame.setValue(0);
      loop = Animated.loop(Animated.timing(flame, { toValue: 1, duration: CONFIG.ui.powerOrbFlameMs, easing: Easing.linear, useNativeDriver: native }));
      loop.start();
    }
    return () => {
      if (--users === 0) {
        loop?.stop();
        loop = null;
      }
    };
  }, [on]);
}

/** Which frame of the strip shows: the clock in equal steps, one per frame (frame i shows for the i-th step). */
const STEPS = (() => {
  const n = CONFIG.ui.soulFireFrames;
  const input: number[] = [];
  const frame: number[] = [];
  for (let i = 0; i < n; i++) {
    input.push(i / n, (i + 1) / n - 1e-4);
    frame.push(i, i);
  }
  return { input, frame };
})();

/**
 * A character's POWER as a soul fire in the middle of its card, the number burned into it (the user's idea,
 * 2026-12-11), in the color of the pantheon of the player who controls it; the top right badge then shows MAX
 * POWER alone. The fire is a looping flame drawn once with a Skia shader (`node scripts/ui-art/soulfire.mjs`),
 * stored white as a strip of frames: the game tints it (`tintColor`) and steps through the frames on the shared
 * clock, sliding the strip inside a window, so no shader runs while playing. Its white-hot heart is a second strip
 * drawn untinted over it. At 0 POWER the fire is nearly spent: grey, smaller, faded.
 */
export function PowerOrb({ power, size, color, flameScale = 1 }: { power: number; size: number; color: string; flameScale?: number }) {
  const lit = power > 0;
  useFlame(true);
  const { soulFireWidth, soulFireOrbY, soulFireFrames, powerOrbAnimated } = CONFIG.ui;
  const { soulFireSpent, soulFireSpentOpacity } = CONFIG.ui;
  const fw = Math.round(size * soulFireWidth * flameScale * (lit ? 1 : soulFireSpent));
  const fh = Math.round(fw * 1.25); // the frames are 160 × 200
  const x = powerOrbAnimated
    ? flame.interpolate({ inputRange: STEPS.input, outputRange: STEPS.frame.map((i) => -i * fw) })
    : 0;
  const strip = (source: number, tint?: string) => (
    <Animated.View style={{ position: 'absolute', left: 0, top: 0, width: fw * soulFireFrames, height: fh, transform: [{ translateX: x }] }}>
      <Image source={source} style={[{ width: fw * soulFireFrames, height: fh }, tint ? { tintColor: tint } : null]} resizeMode="stretch" />
    </Animated.View>
  );
  // The number isn't in a badge: it's part of the fire, a dark digit as if burned into its white-hot heart, with
  // a soft white glow (the user's call, 2026-12-11: not the badges' look). At 0 POWER the fire is nearly spent
  // (the user's call, 2026-12-12): the same flame, grey, smaller and faded, still flickering.
  const font = size * (String(power).length > 1 ? CONFIG.ui.soulFireDigits2 : CONFIG.ui.soulFireDigits);
  const ink = lit ? mix(color, '#000000', 0.72) : '#3a3a42';
  return (
    <View pointerEvents="none" style={{ width: size, height: size }}>
      {/* The flame sits around the number, its round base on it (`soulFireOrbY` of the frame from its top). */}
      <View
        style={{
          position: 'absolute',
          overflow: 'hidden',
          width: fw,
          height: fh,
          left: (size - fw) / 2,
          top: size / 2 - fh * soulFireOrbY,
          opacity: lit ? 1 : soulFireSpentOpacity,
        }}
      >
        {strip(FLAME, lit ? color : '#7c7c86')}
        {strip(CORE, lit ? undefined : '#bdbdc4')}
      </View>
      <Text
        numberOfLines={1}
        style={[
          styles.text,
          { fontSize: font, lineHeight: size, width: size, left: 0, color: ink }, // exactly the orb's box: the web caps a text box at its parent's width
          lit ? styles.litGlow : styles.spentGlow,
        ]}
      >
        {power}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  text: { position: 'absolute', top: 0, fontWeight: '900', textAlign: 'center', includeFontPadding: false },
  // Each look sets its whole shadow (a later style didn't override an earlier one's on the web).
  litGlow: { textShadowColor: 'rgba(255,255,255,0.95)', textShadowOffset: { width: 0, height: 0 }, textShadowRadius: 6 },
  spentGlow: { textShadowColor: 'rgba(230,230,235,0.8)', textShadowOffset: { width: 0, height: 0 }, textShadowRadius: 4 },
});
