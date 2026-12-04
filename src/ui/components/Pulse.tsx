import { useEffect } from 'react';
import { Animated, Easing, Platform, StyleSheet } from 'react-native';
import { CONFIG } from '../../config';
import { COLORS } from '../theme';

const native = Platform.OS !== 'web';

/** One beat for every glowing card, so they all pulse together. */
const beat = new Animated.Value(0);
let running = false;

function useBeat() {
  useEffect(() => {
    if (running) return;
    running = true;
    const half = CONFIG.ui.pulseMs / 2;
    Animated.loop(
      Animated.sequence([
        Animated.timing(beat, { toValue: 1, duration: half, easing: Easing.inOut(Easing.sin), useNativeDriver: native }),
        Animated.timing(beat, { toValue: 0, duration: half, easing: Easing.inOut(Easing.sin), useNativeDriver: native }),
      ]),
    ).start();
  }, []);
  return beat;
}

/**
 * A soft white glow that pulses around a card: "you can use this" or "you can
 * pick this". White is no mythology's or card type's color, so it never blends in.
 * Place it inside a wrapper the size of the card.
 */
export function PulseGlow({ radius = 4 }: { radius?: number }) {
  const t = useBeat();
  return (
    <Animated.View
      pointerEvents="none"
      style={[styles.glow, { borderRadius: radius, opacity: t.interpolate({ inputRange: [0, 1], outputRange: [CONFIG.ui.pulseLow, 1] }) }]}
    />
  );
}

const styles = StyleSheet.create({
  glow: {
    ...StyleSheet.absoluteFill,
    margin: -3,
    borderWidth: 2,
    borderColor: COLORS.glow,
    boxShadow: '0px 0px 10px 3px rgba(255,255,255,0.55)',
  },
});
